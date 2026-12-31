import assert from "node:assert/strict";
import test from "node:test";
import { Breakout } from "../src/games/breakout.js";
import { Snake } from "../src/games/snake.js";
import { Tetris } from "../src/games/tetris.js";

// Repeatable "random" numbers.
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function record(Game, seed = 7) {
  const events = [];
  return { events, game: new Game({ random: seeded(seed), emit: (event) => events.push(event) }) };
}

test("snake eats, grows and comes out of the opposite wall", () => {
  const { game, events } = record(Snake);
  game.apple = { x: 9, y: 12 };
  game.move();
  assert.deepEqual([game.cells.length, game.score, events], [5, 10, ["point"]]);
  assert.ok(!game.cells.some(({ x, y }) => x === game.apple.x && y === game.apple.y));

  game.apple = { x: 0, y: 0 };
  while (game.cells[0].x < Snake.COLS - 1) game.move();
  game.move();
  assert.deepEqual(game.cells[0], { x: 0, y: 12 });
});

test("snake can't reverse, even with two quick key presses", () => {
  const { game } = record(Snake);
  game.press("left");
  assert.deepEqual(game.turns, []);
  game.press("up");
  game.press("down");
  assert.deepEqual(game.turns, ["up"]);
  game.press("left");
  game.move();
  game.move();
  assert.equal(game.direction, "left");
  assert.equal(game.over, false);
});

test("snake may follow its tail, but not cross its body", () => {
  const { game, events } = record(Snake);
  game.apple = { x: 0, y: 0 };
  for (const turn of ["up", "left", "down", "right"]) {
    game.press(turn);
    game.move();
  }
  assert.equal(game.over, false);

  game.cells = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
  game.direction = "right";
  game.turns = ["down"];
  game.move();
  assert.equal(game.over, true);
  assert.deepEqual(events, ["lose"]);
});

test("tetris clears full lines and scores them", () => {
  const { game, events } = record(Tetris);
  for (const row of [18, 19]) game.field[row] = game.field[row].map((_, x) => (x < 2 ? null : "J"));
  game.field[17][5] = "T";
  game.piece = { name: "O", matrix: [[true, true], [true, true]], x: 0, y: 0 };
  game.press("action");
  assert.equal(game.lines, 2);
  assert.equal(game.score, 300 + 18 * 2);
  assert.equal(game.field.length, 20);
  assert.equal(game.field[19][5], "T");
  assert.deepEqual(events, ["point"]);
});

test("tetris pieces stay inside the walls and turn next to them", () => {
  const { game } = record(Tetris);
  game.piece = { name: "I", matrix: [0, 1, 2, 3].map(() => [false, false, true, false]), x: 0, y: 4 };
  game.press("left");
  game.release("left");
  game.press("left");
  game.release("left");
  game.press("left");
  assert.equal(game.piece.x, -2);
  game.press("up");
  assert.ok(game.fits(game.piece.matrix, game.piece.x, game.piece.y));
  assert.equal(game.piece.x, 0);
});

test("tetris deals each piece once per bag", () => {
  const { game } = record(Tetris);
  const dealt = [game.piece.name, game.following, ...Array.from({ length: 5 }, () => game.deal())];
  assert.equal(new Set(dealt).size, 7);
});

test("tetris ends when the stack reaches the top", () => {
  const { game, events } = record(Tetris);
  while (!game.over) game.press("action");
  assert.equal(events.at(-1), "lose");
  const { score } = game;
  game.press("action");
  game.step(5);
  assert.equal(game.score, score);
});

test("breakout waits for the serve, then breaks bricks", () => {
  const { game, events } = record(Breakout);
  game.step(1);
  assert.equal(game.waiting, true);
  game.press("action");
  for (let i = 0; i < 120 && !game.score; i++) game.step(1 / 60);
  assert.equal(game.bricks.length, 95);
  assert.equal(game.score, 1);
  assert.ok(events.includes("point"));
});

test("breakout takes a ball for each miss, and ends after three", () => {
  const { game, events } = record(Breakout);
  for (let ball = 0; ball < 3; ball++) {
    game.launch();
    game.ball.y = 700;
    game.step(1 / 60);
  }
  assert.deepEqual([game.lives, game.over], [0, true]);
  assert.deepEqual(events.filter((event) => event !== "hit"), ["miss", "miss", "lose"]);
});

test("breakout builds a new wall when the last brick goes", () => {
  const { game } = record(Breakout);
  game.launch();
  game.bricks = [{ x: 200, y: 200, points: 7 }];
  Object.assign(game.ball, { x: 220, y: 230, dx: 0, dy: -1 });
  game.step(0.05);
  game.step(0.05);
  assert.deepEqual([game.level, game.bricks.length, game.waiting], [2, 96, true]);
});

for (const [Game, least] of [[Snake, 100], [Tetris, 500], [Breakout, 100]]) {
  test(`${Game.name} can play itself`, () => {
    const { game } = record(Game);
    for (let i = 0; i < 60 * 90 && !game.over; i++) {
      if (i % 4 === 0) game.autopilot();
      game.step(1 / 60);
    }
    assert.ok(game.score >= least, `scored ${game.score}`);
  });
}
