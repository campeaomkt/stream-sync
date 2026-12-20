import React, { useMemo, useState } from 'react';
import {
  X,
  Settings,
  Palette,
  Radio,
  HardDrive,
  Volume2,
  Monitor,
  Keyboard,
  Accessibility,
  Wrench,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  GlobalAudioDeviceConfig,
  HotkeyBindings,
  MediaDeviceInfoSimple,
  StudioSettings,
} from '../types/studio';
import { DEFAULT_SETTINGS } from '../utils/defaults';
import { isLikelyVirtualCable } from '../utils/audioMath';

type SettingsTab =
  | 'geral'
  | 'aparencia'
  | 'transmissao'
  | 'saida'
  | 'audio'
  | 'video'
  | 'atalhos'
  | 'acessibilidade'
  | 'avancado';

interface ObsSettingsModalProps {
  settings: StudioSettings;
  audioInputDevices: MediaDeviceInfoSimple[];
  audioOutputDevices: MediaDeviceInfoSimple[];
  initialTab?: SettingsTab;
  onApply: (next: StudioSettings) => void;
  onCaptureDesktopAudio: () => void;
  onResetWorkspace: () => void;
  onClose: () => void;
}

const NAV_ITEMS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: 'geral', label: 'Geral', icon: <Settings className="w-4 h-4" /> },
  { id: 'aparencia', label: 'Aparência', icon: <Palette className="w-4 h-4" /> },
  { id: 'transmissao', label: 'Transmissão', icon: <Radio className="w-4 h-4" /> },
  { id: 'saida', label: 'Saída', icon: <HardDrive className="w-4 h-4" /> },
  { id: 'audio', label: 'Áudio', icon: <Volume2 className="w-4 h-4" /> },
  { id: 'video', label: 'Vídeo', icon: <Monitor className="w-4 h-4" /> },
  { id: 'atalhos', label: 'Teclas de atalho', icon: <Keyboard className="w-4 h-4" /> },
  { id: 'acessibilidade', label: 'Acessibilidade', icon: <Accessibility className="w-4 h-4" /> },
  { id: 'avancado', label: 'Avançado', icon: <Wrench className="w-4 h-4" /> },
];

const HOTKEY_ROWS: Array<{ key: keyof HotkeyBindings; label: string }> = [
  { key: 'startRecording', label: 'Iniciar gravação *' },
  { key: 'stopRecording', label: 'Interromper gravação *' },
  { key: 'startVirtualCam', label: 'Iniciar câmera virtual A/V *' },
  { key: 'stopVirtualCam', label: 'Interromper câmera virtual A/V *' },
  { key: 'toggleStudioMode', label: 'Alternar modo estúdio *' },
  { key: 'toggleDesktopMute', label: 'Silenciar/ativar Áudio do desktop *' },
  { key: 'toggleMicMute', label: 'Silenciar/ativar Mic/Aux *' },
  { key: 'triggerTransition', label: 'Executar transição de cena' },
];

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#181c24] border border-[#262d3b] rounded p-4 space-y-3">
      <h4 className="text-xs font-semibold text-[#eef0f4] pb-1.5 border-b border-[#262d3b]">
        {title}
      </h4>
      {children}
    </div>
  );
}

function FieldRow({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] items-center gap-2 text-xs">
      <span className="text-[#c2c8d4] sm:text-right pr-2">{label}</span>
      <div className="space-y-1 min-w-0">
        {children}
        {hint && <p className="text-[11px] text-[#7f8ca3]">{hint}</p>}
      </div>
    </div>
  );
}

function formatCombo(e: React.KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const k = e.key;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return '';
  parts.push(k.length === 1 ? k.toUpperCase() : k);
  return parts.join('+');
}

