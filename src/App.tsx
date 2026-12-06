import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { MessageSquare, Navigation, RotateCw, Smartphone, X } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { LOFI_TRACKS, lofiRadio } from './audio/lofiRadio';
import { ps1Audio } from './audio/ps1Audio';
import { ArmsDealerModal } from './components/ArmsDealerModal';
import { BagModal } from './components/BagModal';
import { BuildingModalTarget, BuildingUpgradeModal } from './components/BuildingUpgradeModal';
import { CityMapModal } from './components/CityMapModal';
import { ComputerOS } from './components/ComputerOS';
import { DanteMeetupModal } from './components/DanteMeetupModal';
import { DockHUD } from './components/DockHUD';
import { DoctorHashModal } from './components/DoctorHashModal';
import { IntroFlyoverOverlay } from './components/IntroFlyoverOverlay';
import { PauseModal } from './components/PauseModal';
import { PhoneOS } from './components/PhoneOS';
import { ProcessingModal } from './components/ProcessingModal';
import { RaidModal } from './components/RaidModal';
import { StoryModals } from './components/StoryModals';
import { StreetBribeModal } from './components/StreetBribeModal';
import { StreetRadar } from './components/StreetRadar';
import { TashaMiningModal } from './components/TashaMiningModal';
import { TitleScreen } from './components/TitleScreen';
import { sanitizeAppearance, saveDefaultAppearance } from './data/appearance';
import {
  DISTRIBUTOR_SPOTS,
  DOCTOR_HASH_SPOT,
  FACILITY_PORTALS,
  TASHA_MINING_SPOT,
  TASHA_ROOF_RIG_SPOT,
} from './data/cityMap';
import { getGrowPropertyDef, STRAINS } from './data/catalog';
import { STORY_FLYOVER_BEATS, STORY_FLYOVER_DURATION_SEC } from './data/story';
import { getVenueById } from './data/venues';
import {
  deleteCloudSlot,
  listCloudSaves,
  loadCloudPreferences,
  mergeSaveSlots,
  saveCloudPreferences,
  saveCloudSlot,
  upsertUserProfile,
} from './firebase/cloudSaves';
import { auth, googleProvider } from './firebase/firebase';
import {
  applyPlayerCombatDamage,
  bribeStreetCop,
  buyCityBusiness,
  buyCityDistrictUpgrade,
  buyFacilityUpgrade,
  buyMedkitHeal,
  buyOrEquipWeapon,
  buySupplyOrder,
  buyWeaponAmmo,
  claimVenuePerk,
  completeDanteMeetup,
  consumeWeaponAmmo,
  createInitialGameState,
  cycleEquippedWeapon,
  dismissClinicNotice,
  dismissStoryIntro,
  dismissUnreadChapter,
  dropWeaponAmmo,
  enterFacilitySite,
  enterVenue,
  exitVenue,
  fulfillDoctorHashContract,
  hangWetBudInActiveSite,
  hireEmployee,
  hydrateGameState,
  payPoliceRetainer,
  payRaidBribe,
  performPotInteraction,
  recordCitizenPurchase,
  recordHitmanAmbush,
  recordTransaction,
  refreshDoctorHashContracts,
  rentFacilityTier,
  resetActiveSiteInteriorLayout,
  rewardHitmanDefeat,
  sellProductDirect,
  switchActiveSite,
  syncCitizenActivities,
  tickGame,
  toggleCrewAutoRestock,
  toggleDistrictTasksCollapsed,
  triggerRaidIfNeeded,
  trimAllBatchesInActiveSite,
  trimBatchInActiveSite,
  updateActiveSiteInteriorLayout,
  upgradeBuildingExterior,
  upgradeCityBusiness,
  upgradeTashaMiningRig,
} from './state/gameReducer';
import { getEquippedWeaponDef, getWeaponCaliber, WEAPON_ORDER } from './data/weapons';
import { getActiveObjective } from './state/objectives';
import {
  createManualSave,
  deleteSaveSlot,
  exportSaveToJson,
  listSaveSlots,
  overwriteManualSave,
  parseImportedSave,
  upsertManualSave,
} from './state/saveManager';
import {
  DEFAULT_SETTINGS,
  GameSettings,
  loadSettings,
  saveSettings,
} from './state/settingsManager';
import { WorldEngine } from './three/WorldEngine';
import {
  BribeDurationDays,
  CaliberId,
  CharacterAppearance,
  CityBusinessId,
  CityUpgradeId,
  GameState,
  GrowPropertyId,
  GrowTool,
  InteriorItemId,
  InteriorItemPlacement,
  InteriorQuarterTurn,
  MapWaypoint,
  NearbyPrompt,
  PhoneAppId,
  RadarSnapshot,
  SaveSlot,
  StrainId,
  WeaponId,
} from './types/game';

