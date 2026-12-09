# Equation Chicken: Minimal Online Multiplayer Change Plan

## Goal

Move the current two-player, browser-local game to a small online multiplayer prototype while keeping the existing static GitHub Pages frontend and avoiding required ongoing cost.

This plan intentionally allows the browser to enforce game rules for the first prototype. The backend will synchronize rooms and state, but it will not yet be a fully trusted authoritative game server.

## Prototype assumptions

- GitHub Pages continues hosting the static HTML, CSS, and JavaScript.
- Supabase Free is the suggested backend, although the room adapter should hide the provider-specific details.
- Players join with a room code or link.
- There are exactly two players per room.
- Players are anonymous; no full account system is required initially.
- The latest shared state is stored as JSON for each room.
- Turn actions synchronize when accepted, not on every keystroke.
- Drawing strokes remain local while being created and are sent only when the player submits the drawing.
- A player can technically cheat through browser developer tools. That is accepted for this test.

## Current architecture

The current project is a static multi-page application:

- `game.html` displays and edits the turn state.
- `challenge.html` handles drawing, judging, and counter-challenges.
- `result.html` handles final judgment and match results.
- `script.js` loads and saves the entire state through the room adapter.
- `game-state.js` contains state creation and state transitions.
- `equation.js` validates and compiles equations in the browser.
- `graph-sketch.js` renders the graph and creates drawing strokes.
- `tests/` tests the state transitions, equation behavior, and page structure.

The primary architectural replacement is:

```text
local room state adapter
        |
        v
Supabase room record + realtime subscription
```

## Files to add

### `index.html`

Add a small room lobby page that lets the user:

- Create a room.
- Enter a room code.
- Join as Player 1 or Player 2.
- Copy or display an invite link.
- See whether the second player has joined.
- Start the match once both players are present.

The page should not contain game rules. It should only manage room entry and connection status.

### `room.js`

Add room-lobby behavior:

- Read a room code from the URL when present.
- Generate a short room code when creating a room.
- Create or join the backend room.
- Store a browser session ID locally.
- Store the assigned player number locally.
- Redirect both players to `game.html?room=ROOM_CODE` after the room is ready.
- Display connection errors and waiting status.

### `room-adapter.js`

Add a provider-neutral backend adapter. It should expose functions similar to:

```js
createRoom()
joinRoom(roomId)
getRoom(roomId)
subscribeToRoom(roomId, onRoomUpdate, onConnectionChange)
publishRoomState(roomId, state, expectedVersion)
leaveRoom(roomId)
```

This file should contain Supabase-specific code. The rest of the game should not directly call Supabase APIs.

### `supabase-schema.sql`

Document the table and policies needed by the backend. The initial table can be small:

```text
rooms
  id
  room_code
  status
  state_json
  state_version
  player_1_session
  player_2_session
  created_at
  updated_at
```

The SQL file should include:

- Table creation.
- A unique constraint on the room code.
- Realtime publication configuration if required.
- Basic read/write policies suitable for the prototype.
- Cleanup guidance for abandoned rooms.

The public browser key may be used in the frontend. A Supabase service-role key must never be placed in this repository or shipped to the browser.

#### Publishable key:
sb_publishable_iQXS7vjr8N62sJYJmILBcg_C9bCTFI4
#### Supabase link
https://aymhpzsgvetdjuvtowte.supabase.co

## Files to modify

### `game.html`

Add:

- A room/player status area.
- A waiting-for-opponent state.
- A connection status indicator.
- A room code display or copy button.
- A link back to the room lobby if needed.
- Query-string support through `room.html` or a shared room bootstrap script.

The existing turn controls should remain visually similar, but they must be disabled when:

- The room is not connected.
- The opponent has not joined.
- It is not the local player’s turn.
- The match is no longer in the turn phase.

### `challenge.html`

Add:

- Room/player status.
- Connection status.
- A waiting state when the other player needs to judge or act.

