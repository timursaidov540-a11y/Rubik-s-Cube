import * as THREE from 'three';

export class CubeController {
  constructor(cube, scene, options = {}) {
    this.cube = cube;
    this.scene = scene;
    this.animationDuration = options.animationDuration ?? 220;
    this.moveQueue = [];
    this.isAnimating = false;
    this.isSolving = false;
    this.animationFrameId = null;
    this.animationToken = 0;
    this.moveCount = 0;
    this.history = [];
    this.redoStack = [];
    this.onMove = null;
    this.onStatus = null;
    this.onHistoryChange = null;
    this.onSolved = null;
    this.onSolverFinished = null;

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.initialState = new Map();

    this.cube.cubies.forEach((cubie) => {
      this.initialState.set(cubie, {
        position: { ...cubie.userData.position },
        quaternion: cubie.quaternion.clone()
      });
    });

    // M turns like L; E turns like D; S turns like F.
    this.faces = {
      R: { axis: 'x', layer: 1, direction: -1 },
      L: { axis: 'x', layer: -1, direction: 1 },
      U: { axis: 'y', layer: 1, direction: -1 },
      D: { axis: 'y', layer: -1, direction: 1 },
      F: { axis: 'z', layer: 1, direction: -1 },
      B: { axis: 'z', layer: -1, direction: 1 },
      M: { axis: 'x', layer: 0, direction: 1 },
      E: { axis: 'y', layer: 0, direction: 1 },
      S: { axis: 'z', layer: 0, direction: -1 }
    };
  }

  setStatus(message) { this.onStatus?.(message); }

  notifyHistory() {
    this.onHistoryChange?.({
      canUndo: this.history.length > 0,
      canRedo: this.redoStack.length > 0,
      history: this.history.slice(-14)
    });
  }

  rotateFace(face, inverse = false) {
    if (this.isSolving) return;
    const definition = this.faces[face];
    if (!definition) return;

    const move = {
      face, axis: definition.axis, layer: definition.layer,
      direction: inverse ? -definition.direction : definition.direction,
      countMove: true
    };

    this.redoStack = [];
    this.history.push({ ...move, countMove: false });
    this.moveQueue.push(move);
    this.notifyHistory();
    this.processQueue();
  }

  processQueue() {
    if (this.isAnimating) return;
    if (this.moveQueue.length === 0) {
      this.handleQueueIdle();
      return;
    }
    this.animateRotation(this.moveQueue.shift());
  }

