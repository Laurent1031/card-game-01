// Lantern Duel — DOM rendering: title, table, cards, end screens.
import { SUITS } from "./cards.js";
import { MAX_LIFE, foeIntent } from "./state.js";

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

export function cardFace(card, opts = {}) {
  const suit = SUITS[card.suit];
  const node = el("div", "card suit-" + card.suit + (opts.extraClass ? " " + opts.extraClass : ""));
  node.style.setProperty("--suit", suit.color);
  node.style.setProperty("--suit-dark", suit.dark);
  node.dataset.uid = card.uid;

  const head = el("div", "card-head");
  const cost = el("div", "card-cost", String(card.cost));
  cost.title = card.cost + " flames";
  const name = el("div", "card-name", card.name);
  head.append(cost, name);

  const art = el("div", "card-art");
  art.append(el("div", "card-glyph", suit.glyph));
  const lantern = el("div", "card-lantern");
  art.append(lantern);

  const body = el("div", "card-body");
  const kindLine = el("div", "card-kind", suit.name + " · " + kindLabel(card));
  const text = el("div", "card-text", card.text);
  body.append(kindLine, text);

  const foot = el("div", "card-foot");
  foot.append(el("span", "card-power", powerLabel(card)), el("span", "card-suitmark", suit.glyph));
  node.append(head, art, body, foot);
  if (opts.keyHint) node.append(el("div", "card-key", opts.keyHint));
  return node;
}

function kindLabel(card) {
  return { damage: "Strike", shield: "Guard", heal: "Mend", draw: "Draw", burn: "Burn", surge: "Surge", drain: "Drain", ward: "Ward" }[card.kind];
}

function powerLabel(card) {
  if (card.kind === "damage" || card.kind === "drain") return "⚔ " + card.power;
  if (card.kind === "shield" || card.kind === "ward") return "⛨ " + card.power;
  if (card.kind === "heal") return "✚ " + card.power;
  if (card.kind === "burn") return "♨ " + card.power + "×2";
  if (card.kind === "draw") return "🂡 +" + card.power;
  if (card.kind === "surge") return "♨ +" + card.power;
  return String(card.power);
}

export function cardBack() {
  const node = el("div", "card card-back");
  node.append(el("div", "back-moon", "☾"), el("div", "back-lantern"));
  return node;
}

function lifeBar(fighter) {
  const wrap = el("div", "life-wrap");
  const bar = el("div", "life-bar");
  const fill = el("div", "life-fill");
  fill.style.width = Math.max(0, (fighter.life / MAX_LIFE) * 100) + "%";
  bar.append(fill);
  const label = el("div", "life-label", "♥ " + fighter.life + " / " + MAX_LIFE);
  wrap.append(bar, label);
  if (fighter.shield > 0) wrap.append(el("span", "badge shield-badge", "⛨ " + fighter.shield));
  if (fighter.burnTurns > 0) wrap.append(el("span", "badge burn-badge", "♨ burn " + fighter.burn));
  return wrap;
}

function flames(fighter) {
  const wrap = el("div", "flames");
  for (let i = 0; i < Math.max(fighter.maxFlames, 1); i++) {
    wrap.append(el("span", "flame" + (i < fighter.flames ? " lit" : ""), "♨"));
  }
  wrap.append(el("span", "flame-count", fighter.flames + "/" + fighter.maxFlames));
  return wrap;
}

