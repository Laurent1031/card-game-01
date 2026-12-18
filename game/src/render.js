// Lantern Duel — DOM rendering: title, table and end screens.
// Pure presentation: every interaction is delegated to handlers from main.js.
import { SUITS } from "./cards.js";
import { MAX_LIFE, foeIntent } from "./state.js";

const KIND_LABEL = {
  damage: "Strike",
  shield: "Veil",
  heal: "Mending",
  draw: "Tidecall",
  burn: "Cinder",
  surge: "Kindling",
  drain: "Leechlight",
  ward: "Ward",
};

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function sky() {
  const wrap = el("div", "sky");
  wrap.setAttribute("aria-hidden", "true");
  // Deterministic starfield: same sky every render, no flicker between turns.
  let seed = 20261218;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 90; i++) {
    const star = el("span", "star");
    star.style.left = `${(rand() * 100).toFixed(2)}%`;
    star.style.top = `${(rand() * 72).toFixed(2)}%`;
    star.style.animationDelay = `${(rand() * 2.6).toFixed(2)}s`;
    if (rand() > 0.82) {
      star.style.width = "5px";
      star.style.height = "5px";
    }
    wrap.append(star);
  }
  wrap.append(el("div", "moon"));
  return wrap;
}

// ---------------------------------------------------------------- cards ----
// opts: { extraClass, keyLabel, stateClass, onClick, onDblClick,
//         chainPreview (next chain count), costDim }
export function cardFace(card, opts = {}) {
  const suit = SUITS[card.suit] || SUITS.ember;
  const classes = ["card"];
  if (opts.extraClass) classes.push(opts.extraClass);
  if (opts.stateClass) classes.push(opts.stateClass);
  const node = el("article", classes.join(" "));
  node.dataset.uid = card.uid || card.id;
  node.dataset.suit = card.suit;
  node.style.setProperty("--suit", suit.color);
  node.style.setProperty("--suit-dark", suit.dark);
  node.setAttribute(
    "aria-label",
    `${card.name}, ${suit.name}, cost ${card.cost}. ${card.text}`,
  );
  if (opts.title) node.title = opts.title;

  const head = el("div", "card-head");
  const cost = el("span", "card-cost", String(card.cost));
  cost.title = `Costs ${card.cost} flame${card.cost === 1 ? "" : "s"}`;
  if (opts.costDim) {
    // v1.1: an unaffordable card greys its flame badge so the reason it
    // cannot be played is readable at a glance, not just from the dim card.
    cost.classList.add("unplayable");
    cost.style.filter = "grayscale(1)";
    cost.style.opacity = "0.55";
    cost.title = `Costs ${card.cost} flames — not enough flames`;
  }
  head.append(cost, el("span", "card-name", card.name));

  const art = el("div", "card-art");
  art.append(el("span", "card-glyph", suit.glyph), el("span", "card-lantern"));

  const body = el("div", "card-body");
  body.append(
    el("div", "card-kind", `${suit.name} · ${KIND_LABEL[card.kind] || card.kind}`),
    el("p", "card-text", card.text),
  );

  const foot = el("div", "card-foot");
  foot.append(
    el("span", "card-power", `✦ ${card.power}`),
    el("span", "card-suitmark", suit.glyph),
  );

  node.append(head, art, body, foot);

  if (opts.chainPreview) {
    // v1.1: chain preview — the selected card continues the current suit.
    const tag = el("div", "chain-tag", `CHAIN ×${opts.chainPreview} →`);
    tag.title = "Playing this card continues your chain";
    node.append(tag);
  }
  if (opts.keyLabel) node.append(el("span", "card-key", opts.keyLabel));
  if (opts.onClick) {
    node.setAttribute("role", "button");
    node.addEventListener("click", () => opts.onClick(card));
  }
  if (opts.onDblClick) {
    node.addEventListener("dblclick", () => opts.onDblClick(card));
  }
  return node;
}

