import React, { useRef, useState } from 'react';
import { Check, Copy, Droplets, Footprints, Upload, Watch } from 'lucide-react';
import {
  parseHealthJson,
  parseSamsungHealthFiles,
  SamsungHealthDaySummary,
} from '../utils/samsungHealthParser';
import { Modal } from './Modal';

interface SamsungHealthModalProps {
  open: boolean;
  onClose: () => void;
  onApplyMetrics: (payload: { stepsCurrent?: number; waterCurrent?: number }) => void;
}

const HEALTH_CONNECT_TEMPLATE = `{
  "date": "2026-12-11",
  "steps": 8420,
  "waterMl": 1750
}`;

export function SamsungHealthModal({
  open,
  onClose,
  onApplyMetrics,
}: SamsungHealthModalProps) {
  const [mode, setMode] = useState<'csv' | 'json'>('csv');
  const [cupSizeMl, setCupSizeMl] = useState<number>(250);
  const [parsedDays, setParsedDays] = useState<SamsungHealthDaySummary[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [detectedFiles, setDetectedFiles] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [jsonInput, setJsonInput] = useState('');
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedSummary = parsedDays.find((d) => d.date === selectedDate) ?? parsedDays[0] ?? null;

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const res = await parseSamsungHealthFiles(files);
    setParsedDays(res.days);
    setSelectedDate(res.days[0]?.date ?? '');
    setDetectedFiles(res.detectedFiles);
    setWarnings(res.warnings);
  };

  const handleParseJson = () => {
    if (!jsonInput.trim()) return;
    const res = parseHealthJson(jsonInput, 'Health Connect JSON');
    setParsedDays(res.days);
    setSelectedDate(res.days[0]?.date ?? '');
    setDetectedFiles(res.detectedFiles);
    setWarnings(res.warnings);
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(HEALTH_CONNECT_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors in restricted frames
    }
  };

  const handleApply = () => {
    if (!selectedSummary) return;
    const patch: { stepsCurrent?: number; waterCurrent?: number } = {};
    if (selectedSummary.steps !== undefined) {
      patch.stepsCurrent = Math.max(0, Math.min(200000, Math.round(selectedSummary.steps)));
    }
    if (selectedSummary.waterMl !== undefined) {
      const cups = Math.round(selectedSummary.waterMl / Math.max(100, cupSizeMl));
      patch.waterCurrent = Math.max(0, Math.min(30, cups));
    }
    onApplyMetrics(patch);
    onClose();
  };

  const resetState = () => {
    setParsedDays([]);
    setSelectedDate('');
    setDetectedFiles([]);
    setWarnings([]);
    setJsonInput('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Sync Samsung Health (Galaxy Watch)"
      subtitle="Import real steps and water intake exported from your Galaxy Watch via Samsung Health or Health Connect."
      onClose={handleClose}
    >
      <div className="space-y-4">
        {/* Mode switcher */}
        <div className="flex items-center gap-1.5 bg-[#F7F5F2] p-1 rounded-full">
          <button
            type="button"
            onClick={() => {
              setMode('csv');
              setWarnings([]);
            }}
            className={`flex-1 py-1.5 px-3 rounded-full text-xs font-medium transition-colors ${
              mode === 'csv'
                ? 'bg-[#181818] text-white'
                : 'text-[#7A7670] hover:text-[#1F1F1F]'
            }`}
          >
            Samsung Health CSV Export
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('json');
              setWarnings([]);
            }}
            className={`flex-1 py-1.5 px-3 rounded-full text-xs font-medium transition-colors ${
              mode === 'json'
                ? 'bg-[#181818] text-white'
                : 'text-[#7A7670] hover:text-[#1F1F1F]'
            }`}
          >
            Health Connect / JSON
          </button>
        </div>

        {/* Explanation note + cup size selector */}
        <div className="rounded-2xl bg-[#F7F5F2] p-3.5 text-xs text-[#7A7670] space-y-2">
          <div className="flex items-start gap-2">
            <Watch className="w-4 h-4 text-[#1F1F1F] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Samsung Health stores Galaxy Watch data locally on Android without a public web API.
              Export from <strong className="text-[#1F1F1F]">Samsung Health → Settings → Download personal data</strong>, then upload{' '}
              <span className="font-mono text-[11px] text-[#1F1F1F]">step_daily_trend*.csv</span> and{' '}
              <span className="font-mono text-[11px] text-[#1F1F1F]">water_intake*.csv</span> together.
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-[#EAE6DF]">
            <span className="text-[11px] font-medium text-[#1F1F1F]">Water cup conversion</span>
            <select
              value={cupSizeMl}
              onChange={(e) => setCupSizeMl(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#EAE6DF] text-xs text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
            >
              <option value={200}>1 cup = 200 mL</option>
              <option value={250}>1 cup = 250 mL (Standard)</option>
              <option value={300}>1 cup = 300 mL</option>
              <option value={500}>1 bottle = 500 mL</option>
            </select>
          </div>
        </div>

        {mode === 'csv' ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              multiple
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-[#DFD8CC] hover:border-[#181818] bg-[#FAF9F6] flex flex-col items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-5 h-5 text-[#1F1F1F]" />
              <span className="text-xs font-semibold text-[#1F1F1F]">
                Select Samsung Health CSV or JSON files
              </span>
              <span className="text-[11px] text-[#7A7670]">
                You can select both step_daily_trend and water_intake CSVs at once
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="sh-json-input" className="text-xs font-medium text-[#7A7670]">
                Paste Health Connect / Tasker JSON
              </label>
              <button
                type="button"
                onClick={handleCopyTemplate}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F1F1F] hover:opacity-75"
              >
                {copied ? <Check className="w-3 h-3 text-[#285935]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied format' : 'Copy JSON format'}
              </button>
            </div>
            <textarea
              id="sh-json-input"
              rows={4}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder={HEALTH_CONNECT_TEMPLATE}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-xs font-mono focus:outline-none focus:border-[#181818]"
            />
            <button
              type="button"
              onClick={handleParseJson}
              className="px-4 py-1.5 rounded-full bg-[#EFECE6] hover:bg-[#E5E0D7] text-xs font-medium text-[#1F1F1F] transition-colors"
            >
              Read JSON metrics
            </button>
          </div>
        )}

        {/* Detected files & warnings */}
        {detectedFiles.length > 0 && (
          <div className="space-y-1">
            {detectedFiles.map((f) => (
              <p key={f} className="text-[11px] text-[#285935] font-medium">
                Parsed: {f}
              </p>
            ))}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="rounded-xl bg-[#FBECE8] px-3 py-2 space-y-1">
            {warnings.map((w) => (
              <p key={w} className="text-[11px] text-[#9E3B24]">
                {w}
              </p>
            ))}
          </div>
        )}

        {/* Preview of parsed day */}
        {selectedSummary && (
          <div className="rounded-2xl border border-[#EAE6DF] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1F1F1F]">Imported watch metrics</span>
              {parsedDays.length > 1 ? (
                <select
                  value={selectedSummary.date}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-[#F7F5F2] border border-[#EAE6DF] text-xs font-mono text-[#1F1F1F]"
                >
                  {parsedDays.slice(0, 60).map((d) => (
                    <option key={d.date} value={d.date}>
                      {d.date}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-mono text-[#7A7670]">{selectedSummary.date}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F7F5F2] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#7A7670]">
                  <Footprints className="w-3.5 h-3.5 text-[#1F1F1F]" />
                  Steps
                </div>
                <p className="font-display text-xl font-bold text-[#1F1F1F] mt-1 tabular-nums">
                  {selectedSummary.steps !== undefined
                    ? selectedSummary.steps.toLocaleString()
                    : 'Not in file'}
                </p>
                {selectedSummary.distanceMeters !== undefined && (
                  <span className="text-[10px] text-[#7A7670] tabular-nums">
                    {(selectedSummary.distanceMeters / 1000).toFixed(2)} km
                    {selectedSummary.calories ? ` · ${selectedSummary.calories} kcal` : ''}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-[#F7F5F2] p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-[#7A7670]">
                  <Droplets className="w-3.5 h-3.5 text-[#1F1F1F]" />
                  Water intake
                </div>
                <p className="font-display text-xl font-bold text-[#1F1F1F] mt-1 tabular-nums">
                  {selectedSummary.waterMl !== undefined
                    ? `${Math.round(selectedSummary.waterMl / cupSizeMl)} cups`
                    : 'Not in file'}
                </p>
                {selectedSummary.waterMl !== undefined && (
                  <span className="text-[10px] text-[#7A7670] tabular-nums">
                    {selectedSummary.waterMl.toLocaleString()} mL logged
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedSummary}
            onClick={handleApply}
            className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 disabled:opacity-40"
          >
            Apply to Today
          </button>
        </div>
      </div>
    </Modal>
  );
}
