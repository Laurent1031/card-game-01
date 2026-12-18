// Lantern Duel — the card pool: four suits of light, each with a job.
// Ember strikes, Tide guards and draws, Grove mends and grows, Gale chains.
export const SUITS = {
  ember: { name: "Ember", glyph: "▲", color: "#ff7a3c", dark: "#7a2c10", blurb: "Strike hard" },
  tide:  { name: "Tide",  glyph: "●", color: "#3cb6ff", dark: "#104a7a", blurb: "Guard & draw" },
  grove: { name: "Grove", glyph: "◆", color: "#57d97a", dark: "#14532a", blurb: "Mend & grow" },
  gale:  { name: "Gale",  glyph: "✦", color: "#c792ff", dark: "#4a1e7a", blurb: "Chain combos" },
};

// kind: damage | shield | heal | draw | burn | surge | drain | ward
export const CARD_POOL = [
  { id: "spark",      name: "Spark Flick",    suit: "ember", cost: 1, kind: "damage", power: 3,  text: "Deal 3 damage." },
  { id: "lanternjaw", name: "Lantern Jaw",    suit: "ember", cost: 2, kind: "damage", power: 5,  text: "Deal 5 damage." },
  { id: "pyre",       name: "Festival Pyre",  suit: "ember", cost: 4, kind: "damage", power: 9,  text: "Deal 9 damage." },
  { id: "cinder",     name: "Cinder Hex",     suit: "ember", cost: 2, kind: "burn",   power: 2,  text: "Burn 2: foe takes 2 at each turn start, twice." },
  { id: "flare",      name: "Flare Bloom",    suit: "ember", cost: 3, kind: "damage", power: 6,  text: "Deal 6. +3 if your last card was Ember." },
  { id: "paperwall",  name: "Paper Wall",     suit: "tide",  cost: 1, kind: "shield", power: 5,  text: "Gain 5 shield." },
  { id: "moonglass",  name: "Moonglass Veil", suit: "tide",  cost: 2, kind: "shield", power: 8,  text: "Gain 8 shield." },
  { id: "undertow",   name: "Undertow",       suit: "tide",  cost: 2, kind: "draw",   power: 2,  text: "Draw 2 cards." },
  { id: "stillpond",  name: "Still Pond",     suit: "tide",  cost: 3, kind: "ward",   power: 6,  text: "Gain 6 shield and draw 1." },
  { id: "reedwhip",   name: "Reed Whip",      suit: "grove", cost: 1, kind: "damage", power: 2,  text: "Deal 2 damage and heal 1." },
  { id: "fireflies",  name: "Jar of Fireflies", suit: "grove", cost: 2, kind: "heal", power: 6,  text: "Restore 6 life." },
  { id: "oldpine",    name: "Old Pine Blessing", suit: "grove", cost: 3, kind: "heal", power: 9, text: "Restore 9 life." },
  { id: "sapling",    name: "Sapling Surge",  suit: "grove", cost: 2, kind: "surge",  power: 2,  text: "Gain 2 flames this turn." },
  { id: "leechlight", name: "Leechlight",     suit: "grove", cost: 3, kind: "drain",  power: 4,  text: "Drain 4: deal 4, restore 4." },
  { id: "gust",       name: "Rooftop Gust",   suit: "gale",  cost: 1, kind: "damage", power: 2,  text: "Deal 2. Draw 1 if chained." },
  { id: "kite",       name: "Kite Runner",    suit: "gale",  cost: 2, kind: "damage", power: 4,  text: "Deal 4. +2 if chained." },
  { id: "cyclone",    name: "Paper Cyclone",  suit: "gale",  cost: 4, kind: "damage", power: 7,  text: "Deal 7. Draw 2 if chained." },
  { id: "secondwind", name: "Second Wind",    suit: "gale",  cost: 1, kind: "surge",  power: 1,  text: "Gain 1 flame and draw 1." },
];

export function buildDeck(rand) {
  const deck = [];
  for (const card of CARD_POOL) {
    deck.push({ ...card, uid: card.id + "-a" });
    if (card.cost <= 3) deck.push({ ...card, uid: card.id + "-b" });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
