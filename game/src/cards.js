// Prism Duel card catalogue: six elements, one beats-wheel, 24 original cards.
// Every card is data — cost, element, kind and an effect bag the engine reads —
// so the AI, the renderer and the rules all agree on what a card does.

export const ELEMENTS = {
  fire:   { name: 'Fire',   glyph: 'M12 2c1 4-4 6-4 10a4.5 4.5 0 0 0 9 0c0-2-1-3-2-5 2 1 4 3.4 4 6.5A7 7 0 0 1 5 13.5C5 8 10 6 12 2z', hue: '#ff7a3c', deep: '#7a1e05', beats: 'nature' },
  water:  { name: 'Water',  glyph: 'M12 2.7c3.2 4.1 6.3 7.6 6.3 11a6.3 6.3 0 1 1-12.6 0c0-3.4 3.1-6.9 6.3-11z', hue: '#3cb6ff', deep: '#073a63', beats: 'fire' },
  nature: { name: 'Nature', glyph: 'M20 4C11 4 4.5 9 4 20c11-.5 16-7 16-16zM6.5 17.5C9 12 13 8.5 17.5 6.5 13.5 9 9.5 12.5 6.5 17.5z', hue: '#58d977', deep: '#0d4a22', beats: 'storm' },
  storm:  { name: 'Storm',  glyph: 'M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z', hue: '#ffd93c', deep: '#6b4e00', beats: 'water' },
  light:  { name: 'Light',  glyph: 'M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z', hue: '#ffe9a8', deep: '#7a5a10', beats: 'shadow' },
  shadow: { name: 'Shadow', glyph: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z', hue: '#b78cff', deep: '#33115e', beats: 'light' },
};
export const ELEMENT_ORDER = ['fire', 'water', 'nature', 'storm', 'light', 'shadow'];

// fx keys: dmg, shield, heal, draw, energy, burn (turns), venom (turns).
// power is the big readable number on the card face (damage or shield).
const C = (id, name, el, kind, cost, power, text, fx) =>
  ({ id, name, el, kind, cost, power, text, fx });

export const CARDS = [
  C('ember-jab', 'Ember Jab', 'fire', 'attack', 1, 4, 'Deal 4 damage.', { dmg: 4 }),
  C('flame-lance', 'Flame Lance', 'fire', 'attack', 2, 7, 'Deal 7 damage.', { dmg: 7 }),
  C('inferno-nova', 'Inferno Nova', 'fire', 'attack', 4, 11, 'Deal 11 damage. Burn 2 turns.', { dmg: 11, burn: 2 }),
  C('cinder-veil', 'Cinder Veil', 'fire', 'guard', 1, 5, 'Gain 5 Shield.', { shield: 5 }),
  C('kindling', 'Kindling', 'fire', 'skill', 0, 1, 'Gain 1 Energy. Draw 1.', { energy: 1, draw: 1 }),
  C('tide-slap', 'Tide Slap', 'water', 'attack', 1, 4, 'Deal 4 damage.', { dmg: 4 }),
  C('frost-shard', 'Frost Shard', 'water', 'attack', 2, 6, 'Deal 6 damage. Draw 1.', { dmg: 6, draw: 1 }),
  C('healing-rain', 'Healing Rain', 'water', 'skill', 2, 7, 'Restore 7 Life.', { heal: 7 }),
  C('tidal-wall', 'Tidal Wall', 'water', 'guard', 2, 9, 'Gain 9 Shield.', { shield: 9 }),
  C('deep-current', 'Deep Current', 'water', 'skill', 1, 2, 'Draw 2 cards.', { draw: 2 }),
  C('vine-lash', 'Vine Lash', 'nature', 'attack', 1, 4, 'Deal 4 damage.', { dmg: 4 }),
  C('spore-cloud', 'Spore Cloud', 'nature', 'attack', 2, 3, 'Deal 3 damage. Venom 3 turns.', { dmg: 3, venom: 3 }),
  C('bloom', 'Bloom', 'nature', 'skill', 2, 6, 'Restore 6 Life. Draw 1.', { heal: 6, draw: 1 }),
  C('ancient-oak', 'Ancient Oak', 'nature', 'guard', 3, 13, 'Gain 13 Shield.', { shield: 13 }),
  C('spark-bolt', 'Spark Bolt', 'storm', 'attack', 1, 5, 'Deal 5 damage.', { dmg: 5 }),
  C('chain-lightning', 'Chain Lightning', 'storm', 'attack', 3, 9, 'Deal 9 damage.', { dmg: 9 }),
  C('static-field', 'Static Field', 'storm', 'guard', 2, 6, 'Gain 6 Shield. Draw 1.', { shield: 6, draw: 1 }),
  C('overcharge', 'Overcharge', 'storm', 'skill', 1, 2, 'Gain 2 Energy.', { energy: 2 }),
  C('dawn-ray', 'Dawn Ray', 'light', 'attack', 2, 7, 'Deal 7 damage. Restore 2 Life.', { dmg: 7, heal: 2 }),
  C('aegis-of-dawn', 'Aegis of Dawn', 'light', 'guard', 3, 11, 'Gain 11 Shield. Restore 3 Life.', { shield: 11, heal: 3 }),
  C('radiant-edict', 'Radiant Edict', 'light', 'attack', 4, 12, 'Deal 12 damage.', { dmg: 12 }),
  C('umbral-cut', 'Umbral Cut', 'shadow', 'attack', 1, 5, 'Deal 5 damage.', { dmg: 5 }),
  C('soul-drain', 'Soul Drain', 'shadow', 'attack', 3, 7, 'Deal 7 damage. Restore 4 Life.', { dmg: 7, heal: 4 }),
  C('night-shroud', 'Night Shroud', 'shadow', 'guard', 2, 8, 'Gain 8 Shield.', { shield: 8 }),
  C('doom-mark', 'Doom Mark', 'shadow', 'attack', 2, 2, 'Deal 2 damage. Burn 2, Venom 2.', { dmg: 2, burn: 2, venom: 2 }),
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// One duelist's 30-card deck: cheap staples in pairs, finishers single.
export const DECK_RECIPE = [
  ['ember-jab', 2], ['flame-lance', 2], ['inferno-nova', 1], ['cinder-veil', 1], ['kindling', 1],
  ['tide-slap', 2], ['frost-shard', 1], ['healing-rain', 1], ['tidal-wall', 1], ['deep-current', 1],
  ['vine-lash', 2], ['spore-cloud', 1], ['bloom', 1], ['ancient-oak', 1],
  ['spark-bolt', 2], ['chain-lightning', 1], ['static-field', 1], ['overcharge', 1],
  ['dawn-ray', 1], ['aegis-of-dawn', 1], ['radiant-edict', 1],
  ['umbral-cut', 2], ['soul-drain', 1], ['night-shroud', 1], ['doom-mark', 1],
];

export function buildDeck() {
  const deck = [];
  for (const [id, n] of DECK_RECIPE) for (let i = 0; i < n; i++) deck.push({ ...CARD_BY_ID[id], uid: `${id}-${deck.length}` });
  return deck;
}

/** True when an attack of element `el` strikes a duelist attuned to `affinity` for +2. */
export function beatsAffinity(el, affinity) {
  return ELEMENTS[el].beats === affinity;
}
