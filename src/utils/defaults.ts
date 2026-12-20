import { AudioChannel, AudioFilters, PersistedStudioState, Scene, StudioSettings } from '../types/studio';

export const STORAGE_KEY = 'streamsync_studio_state_v1';

export const DEFAULT_AUDIO_FILTERS: AudioFilters = {
  noiseFilterEnabled: true,
  compressorEnabled: true,
  eqLowDb: 0,
  eqMidDb: 1.5,
  eqHighDb: 1.0,
  delayMs: 0,
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: false,
};

export const DEFAULT_SETTINGS: StudioSettings = {
  resolutionWidth: 1280,
  resolutionHeight: 720,
  fps: 30,
  transitionType: 'fade',
  transitionDurationMs: 250,
  studioMode: false,
  virtualAudioOutputDeviceId: 'default',
  virtualAudioOutputLabel: 'Saída padrão do sistema',
  monitorOutputDeviceId: 'default',
  monitorOutputLabel: 'Saída padrão do sistema',
  masterVirtualGainDb: 0,
  masterVirtualMuted: false,
  mixerViewMode: 'vertical',
  autoRouteNewAudioToVirtual: true,
  sampleRate: 48000,
};

export const DEFAULT_AUDIO_CHANNELS: AudioChannel[] = [
  {
    id: 'ch_mic_primary',
    name: 'Mic Principal',
    kind: 'microphone',
    isGlobal: true,
    volumeDb: 0,
    muted: false,
    pan: 0,
    sendToVirtualCam: true,
    sendToMonitor: false,
    sendToRecord: true,
    filters: { ...DEFAULT_AUDIO_FILTERS },
  },
  {
    id: 'ch_interface',
    name: 'Interface / Mesa',
    kind: 'microphone',
    isGlobal: true,
    volumeDb: -1.4,
    muted: false,
    pan: 0,
    sendToVirtualCam: true,
    sendToMonitor: true,
    sendToRecord: true,
    filters: {
      ...DEFAULT_AUDIO_FILTERS,
      noiseFilterEnabled: false,
      echoCancellation: false,
      noiseSuppression: false,
    },
  },
  {
    id: 'ch_desktop',
    name: 'Áudio do Sistema',
    kind: 'desktop_audio',
    isGlobal: true,
    volumeDb: -2.0,
    muted: false,
    pan: 0,
    sendToVirtualCam: true,
    sendToMonitor: true,
    sendToRecord: true,
    filters: {
      ...DEFAULT_AUDIO_FILTERS,
      noiseFilterEnabled: false,
      compressorEnabled: false,
      eqMidDb: 0,
      eqHighDb: 0,
    },
  },
  {
    id: 'ch_test_tone',
    name: 'Tom de Teste (1 kHz)',
    kind: 'test_tone',
    isGlobal: true,
    volumeDb: -18,
    muted: true,
    pan: 0,
    sendToVirtualCam: true,
    sendToMonitor: true,
    sendToRecord: false,
    filters: {
      ...DEFAULT_AUDIO_FILTERS,
      noiseFilterEnabled: false,
      compressorEnabled: false,
      eqLowDb: 0,
      eqMidDb: 0,
      eqHighDb: 0,
    },
  },
];

