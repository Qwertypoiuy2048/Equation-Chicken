const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pages = ['game.html', 'challenge.html', 'result.html'];

test('all primary pages load shared CSS, state, and browser scripts', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /styles\.css/);
    assert.match(html, /equation\.js/);
    assert.match(html, /game-state\.js/);
    assert.match(html, /supabase-config\.js/);
    assert.match(html, /room-adapter\.js/);
    assert.match(html, /script\.js/);
  }
});

test('online pages expose status surfaces and preserve room navigation context', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /data-online-status/);
    assert.match(html, /data-room-code-display/);
    assert.match(html, /data-room-code-value/);
  }

  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(browserScript, /gameSession\.roomStatus/);
  assert.match(browserScript, /preserveOnlineLinks/);
  assert.match(browserScript, /reloadOnlineState/);
  assert.match(browserScript, /onlineDrawingDraft/);
  assert.match(browserScript, /!state\.challengedPlayer && !isOnlineMode\(\)/);
  assert.match(browserScript, /onlinePageForState/);
  assert.match(browserScript, /redirectForOnlinePhase/);
  assert.match(browserScript, /EquationChickenRoom\.formatError/);
});

test('room lobby uses scoped element declarations', () => {
  const roomScript = fs.readFileSync(path.join(root, 'room.js'), 'utf8');
  assert.match(roomScript, /const\s+join_button\s*=/);
  assert.match(roomScript, /const\s+play_L_button\s*=/);
  assert.match(roomScript, /const\s+play_O_button\s*=/);
});