export function cardBack() {
  const node = el("div", "card card-back");
  node.setAttribute("aria-label", "Face-down card");
  const label = el("div", null, "LANTERN");
  label.style.letterSpacing = "0.34em";
  label.style.fontSize = "11px";
  node.append(el("div", "back-moon", "☾"), el("div", "back-lantern"), label);
  return node;
}

// ---------------------------------------------------------------- title ----
export function renderTitle(root, handlers) {
  root.innerHTML = "";
  const screen = el("section", "screen title-screen");
  screen.append(sky());

  const hero = el("div", "title-hero");
  hero.append(
    el("div", "title-kicker", "A DUEL OF PAPER & FLAME"),
    el("h1", "game-title", "Lantern Duel"),
    el(
      "p",
      "title-sub",
      "Face Madame Vesper across a night-market table. Chain cards of one " +
        "suit to kindle combos, guard your flame, and snuff hers first — " +
        "both lanterns start at 20 life.",
    ),
  );
  screen.append(hero);

  const fan = el("div", "title-fan");
  const cards = handlers.fanCards || [];
  cards.forEach((card, i) => {
    const face = cardFace(card, { extraClass: "fan-card" });
    const mid = (cards.length - 1) / 2;
    face.style.transform = `rotate(${((i - mid) * 5).toFixed(1)}deg) translateY(${Math.abs(i - mid) * 7}px)`;
    fan.append(face);
  });
  screen.append(fan);

  // v1.1: suit legend — what each of the four suits is for, before turn one.
  const legend = el("div", "howto");
  legend.style.gridTemplateColumns = "repeat(4, auto)";
  legend.style.position = "relative";
  legend.style.zIndex = "2";
  for (const suit of Object.values(SUITS)) {
    const item = el("span");
    const glyph = el("b", null, `${suit.glyph} ${suit.name}`);
    glyph.style.color = suit.color;
    item.append(glyph, document.createTextNode(` — ${suit.blurb}`));
    legend.append(item);
  }
  screen.append(legend);

  const controls = el("div", "title-controls");
  const difficulty = el("div", "difficulty");
  for (const [value, label] of [["gentle", "Gentle"], ["duelist", "Duelist"]]) {
    const btn = el(
      "button",
      `btn btn-chip${handlers.difficulty === value ? " active" : ""}`,
      label,
    );
    btn.type = "button";
    btn.addEventListener("click", () => handlers.onDifficulty(value));
    difficulty.append(btn);
  }
  const start = el("button", "btn btn-primary", "🏮 Light the Lanterns");
  start.type = "button";
  start.addEventListener("click", () => handlers.onStart());
  controls.append(difficulty, start);
  screen.append(controls);

  const howto = el("div", "howto");
  const lines = [
    ["Flames", "grow by 1 each round (max 8) and pay card costs."],
    ["Chain", "play the same suit twice in a row for combo bonuses."],
    ["Shield", "blocks damage before it reaches your life."],
    ["Keys", "1–8 select · Enter play · E end turn · M mute · ←/→ browse."],
  ];
  for (const [head, text] of lines) {
    const line = el("span");
    line.append(el("b", null, `${head}: `), document.createTextNode(text));
    howto.append(line);
  }
  screen.append(howto);
  root.append(screen);
}

