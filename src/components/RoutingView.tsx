import React from 'react';
import {
  Radio,
  Headphones,
  Disc,
  RefreshCw,
  Bell,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Mic,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { AudioChannel, AudioMeterReading, MediaDeviceInfoSimple, StudioSettings } from '../types/studio';
import { formatDb, isLikelyVirtualCable } from '../utils/audioMath';
import { VuMeter } from './VuMeter';

interface RoutingViewProps {
  channels: AudioChannel[];
  settings: StudioSettings;
  meterReadings: Record<string, AudioMeterReading>;
  masterMeter: AudioMeterReading;
  outputDevices: MediaDeviceInfoSimple[];
  connectedChannelIds: Set<string>;
  virtualCamActive: boolean;
  supportsSinkId: boolean;
  onRefreshDevices: () => void;
  onUpdateChannel: (channelId: string, patch: Partial<AudioChannel>) => void;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onConnectMicChannel: (channel: AudioChannel) => void;
  onConnectDesktopChannel: (channel: AudioChannel) => void;
  onOpenChannelFilters: (channel: AudioChannel) => void;
  onPlayChime: () => void;
  onToggleVirtualCam: () => void;
}

export const RoutingView: React.FC<RoutingViewProps> = ({
  channels,
  settings,
  meterReadings,
  masterMeter,
  outputDevices,
  connectedChannelIds,
  virtualCamActive,
  supportsSinkId,
  onRefreshDevices,
  onUpdateChannel,
  onUpdateSettings,
  onConnectMicChannel,
  onConnectDesktopChannel,
  onOpenChannelFilters,
  onPlayChime,
  onToggleVirtualCam,
}) => {
  const virtualDevices = outputDevices.filter((d) => isLikelyVirtualCable(d.label));
  const routedCount = channels.filter((c) => c.sendToVirtualCam && !c.muted).length;

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6 max-w-[1280px] mx-auto w-full space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#232833] pb-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-[#eef0f4] tracking-tight">
            Roteamento de áudio virtual
          </h1>
          <p className="text-sm text-[#a1a9b8] max-w-2xl">
            Ao contrário do OBS tradicional — que envia apenas vídeo na câmera virtual — o StreamSync combina seus microfones, interface de áudio e som do sistema em um barramento sincronizado para Google Meet, Zoom e Teams.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshDevices}
            className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#181c24] hover:bg-[#232936] border border-[#2a313f] text-xs font-medium text-[#e2e8f0] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar dispositivos
          </button>
          <button
            type="button"
            onClick={onPlayChime}
            className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#181c24] hover:bg-[#232936] border border-[#2a313f] text-xs font-medium text-[#93c5fd] hover:text-white transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            Enviar tom de verificação
          </button>
        </div>
      </div>

      {/* Signal flow diagram strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Step 1: Master Virtual Output */}
        <section className="bg-[#12151b] border border-[#232833] rounded-md p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#eef0f4]">
              01. Destino do barramento A/V
            </h2>
            <Radio className="w-4 h-4 text-[#60a5fa]" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="virtual-sink-select" className="text-[11.5px] text-[#a1a9b8]">
              Dispositivo de saída dedicado (interface, mixer ou fone)
            </label>
            <select
              id="virtual-sink-select"
              value={settings.virtualAudioOutputDeviceId}
              onChange={(e) => {
                const dev = outputDevices.find((d) => d.deviceId === e.target.value);
                onUpdateSettings({
                  virtualAudioOutputDeviceId: e.target.value,
                  virtualAudioOutputLabel: dev?.label || 'Saída padrão do sistema',
                });
              }}
              className="w-full h-9 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-xs text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="default">Saída padrão do sistema</option>
              {outputDevices
                .filter((d) => d.deviceId !== 'default')
                .map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Saída ${d.deviceId.slice(0, 6)}`}
                    {isLikelyVirtualCable(d.label) ? ' (Saída Virtual)' : ''}
                  </option>
                ))}
            </select>
          </div>

          {!supportsSinkId ? (
            <p className="flex items-start gap-1.5 text-[11px] text-[#f59e0b]">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              Este navegador não permite escolher a saída de áudio manualmente. Use Chrome ou Edge para selecionar o dispositivo de saída.
            </p>
          ) : virtualDevices.length > 0 ? (
            <p className="flex items-start gap-1.5 text-[11px] text-[#4ade80]">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              Saída auxiliar detectada: {virtualDevices[0].label}.
            </p>
          ) : (
            <p className="text-[11px] text-[#8491a8]">
              Sem instalar nenhum driver: no Meet, use <strong className="text-[#c2c8d4] font-medium">Apresentar guia → Também compartilhar áudio da guia</strong> para enviar todo o som mixado junto com o vídeo.
            </p>
          )}
        </section>

        {/* Step 2: Monitor Output */}
        <section className="bg-[#12151b] border border-[#232833] rounded-md p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#eef0f4]">
              02. Monitoramento nos fones
            </h2>
            <Headphones className="w-4 h-4 text-[#4ade80]" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="monitor-sink-select" className="text-[11.5px] text-[#a1a9b8]">
              Dispositivo de retorno (seu fone ou caixa de som)
            </label>
            <select
              id="monitor-sink-select"
              value={settings.monitorOutputDeviceId}
              onChange={(e) => {
                const dev = outputDevices.find((d) => d.deviceId === e.target.value);
                onUpdateSettings({
                  monitorOutputDeviceId: e.target.value,
                  monitorOutputLabel: dev?.label || 'Saída padrão do sistema',
                });
              }}
              className="w-full h-9 px-2.5 rounded bg-[#0b0d10] border border-[#2a313f] text-xs text-[#eef0f4] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="default">Saída padrão do sistema</option>
              {outputDevices
                .filter((d) => d.deviceId !== 'default')
                .map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Saída ${d.deviceId.slice(0, 6)}`}
                  </option>
                ))}
            </select>
          </div>

          <p className="text-[11px] text-[#8491a8]">
            Use fones de ouvido ao ativar o monitoramento do seu microfone para evitar eco ou microfonia durante a aula.
          </p>
        </section>

        {/* Step 3: Live Master Virtual Bus readout */}
        <section className="bg-[#111929] border border-[#2563eb]/50 rounded-md p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-white">
              03. Barramento Master A/V
            </h2>
            <span className="text-[11px] font-mono text-[#93c5fd] tabular">
              {routedCount} canais ativos
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#c2c8d4]">Ganho de saída virtual</span>
              <span className="font-mono tabular text-white">
                {settings.masterVirtualMuted ? 'Mudo' : formatDb(settings.masterVirtualGainDb)}
              </span>
            </div>
            <input
              type="range"
              min={-60}
              max={6}
              step={0.5}
              value={settings.masterVirtualGainDb}
              onChange={(e) =>
                onUpdateSettings({ masterVirtualGainDb: parseFloat(e.target.value) })
              }
              className="studio-slider w-full"
            />
            <VuMeter
              leftDb={masterMeter.leftDb}
              rightDb={masterMeter.rightDb}
              peakDb={masterMeter.peakDb}
              muted={settings.masterVirtualMuted}
              orientation="horizontal"
              showScale
            />
          </div>

          <div className="flex items-center gap-2 mt-auto pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ masterVirtualMuted: !settings.masterVirtualMuted })
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                settings.masterVirtualMuted
                  ? 'bg-[#36171a] border-[#dc2626] text-[#fecaca]'
                  : 'bg-[#1c2c4d] border-[#3b82f6]/60 text-[#dbeafe]'
              }`}
            >
              {settings.masterVirtualMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              {settings.masterVirtualMuted ? 'Reativar' : 'Silenciar'}
            </button>

            <button
              type="button"
              onClick={onToggleVirtualCam}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                virtualCamActive
                  ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
                  : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
              }`}
            >
              {virtualCamActive ? 'Parar Câmera A/V' : 'Iniciar Câmera A/V'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Routing Matrix Table */}
      <section className="bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#232833] bg-[#151921]">
          <div>
            <h2 className="text-sm font-semibold text-[#eef0f4]">
              Matriz de roteamento e sincronia por canal
            </h2>
            <p className="text-xs text-[#8491a8]">
              Escolha exatamente quais fontes seguem para a Câmera Virtual (Meet/Zoom), fones de monitoramento e gravação local.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#232833] text-[11px] font-medium text-[#8491a8]">
                <th className="py-2.5 px-4">Canal</th>
                <th className="py-2.5 px-3">Nível</th>
                <th className="py-2.5 px-3">Volume</th>
                <th className="py-2.5 px-3 text-center">Câmera Virtual (A/V)</th>
                <th className="py-2.5 px-3 text-center">Monitor (Fones)</th>
                <th className="py-2.5 px-3 text-center">Gravação</th>
                <th className="py-2.5 px-3 text-right">Atraso (ms)</th>
                <th className="py-2.5 px-4 text-right">Processamento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e232e] text-xs">
              {channels.map((ch) => {
                const meter = meterReadings[ch.id] ?? {
                  leftDb: -60,
                  rightDb: -60,
                  peakDb: -60,
                  clipping: false,
                };
                const isConnected = connectedChannelIds.has(ch.id);

                return (
                  <tr key={ch.id} className="hover:bg-[#161a23] transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#eef0f4]">{ch.name}</span>
                        {ch.kind === 'microphone' && !isConnected && (
                          <button
                            type="button"
                            onClick={() => onConnectMicChannel(ch)}
                            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[10px] font-medium transition-colors"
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
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2563eb]/20 hover:bg-[#2563eb]/40 text-[#93c5fd] text-[10px] font-medium transition-colors"
                            >
                              Capturar
                            </button>
                          ) : (
                            <span className="text-[10px] font-medium text-[#4ade80]">Ativo</span>
                          ))}
                      </div>
                      <p className="text-[11px] text-[#6e7787] mt-0.5">
                        {ch.deviceLabel ||
                          (ch.kind === 'desktop_audio'
                            ? 'Clique em Capturar → Tela inteira + áudio do sistema (ou Mixagem Estéreo)'
                            : ch.kind === 'test_tone'
                            ? 'Oscilador senoidal 1 kHz'
                            : 'Microfone padrão')}
                      </p>
                    </td>

                    <td className="py-3 px-3 w-[150px]">
                      <VuMeter
                        leftDb={meter.leftDb}
                        rightDb={meter.rightDb}
                        peakDb={meter.peakDb}
                        muted={ch.muted}
                        orientation="horizontal"
                      />
                    </td>

                    <td className="py-3 px-3 w-[160px]">
                      <div className="flex items-center gap-2">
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
                        <span className="font-mono tabular text-[11px] text-[#c2c8d4] w-14 text-right">
                          {ch.muted ? 'Mudo' : formatDb(ch.volumeDb)}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateChannel(ch.id, { sendToVirtualCam: !ch.sendToVirtualCam })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                          ch.sendToVirtualCam
                            ? 'bg-[#162747] border-[#3b82f6]/70 text-[#93c5fd]'
                            : 'bg-[#181c24] border-[#2a313f] text-[#6e7787]'
                        }`}
                      >
                        <Radio className="w-3 h-3" />
                        {ch.sendToVirtualCam ? 'Enviando' : 'Desligado'}
                      </button>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateChannel(ch.id, { sendToMonitor: !ch.sendToMonitor })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                          ch.sendToMonitor
                            ? 'bg-[#142c1f] border-[#16a34a]/70 text-[#86efac]'
                            : 'bg-[#181c24] border-[#2a313f] text-[#6e7787]'
                        }`}
                      >
                        <Headphones className="w-3 h-3" />
                        {ch.sendToMonitor ? 'Ativo' : 'Desligado'}
                      </button>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateChannel(ch.id, { sendToRecord: !ch.sendToRecord })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                          ch.sendToRecord
                            ? 'bg-[#311c1e] border-[#dc2626]/60 text-[#fca5a5]'
                            : 'bg-[#181c24] border-[#2a313f] text-[#6e7787]'
                        }`}
                      >
                        <Disc className="w-3 h-3" />
                        {ch.sendToRecord ? 'Incluído' : 'Fora'}
                      </button>
                    </td>

                    <td className="py-3 px-3 text-right font-mono tabular text-[#c2c8d4]">
                      {ch.filters.delayMs} ms
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenChannelFilters(ch)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-[11px] text-[#e2e8f0] transition-colors whitespace-nowrap"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        EQ / Filtros
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
