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
  GLOBAL_SLOT_META,
  formatFilenamePattern,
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
import { ObsSettingsModal } from './components/ObsSettingsModal';
import {
  AddSourceModal,
  AudioFiltersModal,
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

function eventToCombo(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const k = e.key;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return '';
  parts.push(k.length === 1 ? k.toUpperCase() : k);
  return parts.join('+');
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
  const [settingsModalTab, setSettingsModalTab] = useState<
    'geral' | 'aparencia' | 'transmissao' | 'saida' | 'audio' | 'video' | 'atalhos' | 'acessibilidade' | 'avancado' | null
  >(null);
  const [showVirtualPreview, setShowVirtualPreview] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error' | 'success' } | null>(null);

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
    slides: new Map(),
  });
  const activeStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);

  const pressedKeysRef = useRef<Set<string>>(new Set());
  const recentKeysRef = useRef<string[]>([]);

  const fromCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const toCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const transitionRef = useRef<{
    active: boolean;
    startedAt: number;
    durationMs: number;
    type: TransitionType;
    fromScene: Scene | null;
  }>({ active: false, startedAt: 0, durationMs: 250, type: 'fade', fromScene: null });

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

  // Persist workspace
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

  // Sync audio parameters to Web Audio graph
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
      // Ignore permission denial
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  // Preload persisted image & slideshow data URLs
  useEffect(() => {
    scenes.forEach((sc) => {
      sc.sources.forEach((src) => {
        if (src.kind === 'image' && src.imageUrl && !mediaAssetsRef.current.images.has(src.id)) {
          const img = new Image();
          img.src = src.imageUrl;
          mediaAssetsRef.current.images.set(src.id, img);
        }
        if (src.kind === 'slideshow' && src.slideshowConfig?.images?.length) {
          const existing = mediaAssetsRef.current.slides.get(src.id);
          if (!existing || existing.length !== src.slideshowConfig.images.length) {
            const imgs = src.slideshowConfig.images.map((url) => {
              const i = new Image();
              i.src = url;
              return i;
            });
            mediaAssetsRef.current.slides.set(src.id, imgs);
          }
        }
      });
    });
  }, [scenes]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      activeStreamsRef.current.forEach((stream) => {
        stream.getTracks().forEach((t) => t.stop());
      });
      activeStreamsRef.current.clear();
      audioEngineRef.current?.dispose();
    };
  }, []);

  // Canvas compositor loop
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
              renderSceneToContext(fCtx, tr.fromScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current, allScenes, new Set(), now);
              renderSceneToContext(tCtx, activeScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current, allScenes, new Set(), now);
              renderTransitionFrame(ctx, fc, tc, progress, tr.type, w, h);
            }
            if (progress >= 1) {
              tr.active = false;
              tr.fromScene = null;
            }
          } else {
            renderSceneToContext(ctx, activeScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current, allScenes, new Set(), now);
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
          renderSceneToContext(pCtx, previewScene, w, h, mediaAssetsRef.current, pressedKeysRef.current, recentKeysRef.current, allScenes, new Set(), now);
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

  // Poll VU meters respecting meterDecayRate
  useEffect(() => {
    const intervalMs =
      settings.meterDecayRate === 'fast' ? 55 : settings.meterDecayRate === 'medium' ? 110 : 190;
    const id = setInterval(() => {
      const engine = audioEngineRef.current;
      if (!engine) return;
      const readings: Record<string, AudioMeterReading> = {};
      channelsRef.current.forEach((ch) => {
        readings[ch.id] = engine.readChannelMeter(ch.id);
      });
      setMeterReadings(readings);
      setMasterMeter(engine.readVirtualMasterMeter());
    }, intervalMs);
    return () => clearInterval(id);
  }, [settings.meterDecayRate]);

  // Timers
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

  const triggerSceneTransition = useCallback((nextSceneId: string, forceCut = false) => {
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
  }, []);

  // Apply OBS Settings & sync Global Audio Devices live to Mixer
  const handleApplySettings = (next: StudioSettings) => {
    setSettings(next);
    setAudioChannels((prev) => {
      const updated: AudioChannel[] = [];
      for (const meta of GLOBAL_SLOT_META) {
        const val = next.globalAudio[meta.slot];
        if (val === 'disabled') {
          audioEngineRef.current?.removeChannel(meta.id);
          continue;
        }
        const existing = prev.find((c) => c.id === meta.id);
        if (existing) {
          updated.push({
            ...existing,
            deviceId: val === 'default' ? undefined : val,
          });
        } else {
          updated.push({
            id: meta.id,
            name: meta.name,
            kind: meta.kind,
            isGlobal: true,
            globalSlot: meta.slot,
            deviceId: val === 'default' ? undefined : val,
            volumeDb: 0,
            muted: false,
            pan: 0,
            sendToVirtualCam: true,
            sendToMonitor: meta.kind === 'desktop_audio',
            sendToRecord: true,
            filters:
              meta.kind === 'desktop_audio'
                ? {
                    ...DEFAULT_AUDIO_FILTERS,
                    noiseFilterEnabled: false,
                    compressorEnabled: false,
                    echoCancellation: false,
                    noiseSuppression: false,
                  }
                : { ...DEFAULT_AUDIO_FILTERS },
          });
        }
      }
      const customChannels = prev.filter((c) => !c.globalSlot);
      return [...updated, ...customChannels];
    });
    showNotice('Configurações aplicadas.', 'success');
  };

  // Virtual Camera A/V
  const handleToggleVirtualCam = useCallback(async () => {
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
    engine.ensureContext(settingsRef.current.sampleRate);
    const videoStream = canvas.captureStream(settingsRef.current.fps);
    const audioStream = engine.getVirtualAudioStream();

    const combined = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
    audioStream?.getAudioTracks().forEach((t) => combined.addTrack(t));

    await engine.setVirtualOutputDevice(settingsRef.current.virtualAudioOutputDeviceId);
    await engine.setVirtualBusPlayback(true);

    setVirtualCamStream(combined);
    setVirtualCamActive(true);
    setVirtualCamElapsedSec(0);
    showNotice(
      `Câmera Virtual A/V iniciada · Saída: ${settingsRef.current.virtualAudioOutputLabel}`,
      'success'
    );
  }, [showNotice, virtualCamActive, virtualCamStream]);

  // Recording with real format/bitrate/filenamePattern
  const handleToggleRecording = useCallback(() => {
    if (recordingActive && recorderRef.current) {
      recorderRef.current.stop();
      setRecordingActive(false);
      return;
    }

    const canvas = programCanvasRef.current;
    const engine = audioEngineRef.current;
    const s = settingsRef.current;
    if (!canvas || !engine) return;

    engine.ensureContext(s.sampleRate);
    const videoStream = canvas.captureStream(s.fps);
    const recordAudioStream = engine.getRecordAudioStream();
    const combined = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
    recordAudioStream?.getAudioTracks().forEach((t) => combined.addTrack(t));

    const preferred =
      s.recordingFormat === 'mp4'
        ? ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
        : s.recordingFormat === 'webm-vp8'
        ? ['video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mimeType = preferred.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

    try {
      const options: MediaRecorderOptions = {
        videoBitsPerSecond: s.videoBitrateKbps * 1000,
        audioBitsPerSecond: s.audioBitrateKbps * 1000,
      };
      if (mimeType) options.mimeType = mimeType;

      const recorder = new MediaRecorder(combined, options);
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartTimeRef.current) / 1000));
        const filename = `${formatFilenamePattern(settingsRef.current.filenamePattern)}.${ext}`;
        setRecordedClips((prev) => [
          {
            id: `clip_${Date.now()}`,
            name: filename,
            url,
            sizeBytes: blob.size,
            durationSec,
            createdAt: new Date().toLocaleTimeString('pt-BR'),
          },
          ...prev,
        ]);
        showNotice(`Gravação salva: ${filename}`, 'success');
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
  }, [recordingActive, showNotice]);

  // Keyboard listener for Virtual Keyboard overlay AND configured Hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const label = normalizeKeyLabel(e.key);
      if (!pressedKeysRef.current.has(label)) {
        pressedKeysRef.current.add(label);
        recentKeysRef.current = [...recentKeysRef.current.slice(-11), label];
      }

      const combo = eventToCombo(e);
      if (!combo) return;
      const hk = settingsRef.current.hotkeys;
      if (hk.startRecording && combo === hk.startRecording && !recordingActive) {
        e.preventDefault();
        handleToggleRecording();
      } else if (hk.stopRecording && combo === hk.stopRecording && recordingActive) {
        e.preventDefault();
        handleToggleRecording();
      } else if (hk.startVirtualCam && combo === hk.startVirtualCam && !virtualCamActive) {
        e.preventDefault();
        void handleToggleVirtualCam();
      } else if (hk.stopVirtualCam && combo === hk.stopVirtualCam && virtualCamActive) {
        e.preventDefault();
        void handleToggleVirtualCam();
      } else if (hk.toggleStudioMode && combo === hk.toggleStudioMode) {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, studioMode: !prev.studioMode }));
      } else if (hk.toggleDesktopMute && combo === hk.toggleDesktopMute) {
        e.preventDefault();
        setAudioChannels((prev) =>
          prev.map((c) => (c.globalSlot === 'desktop1' ? { ...c, muted: !c.muted } : c))
        );
      } else if (hk.toggleMicMute && combo === hk.toggleMicMute) {
        e.preventDefault();
        setAudioChannels((prev) =>
          prev.map((c) => (c.globalSlot === 'mic1' ? { ...c, muted: !c.muted } : c))
        );
      } else if (hk.triggerTransition && combo === hk.triggerTransition) {
        e.preventDefault();
        triggerSceneTransition(previewSceneIdRef.current);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(normalizeKeyLabel(e.key));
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
  }, [handleToggleRecording, handleToggleVirtualCam, recordingActive, triggerSceneTransition, virtualCamActive]);

  // Scene CRUD
  const handleSelectScene = (sceneId: string) => {
    setSelectedSourceId(null);
    if (settings.studioMode) setPreviewSceneId(sceneId);
    else triggerSceneTransition(sceneId);
  };

  const handleAddScene = () => {
    const newScene: Scene = {
      id: `scene_${Date.now()}`,
      name: `Cena ${scenes.length + 1}`,
      sources: [],
    };
    setScenes((prev) => [...prev, newScene]);
    if (settings.studioMode) setPreviewSceneId(newScene.id);
    else triggerSceneTransition(newScene.id);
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
    mediaAssetsRef.current.slides.delete(sourceId);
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
    const baseTransform: SceneTransform = {
      x: 0.1,
      y: 0.1,
      w: 0.5,
      h: 0.5,
      opacity: 1,
      flipX: false,
      borderRadius: 0,
      borderWidth: 0,
      borderColor: '#2563eb',
    };

    let newSource: SceneSource;

    switch (kind) {
      case 'monitor':
        newSource = {
          id,
          name: 'Captura de monitor',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
        };
        break;
      case 'window':
        newSource = {
          id,
          name: 'Captura de janela',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
        };
        break;
      case 'game':
        newSource = {
          id,
          name: 'Captura de jogo',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
        };
        break;
      case 'webcam':
        newSource = {
          id,
          name: 'Dispositivo de captura de vídeo',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.72, y: 0.06, w: 0.24, h: 0.28, flipX: true },
        };
        break;
      case 'microphone': {
        const chId = `ch_mic_${Date.now()}`;
        const newCh: AudioChannel = {
          id: chId,
          name: `Entrada de áudio ${audioChannels.filter((c) => c.kind === 'microphone').length + 1}`,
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
      case 'desktop_audio':
      case 'app_audio': {
        const chId = `ch_out_${Date.now()}`;
        const label = kind === 'app_audio' ? 'Áudio de aplicativo' : 'Saída de áudio';
        const newCh: AudioChannel = {
          id: chId,
          name: label,
          kind: 'desktop_audio',
          isGlobal: false,
          linkedSourceId: id,
          volumeDb: 0,
          muted: false,
          pan: 0,
          sendToVirtualCam: settings.autoRouteNewAudioToVirtual,
          sendToMonitor: true,
          sendToRecord: true,
          filters: {
            ...DEFAULT_AUDIO_FILTERS,
            noiseFilterEnabled: false,
            compressorEnabled: false,
            echoCancellation: false,
            noiseSuppression: false,
          },
        };
        setAudioChannels((prev) => [...prev, newCh]);
        newSource = {
          id,
          name: label,
          kind,
          visible: true,
          locked: true,
          transform: { ...baseTransform, w: 0, h: 0 },
          audioChannelId: chId,
        };
        break;
      }
      case 'slideshow':
        newSource = {
          id,
          name: 'Apresentação de slides',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
          slideshowConfig: { images: [], intervalSec: 5, currentIndex: 0, autoPlay: true },
        };
        break;
      case 'scene_ref':
        newSource = {
          id,
          name: 'Cena incorporada',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
          refSceneId: scenes.find((s) => s.id !== editableScene.id)?.id ?? '',
        };
        break;
      case 'browser':
        newSource = {
          id,
          name: 'Navegador',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.1, y: 0.1, w: 0.6, h: 0.5 },
          browserConfig: { url: '', label: 'Navegador', bgColor: '#0f172a' },
        };
        break;
      case 'virtual_keyboard':
        newSource = {
          id,
          name: 'Teclado virtual',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.08, y: 0.72, w: 0.84, h: 0.24, borderRadius: 10 },
          keyboardConfig: { theme: 'dark', showKeyHistory: true, label: 'Teclado virtual' },
        };
        break;
      case 'text':
        newSource = {
          id,
          name: 'Texto (GDI+)',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.05, y: 0.78, w: 0.42, h: 0.14, borderRadius: 8 },
          textConfig: {
            text: 'Texto',
            subtitle: '',
            fontSize: 32,
            textColor: '#ffffff',
            bgColor: 'rgba(11, 13, 16, 0.75)',
            align: 'left',
          },
        };
        break;
      case 'image':
        newSource = {
          id,
          name: 'Imagem',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.05, y: 0.05, w: 0.28, h: 0.28 },
        };
        break;
      case 'video':
        newSource = {
          id,
          name: 'Mídia',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.05, y: 0.05, w: 0.7, h: 0.7 },
        };
        break;
      case 'glow':
      case 'shadow':
      case 'stroke':
        newSource = {
          id,
          name: kind === 'glow' ? 'Glow' : kind === 'shadow' ? 'Shadow' : 'Stroke',
          kind,
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0.1, y: 0.1, w: 0.4, h: 0.4, borderRadius: 10 },
          effectConfig: {
            color: kind === 'shadow' ? '#000000' : '#3b82f6',
            intensity: 65,
            spread: 18,
          },
        };
        break;
      case 'color':
      default:
        newSource = {
          id,
          name: 'Cor',
          kind: 'color',
          visible: true,
          locked: false,
          transform: { ...baseTransform, x: 0, y: 0, w: 1, h: 1 },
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
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: settingsRef.current.resolutionWidth }, height: { ideal: settingsRef.current.resolutionHeight } }
            : { width: { ideal: settingsRef.current.resolutionWidth }, height: { ideal: settingsRef.current.resolutionHeight } },
          audio: false,
        });
        activeStreamsRef.current.get(sourceId)?.getTracks().forEach((t) => t.stop());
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

  const attachDesktopAudioToChannel = useCallback(
    async (stream: MediaStream, preferredChannelId?: string, label = 'Áudio do desktop (Sistema)') => {
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return false;

      const target =
        (preferredChannelId && audioChannels.find((c) => c.id === preferredChannelId)) ||
        audioChannels.find((c) => c.globalSlot === 'desktop1') ||
        audioChannels.find((c) => c.kind === 'desktop_audio');
      if (!target) return false;

      const engine = audioEngineRef.current;
      if (engine) {
        await engine.resumeContext();
        engine.attachMediaStream(target, stream);
        if (target.sendToMonitor) {
          await engine.setMonitorPlayback(true);
        }
      }

      setConnectedChannelIds((prev) => new Set(prev).add(target.id));
      setAudioChannels((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? {
                ...c,
                deviceLabel: audioTracks[0]?.label || label,
                muted: false,
              }
            : c
        )
      );

      // Update UI when user stops sharing from the browser bar
      audioTracks[0]?.addEventListener('ended', () => {
        audioEngineRef.current?.disconnectChannelSource(target.id);
        setConnectedChannelIds((prev) => {
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
      });

      return true;
    },
    [audioChannels]
  );

  const bindCaptureStream = useCallback(
    async (sourceId: string, surface: 'monitor' | 'window' | 'browser' | 'any' = 'any') => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        showNotice('Seu navegador não suporta captura de monitor/janela.', 'error');
        return;
      }
      try {
        const displayOpts = {
          video: {
            frameRate: { ideal: settingsRef.current.fps },
            ...(surface !== 'any' ? { displaySurface: surface } : {}),
          },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            suppressLocalAudioPlayback: false,
          },
          systemAudio: 'include',
          monitorTypeSurfaces: 'include',
          surfaceSwitching: 'include',
        } as DisplayMediaStreamOptions;

        const stream = await navigator.mediaDevices.getDisplayMedia(displayOpts);

        activeStreamsRef.current.get(sourceId)?.getTracks().forEach((t) => t.stop());
        activeStreamsRef.current.set(sourceId, stream);

        const videoEl = document.createElement('video');
        videoEl.srcObject = stream;
        videoEl.muted = true;
        videoEl.playsInline = true;
        await videoEl.play();
        mediaAssetsRef.current.videos.set(sourceId, videoEl);
        setConnectedSourceIds((prev) => new Set(prev).add(sourceId));

        const gotAudio = await attachDesktopAudioToChannel(stream);
        showNotice(
          gotAudio
            ? 'Captura e áudio do sistema conectados em qualidade original (sem supressão).'
            : 'Captura iniciada sem áudio. No seletor, escolha Tela Inteira e marque "Compartilhar áudio do sistema".',
          gotAudio ? 'success' : 'info'
        );

        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          mediaAssetsRef.current.videos.delete(sourceId);
          activeStreamsRef.current.delete(sourceId);
          setConnectedSourceIds((prev) => {
            const next = new Set(prev);
            next.delete(sourceId);
            return next;
          });
        });
      } catch {
        showNotice('Captura cancelada.', 'info');
      }
    },
    [attachDesktopAudioToChannel, showNotice]
  );

  const handleCaptureDesktopAudio = useCallback(
    async (channelId?: string) => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        showNotice('Seu navegador não suporta captura de áudio do desktop.', 'error');
        return;
      }

      const target =
        (channelId && audioChannels.find((c) => c.id === channelId)) ||
        audioChannels.find((c) => c.globalSlot === 'desktop1') ||
        audioChannels.find((c) => c.kind === 'desktop_audio');

      // If the user explicitly picked a real input loopback device (e.g. Stereo Mix / CABLE Output),
      // capture it directly via getUserMedia with zero echo/noise suppression and NO popup!
      if (target?.deviceId && target.deviceId !== 'default' && target.deviceId !== 'disabled') {
        try {
          const engine = audioEngineRef.current!;
          await engine.resumeContext();
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              deviceId: { exact: target.deviceId },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
            video: false,
          });
          const key = `desktop_audio_${target.id}`;
          activeStreamsRef.current.get(key)?.getTracks().forEach((t) => t.stop());
          activeStreamsRef.current.set(key, stream);
          const gotAudio = await attachDesktopAudioToChannel(stream, target.id, 'Loopback direto');
          if (gotAudio) {
            showNotice('Áudio do desktop conectado direto pelo dispositivo de entrada!', 'success');
            return;
          }
        } catch {
          // Fall through to getDisplayMedia system audio picker
        }
      }

      try {
        const displayOpts = {
          video: {
            displaySurface: 'monitor',
            width: { ideal: 640 },
            height: { ideal: 360 },
            frameRate: { ideal: 5 },
          },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            suppressLocalAudioPlayback: false,
          },
          systemAudio: 'include',
          monitorTypeSurfaces: 'include',
          surfaceSwitching: 'include',
        } as DisplayMediaStreamOptions;

        const stream = await navigator.mediaDevices.getDisplayMedia(displayOpts);
        const key = `desktop_audio_${target?.id ?? 'desktop1'}`;
        activeStreamsRef.current.get(key)?.getTracks().forEach((t) => t.stop());
        activeStreamsRef.current.set(key, stream);

        // IMPORTANT: Do NOT stop the video track! Keeping it alive in a muted hidden video element
        // keeps Chrome/Edge's Windows system audio loopback streaming reliably.
        const keepaliveVideo = document.createElement('video');
        keepaliveVideo.srcObject = stream;
        keepaliveVideo.muted = true;
        keepaliveVideo.playsInline = true;
        void keepaliveVideo.play().catch(() => {});

        const gotAudio = await attachDesktopAudioToChannel(stream, channelId);
        if (gotAudio) {
          showNotice('Áudio do desktop ativo! Todos os sons do PC (incluindo apps de timbres) já entram no mixer.', 'success');
        } else {
          stream.getTracks().forEach((t) => t.stop());
          activeStreamsRef.current.delete(key);
          showNotice(
            'Nenhum áudio veio na captura. No Chrome/Edge, escolha "Tela inteira" e marque "Compartilhar também o áudio do sistema".',
            'error'
          );
        }

        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          keepaliveVideo.srcObject = null;
          activeStreamsRef.current.delete(key);
          if (target) {
            audioEngineRef.current?.disconnectChannelSource(target.id);
            setConnectedChannelIds((prev) => {
              const next = new Set(prev);
              next.delete(target.id);
              return next;
            });
          }
        });
      } catch {
        showNotice('Captura de áudio do desktop cancelada.', 'info');
      }
    },
    [attachDesktopAudioToChannel, audioChannels, showNotice]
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

  const handleBindSlidesFiles = (sourceId: string, files: FileList) => {
    const promises = Array.from(files).map(
      (file) =>
        new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        })
    );
    void Promise.all(promises).then((urls) => {
      const imgs = urls.map((u) => {
        const i = new Image();
        i.src = u;
        return i;
      });
      mediaAssetsRef.current.slides.set(sourceId, imgs);
      setScenes((prev) =>
        prev.map((sc) => ({
          ...sc,
          sources: sc.sources.map((src) =>
            src.id === sourceId && src.slideshowConfig
              ? {
                  ...src,
                  slideshowConfig: {
                    ...src.slideshowConfig,
                    images: [...src.slideshowConfig.images, ...urls],
                  },
                }
              : src
          ),
        }))
      );
      setConnectedSourceIds((prev) => new Set(prev).add(sourceId));
      showNotice(`${urls.length} imagem(ns) adicionada(s) aos slides.`, 'success');
    });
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
          volumeDb: -2,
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
    showNotice(`Mídia carregada: ${file.name}`, 'success');
  };

  const handleUpdateChannel = (channelId: string, patch: Partial<AudioChannel>) => {
    setAudioChannels((prev) => {
      const next = prev.map((ch) => (ch.id === channelId ? { ...ch, ...patch } : ch));
      if (patch.sendToMonitor !== undefined) {
        const anyMonitor = next.some((c) => c.sendToMonitor);
        void audioEngineRef.current?.setMonitorPlayback(anyMonitor);
      }
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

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
      if (vid.requestPictureInPicture) await vid.requestPictureInPicture();
      else setShowVirtualPreview(true);
    } catch {
      setShowVirtualPreview(true);
    }
  };

  const handleResetWorkspace = () => {
    activeStreamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    activeStreamsRef.current.clear();
    mediaAssetsRef.current.videos.clear();
    mediaAssetsRef.current.images.clear();
    mediaAssetsRef.current.slides.clear();
    setConnectedSourceIds(new Set());
    setConnectedChannelIds(new Set());
    setScenes(DEFAULT_SCENES);
    setActiveSceneId(DEFAULT_SCENES[0].id);
    setPreviewSceneId(DEFAULT_SCENES[0].id);
    setAudioChannels(DEFAULT_AUDIO_CHANNELS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedSourceId(null);
    showNotice('Estúdio limpo com Cena 1 vazia e Áudio do desktop habilitado.', 'info');
  };

  const rootBg =
    settings.theme === 'grafite'
      ? 'bg-[#0e0f12]'
      : settings.theme === 'meia-noite'
      ? 'bg-[#080c14]'
      : 'bg-[#0b0d10]';

  return (
    <div
      className={`flex flex-col h-screen w-screen overflow-hidden ${rootBg} text-[#eef0f4]`}
      style={{ fontSize: `${Math.max(12, Math.round(settings.fontScale * 1.35))}px` }}
    >
      <video ref={pipVideoRef} muted playsInline className="hidden" />

      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 px-4 h-12 border-b border-[#232833] bg-[#0f1217] shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          StreamSync
        </button>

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
            onClick={() => void handleToggleVirtualCam()}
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
              snapEnabled={settings.snapEnabled}
              snapSensitivityPx={settings.snapSensitivityPx}
              snapToScreenEdges={settings.snapToScreenEdges}
              snapToOtherSources={settings.snapToOtherSources}
              accessibility={settings.accessibility}
              onUpdateSourceTransform={handleUpdateSourceTransform}
              onTransitionToProgram={() => triggerSceneTransition(previewSceneId)}
              onCutToProgram={() => triggerSceneTransition(previewSceneId, true)}
              onActivateCamera={() => {
                const cam = editableScene.sources.find((s) => s.kind === 'webcam');
                if (cam) void bindCameraStream(cam.id, cam.deviceId, cam.deviceLabel);
              }}
              onActivateCapture={(surface) => {
                const cap = editableScene.sources.find(
                  (s) => s.kind === 'monitor' || s.kind === 'window' || s.kind === 'game' || s.kind === 'screen'
                );
                if (cap) void bindCaptureStream(cap.id, surface);
              }}
              onOpenSourceProps={(src) => setEditingSourceId(src.id)}
              onOpenSourceFilters={(src) => {
                if (src.audioChannelId) setEditingFilterChannelId(src.audioChannelId);
                else setEditingSourceId(src.id);
              }}
              onOpenPip={handleOpenPip}
            />
          </div>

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
              accessibility={settings.accessibility}
              onChangeViewMode={(mode) => handleUpdateSettings({ mixerViewMode: mode })}
              onUpdateChannel={handleUpdateChannel}
              onUpdateMasterVirtual={(gainDb, muted) =>
                handleUpdateSettings({ masterVirtualGainDb: gainDb, masterVirtualMuted: muted })
              }
              onConnectMicChannel={(ch) => void connectMicChannel(ch)}
              onConnectDesktopChannel={(ch) => void handleCaptureDesktopAudio(ch.id)}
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
              onToggleVirtualCam={() => void handleToggleVirtualCam()}
              onToggleRecording={handleToggleRecording}
              onToggleStudioMode={() =>
                handleUpdateSettings({ studioMode: !settings.studioMode })
              }
              onOpenSettings={() => setSettingsModalTab('geral')}
              onOpenVirtualCamSettings={() => setSettingsModalTab('audio')}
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
          onConnectDesktopChannel={(ch) => void handleCaptureDesktopAudio(ch.id)}
          onOpenChannelFilters={(ch) => setEditingFilterChannelId(ch.id)}
          onPlayChime={() => {
            audioEngineRef.current?.playChimeToVirtualBus();
            showNotice('Tom de verificação enviado ao barramento A/V.', 'info');
          }}
          onToggleVirtualCam={() => void handleToggleVirtualCam()}
        />
      )}

      {activeTab === 'guide' && (
        <MeetZoomGuideView
          settings={settings}
          virtualCamActive={virtualCamActive}
          onGoToRouting={() => setActiveTab('routing')}
          onToggleVirtualCam={() => void handleToggleVirtualCam()}
          onPlayChime={() => {
            audioEngineRef.current?.playChimeToVirtualBus();
            showNotice('Sinal de teste A/V enviado.', 'info');
          }}
          onOpenPip={handleOpenPip}
        />
      )}

      {/* Footer with real live telemetry only */}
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

      {/* Toast */}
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
          allScenes={scenes}
          currentSceneId={editableScene.id}
          videoDevices={videoDevices}
          audioInputDevices={audioInputDevices}
          onUpdate={(patch) => updateSource(editableScene.id, editingSource.id, patch)}
          onBindCameraDevice={(srcId, devId, label) => void bindCameraStream(srcId, devId, label)}
          onBindCapture={(srcId, surface) => void bindCaptureStream(srcId, surface)}
          onBindDesktopAudio={(src) => void handleCaptureDesktopAudio(src.audioChannelId)}
          onBindImageFile={handleBindImageFile}
          onBindSlidesFiles={handleBindSlidesFiles}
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

      {settingsModalTab && (
        <ObsSettingsModal
          settings={settings}
          audioInputDevices={audioInputDevices}
          audioOutputDevices={audioOutputDevices}
          initialTab={settingsModalTab}
          onApply={handleApplySettings}
          onCaptureDesktopAudio={() => void handleCaptureDesktopAudio()}
          onResetWorkspace={handleResetWorkspace}
          onClose={() => setSettingsModalTab(null)}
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
