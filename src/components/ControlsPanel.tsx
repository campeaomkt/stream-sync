import React from 'react';
import { Radio, Disc, Settings, LayoutPanelLeft, Video, Download, Trash2, CheckCircle2 } from 'lucide-react';
import { RecordedClip, StudioSettings, TransitionType } from '../types/studio';
import { formatBytes, formatDuration } from '../utils/audioMath';

interface ControlsPanelProps {
  settings: StudioSettings;
  virtualCamActive: boolean;
  recordingActive: boolean;
  recordingElapsedSec: number;
  recordedClips: RecordedClip[];
  onChangeTransition: (type: TransitionType, durationMs: number) => void;
  onToggleVirtualCam: () => void;
  onToggleRecording: () => void;
  onToggleStudioMode: () => void;
  onOpenSettings: () => void;
  onOpenVirtualCamSettings: () => void;
  onDeleteClip: (clipId: string) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  settings,
  virtualCamActive,
  recordingActive,
  recordingElapsedSec,
  recordedClips,
  onChangeTransition,
  onToggleVirtualCam,
  onToggleRecording,
  onToggleStudioMode,
  onOpenSettings,
  onOpenVirtualCamSettings,
  onDeleteClip,
}) => {
  return (
    <div className="flex flex-col sm:flex-row gap-2.5 shrink-0 w-full lg:w-[410px]">
      {/* Transitions panel */}
      <section className="flex flex-col flex-1 bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
        <div className="px-3 py-2 border-b border-[#232833] bg-[#151921]">
          <h2 className="text-xs font-semibold text-[#eef0f4] tracking-wide">
            Transições de cena
          </h2>
        </div>

        <div className="p-3 flex flex-col gap-3 flex-1">
          <div className="flex flex-col gap-1">
            <label htmlFor="transition-select" className="text-[11px] text-[#8491a8]">
              Tipo
            </label>
            <select
              id="transition-select"
              value={settings.transitionType}
              onChange={(e) =>
                onChangeTransition(e.target.value as TransitionType, settings.transitionDurationMs)
              }
              className="w-full h-8 px-2.5 rounded bg-[#0e1116] border border-[#2a313f] text-xs text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="fade">Esmaecer (Fade)</option>
              <option value="cut">Cortar (Direto)</option>
              <option value="slide">Deslizar (Slide)</option>
              <option value="zoom">Zoom suave</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="transition-duration" className="text-[11px] text-[#8491a8]">
              Duração (ms)
            </label>
            <input
              id="transition-duration"
              type="number"
              min={0}
              max={3000}
              step={50}
              value={settings.transitionDurationMs}
              onChange={(e) =>
                onChangeTransition(
                  settings.transitionType,
                  Math.max(0, Math.min(3000, Number(e.target.value) || 0))
                )
              }
              className="w-full h-8 px-2.5 rounded bg-[#0e1116] border border-[#2a313f] text-xs font-mono tabular text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
            />
          </div>

          {recordedClips.length > 0 && (
            <div className="mt-auto pt-2 border-t border-[#232833] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#a1a9b8]">
                <span>Gravações recentes</span>
                <span className="font-mono tabular text-[#6e7787]">{recordedClips.length}</span>
              </div>
              <div className="max-h-[72px] overflow-y-auto space-y-1">
                {recordedClips.slice(0, 3).map((clip) => (
                  <div
                    key={clip.id}
                    className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-[#181c24] border border-[#232833] text-[10.5px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[#e2e8f0]">{clip.name}</p>
                      <p className="font-mono tabular text-[#6e7787] text-[9.5px]">
                        {formatDuration(clip.durationSec)} · {formatBytes(clip.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <a
                        href={clip.url}
                        download={clip.name}
                        title="Baixar gravação"
                        className="p-1 rounded hover:bg-[#242b38] text-[#93c5fd] hover:text-white"
                      >
                        <Download className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onDeleteClip(clip.id)}
                        title="Remover da lista"
                        className="p-1 rounded hover:bg-[#2b1a1c] text-[#8491a8] hover:text-[#f87171]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Controls panel */}
      <section className="flex flex-col w-full sm:w-[216px] shrink-0 bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
        <div className="px-3 py-2 border-b border-[#232833] bg-[#151921]">
          <h2 className="text-xs font-semibold text-[#eef0f4] tracking-wide">Controles</h2>
        </div>

        <div className="p-2.5 flex flex-col gap-2 flex-1">
          {/* Primary flagship button: Virtual Camera WITH Audio */}
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onToggleVirtualCam}
              className={`flex-1 flex items-center justify-center gap-1.5 h-9 px-2.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                virtualCamActive
                  ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
                  : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
              }`}
            >
              {virtualCamActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              {virtualCamActive ? 'Parar Câmera A/V' : 'Câmera Virtual A/V'}
            </button>
            <button
              type="button"
              onClick={onOpenVirtualCamSettings}
              title="Configurar roteamento de áudio virtual"
              className="w-9 h-9 flex items-center justify-center rounded bg-[#181c24] hover:bg-[#232936] border border-[#2a313f] text-[#c2c8d4] hover:text-white transition-colors shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleRecording}
            className={`w-full flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
              recordingActive
                ? 'bg-[#36171a] border-[#dc2626] text-[#fecaca]'
                : 'bg-[#181c24] hover:bg-[#222834] border-[#2a313f] text-[#e2e8f0]'
            }`}
          >
            <Disc className={`w-3.5 h-3.5 ${recordingActive ? 'text-[#ef4444]' : ''}`} />
            {recordingActive
              ? `Parar gravação · ${formatDuration(recordingElapsedSec)}`
              : 'Iniciar gravação'}
          </button>

          <button
            type="button"
            onClick={onToggleStudioMode}
            className={`w-full flex items-center justify-center gap-1.5 h-8 px-3 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
              settings.studioMode
                ? 'bg-[#162747] border-[#3b82f6] text-[#dbeafe]'
                : 'bg-[#181c24] hover:bg-[#222834] border-[#2a313f] text-[#e2e8f0]'
            }`}
          >
            <LayoutPanelLeft className="w-3.5 h-3.5" />
            Modo estúdio
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full flex items-center justify-center gap-1.5 h-8 px-3 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs font-medium text-[#e2e8f0] transition-colors whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            Configurações
          </button>

          <div className="mt-auto pt-2 border-t border-[#232833] text-[11px] text-[#8491a8] leading-snug flex items-start gap-1.5">
            <Video className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#60a5fa]" />
            <span>
              Envia <strong className="text-[#e2e8f0] font-medium">vídeo + áudio</strong> juntos para Google Meet, Zoom e Teams.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
