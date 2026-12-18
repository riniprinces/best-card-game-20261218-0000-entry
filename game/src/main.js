// main.js — Tidecrown's turn loop: you play cards against Vex's
// telegraphed intent, end your turn, she strikes with the card she
// showed you (halved if you countered her suit) plus one small
// follow-up, then a new round refills energy and she telegraphs again.

import { cardTitle } from './cards.js';
import {
  createDuel, resolveCardPlay, takeFromHand, beginPlayerTurn,
  duelOutcome, pushLog, applyDamage, drawCards, STARTING_LIFE,
} from './state.js';
import { chooseTelegraphedIntent, chooseFollowUpCard } from './ai-opponent.js';
import { renderAll, showTurnBanner, floatDamageNumber } from './render-table.js';
import { bindKeyboard, bindButtons } from './input.js';
import { applyScreenshotState, logOpeningIntent } from './screenshot-states.js';
import {
  playCardSnap, playHitSound, playCounterChime, playTurnChime,
  playWinFanfare, playLossDrone,
} from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || undefined;
let state = createDuel(seed);
let busy = false; // true while Vex's strike sequence is animating

function refresh() {
  renderAll(state, { onPlayCard: playPlayerCard });
}

function startDuel() {
  state = createDuel(seed);
  state.screen = 'table';
  state.intent = chooseTelegraphedIntent(state);
  logOpeningIntent(state);
  busy = false;
  refresh();
  showTurnBanner('ROUND 1 — YOUR MOVE');
  playTurnChime();
}

function finishIfDecided() {
  const outcome = duelOutcome(state);
  if (!outcome) return false;
  state.screen = outcome;
  if (outcome === 'win') { state.score += 500 + state.player.life * 25; playWinFanfare(); }
  else playLossDrone();
  refresh();
  return true;
}

function playPlayerCard(card) {
  if (state.screen !== 'table' || state.turn !== 'player' || busy) return;
  if (card.cost > state.player.energy) return;
  state.player.energy -= card.cost;
  takeFromHand(state.player, card);
  state.field.push({ card, owner: 'player' });
  const wasCountered = Boolean(state.intent && state.intent.countered);
  const result = resolveCardPlay(state, 'player', card);
  playCardSnap(card.suit);
  playHitSound(result.damage >= 12);
  if (state.intent && state.intent.countered && !wasCountered) playCounterChime();
  floatDamageNumber(`-${result.damage}`, true);
  if (result.healed) floatDamageNumber(`+${result.healed} ♥`, false, 'heal');
  if (result.shielded) floatDamageNumber(`🛡 +${result.shielded}`, false, 'shield');
  pushLog(state, `You played ${cardTitle(card)} — ${result.damage} damage${result.notes.length ? ` (${result.notes.join(', ')})` : ''}.`);
  refresh();
  finishIfDecided();
}

// A countered intent still lands, but at half strength and with no burn:
// countering is a real answer, not a free pass.
function resolveCounteredIntent(card) {
  const damage = Math.ceil(card.power / 2);
  const hit = applyDamage(state.player, damage);
  const notes = ['countered: half damage'];
  if (card.suit === 'tide') {
    const healed = Math.min(Math.ceil(card.power / 3), STARTING_LIFE - state.opponent.life);
    state.opponent.life += healed;
    if (healed) notes.push(`healed ${healed}`);
  }
  if (card.suit === 'stone') {
    state.opponent.shield += Math.ceil(card.power / 2);
    notes.push(`shield +${Math.ceil(card.power / 2)}`);
  }
  if (card.suit === 'gale') { drawCards(state, state.opponent, 1); notes.push('drew 1'); }
  return { damage, blocked: hit.blocked, notes };
}

function vexPlaysCard(card, isIntent) {
  state.opponent.energy -= card.cost;
  takeFromHand(state.opponent, card);
  state.field.push({ card, owner: 'opponent' });
  const countered = isIntent && state.intent && state.intent.countered;
  const result = countered ? resolveCounteredIntent(card) : resolveCardPlay(state, 'opponent', card);
  playCardSnap(card.suit);
  playHitSound(result.damage >= 12);
  floatDamageNumber(`-${result.damage}`, false);
  pushLog(state, `Vex ${isIntent ? 'strikes with' : 'follows with'} ${cardTitle(card)} — ${result.damage} damage${result.notes.length ? ` (${result.notes.join(', ')})` : ''}.`);
  refresh();
  return finishIfDecided();
}

function beginNextRound() {
  for (const play of state.field) state.discard.push(play.card);
  state.field = [];
  state.intent = null;
  beginPlayerTurn(state);
  state.intent = chooseTelegraphedIntent(state);
  busy = false;
  pushLog(state, `Round ${state.round}: energy ${state.player.maxEnergy}. Vex telegraphs again…`);
  refresh();
  showTurnBanner(`ROUND ${state.round} — YOUR MOVE`);
  playTurnChime();
}

function endPlayerTurn() {
  if (state.screen !== 'table' || state.turn !== 'player' || busy) return;
  busy = true;
  state.turn = 'opponent';
  showTurnBanner('VEX STRIKES');
  refresh();
  const steps = [];
  if (state.intent) steps.push(() => vexPlaysCard(state.intent.card, true));
  steps.push(() => {
    const followUp = chooseFollowUpCard(state, state.opponent.energy);
    return followUp ? vexPlaysCard(followUp, false) : false;
  });
  steps.push(() => { beginNextRound(); return false; });
  let delay = 650;
  for (const step of steps) {
    setTimeout(() => { if (state.screen === 'table') step(); }, delay);
    delay += 950;
  }
}

const handlers = {
  onPlaySlot(index) {
    const card = state.player.hand[index];
    if (card) playPlayerCard(card);
  },
  onEndTurn: endPlayerTurn,
  onConfirm() {
    if (state.screen !== 'table') startDuel();
  },
  onRestart() {
    if (state.screen !== 'title') startDuel();
  },
};

bindKeyboard(handlers);
bindButtons(handlers);

// Deterministic screenshot setups (?screen=table&seed=7) render the real
// game in a fixed state; ordinary visits start on the title screen.
const shotScreen = params.get('screen');
if (shotScreen && applyScreenshotState(state, shotScreen)) {
  refresh();
} else {
  state.screen = 'title';
  refresh();
}
