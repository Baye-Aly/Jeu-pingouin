/* =========================================================
   Données des 5 sections de la page
   Chaque entité devient un véritable élément HTML dans le DOM.
   ========================================================= */

const P = (x, y, w, h, extra = {}) => ({ x, y, w, h, ...extra });
const F = (x, y) => ({ x, y });
const B = (x, y, id, label = 'SUBMIT') => ({ x, y, w: 64, h: 54, id, label });
const D = (x, y, h, id) => ({ x, y, w: 46, h, id });
const H = (x, y, w, h, label, variant = 'error') => ({ x, y, w, h, label, variant });
const E = (x, y, left, right, speed = 52) => ({ x, y, left, right, speed });
const CP = (x, y) => ({ x, y });

export const LEVELS = [
  /* ---------------------------------------------------------
     01 — Hello, DOM
     --------------------------------------------------------- */
  {
    id: 1,
    name: 'Hello, DOM',
    subtitle: 'Le &lt;div&gt; est un sol.',
    hint: 'Ramasse les 4 fragments et rejoins la sortie </a>.',
    width: 2600,
    spawn: { x: 120, y: 586 },
    platforms: [
      P(0, 640, 520, 80, { kind: 'ground', tag: 'div' }),
      P(600, 560, 190, 26, { tag: 'p' }),
      P(850, 480, 170, 26, { tag: 'p' }),
      P(1090, 560, 140, 26, { tag: 'div', kind: 'moving', move: { axis: 'x', amp: 110, speed: 0.85, phase: 0 } }),
      P(1300, 640, 420, 80, { kind: 'ground', tag: 'div' }),
      P(1790, 560, 150, 26, { tag: 'p' }),
      P(2010, 470, 150, 26, { tag: 'p' }),
      P(2230, 380, 160, 26, { tag: 'div' }),
      P(2440, 640, 200, 80, { kind: 'ground', tag: 'div' }),
    ],
    fragments: [F(695, 500), F(1160, 470), F(1450, 585), F(2310, 318)],
    buttons: [],
    doors: [],
    hazards: [],
    enemies: [E(1500, 640, 1340, 1660, 55)],
    checkpoints: [CP(1680, 640)],
    exit: { x: 2540, y: 586 },
    decor: [
      { type: 'heading', text: 'PINGU', x: 520, y: 130, size: 180, opacity: 0.06 },
      { type: 'code', text: '<body>', x: 1030, y: 300, size: 22, opacity: 0.14 },
      { type: 'code', text: '</div>', x: 1910, y: 210, size: 30, opacity: 0.12 },
      { type: 'hint', text: '← → pour bouger', x: 150, y: 545 },
      { type: 'hint', text: 'ESPACE pour sauter', x: 300, y: 490 },
      { type: 'hint', text: 'Saute sur les balises', x: 890, y: 405 },
    ],
  },

  /* ---------------------------------------------------------
     02 — Formulaire piégé
     --------------------------------------------------------- */
  {
    id: 2,
    name: 'Formulaire piégé',
    subtitle: 'Un &lt;button&gt; ouvre une porte.',
    hint: 'Atterris sur les boutons pour ouvrir les portes. Évite le formulaire invalide.',
    width: 2900,
    spawn: { x: 120, y: 586 },
    platforms: [
      P(0, 640, 800, 80, { kind: 'ground', tag: 'div' }),
      P(840, 540, 150, 26, { tag: 'li', kind: 'moving', move: { axis: 'y', amp: 60, speed: 1.05, phase: 0 } }),
      P(1050, 500, 130, 26, { tag: 'li', kind: 'moving', move: { axis: 'x', amp: 70, speed: 0.9, phase: 1.2 } }),
      P(1220, 640, 340, 80, { kind: 'ground', tag: 'div' }),
      P(1640, 550, 150, 26, { tag: 'p' }),
      P(1850, 520, 140, 26, { tag: 'li', kind: 'moving', move: { axis: 'x', amp: 80, speed: 0.85, phase: 0 } }),
      P(2020, 640, 380, 80, { kind: 'ground', tag: 'div' }),
      P(2520, 640, 380, 80, { kind: 'ground', tag: 'div' }),
    ],
    fragments: [F(560, 520), F(910, 440), F(1300, 585), F(1745, 420), F(2290, 585)],
    buttons: [B(470, 586, 'door1', 'SUBMIT'), B(1690, 496, 'door2', 'VALIDER')],
    doors: [D(730, 380, 260, 'door1'), D(2100, 380, 260, 'door2')],
    hazards: [H(820, 660, 360, 60, 'ERREUR 422', 'form'), H(2400, 660, 100, 60, 'undefined')],
    enemies: [E(1400, 640, 1260, 1520, 50), E(2250, 640, 2140, 2370, 58)],
    checkpoints: [CP(1520, 640), CP(2350, 640)],
    exit: { x: 2720, y: 586 },
    decor: [
      { type: 'code', text: '<form>', x: 900, y: 240, size: 34, opacity: 0.14 },
      { type: 'code', text: 'required', x: 1660, y: 330, size: 20, opacity: 0.16 },
      { type: 'heading', text: '422', x: 1180, y: 200, size: 150, opacity: 0.05 },
      { type: 'hint', text: 'Monte sur le <button>', x: 400, y: 500 },
      { type: 'hint', text: 'La porte est verrouillée', x: 640, y: 330 },
      { type: 'hint', text: 'Le formulaire te repousse', x: 900, y: 600 },
    ],
  },

  /* ---------------------------------------------------------
     03 — La table de glace
     --------------------------------------------------------- */
  {
    id: 3,
    name: 'La table de glace',
    subtitle: 'Les &lt;td&gt; ne tiennent pas.',
    hint: 'Les cases du tableau s\'effondrent. Traverse sans t\'arrêter.',
    width: 3100,
    spawn: { x: 120, y: 586 },
    platforms: [
      P(0, 640, 420, 80, { kind: 'ground', tag: 'div' }),
      P(480, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(620, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(760, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(900, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(1040, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(1180, 640, 320, 80, { kind: 'ground', tag: 'div' }),
      P(1580, 520, 150, 26, { tag: 'div', kind: 'moving', move: { axis: 'y', amp: 80, speed: 0.8, phase: 0.4 } }),
      P(1800, 450, 160, 26, { tag: 'p' }),
      P(2020, 640, 340, 80, { kind: 'ground', tag: 'div' }),
      P(2440, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(2580, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(2720, 560, 130, 26, { tag: 'td', kind: 'crumble', crumble: true }),
      P(2880, 640, 220, 80, { kind: 'ground', tag: 'div' }),
    ],
    fragments: [F(545, 495), F(825, 495), F(1105, 495), F(1880, 390), F(2785, 495)],
    buttons: [],
    doors: [],
    hazards: [
      H(440, 660, 800, 60, 'undefined'),
      H(2390, 660, 550, 60, 'undefined'),
    ],
    enemies: [E(1360, 640, 1210, 1470, 60), E(1880, 450, 1830, 1930, 40)],
    checkpoints: [CP(1460, 640), CP(2300, 640)],
    exit: { x: 2990, y: 586 },
    decor: [
      { type: 'code', text: '<table>', x: 620, y: 250, size: 40, opacity: 0.12 },
      { type: 'code', text: '<tr><td>…</td></tr>', x: 1900, y: 180, size: 18, opacity: 0.12 },
      { type: 'heading', text: 'TD', x: 2500, y: 300, size: 120, opacity: 0.05 },
      { type: 'hint', text: 'Ne t\'arrête pas !', x: 520, y: 505 },
      { type: 'hint', text: 'Chaque case casse', x: 2350, y: 505 },
    ],
  },

  /* ---------------------------------------------------------
     04 — La pile de la page
     --------------------------------------------------------- */
  {
    id: 4,
    name: 'La pile de la page',
    subtitle: 'Monte dans les &lt;li&gt; avant la fermeture.',
    hint: 'Grimpe la pile. Les <details> s\'ouvrent sous tes pieds.',
    width: 2400,
    spawn: { x: 120, y: 586 },
    platforms: [
      P(0, 640, 420, 80, { kind: 'ground', tag: 'div' }),
      P(470, 570, 140, 24, { tag: 'li' }),
      P(650, 490, 140, 24, { tag: 'li' }),
      P(830, 410, 150, 26, { tag: 'details', kind: 'trap', trap: true }),
      P(1030, 330, 230, 26, { tag: 'div' }),
      P(1310, 250, 140, 24, { tag: 'li' }),
      P(1490, 170, 150, 26, { tag: 'details', kind: 'trap', trap: true }),
      P(1690, 160, 500, 26, { tag: 'div' }),
    ],
    fragments: [F(540, 510), F(720, 430), F(1090, 270), F(1380, 190), F(1620, 110)],
    buttons: [],
    doors: [],
    hazards: [],
    enemies: [E(1130, 330, 1060, 1230, 50), E(2050, 160, 1720, 2160, 62)],
    checkpoints: [CP(1180, 330), CP(1750, 160)],
    exit: { x: 2000, y: 106 },
    decor: [
      { type: 'code', text: '<ul>', x: 520, y: 300, size: 40, opacity: 0.12 },
      { type: 'code', text: '<details>', x: 1320, y: 330, size: 24, opacity: 0.14 },
      { type: 'heading', text: 'STACK', x: 760, y: 80, size: 100, opacity: 0.05 },
      { type: 'hint', text: 'Saute de <li> en <li>', x: 470, y: 510 },
      { type: 'hint', text: 'Ces plateformes sont piégées', x: 960, y: 270 },
      { type: 'hint', text: 'La sortie est en haut', x: 1880, y: 210 },
    ],
  },

  /* ---------------------------------------------------------
     05 — Le Grand Reset
     --------------------------------------------------------- */
  {
    id: 5,
    name: 'Le Grand Reset',
    subtitle: 'La page se réinitialise. Cours !',
    hint: 'Atteins le </html> avant que le reset ne submerge la page.',
    width: 2800,
    spawn: { x: 120, y: 586 },
    platforms: [
      P(0, 640, 460, 80, { kind: 'ground', tag: 'div' }),
      P(520, 550, 150, 26, { tag: 'div' }),
      P(700, 640, 300, 80, { kind: 'ground', tag: 'div' }),
      P(1040, 520, 140, 26, { tag: 'li', kind: 'moving', move: { axis: 'x', amp: 90, speed: 0.9, phase: 0 } }),
      P(1240, 440, 180, 26, { tag: 'p' }),
      P(1460, 640, 320, 80, { kind: 'ground', tag: 'div' }),
      P(1840, 520, 150, 26, { tag: 'div' }),
      P(2040, 430, 180, 26, { tag: 'p' }),
      P(2280, 340, 180, 26, { tag: 'div' }),
      P(2520, 280, 280, 26, { tag: 'div' }),
    ],
    fragments: [F(590, 480), F(1100, 450), F(1330, 370), F(1650, 585), F(1915, 450), F(2360, 270)],
    buttons: [
      B(560, 496, 'door1', 'RUN'),
      B(1290, 386, 'door2', 'BUILD'),
      B(1880, 466, 'door3', 'DEPLOY'),
    ],
    doors: [D(720, 380, 260, 'door1'), D(1480, 380, 260, 'door2'), D(2110, 210, 220, 'door3')],
    hazards: [],
    enemies: [E(900, 640, 760, 970, 62), E(1700, 640, 1540, 1740, 66), E(2660, 280, 2570, 2740, 50)],
    checkpoints: [CP(1380, 440), CP(2380, 340)],
    exit: { x: 2650, y: 226 },
    flood: { startY: 760, minY: 500, delay: 5, speed: 5.4 },
    decor: [
      { type: 'heading', text: 'RESET', x: 900, y: 90, size: 150, opacity: 0.055 },
      { type: 'code', text: '</html>', x: 2450, y: 180, size: 44, opacity: 0.2 },
      { type: 'code', text: 'git reset --hard', x: 1100, y: 320, size: 22, opacity: 0.14 },
      { type: 'hint', text: 'Le reset monte. Grimpe.', x: 150, y: 545 },
      { type: 'hint', text: '3 boutons. 3 portes.', x: 520, y: 430 },
      { type: 'hint', text: 'La sortie est tout en haut', x: 2300, y: 230 },
    ],
  },
];

export const TOTAL_FRAGMENTS = LEVELS.reduce((sum, level) => sum + level.fragments.length, 0);

export function getLevel(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}
