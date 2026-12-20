import {
  AudioChannel,
  AudioFilters,
  GlobalAudioDeviceConfig,
  PersistedStudioState,
  Scene,
  StudioSettings,
} from '../types/studio';

export const STORAGE_KEY = 'streamsync_studio_state_v2';

export const DEFAULT_AUDIO_FILTERS: AudioFilters = {
  noiseFilterEnabled: true,
  compressorEnabled: true,
  eqLowDb: 0,
  eqMidDb: 0,
  eqHighDb: 0,
  delayMs: 0,
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: false,
};

export const DEFAULT_GLOBAL_AUDIO: GlobalAudioDeviceConfig = {
  desktop1: 'default', // Habilitado por padrão como solicitado
  desktop2: 'disabled',
  mic1: 'default', // Habilitado por padrão
  mic2: 'disabled',
  mic3: 'disabled',
  mic4: 'disabled',
};

export const DEFAULT_SETTINGS: StudioSettings = {
  // Geral
  language: 'pt-BR',
  confirmStartStream: false,
  confirmStopStream: false,
  confirmStopRecord: false,
  autoRecordOnStream: false,
  keepRecordingOnStreamStop: false,
  snapEnabled: true,
  snapSensitivityPx: 7,
  snapToScreenEdges: true,
  snapToOtherSources: true,

  // Aparência
  theme: 'yami',
  fontScale: 10,
  density: 'normal',

  // Transmissão
  streamService: 'Google Meet / Câmera Virtual A/V',
  streamServer: 'Barramento Local A/V (WebRTC / Cabo Virtual)',
  streamKey: '',
  ignoreServiceRecommendations: false,

  // Saída
  outputMode: 'simples',
  videoBitrateKbps: 2550,
  audioBitrateKbps: 160,
  videoEncoder: 'vp9',
  audioEncoder: 'opus',
  recordingQuality: 'same',
  recordingFormat: 'webm-vp9',
  recordingAudioTrack: 1,
  filenamePattern: '%CCYY-%MM-%DD %hh-%mm-%ss',
  overwriteExisting: false,

  // Áudio
  sampleRate: 48000,
  audioChannelsMode: 'stereo',
  globalAudio: { ...DEFAULT_GLOBAL_AUDIO },
  meterDecayRate: 'fast',
  peakMeterType: 'sample',
  virtualAudioOutputDeviceId: 'default',
  virtualAudioOutputLabel: 'Saída padrão do sistema',
  monitorOutputDeviceId: 'default',
  monitorOutputLabel: 'Saída padrão do sistema',
  masterVirtualGainDb: 0,
  masterVirtualMuted: false,
  autoRouteNewAudioToVirtual: true,

  // Vídeo
  baseWidth: 1920,
  baseHeight: 1080,
  resolutionWidth: 1920,
  resolutionHeight: 1080,
  downscaleFilter: 'bicubic',
  fps: 60,
  colorRange: 'limited',

  // Atraso de transmissão
  streamDelayEnabled: false,
  streamDelaySec: 20,

  // Controles UI
  transitionType: 'fade',
  transitionDurationMs: 250,
  studioMode: false,
  mixerViewMode: 'vertical',

  // Atalhos
  hotkeys: {
    startRecording: '',
    stopRecording: '',
    startVirtualCam: '',
    stopVirtualCam: '',
    toggleStudioMode: '',
    toggleDesktopMute: '',
    toggleMicMute: '',
    triggerTransition: '',
  },

  // Acessibilidade
  accessibility: {
    enabled: false,
    sourceSelected: '#3b82f6',
    sourceCrop: '#00ff00',
    sourceHover: '#007fff',
    meterLow: '#22c55e',
    meterMid: '#eab308',
    meterHigh: '#dc2626',
  },
};