export function renderTitle(root, handlers) {
  root.replaceChildren();
  const screen = el("div", "screen title-screen");
  const sky = el("div", "sky");
  for (let i = 0; i < 26; i++) {
    const star = el("span", "star");
    star.style.left = ((i * 37) % 100) + "%";
    star.style.top = ((i * 23) % 55) + "%";
    star.style.animationDelay = (i % 7) * 0.4 + "s";
    sky.append(star);
  }
  const moon = el("div", "moon");
  const hero = el("div", "title-hero");
  hero.append(el("div", "title-kicker", "A DUEL OF PAPER AND FLAME"));
  hero.append(el("h1", "game-title", "LANTERN DUEL"));
  hero.append(el("p", "title-sub", "Outshine Madame Vesper. Chain suits, guard your light, and snuff her lantern before she snuffs yours."));
  const fan = el("div", "title-fan");
  handlers.fanCards.forEach((card, i) => {
    const node = cardFace(card, { extraClass: "fan-card" });
    node.style.transform = "rotate(" + (i - 2) * 9 + "deg) translateY(" + Math.abs(i - 2) * 12 + "px)";
    fan.append(node);
  });
  const controls = el("div", "title-controls");
  const start = el("button", "btn btn-primary", "⚔  Start the Duel");
  start.id = "start-btn";
  start.addEventListener("click", handlers.onStart);
  const diff = el("div", "difficulty");
  for (const [value, label] of [["gentle", "Gentle"], ["duelist", "Duelist"]]) {
    const b = el("button", "btn btn-chip" + (handlers.difficulty === value ? " active" : ""), label);
    b.addEventListener("click", () => handlers.onDifficulty(value));
    diff.append(b);
  }
  controls.append(start, diff);
  const how = el("div", "howto");
  how.innerHTML =
    "<div><b>♨ Flames</b> grow each turn — spend them to play cards.</div>" +
    "<div><b>Chain suits:</b> play the same suit twice in a turn for bonus effects.</div>" +
    "<div><b>Read her intent</b> under Madame Vesper's portrait, then counter it.</div>" +
    "<div><b>Keys:</b> 1–8 pick a card · Enter play · E end turn · M mute.</div>";
  screen.append(sky, moon, hero, fan, controls, how);
  root.append(screen);
}

export function renderTable(root, state, ui, handlers) {
  root.replaceChildren();
  const screen = el("div", "screen table-screen");

  // Opponent row
  const foeRow = el("div", "fighter-row foe-row");
  const foeInfo = el("div", "fighter-info");
  const portrait = el("div", "portrait foe-portrait", "☾");
  const foeText = el("div", "fighter-text");
  foeText.append(el("div", "fighter-name", state.foe.name), el("div", "fighter-title", state.foe.title));
  foeText.append(lifeBar(state.foe));
  foeText.append(el("div", "intent", "Intent: " + foeIntent(state)));
  foeInfo.append(portrait, foeText, flames(state.foe));
  const foeHand = el("div", "foe-hand");
  state.foe.hand.forEach(() => foeHand.append(cardBack()));
  foeHand.append(el("div", "deck-count", "🂠 " + state.foe.deck.length));
  foeRow.append(foeInfo, foeHand);

  // Battlefield
  const field = el("div", "battlefield");
  const playedLane = el("div", "played-lane");
  if (state.played.length === 0) {
    playedLane.append(el("div", "lane-empty", "The table is set. Your move, Keeper."));
  }
  for (const entry of state.played) {
    const wrap = el("div", "played-wrap " + entry.who);
    wrap.append(cardFace(entry.card, { extraClass: "played-card" }));
    wrap.append(el("div", "played-by", entry.who === "player" ? "You" : "Vesper"));
    if (entry.chained) wrap.append(el("div", "chain-tag", "CHAIN"));
    playedLane.append(wrap);
  }
  const side = el("div", "field-side");
  side.append(el("div", "turn-banner", state.phase === "player" ? "Your turn · Round " + state.turn : state.phase === "foe" ? "Vesper's turn…" : "Round " + state.turn));
  const log = el("div", "log");
  for (const line of state.log.slice(-5)) log.append(el("div", "log-line", line));
  side.append(log);
  field.append(playedLane, side);

  // Player row
  const playerRow = el("div", "fighter-row player-row");
  const playerInfo = el("div", "fighter-info");
  const pPortrait = el("div", "portrait player-portrait", "✦");
  const pText = el("div", "fighter-text");
  pText.append(el("div", "fighter-name", "You"), el("div", "fighter-title", "Lantern Keeper"));
  pText.append(lifeBar(state.player));
  if (state.player.chain > 1) pText.append(el("div", "chain-meter", "Chain ×" + state.player.chain));
  playerInfo.append(pPortrait, pText, flames(state.player));

  const hand = el("div", "player-hand");
  state.player.hand.forEach((card, i) => {
    const playable = state.phase === "player" && card.cost <= state.player.flames;
    const node = cardFace(card, {
      extraClass: (playable ? "playable" : "unplayable") + (ui.selected === card.uid ? " selected" : ""),
      keyHint: String(i + 1),
    });
    node.addEventListener("click", () => handlers.onCard(card.uid));
    node.addEventListener("dblclick", () => handlers.onPlay(card.uid));
    hand.append(node);
  });

  const actions = el("div", "actions");
  const playBtn = el("button", "btn btn-primary", "Play Card ⏎");
  playBtn.disabled = !(ui.selected && state.phase === "player");
  playBtn.addEventListener("click", () => ui.selected && handlers.onPlay(ui.selected));
  const endBtn = el("button", "btn btn-end", "End Turn (E) →");
  endBtn.id = "end-btn";
  endBtn.disabled = state.phase !== "player";
  endBtn.addEventListener("click", handlers.onEndTurn);
  const muteBtn = el("button", "btn btn-chip", ui.muted ? "🔇 Muted" : "🔊 Sound");
  muteBtn.addEventListener("click", handlers.onMute);
  actions.append(playBtn, endBtn, muteBtn);
  playerRow.append(playerInfo, hand, actions);

  screen.append(foeRow, field, playerRow);
  if (ui.banner) {
    const banner = el("div", "center-banner", ui.banner);
    screen.append(banner);
  }
  root.append(screen);
}

