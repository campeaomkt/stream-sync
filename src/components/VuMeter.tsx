import React from 'react';
import { dbToMeterPercent } from '../utils/audioMath';

interface VuMeterProps {
  leftDb: number;
  rightDb: number;
  peakDb: number;
  muted?: boolean;
  orientation?: 'vertical' | 'horizontal';
  showScale?: boolean;
  className?: string;
}

const SCALE_MARKS = [0, -12, -24, -36, -48, -60];

export const VuMeter: React.FC<VuMeterProps> = ({
  leftDb,
  rightDb,
  peakDb,
  muted = false,
  orientation = 'vertical',
  showScale = false,
  className = '',
}) => {
  const pctL = muted ? 0 : dbToMeterPercent(leftDb);
  const pctR = muted ? 0 : dbToMeterPercent(rightDb);
  const pctPeak = muted ? 0 : dbToMeterPercent(peakDb);

  if (orientation === 'horizontal') {
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        {[pctL, pctR].map((pct, idx) => (
          <div
            key={idx}
            className="relative h-2 w-full overflow-hidden rounded-[2px] bg-[#0b0e14] border border-[#232833]"
          >
            <div
              className="h-full origin-left transition-[width] duration-75"
              style={{
                width: `${pct}%`,
                background:
                  pct > 92
                    ? '#dc2626'
                    : pct > 75
                    ? 'linear-gradient(to right, #16a34a 0%, #16a34a 72%, #eab308 88%, #dc2626 100%)'
                    : 'linear-gradient(to right, #15803d 0%, #22c55e 100%)',
              }}
            />
            {pctPeak > 2 && (
              <div
                className="absolute top-0 bottom-0 w-[2px]"
                style={{
                  left: `calc(${Math.min(99, pctPeak)}% - 1px)`,
                  backgroundColor: pctPeak > 94 ? '#ef4444' : '#e2e8f0',
                }}
              />
            )}
          </div>
        ))}
        {showScale && (
          <div className="flex justify-between text-[9px] font-mono tabular text-[#6e7787] px-0.5">
            <span>-60</span>
            <span>-36</span>
            <span>-24</span>
            <span>-12</span>
            <span>0 dB</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-stretch gap-1 select-none ${className}`}>
      <div className="flex gap-[3px] items-stretch h-full">
        {[pctL, pctR].map((pct, idx) => (
          <div
            key={idx}
            className="relative w-2.5 h-full rounded-[2px] bg-[#0b0e14] border border-[#232833] overflow-hidden"
          >
            <div
              className="absolute bottom-0 left-0 right-0 transition-[height] duration-75"
              style={{
                height: `${pct}%`,
                background:
                  'linear-gradient(to top, #15803d 0%, #22c55e 62%, #eab308 82%, #dc2626 98%)',
              }}
            />
            {pctPeak > 2 && (
              <div
                className="absolute left-0 right-0 h-[2px]"
                style={{
                  bottom: `calc(${Math.min(98, pctPeak)}%)`,
                  backgroundColor: pctPeak > 94 ? '#ef4444' : '#e2e8f0',
                }}
              />
            )}
          </div>
        ))}
      </div>
      {showScale && (
        <div className="flex flex-col justify-between h-full text-[9px] font-mono tabular text-[#6e7787] leading-none py-[1px]">
          {SCALE_MARKS.map((mark) => (
            <span key={mark}>{mark}</span>
          ))}
        </div>
      )}
    </div>
  );
};
