// Lantern Duel — game flow: title, duel, verdict; keyboard and mouse.
// Rules live in state.js, Vesper's brain in ai.js, pixels in render.js.
import { CARD_POOL } from "./cards.js";
import { newDuel, startTurn, playCard } from "./state.js";
import { planFoeTurn, foePlayOne } from "./ai.js";
import {
  renderTitle,
  renderTable,
  renderEnd,
  floatText,
} from "./render.js";
import { sfx } from "./audio.js";

const root = document.getElementById("app");

let difficulty = "duelist";
let state = null;
let selected = null; // uid of the highlighted hand card
let banner = null; // brief centre-screen announcement
let busy = false; // true while Vesper is playing her turn out
let timers = [];

function later(fn, ms) {
  const id = setTimeout(fn, ms);
  timers.push(id);
  return id;
}

function clearTimers() {
  for (const id of timers) clearTimeout(id);
  timers = [];
}

function fanCards() {
  // One showpiece per suit for the title fan.
  return ["flare", "moonglass", "fireflies", "kite"].map((id) => {
    const base = CARD_POOL.find((c) => c.id === id);
    return { ...base, uid: `fan-${id}` };
  });
}

function render() {
  if (!state || state.phase === "title") {
    renderTitle(root, {
      fanCards: fanCards(),
      difficulty,
      onDifficulty: (value) => {
        difficulty = value;
        render();
      },
      onStart: () => startDuel(),
    });
    return;
  }
  if (state.phase === "over" && !busy) {
    renderEnd(root, state, {
      onRestart: () => startDuel(),
      onTitle: showTitle,
    });
    return;
  }
  renderTable(
    root,
    state,
    { selected, banner, muted: sfx.muted },
    {
      onCard: selectCard,
      onPlay: (card) => playFromHand(card.uid),
      onEndTurn: endTurn,
      onMute: toggleMute,
    },
  );
}

function showTitle() {
  clearTimers();
  state = null;
  selected = null;
  banner = null;
  busy = false;
  render();
}

function toggleMute() {
  sfx.toggleMute();
  render();
}

const LOG_LIMIT = 60; // keep a longer tail so late-game chains stay reviewable

function log(line) {
  state.log.push(line);
  if (state.log.length > LOG_LIMIT) {
    state.log.splice(0, state.log.length - LOG_LIMIT);
  }
}

// v1.1: every turn opens with a separator line the renderer styles apart.
function logTurn(who) {
  log(
    who === "player"
      ? `— Round ${state.turn} · Your turn —`
      : `— Round ${state.turn} · Vesper —`,
  );
}

function announce(text, ms = 850) {
  banner = text;
  later(() => {
    if (banner === text) {
      banner = null;
      render();
    }
  }, ms);
}

function startDuel(seed = (Date.now() % 2147483647) >>> 0) {
  clearTimers();
  state = newDuel(seed, difficulty);
  selected = null;
  banner = null;
  busy = false;
  state.phase = "player";
  state.turn = 1;
  const events = startTurn(state, "player");
  log("Madame Vesper deals with a smile that does not reach her eyes.");
  logTurn("player");
  announce("🏮 Round 1 — Your turn");
  sfx.deal();
  render();
  present(events);
}

function selectCard(card) {
  if (!state || state.phase !== "player" || busy) return;
  selected = card.uid;
  render();
}

function playFromHand(uid) {
  if (!state || state.phase !== "player" || busy || state.winner) return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card || card.cost > state.player.flames) {
    // Selecting an unaffordable card still shows it (and its greyed badge).
    if (card) selectCard(card);
    return;
  }
  selected = null;
  const events = playCard(state, "player", uid);
  if (events.length === 0) return;
  render();
  present(events);
  if (state.winner) finishDuel();
}

function endTurn() {
  if (!state || state.phase !== "player" || busy || state.winner) return;
  selected = null;
  state.phase = "foe";
  busy = true;
  logTurn("foe");
  announce("☾ Madame Vesper's turn");
  sfx.turn();
  render();
  later(foeTurn, 700);
}

function foeTurn() {
  if (!state || state.winner) return;
  const events = startTurn(state, "foe");
  render();
  present(events);
  if (state.winner) {
    finishDuel();
    return;
  }
  const plan = planFoeTurn(state);
  // Planning scores chains by borrowing foe.lastSuit; reset it so her first
  // real card cannot inherit a phantom chain from the simulation.
  state.foe.lastSuit = null;
  state.foe.chain = 0;
  let step = 0;
  const playNext = () => {
    if (!state) return;
    if (state.winner) {
      finishDuel();
      return;
    }
    if (step >= plan.length) {
      later(beginPlayerTurn, 650);
      return;
    }
    const played = foePlayOne(state, plan[step]);
    step += 1;
    render();
    present(played);
    if (state.winner) {
      finishDuel();
      return;
    }
    // Gentle games breathe between Vesper's cards; duelist pace is brisker.
    later(playNext, difficulty === "gentle" ? 1050 : 780);
  };
  later(playNext, 550);
}

