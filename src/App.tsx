import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Radio, CheckCircle2, Disc, AlertCircle, X, Eye } from 'lucide-react';
import {
  ActiveTab,
  AudioChannel,
  AudioMeterReading,
  MediaDeviceInfoSimple,
  RecordedClip,
  Scene,
  SceneSource,
  SceneTransform,
  SourceKind,
  StudioSettings,
  TransitionType,
} from './types/studio';
import {
  DEFAULT_AUDIO_CHANNELS,
  DEFAULT_AUDIO_FILTERS,
  DEFAULT_SCENES,
  DEFAULT_SETTINGS,
  loadStudioState,
  saveStudioState,
} from './utils/defaults';
import { StreamSyncAudioEngine } from './audio/AudioEngine';
import {
  MediaAssetCache,
  renderSceneToContext,
  renderTransitionFrame,
} from './utils/canvasRenderer';
import { formatDb, formatDuration } from './utils/audioMath';
import { ScenesSourcesPanel } from './components/ScenesSourcesPanel';
import { SceneViewport } from './components/SceneViewport';
import { AudioMixerPanel } from './components/AudioMixerPanel';
import { ControlsPanel } from './components/ControlsPanel';
import { RoutingView } from './components/RoutingView';
import { MeetZoomGuideView } from './components/MeetZoomGuideView';
import {
  AddSourceModal,
  AudioFiltersModal,
  SettingsModal,
  SourcePropsModal,
  VirtualCamPreviewModal,
} from './components/StudioModals';

function normalizeKeyLabel(key: string): string {
  const upper = key.toUpperCase();
  if (key === ' ') return 'SPACE';
  if (upper === 'CONTROL') return 'CTRL';
  if (upper === 'ESCAPE') return 'ESC';
  if (upper === 'BACKSPACE') return 'BKSP';
  if (upper === 'CAPSLOCK') return 'CAPS';
  if (upper === 'ARROWLEFT') return '←';
  if (upper === 'ARROWUP') return '↑';
  if (upper === 'ARROWDOWN') return '↓';
  if (upper === 'ARROWRIGHT') return '→';
  if (upper === 'ALTGRAPH') return 'ALT';
  if (upper.length === 1) return upper;
  return upper.slice(0, 6);
}