// ---------------------------------------------------------------- table ----
function fighterInfo(state, who) {
  const f = state[who];
  const isFoe = who === "foe";
  const info = el("div", "fighter-info");

  const portrait = el(
    "div",
    `portrait ${isFoe ? "foe-portrait" : "player-portrait"}`,
    isFoe ? "☾" : "🏮",
  );
  portrait.setAttribute("aria-hidden", "true");

  const main = el("div");
  main.append(
    el("div", "fighter-name", f.name),
    el("div", "fighter-title", f.title),
  );

  const lifeWrap = el("div", "life-wrap");
  const bar = el("div", "life-bar");
  const fill = el("div", "life-fill");
  fill.style.width = `${Math.max(0, Math.min(100, (f.life / MAX_LIFE) * 100))}%`;
  bar.append(fill);
  lifeWrap.append(bar, el("span", "life-label", `♥ ${f.life} / ${MAX_LIFE}`));
  if (f.shield > 0) {
    lifeWrap.append(el("span", "badge shield-badge", `🛡 Shield ${f.shield}`));
  }
  if (f.burnTurns > 0) {
    lifeWrap.append(
      el("span", "badge burn-badge", `🔥 Burn ${f.burn} ×${f.burnTurns}`),
    );
  }
  main.append(lifeWrap);

  if (isFoe) {
    main.append(el("div", "intent", `Intent: ${foeIntent(state)}`));
  }
  if (f.lastSuit && f.chain >= 1) {
    const suit = SUITS[f.lastSuit];
    const meter = el(
      "div",
      "chain-meter",
      `⛓ Chain ×${f.chain} · last suit ${suit ? suit.name : f.lastSuit}`,
    );
    if (suit) meter.style.color = suit.color;
    main.append(meter);
  }

  const flames = el("div", "flames");
  flames.title = `${f.flames} of ${f.maxFlames} flames`;
  const slots = Math.max(f.maxFlames, f.flames, 1);
  for (let i = 0; i < slots; i++) {
    flames.append(el("span", `flame${i < f.flames ? " lit" : ""}`, "♨"));
  }
  flames.append(el("span", "flame-count", `${f.flames}/${f.maxFlames} flames`));
  main.append(flames);

  info.append(portrait, main);
  return info;
}