export const ObsSettingsModal: React.FC<ObsSettingsModalProps> = ({
  settings,
  audioInputDevices,
  audioOutputDevices,
  initialTab = 'geral',
  onApply,
  onCaptureDesktopAudio,
  onResetWorkspace,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [draft, setDraft] = useState<StudioSettings>(() => ({
    ...settings,
    globalAudio: { ...settings.globalAudio },
    hotkeys: { ...settings.hotkeys },
    accessibility: { ...settings.accessibility },
  }));
  const [showKey, setShowKey] = useState(false);
  const [hotkeySearch, setHotkeySearch] = useState('');
  const [capturingKey, setCapturingKey] = useState<keyof HotkeyBindings | null>(null);

  const patchDraft = (patch: Partial<StudioSettings>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const patchGlobalAudio = (slot: keyof GlobalAudioDeviceConfig, val: string) => {
    setDraft((prev) => ({
      ...prev,
      globalAudio: { ...prev.globalAudio, [slot]: val },
    }));
  };

  const patchHotkey = (key: keyof HotkeyBindings, val: string) => {
    setDraft((prev) => ({
      ...prev,
      hotkeys: { ...prev.hotkeys, [key]: val },
    }));
  };

  const patchAccess = (patch: Partial<StudioSettings['accessibility']>) => {
    setDraft((prev) => ({
      ...prev,
      accessibility: { ...prev.accessibility, ...patch },
    }));
  };

  const filteredHotkeys = useMemo(() => {
    const q = hotkeySearch.trim().toLowerCase();
    if (!q) return HOTKEY_ROWS;
    return HOTKEY_ROWS.filter((r) => r.label.toLowerCase().includes(q));
  }, [hotkeySearch]);

  const inputCls =
    'w-full h-8 px-2.5 rounded bg-[#0e1116] border border-[#2d3544] text-xs text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]';

  const handleApplyAndClose = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] h-[min(86vh,720px)] flex flex-col bg-[#12151b] border border-[#2c3444] rounded-md shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title bar */}
        <div className="flex items-center justify-between px-4 h-11 border-b border-[#232833] bg-[#151921] shrink-0">
          <h3 className="text-sm font-semibold text-[#eef0f4]">Configurações</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#232936] text-[#8e98aa] hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: OBS left sidebar + content panel */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0">
          <nav className="w-full sm:w-[196px] shrink-0 bg-[#151921] border-b sm:border-b-0 sm:border-r border-[#232833] p-2 flex sm:flex-col gap-0.5 overflow-x-auto sm:overflow-y-auto">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-xs font-medium text-left transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-[#2563eb] text-white'
                    : 'text-[#c2c8d4] hover:bg-[#1e2430] hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 1. GERAL */}
            {tab === 'geral' && (
              <>
                <SectionCard title="Geral">
                  <FieldRow label="Idioma">
                    <select
                      value={draft.language}
                      onChange={(e) => patchDraft({ language: e.target.value })}
                      className={inputCls}
                    >
                      <option value="pt-BR">Português brasileiro</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Saída">
                  <div className="space-y-2 sm:pl-[208px] text-xs text-[#c2c8d4]">
                    {[
                      { key: 'confirmStartStream' as const, label: 'Perguntar antes de iniciar transmissões / Câmera A/V' },
                      { key: 'confirmStopStream' as const, label: 'Perguntar antes de interromper transmissões / Câmera A/V' },
                      { key: 'confirmStopRecord' as const, label: 'Perguntar antes de interromper gravações' },
                      { key: 'autoRecordOnStream' as const, label: 'Gravar automaticamente quando iniciar a Câmera A/V' },
                      { key: 'keepRecordingOnStreamStop' as const, label: 'Continuar gravando quando a transmissão parar' },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft[opt.key]}
                          onChange={(e) => patchDraft({ [opt.key]: e.target.checked })}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard title="Encaixe das fontes na tela">
                  <div className="sm:pl-[208px] text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.snapEnabled}
                        onChange={(e) => patchDraft({ snapEnabled: e.target.checked })}
                      />
                      <span>Ativar</span>
                    </label>
                  </div>
                  <FieldRow label="Sensibilidade do encaixe">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      step={1}
                      value={draft.snapSensitivityPx}
                      onChange={(e) =>
                        patchDraft({ snapSensitivityPx: Math.max(1, Math.min(30, Number(e.target.value) || 7)) })
                      }
                      className={`${inputCls} font-mono tabular`}
                    />
                  </FieldRow>
                  <div className="space-y-2 sm:pl-[208px] text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.snapToScreenEdges}
                        onChange={(e) => patchDraft({ snapToScreenEdges: e.target.checked })}
                      />
                      <span>Encaixar fontes nas bordas da tela</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.snapToOtherSources}
                        onChange={(e) => patchDraft({ snapToOtherSources: e.target.checked })}
                      />
                      <span>Encaixar fontes com outras fontes</span>
                    </label>
                  </div>
                </SectionCard>
              </>
            )}

            {/* 2. APARÊNCIA */}
            {tab === 'aparencia' && (
              <SectionCard title="Aparência">
                <FieldRow label="Tema">
                  <select
                    value={draft.theme}
                    onChange={(e) => patchDraft({ theme: e.target.value as StudioSettings['theme'] })}
                    className={inputCls}
                  >
                    <option value="yami">Yami (Padrão OBS)</option>
                    <option value="grafite">Grafite Escuro</option>
                    <option value="meia-noite">Meia-noite Azul</option>
                  </select>
                </FieldRow>

                <FieldRow label="Tamanho da letra">
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={9}
                      max={14}
                      value={draft.fontScale}
                      onChange={(e) =>
                        patchDraft({ fontScale: Math.max(9, Math.min(14, Number(e.target.value) || 10)) })
                      }
                      className="w-16 h-8 px-2 rounded bg-[#0e1116] border border-[#2d3544] text-xs font-mono tabular text-[#eef0f4]"
                    />
                    <input
                      type="range"
                      min={9}
                      max={14}
                      step={1}
                      value={draft.fontScale}
                      onChange={(e) => patchDraft({ fontScale: Number(e.target.value) })}
                      className="studio-slider flex-1"
                    />
                  </div>
                </FieldRow>

                <FieldRow label="Densidade">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'classica', label: 'Clássica' },
                        { id: 'compacta', label: 'Compacta' },
                        { id: 'normal', label: 'Normal' },
                        { id: 'confortavel', label: 'Confortável' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => patchDraft({ density: d.id })}
                        className={`h-8 rounded text-xs font-medium border transition-colors ${
                          draft.density === d.id
                            ? 'bg-[#2563eb] border-[#3b82f6] text-white'
                            : 'bg-[#12161e] border-[#2a313f] text-[#c2c8d4] hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </FieldRow>
              </SectionCard>
            )}

            {/* 3. TRANSMISSÃO */}
            {tab === 'transmissao' && (
              <>
                <SectionCard title="Destino">
                  <FieldRow label="Serviço">
                    <select
                      value={draft.streamService}
                      onChange={(e) => patchDraft({ streamService: e.target.value })}
                      className={inputCls}
                    >
                      <option value="Google Meet / Câmera Virtual A/V">Google Meet / Câmera Virtual A/V</option>
                      <option value="Zoom / Câmera Virtual A/V">Zoom / Câmera Virtual A/V</option>
                      <option value="Microsoft Teams">Microsoft Teams</option>
                      <option value="YouTube - RTMPS">YouTube - RTMPS</option>
                      <option value="Twitch">Twitch</option>
                      <option value="Personalizado">Personalizado</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Servidor">
                    <input
                      type="text"
                      value={draft.streamServer}
                      onChange={(e) => patchDraft({ streamServer: e.target.value })}
                      className={inputCls}
                    />
                  </FieldRow>
                  <FieldRow
                    label="Chave de transmissão"
                    hint="Para Google Meet, Zoom e Teams, não é necessário chave — use a Câmera Virtual A/V com cabo virtual ou guia compartilhada."
                  >
                    <div className="flex gap-1.5">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={draft.streamKey}
                        onChange={(e) => patchDraft({ streamKey: e.target.value })}
                        placeholder="Opcional (RTMPS)"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="px-2.5 h-8 rounded bg-[#12161e] border border-[#2d3544] text-[#c2c8d4] hover:text-white"
                      >
                        {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Opções avançadas">
                  <div className="sm:pl-[208px] space-y-2 text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.ignoreServiceRecommendations}
                        onChange={(e) =>
                          patchDraft({ ignoreServiceRecommendations: e.target.checked })
                        }
                      />
                      <span>Ignorar recomendações de configuração do serviço</span>
                    </label>
                    <p className="text-[11px] text-[#7f8ca3] font-mono tabular">
                      Taxa de bits atual: {draft.videoBitrateKbps} kbps vídeo · {draft.audioBitrateKbps} kbps áudio
                    </p>
                  </div>
                </SectionCard>
              </>
            )}

            {/* 4. SAÍDA */}
            {tab === 'saida' && (
              <>
                <SectionCard title="Modo">
                  <FieldRow label="Modo de saída">
                    <select
                      value={draft.outputMode}
                      onChange={(e) =>
                        patchDraft({ outputMode: e.target.value as 'simples' | 'avancado' })
                      }
                      className={inputCls}
                    >
                      <option value="simples">Simples</option>
                      <option value="avancado">Avançado</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Transmissão">
                  <FieldRow label="Taxa de bits do vídeo (Kbps)">
                    <input
                      type="number"
                      min={500}
                      max={25000}
                      step={50}
                      value={draft.videoBitrateKbps}
                      onChange={(e) =>
                        patchDraft({ videoBitrateKbps: Math.max(500, Number(e.target.value) || 2550) })
                      }
                      className={`${inputCls} font-mono tabular`}
                    />
                  </FieldRow>
                  <FieldRow label="Taxa de bits do áudio">
                    <select
                      value={draft.audioBitrateKbps}
                      onChange={(e) => patchDraft({ audioBitrateKbps: Number(e.target.value) })}
                      className={inputCls}
                    >
                      <option value={96}>96 kbps</option>
                      <option value={128}>128 kbps</option>
                      <option value={160}>160 kbps</option>
                      <option value={192}>192 kbps</option>
                      <option value={256}>256 kbps</option>
                      <option value={320}>320 kbps</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Codificador de vídeo">
                    <select
                      value={draft.videoEncoder}
                      onChange={(e) =>
                        patchDraft({ videoEncoder: e.target.value as StudioSettings['videoEncoder'] })
                      }
                      className={inputCls}
                    >
                      <option value="vp9">VP9 (Alta eficiência)</option>
                      <option value="vp8">VP8 (Mais leve)</option>
                      <option value="h264">H.264 (Quando suportado pelo navegador)</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Codificador de áudio">
                    <select value={draft.audioEncoder} disabled className={`${inputCls} opacity-80`}>
                      <option value="opus">Opus (Padrão WebRTC / Meet / Zoom)</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Gravação">
                  <FieldRow label="Qualidade da gravação">
                    <select
                      value={draft.recordingQuality}
                      onChange={(e) =>
                        patchDraft({
                          recordingQuality: e.target.value as StudioSettings['recordingQuality'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="same">A mesma da transmissão</option>
                      <option value="high">Alta qualidade, arquivo médio</option>
                      <option value="indistinguishable">Qualidade indistinguível, arquivo grande</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Formato de gravação">
                    <select
                      value={draft.recordingFormat}
                      onChange={(e) =>
                        patchDraft({
                          recordingFormat: e.target.value as StudioSettings['recordingFormat'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="webm-vp9">WebM (VP9 + Opus)</option>
                      <option value="webm-vp8">WebM (VP8 + Opus)</option>
                      <option value="mp4">MP4 (quando suportado pelo navegador)</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Faixa de áudio">
                    <div className="flex items-center gap-3 text-xs text-[#c2c8d4]">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <label key={n} className="flex items-center gap-1 cursor-pointer font-mono">
                          <input
                            type="radio"
                            name="rec-track"
                            checked={draft.recordingAudioTrack === n}
                            onChange={() => patchDraft({ recordingAudioTrack: n })}
                          />
                          {n}
                        </label>
                      ))}
                    </div>
                  </FieldRow>
                </SectionCard>
              </>
            )}

            {/* 5. ÁUDIO (CRITICAL) */}
            {tab === 'audio' && (
              <>
                <SectionCard title="Geral">
                  <FieldRow label="Taxa de amostragem">
                    <select
                      value={draft.sampleRate}
                      onChange={(e) =>
                        patchDraft({ sampleRate: Number(e.target.value) as 44100 | 48000 })
                      }
                      className={inputCls}
                    >
                      <option value={48000}>48 kHz</option>
                      <option value={44100}>44.1 kHz</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Canais">
                    <select
                      value={draft.audioChannelsMode}
                      onChange={(e) =>
                        patchDraft({ audioChannelsMode: e.target.value as 'stereo' | 'mono' })
                      }
                      className={inputCls}
                    >
                      <option value="stereo">Estéreo</option>
                      <option value="mono">Mono</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Dispositivos de áudio globais">
                  <FieldRow
                    label="Áudio do desktop"
                    hint="Para apps externos (ex: timbres/VST), clique em Capturar agora → escolha Tela inteira e marque 'Compartilhar áudio do sistema' — ou selecione Mixagem Estéreo na lista."
                  >
                    <div className="flex gap-1.5">
                      <select
                        value={draft.globalAudio.desktop1}
                        onChange={(e) => patchGlobalAudio('desktop1', e.target.value)}
                        className={inputCls}
                      >
                        <option value="disabled">Desativado</option>
                        <option value="default">Captura de áudio do sistema (Tela inteira)</option>
                        {audioInputDevices
                          .filter((d) => d.deviceId !== 'default')
                          .map((d) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label || `Entrada ${d.deviceId.slice(0, 6)}`}
                              {isLikelyVirtualCable(d.label) ||
                              d.label.toLowerCase().includes('mixagem') ||
                              d.label.toLowerCase().includes('stereo mix')
                                ? ' (Loopback)'
                                : ''}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={onCaptureDesktopAudio}
                        className="px-2.5 h-8 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors"
                      >
                        Capturar agora
                      </button>
                    </div>
                  </FieldRow>

                  <FieldRow label="Áudio do desktop 2">
                    <select
                      value={draft.globalAudio.desktop2}
                      onChange={(e) => patchGlobalAudio('desktop2', e.target.value)}
                      className={inputCls}
                    >
                      <option value="disabled">Desativado</option>
                      <option value="default">Captura de áudio do sistema</option>
                      {audioInputDevices
                        .filter((d) => d.deviceId !== 'default')
                        .map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `Entrada ${d.deviceId.slice(0, 6)}`}
                          </option>
                        ))}
                    </select>
                  </FieldRow>

                  {(['mic1', 'mic2', 'mic3', 'mic4'] as const).map((slot, idx) => (
                    <FieldRow
                      key={slot}
                      label={
                        idx === 0
                          ? 'Áudio do microfone ou auxiliar'
                          : `Áudio do microfone ou auxiliar ${idx + 1}`
                      }
                    >
                      <select
                        value={draft.globalAudio[slot]}
                        onChange={(e) => patchGlobalAudio(slot, e.target.value)}
                        className={inputCls}
                      >
                        <option value="disabled">Desativado</option>
                        <option value="default">Padrão</option>
                        {audioInputDevices
                          .filter((d) => d.deviceId !== 'default')
                          .map((d) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label || `Microfone ${d.deviceId.slice(0, 6)}`}
                            </option>
                          ))}
                      </select>
                    </FieldRow>
                  ))}
                </SectionCard>

                <SectionCard title="Métricas">
                  <FieldRow label="Taxa de decaimento">
                    <select
                      value={draft.meterDecayRate}
                      onChange={(e) =>
                        patchDraft({
                          meterDecayRate: e.target.value as StudioSettings['meterDecayRate'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="fast">Rápida</option>
                      <option value="medium">Média</option>
                      <option value="slow">Lenta</option>
                    </select>
                  </FieldRow>
                  <FieldRow label="Tipo do medidor de pico">
                    <select
                      value={draft.peakMeterType}
                      onChange={(e) =>
                        patchDraft({
                          peakMeterType: e.target.value as StudioSettings['peakMeterType'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="sample">Exemplo de pico</option>
                      <option value="true">Pico verdadeiro</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Avançado (Monitoramento e Saída A/V)">
                  <FieldRow
                    label="Dispositivo de monitoramento"
                    hint="Escolha a saída de áudio dedicada (ex: fones ou interface USB) para monitorar ou enviar o barramento mixado."
                  >
                    <select
                      value={draft.virtualAudioOutputDeviceId}
                      onChange={(e) => {
                        const dev = audioOutputDevices.find((d) => d.deviceId === e.target.value);
                        patchDraft({
                          virtualAudioOutputDeviceId: e.target.value,
                          virtualAudioOutputLabel: dev?.label || 'Saída padrão do sistema',
                        });
                      }}
                      className={inputCls}
                    >
                      <option value="default">Saída padrão do sistema</option>
                      {audioOutputDevices
                        .filter((d) => d.deviceId !== 'default')
                        .map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `Saída ${d.deviceId.slice(0, 6)}`}
                            {isLikelyVirtualCable(d.label) ? ' (Saída Virtual)' : ''}
                          </option>
                        ))}
                    </select>
                  </FieldRow>

                  <div className="sm:pl-[208px] text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.autoRouteNewAudioToVirtual}
                        onChange={(e) =>
                          patchDraft({ autoRouteNewAudioToVirtual: e.target.checked })
                        }
                      />
                      <span>Rotear automaticamente novas fontes de áudio para a Câmera Virtual A/V</span>
                    </label>
                  </div>
                </SectionCard>
              </>
            )}

            {/* 6. VÍDEO */}
            {tab === 'video' && (
              <SectionCard title="Geral">
                <FieldRow label="Resolução base (área de edição)">
                  <div className="flex items-center gap-2">
                    <select
                      value={`${draft.baseWidth}x${draft.baseHeight}`}
                      onChange={(e) => {
                        const [w, h] = e.target.value.split('x').map(Number);
                        patchDraft({ baseWidth: w, baseHeight: h });
                      }}
                      className={inputCls}
                    >
                      <option value="1920x1080">1920x1080</option>
                      <option value="1280x720">1280x720</option>
                      <option value="2560x1440">2560x1440</option>
                      <option value="854x480">854x480</option>
                    </select>
                    <span className="text-[11px] font-mono text-[#7f8ca3] whitespace-nowrap">
                      16:9
                    </span>
                  </div>
                </FieldRow>

                <FieldRow label="Resolução de saída (escala)">
                  <div className="flex items-center gap-2">
                    <select
                      value={`${draft.resolutionWidth}x${draft.resolutionHeight}`}
                      onChange={(e) => {
                        const [w, h] = e.target.value.split('x').map(Number);
                        patchDraft({ resolutionWidth: w, resolutionHeight: h });
                      }}
                      className={inputCls}
                    >
                      <option value="1920x1080">1920x1080</option>
                      <option value="1280x720">1280x720</option>
                      <option value="854x480">854x480</option>
                    </select>
                    <span className="text-[11px] font-mono text-[#7f8ca3] whitespace-nowrap">
                      16:9
                    </span>
                  </div>
                </FieldRow>

                <FieldRow label="Filtro de redução">
                  <select
                    value={draft.downscaleFilter}
                    onChange={(e) =>
                      patchDraft({
                        downscaleFilter: e.target.value as StudioSettings['downscaleFilter'],
                      })
                    }
                    className={inputCls}
                  >
                    <option value="bicubic">Bicúbico (Escala nítida, 16 amostras)</option>
                    <option value="bilinear">Bilinear (Mais rápido)</option>
                    <option value="lanczos">Lanczos (Escala de alta nitidez)</option>
                  </select>
                </FieldRow>

                <FieldRow label="Valores comuns de FPS">
                  <select
                    value={draft.fps}
                    onChange={(e) =>
                      patchDraft({ fps: Number(e.target.value) as StudioSettings['fps'] })
                    }
                    className={inputCls}
                  >
                    <option value={60}>60</option>
                    <option value={50}>50</option>
                    <option value={30}>30</option>
                    <option value={24}>24</option>
                  </select>
                </FieldRow>
              </SectionCard>
            )}

            {/* 7. TECLAS DE ATALHO */}
            {tab === 'atalhos' && (
              <SectionCard title="Teclas de atalho">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Procurar ação..."
                    value={hotkeySearch}
                    onChange={(e) => setHotkeySearch(e.target.value)}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => patchDraft({ hotkeys: { ...DEFAULT_SETTINGS.hotkeys } })}
                    title="Limpar todos os atalhos"
                    className="h-8 px-2.5 rounded bg-[#12161e] border border-[#2d3544] text-[#c2c8d4] hover:text-white transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  {filteredHotkeys.map((row) => {
                    const isCapturing = capturingKey === row.key;
                    const value = draft.hotkeys[row.key];
                    return (
                      <div
                        key={row.key}
                        className="grid grid-cols-1 sm:grid-cols-[240px_1fr_auto] items-center gap-2 text-xs"
                      >
                        <span className="text-[#c2c8d4] sm:text-right pr-2">{row.label}</span>
                        <input
                          type="text"
                          readOnly
                          value={isCapturing ? 'Pressione uma tecla...' : value}
                          placeholder="Clique e pressione o atalho"
                          onFocus={() => setCapturingKey(row.key)}
                          onBlur={() => setCapturingKey(null)}
                          onKeyDown={(e) => {
                            e.preventDefault();
                            if (e.key === 'Escape') {
                              setCapturingKey(null);
                              return;
                            }
                            const combo = formatCombo(e);
                            if (combo) {
                              patchHotkey(row.key, combo);
                              setCapturingKey(null);
                            }
                          }}
                          className={`h-8 px-2.5 rounded font-mono text-xs border focus:outline-none cursor-pointer ${
                            isCapturing
                              ? 'bg-[#162747] border-[#3b82f6] text-white'
                              : 'bg-[#0e1116] border-[#2d3544] text-[#eef0f4]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => patchHotkey(row.key, '')}
                          title="Remover atalho"
                          className="h-8 w-8 flex items-center justify-center rounded bg-[#12161e] hover:bg-[#2b1a1c] border border-[#2d3544] text-[#8e98aa] hover:text-[#f87171]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            )}

            {/* 8. ACESSIBILIDADE */}
            {tab === 'acessibilidade' && (
              <SectionCard title="Cores">
                <label className="flex items-center gap-2 text-xs font-medium text-[#eef0f4] cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={draft.accessibility.enabled}
                    onChange={(e) => patchAccess({ enabled: e.target.checked })}
                  />
                  <span>Usar cores diferentes</span>
                </label>

                <div className="space-y-2.5">
                  {[
                    { key: 'sourceSelected' as const, label: 'Borda da fonte (ao selecionar)' },
                    { key: 'sourceCrop' as const, label: 'Borda da fonte (ao recortar)' },
                    { key: 'sourceHover' as const, label: 'Borda da fonte (ao passar o mouse)' },
                    { key: 'meterLow' as const, label: 'Faixa de volume (-60 até -20 dB)' },
                    { key: 'meterMid' as const, label: 'Faixa de volume (-20 até -9 dB)' },
                    { key: 'meterHigh' as const, label: 'Faixa de volume (-9 até 0 dB)' },
                  ].map((item) => (
                    <FieldRow key={item.key} label={item.label}>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={draft.accessibility[item.key]}
                          disabled={!draft.accessibility.enabled}
                          onChange={(e) => patchAccess({ [item.key]: e.target.value })}
                          className="w-16 h-8 rounded bg-[#0e1116] border border-[#2d3544] cursor-pointer disabled:opacity-45"
                        />
                        <span className="font-mono text-xs text-[#a1a9b8]">
                          {draft.accessibility[item.key]}
                        </span>
                      </div>
                    </FieldRow>
                  ))}
                </div>
              </SectionCard>
            )}

            {/* 9. AVANÇADO */}
            {tab === 'avancado' && (
              <>
                <SectionCard title="Vídeo">
                  <FieldRow label="Intervalo de cores">
                    <select
                      value={draft.colorRange}
                      onChange={(e) =>
                        patchDraft({ colorRange: e.target.value as 'limited' | 'full' })
                      }
                      className={inputCls}
                    >
                      <option value="limited">Limitado</option>
                      <option value="full">Completo</option>
                    </select>
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Gravação">
                  <FieldRow
                    label="Formatação do nome do arquivo"
                    hint="Suporta %CCYY, %MM, %DD, %hh, %mm, %ss"
                  >
                    <input
                      type="text"
                      value={draft.filenamePattern}
                      onChange={(e) => patchDraft({ filenamePattern: e.target.value })}
                      className={`${inputCls} font-mono`}
                    />
                  </FieldRow>
                  <div className="sm:pl-[208px] text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.overwriteExisting}
                        onChange={(e) => patchDraft({ overwriteExisting: e.target.checked })}
                      />
                      <span>Usar mesmo nome de arquivo quando possível</span>
                    </label>
                  </div>
                </SectionCard>

                <SectionCard title="Atraso da transmissão">
                  <div className="sm:pl-[208px] space-y-2 text-xs text-[#c2c8d4]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.streamDelayEnabled}
                        onChange={(e) => patchDraft({ streamDelayEnabled: e.target.checked })}
                      />
                      <span>Ativar</span>
                    </label>
                  </div>
                  <FieldRow label="Duração (s)">
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={draft.streamDelaySec}
                      disabled={!draft.streamDelayEnabled}
                      onChange={(e) =>
                        patchDraft({ streamDelaySec: Math.max(0, Math.min(300, Number(e.target.value) || 0)) })
                      }
                      className={`${inputCls} font-mono tabular disabled:opacity-45`}
                    />
                  </FieldRow>
                </SectionCard>

                <SectionCard title="Limpar estúdio">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#a1a9b8]">
                      Remove todas as cenas e fontes personalizadas e volta para uma única Cena 1 vazia.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetWorkspace();
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded bg-[#36171a] hover:bg-[#4a1e22] border border-[#dc2626]/60 text-[#fecaca] font-medium whitespace-nowrap shrink-0 ml-3"
                    >
                      Limpar tudo
                    </button>
                  </div>
                </SectionCard>
              </>
            )}
          </div>
        </div>

        {/* Footer: OK | Cancelar | Aplicar */}
        <div className="flex items-center justify-end gap-2 px-4 py-2.5 border-t border-[#232833] bg-[#151921] shrink-0">
          <button
            type="button"
            onClick={handleApplyAndClose}
            className="px-5 py-1.5 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-medium transition-colors"
          >
            OK
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#1e2430] hover:bg-[#2a3242] border border-[#2f3849] text-[#e2e8f0] text-xs font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="px-4 py-1.5 rounded bg-[#1e2430] hover:bg-[#2a3242] border border-[#2f3849] text-[#e2e8f0] text-xs font-medium transition-colors"
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
};
