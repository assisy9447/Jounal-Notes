import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Calculator,
  Dumbbell,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Timer,
  Trash2,
  Upload,
  Watch,
} from 'lucide-react';
import {
  calculatePlannedOrDoneVolume,
  calculateWorkoutVolume,
  EQUIPMENT_TYPES,
  estimateOneRepMax,
  MUSCLE_GROUPS,
  OPENGYM_EXERCISE_LIBRARY,
  parseStrongOrHevyCsv,
} from '../data/exerciseLibrary';
import {
  BodyMetricData,
  EquipmentType,
  generateSafeId,
  LIMITS,
  MuscleGroup,
  SetType,
  UserSettingsData,
  WorkoutExerciseEntry,
  WorkoutLogData,
} from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';
import { MuscleHeatmap } from './MuscleHeatmap';
import { PlateCalculator } from './PlateCalculator';
import { SamsungHealthModal } from './SamsungHealthModal';
import { WorkoutBuilderModal } from './WorkoutBuilderModal';

interface FitnessViewProps {
  settings: UserSettingsData;
  workouts: WorkoutLogData[];
  bodyMetrics: BodyMetricData[];
  onToggleWorkout: (workoutId: string) => void;
  onSaveWorkout: (workout: Omit<WorkoutLogData, 'id'>, existingId?: string) => void;
  onImportWorkouts: (imported: WorkoutLogData[]) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onUpdateWeeklyGoal: (goal: number) => void;
  onToggleTrainingDay: (day: number) => void;
  onAddBodyMetric: (dateLabel: string, weightKg: number, note: string) => void;
  onUpdateBodyMetric: (metricId: string, dateLabel: string, weightKg: number, note: string) => void;
  onDeleteBodyMetric: (metricId: string) => void;
  onUpdateVitals: (
    patch: Partial<Pick<UserSettingsData, 'waterCurrent' | 'stepsCurrent'>>,
  ) => void;
  onNotify: (msg: string) => void;
}

type FitnessSubTab = 'workouts' | 'active' | 'library' | 'analytics';

interface ActiveSessionState {
  sourceWorkoutId?: string;
  day: string;
  title: string;
  startedAt: number;
  exercises: WorkoutExerciseEntry[];
}

function playRestChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context autoplay limits
  }
}