export function renderEnd(root, state, handlers) {
  root.replaceChildren();
  const won = state.winner === "player";
  const screen = el("div", "screen end-screen " + (won ? "win-screen" : "loss-screen"));
  const sky = el("div", "sky");
  for (let i = 0; i < 30; i++) {
    const star = el("span", "star");
    star.style.left = ((i * 41) % 100) + "%";
    star.style.top = ((i * 19) % 70) + "%";
    sky.append(star);
  }
  screen.append(sky, el("div", won ? "end-lantern lit-big" : "end-lantern snuffed"));
  screen.append(el("h1", "end-title", won ? "VICTORY" : "DEFEAT"));
  screen.append(el("p", "end-sub", won
    ? "Madame Vesper bows. Her lantern dims; yours burns on over the rooftops."
    : "Your lantern gutters out. Madame Vesper smiles into the dusk."));
  const stats = el("div", "end-stats");
  const rows = [
    ["Rounds", state.turn],
    ["Damage dealt", state.stats.dealt],
    ["Damage taken", state.stats.taken],
    ["Cards played", state.stats.cards],
    ["Best chain", "×" + state.stats.bestChain],
    ["Your life", state.player.life + " / " + MAX_LIFE],
    ["Vesper's life", state.foe.life + " / " + MAX_LIFE],
  ];
  for (const [k, v] of rows) {
    const row = el("div", "stat-row");
    row.append(el("span", "", k), el("b", "", String(v)));
    stats.append(row);
  }
  screen.append(stats);
  const again = el("button", "btn btn-primary", "↻  Duel Again");
  again.id = "again-btn";
  again.addEventListener("click", handlers.onRestart);
  const title = el("button", "btn btn-chip", "Title Screen");
  title.addEventListener("click", handlers.onTitle);
  const controls = el("div", "title-controls");
  controls.append(again, title);
  screen.append(controls);
  root.append(screen);
}

export function floatText(root, text, cls) {
  const node = el("div", "float-text " + (cls || ""), text);
  node.style.left = 42 + Math.random() * 16 + "%";
  node.style.top = cls && cls.includes("foe") ? "18%" : "62%";
  root.append(node);
  setTimeout(() => node.remove(), 1300);
}
