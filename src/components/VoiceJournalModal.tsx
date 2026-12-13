import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { TabName, TaskDomain } from '../types/alba';
import type {
  VoiceJournalExtraction,
  VoiceJournalResponse,
  VoiceLanguageMode,
} from '../types/voiceJournal';
import { blobToBase64, WavRecorder } from '../utils/wavRecorder';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';

export interface SelectableVoiceAction {
  id: string;
  section: TabName;
  label: string;
  detail: string;
  kind:
    | 'task'
    | 'vitals'
    | 'event'
    | 'grocery'
    | 'meal'
    | 'workout'
    | 'bodyMetric'
    | 'hard75'
    | 'money';
  index: number;
}

interface VoiceJournalModalProps {
  open: boolean;
  activeTab: TabName;
  existingListNames: string[];
  initialResult?: VoiceJournalResponse | null;
  initialError?: string;
  onClose: () => void;
  onApplyExtraction: (
    extraction: VoiceJournalExtraction,
    selectedKeys: Set<string>,
  ) => void;
}

const DOMAIN_SECTION_MAP: Record<TaskDomain, { section: TabName; label: string }> = {
  today_work: { section: 'Today', label: 'Today · Work Ritual' },
  today_fitness: { section: 'Today', label: 'Today · Fitness Ritual' },
  today_selfcare: { section: 'Today', label: 'Today · Self-care' },
  today_schedule: { section: 'Today', label: 'Today · Schedule' },
  today_coming_up: { section: 'Today', label: 'Today · Coming Up' },
  reminder: { section: 'Today', label: 'Today · Reminder' },
  work_agenda: { section: 'Work', label: 'Work · Agenda' },
  work_carried: { section: 'Work', label: 'Work · Carried Over' },
  work_upcoming: { section: 'Work', label: 'Work · Next 7 Days' },
  cal_highlight: { section: 'Calendar', label: 'Calendar · Highlight' },
  sc_morning: { section: 'Self-care', label: 'Self-care · Morning' },
  sc_night: { section: 'Self-care', label: 'Self-care · Night' },
  sc_hair: { section: 'Self-care', label: 'Self-care · Hair & Body' },
  sc_product: { section: 'Self-care', label: 'Self-care · Product' },
  hard75_note: { section: '75 Hard', label: '75 Hard · Journal Note' },
};

const QUICK_EXAMPLES = [
  'ഇന്ന് രണ്ട് ഗ്ലാസ് വെള്ളം കുടിച്ചു, ഉച്ചഭക്ഷണത്തിന് 250 രൂപ ചെലവായി, പാൽ മുട്ട പലചരക്ക് ലിസ്റ്റിൽ ചേർക്ക്.',
  'Drank 2 more cups of water, finished my 45-min outdoor run for 75 Hard, and spent ₹380 on groceries.',
  'Remind me to review Q1 roadmap at 3 PM, log 73.4 kg body weight, and schedule dentist on Dec 19.',
];

const LANGUAGE_MODES: { value: VoiceLanguageMode; label: string }[] = [
  { value: 'auto', label: 'Auto (EN / മലയാളം)' },
  { value: 'ml', label: 'മലയാളം' },
  { value: 'en', label: 'English' },
];