function beginPlayerTurn() {
  if (!state || state.winner) return;
  state.turn += 1;
  state.phase = "player";
  busy = false;
  selected = null;
  const events = startTurn(state, "player");
  logTurn("player");
  announce(`🏮 Round ${state.turn} — Your turn`);
  sfx.turn();
  render();
  present(events);
  if (state.winner) finishDuel();
}

function finishDuel() {
  // Hold the table for a beat so the final blow lands, then the verdict.
  busy = true;
  render();
  if (state.winner === "player") sfx.win();
  else sfx.lose();
  later(() => {
    busy = false;
    render();
  }, 1300);
}

// Turn rule events into log lines, floating numbers and sound.
// v1.1: floats carry a category class (damage/heal/shield/…) so the
// renderer can colour and size them by what actually happened.
function present(events) {
  if (!events || events.length === 0) return;
  const floats = [];
  let heardPlay = false;
  for (const ev of events) {
    const whoName = ev.who === "foe" ? "Vesper" : "You";
    const targetName = ev.target === "foe" ? "Vesper" : "You";
    const targetCls = ev.target === "foe" ? "float-foe" : "float-player";
    switch (ev.type) {
      case "play":
        heardPlay = true;
        log(
          `${whoName} played ${ev.card.name}` +
            (ev.chained ? ` — CHAIN ×${ev.chain}!` : "."),
        );
        if (ev.chained) {
          floats.push([`⛓ CHAIN ×${ev.chain}`, "float-chain chain"]);
          sfx.chain();
        }
        break;
      case "damage": {
        if (ev.source === "burn") {
          log(`🔥 Burn bites ${targetName === "You" ? "you" : "Vesper"} for ${ev.amount}.`);
        } else if (ev.through > 0) {
          log(
            `${targetName} take${targetName === "You" ? "" : "s"} ${ev.through} damage` +
              (ev.blocked > 0 ? ` (${ev.blocked} blocked by shield).` : "."),
          );
        } else {
          log(`🛡 ${targetName === "You" ? "Your" : "Vesper's"} shield absorbs all ${ev.amount}.`);
        }
        floats.push([
          ev.through > 0 ? `-${ev.through}` : `🛡 Blocked ${ev.blocked}`,
          `${targetCls} ${ev.source === "burn" ? "burn" : "damage"}`,
        ]);
        sfx.hit();
        break;
      }
      case "heal":
        log(`${targetName} restore${targetName === "You" ? "" : "s"} ${ev.amount} life.`);
        floats.push([`+${ev.amount} ♥`, `${targetCls} heal`]);
        sfx.heal();
        break;
      case "shield":
        log(`${targetName} gain${targetName === "You" ? "" : "s"} ${ev.amount} shield.`);
        floats.push([`+${ev.amount} 🛡`, `${targetCls} shield`]);
        sfx.shield();
        break;
      case "draw":
        log(`${whoName} draw${ev.who === "player" ? "" : "s"} ${ev.count} card${ev.count === 1 ? "" : "s"}.`);
        if (ev.who === "player") {
          floats.push([`Draw ${ev.count}`, "float-player draw"]);
        }
        break;
      case "burn":
        log(`🔥 ${targetName === "You" ? "You are" : "Vesper is"} burning for ${ev.amount}.`);
        floats.push([`🔥 Burn ${ev.amount}`, `${targetCls} burn`]);
        break;
      case "surge":
        log(`${whoName} gain${ev.who === "player" ? "" : "s"} ${ev.amount} flame${ev.amount === 1 ? "" : "s"}.`);
        if (ev.who === "player") {
          floats.push([`+${ev.amount} ♨`, "float-player surge"]);
        }
        break;
      default:
        break;
    }
  }
  if (heardPlay) sfx.play();
  // Re-render so the new log lines show, then float the numbers over it.
  render();
  floats.forEach(([text, cls], i) => {
    later(() => floatText(root, text, cls), i * 220);
  });
}