export function renderTable(root, state, ui, handlers) {
  root.innerHTML = "";
  const screen = el("section", "screen table-screen");
  const player = state.player;
  const foe = state.foe;
  const selectedCard =
    player.hand.find((c) => c.uid === ui.selected) || null;
  const chainPreview =
    selectedCard && player.lastSuit === selectedCard.suit
      ? player.chain + 1
      : 0;

  // --- foe row ---
  const foeRow = el("div", "fighter-row foe-row");
  foeRow.append(fighterInfo(state, "foe"));
  const foeHand = el("div", "foe-hand");
  foe.hand.forEach((card, i) => {
    const back = cardBack();
    if (i > 0) back.style.marginLeft = "-30px";
    back.style.zIndex = String(i);
    foeHand.append(back);
  });
  foeHand.append(
    el("span", "deck-count", `🂠 Deck ${foe.deck.length} · Hand ${foe.hand.length}`),
  );
  foeRow.append(foeHand);
  screen.append(foeRow);

  // --- battlefield ---
  const field = el("div", "battlefield");
  const lane = el("div", "played-lane");
  if (state.played.length === 0) {
    lane.append(
      el("div", "lane-empty", "The table is bare. Play a card to light it."),
    );
  } else {
    for (const entry of state.played) {
      const wrap = el("div", `played-wrap${entry.who === "foe" ? " foe" : ""}`);
      wrap.append(cardFace(entry.card, { extraClass: "played-card" }));
      if (entry.chained) wrap.append(el("div", "chain-tag", "CHAIN"));
      wrap.append(
        el("div", "played-by", entry.who === "foe" ? "Vesper" : "You"),
      );
      lane.append(wrap);
    }
  }
  field.append(lane);

  const side = el("div", "field-side");
  const phaseText =
    state.phase === "player"
      ? "Your turn"
      : state.phase === "foe"
        ? "Madame Vesper's turn"
        : state.winner === "player"
          ? "Her lantern gutters…"
          : "Your lantern gutters…";
  side.append(el("div", "turn-banner", `Round ${state.turn} — ${phaseText}`));

  if (chainPreview) {
    // v1.1: chain preview banner beside the log, mirroring the card tag.
    const suit = SUITS[selectedCard.suit];
    const preview = el(
      "div",
      "chain-meter",
      `⛓ CHAIN PREVIEW ×${chainPreview} — ${selectedCard.name} continues ${suit.name}!`,
    );
    preview.style.color = suit.color;
    preview.style.textAlign = "center";
    side.append(preview);
  } else if (selectedCard) {
    const hint = el(
      "div",
      "chain-meter",
      `Selected: ${selectedCard.name} · ${selectedCard.cost} flame${selectedCard.cost === 1 ? "" : "s"}`,
    );
    hint.style.textAlign = "center";
    side.append(hint);
  }

  const log = el("div", "log");
  const lines = state.log.slice(-8);
  if (lines.length === 0) {
    log.append(el("div", "log-line", "The duel begins."));
  }
  for (const line of lines) {
    const row = el("div", "log-line", line);
    if (line.startsWith("—")) {
      // v1.1: round separators stand out from ordinary log lines.
      row.style.fontWeight = "bold";
      row.style.color = "#ffcf87";
      row.style.borderTop = "1px solid rgba(255,207,135,.35)";
      row.style.marginTop = "4px";
      row.style.paddingTop = "4px";
      row.style.textAlign = "center";
      row.style.letterSpacing = "0.08em";
    }
    log.append(row);
  }
  side.append(log);
  field.append(side);
  screen.append(field);

  // --- player row ---
  const playerRow = el("div", "fighter-row player-row");
  playerRow.append(fighterInfo(state, "player"));

  const hand = el("div", "player-hand");
  const overlap = player.hand.length > 6 ? -20 : 0;
  player.hand.forEach((card, i) => {
    const affordable = card.cost <= player.flames;
    const playable = state.phase === "player" && affordable && !state.winner;
    const isSelected = card.uid === ui.selected;
    const stateClass = [
      playable ? "playable" : "unplayable",
      isSelected ? "selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const face = cardFace(card, {
      stateClass,
      keyLabel: String(i + 1),
      costDim: !affordable,
      chainPreview: isSelected ? chainPreview : 0,
      title: playable
        ? "Click to select · double-click to play"
        : affordable
          ? "Wait for your turn"
          : `Needs ${card.cost} flames — you have ${player.flames}`,
      onClick: () => handlers.onCard(card),
      onDblClick: () => handlers.onPlay(card),
    });
    if (i > 0 && overlap) face.style.marginLeft = `${overlap}px`;
    hand.append(face);
  });
  if (player.hand.length === 0) {
    hand.append(el("div", "lane-empty", "Your hand is empty."));
  }
  playerRow.append(hand);

  const actions = el("div", "actions");
  const canPlaySelected =
    selectedCard &&
    state.phase === "player" &&
    selectedCard.cost <= player.flames &&
    !state.winner;
  const playBtn = el(
    "button",
    "btn btn-primary",
    selectedCard ? `▶ Play ${selectedCard.name}` : "▶ Play Card",
  );
  playBtn.type = "button";
  playBtn.disabled = !canPlaySelected;
  playBtn.title = "Play the selected card (Enter)";
  playBtn.addEventListener("click", () => {
    if (selectedCard) handlers.onPlay(selectedCard);
  });

  const endBtn = el("button", "btn btn-end", "End Turn ⏭");
  endBtn.type = "button";
  endBtn.disabled = state.phase !== "player" || Boolean(state.winner);
  endBtn.title = "End your turn (E)";
  endBtn.addEventListener("click", () => handlers.onEndTurn());

  const muteBtn = el(
    "button",
    "btn btn-chip",
    ui.muted ? "🔇 Muted (M)" : "🔊 Sound On (M)",
  );
  muteBtn.type = "button";
  muteBtn.addEventListener("click", () => handlers.onMute());

  const counts = el(
    "div",
    "deck-count",
    `🂠 Deck ${player.deck.length} · Discard ${player.discard.length}`,
  );
  counts.style.marginLeft = "0";
  counts.style.textAlign = "center";
  actions.append(playBtn, endBtn, muteBtn, counts);
  playerRow.append(actions);
  screen.append(playerRow);

  if (ui.banner) screen.append(el("div", "center-banner", ui.banner));
  root.append(screen);
}

