// Compact localStorage persistence for Motherload PWA

const SAVE_KEY = 'motherload_pwa_save_v1';
const SETTINGS_KEY = 'motherload_pwa_settings_v1';

export function saveGame(state) {
  try {
    const payload = {
      version: 1,
      savedAt: Date.now(),
      ...state,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to save game:', err);
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    return parsed;
  } catch (err) {
    console.warn('Failed to load save:', err);
    return null;
  }
}

export function hasSavedGame() {
  try {
    return localStorage.getItem(SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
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