test('the turn page binds its displayed equation to shared state', () => {
  const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(html, /id="equation-editor"/);
  assert.match(html, /class="equation-prefix"[^>]*>y =</);
  assert.match(html, /aria-label="Right side of equation"/);
  assert.match(html, /id="equation-preview"/);
  assert.match(html, /id="turn-x-min"/);
  assert.match(html, /id="turn-x-max"/);
  assert.match(html, /id="turn-y-min"/);
  assert.match(html, /id="turn-y-max"/);
  assert.match(browserScript, /editor\.value = equationExpression\(state\.equation\)/);
  assert.match(html, /data-equation-history/);
  assert.match(browserScript, /setText\('\[data-equation-history\]', state\.history\.join/);
});

test('the turn page exposes verify and revert equation controls', () => {
  const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(html, /id="equation-editor"/);
  assert.match(html, /id="turn-actions"/);
  assert.match(html, /data-action="start-edit"/);
  assert.match(html, /data-action="start-bounds"/);
  assert.match(html, /id="edit-actions"[^>]*hidden/);
  assert.match(html, /id="bounds-actions"[^>]*hidden/);
  assert.match(html, /class="screen-instructions"/);
  assert.match(html, /data-action="verify-equation"/);
  assert.match(html, /data-action="accept-equation"/);
  assert.match(html, /data-action="accept-equation"/);
  assert.match(html, /data-action="revert-equation"/);
  assert.match(html, /data-action="verify-bounds"/);
  assert.match(html, /data-action="accept-bounds"/);
  assert.match(html, /data-action="revert-bounds"/);
  assert.match(browserScript, /EquationParser\.validateEdit\(state\.equation, candidate\)/);
  assert.match(browserScript, /Game\.acceptTurnEquation\(state, verifiedEquation\)/);
  assert.match(browserScript, /Game\.acceptTurnBounds\(state, verifiedTurnEdit\)/);
  assert.match(browserScript, /Make one equation change before verifying/);
  assert.match(browserScript, /Change exactly one graph boundary at a time/);
  assert.match(browserScript, /changedBounds\(validation\.bounds, state\.bounds\)/);
  assert.match(browserScript, /navigate\('game\.html'\)/);
  assert.match(browserScript, /Game\.revertEquation\(state\)/);
  assert.match(browserScript, /function equationExpression\(equation\)/);
  assert.match(browserScript, /function makeEquation\(expression\)/);
  assert.match(browserScript, /accept\.classList\.add\('ready'\)/);
  assert.match(browserScript, /EquationParser\.annotateTokens/);
  assert.match(browserScript, /validation\.changes/);
});

test('inline problem tokens have dedicated styling', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(css, /\.problem-token\s*\{/);
  assert.match(css, /\.valid-token\s*\{/);
});

test('verified Accept has a distinct ready style and screens have instructions', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const challenge = fs.readFileSync(path.join(root, 'challenge.html'), 'utf8');
  const result = fs.readFileSync(path.join(root, 'result.html'), 'utf8');
  assert.match(css, /\.action\.ready\s*\{/);
  assert.match(challenge, /class="screen-instructions"/);
  assert.match(result, /class="screen-instructions"/);
});

test('the result page contains final judgment choices', () => {
  const html = fs.readFileSync(path.join(root, 'result.html'), 'utf8');
  assert.match(html, /id="final-judgment"/);
  assert.match(html, /data-action="award-player" data-winner="1"/);
  assert.match(html, /data-action="award-player" data-winner="2"/);
  assert.match(html, /data-action="resolve-draw"/);
  assert.match(html, /id="final-graph-sketch"/);
  assert.match(html, /data-final-equation/);
  assert.match(fs.readFileSync(path.join(root, 'script.js'), 'utf8'), /setText\('\[data-final-equation\]', currentState\.equation\)/);
});

test('the challenge page contains the drawing and challenge controls', () => {
  const html = fs.readFileSync(path.join(root, 'challenge.html'), 'utf8');
  for (const action of ['undo-drawing', 'clear-drawing', 'submit-drawing', 'accept-drawing', 'reject-drawing', 'accept-loss', 'counter-challenge', 'forfeit']) {
    assert.match(html, new RegExp(`data-action="${action}"`));
  }
  assert.match(html, /id="graph-sketch"/);
  assert.match(html, /data-tool="freehand"/);
  assert.match(html, /data-tool="point"/);
  assert.match(html, /data-tool="line"/);
  assert.match(html, /data-tool="plotter"/);
  assert.match(html, /id="x-min"/);
  assert.match(html, /id="x-max"/);
  assert.match(html, /id="y-min"/);
  assert.match(html, /id="y-max"/);
  assert.match(html, /data-action="apply-view"/);
  assert.match(html, /id="scratch-equation"/);
  assert.match(html, /Scratchpad only/);
});

test('browser script contains the shared state and interaction entry points', () => {
  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(browserScript, /EquationChickenRoom\.loadState/);
  assert.match(browserScript, /EquationChickenRoom\.saveState/);
  assert.match(browserScript, /renderChallengePage/);
  assert.match(browserScript, /finishMatch/);
  assert.match(browserScript, /data-action/);
  assert.match(browserScript, /closest\('\[data-action\], \[data-tool\]'\)/);
});

test('shared CSS keeps hidden challenge sections hidden', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(css, /\.hidden\s*\{\s*display:\s*none\s*!important;/);
});

test('drawings and reference use separate colors without clearing the counter drawing', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(css, /--counter-drawing:\s*var\(--player-two\)/);
  assert.match(css, /--reference:\s*#2a8f52/);
  assert.match(browserScript, /setStrokeColor/);
  assert.doesNotMatch(browserScript, /if \(drawing\) drawing\.clear\(\);\s*renderChallengePage\(state\);/);
});

test('reference graph is generated from the equation by the shared p5 sketch', () => {
  const challenge = fs.readFileSync(path.join(root, 'challenge.html'), 'utf8');
  const result = fs.readFileSync(path.join(root, 'result.html'), 'utf8');
  const browserScript = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  const graphSketch = fs.readFileSync(path.join(root, 'graph-sketch.js'), 'utf8');
  assert.match(challenge, /p5\.min\.js/);
  assert.match(challenge, /graph-sketch\.js/);
  assert.match(result, /p5\.min\.js/);
  assert.match(result, /graph-sketch\.js/);
  assert.match(browserScript, /EquationGraph\.createGraphSketch/);
  assert.match(browserScript, /referenceVisible: true/);
  assert.match(graphSketch, /EquationParser\.tryCompile\(options\.equation\)/);
  assert.match(graphSketch, /graph\.evaluate\(graphX\)/);
  assert.match(graphSketch, /stroke\.tool === 'point'/);
  assert.match(graphSketch, /stroke\.tool === 'line'/);
  assert.match(graphSketch, /options\.tool === 'plotter'/);
  assert.match(graphSketch, /niceStep/);
  assert.match(graphSketch, /squareGridStep/);
  assert.match(graphSketch, /tickValues/);
  assert.match(graphSketch, /pixelToGraph/);
  assert.match(graphSketch, /const point = pixelToGraph\(\{ x: p\.mouseX, y: p\.mouseY \}\)/);
  assert.match(browserScript, /Each minimum must be smaller than its maximum/);
  assert.match(graphSketch, /plotStroke = null; sketch\.redraw\(\)/);
  assert.match(browserScript, /state\.drawings\.splice\(0, state\.drawings\.length/);
  assert.match(browserScript, /undoCurrent\(\)/);
});
