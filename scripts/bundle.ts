// Impacchetta l'app in un singolo HTML: bundle ESM in Base64 dentro <script type="text/plain">,
// decodificato dopo DOMContentLoaded e caricato come modulo tramite Blob URL.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { encodePayload } from '../src/core/payload';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const watch = process.argv.includes('--watch');
const pages = process.argv.includes('--pages');

const LOADER = `<script>
(function(){
  function boot(){
    var el=document.getElementById('app-payload');
    var bin=atob(el.textContent.replace(/\\s+/g,''));
    var u8=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
    var url=URL.createObjectURL(new Blob([u8],{type:'text/javascript'}));
    var s=document.createElement('script');s.type='module';s.src=url;document.body.appendChild(s);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
</script>`;

async function bundle(): Promise<void> {
  const res = await build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    format: 'esm',
    target: 'es2020',
    minify: true,
    write: false,
    logLevel: 'warning',
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    legalComments: 'none',
  });
  const js = res.outputFiles[0].text;
  const b64 = encodePayload(js).replace(/.{1,120}/g, '$&\n');
  const shell = readFileSync('src/index.html', 'utf8');
  const html = shell.replace('<!--APP_PAYLOAD-->', `<script id="app-payload" type="text/plain">\n${b64}</script>\n${LOADER}`);
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/index.html', html);
  writeFileSync(`dist/corde-aeree-v${pkg.version}.html`, html);
  // variante per anteprima in Claude (artifact): solo contenuto, JS inline come modulo (niente blob:)
  const body = shell
    .replace(/<!doctype html>\s*<html[^>]*>\s*<head>/i, '')
    .replace(/<meta charset="utf-8">\s*<meta name="viewport"[^>]*>/i, '<meta name="claude:viewport-fit-sides" content="cover">')
    .replace(/<\/head>\s*<body>/i, '')
    .replace(/<\/body>\s*<\/html>\s*$/i, '')
    .replace('<!--APP_PAYLOAD-->', `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
  writeFileSync('dist/artifact.html', body);
  // GitHub Pages servito dalla root del branch main
  if (pages) { writeFileSync('index.html', html); writeFileSync('.nojekyll', ''); }
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(1)} KiB (js ${(js.length / 1024).toFixed(1)} KiB)  v${pkg.version}`);
}

if (watch) {
  // dev: ricompila a ogni modifica e serve dist/ su http://localhost:3000 (localhost è un contesto sicuro: la camera funziona)
  await bundle();
  const { watch: fsWatch } = await import('node:fs');
  let pending: NodeJS.Timeout | undefined;
  fsWatch('src', { recursive: true }, () => { clearTimeout(pending); pending = setTimeout(() => bundle().catch(e => console.error(e.message)), 80); });
  const { createServer } = await import('node:http');
  createServer((_req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(readFileSync('dist/index.html')); })
    .listen(3000, '0.0.0.0', () => console.log('dev su http://localhost:3000 (watch su src/)'));
} else {
  await bundle();
}
