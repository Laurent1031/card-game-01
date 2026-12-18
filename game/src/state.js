// Lantern Duel — duel state and rules. Pure logic, no DOM.
import { buildDeck, seededRandom } from "./cards.js";

export const MAX_LIFE = 20;
export const HAND_LIMIT = 8;

function makeFighter(name, title, rand) {
  return {
    name, title,
    life: MAX_LIFE, shield: 0, burn: 0, burnTurns: 0,
    flames: 0, maxFlames: 0,
    deck: buildDeck(rand), hand: [], discard: [],
    lastSuit: null, chain: 0,
  };
}

export function newDuel(seed, difficulty) {
  const rand = seededRandom(seed);
  const state = {
    seed, difficulty, rand,
    turn: 1, phase: "title", // title | player | foe | over
    winner: null,
    player: makeFighter("You", "Lantern Keeper", rand),
    foe: makeFighter("Madame Vesper", "Dusk Duelist", rand),
    log: [], played: [], stats: { dealt: 0, taken: 0, cards: 0, bestChain: 0 },
    message: "",
  };
  for (let i = 0; i < 5; i++) { drawCard(state.player); drawCard(state.foe); }
  return state;
}

export function drawCard(fighter) {
  if (fighter.hand.length >= HAND_LIMIT) return null;
  if (fighter.deck.length === 0) {
    fighter.deck = fighter.discard.splice(0);
    for (let i = fighter.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fighter.deck[i], fighter.deck[j]] = [fighter.deck[j], fighter.deck[i]];
    }
  }
  const card = fighter.deck.pop();
  if (card) fighter.hand.push(card);
  return card;
}

export function startTurn(state, who) {
  const f = state[who];
  f.maxFlames = Math.min(8, f.maxFlames + 1);
  f.flames = f.maxFlames;
  f.lastSuit = null;
  f.chain = 0;
  const events = [];
  if (f.burnTurns > 0) {
    f.burnTurns -= 1;
    events.push(applyDamage(state, who, f.burn, "burn"));
    if (f.burnTurns === 0) f.burn = 0;
  }
  drawCard(f);
  return events;
}

export function applyDamage(state, targetKey, amount, source) {
  const f = state[targetKey];
  const blocked = Math.min(f.shield, amount);
  f.shield -= blocked;
  const through = amount - blocked;
  f.life = Math.max(0, f.life - through);
  if (targetKey === "foe") state.stats.dealt += through;
  else state.stats.taken += through;
  if (f.life <= 0 && !state.winner) {
    state.winner = targetKey === "foe" ? "player" : "foe";
    state.phase = "over";
  }
  return { type: "damage", target: targetKey, amount, blocked, through, source };
}

export function canPlay(state, who, card) {
  return state.phase === who && !state.winner && card.cost <= state[who].flames;
}

// Plays a card; returns a list of events for the renderer to animate.
export function playCard(state, who, uid) {
  const me = state[who];
  const foeKey = who === "player" ? "foe" : "player";
  const foe = state[foeKey];
  const idx = me.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return [];
  const card = me.hand[idx];
  if (!canPlay(state, who, card)) return [];
  me.hand.splice(idx, 1);
  me.flames -= card.cost;
  me.discard.push(card);
  const chained = me.lastSuit === card.suit;
  me.chain = chained ? me.chain + 1 : 1;
  me.lastSuit = card.suit;
  if (who === "player") {
    state.stats.cards += 1;
    state.stats.bestChain = Math.max(state.stats.bestChain, me.chain);
  }
  const events = [{ type: "play", who, card, chained, chain: me.chain }];
  const p = card.power;
  switch (card.kind) {
    case "damage": {
      let dmg = p;
      if (card.id === "flare" && chained) dmg += 3;
      if (card.id === "kite" && chained) dmg += 2;
      if (card.id === "reedwhip") { heal(me, 1); events.push({ type: "heal", target: who, amount: 1 }); }
      events.push(applyDamage(state, foeKey, dmg, card.id));
      if (card.id === "gust" && chained) { drawCard(me); events.push({ type: "draw", who, count: 1 }); }
      if (card.id === "cyclone" && chained) { drawCard(me); drawCard(me); events.push({ type: "draw", who, count: 2 }); }
      break;
    }
    case "shield":
      me.shield += p;
      events.push({ type: "shield", target: who, amount: p });
      break;
    case "ward":
      me.shield += p; drawCard(me);
      events.push({ type: "shield", target: who, amount: p }, { type: "draw", who, count: 1 });
      break;
    case "heal":
      heal(me, p);
      events.push({ type: "heal", target: who, amount: p });
      break;
    case "draw":
      for (let i = 0; i < p; i++) drawCard(me);
      events.push({ type: "draw", who, count: p });
      break;
    case "burn":
      foe.burn = Math.max(foe.burn, p);
      foe.burnTurns = 2;
      events.push({ type: "burn", target: foeKey, amount: p });
      break;
    case "surge":
      me.flames += p;
      events.push({ type: "surge", who, amount: p });
      if (card.id === "secondwind") { drawCard(me); events.push({ type: "draw", who, count: 1 }); }
      break;
    case "drain":
      events.push(applyDamage(state, foeKey, p, card.id));
      heal(me, p);
      events.push({ type: "heal", target: who, amount: p });
      break;
  }
  state.played.push({ who, card, chained });
  if (state.played.length > 6) state.played.shift();
  return events;
}

function heal(fighter, amount) {
  fighter.life = Math.min(MAX_LIFE, fighter.life + amount);
}

export function foeIntent(state) {
  const foe = state.foe;
  const affordable = foe.hand.filter((c) => c.cost <= Math.min(8, foe.maxFlames + 1));
  if (affordable.some((c) => c.kind === "damage" && c.power >= 6)) return "She is winding up a heavy strike.";
  if (foe.life <= 8 && affordable.some((c) => c.kind === "heal" || c.kind === "drain")) return "She eyes her mending cards.";
  if (affordable.some((c) => c.kind === "burn")) return "Cinders gather in her sleeve.";
  if (affordable.some((c) => c.kind === "shield" || c.kind === "ward")) return "She will likely raise a veil.";
  return "Her lantern sways, unreadable.";
}