  animateRotation(move) {
    this.isAnimating = true;
    const { axis, layer, direction } = move;
    const selected = this.cube.cubies.filter(
      (cubie) => cubie.userData.position[axis] === layer
    );

    this.pivot.position.set(0, 0, 0);
    this.pivot.quaternion.identity();
    this.pivot.rotation.set(0, 0, 0);
    this.scene.updateMatrixWorld(true);
    selected.forEach((cubie) => this.pivot.attach(cubie));

    const vector = new THREE.Vector3(
      axis === 'x' ? 1 : 0,
      axis === 'y' ? 1 : 0,
      axis === 'z' ? 1 : 0
    );
    const targetAngle = direction * Math.PI / 2;
    const start = performance.now();
    const token = ++this.animationToken;

    const animate = (now) => {
      if (token !== this.animationToken) return;
      const progress = Math.min((now - start) / this.animationDuration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.pivot.setRotationFromAxisAngle(vector, targetAngle * eased);
      this.pivot.updateMatrixWorld(true);

      if (progress < 1) {
        this.animationFrameId = requestAnimationFrame(animate);
      } else {
        this.animationFrameId = null;
        this.finishRotation(selected, vector, targetAngle, move);
      }
    };
    this.animationFrameId = requestAnimationFrame(animate);
  }

  finishRotation(selected, axisVector, angle, move) {
    this.pivot.updateMatrixWorld(true);
    selected.forEach((cubie) => {
      this.scene.attach(cubie);
      const p = cubie.userData.position;
      const next = new THREE.Vector3(p.x, p.y, p.z).applyAxisAngle(axisVector, angle);
      p.x = Math.round(next.x);
      p.y = Math.round(next.y);
      p.z = Math.round(next.z);
      cubie.position.set(p.x * this.cube.spacing, p.y * this.cube.spacing, p.z * this.cube.spacing);
    });

    this.pivot.quaternion.identity();
    this.pivot.rotation.set(0, 0, 0);
    this.isAnimating = false;

    if (move.countMove) {
      this.moveCount += 1;
      this.onMove?.(this.moveCount);
    }
    this.processQueue();
  }

  scramble(count = 20) {
    if (this.isSolving) return;
    const names = Object.keys(this.faces);
    const generated = [];
    let previousAxis = null;

    for (let i = 0; i < count; i++) {
      let face;
      let def;
      do {
        face = names[Math.floor(Math.random() * names.length)];
        def = this.faces[face];
      } while (def.axis === previousAxis);
      previousAxis = def.axis;
      generated.push({
        face, axis: def.axis, layer: def.layer,
        direction: Math.random() < 0.5 ? def.direction : -def.direction,
        countMove: false
      });
    }

    this.history = generated.map((move) => ({ ...move }));
    this.redoStack = [];
    this.notifyHistory();
    this.setStatus(`Перемешивание: ${count} ходов…`);
    this.moveQueue.push(...generated);
    this.processQueue();
  }

  undo() {
    if (this.isSolving || !this.history.length) return;
    const move = this.history.pop();
    this.redoStack.push(move);
    this.moveQueue.push({ ...move, direction: -move.direction, countMove: true });
    this.notifyHistory();
    this.setStatus('Последний ход отменён.');
    this.processQueue();
  }

  redo() {
    if (this.isSolving || !this.redoStack.length) return;
    const move = this.redoStack.pop();
    this.history.push(move);
    this.moveQueue.push({ ...move, countMove: true });
    this.notifyHistory();
    this.setStatus('Ход повторён.');
    this.processQueue();
  }

  formatMove(move) {
    const base = this.faces[move.face].direction;
    return move.direction === base ? move.face : `${move.face}'`;
  }

  solve() {
    if (this.isSolving) return false;
    if (!this.history.length) {
      this.setStatus('Кубик уже находится в исходном состоянии.');
      return false;
    }

    const solution = this.history.slice().reverse().map((move) => ({
      ...move, direction: -move.direction, countMove: false
    }));

    this.isSolving = true;
    this.setStatus(`Solver выполняет ${solution.length} обратных ходов…`);
    this.moveQueue.push(...solution);
    this.notifyHistory();
    this.processQueue();
    return true;
  }

  handleQueueIdle() {
    if (this.isSolving) {
      this.isSolving = false;
      this.history = [];
      this.redoStack = [];
      this.notifyHistory();
      this.setStatus('Готово! Кубик собран.');
      this.onSolverFinished?.();
      this.onSolved?.();
      return;
    }

    if (this.history.length && this.isHistorySolved()) {
      this.setStatus('Кубик собран!');
      this.onSolved?.();
    } else if (this.history.length) {
      this.setStatus('Ход выполнен.');
    } else {
      this.setStatus('Кубик готов к работе.');
    }
  }

  isHistorySolved() {
    const reduced = [];
    for (const move of this.history) {
      const previous = reduced[reduced.length - 1];
      if (previous && previous.axis === move.axis && previous.layer === move.layer) {
        previous.turns = (previous.turns + move.direction + 4) % 4;
        if (previous.turns === 0) reduced.pop();
      } else {
        reduced.push({ axis: move.axis, layer: move.layer, turns: (move.direction + 4) % 4 });
      }
    }
    return reduced.length === 0;
  }

  reset() {
    this.moveQueue = [];
    this.animationToken += 1;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.cube.cubies.forEach((cubie) => {
      if (cubie.parent !== this.scene) this.scene.attach(cubie);
      const initial = this.initialState.get(cubie);
      const p = initial.position;
      cubie.userData.position = { ...p };
      cubie.position.set(p.x * this.cube.spacing, p.y * this.cube.spacing, p.z * this.cube.spacing);
      cubie.quaternion.copy(initial.quaternion);
    });

    this.pivot.position.set(0, 0, 0);
    this.pivot.quaternion.identity();
    this.pivot.rotation.set(0, 0, 0);
    this.isAnimating = false;
    this.isSolving = false;
    this.moveCount = 0;
    this.history = [];
    this.redoStack = [];
    this.onMove?.(0);
    this.notifyHistory();
    this.scene.updateMatrixWorld(true);
    this.setStatus('Кубик возвращён в исходное состояние.');
  }
}