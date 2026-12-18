// Prism Duel rules engine: pure state transitions, no DOM. The renderer draws
// whatever this returns; every play appends events the UI turns into floaters,
// sounds and log lines, so a staged screenshot and a real game share one path.
import { buildDeck, beatsAffinity, ELEMENT_ORDER, ELEMENTS } from './cards.js';

export const DIFFICULTIES = {
  novice: { label: 'Novice', aiHp: 26, aiBonus: -1, blurb: 'Warden Vex, warming up · 26 Life' },
  adept: { label: 'Adept', aiHp: 30, aiBonus: 0, blurb: 'The fair duel · 30 Life each' },
  archmage: { label: 'Archmage', aiHp: 34, aiBonus: 1, blurb: 'Vex unleashed · 34 Life, +1 damage' },
};
export const MAX_HAND = 7;
const START_HAND = 5;
const MAX_ENERGY_CAP = 7;

/** Deterministic RNG so ?seed= and the screenshot scenes are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(deck, rng) {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function duelist(name, title, hp, deck) {
  return {
    name, title, hp, maxHp: hp, shield: 0, energy: 3, maxEnergy: 3,
    hand: [], deck, discard: [], affinity: 'fire',
    status: { burn: 0, venom: 0 }, fatigue: 0,
  };
}

export function newGame({ difficulty = 'adept', seed = 1 } = {}) {
  const rng = mulberry32(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.adept;
  const state = {
    screen: 'battle', difficulty, seed, rng, round: 1, turn: 'player',
    player: duelist('You', 'Prism Adept', 30, shuffled(buildDeck(), rng)),
    ai: duelist('Warden Vex', 'Keeper of the Shattered Prism', diff.aiHp, shuffled(buildDeck(), rng)),
    chain: { el: null, count: 0 },
    lastPlayed: { player: null, ai: null },
    log: [], winner: null,
    stats: { played: 0, damage: 0, shielded: 0, healed: 0, bestChain: 0 },
  };
  setAffinities(state);
  drawCards(state, 'player', START_HAND, []);
  drawCards(state, 'ai', START_HAND, []);
  log(state, `Round 1 — you are attuned to ${ELEMENTS[state.player.affinity].name}, Vex to ${ELEMENTS[state.ai.affinity].name}.`);
  log(state, 'Your turn. Play cards, then End Turn (E).');
  return state;
}

/** Affinities rotate each round, opposite each other on the wheel. */
export function setAffinities(state) {
  const i = (state.round - 1) % ELEMENT_ORDER.length;
  state.player.affinity = ELEMENT_ORDER[i];
  state.ai.affinity = ELEMENT_ORDER[(i + 3) % ELEMENT_ORDER.length];
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

export function drawCards(state, side, n, events) {
  const me = state[side];
  for (let k = 0; k < n; k++) {
    if (me.hand.length >= MAX_HAND) { log(state, `${me.name}'s hand is full — draw skipped.`); return; }
    if (me.deck.length === 0 && me.discard.length > 0) {
      me.deck = shuffled(me.discard, state.rng);
      me.discard = [];
      log(state, `${me.name} reshuffles the discard pile.`);
    }
    if (me.deck.length === 0) {
      me.fatigue += 1;
      hurt(state, side, me.fatigue, events, 'fatigue');
      continue;
    }
    me.hand.push(me.deck.pop());
    events.push({ type: 'draw', side });
  }
}

/** Damage through Shield first (venom/fatigue pass `pierce`). Returns Life lost. */
export function hurt(state, side, amount, events, source = 'hit', pierce = false) {
  const me = state[side];
  let left = amount;
  if (!pierce && me.shield > 0) {
    const soaked = Math.min(me.shield, left);
    me.shield -= soaked;
    left -= soaked;
    if (soaked) events.push({ type: 'shield-hit', side, amount: soaked });
  }
  me.hp = Math.max(0, me.hp - left);
  if (left) events.push({ type: source, side, amount: left });
  if (side === 'ai' && source === 'hit') state.stats.damage += left;
  checkEnd(state);
  return left;
}

function checkEnd(state) {
  if (state.winner) return;
  if (state.ai.hp <= 0) { state.winner = 'player'; state.screen = 'win'; }
  else if (state.player.hp <= 0) { state.winner = 'ai'; state.screen = 'lose'; }
}

/**
 * Play hand[index] for `side`. Returns events, or null if illegal.
 * Chain rule: each further card of the same element this turn gains +1 power.
 * Affinity rule: an attack whose element beats the defender's affinity +2.
 */
export function playCard(state, side, index) {
  const me = state[side];
  const foeSide = side === 'player' ? 'ai' : 'player';
  const foe = state[foeSide];
  const card = me.hand[index];
  if (!card || state.winner || state.turn !== side || card.cost > me.energy) return null;
  const events = [{ type: 'play', side, card }];
  me.hand.splice(index, 1);
  me.energy -= card.cost;
  me.discard.push(card);
  state.lastPlayed[side] = card;

  if (state.chain.el === card.el) state.chain.count += 1;
  else state.chain = { el: card.el, count: 1 };
  const chainBonus = state.chain.count - 1;
  if (side === 'player') {
    state.stats.played += 1;
    state.stats.bestChain = Math.max(state.stats.bestChain, state.chain.count);
  }

  const fx = card.fx;
  const notes = [];
  if (fx.dmg) {
    let dmg = fx.dmg + chainBonus;
    if (beatsAffinity(card.el, foe.affinity)) { dmg += 2; notes.push('affinity +2'); }
    if (side === 'ai') dmg = Math.max(1, dmg + DIFFICULTIES[state.difficulty].aiBonus);
    if (chainBonus) notes.push(`chain +${chainBonus}`);
    hurt(state, foeSide, dmg, events);
    notes.unshift(`${dmg} damage`);
  }
  if (fx.shield) {
    const gain = fx.shield + chainBonus;
    me.shield += gain;
    if (side === 'player') state.stats.shielded += gain;
    events.push({ type: 'shield', side, amount: gain });
    notes.push(`+${gain} Shield`);
  }
  if (fx.heal) {
    const gain = Math.min(fx.heal + chainBonus, me.maxHp - me.hp);
    me.hp += gain;
    if (side === 'player') state.stats.healed += gain;
    if (gain) events.push({ type: 'heal', side, amount: gain });
    notes.push(`restore ${gain} Life`);
  }
  if (fx.burn) { foe.status.burn += fx.burn; notes.push(`Burn ${fx.burn}`); events.push({ type: 'burn', side: foeSide }); }
  if (fx.venom) { foe.status.venom += fx.venom; notes.push(`Venom ${fx.venom}`); events.push({ type: 'venom', side: foeSide }); }
  if (fx.energy) { me.energy += fx.energy; notes.push(`+${fx.energy} Energy`); }
  if (fx.draw) { drawCards(state, side, fx.draw, events); notes.push(`draw ${fx.draw}`); }
  log(state, `${side === 'player' ? 'You play' : `${me.name} plays`} ${card.name} — ${notes.join(', ')}.`);
  checkEnd(state);
  return events;
}

/** Start-of-turn upkeep: status ticks, energy refill/growth, one draw. */
function beginTurn(state, side, events) {
  const me = state[side];
  state.turn = side;
  state.chain = { el: null, count: 0 };
  if (me.status.burn > 0) {
    me.status.burn -= 1;
    log(state, `${side === 'player' ? 'You burn' : `${me.name} burns`} for 2.`);
    hurt(state, side, 2, events, 'burn-tick');
  }
  if (!state.winner && me.status.venom > 0) {
    me.status.venom -= 1;
    log(state, `Venom bites ${me.name} for 2 (ignores Shield).`);
    hurt(state, side, 2, events, 'venom-tick', true);
  }
  if (state.winner) return;
  me.maxEnergy = Math.min(MAX_ENERGY_CAP, 2 + state.round);
  me.energy = me.maxEnergy;
  drawCards(state, side, 1, events);
}

/** Hand the turn over. A full round (both turns) rotates the affinities. */
export function endTurn(state) {
  const events = [];
  if (state.winner) return events;
  if (state.turn === 'player') {
    log(state, 'Vex takes the turn…');
    beginTurn(state, 'ai', events);
  } else {
    state.round += 1;
    setAffinities(state);
    log(state, `Round ${state.round} — affinities rotate: you ${ELEMENTS[state.player.affinity].name}, Vex ${ELEMENTS[state.ai.affinity].name}.`);
    beginTurn(state, 'player', events);
    if (!state.winner) log(state, 'Your turn.');
  }
  return events;
}

/** Score a card for the AI: lethal first, then value per energy, with sense. */
function aiScore(state, card) {
  const me = state.ai;
  const foe = state.player;
  const fx = card.fx;
  let score = 0;
  if (fx.dmg) {
    let dmg = fx.dmg + (state.chain.el === card.el ? state.chain.count : 0);
    if (beatsAffinity(card.el, foe.affinity)) dmg += 2;
    dmg = Math.max(1, dmg + DIFFICULTIES[state.difficulty].aiBonus);
    score += dmg * 2;
    if (dmg >= foe.hp + foe.shield) score += 1000; // lethal
    if (fx.burn) score += fx.burn * 3;
    if (fx.venom) score += fx.venom * 3.5;
  }
  if (fx.shield) score += fx.shield * (foe.hand.length >= 4 ? 1.1 : 0.7);
  if (fx.heal) score += Math.min(fx.heal, me.maxHp - me.hp) * (me.hp <= 12 ? 2.2 : 0.8);
  if (fx.draw) score += fx.draw * 2.4;
  if (fx.energy) score += fx.energy * 1.6;
  if (state.chain.el === card.el) score += 1.5; // keep the chain alive
  return score / (card.cost + 0.6);
}

/** Index of the AI's next card, or -1 when it should pass the turn. */
export function aiChoose(state) {
  let best = -1;
  let bestScore = 1.2; // pass rather than waste a card for almost nothing
  state.ai.hand.forEach((card, i) => {
    if (card.cost > state.ai.energy) return;
    const s = aiScore(state, card);
    if (s > bestScore) { bestScore = s; best = i; }
  });
  return best;
}
