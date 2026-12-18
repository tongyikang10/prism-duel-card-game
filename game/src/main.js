// Prism Duel entry point: input (mouse + keyboard), the AI turn loop with
// paced card plays, event-to-sound/floater wiring, stage scaling, and the
// ?shot=title|play|win|lose scenes used for the entry screenshots. The scenes
// stage real engine state, so a screenshot is the game itself, not a mock-up.
import { newGame, playCard, endTurn, aiChoose, setAffinities, log } from './engine.js';
import { CARD_BY_ID } from './cards.js';
import { render, showTitle, showEnd, hideOverlay, floater, shakeStage } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
let difficulty = 'adept';
let state = newGame({ difficulty, seed });
let ui = { selected: 0, busy: false, muted: false };
let screen = 'title'; // title | battle (win/lose live in state.winner)

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  document.getElementById('stage').style.transform =
    `translate(-50%, -50%) scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

function draw() { render(state, { ...ui, muted: isMuted() }); }

function applyEvents(events) {
  for (const e of events ?? []) {
    if (e.type === 'play') sfx.play();
    else if (e.type === 'hit' || e.type === 'burn-tick' || e.type === 'venom-tick' || e.type === 'fatigue') {
      floater(e.side, `−${e.amount}`, e.type === 'hit' ? '#ff5c7a' : '#ffb03c');
      sfx.hit();
      if (e.amount >= 8) shakeStage();
    } else if (e.type === 'shield-hit') floater(e.side, `🛡 −${e.amount}`, '#a8dcff');
    else if (e.type === 'shield') { floater(e.side, `+${e.amount} 🛡`, '#a8dcff'); sfx.shield(); }
    else if (e.type === 'heal') { floater(e.side, `+${e.amount} ♥`, '#7be495'); sfx.heal(); }
    else if (e.type === 'burn' || e.type === 'venom') { floater(e.side, e.type === 'burn' ? '🔥 Burn!' : '☠ Venom!', '#ffb03c'); sfx.burn(); }
    else if (e.type === 'draw' && e.side === 'player') sfx.draw();
  }
}

function maybeEnd() {
  if (!state.winner) return false;
  ui.busy = true;
  draw();
  setTimeout(() => {
    showEnd(state);
    if (state.winner === 'player') sfx.win(); else sfx.lose();
  }, 900);
  return true;
}

function tryPlay(index) {
  if (screen !== 'battle' || ui.busy || state.turn !== 'player' || state.winner) return;
  const card = state.player.hand[index];
  if (!card) return;
  if (card.cost > state.player.energy) { sfx.denied(); floater('player', 'Not enough ⚡', '#ffd93c'); return; }
  const events = playCard(state, 'player', index);
  ui.selected = Math.min(ui.selected, Math.max(0, state.player.hand.length - 1));
  draw();
  applyEvents(events);
  maybeEnd();
}

function playerEndTurn() {
  if (screen !== 'battle' || ui.busy || state.turn !== 'player' || state.winner) return;
  ui.busy = true;
  sfx.turn();
  const events = endTurn(state);
  draw();
  applyEvents(events);
  if (maybeEnd()) return;
  setTimeout(aiStep, 850);
}

function aiStep() {
  if (state.winner) { maybeEnd(); return; }
  const index = aiChoose(state);
  if (index === -1) {
    const events = endTurn(state);
    ui.busy = false;
    ui.selected = 0;
    draw();
    applyEvents(events);
    sfx.turn();
    maybeEnd();
    return;
  }
  const events = playCard(state, 'ai', index);
  draw();
  applyEvents(events);
  if (maybeEnd()) return;
  setTimeout(aiStep, 1050);
}

function startDuel() {
  state = newGame({ difficulty, seed: Math.floor(Math.random() * 1e9) });
  screen = 'battle';
  ui = { selected: 0, busy: false, muted: isMuted() };
  hideOverlay();
  sfx.click();
  draw();
}

// ---- input: clicks delegate from the stage, keys mirror every button ----
document.getElementById('stage').addEventListener('click', (ev) => {
  const diffBtn = ev.target.closest('[data-diff]');
  if (diffBtn) { difficulty = diffBtn.dataset.diff; sfx.click(); showTitle(difficulty); return; }
  if (ev.target.closest('#start-btn') || ev.target.closest('#again-btn')) { startDuel(); return; }
  if (ev.target.closest('#end-turn')) { playerEndTurn(); return; }
  if (ev.target.closest('#restart-btn')) { screen = 'title'; showTitle(difficulty); draw(); return; }
  if (ev.target.closest('#mute-btn')) { setMuted(!isMuted()); draw(); return; }
  const cardEl = ev.target.closest('#hand .card');
  if (cardEl) tryPlay(Number(cardEl.dataset.index));
});

addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); draw(); return; }
  if (screen === 'title') {
    if (key === 'enter' || key === ' ') { ev.preventDefault(); startDuel(); }
    return;
  }
  if (state.winner) { if (key === 'r' || key === 'enter') startDuel(); return; }
  if (key >= '1' && key <= '7') tryPlay(Number(key) - 1);
  else if (key === 'arrowleft') { ui.selected = Math.max(0, ui.selected - 1); draw(); }
  else if (key === 'arrowright') { ui.selected = Math.min(state.player.hand.length - 1, ui.selected + 1); draw(); }
  else if (key === 'enter') tryPlay(ui.selected);
  else if (key === 'e' || key === ' ') { ev.preventDefault(); playerEndTurn(); }
  else if (key === 'r') { screen = 'title'; showTitle(difficulty); draw(); }
});

// ---- screenshot scenes (?shot=…): staged through the real engine state ----
function give(side, ids) {
  state[side].hand = ids.map((id, i) => ({ ...CARD_BY_ID[id], uid: `shot-${side}-${i}` }));
}
function played(side, id) { state.lastPlayed[side] = { ...CARD_BY_ID[id], uid: `shot-${id}` }; }

function stageShot(name) {
  state = newGame({ difficulty: 'adept', seed: 7 });
  screen = 'battle';
  if (name === 'title') { screen = 'title'; draw(); showTitle('adept'); return; }
  if (name === 'play') {
    state.round = 4; setAffinities(state); // you: storm, Vex: fire (Water hits +2)
    Object.assign(state.player, { hp: 23, shield: 6, energy: 4, maxEnergy: 6 });
    Object.assign(state.ai, { hp: 18, shield: 4, energy: 2, maxEnergy: 6 });
    state.ai.status.burn = 1; state.player.status.venom = 1;
    give('player', ['spark-bolt', 'flame-lance', 'frost-shard', 'inferno-nova', 'tidal-wall', 'umbral-cut']);
    give('ai', ['ember-jab', 'night-shroud', 'dawn-ray', 'vine-lash', 'overcharge']);
    state.player.deck = state.player.deck.slice(0, 14);
    state.ai.deck = state.ai.deck.slice(0, 13);
    state.player.discard = state.player.deck.slice(0, 6);
    state.ai.discard = state.ai.deck.slice(0, 7);
    played('player', 'chain-lightning'); played('ai', 'soul-drain');
    state.chain = { el: 'storm', count: 1 };
    state.log = [
      'Round 4 — affinities rotate: you Storm, Vex Fire.',
      'Warden Vex plays Soul Drain — 7 damage, restore 4 Life.',
      'You play Chain Lightning — 9 damage. Storm chain ×1!',
      'Your turn — Frost Shard beats Fire affinity for +2, or chain Spark Bolt.',
    ];
    ui.selected = -1;
    draw(); return;
  }
  // win / lose end screens over a finished table
  const won = name === 'win';
  state.round = won ? 7 : 6; setAffinities(state);
  Object.assign(state.player, { hp: won ? 14 : 0, shield: won ? 5 : 0, energy: 2, maxEnergy: 7 });
  Object.assign(state.ai, { hp: won ? 0 : 9, shield: 0, energy: 1, maxEnergy: 7 });
  give('player', ['ember-jab', 'tidal-wall', 'bloom']);
  give('ai', ['vine-lash', 'cinder-veil']);
  state.player.discard = state.player.deck.slice(0, 15);
  state.player.deck = state.player.deck.slice(15, 24);
  state.ai.discard = state.ai.deck.slice(0, 14);
  state.ai.deck = state.ai.deck.slice(14, 24);
  played('player', won ? 'radiant-edict' : 'flame-lance');
  played('ai', won ? 'night-shroud' : 'inferno-nova');
  state.winner = won ? 'player' : 'ai';
  state.screen = won ? 'win' : 'lose';
  state.stats = { played: won ? 17 : 13, damage: won ? 34 : 21, shielded: 19, healed: 11, bestChain: 3 };
  log(state, won ? 'You play Radiant Edict — 12 damage. Vex shatters into colour!' : 'Warden Vex plays Inferno Nova — 13 damage, affinity +2. Your prism goes dark.');
  draw();
  showEnd(state);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { draw(); showTitle(difficulty); }
