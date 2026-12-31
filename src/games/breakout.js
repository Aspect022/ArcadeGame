const WIDTH = 480;
const HEIGHT = 600;
const COLS = 12;
const BRICK = { width: 40, height: 20, top: 64 };
const ROWS = [
  { color: "#d8432f", points: 7 },
  { color: "#d8432f", points: 7 },
  { color: "#ec8b2c", points: 5 },
  { color: "#ec8b2c", points: 5 },
  { color: "#4fa35a", points: 3 },
  { color: "#4fa35a", points: 3 },
  { color: "#ecc83f", points: 1 },
  { color: "#ecc83f", points: 1 },
];
const PADDLE = { width: 84, height: 14, y: 548, speed: 460 };
const BALL = 12;

export class Breakout {
  constructor({ emit = () => {}, random = Math.random } = {}) {
    this.emit = emit;
    this.random = random;
    this.score = 0;
    this.level = 1;
    this.lives = 3;
    this.over = false;
    this.held = new Set();
    this.paddle = WIDTH / 2;
    this.build();
    this.serve();
  }

  get stats() {
    return [["Balls", this.lives], ["Level", this.level]];
  }

  get speed() {
    return Math.min(540, 300 + this.level * 30 + this.hits * 4);
  }

  build() {
    this.bricks = ROWS.flatMap((row, y) =>
      Array.from({ length: COLS }, (_, x) => ({
        ...row,
        x: x * BRICK.width,
        y: BRICK.top + y * BRICK.height,
      })),
    );
  }

  serve() {
    this.hits = 0;
    this.ball = { x: this.paddle, y: PADDLE.y - BALL / 2 - 1, dx: 0, dy: 0 };
    this.waiting = true;
  }

  launch() {
    if (!this.waiting || this.over) return;
    this.waiting = false;
    this.aim((this.random() - 0.5) * 1.2);
    this.emit("hit");
  }

  // Angle from straight up, in radians.
  aim(angle) {
    this.ball.dx = Math.sin(angle);
    this.ball.dy = -Math.cos(angle);
  }

  press(key) {
    if (key === "action" || key === "up") this.launch();
    else this.held.add(key);
  }

  release(key) {
    this.held.delete(key);
  }

  point(x) {
    this.paddle = Math.min(WIDTH - PADDLE.width / 2, Math.max(PADDLE.width / 2, x));
  }

  step(seconds) {
    if (this.over) return;
    const direction = Number(this.held.has("right")) - Number(this.held.has("left"));
    this.point(this.paddle + direction * PADDLE.speed * seconds);
    if (this.waiting) {
      this.ball.x = this.paddle;
      return;
    }
    // Small steps, so a fast ball can't jump through a brick.
    let left = this.speed * seconds;
    while (left > 0 && !this.waiting && !this.over) {
      const distance = Math.min(left, 5);
      left -= distance;
      this.travel(distance);
    }
  }

  travel(distance) {
    const { ball } = this;
    const half = BALL / 2;
    ball.x += ball.dx * distance;
    if (ball.x < half || ball.x > WIDTH - half) {
      ball.x = ball.x < half ? half : WIDTH - half;
      ball.dx *= -1;
      this.emit("hit");
    } else if (this.breakBrick()) {
      ball.x -= ball.dx * distance;
      ball.dx *= -1;
    }

    ball.y += ball.dy * distance;
    if (ball.y < half) {
      ball.y = half;
      ball.dy *= -1;
      this.emit("hit");
    } else if (this.breakBrick()) {
      ball.y -= ball.dy * distance;
      ball.dy *= -1;
    }

    const offset = (ball.x - this.paddle) / (PADDLE.width / 2 + half);
    if (ball.dy > 0 && Math.abs(offset) <= 1 && ball.y + half >= PADDLE.y && ball.y < PADDLE.y + PADDLE.height) {
      ball.y = PADDLE.y - half;
      this.aim(offset * 1.05);
      this.hits++;
      this.emit("hit");
    } else if (ball.y > HEIGHT + BALL) {
      this.lives--;
      if (this.lives) {
        this.emit("miss");
        this.serve();
      } else {
        this.over = true;
        this.emit("lose");
      }
    }

    if (!this.bricks.length) {
      this.level++;
      this.build();
      this.serve();
      this.emit("win");
    }
  }

  breakBrick() {
    const { x, y } = this.ball;
    const half = BALL / 2;
    const index = this.bricks.findIndex(
      (brick) =>
        x + half > brick.x && x - half < brick.x + BRICK.width && y + half > brick.y && y - half < brick.y + BRICK.height,
    );
    if (index === -1) return false;
    this.score += this.bricks[index].points;
    this.bricks.splice(index, 1);
    this.emit("point");
    return true;
  }

  // Plays by itself on the cabinets nobody is using, hitting the ball off-centre to vary the angle.
  autopilot() {
    this.launch();
    const aim = this.ball.x + Math.sin(this.score * 1.7 + this.hits) * PADDLE.width * 0.38;
    this.held.clear();
    if (Math.abs(aim - this.paddle) > 8) this.held.add(aim > this.paddle ? "right" : "left");
  }

  draw(context) {
    context.fillStyle = "#241a1c";
    context.fillRect(0, 0, WIDTH, HEIGHT + 1);
    for (const brick of this.bricks) {
      context.fillStyle = brick.color;
      context.fillRect(brick.x + 1, brick.y + 1, BRICK.width - 2, BRICK.height - 2);
    }
    context.fillStyle = "#6fb7d6";
    context.fillRect(this.paddle - PADDLE.width / 2, PADDLE.y, PADDLE.width, PADDLE.height);
    context.fillStyle = "#fff4dc";
    context.fillRect(this.ball.x - BALL / 2, this.ball.y - BALL / 2, BALL, BALL);
  }
}
