// render-table.js — draws the whole duel from state: duellist bars with
// life and shield, both hands (hers face-up, so you can plan), the
// telegraphed intent, the field of played cards, combo meter and log.

import { SUITS, cardTitle, cardEffectText } from './cards.js';
import { intentBannerText, intentDamagePreview } from './ai-opponent.js';
import { STARTING_LIFE } from './state.js';

const $ = (id) => document.getElementById(id);

export function renderAll(state, handlers) {
  $('title-screen').classList.toggle('hidden', state.screen !== 'title');
  $('table-screen').classList.toggle('hidden', state.screen !== 'table');
  $('end-screen').classList.toggle('hidden', !(state.screen === 'win' || state.screen === 'loss'));
  if (state.screen === 'table') renderTable(state, handlers);
  if (state.screen === 'win' || state.screen === 'loss') renderEndScreen(state);
}

function lifePips(duellist) {
  const filled = Math.round((duellist.life / STARTING_LIFE) * 15);
  return '♥'.repeat(Math.max(0, filled)) + '·'.repeat(Math.max(0, 15 - filled));
}

function energyOrbs(duellist) {
  return '●'.repeat(duellist.energy) + '○'.repeat(Math.max(0, duellist.maxEnergy - duellist.energy));
}

function duellistBarHtml(state, duellist, isOpponent) {
  const shield = duellist.shield > 0 ? `<span class="shield-badge">🛡 ${duellist.shield}</span>` : '';
  const portrait = isOpponent ? '🌊' : '👑';
  return `
    <span class="portrait ${isOpponent ? 'vex' : 'you'}">${portrait}</span>
    <span class="duellist-name">${duellist.name} <small>${duellist.title}</small></span>
    <span class="life-total">${duellist.life} <small>♥ life</small></span>
    <span class="life-pips">${lifePips(duellist)}</span>
    ${shield}
    <span class="energy" title="Energy">${energyOrbs(duellist)} <small>${duellist.energy}/${duellist.maxEnergy} energy</small></span>
    ${isOpponent ? `<span class="round-badge">Round ${state.round}</span><span class="score-badge">Score ${state.score}</span>` : ''}`;
}

export function cardElement(card, options = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement(options.button ? 'button' : 'div');
  el.className = `card suit-${card.suit}${options.small ? ' card-small' : ''}${options.intent ? ' card-intent' : ''}${options.played ? ' card-played' : ''}`;
  el.style.setProperty('--suit', suit.colour);
  el.style.setProperty('--suit-deep', suit.deep);
  if (options.disabled) el.classList.add('card-unaffordable');
  if (options.button) el.type = 'button';
  el.setAttribute('aria-label', `${cardTitle(card)}, cost ${card.cost}, ${cardEffectText(card)}`);
  el.innerHTML = `
    <span class="card-cost" title="Energy cost">${card.cost}</span>
    <span class="card-glyph">${suit.glyph}</span>
    <span class="card-power">${card.power}</span>
    <span class="card-name">${cardTitle(card)}</span>
    <span class="card-effect">${cardEffectText(card)}</span>
    ${options.intent ? '<span class="intent-tag">⚠ INTENDED</span>' : ''}
    ${options.keyHint ? `<span class="key-hint">${options.keyHint}</span>` : ''}`;
  return el;
}

