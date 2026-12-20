import React, { useEffect, useRef } from 'react';
import {
  X,
  Video,
  Monitor,
  Mic,
  Volume2,
  Image as ImageIcon,
  Film,
  Type,
  Keyboard,
  Square,
  RotateCcw,
} from 'lucide-react';
import {
  AudioChannel,
  AudioFilters,
  MediaDeviceInfoSimple,
  SceneSource,
  SourceKind,
  StudioSettings,
} from '../types/studio';
import { formatDb, isLikelyVirtualCable } from '../utils/audioMath';
import { DEFAULT_AUDIO_FILTERS } from '../utils/defaults';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

const ModalFrame: React.FC<ModalFrameProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    onClick={onClose}
  >
    <div
      className={`w-full ${maxWidth} max-h-[88vh] flex flex-col bg-[#12151b] border border-[#2c3444] rounded-md shadow-2xl overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-4 px-4 py-3 border-b border-[#232833] bg-[#151921]">
        <div>
          <h3 className="text-sm font-semibold text-[#eef0f4]">{title}</h3>
          {subtitle && <p className="text-xs text-[#8491a8] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-[#222834] text-[#8491a8] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  </div>
);

/* 1. Add Source Modal */
interface AddSourceModalProps {
  onAdd: (kind: SourceKind) => void;
  onClose: () => void;
}

const SOURCE_OPTIONS: Array<{ kind: SourceKind; title: string; desc: string; icon: React.ReactNode }> = [
  { kind: 'webcam', title: 'Dispositivo de vídeo (Câmera)', desc: 'Webcam USB ou integrada em tempo real', icon: <Video className="w-4 h-4" /> },
  { kind: 'screen', title: 'Captura de tela / janela', desc: 'Compartilha tela ou aba com áudio opcional', icon: <Monitor className="w-4 h-4" /> },
  { kind: 'microphone', title: 'Entrada de áudio (Microfone)', desc: 'Microfone, interface USB ou mesa de som', icon: <Mic className="w-4 h-4" /> },
  { kind: 'virtual_keyboard', title: 'Teclado virtual', desc: 'Exibe teclas e atalhos pressionados ao vivo', icon: <Keyboard className="w-4 h-4" /> },
  { kind: 'text', title: 'Texto / Legenda', desc: 'Título da aula, rodapé ou identificação', icon: <Type className="w-4 h-4" /> },
  { kind: 'image', title: 'Imagem / Logotipo', desc: 'PNG, JPG ou WebP do seu computador', icon: <ImageIcon className="w-4 h-4" /> },
  { kind: 'video', title: 'Arquivo de vídeo local', desc: 'MP4 ou WebM com áudio integrado ao mixer', icon: <Film className="w-4 h-4" /> },
  { kind: 'color', title: 'Cor sólida / Gradiente', desc: 'Plano de fundo limpo para a cena', icon: <Square className="w-4 h-4" /> },
];

export const AddSourceModal: React.FC<AddSourceModalProps> = ({ onAdd, onClose }) => (
  <ModalFrame
    title="Adicionar fonte"
    subtitle="Escolha uma mídia para inserir na cena selecionada"
    onClose={onClose}
    maxWidth="max-w-xl"
  >
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {SOURCE_OPTIONS.map((opt) => (
        <button
          key={opt.kind}
          type="button"
          onClick={() => onAdd(opt.kind)}
          className="flex items-start gap-3 p-3 rounded bg-[#161a22] hover:bg-[#1e2430] border border-[#232833] hover:border-[#3b82f6]/60 text-left transition-colors"
        >
          <span className="p-2 rounded bg-[#1d2534] text-[#60a5fa] shrink-0">{opt.icon}</span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#eef0f4]">{opt.title}</p>
            <p className="text-[11px] text-[#8491a8] mt-0.5 leading-snug">{opt.desc}</p>
          </div>
        </button>
      ))}
    </div>
  </ModalFrame>
);

/* 2. Source Properties Modal */
interface SourcePropsModalProps {
  source: SceneSource;
  videoDevices: MediaDeviceInfoSimple[];
  audioInputDevices: MediaDeviceInfoSimple[];
  onUpdate: (patch: Partial<SceneSource>) => void;
  onBindCameraDevice: (sourceId: string, deviceId: string, label: string) => void;
  onBindScreen: (sourceId: string) => void;
  onBindVideoFile: (sourceId: string, file: File) => void;
  onBindImageFile: (sourceId: string, file: File) => void;
  onBindMicDevice: (source: SceneSource, deviceId: string, label: string) => void;
  onClose: () => void;
}

export const SourcePropsModal: React.FC<SourcePropsModalProps> = ({
  source,
  videoDevices,
  audioInputDevices,
  onUpdate,
  onBindCameraDevice,
  onBindScreen,
  onBindVideoFile,
  onBindImageFile,
  onBindMicDevice,
  onClose,
}) => {
  const isVisual = source.kind !== 'microphone' && source.kind !== 'desktop_audio';

  return (
    <ModalFrame
      title={`Propriedades — ${source.name}`}
      subtitle="Ajuste a origem da mídia e a aparência na cena"
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        <div className="space-y-1">
          <label className="text-[#a1a9b8]">Nome da fonte</label>
          <input
            type="text"
            value={source.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            className="w-full h-8 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
          />
        </div>

        {/* Source-specific bindings */}
        {source.kind === 'webcam' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <label className="text-[#eef0f4] font-medium block">Dispositivo de câmera</label>
            <select
              value={source.deviceId ?? ''}
              onChange={(e) => {
                const dev = videoDevices.find((d) => d.deviceId === e.target.value);
                onBindCameraDevice(source.id, e.target.value, dev?.label || 'Câmera');
              }}
              className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
            >
              <option value="">Câmera padrão do sistema</option>
              {videoDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Câmera ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onBindCameraDevice(source.id, source.deviceId || '', source.deviceLabel || 'Câmera')}
              className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
            >
              Iniciar / Reiniciar câmera
            </button>
          </div>
        )}

        {source.kind === 'screen' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <p className="text-[#c2c8d4]">
              Ao escolher uma guia ou tela inteira, marque <strong className="text-white">Compartilhar áudio</strong> para enviar o som do sistema direto para o mixer.
            </p>
            <button
              type="button"
              onClick={() => onBindScreen(source.id)}
              className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
            >
              Escolher tela / janela
            </button>
          </div>
        )}

        {source.kind === 'microphone' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <label className="text-[#eef0f4] font-medium block">Dispositivo de entrada</label>
            <select
              value={source.deviceId ?? ''}
              onChange={(e) => {
                const dev = audioInputDevices.find((d) => d.deviceId === e.target.value);
                onBindMicDevice(source, e.target.value, dev?.label || 'Microfone');
              }}
              className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
            >
              <option value="">Microfone padrão</option>
              {audioInputDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Entrada ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onBindMicDevice(source, source.deviceId || '', source.deviceLabel || 'Microfone')}
              className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
            >
              Conectar microfone
            </button>
          </div>
        )}

        {source.kind === 'image' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <label className="text-[#eef0f4] font-medium block">Carregar imagem local</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onBindImageFile(source.id, file);
              }}
              className="text-xs text-[#a1a9b8] file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-[#2563eb] file:text-white file:text-xs file:cursor-pointer"
            />
          </div>
        )}

        {source.kind === 'video' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <label className="text-[#eef0f4] font-medium block">Carregar vídeo (MP4 / WebM)</label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onBindVideoFile(source.id, file);
              }}
              className="text-xs text-[#a1a9b8] file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-[#2563eb] file:text-white file:text-xs file:cursor-pointer"
            />
            {source.videoName && (
              <p className="text-[11px] text-[#8491a8]">Arquivo atual: {source.videoName}</p>
            )}
          </div>
        )}

        {source.kind === 'text' && source.textConfig && (
          <div className="space-y-2.5 p-3 rounded bg-[#161a22] border border-[#232833]">
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Título principal</label>
              <input
                type="text"
                value={source.textConfig.text}
                onChange={(e) =>
                  onUpdate({ textConfig: { ...source.textConfig!, text: e.target.value } })
                }
                className="w-full h-8 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Subtítulo</label>
              <input
                type="text"
                value={source.textConfig.subtitle}
                onChange={(e) =>
                  onUpdate({ textConfig: { ...source.textConfig!, subtitle: e.target.value } })
                }
                className="w-full h-8 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[#a1a9b8]">Cor do texto</label>
                <input
                  type="color"
                  value={source.textConfig.textColor}
                  onChange={(e) =>
                    onUpdate({ textConfig: { ...source.textConfig!, textColor: e.target.value } })
                  }
                  className="w-full h-8 rounded bg-[#0b0d10] border border-[#2a313f] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#a1a9b8]">Alinhamento</label>
                <select
                  value={source.textConfig.align}
                  onChange={(e) =>
                    onUpdate({
                      textConfig: {
                        ...source.textConfig!,
                        align: e.target.value as 'left' | 'center' | 'right',
                      },
                    })
                  }
                  className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
                >
                  <option value="left">Esquerda</option>
                  <option value="center">Centro</option>
                  <option value="right">Direita</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {source.kind === 'virtual_keyboard' && source.keyboardConfig && (
          <div className="space-y-2.5 p-3 rounded bg-[#161a22] border border-[#232833]">
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Tema do teclado</label>
              <select
                value={source.keyboardConfig.theme}
                onChange={(e) =>
                  onUpdate({
                    keyboardConfig: {
                      ...source.keyboardConfig!,
                      theme: e.target.value as 'dark' | 'light' | 'blue',
                    },
                  })
                }
                className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
              >
                <option value="dark">Escuro (Estúdio)</option>
                <option value="blue">Azul Marinho</option>
                <option value="light">Claro</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-[#c2c8d4] cursor-pointer">
              <input
                type="checkbox"
                checked={source.keyboardConfig.showKeyHistory}
                onChange={(e) =>
                  onUpdate({
                    keyboardConfig: {
                      ...source.keyboardConfig!,
                      showKeyHistory: e.target.checked,
                    },
                  })
                }
              />
              Mostrar histórico de teclas pressionadas
            </label>
          </div>
        )}

        {source.kind === 'color' && source.colorConfig && (
          <div className="grid grid-cols-2 gap-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Cor inicial</label>
              <input
                type="color"
                value={source.colorConfig.color}
                onChange={(e) =>
                  onUpdate({ colorConfig: { ...source.colorConfig!, color: e.target.value } })
                }
                className="w-full h-8 rounded bg-[#0b0d10] border border-[#2a313f] cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Cor final (gradiente)</label>
              <input
                type="color"
                value={source.colorConfig.gradientTo ?? source.colorConfig.color}
                onChange={(e) =>
                  onUpdate({ colorConfig: { ...source.colorConfig!, gradientTo: e.target.value } })
                }
                className="w-full h-8 rounded bg-[#0b0d10] border border-[#2a313f] cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Visual Transform controls */}
        {isVisual && (
          <div className="space-y-3 pt-2 border-t border-[#232833]">
            <p className="text-[#eef0f4] font-medium">Aparência e transformação</p>
            <div className="space-y-1">
              <div className="flex justify-between text-[#a1a9b8]">
                <span>Opacidade</span>
                <span className="font-mono tabular">{Math.round(source.transform.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={source.transform.opacity}
                onChange={(e) =>
                  onUpdate({
                    transform: { ...source.transform, opacity: parseFloat(e.target.value) },
                  })
                }
                className="studio-slider w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[#a1a9b8]">
                  <span>Raio de borda</span>
                  <span className="font-mono tabular">{source.transform.borderRadius} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={48}
                  step={2}
                  value={source.transform.borderRadius}
                  onChange={(e) =>
                    onUpdate({
                      transform: { ...source.transform, borderRadius: Number(e.target.value) },
                    })
                  }
                  className="studio-slider w-full"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[#a1a9b8]">
                  <span>Espessura da borda</span>
                  <span className="font-mono tabular">{source.transform.borderWidth} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={1}
                  value={source.transform.borderWidth}
                  onChange={(e) =>
                    onUpdate({
                      transform: { ...source.transform, borderWidth: Number(e.target.value) },
                    })
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[#c2c8d4] cursor-pointer">
              <input
                type="checkbox"
                checked={source.transform.flipX}
                onChange={(e) =>
                  onUpdate({ transform: { ...source.transform, flipX: e.target.checked } })
                }
              />
              Espelhar horizontalmente (útil para webcam)
            </label>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-medium transition-colors"
          >
            Concluir
          </button>
        </div>
      </div>
    </ModalFrame>
  );
};

/* 3. Audio Filters & EQ Modal */
interface AudioFiltersModalProps {
  channel: AudioChannel;
  onUpdate: (patch: Partial<AudioChannel>) => void;
  onClose: () => void;
}

export const AudioFiltersModal: React.FC<AudioFiltersModalProps> = ({
  channel,
  onUpdate,
  onClose,
}) => {
  const updateFilters = (patch: Partial<AudioFilters>) => {
    onUpdate({ filters: { ...channel.filters, ...patch } });
  };

  return (
    <ModalFrame
      title={`Filtros e EQ — ${channel.name}`}
      subtitle="Processamento Web Audio em tempo real aplicado antes do envio ao Meet/Zoom"
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex items-center gap-2 p-2.5 rounded bg-[#161a22] border border-[#232833] cursor-pointer text-[#e2e8f0]">
            <input
              type="checkbox"
              checked={channel.filters.noiseFilterEnabled}
              onChange={(e) => updateFilters({ noiseFilterEnabled: e.target.checked })}
            />
            <span>Corte de graves (85 Hz)</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded bg-[#161a22] border border-[#232833] cursor-pointer text-[#e2e8f0]">
            <input
              type="checkbox"
              checked={channel.filters.compressorEnabled}
              onChange={(e) => updateFilters({ compressorEnabled: e.target.checked })}
            />
            <span>Compressor / Limitador</span>
          </label>
        </div>

        {/* 3-Band EQ */}
        <div className="p-3 rounded bg-[#161a22] border border-[#232833] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#eef0f4]">Equalizador de 3 bandas</span>
            <button
              type="button"
              onClick={() => updateFilters({ eqLowDb: 0, eqMidDb: 0, eqHighDb: 0 })}
              className="flex items-center gap-1 text-[11px] text-[#8491a8] hover:text-white"
            >
              <RotateCcw className="w-3 h-3" />
              Zerar EQ
            </button>
          </div>

          {[
            { label: 'Graves (120 Hz)', key: 'eqLowDb' as const, val: channel.filters.eqLowDb },
            { label: 'Médios (1,1 kHz)', key: 'eqMidDb' as const, val: channel.filters.eqMidDb },
            { label: 'Agudos (7,5 kHz)', key: 'eqHighDb' as const, val: channel.filters.eqHighDb },
          ].map((band) => (
            <div key={band.key} className="space-y-1">
              <div className="flex justify-between text-[#a1a9b8]">
                <span>{band.label}</span>
                <span className="font-mono tabular text-[#e2e8f0]">{formatDb(band.val)}</span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={band.val}
                onChange={(e) => updateFilters({ [band.key]: parseFloat(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          ))}
        </div>

        {/* Pan & Sync delay */}
        <div className="p-3 rounded bg-[#161a22] border border-[#232833] space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between text-[#a1a9b8]">
              <span>Balanço estéreo (Pan)</span>
              <span className="font-mono tabular text-[#e2e8f0]">
                {channel.pan === 0
                  ? 'Centro'
                  : channel.pan < 0
                  ? `${Math.round(Math.abs(channel.pan) * 100)}% E`
                  : `${Math.round(channel.pan * 100)}% D`}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={channel.pan}
              onChange={(e) => onUpdate({ pan: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[#a1a9b8]">
              <span>Atraso de sincronia (Lip-sync)</span>
              <span className="font-mono tabular text-[#93c5fd]">{channel.filters.delayMs} ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={500}
              step={10}
              value={channel.filters.delayMs}
              onChange={(e) => updateFilters({ delayMs: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <p className="text-[11px] text-[#6e7787]">
              Atrasa este canal em milissegundos para alinhar a voz com a câmera virtual ou tela compartilhada.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => updateFilters({ ...DEFAULT_AUDIO_FILTERS })}
            className="text-xs text-[#8491a8] hover:text-white"
          >
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-medium transition-colors"
          >
            Concluir
          </button>
        </div>
      </div>
    </ModalFrame>
  );
};

/* 4. Studio Settings Modal */
interface SettingsModalProps {
  settings: StudioSettings;
  outputDevices: MediaDeviceInfoSimple[];
  onUpdate: (patch: Partial<StudioSettings>) => void;
  onResetWorkspace: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  outputDevices,
  onUpdate,
  onResetWorkspace,
  onClose,
}) => (
  <ModalFrame
    title="Configurações do StreamSync"
    subtitle="Resolução de saída, taxa de quadros e destino do barramento de áudio virtual"
    onClose={onClose}
  >
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[#a1a9b8]">Resolução da cena</label>
          <select
            value={`${settings.resolutionWidth}x${settings.resolutionHeight}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              onUpdate({ resolutionWidth: w, resolutionHeight: h });
            }}
            className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
          >
            <option value="1280x720">1280 × 720 (HD 720p)</option>
            <option value="1920x1080">1920 × 1080 (Full HD)</option>
            <option value="854x480">854 × 480 (SD leve)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[#a1a9b8]">Taxa de quadros (FPS)</label>
          <select
            value={settings.fps}
            onChange={(e) => onUpdate({ fps: Number(e.target.value) as 30 | 60 })}
            className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
          >
            <option value={30}>30 FPS (Estável)</option>
            <option value={60}>60 FPS (Fluido)</option>
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[#a1a9b8]">Destino padrão de áudio virtual (Meet/Zoom)</label>
        <select
          value={settings.virtualAudioOutputDeviceId}
          onChange={(e) => {
            const dev = outputDevices.find((d) => d.deviceId === e.target.value);
            onUpdate({
              virtualAudioOutputDeviceId: e.target.value,
              virtualAudioOutputLabel: dev?.label || 'Saída padrão do sistema',
            });
          }}
          className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
        >
          <option value="default">Saída padrão do sistema</option>
          {outputDevices
            .filter((d) => d.deviceId !== 'default')
            .map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Saída ${d.deviceId.slice(0, 6)}`}
                {isLikelyVirtualCable(d.label) ? ' (Cabo Virtual)' : ''}
              </option>
            ))}
        </select>
      </div>

      <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
        <label className="flex items-center gap-2 text-[#e2e8f0] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.autoRouteNewAudioToVirtual}
            onChange={(e) => onUpdate({ autoRouteNewAudioToVirtual: e.target.checked })}
          />
          Rotear novas fontes de áudio automaticamente para a Câmera Virtual
        </label>
        <p className="text-[11px] text-[#6e7787] pl-5">
          Garante que microfones, vídeos ou capturas de tela adicionadas sejam ouvidos imediatamente nas chamadas.
        </p>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#232833]">
        <button
          type="button"
          onClick={onResetWorkspace}
          className="text-xs text-[#f87171] hover:text-[#fca5a5]"
        >
          Restaurar cenas padrão
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-medium transition-colors"
        >
          Salvar e fechar
        </button>
      </div>
    </div>
  </ModalFrame>
);

/* 5. Virtual Camera Live A/V Verification Preview Modal (optional quick check) */
interface VirtualCamPreviewModalProps {
  stream: MediaStream | null;
  outputLabel: string;
  onClose: () => void;
}

export const VirtualCamPreviewModal: React.FC<VirtualCamPreviewModalProps> = ({
  stream,
  outputLabel,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el && stream) {
      el.srcObject = stream;
      void el.play().catch(() => {});
    }
    return () => {
      if (el) el.srcObject = null;
    };
  }, [stream]);

  const videoTracks = stream?.getVideoTracks().length ?? 0;
  const audioTracks = stream?.getAudioTracks().length ?? 0;

  return (
    <ModalFrame
      title="Saída da Câmera Virtual (A/V)"
      subtitle={`Vídeo + áudio sincronizados · Destino: ${outputLabel}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-3 text-xs">
        <div className="relative aspect-video bg-black border border-[#232833] rounded overflow-hidden">
          <video ref={videoRef} muted playsInline className="w-full h-full object-contain" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[#a1a9b8]">
          <span>
            Faixas no fluxo combinado: <strong className="text-white font-mono">{videoTracks} vídeo</strong> · <strong className="text-[#60a5fa] font-mono">{audioTracks} áudio</strong>
          </span>
          <span className="flex items-center gap-1 text-[#4ade80]">
            <Volume2 className="w-3.5 h-3.5" />
            Pronto para Meet / Zoom / Gravação
          </span>
        </div>
      </div>
    </ModalFrame>
  );
};
