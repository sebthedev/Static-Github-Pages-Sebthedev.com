import { SoundEngine } from './audio.js';
import { MotherloadGame } from './game.js';
import { GameRenderer } from './renderer.js';
import { InputController } from './controls.js';
import { GameUI } from './ui.js';
import { loadSettings } from './save.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const settings = loadSettings();
  const sound = new SoundEngine(settings.muted);

  let ui = null;
  const game = new MotherloadGame(sound, (type, data) => {
    if (ui) ui.handleGameEvent(type, data);
  });

  ui = new GameUI(game, settings, sound);
  const renderer = new GameRenderer(canvas);

  const controls = new InputController(sound, {
    onTogglePause: () => {
      if (game.activeModal) {
        game.closeModal();
      } else {
        ui.openSettingsModal();
      }
    },
    onToggleCargo: () => {
      if (game.activeModal === 'cargo') {
        game.closeModal();
      } else if (!game.activeModal) {
        ui.openCargoModal();
      }
    },
    onInteract: () => {
      if (!game.activeModal && game.nearBuilding) {
        game.openBuilding(game.nearBuilding.id);
      }
    },
    onConsumable: (key) => {
      game.useConsumable(key);
    },
  });

  // Expose live engine hook for inspection and automated testing
  window.__MOTHERLOAD__ = { game, renderer, ui, controls, sound };

  // Handle screen rotation & viewport resizes cleanly
  const onResize = () => renderer.resize();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

  // Register PWA Service Worker with automatic seamless updates (especially for iOS standalone PWAs)
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedForUpdate = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloadedForUpdate) return;
      reloadedForUpdate = true;
      game.persistState();
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });
        })
        .catch((err) => {
          console.warn('SW registration failed:', err);
        });
    });
  }

  // Main animation loop
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    const titleVisible = !document.getElementById('title-screen').classList.contains('hidden');
    if (!titleVisible) {
      game.step(dt, controls.getInput());
    }
    renderer.render(game, settings);
    ui.updateHud();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

bootstrap();
