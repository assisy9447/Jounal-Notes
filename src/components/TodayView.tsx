import React, { useState } from 'react';
import { Minus, Pencil, Plus, Trash2, Watch } from 'lucide-react';
import { MOOD_OPTIONS, WEEK_DAYS_TODAY } from '../data/defaultState';
import { LIMITS, TaskDomain, TaskItem, UserSettingsData } from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';
import { SamsungHealthModal } from './SamsungHealthModal';

interface TodayViewProps {
  settings: UserSettingsData;
  tasks: TaskItem[];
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
  onUpdateVitals: (
    patch: Partial<
      Pick<
        UserSettingsData,
        'waterCurrent' | 'waterGoal' | 'stepsCurrent' | 'stepsGoal' | 'sleepHours' | 'sleepQuality' | 'mood'
      >
    >,
  ) => void;
}

type TodayModalState =
  | {
      kind: 'ritual';
      mode: 'add' | 'edit';
      domain: 'today_work' | 'today_fitness' | 'today_selfcare' | 'reminder';
      label: string;
      taskId?: string;
      title: string;
    }
  | {
      kind: 'schedule';
      mode: 'add' | 'edit';
      taskId?: string;
      timeLabel: string;
      title: string;
      tag: string;
    }
  | {
      kind: 'coming_up';
      mode: 'add' | 'edit';
      taskId?: string;
      title: string;
      timeLabel: string;
    }
  | null;

