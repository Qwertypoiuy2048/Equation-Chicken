const test = require('node:test');
const assert = require('node:assert/strict');
const Room = require('../room-adapter.js');

test('room adapter saves and loads state through its local implementation', () => {
  const values = new Map();
  const previousStorage = global.localStorage;
  global.localStorage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };

  try {
    const state = { phase: 'turn', currentPlayer: 2 };
    Room.saveState(state);
    const restored = Room.loadState(saved => ({ ...saved, restored: true }));
    assert.deepEqual(restored, { phase: 'turn', currentPlayer: 2, restored: true });
  } finally {
    global.localStorage = previousStorage;
  }
});

test('room adapter returns a default state when stored data is invalid', () => {
  const previousStorage = global.localStorage;
  global.localStorage = {
    getItem: () => '{not valid json',
    setItem: () => {}
  };

  try {
    assert.deepEqual(Room.loadState(() => ({ phase: 'turn' })), { phase: 'turn' });
  } finally {
    global.localStorage = previousStorage;
  }
});
