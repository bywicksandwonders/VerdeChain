import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { GameSettings } from '../state/settingsManager';
import { GameState, SaveSlot } from '../types/game';
import { db, handleFirestoreError, OperationType } from './firebase';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefined(v)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const payloadBase: Record<string, unknown> = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Grower').slice(0, 100),
      email: (user.email || '').slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      payloadBase.photoURL = user.photoURL.slice(0, 500);
    }

    if (!snap.exists()) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName: payloadBase.displayName,
        email: payloadBase.email,
        updatedAt: serverTimestamp(),
      };
      if (payloadBase.photoURL) {
        updatePayload.photoURL = payloadBase.photoURL;
      }
      await updateDoc(ref, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCloudPreferences(uid: string): Promise<Partial<GameSettings> | null> {
  const path = `users/${uid}/preferences/settings`;
  const ref = doc(db, 'users', uid, 'preferences', 'settings');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      muted: typeof d.muted === 'boolean' ? d.muted : undefined,
      sfxVolume: typeof d.sfxVolume === 'number' ? d.sfxVolume : undefined,
      musicVolume: typeof d.musicVolume === 'number' ? d.musicVolume : undefined,
      lofiEnabled: typeof d.lofiEnabled === 'boolean' ? d.lofiEnabled : undefined,
      lofiTrackIndex: typeof d.lofiTrackIndex === 'number' ? d.lofiTrackIndex : undefined,
      cameraMode: d.cameraMode === 'third' || d.cameraMode === 'first' ? d.cameraMode : undefined,
      cameraDistance: typeof d.cameraDistance === 'number' ? d.cameraDistance : undefined,
      lookSensitivity: typeof d.lookSensitivity === 'number' ? d.lookSensitivity : undefined,
      buildingCutaway: typeof d.buildingCutaway === 'boolean' ? d.buildingCutaway : undefined,
      showObjectives: typeof d.showObjectives === 'boolean' ? d.showObjectives : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudPreferences(uid: string, settings: GameSettings): Promise<void> {
  const path = `users/${uid}/preferences/settings`;
  const ref = doc(db, 'users', uid, 'preferences', 'settings');
  try {
    const snap = await getDoc(ref);
    const fields = {
      muted: settings.muted,
      sfxVolume: Math.max(0, Math.min(1, settings.sfxVolume)),
      musicVolume: Math.max(0, Math.min(1, settings.musicVolume)),
      lofiEnabled: settings.lofiEnabled,
      lofiTrackIndex: Math.max(0, Math.min(20, Math.round(settings.lofiTrackIndex))),
      cameraMode: settings.cameraMode === 'third' ? 'third' : 'first',
      cameraDistance: Math.max(0.5, Math.min(2.0, settings.cameraDistance)),
      lookSensitivity: Math.max(0.2, Math.min(3.0, settings.lookSensitivity)),
      buildingCutaway: settings.buildingCutaway,
      showObjectives: settings.showObjectives,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listCloudSaves(uid: string): Promise<SaveSlot[]> {
  const path = `users/${uid}/saves`;
  try {
    const q = query(collection(db, 'users', uid, 'saves'), where('userId', '==', uid));
    const snap = await getDocs(q);
    const list: SaveSlot[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d && d.gameState && typeof d.id === 'string') {
        list.push({
          id: d.id,
          name: String(d.name || 'Cloud Checkpoint'),
          savedAt: String(d.savedAt || new Date().toISOString()),
          day: Number(d.day || 1),
          facilityTier: d.facilityTier,
          balanceLTC: Number(d.balanceLTC || 0),
          heat: Number(d.heat || 0),
          state: d.gameState as GameState,
          source: 'cloud',
        });
      }
    });
    list.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudSlot(uid: string, slot: SaveSlot): Promise<void> {
  const safeId = slot.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${uid}/saves/${safeId}`;
  const ref = doc(db, 'users', uid, 'saves', safeId);
  try {
    const existing = await getDoc(ref);
    const cleanState = stripUndefined(slot.state);
    const shared = {
      name: slot.name.trim().slice(0, 80) || `Day ${slot.day} Checkpoint`,
      savedAt: slot.savedAt.slice(0, 64),
      day: Math.max(1, Math.min(100000, Math.round(slot.day))),
      facilityTier: slot.facilityTier,
      balanceLTC: Math.max(0, Math.min(1000000, Number(slot.balanceLTC.toFixed(5)))),
      heat: Math.max(0, Math.min(100, Number(slot.heat.toFixed(2)))),
      gameState: cleanState,
      updatedAt: serverTimestamp(),
    };

    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        ...shared,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, shared);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudSlot(uid: string, slotId: string): Promise<void> {
  const safeId = slotId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${uid}/saves/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saves', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function mergeSaveSlots(localSlots: SaveSlot[], cloudSlots: SaveSlot[]): SaveSlot[] {
  const map = new Map<string, SaveSlot>();

  for (const s of localSlots) {
    map.set(s.id, { ...s, source: 'local' });
  }
  for (const c of cloudSlots) {
    const existing = map.get(c.id);
    if (!existing) {
      map.set(c.id, { ...c, source: 'cloud' });
    } else {
      const localTime = new Date(existing.savedAt).getTime();
      const cloudTime = new Date(c.savedAt).getTime();
      map.set(c.id, {
        ...(cloudTime >= localTime ? c : existing),
        source: 'synced',
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}