export function TodayView({
  settings,
  tasks,
  onToggleTask,
  onAddSectionItem,
  onUpdateTask,
  onDeleteTask,
  onUpdateVitals,
}: TodayViewProps) {
  const [selectedDayIndex, setSelectedDayIndex] = useState(6);
  const [modal, setModal] = useState<TodayModalState>(null);
  const [vitalsModalOpen, setVitalsModalOpen] = useState(false);
  const [watchSyncOpen, setWatchSyncOpen] = useState(false);

  // Vitals draft state for modal
  const [waterCurrent, setWaterCurrent] = useState(String(settings.waterCurrent));
  const [waterGoal, setWaterGoal] = useState(String(settings.waterGoal));
  const [stepsCurrent, setStepsCurrent] = useState(String(settings.stepsCurrent));
  const [stepsGoal, setStepsGoal] = useState(String(settings.stepsGoal));
  const [sleepHours, setSleepHours] = useState(settings.sleepHours);
  const [sleepQuality, setSleepQuality] = useState(settings.sleepQuality);
  const [mood, setMood] = useState(settings.mood);

  const workItems = tasks.filter((t) => t.domain === 'today_work');
  const fitnessItems = tasks.filter((t) => t.domain === 'today_fitness');
  const selfcareItems = tasks.filter((t) => t.domain === 'today_selfcare');
  const scheduleItems = tasks.filter((t) => t.domain === 'today_schedule');
  const comingUpItems = tasks.filter((t) => t.domain === 'today_coming_up');
  const reminders = tasks.filter((t) => t.domain === 'reminder');

  const calcPct = (arr: TaskItem[]) =>
    arr.length ? Math.round((arr.filter((i) => i.done).length / arr.length) * 100) : 0;

  const workPct = calcPct(workItems);
  const fitPct = calcPct(fitnessItems);
  const scPct = calcPct(selfcareItems);

  const allCore = [...workItems, ...fitnessItems, ...selfcareItems];
  const overallPct = calcPct(allCore);
  const completedCoreCount = allCore.filter((i) => i.done).length;

  const selectedDay = WEEK_DAYS_TODAY[selectedDayIndex];
  const fullDayNames: Record<string, string> = {
    Sun: 'Sunday',
    Mon: 'Monday',
    Tue: 'Tuesday',
    Wed: 'Wednesday',
    Thu: 'Thursday',
    Fri: 'Friday',
    Sat: 'Saturday',
  };

  const openVitalsModal = () => {
    setWaterCurrent(String(settings.waterCurrent));
    setWaterGoal(String(settings.waterGoal));
    setStepsCurrent(String(settings.stepsCurrent));
    setStepsGoal(String(settings.stepsGoal));
    setSleepHours(settings.sleepHours);
    setSleepQuality(settings.sleepQuality);
    setMood(settings.mood);
    setVitalsModalOpen(true);
  };

  const handleSaveVitals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateVitals({
      waterCurrent: Math.max(0, Math.min(30, Number(waterCurrent) || 0)),
      waterGoal: Math.max(1, Math.min(30, Number(waterGoal) || 8)),
      stepsCurrent: Math.max(0, Math.min(200000, Number(stepsCurrent) || 0)),
      stepsGoal: Math.max(500, Math.min(200000, Number(stepsGoal) || 10000)),
      sleepHours: sleepHours.trim() || '0h 0m',
      sleepQuality: sleepQuality.trim() || 'Not logged',
      mood: mood.trim() || 'Not set',
    });
    setVitalsModalOpen(false);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    if (modal.kind === 'ritual') {
      const trimmed = modal.title.trim();
      if (!trimmed) return;
      if (modal.mode === 'add') {
        onAddSectionItem(modal.domain, { title: trimmed, category: modal.label });
      } else if (modal.taskId) {
        onUpdateTask(modal.taskId, { title: trimmed });
      }
    } else if (modal.kind === 'schedule') {
      const trimmed = modal.title.trim();
      if (!trimmed) return;
      const payload = {
        title: trimmed,
        timeLabel: modal.timeLabel.trim() || '9:00 AM',
        tag: modal.tag.trim() || 'General',
      };
      if (modal.mode === 'add') {
        onAddSectionItem('today_schedule', payload);
      } else if (modal.taskId) {
        onUpdateTask(modal.taskId, payload);
      }
    } else if (modal.kind === 'coming_up') {
      const trimmed = modal.title.trim();
      if (!trimmed) return;
      const payload = {
        title: trimmed,
        timeLabel: modal.timeLabel.trim() || 'Soon',
      };
      if (modal.mode === 'add') {
        onAddSectionItem('today_coming_up', payload);
      } else if (modal.taskId) {
        onUpdateTask(modal.taskId, payload);
      }
    }
    setModal(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Card */}
      <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 sm:p-7 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F1F1F]">
                {fullDayNames[selectedDay.day]}
              </h1>
              <span className="text-sm font-medium text-[#7A7670] tabular-nums">
                {selectedDay.date >= 29 ? `Nov ${selectedDay.date}` : `Dec ${selectedDay.date}`}
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
              {WEEK_DAYS_TODAY.map((d, idx) => {
                const isSelected = idx === selectedDayIndex;
                const pct = idx === selectedDayIndex ? overallPct : 0;
                const dashArray = 2 * Math.PI * 16;
                const dashOffset = dashArray - (pct / 100) * dashArray;
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDayIndex(idx)}
                    className="flex flex-col items-center gap-1.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181818] rounded-xl p-1"
                  >
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected ? 'text-[#1F1F1F]' : 'text-[#7A7670]'
                      }`}
                    >
                      {d.day}
                    </span>
                    <div
                      className={`relative w-10 h-10 flex items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 ${
                        isSelected
                          ? 'bg-[#181818] text-white'
                          : 'bg-[#F7F5F2] text-[#1F1F1F]'
                      }`}
                    >
                      <svg className="w-10 h-10 -rotate-90 absolute inset-0" viewBox="0 0 40 40">
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke={isSelected ? 'rgba(255,255,255,0.2)' : '#EAE6DF'}
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke={isSelected ? '#E6C79C' : '#181818'}
                          strokeWidth="2.5"
                          strokeDasharray={dashArray}
                          strokeDashoffset={dashOffset}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-xs font-semibold relative z-10 tabular-nums">
                        {d.date}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stacked 3D Balance Pebbles Illustration & Overall Progress */}
          <div className="flex items-center justify-between sm:justify-end gap-6 bg-[#F7F5F2]/85 rounded-[16px] p-4 sm:px-6">
            <div className="shrink-0" aria-hidden="true">
              <svg width="110" height="86" viewBox="0 0 120 96" fill="none">
                <defs>
                  <radialGradient id="stoneBottom" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#F2DFC4" />
                    <stop offset="65%" stopColor="#DFC198" />
                    <stop offset="100%" stopColor="#C4A276" />
                  </radialGradient>
                  <radialGradient id="stoneMid" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#D5E5D6" />
                    <stop offset="65%" stopColor="#AEC7B0" />
                    <stop offset="100%" stopColor="#8CA88E" />
                  </radialGradient>
                  <radialGradient id="stoneTop" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#F5BDB0" />
                    <stop offset="65%" stopColor="#E59886" />
                    <stop offset="100%" stopColor="#C97967" />
                  </radialGradient>
                  <radialGradient id="stonePeak" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#EAE6DF" />
                    <stop offset="70%" stopColor="#CFC8BC" />
                    <stop offset="100%" stopColor="#B0A89A" />
                  </radialGradient>
                </defs>
                <ellipse cx="60" cy="86" rx="44" ry="5" fill="#181818" fillOpacity="0.07" />
                <path
                  d="M22 72C22 63 39 58 60 58C81 58 98 63 98 72C98 81 81 84 60 84C39 84 22 81 22 72Z"
                  fill="url(#stoneBottom)"
                />
                <path
                  d="M30 53C30 45 43 40 60 40C77 40 90 45 90 53C90 61 77 63 60 63C43 63 30 61 30 53Z"
                  fill="url(#stoneMid)"
                />
                <path
                  d="M38 35C38 28 48 24 60 24C72 24 82 28 82 35C82 42 72 44 60 44C48 44 38 42 38 35Z"
                  fill="url(#stoneTop)"
                />
                <path
                  d="M47 19C47 14 53 11 60 11C67 11 73 14 73 19C73 24 67 26 60 26C53 26 47 24 47 19Z"
                  fill="url(#stonePeak)"
                />
              </svg>
            </div>

            <div className="min-w-[152px]">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-medium text-[#7A7670]">Daily balance</span>
                <span className="font-display text-2xl font-bold text-[#1F1F1F] tabular-nums">
                  {overallPct}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#EAE6DF] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#181818] rounded-full transition-all duration-300"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
              <p className="text-[11px] text-[#7A7670] mt-2 tabular-nums">
                {allCore.length === 0
                  ? 'Add rituals below to begin'
                  : `${completedCoreCount} of ${allCore.length} core rituals done`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Middle 3-Column Category Progress Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <CategoryCard
          title="Work"
          pct={workPct}
          items={workItems}
          accentBar="bg-[#D9B68B]"
          onToggle={onToggleTask}
          onAdd={() =>
            setModal({ kind: 'ritual', mode: 'add', domain: 'today_work', label: 'Work', title: '' })
          }
          onEdit={(item) =>
            setModal({
              kind: 'ritual',
              mode: 'edit',
              domain: 'today_work',
              label: 'Work',
              taskId: item.id,
              title: item.title,
            })
          }
          onDelete={onDeleteTask}
        />
        <CategoryCard
          title="Fitness"
          pct={fitPct}
          items={fitnessItems}
          accentBar="bg-[#9DB8A0]"
          onToggle={onToggleTask}
          onAdd={() =>
            setModal({
              kind: 'ritual',
              mode: 'add',
              domain: 'today_fitness',
              label: 'Fitness',
              title: '',
            })
          }
          onEdit={(item) =>
            setModal({
              kind: 'ritual',
              mode: 'edit',
              domain: 'today_fitness',
              label: 'Fitness',
              taskId: item.id,
              title: item.title,
            })
          }
          onDelete={onDeleteTask}
        />
        <CategoryCard
          title="Self-care"
          pct={scPct}
          items={selfcareItems}
          accentBar="bg-[#E39B88]"
          onToggle={onToggleTask}
          onAdd={() =>
            setModal({
              kind: 'ritual',
              mode: 'add',
              domain: 'today_selfcare',
              label: 'Self-care',
              title: '',
            })
          }
          onEdit={(item) =>
            setModal({
              kind: 'ritual',
              mode: 'edit',
              domain: 'today_selfcare',
              label: 'Self-care',
              taskId: item.id,
              title: item.title,
            })
          }
          onDelete={onDeleteTask}
        />
      </section>

      {/* Bottom 3-Column Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Column 1: Day Schedule */}
        <div className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-semibold text-[15px] text-[#1F1F1F]">
              {fullDayNames[selectedDay.day]} schedule
            </h2>
            <button
              type="button"
              onClick={() =>
                setModal({ kind: 'schedule', mode: 'add', timeLabel: '9:00 AM', title: '', tag: '' })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
          {scheduleItems.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-6 text-center">
              No schedule blocks yet. Click + Add to plan your day.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/70">
              {scheduleItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="text-xs font-mono text-[#7A7670] w-16 shrink-0 tabular-nums">
                      {item.timeLabel}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[13px] font-medium text-[#1F1F1F] block truncate">
                        {item.title}
                      </span>
                      {item.tag && (
                        <span className="text-[11px] text-[#7A7670]">{item.tag}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setModal({
                          kind: 'schedule',
                          mode: 'edit',
                          taskId: item.id,
                          timeLabel: item.timeLabel,
                          title: item.title,
                          tag: item.tag,
                        })
                      }
                      aria-label={`Edit ${item.title}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Trackers */}
        <div className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-semibold text-[15px] text-[#1F1F1F]">Trackers</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWatchSyncOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181818] text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Watch className="w-3 h-3" />
                Watch
              </button>
              <button
                type="button"
                onClick={openVitalsModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {/* Water Intake */}
            <div className="p-3.5 rounded-xl bg-[#F7F5F2]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#7A7670]">Water</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVitals({ waterCurrent: Math.max(0, settings.waterCurrent - 1) })
                    }
                    aria-label="Remove one cup of water"
                    className="w-5 h-5 rounded-full bg-white border border-[#EAE6DF] text-[#1F1F1F] flex items-center justify-center hover:bg-[#EFECE6]"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVitals({ waterCurrent: Math.min(30, settings.waterCurrent + 1) })
                    }
                    aria-label="Add one cup of water"
                    className="w-5 h-5 rounded-full bg-[#181818] text-white flex items-center justify-center hover:opacity-85"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <p className="font-display text-lg font-bold text-[#1F1F1F] tabular-nums">
                {settings.waterCurrent}
                <span className="text-xs font-normal text-[#7A7670]">
                  /{settings.waterGoal} cups
                </span>
              </p>
              <div className="w-full h-1.5 bg-[#EAE6DF] rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-[#181818] rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.min(100, (settings.waterCurrent / Math.max(1, settings.waterGoal)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Steps */}
            <button
              type="button"
              onClick={openVitalsModal}
              className="p-3.5 rounded-xl bg-[#F7F5F2] text-left hover:bg-[#EFECE6] transition-colors"
            >
              <span className="text-xs font-medium text-[#7A7670] block mb-1">Steps</span>
              <p className="font-display text-lg font-bold text-[#1F1F1F] tabular-nums">
                {settings.stepsCurrent.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#7A7670] mt-1.5 tabular-nums">
                Goal: {settings.stepsGoal.toLocaleString()}
              </p>
            </button>

            {/* Sleep */}
            <button
              type="button"
              onClick={openVitalsModal}
              className="p-3.5 rounded-xl bg-[#F7F5F2] text-left hover:bg-[#EFECE6] transition-colors"
            >
              <span className="text-xs font-medium text-[#7A7670] block mb-1">Sleep</span>
              <p className="font-display text-lg font-bold text-[#1F1F1F] tabular-nums">
                {settings.sleepHours}
              </p>
              <span className="inline-block mt-1.5 text-[11px] font-medium text-[#7A7670]">
                {settings.sleepQuality}
              </span>
            </button>

            {/* Mood */}
            <button
              type="button"
              onClick={() => {
                const idx = MOOD_OPTIONS.indexOf(settings.mood);
                const nextMood = MOOD_OPTIONS[(idx + 1) % MOOD_OPTIONS.length];
                onUpdateVitals({ mood: nextMood });
              }}
              className="p-3.5 rounded-xl bg-[#F7F5F2] text-left hover:bg-[#EFECE6] transition-colors"
            >
              <span className="text-xs font-medium text-[#7A7670] block mb-1">Mood</span>
              <p className="font-display text-[13px] font-semibold text-[#1F1F1F] leading-snug mt-1">
                {settings.mood}
              </p>
              <span className="text-[10px] text-[#7A7670] mt-1 block">Tap to cycle</span>
            </button>
          </div>
        </div>

        {/* Column 3: Coming up & Reminders */}
        <div className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-semibold text-[15px] text-[#1F1F1F]">Coming up</h2>
              <button
                type="button"
                onClick={() =>
                  setModal({ kind: 'coming_up', mode: 'add', title: '', timeLabel: '' })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
            {comingUpItems.length === 0 ? (
              <p className="text-xs text-[#7A7670] py-2">Nothing upcoming yet.</p>
            ) : (
              <div className="space-y-2">
                {comingUpItems.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F5F2]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-[13px] font-medium text-[#1F1F1F] block truncate">
                        {c.title}
                      </span>
                      <span className="text-[11px] text-[#7A7670]">{c.timeLabel}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            kind: 'coming_up',
                            mode: 'edit',
                            taskId: c.id,
                            title: c.title,
                            timeLabel: c.timeLabel,
                          })
                        }
                        aria-label={`Edit ${c.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(c.id)}
                        aria-label={`Delete ${c.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#EAE6DF]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="font-display font-semibold text-[14px] text-[#1F1F1F]">Reminders</h3>
              <button
                type="button"
                onClick={() =>
                  setModal({
                    kind: 'ritual',
                    mode: 'add',
                    domain: 'reminder',
                    label: 'Reminder',
                    title: '',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
            {reminders.length === 0 ? (
              <p className="text-xs text-[#7A7670] py-2">No reminders yet.</p>
            ) : (
              <div className="space-y-2">
                {reminders.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 group">
                    <button
                      type="button"
                      onClick={() => onToggleTask(r.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 py-0.5"
                    >
                      <CheckCircle checked={r.done} />
                      <span
                        className={`text-[13px] truncate ${
                          r.done ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {r.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            kind: 'ritual',
                            mode: 'edit',
                            domain: 'reminder',
                            label: 'Reminder',
                            taskId: r.id,
                            title: r.title,
                          })
                        }
                        aria-label={`Edit ${r.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(r.id)}
                        aria-label={`Delete ${r.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Add / Edit Item Modal */}
      <Modal
        open={Boolean(modal)}
        title={
          modal?.kind === 'ritual'
            ? `${modal.mode === 'add' ? 'Add' : 'Edit'} ${modal.label.toLowerCase()} item`
            : modal?.kind === 'schedule'
              ? `${modal.mode === 'add' ? 'Add' : 'Edit'} schedule block`
              : `${modal?.mode === 'add' ? 'Add' : 'Edit'} upcoming item`
        }
        onClose={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={handleSaveModal} className="space-y-3.5">
            {modal.kind === 'ritual' && (
              <div>
                <label className="text-xs font-medium text-[#7A7670] block mb-1">Title</label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={LIMITS.TASK_TITLE_MAX}
                  value={modal.title}
                  onChange={(e) => setModal({ ...modal, title: e.target.value })}
                  placeholder="Enter item..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
            )}

            {modal.kind === 'schedule' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[#7A7670] block mb-1">Time</label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.TIME_LABEL_MAX}
                      value={modal.timeLabel}
                      onChange={(e) => setModal({ ...modal, timeLabel: e.target.value })}
                      placeholder="9:00 AM"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#7A7670] block mb-1">Tag</label>
                    <input
                      type="text"
                      maxLength={LIMITS.TAG_MAX}
                      value={modal.tag}
                      onChange={(e) => setModal({ ...modal, tag: e.target.value })}
                      placeholder="Work, Home..."
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">Title</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={LIMITS.TASK_TITLE_MAX}
                    value={modal.title}
                    onChange={(e) => setModal({ ...modal, title: e.target.value })}
                    placeholder="e.g., Coffee & planning"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
              </>
            )}

            {modal.kind === 'coming_up' && (
              <>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">Title</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={LIMITS.TASK_TITLE_MAX}
                    value={modal.title}
                    onChange={(e) => setModal({ ...modal, title: e.target.value })}
                    placeholder="e.g., Weekly meal prep"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">When</label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.TIME_LABEL_MAX}
                    value={modal.timeLabel}
                    onChange={(e) => setModal({ ...modal, timeLabel: e.target.value })}
                    placeholder="e.g., Tomorrow, 11:00 AM"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                Save
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Daily Vitals Modal */}
      <Modal
        open={vitalsModalOpen}
        title="Edit daily vitals"
        subtitle="Update your hydration, steps, sleep, and mood targets."
        onClose={() => setVitalsModalOpen(false)}
      >
        <form onSubmit={handleSaveVitals} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Water (cups)</label>
              <input
                type="number"
                min={0}
                max={30}
                value={waterCurrent}
                onChange={(e) => setWaterCurrent(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Water goal</label>
              <input
                type="number"
                min={1}
                max={30}
                value={waterGoal}
                onChange={(e) => setWaterGoal(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Steps</label>
              <input
                type="number"
                min={0}
                max={200000}
                value={stepsCurrent}
                onChange={(e) => setStepsCurrent(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Steps goal</label>
              <input
                type="number"
                min={500}
                max={200000}
                value={stepsGoal}
                onChange={(e) => setStepsGoal(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Sleep duration</label>
              <input
                type="text"
                maxLength={32}
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                placeholder="e.g., 7h 45m"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Sleep quality</label>
              <input
                type="text"
                maxLength={32}
                value={sleepQuality}
                onChange={(e) => setSleepQuality(e.target.value)}
                placeholder="e.g., Restful"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[#7A7670] block mb-1">Mood</label>
            <input
              type="text"
              maxLength={64}
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="e.g., Calm & Focused"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVitalsModalOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
            >
              Save vitals
            </button>
          </div>
        </form>
      </Modal>

      <SamsungHealthModal
        open={watchSyncOpen}
        onClose={() => setWatchSyncOpen(false)}
        onApplyMetrics={(patch) => onUpdateVitals(patch)}
      />
    </div>
  );
}

interface CategoryCardProps {
  title: string;
  pct: number;
  items: TaskItem[];
  accentBar: string;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onEdit: (item: TaskItem) => void;
  onDelete: (id: string) => void;
}

function CategoryCard({
  title,
  pct,
  items,
  accentBar,
  onToggle,
  onAdd,
  onEdit,
  onDelete,
}: CategoryCardProps) {
  return (
    <div className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-semibold text-[16px] text-[#1F1F1F]">{title}</h2>
            <span className="text-xs font-semibold text-[#7A7670] tabular-nums">{pct}%</span>
          </div>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            Add
          </button>
        </div>

        <div className="w-full h-1.5 bg-[#F7F5F2] rounded-full overflow-hidden mb-4">
          <div
            className={`h-full ${accentBar} rounded-full transition-all duration-300`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {items.length === 0 ? (
          <p className="text-xs text-[#7A7670] py-3">
            No {title.toLowerCase()} rituals yet. Click + Add to create one.
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 group">
                <button
                  type="button"
                  onClick={() => onToggle(item.id)}
                  className="flex items-center gap-2.5 text-left min-w-0 flex-1 py-0.5"
                >
                  <CheckCircle checked={item.done} />
                  <span
                    className={`text-[13px] truncate ${
                      item.done ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                    }`}
                  >
                    {item.title}
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    aria-label={`Edit ${item.title}`}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
