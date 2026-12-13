import {
  EquipmentType,
  generateSafeId,
  LIMITS,
  MuscleGroup,
  sanitizeText,
  WorkoutExerciseEntry,
  WorkoutLogData,
} from '../types/alba';

export interface ExerciseLibraryItem {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  cue: string;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Biceps',
  'Triceps',
  'Core',
  'Calves',
  'Cardio',
];

export const EQUIPMENT_TYPES: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
];

// Curated OpenGym-inspired strength & conditioning exercise catalog
export const OPENGYM_EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  // Chest
  { id: 'ex_bench_barbell', name: 'Barbell Bench Press', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Barbell', cue: 'Retract shoulder blades, lower to mid-chest, drive feet into floor.' },
  { id: 'ex_incline_db', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', secondaryMuscles: ['Shoulders', 'Triceps'], equipment: 'Dumbbell', cue: 'Set bench to 30°, keep elbows tucked ~45°, press smoothly overhead.' },
  { id: 'ex_cable_fly', name: 'Cable Chest Fly', muscleGroup: 'Chest', secondaryMuscles: ['Shoulders'], equipment: 'Cable', cue: 'Soft elbow bend, sweep hands together at sternum with controlled stretch.' },
  { id: 'ex_pushup', name: 'Push-Up', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Bodyweight', cue: 'Rigid plank line from head to heels, chest touches near floor.' },
  { id: 'ex_chest_dip', name: 'Chest Dip', muscleGroup: 'Chest', secondaryMuscles: ['Triceps', 'Shoulders'], equipment: 'Bodyweight', cue: 'Lean torso slightly forward, descend to 90° elbow bend, press up.' },

  // Back
  { id: 'ex_deadlift', name: 'Conventional Deadlift', muscleGroup: 'Back', secondaryMuscles: ['Hamstrings', 'Glutes'], equipment: 'Barbell', cue: 'Bar over mid-foot, brace lats and core, push floor away smoothly.' },
  { id: 'ex_pullup', name: 'Pull-Up', muscleGroup: 'Back', secondaryMuscles: ['Biceps', 'Core'], equipment: 'Bodyweight', cue: 'Initiate by depressing scapulae, pull chest toward the bar.' },
  { id: 'ex_barbell_row', name: 'Barbell Bent-Over Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps', 'Core'], equipment: 'Barbell', cue: 'Hinge to ~45°, row bar to lower ribs without jerking torso.' },
  { id: 'ex_lat_pulldown', name: 'Lat Pulldown', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Cable', cue: 'Drive elbows straight down toward hips, pause at upper chest.' },
  { id: 'ex_seated_row', name: 'Seated Cable Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps'], equipment: 'Cable', cue: 'Tall spine, pull handle to navel and squeeze shoulder blades.' },
  { id: 'ex_db_row', name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', secondaryMuscles: ['Biceps', 'Core'], equipment: 'Dumbbell', cue: 'Brace on bench, row dumbbell toward hip with full lat stretch.' },

  // Shoulders
  { id: 'ex_ohp', name: 'Overhead Barbell Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps', 'Core'], equipment: 'Barbell', cue: 'Brace glutes and abs, press bar vertically past face, lock out.' },
  { id: 'ex_db_shoulder', name: 'Seated Dumbbell Shoulder Press', muscleGroup: 'Shoulders', secondaryMuscles: ['Triceps'], equipment: 'Dumbbell', cue: 'Keep forearms vertical, press dumbbells cleanly overhead.' },
  { id: 'ex_lat_raise', name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', secondaryMuscles: [], equipment: 'Dumbbell', cue: 'Lead with elbows slightly forward of torso, raise to shoulder height.' },
  { id: 'ex_face_pull', name: 'Cable Face Pull', muscleGroup: 'Shoulders', secondaryMuscles: ['Back'], equipment: 'Cable', cue: 'Pull rope toward forehead while externally rotating hands.' },
  { id: 'ex_rear_delt', name: 'Reverse Pec Deck Fly', muscleGroup: 'Shoulders', secondaryMuscles: ['Back'], equipment: 'Machine', cue: 'Sweep arms back using rear delts without shrugging shoulders.' },

  // Quads
  { id: 'ex_back_squat', name: 'Barbell Back Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes', 'Core'], equipment: 'Barbell', cue: 'Brace core, sit between hips, track knees over toes to parallel.' },
  { id: 'ex_front_squat', name: 'Barbell Front Squat', muscleGroup: 'Quads', secondaryMuscles: ['Core', 'Glutes'], equipment: 'Barbell', cue: 'Keep elbows high and torso upright throughout descent and drive.' },
  { id: 'ex_leg_press', name: 'Leg Press', muscleGroup: 'Quads', secondaryMuscles: ['Glutes'], equipment: 'Machine', cue: 'Keep lower back glued to pad, lower sled with control.' },
  { id: 'ex_bulgarian', name: 'Bulgarian Split Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes', 'Hamstrings'], equipment: 'Dumbbell', cue: 'Drop back knee straight down, drive cleanly through front heel.' },
  { id: 'ex_leg_ext', name: 'Leg Extension', muscleGroup: 'Quads', secondaryMuscles: [], equipment: 'Machine', cue: 'Pause 1 second at full knee extension, lower slowly.' },
  { id: 'ex_goblet_squat', name: 'Goblet Squat', muscleGroup: 'Quads', secondaryMuscles: ['Glutes', 'Core'], equipment: 'Kettlebell', cue: 'Hold bell tight to chest, sink elbows inside knees.' },

  // Hamstrings & Glutes
  { id: 'ex_rdl', name: 'Romanian Deadlift (RDL)', muscleGroup: 'Hamstrings', secondaryMuscles: ['Glutes', 'Back'], equipment: 'Barbell', cue: 'Soft knees, push hips straight back until deep hamstring stretch.' },
  { id: 'ex_leg_curl', name: 'Lying Leg Curl', muscleGroup: 'Hamstrings', secondaryMuscles: ['Calves'], equipment: 'Machine', cue: 'Keep hips pressed into pad while curling heels to glutes.' },
  { id: 'ex_hip_thrust', name: 'Barbell Hip Thrust', muscleGroup: 'Glutes', secondaryMuscles: ['Hamstrings'], equipment: 'Barbell', cue: 'Chin tucked, drive hips to lockout with posterior pelvic tilt.' },
  { id: 'ex_kb_swing', name: 'Kettlebell Swing', muscleGroup: 'Glutes', secondaryMuscles: ['Hamstrings', 'Core'], equipment: 'Kettlebell', cue: 'Crisp hip hinge snap; arms stay relaxed as bell floats to chest height.' },
  { id: 'ex_walking_lunge', name: 'Dumbbell Walking Lunge', muscleGroup: 'Glutes', secondaryMuscles: ['Quads', 'Hamstrings'], equipment: 'Dumbbell', cue: 'Take balanced strides, keep torso tall and front shin steady.' },

  // Biceps & Triceps
  { id: 'ex_bb_curl', name: 'Barbell Bicep Curl', muscleGroup: 'Biceps', secondaryMuscles: [], equipment: 'Barbell', cue: 'Pin elbows at ribs, curl without swinging lower back.' },
  { id: 'ex_hammer_curl', name: 'Dumbbell Hammer Curl', muscleGroup: 'Biceps', secondaryMuscles: [], equipment: 'Dumbbell', cue: 'Neutral palms facing inward, controlled eccentric lowering.' },
  { id: 'ex_incline_curl', name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps', secondaryMuscles: [], equipment: 'Dumbbell', cue: 'Let elbows hang behind torso for a long-head bicep stretch.' },
  { id: 'ex_cable_pushdown', name: 'Cable Tricep Pushdown', muscleGroup: 'Triceps', secondaryMuscles: [], equipment: 'Cable', cue: 'Lock upper arms by sides, extend fully and spread rope at bottom.' },
  { id: 'ex_skullcrusher', name: 'EZ-Bar / Barbell Skullcrusher', muscleGroup: 'Triceps', secondaryMuscles: [], equipment: 'Barbell', cue: 'Angle elbows slightly back, lower toward forehead and press smoothly.' },
  { id: 'ex_overhead_ext', name: 'Overhead Cable Tricep Extension', muscleGroup: 'Triceps', secondaryMuscles: [], equipment: 'Cable', cue: 'Keep elbows tucked forward to load the long head of the triceps.' },

  // Core & Calves
  { id: 'ex_plank', name: 'Forearm Plank', muscleGroup: 'Core', secondaryMuscles: ['Shoulders'], equipment: 'Bodyweight', cue: 'Squeeze glutes and brace ribs down, breathe steadily.' },
  { id: 'ex_hanging_leg_raise', name: 'Hanging Leg Raise', muscleGroup: 'Core', secondaryMuscles: [], equipment: 'Bodyweight', cue: 'Curl pelvis upward to engage lower abs without swinging.' },
  { id: 'ex_cable_crunch', name: 'Kneeling Cable Crunch', muscleGroup: 'Core', secondaryMuscles: [], equipment: 'Cable', cue: 'Flex thoracic spine toward knees while keeping hips stationary.' },
  { id: 'ex_standing_calf', name: 'Standing Calf Raise', muscleGroup: 'Calves', secondaryMuscles: [], equipment: 'Machine', cue: 'Full 2-second stretch at bottom, drive high onto balls of feet.' },
  { id: 'ex_seated_calf', name: 'Seated Calf Raise', muscleGroup: 'Calves', secondaryMuscles: [], equipment: 'Machine', cue: 'Controlled bounce-free reps targeting the soleus.' },

  // Cardio & Conditioning
  { id: 'ex_zone2_run', name: 'Zone 2 Treadmill / Outdoor Run', muscleGroup: 'Cardio', secondaryMuscles: ['Quads', 'Calves'], equipment: 'Bodyweight', cue: 'Conversational aerobic pace, steady cadence around 170–180 spm.' },
  { id: 'ex_rowing_erg', name: 'Rowing Ergometer Intervals', muscleGroup: 'Cardio', secondaryMuscles: ['Back', 'Quads'], equipment: 'Machine', cue: 'Legs → hips → arms on the drive; reverse cleanly on the recovery.' },
  { id: 'ex_assault_bike', name: 'Air Bike Conditioning', muscleGroup: 'Cardio', secondaryMuscles: ['Quads', 'Shoulders'], equipment: 'Machine', cue: 'Maintain even push-pull rhythm across intervals.' },
];

export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  // Epley formula (used by openGym)
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function calculateWorkoutVolume(exercises?: WorkoutExerciseEntry[]): number {
  if (!exercises || exercises.length === 0) return 0;
  return Math.round(
    exercises.reduce(
      (total, ex) =>
        total +
        ex.sets.reduce((sTotal, s) => sTotal + (s.completed ? s.weight * s.reps : 0), 0),
      0,
    ),
  );
}

export function calculatePlannedOrDoneVolume(exercises?: WorkoutExerciseEntry[]): number {
  if (!exercises || exercises.length === 0) return 0;
  const doneVol = calculateWorkoutVolume(exercises);
  if (doneVol > 0) return doneVol;
  return Math.round(
    exercises.reduce(
      (total, ex) => total + ex.sets.reduce((sTotal, s) => sTotal + s.weight * s.reps, 0),
      0,
    ),
  );
}

export interface PlateBreakdown {
  platesPerSide: { weight: number; count: number }[];
  achievedTotal: number;
  remainderPerSide: number;
}

export function calculateBarbellPlates(
  targetWeight: number,
  barWeight: number,
  availablePlates: number[],
): PlateBreakdown {
  if (targetWeight <= barWeight) {
    return { platesPerSide: [], achievedTotal: barWeight, remainderPerSide: 0 };
  }
  const sorted = [...availablePlates].sort((a, b) => b - a);
  let remainingPerSide = (targetWeight - barWeight) / 2;
  const platesPerSide: { weight: number; count: number }[] = [];

  for (const plate of sorted) {
    if (plate <= 0) continue;
    const count = Math.floor((remainingPerSide + 1e-6) / plate);
    if (count > 0) {
      platesPerSide.push({ weight: plate, count });
      remainingPerSide = Math.round((remainingPerSide - count * plate) * 1000) / 1000;
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, p) => sum + p.weight * p.count, 0);
  const achievedTotal = Math.round((barWeight + loadedPerSide * 2) * 100) / 100;
  return {
    platesPerSide,
    achievedTotal,
    remainderPerSide: Math.max(0, Math.round(remainingPerSide * 100) / 100),
  };
}

function splitCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function guessMuscleGroup(name: string): { muscleGroup: MuscleGroup; equipment: EquipmentType } {
  const lower = name.toLowerCase();
  const match = OPENGYM_EXERCISE_LIBRARY.find(
    (item) => lower.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(lower),
  );
  if (match) return { muscleGroup: match.muscleGroup, equipment: match.equipment };

  let muscleGroup: MuscleGroup = 'Chest';
  if (/squat|leg press|lunge|quad|extension/.test(lower)) muscleGroup = 'Quads';
  else if (/deadlift|rdl|hamstring|leg curl/.test(lower)) muscleGroup = 'Hamstrings';
  else if (/hip thrust|glute|bridge/.test(lower)) muscleGroup = 'Glutes';
  else if (/row|pull|lat|chin/.test(lower)) muscleGroup = 'Back';
  else if (/shoulder|overhead|ohp|lateral|delt|face pull/.test(lower)) muscleGroup = 'Shoulders';
  else if (/bicep|curl/.test(lower)) muscleGroup = 'Biceps';
  else if (/tricep|pushdown|skull|dip/.test(lower)) muscleGroup = 'Triceps';
  else if (/plank|crunch|ab|core/.test(lower)) muscleGroup = 'Core';
  else if (/calf|calves/.test(lower)) muscleGroup = 'Calves';
  else if (/run|bike|row erg|cardio|treadmill/.test(lower)) muscleGroup = 'Cardio';

  let equipment: EquipmentType = 'Barbell';
  if (/dumbbell|db /.test(lower)) equipment = 'Dumbbell';
  else if (/cable|pulldown|pushdown|rope/.test(lower)) equipment = 'Cable';
  else if (/machine|press|curl|extension|pec/.test(lower)) equipment = 'Machine';
  else if (/kettlebell|kb /.test(lower)) equipment = 'Kettlebell';
  else if (/bodyweight|push-up|pull-up|plank|dip|run/.test(lower)) equipment = 'Bodyweight';

  return { muscleGroup, equipment };
}

// OpenGym-compatible importer for Strong / Hevy CSV workout exports
export function parseStrongOrHevyCsv(csvContent: string): WorkoutLogData[] {
  const lines = csvContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];
  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/^"|"$/g, ''));

  const titleIdx = headers.findIndex((h) => h === 'title' || h === 'workout name');
  const dateIdx = headers.findIndex((h) => h === 'start_time' || h === 'date');
  const exIdx = headers.findIndex((h) => h === 'exercise_title' || h === 'exercise name');
  const weightIdx = headers.findIndex((h) => h === 'weight_kg' || h === 'weight_lbs' || h === 'weight');
  const repsIdx = headers.findIndex((h) => h === 'reps');
  const setTypeIdx = headers.findIndex((h) => h === 'set_type' || h === 'set order');

  if (exIdx === -1) return [];

  const grouped = new Map<
    string,
    {
      title: string;
      day: string;
      exercises: Map<string, WorkoutExerciseEntry>;
    }
  >();

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i]);
    const exName = sanitizeText(cols[exIdx] ?? '', LIMITS.EXERCISE_NAME_MAX);
    if (!exName) continue;

    const rawTitle = sanitizeText((titleIdx >= 0 ? cols[titleIdx] : '') || 'Imported Workout', LIMITS.WORKOUT_TITLE_MAX);
    const rawDate = dateIdx >= 0 ? cols[dateIdx] ?? '' : '';
    const sessionKey = `${rawDate.slice(0, 10)}__${rawTitle}`;

    let dayLabel = 'Mon';
    const parsedDate = new Date(rawDate);
    if (!Number.isNaN(parsedDate.getTime())) {
      dayLabel = weekdays[parsedDate.getDay()];
    }

    if (!grouped.has(sessionKey)) {
      grouped.set(sessionKey, { title: rawTitle, day: dayLabel, exercises: new Map() });
    }
    const session = grouped.get(sessionKey)!;
    if (!session.exercises.has(exName) && session.exercises.size < LIMITS.WORKOUT_EXERCISES_MAX) {
      const guessed = guessMuscleGroup(exName);
      session.exercises.set(exName, {
        id: generateSafeId('ex'),
        name: exName,
        muscleGroup: guessed.muscleGroup,
        equipment: guessed.equipment,
        sets: [],
      });
    }
    const exEntry = session.exercises.get(exName);
    if (exEntry && exEntry.sets.length < LIMITS.WORKOUT_SETS_MAX) {
      const weight = Math.max(0, Number(cols[weightIdx]) || 0);
      const reps = Math.max(0, Math.round(Number(cols[repsIdx]) || 0));
      const rawType = (setTypeIdx >= 0 ? cols[setTypeIdx] ?? '' : '').toLowerCase();
      const setType =
        rawType.includes('warm') || rawType === 'w'
          ? 'warmup'
          : rawType.includes('drop') || rawType === 'd'
            ? 'drop'
            : 'working';
      exEntry.sets.push({
        id: generateSafeId('st'),
        weight,
        reps: reps || 8,
        setType,
        completed: true,
      });
    }
  }

  return Array.from(grouped.values())
    .slice(0, 15)
    .map((s) => {
      const exercises = Array.from(s.exercises.values());
      const totalSets = exercises.reduce((acc, e) => acc + e.sets.length, 0);
      return {
        id: generateSafeId('fw'),
        day: s.day,
        title: s.title,
        duration: Math.max(15, Math.min(180, totalSets * 3)),
        calories: Math.max(80, Math.min(1500, totalSets * 18)),
        completed: true,
        notes: 'Imported from Strong / Hevy CSV',
        exercises,
      };
    });
}
