/*
 * Storage boundary for game state.
 *
 * The local implementation still uses localStorage, but the rest of the
 * application talks to this adapter instead of depending on browser storage
 * directly. An online room implementation can replace these functions later
 * without changing the game UI or rules.
 */
(function attachRoomAdapter(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.EquationChickenRoom = api;
})(typeof globalThis === 'object' ? globalThis : this, function createRoomAdapter() {
  const LOCAL_STATE_KEY = 'equation-chicken-state';

  function loadState(createState) {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_STATE_KEY));
      return saved ? createState(saved) : createState();
    } catch {
      return createState();
    }
  }

  function saveState(state) {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  }

  return {
    loadState,
    saveState
  };
});