export function FitnessView({
  settings,
  workouts,
  bodyMetrics,
  onToggleWorkout,
  onSaveWorkout,
  onImportWorkouts,
  onDeleteWorkout,
  onUpdateWeeklyGoal,
  onToggleTrainingDay,
  onAddBodyMetric,
  onUpdateBodyMetric,
  onDeleteBodyMetric,
  onUpdateVitals,
  onNotify,
}: FitnessViewProps) {
  const [subTab, setSubTab] = useState<FitnessSubTab>('workouts');
  const [builderState, setBuilderState] = useState<{
    mode: 'add' | 'edit';
    workout?: WorkoutLogData;
  } | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(settings.weeklyWorkoutGoal));
  const [watchSyncOpen, setWatchSyncOpen] = useState(false);

  // Active OpenGym Live Session state
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSeconds, setRestSeconds] = useState(90);
  const [restRunning, setRestRunning] = useState(false);
  const [plateModalWeight, setPlateModalWeight] = useState<number | null>(null);

  // Exercise Library filters
  const [libSearch, setLibSearch] = useState('');
  const [libMuscle, setLibMuscle] = useState<MuscleGroup | 'All'>('All');
  const [libEquip, setLibEquip] = useState<EquipmentType | 'All'>('All');

  // Body Weight Modal state
  const [bodyModal, setBodyModal] = useState<{
    mode: 'add' | 'edit';
    metricId?: string;
    dateLabel: string;
    weightKg: string;
    note: string;
  } | null>(null);

  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // Elapsed session clock
  useEffect(() => {
    if (!activeSession) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - activeSession.startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  // Built-in OpenGym Rest Timer
  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          playRestChime();
          onNotify('Rest timer finished — next set!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, onNotify]);

  const completedWorkouts = workouts.filter((w) => w.completed);
  const totalMinutes = completedWorkouts.reduce((acc, w) => acc + w.duration, 0);
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const totalVolumeKg = workouts.reduce(
    (sum, w) => sum + (w.completed ? calculatePlannedOrDoneVolume(w.exercises) : calculateWorkoutVolume(w.exercises)),
    0,
  );

  // Compute longest consecutive streak from toggled training days
  const sortedDays = [...settings.trainingDaysDec].sort((a, b) => a - b);
  let longestStreak = 0;
  let currentStreak = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0 || sortedDays[i] === sortedDays[i - 1] + 1) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }
    if (currentStreak > longestStreak) longestStreak = currentStreak;
  }

  const nextScheduled = workouts.find((w) => !w.completed) ?? workouts[workouts.length - 1];

  const startLiveSession = (workout?: WorkoutLogData) => {
    const todayWeekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
    setActiveSession({
      sourceWorkoutId: workout?.id,
      day: workout?.day ?? todayWeekday,
      title: workout?.title ?? 'OpenGym Session',
      startedAt: Date.now(),
      exercises: workout?.exercises ? structuredClone(workout.exercises) : [],
    });
    setSubTab('active');
  };

  const addLibraryExerciseToSession = (
    name: string,
    muscleGroup: MuscleGroup,
    equipment: EquipmentType,
  ) => {
    const newEx: WorkoutExerciseEntry = {
      id: generateSafeId('ex'),
      name,
      muscleGroup,
      equipment,
      sets: [
        { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
        { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
        { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
      ],
    };

    if (!activeSession) {
      const todayWeekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
      setActiveSession({
        day: todayWeekday,
        title: `${muscleGroup} Session`,
        startedAt: Date.now(),
        exercises: [newEx],
      });
      setSubTab('active');
      onNotify(`Started session with ${name}`);
      return;
    }

    if (activeSession.exercises.length >= LIMITS.WORKOUT_EXERCISES_MAX) {
      onNotify('Maximum 20 exercises per session');
      return;
    }

    setActiveSession((prev) =>
      prev ? { ...prev, exercises: [...prev.exercises, newEx] } : prev,
    );
    onNotify(`Added ${name} to active session`);
  };

  const toggleSessionSet = (exId: string, setId: string) => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === exId
            ? {
                ...ex,
                sets: ex.sets.map((s) => {
                  if (s.id !== setId) return s;
                  const nextCompleted = !s.completed;
                  if (nextCompleted) {
                    setRestSeconds(90);
                    setRestRunning(true);
                  }
                  return { ...s, completed: nextCompleted };
                }),
              }
            : ex,
        ),
      };
    });
  };

  const updateSessionSet = (
    exId: string,
    setId: string,
    patch: Partial<{ weight: number; reps: number; setType: SetType }>,
  ) => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === exId
            ? { ...ex, sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
            : ex,
        ),
      };
    });
  };

  const addSessionSet = (exId: string) => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) => {
          if (ex.id !== exId || ex.sets.length >= LIMITS.WORKOUT_SETS_MAX) return ex;
          const last = ex.sets[ex.sets.length - 1];
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: generateSafeId('st'),
                weight: last?.weight ?? 20,
                reps: last?.reps ?? 10,
                setType: 'working',
                completed: false,
              },
            ],
          };
        }),
      };
    });
  };

  const removeSessionSet = (exId: string, setId: string) => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === exId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex,
        ),
      };
    });
  };

  const removeSessionExercise = (exId: string) => {
    setActiveSession((prev) =>
      prev ? { ...prev, exercises: prev.exercises.filter((e) => e.id !== exId) } : prev,
    );
  };

  const finishActiveSession = () => {
    if (!activeSession) return;
    const minsElapsed = Math.max(1, Math.round(elapsedSec / 60));
    const completedSetCount = activeSession.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
      0,
    );
    const estCalories = Math.max(50, Math.round(minsElapsed * 6.5 + completedSetCount * 8));

    onSaveWorkout(
      {
        day: activeSession.day,
        title: activeSession.title.trim() || 'OpenGym Session',
        duration: minsElapsed,
        calories: estCalories,
        completed: true,
        notes: `${completedSetCount} sets completed · ${calculateWorkoutVolume(activeSession.exercises).toLocaleString()} kg volume`,
        exercises: activeSession.exercises,
      },
      activeSession.sourceWorkoutId,
    );

    setActiveSession(null);
    setRestRunning(false);
    setSubTab('workouts');
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseStrongOrHevyCsv(text);
    if (parsed.length === 0) {
      onNotify('No recognizable Strong/Hevy workout rows found in CSV');
    } else {
      onImportWorkouts(parsed);
      onNotify(`Imported ${parsed.length} workouts from CSV`);
    }
    e.target.value = '';
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(21, Number(goalDraft) || 5));
    onUpdateWeeklyGoal(parsed);
    setGoalModalOpen(false);
  };

  const handleSaveBodyMetric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bodyModal) return;
    const weight = Math.round((Number(bodyModal.weightKg) || 0) * 10) / 10;
    if (weight < 20 || weight > 400) return;
    const dateLabel = bodyModal.dateLabel.trim() || 'Today';
    const note = bodyModal.note.trim();
    if (bodyModal.mode === 'edit' && bodyModal.metricId) {
      onUpdateBodyMetric(bodyModal.metricId, dateLabel, weight, note);
    } else {
      onAddBodyMetric(dateLabel, weight, note);
    }
    setBodyModal(null);
  };

  const filteredLibrary = OPENGYM_EXERCISE_LIBRARY.filter((ex) => {
    if (libMuscle !== 'All' && ex.muscleGroup !== libMuscle) return false;
    if (libEquip !== 'All' && ex.equipment !== libEquip) return false;
    const q = libSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.muscleGroup.toLowerCase().includes(q) ||
      ex.cue.toLowerCase().includes(q)
    );
  });

  const formatClock = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const cycleSetType = (current: SetType): SetType =>
    current === 'working' ? 'warmup' : current === 'warmup' ? 'drop' : 'working';

  return (
    <div className="space-y-6">
      {/* OpenGym Fitness Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-[#EAE6DF] p-1 rounded-full shadow-[0_2px_10px_rgba(24,24,24,0.03)] overflow-x-auto max-w-full">
          {(
            [
              { id: 'workouts', label: 'Workouts', icon: Dumbbell },
              { id: 'active', label: activeSession ? 'Active Session ●' : 'Active Session', icon: Play },
              { id: 'library', label: 'Exercise Library', icon: Search },
              { id: 'analytics', label: 'Analytics & Tools', icon: Activity },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#181818] text-white'
                    : 'text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWatchSyncOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
          >
            <Watch className="w-3.5 h-3.5" />
            Sync Galaxy Watch
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: WORKOUTS */}
      {subTab === 'workouts' && (
        <>
          {/* Top Summary Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)] flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 text-xs text-[#7A7670]">
                <span className="font-medium text-[#1F1F1F] tabular-nums">Weekly target</span>
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(settings.weeklyWorkoutGoal));
                    setGoalModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                  Edit goal
                </button>
              </div>
              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-display text-5xl font-bold text-[#1F1F1F] tabular-nums">
                  {completedWorkouts.length}
                </span>
                <span className="text-sm font-medium text-[#7A7670] tabular-nums">
                  of {settings.weeklyWorkoutGoal} workouts
                </span>
              </div>
              <div className="w-full h-2 bg-[#F7F5F2] rounded-full overflow-hidden mt-4">
                <div
                  className="h-full bg-[#181818] rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (completedWorkouts.length / Math.max(1, settings.weeklyWorkoutGoal)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between">
                <span className="text-xs font-medium text-[#7A7670]">Volume lifted</span>
                <p className="font-display text-2xl font-bold text-[#1F1F1F] mt-3 tabular-nums">
                  {totalVolumeKg.toLocaleString()} kg
                </p>
                <span className="text-[11px] text-[#7A7670] mt-2">
                  {hrs}h {mins}m active time
                </span>
              </div>

              <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between">
                <span className="text-xs font-medium text-[#7A7670]">Galaxy Watch steps</span>
                <p className="font-display text-2xl font-bold text-[#1F1F1F] mt-3 tabular-nums">
                  {settings.stepsCurrent.toLocaleString()}
                </p>
                <span className="text-[11px] font-medium text-[#7A7670] mt-2 tabular-nums">
                  {settings.waterCurrent}/{settings.waterGoal} water cups
                </span>
              </div>

              <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between">
                <span className="text-xs font-medium text-[#7A7670]">Active streak</span>
                <p className="font-display text-2xl font-bold text-[#1F1F1F] mt-3 tabular-nums">
                  {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
                </p>
                <span className="text-[11px] text-[#7A7670] mt-2 tabular-nums">
                  {settings.trainingDaysDec.length} days logged
                </span>
              </div>
            </div>
          </section>

          {/* Bottom 2-Column Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: OpenGym Workout Log & Routine Planner */}
            <section className="lg:col-span-7 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">
                    OpenGym workouts
                  </h2>
                  <p className="text-xs text-[#7A7670]">
                    Build routines with sets & reps, run live sessions, or import Strong/Hevy CSV
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void handleImportCsvFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F7F5F2] text-[#1F1F1F] text-xs font-medium hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderState({ mode: 'add' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New workout
                  </button>
                </div>
              </div>

              {workouts.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-[#7A7670]">
                    No workouts created yet. Build a routine, start a live session, or import from
                    Strong / Hevy CSV.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBuilderState({ mode: 'add' })}
                      className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
                    >
                      + Build routine
                    </button>
                    <button
                      type="button"
                      onClick={() => startLiveSession()}
                      className="px-4 py-2 rounded-full bg-[#F7F5F2] text-[#1F1F1F] text-xs font-medium hover:bg-[#EFECE6]"
                    >
                      Start freestyle session
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#EAE6DF]/80">
                  {workouts.map((w) => {
                    const exCount = w.exercises?.length ?? 0;
                    const setCount =
                      w.exercises?.reduce((acc, ex) => acc + ex.sets.length, 0) ?? 0;
                    const vol = calculatePlannedOrDoneVolume(w.exercises);
                    return (
                      <div
                        key={w.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleWorkout(w.id)}
                          className="flex items-start sm:items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <CheckCircle checked={w.completed} size="md" />
                          <span className="text-xs font-semibold text-[#7A7670] w-9 shrink-0 pt-0.5 sm:pt-0">
                            {w.day}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                w.completed ? 'text-[#1F1F1F]' : 'text-[#57544F]'
                              }`}
                            >
                              {w.title}
                            </p>
                            <span className="text-[11px] text-[#7A7670] font-mono tabular-nums">
                              {w.duration}m · {w.calories} kcal
                              {exCount > 0 ? ` · ${exCount} ex / ${setCount} sets` : ''}
                              {vol > 0 ? ` · ${vol.toLocaleString()} kg` : ''}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => startLiveSession(w)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#181818] hover:text-white transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3 h-3" />
                            Start
                          </button>
                          <button
                            type="button"
                            onClick={() => setBuilderState({ mode: 'edit', workout: w })}
                            aria-label={`Edit ${w.title}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteWorkout(w.id)}
                            aria-label={`Delete ${w.title}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Next Session + Training Days Dot Matrix */}
            <div className="lg:col-span-5 space-y-6">
              <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                    Next session
                  </h2>
                  <span className="text-xs text-[#7A7670]">OpenGym Runner</span>
                </div>
                {nextScheduled ? (
                  <div className="p-4 rounded-2xl bg-[#F7F5F2] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F1F1F] truncate">
                        {nextScheduled.title}
                      </p>
                      <p className="text-xs text-[#7A7670] mt-0.5 tabular-nums">
                        {nextScheduled.day} · {nextScheduled.exercises?.length ?? 0} exercises ·{' '}
                        {nextScheduled.duration} mins
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startLiveSession(nextScheduled)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3" />
                      Launch
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#F7F5F2] flex items-center justify-between gap-3">
                    <p className="text-xs text-[#7A7670]">Ready when you are.</p>
                    <button
                      type="button"
                      onClick={() => startLiveSession()}
                      className="px-3.5 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      Start live
                    </button>
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                    Training days
                  </h2>
                  <span className="text-xs font-medium text-[#7A7670] tabular-nums">
                    December · {settings.trainingDaysDec.length} active
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2 text-center">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={`${d}-${i}`} className="text-[10px] font-semibold text-[#7A7670]">
                      {d}
                    </span>
                  ))}
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                    const active = settings.trainingDaysDec.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => onToggleTrainingDay(day)}
                        title={`Toggle Dec ${day}`}
                        className={`aspect-square rounded-full flex items-center justify-center text-[11px] font-medium tabular-nums transition-transform duration-150 hover:scale-105 ${
                          active
                            ? 'bg-[#181818] text-white'
                            : 'bg-[#F7F5F2] text-[#7A7670] hover:bg-[#EFECE6]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      {/* SUB-TAB 2: ACTIVE LIVE WORKOUT SESSION */}
      {subTab === 'active' && (
        <div className="space-y-5">
          {!activeSession ? (
            <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F7F5F2] flex items-center justify-center mx-auto">
                <Dumbbell className="w-5 h-5 text-[#1F1F1F]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F1F1F]">
                  No active workout running
                </h2>
                <p className="text-xs text-[#7A7670] mt-1 max-w-md mx-auto">
                  Start an OpenGym live session with guided sets, automatic rest timer, estimated
                  1RM tracking, and instant plate math.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => startLiveSession()}
                  className="px-5 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
                >
                  Start empty session
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('library')}
                  className="px-5 py-2 rounded-full bg-[#F7F5F2] text-[#1F1F1F] text-xs font-medium hover:bg-[#EFECE6]"
                >
                  Browse exercises
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Top Live Bar + Rest Timer */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <span className="text-[11px] font-medium text-[#7A7670] block mb-1">
                      Live OpenGym session · {formatClock(elapsedSec)}
                    </span>
                    <input
                      type="text"
                      maxLength={LIMITS.WORKOUT_TITLE_MAX}
                      value={activeSession.title}
                      onChange={(e) =>
                        setActiveSession({ ...activeSession, title: e.target.value })
                      }
                      className="font-display text-xl font-bold text-[#1F1F1F] bg-transparent border-b border-transparent focus:border-[#181818] focus:outline-none w-full"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSession(null);
                        setRestRunning(false);
                      }}
                      className="px-3.5 py-2 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#7A7670] hover:text-[#9E3B24]"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      onClick={finishActiveSession}
                      className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
                    >
                      Finish & Save
                    </button>
                  </div>
                </div>

                {/* Built-in Rest Timer */}
                <div className="lg:col-span-5 bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A7670]">
                      <Timer className="w-3.5 h-3.5" /> Rest timer
                    </span>
                    <p className="font-mono text-2xl font-bold text-[#1F1F1F] tabular-nums mt-0.5">
                      {formatClock(restSeconds)}
                    </p>
                    <div className="flex items-center gap-1 mt-1.5">
                      {[60, 90, 120, 180].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setRestSeconds(sec);
                            setRestRunning(true);
                          }}
                          className="px-2 py-0.5 rounded-full bg-[#F7F5F2] hover:bg-[#EFECE6] text-[10px] font-mono text-[#1F1F1F]"
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRestRunning((r) => !r)}
                      aria-label={restRunning ? 'Pause rest timer' : 'Start rest timer'}
                      className="w-9 h-9 rounded-full bg-[#181818] text-white flex items-center justify-center hover:opacity-90"
                    >
                      {restRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRestRunning(false);
                        setRestSeconds(90);
                      }}
                      aria-label="Reset rest timer"
                      className="w-9 h-9 rounded-full bg-[#F7F5F2] text-[#1F1F1F] flex items-center justify-center hover:bg-[#EFECE6]"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>

              {/* Exercises in Active Session */}
              <div className="space-y-4">
                {activeSession.exercises.map((ex) => {
                  const best1RM = Math.max(
                    0,
                    ...ex.sets.map((s) => estimateOneRepMax(s.weight, s.reps)),
                  );
                  return (
                    <section
                      key={ex.id}
                      className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display font-semibold text-base text-[#1F1F1F]">
                            {ex.name}
                          </h3>
                          <span className="text-xs text-[#7A7670]">
                            {ex.muscleGroup} · {ex.equipment}
                            {best1RM > 0 ? ` · Est. 1RM ${best1RM} kg` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSessionExercise(ex.id)}
                          aria-label={`Remove ${ex.name}`}
                          className="p-1.5 rounded-full text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-[#7A7670] px-1">
                        <span className="col-span-2">Set</span>
                        <span className="col-span-3">Weight (kg)</span>
                        <span className="col-span-3">Reps</span>
                        <span className="col-span-2 text-center">Plates</span>
                        <span className="col-span-2 text-right">Done</span>
                      </div>

                      <div className="space-y-2">
                        {ex.sets.map((s, idx) => (
                          <div
                            key={s.id}
                            className={`grid grid-cols-12 gap-2 items-center p-2 rounded-xl transition-colors ${
                              s.completed ? 'bg-[#ECF4EE]' : 'bg-[#F7F5F2]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateSessionSet(ex.id, s.id, { setType: cycleSetType(s.setType) })
                              }
                              title="Tap to cycle Normal / Warmup / Drop set"
                              className="col-span-2 text-left text-xs font-mono font-semibold text-[#1F1F1F]"
                            >
                              {s.setType === 'warmup'
                                ? 'W'
                                : s.setType === 'drop'
                                  ? 'D'
                                  : `#${idx + 1}`}
                            </button>
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={1000}
                              value={s.weight}
                              onChange={(e) =>
                                updateSessionSet(ex.id, s.id, {
                                  weight: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="col-span-3 px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE6DF] text-xs font-mono tabular-nums"
                            />
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={s.reps}
                              onChange={(e) =>
                                updateSessionSet(ex.id, s.id, {
                                  reps: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="col-span-3 px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE6DF] text-xs font-mono tabular-nums"
                            />
                            <div className="col-span-2 flex justify-center">
                              <button
                                type="button"
                                onClick={() => setPlateModalWeight(s.weight)}
                                title="Open barbell plate calculator for this weight"
                                className="p-1.5 rounded-full hover:bg-white text-[#7A7670] hover:text-[#1F1F1F]"
                              >
                                <Calculator className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="col-span-2 flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleSessionSet(ex.id, s.id)}
                                aria-label="Toggle set completed"
                              >
                                <CheckCircle checked={s.completed} size="md" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSessionSet(ex.id, s.id)}
                                aria-label="Remove set"
                                className="text-xs text-[#7A7670] hover:text-[#9E3B24] px-1"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => addSessionSet(ex.id)}
                        className="w-full py-2 rounded-xl bg-[#F7F5F2] hover:bg-[#EFECE6] text-xs font-medium text-[#1F1F1F] transition-colors"
                      >
                        + Add set
                      </button>
                    </section>
                  );
                })}

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setSubTab('library')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add exercise from OpenGym library
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 3: OPENGYM EXERCISE LIBRARY */}
      {subTab === 'library' && (
        <section className="space-y-4">
          <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">
                  OpenGym exercise library
                </h2>
                <p className="text-xs text-[#7A7670]">
                  Search by muscle group or equipment and add straight into your active session
                </p>
              </div>
              <span className="text-xs font-mono text-[#7A7670] tabular-nums">
                {filteredLibrary.length} exercises
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 text-[#7A7670] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder="Search exercises or coaching cues..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
              <select
                value={libMuscle}
                onChange={(e) => setLibMuscle(e.target.value as MuscleGroup | 'All')}
                className="md:col-span-3 px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-xs font-medium"
              >
                <option value="All">All muscles</option>
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={libEquip}
                onChange={(e) => setLibEquip(e.target.value as EquipmentType | 'All')}
                className="md:col-span-3 px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-xs font-medium"
              >
                <option value="All">All equipment</option>
                {EQUIPMENT_TYPES.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLibrary.map((ex) => (
              <div
                key={ex.id}
                className="bg-white border border-[#EAE6DF] rounded-[18px] p-4 shadow-[0_2px_10px_rgba(24,24,24,0.03)] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-[#1F1F1F]">{ex.name}</h3>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F7F5F2] text-[#7A7670] shrink-0">
                      {ex.equipment}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-[#285935] mt-1">
                    {ex.muscleGroup}
                    {ex.secondaryMuscles.length > 0
                      ? ` · ${ex.secondaryMuscles.join(', ')}`
                      : ''}
                  </p>
                  <p className="text-xs text-[#7A7670] mt-2 leading-relaxed">{ex.cue}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    addLibraryExerciseToSession(ex.name, ex.muscleGroup, ex.equipment)
                  }
                  className="w-full py-1.5 rounded-full bg-[#F7F5F2] hover:bg-[#181818] hover:text-white text-xs font-medium text-[#1F1F1F] transition-colors"
                >
                  + Add to live session
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SUB-TAB 4: ANALYTICS, PLATE CALCULATOR & BODY WEIGHT */}
      {subTab === 'analytics' && (
        <div className="space-y-6">
          <MuscleHeatmap workouts={workouts} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <PlateCalculator />

            {/* OpenGym Body Weight Log */}
            <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-base text-[#1F1F1F] inline-flex items-center gap-1.5">
                    <Scale className="w-4 h-4" />
                    Body weight log
                  </h3>
                  <p className="text-xs text-[#7A7670]">
                    Track weight trends alongside your training volume
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBodyModal({
                      mode: 'add',
                      dateLabel: new Date().toISOString().slice(0, 10),
                      weightKg: '',
                      note: '',
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Log weight
                </button>
              </div>

              {bodyMetrics.length >= 2 && (
                <div className="rounded-2xl bg-[#F7F5F2] p-3.5">
                  <svg viewBox="0 0 320 90" className="w-full h-24">
                    {(() => {
                      const ordered = [...bodyMetrics].reverse().slice(-14);
                      const vals = ordered.map((m) => m.weightKg);
                      const min = Math.min(...vals) - 0.5;
                      const max = Math.max(...vals) + 0.5;
                      const span = Math.max(1, max - min);
                      const pts = ordered.map((m, idx) => {
                        const x = 16 + (idx / Math.max(1, ordered.length - 1)) * 288;
                        const y = 74 - ((m.weightKg - min) / span) * 58;
                        return { x, y, m };
                      });
                      const pathD = pts
                        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                        .join(' ');
                      return (
                        <>
                          <path
                            d={pathD}
                            fill="none"
                            stroke="#181818"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {pts.map((p) => (
                            <circle key={p.m.id} cx={p.x} cy={p.y} r="3.5" fill="#181818" />
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              )}

              {bodyMetrics.length === 0 ? (
                <p className="text-xs text-[#7A7670] py-6 text-center">
                  No body weight entries logged yet. Click + Log weight to begin tracking.
                </p>
              ) : (
                <div className="divide-y divide-[#EAE6DF]/70">
                  {bodyMetrics.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold font-mono text-[#1F1F1F] tabular-nums">
                          {m.weightKg.toFixed(1)} kg
                        </p>
                        <span className="text-[11px] text-[#7A7670] truncate block">
                          {m.dateLabel}
                          {m.note ? ` · ${m.note}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setBodyModal({
                              mode: 'edit',
                              metricId: m.id,
                              dateLabel: m.dateLabel,
                              weightKg: String(m.weightKg),
                              note: m.note,
                            })
                          }
                          aria-label={`Edit ${m.dateLabel}`}
                          className="p-1.5 rounded-full text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBodyMetric(m.id)}
                          aria-label={`Delete ${m.dateLabel}`}
                          className="p-1.5 rounded-full text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* OpenGym Workout Builder Modal */}
      {builderState && (
        <WorkoutBuilderModal
          open={Boolean(builderState)}
          mode={builderState.mode}
          initialWorkout={builderState.workout}
          onClose={() => setBuilderState(null)}
          onSave={onSaveWorkout}
        />
      )}

      {/* Edit Weekly Goal Modal */}
      <Modal
        open={goalModalOpen}
        title="Edit weekly workout goal"
        subtitle="Set how many workouts you aim to complete each week."
        onClose={() => setGoalModalOpen(false)}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <input
            type="number"
            min={1}
            max={21}
            required
            autoFocus
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
            >
              Save goal
            </button>
          </div>
        </form>
      </Modal>

      {/* Body Weight Add / Edit Modal */}
      <Modal
        open={Boolean(bodyModal)}
        title={bodyModal?.mode === 'edit' ? 'Edit weight entry' : 'Log body weight'}
        subtitle="Record your body weight in kilograms."
        onClose={() => setBodyModal(null)}
      >
        {bodyModal && (
          <form onSubmit={handleSaveBodyMetric} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#7A7670] block mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={20}
                  max={400}
                  required
                  autoFocus
                  value={bodyModal.weightKg}
                  onChange={(e) => setBodyModal({ ...bodyModal, weightKg: e.target.value })}
                  placeholder="72.4"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm font-mono tabular-nums focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#7A7670] block mb-1">Date</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.DATE_LABEL_MAX}
                  value={bodyModal.dateLabel}
                  onChange={(e) => setBodyModal({ ...bodyModal, dateLabel: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                maxLength={LIMITS.BODY_NOTE_MAX}
                value={bodyModal.note}
                onChange={(e) => setBodyModal({ ...bodyModal, note: e.target.value })}
                placeholder="e.g., Morning fasted"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBodyModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                Save entry
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Quick Plate Calculator Modal for Active Session */}
      <Modal
        open={plateModalWeight !== null}
        title="Plate calculator"
        subtitle="Quick plate breakdown for your current set."
        onClose={() => setPlateModalWeight(null)}
      >
        {plateModalWeight !== null && <PlateCalculator initialWeight={plateModalWeight} compact />}
      </Modal>

      {/* Samsung Health (Galaxy Watch) Importer */}
      <SamsungHealthModal
        open={watchSyncOpen}
        onClose={() => setWatchSyncOpen(false)}
        onApplyMetrics={(patch) => {
          onUpdateVitals(patch);
          onNotify('Applied Samsung Health watch metrics');
        }}
      />
    </div>
  );
}
