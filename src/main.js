import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RubiksCube } from './cube/cube.js';
import { CubeController } from './cube/CubeController.js';
import { Timer } from './utils/Timer.js';

const container = document.getElementById('scene');
const loading = document.getElementById('scene-loading');
const status = document.getElementById('status-message');
const timerElement = document.getElementById('timer');
const movesElement = document.getElementById('move-counter');
const bestElement = document.getElementById('best-time');
const historyElement = document.getElementById('move-history');
const historyCount = document.getElementById('history-count');
const scrambleButton = document.getElementById('scramble-button');
const solveButton = document.getElementById('solve-button');
const undoButton = document.getElementById('undo-button');
const redoButton = document.getElementById('redo-button');
const resetButton = document.getElementById('reset-button');

if (!container || !timerElement || !movesElement) {
  throw new Error('Не найдены элементы интерфейса. Проверь index.html.');
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101a2d);

const camera = new THREE.PerspectiveCamera(
  42,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);

const initialCameraPosition = new THREE.Vector3(5.4, 4.4, 6.2);
camera.position.copy(initialCameraPosition);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 1.65));

const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
keyLight.position.set(5, 8, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x8da8ff, 1.1);
fillLight.position.set(-6, 2, -4);
scene.add(fillLight);

const cube = new RubiksCube(scene);

const controller = new CubeController(cube, scene, {
  animationDuration: 220
});

const timer = new Timer(timerElement);

const BEST_KEY = 'rubik-studio-best-time-v2';

function readBest() {
  try {
    const value = Number(localStorage.getItem(BEST_KEY));

    return Number.isFinite(value) && value > 0
      ? value
      : null;
  } catch {
    return null;
  }
}

let best = readBest();

function renderBest() {
  bestElement.textContent = best === null
    ? '—'
    : Timer.format(best);
}

renderBest();

function setStatus(message) {
  if (status) status.textContent = message;
}

function saveBest() {
  const elapsed = timer.getElapsed();

  if (elapsed <= 0) return;

  if (best === null || elapsed < best) {
    best = elapsed;

    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {}

    renderBest();
    setStatus('Новый личный рекорд!');
  }
}

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 11;
controls.target.set(0, 0, 0);
controls.update();

document
  .getElementById('camera-reset-button')
  .addEventListener('click', () => {
    camera.position.copy(initialCameraPosition);
    controls.target.set(0, 0, 0);
    controls.update();
  });

controller.onMove = (count) => {
  movesElement.textContent = String(count);
};

controller.onStatus = setStatus;

controller.onSolved = () => {
  timer.stop();
  saveBest();
};

controller.onSolverFinished = () => {
  timer.stop();
};

controller.onHistoryChange = ({ canUndo, canRedo, history }) => {
  undoButton.disabled = !canUndo || controller.isSolving;
  redoButton.disabled = !canRedo || controller.isSolving;
  solveButton.disabled = history.length === 0 || controller.isSolving;

  historyCount.textContent = String(history.length);
  historyElement.replaceChildren();

  if (!history.length) {
    historyElement.textContent = 'Пока нет ходов';
    return;
  }

  history.slice(-14).forEach((move) => {
    const chip = document.createElement('span');

    chip.className = 'history-chip';

    chip.textContent =
      move.direction === controller.faces[move.face].direction
        ? move.face
        : `${move.face}'`;

    historyElement.appendChild(chip);
  });
};

const moveButtons = document.querySelectorAll('.move-grid [data-move]');

moveButtons.forEach((button) => {
  const move = button.dataset.move;

  const pair = document.createElement('div');
  pair.className = 'move-pair';

  button.parentNode.insertBefore(pair, button);
  pair.appendChild(button);

  button.dataset.inverse = 'false';

  const inverseButton = button.cloneNode(true);

  inverseButton.dataset.inverse = 'true';
  inverseButton.setAttribute(
    'aria-label',
    `Обратный поворот ${move}`
  );

  const inverseTitle = inverseButton.querySelector('strong');
  const inverseDescription = inverseButton.querySelector('span');

  if (inverseTitle) {
    inverseTitle.textContent = `${move}'`;
  }

  if (inverseDescription) {
    inverseDescription.textContent = 'Обратно';
  }

  pair.appendChild(inverseButton);
});

document.querySelectorAll('.move-grid [data-move]').forEach((button) => {
  button.addEventListener('click', () => {
    if (controller.isSolving) return;

    timer.start();

    controller.rotateFace(
      button.dataset.move,
      button.dataset.inverse === 'true'
    );
  });
});

const keyboardMoves = {
  KeyR: 'R',
  KeyL: 'L',
  KeyU: 'U',
  KeyD: 'D',
  KeyF: 'F',
  KeyB: 'B',
  KeyM: 'M',
  KeyE: 'E',
  KeyS: 'S'
};

window.addEventListener('keydown', (event) => {
  const target = event.target;

  const typing =
    target instanceof HTMLElement &&
    (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    );

  if (
    typing ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  ) {
    return;
  }

  const move = keyboardMoves[event.code];

  if (!move || controller.isSolving) return;

  event.preventDefault();

  timer.start();

  controller.rotateFace(move, event.shiftKey);
});

scrambleButton.addEventListener('click', () => {
  if (controller.isSolving) return;

  controller.reset();
  timer.reset();

  movesElement.textContent = '0';

  controller.scramble(20);
});

undoButton.addEventListener('click', () => {
  controller.undo();
});

redoButton.addEventListener('click', () => {
  controller.redo();
});

solveButton.addEventListener('click', () => {
  if (controller.solve()) {
    timer.stop();
  }
});

resetButton.addEventListener('click', () => {
  controller.reset();
  timer.reset();

  movesElement.textContent = '0';
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

if (loading) loading.remove();

const resizeObserver = new ResizeObserver(() => {
  const width = container.clientWidth;
  const height = container.clientHeight;

  if (!width || !height) return;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});

resizeObserver.observe(container);

// Очистка
window.addEventListener('beforeunload', () => {
  resizeObserver.disconnect();
  controls.dispose();
  renderer.dispose();
  cube.dispose();
});