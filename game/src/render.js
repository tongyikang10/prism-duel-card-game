// Prism Duel renderer: turns engine state into the table — opponent bar with
// face-down hand, arena with the last cards played, the player's fanned hand
// with readable cost / element / power, and the title and end overlays.
import { ELEMENTS, beatsAffinity, CARD_BY_ID } from './cards.js';
import { DIFFICULTIES } from './engine.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function elementIcon(el, cls = 'el-icon') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ELEMENTS[el].glyph}"/></svg>`;
}

const KIND_LABEL = { attack: 'Attack', guard: 'Guard', skill: 'Skill' };

/** One readable card face. opts: keyHint, bonus (+2 affinity / chain), classes. */
export function cardHTML(card, opts = {}) {
  const el = ELEMENTS[card.el];
  const cls = ['card', opts.cls ?? ''].join(' ');
  const style = `--hue:${el.hue};--deep:${el.deep};--tilt:${opts.tilt ?? 0}deg;--lift:${opts.lift ?? 0}px`;
  return `<button type="button" class="${cls}" style="${style}" data-index="${opts.index ?? ''}"
      aria-label="${esc(card.name)}, ${el.name} ${card.kind}, cost ${card.cost}. ${esc(card.text)}">
    <span class="cost" title="Energy cost">${card.cost}</span>
    ${elementIcon(card.el)}
    ${opts.bonus ? `<span class="bonus-tag">${opts.bonus}</span>` : ''}
    <span class="art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${el.glyph}"/></svg></span>
    <span class="name">${esc(card.name)}</span>
    <span class="kind">${el.name} · ${KIND_LABEL[card.kind]}</span>
    <span class="text">${esc(card.text)}</span>
    ${opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : ''}
    <span class="power" title="${card.kind === 'guard' ? 'Shield' : card.kind === 'attack' ? 'Damage' : 'Power'}">${card.power}</span>
  </button>`;
}

function statusChips(d) {
  let out = '';
  if (d.shield > 0) out += `<span class="shield-chip">🛡 Shield ${d.shield}</span>`;
  if (d.status.burn > 0) out += `<span class="status-chip burn">🔥 Burn ${d.status.burn}</span>`;
  if (d.status.venom > 0) out += `<span class="status-chip venom">☠ Venom ${d.status.venom}</span>`;
  return out;
}

function affinityChip(d) {
  const el = ELEMENTS[d.affinity];
  const weak = Object.values(ELEMENTS).find((e) => e.beats === d.affinity);
  return `<span class="affinity-chip" style="color:${el.hue}" title="Attacks of the element that beats ${el.name} deal +2 to ${d.name}">
    ${el.name} · weak to ${weak.name} +2</span>`;
}

function lifeBlock(d) {
  const pct = Math.max(0, Math.round((d.hp / d.maxHp) * 100));
  return `<div class="life-wrap">
    <div class="life-line"><span class="life-num">${d.hp}<small> / ${d.maxHp} Life</small></span>
      ${statusChips(d)} ${affinityChip(d)}</div>
    <div class="life-bar"><div class="life-fill${pct <= 30 ? ' low' : ''}" style="width:${pct}%"></div></div>
  </div>`;
}

function energyOrbs(d) {
  let orbs = '';
  for (let i = 0; i < d.maxEnergy; i++) orbs += `<span class="orb${i < d.energy ? '' : ' spent'}"></span>`;
  return `<div class="energy-orbs" title="Energy"><span class="energy-label">⚡ ${d.energy}/${d.maxEnergy}</span>${orbs}</div>`;
}

function backsHTML(count) {
  let out = '<div class="backs" aria-label="Opponent hand, face down">';
  for (let i = 0; i < count; i++) {
    const mid = (count - 1) / 2;
    out += `<div class="card-back" style="--tilt:${(i - mid) * 4}deg;--lift:${Math.abs(i - mid) * 3}px"></div>`;
  }
  return out + '</div>';
}

function pileHTML(d) {
  return `<div class="pile"><b>${d.deck.length}</b>deck</div><div class="pile"><b>${d.discard.length}</b>discard</div>`;
}