// ------------------------------------------------------------- keyboard ----
document.addEventListener("keydown", (event) => {
  const key = event.key;
  if (!state || state.phase === "title") {
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      startDuel();
    } else if (key === "g" || key === "G") {
      difficulty = "gentle";
      render();
    } else if (key === "d" || key === "D") {
      difficulty = "duelist";
      render();
    }
    return;
  }
  if (state.phase === "over") {
    if (key === "Enter" || key === "r" || key === "R") startDuel();
    else if (key === "Escape" || key === "t" || key === "T") showTitle();
    return;
  }
  if (key === "m" || key === "M") {
    toggleMute();
    return;
  }
  if (state.phase !== "player" || busy) return;
  const hand = state.player.hand;
  if (/^[1-8]$/.test(key)) {
    const card = hand[Number(key) - 1];
    if (card) selectCard(card);
  } else if (key === "ArrowLeft" || key === "ArrowRight") {
    event.preventDefault();
    if (hand.length === 0) return;
    const dir = key === "ArrowRight" ? 1 : -1;
    const idx = hand.findIndex((c) => c.uid === selected);
    const next =
      idx < 0
        ? dir > 0
          ? 0
          : hand.length - 1
        : (idx + dir + hand.length) % hand.length;
    selectCard(hand[next]);
  } else if (key === "Enter") {
    if (selected) playFromHand(selected);
  } else if (key === "e" || key === "E") {
    endTurn();
  }
});

// ------------------------------------------------- deterministic shots -----
// ?shot=title|table|win|loss — fixed scenes for screenshots and review.
function poolCard(id, uid) {
  const base = CARD_POOL.find((c) => c.id === id);
  return { ...base, uid: uid || `${id}-shot` };
}

function deckOf(count) {
  const deck = [];
  for (let i = 0; i < count; i++) {
    const base = CARD_POOL[i % CARD_POOL.length];
    deck.push({ ...base, uid: `deck-${i}-${base.id}` });
  }
  return deck;
}

function shotScene(kind) {
  clearTimers();
  busy = false;
  banner = null;
  if (kind === "title") {
    state = null;
    render();
    return;
  }
  state = newDuel(20261218, "duelist");
  const p = state.player;
  const f = state.foe;

  if (kind === "table") {
    state.phase = "player";
    state.turn = 4;
    p.life = 19;
    p.shield = 5;
    p.flames = 4;
    p.maxFlames = 4;
    p.lastSuit = "ember";
    p.chain = 2;
    p.hand = [
      poolCard("flare", "shot-flare"),
      poolCard("moonglass", "shot-moonglass"),
      poolCard("fireflies", "shot-fireflies"),
      poolCard("kite", "shot-kite"),
      poolCard("cinder", "shot-cinder"),
      poolCard("undertow", "shot-undertow"),
    ];
    p.deck = deckOf(18);
    p.discard = deckOf(4);
    f.life = 15;
    f.shield = 3;
    f.flames = 3;
    f.maxFlames = 3;
    f.hand = [
      poolCard("cinder", "foe-cinder"),
      poolCard("paperwall", "foe-paperwall"),
      poolCard("gust", "foe-gust"),
      poolCard("spark", "foe-spark"),
      poolCard("secondwind", "foe-secondwind"),
    ];
    f.deck = deckOf(16);
    f.discard = deckOf(5);
    state.played = [
      { who: "foe", card: poolCard("lanternjaw", "played-jaw"), chained: false },
      { who: "player", card: poolCard("spark", "played-spark"), chained: false },
      { who: "player", card: poolCard("flare", "played-flare"), chained: true },
    ];
    state.log = [
      "— Round 4 · Vesper —",
      "Vesper played Lantern Jaw.",
      "You take 2 damage (3 blocked by shield).",
      "— Round 4 · Your turn —",
      "You played Spark Flick.",
      "You played Flare Bloom — CHAIN ×2!",
      "Vesper takes 5 damage.",
    ];
    state.stats = { dealt: 5, taken: 1, cards: 2, bestChain: 2 };
    selected = "shot-kite";
  } else if (kind === "win") {
    state.phase = "over";
    state.winner = "player";
    state.turn = 7;
    p.life = 13;
    p.shield = 2;
    f.life = 0;
    f.shield = 0;
    state.stats = { dealt: 24, taken: 11, cards: 14, bestChain: 3 };
    selected = null;
  } else if (kind === "loss") {
    state.phase = "over";
    state.winner = "foe";
    state.turn = 6;
    p.life = 0;
    p.shield = 0;
    f.life = 6;
    f.shield = 0;
    state.stats = { dealt: 14, taken: 20, cards: 12, bestChain: 2 };
    selected = null;
  }
  render();
}

const shot = new URLSearchParams(window.location.search).get("shot");
if (shot && ["title", "table", "win", "loss"].includes(shot)) {
  shotScene(shot);
} else {
  showTitle();
}
