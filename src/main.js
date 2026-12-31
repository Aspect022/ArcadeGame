import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-700.css";
import "./style.css";
import { Breakout } from "./games/breakout.js";
import { Snake } from "./games/snake.js";
import { Tetris } from "./games/tetris.js";
import { play, soundOn, toggleSound } from "./sound.js";

const GAMES = [
  {
    id: "snake",
    name: "Snake",
    Game: Snake,
    best: "maxSnakeScore",
    goal: "Eat the apples, don't bite yourself. The walls are open.",
    controls: { up: "Up", left: "Left", down: "Down", right: "Right" },
    help: [["Arrow keys", "Steer"]],
  },
  {
    id: "tetris",
    name: "Tetris",
    Game: Tetris,
    best: "maxTetrisScore",
    goal: "Fill whole lines. Four at once pays the most.",
    controls: { up: "Turn", left: "Left", down: "Down", right: "Right", action: "Drop" },
    help: [["Left, right", "Move"], ["Up", "Turn"], ["Down", "Fall faster"], ["Space", "Drop"]],
  },
  {
    id: "breakout",
    name: "Breakout",
    Game: Breakout,
    best: "maxBreakOutScore",
    goal: "Clear the wall with three balls. Drag on the screen to move, too.",
    controls: { left: "Left", right: "Right", action: "Serve" },
    help: [["Left, right", "Move"], ["Space", "Serve"]],
  },
];

const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right", Space: "action",
};
const ARROWS = { up: "M12 5l8 12H4z", down: "M12 19L4 7h16z", left: "M5 12l12-8v16z", right: "M19 12L7 20V4z" };

const still = matchMedia("(prefers-reduced-motion: reduce)");
const main = document.querySelector("main");
const soundButton = document.getElementById("sound");

const control = (key, label) =>
  `<button type="button" class="key ${key}" data-key="${key}" aria-label="${label}">${
    ARROWS[key] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROWS[key]}"/></svg>` : label
  }</button>`;

const cabinets = GAMES.map((config) => {
  const element = document.createElement("article");
  element.className = `cabinet ${config.id}`;
  element.style.viewTransitionName = config.id;
  element.innerHTML = `
    <h2>${config.name}</h2>
    <div class="front">
      <dl class="scores"></dl>
      <div class="screen">
        <canvas role="img" aria-label="${config.name} screen"></canvas>
        <div class="message" role="status" hidden></div>
      </div>
    </div>
    <div class="deck">
      <div class="stick">${Object.entries(config.controls).filter(([key]) => key !== "action").map(([key, label]) => control(key, label)).join("")}</div>
      <div class="buttons">
        ${config.controls.action ? control("action", config.controls.action) : ""}
        <button type="button" class="pause">Pause</button>
      </div>
    </div>
    <div class="base"><span class="slot"></span><span class="slot"></span></div>
    <a class="cover" href="#${config.id}"><span>Play ${config.name}</span></a>
    <aside>
      <p>${config.goal}</p>
      <dl>${[...config.help, ["P", "Pause"], ["Esc", "Leave"]].map(([key, use]) => `<div><dt>${key}</dt><dd>${use}</dd></div>`).join("")}</dl>
    </aside>`;
  main.append(element);
  const find = (selector) => element.querySelector(selector);
  return {
    ...config,
    element,
    canvas: find("canvas"),
    scores: find(".scores"),
    message: find(".message"),
    deck: find(".deck"),
    cover: find(".cover"),
    game: null,
    state: "demo",
    since: 0,
  };
});

let active = null;

const bestOf = (cabinet) => Number(localStorage.getItem(cabinet.best)) || 0;

function startDemo(cabinet) {
  cabinet.game = new cabinet.Game();
  cabinet.state = "demo";
  // Skip ahead so there's something to see straight away.
  for (let i = 0; i < 1500 && !cabinet.game.over; i++) stepDemo(cabinet, 1 / 60, i % 4 === 0);
  if (cabinet.game.over) cabinet.game = new cabinet.Game();
}

function stepDemo(cabinet, seconds, think) {
  if (think) cabinet.game.autopilot();
  cabinet.game.step(seconds);
}

function prepare(cabinet) {
  cabinet.game = new cabinet.Game({ emit: play });
  setState(cabinet, "ready");
}

function setState(cabinet, state) {
  cabinet.state = state;
  cabinet.since = performance.now();
  cabinet.element.dataset.state = state;
  cabinet.message.hidden = state === "playing" || state === "demo";
  if (cabinet.message.hidden) return;

  const { score } = cabinet.game;
  const record = state === "over" && score > 0 && score >= bestOf(cabinet);
  const [title, text, button] = {
    ready: ["Ready?", cabinet.goal, "Start"],
    paused: ["Paused", "", "Carry on"],
    over: ["Game over", record ? `${score} points. That's your best yet.` : `${score} points`, "Play again"],
  }[state];
  cabinet.message.innerHTML = `<h3>${title}</h3>${text ? `<p>${text}</p>` : ""}<button type="button">${button}</button>`;
  const next = cabinet.message.querySelector("button");
  next.addEventListener("click", () => {
    if (state === "over") cabinet.game = new cabinet.Game({ emit: play });
    setState(cabinet, "playing");
  });
  // Wait a moment after a game, so a key still being hit doesn't start the next one.
  setTimeout(() => next.isConnected && next.focus({ preventScroll: true }), state === "over" ? 700 : 0);
}

