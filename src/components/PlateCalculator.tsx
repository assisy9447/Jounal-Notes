import { useState } from 'react';
import { calculateBarbellPlates } from '../data/exerciseLibrary';

interface PlateCalculatorProps {
  initialWeight?: number;
  compact?: boolean;
}

const KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const LB_PLATES = [45, 35, 25, 10, 5, 2.5];

const PLATE_COLORS: Record<number, string> = {
  25: 'bg-[#9E3B24] text-white h-16',
  45: 'bg-[#181818] text-white h-16',
  20: 'bg-[#181818] text-white h-15',
  35: 'bg-[#C8A472] text-[#181818] h-14',
  15: 'bg-[#D9B68B] text-[#181818] h-14',
  10: 'bg-[#7F9E84] text-white h-12',
  5: 'bg-[#EAE6DF] text-[#181818] h-10',
  2.5: 'bg-[#C7C2B8] text-[#181818] h-9',
  1.25: 'bg-[#DDD8CE] text-[#181818] h-8',
};

export function PlateCalculator({ initialWeight = 60, compact = false }: PlateCalculatorProps) {
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [barWeight, setBarWeight] = useState<number>(20);
  const [targetWeight, setTargetWeight] = useState<string>(String(initialWeight));
  const [enabledPlates, setEnabledPlates] = useState<number[]>(KG_PLATES);

  const handleUnitChange = (next: 'kg' | 'lb') => {
    setUnit(next);
    if (next === 'kg') {
      setBarWeight(20);
      setEnabledPlates(KG_PLATES);
      setTargetWeight('60');
    } else {
      setBarWeight(45);
      setEnabledPlates(LB_PLATES);
      setTargetWeight('135');
    }
  };

  const togglePlate = (p: number) => {
    setEnabledPlates((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p].sort((a, b) => b - a),
    );
  };

  const allPlates = unit === 'kg' ? KG_PLATES : LB_PLATES;
  const parsedTarget = Math.max(0, Number(targetWeight) || 0);
  const breakdown = calculateBarbellPlates(parsedTarget, barWeight, enabledPlates);

  const flatSidePlates: number[] = [];
  breakdown.platesPerSide.forEach((p) => {
    for (let i = 0; i < p.count; i++) flatSidePlates.push(p.weight);
  });

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] space-y-4'
      }
    >
      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-base text-[#1F1F1F]">
              Barbell plate calculator
            </h3>
            <p className="text-xs text-[#7A7670]">
              OpenGym plate math per side based on your gym plates
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[#F7F5F2] p-0.5 rounded-full">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleUnitChange(u)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium uppercase ${
                  unit === u ? 'bg-[#181818] text-white' : 'text-[#7A7670]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-[#7A7670] block mb-1">
            Target weight ({unit})
          </label>
          <input
            type="number"
            step="0.5"
            min={0}
            max={1000}
            value={targetWeight}
            onChange={(e) => setTargetWeight(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm font-mono tabular-nums focus:outline-none focus:border-[#181818]"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-[#7A7670] block mb-1">
            Bar weight ({unit})
          </label>
          <select
            value={barWeight}
            onChange={(e) => setBarWeight(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm font-mono tabular-nums focus:outline-none focus:border-[#181818]"
          >
            {unit === 'kg' ? (
              <>
                <option value={20}>20 kg (Olympic)</option>
                <option value={15}>15 kg (Women&apos;s)</option>
                <option value={10}>10 kg (EZ / Technique)</option>
                <option value={0}>0 kg (No bar)</option>
              </>
            ) : (
              <>
                <option value={45}>45 lb (Olympic)</option>
                <option value={35}>35 lb (Women&apos;s)</option>
                <option value={25}>25 lb (EZ Bar)</option>
                <option value={0}>0 lb (No bar)</option>
              </>
            )}
          </select>
        </div>
      </div>

      {/* Visual Barbell Sleeve Preview */}
      <div className="rounded-2xl bg-[#F7F5F2] p-4">
        <div className="flex items-center justify-between text-xs mb-3">
          <span className="font-medium text-[#7A7670]">Load per side</span>
          <span className="font-mono font-semibold text-[#1F1F1F] tabular-nums">
            Total: {breakdown.achievedTotal} {unit}
          </span>
        </div>

        <div className="flex items-center justify-center min-h-[72px] gap-1 overflow-x-auto py-1">
          <div className="w-10 h-2.5 bg-[#8E8A84] rounded-l-full shrink-0" />
          <div className="w-2.5 h-6 bg-[#595651] rounded-sm shrink-0" />
          {flatSidePlates.length === 0 ? (
            <span className="text-xs text-[#7A7670] px-3">Empty bar</span>
          ) : (
            flatSidePlates.map((w, idx) => (
              <div
                key={`${w}-${idx}`}
                className={`min-w-[26px] px-1.5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                  PLATE_COLORS[w] ?? 'bg-[#181818] text-white h-12'
                }`}
              >
                {w}
              </div>
            ))
          )}
          <div className="w-12 h-2.5 bg-[#B5B0A8] rounded-r-full shrink-0" />
        </div>

        {breakdown.platesPerSide.length > 0 && (
          <p className="text-center text-xs text-[#1F1F1F] font-mono tabular-nums mt-2">
            Each side:{' '}
            {breakdown.platesPerSide.map((p) => `${p.count}×${p.weight}${unit}`).join(' + ')}
          </p>
        )}
        {breakdown.remainderPerSide > 0 && (
          <p className="text-center text-[11px] text-[#9E3B24] mt-1">
            Short by {breakdown.remainderPerSide * 2} {unit} with selected plates
          </p>
        )}
      </div>

      {/* Owned Plates Toggle */}
      <div>
        <span className="text-[11px] font-medium text-[#7A7670] block mb-1.5">
          Available plates ({unit})
        </span>
        <div className="flex flex-wrap gap-1.5">
          {allPlates.map((p) => {
            const on = enabledPlates.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePlate(p)}
                className={`px-2.5 py-1 rounded-full text-xs font-mono tabular-nums transition-colors ${
                  on
                    ? 'bg-[#181818] text-white'
                    : 'bg-[#F7F5F2] text-[#7A7670] hover:bg-[#EFECE6]'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
