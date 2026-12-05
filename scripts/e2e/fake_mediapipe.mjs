let f = 0;
function hand(cx, cy, mode) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const P = (x, y) => ({ x: cx + (x - 0.5) * 0.5, y: cy + (y - 0.5) * 0.5, z: 0 });
  lm[0] = P(0.5, 0.8); lm[9] = P(0.5, 0.6);
  const fingers = [[5,6,7,8,0.44],[9,10,11,12,0.5],[13,14,15,16,0.56],[17,18,19,20,0.62]];
  fingers.forEach(([mcp,pip,dip,tip,x], k) => {
    lm[mcp] = P(x, 0.6); lm[pip] = P(x, 0.5);
    const curl = mode === 'fist' || (mode === 'point' && k > 0);
    lm[dip] = curl ? P(x, 0.58) : P(x, 0.43); lm[tip] = curl ? P(x, 0.66) : P(x, 0.36);
  });
  lm[1] = P(0.42,0.75); lm[2] = P(0.38,0.68); lm[3] = P(0.36,0.6);
  lm[4] = mode === 'pinch' ? P(0.445, 0.37) : P(0.3, 0.55);
  return lm;
}
function frameHand() {
  f++;
  if (f < 15) return hand(0.3, 0.35, 'open');
  if (f < 55) return hand(0.3 + (f - 15) * 0.0, 0.35 + (f - 15) * 0.009, 'pinch'); // trascina in giù: disegna corda
  if (f < 70) return hand(0.3, 0.75, 'open');
  if (f < 85) return hand(0.15, 0.55, 'point');
  if (f < 125) return hand(0.15 + (f - 85) * 0.008, 0.55, 'point'); // attraversa la corda
  return hand(0.5, 0.55, 'point');
}
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const HandLandmarker = { createFromOptions: async () => ({ detectForVideo() { return { landmarks: [frameHand()], handedness: [[{ categoryName: 'Right' }]] }; }, close() {} }) };
const face = Array.from({ length: 478 }, (_, i) => ({ x: 0.75 + 0.08 * Math.cos(i), y: 0.4 + 0.1 * Math.sin(i), z: 0 }));
face[10] = { x: 0.75, y: 0.28 }; face[152] = { x: 0.75, y: 0.52 }; face[13] = { x: 0.75, y: 0.45 }; face[14] = { x: 0.75, y: 0.48 };
face[33] = { x: 0.7, y: 0.38 }; face[263] = { x: 0.8, y: 0.42 };
export const FaceLandmarker = { createFromOptions: async () => ({ detectForVideo() { return { faceLandmarks: [face] }; }, close() {} }) };