export default function App() {
  const initial = useMemo(() => loadStudioState(), []);
  const [scenes, setScenes] = useState<Scene[]>(initial.scenes);
  const [activeSceneId, setActiveSceneId] = useState<string>(initial.activeSceneId);
  const [previewSceneId, setPreviewSceneId] = useState<string>(initial.previewSceneId);
  const [audioChannels, setAudioChannels] = useState<AudioChannel[]>(initial.audioChannels);
  const [settings, setSettings] = useState<StudioSettings>(initial.settings);

  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);

  // Real runtime state
  const [connectedSourceIds, setConnectedSourceIds] = useState<Set<string>>(new Set());
  const [connectedChannelIds, setConnectedChannelIds] = useState<Set<string>>(new Set());
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfoSimple[]>([]);
  const [audioInputDevices, setAudioInputDevices] = useState<MediaDeviceInfoSimple[]>([]);
  const [audioOutputDevices, setAudioOutputDevices] = useState<MediaDeviceInfoSimple[]>([]);

  const [meterReadings, setMeterReadings] = useState<Record<string, AudioMeterReading>>({});
  const [masterMeter, setMasterMeter] = useState<AudioMeterReading>({
    leftDb: -60,
    rightDb: -60,
    peakDb: -60,
    clipping: false,
  });

  const [virtualCamActive, setVirtualCamActive] = useState(false);
  const [virtualCamStream, setVirtualCamStream] = useState<MediaStream | null>(null);
  const [virtualCamElapsedSec, setVirtualCamElapsedSec] = useState(0);

  const [recordingActive, setRecordingActive] = useState(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [recordedClips, setRecordedClips] = useState<RecordedClip[]>([]);
  const [measuredFps, setMeasuredFps] = useState(0);

  // Modals & toast
  const [showAddSource, setShowAddSource] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [editingFilterChannelId, setEditingFilterChannelId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showVirtualPreview, setShowVirtualPreview] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error' | 'success' } | null>(null);

  // Refs for real-time engine
  const audioEngineRef = useRef<StreamSyncAudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new StreamSyncAudioEngine();
  }
  const programCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaAssetsRef = useRef<MediaAssetCache>({
    videos: new Map(),
    images: new Map(),
  });
  const activeStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);

  // Keyboard overlay state (refs so RAF stays fast without re-renders)
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const recentKeysRef = useRef<string[]>([]);

  // Transition state refs
  const fromCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const toCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const transitionRef = useRef<{
    active: boolean;
    startedAt: number;
    durationMs: number;
    type: TransitionType;
    fromScene: Scene | null;
  }>({ active: false, startedAt: 0, durationMs: 250, type: 'fade', fromScene: null });

  // Latest state refs for RAF loop
  const scenesRef = useRef(scenes);
  const activeSceneIdRef = useRef(activeSceneId);
  const previewSceneIdRef = useRef(previewSceneId);
  const settingsRef = useRef(settings);
  const channelsRef = useRef(audioChannels);

  scenesRef.current = scenes;
  activeSceneIdRef.current = activeSceneId;
  previewSceneIdRef.current = previewSceneId;
  settingsRef.current = settings;
  channelsRef.current = audioChannels;

  const showNotice = useCallback((message: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist workspace to localStorage
  useEffect(() => {
    const id = setTimeout(() => {
      saveStudioState({
        scenes,
        activeSceneId,
        previewSceneId,
        audioChannels,
        settings,
      });
    }, 300);
    return () => clearTimeout(id);
  }, [scenes, activeSceneId, previewSceneId, audioChannels, settings]);

  // Sync audio parameters to real Web Audio graph
  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    audioChannels.forEach((ch) => engine.syncChannelParams(ch));
  }, [audioChannels]);

  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    engine.syncMasterVirtual(settings.masterVirtualGainDb, settings.masterVirtualMuted);
    void engine.setVirtualOutputDevice(settings.virtualAudioOutputDeviceId);
    void engine.setMonitorOutputDevice(settings.monitorOutputDeviceId);
  }, [
    settings.masterVirtualGainDb,
    settings.masterVirtualMuted,
    settings.virtualAudioOutputDeviceId,
    settings.monitorOutputDeviceId,
  ]);

  // Enumerate connected media devices
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const mapInfo = (d: MediaDeviceInfo): MediaDeviceInfoSimple => ({
        deviceId: d.deviceId,
        label: d.label,
        kind: d.kind,
      });
      setVideoDevices(list.filter((d) => d.kind === 'videoinput').map(mapInfo));
      setAudioInputDevices(list.filter((d) => d.kind === 'audioinput').map(mapInfo));
      setAudioOutputDevices(list.filter((d) => d.kind === 'audiooutput').map(mapInfo));
    } catch {
      // Ignore permission denial on initial load
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  // Keyboard listener for Virtual Keyboard source overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const label = normalizeKeyLabel(e.key);
      if (!pressedKeysRef.current.has(label)) {
        pressedKeysRef.current.add(label);
        recentKeysRef.current = [...recentKeysRef.current.slice(-11), label];
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const label = normalizeKeyLabel(e.key);
      pressedKeysRef.current.delete(label);
    };
    const onBlur = () => {
      pressedKeysRef.current.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Preload persisted data-URL images
  useEffect(() => {
    scenes.forEach((sc) => {
      sc.sources.forEach((src) => {
        if (src.kind === 'image' && src.imageUrl && !mediaAssetsRef.current.images.has(src.id)) {
          const img = new Image();
          img.src = src.imageUrl;
          mediaAssetsRef.current.images.set(src.id, img);
        }
      });
    });
  }, [scenes]);

  // Clean up hardware streams & audio engine on unmount
  useEffect(() => {
    return () => {
      activeStreamsRef.current.forEach((stream) => {
        stream.getTracks().forEach((t) => t.stop());
      });
      activeStreamsRef.current.clear();
      audioEngineRef.current?.dispose();
    };
  }, []);

  // Real-time Canvas Compositor loop
  useEffect(() => {
    if (!fromCanvasRef.current) fromCanvasRef.current = document.createElement('canvas');
    if (!toCanvasRef.current) toCanvasRef.current = document.createElement('canvas');

    let rafId = 0;
    let lastFrameTime = 0;
    let fpsFrames = 0;
    let fpsLastTick = performance.now();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);

      const s = settingsRef.current;
      const minInterval = 1000 / Math.max(15, s.fps);
      if (now - lastFrameTime < minInterval - 2) return;
      lastFrameTime = now;

      const w = s.resolutionWidth;
      const h = s.resolutionHeight;

      const pgmCanvas = programCanvasRef.current;
      const allScenes = scenesRef.current;
      const activeScene = allScenes.find((sc) => sc.id === activeSceneIdRef.current) ?? allScenes[0];
      const previewScene = allScenes.find((sc) => sc.id === previewSceneIdRef.current) ?? activeScene;

      if (pgmCanvas && activeScene) {
        if (pgmCanvas.width !== w || pgmCanvas.height !== h) {
          pgmCanvas.width = w;
          pgmCanvas.height = h;
        }
        const ctx = pgmCanvas.getContext('2d');
        if (ctx) {
          const tr = transitionRef.current;
          if (tr.active && tr.fromScene && fromCanvasRef.current && toCanvasRef.current) {
            const elapsed = now - tr.startedAt;
            const progress = tr.durationMs > 0 ? elapsed / tr.durationMs : 1;
            const fc = fromCanvasRef.current;
            const tc = toCanvasRef.current;
            if (fc.width !== w || fc.height !== h) {
              fc.width = w;
              fc.height = h;
            }
            if (tc.width !== w || tc.height !== h) {
              tc.width = w;
              tc.height = h;
            }
            const fCtx = fc.getContext('2d');
            const tCtx = tc.getContext('2d');
            if (fCtx && tCtx) {
              renderSceneToContext(fCtx, tr.fromScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current);
              renderSceneToContext(tCtx, activeScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current);
              renderTransitionFrame(ctx, fc, tc, progress, tr.type, w, h);
            }
            if (progress >= 1) {
              tr.active = false;
              tr.fromScene = null;
            }
          } else {
            renderSceneToContext(ctx, activeScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current);
          }
        }
      }

      if (s.studioMode && previewCanvasRef.current && previewScene) {
        const prvCanvas = previewCanvasRef.current;
        if (prvCanvas.width !== w || prvCanvas.height !== h) {
          prvCanvas.width = w;
          prvCanvas.height = h;
        }
        const pCtx = prvCanvas.getContext('2d');
        if (pCtx) {
          renderSceneToContext(pCtx, previewScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current);
        }
      }

      fpsFrames += 1;
      if (now - fpsLastTick >= 1000) {
        setMeasuredFps(fpsFrames);
        fpsFrames = 0;
        fpsLastTick = now;
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Poll real audio VU meters smoothly at ~16fps
  useEffect(() => {
    const id = setInterval(() => {
      const engine = audioEngineRef.current;
      if (!engine) return;
      const readings: Record<string, AudioMeterReading> = {};
      channelsRef.current.forEach((ch) => {
        readings[ch.id] = engine.readChannelMeter(ch.id);
      });
      setMeterReadings(readings);
      setMasterMeter(engine.readVirtualMasterMeter());
    }, 65);
    return () => clearInterval(id);
  }, []);

  // Timers for Virtual Cam & Recording
  useEffect(() => {
    if (!virtualCamActive && !recordingActive) return;
    const id = setInterval(() => {
      if (virtualCamActive) setVirtualCamElapsedSec((prev) => prev + 1);
      if (recordingActive) {
        setRecordingElapsedSec(Math.floor((Date.now() - recordStartTimeRef.current) / 1000));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [virtualCamActive, recordingActive]);

  // Derived active / preview scenes
  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) ?? scenes[0],
    [scenes, activeSceneId]
  );
  const previewScene = useMemo(
    () => scenes.find((s) => s.id === previewSceneId) ?? activeScene,
    [scenes, previewSceneId, activeScene]
  );
  const editableScene = settings.studioMode ? previewScene : activeScene;
  const selectedSource = useMemo(
    () => editableScene.sources.find((s) => s.id === selectedSourceId) ?? null,
    [editableScene, selectedSourceId]
  );
  const editingSource = useMemo(
    () => editableScene.sources.find((s) => s.id === editingSourceId) ?? null,
    [editableScene, editingSourceId]
  );
  const editingFilterChannel = useMemo(
    () => audioChannels.find((c) => c.id === editingFilterChannelId) ?? null,
    [audioChannels, editingFilterChannelId]
  );

  // Trigger smooth scene transition
  const triggerSceneTransition = useCallback(
    (nextSceneId: string, forceCut = false) => {
      if (nextSceneId === activeSceneIdRef.current) return;
      const fromScene = scenesRef.current.find((s) => s.id === activeSceneIdRef.current) ?? null;
      const s = settingsRef.current;
      transitionRef.current = {
        active: !forceCut && s.transitionType !== 'cut' && s.transitionDurationMs > 0,
        startedAt: performance.now(),
        durationMs: forceCut ? 0 : s.transitionDurationMs,
        type: forceCut ? 'cut' : s.transitionType,
        fromScene,
      };
      setActiveSceneId(nextSceneId);
    },
    []
  );

  // Scene CRUD
  const handleSelectScene = (sceneId: string) => {
    setSelectedSourceId(null);
    if (settings.studioMode) {
      setPreviewSceneId(sceneId);
    } else {
      triggerSceneTransition(sceneId);
    }
  };

  const handleAddScene = () => {
    const newScene: Scene = {
      id: `scene_${Date.now()}`,
      name: `Cena ${scenes.length + 1}`,
      sources: [
        {
          id: `src_bg_${Date.now()}`,
          name: 'Fundo de Estúdio',
          kind: 'color',
          visible: true,
          locked: true,
          transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
          colorConfig: { color: '#0d111a', gradientTo: '#162032' },
        },
      ],
    };
    setScenes((prev) => [...prev, newScene]);
    if (settings.studioMode) {
      setPreviewSceneId(newScene.id);
    } else {
      triggerSceneTransition(newScene.id);
    }
  };

  const handleDuplicateScene = () => {
    const base = editableScene;
    const copy: Scene = {
      id: `scene_${Date.now()}`,
      name: `${base.name} (cópia)`,
      sources: base.sources.map((src, i) => ({ ...src, id: `src_${Date.now()}_${i}` })),
    };
    setScenes((prev) => [...prev, copy]);
    if (settings.studioMode) setPreviewSceneId(copy.id);
    else triggerSceneTransition(copy.id);
  };

  const handleDeleteScene = () => {
    if (scenes.length <= 1) return;
    const targetId = editableScene.id;
    const remaining = scenes.filter((s) => s.id !== targetId);
    setScenes(remaining);
    if (activeSceneId === targetId) setActiveSceneId(remaining[0].id);
    if (previewSceneId === targetId) setPreviewSceneId(remaining[0].id);
    setSelectedSourceId(null);
  };

  const handleRenameScene = (sceneId: string, name: string) => {
    setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, name } : s)));
  };

  const handleMoveScene = (dir: -1 | 1) => {
    const targetId = editableScene.id;
    setScenes((prev) => {
      const idx = prev.findIndex((s) => s.id === targetId);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= prev.length) return prev;
      const arr = [...prev];
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      return arr;
    });
  };

  // Source CRUD
  const updateSource = useCallback(
    (sceneId: string, sourceId: string, patch: Partial<SceneSource>) => {
      setScenes((prev) =>
        prev.map((sc) =>
          sc.id !== sceneId
            ? sc
            : {
                ...sc,
                sources: sc.sources.map((src) =>
                  src.id === sourceId ? { ...src, ...patch } : src
                ),
              }
        )
      );
    },
    []
  );

  const handleUpdateSourceTransform = useCallback(
    (sceneId: string, sourceId: string, transform: SceneTransform) => {
      updateSource(sceneId, sourceId, { transform });
    },
    [updateSource]
  );

  const handleToggleSourceVisible = (sourceId: string) => {
    const src = editableScene.sources.find((s) => s.id === sourceId);
    if (src) updateSource(editableScene.id, sourceId, { visible: !src.visible });
  };

  const handleToggleSourceLock = (sourceId: string) => {
    const src = editableScene.sources.find((s) => s.id === sourceId);
    if (src) updateSource(editableScene.id, sourceId, { locked: !src.locked });
  };

  const handleMoveSource = (sourceId: string, dir: -1 | 1) => {
    setScenes((prev) =>
      prev.map((sc) => {
        if (sc.id !== editableScene.id) return sc;
        const idx = sc.sources.findIndex((s) => s.id === sourceId);
        const next = idx + dir;
        if (idx < 0 || next < 0 || next >= sc.sources.length) return sc;
        const arr = [...sc.sources];
        [arr[idx], arr[next]] = [arr[next], arr[idx]];
        return { ...sc, sources: arr };
      })
    );
  };

  const handleDeleteSource = (sourceId: string) => {
    const stream = activeStreamsRef.current.get(sourceId);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      activeStreamsRef.current.delete(sourceId);
    }
    mediaAssetsRef.current.videos.delete(sourceId);
    mediaAssetsRef.current.images.delete(sourceId);
    setConnectedSourceIds((prev) => {
      const next = new Set(prev);
      next.delete(sourceId);
      return next;
    });
    setScenes((prev) =>
      prev.map((sc) =>
        sc.id !== editableScene.id
          ? sc
          : { ...sc, sources: sc.sources.filter((s) => s.id !== sourceId) }
      )
    );
    if (selectedSourceId === sourceId) setSelectedSourceId(null);
  };

  const handleAddSource = (kind: SourceKind) => {
    const id = `src_${Date.now()}`;
    let newSource: SceneSource;

    const baseTransform: SceneTransform = {
      x: 0.15,
      y: 0.15,
      w: 0.45,
      h: 0.45,
      opacity: 1,
      flipX: false,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: '#334155',
    };

    switch (kind) {
      case 'webcam':
        newSource = {
          id,
          name: 'Câmera',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.72, y: 0.08, w: 0.24, h: 0.28, flipX: true, borderColor: '#3b82f6', borderWidth: 2 },
        };
        break;
      case 'screen':
        newSource = {
          id,
          name: 'Captura de Tela',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.04, y: 0.05, w: 0.92, h: 0.85 },
        };
        break;
      case 'microphone': {
        const chId = `ch_mic_${Date.now()}`;
        const newCh: AudioChannel = {
          id: chId,
          name: `Microfone ${audioChannels.filter((c) => c.kind === 'microphone').length + 1}`,
          kind: 'microphone',
          isGlobal: false,
          linkedSourceId: id,
          volumeDb: 0,
          muted: false,
          pan: 0,
          sendToVirtualCam: settings.autoRouteNewAudioToVirtual,
          sendToMonitor: false,
          sendToRecord: true,
          filters: { ...DEFAULT_AUDIO_FILTERS },
        };
        setAudioChannels((prev) => [...prev, newCh]);
        newSource = {
          id,
          name: newCh.name,
          kind,
          visible: true,
          locked: true,
          transform: { ...baseTransform, w: 0, h: 0 },
          audioChannelId: chId,
        };
        break;
      }
      case 'virtual_keyboard':
        newSource = {
          id,
          name: 'Teclado Virtual',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.08, y: 0.73, w: 0.84, h: 0.23 },
          keyboardConfig: { theme: 'dark', showKeyHistory: true, label: 'Atalhos ao vivo' },
        };
        break;
      case 'text':
        newSource = {
          id,
          name: 'Texto / Título',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.05, y: 0.8, w: 0.42, h: 0.13, borderWidth: 0 },
          textConfig: {
            text: 'Novo Título',
            subtitle: 'Descrição da aula ou tópico',
            fontSize: 26,
            textColor: '#f8fafc',
            bgColor: 'rgba(11, 13, 16, 0.82)',
            align: 'left',
          },
        };
        break;
      case 'image':
        newSource = {
          id,
          name: 'Imagem / Logo',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.05, y: 0.05, w: 0.22, h: 0.22, borderWidth: 0 },
        };
        break;
      case 'video':
        newSource = {
          id,
          name: 'Vídeo Local',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.1, y: 0.1, w: 0.6, h: 0.6 },
        };
        break;
      case 'color':
      default:
        newSource = {
          id,
          name: 'Fundo Colorido',
          kind: 'color',
          visible: true,
          locked: true,
          transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
          colorConfig: { color: '#0f172a', gradientTo: '#1e293b' },
        };
        break;
    }

    setScenes((prev) =>
      prev.map((sc) =>
        sc.id !== editableScene.id ? sc : { ...sc, sources: [...sc.sources, newSource] }
      )
    );
    setSelectedSourceId(newSource.id);
    setShowAddSource(false);
    setEditingSourceId(newSource.id);
  };

  // Real media capture handlers
  const bindCameraStream = useCallback(
    async (sourceId: string, deviceId?: string, label?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        showNotice('Seu navegador não suporta captura de câmera.', 'error');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        const old = activeStreamsRef.current.get(sourceId);
        old?.getTracks().forEach((t) => t.stop());
        activeStreamsRef.current.set(sourceId, stream);

        const videoEl = document.createElement('video');
        videoEl.srcObject = stream;
        videoEl.muted = true;
        videoEl.playsInline = true;
        await videoEl.play();
        mediaAssetsRef.current.videos.set(sourceId, videoEl);

        const trackLabel = stream.getVideoTracks()[0]?.label || label || 'Câmera ativa';
        setScenes((prev) =>
          prev.map((sc) => ({
            ...sc,
            sources: sc.sources.map((src) =>
              src.id === sourceId ? { ...src, deviceId, deviceLabel: trackLabel } : src
            ),
          }))
        );
        setConnectedSourceIds((prev) => new Set(prev).add(sourceId));
        void refreshDevices();
        showNotice(`Câmera conectada: ${trackLabel}`, 'success');
      } catch {
        showNotice('Permissão de câmera negada ou dispositivo indisponível.', 'error');
      }
    },
    [refreshDevices, showNotice]
  );

  const bindScreenStream = useCallback(
    async (sourceId: string) => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        showNotice('Seu navegador não suporta captura de tela.', 'error');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: settings.fps } },
          audio: true, // Capture desktop/tab audio automatically for the Virtual Audio Bus!
        });
        const old = activeStreamsRef.current.get(sourceId);
        old?.getTracks().forEach((t) => t.stop());
        activeStreamsRef.current.set(sourceId, stream);

        const videoEl = document.createElement('video');
        videoEl.srcObject = stream;
        videoEl.muted = true; // Audio is routed through Web Audio mixer to avoid doubling
        videoEl.playsInline = true;
        await videoEl.play();
        mediaAssetsRef.current.videos.set(sourceId, videoEl);

        setConnectedSourceIds((prev) => new Set(prev).add(sourceId));

        // If the user checked "Share audio", route directly into Desktop Audio channel!
        const desktopChannel = audioChannels.find((c) => c.kind === 'desktop_audio');
        if (desktopChannel && stream.getAudioTracks().length > 0) {
          audioEngineRef.current?.attachMediaStream(desktopChannel, stream);
          setConnectedChannelIds((prev) => new Set(prev).add(desktopChannel.id));
          setAudioChannels((prev) =>
            prev.map((c) =>
              c.id === desktopChannel.id
                ? { ...c, deviceLabel: 'Áudio da tela compartilhada', muted: false }
                : c
            )
          );
          showNotice('Tela e áudio do sistema conectados ao mixer A/V.', 'success');
        } else {
          showNotice('Tela conectada. Para incluir som da guia, marque "Compartilhar áudio".', 'info');
        }

        // Handle user clicking browser "Stop sharing" button
        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          mediaAssetsRef.current.videos.delete(sourceId);
          activeStreamsRef.current.delete(sourceId);
          setConnectedSourceIds((prev) => {
            const next = new Set(prev);
            next.delete(sourceId);
            return next;
          });
          if (desktopChannel) {
            audioEngineRef.current?.disconnectChannelSource(desktopChannel.id);
            setConnectedChannelIds((prev) => {
              const next = new Set(prev);
              next.delete(desktopChannel.id);
              return next;
            });
          }
        });
      } catch {
        showNotice('Compartilhamento de tela cancelado.', 'info');
      }
    },
    [audioChannels, settings.fps, showNotice]
  );

  const connectMicChannel = useCallback(
    async (channel: AudioChannel, deviceIdOverride?: string, labelOverride?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        showNotice('Seu navegador não suporta captura de microfone.', 'error');
        return;
      }
      try {
        const engine = audioEngineRef.current!;
        engine.ensureContext(settings.sampleRate);
        const deviceId = deviceIdOverride ?? channel.deviceId;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: deviceId ? { exact: deviceId } : undefined,
            echoCancellation: channel.filters.echoCancellation,
            noiseSuppression: channel.filters.noiseSuppression,
            autoGainControl: channel.filters.autoGainControl,
          },
          video: false,
        });
        engine.attachMediaStream(channel, stream);
        const trackLabel = stream.getAudioTracks()[0]?.label || labelOverride || channel.name;
        setConnectedChannelIds((prev) => new Set(prev).add(channel.id));
        setAudioChannels((prev) =>
          prev.map((c) =>
            c.id === channel.id ? { ...c, deviceId, deviceLabel: trackLabel, muted: false } : c
          )
        );
        void refreshDevices();
        showNotice(`Microfone conectado: ${trackLabel}`, 'success');
      } catch {
        showNotice('Permissão de microfone negada ou dispositivo indisponível.', 'error');
      }
    },
    [refreshDevices, settings.sampleRate, showNotice]
  );

  const handleBindImageFile = (sourceId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.src = dataUrl;
      mediaAssetsRef.current.images.set(sourceId, img);
      setScenes((prev) =>
        prev.map((sc) => ({
          ...sc,
          sources: sc.sources.map((src) =>
            src.id === sourceId ? { ...src, imageUrl: dataUrl, name: file.name.slice(0, 26) } : src
          ),
        }))
      );
      setConnectedSourceIds((prev) => new Set(prev).add(sourceId));
    };
    reader.readAsDataURL(file);
  };

  const handleBindVideoFile = async (sourceId: string, file: File) => {
    const url = URL.createObjectURL(file);
    const videoEl = document.createElement('video');
    videoEl.src = url;
    videoEl.loop = true;
    videoEl.playsInline = true;
    videoEl.crossOrigin = 'anonymous';
    await videoEl.play().catch(() => {});
    mediaAssetsRef.current.videos.set(sourceId, videoEl);

    setScenes((prev) =>
      prev.map((sc) => ({
        ...sc,
        sources: sc.sources.map((src) =>
          src.id === sourceId ? { ...src, videoName: file.name } : src
        ),
      }))
    );
    setConnectedSourceIds((prev) => new Set(prev).add(sourceId));

    // Also route local video audio into a mixer channel if possible
    const captureFn = (videoEl as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
    if (captureFn) {
      const vidStream = captureFn.call(videoEl);
      if (vidStream.getAudioTracks().length > 0) {
        const chId = `ch_media_${sourceId}`;
        const existing = audioChannels.find((c) => c.id === chId);
        const mediaCh: AudioChannel = existing ?? {
          id: chId,
          name: file.name.slice(0, 18),
          kind: 'media_audio',
          isGlobal: false,
          linkedSourceId: sourceId,
          volumeDb: -3,
          muted: false,
          pan: 0,
          sendToVirtualCam: settings.autoRouteNewAudioToVirtual,
          sendToMonitor: true,
          sendToRecord: true,
          filters: { ...DEFAULT_AUDIO_FILTERS, noiseFilterEnabled: false, compressorEnabled: false },
        };
        if (!existing) setAudioChannels((prev) => [...prev, mediaCh]);
        audioEngineRef.current?.attachMediaStream(mediaCh, vidStream);
        setConnectedChannelIds((prev) => new Set(prev).add(chId));
      }
    }
    showNotice(`Vídeo carregado: ${file.name}`, 'success');
  };

  // Channel updates
  const handleUpdateChannel = (channelId: string, patch: Partial<AudioChannel>) => {
    setAudioChannels((prev) =>
      prev.map((ch) => (ch.id === channelId ? { ...ch, ...patch } : ch))
    );
  };

  const handleUpdateSettings = (patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Flagship feature: Virtual Camera WITH synchronized audio!
  const handleToggleVirtualCam = async () => {
    const engine = audioEngineRef.current!;
    if (virtualCamActive) {
      virtualCamStream?.getVideoTracks().forEach((t) => t.stop());
      setVirtualCamStream(null);
      setVirtualCamActive(false);
      setVirtualCamElapsedSec(0);
      await engine.setVirtualBusPlayback(false);
      showNotice('Câmera Virtual A/V encerrada.', 'info');
      return;
    }

    const canvas = programCanvasRef.current;
    if (!canvas) return;
    engine.ensureContext(settings.sampleRate);
    const videoStream = canvas.captureStream(settings.fps);
    const audioStream = engine.getVirtualAudioStream();

    const combined = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
    audioStream?.getAudioTracks().forEach((t) => combined.addTrack(t));

    await engine.setVirtualOutputDevice(settings.virtualAudioOutputDeviceId);
    await engine.setVirtualBusPlayback(true);

    setVirtualCamStream(combined);
    setVirtualCamActive(true);
    setVirtualCamElapsedSec(0);
    showNotice(
      `Câmera Virtual A/V iniciada com áudio roteado para: ${settings.virtualAudioOutputLabel}`,
      'success'
    );
  };

  // Recording with video + mixed audio bus
  const handleToggleRecording = () => {
    if (recordingActive && recorderRef.current) {
      recorderRef.current.stop();
      setRecordingActive(false);
      return;
    }

    const canvas = programCanvasRef.current;
    const engine = audioEngineRef.current;
    if (!canvas || !engine) return;

    engine.ensureContext(settings.sampleRate);
    const videoStream = canvas.captureStream(settings.fps);
    const recordAudioStream = engine.getRecordAudioStream();
    const combined = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
    recordAudioStream?.getAudioTracks().forEach((t) => combined.addTrack(t));

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    try {
      const recorder = new MediaRecorder(combined, mimeType ? { mimeType } : undefined);
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartTimeRef.current) / 1000));
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
        setRecordedClips((prev) => [
          {
            id: `clip_${Date.now()}`,
            name: `StreamSync_${stamp}.webm`,
            url,
            sizeBytes: blob.size,
            durationSec,
            createdAt: new Date().toLocaleTimeString('pt-BR'),
          },
          ...prev,
        ]);
        showNotice('Gravação concluída com vídeo e áudio! Pronta para download.', 'success');
      };

      recordStartTimeRef.current = Date.now();
      recorderRef.current = recorder;
      recorder.start(500);
      setRecordingElapsedSec(0);
      setRecordingActive(true);
      showNotice('Gravação iniciada (vídeo + mixagem de áudio).', 'info');
    } catch {
      showNotice('Não foi possível iniciar a gravação neste navegador.', 'error');
    }
  };

  // Picture-in-Picture popout window (great for sharing directly in Zoom/Meet)
  const handleOpenPip = async () => {
    const canvas = programCanvasRef.current;
    const vid = pipVideoRef.current;
    if (!canvas || !vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      vid.srcObject = canvas.captureStream(settings.fps);
      await vid.play();
      if (vid.requestPictureInPicture) {
        await vid.requestPictureInPicture();
      } else {
        setShowVirtualPreview(true);
      }
    } catch {
      setShowVirtualPreview(true);
    }
  };

  const handleActivateFirstCamera = () => {
    const camSrc = editableScene.sources.find((s) => s.kind === 'webcam');
    if (camSrc) void bindCameraStream(camSrc.id, camSrc.deviceId, camSrc.deviceLabel);
  };

  const handleActivateFirstScreen = () => {
    const scrSrc = editableScene.sources.find((s) => s.kind === 'screen');
    if (scrSrc) void bindScreenStream(scrSrc.id);
  };

  const handleResetWorkspace = () => {
    setScenes(DEFAULT_SCENES);
    setActiveSceneId(DEFAULT_SCENES[0].id);
    setPreviewSceneId(DEFAULT_SCENES[1].id);
    setAudioChannels(DEFAULT_AUDIO_CHANNELS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedSourceId(null);
    setShowSettings(false);
    showNotice('Cenas e configurações padrão restauradas.', 'info');
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0b0d10] text-[#eef0f4]">
      {/* Hidden video element for PiP output */}
      <video ref={pipVideoRef} muted playsInline className="hidden" />

      {/* Clean 3-zone Top Header */}
      <header className="flex items-center justify-between gap-8 px-4 h-12 border-b border-[#232833] bg-[#0f1217] shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          StreamSync
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="flex items-center gap-6 text-[13px] font-medium overflow-x-auto">
          {[
            { id: 'studio' as ActiveTab, label: 'Estúdio' },
            { id: 'routing' as ActiveTab, label: 'Roteamento A/V' },
            { id: 'guide' as ActiveTab, label: 'Guia Meet/Zoom' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-12 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#3b82f6] text-white'
                  : 'border-transparent text-[#8e98aa] hover:text-[#eef0f4]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {virtualCamActive && (
            <button
              type="button"
              onClick={() => setShowVirtualPreview(true)}
              title="Ver prévia da saída A/V"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs text-[#e2e8f0] whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              Saída
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleVirtualCam}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              virtualCamActive
                ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
                : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
            }`}
          >
            {virtualCamActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
            {virtualCamActive ? 'Parar Câmera A/V' : 'Iniciar Câmera A/V'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      {activeTab === 'studio' && (
        <main className="flex-1 flex flex-col gap-2.5 p-2.5 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* Upper stage: Scenes/Sources + Canvas Viewport */}
          <div className="flex-1 flex flex-col lg:flex-row gap-2.5 min-h-0">
            <ScenesSourcesPanel
              scenes={scenes}
              activeSceneId={activeSceneId}
              previewSceneId={previewSceneId}
              studioMode={settings.studioMode}
              selectedSourceId={selectedSourceId}
              connectedSourceIds={connectedSourceIds}
              onSelectScene={handleSelectScene}
              onAddScene={handleAddScene}
              onDuplicateScene={handleDuplicateScene}
              onDeleteScene={handleDeleteScene}
              onRenameScene={handleRenameScene}
              onMoveScene={handleMoveScene}
              onSelectSource={setSelectedSourceId}
              onToggleSourceVisible={handleToggleSourceVisible}
              onToggleSourceLock={handleToggleSourceLock}
              onMoveSource={handleMoveSource}
              onDeleteSource={handleDeleteSource}
              onOpenAddSource={() => setShowAddSource(true)}
              onOpenSourceProps={(src) => setEditingSourceId(src.id)}
            />

            <SceneViewport
              programCanvasRef={programCanvasRef}
              previewCanvasRef={previewCanvasRef}
              studioMode={settings.studioMode}
              activeScene={activeScene}
              previewScene={previewScene}
              selectedSource={selectedSource}
              connectedSourceIds={connectedSourceIds}
              virtualCamActive={virtualCamActive}
              resolutionWidth={settings.resolutionWidth}
              resolutionHeight={settings.resolutionHeight}
              onUpdateSourceTransform={handleUpdateSourceTransform}
              onTransitionToProgram={() => triggerSceneTransition(previewSceneId)}
              onCutToProgram={() => triggerSceneTransition(previewSceneId, true)}
              onActivateCamera={handleActivateFirstCamera}
              onActivateScreen={handleActivateFirstScreen}
              onOpenSourceProps={(src) => setEditingSourceId(src.id)}
              onOpenSourceFilters={(src) => {
                if (src.audioChannelId) {
                  setEditingFilterChannelId(src.audioChannelId);
                } else {
                  setEditingSourceId(src.id);
                }
              }}
              onOpenPip={handleOpenPip}
            />
          </div>

          {/* Lower dock: Audio Mixer + Transitions + Controls */}
          <div className="flex flex-col lg:flex-row gap-2.5 shrink-0 lg:h-[246px]">
            <AudioMixerPanel
              channels={audioChannels}
              meterReadings={meterReadings}
              masterMeter={masterMeter}
              connectedChannelIds={connectedChannelIds}
              viewMode={settings.mixerViewMode}
              virtualCamActive={virtualCamActive}
              masterVirtualGainDb={settings.masterVirtualGainDb}
              masterVirtualMuted={settings.masterVirtualMuted}
              virtualOutputLabel={settings.virtualAudioOutputLabel}
              onChangeViewMode={(mode) => handleUpdateSettings({ mixerViewMode: mode })}
              onUpdateChannel={handleUpdateChannel}
              onUpdateMasterVirtual={(gainDb, muted) =>
                handleUpdateSettings({ masterVirtualGainDb: gainDb, masterVirtualMuted: muted })
              }
              onConnectMicChannel={(ch) => void connectMicChannel(ch)}
              onOpenChannelFilters={(ch) => setEditingFilterChannelId(ch.id)}
              onPlayChime={() => {
                audioEngineRef.current?.playChimeToVirtualBus();
                showNotice('Sinal de teste enviado ao barramento da Câmera Virtual.', 'info');
              }}
              onOpenRoutingTab={() => setActiveTab('routing')}
            />

            <ControlsPanel
              settings={settings}
              virtualCamActive={virtualCamActive}
              recordingActive={recordingActive}
              recordingElapsedSec={recordingElapsedSec}
              recordedClips={recordedClips}
              onChangeTransition={(type, durationMs) =>
                handleUpdateSettings({ transitionType: type, transitionDurationMs: durationMs })
              }
              onToggleVirtualCam={handleToggleVirtualCam}
              onToggleRecording={handleToggleRecording}
              onToggleStudioMode={() =>
                handleUpdateSettings({ studioMode: !settings.studioMode })
              }
              onOpenSettings={() => setShowSettings(true)}
              onOpenVirtualCamSettings={() => setActiveTab('routing')}
              onDeleteClip={(clipId) => {
                const target = recordedClips.find((c) => c.id === clipId);
                if (target) URL.revokeObjectURL(target.url);
                setRecordedClips((prev) => prev.filter((c) => c.id !== clipId));
              }}
            />
          </div>
        </main>
      )}

      {activeTab === 'routing' && (
        <RoutingView
          channels={audioChannels}
          settings={settings}
          meterReadings={meterReadings}
          masterMeter={masterMeter}
          outputDevices={audioOutputDevices}
          connectedChannelIds={connectedChannelIds}
          virtualCamActive={virtualCamActive}
          supportsSinkId={audioEngineRef.current?.supportsSinkId ?? false}
          onRefreshDevices={() => void refreshDevices()}
          onUpdateChannel={handleUpdateChannel}
          onUpdateSettings={handleUpdateSettings}
          onConnectMicChannel={(ch) => void connectMicChannel(ch)}
          onOpenChannelFilters={(ch) => setEditingFilterChannelId(ch.id)}
          onPlayChime={() => {
            audioEngineRef.current?.playChimeToVirtualBus();
            showNotice('Tom de verificação enviado ao barramento A/V.', 'info');
          }}
          onToggleVirtualCam={handleToggleVirtualCam}
        />
      )}

      {activeTab === 'guide' && (
        <MeetZoomGuideView
          settings={settings}
          virtualCamActive={virtualCamActive}
          onGoToRouting={() => setActiveTab('routing')}
          onToggleVirtualCam={handleToggleVirtualCam}
          onPlayChime={() => {
            audioEngineRef.current?.playChimeToVirtualBus();
            showNotice('Sinal de teste A/V enviado.', 'info');
          }}
          onOpenPip={handleOpenPip}
        />
      )}

      {/* Quiet Footer displaying ONLY real live session metrics */}
      <footer className="flex items-center justify-between gap-4 px-4 h-7 border-t border-[#232833] bg-[#0f1217] text-[11px] font-mono tabular text-[#8491a8] shrink-0 overflow-hidden">
        <div className="flex items-center gap-3 min-w-0 truncate">
          <span className={virtualCamActive ? 'text-[#60a5fa]' : ''}>
            A/V Virtual: {virtualCamActive ? formatDuration(virtualCamElapsedSec) : '00:00:00'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={`inline-flex items-center gap-1 ${recordingActive ? 'text-[#f87171]' : ''}`}>
            {recordingActive && <Disc className="w-3 h-3" />}
            REC: {recordingActive ? formatDuration(recordingElapsedSec) : '00:00:00'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline truncate">
            Saída: {formatDb(masterMeter.leftDb)}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline">
            {settings.resolutionWidth}×{settings.resolutionHeight}
          </span>
          <span aria-hidden="true" className="hidden md:inline">·</span>
          <span>
            {measuredFps} / {settings.fps} FPS
          </span>
        </div>
      </footer>

      {/* Notification Toast */}
      {toast && (
        <div
          className={`fixed bottom-10 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded border shadow-lg text-xs max-w-sm ${
            toast.kind === 'error'
              ? 'bg-[#2b1416] border-[#dc2626] text-[#fecaca]'
              : toast.kind === 'success'
              ? 'bg-[#12261c] border-[#16a34a] text-[#bbf7d0]'
              : 'bg-[#161e2e] border-[#3b82f6] text-[#dbeafe]'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 opacity-75 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modals */}
      {showAddSource && (
        <AddSourceModal onAdd={handleAddSource} onClose={() => setShowAddSource(false)} />
      )}

      {editingSource && (
        <SourcePropsModal
          source={editingSource}
          videoDevices={videoDevices}
          audioInputDevices={audioInputDevices}
          onUpdate={(patch) => updateSource(editableScene.id, editingSource.id, patch)}
          onBindCameraDevice={(srcId, devId, label) => void bindCameraStream(srcId, devId, label)}
          onBindScreen={(srcId) => void bindScreenStream(srcId)}
          onBindImageFile={handleBindImageFile}
          onBindVideoFile={(srcId, file) => void handleBindVideoFile(srcId, file)}
          onBindMicDevice={(src, devId, label) => {
            const linked = audioChannels.find((c) => c.id === src.audioChannelId);
            if (linked) void connectMicChannel(linked, devId, label);
          }}
          onClose={() => setEditingSourceId(null)}
        />
      )}

      {editingFilterChannel && (
        <AudioFiltersModal
          channel={editingFilterChannel}
          onUpdate={(patch) => handleUpdateChannel(editingFilterChannel.id, patch)}
          onClose={() => setEditingFilterChannelId(null)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          outputDevices={audioOutputDevices}
          onUpdate={handleUpdateSettings}
          onResetWorkspace={handleResetWorkspace}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showVirtualPreview && (
        <VirtualCamPreviewModal
          stream={virtualCamStream}
          outputLabel={settings.virtualAudioOutputLabel}
          onClose={() => setShowVirtualPreview(false)}
        />
      )}
    </div>
  );
}