export const GLOBAL_SLOT_META: Array<{
  slot: keyof GlobalAudioDeviceConfig;
  id: string;
  name: string;
  kind: 'desktop_audio' | 'microphone';
}> = [
  { slot: 'desktop1', id: 'ch_global_desktop1', name: 'Áudio do desktop', kind: 'desktop_audio' },
  { slot: 'desktop2', id: 'ch_global_desktop2', name: 'Áudio do desktop 2', kind: 'desktop_audio' },
  { slot: 'mic1', id: 'ch_global_mic1', name: 'Mic/Aux', kind: 'microphone' },
  { slot: 'mic2', id: 'ch_global_mic2', name: 'Mic/Aux 2', kind: 'microphone' },
  { slot: 'mic3', id: 'ch_global_mic3', name: 'Mic/Aux 3', kind: 'microphone' },
  { slot: 'mic4', id: 'ch_global_mic4', name: 'Mic/Aux 4', kind: 'microphone' },
];

export function buildDefaultAudioChannels(globalAudio: GlobalAudioDeviceConfig = DEFAULT_GLOBAL_AUDIO): AudioChannel[] {
  const result: AudioChannel[] = [];
  for (const meta of GLOBAL_SLOT_META) {
    const val = globalAudio[meta.slot];
    if (val === 'disabled') continue;
    result.push({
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
  return result;
}

export const DEFAULT_AUDIO_CHANNELS: AudioChannel[] = buildDefaultAudioChannels(DEFAULT_GLOBAL_AUDIO);

// Workspace limpo, sem presets fakes!
export const DEFAULT_SCENES: Scene[] = [
  {
    id: 'scene_1',
    name: 'Cena 1',
    sources: [],
  },
];

export function formatFilenamePattern(pattern: string): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const safe = (pattern || '%CCYY-%MM-%DD %hh-%mm-%ss')
    .replace(/%CCYY/g, String(now.getFullYear()))
    .replace(/%MM/g, p(now.getMonth() + 1))
    .replace(/%DD/g, p(now.getDate()))
    .replace(/%hh/g, p(now.getHours()))
    .replace(/%mm/g, p(now.getMinutes()))
    .replace(/%ss/g, p(now.getSeconds()))
    .replace(/[<>:"/\\|?*]+/g, '-');
  return safe.trim() || `StreamSync_${now.getTime()}`;
}

export function loadStudioState(): PersistedStudioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        scenes: DEFAULT_SCENES,
        activeSceneId: DEFAULT_SCENES[0].id,
        previewSceneId: DEFAULT_SCENES[0].id,
        audioChannels: buildDefaultAudioChannels(DEFAULT_GLOBAL_AUDIO),
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedStudioState>;
    const scenes = Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : DEFAULT_SCENES;
    const activeSceneId =
      parsed.activeSceneId && scenes.some((s) => s.id === parsed.activeSceneId)
        ? parsed.activeSceneId
        : scenes[0].id;
    const previewSceneId =
      parsed.previewSceneId && scenes.some((s) => s.id === parsed.previewSceneId)
        ? parsed.previewSceneId
        : scenes[0].id;
    const settings: StudioSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
      globalAudio: { ...DEFAULT_GLOBAL_AUDIO, ...(parsed.settings?.globalAudio ?? {}) },
      hotkeys: { ...DEFAULT_SETTINGS.hotkeys, ...(parsed.settings?.hotkeys ?? {}) },
      accessibility: { ...DEFAULT_SETTINGS.accessibility, ...(parsed.settings?.accessibility ?? {}) },
    };
    const audioChannels =
      Array.isArray(parsed.audioChannels) && parsed.audioChannels.length > 0
        ? parsed.audioChannels
        : buildDefaultAudioChannels(settings.globalAudio);

    return { scenes, activeSceneId, previewSceneId, audioChannels, settings };
  } catch {
    return {
      scenes: DEFAULT_SCENES,
      activeSceneId: DEFAULT_SCENES[0].id,
      previewSceneId: DEFAULT_SCENES[0].id,
      audioChannels: buildDefaultAudioChannels(DEFAULT_GLOBAL_AUDIO),
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveStudioState(state: PersistedStudioState): void {
  try {
    const cleanScenes = state.scenes.map((scene) => ({
      ...scene,
      sources: scene.sources.map((src) => {
        if (src.imageUrl && src.imageUrl.startsWith('blob:')) {
          return { ...src, imageUrl: undefined };
        }
        return src;
      }),
    }));
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        scenes: cleanScenes,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}
