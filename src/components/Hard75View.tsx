import React, { useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  Droplets,
  Dumbbell,
  Flame,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Trophy,
  Utensils,
} from 'lucide-react';
import { Hard75RuleKey, Hard75State, LIMITS, TaskDomain, TaskItem } from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';

interface Hard75ViewProps {
  hard75: Hard75State;
  notes: TaskItem[];
  onUpdateHard75: (next: Hard75State, toastMsg?: string) => void;
  onToggleTask: (taskId: string) => void;
  onAddSectionItem: (
    domain: TaskDomain,
    payload: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onUpdateTask: (
    taskId: string,
    patch: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onDeleteTask: (taskId: string) => void;
}

const NOTE_CATEGORIES = ['Prep', 'Diet', 'Workout', 'Reading', 'Reflection'];

export function Hard75View({
  hard75,
  notes,
  onUpdateHard75,
  onToggleTask,
  onAddSectionItem,
  onUpdateTask,
  onDeleteTask,
}: Hard75ViewProps) {
  const [protocolModalOpen, setProtocolModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [noteModal, setNoteModal] = useState<{
    mode: 'add' | 'edit';
    taskId?: string;
    title: string;
    category: string;
    timeLabel: string;
  } | null>(null);

  // Protocol edit form draft
  const [draftDay, setDraftDay] = useState(String(hard75.currentDay));
  const [draftStartDate, setDraftStartDate] = useState(hard75.startDate);
  const [draftDiet, setDraftDiet] = useState(hard75.dietPlan);
  const [draftBook, setDraftBook] = useState(hard75.currentBook);
  const [draftOutdoor, setDraftOutdoor] = useState(hard75.outdoorFocus);

  const openProtocolModal = () => {
    setDraftDay(String(hard75.currentDay));
    setDraftStartDate(hard75.startDate);
    setDraftDiet(hard75.dietPlan);
    setDraftBook(hard75.currentBook);
    setDraftOutdoor(hard75.outdoorFocus);
    setProtocolModalOpen(true);
  };

  const completedRulesCount = Object.values(hard75.todayRules).filter(Boolean).length;
  const allRulesComplete = completedRulesCount === 6;
  const totalCompletedDays = hard75.completedDays.length;
  const progressPct = Math.round((totalCompletedDays / 75) * 100);
  const daysRemaining = Math.max(0, 75 - totalCompletedDays);
  const isFinished = totalCompletedDays >= 75;

  const toggleRule = (key: Hard75RuleKey) => {
    const nextVal = !hard75.todayRules[key];
    const nextWaterBottles =
      key === 'water' ? (nextVal ? 8 : Math.min(hard75.waterBottles, 7)) : hard75.waterBottles;

    onUpdateHard75({
      ...hard75,
      waterBottles: nextWaterBottles,
      todayRules: {
        ...hard75.todayRules,
        [key]: nextVal,
      },
    });
  };

  const stepWaterBottles = (delta: number) => {
    const nextBottles = Math.max(0, Math.min(8, hard75.waterBottles + delta));
    onUpdateHard75({
      ...hard75,
      waterBottles: nextBottles,
      todayRules: {
        ...hard75.todayRules,
        water: nextBottles >= 8,
      },
    });
  };

  const handleCompleteCurrentDay = () => {
    if (!allRulesComplete) return;
    const day = hard75.currentDay;
    const nextCompleted = Array.from(new Set([...hard75.completedDays, day])).sort((a, b) => a - b);
    const nextBest = Math.max(hard75.bestStreak, nextCompleted.length);
    const nextDay = Math.min(75, day + 1);
    const completedAll75 = nextCompleted.length >= 75;

    onUpdateHard75(
      {
        ...hard75,
        currentDay: nextDay,
        completedDays: nextCompleted,
        bestStreak: nextBest,
        waterBottles: completedAll75 ? 8 : 0,
        todayRules: completedAll75
          ? hard75.todayRules
          : {
              diet: false,
              workout1: false,
              workout2Outdoor: false,
              water: false,
              read10Pages: false,
              progressPhoto: false,
            },
      },
      completedAll75
        ? '75 Hard Complete! All 75 days conquered!'
        : `Day ${day} locked in! Starting Day ${nextDay}.`,
    );
  };

  const handleToggleDayTile = (dayNum: number) => {
    const exists = hard75.completedDays.includes(dayNum);
    const nextCompleted = exists
      ? hard75.completedDays.filter((d) => d !== dayNum)
      : [...hard75.completedDays, dayNum].sort((a, b) => a - b);
    const nextBest = Math.max(hard75.bestStreak, nextCompleted.length);
    onUpdateHard75({
      ...hard75,
      completedDays: nextCompleted,
      bestStreak: nextBest,
    });
  };

  const handleSaveProtocol = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDay = Math.max(1, Math.min(75, Math.round(Number(draftDay) || 1)));
    onUpdateHard75(
      {
        ...hard75,
        currentDay: parsedDay,
        startDate: draftStartDate.trim().slice(0, LIMITS.HARD75_START_DATE_MAX) || hard75.startDate,
        dietPlan: draftDiet.trim().slice(0, LIMITS.HARD75_TEXT_MAX),
        currentBook: draftBook.trim().slice(0, LIMITS.HARD75_TEXT_MAX),
        outdoorFocus: draftOutdoor.trim().slice(0, LIMITS.HARD75_TEXT_MAX),
      },
      '75 Hard protocol updated',
    );
    setProtocolModalOpen(false);
  };

  const handleResetToDay1 = () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    onUpdateHard75(
      {
        ...hard75,
        currentDay: 1,
        startDate: todayIso,
        waterBottles: 0,
        completedDays: [],
        bestStreak: Math.max(hard75.bestStreak, hard75.completedDays.length),
        attempts: Math.min(99, hard75.attempts + 1),
        todayRules: {
          diet: false,
          workout1: false,
          workout2Outdoor: false,
          water: false,
          read10Pages: false,
          progressPhoto: false,
        },
      },
      'Reset to Day 1 — Attempt #' + Math.min(99, hard75.attempts + 1),
    );
    setResetModalOpen(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModal) return;
    const cleanTitle = noteModal.title.trim();
    if (!cleanTitle) return;
    if (noteModal.mode === 'add') {
      onAddSectionItem('hard75_note', {
        title: cleanTitle,
        category: noteModal.category,
        timeLabel: noteModal.timeLabel || `Day ${hard75.currentDay}`,
        tag: noteModal.category,
      });
    } else if (noteModal.taskId) {
      onUpdateTask(noteModal.taskId, {
        title: cleanTitle,
        category: noteModal.category,
        timeLabel: noteModal.timeLabel || `Day ${hard75.currentDay}`,
        tag: noteModal.category,
      });
    }
    setNoteModal(null);
  };

  const ruleCards: Array<{
    key: Hard75RuleKey;
    title: string;
    subtitle: string;
    detail: string;
    icon: typeof Utensils;
    accentBg: string;
  }> = [
    {
      key: 'diet',
      title: 'Follow a Structured Diet',
      subtitle: 'Zero cheat meals · Zero alcohol',
      detail: hard75.dietPlan || 'Tap Edit Protocol to set your diet plan',
      icon: Utensils,
      accentBg: 'bg-[#F5E8D3]',
    },
    {
      key: 'workout1',
      title: 'Workout #1 (45 min)',
      subtitle: 'Strength, conditioning, or studio',
      detail: '45 continuous minutes — log sets in Fitness tab',
      icon: Dumbbell,
      accentBg: 'bg-[#E5ECE6]',
    },
    {
      key: 'workout2Outdoor',
      title: 'Outdoor Workout #2 (45 min)',
      subtitle: 'Must be outdoors, rain or shine',
      detail: hard75.outdoorFocus || '45 min walk, run, ruck, or cycling outdoors',
      icon: Sun,
      accentBg: 'bg-[#F3E2DB]',
    },
    {
      key: 'water',
      title: 'Drink 1 Gallon of Water',
      subtitle: '3.8 L / 128 oz plain water',
      detail: `${hard75.waterBottles * 16} / 128 oz (${(hard75.waterBottles * 0.475).toFixed(1)} L)`,
      icon: Droplets,
      accentBg: 'bg-[#E4ECF3]',
    },
    {
      key: 'read10Pages',
      title: 'Read 10 Pages Non-Fiction',
      subtitle: 'Physical book or e-reader (no audio)',
      detail: hard75.currentBook || 'Tap Edit Protocol to set your book',
      icon: BookOpen,
      accentBg: 'bg-[#EFE8DA]',
    },
    {
      key: 'progressPhoto',
      title: 'Take a Progress Photo',
      subtitle: 'Daily visual accountability check-in',
      detail: `Day ${hard75.currentDay} snapshot logged`,
      icon: Camera,
      accentBg: 'bg-[#ECE6F1]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#7A7670]">
            Mental Toughness Protocol · Attempt #{hard75.attempts} · Started {hard75.startDate}
          </p>
          <h1 className="font-display font-semibold text-2xl sm:text-3xl tracking-tight text-[#1F1F1F] mt-1">
            75 Hard Challenge
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openProtocolModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Protocol
          </button>
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#9A4B3C] hover:bg-[#FDF2F0] hover:border-[#E8C5BD] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Day 1
          </button>
        </div>
      </div>

      {/* Top Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Day Progress Card */}
        <section className="lg:col-span-2 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#181818] text-white flex flex-col items-center justify-center shrink-0">
                {isFinished ? (
                  <Trophy className="w-6 h-6 text-[#E6C79C]" />
                ) : (
                  <>
                    <span className="text-[10px] uppercase tracking-wider text-white/65 leading-none">
                      Day
                    </span>
                    <span className="font-mono font-semibold text-xl leading-tight tabular-nums">
                      {hard75.currentDay}
                    </span>
                  </>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">
                    {isFinished
                      ? '75 Hard Completed!'
                      : `Day ${hard75.currentDay} of 75`}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5E8D3] text-[#5C4626] text-xs font-medium tabular-nums">
                    <Flame className="w-3 h-3" />
                    {totalCompletedDays} logged
                  </span>
                </div>
                <p className="text-xs text-[#7A7670] mt-1">
                  Complete all 6 daily non-negotiables without compromise to unlock the next day.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCompleteCurrentDay}
              disabled={!allRulesComplete || isFinished}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                allRulesComplete && !isFinished
                  ? 'bg-[#181818] text-white hover:bg-[#2F2F2F] shadow-sm cursor-pointer'
                  : 'bg-[#F2EFEA] text-[#9A948B] cursor-not-allowed'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {isFinished
                ? 'Challenge Complete'
                : allRulesComplete
                  ? `Complete Day ${hard75.currentDay}`
                  : `${6 - completedRulesCount} rule${6 - completedRulesCount === 1 ? '' : 's'} left today`}
            </button>
          </div>

          {/* Master Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#7A7670] font-medium">Overall 75-Day Completion</span>
              <span className="font-mono font-semibold text-[#1F1F1F] tabular-nums">
                {progressPct}% ({totalCompletedDays}/75)
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#181818] rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, progressPct)}%` }}
              />
            </div>
          </div>

          {/* 4 Metric Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="rounded-2xl bg-[#F7F5F2] px-3.5 py-3">
              <p className="text-[11px] text-[#7A7670]">Today&apos;s Rules</p>
              <p className="font-mono font-semibold text-base text-[#1F1F1F] mt-0.5 tabular-nums">
                {completedRulesCount} / 6
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F5F2] px-3.5 py-3">
              <p className="text-[11px] text-[#7A7670]">Days Remaining</p>
              <p className="font-mono font-semibold text-base text-[#1F1F1F] mt-0.5 tabular-nums">
                {daysRemaining}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F5F2] px-3.5 py-3">
              <p className="text-[11px] text-[#7A7670]">Best Streak</p>
              <p className="font-mono font-semibold text-base text-[#1F1F1F] mt-0.5 tabular-nums">
                {hard75.bestStreak}d
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F5F2] px-3.5 py-3">
              <p className="text-[11px] text-[#7A7670]">Water Today</p>
              <p className="font-mono font-semibold text-base text-[#1F1F1F] mt-0.5 tabular-nums">
                {hard75.waterBottles * 16} oz
              </p>
            </div>
          </div>
        </section>

        {/* Active Protocol Card */}
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
              Active Ruleset
            </h2>
            <button
              type="button"
              onClick={openProtocolModal}
              aria-label="Edit protocol details"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-[#F7F5F2]">
              <p className="text-[11px] uppercase tracking-wider text-[#7A7670] font-medium">
                Diet Plan
              </p>
              <p className="text-sm font-medium text-[#1F1F1F] mt-0.5">
                {hard75.dietPlan || 'Not configured yet'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F7F5F2]">
              <p className="text-[11px] uppercase tracking-wider text-[#7A7670] font-medium">
                Current Non-Fiction Book
              </p>
              <p className="text-sm font-medium text-[#1F1F1F] mt-0.5">
                {hard75.currentBook || 'Not configured yet'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F7F5F2]">
              <p className="text-[11px] uppercase tracking-wider text-[#7A7670] font-medium">
                Outdoor Workout Focus
              </p>
              <p className="text-sm font-medium text-[#1F1F1F] mt-0.5">
                {hard75.outdoorFocus || 'Not configured yet'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Today's 6 Non-Negotiable Rules */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">
              Day {hard75.currentDay} Non-Negotiables
            </h2>
            <p className="text-xs text-[#7A7670]">
              Tap any card to check off today&apos;s requirement.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-white border border-[#EAE6DF] text-[#1F1F1F] tabular-nums">
            {completedRulesCount} of 6 complete
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ruleCards.map((card) => {
            const Icon = card.icon;
            const checked = hard75.todayRules[card.key];
            return (
              <div
                key={card.key}
                className={`rounded-[20px] border p-5 transition-all flex flex-col justify-between gap-4 ${
                  checked
                    ? 'bg-[#FAF9F6] border-[#181818]/25 shadow-[0_2px_10px_rgba(24,24,24,0.04)]'
                    : 'bg-white border-[#EAE6DF] hover:border-[#D5CFC4] shadow-[0_2px_10px_rgba(24,24,24,0.02)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleRule(card.key)}
                  className="w-full text-left flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        checked ? 'bg-[#181818] text-white' : `${card.accentBg} text-[#1F1F1F]`
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`font-display font-semibold text-sm leading-snug ${
                          checked ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {card.title}
                      </p>
                      <p className="text-xs text-[#7A7670] mt-0.5">{card.subtitle}</p>
                    </div>
                  </div>
                  <div className="pt-0.5">
                    <CheckCircle checked={checked} size="md" />
                  </div>
                </button>

                {card.key === 'water' ? (
                  <div className="pt-3 border-t border-[#F0ECE4] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-[#5D5953] tabular-nums">
                        {hard75.waterBottles}/8 bottles · {hard75.waterBottles * 16} oz
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => stepWaterBottles(-1)}
                          aria-label="Remove 16 oz water bottle"
                          className="w-7 h-7 rounded-full bg-[#F7F5F2] border border-[#EAE6DF] flex items-center justify-center text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepWaterBottles(1)}
                          aria-label="Add 16 oz water bottle"
                          className="w-7 h-7 rounded-full bg-[#181818] text-white flex items-center justify-center hover:bg-[#2F2F2F] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-8 gap-1">
                      {Array.from({ length: 8 }, (_, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 rounded-full transition-colors ${
                            idx < hard75.waterBottles ? 'bg-[#181818]' : 'bg-[#EAE6DF]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#5D5953] pt-3 border-t border-[#F0ECE4] truncate">
                    {card.detail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: 75-Day Grid + Accountability Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 75-Day Accountability Matrix */}
        <section className="lg:col-span-2 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                75-Day Accountability Map
              </h2>
              <p className="text-xs text-[#7A7670]">
                Click any day tile to mark or unmark completion.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#7A7670]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#181818]" /> Done
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F5E8D3] ring-1 ring-[#181818]" /> Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F7F5F2] border border-[#EAE6DF]" /> Upcoming
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 md:grid-cols-15 gap-1.5">
            {Array.from({ length: 75 }, (_, index) => {
              const dayNum = index + 1;
              const isDone = hard75.completedDays.includes(dayNum);
              const isCurrent = dayNum === hard75.currentDay;
              const isMilestone = dayNum === 25 || dayNum === 50 || dayNum === 75;
              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handleToggleDayTile(dayNum)}
                  title={`Day ${dayNum}${isDone ? ' — Completed' : isCurrent ? ' — Current Day' : ''}`}
                  className={`h-9 rounded-xl font-mono text-xs font-medium tabular-nums transition-all flex items-center justify-center relative ${
                    isDone
                      ? 'bg-[#181818] text-white hover:bg-[#2F2F2F]'
                      : isCurrent
                        ? 'bg-[#F5E8D3] text-[#181818] ring-2 ring-[#181818] font-semibold'
                        : 'bg-[#F7F5F2] text-[#7A7670] border border-[#EAE6DF]/80 hover:border-[#C5BEB2] hover:text-[#1F1F1F]'
                  }`}
                >
                  {dayNum}
                  {isMilestone && !isDone && (
                    <span
                      className="absolute bottom-1 w-1 h-1 rounded-full bg-[#D18B73]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Journal notes */}
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                Journal notes
              </h2>
              <p className="text-xs text-[#7A7670]">
                Log reflections, meal prep, or workout reminders
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setNoteModal({
                  mode: 'add',
                  title: '',
                  category: 'Prep',
                  timeLabel: `Day ${hard75.currentDay}`,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:bg-[#2F2F2F] transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          {notes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-3 rounded-2xl bg-[#F7F5F2] border border-dashed border-[#DDD6CA]">
              <p className="text-sm font-medium text-[#1F1F1F]">No journal notes yet</p>
              <p className="text-xs text-[#7A7670] mt-1">
                Add gear prep, meal reminders, or daily mindset reflections.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5 flex-1">
              {notes.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-start justify-between gap-2.5 p-3 rounded-2xl bg-[#FAF8F5] border border-[#EFECE6]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(item.id)}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                  >
                    <div className="pt-0.5">
                      <CheckCircle checked={item.done} />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-sm leading-snug ${
                          item.done ? 'line-through text-[#8E8980]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {item.timeLabel && (
                          <span className="font-mono text-[10px] text-[#7A7670]">
                            {item.timeLabel}
                          </span>
                        )}
                        {item.category && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white border border-[#EAE6DF] text-[#5D5953]">
                            {item.category}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setNoteModal({
                          mode: 'edit',
                          taskId: item.id,
                          title: item.title,
                          category: item.category || 'Prep',
                          timeLabel: item.timeLabel || `Day ${hard75.currentDay}`,
                        })
                      }
                      aria-label={`Edit ${item.title}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9A4B3C] hover:bg-white transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Edit Protocol Modal */}
      <Modal
        open={protocolModalOpen}
        title="Edit 75 Hard Protocol"
        subtitle="Customize your diet plan, current non-fiction book, outdoor workout focus, and day."
        onClose={() => setProtocolModalOpen(false)}
      >
        <form onSubmit={handleSaveProtocol} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5D5953] mb-1">
                Current Day (1–75)
              </label>
              <input
                type="number"
                min={1}
                max={75}
                value={draftDay}
                onChange={(e) => setDraftDay(e.target.value)}
                className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5D5953] mb-1">
                Start Date
              </label>
              <input
                type="text"
                maxLength={LIMITS.HARD75_START_DATE_MAX}
                value={draftStartDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                placeholder="2026-12-12"
                className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D5953] mb-1">
              Structured Diet Plan
            </label>
            <input
              type="text"
              maxLength={LIMITS.HARD75_TEXT_MAX}
              value={draftDiet}
              onChange={(e) => setDraftDiet(e.target.value)}
              placeholder="e.g. High-protein whole foods · Zero cheat meals"
              className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D5953] mb-1">
              Current Non-Fiction Book
            </label>
            <input
              type="text"
              maxLength={LIMITS.HARD75_TEXT_MAX}
              value={draftBook}
              onChange={(e) => setDraftBook(e.target.value)}
              placeholder="e.g. Atomic Habits — James Clear"
              className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D5953] mb-1">
              Outdoor Workout Focus (45 min)
            </label>
            <input
              type="text"
              maxLength={LIMITS.HARD75_TEXT_MAX}
              value={draftOutdoor}
              onChange={(e) => setDraftOutdoor(e.target.value)}
              placeholder="e.g. Sunrise park run or weighted walk"
              className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProtocolModalOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:bg-[#2F2F2F] transition-colors"
            >
              Save Protocol
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset to Day 1 Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        title="Reset 75 Hard to Day 1?"
        subtitle="Per the official 75 Hard rule, missing any daily requirement restarts the count at Day 1."
        onClose={() => setResetModalOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#5D5953] leading-relaxed">
            Your completed days will clear back to 0 and today&apos;s checklist will reset. Your
            best streak ({Math.max(hard75.bestStreak, hard75.completedDays.length)} days) and
            protocol settings will be preserved, and Attempt #{Math.min(99, hard75.attempts + 1)}{' '}
            will begin.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleResetToDay1}
              className="px-4 py-2 rounded-full bg-[#9A4B3C] text-white text-xs font-medium hover:bg-[#823C2F] transition-colors"
            >
              Yes, Restart at Day 1
            </button>
          </div>
        </div>
      </Modal>

      {/* Add / Edit Note Modal */}
      <Modal
        open={Boolean(noteModal)}
        title={noteModal?.mode === 'edit' ? 'Edit Journal Note' : 'Add Journal Note'}
        subtitle="Track gear prep, meal planning, or daily reflections."
        onClose={() => setNoteModal(null)}
      >
        {noteModal && (
          <form onSubmit={handleSaveNote} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#5D5953] mb-1">Note</label>
              <input
                type="text"
                required
                maxLength={LIMITS.TASK_TITLE_MAX}
                value={noteModal.title}
                onChange={(e) => setNoteModal({ ...noteModal, title: e.target.value })}
                placeholder="e.g. Pack waterproof shell for evening outdoor walk"
                className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5D5953] mb-1">Category</label>
                <select
                  value={noteModal.category}
                  onChange={(e) => setNoteModal({ ...noteModal, category: e.target.value })}
                  className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
                >
                  {NOTE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5D5953] mb-1">Day Label</label>
                <input
                  type="text"
                  maxLength={LIMITS.TIME_LABEL_MAX}
                  value={noteModal.timeLabel}
                  onChange={(e) => setNoteModal({ ...noteModal, timeLabel: e.target.value })}
                  placeholder={`Day ${hard75.currentDay}`}
                  className="w-full rounded-xl border border-[#EAE6DF] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1F1F1F] focus:outline-none focus:border-[#181818]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:bg-[#2F2F2F] transition-colors"
              >
                {noteModal.mode === 'edit' ? 'Save Changes' : 'Add Note'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
