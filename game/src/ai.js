// Lantern Duel — Madame Vesper's brain: readable, counterable, not random.
import { canPlay, playCard, MAX_LIFE } from "./state.js";

function scoreCard(state, card) {
  const foe = state.foe;
  const player = state.player;
  const chained = foe.lastSuit === card.suit;
  let score = 0;
  switch (card.kind) {
    case "damage": {
      let dmg = card.power + (chained && card.id === "flare" ? 3 : 0) + (chained && card.id === "kite" ? 2 : 0);
      score = dmg * 2 + (dmg >= player.life + player.shield ? 100 : 0);
      break;
    }
    case "drain": score = card.power * 2 + (foe.life < MAX_LIFE - 3 ? card.power : 0); break;
    case "burn": score = player.burnTurns > 0 ? 2 : 9; break;
    case "heal": score = foe.life <= MAX_LIFE - card.power ? card.power * 1.6 : 1; break;
    case "shield": score = foe.shield < 4 ? card.power * 1.1 : 2; break;
    case "ward": score = (foe.shield < 4 ? card.power : 2) + 3; break;
    case "draw": score = foe.hand.length <= 4 ? 8 : 3; break;
    case "surge": score = foe.hand.some((c) => c.cost > foe.flames) ? 7 : 2; break;
  }
  if (chained) score += 2.5; // she loves a chain — and you can see it coming
  score -= card.cost * 0.4;
  return score;
}

// Returns the ordered list of uids she will play this turn.
export function planFoeTurn(state) {
  const plan = [];
  const simFlames = { value: state.foe.flames };
  const hand = [...state.foe.hand];
  let lastSuit = state.foe.lastSuit;
  for (let guard = 0; guard < 8; guard++) {
    const playable = hand.filter((c) => c.cost <= simFlames.value);
    if (playable.length === 0) break;
    playable.sort((a, b) => {
      const keepSuit = lastSuit;
      state.foe.lastSuit = keepSuit;
      return scoreCard(state, b) - scoreCard(state, a);
    });
    const pick = playable[0];
    if (state.difficulty === "gentle" && plan.length >= 2) break;
    plan.push(pick.uid);
    simFlames.value -= pick.cost;
    if (pick.kind === "surge") simFlames.value += pick.power;
    hand.splice(hand.indexOf(pick), 1);
    lastSuit = pick.suit;
    if (pick.kind === "heal" && state.foe.life > MAX_LIFE - 4) break;
  }
  return plan;
}

export function foePlayOne(state, uid) {
  const card = state.foe.hand.find((c) => c.uid === uid);
  if (!card || !canPlay(state, "foe", card)) return [];
  return playCard(state, "foe", uid);
}
