const test = require('node:test');
const assert = require('node:assert/strict');
const Room = require('../room-adapter.js');

test('room adapter validates room-code format', () => {
  assert.equal(Room.isValidCode('ABCD'), true);
  assert.equal(Room.isValidCode('abcd'), true);
  assert.equal(Room.isValidCode(' ABCD '), true);
  assert.equal(Room.isValidCode('ABC'), false);
  assert.equal(Room.isValidCode('ABCDEFGHIJKLM'), false);
  assert.equal(Room.isValidCode('AB!D'), false);
  assert.equal(Room.isValidCode('AB01'), false);
  assert.equal(Room.isValidCode(null), false);
  assert.equal(Room.isValidCode(1234), false);
});

test('room adapter formats provider errors for users', () => {
  assert.equal(Room.formatError({ message: 'Room not found' }), 'Room not found');
  assert.equal(Room.formatError(new Error('Network failed')), 'Network failed');
  assert.equal(Room.formatError({ error_description: 'Bad configuration' }), 'Bad configuration');
  assert.equal(Room.formatError('Network failed'), 'Network failed');
  assert.equal(Room.formatError({ code: 'PGRST123' }), '{"code":"PGRST123"}');
});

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

test('room adapter saves and loads room context from a room result', () => {
  const values = new Map();
  const previousStorage = global.localStorage;
  global.localStorage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };

  try {
    const result = {
      room: {
        id: 'room-id',
        room_code: 'ABCD',
        state_version: 0,
        status: 'waiting'
      },
      playerNumber: 1,
      sessionId: 'session-id'
    };

    assert.deepEqual(Room.saveRoomContext(result), {
      mode: 'online',
      roomId: 'room-id',
      roomCode: 'ABCD',
      playerNumber: 1,
      sessionId: 'session-id',
      stateVersion: 0,
      roomStatus: 'waiting'
    });
    assert.deepEqual(Room.loadRoomContext(), Room.saveRoomContext(result));

    Room.clearRoomContext();
    assert.equal(Room.loadRoomContext(), null);
  } finally {
    global.localStorage = previousStorage;
  }
});
