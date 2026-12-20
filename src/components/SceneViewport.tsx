import React, { useRef, useState } from 'react';
import {
  Camera,
  MonitorUp,
  Settings2,
  SlidersHorizontal,
  ArrowRightLeft,
  PictureInPicture2,
  Maximize2,
  Radio,
} from 'lucide-react';
import { Scene, SceneSource, SceneTransform } from '../types/studio';

interface SceneViewportProps {
  programCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  studioMode: boolean;
  activeScene: Scene;
  previewScene: Scene;
  selectedSource: SceneSource | null;
  connectedSourceIds: Set<string>;
  virtualCamActive: boolean;
  resolutionWidth: number;
  resolutionHeight: number;
  onUpdateSourceTransform: (sceneId: string, sourceId: string, transform: SceneTransform) => void;
  onTransitionToProgram: () => void;
  onCutToProgram: () => void;
  onActivateCamera: () => void;
  onActivateScreen: () => void;
  onOpenSourceProps: (source: SceneSource) => void;
  onOpenSourceFilters: (source: SceneSource) => void;
  onOpenPip: () => void;
}

type DragState = {
  mode: 'move' | 'resize';
  sourceId: string;
  startX: number;
  startY: number;
  orig: SceneTransform;
  rectW: number;
  rectH: number;
};