export default function App() {
  const [screen, setScreen] = useState<'title' | 'intro' | 'playing'>('title');
  const [introBeatIndex, setIntroBeatIndex] = useState(0);
  const [introElapsedSec, setIntroElapsedSec] = useState(0);
  const [introTotalSec, setIntroTotalSec] = useState(STORY_FLYOVER_DURATION_SEC);
  const [introVoiceReady, setIntroVoiceReady] = useState(false);
  const introAudioCtxRef = useRef<AudioContext | null>(null);
  const introGainRef = useRef<GainNode | null>(null);
  const introAbortRef = useRef<AbortController | null>(null);
  const introPrefetchRef = useRef<{
    promise: Promise<{
      durationSec: number;
      beatWindows?: { startSec: number; endSec: number }[];
      audioBytes: Uint8Array<ArrayBuffer>;
    } | null> | null;
    ready: {
      durationSec: number;
      beatWindows?: { startSec: number; endSec: number }[];
      audioBytes: Uint8Array<ArrayBuffer>;
    } | null;
  }>({ promise: null, ready: null });
  const introSessionRef = useRef<{
    aborted: boolean;
    mode: 'loading' | 'voice' | 'silent';
    beatIndex: number;
    beatWindows: { startSec: number; endSec: number }[];
    totalDurationSec: number;
    startedAtMs: number;
    startedAtCtxTime: number;
    currentSource: AudioBufferSourceNode | null;
    pauseTimeoutId: number | null;
  } | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState());
  const [localSlots, setLocalSlots] = useState<SaveSlot[]>(() => listSaveSlots());
  const [cloudSlots, setCloudSlots] = useState<SaveSlot[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneApp, setPhoneApp] = useState<PhoneAppId>('home');
  const [commsDistId, setCommsDistId] = useState<string | null>(null);
  const [commsTab, setCommsTab] = useState<'distributors' | 'crew' | 'allies' | 'intel'>('distributors');
  const [selectedBusinessId, setSelectedBusinessId] = useState<CityBusinessId | null>(null);
  const [pcOpen, setPcOpen] = useState(false);
  const [processingOpen, setProcessingOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [armsDealerOpen, setArmsDealerOpen] = useState(false);
  const [doctorHashOpen, setDoctorHashOpen] = useState(false);
  const [tashaMiningOpen, setTashaMiningOpen] = useState(false);
  const [mobileAimActive, setMobileAimActive] = useState(false);
  const [interiorLayoutMode, setInteriorLayoutMode] = useState(false);
  const [layoutItems, setLayoutItems] = useState<Array<{ id: InteriorItemId; label: string }>>([]);
  const [selectedLayoutItem, setSelectedLayoutItem] = useState<InteriorItemId | null>('growZone');
  const [selectedLayoutRot, setSelectedLayoutRot] = useState<InteriorQuarterTurn>(0);
  const [bribeCopTargetId, setBribeCopTargetId] = useState<string | null>(null);
  const [buildingModalTarget, setBuildingModalTarget] = useState<BuildingModalTarget | null>(null);
  const [danteMeetupOpen, setDanteMeetupOpen] = useState(false);
  const [danteBannerOpen, setDanteBannerOpen] = useState(false);
  const [waypoint, setWaypoint] = useState<MapWaypoint | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [nearbyPrompt, setNearbyPrompt] = useState<NearbyPrompt | null>(null);
  const [lofiPlaying, setLofiPlaying] = useState(false);
  const [radar, setRadar] = useState<RadarSnapshot>({
    zone: 'city',
    playerX: -24.5,
    playerZ: 5.8,
    playerYaw: 0,
    copSuspicion: 0,
    cops: [],
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [isTouchOrNarrow, setIsTouchOrNarrow] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      Math.min(window.innerWidth, window.innerHeight) < 768
    );
  });
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const checkViewport = () => {
      setIsTouchOrNarrow(
        window.matchMedia('(pointer: coarse)').matches ||
          navigator.maxTouchPoints > 0 ||
          Math.min(window.innerWidth, window.innerHeight) < 768
      );
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    const orientation = window.screen?.orientation;
    orientation?.addEventListener?.('change', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      orientation?.removeEventListener?.('change', checkViewport);
    };
  }, []);

  const isMobileMode = useMemo(() => {
    if (settings.touchControls === 'on') return true;
    if (settings.touchControls === 'off') return false;
    return isTouchOrNarrow;
  }, [settings.touchControls, isTouchOrNarrow]);

  const requiresLandscapeRotation =
    (isTouchOrNarrow || settings.touchControls === 'on') && isPortrait;

  const tryLockLandscape = useCallback(async () => {
    try {
      const docEl = document.documentElement as HTMLElement & {
        requestFullscreen?: () => Promise<void>;
      };
      if (document.fullscreenEnabled && !document.fullscreenElement && docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch(() => {});
      }
      const orientation = window.screen?.orientation as ScreenOrientation & {
        lock?: (lockType: string) => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock is browser-restricted outside fullscreen/PWA; fallback overlay stays active.
    }
  }, []);

  useEffect(() => {
    if (!isMobileMode || screen !== 'playing') return;
    const orientation = window.screen?.orientation as ScreenOrientation & {
      lock?: (lockType: string) => Promise<void>;
    };
    orientation?.lock?.('landscape')?.catch(() => {});
  }, [isMobileMode, screen]);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const prefsHydratedUidRef = useRef<string | null>(null);

  const saveSlots = useMemo(
    () => mergeSaveSlots(localSlots, cloudSlots),
    [localSlots, cloudSlots]
  );

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Firebase Auth listener for returning players + cloud save & preferences sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        prefsHydratedUidRef.current = null;
        setCloudSlots([]);
        setCloudSyncing(false);
        return;
      }

      setCloudSyncing(true);
      try {
        await upsertUserProfile(nextUser);
        const [prefs, remoteSaves] = await Promise.all([
          loadCloudPreferences(nextUser.uid),
          listCloudSaves(nextUser.uid),
        ]);
        if (prefs) {
          setSettings((prev) => ({
            ...prev,
            ...prefs,
          }));
        }
        prefsHydratedUidRef.current = nextUser.uid;
        setCloudSlots(remoteSaves);
      } catch (err) {
        console.error('Firebase sync error:', err);
      } finally {
        setCloudSyncing(false);
      }
    });
    return () => unsub();
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    try {
      ps1Audio.playClick();
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google. Cloud checkpoints synced.');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      ps1Audio.playError();
      showToast('Google Sign-In unavailable or blocked by browser popup settings.');
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      ps1Audio.playClick();
      await signOut(auth);
      showToast('Signed out. Local browser saves remain available.');
    } catch {
      ps1Audio.playError();
    }
  }, [showToast]);

  // Subscribe to LofiRadio playback state & unlock Web Audio on first user gesture
  useEffect(() => {
    const unsub = lofiRadio.subscribe(() => {
      setLofiPlaying(lofiRadio.isPlaying());
    });
    const unlockAudio = () => {
      lofiRadio.unlock();
      setLofiPlaying(lofiRadio.isPlaying());
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    lofiRadio.setAutoAdvanceCallback((nextIdx) => {
      setSettings((prev) => ({ ...prev, lofiTrackIndex: nextIdx }));
    });
    return () => {
      unsub();
      lofiRadio.setAutoAdvanceCallback(null);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Siren SFX when raid triggers
  const prevRaidRef = useRef(false);
  useEffect(() => {
    if (gameState.raid.active && !prevRaidRef.current) {
      ps1Audio.playSiren();
    }
    prevRaidRef.current = gameState.raid.active;
  }, [gameState.raid.active]);

  // Phone notification alert when Dante texts after first completed trim
  const prevDanteNotifiedRef = useRef<boolean>(Boolean(gameState.story?.danteNotified));
  useEffect(() => {
    const notified = Boolean(gameState.story?.danteNotified);
    const met = Boolean(gameState.story?.danteMet);
    if (!prevDanteNotifiedRef.current && notified && !met) {
      ps1Audio.playMessage();
      setDanteBannerOpen(true);
      showToast('Encrypted text from Dante — check Phone or meet him near the Gun Shop.');
    }
    prevDanteNotifiedRef.current = notified;
  }, [gameState.story?.danteNotified, gameState.story?.danteMet, showToast]);

  const handleToggleCameraMode = useCallback(() => {
    ps1Audio.playClick();
    setSettings((prev) => {
      const nextMode = prev.cameraMode === 'third' ? 'first' : 'third';
      showToast(nextMode === 'third' ? 'Camera: Third-Person View (3P)' : 'Camera: First-Person View (1P)');
      return { ...prev, cameraMode: nextMode };
    });
  }, [showToast]);

  const handleSellDirect = useCallback(
    (
      distributorId: string,
      product: 'driedFlower' | 'curedFlower' | 'oil' | 'edibles',
      qty?: number
    ) => {
      const res = sellProductDirect(stateRef.current, distributorId, product, qty);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleBribeCop = useCallback(
    (copId: string, durationDays: BribeDurationDays = 1) => {
      const res = bribeStreetCop(stateRef.current, copId, durationDays);
      if (res.ok) {
        setGameState(res.state);
        setBribeCopTargetId(null);
        engineRef.current?.resetSuspicionAfterBribe(10);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleDropAmmo = useCallback(
    (caliberId: CaliberId, qty?: number) => {
      const res = dropWeaponAmmo(stateRef.current, caliberId, qty);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playClick();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  // Mount Three.js playable GTA-style WorldEngine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new WorldEngine(mount, stateRef.current, {
      onTriggerPrompt: (prompt) => {
        const cur = stateRef.current;
        if (prompt.type === 'enter_facility') {
          if (String(prompt.id).startsWith('lease_')) {
            const propId = String(prompt.id).slice('lease_'.length) as GrowPropertyId;
            ps1Audio.playClick();
            setBuildingModalTarget({ kind: 'grow_property', id: propId });
          } else {
            const siteId = (prompt.id as GrowPropertyId) || cur.activeSiteId || 'prop_childhood_home';
            const prop = getGrowPropertyDef(siteId);
            const next = enterFacilitySite(cur, siteId);
            ps1Audio.playDoor();
            setGameState(next);
            engine.teleportPlayer('interior', next.interiorPos.x, next.interiorPos.z, 0);
            showToast(`Entered ${prop.name}`);
          }
        } else if (prompt.type === 'exit_facility') {
          const portal =
            FACILITY_PORTALS[cur.activeSiteId || 'prop_childhood_home'] ||
            FACILITY_PORTALS.prop_childhood_home;
          ps1Audio.playDoor();
          setGameState((prev) => ({
            ...prev,
            activeZone: 'city',
            cityPos: { x: portal.spawnOutX, z: portal.spawnOutZ },
            cityY: portal.spawnOutY,
          }));
          engine.teleportPlayer(
            'city',
            portal.spawnOutX,
            portal.spawnOutZ,
            portal.facing,
            portal.spawnOutY
          );
          showToast('Stepped out onto city streets');
        } else if (prompt.type === 'grow_slot') {
          const res = performPotInteraction(cur, Number(prompt.id));
          setGameState(res.state);
          showToast(res.feedback);
          if (res.sfx === 'soil') ps1Audio.playSoil();
          else if (res.sfx === 'seed') ps1Audio.playSeed();
          else if (res.sfx === 'water') ps1Audio.playWater();
          else if (res.sfx === 'harvest') ps1Audio.playHarvest();
          else if (res.sfx === 'error') ps1Audio.playError();
          else ps1Audio.playClick();
        } else if (prompt.type === 'processing') {
          ps1Audio.playClick();
          setProcessingOpen(true);
        } else if (prompt.type === 'office_pc') {
          ps1Audio.playClick();
          setPcOpen(true);
        } else if (prompt.type === 'distributor') {
          const rawId = String(prompt.id);
          const distId = rawId.startsWith('talk_') ? rawId.slice('talk_'.length) : rawId;
          ps1Audio.playMessage();
          if (distId === 'dist_dante' && !cur.story?.danteMet) {
            setDanteBannerOpen(false);
            setDanteMeetupOpen(true);
          } else {
            setCommsDistId(distId);
            setCommsTab('distributors');
            setPhoneApp('comms');
            setPhoneOpen(true);
          }
        } else if (prompt.type === 'city_business') {
          ps1Audio.playClick();
          setBuildingModalTarget({
            kind: 'business',
            id: String(prompt.id) as CityBusinessId,
          });
        } else if (prompt.type === 'civic_lot') {
          ps1Audio.playClick();
          setBuildingModalTarget({
            kind: 'civic',
            id: String(prompt.id) as CityUpgradeId,
          });
        } else if (prompt.type === 'building_renovation') {
          ps1Audio.playClick();
          setBuildingModalTarget({
            kind: 'building',
            id: String(prompt.id),
          });
        } else if (prompt.type === 'arms_dealer') {
          ps1Audio.playClick();
          setArmsDealerOpen(true);
        } else if (prompt.type === 'doctor_hash') {
          ps1Audio.playClick();
          setDoctorHashOpen(true);
        } else if (prompt.type === 'tasha_mining') {
          ps1Audio.playClick();
          setTashaMiningOpen(true);
        } else if (prompt.type === 'police_cop') {
          const copId = String(prompt.id);
          const curDayFloat = cur.day + cur.dayProgress / 100;
          const bribedUntil = cur.copBribes?.[copId] ?? 0;
          if (bribedUntil > curDayFloat + 0.05) {
            const remDays = (bribedUntil - curDayFloat).toFixed(1);
            ps1Audio.playClick();
            showToast(`Officer already paid off (${remDays}d remaining).`);
          } else {
            ps1Audio.playClick();
            setBribeCopTargetId(copId);
          }
        } else if (prompt.type === 'enter_venue') {
          const res = enterVenue(cur, String(prompt.id));
          if (res.ok) {
            ps1Audio.playDoor();
            setGameState(res.state);
            engine.teleportPlayer('venue', res.state.venuePos.x, res.state.venuePos.z, 0);
          } else {
            ps1Audio.playError();
          }
          showToast(res.message);
        } else if (prompt.type === 'exit_venue') {
          const venue = getVenueById(cur.activeVenueId || String(prompt.id));
          const next = exitVenue(cur);
          ps1Audio.playDoor();
          setGameState(next);
          engine.teleportPlayer(
            'city',
            venue?.spawnOutX ?? next.cityPos.x,
            venue?.spawnOutZ ?? next.cityPos.z,
            venue?.doorFacing ?? 0,
            venue?.spawnOutY ?? next.cityY ?? 0.09
          );
          showToast(venue ? `Stepped out of ${venue.name}` : 'Stepped out onto city streets');
        } else if (prompt.type === 'venue_perk') {
          const res = claimVenuePerk(cur, String(prompt.id));
          if (res.ok) {
            setGameState(res.state);
            ps1Audio.playLtcConfirm();
          } else {
            ps1Audio.playError();
          }
          showToast(res.message);
        } else if (prompt.type === 'venue_upgrade') {
          const venue = getVenueById(String(prompt.id));
          if (venue) {
            ps1Audio.playClick();
            if (venue.sourceKind === 'business') {
              setBuildingModalTarget({ kind: 'business', id: venue.sourceId as CityBusinessId });
            } else if (venue.sourceKind === 'civic') {
              setBuildingModalTarget({ kind: 'civic', id: venue.sourceId as CityUpgradeId });
            } else if (venue.sourceKind === 'tasha') {
              setTashaMiningOpen(true);
            } else {
              setBuildingModalTarget({ kind: 'building', id: venue.sourceId });
            }
          }
        }
      },
      onNearbyPromptChange: (prompt) => {
        setNearbyPrompt(prompt);
      },
      onOutOfReachHint: (msg) => {
        showToast(msg);
      },
      onPointerLockChange: (locked) => {
        setPointerLocked(locked);
      },
      onRadarUpdate: (snap) => {
        setRadar(snap);
      },
      onPoliceBust: (reason) => {
        setGameState((prev) => triggerRaidIfNeeded(prev, reason));
      },
      onPlayerDamaged: (damage) => {
        ps1Audio.playHitHurt();
        const res = applyPlayerCombatDamage(stateRef.current, damage);
        stateRef.current = res.state;
        setGameState(res.state);
        if (res.downed) {
          ps1Audio.playSiren();
          engine.exitPointerLock();
          engine.clearInputs();
          engine.clearHitmen();
          engine.teleportPlayer(
            'city',
            res.state.cityPos.x,
            res.state.cityPos.z,
            Math.PI,
            res.state.cityY ?? 0.08
          );
          showToast('Downed! Paramedics rushed you to Mercy Clinic.');
        }
      },
      onHitmanDefeated: (bountyLTC, isHeadshot) => {
        const res = rewardHitmanDefeat(stateRef.current, bountyLTC);
        stateRef.current = res.state;
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
        const tag = isHeadshot ? 'HEADSHOT! ' : '';
        showToast(
          res.unlockedChapterTitle
            ? `${tag}Hitman dropped (+${bountyLTC.toFixed(2)} LTC) · Chapter unlocked: ${res.unlockedChapterTitle}`
            : `${tag}Hollow Veil hitman dropped (+${bountyLTC.toFixed(2)} LTC · -3% Heat)`
        );
      },
      onHitmanAmbush: (count, tierLabel) => {
        const stamped = recordHitmanAmbush(stateRef.current);
        stateRef.current = stamped;
        setGameState(stamped);
        ps1Audio.playAlertPop();
        showToast(`Hollow Veil ambush (${count}x ${tierLabel}) — scroll to draw, Click or [F] to fire!`);
      },
      onTryConsumeAmmo: (weaponId) => {
        const res = consumeWeaponAmmo(stateRef.current, weaponId);
        if (!res.fired) return false;
        stateRef.current = res.state;
        setGameState(res.state);
        return true;
      },
      onWeaponOutOfAmmo: (weaponId) => {
        ps1Audio.playError();
        const cal = getWeaponCaliber(weaponId);
        showToast(`Out of ${cal.shortLabel} ammo — pack rounds in Supply Drop or Foundry Alley!`);
      },
      onCycleWeapon: (dir) => {
        const { state: next } = cycleEquippedWeapon(stateRef.current, dir);
        if (next.equippedWeaponId === stateRef.current.equippedWeaponId) return;
        stateRef.current = next;
        setGameState(next);
        engine.updatePlayerAppearance(next.appearance, next.equippedWeaponId);
        ps1Audio.playClick();
        const w = getEquippedWeaponDef(next.equippedWeaponId);
        showToast(w ? `Equipped: ${w.name} (${w.damage} DMG)` : 'Weapon holstered');
      },
      onWeaponHolsteredFireHint: () => {
        ps1Audio.playError();
        showToast('Weapon holstered — scroll wheel or press [Q] to draw.');
      },
      onCitizenPurchase: (citizenId, businessId) => {
        setGameState((prev) => recordCitizenPurchase(prev, citizenId, businessId));
      },
      onCitizenActivitySync: (updates) => {
        setGameState((prev) => syncCitizenActivities(prev, updates));
      },
      onPlayerPosSync: (zone, x, z) => {
        setGameState((prev) => {
          if (zone === 'city') {
            return { ...prev, cityPos: { x, z } };
          }
          if (zone === 'venue') {
            return { ...prev, venuePos: { x, z } };
          }
          const siteId = prev.activeSiteId;
          const site = siteId ? prev.sites?.[siteId] : undefined;
          if (!siteId || !site) return { ...prev, interiorPos: { x, z } };
          return {
            ...prev,
            interiorPos: { x, z },
            sites: {
              ...prev.sites,
              [siteId]: { ...site, interiorPos: { x, z } },
            },
          };
        });
      },
      onInteriorLayoutChange: (itemId: InteriorItemId, placement: InteriorItemPlacement) => {
        setGameState((prev) => updateActiveSiteInteriorLayout(prev, itemId, placement));
      },
      onLayoutSelectionChange: (itemId, _canPlace, rot) => {
        setSelectedLayoutItem(itemId);
        setSelectedLayoutRot(rot);
      },
      onLayoutItemsChange: (items) => {
        setLayoutItems(items);
      },
    });

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onRestored = () => setWebglLost(false);
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    engineRef.current = engine;
    engine.updateSettings(settings);
    engine.setTitleOrbit(screen === 'title');
    engine.setInputDisabled(true);
    engine.syncState(stateRef.current);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleBribeCop, showToast]);

  // Keep 3D world synced with React state
  useEffect(() => {
    engineRef.current?.syncState(gameState);
  }, [gameState]);

  // Keep 3D GPS skybeam synced & auto-clear when player reaches pin
  useEffect(() => {
    engineRef.current?.setWaypoint(waypoint);
  }, [waypoint]);

  useEffect(() => {
    if (!waypoint || radar.zone !== 'city') return;
    const dist = Math.hypot(waypoint.x - radar.playerX, waypoint.z - radar.playerZ);
    if (dist < 2.2) {
      setWaypoint(null);
      ps1Audio.playClick();
      showToast(`Arrived at ${waypoint.label}.`);
    }
  }, [waypoint, radar.zone, radar.playerX, radar.playerZ, showToast]);

  // Apply settings immediately to audio, lofi radio, Three.js engine & cloud preferences
  useEffect(() => {
    ps1Audio.muted = settings.muted;
    ps1Audio.volume = settings.sfxVolume;
    lofiRadio.applySettings({
      enabled: settings.lofiEnabled,
      muted: settings.muted,
      volume: settings.musicVolume,
      trackIndex: settings.lofiTrackIndex,
      autoMix: settings.radioAutoMix,
    });
    setLofiPlaying(lofiRadio.isPlaying());
    saveSettings(settings);
    engineRef.current?.updateSettings(settings);

    if (user && prefsHydratedUidRef.current === user.uid) {
      const t = window.setTimeout(() => {
        saveCloudPreferences(user.uid, settings).catch((err) =>
          console.error('Failed saving cloud preferences:', err)
        );
      }, 500);
      return () => window.clearTimeout(t);
    }
  }, [settings, user]);

  // Lock/clear 3D controls whenever Title, Pause, Story Intro, Clinic Rescue, Phone, PC, Processing, Map, Bag, Street Bribe, Building Card, Raid, or Arrest is active
  const storyModalBlocking =
    !gameState.story?.introSeen || Boolean(gameState.story?.pendingClinicNotice);

  const overlayBlocksMovement =
    screen !== 'playing' ||
    requiresLandscapeRotation ||
    pauseOpen ||
    storyModalBlocking ||
    phoneOpen ||
    pcOpen ||
    processingOpen ||
    mapOpen ||
    bagOpen ||
    armsDealerOpen ||
    doctorHashOpen ||
    tashaMiningOpen ||
    bribeCopTargetId !== null ||
    Boolean(buildingModalTarget) ||
    danteMeetupOpen ||
    gameState.raid.active ||
    gameState.isArrested;

  useEffect(() => {
    engineRef.current?.setTitleOrbit(screen === 'title');
    engineRef.current?.setIntroFlyover(screen === 'intro');
    engineRef.current?.setInputDisabled(overlayBlocksMovement);
    if (overlayBlocksMovement) {
      setMobileAimActive(false);
      engineRef.current?.setMobileAim(false);
    }
  }, [screen, overlayBlocksMovement]);

  useEffect(() => {
    const active =
      screen === 'playing' &&
      !overlayBlocksMovement &&
      gameState.activeZone === 'interior' &&
      interiorLayoutMode;
    if (gameState.activeZone !== 'interior' && interiorLayoutMode) {
      setInteriorLayoutMode(false);
    }
    engineRef.current?.setInteriorLayoutMode(active);
  }, [screen, overlayBlocksMovement, gameState.activeZone, interiorLayoutMode]);

  useEffect(() => {
    if (!gameState.equippedWeaponId && mobileAimActive) {
      setMobileAimActive(false);
    }
    engineRef.current?.setMobileAim(Boolean(gameState.equippedWeaponId) && mobileAimActive);
  }, [gameState.equippedWeaponId, mobileAimActive]);

  // Pause simulation while on Title, Portrait Lock, Pause, Story/Clinic Modals, or inside Phone/PC/Processing/Map/Bag/Arms/Allies/Bribe/Building/Dante modals
  useEffect(() => {
    if (
      screen !== 'playing' ||
      requiresLandscapeRotation ||
      pauseOpen ||
      storyModalBlocking ||
      phoneOpen ||
      pcOpen ||
      processingOpen ||
      mapOpen ||
      bagOpen ||
      armsDealerOpen ||
      doctorHashOpen ||
      tashaMiningOpen ||
      bribeCopTargetId !== null ||
      Boolean(buildingModalTarget) ||
      danteMeetupOpen
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setGameState((prev) => tickGame(prev, 0.2));
    }, 200);
    return () => window.clearInterval(id);
  }, [
    screen,
    requiresLandscapeRotation,
    pauseOpen,
    storyModalBlocking,
    phoneOpen,
    pcOpen,
    processingOpen,
    mapOpen,
    bagOpen,
    armsDealerOpen,
    doctorHashOpen,
    tashaMiningOpen,
    bribeCopTargetId,
    buildingModalTarget,
    danteMeetupOpen,
  ]);

  // Global hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (bribeCopTargetId !== null) {
          setBribeCopTargetId(null);
        } else if (danteMeetupOpen) {
          setDanteMeetupOpen(false);
        } else if (armsDealerOpen) {
          setArmsDealerOpen(false);
        } else if (doctorHashOpen) {
          setDoctorHashOpen(false);
        } else if (tashaMiningOpen) {
          setTashaMiningOpen(false);
        } else if (buildingModalTarget) {
          setBuildingModalTarget(null);
        } else if (bagOpen) {
          setBagOpen(false);
        } else if (mapOpen) {
          setMapOpen(false);
        } else if (phoneOpen) {
          setPhoneOpen(false);
        } else if (pcOpen) {
          setPcOpen(false);
        } else if (processingOpen) {
          setProcessingOpen(false);
        } else if (!gameState.raid.active && !gameState.isArrested) {
          ps1Audio.playClick();
          setPauseOpen((p) => !p);
        }
        return;
      }

      if (
        pauseOpen ||
        storyModalBlocking ||
        pcOpen ||
        processingOpen ||
        armsDealerOpen ||
        doctorHashOpen ||
        tashaMiningOpen ||
        bribeCopTargetId !== null ||
        Boolean(buildingModalTarget) ||
        danteMeetupOpen ||
        gameState.raid.active ||
        gameState.isArrested
      ) {
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        ps1Audio.playClick();
        setMapOpen(false);
        setBagOpen(false);
        setPhoneOpen((o) => !o);
      } else if (e.key === 'm' || e.key === 'M') {
        ps1Audio.playClick();
        setPhoneOpen(false);
        setBagOpen(false);
        setMapOpen((m) => !m);
      } else if (e.key === 'b' || e.key === 'B') {
        ps1Audio.playClick();
        setMapOpen(false);
        setPhoneOpen(false);
        setBagOpen((b) => !b);
      } else if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((c) => !c);
      } else if (e.key === 'v' || e.key === 'V') {
        handleToggleCameraMode();
      } else if ((e.key === 'l' || e.key === 'L') && stateRef.current.activeZone === 'interior') {
        ps1Audio.playClick();
        setHudCollapsed(false);
        setInteriorLayoutMode((m) => !m);
      } else if (
        (e.key === 'r' || e.key === 'R') &&
        stateRef.current.activeZone === 'interior' &&
        interiorLayoutMode
      ) {
        engineRef.current?.rotateSelectedInteriorItem();
      } else if (e.key === 'q' || e.key === 'Q') {
        const { state: next } = cycleEquippedWeapon(stateRef.current, 1);
        if (next.equippedWeaponId !== stateRef.current.equippedWeaponId) {
          stateRef.current = next;
          setGameState(next);
          engineRef.current?.updatePlayerAppearance(next.appearance, next.equippedWeaponId);
          ps1Audio.playClick();
          const w = getEquippedWeaponDef(next.equippedWeaponId);
          showToast(w ? `Equipped: ${w.name} (${w.damage} DMG)` : 'Weapon holstered');
        }
      } else if (e.key >= '1' && e.key <= '9') {
        const ownedOrder = WEAPON_ORDER.filter((id) =>
          (stateRef.current.ownedWeapons || []).includes(id)
        );
        const targetWeapon: WeaponId | null | undefined =
          e.key === '1' ? null : ownedOrder[Number(e.key) - 2];
        if (targetWeapon !== undefined) {
          const res = buyOrEquipWeapon(stateRef.current, targetWeapon);
          if (res.ok) {
            stateRef.current = res.state;
            setGameState(res.state);
            engineRef.current?.updatePlayerAppearance(res.state.appearance, res.state.equippedWeaponId);
            ps1Audio.playClick();
            showToast(res.message);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    pauseOpen,
    storyModalBlocking,
    phoneOpen,
    pcOpen,
    processingOpen,
    mapOpen,
    bagOpen,
    armsDealerOpen,
    doctorHashOpen,
    tashaMiningOpen,
    bribeCopTargetId,
    buildingModalTarget,
    danteMeetupOpen,
    gameState.raid.active,
    gameState.isArrested,
    interiorLayoutMode,
    handleToggleCameraMode,
    showToast,
  ]);

  const handleSelectTool = (tool: GrowTool) => {
    ps1Audio.playClick();
    setGameState((prev) => ({ ...prev, selectedTool: tool }));
  };

  const handleSelectSeed = (seed: StrainId) => {
    ps1Audio.playClick();
    setGameState((prev) => ({ ...prev, selectedSeed: seed }));
  };

  const handleCycleSeed = useCallback(() => {
    const ids = Object.keys(STRAINS) as StrainId[];
    const curIdx = ids.indexOf(stateRef.current.selectedSeed);
    const nextId = ids[(curIdx + 1) % ids.length];
    const count = stateRef.current.inventory.seeds[nextId] || 0;
    ps1Audio.playClick();
    setGameState((prev) => ({ ...prev, selectedSeed: nextId }));
    showToast(`Active cultivar: ${STRAINS[nextId].name} (${count} seeds)`);
  }, [showToast]);

  const handleUpdateAppearance = useCallback((next: CharacterAppearance) => {
    const clean = sanitizeAppearance(next);
    saveDefaultAppearance(clean);
    setGameState((prev) => ({ ...prev, appearance: clean }));
    engineRef.current?.updatePlayerAppearance(clean, stateRef.current.equippedWeaponId);
  }, []);

  const handleFireWeapon = useCallback(() => {
    engineRef.current?.fireWeapon(isMobileMode);
  }, [isMobileMode]);

  const handleCycleWeapon = useCallback(
    (direction: 1 | -1 = 1) => {
      const { state: next } = cycleEquippedWeapon(stateRef.current, direction);
      if (next.equippedWeaponId === stateRef.current.equippedWeaponId) return;
      stateRef.current = next;
      setGameState(next);
      engineRef.current?.updatePlayerAppearance(next.appearance, next.equippedWeaponId);
      ps1Audio.playClick();
      const w = getEquippedWeaponDef(next.equippedWeaponId);
      showToast(w ? `Equipped: ${w.name} (${w.damage} DMG)` : 'Weapon holstered');
    },
    [showToast]
  );

  const handleBuyOrEquipWeapon = useCallback(
    (weaponId: WeaponId | null) => {
      const wasOwned =
        weaponId === null ||
        (stateRef.current.ownedWeapons || ['compact_9mm']).includes(weaponId);
      const res = buyOrEquipWeapon(stateRef.current, weaponId);
      if (res.ok) {
        stateRef.current = res.state;
        setGameState(res.state);
        engineRef.current?.updatePlayerAppearance(res.state.appearance, res.state.equippedWeaponId);
        if (wasOwned) ps1Audio.playClick();
        else ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleBuyMedkit = useCallback(() => {
    const res = buyMedkitHeal(stateRef.current);
    if (res.ok) {
      stateRef.current = res.state;
      setGameState(res.state);
      ps1Audio.playLtcConfirm();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  }, [showToast]);

  const handleBuyWeaponAmmo = useCallback(
    (caliberId: CaliberId, packs = 1) => {
      const res = buyWeaponAmmo(stateRef.current, caliberId, packs);
      if (res.ok) {
        stateRef.current = res.state;
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handlePayPoliceRetainer = useCallback(
    (days: BribeDurationDays) => {
      const res = payPoliceRetainer(stateRef.current, days);
      if (res.ok) {
        stateRef.current = res.state;
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleDismissIntro = useCallback(() => {
    ps1Audio.playClick();
    setGameState((prev) => dismissStoryIntro(prev));
  }, []);

  const handleDismissChapter = useCallback(() => {
    ps1Audio.playClick();
    setGameState((prev) => dismissUnreadChapter(prev));
  }, []);

  const handleDismissClinic = useCallback(() => {
    ps1Audio.playClick();
    setGameState((prev) => dismissClinicNotice(prev));
  }, []);

  const handleOpenStoryIntel = useCallback(() => {
    ps1Audio.playClick();
    setGameState((prev) => dismissUnreadChapter(prev));
    setMapOpen(false);
    setBagOpen(false);
    setPcOpen(false);
    setCommsTab('intel');
    setPhoneApp('comms');
    setPhoneOpen(true);
  }, []);

  const handleToggleSpeed = () => {
    ps1Audio.playClick();
    setGameState((prev) => ({ ...prev, simSpeed: prev.simSpeed === 1 ? 2 : 1 }));
  };

  const handleToggleMute = () => {
    if (introAudioCtxRef.current?.state === 'suspended') {
      void introAudioCtxRef.current.resume().catch(() => {});
    }
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleToggleLofi = () => {
    lofiRadio.unlock();
    setSettings((prev) => ({ ...prev, lofiEnabled: !prev.lofiEnabled }));
  };

  const handlePrevLofi = () => {
    lofiRadio.unlock();
    setSettings((prev) => {
      const idx = (prev.lofiTrackIndex - 1 + LOFI_TRACKS.length) % LOFI_TRACKS.length;
      return { ...prev, lofiEnabled: true, lofiTrackIndex: idx };
    });
  };

  const handleNextLofi = () => {
    lofiRadio.unlock();
    setSettings((prev) => {
      const idx = (prev.lofiTrackIndex + 1) % LOFI_TRACKS.length;
      return { ...prev, lofiEnabled: true, lofiTrackIndex: idx };
    });
  };

  const handleToggleRadioAutoMix = useCallback(() => {
    ps1Audio.playClick();
    setSettings((prev) => {
      const nextAuto = !prev.radioAutoMix;
      showToast(nextAuto ? 'VerdeFM Auto-Mix enabled (multi-genre rotation)' : 'VerdeFM Auto-Mix paused (looping current track)');
      return { ...prev, radioAutoMix: nextAuto };
    });
  }, [showToast]);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
  };

  const handleResetSettings = () => {
    ps1Audio.playClick();
    setSettings({ ...DEFAULT_SETTINGS });
  };

  const handleSendP2P = (
    address: string,
    amountLTC: number,
    feeLTC: number,
    label: string
  ) => {
    setGameState((prev) =>
      recordTransaction(prev, {
        amountLTC: -amountLTC,
        feeLTC,
        address,
        label,
        category: 'p2p_send',
        sector: 'neighborhood',
      })
    );
    ps1Audio.playLtcConfirm();
    showToast(`Broadcasted ${amountLTC.toFixed(4)} LTC via Electrum-LTC.`);
  };

  const handleGenerateAddress = () => {
    const chars = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
    let addr = 'ltc1q';
    for (let i = 0; i < 34; i++) {
      addr += chars[Math.floor(Math.random() * chars.length)];
    }
    setGameState((prev) => ({
      ...prev,
      receiveAddresses: [addr, ...prev.receiveAddresses].slice(0, 6),
    }));
    ps1Audio.playClick();
    showToast('Generated fresh SegWit LTC receiving address.');
  };

  const handleBuySupply = (type: 'pot' | 'soil' | 'seed', strainId?: StrainId, qty = 1) => {
    const res = buySupplyOrder(stateRef.current, type, strainId, qty);
    if (res.ok) {
      setGameState(res.state);
      ps1Audio.playLtcConfirm();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  };

  const handleBuyUpgrade = (upgradeKey: string, siteId?: GrowPropertyId) => {
    const res = buyFacilityUpgrade(stateRef.current, upgradeKey, siteId);
    if (res.ok) {
      setGameState(res.state);
      ps1Audio.playLtcConfirm();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  };

  const handleHireEmployee = (empId: string, siteId?: GrowPropertyId) => {
    const res = hireEmployee(stateRef.current, empId, siteId);
    if (res.ok) {
      setGameState(res.state);
      ps1Audio.playMessage();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  };

  const handleSwitchSite = useCallback(
    (siteId: GrowPropertyId) => {
      const next = switchActiveSite(stateRef.current, siteId);
      setGameState(next);
      ps1Audio.playClick();
      showToast(`Managing ${getGrowPropertyDef(siteId).name}`);
    },
    [showToast]
  );

  const handleToggleAutoRestock = () => {
    const next = toggleCrewAutoRestock(stateRef.current);
    setGameState(next);
    ps1Audio.playClick();
    showToast(
      next.supplyPreferences.autoRestockEnabled
        ? 'Crew auto-purchasing enabled (pots, soil & last seeds).'
        : 'Crew auto-purchasing paused.'
    );
  };

  const handleRentTier = (propertyId: GrowPropertyId) => {
    const res = rentFacilityTier(stateRef.current, propertyId);
    if (res.ok) {
      const portal = FACILITY_PORTALS[propertyId];
      const nextState: GameState = {
        ...res.state,
        activeZone: 'city',
        cityPos: { x: portal.spawnOutX, z: portal.spawnOutZ },
        cityY: portal.spawnOutY,
      };
      setGameState(nextState);
      engineRef.current?.teleportPlayer(
        'city',
        portal.spawnOutX,
        portal.spawnOutZ,
        portal.facing,
        portal.spawnOutY
      );
      ps1Audio.playLtcConfirm();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  };

  const handleRentPropertyFromModal = useCallback(
    (propertyId: GrowPropertyId, enterImmediately = false) => {
      const res = rentFacilityTier(stateRef.current, propertyId);
      if (!res.ok) {
        ps1Audio.playError();
        showToast(res.message);
        return;
      }
      setBuildingModalTarget(null);
      ps1Audio.playLtcConfirm();
      if (enterImmediately) {
        const entered = enterFacilitySite(res.state, propertyId);
        stateRef.current = entered;
        setGameState(entered);
        engineRef.current?.teleportPlayer('interior', entered.interiorPos.x, entered.interiorPos.z, 0);
        ps1Audio.playDoor();
        showToast(`Leased & entered ${getGrowPropertyDef(propertyId).name}`);
      } else {
        const portal = FACILITY_PORTALS[propertyId];
        const nextState: GameState = {
          ...res.state,
          activeZone: 'city',
          cityPos: { x: portal.spawnOutX, z: portal.spawnOutZ },
          cityY: portal.spawnOutY,
        };
        stateRef.current = nextState;
        setGameState(nextState);
        engineRef.current?.teleportPlayer(
          'city',
          portal.spawnOutX,
          portal.spawnOutZ,
          portal.facing,
          portal.spawnOutY
        );
        showToast(res.message);
      }
    },
    [showToast]
  );

  const handleEnterFacilityFromModal = useCallback(
    (propertyId: GrowPropertyId) => {
      const next = enterFacilitySite(stateRef.current, propertyId);
      stateRef.current = next;
      setGameState(next);
      ps1Audio.playDoor();
      engineRef.current?.teleportPlayer('interior', next.interiorPos.x, next.interiorPos.z, 0);
      showToast(`Entered ${getGrowPropertyDef(propertyId).name}`);
    },
    [showToast]
  );

  const handleCompleteDanteMeetup = useCallback(() => {
    const res = completeDanteMeetup(stateRef.current);
    stateRef.current = res.state;
    setGameState(res.state);
    setDanteBannerOpen(false);
    if (res.firstTime) {
      ps1Audio.playLtcConfirm();
      showToast('Met Dante near Gun Shop! Direct Phone selling is now unlocked.');
    } else {
      ps1Audio.playClick();
    }
  }, [showToast]);

  const handlePinWaypointFromOS = useCallback(
    (wp: MapWaypoint) => {
      setWaypoint(wp);
      setPhoneOpen(false);
      setPcOpen(false);
      ps1Audio.playClick();
      showToast(`GPS Pin set: ${wp.label}`);
    },
    [showToast]
  );

  const handleBuyBusiness = useCallback(
    (businessId: CityBusinessId) => {
      const res = buyCityBusiness(stateRef.current, businessId);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleUpgradeBusiness = useCallback(
    (businessId: CityBusinessId) => {
      const res = upgradeCityBusiness(stateRef.current, businessId);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleBuyCityUpgrade = useCallback(
    (upgradeId: CityUpgradeId) => {
      const res = buyCityDistrictUpgrade(stateRef.current, upgradeId);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleUpgradeBuilding = useCallback(
    (buildingId: string) => {
      const res = upgradeBuildingExterior(stateRef.current, buildingId);
      if (res.ok) {
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleEnterVenueFromModal = useCallback(
    (venueId: string) => {
      const res = enterVenue(stateRef.current, venueId);
      if (res.ok) {
        setBuildingModalTarget(null);
        setPhoneOpen(false);
        setMapOpen(false);
        ps1Audio.playDoor();
        setGameState(res.state);
        engineRef.current?.teleportPlayer('venue', res.state.venuePos.x, res.state.venuePos.z, 0);
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleFulfillDoctorHashContract = useCallback(
    (contractId: string) => {
      const res = fulfillDoctorHashContract(stateRef.current, contractId);
      if (res.ok) {
        stateRef.current = res.state;
        setGameState(res.state);
        ps1Audio.playLtcConfirm();
      } else {
        ps1Audio.playError();
      }
      showToast(res.message);
    },
    [showToast]
  );

  const handleRefreshDoctorHashContracts = useCallback(() => {
    setGameState((prev) => refreshDoctorHashContracts(prev));
    ps1Audio.playClick();
    showToast('Refreshed Mercy Clinic patient supply requests.');
  }, [showToast]);

  const handleUpgradeTashaMining = useCallback(() => {
    const res = upgradeTashaMiningRig(stateRef.current);
    if (res.ok) {
      stateRef.current = res.state;
      setGameState(res.state);
      ps1Audio.playLtcConfirm();
    } else {
      ps1Audio.playError();
    }
    showToast(res.message);
  }, [showToast]);

  // Processing actions
  const handleHangWetBud = () => {
    const prev = stateRef.current;
    if (prev.inventory.wetBudGrams < 1) return;
    const grams = prev.inventory.wetBudGrams;
    const strainId = prev.inventory.wetBudStrainId || prev.selectedSeed;

    setGameState((cur) => hangWetBudInActiveSite(cur));
    ps1Audio.playProcess();
    showToast(`Hung ${grams.toFixed(1)}g ${STRAINS[strainId].name} on the drying rack.`);
  };

  const handleTrimBatch = (batchId: string) => {
    setGameState((prev) => trimBatchInActiveSite(prev, batchId));
    ps1Audio.playHarvest();
    showToast('Trimmed batch into Dried Flower + Sugar Trim.');
  };

  const handleTrimAllBatches = () => {
    const ready = stateRef.current.processingBatches.filter((b) => b.stage === 'ready_to_trim');
    if (ready.length === 0) return;
    setGameState((prev) => trimAllBatchesInActiveSite(prev));
    ps1Audio.playHarvest();
    showToast(`Trimmed ${ready.length} ready batches into Dried Flower + Sugar Trim.`);
  };

  const handleCureFlower = (requestedGrams = 10) => {
    const curFlower = stateRef.current.inventory.driedFlowerGrams;
    const cureAmt = Math.min(curFlower, +requestedGrams.toFixed(1));
    if (!stateRef.current.upgrades.curingJars || cureAmt < 1) return;
    setGameState((prev) => {
      if (!prev.upgrades.curingJars || prev.inventory.driedFlowerGrams < cureAmt) return prev;
      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          driedFlowerGrams: +(prev.inventory.driedFlowerGrams - cureAmt).toFixed(1),
          curedFlowerGrams: +(prev.inventory.curedFlowerGrams + cureAmt).toFixed(1),
        },
      };
    });
    ps1Audio.playProcess();
    showToast(`Cured ${cureAmt.toFixed(1)}g into Top-Shelf Jars (+55% value).`);
  };

  const handlePressOil = (requestedTrim = 10) => {
    const curTrim = stateRef.current.inventory.trimGrams;
    const pressAmt = Math.min(curTrim, +requestedTrim.toFixed(1));
    if (!stateRef.current.upgrades.rosinPress || pressAmt < 1) return;
    const oilYield = +(pressAmt * 0.45).toFixed(1);
    setGameState((prev) => {
      if (!prev.upgrades.rosinPress || prev.inventory.trimGrams < pressAmt) return prev;
      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          trimGrams: +(prev.inventory.trimGrams - pressAmt).toFixed(1),
          oilGrams: +(prev.inventory.oilGrams + oilYield).toFixed(1),
        },
      };
    });
    ps1Audio.playProcess();
    showToast(`Pressed ${pressAmt.toFixed(1)}g Trim into ${oilYield.toFixed(1)}g high-margin Rosin Oil.`);
  };

  const handleBakeEdibles = (batches = 1) => {
    const batchCount = Math.max(1, Math.floor(batches));
    const trimNeeded = batchCount * 8;
    const ediblesOut = batchCount * 5;
    if (!stateRef.current.upgrades.infusionKitchen || stateRef.current.inventory.trimGrams < trimNeeded) {
      return;
    }
    setGameState((prev) => {
      if (!prev.upgrades.infusionKitchen || prev.inventory.trimGrams < trimNeeded) return prev;
      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          trimGrams: +(prev.inventory.trimGrams - trimNeeded).toFixed(1),
          ediblesUnits: prev.inventory.ediblesUnits + ediblesOut,
        },
      };
    });
    ps1Audio.playProcess();
    showToast(`Infused ${trimNeeded}g Trim into ${ediblesOut} Artisanal Edibles.`);
  };

  // Manual Save / Reload (Local + optional Firestore Cloud Sync)
  const handleCreateSave = async (name: string) => {
    const slot = createManualSave(name, stateRef.current);
    setLocalSlots(listSaveSlots());
    ps1Audio.playSave();

    if (user) {
      setCloudSyncing(true);
      try {
        await saveCloudSlot(user.uid, slot);
        setCloudSlots((prev) => [slot, ...prev.filter((s) => s.id !== slot.id)]);
        showToast(`Saved "${slot.name}" locally & to Cloud.`);
      } catch (err) {
        console.error('Cloud save error:', err);
        showToast(`Saved "${slot.name}" locally (cloud sync failed).`);
      } finally {
        setCloudSyncing(false);
      }
    } else {
      showToast(`Saved checkpoint "${slot.name}" manually.`);
    }
  };

  const handleOverwriteSave = async (slotId: string) => {
    let updated = overwriteManualSave(slotId, stateRef.current);
    if (!updated) {
      const target = saveSlots.find((s) => s.id === slotId);
      if (!target) return;
      const snapshot: GameState = JSON.parse(
        JSON.stringify({
          ...stateRef.current,
          lastSavedLabel: target.name,
        })
      );
      updated = upsertManualSave({
        ...target,
        savedAt: new Date().toISOString(),
        day: snapshot.day,
        facilityTier: snapshot.facilityTier,
        balanceLTC: snapshot.balanceLTC,
        heat: snapshot.heat,
        state: snapshot,
      });
    }
    setLocalSlots(listSaveSlots());
    ps1Audio.playSave();

    if (user && updated) {
      setCloudSyncing(true);
      try {
        await saveCloudSlot(user.uid, updated);
        setCloudSlots((prev) => [updated!, ...prev.filter((s) => s.id !== updated!.id)]);
        showToast(`Overwrote save "${updated.name}" (Cloud + Local).`);
      } catch (err) {
        console.error('Cloud overwrite error:', err);
        showToast(`Overwrote save "${updated.name}" locally.`);
      } finally {
        setCloudSyncing(false);
      }
    } else if (updated) {
      showToast(`Overwrote save "${updated.name}".`);
    }
  };

  const handleLoadSave = (slot: SaveSlot) => {
    const raw: GameState = JSON.parse(JSON.stringify(slot.state));
    const loaded = hydrateGameState(raw);
    loaded.paused = false;
    loaded.raid = { active: false, reason: '', bribeCostLTC: 0, heatAtRaid: 0 };
    loaded.isArrested = false;
    loaded.arrestReason = '';
    prevDanteNotifiedRef.current = Boolean(loaded.story?.danteNotified);
    setGameState(loaded);
    const pos =
      loaded.activeZone === 'city'
        ? loaded.cityPos
        : loaded.activeZone === 'venue'
        ? loaded.venuePos
        : loaded.interiorPos;
    engineRef.current?.setTitleOrbit(false);
    engineRef.current?.updatePlayerAppearance(loaded.appearance, loaded.equippedWeaponId);
    engineRef.current?.clearHitmen();
    engineRef.current?.teleportPlayer(
      loaded.activeZone,
      pos.x,
      pos.z,
      undefined,
      loaded.activeZone === 'city' ? loaded.cityY : undefined
    );
    engineRef.current?.clearInputs();
    setScreen('playing');
    setPauseOpen(false);
    setPhoneOpen(false);
    setPcOpen(false);
    setProcessingOpen(false);
    setMapOpen(false);
    setBagOpen(false);
    setArmsDealerOpen(false);
    setDoctorHashOpen(false);
    setTashaMiningOpen(false);
    setBribeCopTargetId(null);
    setBuildingModalTarget(null);
    setDanteMeetupOpen(false);
    setDanteBannerOpen(false);
    setWaypoint(null);
    ps1Audio.playSave();
    showToast(`Loaded checkpoint "${slot.name}" (Day ${loaded.day}).`);
  };

  const handleDeleteSave = async (slotId: string) => {
    setLocalSlots(deleteSaveSlot(slotId));
    ps1Audio.playClick();
    if (user) {
      setCloudSlots((prev) => prev.filter((s) => s.id !== slotId));
      deleteCloudSlot(user.uid, slotId).catch((err) =>
        console.error('Cloud delete error:', err)
      );
    }
  };

  const handleImportSave = async (jsonText: string) => {
    const slot = parseImportedSave(jsonText);
    if (slot) {
      setLocalSlots(listSaveSlots());
      ps1Audio.playSave();
      if (user) {
        saveCloudSlot(user.uid, slot)
          .then(() => setCloudSlots((prev) => [slot, ...prev.filter((s) => s.id !== slot.id)]))
          .catch((err) => console.error('Cloud import sync error:', err));
      }
      showToast(`Imported checkpoint "${slot.name}".`);
    } else {
      ps1Audio.playError();
      showToast('Invalid save JSON file.');
    }
  };

  // Raid & Bribe
  const handlePayBribe = (durationDays: BribeDurationDays = 1) => {
    const res = payRaidBribe(stateRef.current, durationDays);
    if (!res.ok) {
      ps1Audio.playError();
      showToast(res.message);
      return;
    }
    setGameState(res.state);
    engineRef.current?.resetSuspicionAfterBribe(16);
    engineRef.current?.clearInputs();
    ps1Audio.playLtcConfirm();
    showToast(res.message);
  };

  const handleSurrender = () => {
    ps1Audio.playError();
    setGameState((prev) => ({
      ...prev,
      paused: true,
      raid: { ...prev.raid, active: false },
      isArrested: true,
      arrestReason: prev.raid.reason || 'Unable to settle precinct bribe in Litecoin.',
    }));
  };

  const cleanupIntroAudio = useCallback(() => {
    if (introAbortRef.current) {
      introAbortRef.current.abort();
      introAbortRef.current = null;
    }
    const session = introSessionRef.current;
    if (session) {
      session.aborted = true;
      if (session.pauseTimeoutId !== null) {
        window.clearTimeout(session.pauseTimeoutId);
        session.pauseTimeoutId = null;
      }
      if (session.currentSource) {
        try {
          session.currentSource.onended = null;
          session.currentSource.stop();
          session.currentSource.disconnect();
        } catch {
          // Ignore already stopped source node
        }
        session.currentSource = null;
      }
      introSessionRef.current = null;
    }
    setIntroVoiceReady(false);
  }, []);

  const finishIntroToMaple = useCallback(() => {
    cleanupIntroAudio();
    const cur = stateRef.current;
    const spawnPos =
      cur.activeZone === 'interior'
        ? cur.interiorPos
        : cur.activeZone === 'venue'
        ? cur.venuePos
        : cur.cityPos;

    engineRef.current?.setIntroFlyover(false);
    engineRef.current?.setTitleOrbit(false);
    engineRef.current?.updatePlayerAppearance(cur.appearance, cur.equippedWeaponId);
    engineRef.current?.clearHitmen();
    engineRef.current?.teleportPlayer(
      cur.activeZone,
      spawnPos.x,
      spawnPos.z,
      0,
      cur.activeZone === 'city' ? cur.cityY ?? 0.09 : undefined
    );
    engineRef.current?.clearInputs();
    setScreen('playing');
    showToast('Welcome to 208 Maple Rowhouse. Plant your 2 starter pots or press [Q] to draw.');
  }, [cleanupIntroAudio, showToast]);

  useEffect(() => {
    const ctx = introAudioCtxRef.current;
    const gain = introGainRef.current;
    if (ctx && gain && ctx.state !== 'closed') {
      gain.gain.setTargetAtTime(settings.muted ? 0 : 1, ctx.currentTime, 0.02);
    }
  }, [settings.muted]);

  const loadIntroSessionPrefetch = useCallback(() => {
    const cache = introPrefetchRef.current;
    if (cache.ready) return Promise.resolve(cache.ready);
    if (cache.promise) return cache.promise;

    const req = fetch('/api/tts/intro-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as {
          audioBase64?: string;
          durationSec?: number;
          beatWindows?: { startSec: number; endSec: number }[];
        };
        if (!data?.audioBase64) return null;
        const binStr = window.atob(data.audioBase64);
        const ab = new ArrayBuffer(binStr.length);
        const audioBytes = new Uint8Array(ab);
        for (let j = 0; j < binStr.length; j++) {
          audioBytes[j] = binStr.charCodeAt(j);
        }
        const entry = {
          durationSec: data.durationSec || STORY_FLYOVER_DURATION_SEC,
          beatWindows: data.beatWindows,
          audioBytes,
        };
        cache.ready = entry;
        return entry;
      })
      .catch(() => null)
      .finally(() => {
        cache.promise = null;
      });

    cache.promise = req;
    return req;
  }, []);

  useEffect(() => {
    if (screen === 'title') {
      void loadIntroSessionPrefetch();
    }
  }, [screen, loadIntroSessionPrefetch]);

  useEffect(() => {
    if (screen !== 'intro') return;
    const interval = window.setInterval(() => {
      const session = introSessionRef.current;
      if (!session || session.aborted) return;

      setIntroTotalSec(session.totalDurationSec);

      if (session.mode === 'loading') {
        const waitSec = (performance.now() - session.startedAtMs) / 1000;
        setIntroBeatIndex(0);
        setIntroElapsedSec(0);
        engineRef.current?.setIntroFlyoverProgress(0);
        if (waitSec > 16) {
          session.mode = 'silent';
          session.startedAtMs = performance.now();
        }
        return;
      }

      if (session.mode === 'voice') {
        const ctx = introAudioCtxRef.current;
        const wallElapsed = Math.max(0, (performance.now() - session.startedAtMs) / 1000);
        if (ctx && ctx.state === 'suspended' && wallElapsed >= session.totalDurationSec + 0.4) {
          finishIntroToMaple();
          return;
        }
        const t =
          ctx && ctx.state === 'running'
            ? Math.min(session.totalDurationSec, Math.max(0, ctx.currentTime - session.startedAtCtxTime))
            : Math.min(session.totalDurationSec, wallElapsed);

        let idx = session.beatWindows.findIndex((w) => t >= w.startSec && t < w.endSec);
        if (idx < 0) idx = STORY_FLYOVER_BEATS.length - 1;
        const win = session.beatWindows[idx] || { startSec: 0, endSec: session.totalDurationSec };
        const frac = Math.min(1, Math.max(0, (t - win.startSec) / Math.max(0.1, win.endSec - win.startSec)));

        if (session.beatIndex !== idx) {
          session.beatIndex = idx;
        }
        setIntroBeatIndex(idx);
        setIntroElapsedSec(t);
        engineRef.current?.setIntroFlyoverProgress(
          (idx + frac) / STORY_FLYOVER_BEATS.length
        );
        return;
      }

      // Silent fallback mode (when voice TTS is unavailable)
      const t = Math.max(0, (performance.now() - session.startedAtMs) / 1000);
      if (t >= session.totalDurationSec) {
        finishIntroToMaple();
        return;
      }
      let idx = session.beatWindows.findIndex((w) => t >= w.startSec && t < w.endSec);
      if (idx < 0) idx = STORY_FLYOVER_BEATS.length - 1;
      const win = session.beatWindows[idx] || { startSec: 0, endSec: session.totalDurationSec };
      const frac = Math.min(1, Math.max(0, (t - win.startSec) / Math.max(0.1, win.endSec - win.startSec)));
      session.beatIndex = idx;
      setIntroBeatIndex(idx);
      setIntroElapsedSec(t);
      engineRef.current?.setIntroFlyoverProgress((idx + frac) / STORY_FLYOVER_BEATS.length);
    }, 60);
    return () => window.clearInterval(interval);
  }, [screen, finishIntroToMaple]);

  useEffect(() => {
    return () => {
      cleanupIntroAudio();
    };
  }, [cleanupIntroAudio]);

  const handleNewGame = () => {
    cleanupIntroAudio();
    const baseFresh = createInitialGameState();
    const fresh: GameState = {
      ...baseFresh,
      story: {
        ...baseFresh.story,
        introSeen: true,
      },
    };
    ps1Audio.playClick();
    prevDanteNotifiedRef.current = Boolean(fresh.story?.danteNotified);
    stateRef.current = fresh;
    setGameState(fresh);
    setIntroBeatIndex(0);
    setIntroElapsedSec(0);
    setIntroTotalSec(STORY_FLYOVER_DURATION_SEC);
    setPauseOpen(false);
    setPhoneOpen(false);
    setPcOpen(false);
    setProcessingOpen(false);
    setMapOpen(false);
    setBagOpen(false);
    setArmsDealerOpen(false);
    setDoctorHashOpen(false);
    setTashaMiningOpen(false);
    setBribeCopTargetId(null);
    setBuildingModalTarget(null);
    setDanteMeetupOpen(false);
    setDanteBannerOpen(false);
    setWaypoint(null);

    // Unlock Web Audio synchronously inside the user click gesture so async TTS never loses autoplay permission
    let ctx = introAudioCtxRef.current;
    if (!ctx || ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      introAudioCtxRef.current = ctx;
      const gain = ctx.createGain();
      gain.gain.value = settings.muted ? 0 : 1;
      gain.connect(ctx.destination);
      introGainRef.current = gain;
    }
    if (introGainRef.current) {
      introGainRef.current.gain.setValueAtTime(settings.muted ? 0 : 1, ctx.currentTime);
    }
    void ctx.resume().catch(() => {});

    const controller = new AbortController();
    introAbortRef.current = controller;
    const defaultWindows = STORY_FLYOVER_BEATS.map((b) => ({
      startSec: b.startSec,
      endSec: b.endSec,
    }));
    const session: NonNullable<typeof introSessionRef.current> = {
      aborted: false,
      mode: 'loading',
      beatIndex: 0,
      beatWindows: defaultWindows,
      totalDurationSec: STORY_FLYOVER_DURATION_SEC,
      startedAtMs: performance.now(),
      startedAtCtxTime: 0,
      currentSource: null,
      pauseTimeoutId: null,
    };
    introSessionRef.current = session;

    engineRef.current?.setTitleOrbit(false);
    engineRef.current?.updatePlayerAppearance(fresh.appearance, fresh.equippedWeaponId);
    engineRef.current?.clearHitmen();
    engineRef.current?.setIntroFlyoverDuration(STORY_FLYOVER_DURATION_SEC);
    engineRef.current?.setIntroFlyover(true);
    engineRef.current?.setIntroFlyoverProgress(0);
    setScreen('intro');

    // Use prefetched unified intro narration (or join the in-flight prefetch) for instant playback
    void loadIntroSessionPrefetch()
      .then(async (data) => {
        if (session.aborted || controller.signal.aborted || !data?.audioBytes) {
          if (!session.aborted && !controller.signal.aborted) {
            session.mode = 'silent';
            session.startedAtMs = performance.now();
          }
          return;
        }

        const decoded = await ctx.decodeAudioData(data.audioBytes.buffer.slice(0));
        if (session.aborted || controller.signal.aborted) return;

        const actualDur = decoded.duration || data.durationSec || STORY_FLYOVER_DURATION_SEC;
        const scale = data.durationSec && data.durationSec > 0 ? actualDur / data.durationSec : 1;
        const syncedWindows =
          Array.isArray(data.beatWindows) && data.beatWindows.length === STORY_FLYOVER_BEATS.length
            ? data.beatWindows.map((w, idx) => ({
                startSec: idx === 0 ? 0 : w.startSec * scale,
                endSec:
                  idx === STORY_FLYOVER_BEATS.length - 1 ? actualDur : w.endSec * scale,
              }))
            : STORY_FLYOVER_BEATS.map((_, idx) => ({
                startSec: (idx / STORY_FLYOVER_BEATS.length) * actualDur,
                endSec: ((idx + 1) / STORY_FLYOVER_BEATS.length) * actualDur,
              }));

        const gain = introGainRef.current;
        if (!gain || ctx.state === 'closed') {
          session.mode = 'silent';
          session.startedAtMs = performance.now();
          return;
        }
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.connect(gain);
        session.currentSource = source;
        session.beatWindows = syncedWindows;
        session.totalDurationSec = actualDur;
        session.mode = 'voice';
        session.beatIndex = 0;
        session.startedAtCtxTime = ctx.currentTime;
        session.startedAtMs = performance.now();
        setIntroBeatIndex(0);
        setIntroTotalSec(actualDur);
        setIntroVoiceReady(true);

        source.onended = () => {
          if (session.currentSource === source) {
            session.currentSource = null;
          }
          if (session.aborted || introSessionRef.current !== session) return;
          session.pauseTimeoutId = window.setTimeout(() => {
            session.pauseTimeoutId = null;
            if (session.aborted || introSessionRef.current !== session) return;
            finishIntroToMaple();
          }, 380);
        };

        source.start(0);
      })
      .catch(() => {
        if (session.aborted || controller.signal.aborted) return;
        session.mode = 'silent';
        session.startedAtMs = performance.now();
      });
  };

  const activeObjective = useMemo(() => getActiveObjective(gameState), [gameState]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative w-full h-full overflow-hidden bg-[#0b0e14]">
        {/* Playable 3D GTA-Style City & Interior World */}
        <div ref={canvasMountRef} className="w-full h-full touch-game-surface" />

        {webglLost && (
          <div className="fixed inset-0 z-50 bg-[#0b0e14] flex items-center justify-center p-6 text-center">
            <div className="max-w-sm space-y-2">
              <h2 className="text-base font-display font-bold text-slate-100">
                3D Viewport Suspended
              </h2>
              <p className="text-xs text-slate-400">
                WebGL rendering context paused. Reload the page or restore from a manual save.
              </p>
            </div>
          </div>
        )}

        {screen === 'title' && (
          <TitleScreen
            saveSlots={saveSlots}
            dummyState={gameState}
            appearance={gameState.appearance}
            onUpdateAppearance={handleUpdateAppearance}
            settings={settings}
            user={user}
            cloudSyncing={cloudSyncing}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={handleResetSettings}
            onNewGame={handleNewGame}
            onLoadSave={handleLoadSave}
            onDeleteSave={handleDeleteSave}
            onExportSave={exportSaveToJson}
            onImportSave={handleImportSave}
          />
        )}

        {screen === 'intro' && (
          <IntroFlyoverOverlay
            beatIndex={introBeatIndex}
            elapsedSec={introElapsedSec}
            totalSec={introTotalSec}
            muted={settings.muted}
            hasVoiceAudio={introVoiceReady}
            onToggleMute={handleToggleMute}
            onSkip={() => {
              ps1Audio.playClick();
              finishIntroToMaple();
            }}
          />
        )}

        {screen === 'playing' && (
          <>
            {/* GTA Street Radar */}
            <StreetRadar
              state={gameState}
              radar={radar}
              waypoint={waypoint}
              compact={isMobileMode}
              onOpenMap={() => {
                ps1Audio.playClick();
                setPhoneOpen(false);
                setMapOpen((m) => !m);
              }}
            />

            {/* HUD, Hover/Proximity Prompt, Lofi Radio & Bottom Dock */}
            <DockHUD
              state={gameState}
              nearbyPrompt={nearbyPrompt}
              activeObjective={activeObjective}
              showObjectives={settings.showObjectives}
              cameraMode={settings.cameraMode}
              onToggleCameraMode={handleToggleCameraMode}
              onToggleTasksCollapsed={() =>
                setGameState((prev) => toggleDistrictTasksCollapsed(prev))
              }
              onPinTaskWaypoint={(wp) => {
                setWaypoint(wp);
                ps1Audio.playClick();
                showToast(`GPS Pin set: ${wp.label}`);
              }}
              onTriggerPrompt={() => engineRef.current?.triggerCurrentPrompt()}
              onSelectTool={handleSelectTool}
              onSelectSeed={handleSelectSeed}
              onCycleSeed={handleCycleSeed}
              onToggleSpeed={handleToggleSpeed}
              onOpenPhone={() => {
                ps1Audio.playClick();
                setMapOpen(false);
                setBagOpen(false);
                setPhoneOpen((o) => !o);
              }}
              onOpenMap={() => {
                ps1Audio.playClick();
                setPhoneOpen(false);
                setBagOpen(false);
                setMapOpen((m) => !m);
              }}
              onOpenBag={() => {
                ps1Audio.playClick();
                setPhoneOpen(false);
                setMapOpen(false);
                setBagOpen((b) => !b);
              }}
              onQuickSave={() => {
                ps1Audio.playClick();
                setMapOpen(false);
                setBagOpen(false);
                setPhoneApp('saves');
                setPhoneOpen(true);
              }}
              onOpenPause={() => {
                ps1Audio.playClick();
                setPauseOpen(true);
              }}
              muted={settings.muted}
              onToggleMute={handleToggleMute}
              lofiEnabled={settings.lofiEnabled}
              lofiPlaying={lofiPlaying}
              lofiTrackIndex={settings.lofiTrackIndex}
              lofiAutoMix={settings.radioAutoMix}
              onToggleLofiAutoMix={handleToggleRadioAutoMix}
              onToggleLofi={handleToggleLofi}
              onPrevLofi={handlePrevLofi}
              onNextLofi={handleNextLofi}
              hudCollapsed={hudCollapsed}
              onToggleHud={() => setHudCollapsed((c) => !c)}
              toastMessage={toastMessage}
              pointerLocked={pointerLocked}
              onVirtualMove={(vx, vz) => engineRef.current?.setVirtualInput(vx, vz)}
              onTouchSprintChange={(sprinting) => engineRef.current?.setTouchSprint(sprinting)}
              onFireWeapon={handleFireWeapon}
              onCycleWeapon={handleCycleWeapon}
              onJump={() => engineRef.current?.triggerJump()}
              mobileAimActive={mobileAimActive}
              onToggleMobileAim={() => {
                ps1Audio.playClick();
                setMobileAimActive((a) => !a);
              }}
              interiorLayoutMode={interiorLayoutMode}
              layoutItems={layoutItems}
              selectedLayoutItem={selectedLayoutItem}
              selectedLayoutRot={selectedLayoutRot}
              onToggleLayoutMode={() => {
                ps1Audio.playClick();
                setHudCollapsed(false);
                setInteriorLayoutMode((m) => !m);
              }}
              onSelectLayoutItem={(itemId) => {
                ps1Audio.playClick();
                engineRef.current?.selectInteriorLayoutItem(itemId);
              }}
              onRotateLayoutItem={() => {
                engineRef.current?.rotateSelectedInteriorItem();
              }}
              onNudgeLayoutItem={(dx, dz) => {
                engineRef.current?.nudgeSelectedInteriorItem(dx, dz);
              }}
              onResetLayout={() => {
                ps1Audio.playClick();
                setGameState((prev) => resetActiveSiteInteriorLayout(prev));
                showToast('Reset room layout to default floorplan.');
              }}
              isMobileMode={isMobileMode}
            />

            {(gameState.playerHP ?? 100) <= 35 && (
              <div
                aria-hidden="true"
                className="fixed inset-0 pointer-events-none z-10 shadow-[inset_0_0_95px_rgba(225,29,72,0.45)]"
              />
            )}
          </>
        )}

      {/* Slide-Over Smartphone OS */}
      <PhoneOS
        open={phoneOpen}
        activeApp={phoneApp}
        onSelectApp={(a) => {
          ps1Audio.playClick();
          setPhoneApp(a);
        }}
        onClose={() => setPhoneOpen(false)}
        state={gameState}
        slots={saveSlots}
        user={user}
        cloudSyncing={cloudSyncing}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSendP2P={handleSendP2P}
        onGenerateAddress={handleGenerateAddress}
        onBuySupply={handleBuySupply}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
        onBuyWeaponAmmo={handleBuyWeaponAmmo}
        onBuyMedkit={handleBuyMedkit}
        onSellDirect={handleSellDirect}
        initialDistributorId={commsDistId}
        initialCommsTab={commsTab}
        initialBusinessId={selectedBusinessId}
        onHireEmployee={handleHireEmployee}
        onSwitchSite={handleSwitchSite}
        onToggleAutoRestock={handleToggleAutoRestock}
        onOpenBag={() => {
          ps1Audio.playClick();
          setPhoneOpen(false);
          setBagOpen(true);
        }}
        onRentTier={handleRentTier}
        onBuyBusiness={handleBuyBusiness}
        onUpgradeBusiness={handleUpgradeBusiness}
        onBuyCityUpgrade={handleBuyCityUpgrade}
        onPayPoliceRetainer={handlePayPoliceRetainer}
        onFulfillDoctorHashContract={handleFulfillDoctorHashContract}
        onRefreshDoctorHashContracts={handleRefreshDoctorHashContracts}
        onUpgradeTashaMining={handleUpgradeTashaMining}
        onCreateSave={handleCreateSave}
        onOverwriteSave={handleOverwriteSave}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
        onExportSave={exportSaveToJson}
        onImportSave={handleImportSave}
        onPinWaypoint={handlePinWaypointFromOS}
      />

      {/* Fullscreen Desk PC OS */}
      <ComputerOS
        open={pcOpen}
        onClose={() => setPcOpen(false)}
        state={gameState}
        slots={saveSlots}
        user={user}
        cloudSyncing={cloudSyncing}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSendP2P={handleSendP2P}
        onGenerateAddress={handleGenerateAddress}
        onBuySupply={handleBuySupply}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
        onBuyWeaponAmmo={handleBuyWeaponAmmo}
        onBuyMedkit={handleBuyMedkit}
        onSellDirect={handleSellDirect}
        onHireEmployee={handleHireEmployee}
        onSwitchSite={handleSwitchSite}
        onToggleAutoRestock={handleToggleAutoRestock}
        onOpenBag={() => {
          ps1Audio.playClick();
          setPcOpen(false);
          setBagOpen(true);
        }}
        onRentTier={handleRentTier}
        onBuyBusiness={handleBuyBusiness}
        onUpgradeBusiness={handleUpgradeBusiness}
        onBuyCityUpgrade={handleBuyCityUpgrade}
        onPayPoliceRetainer={handlePayPoliceRetainer}
        onFulfillDoctorHashContract={handleFulfillDoctorHashContract}
        onRefreshDoctorHashContracts={handleRefreshDoctorHashContracts}
        onUpgradeTashaMining={handleUpgradeTashaMining}
        onCreateSave={handleCreateSave}
        onOverwriteSave={handleOverwriteSave}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
        onExportSave={exportSaveToJson}
        onImportSave={handleImportSave}
        onPinWaypoint={handlePinWaypointFromOS}
      />

      {/* Processing Bench Modal */}
      <ProcessingModal
        open={processingOpen}
        onClose={() => setProcessingOpen(false)}
        state={gameState}
        onHangWetBud={handleHangWetBud}
        onTrimBatch={handleTrimBatch}
        onTrimAll={handleTrimAllBatches}
        onCureFlower={handleCureFlower}
        onPressOil={handlePressOil}
        onBakeEdibles={handleBakeEdibles}
        onOpenBuyers={() => {
          ps1Audio.playClick();
          setProcessingOpen(false);
          setCommsDistId('dist_dante');
          setCommsTab('distributors');
          setPhoneApp('comms');
          setPhoneOpen(true);
        }}
      />

      {/* Tactical Backpack & Vault Overview Modal [B] */}
      <BagModal
        open={screen === 'playing' && bagOpen}
        onClose={() => setBagOpen(false)}
        state={gameState}
        onEquipWeapon={handleBuyOrEquipWeapon}
        onDropAmmo={handleDropAmmo}
      />

      {/* Street Patrol 1d / 3d / 7d Bribe Picker */}
      <StreetBribeModal
        copId={screen === 'playing' ? bribeCopTargetId : null}
        state={gameState}
        onClose={() => setBribeCopTargetId(null)}
        onConfirmBribe={handleBribeCop}
      />

      {/* Full-Screen DDS Tactical City Map [M] */}
      <CityMapModal
        open={screen === 'playing' && mapOpen}
        onClose={() => setMapOpen(false)}
        state={gameState}
        radar={radar}
        waypoint={waypoint}
        onSetWaypoint={(wp) => {
          setWaypoint(wp);
          ps1Audio.playClick();
          if (wp) showToast(`GPS Pin set: ${wp.label}`);
          else showToast('Cleared GPS Pin.');
        }}
        onOpenAlly={(ally) => {
          ps1Audio.playClick();
          if (ally === 'doctor_hash') setDoctorHashOpen(true);
          else setTashaMiningOpen(true);
        }}
      />

      {/* Curbside Property Lease / Upgrade / Renovation Modal */}
      <BuildingUpgradeModal
        target={screen === 'playing' ? buildingModalTarget : null}
        state={gameState}
        onClose={() => setBuildingModalTarget(null)}
        onBuyBusiness={handleBuyBusiness}
        onUpgradeBusiness={handleUpgradeBusiness}
        onBuyCityUpgrade={handleBuyCityUpgrade}
        onUpgradeBuilding={handleUpgradeBuilding}
        onRentProperty={handleRentPropertyFromModal}
        onEnterFacility={handleEnterFacilityFromModal}
        onOpenRentalsDirectory={() => {
          setPhoneApp('rentals');
          setPhoneOpen(true);
        }}
        onSetWaypoint={(wp) => {
          setWaypoint(wp);
          ps1Audio.playClick();
          showToast(`GPS Pin set: ${wp.label}`);
        }}
        onOpenCivicHub={(bizId) => {
          if (bizId) setSelectedBusinessId(bizId);
          setPhoneApp('civic');
          setPhoneOpen(true);
        }}
        onEnterVenue={handleEnterVenueFromModal}
      />

      {/* Dante First Harvest In-Person Meetup Modal (Outside Gun Shop) */}
      <DanteMeetupModal
        open={screen === 'playing' && danteMeetupOpen}
        state={gameState}
        onClose={() => setDanteMeetupOpen(false)}
        onCompleteMeetup={handleCompleteDanteMeetup}
        onSellDirect={handleSellDirect}
        onOpenPhoneComms={() => {
          ps1Audio.playClick();
          setDanteMeetupOpen(false);
          setCommsDistId('dist_dante');
          setCommsTab('distributors');
          setPhoneApp('comms');
          setPhoneOpen(true);
        }}
      />

      {/* Incoming Dante Phone Notification Banner */}
      {screen === 'playing' &&
        danteBannerOpen &&
        !phoneOpen &&
        !danteMeetupOpen &&
        !storyModalBlocking &&
        !gameState.raid.active &&
        !gameState.isArrested && (
          <div className="fixed top-14 right-3 sm:right-4 z-30 w-[320px] max-w-[calc(100vw-1.5rem)] rounded-xl border border-amber-500/70 bg-[#121722]/95 shadow-2xl p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-amber-950/80 border border-amber-600/60 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                    New Encrypted Text
                  </div>
                  <div className="text-xs font-bold text-slate-100 truncate">
                    Dante &quot;Corner&quot;
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDanteBannerOpen(false)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white shrink-0"
                aria-label="Dismiss Dante Notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Nice job finishing your first dried &amp; trimmed batch. Meet me beside Iron &amp; Brass Surplus (Gun Shop) in Old Foundry Row to unlock direct phone drops.
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const spot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === 'dist_dante');
                  if (spot) {
                    setWaypoint({
                      x: spot.x,
                      z: spot.z,
                      label: 'Dante (Gun Shop Alley)',
                      color: '#f59e0b',
                    });
                    ps1Audio.playClick();
                    showToast('GPS Pin set: Dante (Gun Shop Alley)');
                  }
                  setDanteBannerOpen(false);
                }}
                className="flex-1 min-h-[34px] px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Navigation className="w-3 h-3 shrink-0" />
                <span>Pin GPS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  ps1Audio.playClick();
                  setDanteBannerOpen(false);
                  setCommsDistId('dist_dante');
                  setCommsTab('distributors');
                  setPhoneApp('comms');
                  setPhoneOpen(true);
                }}
                className="flex-1 min-h-[34px] px-2.5 py-1 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Smartphone className="w-3 h-3 shrink-0" />
                <span>Open Phone</span>
              </button>
            </div>
          </div>
        )}

      {/* Old Foundry Alley Heavy Arms Dealer */}
      <ArmsDealerModal
        open={screen === 'playing' && armsDealerOpen}
        onClose={() => setArmsDealerOpen(false)}
        state={gameState}
        onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
        onBuyWeaponAmmo={handleBuyWeaponAmmo}
        onBuyMedkit={handleBuyMedkit}
      />

      {/* Doctor Hash — Mercy Clinic Compassionate Supply */}
      <DoctorHashModal
        open={screen === 'playing' && doctorHashOpen}
        onClose={() => setDoctorHashOpen(false)}
        state={gameState}
        onFulfillContract={handleFulfillDoctorHashContract}
        onRefreshContracts={handleRefreshDoctorHashContracts}
        onPinClinicGps={() => {
          ps1Audio.playClick();
          setDoctorHashOpen(false);
          setWaypoint({
            x: DOCTOR_HASH_SPOT.x,
            z: DOCTOR_HASH_SPOT.z,
            label: 'Mercy Clinic · Doctor Hash',
            color: '#34d399',
          });
          showToast('GPS Pin set: Mercy Clinic · Doctor Hash');
        }}
      />

      {/* Tasha — Oak & 4th Co-Op LTC Mining Rig */}
      <TashaMiningModal
        open={screen === 'playing' && tashaMiningOpen}
        onClose={() => setTashaMiningOpen(false)}
        state={gameState}
        onUpgradeMiningRig={handleUpgradeTashaMining}
        onPinRoofRigGps={() => {
          ps1Audio.playClick();
          setTashaMiningOpen(false);
          setWaypoint({
            x: TASHA_ROOF_RIG_SPOT.x,
            z: TASHA_ROOF_RIG_SPOT.z,
            label: 'Foundry Press Roof Rig',
            color: '#38bdf8',
          });
          showToast('GPS Pin set: Foundry Press Roof Rig');
        }}
        onPinKioskGps={() => {
          ps1Audio.playClick();
          setTashaMiningOpen(false);
          setWaypoint({
            x: TASHA_MINING_SPOT.x,
            z: TASHA_MINING_SPOT.z,
            label: 'Tasha Oak & 4th Co-Op',
            color: '#38bdf8',
          });
          showToast('GPS Pin set: Tasha Oak & 4th Co-Op');
        }}
      />

        {/* Esc Pause Menu */}
        <PauseModal
          open={screen === 'playing' && pauseOpen}
          onResume={() => {
            ps1Audio.playClick();
            setPauseOpen(false);
          }}
          onQuitToTitle={() => {
            ps1Audio.playClick();
            setPauseOpen(false);
            setPhoneOpen(false);
            setPcOpen(false);
            setProcessingOpen(false);
            setMapOpen(false);
            setBagOpen(false);
            setArmsDealerOpen(false);
            setDoctorHashOpen(false);
            setTashaMiningOpen(false);
            setBribeCopTargetId(null);
            setBuildingModalTarget(null);
            setDanteMeetupOpen(false);
            setDanteBannerOpen(false);
            setScreen('title');
          }}
          state={gameState}
          appearance={gameState.appearance}
          onUpdateAppearance={handleUpdateAppearance}
          slots={saveSlots}
          user={user}
          cloudSyncing={cloudSyncing}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSettings={handleResetSettings}
          onCreateSave={handleCreateSave}
          onOverwriteSave={handleOverwriteSave}
          onLoadSave={handleLoadSave}
          onDeleteSave={handleDeleteSave}
          onExportSave={exportSaveToJson}
          onImportSave={handleImportSave}
        />

        {/* Story Intro Briefing, Milestone Chapter Banner & Mercy Clinic Extraction */}
        <StoryModals
          open={screen === 'playing'}
          state={gameState}
          onDismissIntro={handleDismissIntro}
          onDismissChapter={handleDismissChapter}
          onOpenIntel={handleOpenStoryIntel}
          onDismissClinic={handleDismissClinic}
        />

        {/* Raid & Arrest Reload Gate */}
        <RaidModal
          state={gameState}
          slots={saveSlots}
          user={user}
          cloudSyncing={cloudSyncing}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          onPayBribe={handlePayBribe}
          onSurrender={handleSurrender}
          onLoadSave={handleLoadSave}
          onDeleteSave={handleDeleteSave}
          onExportSave={exportSaveToJson}
          onImportSave={handleImportSave}
          onNewGame={handleNewGame}
        />

        {/* Mobile Horizontal-Only Enforcement Overlay */}
        {requiresLandscapeRotation && (
          <div className="fixed inset-0 z-[100] bg-[#0b0e14]/98 backdrop-blur-md flex items-center justify-center p-6 text-center select-none">
            <div className="max-w-xs w-full rounded-2xl border border-emerald-500/40 bg-[#121722] p-6 shadow-2xl space-y-4">
              <div className="mx-auto w-16 h-16 rounded-2xl border border-emerald-500/40 bg-emerald-950/50 flex items-center justify-center relative">
                <Smartphone className="w-8 h-8 text-emerald-400 rotate-90 transition-transform" />
                <RotateCw className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5 animate-spin" />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-400">
                  Horizontal Play Only
                </div>
                <h2 className="text-lg font-display font-bold text-white">
                  Rotate Device to Landscape
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  VerdeChain mobile is built strictly for horizontal orientation. Turn your screen sideways to continue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void tryLockLandscape();
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Lock Landscape Fullscreen</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
