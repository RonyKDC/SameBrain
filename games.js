// Game content and rules for Same Brain? Shared by the server only.
'use strict';
const QUESTIONS = require('./questions.json');

const ROUNDS = 5;

const GAMES = {
  same: { key: 'same', name: 'Same Brain', emoji: '🧠', secs: 15, coop: true,
    blurb: 'Answer the same silly questions. See how alike you think.' },
  guess: { key: 'guess', name: 'Guess Me', emoji: '🔮', secs: 20, coop: false,
    blurb: 'Answer for yourself, then guess their answer. Who reads minds better?' },
  meld: { key: 'meld', name: 'Mind Meld', emoji: '🪢', secs: 15, coop: true,
    blurb: 'Same category, twelve words. Pick the one they will pick.' },
  sprint: { key: 'sprint', name: 'Brain Sprint', emoji: '⚡', secs: 20, coop: false,
    blurb: 'Five quick puzzles. Most right answers wins, speed breaks ties.' }
};

// Most of these are tuned so that there is an "obvious" pick and a few sneaky ones.
const MELD = [
  ['A fruit', ['Apple', 'Banana', 'Mango', 'Orange', 'Strawberry', 'Grapes', 'Watermelon', 'Pineapple', 'Cherry', 'Peach', 'Lemon', 'Kiwi']],
  ['A colour', ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Purple', 'Orange', 'Pink', 'Grey', 'Brown', 'Gold']],
  ['An animal at the zoo', ['Lion', 'Elephant', 'Giraffe', 'Monkey', 'Tiger', 'Zebra', 'Penguin', 'Bear', 'Hippo', 'Panda', 'Crocodile', 'Flamingo']],
  ['A Lebanese dish', ['Tabbouleh', 'Hummus', 'Falafel', 'Shawarma', 'Manakish', 'Kibbeh', 'Fattoush', 'Knafeh', 'Mloukhieh', 'Mujaddara', 'Baba ghanoush', 'Fatteh']],
  ['A sport', ['Football', 'Basketball', 'Tennis', 'Swimming', 'Running', 'Volleyball', 'Boxing', 'Golf', 'Cycling', 'Skiing', 'Padel', 'Formula 1']],
  ['A city', ['Paris', 'London', 'New York', 'Dubai', 'Beirut', 'Rome', 'Tokyo', 'Istanbul', 'Barcelona', 'Cairo', 'Amman', 'Los Angeles']],
  ['Something in the kitchen', ['Fridge', 'Oven', 'Knife', 'Spoon', 'Kettle', 'Pan', 'Plate', 'Microwave', 'Sink', 'Cup', 'Toaster', 'Blender']],
  ['A pizza topping', ['Cheese', 'Pepperoni', 'Mushrooms', 'Olives', 'Peppers', 'Onion', 'Pineapple', 'Ham', 'Tomato', 'Chicken', 'Corn', 'Tuna']],
  ['Something at the beach', ['Sand', 'Sun', 'Waves', 'Umbrella', 'Towel', 'Ice cream', 'Shells', 'Sunscreen', 'Volleyball', 'Seagull', 'Sandcastle', 'Flip flops']],
  ['A job', ['Doctor', 'Teacher', 'Engineer', 'Chef', 'Pilot', 'Lawyer', 'Nurse', 'Police officer', 'Farmer', 'Artist', 'Driver', 'Programmer']],
  ['Something you take on holiday', ['Passport', 'Phone', 'Sunglasses', 'Charger', 'Camera', 'Swimsuit', 'Toothbrush', 'Book', 'Hat', 'Snacks', 'Headphones', 'Wallet']],
  ['A drink', ['Water', 'Coffee', 'Tea', 'Orange juice', 'Cola', 'Lemonade', 'Milk', 'Hot chocolate', 'Smoothie', 'Ayran', 'Jallab', 'Mint lemonade']],
  ['A musical instrument', ['Guitar', 'Piano', 'Drums', 'Violin', 'Flute', 'Oud', 'Trumpet', 'Saxophone', 'Harp', 'Darbuka', 'Cello', 'Harmonica']],
  ['Something with wheels', ['Car', 'Bicycle', 'Bus', 'Skateboard', 'Train', 'Truck', 'Motorbike', 'Scooter', 'Shopping cart', 'Wheelchair', 'Pram', 'Tractor']],
  ['Something cold', ['Ice', 'Snow', 'Ice cream', 'Fridge', 'Winter', 'Penguin', 'Freezer', 'Iceberg', 'Cold drink', 'Polar bear', 'Mountain', 'Air conditioning']],
  ['A breakfast food', ['Eggs', 'Bread', 'Cheese', 'Labneh', 'Pancakes', 'Croissant', 'Cereal', 'Olives', 'Foul', 'Zaatar', 'Toast', 'Yoghurt']],
  ['Something in the sky', ['Sun', 'Moon', 'Clouds', 'Stars', 'Bird', 'Plane', 'Rainbow', 'Kite', 'Helicopter', 'Lightning', 'Balloon', 'Drone']],
  ['A board or card game', ['Chess', 'Cards', 'Monopoly', 'Backgammon', 'Uno', 'Scrabble', 'Ludo', 'Dominoes', 'Tarneeb', 'Jenga', 'Checkers', 'Cluedo']],
  ['Something at a wedding', ['Cake', 'Dress', 'Rings', 'Dancing', 'Flowers', 'Music', 'Photos', 'Dabke', 'Speeches', 'Fireworks', 'Champagne', 'Tears']],
  ['A superpower', ['Flying', 'Invisibility', 'Teleporting', 'Super strength', 'Mind reading', 'Time travel', 'Healing', 'Super speed', 'X-ray vision', 'Talking to animals', 'Breathing underwater', 'Shape shifting']],
  ['Something in your bag', ['Phone', 'Keys', 'Wallet', 'Tissues', 'Charger', 'Gum', 'Pen', 'Sunglasses', 'Water bottle', 'Headphones', 'Lip balm', 'Receipts']],
  ['A planet or space thing', ['Earth', 'Mars', 'Moon', 'Sun', 'Jupiter', 'Saturn', 'Venus', 'Black hole', 'Comet', 'Galaxy', 'Asteroid', 'Neptune']],
  ['Something scary', ['Spiders', 'Snakes', 'Heights', 'The dark', 'Clowns', 'Ghosts', 'Exams', 'Dentist', 'Sharks', 'Public speaking', 'Monday', 'Low battery']],
  ['A dessert', ['Ice cream', 'Chocolate cake', 'Knafeh', 'Baklava', 'Cheesecake', 'Cookies', 'Tiramisu', 'Brownie', 'Muhallabieh', 'Donut', 'Crepe', 'Fruit salad']],
  ['Something green', ['Grass', 'Tree', 'Frog', 'Leaf', 'Cucumber', 'Lime', 'Broccoli', 'Money', 'Traffic light', 'Avocado', 'Parsley', 'Cactus']]
];

// ---------- seeded random ----------
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pickN(r, n, max) {
  const out = [];
  while (out.length < n) { const i = Math.floor(r() * max); if (!out.includes(i)) out.push(i); }
  return out;
}
function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- sprint puzzles ----------
function numOptions(r, answer, spread) {
  const set = new Set([answer]);
  let guard = 0;
  while (set.size < 4 && guard++ < 50) {
    const d = ri(r, 1, spread) * (r() < 0.5 ? -1 : 1);
    if (answer + d >= 0) set.add(answer + d);
  }
  let k = 1;
  while (set.size < 4) set.add(answer + spread + k++);
  return shuffle(r, [...set]);
}

const ODD_SETS = [
  ['🍎', '🍌', '🍇', '🍓', '🍍', '🥝', '🍒', '🍑'],
  ['🚗', '🚌', '🚲', '🚂', '🛵', '🚚', '🚜', '✈️'],
  ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨'],
  ['⚽', '🏀', '🎾', '🏐', '🏈', '⚾', '🎱', '🏓'],
  ['🎸', '🎹', '🥁', '🎺', '🎻', '🪗', '🎷', '🪕'],
  ['🌧️', '☀️', '⛈️', '❄️', '🌈', '🌪️', '🌤️', '🌫️'],
  ['🥕', '🥦', '🌽', '🥒', '🍆', '🧅', '🥔', '🫑']
];
const ODD_NAMES = ['fruit', 'vehicles', 'animals', 'balls', 'instruments', 'weather', 'vegetables'];
const COUNT_ITEMS = ['🐟', '⭐', '🍩', '🎈', '🦆', '🌵'];

function sprintPuzzle(r) {
  const type = ri(r, 0, 4);
  if (type === 0) { // arithmetic
    const op = ri(r, 0, 2);
    let a, b, ans, text;
    if (op === 0) { a = ri(r, 12, 79); b = ri(r, 11, 59); ans = a + b; text = a + ' + ' + b; }
    else if (op === 1) { a = ri(r, 40, 120); b = ri(r, 11, a - 5); ans = a - b; text = a + ' − ' + b; }
    else { a = ri(r, 3, 12); b = ri(r, 4, 13); ans = a * b; text = a + ' × ' + b; }
    const opts = numOptions(r, ans, op === 2 ? 8 : 10);
    return { kind: 'Quick maths', text: text + ' = ?', options: opts.map(String), answer: opts.indexOf(ans) };
  }
  if (type === 1) { // sequence
    const kind = ri(r, 0, 3);
    let seq, next;
    if (kind === 0) { const s = ri(r, 2, 20), d = ri(r, 3, 12); seq = [0, 1, 2, 3].map((i) => s + i * d); next = s + 4 * d; }
    else if (kind === 1) { const s = ri(r, 1, 4), m = ri(r, 2, 3); seq = [0, 1, 2, 3].map((i) => s * Math.pow(m, i)); next = s * Math.pow(m, 4); }
    else if (kind === 2) { const s = ri(r, 1, 5); seq = [0, 1, 2, 3].map((i) => (s + i) * (s + i)); next = (s + 4) * (s + 4); }
    else { // alternating "+b" then "×2"
      const a = ri(r, 1, 4), b = ri(r, 2, 5);
      seq = [a]; let v = a;
      for (let i = 0; i < 3; i++) { v = i % 2 === 0 ? v + b : v * 2; seq.push(v); }
      next = v * 2;
    }
    const opts = numOptions(r, next, Math.max(4, Math.round(next * 0.15)));
    return { kind: 'What comes next?', text: seq.join(', ') + ', ?', options: opts.map(String), answer: opts.indexOf(next) };
  }
  if (type === 2) { // odd one out
    const g = ri(r, 0, ODD_SETS.length - 1);
    let o = ri(r, 0, ODD_SETS.length - 1);
    if (o === g) o = (o + 1) % ODD_SETS.length;
    const three = pickN(r, 3, ODD_SETS[g].length).map((i) => ODD_SETS[g][i]);
    const odd = ODD_SETS[o][ri(r, 0, ODD_SETS[o].length - 1)];
    const opts = shuffle(r, three.concat([odd]));
    return { kind: 'Odd one out', text: 'Which one is not like the others?', options: opts, answer: opts.indexOf(odd), big: true, hint: ODD_NAMES[g] };
  }
  if (type === 3) { // biggest value
    const make = [
      () => { const d = ri(r, 2, 9), n = ri(r, 1, d - 1); return [n + '/' + d, n / d]; },
      () => { const p = ri(r, 5, 95); return [p + '%', p / 100]; },
      () => { const v = ri(r, 5, 95) / 100; return [String(v).replace(/^0/, '0'), v]; }
    ];
    let items, guard = 0;
    do {
      items = [0, 1, 2, 3].map(() => make[ri(r, 0, 2)]());
      guard++;
    } while (guard < 30 && (new Set(items.map((x) => x[1].toFixed(4))).size < 4));
    let best = 0;
    items.forEach((x, i) => { if (x[1] > items[best][1]) best = i; });
    return { kind: 'Biggest number', text: 'Which one is the biggest?', options: items.map((x) => x[0]), answer: best };
  }
  // count
  const target = COUNT_ITEMS[ri(r, 0, COUNT_ITEMS.length - 1)];
  const n = ri(r, 4, 9);
  const others = COUNT_ITEMS.filter((x) => x !== target);
  const row = [];
  for (let i = 0; i < n; i++) row.push(target);
  const fillers = ri(r, 6, 10);
  for (let i = 0; i < fillers; i++) row.push(others[ri(r, 0, others.length - 1)]);
  const opts = numOptions(r, n, 2);
  return { kind: 'Quick count', text: 'How many ' + target + ' ?', show: shuffle(r, row).join(''), options: opts.map(String), answer: opts.indexOf(n) };
}

// ---------- building a match's content ----------
function buildRounds(game, seed) {
  const r = rng(seed);
  if (game === 'same' || game === 'guess') {
    return pickN(r, ROUNDS, QUESTIONS.length).map((i) => ({ text: QUESTIONS[i].q, options: QUESTIONS[i].o, qid: i }));
  }
  if (game === 'meld') {
    return pickN(r, ROUNDS, MELD.length).map((i) => ({ text: MELD[i][0], options: shuffle(r, MELD[i][1]) }));
  }
  const out = [];
  for (let i = 0; i < ROUNDS; i++) out.push(sprintPuzzle(r));
  return out;
}

function dailyRounds(day) {
  const r = rng(seedFrom('daily-brain-' + day));
  const out = [];
  for (let i = 0; i < ROUNDS; i++) out.push(sprintPuzzle(r));
  return out;
}

// What a bot "answers" for one round.
function botTurn(game, round) {
  const n = round.options.length;
  const t = 2500 + Math.floor(Math.random() * 6000);
  if (game === 'sprint') {
    const right = Math.random() < 0.65;
    let c = round.answer;
    if (!right) c = (round.answer + 1 + Math.floor(Math.random() * (n - 1))) % n;
    return { choice: c, ms: t };
  }
  if (game === 'meld') { // bots lean towards the obvious first words of the original list
    const obvious = Math.random() < 0.5;
    return { choice: Math.floor(Math.random() * n), ms: t, obvious };
  }
  if (game === 'guess') return { choice: Math.floor(Math.random() * n), guess: Math.floor(Math.random() * n), ms: t };
  return { choice: Math.floor(Math.random() * n), ms: t };
}

// Strip what a player must not see before answering (the right answer of a puzzle).
function publicRound(game, round) {
  const out = { text: round.text, options: round.options };
  if (round.kind) out.kind = round.kind;
  if (round.show) out.show = round.show;
  if (round.big) out.big = true;
  return out;
}

module.exports = { ROUNDS, GAMES, buildRounds, dailyRounds, botTurn, publicRound, seedFrom, MELD };
