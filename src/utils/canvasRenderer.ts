import { Scene, SceneSource, TransitionType } from '../types/studio';

export interface MediaAssetCache {
  videos: Map<string, HTMLVideoElement>;
  images: Map<string, HTMLImageElement>;
  slides: Map<string, HTMLImageElement[]>;
}

const KEYBOARD_ROWS: string[][] = [
  ['ESC', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'BKSP'],
  ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['CAPS', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'ENTER'],
  ['SHIFT', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'RSHIFT'],
  ['CTRL', 'ALT', 'SPACE', 'ALT', 'CTRL', '←', '↑', '↓', '→'],
];

const KEY_WEIGHTS: Record<string, number> = {
  BKSP: 1.8,
  TAB: 1.4,
  '\\': 1.4,
  CAPS: 1.7,
  ENTER: 2.1,
  SHIFT: 2.1,
  RSHIFT: 2.3,
  CTRL: 1.4,
  ALT: 1.3,
  SPACE: 5.5,
  ESC: 1.2,
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  el: HTMLVideoElement | HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  contain = false
) {
  const natW = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
  const natH = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
  if (!natW || !natH) return false;

  const scale = contain ? Math.min(w / natW, h / natH) : Math.max(w / natW, h / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(el, dx, dy, drawW, drawH);
  return true;
}

function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  subtitle: string
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#10151f');
  grad.addColorStop(1, '#182030');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 10, y + 10, Math.max(0, w - 20), Math.max(0, h - 20));

  const titleSize = Math.max(12, Math.min(26, w * 0.032));
  const subSize = Math.max(10, Math.min(15, w * 0.019));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(title, x + w / 2, y + h / 2 - subSize * 0.75);

  ctx.fillStyle = '#7c8aa5';
  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(subtitle, x + w / 2, y + h / 2 + titleSize * 0.7);
}

