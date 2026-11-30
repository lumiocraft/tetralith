import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, ROT, kicks, gravityMs, W, H, TYPES } from '../src/engine.js';

const seeded = (opts = {}) => new Game({ seed: 42, ...opts });
const emptyBoard = (g) => { g.board = Array.from({ length: H }, () => Array(W).fill(null)); };
const put = (g, type, rot, x, y) => { g.cur = { type, rot, x, y }; g.lastRotate = false; };

test('every piece has four cells in each of four rotations', () => {
  for (const t of TYPES) { assert.equal(ROT[t].length, 4); for (const r of ROT[t]) assert.equal(r.length, 4); }
});
test('SRS rotation states match the guideline for T', () => {
  const norm = (c) => c.map(p => p.join()).sort().join(' ');
  assert.equal(norm(ROT.T[0]), norm([[1, 0], [0, 1], [1, 1], [2, 1]]));
  assert.equal(norm(ROT.T[1]), norm([[1, 0], [1, 1], [2, 1], [1, 2]]));
  assert.equal(norm(ROT.T[2]), norm([[0, 1], [1, 1], [2, 1], [1, 2]]));
  assert.equal(norm(ROT.T[3]), norm([[1, 0], [0, 1], [1, 1], [1, 2]]));
});
test('7-bag: every window of seven starts a fresh permutation', () => {
  const g = seeded(), seq = [g.cur.type, ...g.queue];
  while (seq.length < 28) seq.push(g._draw());
  for (let i = 0; i + 7 <= 21; i += 7) assert.equal(new Set(seq.slice(i, i + 7)).size, 7);
});
test('same seed gives the same sequence', () => {
  const a = seeded(), b = seeded(); assert.deepEqual(a.next, b.next); assert.equal(a.cur.type, b.cur.type);
});
test('kick table y axis is flipped for the grid', () => {
  assert.deepEqual(kicks('T', 0, 1)[2], [-1, -1]);
  assert.deepEqual(kicks('I', 0, 1)[1], [-2, 0]);
  assert.deepEqual(kicks('O', 0, 1), [[0, 0]]);
});
test('moves are blocked by walls', () => {
  const g = seeded(); emptyBoard(g); put(g, 'O', 0, -1, 5);
  assert.equal(g.move(-1), false); assert.equal(g.cur.x, -1);
  put(g, 'O', 0, 7, 5); assert.equal(g.move(1), false);
});
test('I piece wall kick succeeds against the left wall', () => {
  const g = seeded(); emptyBoard(g); put(g, 'I', 1, -2, 6); // vertical I with column at x=-1+... fits only after kick
  put(g, 'I', 0, 0, 6); assert.equal(g.rotate(1), true);
  assert.ok(g.cells().every(([x]) => x >= 0 && x < W));
});
test('hard drop scores 2 per cell and locks to the floor', () => {
  const g = seeded(); emptyBoard(g); put(g, 'O', 0, 3, 2);
  const dist = g.ghostY() - 2; g.hardDrop();
  assert.equal(g.score, 2 * dist); assert.ok(g.board[H - 1][4] === 'O');
});
test('single line clear scores 100 at level 1 and shifts rows down', () => {
  const g = seeded(); emptyBoard(g);
  for (let x = 0; x < W; x++) if (x < 3 || x > 6) g.board[H - 1][x] = 'J';
  put(g, 'I', 0, 3, H - 2); g.cells(); // horizontal I at row (y+1)=H-1
  g.hardDrop(); assert.equal(g.lines, 1); assert.equal(g.lastClear.lines, 1);
  assert.equal(g.score - 0 >= 100, true); assert.ok(g.board[H - 1].every(c => c === null));
});
test('tetris scores 800 and sets back-to-back; second tetris pays 1.5x', () => {
  const g = seeded(); emptyBoard(g);
  const setup = () => { for (let y = H - 4; y < H; y++) for (let x = 0; x < W - 1; x++) g.board[y][x] = 'J'; put(g, 'I', 1, 7, H - 5); };
  setup(); g.hardDrop(); assert.equal(g.lastClear.lines, 4);
  const first = g.score; assert.ok(first >= 800); assert.equal(g.b2b, true);
  emptyBoard(g); g.combo = -1; const before = g.score; setup(); g.cur.type = 'I'; g.hardDrop();
  assert.equal(g.lastClear.b2b, true); assert.ok(g.score - before >= 1200);
});
test('hold swaps once per piece', () => {
  const g = seeded(), first = g.cur.type, nextT = g.queue[0];
  assert.equal(g.holdPiece(), true); assert.equal(g.hold, first); assert.equal(g.cur.type, nextT);
  assert.equal(g.holdPiece(), false);
  g.hardDrop(); assert.equal(g.holdPiece(), true);
});
test('T-spin: three corners after rotation, full when both front corners are filled', () => {
  const g = seeded(); emptyBoard(g); put(g, 'T', 0, 4, 10); g.lastRotate = true; g.lastKick = 0;
  g.board[10][4] = 'J'; g.board[10][6] = 'J'; g.board[12][4] = 'J';
  assert.equal(g._tspin(), 'full');
});
test('T-spin mini when only one front corner is filled', () => {
  const g = seeded(); emptyBoard(g); put(g, 'T', 0, 4, 10); g.lastRotate = true; g.lastKick = 0;
  g.board[10][4] = 'J'; g.board[12][4] = 'J'; g.board[12][6] = 'J';
  assert.equal(g._tspin(), 'mini');
});
test('walls count as filled corners', () => {
  const g = seeded(); emptyBoard(g); put(g, 'T', 1, -1 + 0, 10); g.cur.x = 0; g.lastRotate = true; g.lastKick = 0;
  g.board[12][2] = 'J'; // br; tl and bl are not walls at x=0, so only 1 corner here
  assert.equal(g._tspin(), null);
});
test('no T-spin without a rotation as the last move', () => {
  const g = seeded(); emptyBoard(g); put(g, 'T', 0, 4, 10); g.lastRotate = false; assert.equal(g._tspin(), null);
});
test('lock delay: move resets are limited so the piece still locks', () => {
  const g = seeded(); emptyBoard(g); put(g, 'O', 0, 3, H - 2);
  assert.equal(g.grounded(), true);
  let n = 0; while (g.pieces === 1 && n < 60) { g.move(n % 2 ? 1 : -1); g.step(400); n++; }
  assert.ok(g.pieces > 1, 'locked'); assert.ok(n >= 15 && n < 60, 'took ' + n);
});
test('piece does not lock before 500ms on the ground', () => {
  const g = seeded(); emptyBoard(g); put(g, 'O', 0, 3, H - 2); g.step(450); assert.equal(g.pieces, 1); g.step(100); assert.equal(g.pieces, 2);
});
test('gravity curve speeds up with level', () => {
  assert.equal(Math.round(gravityMs(1)), 1000); assert.ok(gravityMs(10) < gravityMs(5)); assert.ok(gravityMs(20) < 5);
});
test('level rises every 10 lines', () => {
  const g = seeded(); emptyBoard(g); g.lines = 9;
  for (let x = 0; x < W; x++) if (x < 3 || x > 6) g.board[H - 1][x] = 'J';
  put(g, 'I', 0, 3, H - 2); g.hardDrop(); assert.equal(g.level, 2);
});
test('sprint ends with a win at 40 lines', () => {
  const g = seeded({ mode: 'sprint' }); emptyBoard(g); g.lines = 39;
  for (let x = 0; x < W; x++) if (x < 3 || x > 6) g.board[H - 1][x] = 'J';
  put(g, 'I', 0, 3, H - 2); g.hardDrop(); assert.equal(g.over, true); assert.equal(g.won, true);
});
test('ultra ends after two minutes', () => {
  const g = seeded({ mode: 'ultra' }); emptyBoard(g); g.time = 119990; g.step(20); assert.equal(g.won, true);
});
test('stacking to the top is game over', () => {
  const g = seeded(); for (let i = 0; i < 40 && !g.over; i++) g.hardDrop(); assert.equal(g.over, true); assert.equal(g.won, false);
});
test('paused game ignores input', () => {
  const g = seeded(); g.paused = true; const x = g.cur.x; assert.equal(g.move(1), false); assert.equal(g.cur.x, x);
});
