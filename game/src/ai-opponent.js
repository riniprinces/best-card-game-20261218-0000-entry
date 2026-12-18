// ai-opponent.js — Vex, the Tide Revenant. Her whole design is legibility:
// at the start of your turn she telegraphs the exact card she will strike
// with, so every hand you hold is a decision — counter her suit, raise
// Stone shield, heal through it, or race her life total down first.

import { SUITS } from './cards.js';

// How threatening a card is in Vex's hand, from her point of view.
function vexCardValue(state, card) {
  let value = card.power + (card.suit === 'ember' ? 2 : 0);
  if (card.suit === 'stone') value += state.opponent.life < 14 ? 4 : 1.5;
  if (card.suit === 'tide') value += state.opponent.life < 14 ? 4 : 1;
  if (card.suit === 'gale') value += 1.5;
  // A suit you are holding a lot of is easy for you to counter; she
  // mildly avoids telegraphing into your strongest suit.
  const yourMatching = state.player.hand.filter((c) => c.suit === card.suit).length;
  value -= yourMatching * 0.8;
  return value;
}

export function chooseTelegraphedIntent(state) {
  const affordable = state.opponent.hand.filter((c) => c.cost <= state.opponent.energy);
  if (!affordable.length) return null;
  const best = affordable.reduce((a, b) => (vexCardValue(state, b) > vexCardValue(state, a) ? b : a));
  return { card: best, countered: false };
}

// After the telegraphed strike, Vex spends leftover energy on a second,
// smaller card — never a surprise bigger than the one she showed you.
export function chooseFollowUpCard(state, energyLeft) {
  const affordable = state.opponent.hand.filter((c) => c.cost <= energyLeft);
  if (!affordable.length) return null;
  const sorted = [...affordable].sort((a, b) => vexCardValue(state, a) - vexCardValue(state, b));
  return sorted[0];
}

export function intentDamagePreview(state) {
  if (!state.intent) return 0;
  const card = state.intent.card;
  let damage = card.power + (card.suit === 'ember' ? 2 : 0);
  if (state.intent.countered) damage = Math.ceil(damage / 2);
  return damage;
}

export function intentBannerText(state) {
  if (!state.intent) return 'Vex gathers the current… she has no strike ready.';
  const card = state.intent.card;
  const suit = SUITS[card.suit];
  const damage = intentDamagePreview(state);
  if (state.intent.countered) {
    return `✦ COUNTERED — Vex's ${suit.glyph} ${card.power} of ${suit.name} is weakened to ${damage} damage.`;
  }
  return `⚠ Vex intends: ${suit.glyph} ${card.power} of ${suit.name} — ${damage} damage to you. Play a ${suit.name} card to counter it, or shield up.`;
}
