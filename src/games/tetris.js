const COLS = 10;
const ROWS = 20;
const CELL = 28;
const LEFT = 20;
const TOP = 20;
const POINTS = [0, 100, 300, 500, 800];

const PIECES = {
  I: { color: "#49c5d8", cells: ["....", "####", "....", "...."] },
  J: { color: "#4777d1", cells: ["#..", "###", "..."] },
  L: { color: "#ee8f34", cells: ["..#", "###", "..."] },
  O: { color: "#f3c93b", cells: ["##", "##"] },
  S: { color: "#5fb64f", cells: [".##", "##.", "..."] },
  T: { color: "#c667b0", cells: [".#.", "###", "..."] },
  Z: { color: "#e2493b", cells: ["##.", ".##", "..."] },
};

const rotate = (matrix) => matrix.map((row, y) => row.map((_, x) => matrix[matrix.length - 1 - x][y]));

export class Tetris {
  constructor({ emit = () => {}, random = Math.random } = {}) {
    this.emit = emit;
    this.random = random;
    this.score = 0;
    this.lines = 0;
    this.over = false;
    this.field = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = [];
    this.held = null;
    this.fall = 0;
    this.following = this.deal();
    this.spawn();
  }

  get level() {
    return Math.floor(this.lines / 10) + 1;
  }

  get stats() {
    return [["Lines", this.lines], ["Level", this.level]];
  }

  get interval() {
    return Math.max(0.06, 0.8 * 0.82 ** (this.level - 1));
  }

  // Every piece comes up once before any comes up again.
  deal() {
    if (!this.bag.length) this.bag = Object.keys(PIECES);
    return this.bag.splice(Math.floor(this.random() * this.bag.length), 1)[0];
  }

  spawn() {
    const name = this.following;
    this.following = this.deal();
    const matrix = PIECES[name].cells.map((row) => [...row].map((cell) => cell === "#"));
    this.piece = { name, matrix, x: Math.floor((COLS - matrix.length) / 2), y: name === "I" ? -1 : 0 };
    this.plan = null;
    if (!this.fits(matrix, this.piece.x, this.piece.y)) {
      this.over = true;
      this.emit("lose");
    }
  }

  fits(matrix, x, y) {
    return matrix.every((row, dy) =>
      row.every((filled, dx) => {
        if (!filled) return true;
        const column = x + dx;
        const line = y + dy;
        return column >= 0 && column < COLS && line < ROWS && (line < 0 || !this.field[line][column]);
      }),
    );
  }

  shift(dx, dy) {
    const { matrix, x, y } = this.piece;
    if (!this.fits(matrix, x + dx, y + dy)) return false;
    this.piece.x += dx;
    this.piece.y += dy;
    return true;
  }

  turn() {
    const matrix = rotate(this.piece.matrix);
    // Next to a wall or another piece, try to make room by moving sideways.
    const kick = [0, -1, 1, -2, 2].find((dx) => this.fits(matrix, this.piece.x + dx, this.piece.y));
    if (kick === undefined) return;
    this.piece.matrix = matrix;
    this.piece.x += kick;
    this.emit("move");
  }

  press(key) {
    if (this.over) return;
    if (key === "up") this.turn();
    if (key === "action") {
      while (this.shift(0, 1)) this.score += 2;
      this.lock();
    }
    if (key === "left" || key === "right" || key === "down") {
      this.held = { key, wait: 0.18 };
      this.nudge(key);
    }
  }

  release(key) {
    if (this.held?.key === key) this.held = null;
  }

  nudge(key) {
    if (key !== "down") return this.shift(key === "left" ? -1 : 1, 0);
    if (!this.shift(0, 1)) return false;
    this.score += 1;
    this.fall = 0;
    return true;
  }

  step(seconds) {
    if (this.over) return;
    if (this.held) {
      this.held.wait -= seconds;
      while (this.held.wait <= 0) {
        this.held.wait += 0.045;
        this.nudge(this.held.key);
      }
    }
    this.fall += seconds;
    while (this.fall >= this.interval && !this.over) {
      this.fall -= this.interval;
      if (!this.shift(0, 1)) this.lock();
    }
  }

  lock() {
    const { matrix, name, x, y } = this.piece;
    let above = false;
    matrix.forEach((row, dy) =>
      row.forEach((filled, dx) => {
        if (!filled) return;
        if (y + dy < 0) above = true;
        else this.field[y + dy][x + dx] = name;
      }),
    );
    if (above) {
      this.over = true;
      this.emit("lose");
      return;
    }

    const left = this.field.filter((row) => row.some((cell) => !cell));
    const cleared = ROWS - left.length;
    while (left.length < ROWS) left.unshift(Array(COLS).fill(null));
    this.field = left;
    this.score += POINTS[cleared] * this.level;
    this.lines += cleared;
    this.emit(cleared ? "point" : "hit");
    // A key held for the last piece shouldn't slam the next one down.
    if (this.held?.key === "down") this.held = null;
    this.fall = 0;
    this.spawn();
  }

