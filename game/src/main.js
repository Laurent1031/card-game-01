// Lantern Duel — game flow: title → duel → verdict, keyboard and mouse.
import { CARD_POOL } from "./cards.js";
import { newDuel, startTurn, playCard } from "./state.js";
import { planFoeTurn, foePlayOne } from "./ai.js";
import { renderTitle, renderTable, renderEnd, floatText } from "./render.js";
import { sfx } from "./audio.js";

const root = document.getElementById("app");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let difficulty = "duelist";
let state = null;
const ui = { selected: null, banner: "", muted: false };

function fanCards() {
  const ids = ["pyre", "moonglass", "fireflies", "cyclone", "lanternjaw"];
  return ids.map((id) => CARD_POOL.find((c) => c.id === id));
}

function showTitle() {
  state = null;
  renderTitle(root, {
    fanCards: fanCards(),
    difficulty,
    onDifficulty: (value) => { difficulty = value; showTitle(); },
    onStart: () => startDuel(Date.now() % 100000000),
  });
}

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

function startDuel(seed) {
  state = newDuel(seed, difficulty);
  ui.selected = null;
  state.phase = "player";
  const events = startTurn(state, "player");
  log("The duel begins. Round 1 — your flames are lit.");
  announce(events);
  sfx.deal();
  draw();
}

function draw() {
  if (!state) return showTitle();
  if (state.phase === "over") {
    renderEnd(root, state, {
      onRestart: () => startDuel(Date.now() % 100000000),
      onTitle: showTitle,
    });
    return;
  }
  renderTable(root, state, ui, {
    onCard: selectCard,
    onPlay: playSelected,
    onEndTurn: endPlayerTurn,
    onMute: () => { ui.muted = sfx.toggleMute(); draw(); },
  });
}

function selectCard(uid) {
  if (!state || state.phase !== "player") return;
  ui.selected = ui.selected === uid ? null : uid;
  sfx.deal();
  draw();
}

function announce(events) {
  for (const ev of events) {
    if (ev.type === "damage" && ev.through > 0) {
      floatText(root, "-" + ev.through, ev.target === "foe" ? "float-foe" : "float-player");
      sfx.hit();
    } else if (ev.type === "damage" && ev.blocked > 0) {
      floatText(root, "⛨ blocked", ev.target === "foe" ? "float-foe" : "float-player");
      sfx.shield();
    } else if (ev.type === "heal") {
      floatText(root, "+" + ev.amount + " ♥", ev.target === "foe" ? "float-foe heal" : "float-player heal");
      sfx.heal();
    } else if (ev.type === "shield") sfx.shield();
    else if (ev.type === "play" && ev.chained) { floatText(root, "CHAIN ×" + ev.chain, "float-chain"); sfx.chain(); }
  }
}

function describe(events, who) {
  for (const ev of events) {
    if (ev.type === "play") log((who === "player" ? "You play " : "Vesper plays ") + ev.card.name + (ev.chained ? " (chain ×" + ev.chain + ")" : "") + ".");
    if (ev.type === "damage" && ev.through > 0) log((ev.target === "foe" ? "Vesper" : "You") + " take" + (ev.target === "foe" ? "s" : "") + " " + ev.through + " damage.");
    if (ev.type === "burn") log((ev.target === "foe" ? "Vesper is" : "You are") + " burning.");
  }
}

function playSelected(uid) {
  if (!state || state.phase !== "player") return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card || card.cost > state.player.flames) {
    ui.banner = "Not enough flames ♨";
    draw();
    setTimeout(() => { ui.banner = ""; draw(); }, 900);
    return;
  }
  const events = playCard(state, "player", uid);
  ui.selected = null;
  sfx.play();
  describe(events, "player");
  draw();
  announce(events);
  if (state.phase === "over") setTimeout(finish, 900);
}