function press(key) {
  if (!active) return;
  if (active.state === "ready") setState(active, "playing");
  if (active.state === "playing") active.game.press(key);
}

function togglePause() {
  if (active?.state === "playing") setState(active, "paused");
  else if (active?.state === "paused") setState(active, "playing");
}

function showScores(cabinet) {
  const { game } = cabinet;
  if (cabinet.state !== "demo" && game.score > bestOf(cabinet)) localStorage.setItem(cabinet.best, game.score);
  const rows = cabinet.state === "demo"
    ? [["Your best", bestOf(cabinet)]]
    : [["Score", game.score], ["Best", bestOf(cabinet)], ...game.stats];
  const html = rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
  if (cabinet.shown !== html) cabinet.scores.innerHTML = cabinet.shown = html;
}

function draw(cabinet) {
  const { canvas, game } = cabinet;
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  if (!width) return;
  if (canvas.width !== width) {
    canvas.width = width;
    canvas.height = Math.round(width * 1.25);
  }
  const context = canvas.getContext("2d");
  context.setTransform(width / 480, 0, 0, width / 480, 0, 0);
  game.draw(context);
}

let last = performance.now();
let frames = 0;

function frame(now) {
  // After a hiccup, carry on from where the game was instead of jumping ahead.
  const seconds = Math.min((now - last) / 1000, 0.05);
  last = now;
  frames++;
  for (const cabinet of active ? [active] : cabinets) {
    if (cabinet.state === "playing") {
      cabinet.game.step(seconds);
      if (cabinet.game.over) setState(cabinet, "over");
    } else if (cabinet.state === "demo" && !still.matches) {
      if (!cabinet.game.over) {
        stepDemo(cabinet, seconds, frames % 4 === 0);
        cabinet.since = now;
      } else if (now - cabinet.since > 1500) {
        cabinet.game = new cabinet.Game();
      }
    }
    draw(cabinet);
    showScores(cabinet);
  }
  requestAnimationFrame(frame);
}

function route() {
  const previous = active;
  active = cabinets.find(({ id }) => location.hash === `#${id}`) ?? null;
  document.body.classList.toggle("playing", Boolean(active));
  document.title = active ? `${active.name} | Arcade` : "Arcade: Snake, Tetris and Breakout";
  for (const cabinet of cabinets) {
    cabinet.element.classList.toggle("active", cabinet === active);
    cabinet.deck.inert = cabinet !== active;
    if (cabinet === active) prepare(cabinet);
    else if (cabinet === previous || !cabinet.game) {
      startDemo(cabinet);
      setState(cabinet, "demo");
    }
  }
  if (previous && !active) previous.cover.focus({ preventScroll: true });
  if (!active) previous?.element.scrollIntoView({ block: "nearest", inline: "center" });
}

addEventListener("hashchange", () => {
  if (document.startViewTransition && !still.matches) document.startViewTransition(route);
  else route();
});

addEventListener("keydown", (event) => {
  if (!active || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Escape") location.hash = "";
  else if (event.code === "KeyP" && !event.repeat) togglePause();
  else if (KEYS[event.code] && (active.state === "playing" || (active.state === "ready" && event.code !== "Space"))) {
    event.preventDefault();
    if (!event.repeat) press(KEYS[event.code]);
  }
});
addEventListener("keyup", (event) => {
  if (active && KEYS[event.code]) active.game.release(KEYS[event.code]);
});

function interrupt() {
  if (active?.state === "playing") {
    Object.values(KEYS).forEach((key) => active.game.release(key));
    togglePause();
  }
}
addEventListener("blur", interrupt);
document.addEventListener("visibilitychange", () => document.hidden && interrupt());

for (const cabinet of cabinets) {
  for (const button of cabinet.deck.querySelectorAll("[data-key]")) {
    const { key } = button.dataset;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(key);
    });
    for (const end of ["pointerup", "pointercancel"]) button.addEventListener(end, () => cabinet.game.release(key));
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  cabinet.deck.querySelector(".pause").addEventListener("click", togglePause);

  // Drag to move the Breakout paddle, swipe to steer the snake.
  let from = null;
  cabinet.canvas.addEventListener("pointerdown", (event) => {
    from = { x: event.clientX, y: event.clientY };
    if (cabinet.state === "playing" && cabinet.game.waiting) cabinet.game.launch();
  });
  cabinet.canvas.addEventListener("pointermove", (event) => {
    if (cabinet.state !== "playing") return;
    if (cabinet.game.point) {
      const box = cabinet.canvas.getBoundingClientRect();
      cabinet.game.point(((event.clientX - box.left) / box.width) * 480);
    } else if (cabinet.id === "snake" && from && event.buttons) {
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
      press(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
      from = { x: event.clientX, y: event.clientY };
    }
  });
}

function showSound() {
  soundButton.textContent = soundOn() ? "Sound on" : "Sound off";
  soundButton.setAttribute("aria-pressed", soundOn());
}
soundButton.addEventListener("click", () => {
  toggleSound();
  showSound();
});

showSound();
route();
document.fonts.load("30px Arcade").finally(() => requestAnimationFrame(frame));
