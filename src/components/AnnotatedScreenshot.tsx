import React, { useEffect, useMemo, useState } from 'react';
import type { HelpBadgePosition, HelpCalloutSpec } from '../data/helpIndopanetTypes';
import { IndopanetLogo } from './IndopanetLogo';
import {
  validateImageNaturalDimensions,
  validateScreenshotSpec,
} from '../utils/helpAnnotationValidation';

export interface AnnotatedScreenshotProps {
  slideId: string;
  src: string;
  alt: string;
  naturalWidth: number;
  naturalHeight: number;
  callouts: HelpCalloutSpec[];
  showMarkers?: boolean;
  compactMarkers?: boolean;
  stepBadge?: string;
  caption?: string;
  showLegend?: boolean;
  activeCalloutId?: number | null;
  onActiveCalloutChange?: (id: number | null) => void;
  onImageClick?: () => void;
  onImageError?: () => void;
  previewFallbackTitle?: string;
}

function getBadgeClampStyle(
  callout: HelpCalloutSpec,
  badgeSizePx: number
): React.CSSProperties {
  const half = badgeSizePx / 2;
  const maxOffset = `calc(100% - ${badgeSizePx + 2}px)`;
  const pos: HelpBadgePosition = callout.badgePosition;
  const xEdgePct = pos.endsWith('right')
    ? callout.box.left + callout.box.width
    : callout.box.left;
  const yEdgePct = pos.startsWith('bottom')
    ? callout.box.top + callout.box.height
    : callout.box.top;

  return {
    left: `clamp(2px, calc(${xEdgePct}% - ${half}px), ${maxOffset})`,
    top: `clamp(2px, calc(${yEdgePct}% - ${half}px), ${maxOffset})`,
    width: `${badgeSizePx}px`,
    height: `${badgeSizePx}px`,
  };
}

