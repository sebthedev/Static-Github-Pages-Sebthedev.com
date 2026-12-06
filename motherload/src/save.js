import { GAME_MODES } from './constants.js';

// Dual-slot localStorage persistence:
// - Classic 2004 Mode uses legacy 'motherload_pwa_save_v1' so existing saves remain 100% intact!
// - Deep Core (Evolved) Mode uses 'motherload_pwa_save_evolved_v2'

const SAVE_KEYS = {
  [GAME_MODES.CLASSIC]: 'motherload_pwa_save_v1',
  [GAME_MODES.EVOLVED]: 'motherload_pwa_save_evolved_v2',
};

const SETTINGS_KEY = 'motherload_pwa_settings_v1';

export function saveGame(state, mode = GAME_MODES.EVOLVED) {
  try {
    const key = SAVE_KEYS[mode] || SAVE_KEYS[GAME_MODES.EVOLVED];
    const payload = {
      version: mode === GAME_MODES.CLASSIC ? 1 : 2,
      mode,
      savedAt: Date.now(),
      ...state,
    };
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to save game:', err);
    return false;
  }
}

export function loadGame(mode = GAME_MODES.EVOLVED) {
  try {
    const key = SAVE_KEYS[mode] || SAVE_KEYS[GAME_MODES.EVOLVED];
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed) return null;
    if (mode === GAME_MODES.CLASSIC && parsed.version !== 1) return null;
    if (mode === GAME_MODES.EVOLVED && parsed.version !== 2) return null;
    return parsed;
  } catch (err) {
    console.warn('Failed to load save:', err);
    return null;
  }
}

export function hasSavedGame(mode = GAME_MODES.EVOLVED) {
  try {
    const key = SAVE_KEYS[mode] || SAVE_KEYS[GAME_MODES.EVOLVED];
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export function clearSavedGame(mode = GAME_MODES.EVOLVED) {
  try {
    const key = SAVE_KEYS[mode] || SAVE_KEYS[GAME_MODES.EVOLVED];
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function loadSettings() {
  const defaults = {
    muted: false,
    controlMode: 'stick', // 'stick' or 'dpad'
    haptics: true,
    showRadar: true,
    preferredMode: GAME_MODES.EVOLVED,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
