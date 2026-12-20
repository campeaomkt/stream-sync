import React from 'react';
import {
  Volume2,
  VolumeX,
  Headphones,
  Radio,
  Disc,
  SlidersHorizontal,
  Mic,
  LayoutGrid,
  AlignJustify,
  Bell,
} from 'lucide-react';
import {
  AccessibilityColors,
  AudioChannel,
  AudioMeterReading,
  MixerViewMode,
} from '../types/studio';
import { formatDb } from '../utils/audioMath';
import { VuMeter } from './VuMeter';

interface AudioMixerPanelProps {
  channels: AudioChannel[];
  meterReadings: Record<string, AudioMeterReading>;
  masterMeter: AudioMeterReading;
  connectedChannelIds: Set<string>;
  viewMode: MixerViewMode;
  virtualCamActive: boolean;
  masterVirtualGainDb: number;
  masterVirtualMuted: boolean;
  virtualOutputLabel: string;
  accessibility: AccessibilityColors;
  onChangeViewMode: (mode: MixerViewMode) => void;
  onUpdateChannel: (channelId: string, patch: Partial<AudioChannel>) => void;
  onUpdateMasterVirtual: (gainDb: number, muted: boolean) => void;
  onConnectMicChannel: (channel: AudioChannel) => void;
  onConnectDesktopChannel: (channel: AudioChannel) => void;
  onOpenChannelFilters: (channel: AudioChannel) => void;
  onPlayChime: () => void;
  onOpenRoutingTab: () => void;
}