function endPlayerTurn() {
  if (!state || state.phase !== "player") return;
  ui.selected = null;
  state.phase = "foe";
  sfx.turn();
  const burnEvents = startTurn(state, "foe");
  describe(burnEvents, "foe");
  draw();
  announce(burnEvents);
  if (state.phase === "over") return setTimeout(finish, 900);
  const plan = planFoeTurn(state);
  let i = 0;
  const step = () => {
    if (state.phase === "over") return setTimeout(finish, 900);
    if (i >= plan.length) {
      state.turn += 1;
      state.phase = "player";
      const events = startTurn(state, "player");
      log("Round " + state.turn + " — your turn.");
      draw();
      announce(events);
      if (state.phase === "over") setTimeout(finish, 900);
      return;
    }
    const events = foePlayOne(state, plan[i]);
    i += 1;
    if (events.length) {
      sfx.play();
      describe(events, "foe");
      draw();
      announce(events);
    }
    setTimeout(step, 850);
  };
  setTimeout(step, 700);
}

function finish() {
  if (state.winner === "player") sfx.win(); else sfx.lose();
  draw();
}

document.addEventListener("keydown", (event) => {
  if (!state) {
    if (event.key === "Enter" || event.key === " ") startDuel(Date.now() % 100000000);
    return;
  }
  if (state.phase === "over") {
    if (event.key === "Enter") startDuel(Date.now() % 100000000);
    return;
  }
  if (event.key >= "1" && event.key <= "8") {
    const card = state.player.hand[Number(event.key) - 1];
    if (card) selectCard(card.uid);
  } else if (event.key === "Enter" && ui.selected) playSelected(ui.selected);
  else if (event.key === "e" || event.key === "E") endPlayerTurn();
  else if (event.key === "m" || event.key === "M") { ui.muted = sfx.toggleMute(); draw(); }
  else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const hand = state.player.hand;
    if (!hand.length) return;
    const dir = event.key === "ArrowRight" ? 1 : -1;
    const cur = hand.findIndex((c) => c.uid === ui.selected);
    const next = hand[(cur + dir + hand.length) % hand.length];
    selectCard(next.uid);
  }
});

// Deterministic scenes for screenshots: real renders of the game's own code.
function shotScene(name) {
  if (name === "title") return showTitle();
  state = newDuel(20261218, "duelist");
  state.phase = "player";
  startTurn(state, "player");
  state.player.maxFlames = 5;
  state.player.flames = 4;
  state.foe.maxFlames = 4;
  state.foe.flames = 1;
  state.player.life = 19;
  state.player.shield = 5;
  state.foe.life = 15;
  state.foe.shield = 3;
  state.turn = 4;
  const pick = (id) => ({ ...CARD_POOL.find((c) => c.id === id), uid: id + "-shot" });
  state.player.hand = [pick("flare"), pick("moonglass"), pick("fireflies"), pick("kite"), pick("cinder"), pick("undertow")];
  state.foe.hand = [pick("pyre"), pick("paperwall"), pick("gust"), pick("oldpine"), pick("spark")];
  state.played = [
    { who: "foe", card: pick("lanternjaw"), chained: false },
    { who: "player", card: pick("spark"), chained: false },
    { who: "player", card: pick("flare"), chained: true },
  ];
  state.log = ["Vesper plays Lantern Jaw.", "You take 5 damage.", "You play Spark Flick.", "Vesper takes 3 damage.", "You play Flare Bloom (chain ×2)."];
  ui.selected = "kite-shot";
  if (name === "table") return draw();
  state.phase = "over";
  state.stats = { dealt: 24, taken: 11, cards: 14, bestChain: 3 };
  state.turn = 7;
  if (name === "win") { state.winner = "player"; state.foe.life = 0; state.player.life = 13; }
  if (name === "loss") { state.winner = "foe"; state.player.life = 0; state.foe.life = 6; state.stats = { dealt: 14, taken: 20, cards: 12, bestChain: 2 }; }
  draw();
}

if (shot) shotScene(shot);
else showTitle();