function renderTable(state, handlers) {
  $('opponent-bar').innerHTML = duellistBarHtml(state, state.opponent, true);
  $('player-bar').innerHTML = duellistBarHtml(state, state.player, false);

  const oppHand = $('opponent-hand');
  oppHand.innerHTML = '<span class="hand-label">Vex’s hand</span>';
  for (const card of state.opponent.hand) {
    const isIntent = state.intent && state.intent.card.uid === card.uid;
    oppHand.appendChild(cardElement(card, { small: true, intent: isIntent }));
  }

  const banner = $('intent-banner');
  banner.textContent = intentBannerText(state);
  banner.className = state.intent && state.intent.countered ? 'countered' : 'warning';

  const field = $('field-cards');
  field.innerHTML = '';
  if (!state.field.length) {
    field.innerHTML = '<div class="field-empty">Play a card — chain a suit, match a pair, counter her intent.</div>';
  }
  for (const play of state.field.slice(-6)) {
    const el = cardElement(play.card, { small: true, played: true });
    el.classList.add(play.owner === 'player' ? 'played-by-you' : 'played-by-vex');
    field.appendChild(el);
  }

  $('combo-meter').innerHTML = state.chainLength > 0
    ? `<span class="combo-live">🔥 ${SUITS[state.lastSuitThisTurn].name} chain ×${state.chainLength + 1} — next ${SUITS[state.lastSuitThisTurn].name} card gets +${(state.chainLength + 1) * 2}</span>`
    : '<span class="combo-idle">Combo: same suit again = chain bonus · same value = pair +4</span>';

  // The latest event only: one line keeps the field uncluttered and the
  // table readable at a glance.
  $('battle-log').innerHTML = state.log.slice(-1).map((line) => `<div>${line}</div>`).join('');
  $('pile-counts').innerHTML =
    `<span class="pile">🂠 Deck <b>${state.deck.length}</b></span><span class="pile">Discard <b>${state.discard.length}</b></span>`;

  const hand = $('player-hand');
  hand.innerHTML = '<span class="hand-label">Your hand</span>';
  state.player.hand.forEach((card, index) => {
    const affordable = card.cost <= state.player.energy && state.turn === 'player';
    const el = cardElement(card, { button: true, disabled: !affordable, keyHint: index + 1 });
    el.disabled = !affordable;
    el.addEventListener('click', () => handlers.onPlayCard(card));
    hand.appendChild(el);
  });

  $('end-turn-button').disabled = state.turn !== 'player';
  $('end-turn-button').textContent = state.intent
    ? `End turn — take ${intentDamagePreview(state)} ⏎`
    : 'End turn ⏎';
}

export function showTurnBanner(text) {
  const banner = $('turn-banner');
  banner.textContent = text;
  banner.classList.remove('hidden');
  banner.classList.remove('banner-pop');
  void banner.offsetWidth; // restart the pop animation
  banner.classList.add('banner-pop');
  setTimeout(() => banner.classList.add('hidden'), 1100);
}

export function floatDamageNumber(text, nearOpponent, kind = 'damage') {
  const layer = $('damage-layer');
  const el = document.createElement('div');
  el.className = `damage-number ${kind}`;
  el.textContent = text;
  el.style.left = `${38 + Math.random() * 24}%`;
  el.style.top = nearOpponent ? '16%' : '62%';
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function renderEndScreen(state) {
  const won = state.screen === 'win';
  const confetti = won
    ? Array.from({ length: 42 }, (_, i) => {
        const glyphs = ['▲', '●', '◆', '■', '✦'];
        const colours = ['#ff5a3c', '#38b6ff', '#2fe6b0', '#ffb52e', '#ffe9a8'];
        return `<span class="confetti" style="left:${(i * 37) % 100}%;animation-delay:${(i % 14) * 0.16}s;color:${colours[i % 5]}">${glyphs[i % 5]}</span>`;
      }).join('')
    : '';
  $('end-screen').innerHTML = `
    ${confetti}
    <div class="end-crown">${won ? '👑' : '🌊'}</div>
    <h2 class="${won ? 'win-title' : 'loss-title'}">${won ? 'THE TIDECROWN IS YOURS' : 'THE CURRENT TAKES YOU'}</h2>
    <p class="end-line">${won
      ? `Vex dissolves into foam in round ${state.round}. You stand at ${state.player.life} ♥.`
      : `Vex still stands at ${state.opponent.life} ♥ in round ${state.round}. Read her intent, counter her suit, and return.`}</p>
    <div class="end-stats">
      <span>Final score <b>${state.score}</b></span>
      <span>Rounds <b>${state.round}</b></span>
      <span>Your life <b>${state.player.life} ♥</b></span>
      <span>Vex’s life <b>${state.opponent.life} ♥</b></span>
    </div>
    <button id="again-button" type="button">${won ? '⚔ &nbsp;Defend the crown' : '↻ &nbsp;Duel again'}</button>
    <p class="keys">Press R or Enter to play again</p>`;
}