export const AudioMixerPanel: React.FC<AudioMixerPanelProps> = ({
  channels,
  meterReadings,
  masterMeter,
  connectedChannelIds,
  viewMode,
  virtualCamActive,
  masterVirtualGainDb,
  masterVirtualMuted,
  virtualOutputLabel,
  accessibility,
  onChangeViewMode,
  onUpdateChannel,
  onUpdateMasterVirtual,
  onConnectMicChannel,
  onConnectDesktopChannel,
  onOpenChannelFilters,
  onPlayChime,
  onOpenRoutingTab,
}) => {
  const visibleChannels = channels.filter((c) => !c.hidden);
  const meterColors = accessibility.enabled
    ? {
        lowColor: accessibility.meterLow,
        midColor: accessibility.meterMid,
        highColor: accessibility.meterHigh,
      }
    : {};

  return (
    <section className="flex flex-col flex-[1.6] min-w-0 bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#232833] bg-[#151921]">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold text-[#eef0f4] tracking-wide whitespace-nowrap">
            Mixer de áudio
          </h2>
          <span className="text-[11px] text-[#6e7787] truncate hidden sm:inline">
            Saída A/V: {virtualOutputLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onPlayChime}
            title="Enviar som de teste ao barramento da Câmera Virtual"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-[11px] text-[#c2c8d4] hover:text-white transition-colors whitespace-nowrap"
          >
            <Bell className="w-3 h-3" />
            Testar som
          </button>
          <button
            type="button"
            onClick={onOpenRoutingTab}
            className="px-2 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-[11px] text-[#93c5fd] hover:text-white transition-colors whitespace-nowrap"
          >
            Roteamento
          </button>
          <div className="flex items-center border border-[#232833] rounded overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeViewMode('vertical')}
              title="Visualização vertical (estilo OBS)"
              className={`p-1 transition-colors ${
                viewMode === 'vertical'
                  ? 'bg-[#2563eb] text-white'
                  : 'bg-[#181c24] text-[#8491a8] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('horizontal')}
              title="Visualização horizontal"
              className={`p-1 transition-colors ${
                viewMode === 'horizontal'
                  ? 'bg-[#2563eb] text-white'
                  : 'bg-[#181c24] text-[#8491a8] hover:text-white'
              }`}
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'vertical' ? (
        <div className="flex-1 flex items-stretch gap-2 p-2.5 overflow-x-auto min-h-[196px]">
          {visibleChannels.map((ch) => {
            const meter = meterReadings[ch.id] ?? {
              leftDb: -60,
              rightDb: -60,
              peakDb: -60,
              clipping: false,
            };
            const isConnected = connectedChannelIds.has(ch.id);

            return (
              <div
                key={ch.id}
                className="flex flex-col w-[120px] shrink-0 bg-[#161a22] border border-[#232833] rounded p-2 gap-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-medium text-[#7f8ca3] truncate">
                    {ch.isGlobal ? 'Global' : 'Cena'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenChannelFilters(ch)}
                    title="Filtros, EQ e sincronia (ms)"
                    className="p-0.5 rounded text-[#8491a8] hover:text-white hover:bg-[#232936] transition-colors"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                  </button>
                </div>

                <span className="text-[11.5px] font-semibold text-[#eef0f4] truncate" title={ch.name}>
                  {ch.name}
                </span>

                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10.5px] font-mono tabular text-[#a1a9b8]">
                    {ch.muted ? 'Mudo' : formatDb(ch.volumeDb)}
                  </span>
                  {ch.kind === 'microphone' && !isConnected && (
                    <button
                      type="button"
                      onClick={() => onConnectMicChannel(ch)}
                      title="Ativar microfone real"
                      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[9.5px] font-medium transition-colors"
                    >
                      <Mic className="w-2.5 h-2.5" />
                      Ativar
                    </button>
                  )}
                  {ch.kind === 'desktop_audio' &&
                    (!isConnected ? (
                      <button
                        type="button"
                        onClick={() => onConnectDesktopChannel(ch)}
                        title="Capturar áudio do desktop / app de timbres"
                        className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[9.5px] font-medium transition-colors"
                      >
                        Capturar
                      </button>
                    ) : (
                      <span className="text-[9.5px] font-medium text-[#4ade80]">Ativo</span>
                    ))}
                </div>

                <div className="flex-1 flex items-center justify-center gap-3 min-h-[76px] py-0.5">
                  <div className="h-[74px] w-4 flex items-center justify-center relative">
                    <input
                      type="range"
                      min={-60}
                      max={6}
                      step={0.5}
                      value={ch.volumeDb}
                      onChange={(e) =>
                        onUpdateChannel(ch.id, { volumeDb: parseFloat(e.target.value) })
                      }
                      aria-label={`Volume ${ch.name}`}
                      className="studio-slider w-[74px] -rotate-90 origin-center"
                    />
                  </div>
                  <VuMeter
                    leftDb={meter.leftDb}
                    rightDb={meter.rightDb}
                    peakDb={meter.peakDb}
                    muted={ch.muted}
                    orientation="vertical"
                    showScale
                    className="h-[74px]"
                    {...meterColors}
                  />
                </div>

                <div className="grid grid-cols-4 gap-1 pt-1 border-t border-[#232833]">
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { muted: !ch.muted })}
                    title={ch.muted ? 'Ativar áudio' : 'Silenciar canal'}
                    className={`flex items-center justify-center h-6 rounded border transition-colors ${
                      ch.muted
                        ? 'bg-[#36171a] border-[#dc2626]/60 text-[#f87171]'
                        : 'bg-[#1c222d] border-[#2a313f] text-[#c2c8d4] hover:text-white'
                    }`}
                  >
                    {ch.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { sendToVirtualCam: !ch.sendToVirtualCam })}
                    title="Enviar para Câmera Virtual (Meet / Zoom)"
                    className={`flex items-center justify-center h-6 rounded border transition-colors ${
                      ch.sendToVirtualCam
                        ? 'bg-[#162747] border-[#3b82f6]/70 text-[#60a5fa]'
                        : 'bg-[#1c222d] border-[#2a313f] text-[#5e687c] hover:text-[#c2c8d4]'
                    }`}
                  >
                    <Radio className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { sendToMonitor: !ch.sendToMonitor })}
                    title="Monitorar nos fones de ouvido"
                    className={`flex items-center justify-center h-6 rounded border transition-colors ${
                      ch.sendToMonitor
                        ? 'bg-[#142c1f] border-[#16a34a]/70 text-[#4ade80]'
                        : 'bg-[#1c222d] border-[#2a313f] text-[#5e687c] hover:text-[#c2c8d4]'
                    }`}
                  >
                    <Headphones className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { sendToRecord: !ch.sendToRecord })}
                    title="Incluir na gravação"
                    className={`flex items-center justify-center h-6 rounded border transition-colors ${
                      ch.sendToRecord
                        ? 'bg-[#311c1e] border-[#dc2626]/60 text-[#f87171]'
                        : 'bg-[#1c222d] border-[#2a313f] text-[#5e687c] hover:text-[#c2c8d4]'
                    }`}
                  >
                    <Disc className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Master Virtual Audio Bus */}
          <div className="flex flex-col w-[124px] shrink-0 bg-[#111929] border border-[#2563eb]/50 rounded p-2 gap-1.5 ml-auto">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-[#93c5fd]">Master A/V</span>
              <span className="text-[10px] font-mono text-[#6e7787]">
                {virtualCamActive ? 'ON' : 'STBY'}
              </span>
            </div>
            <span className="text-[11.5px] font-semibold text-white truncate">
              Saída Virtual
            </span>
            <span className="text-[10.5px] font-mono tabular text-[#93c5fd]">
              {masterVirtualMuted ? 'Mudo' : formatDb(masterVirtualGainDb)}
            </span>

            <div className="flex-1 flex items-center justify-center gap-3 min-h-[76px] py-0.5">
              <div className="h-[74px] w-4 flex items-center justify-center relative">
                <input
                  type="range"
                  min={-60}
                  max={6}
                  step={0.5}
                  value={masterVirtualGainDb}
                  onChange={(e) =>
                    onUpdateMasterVirtual(parseFloat(e.target.value), masterVirtualMuted)
                  }
                  aria-label="Volume Master da Câmera Virtual"
                  className="studio-slider w-[74px] -rotate-90 origin-center"
                />
              </div>
              <VuMeter
                leftDb={masterMeter.leftDb}
                rightDb={masterMeter.rightDb}
                peakDb={masterMeter.peakDb}
                muted={masterVirtualMuted}
                orientation="vertical"
                showScale
                className="h-[74px]"
                {...meterColors}
              />
            </div>

            <div className="pt-1 border-t border-[#2563eb]/30 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateMasterVirtual(masterVirtualGainDb, !masterVirtualMuted)}
                className={`flex-1 flex items-center justify-center gap-1 h-6 rounded border text-[10.5px] font-medium transition-colors ${
                  masterVirtualMuted
                    ? 'bg-[#36171a] border-[#dc2626]/60 text-[#f87171]'
                    : 'bg-[#1c2c4d] border-[#3b82f6]/60 text-[#dbeafe]'
                }`}
              >
                {masterVirtualMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                {masterVirtualMuted ? 'Mudo' : 'Ativo'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[196px]">
          {visibleChannels.map((ch) => {
            const meter = meterReadings[ch.id] ?? {
              leftDb: -60,
              rightDb: -60,
              peakDb: -60,
              clipping: false,
            };
            const isConnected = connectedChannelIds.has(ch.id);

            return (
              <div
                key={ch.id}
                className="flex flex-col gap-1.5 bg-[#161a22] border border-[#232833] rounded px-3 py-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[#eef0f4] truncate">{ch.name}</span>
                    {ch.kind === 'microphone' && !isConnected && (
                      <button
                        type="button"
                        onClick={() => onConnectMicChannel(ch)}
                        className="px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[10px] font-medium transition-colors whitespace-nowrap"
                      >
                        Ativar Mic
                      </button>
                    )}
                    {ch.kind === 'desktop_audio' && !isConnected && (
                      <button
                        type="button"
                        onClick={() => onConnectDesktopChannel(ch)}
                        className="px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[10px] font-medium transition-colors whitespace-nowrap"
                      >
                        Capturar Áudio
                      </button>
                    )}
                    <span className="text-[11px] font-mono tabular text-[#a1a9b8]">
                      {ch.muted ? 'Mudo' : formatDb(ch.volumeDb)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateChannel(ch.id, { muted: !ch.muted })}
                      className={`px-2 py-1 rounded border text-[10.5px] font-medium transition-colors ${
                        ch.muted
                          ? 'bg-[#36171a] border-[#dc2626]/60 text-[#f87171]'
                          : 'bg-[#1c222d] border-[#2a313f] text-[#c2c8d4]'
                      }`}
                    >
                      Mudo
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateChannel(ch.id, { sendToVirtualCam: !ch.sendToVirtualCam })}
                      className={`px-2 py-1 rounded border text-[10.5px] font-medium transition-colors ${
                        ch.sendToVirtualCam
                          ? 'bg-[#162747] border-[#3b82f6]/70 text-[#60a5fa]'
                          : 'bg-[#1c222d] border-[#2a313f] text-[#6e7787]'
                      }`}
                    >
                      A/V Virtual
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateChannel(ch.id, { sendToMonitor: !ch.sendToMonitor })}
                      className={`px-2 py-1 rounded border text-[10.5px] font-medium transition-colors ${
                        ch.sendToMonitor
                          ? 'bg-[#142c1f] border-[#16a34a]/70 text-[#4ade80]'
                          : 'bg-[#1c222d] border-[#2a313f] text-[#6e7787]'
                      }`}
                    >
                      Monitor
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChannelFilters(ch)}
                      className="p-1 rounded bg-[#1c222d] border border-[#2a313f] text-[#c2c8d4] hover:text-white"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={-60}
                    max={6}
                    step={0.5}
                    value={ch.volumeDb}
                    onChange={(e) =>
                      onUpdateChannel(ch.id, { volumeDb: parseFloat(e.target.value) })
                    }
                    className="studio-slider flex-1"
                  />
                  <VuMeter
                    leftDb={meter.leftDb}
                    rightDb={meter.rightDb}
                    peakDb={meter.peakDb}
                    muted={ch.muted}
                    orientation="horizontal"
                    className="w-44 sm:w-56 shrink-0"
                    {...meterColors}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
