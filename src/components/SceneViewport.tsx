import React, { useRef, useState } from 'react';
import {
  Camera,
  MonitorUp,
  AppWindow,
  Settings2,
  SlidersHorizontal,
  ArrowRightLeft,
  PictureInPicture2,
  Maximize2,
  Radio,
} from 'lucide-react';
import {
  AccessibilityColors,
  Scene,
  SceneSource,
  SceneTransform,
} from '../types/studio';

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
  snapEnabled: boolean;
  snapSensitivityPx: number;
  snapToScreenEdges: boolean;
  snapToOtherSources: boolean;
  accessibility: AccessibilityColors;
  onUpdateSourceTransform: (sceneId: string, sourceId: string, transform: SceneTransform) => void;
  onTransitionToProgram: () => void;
  onCutToProgram: () => void;
  onActivateCamera: () => void;
  onActivateCapture: (surface: 'monitor' | 'window' | 'any') => void;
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

function isCaptureKind(kind: SceneSource['kind']) {
  return kind === 'monitor' || kind === 'window' || kind === 'game' || kind === 'screen';
}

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
  snapEnabled,
  snapSensitivityPx,
  snapToScreenEdges,
  snapToOtherSources,
  accessibility,
  onUpdateSourceTransform,
  onTransitionToProgram,
  onCutToProgram,
  onActivateCamera,
  onActivateCapture,
  onOpenSourceProps,
  onOpenSourceFilters,
  onOpenPip,
}) => {
  const editableScene = studioMode ? previewScene : activeScene;
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const selectionBorderColor = accessibility.enabled
    ? accessibility.sourceSelected
    : '#3b82f6';

  const handlePointerDown = (e: React.PointerEvent, mode: 'move' | 'resize') => {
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
      let nextX = Math.max(-0.5, Math.min(0.95, dragState.orig.x + dx));
      let nextY = Math.max(-0.5, Math.min(0.95, dragState.orig.y + dy));

      if (snapEnabled) {
        const threshX = snapSensitivityPx / Math.max(100, dragState.rectW);
        const threshY = snapSensitivityPx / Math.max(100, dragState.rectH);
        const w = dragState.orig.w;
        const h = dragState.orig.h;

        if (snapToScreenEdges) {
          if (Math.abs(nextX) < threshX) nextX = 0;
          if (Math.abs(nextY) < threshY) nextY = 0;
          if (Math.abs(nextX + w - 1) < threshX) nextX = 1 - w;
          if (Math.abs(nextY + h - 1) < threshY) nextY = 1 - h;
        }
        if (snapToOtherSources) {
          for (const other of editableScene.sources) {
            if (other.id === dragState.sourceId || !other.visible) continue;
            const ox = other.transform.x;
            const oy = other.transform.y;
            const ow = other.transform.w;
            const oh = other.transform.h;
            if (Math.abs(nextX - (ox + ow)) < threshX) nextX = ox + ow;
            if (Math.abs(nextX + w - ox) < threshX) nextX = ox - w;
            if (Math.abs(nextY - (oy + oh)) < threshY) nextY = oy + oh;
            if (Math.abs(nextY + h - oy) < threshY) nextY = oy - h;
          }
        }
      }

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
  const firstCaptureSource = editableScene.sources.find((s) => isCaptureKind(s.kind));
  const anyWebcamConnected = editableScene.sources.some(
    (s) => s.kind === 'webcam' && connectedSourceIds.has(s.id)
  );
  const anyCaptureConnected = editableScene.sources.some(
    (s) => isCaptureKind(s.kind) && connectedSourceIds.has(s.id)
  );

  const canDragSelected =
    selectedSource &&
    !selectedSource.locked &&
    selectedSource.visible &&
    selectedSource.kind !== 'microphone' &&
    selectedSource.kind !== 'desktop_audio' &&
    selectedSource.kind !== 'app_audio';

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
      <div className="flex-1 min-h-[260px] bg-[#0a0c10] border border-[#232833] rounded-md p-3 flex items-center justify-center relative overflow-hidden">
        {studioMode ? (
          <div className="w-full h-full grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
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
                      borderColor: selectionBorderColor,
                    }}
                    className="absolute border-2 cursor-move"
                  >
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'resize')}
                      style={{ backgroundColor: selectionBorderColor }}
                      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 border border-white rounded-[2px] cursor-nwse-resize"
                    />
                  </div>
                )}
              </div>
            </div>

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
              className="relative max-w-full max-h-full aspect-video w-auto h-full bg-black border border-[#2563eb]/80 rounded-[2px] overflow-hidden"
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
                    borderColor: selectionBorderColor,
                  }}
                  className="absolute border-2 cursor-move"
                >
                  <span
                    style={{ backgroundColor: selectionBorderColor }}
                    className="absolute -top-5 left-0 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-t whitespace-nowrap"
                  >
                    {selectedSource.name}
                  </span>
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'resize')}
                    style={{ backgroundColor: selectionBorderColor }}
                    title="Redimensionar fonte"
                    className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 border border-white rounded-[2px] cursor-nwse-resize"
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

      {/* Selected source toolbar */}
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
              {canDragSelected && (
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
          {firstCaptureSource && (
            <button
              type="button"
              onClick={() =>
                onActivateCapture(
                  firstCaptureSource.kind === 'monitor'
                    ? 'monitor'
                    : firstCaptureSource.kind === 'window'
                    ? 'window'
                    : 'any'
                )
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                anyCaptureConnected
                  ? 'bg-[#14271d] border-[#16a34a]/60 text-[#86efac]'
                  : 'bg-[#181c24] hover:bg-[#222834] border-[#2d3544] text-[#e2e8f0]'
              }`}
            >
              {firstCaptureSource.kind === 'window' ? (
                <AppWindow className="w-3.5 h-3.5" />
              ) : (
                <MonitorUp className="w-3.5 h-3.5" />
              )}
              {anyCaptureConnected
                ? 'Captura Ativa'
                : firstCaptureSource.kind === 'window'
                ? 'Capturar Janela'
                : 'Capturar Monitor'}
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