  // Plays by itself on the cabinets nobody is using: tries every landing spot and keeps the flattest.
  autopilot() {
    if (this.over) return;
    this.plan ??= this.bestLanding();
    if (this.plan.turns > 0) {
      this.plan.turns--;
      this.piece.matrix = rotate(this.piece.matrix);
      if (!this.fits(this.piece.matrix, this.piece.x, this.piece.y)) this.plan.turns = 0;
    } else if (this.piece.x !== this.plan.x && this.shift(Math.sign(this.plan.x - this.piece.x), 0)) {
      return;
    } else if (!this.shift(0, 1)) {
      this.lock();
    }
  }

  bestLanding() {
    let best = { cost: Infinity, turns: 0, x: this.piece.x };
    let matrix = this.piece.matrix;
    for (let turns = 0; turns < 4; turns++) {
      for (let x = -2; x < COLS; x++) {
        if (!this.fits(matrix, x, this.piece.y)) continue;
        let y = this.piece.y;
        while (this.fits(matrix, x, y + 1)) y++;
        const cost = this.cost(matrix, x, y);
        if (cost < best.cost) best = { cost, turns, x };
      }
      matrix = rotate(matrix);
    }
    return best;
  }

  cost(matrix, x, y) {
    const field = this.field.map((row) => [...row]);
    matrix.forEach((row, dy) => row.forEach((filled, dx) => filled && y + dy >= 0 && (field[y + dy][x + dx] = "#")));
    const kept = field.filter((row) => row.some((cell) => !cell));
    const cleared = ROWS - kept.length;
    let holes = 0;
    const heights = Array.from({ length: COLS }, (_, column) => {
      const top = kept.findIndex((row) => row[column]);
      if (top === -1) return 0;
      holes += kept.slice(top).filter((row) => !row[column]).length;
      return kept.length - top;
    });
    const total = heights.reduce((sum, height) => sum + height, 0);
    const bumps = heights.slice(1).reduce((sum, height, i) => sum + Math.abs(height - heights[i]), 0);
    return 0.51 * total + 0.36 * holes * 3 + 0.18 * bumps - 0.76 * cleared;
  }

  draw(context) {
    context.fillStyle = "#1a2140";
    context.fillRect(0, 0, 480, 601);
    context.fillStyle = "#10152c";
    context.fillRect(LEFT, TOP, COLS * CELL, ROWS * CELL);
    context.fillStyle = "#1a2140";
    for (let x = 1; x < COLS; x++) context.fillRect(LEFT + x * CELL, TOP, 1, ROWS * CELL);
    for (let y = 1; y < ROWS; y++) context.fillRect(LEFT, TOP + y * CELL, COLS * CELL, 1);

    this.field.forEach((row, y) => row.forEach((name, x) => name && block(context, PIECES[name].color, x, y)));

    const { matrix, name, x, y } = this.piece;
    if (!this.over) {
      let ghost = y;
      while (this.fits(matrix, x, ghost + 1)) ghost++;
      context.globalAlpha = 0.28;
      each(matrix, (dx, dy) => block(context, PIECES[name].color, x + dx, ghost + dy));
      context.globalAlpha = 1;
    }
    each(matrix, (dx, dy) => y + dy >= 0 && block(context, PIECES[name].color, x + dx, y + dy));

    context.fillStyle = "#aeb8e0";
    context.font = "30px Arcade";
    context.textAlign = "center";
    context.fillText("NEXT", 390, 52);
    const next = PIECES[this.following].cells.map((row) => [...row].map((cell) => cell === "#"));
    const size = 28;
    each(next, (dx, dy) => {
      context.fillStyle = PIECES[this.following].color;
      context.fillRect(390 - (next.length * size) / 2 + dx * size, 78 + dy * size, size - 2, size - 2);
    });
  }
}

function each(matrix, visit) {
  matrix.forEach((row, y) => row.forEach((filled, x) => filled && visit(x, y)));
}

function block(context, color, x, y) {
  const left = LEFT + x * CELL + 1;
  const top = TOP + y * CELL + 1;
  context.fillStyle = color;
  context.fillRect(left, top, CELL - 1, CELL - 1);
  context.fillStyle = "rgb(255 255 255 / .28)";
  context.fillRect(left, top, CELL - 1, 4);
  context.fillStyle = "rgb(0 0 0 / .22)";
  context.fillRect(left, top + CELL - 5, CELL - 1, 4);
}
