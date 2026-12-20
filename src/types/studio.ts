export type SourceKind =
  | 'webcam'
  | 'screen'
  | 'microphone'
  | 'desktop_audio'
  | 'image'
  | 'video'
  | 'text'
  | 'virtual_keyboard'
  | 'color';

export type TransitionType = 'fade' | 'cut' | 'slide' | 'zoom';

export type ActiveTab = 'studio' | 'routing' | 'guide';

export type MixerViewMode = 'vertical' | 'horizontal';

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

export interface SceneSource {
  id: string;
  name: string;
  kind: SourceKind;
  visible: boolean;
  locked: boolean;
  transform: SceneTransform;
  // Device / asset bindings (non-serializable runtime streams stored separately)
  deviceId?: string;
  deviceLabel?: string;
  imageUrl?: string; // data URL or object URL
  videoName?: string;
  textConfig?: TextOverlayConfig;
  colorConfig?: ColorSourceConfig;
  keyboardConfig?: KeyboardOverlayConfig;
  // Link to an audio channel when the source produces audio
  audioChannelId?: string;
}

export interface Scene {
  id: string;
  name: string;
  sources: SceneSource[];
}

export interface AudioFilters {
  noiseFilterEnabled: boolean; // 80Hz high-pass + gentle low-pass
  compressorEnabled: boolean; // Voice limiter/compressor
  eqLowDb: number; // -12..+12 dB (120Hz lowshelf)
  eqMidDb: number; // -12..+12 dB (1kHz peaking)
  eqHighDb: number; // -12..+12 dB (8kHz highshelf)
  delayMs: number; // 0..500 ms lip-sync delay
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
}

export interface AudioChannel {
  id: string;
  name: string;
  kind: 'microphone' | 'desktop_audio' | 'media_audio' | 'test_tone';
  isGlobal: boolean; // Available across all scenes
  linkedSourceId?: string;
  deviceId?: string;
  deviceLabel?: string;
  volumeDb: number; // -60 to +6 dB
  muted: boolean;
  pan: number; // -1 to +1
  // Independent StreamSync routing buses
  sendToVirtualCam: boolean; // THE key feature: sends audio with Virtual Camera to Meet/Zoom!
  sendToMonitor: boolean; // Sends audio to user's headphones
  sendToRecord: boolean; // Sends audio to MediaRecorder
  filters: AudioFilters;
  hidden?: boolean;
}

export interface StudioSettings {
  resolutionWidth: number;
  resolutionHeight: number;
  fps: 30 | 60;
  transitionType: TransitionType;
  transitionDurationMs: number;
  studioMode: boolean;
  virtualAudioOutputDeviceId: string;
  virtualAudioOutputLabel: string;
  monitorOutputDeviceId: string;
  monitorOutputLabel: string;
  masterVirtualGainDb: number;
  masterVirtualMuted: boolean;
  mixerViewMode: MixerViewMode;
  autoRouteNewAudioToVirtual: boolean;
  sampleRate: 44100 | 48000;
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
