// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the valley. ?shot=cover|gather|night|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_HURT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'mistvale-best';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// Any page error is collected for the screenshot capture to fail loudly on.
window.__pageErrors = [];
window.addEventListener('error', (event) => {
  window.__pageErrors.push(String(event.message ?? event.error ?? 'unknown error'));
});
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevPhase = world.state.phase;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    prevPhase = world.state.phase;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone, build a campfire before night.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `You survived Mistvale! Score ${world.state.score}.` : `Game over. ${world.state.overReason}. Score ${world.state.score}.`);
    if (won) audio.win();
    else audio.lose();
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.consume(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      world.say(muted ? 'Sound off' : 'Sound on');
    }
    if (screen === SCREEN_TITLE) {
      if (input.consume(ACTION_CONFIRM)) startGame();
      renderer.draw(world.state, screen, best, now / 1000);
    } else if (screen === SCREEN_PLAY) {
      if (input.consume(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(STEP, input);
          if (events & EVENT_HIT) audio.chop();
          if (events & EVENT_PICKUP) audio.pickup();
          if (events & EVENT_CRAFT) audio.craft();
          if (events & EVENT_HURT) audio.hurt();
          if (world.state.phase === 'night' && prevPhase !== 'night') audio.wolf();
          prevPhase = world.state.phase;
          if (events & EVENT_OVER) endGame(false);
          if (events & EVENT_WIN) endGame(true);
          if (world.state.over || world.state.won) break;
        }
        input.endFrame();
        renderer.draw(world.state, screen, best, now / 1000);
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.consume(ACTION_PAUSE) || input.consume(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        last = performance.now();
        announce('Playing.');
      }
      renderer.draw(world.state, screen, best, now / 1000);
    } else {
      if (input.consume(ACTION_RESTART) || input.consume(ACTION_CONFIRM)) startGame();
      renderer.draw(world.state, screen, best, now / 1000);
    }
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
