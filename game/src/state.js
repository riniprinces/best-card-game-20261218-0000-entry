// state.js — one duel's mutable state and the pure rules that change it.
// Rendering never mutates state; input and the AI call these functions.

import { buildSharedDeck, seededRandom, shuffleInPlace, SUITS } from './cards.js';

export const STARTING_LIFE = 30;
export const HAND_LIMIT = 6;

export function createDuel(seed = Date.now() % 100000) {
  const random = seededRandom(seed);
  const deck = shuffleInPlace(buildSharedDeck(), random);
  const state = {
    seed,
    random,
    screen: 'title', // title | table | win | loss
    round: 1,
    score: 0,
    deck,
    discard: [],
    field: [], // cards played this round, newest last: {card, owner}
    log: [],
    turn: 'player',
    intent: null, // {card, countered} — Vex's telegraphed strike
    lastSuitThisTurn: null,
    chainLength: 0,
    valuesPlayedThisTurn: [],
    player: freshDuellist('You', 'Tidecaller'),
    opponent: freshDuellist('Vex', 'the Tide Revenant'),
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.opponent, 5);
  return state;
}

function freshDuellist(name, title) {
  return { name, title, life: STARTING_LIFE, shield: 0, energy: 3, maxEnergy: 3, hand: [] };
}

export function drawCards(state, duellist, count) {
  for (let i = 0; i < count && duellist.hand.length < HAND_LIMIT; i++) {
    if (state.deck.length === 0) reshuffleDiscardIntoDeck(state);
    if (state.deck.length === 0) return;
    duellist.hand.push(state.deck.pop());
  }
}

function reshuffleDiscardIntoDeck(state) {
  state.deck = shuffleInPlace(state.discard.splice(0), state.random);
  if (state.deck.length) pushLog(state, 'The discard is shuffled back into the current.');
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 4) state.log.shift();
}

// Damage lands on shield first; returns how much life was actually lost.
export function applyDamage(duellist, amount) {
  const blocked = Math.min(duellist.shield, amount);
  duellist.shield -= blocked;
  const through = amount - blocked;
  duellist.life = Math.max(0, duellist.life - through);
  return { blocked, through };
}

// The heart of a play: combo maths. Same-suit chains add +2 per link,
// a matched pair of values adds +4, Ember burns +2. Returns the full
// breakdown so the UI can show exactly why the number is what it is.
export function resolveCardPlay(state, ownerKey, card) {
  const me = state[ownerKey];
  const foe = ownerKey === 'player' ? state.opponent : state.player;
  const notes = [];
  let damage = card.power;

  if (card.suit === 'ember') { damage += 2; notes.push('burn +2'); }
  if (ownerKey === 'player') {
    if (state.lastSuitThisTurn === card.suit) {
      state.chainLength += 1;
      const bonus = state.chainLength * 2;
      damage += bonus;
      notes.push(`${SUITS[card.suit].name} chain ×${state.chainLength + 1} +${bonus}`);
    } else {
      state.chainLength = 0;
    }
    if (state.valuesPlayedThisTurn.includes(card.power)) {
      damage += 4;
      notes.push(`pair of ${card.power}s +4`);
    }
    state.valuesPlayedThisTurn.push(card.power);
    state.lastSuitThisTurn = card.suit;
    // Counterplay: matching Vex's telegraphed suit halves her strike.
    if (state.intent && !state.intent.countered && state.intent.card.suit === card.suit) {
      state.intent.countered = true;
      notes.push('COUNTERED her intent!');
    }
  }

  const hit = applyDamage(foe, damage);
  let healed = 0;
  let shielded = 0;
  if (card.suit === 'tide') {
    healed = Math.min(Math.ceil(card.power / 3), STARTING_LIFE - me.life);
    me.life += healed;
    if (healed) notes.push(`healed ${healed}`);
  }
  if (card.suit === 'stone') {
    shielded = Math.ceil(card.power / 2);
    me.shield += shielded;
    notes.push(`shield +${shielded}`);
  }
  if (card.suit === 'gale') {
    drawCards(state, me, 1);
    notes.push('drew 1');
  }
  if (ownerKey === 'player') state.score += damage * 10 + (hit.through ? 5 : 0);
  return { damage, blocked: hit.blocked, through: hit.through, healed, shielded, notes };
}

export function takeFromHand(duellist, card) {
  const index = duellist.hand.findIndex((c) => c.uid === card.uid);
  if (index >= 0) duellist.hand.splice(index, 1);
  return index >= 0;
}

export function beginPlayerTurn(state) {
  state.turn = 'player';
  state.round += 1;
  state.lastSuitThisTurn = null;
  state.chainLength = 0;
  state.valuesPlayedThisTurn = [];
  const energy = Math.min(3 + Math.floor((state.round - 1) / 2), 7);
  for (const duellist of [state.player, state.opponent]) {
    duellist.maxEnergy = energy;
    duellist.energy = energy;
  }
  drawCards(state, state.player, 2);
  drawCards(state, state.opponent, 2);
}

export function duelOutcome(state) {
  if (state.opponent.life <= 0) return 'win';
  if (state.player.life <= 0) return 'loss';
  return null;
}