function drawVirtualKeyboard(
  ctx: CanvasRenderingContext2D,
  source: SceneSource,
  x: number,
  y: number,
  w: number,
  h: number,
  pressedKeys: Set<string>,
  recentKeys: string[]
) {
  const theme = source.keyboardConfig?.theme ?? 'dark';
  const showHistory = source.keyboardConfig?.showKeyHistory ?? true;
  const label = source.keyboardConfig?.label ?? 'Teclado virtual';

  ctx.fillStyle =
    theme === 'light'
      ? 'rgba(241, 245, 249, 0.94)'
      : theme === 'blue'
      ? 'rgba(12, 24, 48, 0.94)'
      : 'rgba(13, 17, 23, 0.92)';
  ctx.fillRect(x, y, w, h);

  const pad = Math.max(8, h * 0.08);
  const headerH = showHistory ? Math.max(18, h * 0.17) : 0;

  if (showHistory) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${Math.max(10, headerH * 0.52)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = theme === 'light' ? '#475569' : '#94a3b8';
    ctx.fillText(label, x + pad, y + headerH * 0.55);

    const historyText = recentKeys.length > 0 ? recentKeys.slice(-8).join('  ·  ') : 'Pressione teclas no teclado';
    ctx.textAlign = 'right';
    ctx.font = `500 ${Math.max(10, headerH * 0.5)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = recentKeys.length > 0 ? (theme === 'light' ? '#1d4ed8' : '#60a5fa') : '#64748b';
    ctx.fillText(historyText, x + w - pad, y + headerH * 0.55);
  }

  const gridTop = y + headerH + pad * 0.4;
  const gridH = h - headerH - pad * 1.4;
  const gridW = w - pad * 2;
  const rowGap = Math.max(3, gridH * 0.04);
  const rowH = (gridH - rowGap * (KEYBOARD_ROWS.length - 1)) / KEYBOARD_ROWS.length;

  KEYBOARD_ROWS.forEach((row, rIdx) => {
    const totalWeight = row.reduce((acc, k) => acc + (KEY_WEIGHTS[k] ?? 1), 0);
    const keyGap = Math.max(3, gridW * 0.004);
    const availW = gridW - keyGap * (row.length - 1);
    let cursorX = x + pad;
    const rowY = gridTop + rIdx * (rowH + rowGap);

    row.forEach((keyLabel) => {
      const weight = KEY_WEIGHTS[keyLabel] ?? 1;
      const keyW = (weight / totalWeight) * availW;
      const isPressed = pressedKeys.has(keyLabel);

      drawRoundedRect(ctx, cursorX, rowY, keyW, rowH, Math.min(5, rowH * 0.2));
      if (isPressed) {
        ctx.fillStyle = '#2563eb';
        ctx.fill();
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle =
          theme === 'light' ? '#ffffff' : theme === 'blue' ? '#162c52' : '#1c2330';
        ctx.fill();
        ctx.strokeStyle =
          theme === 'light' ? '#cbd5e1' : theme === 'blue' ? '#24427a' : '#2c3547';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = Math.max(8, Math.min(13, rowH * (keyLabel.length > 2 ? 0.34 : 0.44)));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isPressed ? '#ffffff' : theme === 'light' ? '#1e293b' : '#cbd5e1';
      ctx.fillText(keyLabel === 'SPACE' ? 'ESPAÇO' : keyLabel, cursorX + keyW / 2, rowY + rowH / 2 + 0.5);

      cursorX += keyW + keyGap;
    });
  });
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  source: SceneSource,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const cfg = source.textConfig ?? {
    text: source.name,
    subtitle: '',
    fontSize: 28,
    textColor: '#ffffff',
    bgColor: 'rgba(11,13,16,0.75)',
    align: 'left' as const,
  };

  ctx.fillStyle = cfg.bgColor;
  ctx.fillRect(x, y, w, h);

  const scaleFactor = Math.max(0.5, Math.min(1.6, w / 420));
  const titleSize = Math.round(cfg.fontSize * scaleFactor);
  const subSize = Math.max(11, Math.round(titleSize * 0.58));
  const padX = Math.max(12, w * 0.045);

  ctx.textBaseline = 'middle';
  ctx.textAlign = cfg.align;
  const anchorX = cfg.align === 'center' ? x + w / 2 : cfg.align === 'right' ? x + w - padX : x + padX;
  const centerY = y + h / 2;

  ctx.fillStyle = cfg.textColor;
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(cfg.text, anchorX, cfg.subtitle ? centerY - subSize * 0.65 : centerY, Math.max(40, w - padX * 2));

  if (cfg.subtitle) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = `400 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(cfg.subtitle, anchorX, centerY + titleSize * 0.58, Math.max(40, w - padX * 2));
  }
}

function isAudioOnlyKind(kind: SceneSource['kind']): boolean {
  return kind === 'microphone' || kind === 'desktop_audio' || kind === 'app_audio';
}

