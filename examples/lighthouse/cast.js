// cast.js — the characters of "The Keeper Who Never Saw the Sea", drawn with the Pen (600x1000, feet at 975).
import { makeCardTexture, Card } from '../../engine/kit.js';

export const C = {
  paper: '#EEF0F7', cobalt: '#4A63FF', deep: '#2B3A9E', ink: '#0B0F1E', yellow: '#FFD43B', coral: '#FF6A55',
  green: '#57A97E', sand: '#E9D3A0', rock: '#56628F', sea: '#3B57D6', skin: '#F4C9A3', navy: '#1F2A6B', white: '#F7F7FA',
};

// ---------- the keeper: yellow oilskins, white beard, eyes always closed, white cane with a coral tip ----------
function keeperBody(p, o = {}) {
  const legs = o.legs ?? 'stand';
  const L = { stand: [[[262, 860], [258, 945]], [[338, 860], [342, 945]]],
    step1: [[[262, 860], [236, 900], [228, 945]], [[338, 860], [352, 920], [350, 952]]],
    step2: [[[262, 860], [248, 920], [250, 952]], [[338, 860], [366, 900], [372, 945]]] }[legs];
  for (const leg of L) p.limb(leg, 40, C.navy);
  const fb = L.map(l => l[l.length - 1]);
  for (const [x, y] of fb) p.ellipse(x, y + 12, 44, 21, C.navy);
  // arms behind the coat for the hanging side
  const arms = o.arms ?? 'cane';
  const A = {
    cane: [[[215, 505], [192, 640], [204, 742]], [[385, 505], [418, 620], [440, 700]]],
    reach: [[[215, 505], [192, 640], [204, 742]], [[385, 505], [432, 400], [442, 300]]],
    pullUp: [[[215, 505], [196, 320], [268, 128]], [[385, 505], [404, 320], [332, 104]]],
    pullDown: [[[215, 505], [240, 600], [292, 560]], [[385, 505], [370, 610], [318, 588]]],
    startle: [[[215, 505], [150, 470], [140, 380]], [[385, 505], [450, 470], [460, 380]]],
  }[arms];
  // coat
  p.path([[232, 452], [368, 452], [402, 522], [428, 872], [300, 892], [172, 872], [198, 522]], C.yellow);
  p.c.fillStyle = 'rgba(29,21,48,0.13)'; p.c.beginPath(); p.c.moveTo(300, 470); p.c.lineTo(402, 522); p.c.lineTo(428, 872); p.c.lineTo(300, 890); p.c.fill();
  p.line([[300, 540], [300, 884]], 5);
  for (const y of [600, 690, 780]) p.ellipse(318, y, 8, 8, C.ink, 0);
  p.line([[180, 820], [420, 820]], 4, 'rgba(29,21,48,0.35)');
  // arms over the coat + mitten hands
  if (!o.armsOver) for (const a of A) { p.limb(a, 44, C.yellow); const h = a[a.length - 1]; p.ellipse(h[0], h[1] + 10, 25, 23, C.skin); }
  o._arms = A;
  if (arms === 'cane') { p.line([[452, 700], [520, 966]], 12 + 18, '#1d1530'); p.line([[452, 700], [520, 966]], 12, C.white); p.line([[509, 922], [520, 966]], 12, C.coral); }
}
function keeperHead(p, o = {}) {
  const face = o.face ?? 'calm';
  p.ellipse(300, 330, 106, 116, C.skin);
  // beard cloud
  p.path([[204, 330], [196, 410, 236, 470], [262, 520, 300, 524], [338, 520, 364, 470], [404, 410, 396, 330], [360, 390, 300, 398], [240, 390, 204, 330]], C.white);
  p.ellipse(272, 384, 33, 16, C.white, 7, 0.15); p.ellipse(328, 384, 33, 16, C.white, 7, -0.15);
  p.ellipse(300, 356, 21, 18, '#FF8A70');
  // eyes: closed. calm = soft down arcs, happy = up arcs
  const eye = (x, up) => p.line(up ? [[x - 16, 324], [x, 310, x + 16, 324]] : [[x - 16, 318], [x, 330, x + 16, 318]], 6.5);
  eye(262, face === 'happy'); eye(338, face === 'happy');
  const by = face === 'startle' ? 282 : 294;
  p.ellipse(262, by, 24, 9, C.white, 6, 0.1); p.ellipse(338, by, 24, 9, C.white, 6, -0.1);
  if (face === 'happy') p.line([[282, 412], [300, 424, 318, 412]], 6);
  if (face === 'startle') p.ellipse(300, 418, 11, 13, '#3a1f2b', 5);
  // sou'wester
  p.path([[150, 262], [170, 236, 300, 228], [430, 236, 452, 262], [440, 282, 300, 270], [160, 282, 150, 262]], C.yellow);
  p.path([[206, 248], [208, 168, 300, 148], [392, 168, 394, 248]], C.yellow);
  p.line([[210, 236], [300, 226, 390, 236]], 5, 'rgba(29,21,48,0.45)');
}
export function keeperPoses() {
  const mk = (o) => makeCardTexture(p => {
    keeperBody(p, o); keeperHead(p, o);
    if (o.armsOver) for (const a of o._arms) { p.limb(a, 44, C.yellow); const h = a[a.length - 1]; p.ellipse(h[0], h[1] + 10, 25, 23, C.skin); }
  }, 600, 1000, 3);
  return {
    stand: mk({}), step1: mk({ legs: 'step1' }), step2: mk({ legs: 'step2' }),
    reach: mk({ arms: 'reach' }), startle: mk({ arms: 'startle', face: 'startle' }),
    pullUp: mk({ arms: 'pullUp', armsOver: true }), pullDown: mk({ arms: 'pullDown' }), happy: mk({ arms: 'pullDown', face: 'happy' }),
  };
}

