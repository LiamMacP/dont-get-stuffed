export type Look = { coat: number; face: number; hat: number; colour: number };
export type Part = keyof Look;
export type Category = Exclude<Part, 'colour'>;
export type Item = {
  key: string;
  part: Category;
  style: number;
  name: string;
  price: number;
  line: string;
};

const hats = [
  'Santa',
  'Antlers',
  'Top hat',
  'Pudding',
  'Crown',
  'Bobble',
  'Chef',
  'Elf',
  'Spruce',
  'Fried egg',
  'Wizard',
  'Shark',
  'UFO',
  'Dragon',
  'Disco',
];
const faces = [
  'Natural',
  'Shades',
  'Specs',
  'Tash',
  'Hearts',
  'Pirate',
  'Superstar',
  'Monocle',
  '3D specs',
  'Clown',
  'Snorkel',
  'Visor',
  'Butterfly',
];
const coats = [
  'Chestnut',
  'Snowy',
  'Peacock',
  'Plum',
  'Ginger',
  'Mint',
  'Aurora',
  'Midnight',
  'Melon',
  'Bumble',
  'Sprinkles',
  'Phoenix',
  'Galaxy',
  'Gold',
];
const colours = [
  ['Red', '#ed2332', '#ad1434', '#ff7555', '#148c54'],
  ['Blue', '#09b5c9', '#087b9e', '#6bf4fd', '#db2940'],
  ['Purple', '#a358e9', '#7130b4', '#e89cff', '#e7631b'],
  ['Green', '#12a962', '#076553', '#71edaa', '#9644ce'],
  ['Gold', '#ffb11a', '#cb4e10', '#fff692', '#164485'],
  ['Pink', '#ff5d99', '#c62569', '#ffe8ef', '#7231ae'],
];
const stock: Record<Category, Item[]> = {
  hat: [
    {
      key: 'toque',
      part: 'hat',
      style: 6,
      name: 'Sous chef',
      price: 20,
      line: 'Hide in plain sight. Ask for a pay rise.',
    },
    {
      key: 'elf',
      part: 'hat',
      style: 7,
      name: 'Head elf',
      price: 65,
      line: 'One tiny bell. Absolutely no stealth.',
    },
    {
      key: 'tree',
      part: 'hat',
      style: 8,
      name: 'Oh, fir!',
      price: 150,
      line: 'All lit up and legging it.',
    },
    {
      key: 'egg',
      part: 'hat',
      style: 9,
      name: 'Sunny side',
      price: 175,
      line: 'A breakfast disguise. Flawless logic.',
    },
    {
      key: 'wizard',
      part: 'hat',
      style: 10,
      name: 'Gizzard',
      price: 250,
      line: 'Turns a chef into a very cross chef.',
    },
    {
      key: 'shark',
      part: 'hat',
      style: 11,
      name: 'Fin-ished',
      price: 340,
      line: 'Just when it was safe to go back in the gravy.',
    },
    {
      key: 'ufo',
      part: 'hat',
      style: 12,
      name: 'Takeaway',
      price: 475,
      line: 'Beam me up. Leave the trimmings.',
    },
    {
      key: 'dragon',
      part: 'hat',
      style: 13,
      name: 'Dragon',
      price: 650,
      line: 'Breathes fire. Still terrified of ovens.',
    },
    {
      key: 'disco',
      part: 'hat',
      style: 14,
      name: 'Disco ball',
      price: 900,
      line: 'Staying alive is the whole point.',
    },
  ],
  face: [
    {
      key: 'hearts',
      part: 'face',
      style: 4,
      name: 'Lovebird',
      price: 12,
      line: 'For the turkey who only has eyes for you.',
    },
    {
      key: 'pirate',
      part: 'face',
      style: 5,
      name: 'Captain',
      price: 45,
      line: 'Aye, aye. Just the one, actually.',
    },
    {
      key: 'star',
      part: 'face',
      style: 6,
      name: 'Showbiz',
      price: 100,
      line: 'The star of the show. Definitely off the menu.',
    },
    {
      key: 'monocle',
      part: 'face',
      style: 7,
      name: 'Lord Peck',
      price: 125,
      line: 'One does not care to be carved.',
    },
    {
      key: 'cinema',
      part: 'face',
      style: 8,
      name: '3D specs',
      price: 180,
      line: 'That chef looks awfully close.',
    },
    {
      key: 'clown',
      part: 'face',
      style: 9,
      name: 'Honk!',
      price: 245,
      line: 'A red nose. No sleigh licence.',
    },
    {
      key: 'snorkel',
      part: 'face',
      style: 10,
      name: 'Deep dip',
      price: 325,
      line: 'Prepared for a sudden flood of gravy.',
    },
    {
      key: 'visor',
      part: 'face',
      style: 11,
      name: 'Turbo',
      price: 480,
      line: 'Calculating the fastest route past the sprouts.',
    },
    {
      key: 'mask',
      part: 'face',
      style: 12,
      name: 'Flutter',
      price: 720,
      line: 'A mystery guest at the Christmas ball.',
    },
  ],
  coat: [
    {
      key: 'mint',
      part: 'coat',
      style: 5,
      name: 'Candy cane',
      price: 35,
      line: 'Mint condition. Slightly ruffled.',
    },
    {
      key: 'aurora',
      part: 'coat',
      style: 6,
      name: 'Aurora',
      price: 110,
      line: 'Northern lights at full flight.',
    },
    {
      key: 'night',
      part: 'coat',
      style: 7,
      name: 'Black tie',
      price: 210,
      line: 'Dressed for dinner. A terrible misunderstanding.',
    },
    {
      key: 'melon',
      part: 'coat',
      style: 8,
      name: 'Melon',
      price: 225,
      line: 'A slice of summer. In a blizzard.',
    },
    {
      key: 'bee',
      part: 'coat',
      style: 9,
      name: 'Bumble',
      price: 305,
      line: 'The only turkey with a pollen allergy.',
    },
    {
      key: 'icing',
      part: 'coat',
      style: 10,
      name: 'Sprinkles',
      price: 390,
      line: 'An ambitious attempt to pass as dessert.',
    },
    {
      key: 'phoenix',
      part: 'coat',
      style: 11,
      name: 'Phoenix',
      price: 525,
      line: 'Back from the ashes. Still running.',
    },
    {
      key: 'galaxy',
      part: 'coat',
      style: 12,
      name: 'Galaxy',
      price: 775,
      line: 'A long way from the nearest dinner table.',
    },
    {
      key: 'bullion',
      part: 'coat',
      style: 13,
      name: 'Gold rush',
      price: 1000,
      line: 'A thousand biscuits. Worth every crumb.',
    },
  ],
};
const items = Object.values(stock).flat();
// Outfit numbers are saved with every score. Keep the two original
// ranges first, then add new combinations in catalogue order. The six
// colours are consecutive, so only index each base outfit once.
const bases = coats.length * faces.length * hats.length;
const count = bases * colours.length;
const order = new Uint16Array(bases),
  positions = new Uint16Array(bases);
const key = (coat: number, face: number, hat: number) =>
  (coat * faces.length + face) * hats.length + hat;
let used = 0;
for (const [nc, nf, nh] of [
  [5, 4, 6],
  [8, 7, 9],
  [coats.length, faces.length, hats.length],
])
  for (let coat = 0; coat < nc; coat++)
    for (let face = 0; face < nf; face++)
      for (let hat = 0; hat < nh; hat++) {
        const k = key(coat, face, hat);
        if (positions[k]) continue;
        order[used] = k;
        positions[k] = ++used;
      }
function index({ coat, face, hat, colour }: Look) {
  if (!coats[coat] || !faces[face] || !hats[hat] || !colours[colour]) return;
  return (positions[key(coat, face, hat)] - 1) * colours.length + colour;
}
function look(id: number): Look | undefined {
  if (!Number.isInteger(id) || id < 0 || id >= count) return;
  const k = order[Math.floor(id / colours.length)],
    pair = Math.floor(k / hats.length);
  return {
    coat: Math.floor(pair / faces.length),
    face: pair % faces.length,
    hat: k % hats.length,
    colour: id % colours.length,
  };
}
export const Wardrobe = { hats, faces, coats, colours, count, look, index, stock, items };