// ------------------------------------------------------------------ end ----
export function renderEnd(root, state, handlers) {
  root.innerHTML = "";
  const won = state.winner === "player";
  const screen = el(
    "section",
    `screen end-screen ${won ? "win-screen" : "loss-screen"}`,
  );
  screen.append(sky());
  screen.append(el("div", `end-lantern ${won ? "lit-big" : "snuffed"}`));
  screen.append(el("h1", "end-title", won ? "VICTORY" : "DEFEAT"));
  screen.append(
    el(
      "p",
      "end-sub",
      won
        ? "Madame Vesper bows over her snuffed lantern. The night market " +
            "is yours, Lantern Keeper."
        : "Your lantern gutters and dies. Madame Vesper smiles into the " +
            "dark — light it again and take the rematch.",
    ),
  );

  const stats = el("div", "end-stats");
  const rows = [
    ["Rounds", state.turn],
    ["Damage dealt", state.stats.dealt],
    ["Damage taken", state.stats.taken],
    ["Cards played", state.stats.cards],
    ["Best chain", `×${state.stats.bestChain}`],
    ["Your life", `${state.player.life} / ${MAX_LIFE}`],
    ["Vesper's life", `${state.foe.life} / ${MAX_LIFE}`],
  ];
  for (const [label, value] of rows) {
    const row = el("div", "stat-row");
    row.append(el("span", null, label), el("b", null, String(value)));
    stats.append(row);
  }
  screen.append(stats);

  const controls = el("div", "title-controls");
  const again = el("button", "btn btn-primary", "🏮 Play Again");
  again.type = "button";
  again.addEventListener("click", () => handlers.onRestart());
  const title = el("button", "btn", "Title Screen");
  title.type = "button";
  title.addEventListener("click", () => handlers.onTitle());
  controls.append(again, title);
  screen.append(controls);
  root.append(screen);
}

// ------------------------------------------------------------ float text ----
// cls carries position (float-foe | float-player | float-chain) and, since
// v1.1, a category (damage | heal | shield | burn | draw | surge) that sets
// the colour and size: damage hits biggest, mending green, veils blue.
export function floatText(root, text, cls = "") {
  const host = root.querySelector(".screen") || root;
  const node = el("div", `float-text ${cls}`.trim(), text);

  if (cls.includes("float-foe")) {
    node.style.top = "16%";
    node.style.left = "36%";
  } else if (cls.includes("float-player")) {
    node.style.bottom = "34%";
    node.style.left = "36%";
  } else {
    node.style.top = "40%";
    node.style.left = "44%";
  }
  node.style.left = `calc(${node.style.left} + ${Math.round(Math.random() * 90 - 45)}px)`;

  if (cls.includes("damage")) {
    node.style.color = "#ff6a4d";
    node.style.fontSize = "52px";
  } else if (cls.includes("heal")) {
    node.style.color = "#8affa8";
    node.style.fontSize = "46px";
  } else if (cls.includes("shield")) {
    node.style.color = "#7fd0ff";
    node.style.fontSize = "44px";
  } else if (cls.includes("burn")) {
    node.style.color = "#ffb03c";
    node.style.fontSize = "42px";
  } else if (cls.includes("float-chain") || cls.includes("chain")) {
    node.style.color = "#ffd9a0";
    node.style.fontSize = "38px";
  } else if (cls.includes("draw") || cls.includes("surge")) {
    node.style.color = "#e8dcff";
    node.style.fontSize = "36px";
  }
  node.style.textShadow =
    "0 2px 12px rgba(0,0,0,.8), 0 0 22px rgba(255,170,60,.45)";

  host.append(node);
  setTimeout(() => node.remove(), 1300);
}