export const SceneViewport: React.FC<SceneViewportProps> = ({
  programCanvasRef,
  previewCanvasRef,
  studioMode,
  activeScene,
  previewScene,
  selectedSource,
  connectedSourceIds,
  virtualCamActive,
  resolutionWidth,
  resolutionHeight,
  onUpdateSourceTransform,
  onTransitionToProgram,
  onCutToProgram,
  onActivateCamera,
  onActivateScreen,
  onOpenSourceProps,
  onOpenSourceFilters,
  onOpenPip,
}) => {
  const editableScene = studioMode ? previewScene : activeScene;
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const handlePointerDown = (
    e: React.PointerEvent,
    mode: 'move' | 'resize'
  ) => {
    if (!selectedSource || selectedSource.locked || !overlayRef.current) return;
    e.stopPropagation();
    const rect = overlayRef.current.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      mode,
      sourceId: selectedSource.id,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...selectedSource.transform },
      rectW: rect.width,
      rectH: rect.height,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const dx = (e.clientX - dragState.startX) / Math.max(1, dragState.rectW);
    const dy = (e.clientY - dragState.startY) / Math.max(1, dragState.rectH);

    if (dragState.mode === 'move') {
      const nextX = Math.max(-0.5, Math.min(0.95, dragState.orig.x + dx));
      const nextY = Math.max(-0.5, Math.min(0.95, dragState.orig.y + dy));
      onUpdateSourceTransform(editableScene.id, dragState.sourceId, {
        ...dragState.orig,
        x: nextX,
        y: nextY,
      });
    } else {
      const nextW = Math.max(0.08, Math.min(1.5, dragState.orig.w + dx));
      const nextH = Math.max(0.06, Math.min(1.5, dragState.orig.h + dy));
      onUpdateSourceTransform(editableScene.id, dragState.sourceId, {
        ...dragState.orig,
        w: nextW,
        h: nextH,
      });
    }
  };

  const handlePointerUp = () => {
    setDragState(null);
  };

  const hasWebcamSource = editableScene.sources.some((s) => s.kind === 'webcam');
  const hasScreenSource = editableScene.sources.some((s) => s.kind === 'screen');
  const anyWebcamConnected = editableScene.sources.some(
    (s) => s.kind === 'webcam' && connectedSourceIds.has(s.id)
  );
  const anyScreenConnected = editableScene.sources.some(
    (s) => s.kind === 'screen' && connectedSourceIds.has(s.id)
  );

  const canDragSelected =
    selectedSource &&
    !selectedSource.locked &&
    selectedSource.visible &&
    selectedSource.kind !== 'microphone' &&
    selectedSource.kind !== 'desktop_audio';

  const handleResetTransform = () => {
    if (!selectedSource) return;
    onUpdateSourceTransform(editableScene.id, selectedSource.id, {
      ...selectedSource.transform,
      x: 0,
      y: 0,
      w: 1,
      h: 1,
    });
  };

  return (
    <div className="flex flex-col flex-1 min-w-0 min-h-0 gap-2">
      {/* Main canvas area */}
      <div className="flex-1 min-h-[260px] bg-[#07090c] border border-[#232833] rounded-md p-3 flex items-center justify-center relative overflow-hidden">
        {studioMode ? (
          <div className="w-full h-full grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
            {/* Preview monitor */}
            <div className="flex flex-col items-center gap-1.5 min-w-0">
              <div className="flex items-center justify-between w-full text-[11px] text-[#93c5fd] font-medium px-1">
                <span>Prévia — {previewScene.name}</span>
                <span className="font-mono text-[#6e7787] tabular">PRV</span>
              </div>
              <div
                ref={overlayRef}
                className="relative w-full aspect-video bg-black border border-[#334155] rounded overflow-hidden"
              >
                <canvas
                  ref={previewCanvasRef}
                  width={resolutionWidth}
                  height={resolutionHeight}
                  className="w-full h-full block object-contain"
                />
                {canDragSelected && selectedSource && (
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'move')}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    style={{
                      left: `${selectedSource.transform.x * 100}%`,
                      top: `${selectedSource.transform.y * 100}%`,
                      width: `${selectedSource.transform.w * 100}%`,
                      height: `${selectedSource.transform.h * 100}%`,
                    }}
                    className="absolute border-2 border-[#3b82f6] cursor-move"
                  >
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'resize')}
                      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-[#3b82f6] border border-white rounded-[2px] cursor-nwse-resize"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Transition middle column */}
            <div className="flex md:flex-col items-center justify-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onTransitionToProgram}
                className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Transição
              </button>
              <button
                type="button"
                onClick={onCutToProgram}
                className="px-3 py-1.5 rounded bg-[#181c24] hover:bg-[#232936] border border-[#2d3544] text-[#d5dbe6] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Cortar
              </button>
            </div>

            {/* Program monitor */}
            <div className="flex flex-col items-center gap-1.5 min-w-0">
              <div className="flex items-center justify-between w-full text-[11px] text-[#e2e8f0] font-medium px-1">
                <span>Programa — {activeScene.name}</span>
                <span className="font-mono text-[#22c55e] tabular">
                  {virtualCamActive ? 'NO AR (A/V)' : 'PGM'}
                </span>
              </div>
              <div className="relative w-full aspect-video bg-black border border-[#dc2626]/60 rounded overflow-hidden">
                <canvas
                  ref={programCanvasRef}
                  width={resolutionWidth}
                  height={resolutionHeight}
                  className="w-full h-full block object-contain"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <div
              ref={overlayRef}
              className="relative max-w-full max-h-full aspect-video w-auto h-full bg-black border border-[#232833] rounded overflow-hidden"
            >
              <canvas
                ref={programCanvasRef}
                width={resolutionWidth}
                height={resolutionHeight}
                className="w-full h-full block"
              />
              {canDragSelected && selectedSource && (
                <div
                  onPointerDown={(e) => handlePointerDown(e, 'move')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  style={{
                    left: `${selectedSource.transform.x * 100}%`,
                    top: `${selectedSource.transform.y * 100}%`,
                    width: `${selectedSource.transform.w * 100}%`,
                    height: `${selectedSource.transform.h * 100}%`,
                  }}
                  className="absolute border-2 border-[#3b82f6] cursor-move"
                >
                  <span className="absolute -top-5 left-0 bg-[#2563eb] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-t whitespace-nowrap">
                    {selectedSource.name}
                  </span>
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'resize')}
                    title="Redimensionar fonte"
                    className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-[#3b82f6] border border-white rounded-[2px] cursor-nwse-resize"
                  />
                </div>
              )}
              {virtualCamActive && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 px-2 py-1 rounded bg-[#0b0d10]/85 border border-[#2563eb]/60 text-[11px] font-medium text-[#dbeafe]">
                  <Radio className="w-3 h-3 text-[#3b82f6]" />
                  Câmera Virtual A/V ativa
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selected source quick toolbar & capture triggers */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#12151b] border border-[#232833] rounded-md">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs text-[#a1a9b8] truncate max-w-[180px]">
            {selectedSource ? selectedSource.name : 'Nenhuma fonte selecionada'}
          </span>
          {selectedSource && (
            <>
              <button
                type="button"
                onClick={() => onOpenSourceProps(selectedSource)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs text-[#e2e8f0] transition-colors whitespace-nowrap shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Propriedades
              </button>
              <button
                type="button"
                onClick={() => onOpenSourceFilters(selectedSource)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2a313f] text-xs text-[#e2e8f0] transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filtros
              </button>
              {!selectedSource.locked && selectedSource.kind !== 'microphone' && selectedSource.kind !== 'desktop_audio' && (
                <button
                  type="button"
                  onClick={handleResetTransform}
                  title="Ajustar à tela inteira"
                  className="flex items-center gap-1 px-2 py-1 rounded hover:bg-[#222834] text-xs text-[#a1a9b8] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Ajustar
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasWebcamSource && (
            <button
              type="button"
              onClick={onActivateCamera}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                anyWebcamConnected
                  ? 'bg-[#14271d] border-[#16a34a]/60 text-[#86efac]'
                  : 'bg-[#181c24] hover:bg-[#222834] border-[#2d3544] text-[#e2e8f0]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              {anyWebcamConnected ? 'Câmera Ativa' : 'Ativar Câmera'}
            </button>
          )}
          {hasScreenSource && (
            <button
              type="button"
              onClick={onActivateScreen}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                anyScreenConnected
                  ? 'bg-[#14271d] border-[#16a34a]/60 text-[#86efac]'
                  : 'bg-[#181c24] hover:bg-[#222834] border-[#2d3544] text-[#e2e8f0]'
              }`}
            >
              <MonitorUp className="w-3.5 h-3.5" />
              {anyScreenConnected ? 'Tela Ativa' : 'Compartilhar Tela'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPip}
            title="Abrir janela flutuante de saída (útil para compartilhar no Meet/Zoom)"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181c24] hover:bg-[#222834] border border-[#2d3544] text-xs text-[#e2e8f0] transition-colors whitespace-nowrap shrink-0"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            PiP
          </button>
        </div>
      </div>
    </div>
  );
};