Change drawing behavior so that:

- The active player draws into a local draft.
- `Undo` and `Clear` affect only that local draft.
- The opponent does not receive the draft while it is being drawn.
- `Submit drawing` combines the local draft with the shared state and publishes it.
- Once submitted, the shared drawing becomes visible to the other player.

The existing graph-coordinate representation should be preserved. It is better for synchronization than screen-pixel coordinates because it survives different canvas sizes.

### `result.html`

Add:

- Room/player status.
- Connection status.
- A waiting state while the other player decides the result.

Disable result buttons when the local player is not allowed to make that decision. For the first prototype this is a client-side UI restriction; later the backend should enforce it.

### `script.js`

This is the largest client-side change.

#### Replace local persistence

Keep the local `localStorage` implementation inside `room-adapter.js`, and have `script.js` call the adapter so the same UI can later use a room-aware online store.

Current behavior:

```js
const state = EquationChickenRoom.loadState(createState);
EquationChickenRoom.saveState(state);
```

New behavior should be conceptually:

```js
const room = await roomStore.load(roomId);
roomStore.subscribe(roomId, renderFromRemoteState);
await roomStore.publish(roomId, nextState);
```

#### Add application bootstrap

At startup:

1. Read the room code from the URL.
2. Read the local session ID and player number.
3. Connect to the backend.
4. Load the current room state.
5. Subscribe to updates.
6. Render the current page from the received state.
7. Show a waiting or error state if the room is unavailable.

The current page-specific initialization at the bottom of `script.js` should become asynchronous rather than immediately calling `loadState()` from local storage.

#### Add shared state versus local state

Shared state should include:

- Match number.
- Current player.
- Equation.
- Equation history.
- Shared graph bounds, if bounds remain a game action.
- Scores.
- Phase.
- Challenger.
- Challenged player.
- Drawer.
- Counter-challenge status.
- Submitted drawings.
- Drawing-submitted status.
- Winner.
- Next starting player.
- Last result.

Local-only state should include:

- Room connection state.
- Session ID.
- Assigned player number.
- Active drawing tool.
- Equation verification draft.
- Temporary equation editor input.
- Temporary bounds editor input.
- Unsaved local drawing draft.
- Scratchpad contents.
- Personal graph viewport, if view bounds are not meant to be shared.

#### Publish only completed actions

The following actions should publish the new state:

- Starting a challenge.
- Accepting an equation change.
- Accepting a graph-bound change.
- Submitting a drawing.
- Accepting a drawing.
- Rejecting a drawing.
- Accepting a loss.
- Forfeiting.
- Starting a counter-challenge.
- Awarding a player.
- Resolving a draw.
- Starting the next match.

The following should not publish continuously:

- Equation text while the user is typing.
- Bounds while the user is editing them.
- Pointer movements while drawing.
- Scratchpad edits.
- Active tool selection.

#### Add player permission helpers

Add client-side helpers such as:

```js
isLocalPlayer(player)
canEditTurn(state)
canDraw(state)
canJudge(state)
canCounterChallenge(state)
canResolveResult(state)
```

These determine the UI state. They are not a security boundary in the prototype.

#### Add remote update handling

When a remote state arrives:

- Replace the current shared state.
- Preserve local-only UI state where possible.
- Re-render the active page.
- Do not overwrite an unsent drawing draft.
- Do not navigate repeatedly if the page is already correct.
- Navigate only when the phase requires another page and the local player needs to see it.

#### Add stale-update protection

Every published state should include an integer `stateVersion`.

The publisher should send the version it read. The backend update should only succeed when the stored version still matches that expected version. On success, increment the version.

If the update fails because another update won first:

1. Reload the latest state.
2. Show a short message.
3. Ask the player to retry the action.

This is not full server-side rule enforcement, but it prevents accidental last-write-wins overwrites.

### `game-state.js`

Keep the existing transition functions, but make the state model safer for shared use.

Add fields such as:

```js
roomId: null,
stateVersion: 0,
roomStatus: 'waiting',
playerSessions: { 1: null, 2: null }
```

Consider changing transition functions to return a new state rather than mutating a shared object in place. This is not strictly required, but it makes publishing and testing much safer.

Add transition validation or explicit precondition helpers for:

- Current player.
- Current phase.
- Correct drawer.
- Correct judge.
- Correct result decider.

For the first prototype, these checks can be called by the client before publishing. Later, the same checks should run on a trusted backend.

Separate drawing state into:

```text
shared submitted drawings
local unsent drawing draft
```

Do not put an unsent drawing draft into the room JSON, or the opponent may see it before submission.

### `graph-sketch.js`

Modify the drawing callbacks so they support local drafts.

Currently, completed strokes are passed into callbacks that immediately update `state.drawings` and call `saveState()`.

Change this to:

- Send strokes to a local draft callback while graphing.
- Support local clear and local undo.
- Expose a `getDraftDrawing()` or equivalent method.
- Expose a `clearDraft()` method.
- Expose a `commitDraft()` method or allow `script.js` to retrieve the draft.
- Keep graph-coordinate points and `coordinateSpace: 'graph'`.

When a player submits, the draft should be added to the shared drawings exactly once.

### `equation.js`

No major rewrite should be needed.

Keep local equation validation for immediate user feedback. Later, move or duplicate the validation on the backend if cheating prevention becomes important.

Add tests for any shared action payload validation if the backend eventually imports equivalent logic.

### `styles.css`

Add styles for:

- Room code display.
- Waiting status.
- Connected/disconnected status.
- “Your turn” and “Opponent’s turn” states.
- Disabled controls.
- Reconnecting state.
- Room errors.

## Backend behavior for the prototype

### Room creation

When a user creates a room:

1. Generate a collision-resistant room code.
2. Create a default game state.
3. Assign the creator as Player 1.
4. Set room status to `waiting`.
5. Return a room code.

### Room joining

When another user joins:

1. Find the room by code.
2. Assign Player 2 if available.
3. Reject a third player.
4. Set room status to `ready`.
5. Notify both clients.

### State publishing

For this prototype, a client may publish a complete new state after a valid local transition.

The adapter should still:

- Include the room ID.
- Include the expected state version.
- Include the publishing session ID.
- Increment the state version on success.
- Broadcast the saved state to both players.

Do not accept arbitrary client-provided backend credentials. The browser should only use the public client key.

### Reconnection

On reconnect or refresh:

- Reuse the stored session ID.
- Rejoin the existing room.
- Fetch the latest state.
- Restore the assigned player number.
- Do not recreate the room automatically.

If the session ID is lost, show a recovery/join flow rather than silently creating a new player.

### Cleanup

For the initial test, cleanup can be simple:

- Mark rooms inactive after a timeout.
- Delete old rooms periodically if the provider supports scheduled cleanup.
- Or manually delete test rooms from the backend dashboard.

## Important design decisions to make before implementation

### Are graph bounds shared?

The rules describe bounds as shared game state, but the challenge page also has a view control. Decide between:

1. Shared bounds: both players see the same bounds and a bounds action changes the match state.
2. Personal view bounds: each player can view the graph differently, and bounds are not part of the turn state.

The current implementation contains both concepts, so this should be resolved before connecting the backend.

### Should players see the opponent’s page immediately?

The simplest behavior is to let both players remain on their current page and show a status update. A more guided behavior automatically navigates the waiting player to the relevant page when the phase changes.

### What happens when a player closes the browser?

For the first version, show “opponent disconnected” and allow them to reconnect. Forfeiting on disconnect should be a later feature because it requires a timeout policy.

### Should rooms persist across matches?

Recommended: yes. Keep the same room code while the players continue playing multiple matches.

## Testing changes

### Add `tests/room-adapter.test.js`

Test the adapter using a fake backend or mocked provider:

- Creates a room.
- Joins a room.
- Rejects a third player.
- Loads state.
- Publishes a new state.
- Increments state version.
- Rejects stale versions.
- Receives remote updates.
- Reconnects with the same session.

### Extend `tests/game-state.test.js`

Add tests for:

- Room metadata defaults.
- State version behavior.
- Local draft drawings not appearing in shared drawings.
- Submitted drawings appearing exactly once.
- Player-specific action eligibility.
- Match transitions remaining unchanged.

### Add browser/integration tests if available

Test two simulated clients:

1. Player 1 creates a room.
2. Player 2 joins.
3. Player 1 changes the equation.
4. Player 2 receives the new equation.
5. Player 2 draws locally.
6. Player 1 cannot see the drawing before submission.
7. Player 2 submits.
8. Player 1 sees the submitted drawing.
9. Judgment and scoring update both clients.

### Manual test checklist

- Open two different browsers or an incognito window.
- Create and join one room.
- Refresh either browser during every phase.
- Close and reopen one browser.
- Try opening a third browser.
- Test both players taking turns.
- Test a normal accepted drawing.
- Test rejected drawing and counter-challenge.
- Test forfeit.
- Test final judgment.
- Test both-failed result.
- Test next match.
- Test disconnect and reconnect.
- Confirm no drawing is visible before submission.
- Confirm the application remains usable if the backend is temporarily unavailable.

## Deployment and configuration

### GitHub Pages

Keep deploying the static files to GitHub Pages. Add the public backend URL and public client key through a checked-in configuration file only if they are safe to expose.

Never commit:

- A Supabase service-role key.
- Database passwords.
- Private API keys.
- Server-side credentials.

Because GitHub Pages is static, all secrets requiring protection must live in backend-managed settings or server-side functions.

### Backend free-tier precautions

- Use one development project.
- Avoid storing unnecessary drawing history forever.
- Limit room size and drawing payload size.
- Add room expiration.
- Monitor realtime connections and message usage.
- Do not send pointer movement continuously.
- Keep the free-tier project from accumulating abandoned rooms.

## Recommended implementation order

### Phase 1: Abstract local storage

Create a room-state interface while still using `localStorage` underneath. The UI should begin calling the adapter instead of `localStorage` directly.

### Phase 2: Add room lobby

Add room creation, room joining, room codes, session IDs, and player assignment.

### Phase 3: Add remote shared state

Replace the local adapter implementation with Supabase room reads, writes, and realtime subscriptions.

### Phase 4: Add local drawing drafts

Stop publishing drawing changes during pointer activity. Publish only on submission.

### Phase 5: Add waiting and connection UI

Make it clear whose turn it is, who is waiting, and whether the backend connection is healthy.

### Phase 6: Add version protection

Prevent accidental stale-state overwrites.

### Phase 7: Test the full two-browser flow

Run the manual and automated tests before adding authentication or server-side rule enforcement.

## Later hardening, not required for the first test

These should not be part of the minimal first change unless cheating or reliability becomes a problem:

- Server-side equation validation.
- Server-side turn and phase authorization.
- Server-side scoring.
- Authenticated accounts.
- Spectator mode.
- Match history.
- Presence and typing indicators.
- Server-enforced disconnect forfeits.
- Anti-cheat verification of drawings.
- Persistent user profiles.
- Production backups and monitoring.

## Definition of done for the minimal prototype

The first online version is complete when:

- Two browsers can join the same room from GitHub Pages.
- Each browser receives a stable player number.
- Both browsers see the same equation, turn, phase, and score.
- Accepted turn actions appear in both browsers.
- Drawings remain hidden from the opponent until submission.
- Submitted drawings appear for judgment in both browsers.
- The challenge, counter-challenge, result, and next-match flows work.
- Refreshing a browser restores the current room state.
- A third player cannot join the room.
- The app still works locally when configured for a local adapter.
- No paid service is required for the expected test usage.