export const AnnotatedScreenshot: React.FC<AnnotatedScreenshotProps> = ({
  slideId,
  src,
  alt,
  naturalWidth,
  naturalHeight,
  callouts,
  showMarkers = true,
  compactMarkers = false,
  stepBadge,
  caption,
  showLegend = true,
  activeCalloutId: controlledActiveId,
  onActiveCalloutChange,
  onImageClick,
  onImageError,
  previewFallbackTitle = 'Pratinjau gambar',
}) => {
  const [internalActiveId, setInternalActiveId] = useState<number | null>(null);
  const [lockedId, setLockedId] = useState<number | null>(null);
  const [isBroken, setIsBroken] = useState(false);

  const activeId =
    controlledActiveId !== undefined
      ? controlledActiveId
      : lockedId ?? internalActiveId;

  const setActiveId = (nextId: number | null) => {
    setInternalActiveId(nextId);
    onActiveCalloutChange?.(nextId);
  };

  useEffect(() => {
    setInternalActiveId(null);
    setLockedId(null);
    setIsBroken(false);
  }, [slideId, src]);

  const validation = useMemo(
    () =>
      validateScreenshotSpec({
        slideId,
        naturalWidth,
        naturalHeight,
        callouts,
      }),
    [slideId, naturalWidth, naturalHeight, callouts]
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const seriousIssues = validation.issues.filter((i) => i.severity === 'error');
    if (seriousIssues.length > 0) {
      console.warn(
        `[AnnotatedScreenshot:${slideId}] Validasi batas/ID callout gagal:`,
        seriousIssues
      );
    }
  }, [slideId, validation]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const imgEl = e.currentTarget;
    if (!import.meta.env.DEV) return;
    const mismatch = validateImageNaturalDimensions(
      imgEl.naturalWidth,
      imgEl.naturalHeight,
      naturalWidth,
      naturalHeight
    );
    if (mismatch) {
      console.warn(`[AnnotatedScreenshot:${slideId}] ${mismatch.message}`);
    }
  };

  const handleImageError = () => {
    setIsBroken(true);
    onImageError?.();
  };

  const badgeSizePx = compactMarkers ? 18 : 22;

  return (
    <figure className="block w-full m-0">
      {/* Kontainer koordinat terkunci ketat ke rasio piksel asli tanpa padding/margin internal */}
      <div
        data-testid="annotated-screenshot-frame"
        data-slide-id={slideId}
        data-natural-width={naturalWidth}
        data-natural-height={naturalHeight}
        data-bounds-valid={validation.boundsValid ? 'true' : 'false'}
        style={{ aspectRatio: `${naturalWidth} / ${naturalHeight}` }}
        onClick={onImageClick}
        className={`relative block w-full overflow-hidden select-none bg-slate-950 ${
          onImageClick ? 'cursor-zoom-in' : ''
        }`}
      >
        {!isBroken ? (
          <>
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onLoad={handleImageLoad}
              onError={handleImageError}
              className="block w-full h-auto"
            />

            {showMarkers &&
              callouts.map((callout) => {
                const isActive = activeId === callout.id;
                const isDimmed = activeId !== null && !isActive;

                return (
                  <React.Fragment key={`${slideId}-callout-${callout.id}`}>
                    <div
                      data-testid={`slide-annotation-box-${callout.id}`}
                      data-verified={callout.verified ? 'true' : 'false'}
                      tabIndex={0}
                      role="button"
                      aria-label={`${callout.id}. ${callout.label}`}
                      aria-pressed={lockedId === callout.id}
                      onMouseEnter={() => setActiveId(callout.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(callout.id)}
                      onBlur={() => setActiveId(null)}
                      onClick={(e) => {
                        if (onImageClick) return;
                        e.stopPropagation();
                        setLockedId((prev) =>
                          prev === callout.id ? null : callout.id
                        );
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          setLockedId((prev) =>
                            prev === callout.id ? null : callout.id
                          );
                        }
                      }}
                      style={{
                        top: `${callout.box.top}%`,
                        left: `${callout.box.left}%`,
                        width: `${callout.box.width}%`,
                        height: `${callout.box.height}%`,
                        border: '2px solid #DC2626',
                        boxShadow: isActive
                          ? '0 0 0 1px rgba(255,255,255,0.95), 0 0 0 3px rgba(220,38,38,0.45)'
                          : '0 0 0 1px rgba(255,255,255,0.85)',
                        backgroundColor: isActive
                          ? 'rgba(220, 38, 38, 0.14)'
                          : 'rgba(220, 38, 38, 0.06)',
                        opacity: isDimmed ? 0.42 : 1,
                      }}
                      className={`absolute rounded-[2px] focus-visible:outline-none transition-[opacity,background-color,box-shadow] duration-150 motion-reduce:transition-none ${
                        isActive ? 'z-20' : 'z-10'
                      }`}
                    />

                    <span
                      data-testid={`slide-annotation-badge-${callout.id}`}
                      aria-hidden="true"
                      style={{
                        ...getBadgeClampStyle(callout, badgeSizePx),
                        backgroundColor: '#DC2626',
                        opacity: isDimmed ? 0.48 : 1,
                        transform: isActive ? 'scale(1.12)' : 'scale(1)',
                      }}
                      className={`pointer-events-none absolute rounded-full text-white font-mono tabular-nums font-bold flex items-center justify-center ring-2 ring-white/95 shadow-sm transition-[transform,opacity] duration-150 motion-reduce:transition-none ${
                        compactMarkers ? 'text-[9.5px]' : 'text-[10.5px]'
                      } ${isActive ? 'z-30' : 'z-20'}`}
                    >
                      {callout.id}
                    </span>
                  </React.Fragment>
                );
              })}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300 space-y-2">
            <IndopanetLogo className="w-10 h-12 opacity-80" />
            <div className="text-xs font-semibold">{alt}</div>
            <div className="text-[11px] text-slate-400">
              {previewFallbackTitle}
              {stepBadge ? ` ${stepBadge}` : ''}
            </div>
          </div>
        )}
      </div>

      {/* Caption & Legenda Bernomor 1-ke-1 yang Sinkron (Hover / Focus / Tap) */}
      {showLegend && (caption || callouts.length > 0) && (
        <figcaption
          data-testid="carousel-slide-caption"
          className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-[#08101C] space-y-2.5"
        >
          {caption && (
            <p className="text-[12.5px] leading-relaxed text-slate-800 dark:text-slate-100 font-medium">
              {stepBadge && (
                <span className="font-mono text-[#0B6E8C] dark:text-cyan-400 mr-1.5">
                  [{stepBadge}]
                </span>
              )}
              {caption}
            </p>
          )}

          {callouts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-800/80">
              {callouts.map((callout) => {
                const isActive = activeId === callout.id;
                const isLocked = lockedId === callout.id;
                return (
                  <button
                    key={`${slideId}-legend-${callout.id}`}
                    type="button"
                    data-testid={`slide-legend-item-${callout.id}`}
                    aria-pressed={isLocked}
                    onMouseEnter={() => setActiveId(callout.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(callout.id)}
                    onBlur={() => setActiveId(null)}
                    onClick={() =>
                      setLockedId((prev) =>
                        prev === callout.id ? null : callout.id
                      )
                    }
                    className={`w-full text-left flex items-start gap-2 px-2 py-1.5 rounded-md border transition-[background-color,border-color] duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
                      isActive
                        ? 'bg-red-50/80 dark:bg-red-950/35 border-[#DC2626]/65 text-slate-950 dark:text-white'
                        : 'bg-white/75 dark:bg-[#0D1524] border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: '#DC2626' }}
                      className="w-4 h-4 rounded-full text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
                    >
                      {callout.id}
                    </span>
                    <span className="min-w-0 leading-snug">
                      <span className="block text-[11.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {callout.label}
                      </span>
                      {callout.description &&
                        callout.description !== callout.label && (
                          <span className="block text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {callout.description}
                          </span>
                        )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
};
