/*
 * Room and game-state adapter.
 *
 * Local mode uses localStorage and needs no backend. Online mode uses the
 * Supabase RPCs and realtime publication defined in supabase-schema.sql.
 * The rest of the application should depend on this file instead of calling
 * either storage mechanism directly.
 */
(function attachRoomAdapter(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.EquationChickenRoom = api;
})(typeof globalThis === 'object' ? globalThis : this, function createRoomAdapter(root) {
  const LOCAL_STATE_KEY = 'equation-chicken-state';
  const SESSION_KEY = 'equation-chicken-session-id';
  const ROOM_CONTEXT_KEY = 'equation-chicken-room-context';
  let supabaseClient = null;

  function loadState(createState) {
    try {
      const saved = JSON.parse(root.localStorage.getItem(LOCAL_STATE_KEY));
      return saved ? createState(saved) : createState();
    } catch {
      return createState();
    }
  }

  function saveState(state) {
    root.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  }

  function getOrCreateSessionId() {
    const storage = root.localStorage;
    let sessionId = storage.getItem(SESSION_KEY);
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      storage.setItem(SESSION_KEY, sessionId);
    }
    return sessionId;
  }

  function saveRoomContext(result) {
    if (!result || !result.room || !result.room.id) {
      throw new Error('A room result is required to save room context.');
    }

    const context = {
      mode: 'online',
      roomId: result.room.id,
      roomCode: result.room.room_code,
      playerNumber: result.playerNumber,
      sessionId: result.sessionId,
      stateVersion: result.room.state_version,
      roomStatus: result.room.status
    };

    root.localStorage.setItem(ROOM_CONTEXT_KEY, JSON.stringify(context));
    return context;
  }

  function loadRoomContext() {
    try {
      const saved = root.localStorage.getItem(ROOM_CONTEXT_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }

  function clearRoomContext() {
    root.localStorage.removeItem(ROOM_CONTEXT_KEY);
  }

  function configure(config = {}) {
    if (config.client) {
      supabaseClient = config.client;
      return supabaseClient;
    }

    const settings = { ...(root.EquationChickenSupabaseConfig || {}), ...config };
    const library = root.supabase;
    if (!settings.url || !settings.anonKey) {
      throw new Error('Supabase URL and publishable key are required for online mode.');
    }
    if (!library || typeof library.createClient !== 'function') {
      throw new Error('The Supabase client library is not loaded.');
    }
    supabaseClient = library.createClient(settings.url, settings.anonKey);
    return supabaseClient;
  }

  function isOnlineConfigured() {
    const settings = root.EquationChickenSupabaseConfig || {};
    return Boolean(supabaseClient || (settings.url && settings.anonKey));
  }

  function client() {
    if (!supabaseClient) configure();
    return supabaseClient;
  }

  function roomFromRpc(data) {
    return Array.isArray(data) ? data[0] || null : data || null;
  }

  function ensureRoom(room) {
    if (!room) throw new Error('Supabase returned no room.');
    return room;
  }

  function formatError(error) {
    if (typeof error === 'string') return error;
    if (error && typeof error.message === 'string' && error.message) return error.message;
    if (error && typeof error.error_description === 'string' && error.error_description) return error.error_description;
    if (error && typeof error.statusText === 'string' && error.statusText) return error.statusText;
    try {
      const serialized = JSON.stringify(error);
      return serialized && serialized !== '{}' ? serialized : 'An unexpected error occurred.';
    } catch {
      return 'An unexpected error occurred.';
    }
  }

  function generateRoomCode(length = 4) {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    return Array.from(values, value => alphabet[value % alphabet.length]).join('');
  }

  function isValidCode(code) {
    if (typeof code !== 'string') return false;
    const normalized = code.trim().toUpperCase();
    return /^[A-HJKMNP-Z2-9]{4}$/.test(normalized);
  }

  async function createRoom(initialState, roomCode = generateRoomCode()) {
    const sessionId = getOrCreateSessionId();
    const { data, error } = await client().rpc('create_room', {
      p_room_code: roomCode,
      p_session_id: sessionId,
      p_initial_state: initialState || {}
    });
    if (error) throw error;
    return { room: ensureRoom(roomFromRpc(data)), playerNumber: 1, sessionId };
  }

  async function joinRoom(roomCode) {
    const sessionId = getOrCreateSessionId();
    const { data, error } = await client().rpc('join_room', {
      p_room_code: roomCode,
      p_session_id: sessionId
    });
    if (error) throw error;
    const room = ensureRoom(roomFromRpc(data));
    return { room, playerNumber: room.player_1_session === sessionId ? 1 : 2, sessionId };
  }

  async function getRoom(roomId) {
    const { data, error } = await client().from('rooms').select('*').eq('id', roomId).maybeSingle();
    if (error) throw error;
    return data;
  }

  async function publishRoomState(roomId, state, expectedVersion, sessionId = getOrCreateSessionId()) {
    const { data, error } = await client().rpc('publish_room_state', {
      p_room_id: roomId,
      p_expected_version: expectedVersion,
      p_session_id: sessionId,
      p_state: state
    });
    if (error) throw error;
    return ensureRoom(roomFromRpc(data));
  }

  function subscribeToRoom(roomId, onRoomUpdate, onConnectionChange = () => {}, onPresenceChange = () => {}, presenceKey = null) {
    const channelOptions = presenceKey ? { config: { presence: { key: presenceKey } } } : undefined;
    const channel = client()
      .channel(`equation-chicken-room-${roomId}`, channelOptions)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}`
      }, payload => onRoomUpdate(payload.new))
      .on('presence', { event: 'sync' }, () => onPresenceChange(channel.presenceState()))
      .on('presence', { event: 'join' }, () => onPresenceChange(channel.presenceState()))
      .on('presence', { event: 'leave' }, () => onPresenceChange(channel.presenceState()))
      .subscribe(status => {
        if (presenceKey && status === 'SUBSCRIBED') channel.track({ sessionId: presenceKey });
        onConnectionChange({
          connected: status === 'SUBSCRIBED',
          status
        });
      });

    return () => client().removeChannel(channel);
  }

  async function leaveRoom(roomId) {
    if (!supabaseClient || !roomId) return;
    const channel = supabaseClient.getChannels().find(item => item.topic.endsWith(roomId));
    if (channel) await supabaseClient.removeChannel(channel);
  }

  return {
    loadState,
    saveState,
    getOrCreateSessionId,
    saveRoomContext,
    loadRoomContext,
    clearRoomContext,
    configure,
    isOnlineConfigured,
    formatError,
    generateRoomCode,
    isValidCode,
    createRoom,
    joinRoom,
    getRoom,
    subscribeToRoom,
    publishRoomState,
    leaveRoom
  };
});
