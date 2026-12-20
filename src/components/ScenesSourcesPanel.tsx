import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Unlock, Plus, Trash2, ArrowUp, ArrowDown, Copy, Settings2, Video, Monitor, AppWindow, Gamepad2, Mic, Volume2, Volume1, Image as ImageIcon, Film, Type, Keyboard, Square, Presentation, Layers, Globe, Sparkles, Circle } from 'lucide-react';
import { Scene, SceneSource, SourceKind } from '../types/studio';

interface ScenesSourcesPanelProps {
  scenes: Scene[];
  activeSceneId: string;
  previewSceneId: string;
  studioMode: boolean;
  selectedSourceId: string | null;
  connectedSourceIds: Set<string>;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: () => void;
  onDeleteScene: () => void;
  onRenameScene: (sceneId: string, name: string) => void;
  onMoveScene: (dir: -1 | 1) => void;
  onSelectSource: (sourceId: string | null) => void;
  onToggleSourceVisible: (sourceId: string) => void;
  onToggleSourceLock: (sourceId: string) => void;
  onMoveSource: (sourceId: string, dir: -1 | 1) => void;
  onDeleteSource: (sourceId: string) => void;
  onOpenAddSource: () => void;
  onOpenSourceProps: (source: SceneSource) => void;
}

export function getSourceIcon(kind: SourceKind, className = 'w-3.5 h-3.5') {
  switch (kind) {
    case 'webcam':
      return <Video className={className} />;
    case 'monitor':
    case 'screen':
      return <Monitor className={className} />;
    case 'window':
      return <AppWindow className={className} />;
    case 'game':
      return <Gamepad2 className={className} />;
    case 'microphone':
      return <Mic className={className} />;
    case 'desktop_audio':
      return <Volume2 className={className} />;
    case 'app_audio':
      return <Volume1 className={className} />;
    case 'slideshow':
      return <Presentation className={className} />;
    case 'scene_ref':
      return <Layers className={className} />;
    case 'browser':
      return <Globe className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    case 'video':
      return <Film className={className} />;
    case 'text':
      return <Type className={className} />;
    case 'virtual_keyboard':
      return <Keyboard className={className} />;
    case 'glow':
      return <Sparkles className={className} />;
    case 'shadow':
      return <Circle className={className} />;
    case 'stroke':
    case 'color':
    default:
      return <Square className={className} />;
  }
}

