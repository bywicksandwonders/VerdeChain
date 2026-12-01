import { GameState, SaveSlot } from '../types/game';

const STORAGE_KEY = 'verdechain_manual_saves_v1';

export function listSaveSlots(): SaveSlot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SaveSlot[];
  } catch {
    return [];
  }
}

function writeSaveSlots(slots: SaveSlot[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
}

export function createManualSave(name: string, state: GameState): SaveSlot {
  const cleanName = name.trim() || `Manual Save — Day ${state.day}`;
  const snapshot: GameState = JSON.parse(
    JSON.stringify({
      ...state,
      lastSavedLabel: cleanName,
    })
  );

  const slot: SaveSlot = {
    id: `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    savedAt: new Date().toISOString(),
    day: snapshot.day,
    facilityTier: snapshot.facilityTier,
    balanceLTC: snapshot.balanceLTC,
    heat: snapshot.heat,
    state: snapshot,
  };

  const slots = listSaveSlots();
  slots.unshift(slot);
  writeSaveSlots(slots.slice(0, 12));
  return slot;
}

export function overwriteManualSave(slotId: string, state: GameState): SaveSlot | null {
  const slots = listSaveSlots();
  const idx = slots.findIndex((s) => s.id === slotId);
  if (idx === -1) return null;

  const existing = slots[idx];
  const snapshot: GameState = JSON.parse(
    JSON.stringify({
      ...state,
      lastSavedLabel: existing.name,
    })
  );

  const updated: SaveSlot = {
    ...existing,
    savedAt: new Date().toISOString(),
    day: snapshot.day,
    facilityTier: snapshot.facilityTier,
    balanceLTC: snapshot.balanceLTC,
    heat: snapshot.heat,
    state: snapshot,
  };

  slots[idx] = updated;
  writeSaveSlots(slots);
  return updated;
}

export function upsertManualSave(slot: SaveSlot): SaveSlot {
  const slots = listSaveSlots().filter((s) => s.id !== slot.id);
  slots.unshift(slot);
  writeSaveSlots(slots.slice(0, 12));
  return slot;
}

export function deleteSaveSlot(slotId: string): SaveSlot[] {
  const slots = listSaveSlots().filter((s) => s.id !== slotId);
  writeSaveSlots(slots);
  return slots;
}

export function exportSaveToJson(slot: SaveSlot): void {
  const blob = new Blob([JSON.stringify(slot, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `verdechain_${slot.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_day${slot.day}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedSave(jsonText: string): SaveSlot | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      parsed.state &&
      typeof parsed.state.balanceLTC === 'number' &&
      Array.isArray(parsed.state.growSlots)
    ) {
      const slot: SaveSlot = {
        ...parsed,
        id: `import_${Date.now()}`,
        savedAt: new Date().toISOString(),
      };
      const slots = listSaveSlots();
      slots.unshift(slot);
      writeSaveSlots(slots.slice(0, 12));
      return slot;
    }
    return null;
  } catch {
    return null;
  }
}
