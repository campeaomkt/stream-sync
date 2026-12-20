import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Video,
  Monitor,
  AppWindow,
  Gamepad2,
  Mic,
  Volume2,
  Volume1,
  Image as ImageIcon,
  Film,
  Type,
  Keyboard,
  Square,
  RotateCcw,
  Presentation,
  Layers,
  Globe,
  Sparkles,
  Circle,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AudioChannel,
  AudioFilters,
  MediaDeviceInfoSimple,
  Scene,
  SceneSource,
  SourceKind,
} from '../types/studio';
import { formatDb } from '../utils/audioMath';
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

/* 1. Complete OBS-style Add Source Modal */
interface AddSourceModalProps {
  onAdd: (kind: SourceKind) => void;
  onClose: () => void;
}

const SOURCE_OPTIONS: Array<{
  kind: SourceKind;
  title: string;
  desc: string;
  icon: React.ReactNode;
  highlight?: boolean;
}> = [
  {
    kind: 'monitor',
    title: 'Captura de monitor',
    desc: 'Tela inteira do PC com opção de áudio do sistema',
    icon: <Monitor className="w-4 h-4" />,
    highlight: true,
  },
  {
    kind: 'window',
    title: 'Captura de janela',
    desc: 'Compartilha a janela de um aplicativo específico',
    icon: <AppWindow className="w-4 h-4" />,
    highlight: true,
  },
  {
    kind: 'game',
    title: 'Captura de jogo',
    desc: 'Captura janela ou tela em alta taxa de quadros',
    icon: <Gamepad2 className="w-4 h-4" />,
  },
  {
    kind: 'webcam',
    title: 'Dispositivo de captura de vídeo',
    desc: 'Webcam USB, câmera integrada ou placa de captura',
    icon: <Video className="w-4 h-4" />,
  },
  {
    kind: 'microphone',
    title: 'Captura de entrada de áudio',
    desc: 'Microfone, interface USB ou mesa de som',
    icon: <Mic className="w-4 h-4" />,
  },
  {
    kind: 'desktop_audio',
    title: 'Captura de saída de áudio',
    desc: 'Áudio do desktop / alto-falantes para o mixer',
    icon: <Volume2 className="w-4 h-4" />,
  },
  {
    kind: 'app_audio',
    title: 'Captura de áudio de aplicativo',
    desc: 'Captura o som isolado de uma aba ou programa',
    icon: <Volume1 className="w-4 h-4" />,
  },
  {
    kind: 'slideshow',
    title: 'Apresentação de slides',
    desc: 'Várias imagens com troca automática ou manual',
    icon: <Presentation className="w-4 h-4" />,
  },
  {
    kind: 'scene_ref',
    title: 'Cena',
    desc: 'Incorpora outra cena dentro da cena atual',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    kind: 'color',
    title: 'Cor',
    desc: 'Fundo sólido ou gradiente personalizável',
    icon: <Square className="w-4 h-4" />,
  },
  {
    kind: 'image',
    title: 'Imagem',
    desc: 'PNG, JPG, WebP ou logotipo do seu computador',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    kind: 'video',
    title: 'Mídia',
    desc: 'Vídeo local (MP4 / WebM) com áudio integrado',
    icon: <Film className="w-4 h-4" />,
  },
  {
    kind: 'browser',
    title: 'Navegador',
    desc: 'Referência de URL ou guia web para sobreposição',
    icon: <Globe className="w-4 h-4" />,
  },
  {
    kind: 'text',
    title: 'Texto (GDI+)',
    desc: 'Título da aula, legenda ou lower-third',
    icon: <Type className="w-4 h-4" />,
  },
  {
    kind: 'virtual_keyboard',
    title: 'Teclado virtual',
    desc: 'Mostra teclas e atalhos pressionados ao vivo',
    icon: <Keyboard className="w-4 h-4" />,
  },
  {
    kind: 'glow',
    title: 'Glow',
    desc: 'Brilho colorido em volta de uma área da cena',
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    kind: 'shadow',
    title: 'Shadow',
    desc: 'Sombra suave para destacar janelas e câmeras',
    icon: <Circle className="w-4 h-4" />,
  },
  {
    kind: 'stroke',
    title: 'Stroke',
    desc: 'Moldura / contorno limpo sobre qualquer fonte',
    icon: <Square className="w-4 h-4" />,
  },
];