export const ScenesSourcesPanel: React.FC<ScenesSourcesPanelProps> = ({
  scenes,
  activeSceneId,
  previewSceneId,
  studioMode,
  selectedSourceId,
  connectedSourceIds,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onRenameScene,
  onMoveScene,
  onSelectSource,
  onToggleSourceVisible,
  onToggleSourceLock,
  onMoveSource,
  onDeleteSource,
  onOpenAddSource,
  onOpenSourceProps,
}) => {
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentSceneId = studioMode ? previewSceneId : activeSceneId;
  const currentScene = scenes.find((s) => s.id === currentSceneId) ?? scenes[0];

  const startRename = (scene: Scene) => {
    setEditingSceneId(scene.id);
    setEditingName(scene.name);
    setTimeout(() => inputRef.current?.select(), 10);
  };

  const commitRename = () => {
    if (editingSceneId && editingName.trim()) {
      onRenameScene(editingSceneId, editingName.trim());
    }
    setEditingSceneId(null);
  };

  return (
    <aside className="flex flex-col w-full lg:w-[272px] shrink-0 gap-2.5 min-h-0">
      {/* Scenes panel */}
      <section className="flex flex-col flex-1 min-h-[180px] bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#232833] bg-[#151921]">
          <h2 className="text-xs font-semibold text-[#eef0f4] tracking-wide">Cenas</h2>
          <span className="text-[11px] font-mono tabular text-[#6e7787]">{scenes.length}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {scenes.map((scene) => {
            const isProgram = scene.id === activeSceneId;
            const isPreview = studioMode && scene.id === previewSceneId;
            const isSelected = studioMode ? isPreview : isProgram;

            return (
              <div
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                onDoubleClick={() => startRename(scene)}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-[4px] cursor-pointer text-[13px] transition-colors select-none ${
                  isSelected
                    ? 'bg-[#2563eb] text-white font-medium'
                    : isProgram && studioMode
                    ? 'bg-[#182235] text-[#eef0f4] border border-[#2563eb]/40'
                    : 'text-[#c2c8d4] hover:bg-[#1c212c] hover:text-white'
                }`}
              >
                {editingSceneId === scene.id ? (
                  <input
                    ref={inputRef}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setEditingSceneId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full bg-[#0b0d10] text-white text-xs px-1.5 py-0.5 rounded border border-[#60a5fa] focus:outline-none"
                  />
                ) : (
                  <>
                    <span className="truncate pr-2">{scene.name}</span>
                    {studioMode && isProgram && (
                      <span className="text-[10px] font-mono uppercase text-[#93c5fd] shrink-0">
                        PGM
                      </span>
                    )}
                    {studioMode && isPreview && !isProgram && (
                      <span className="text-[10px] font-mono uppercase text-white/90 shrink-0">
                        PRV
                      </span>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 px-2 py-1.5 border-t border-[#232833] bg-[#151921]">
          <button
            type="button"
            onClick={onAddScene}
            title="Nova cena"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicateScene}
            title="Duplicar cena"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteScene}
            disabled={scenes.length <= 1}
            title="Remover cena"
            className="p-1.5 rounded hover:bg-[#2b1a1c] text-[#c2c8d4] hover:text-[#ef4444] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#c2c8d4] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[#232833] mx-1" />
          <button
            type="button"
            onClick={() => onMoveScene(-1)}
            title="Mover cena para cima"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMoveScene(1)}
            title="Mover cena para baixo"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Sources panel */}
      <section className="flex flex-col flex-[1.2] min-h-[210px] bg-[#12151b] border border-[#232833] rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#232833] bg-[#151921]">
          <h2 className="text-xs font-semibold text-[#eef0f4] tracking-wide truncate">
            Fontes
          </h2>
          <span className="text-[11px] font-mono tabular text-[#6e7787] shrink-0">
            {currentScene?.sources.length ?? 0}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {currentScene && currentScene.sources.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-[#6e7787]">
              Nenhuma fonte nesta cena. Clique em + para adicionar câmera, tela ou teclado virtual.
            </div>
          )}

          {/* Render top-most layer first like OBS */}
          {currentScene &&
            [...currentScene.sources].reverse().map((source) => {
              const isSelected = selectedSourceId === source.id;
              const isLive = connectedSourceIds.has(source.id);

              return (
                <div
                  key={source.id}
                  onClick={() => onSelectSource(source.id)}
                  onDoubleClick={() => onOpenSourceProps(source)}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-[4px] cursor-pointer text-[12.5px] transition-colors ${
                    isSelected
                      ? 'bg-[#202a3d] text-white border border-[#3b82f6]/50'
                      : 'text-[#c2c8d4] hover:bg-[#1c212c] hover:text-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={isLive ? 'text-[#22c55e]' : 'text-[#8491a8]'}>
                      {getSourceIcon(source.kind)}
                    </span>
                    <span className={`truncate ${!source.visible ? 'opacity-45 line-through' : ''}`}>
                      {source.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSourceProps(source);
                      }}
                      title="Propriedades"
                      className="p-1 rounded hover:bg-[#2a3344] text-[#8491a8] hover:text-white transition-colors"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSourceVisible(source.id);
                      }}
                      title={source.visible ? 'Ocultar fonte' : 'Mostrar fonte'}
                      className={`p-1 rounded hover:bg-[#2a3344] transition-colors ${
                        source.visible ? 'text-[#c2c8d4]' : 'text-[#5a6375]'
                      }`}
                    >
                      {source.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSourceLock(source.id);
                      }}
                      title={source.locked ? 'Desbloquear posição' : 'Bloquear posição'}
                      className={`p-1 rounded hover:bg-[#2a3344] transition-colors ${
                        source.locked ? 'text-[#eab308]' : 'text-[#6e7787] hover:text-[#c2c8d4]'
                      }`}
                    >
                      {source.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>

        <div className="flex items-center gap-0.5 px-2 py-1.5 border-t border-[#232833] bg-[#151921]">
          <button
            type="button"
            onClick={onOpenAddSource}
            title="Adicionar fonte"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar
          </button>
          <button
            type="button"
            onClick={() => selectedSourceId && onDeleteSource(selectedSourceId)}
            disabled={!selectedSourceId}
            title="Remover fonte"
            className="p-1.5 rounded hover:bg-[#2b1a1c] text-[#c2c8d4] hover:text-[#ef4444] disabled:opacity-35 transition-colors ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => selectedSourceId && onMoveSource(selectedSourceId, 1)}
            disabled={!selectedSourceId}
            title="Trazer para frente"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white disabled:opacity-35 transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => selectedSourceId && onMoveSource(selectedSourceId, -1)}
            disabled={!selectedSourceId}
            title="Enviar para trás"
            className="p-1.5 rounded hover:bg-[#222834] text-[#c2c8d4] hover:text-white disabled:opacity-35 transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </aside>
  );
};