/** Draw the whole table for `state`. ui: { selected, busy, muted }. */
export function render(state, ui) {
  const { player, ai } = state;
  $('ai-bar').innerHTML = `
    <div class="portrait ai" aria-hidden="true">V</div>
    <div class="identity"><div class="name">${ai.name}</div><div class="title">${ai.title}</div>
      ${energyOrbs(ai)}</div>
    ${lifeBlock(ai)} ${pileHTML(ai)} ${backsHTML(ai.hand.length)}`;

  const turnNote = state.winner
    ? (state.winner === 'player' ? 'The prism is yours.' : 'The prism dims…')
    : state.turn === 'player'
      ? `Your turn — chain same-element cards for +1 power each`
      : 'Vex is plotting…';
  $('round-banner').innerHTML = `Round ${state.round}<span class="turn-note">${turnNote}</span>`;
  $('played-ai').innerHTML = state.lastPlayed.ai
    ? cardHTML(state.lastPlayed.ai, { cls: 'played-card' })
    : '<div class="played-empty">Vex has<br>not played yet</div>';
  $('played-player').innerHTML = state.lastPlayed.player
    ? cardHTML(state.lastPlayed.player, { cls: 'played-card' })
    : '<div class="played-empty">Your last<br>card lands here</div>';
  const lines = state.log.slice(-4);
  $('battle-log').innerHTML = lines
    .map((l, i) => `<li class="${i < lines.length - 2 ? 'faded' : ''}">${esc(l)}</li>`).join('');

  $('player-bar').innerHTML = `
    <div class="portrait player" aria-hidden="true">◆</div>
    <div class="identity"><div class="name" style="font-size:21px">${player.name} <span class="title">· ${player.title}</span></div></div>
    ${lifeBlock(player)} ${energyOrbs(player)} ${pileHTML(player)}`;

  const n = player.hand.length;
  $('hand').innerHTML = player.hand.map((card, i) => {
    const mid = (n - 1) / 2;
    const affordable = card.cost <= player.energy && state.turn === 'player' && !ui.busy && !state.winner;
    let bonus = '';
    if (card.fx.dmg && beatsAffinity(card.el, ai.affinity)) bonus = '+2 affinity!';
    else if (state.chain.el === card.el && state.chain.count >= 1 && state.turn === 'player') bonus = `chain +${state.chain.count}`;
    return cardHTML(card, {
      index: i, keyHint: i + 1, bonus,
      tilt: (i - mid) * 2.6, lift: Math.abs(i - mid) * 5,
      cls: `${affordable ? '' : 'unaffordable'}${ui.selected === i ? ' selected' : ''}`,
    });
  }).join('') || '<div class="played-empty">No cards in hand</div>';

  $('controls-bar').innerHTML = `
    <button type="button" class="btn" id="end-turn" ${state.turn !== 'player' || ui.busy || state.winner ? 'disabled' : ''}>End Turn ⏎</button>
    <button type="button" class="btn ghost" id="mute-btn">${ui.muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)'}</button>
    <button type="button" class="btn ghost" id="restart-btn">↻ New duel (R)</button>
    <span class="hint-text">Click a card or press <b>1–${Math.max(n, 1)}</b> to play · <b>←→</b> select, <b>Enter</b> play · <b>E</b> end turn</span>`;
  $('status').textContent = lines[lines.length - 1] ?? '';
}

/** Floating combat text over a duelist ('ai' top, 'player' bottom). */
export function floater(side, text, color) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${side === 'ai' ? 470 + Math.random() * 90 : 470 + Math.random() * 90}px`;
  el.style.top = side === 'ai' ? '96px' : '470px';
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function shakeStage() {
  const stage = $('stage');
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
}

const FAN = ['inferno-nova', 'tidal-wall', 'ancient-oak', 'chain-lightning', 'radiant-edict', 'soul-drain'];

export function showTitle(difficulty) {
  const fan = FAN.map((id, i) => cardHTML(CARD_BY_ID[id], { tilt: (i - 2.5) * 5, lift: Math.abs(i - 2.5) * 7 })).join('');
  const diffs = Object.entries(DIFFICULTIES).map(([key, d]) =>
    `<button type="button" class="diff-btn${key === difficulty ? ' chosen' : ''}" data-diff="${key}">
       <b>${d.label}</b><span>${d.blurb}</span></button>`).join('');
  $('overlay').className = 'show';
  $('overlay').innerHTML = `<div class="overlay-veil"></div><div class="title-panel">
    <h1 class="game-title">PRISM DUEL</h1>
    <div class="game-subtitle">Elemental Card Clash</div>
    <div class="title-fan">${fan}</div>
    <div class="rules-row">
      <div class="rule-chip"><b>⚡ Spend Energy, play cards</b>Attack, Guard and Skill cards cost Energy that refills and grows each round. Reduce Warden Vex to 0 Life.</div>
      <div class="rule-chip"><b>◆ Beat the affinity</b>Affinities rotate every round. An attack whose element beats the defender's attunement deals +2 damage.</div>
      <div class="rule-chip"><b>🔥 Chain one element</b>Each further card of the same element in a turn gains +1 power. Burn and Venom tick every turn.</div>
    </div>
    <div class="difficulty-row">${diffs}</div>
    <button type="button" class="btn big" id="start-btn">▶ Start the Duel</button>
    <p class="hint-text" style="margin-top:10px">Mouse or keys <b>1–7</b> play cards · <b>E</b> ends turn · <b>M</b> sound</p>
  </div>`;
}

export function showEnd(state) {
  const won = state.winner === 'player';
  const s = state.stats;
  $('overlay').className = 'show';
  $('overlay').innerHTML = `<div class="overlay-veil"></div><div class="end-panel">
    <div class="end-title ${won ? 'win' : 'lose'}">${won ? '✦ VICTORY ✦' : 'DEFEAT'}</div>
    <p class="end-line">${won
      ? `Warden Vex shatters into a thousand colours. The Prism is yours — won in ${state.round} rounds with ${state.player.hp} Life to spare.`
      : `Vex gathers the shards of your prism and smiles. The duel lasted ${state.round} rounds; the elements will answer you again.`}</p>
    <div class="stats-row">
      <div class="stat-box"><b>${state.round}</b><span>Rounds</span></div>
      <div class="stat-box"><b>${s.played}</b><span>Cards played</span></div>
      <div class="stat-box"><b>${s.damage}</b><span>Damage dealt</span></div>
      <div class="stat-box"><b>${s.bestChain}×</b><span>Best chain</span></div>
      <div class="stat-box"><b>${state.player.hp}–${state.ai.hp}</b><span>Final Life</span></div>
    </div>
    <div class="score-line">Difficulty <b>${DIFFICULTIES[state.difficulty].label}</b> · ${won ? 'the table is yours' : 'rematch?'}</div>
    <button type="button" class="btn big" id="again-btn">↻ Duel Again (R)</button>
  </div>`;
}

export function hideOverlay() {
  $('overlay').className = '';
  $('overlay').innerHTML = '';
}
