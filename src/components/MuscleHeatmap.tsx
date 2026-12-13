import { MUSCLE_GROUPS } from '../data/exerciseLibrary';
import { MuscleGroup, WorkoutLogData } from '../types/alba';

interface MuscleHeatmapProps {
  workouts: WorkoutLogData[];
}

export function MuscleHeatmap({ workouts }: MuscleHeatmapProps) {
  // Count completed (or planned if none completed yet) working sets per muscle group
  const setsByMuscle = new Map<MuscleGroup, number>();
  MUSCLE_GROUPS.forEach((m) => setsByMuscle.set(m, 0));

  for (const w of workouts) {
    if (!w.exercises) continue;
    for (const ex of w.exercises) {
      const activeSets = ex.sets.filter((s) => s.completed || w.completed).length;
      if (activeSets > 0) {
        setsByMuscle.set(ex.muscleGroup, (setsByMuscle.get(ex.muscleGroup) ?? 0) + activeSets);
      }
    }
  }

  const maxSets = Math.max(1, ...Array.from(setsByMuscle.values()));
  const totalLoggedSets = Array.from(setsByMuscle.values()).reduce((a, b) => a + b, 0);

  const getFill = (group: MuscleGroup) => {
    const count = setsByMuscle.get(group) ?? 0;
    if (count === 0) return '#EAE6DF';
    const ratio = count / maxSets;
    if (ratio >= 0.7) return '#181818';
    if (ratio >= 0.35) return '#7F9E84';
    return '#C8B18E';
  };

  const getStatusLabel = (count: number) => {
    if (count === 0) return 'Fresh';
    if (count >= 10) return 'High load';
    if (count >= 4) return 'Trained';
    return 'Light';
  };

  const armsSets = (setsByMuscle.get('Biceps') ?? 0) + (setsByMuscle.get('Triceps') ?? 0);
  const legsRearSets = (setsByMuscle.get('Hamstrings') ?? 0) + (setsByMuscle.get('Glutes') ?? 0);

  return (
    <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display font-semibold text-base text-[#1F1F1F]">
            Muscle activation map
          </h3>
          <p className="text-xs text-[#7A7670]">
            Computed from completed OpenGym sets across your logged workouts
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#7A7670]">
          {totalLoggedSets} sets
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Stylized Front + Back Silhouette */}
        <div className="md:col-span-5 flex items-center justify-center gap-6 bg-[#F7F5F2] rounded-2xl p-4">
          {/* Front View */}
          <div className="flex flex-col items-center gap-1.5">
            <svg viewBox="0 0 120 220" className="w-24 h-44" aria-label="Front muscle map">
              {/* Head */}
              <circle cx="60" cy="20" r="13" fill="#DDD7CC" />
              {/* Shoulders */}
              <rect x="24" y="40" width="16" height="18" rx="7" fill={getFill('Shoulders')} />
              <rect x="80" y="40" width="16" height="18" rx="7" fill={getFill('Shoulders')} />
              {/* Chest */}
              <rect x="42" y="42" width="36" height="24" rx="7" fill={getFill('Chest')} />
              {/* Biceps / Arms */}
              <rect x="22" y="61" width="14" height="36" rx="6" fill={getFill('Biceps')} />
              <rect x="84" y="61" width="14" height="36" rx="6" fill={getFill('Biceps')} />
              {/* Core */}
              <rect x="44" y="69" width="32" height="38" rx="7" fill={getFill('Core')} />
              {/* Quads */}
              <rect x="40" y="112" width="17" height="48" rx="7" fill={getFill('Quads')} />
              <rect x="63" y="112" width="17" height="48" rx="7" fill={getFill('Quads')} />
              {/* Calves / Shins */}
              <rect x="42" y="164" width="13" height="42" rx="6" fill={getFill('Calves')} />
              <rect x="65" y="164" width="13" height="42" rx="6" fill={getFill('Calves')} />
            </svg>
            <span className="text-[10px] font-medium text-[#7A7670] uppercase tracking-wider">
              Front
            </span>
          </div>

          {/* Back View */}
          <div className="flex flex-col items-center gap-1.5">
            <svg viewBox="0 0 120 220" className="w-24 h-44" aria-label="Back muscle map">
              {/* Head */}
              <circle cx="60" cy="20" r="13" fill="#DDD7CC" />
              {/* Rear Delts / Shoulders */}
              <rect x="24" y="40" width="16" height="18" rx="7" fill={getFill('Shoulders')} />
              <rect x="80" y="40" width="16" height="18" rx="7" fill={getFill('Shoulders')} />
              {/* Back / Lats */}
              <path
                d="M42 42 H78 L74 96 H46 Z"
                fill={getFill('Back')}
                strokeLinejoin="round"
              />
              {/* Triceps */}
              <rect x="22" y="61" width="14" height="36" rx="6" fill={getFill('Triceps')} />
              <rect x="84" y="61" width="14" height="36" rx="6" fill={getFill('Triceps')} />
              {/* Glutes */}
              <rect x="41" y="99" width="38" height="22" rx="9" fill={getFill('Glutes')} />
              {/* Hamstrings */}
              <rect x="40" y="124" width="17" height="38" rx="7" fill={getFill('Hamstrings')} />
              <rect x="63" y="124" width="17" height="38" rx="7" fill={getFill('Hamstrings')} />
              {/* Calves */}
              <rect x="42" y="165" width="13" height="41" rx="6" fill={getFill('Calves')} />
              <rect x="65" y="165" width="13" height="41" rx="6" fill={getFill('Calves')} />
            </svg>
            <span className="text-[10px] font-medium text-[#7A7670] uppercase tracking-wider">
              Back
            </span>
          </div>
        </div>

        {/* Muscle Breakdown Grid */}
        <div className="md:col-span-7 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                { label: 'Chest', sets: setsByMuscle.get('Chest') ?? 0 },
                { label: 'Back', sets: setsByMuscle.get('Back') ?? 0 },
                { label: 'Shoulders', sets: setsByMuscle.get('Shoulders') ?? 0 },
                { label: 'Arms', sets: armsSets },
                { label: 'Quads', sets: setsByMuscle.get('Quads') ?? 0 },
                { label: 'Glutes & Hams', sets: legsRearSets },
                { label: 'Core', sets: setsByMuscle.get('Core') ?? 0 },
                { label: 'Calves', sets: setsByMuscle.get('Calves') ?? 0 },
                { label: 'Cardio', sets: setsByMuscle.get('Cardio') ?? 0 },
              ] as const
            ).map((entry) => (
              <div
                key={entry.label}
                className="rounded-xl bg-[#F7F5F2] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1F1F1F] truncate">{entry.label}</p>
                  <span className="text-[10px] text-[#7A7670]">{getStatusLabel(entry.sets)}</span>
                </div>
                <span className="text-xs font-mono font-semibold text-[#1F1F1F] tabular-nums">
                  {entry.sets}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[#7A7670]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#EAE6DF]" /> Fresh
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#C8B18E]" /> Light
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#7F9E84]" /> Trained
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#181818]" /> High load
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