export function renderSceneToContext(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  width: number,
  height: number,
  assets: MediaAssetCache,
  pressedKeys: Set<string>,
  recentKeys: string[],
  allScenes: Scene[] = [],
  visitedSceneIds: Set<string> = new Set(),
  nowMs: number = performance.now()
): void {
  // Clean OBS black base canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  if (visitedSceneIds.has(scene.id)) return;
  const nextVisited = new Set(visitedSceneIds);
  nextVisited.add(scene.id);

  const scale = width / 1280;

  for (const source of scene.sources) {
    if (!source.visible || isAudioOnlyKind(source.kind)) continue;

    const x = source.transform.x * width;
    const y = source.transform.y * height;
    const w = source.transform.w * width;
    const h = source.transform.h * height;
    const radius = source.transform.borderRadius * scale;

    // Effect overlays draw around the frame outside standard clip
    if (source.kind === 'glow' || source.kind === 'shadow' || source.kind === 'stroke') {
      const cfg = source.effectConfig ?? {
        color: source.kind === 'shadow' ? '#000000' : '#3b82f6',
        intensity: 65,
        spread: 18,
      };
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, source.transform.opacity));
      if (source.kind === 'glow') {
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = cfg.spread * scale * 2;
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = Math.max(2, (cfg.intensity / 100) * 6 * scale);
        drawRoundedRect(ctx, x, y, w, h, radius);
        ctx.stroke();
      } else if (source.kind === 'shadow') {
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = cfg.spread * scale * 1.8;
        ctx.shadowOffsetY = Math.max(4, cfg.spread * 0.4 * scale);
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0.15, cfg.intensity / 140)})`;
        drawRoundedRect(ctx, x, y, w, h, radius);
        ctx.fill();
      } else {
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = Math.max(2, cfg.spread * 0.35 * scale);
        drawRoundedRect(ctx, x, y, w, h, radius);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, source.transform.opacity));

    // Clip to the final visible (cropped) viewport box
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();

    // Compute uncropped virtual frame so crop hides edges without stretching
    const crop = source.transform.crop;
    const cL = Math.max(0, Math.min(0.9, crop?.left ?? 0));
    const cR = Math.max(0, Math.min(0.9, crop?.right ?? 0));
    const cT = Math.max(0, Math.min(0.9, crop?.top ?? 0));
    const cB = Math.max(0, Math.min(0.9, crop?.bottom ?? 0));
    const visW = Math.max(0.05, 1 - cL - cR);
    const visH = Math.max(0.05, 1 - cT - cB);
    const drawW = w / visW;
    const drawH = h / visH;
    const drawX = x - drawW * cL;
    const drawY = y - drawH * cT;

    if (source.transform.flipX) {
      ctx.translate(drawX + drawW, drawY);
      ctx.scale(-1, 1);
      ctx.translate(-drawX, -drawY);
    }

    switch (source.kind) {
      case 'color': {
        const c1 = source.colorConfig?.color ?? '#0e1420';
        const c2 = source.colorConfig?.gradientTo;
        if (c2) {
          const grad = ctx.createLinearGradient(drawX, drawY, drawX + drawW, drawY + drawH);
          grad.addColorStop(0, c1);
          grad.addColorStop(1, c2);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = c1;
        }
        ctx.fillRect(drawX, drawY, drawW, drawH);
        break;
      }

      case 'webcam': {
        const vid = assets.videos.get(source.id);
        const drew = vid && vid.readyState >= 2 && drawCoverMedia(ctx, vid, drawX, drawY, drawW, drawH, false);
        if (!drew) {
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Abra Propriedades para escolher a câmera');
        }
        break;
      }

      case 'monitor':
      case 'window':
      case 'game':
      case 'screen': {
        const vid = assets.videos.get(source.id);
        const drew = vid && vid.readyState >= 2 && drawCoverMedia(ctx, vid, drawX, drawY, drawW, drawH, true);
        if (!drew) {
          const hint =
            source.kind === 'monitor'
              ? 'Clique em Capturar Monitor para selecionar a tela'
              : source.kind === 'window'
              ? 'Clique em Capturar Janela para escolher o aplicativo'
              : source.kind === 'game'
              ? 'Clique em Capturar Jogo para selecionar janela/tela'
              : 'Clique em Compartilhar Tela (com áudio opcional)';
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, hint);
        }
        break;
      }

      case 'video': {
        const vid = assets.videos.get(source.id);
        const drew = vid && vid.readyState >= 2 && drawCoverMedia(ctx, vid, drawX, drawY, drawW, drawH, true);
        if (!drew) {
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Carregue um arquivo de vídeo em Propriedades');
        }
        break;
      }

      case 'image': {
        const img = assets.images.get(source.id);
        const drew = img && img.complete && img.naturalWidth > 0 && drawCoverMedia(ctx, img, drawX, drawY, drawW, drawH, false);
        if (!drew) {
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Selecione uma imagem em Propriedades');
        }
        break;
      }

      case 'slideshow': {
        const slides = assets.slides.get(source.id) ?? [];
        const cfg = source.slideshowConfig;
        if (slides.length > 0 && cfg) {
          const idx = cfg.autoPlay
            ? Math.floor(nowMs / Math.max(1000, cfg.intervalSec * 1000)) % slides.length
            : cfg.currentIndex % slides.length;
          const img = slides[idx];
          if (!img || !drawCoverMedia(ctx, img, drawX, drawY, drawW, drawH, true)) {
            drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Carregando slide...');
          }
        } else {
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Adicione múltiplas imagens em Propriedades');
        }
        break;
      }

      case 'scene_ref': {
        const target = allScenes.find((sc) => sc.id === source.refSceneId);
        if (target && !nextVisited.has(target.id)) {
          const off = document.createElement('canvas');
          off.width = Math.max(2, Math.round(drawW));
          off.height = Math.max(2, Math.round(drawH));
          const offCtx = off.getContext('2d');
          if (offCtx) {
            renderSceneToContext(
              offCtx,
              target,
              off.width,
              off.height,
              assets,
              pressedKeys,
              recentKeys,
              allScenes,
              nextVisited,
              nowMs
            );
            ctx.drawImage(off, drawX, drawY, drawW, drawH);
          }
        } else {
          drawPlaceholder(ctx, drawX, drawY, drawW, drawH, source.name, 'Escolha uma cena em Propriedades');
        }
        break;
      }

      case 'browser': {
        const bcfg = source.browserConfig ?? {
          url: '',
          label: 'Fonte de Navegador',
          bgColor: '#0f172a',
        };
        ctx.fillStyle = bcfg.bgColor || '#0f172a';
        ctx.fillRect(drawX, drawY, drawW, drawH);
        drawPlaceholder(
          ctx,
          drawX,
          drawY,
          drawW,
          drawH,
          bcfg.label || source.name,
          bcfg.url ? `URL configurada: ${bcfg.url}` : 'Defina uma URL ou capture a guia do navegador'
        );
        break;
      }

      case 'virtual_keyboard': {
        drawVirtualKeyboard(ctx, source, drawX, drawY, drawW, drawH, pressedKeys, recentKeys);
        break;
      }

      case 'text': {
        drawTextOverlay(ctx, source, drawX, drawY, drawW, drawH);
        break;
      }

      default:
        break;
    }

    ctx.restore();

    if (source.transform.borderWidth > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, source.transform.opacity));
      drawRoundedRect(ctx, x, y, w, h, radius);
      ctx.strokeStyle = source.transform.borderColor;
      ctx.lineWidth = source.transform.borderWidth * scale;
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function renderTransitionFrame(
  ctx: CanvasRenderingContext2D,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  progress: number,
  type: TransitionType,
  width: number,
  height: number
): void {
  const t = Math.max(0, Math.min(1, progress));
  const eased = 1 - Math.pow(1 - t, 3);

  ctx.clearRect(0, 0, width, height);

  if (type === 'cut' || t >= 1) {
    ctx.drawImage(toCanvas, 0, 0, width, height);
    return;
  }

  if (type === 'fade') {
    ctx.drawImage(fromCanvas, 0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = eased;
    ctx.drawImage(toCanvas, 0, 0, width, height);
    ctx.restore();
    return;
  }

  if (type === 'slide') {
    ctx.drawImage(fromCanvas, -width * eased, 0, width, height);
    ctx.drawImage(toCanvas, width * (1 - eased), 0, width, height);
    return;
  }

  if (type === 'zoom') {
    ctx.drawImage(fromCanvas, 0, 0, width, height);
    const scale = 0.85 + 0.15 * eased;
    const drawW = width * scale;
    const drawH = height * scale;
    ctx.save();
    ctx.globalAlpha = eased;
    ctx.drawImage(toCanvas, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
    ctx.restore();
  }
}
