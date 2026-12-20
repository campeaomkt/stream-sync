import React from 'react';
import { MonitorPlay, Mic, CheckCircle2, ArrowRight, Bell, Radio } from 'lucide-react';
import { StudioSettings } from '../types/studio';

interface MeetZoomGuideViewProps {
  settings: StudioSettings;
  virtualCamActive: boolean;
  onGoToRouting: () => void;
  onToggleVirtualCam: () => void;
  onPlayChime: () => void;
  onOpenPip: () => void;
}

export const MeetZoomGuideView: React.FC<MeetZoomGuideViewProps> = ({
  settings,
  virtualCamActive,
  onGoToRouting,
  onToggleVirtualCam,
  onPlayChime,
  onOpenPip,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6 max-w-[1160px] mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#232833] pb-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-[#eef0f4] tracking-tight">
            Como usar no Google Meet, Zoom e Teams
          </h1>
          <p className="text-sm text-[#a1a9b8] max-w-2xl">
            Duas formas simples de enviar o vídeo do estúdio junto com todo o áudio mixado (voz + interface + som do sistema) para seus alunos.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPlayChime}
            className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs font-medium text-[#93c5fd] hover:text-white transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            Testar sinal A/V
          </button>
          <button
            type="button"
            onClick={onToggleVirtualCam}
            className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              virtualCamActive
                ? 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
                : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {virtualCamActive ? 'Parar Câmera A/V' : 'Iniciar Câmera A/V'}
          </button>
        </div>
      </div>

      {/* Method 1 & Method 2 side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <article className="bg-[#12151b] border border-[#232833] rounded-md p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#60a5fa] font-medium">Método 1 · Mais completo</p>
              <h2 className="text-base font-semibold text-[#eef0f4] mt-0.5">
                Cabo de áudio virtual + Câmera Virtual A/V
              </h2>
            </div>
            <Mic className="w-5 h-5 text-[#60a5fa] shrink-0" />
          </div>

          <ol className="space-y-3 text-xs text-[#c2c8d4] leading-relaxed">
            <li className="flex gap-2.5">
              <span className="font-mono text-[#60a5fa] font-semibold shrink-0">01</span>
              <span>
                Instale um driver gratuito de áudio virtual: <strong className="text-white">VB-CABLE</strong> (Windows) ou <strong className="text-white">BlackHole 2ch</strong> (macOS).
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#60a5fa] font-semibold shrink-0">02</span>
              <span>
                Na aba <strong className="text-white">Roteamento A/V</strong>, escolha <strong className="text-white">CABLE Input (VB-Audio)</strong> ou <strong className="text-white">BlackHole 2ch</strong> como destino do barramento.
                <span className="block text-[#8491a8] mt-0.5">
                  Atual: {settings.virtualAudioOutputLabel}
                </span>
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#60a5fa] font-semibold shrink-0">03</span>
              <span>
                No <strong className="text-white">Mixer de áudio</strong>, mantenha o botão azul <strong className="text-white">A/V Virtual</strong> ativo nos canais que deseja enviar (ex: Mic Principal, Interface e Áudio do Sistema).
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#60a5fa] font-semibold shrink-0">04</span>
              <span>
                No Google Meet ou Zoom, selecione <strong className="text-white">CABLE Output</strong> / <strong className="text-white">BlackHole</strong> como microfone da chamada. Toda a mixagem do StreamSync chegará pronta e limpa.
              </span>
            </li>
          </ol>

          <button
            type="button"
            onClick={onGoToRouting}
            className="mt-auto self-start flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs font-medium text-[#e2e8f0] transition-colors"
          >
            Abrir Roteamento A/V
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </article>

        <article className="bg-[#12151b] border border-[#232833] rounded-md p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#4ade80] font-medium">Método 2 · Sem instalar nada</p>
              <h2 className="text-base font-semibold text-[#eef0f4] mt-0.5">
                Apresentar guia com áudio ou janela PiP
              </h2>
            </div>
            <MonitorPlay className="w-5 h-5 text-[#4ade80] shrink-0" />
          </div>

          <ol className="space-y-3 text-xs text-[#c2c8d4] leading-relaxed">
            <li className="flex gap-2.5">
              <span className="font-mono text-[#4ade80] font-semibold shrink-0">01</span>
              <span>
                Inicie sua chamada normalmente no Google Meet (no Chrome ou Edge) e clique em <strong className="text-white">Apresentar agora</strong>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#4ade80] font-semibold shrink-0">02</span>
              <span>
                Escolha <strong className="text-white">Uma guia</strong>, selecione a guia do <strong className="text-white">StreamSync</strong> e marque a opção <strong className="text-white">Também compartilhar áudio da guia</strong>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#4ade80] font-semibold shrink-0">03</span>
              <span>
                Ou use o botão <strong className="text-white">PiP</strong> abaixo do palco para destacar apenas a imagem limpa da transmissão e compartilhá-la como janela no Zoom/Teams.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-[#4ade80] font-semibold shrink-0">04</span>
              <span>
                Se quiser enviar também a aula gravada depois, clique em <strong className="text-white">Iniciar gravação</strong> — o arquivo `.webm` já salva vídeo e áudio sincronizados juntos.
              </span>
            </li>
          </ol>

          <button
            type="button"
            onClick={onOpenPip}
            className="mt-auto self-start flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs font-medium text-[#e2e8f0] transition-colors"
          >
            Abrir janela flutuante (PiP)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </article>
      </div>

      {/* Checklist per platform */}
      <section className="bg-[#12151b] border border-[#232833] rounded-md p-5">
        <h2 className="text-sm font-semibold text-[#eef0f4] mb-3">
          Checklist rápido antes de começar a aula
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            {
              title: 'Google Meet',
              desc: 'Use "CABLE Output" no microfone e desative o cancelamento de ruído nativo do Meet se usar música ou teclado.',
            },
            {
              title: 'Zoom',
              desc: 'Ative "Áudio Original para Músicos" nas configurações de áudio do Zoom para preservar a qualidade da sua mesa/interface.',
            },
            {
              title: 'Microsoft Teams',
              desc: 'Em Dispositivos > Microfone, selecione a saída virtual e ajuste supressão de ruído para "Baixa" se tocar áudio do sistema.',
            },
            {
              title: 'Sincronia labial (ms)',
              desc: 'Se o vídeo da câmera atrasar em relação à voz, abra EQ / Filtros no canal e ajuste o atraso de 40 ms a 180 ms.',
            },
          ].map((item) => (
            <div key={item.title} className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#eef0f4] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#60a5fa] shrink-0" />
                {item.title}
              </div>
              <p className="text-[#8491a8] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
