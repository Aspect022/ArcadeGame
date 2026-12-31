const COLS = 20;
const ROWS = 25;
const CELL = 24;
const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class Snake {
  static COLS = COLS;
  static ROWS = ROWS;

  constructor({ emit = () => {}, random = Math.random } = {}) {
    this.emit = emit;
    this.random = random;
    this.score = 0;
    this.over = false;
    this.cells = [3, 2, 1, 0].map((x) => ({ x: x + 5, y: 12 }));
    this.direction = "right";
    this.turns = [];
    this.wait = 0;
    this.placeApple();
  }

  get stats() {
    return [["Length", this.cells.length]];
  }

  get interval() {
    return Math.max(0.065, 0.13 - this.cells.length * 0.0012);
  }

  press(key) {
    if (!MOVES[key] || this.turns.length > 1) return;
    const [x, y] = MOVES[this.turns.at(-1) ?? this.direction];
    const [nextX, nextY] = MOVES[key];
    // Only quarter turns: the snake can't reverse into itself.
    if (x * nextX + y * nextY === 0) this.turns.push(key);
  }

  release() {}

  step(seconds) {
    this.wait += seconds;
    while (this.wait >= this.interval && !this.over) {
      this.wait -= this.interval;
      this.move();
    }
  }

  next(direction, { x, y } = this.cells[0]) {
    const [dx, dy] = MOVES[direction];
    return { x: (x + dx + COLS) % COLS, y: (y + dy + ROWS) % ROWS };
  }

  // The tail moves out of the way, so its cell only blocks when the snake is about to grow.
  blocked(cell) {
    const eating = cell.x === this.apple.x && cell.y === this.apple.y;
    const body = eating ? this.cells : this.cells.slice(0, -1);
    return body.some(({ x, y }) => x === cell.x && y === cell.y);
  }

  move() {
    this.direction = this.turns.shift() ?? this.direction;
    const head = this.next(this.direction);
    if (this.blocked(head)) {
      this.over = true;
      this.emit("lose");
      return;
    }
    this.cells.unshift(head);
    if (head.x === this.apple.x && head.y === this.apple.y) {
      this.score += 10;
      this.emit("point");
      this.placeApple();
    } else {
      this.cells.pop();
    }
  }

  placeApple() {
    const free = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!this.cells.some((cell) => cell.x === x && cell.y === y)) free.push({ x, y });
      }
    }
    if (!free.length) {
      this.over = true;
      this.emit("win");
      return;
    }
    this.apple = free[Math.floor(this.random() * free.length)];
  }

  // Plays by itself on the cabinets nobody is using.
  autopilot() {
    if (this.turns.length) return;
    const distance = ({ x, y }) => {
      const dx = Math.abs(x - this.apple.x);
      const dy = Math.abs(y - this.apple.y);
      return Math.min(dx, COLS - dx) + Math.min(dy, ROWS - dy);
    };
    const room = (cell) => Object.keys(MOVES).filter((move) => !this.blocked(this.next(move, cell))).length;
    const [best] = Object.keys(MOVES)
      .map((move) => ({ move, cell: this.next(move) }))
      .filter(({ cell }) => !this.blocked(cell))
      .map((option) => ({ ...option, cost: distance(option.cell) + (room(option.cell) ? 0 : 100) }))
      .sort((a, b) => a.cost - b.cost);
    if (best && best.move !== this.direction) this.press(best.move);
  }

  draw(context) {
    context.fillStyle = "#10261b";
    context.fillRect(0, 0, 480, 601);
    context.fillStyle = "#17352a";
    for (let y = 0; y < ROWS; y++) {
      for (let x = y % 2; x < COLS; x += 2) context.fillRect(x * CELL, y * CELL, CELL, CELL);
    }

    const { x, y } = this.apple;
    context.fillStyle = "#f0523d";
    context.beginPath();
    context.arc((x + 0.5) * CELL, (y + 0.55) * CELL, CELL * 0.38, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#8fd14f";
    context.fillRect((x + 0.5) * CELL, (y + 0.05) * CELL, 7, 4);

    this.cells.forEach((cell, index) => {
      context.fillStyle = index === 0 ? "#d9f26b" : index % 2 ? "#8fd14f" : "#79bd3e";
      context.fillRect(cell.x * CELL + 1, cell.y * CELL + 1, CELL - 2, CELL - 2);
    });

    const [dx, dy] = MOVES[this.direction];
    const head = this.cells[0];
    context.fillStyle = "#10261b";
    for (const side of [-1, 1]) {
      context.fillRect(
        (head.x + 0.5) * CELL + dx * 5 + dy * side * 6 - 2,
        (head.y + 0.5) * CELL + dy * 5 + dx * side * 6 - 2,
        4,
        4,
      );
    }
  }
}
