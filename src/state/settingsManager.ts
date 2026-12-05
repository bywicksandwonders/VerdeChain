export type CameraViewMode = 'first' | 'third';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  muted: boolean;
  sfxVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  lofiEnabled: boolean;
  lofiTrackIndex: number;
  radioAutoMix: boolean;
  cameraMode: CameraViewMode;
  cameraModeDefaultedThird?: boolean;
  cameraDistance: number; // 0.75 to 1.45 multiplier
  lookSensitivity: number; // 0.5 to 2.0
  buildingCutaway: boolean;
  showObjectives: boolean;
  touchControls: TouchControlsMode;
}

const SETTINGS_KEY = 'verdechain_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  sfxVolume: 0.75,
  musicVolume: 0.45,
  lofiEnabled: true,
  lofiTrackIndex: 0,
  radioAutoMix: true,
  cameraMode: 'third',
  cameraModeDefaultedThird: true,
  cameraDistance: 1.0,
  lookSensitivity: 1.0,
  buildingCutaway: true,
  showObjectives: true,
  touchControls: 'auto',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const merged: GameSettings = { ...DEFAULT_SETTINGS, ...parsed };
    if (!parsed.cameraModeDefaultedThird) {
      merged.cameraMode = 'third';
      merged.cameraModeDefaultedThird = true;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