export function buildSelectableActions(
  extraction: VoiceJournalExtraction,
): SelectableVoiceAction[] {
  const items: SelectableVoiceAction[] = [];

  extraction.tasks.forEach((t, idx) => {
    const meta = DOMAIN_SECTION_MAP[t.domain] ?? { section: 'Today', label: 'Task' };
    const extra = [t.timeLabel, t.category, t.tag].filter(Boolean).join(' · ');
    items.push({
      id: `task_${idx}`,
      section: meta.section,
      label: `${meta.label}: ${t.title}`,
      detail: extra || (t.done ? 'Marked completed' : 'New item'),
      kind: 'task',
      index: idx,
    });
  });

  if (extraction.vitals?.hasVitals) {
    const v = extraction.vitals;
    const parts: string[] = [];
    if (v.waterDelta) parts.push(`${v.waterDelta > 0 ? '+' : ''}${v.waterDelta} cups water`);
    if (v.waterCurrent !== undefined) parts.push(`Water set to ${v.waterCurrent} cups`);
    if (v.stepsDelta) parts.push(`+${v.stepsDelta.toLocaleString()} steps`);
    if (v.stepsCurrent !== undefined) parts.push(`Steps set to ${v.stepsCurrent.toLocaleString()}`);
    if (v.sleepHours) parts.push(`Sleep ${v.sleepHours}`);
    if (v.sleepQuality) parts.push(v.sleepQuality);
    if (v.mood) parts.push(`Mood: ${v.mood}`);
    if (parts.length > 0) {
      items.push({
        id: 'vitals_0',
        section: 'Today',
        label: 'Update Daily Vitals',
        detail: parts.join(' · '),
        kind: 'vitals',
        index: 0,
      });
    }
  }

  extraction.events.forEach((ev, idx) => {
    items.push({
      id: `event_${idx}`,
      section: 'Calendar',
      label: `Calendar Event: ${ev.title}`,
      detail: `Date ${ev.dateKey}`,
      kind: 'event',
      index: idx,
    });
  });

  extraction.groceryItems.forEach((gi, idx) => {
    items.push({
      id: `grocery_${idx}`,
      section: 'Groceries',
      label: `Grocery: ${gi.name} (×${Math.max(1, gi.qty || 1)})`,
      detail: gi.listName ? `List: ${gi.listName}` : 'Default shopping list',
      kind: 'grocery',
      index: idx,
    });
  });

  extraction.meals.forEach((m, idx) => {
    items.push({
      id: `meal_${idx}`,
      section: 'Groceries',
      label: `Meal Plan (${m.day} ${m.slot})`,
      detail: m.text,
      kind: 'meal',
      index: idx,
    });
  });

  extraction.workouts.forEach((w, idx) => {
    items.push({
      id: `workout_${idx}`,
      section: 'Fitness',
      label: `Workout: ${w.title}`,
      detail: `${w.day} · ${w.duration} min · ${w.calories} kcal${w.completed ? ' · Completed' : ''}`,
      kind: 'workout',
      index: idx,
    });
  });

  extraction.bodyMetrics.forEach((b, idx) => {
    items.push({
      id: `bodyMetric_${idx}`,
      section: 'Fitness',
      label: `Body Weight: ${b.weightKg} kg`,
      detail: [b.dateLabel, b.note].filter(Boolean).join(' · '),
      kind: 'bodyMetric',
      index: idx,
    });
  });

  if (extraction.hard75?.hasUpdates) {
    const h = extraction.hard75;
    const parts: string[] = [];
    if (h.diet) parts.push('Diet ✓');
    if (h.workout1) parts.push('Workout #1 ✓');
    if (h.workout2Outdoor) parts.push('Outdoor Workout #2 ✓');
    if (h.water) parts.push('1 Gallon Water ✓');
    if (h.read10Pages) parts.push('Read 10 Pages ✓');
    if (h.progressPhoto) parts.push('Progress Photo ✓');
    if (h.waterBottlesDelta) parts.push(`+${h.waterBottlesDelta} water bottle(s)`);
    if (h.dietPlan) parts.push(`Diet: ${h.dietPlan}`);
    if (h.currentBook) parts.push(`Book: ${h.currentBook}`);
    if (h.outdoorFocus) parts.push(`Outdoor: ${h.outdoorFocus}`);
    if (parts.length > 0) {
      items.push({
        id: 'hard75_0',
        section: '75 Hard',
        label: 'Update 75 Hard Progress',
        detail: parts.join(' · '),
        kind: 'hard75',
        index: 0,
      });
    }
  }

  extraction.moneyRecords.forEach((m, idx) => {
    const kindLabel = m.kind === 'expense' ? 'Expense' : m.kind === 'bill' ? 'Bill' : 'Income';
    items.push({
      id: `money_${idx}`,
      section: 'Money',
      label: `${kindLabel}: ${m.title} ($${m.amount.toFixed(2)})`,
      detail: `${m.category} · ${m.method} · ${m.dateLabel}`,
      kind: 'money',
      index: idx,
    });
  });

  return items;
}

