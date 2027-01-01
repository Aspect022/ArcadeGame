# Arcade

Snake, Tetris and Breakout on three cabinets you can walk up to in the browser. While nobody is playing, the cabinets play themselves.

**[Play it here](https://aspect022.github.io/ArcadeGame/)**

[![Watch the demo](docs/cover.webp)](https://github.com/Aspect022/ArcadeGame/releases/tag/demo-video)

![Three arcade cabinets running Snake, Tetris and Breakout](docs/arcade.png)

## Controls

| Key | Snake | Tetris | Breakout |
| --- | --- | --- | --- |
| Left, right | Steer | Move | Move the paddle |
| Up | Steer | Turn | Serve |
| Down | Steer | Fall faster | |
| Space | | Drop | Serve |

W, A, S and D work too. P pauses and Esc leaves the cabinet. On a phone, use the buttons on the cabinet, swipe to steer the snake or drag to move the paddle. Your best scores are kept in the browser.

## How it works

The games are plain JavaScript on a canvas, with no framework or game engine.

- [`src/games`](src/games) has one class per game with the rules, drawing and a small autopilot. They don't touch the page, so they can be tested without a browser.
- [`src/main.js`](src/main.js) runs the loop, input, scores and the room. Games move by elapsed time, so they run at the same speed on every screen.
- The Tetris autopilot tries every landing spot for a piece and picks the one that leaves the flattest stack with the fewest holes.
- [`src/sound.js`](src/sound.js) makes the beeps with the Web Audio API.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
npm test
npm run build
```

Every push to `main` is tested and published to GitHub Pages. It also deploys to Vercel without any settings.

## License

[MIT](LICENSE)
