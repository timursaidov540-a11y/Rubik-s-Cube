export class Timer {
  constructor(element) {
    this.element = element;
    this.startTime = null;
    this.elapsedTime = 0;
    this.intervalId = null;
    this.isRunning = false;
    this.render();
  }
  start() {
    if (this.isRunning) return;
    this.startTime = performance.now() - this.elapsedTime;
    this.isRunning = true;
    this.intervalId = window.setInterval(() => {
      this.elapsedTime = performance.now() - this.startTime;
      this.render();
    }, 10);
  }
  stop() {
    if (!this.isRunning) return;
    this.elapsedTime = performance.now() - this.startTime;
    window.clearInterval(this.intervalId);
    this.intervalId = null;
    this.isRunning = false;
    this.render();
  }
  reset() {
    this.stop();
    this.elapsedTime = 0;
    this.startTime = null;
    this.render();
  }
  getElapsed() {
    return this.isRunning ? performance.now() - this.startTime : this.elapsedTime;
  }
  render() {
    if (!this.element) return;
    this.element.textContent = Timer.format(this.elapsedTime);
  }
  static format(milliseconds) {
    const total = Math.floor(milliseconds);
    const minutes = Math.floor(total / 60000);
    const seconds = Math.floor((total % 60000) / 1000);
    const centiseconds = Math.floor((total % 1000) / 10);
    return `${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}.${String(centiseconds).padStart(2,'0')}`;
  }
}