export function VoiceJournalModal({
  open,
  activeTab,
  existingListNames,
  initialResult = null,
  initialError = '',
  onClose,
  onApplyExtraction,
}: VoiceJournalModalProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [languageMode, setLanguageMode] = useState<VoiceLanguageMode>('auto');
  const [manualText, setManualText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<VoiceJournalResponse | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const isPressedRef = useRef(false);
  const recorderRef = useRef<WavRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const actions = useMemo(
    () => (result ? buildSelectableActions(result.extraction) : []),
    [result],
  );

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const sendToVoiceApi = useCallback(
    async (payload: { audioBase64?: string; mimeType?: string; text?: string }) => {
      setIsProcessing(true);
      setErrorMsg('');
      try {
        const resp = await fetch('/api/voice-journal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            languageMode,
            activeTab,
            existingListNames,
            currentDateIso: new Date().toISOString().slice(0, 10),
          }),
        });
        const data = (await resp.json()) as Partial<VoiceJournalResponse> & { error?: string };
        if (!resp.ok || !data.extraction) {
          throw new Error(data.error || 'Could not process voice note.');
        }
        const responseData: VoiceJournalResponse = {
          transcript: data.transcript ?? payload.text ?? '',
          extraction: data.extraction,
        };
        setResult(responseData);
        const nextActions = buildSelectableActions(responseData.extraction);
        setSelectedKeys(new Set(nextActions.map((a) => a.id)));
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
      } finally {
        setIsProcessing(false);
      }
    },
    [activeTab, existingListNames, languageMode],
  );

  const finishRecording = useCallback(() => {
    if (!isPressedRef.current) return;
    isPressedRef.current = false;
    clearTimer();
    setIsStarting(false);
    setIsRecording(false);
    setRecordingSeconds(0);
    setAudioLevel(0);

    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;

    const captured = recorder.stop();
    if (!captured || captured.durationMs < 300 || captured.blob.size < 1000) {
      setErrorMsg('Hold the mic button while speaking, then release to send.');
      return;
    }
    if (captured.rms < 0.0015) {
      setErrorMsg(
        'No voice audio was detected. Check that your microphone is unmuted, then hold and speak clearly.',
      );
      return;
    }

    void (async () => {
      try {
        const base64 = await blobToBase64(captured.blob);
        await sendToVoiceApi({ audioBase64: base64, mimeType: captured.mimeType });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to encode recording.');
      }
    })();
  }, [clearTimer, sendToVoiceApi]);

  useEffect(() => {
    if (!open) {
      isPressedRef.current = false;
      clearTimer();
      recorderRef.current?.abort();
      recorderRef.current = null;
      setIsStarting(false);
      setIsRecording(false);
      setRecordingSeconds(0);
      setAudioLevel(0);
      return;
    }

    if (initialResult) {
      setResult(initialResult);
      const nextActions = buildSelectableActions(initialResult.extraction);
      setSelectedKeys(new Set(nextActions.map((a) => a.id)));
      setErrorMsg('');
    } else if (initialError) {
      setResult(null);
      setSelectedKeys(new Set());
      setErrorMsg(initialError);
    }

    const handleGlobalPointerEnd = () => {
      if (isPressedRef.current) {
        finishRecording();
      }
    };

    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
      isPressedRef.current = false;
      clearTimer();
      recorderRef.current?.abort();
      recorderRef.current = null;
    };
  }, [open, initialResult, initialError, clearTimer, finishRecording]);

  const handleMicPointerDown = async (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isProcessing || isPressedRef.current) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    isPressedRef.current = true;
    setIsStarting(true);
    setErrorMsg('');
    setResult(null);

    const recorder = new WavRecorder();
    try {
      await recorder.start((lvl) => setAudioLevel(lvl));

      if (!isPressedRef.current) {
        recorder.abort();
        setIsStarting(false);
        setAudioLevel(0);
        setErrorMsg('Microphone is ready — hold the button down while speaking, then release.');
        return;
      }

      recorderRef.current = recorder;
      setIsStarting(false);
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 89) {
            finishRecording();
            return 90;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      recorder.abort();
      isPressedRef.current = false;
      setIsStarting(false);
      setIsRecording(false);
      setAudioLevel(0);
      const errMsg = err instanceof Error ? err.message : '';
      const errName = err instanceof DOMException ? err.name : '';
      setErrorMsg(
        errMsg === 'UNSUPPORTED'
          ? 'Microphone recording is not supported in this browser. Type your note below.'
          : errName === 'NotFoundError'
            ? 'No microphone was found on this device. Type or paste your note below.'
            : 'Microphone access was blocked. Allow microphone permission in your browser, or type your note below.',
      );
    }
  };

  const handleMicPointerRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isPressedRef.current) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    finishRecording();
  };

  const handleAnalyzeText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualText.trim();
    if (!trimmed || isProcessing) return;
    await sendToVoiceApi({ text: trimmed });
  };

  const toggleAction = (id: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmApply = () => {
    if (!result || selectedKeys.size === 0) return;
    onApplyExtraction(result.extraction, selectedKeys);
    setResult(null);
    setManualText('');
    setSelectedKeys(new Set());
    onClose();
  };

  const handleReset = () => {
    setResult(null);
    setErrorMsg('');
    setSelectedKeys(new Set());
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <Modal
      open={open}
      title="Voice AI Journal"
      subtitle="Speak naturally in English or മലയാളം (Malayalam) — AI transcribes and routes details to your tabs."
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Recorder Stage */}
        {!result && (
          <>
            {/* Language Mode Selector */}
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {LANGUAGE_MODES.map((mode) => {
                const active = languageMode === mode.value;
                return (
                  <button
                    key={mode.value}
                    type="button"
                    disabled={isRecording || isProcessing}
                    onClick={() => setLanguageMode(mode.value)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#181818] text-white'
                        : 'bg-[#F7F5F2] text-[#5D5953] border border-[#EAE6DF] hover:bg-[#EFECE6]'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#F7F5F2] border border-[#EAE6DF] p-5 flex flex-col items-center text-center gap-3">
              <button
                type="button"
                disabled={isProcessing}
                onPointerDown={(e) => void handleMicPointerDown(e)}
                onPointerUp={handleMicPointerRelease}
                onPointerCancel={handleMicPointerRelease}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="Press and hold to talk"
                className={`relative select-none touch-none w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-md cursor-pointer disabled:opacity-60 ${
                  isRecording
                    ? 'bg-[#B94A38] text-white scale-110'
                    : isStarting
                      ? 'bg-[#2B2B2B] text-white scale-98'
                      : 'bg-[#181818] text-white hover:bg-[#2F2F2F] active:scale-95'
                }`}
              >
                {isRecording && (
                  <span
                    className="absolute inset-0 rounded-full bg-[#B94A38]/25 transition-transform duration-100 pointer-events-none"
                    style={{ transform: `scale(${1.15 + audioLevel * 0.45})` }}
                  />
                )}
                {isProcessing || isStarting ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[#E6C79C] relative z-10" />
                ) : (
                  <Mic className={`w-6 h-6 relative z-10 ${isRecording ? 'text-white' : 'text-[#E6C79C]'}`} />
                )}
              </button>

              <div>
                <p className="font-display font-semibold text-sm text-[#1F1F1F]">
                  {isProcessing
                    ? 'Transcribing & extracting details…'
                    : isStarting
                      ? 'Starting microphone… keep holding'
                      : isRecording
                        ? `Listening · ${formatTimer(recordingSeconds)}`
                        : 'Press & hold to talk'}
                </p>
                <p className="text-xs text-[#7A7670] mt-0.5">
                  {isRecording
                    ? 'Release when finished — AI will sort everything into the right tabs'
                    : 'Supports English, മലയാളം (Malayalam), and Manglish automatically'}
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[#FDF2F0] border border-[#E8C5BD] px-3.5 py-2.5 text-xs text-[#9A4B3C]">
                {errorMsg}
              </div>
            )}

            {/* Text Fallback / Quick Dictation Box */}
            <form onSubmit={handleAnalyzeText} className="space-y-2.5">
              <label className="block text-xs font-medium text-[#5D5953]">
                Or type / paste a quick note (English or മലയാളം)
              </label>
              <div className="flex items-start gap-2">
                <textarea
                  rows={2}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  disabled={isRecording || isProcessing}
                  placeholder='e.g. "2 ഗ്ലാസ് വെള്ളം കുടിച്ചു, 250 രൂപ ലഞ്ച്" or "Spent 280 on lunch, remind me at 4 PM"'
                  className="flex-1 rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818] resize-none"
                />
                <button
                  type="submit"
                  disabled={!manualText.trim() || isRecording || isProcessing}
                  aria-label="Analyze note with AI"
                  className="h-10 px-3.5 rounded-xl bg-[#181818] text-white text-xs font-medium hover:bg-[#2F2F2F] disabled:opacity-40 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Sort
                </button>
              </div>
            </form>

            {/* Quick Try Examples */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#7A7670]">
                Try saying or clicking an example
              </p>
              <div className="flex flex-col gap-1.5">
                {QUICK_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={isRecording || isProcessing}
                    onClick={() => setManualText(example)}
                    className="text-left text-xs text-[#5D5953] bg-[#FAF8F5] hover:bg-[#EFECE6] border border-[#EAE6DF] rounded-xl px-3 py-2 transition-colors line-clamp-2"
                  >
                    &ldquo;{example}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Review Extracted Details Stage */}
        {result && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F7F5F2] border border-[#EAE6DF] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#7A7670]">
                    <Sparkles className="w-3 h-3 text-[#8B6A3E]" />
                    Transcript
                  </span>
                  {result.extraction.detectedLanguage && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#EAE6DF] text-[#5D5953]">
                      {result.extraction.detectedLanguage}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs text-[#7A7670] hover:text-[#1F1F1F]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Record again
                </button>
              </div>
              <p className="text-sm text-[#1F1F1F] leading-relaxed">&ldquo;{result.transcript}&rdquo;</p>
              {result.extraction.englishTranslation && (
                <p className="text-xs text-[#5D5953] italic">
                  Translation: {result.extraction.englishTranslation}
                </p>
              )}
              <p className="text-xs text-[#7A7670] pt-0.5">{result.extraction.summary}</p>
            </div>

            {actions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDD6CA] bg-[#FAF8F5] p-5 text-center space-y-2">
                <p className="text-sm font-medium text-[#1F1F1F]">
                  No specific routine items were detected
                </p>
                <p className="text-xs text-[#7A7670]">
                  Try mentioning a task, reminder, workout, grocery item, expense, or 75 Hard rule.
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium mt-1"
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {actions.map((action) => {
                    const checked = selectedKeys.has(action.id);
                    return (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => toggleAction(action.id)}
                        className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                          checked
                            ? 'bg-white border-[#181818]/25 shadow-xs'
                            : 'bg-[#FAF8F5] border-[#EAE6DF] opacity-60'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="pt-0.5">
                            <CheckCircle checked={checked} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1F1F1F] leading-snug">
                              {action.label}
                            </p>
                            <p className="text-xs text-[#7A7670] mt-0.5">{action.detail}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[#F2EFEA] text-[#5D5953] whitespace-nowrap shrink-0">
                          {action.section}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFECE6]">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2] transition-colors"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    disabled={selectedKeys.size === 0}
                    onClick={handleConfirmApply}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-semibold hover:bg-[#2F2F2F] disabled:opacity-40 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Add {selectedKeys.size} detail{selectedKeys.size === 1 ? '' : 's'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