export const AddSourceModal: React.FC<AddSourceModalProps> = ({ onAdd, onClose }) => {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SOURCE_OPTIONS;
    return SOURCE_OPTIONS.filter(
      (o) => o.title.toLowerCase().includes(q) || o.desc.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <ModalFrame
      title="Adicionar fonte"
      subtitle="Escolha o tipo de fonte no estilo OBS para adicionar à cena atual"
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#6e7787] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar fontes..."
            className="w-full h-8 pl-8 pr-2.5 rounded bg-[#0e1116] border border-[#2a313f] text-xs text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
          />
        </div>

        <div className="flex flex-col divide-y divide-[#1e232e] border border-[#232833] rounded bg-[#151921] overflow-hidden">
          {filtered.map((opt) => (
            <button
              key={opt.kind}
              type="button"
              onClick={() => onAdd(opt.kind)}
              className={`flex items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#2563eb] hover:text-white group ${
                opt.highlight ? 'bg-[#192234]' : ''
              }`}
            >
              <span
                className={`shrink-0 ${
                  opt.highlight ? 'text-[#60a5fa] group-hover:text-white' : 'text-[#c2c8d4] group-hover:text-white'
                }`}
              >
                {opt.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-[#eef0f4] group-hover:text-white truncate">
                  {opt.title}
                </p>
                <p className="text-[11px] text-[#7f8ca3] group-hover:text-white/80 truncate">
                  {opt.desc}
                </p>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-[#6e7787]">
              Nenhuma fonte encontrada para "{query}".
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
};

/* 2. Source Properties Modal */
interface SourcePropsModalProps {
  source: SceneSource;
  allScenes: Scene[];
  currentSceneId: string;
  videoDevices: MediaDeviceInfoSimple[];
  audioInputDevices: MediaDeviceInfoSimple[];
  onUpdate: (patch: Partial<SceneSource>) => void;
  onBindCameraDevice: (sourceId: string, deviceId: string, label: string) => void;
  onBindCapture: (sourceId: string, surface: 'monitor' | 'window' | 'browser' | 'any') => void;
  onBindDesktopAudio: (source: SceneSource) => void;
  onBindVideoFile: (sourceId: string, file: File) => void;
  onBindImageFile: (sourceId: string, file: File) => void;
  onBindSlidesFiles: (sourceId: string, files: FileList) => void;
  onBindMicDevice: (source: SceneSource, deviceId: string, label: string) => void;
  onClose: () => void;
}

export const SourcePropsModal: React.FC<SourcePropsModalProps> = ({
  source,
  allScenes,
  currentSceneId,
  videoDevices,
  audioInputDevices,
  onUpdate,
  onBindCameraDevice,
  onBindCapture,
  onBindDesktopAudio,
  onBindVideoFile,
  onBindImageFile,
  onBindSlidesFiles,
  onBindMicDevice,
  onClose,
}) => {
  const isVisual =
    source.kind !== 'microphone' &&
    source.kind !== 'desktop_audio' &&
    source.kind !== 'app_audio';

  const otherScenes = allScenes.filter((s) => s.id !== currentSceneId);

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

        {/* Captura de monitor / janela / jogo */}
        {(source.kind === 'monitor' ||
          source.kind === 'window' ||
          source.kind === 'game' ||
          source.kind === 'screen') && (
          <div className="space-y-2.5 p-3 rounded bg-[#161a22] border border-[#232833]">
            <p className="text-[#c2c8d4] leading-relaxed">
              {source.kind === 'monitor'
                ? 'Selecione qual monitor inteiro deseja capturar. Marque "Compartilhar áudio do sistema" na janela do navegador para enviar o som do PC ao mixer.'
                : source.kind === 'window'
                ? 'Selecione a janela de aplicativo desejada (Zoom, PowerPoint, VS Code, navegador etc.).'
                : 'Escolha a janela ou tela para captura de alta fluidez com áudio.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onBindCapture(
                    source.id,
                    source.kind === 'monitor'
                      ? 'monitor'
                      : source.kind === 'window'
                      ? 'window'
                      : 'any'
                  )
                }
                className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
              >
                {source.kind === 'monitor'
                  ? 'Capturar monitor'
                  : source.kind === 'window'
                  ? 'Capturar janela'
                  : 'Selecionar captura'}
              </button>
              <button
                type="button"
                onClick={() => onBindCapture(source.id, 'browser')}
                className="px-3 py-1.5 rounded bg-[#1e2430] hover:bg-[#2a3242] border border-[#2f3849] text-[#e2e8f0] font-medium transition-colors"
              >
                Capturar guia (com áudio)
              </button>
            </div>
          </div>
        )}

        {/* Áudio do desktop / aplicativo */}
        {(source.kind === 'desktop_audio' || source.kind === 'app_audio') && (
          <div className="space-y-2.5 p-3 rounded bg-[#161a22] border border-[#232833]">
            <p className="text-[#c2c8d4] leading-relaxed">
              Clique abaixo e marque <strong className="text-white">Compartilhar áudio</strong> no seletor do navegador para alimentar este canal diretamente no Mixer e na Câmera Virtual A/V.
            </p>
            <button
              type="button"
              onClick={() => onBindDesktopAudio(source)}
              className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
            >
              Capturar áudio agora
            </button>
          </div>
        )}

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
              onClick={() =>
                onBindCameraDevice(source.id, source.deviceId || '', source.deviceLabel || 'Câmera')
              }
              className="px-3 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-medium transition-colors"
            >
              Iniciar / Reiniciar câmera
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
              onClick={() =>
                onBindMicDevice(source, source.deviceId || '', source.deviceLabel || 'Microfone')
              }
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

        {source.kind === 'slideshow' && source.slideshowConfig && (
          <div className="space-y-3 p-3 rounded bg-[#161a22] border border-[#232833]">
            <div className="space-y-1">
              <label className="text-[#eef0f4] font-medium block">
                Adicionar imagens (selecione várias)
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onBindSlidesFiles(source.id, e.target.files);
                  }
                }}
                className="text-xs text-[#a1a9b8] file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:bg-[#2563eb] file:text-white file:text-xs file:cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-[#a1a9b8]">
              <span>Slides carregados: {source.slideshowConfig.images.length}</span>
              {source.slideshowConfig.images.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      slideshowConfig: {
                        ...source.slideshowConfig!,
                        images: [],
                        currentIndex: 0,
                      },
                    })
                  }
                  className="flex items-center gap-1 text-[#f87171] hover:text-[#fca5a5]"
                >
                  <Trash2 className="w-3 h-3" />
                  Limpar slides
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[#a1a9b8]">Intervalo (seg)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={source.slideshowConfig.intervalSec}
                  onChange={(e) =>
                    onUpdate({
                      slideshowConfig: {
                        ...source.slideshowConfig!,
                        intervalSec: Math.max(1, Number(e.target.value) || 5),
                      },
                    })
                  }
                  className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] font-mono tabular text-[#eef0f4]"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-[#c2c8d4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={source.slideshowConfig.autoPlay}
                  onChange={(e) =>
                    onUpdate({
                      slideshowConfig: {
                        ...source.slideshowConfig!,
                        autoPlay: e.target.checked,
                      },
                    })
                  }
                />
                Troca automática
              </label>
            </div>
          </div>
        )}

        {source.kind === 'scene_ref' && (
          <div className="space-y-2 p-3 rounded bg-[#161a22] border border-[#232833]">
            <label className="text-[#eef0f4] font-medium block">Cena incorporada</label>
            <select
              value={source.refSceneId ?? ''}
              onChange={(e) => onUpdate({ refSceneId: e.target.value })}
              className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
            >
              <option value="">Selecione outra cena...</option>
              {otherScenes.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
            {otherScenes.length === 0 && (
              <p className="text-[11px] text-[#7f8ca3]">
                Crie uma segunda cena no painel Cenas para incorporá-la aqui.
              </p>
            )}
          </div>
        )}

        {source.kind === 'browser' && source.browserConfig && (
          <div className="space-y-2.5 p-3 rounded bg-[#161a22] border border-[#232833]">
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">URL de referência</label>
              <input
                type="url"
                value={source.browserConfig.url}
                placeholder="https://..."
                onChange={(e) =>
                  onUpdate({
                    browserConfig: { ...source.browserConfig!, url: e.target.value },
                  })
                }
                className="w-full h-8 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#a1a9b8]">Rótulo</label>
              <input
                type="text"
                value={source.browserConfig.label}
                onChange={(e) =>
                  onUpdate({
                    browserConfig: { ...source.browserConfig!, label: e.target.value },
                  })
                }
                className="w-full h-8 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-[#eef0f4]"
              />
            </div>
          </div>
        )}

        {(source.kind === 'glow' || source.kind === 'shadow' || source.kind === 'stroke') &&
          source.effectConfig && (
            <div className="space-y-3 p-3 rounded bg-[#161a22] border border-[#232833]">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#a1a9b8]">Cor</label>
                  <input
                    type="color"
                    value={source.effectConfig.color}
                    onChange={(e) =>
                      onUpdate({
                        effectConfig: { ...source.effectConfig!, color: e.target.value },
                      })
                    }
                    className="w-full h-8 rounded bg-[#0b0d10] border border-[#2a313f] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#a1a9b8]">Espessura / Alcance</label>
                  <input
                    type="number"
                    min={2}
                    max={80}
                    value={source.effectConfig.spread}
                    onChange={(e) =>
                      onUpdate({
                        effectConfig: {
                          ...source.effectConfig!,
                          spread: Math.max(2, Math.min(80, Number(e.target.value) || 12)),
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded bg-[#0b0d10] border border-[#2a313f] font-mono tabular text-[#eef0f4]"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[#a1a9b8]">
                  <span>Intensidade</span>
                  <span className="font-mono tabular">{source.effectConfig.intensity}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={source.effectConfig.intensity}
                  onChange={(e) =>
                    onUpdate({
                      effectConfig: {
                        ...source.effectConfig!,
                        intensity: Number(e.target.value),
                      },
                    })
                  }
                  className="studio-slider w-full"
                />
              </div>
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
              Espelhar horizontalmente
            </label>

            <div className="space-y-2 pt-2 border-t border-[#232833]">
              <div className="flex items-center justify-between">
                <p className="text-[#eef0f4] font-medium">Recorte (Alt + arrastar bordas)</p>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      transform: {
                        ...source.transform,
                        crop: { left: 0, right: 0, top: 0, bottom: 0 },
                      },
                    })
                  }
                  className="text-[11px] text-[#8491a8] hover:text-white"
                >
                  Zerar recorte
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { key: 'left', label: 'Esquerda' },
                    { key: 'right', label: 'Direita' },
                    { key: 'top', label: 'Topo' },
                    { key: 'bottom', label: 'Base' },
                  ] as const
                ).map((side) => {
                  const val = Math.round((source.transform.crop?.[side.key] ?? 0) * 100);
                  return (
                    <div key={side.key} className="space-y-1">
                      <div className="flex justify-between text-[#a1a9b8]">
                        <span>{side.label}</span>
                        <span className="font-mono tabular">{val}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={45}
                        step={1}
                        value={val}
                        onChange={(e) => {
                          const prevCrop = source.transform.crop ?? {
                            left: 0,
                            right: 0,
                            top: 0,
                            bottom: 0,
                          };
                          onUpdate({
                            transform: {
                              ...source.transform,
                              crop: {
                                ...prevCrop,
                                [side.key]: Number(e.target.value) / 100,
                              },
                            },
                          });
                        }}
                        className="studio-slider w-full"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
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

/* 4. Virtual Camera Live A/V Verification Preview Modal */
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
