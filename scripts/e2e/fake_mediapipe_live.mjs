// MediaPipe finto pilotato dal test: legge window.__fakeHands = [{ label, cx, cy, mode, right }]
function hand(cx, cy, mode, right) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const P = (x, y) => ({ x: cx + (right ? -(x - 0.5) : (x - 0.5)) * 0.5, y: cy + (y - 0.5) * 0.5, z: 0 });
  lm[0] = P(0.5, 0.8); lm[9] = P(0.5, 0.6);
  [[5, 6, 7, 8, 0.44], [9, 10, 11, 12, 0.5], [13, 14, 15, 16, 0.56], [17, 18, 19, 20, 0.62]].forEach(([mcp, pip, dip, tip, x], k) => {
    lm[mcp] = P(x, 0.6); lm[pip] = P(x, 0.5);
    const curl = mode === 'fist' || (mode === 'point' && k > 0) || (mode === 'pinch' && k > 0);
    lm[dip] = curl ? P(x, 0.58) : P(x, 0.43); lm[tip] = curl ? P(x, 0.66) : P(x, 0.36);
  });
  lm[1] = P(0.42, 0.75); lm[2] = P(0.38, 0.68); lm[3] = P(0.36, 0.6);
  lm[4] = mode === 'pinch' ? P(0.445, 0.37) : P(0.3, 0.55);
  return lm;
}
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const HandLandmarker = { createFromOptions: async () => { window.__fakeCreates = (window.__fakeCreates || 0) + 1; return {
  setOptions() { window.__fakeResets = (window.__fakeResets || 0) + 1; },
  detectForVideo() {
    if (window.__fakeThrow > 0) { window.__fakeThrow--; throw new Error('contesto GPU perso (simulato)'); }
    const hs = window.__fakeHands || [];
    return { landmarks: hs.map(h => hand(h.cx, h.cy, h.mode, h.right)), handedness: hs.map(h => [{ categoryName: h.label }]) };
  }, close() {} }; } };
export const FaceLandmarker = { createFromOptions: async () => ({ detectForVideo() { return { faceLandmarks: [] }; }, close() {} }) };
