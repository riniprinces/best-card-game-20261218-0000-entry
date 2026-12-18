// input.js — keyboard play: 1-6 play the card in that slot, Space or E
// ends the turn, Enter starts, R restarts. Mouse play is wired where
// the hand is rendered (render-table.js), both paths land in main.js.

export function bindKeyboard(handlers) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '6') {
      handlers.onPlaySlot(Number(key) - 1);
    } else if (key === ' ' || key === 'e') {
      event.preventDefault();
      handlers.onEndTurn();
    } else if (key === 'enter') {
      handlers.onConfirm();
    } else if (key === 'r') {
      handlers.onRestart();
    }
  });
}

export function bindButtons(handlers) {
  document.getElementById('start-button').addEventListener('click', handlers.onConfirm);
  document.getElementById('end-turn-button').addEventListener('click', handlers.onEndTurn);
  // The again-button is re-rendered with the end screen; delegate clicks.
  document.getElementById('end-screen').addEventListener('click', (event) => {
    if (event.target.id === 'again-button') handlers.onRestart();
  });
}