// ---------- townsfolk: round bodies, dot eyes, a torch held high ----------
export function townPoses(coat, hair) {
  const mk = (step) => makeCardTexture(p => {
    const L = step ? [[[270, 820], [236, 880], [222, 950]], [[330, 820], [360, 900], [372, 945]]] : [[[270, 820], [290, 890], [282, 952]], [[330, 820], [312, 880], [330, 948]]];
    for (const l of L) { p.limb(l, 34, C.navy); const f = l[l.length - 1]; p.ellipse(f[0] + 8, f[1] + 12, 36, 18, C.ink); }
    p.limb([[230, 560], [190, 660], [205, 740]], 38, coat);
    p.path([[240, 520], [360, 520], [392, 640], [380, 830], [300, 846], [220, 830], [208, 640]], coat);
    p.limb([[365, 560], [430, 470], [446, 360]], 38, coat);
    p.ellipse(448, 352, 22, 20, C.skin);
    p.line([[448, 350], [456, 236]], 14 + 16, '#1d1530'); p.line([[448, 350], [456, 236]], 14, '#8a5a3a');
    p.ellipse(300, 410, 92, 100, C.skin);
    p.path([[208, 400], [214, 300, 300, 290], [386, 300, 392, 400], [350, 350, 300, 344], [250, 350, 208, 400]], hair);
    p.ellipse(270, 420, 10, 12, C.ink, 0); p.ellipse(330, 420, 10, 12, C.ink, 0);
    p.ellipse(300, 466, 14, 10, '#3a1f2b', 5);
  }, 600, 1000, 2);
  return { run1: mk(0), run2: mk(1) };
}

export const makeKeeper = () => new Card(keeperPoses(), 1.75);
export const makeTownsfolk = () => [[C.cobalt, C.ink], [C.coral, '#6b3a2a'], [C.green, C.ink], [C.deep, '#d9a05b'], [C.coral, C.ink], [C.yellow, '#6b3a2a'], [C.green, '#d9a05b'], [C.cobalt, '#6b3a2a']].map(([c, h]) => new Card(townPoses(c, h), 1.55));

// ---------- the fisherman: coral oilskins, navy cap, holds the wheel; then a hand cupped to his ear ----------
export function fisherPoses() {
  const mk = (hear) => makeCardTexture(p => {
    for (const l of [[[270, 820], [266, 950]], [[330, 820], [336, 950]]]) { p.limb(l, 36, C.navy); const f = l[1]; p.ellipse(f[0], f[1] + 12, 38, 18, C.ink); }
    p.path([[238, 500], [362, 500], [396, 620], [392, 836], [300, 852], [208, 836], [204, 620]], C.coral);
    p.line([[300, 520], [300, 840]], 5);
    // the wheel in front of him
    p.ellipse(300, 700, 92, 92, null, 12); p.ellipse(300, 700, 92, 92, null, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; p.line([[300 - Math.cos(a) * 110, 700 - Math.sin(a) * 110], [300 + Math.cos(a) * 110, 700 + Math.sin(a) * 110]], 9, '#8a5a3a'); }
    p.c.strokeStyle = '#8a5a3a'; p.c.lineWidth = 16; p.c.beginPath(); p.c.arc(300, 700, 92, 0, Math.PI * 2); p.c.stroke();
    p.limb([[236, 540], [212, 640], [228, 690]], 36, C.coral); p.ellipse(232, 700, 22, 20, C.skin);
    if (hear) { p.limb([[364, 540], [420, 470], [392, 386]], 36, C.coral); p.ellipse(384, 376, 22, 20, C.skin); }
    else { p.limb([[364, 540], [388, 640], [372, 690]], 36, C.coral); p.ellipse(368, 700, 22, 20, C.skin); }
    p.ellipse(300, 410, 92, 100, C.skin);
    p.path([[208, 388], [214, 300, 300, 292], [386, 300, 392, 388], [300, 372, 208, 388]], C.navy);
    p.path([[196, 392], [300, 372, 404, 392], [300, 404, 196, 392]], C.navy);
    const ey = hear ? 430 : 428;
    p.ellipse(268, ey, 11, hear ? 6 : 13, C.ink, 0); p.ellipse(332, ey, 11, hear ? 6 : 13, C.ink, 0);
    if (hear) p.line([[276, 476], [300, 490, 324, 476]], 6); else p.ellipse(300, 478, 13, 9, '#3a1f2b', 5);
    if (!hear) { p.line([[248, 404], [282, 412]], 6); p.line([[352, 404], [318, 412]], 6); }
  }, 600, 1000, 2);
  return { worry: mk(false), hear: mk(true) };
}
export const makeFisherman = () => new Card(fisherPoses(), 1.5);
