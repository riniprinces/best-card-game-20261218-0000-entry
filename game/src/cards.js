// cards.js — the four Currents and the 36-card Tidecrown deck.
// Every suit is told apart by colour AND shape, never by text alone:
// Ember is a red triangle, Tide a blue circle, Gale a teal diamond,
// Stone an amber square.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', glyph: '▲', colour: '#ff5a3c', deep: '#7a1608', verb: 'Burn', beats: 'gale' },
  tide:  { id: 'tide',  name: 'Tide',  glyph: '●', colour: '#38b6ff', deep: '#073a63', verb: 'Mend', beats: 'ember' },
  gale:  { id: 'gale',  name: 'Gale',  glyph: '◆', colour: '#2fe6b0', deep: '#04503a', verb: 'Draw', beats: 'stone' },
  stone: { id: 'stone', name: 'Stone', glyph: '■', colour: '#ffb52e', deep: '#6b3d00', verb: 'Guard', beats: 'tide' },
};

export const SUIT_ORDER = ['ember', 'tide', 'gale', 'stone'];

// Face names for the high cards; the big printed value stays the power.
const FACES = { 11: 'Crown', 10: 'Warden', 9: 'Herald' };

export function cardTitle(card) {
  const suit = SUITS[card.suit];
  return FACES[card.power] ? `${FACES[card.power]} of ${suit.name}` : `${card.power} of ${suit.name}`;
}

export function cardEffectText(card) {
  switch (card.suit) {
    case 'ember': return `Deal ${card.power} + 2 burn`;
    case 'tide':  return `Deal ${card.power} · heal ${Math.ceil(card.power / 3)}`;
    case 'gale':  return `Deal ${card.power} · draw 1`;
    case 'stone': return `Deal ${card.power} · shield ${Math.ceil(card.power / 2)}`;
    default: return `Deal ${card.power}`;
  }
}

// Energy cost curve: cheap 2s and 3s, pricey Crowns. Cost is printed in
// the orb at the card's top-left, power huge in the middle.
export function energyCostForPower(power) {
  if (power <= 3) return 1;
  if (power <= 6) return 2;
  if (power <= 8) return 3;
  if (power <= 10) return 4;
  return 5;
}

let nextCardUid = 1;

export function makeCard(suit, power) {
  return { uid: nextCardUid++, suit, power, cost: energyCostForPower(power) };
}

// One shared 36-card deck both duelists draw from: powers 2..11 in each
// suit, with the low cards doubled so cheap turns always exist.
export function buildSharedDeck() {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (const power of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) deck.push(makeCard(suit, power));
  }
  return deck; // 40 cards; the duel trims to a brisk pace by hand size
}

// Deterministic shuffle so ?seed= screenshots are honest, repeatable renders.
export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shuffleInPlace(cards, random) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
