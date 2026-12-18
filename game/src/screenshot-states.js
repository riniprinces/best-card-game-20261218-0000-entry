// screenshot-states.js — deterministic ?screen= setups so the maker's
// screenshots are honest renders of the real game code: a mid-duel table
// with a live intent and a chain running, the title, a win, a loss.
// Normal play (no query) never touches this file's setups.

import { makeCard } from './cards.js';
import { pushLog } from './state.js';

function setHand(duellist, specs) {
  duellist.hand = specs.map(([suit, power]) => makeCard(suit, power));
}

export function applyScreenshotState(state, screen) {
  if (screen === 'title') {
    state.screen = 'title';
    return true;
  }
  if (screen === 'table') {
    state.screen = 'table';
    state.round = 4;
    state.score = 1240;
    state.player.life = 21;
    state.player.shield = 4;
    state.player.energy = 3;
    state.player.maxEnergy = 5;
    state.opponent.life = 17;
    state.opponent.shield = 0;
    state.opponent.energy = 5;
    state.opponent.maxEnergy = 5;
    setHand(state.player, [['ember', 9], ['ember', 6], ['tide', 8], ['stone', 10], ['gale', 4]]);
    setHand(state.opponent, [['gale', 7], ['ember', 10], ['tide', 5], ['stone', 8], ['ember', 3]]);
    state.intent = { card: state.opponent.hand[1], countered: false };
    state.field = [
      { card: makeCard('gale', 6), owner: 'opponent' },
      { card: makeCard('ember', 7), owner: 'player' },
      { card: makeCard('ember', 5), owner: 'player' },
    ];
    state.lastSuitThisTurn = 'ember';
    state.chainLength = 1;
    state.valuesPlayedThisTurn = [7, 5];
    state.deck = state.deck.slice(0, 18);
    state.discard = state.discard.concat(Array.from({ length: 9 }, () => makeCard('tide', 2)));
    state.log = [
      'Vex telegraphs her next strike. Counter her suit!',
      'You played 7 of Ember — 9 damage (burn +2).',
      'You played 5 of Ember — Ember chain ×2, 9 damage!',
    ];
    return true;
  }
  if (screen === 'win') {
    state.screen = 'win';
    state.round = 7;
    state.score = 2680;
    state.player.life = 13;
    state.opponent.life = 0;
    return true;
  }
  if (screen === 'loss') {
    state.screen = 'loss';
    state.round = 6;
    state.score = 1410;
    state.player.life = 0;
    state.opponent.life = 9;
    return true;
  }
  return false;
}

export function logOpeningIntent(state) {
  if (state.intent) pushLog(state, 'Vex telegraphs her strike — read it, then answer.');
}
