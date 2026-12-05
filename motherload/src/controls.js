// Unified Multi-Touch (Virtual Stick + D-Pad + Thrust) & Keyboard Input Controller

export class InputController {
  constructor(sound, callbacks) {
    this.sound = sound;
    this.callbacks = callbacks;

    this.keys = new Set();
    this.touch = {
      x: 0,
      y: 0,
      up: false,
      down: false,
      thrustBtn: false,
      dpad: { left: false, right: false, up: false, down: false },
    };
    this.stickPointerId = null;
    this.stickCenter = { x: 0, y: 0 };
    this.stickMaxRadius = 44;

    this._bindKeyboard();
    this._bindTouchControls();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.sound.unlock();
      const code = e.code;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
      ) {
        e.preventDefault();
      }

      if (!this.keys.has(code)) {
        this.keys.add(code);
        this._handleKeyPress(code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.resetTouch();
    });
  }

  _handleKeyPress(code) {
    const cb = this.callbacks;
    if (code === 'Escape' || code === 'KeyP') {
      cb.onTogglePause();
    } else if (code === 'KeyI') {
      cb.onToggleCargo();
    } else if (code === 'KeyE' || code === 'Enter' || code === 'Space') {
      cb.onInteract();
    } else if (code === 'KeyF') {
      cb.onConsumable('reserveFuel');
    } else if (code === 'KeyR') {
      cb.onConsumable('nanobots');
    } else if (code === 'KeyX') {
      cb.onConsumable('dynamite');
    } else if (code === 'KeyC') {
      cb.onConsumable('plasticExplosives');
    } else if (code === 'KeyQ') {
      cb.onConsumable('quantumTeleporter');
    } else if (code === 'KeyM') {
      cb.onConsumable('matterTransmitter');
    }
  }

  _bindTouchControls() {
    // Virtual Thumbstick
    const stickZone = document.getElementById('stick-zone');
    const stickNub = document.getElementById('stick-nub');

    if (stickZone && stickNub) {
      const updateStick = (clientX, clientY) => {
        const dx = clientX - this.stickCenter.x;
        const dy = clientY - this.stickCenter.y;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, this.stickMaxRadius);
        const ang = Math.atan2(dy, dx);
        const nx = dist > 0 ? Math.cos(ang) * clamped : 0;
        const ny = dist > 0 ? Math.sin(ang) * clamped : 0;

        stickNub.style.transform = `translate(${nx}px, ${ny}px)`;

        const normX = nx / this.stickMaxRadius;
        const normY = ny / this.stickMaxRadius;
        this.touch.x = Math.abs(normX) > 0.2 ? normX : 0;
        this.touch.up = normY < -0.35;
        this.touch.down = normY > 0.42 && Math.abs(normX) < 0.72;
      };

      const releaseStick = () => {
        this.stickPointerId = null;
        this.touch.x = 0;
        this.touch.up = false;
        this.touch.down = false;
        stickNub.style.transform = 'translate(0px, 0px)';
        stickZone.classList.remove('active');
      };

      stickZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        if (this.stickPointerId !== null) return;
        this.stickPointerId = e.pointerId;
        stickZone.setPointerCapture(e.pointerId);
        const rect = stickZone.getBoundingClientRect();
        this.stickCenter = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
        stickZone.classList.add('active');
        updateStick(e.clientX, e.clientY);
      });

      stickZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      });

      stickZone.addEventListener('pointerup', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        releaseStick();
      });

      stickZone.addEventListener('pointercancel', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        releaseStick();
      });
    }

    // Classic 4-way D-Pad Buttons
    document.querySelectorAll('[data-dpad]').forEach((btn) => {
      const dir = btn.dataset.dpad;
      const setDir = (on) => {
        this.touch.dpad[dir] = on;
        btn.classList.toggle('pressed', on);
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        btn.setPointerCapture(e.pointerId);
        setDir(true);
      });
      btn.addEventListener('pointerup', () => setDir(false));
      btn.addEventListener('pointercancel', () => setDir(false));
      btn.addEventListener('lostpointercapture', () => setDir(false));
    });

    // Dedicated Thrust / Fly Button
    const thrustBtn = document.getElementById('btn-thrust');
    if (thrustBtn) {
      const setThrust = (on) => {
        this.touch.thrustBtn = on;
        thrustBtn.classList.toggle('pressed', on);
      };
      thrustBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        thrustBtn.setPointerCapture(e.pointerId);
        setThrust(true);
      });
      thrustBtn.addEventListener('pointerup', () => setThrust(false));
      thrustBtn.addEventListener('pointercancel', () => setThrust(false));
      thrustBtn.addEventListener('lostpointercapture', () => setThrust(false));
    }
  }

  resetTouch() {
    this.stickPointerId = null;
    this.touch.x = 0;
    this.touch.up = false;
    this.touch.down = false;
    this.touch.thrustBtn = false;
    this.touch.dpad = { left: false, right: false, up: false, down: false };
    const nub = document.getElementById('stick-nub');
    if (nub) nub.style.transform = 'translate(0px, 0px)';
    document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  }

  getInput() {
    const k = this.keys;
    const keyLeft = k.has('ArrowLeft') || k.has('KeyA');
    const keyRight = k.has('ArrowRight') || k.has('KeyD');
    const keyUp = k.has('ArrowUp') || k.has('KeyW');
    const keyDown = k.has('ArrowDown') || k.has('KeyS');

    let x = 0;
    if (keyLeft || this.touch.dpad.left) x -= 1;
    if (keyRight || this.touch.dpad.right) x += 1;
    if (x === 0) x = this.touch.x;

    const up = keyUp || this.touch.up || this.touch.dpad.up || this.touch.thrustBtn;
    const down = keyDown || this.touch.down || this.touch.dpad.down;

    return {
      x,
      up,
      down,
      openBuilding: keyUp,
    };
  }
}