export const DEFAULT_SCENES: Scene[] = [
  {
    id: 'scene_fullscreen_kb',
    name: 'Tela Cheia + Teclado Virtual',
    sources: [
      {
        id: 'src_bg_1',
        name: 'Fundo de Estúdio',
        kind: 'color',
        visible: true,
        locked: true,
        transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
        colorConfig: { color: '#0e1420', gradientTo: '#162032' },
      },
      {
        id: 'src_screen_1',
        name: 'Captura de Janela',
        kind: 'screen',
        visible: true,
        locked: false,
        transform: { x: 0.03, y: 0.04, w: 0.94, h: 0.68, opacity: 1, flipX: false, borderRadius: 10, borderWidth: 2, borderColor: '#2563eb' },
      },
      {
        id: 'src_cam_1',
        name: 'Câmera Principal',
        kind: 'webcam',
        visible: true,
        locked: false,
        transform: { x: 0.72, y: 0.08, w: 0.23, h: 0.28, opacity: 1, flipX: true, borderRadius: 12, borderWidth: 2, borderColor: '#3b82f6' },
      },
      {
        id: 'src_kb_1',
        name: 'Teclado Virtual',
        kind: 'virtual_keyboard',
        visible: true,
        locked: false,
        transform: { x: 0.08, y: 0.74, w: 0.84, h: 0.22, opacity: 0.96, flipX: false, borderRadius: 10, borderWidth: 1, borderColor: '#334155' },
        keyboardConfig: { theme: 'dark', showKeyHistory: true, label: 'Atalhos ao vivo' },
      },
      {
        id: 'src_title_1',
        name: 'Título da Aula',
        kind: 'text',
        visible: true,
        locked: false,
        transform: { x: 0.04, y: 0.06, w: 0.36, h: 0.11, opacity: 1, flipX: false, borderRadius: 8, borderWidth: 0, borderColor: '#2563eb' },
        textConfig: {
          text: 'Aula ao Vivo — StreamSync',
          subtitle: 'Áudio e vídeo sincronizados no Meet',
          fontSize: 28,
          textColor: '#f8fafc',
          bgColor: 'rgba(11, 13, 16, 0.78)',
          align: 'left',
        },
      },
    ],
  },
  {
    id: 'scene_fullscreen',
    name: 'Tela Cheia',
    sources: [
      {
        id: 'src_bg_2',
        name: 'Fundo Escuro',
        kind: 'color',
        visible: true,
        locked: true,
        transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
        colorConfig: { color: '#0a0d12', gradientTo: '#111827' },
      },
      {
        id: 'src_cam_2',
        name: 'Câmera Principal',
        kind: 'webcam',
        visible: true,
        locked: false,
        transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: true, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
      },
      {
        id: 'src_title_2',
        name: 'Identificação',
        kind: 'text',
        visible: true,
        locked: false,
        transform: { x: 0.04, y: 0.82, w: 0.42, h: 0.12, opacity: 1, flipX: false, borderRadius: 8, borderWidth: 0, borderColor: '#2563eb' },
        textConfig: {
          text: 'Professor · Transmissão A/V',
          subtitle: 'Microfone roteado para Câmera Virtual',
          fontSize: 26,
          textColor: '#ffffff',
          bgColor: 'rgba(11, 13, 16, 0.76)',
          align: 'left',
        },
      },
    ],
  },
  {
    id: 'scene_app_window',
    name: 'Janela do App',
    sources: [
      {
        id: 'src_bg_3',
        name: 'Fundo Neutro',
        kind: 'color',
        visible: true,
        locked: true,
        transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
        colorConfig: { color: '#0f172a', gradientTo: '#1e293b' },
      },
      {
        id: 'src_screen_3',
        name: 'Janela Compartilhada',
        kind: 'screen',
        visible: true,
        locked: false,
        transform: { x: 0.04, y: 0.06, w: 0.68, h: 0.88, opacity: 1, flipX: false, borderRadius: 10, borderWidth: 2, borderColor: '#334155' },
      },
      {
        id: 'src_cam_3',
        name: 'Câmera Lateral',
        kind: 'webcam',
        visible: true,
        locked: false,
        transform: { x: 0.74, y: 0.06, w: 0.22, h: 0.3, opacity: 1, flipX: true, borderRadius: 10, borderWidth: 2, borderColor: '#2563eb' },
      },
      {
        id: 'src_title_3',
        name: 'Legenda Lateral',
        kind: 'text',
        visible: true,
        locked: false,
        transform: { x: 0.74, y: 0.4, w: 0.22, h: 0.18, opacity: 1, flipX: false, borderRadius: 10, borderWidth: 1, borderColor: '#334155' },
        textConfig: {
          text: 'Demonstração',
          subtitle: 'Compartilhamento de tela com áudio do sistema e voz',
          fontSize: 22,
          textColor: '#e2e8f0',
          bgColor: 'rgba(15, 23, 42, 0.85)',
          align: 'left',
        },
      },
    ],
  },
  {
    id: 'scene_app_window_2',
    name: 'Tela Inteira do PC',
    sources: [
      {
        id: 'src_screen_4',
        name: 'Monitor Principal',
        kind: 'screen',
        visible: true,
        locked: false,
        transform: { x: 0, y: 0, w: 1, h: 1, opacity: 1, flipX: false, borderRadius: 0, borderWidth: 0, borderColor: '#2563eb' },
      },
      {
        id: 'src_cam_4',
        name: 'Mini Câmera',
        kind: 'webcam',
        visible: true,
        locked: false,
        transform: { x: 0.77, y: 0.71, w: 0.2, h: 0.25, opacity: 1, flipX: true, borderRadius: 10, borderWidth: 2, borderColor: '#3b82f6' },
      },
    ],
  },
];

export function loadStudioState(): PersistedStudioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        scenes: DEFAULT_SCENES,
        activeSceneId: DEFAULT_SCENES[0].id,
        previewSceneId: DEFAULT_SCENES[1].id,
        audioChannels: DEFAULT_AUDIO_CHANNELS,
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
        : scenes[1]?.id ?? scenes[0].id;
    const audioChannels =
      Array.isArray(parsed.audioChannels) && parsed.audioChannels.length > 0
        ? parsed.audioChannels
        : DEFAULT_AUDIO_CHANNELS;
    const settings: StudioSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };

    return { scenes, activeSceneId, previewSceneId, audioChannels, settings };
  } catch {
    return {
      scenes: DEFAULT_SCENES,
      activeSceneId: DEFAULT_SCENES[0].id,
      previewSceneId: DEFAULT_SCENES[1].id,
      audioChannels: DEFAULT_AUDIO_CHANNELS,
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveStudioState(state: PersistedStudioState): void {
  try {
    // Strip transient blob object URLs on image sources before persisting
    const cleanScenes = state.scenes.map((scene) => ({
      ...scene,
      sources: scene.sources.map((src) => {
        if (src.imageUrl && src.imageUrl.startsWith('blob:')) {
          return { ...src, imageUrl: undefined };
        }
        return src;
      }),
    }));
    const payload: PersistedStudioState = {
      ...state,
      scenes: cleanScenes,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}
