export type SourceKind =
  | 'monitor'
  | 'window'
  | 'game'
  | 'screen'
  | 'webcam'
  | 'microphone'
  | 'desktop_audio'
  | 'app_audio'
  | 'slideshow'
  | 'scene_ref'
  | 'color'
  | 'image'
  | 'video'
  | 'browser'
  | 'text'
  | 'virtual_keyboard'
  | 'glow'
  | 'shadow'
  | 'stroke';

export type TransitionType = 'fade' | 'cut' | 'slide' | 'zoom';

export type ActiveTab = 'studio' | 'routing' | 'guide';

export type MixerViewMode = 'vertical' | 'horizontal';

export interface SourceCrop {
  left: number; // 0..0.9 fraction cropped from left
  right: number; // 0..0.9 fraction cropped from right
  top: number; // 0..0.9 fraction cropped from top
  bottom: number; // 0..0.9 fraction cropped from bottom
}

export interface SceneTransform {
  x: number; // 0..1 relative to canvas width
  y: number; // 0..1 relative to canvas height
  w: number; // 0..1 relative width
  h: number; // 0..1 relative height
  opacity: number; // 0..1
  flipX: boolean;
  borderRadius: number; // px on 1280x720 base
  borderWidth: number;
  borderColor: string;
  crop?: SourceCrop;
}

export interface TextOverlayConfig {
  text: string;
  subtitle: string;
  fontSize: number;
  textColor: string;
  bgColor: string;
  align: 'left' | 'center' | 'right';
}

export interface ColorSourceConfig {
  color: string;
  gradientTo?: string;
}

export interface KeyboardOverlayConfig {
  theme: 'dark' | 'light' | 'blue';
  showKeyHistory: boolean;
  label: string;
}

export interface SlideshowConfig {
  images: string[]; // data URLs
  intervalSec: number;
  currentIndex: number;
  autoPlay: boolean;
}

export interface BrowserSourceConfig {
  url: string;
  label: string;
  bgColor: string;
}

export interface EffectOverlayConfig {
  color: string;
  intensity: number; // 0..100
  spread: number; // px
}

export interface SceneSource {
  id: string;
  name: string;
  kind: SourceKind;
  visible: boolean;
  locked: boolean;
  transform: SceneTransform;
  deviceId?: string;
  deviceLabel?: string;
  imageUrl?: string;
  videoName?: string;
  refSceneId?: string;
  textConfig?: TextOverlayConfig;
  colorConfig?: ColorSourceConfig;
  keyboardConfig?: KeyboardOverlayConfig;
  slideshowConfig?: SlideshowConfig;
  browserConfig?: BrowserSourceConfig;
  effectConfig?: EffectOverlayConfig;
  audioChannelId?: string;
}

export interface Scene {
  id: string;
  name: string;
  sources: SceneSource[];
}

export interface AudioFilters {
  noiseFilterEnabled: boolean;
  compressorEnabled: boolean;
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  delayMs: number;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
}

export interface AudioChannel {
  id: string;
  name: string;
  kind: 'microphone' | 'desktop_audio' | 'media_audio' | 'test_tone';
  isGlobal: boolean;
  globalSlot?: 'desktop1' | 'desktop2' | 'mic1' | 'mic2' | 'mic3' | 'mic4';
  linkedSourceId?: string;
  deviceId?: string;
  deviceLabel?: string;
  volumeDb: number;
  muted: boolean;
  pan: number;
  sendToVirtualCam: boolean;
  sendToMonitor: boolean;
  sendToRecord: boolean;
  filters: AudioFilters;
  hidden?: boolean;
}

export interface GlobalAudioDeviceConfig {
  desktop1: string; // 'default' | 'disabled' | deviceId
  desktop2: string;
  mic1: string;
  mic2: string;
  mic3: string;
  mic4: string;
}

export interface HotkeyBindings {
  startRecording: string;
  stopRecording: string;
  startVirtualCam: string;
  stopVirtualCam: string;
  toggleStudioMode: string;
  toggleDesktopMute: string;
  toggleMicMute: string;
  triggerTransition: string;
}

export interface AccessibilityColors {
  enabled: boolean;
  sourceSelected: string;
  sourceCrop: string;
  sourceHover: string;
  meterLow: string;
  meterMid: string;
  meterHigh: string;
}

export interface StudioSettings {
  // Geral
  language: string;
  confirmStartStream: boolean;
  confirmStopStream: boolean;
  confirmStopRecord: boolean;
  autoRecordOnStream: boolean;
  keepRecordingOnStreamStop: boolean;
  snapEnabled: boolean;
  snapSensitivityPx: number;
  snapToScreenEdges: boolean;
  snapToOtherSources: boolean;

  // Aparência
  theme: 'yami' | 'grafite' | 'meia-noite';
  fontScale: number; // 10..13 (px base feel)
  density: 'classica' | 'compacta' | 'normal' | 'confortavel';

  // Transmissão
  streamService: string;
  streamServer: string;
  streamKey: string;
  ignoreServiceRecommendations: boolean;

  // Saída
  outputMode: 'simples' | 'avancado';
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  videoEncoder: 'vp9' | 'vp8' | 'h264';
  audioEncoder: 'opus';
  recordingQuality: 'same' | 'high' | 'indistinguishable';
  recordingFormat: 'webm-vp9' | 'webm-vp8' | 'mp4';
  recordingAudioTrack: number; // 1..6
  filenamePattern: string; // e.g. %CCYY-%MM-%DD %hh-%mm-%ss
  overwriteExisting: boolean;

  // Áudio
  sampleRate: 44100 | 48000;
  audioChannelsMode: 'stereo' | 'mono';
  globalAudio: GlobalAudioDeviceConfig;
  meterDecayRate: 'fast' | 'medium' | 'slow';
  peakMeterType: 'sample' | 'true';
  virtualAudioOutputDeviceId: string;
  virtualAudioOutputLabel: string;
  monitorOutputDeviceId: string;
  monitorOutputLabel: string;
  masterVirtualGainDb: number;
  masterVirtualMuted: boolean;
  autoRouteNewAudioToVirtual: boolean;

  // Vídeo
  baseWidth: number;
  baseHeight: number;
  resolutionWidth: number;
  resolutionHeight: number;
  downscaleFilter: 'bilinear' | 'bicubic' | 'lanczos';
  fps: 24 | 30 | 50 | 60;
  colorRange: 'limited' | 'full';

  // Atraso de transmissão
  streamDelayEnabled: boolean;
  streamDelaySec: number;

  // UI
  transitionType: TransitionType;
  transitionDurationMs: number;
  studioMode: boolean;
  mixerViewMode: MixerViewMode;

  // Teclas de atalho
  hotkeys: HotkeyBindings;

  // Acessibilidade
  accessibility: AccessibilityColors;
}

export interface PersistedStudioState {
  scenes: Scene[];
  activeSceneId: string;
  previewSceneId: string;
  audioChannels: AudioChannel[];
  settings: StudioSettings;
}

export interface AudioMeterReading {
  leftDb: number;
  rightDb: number;
  peakDb: number;
  clipping: boolean;
}

export interface RecordedClip {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  createdAt: string;
}

export interface MediaDeviceInfoSimple {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}
