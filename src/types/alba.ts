export type TabName =
  | 'Today'
  | 'Work'
  | 'Calendar'
  | 'Groceries'
  | 'Self-care'
  | 'Fitness'
  | '75 Hard'
  | 'Money';

export const TABS: TabName[] = [
  'Today',
  'Work',
  'Calendar',
  'Groceries',
  'Self-care',
  'Fitness',
  '75 Hard',
  'Money',
];

export type TaskDomain =
  | 'today_work'
  | 'today_fitness'
  | 'today_selfcare'
  | 'today_schedule'
  | 'today_coming_up'
  | 'reminder'
  | 'work_agenda'
  | 'work_carried'
  | 'work_upcoming'
  | 'cal_highlight'
  | 'sc_morning'
  | 'sc_night'
  | 'sc_hair'
  | 'sc_product'
  | 'hard75_note';

export type Hard75RuleKey =
  | 'diet'
  | 'workout1'
  | 'workout2Outdoor'
  | 'water'
  | 'read10Pages'
  | 'progressPhoto';

export interface Hard75RulesState {
  diet: boolean;
  workout1: boolean;
  workout2Outdoor: boolean;
  water: boolean;
  read10Pages: boolean;
  progressPhoto: boolean;
}

export interface Hard75State {
  active: boolean;
  currentDay: number;
  startDate: string;
  dietPlan: string;
  currentBook: string;
  outdoorFocus: string;
  waterBottles: number;
  bestStreak: number;
  attempts: number;
  completedDays: number[];
  todayRules: Hard75RulesState;
}

export type EventColorKey = 'sand' | 'sage' | 'ink' | 'blush';
export type MealDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
export type MoneyKind = 'expense' | 'bill' | 'income';
export type PaymentMethod = 'Card' | 'Cash' | 'Bank';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Biceps'
  | 'Triceps'
  | 'Core'
  | 'Calves'
  | 'Cardio';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'Kettlebell';

export type SetType = 'working' | 'warmup' | 'drop';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_KEY_PATTERN: /^\d{4}-\d{1,2}-\d{1,2}$/,
  TASK_TITLE_MAX: 160,
  CATEGORY_MAX: 32,
  TIME_LABEL_MAX: 40,
  TAG_MAX: 40,
  EVENT_TITLE_MAX: 120,
  LIST_NAME_MAX: 80,
  ITEM_NAME_MAX: 100,
  MEAL_MAX: 120,
  WORKOUT_TITLE_MAX: 120,
  WORKOUT_NOTES_MAX: 300,
  WORKOUT_EXERCISES_MAX: 20,
  WORKOUT_SETS_MAX: 12,
  EXERCISE_NAME_MAX: 100,
  BODY_NOTE_MAX: 120,
  MONEY_TITLE_MAX: 100,
  MONEY_CAT_MAX: 40,
  DATE_LABEL_MAX: 32,
  TRAINING_DAYS_MAX: 31,
  SELFCARE_DAYS_MAX: 7,
  HARD75_TEXT_MAX: 120,
  HARD75_START_DATE_MAX: 32,
  HARD75_DAYS_MAX: 75,
} as const;

export interface UserSettingsData {
  waterCurrent: number;
  waterGoal: number;
  stepsCurrent: number;
  stepsGoal: number;
  sleepHours: string;
  sleepQuality: string;
  mood: string;
  weeklyWorkoutGoal: number;
  monthlyBudget: number;
  trainingDaysDec: number[];
  selfCareDays: string[];
  seeded: boolean;
  hard75: Hard75State;
}

export interface TaskItem {
  id: string;
  domain: TaskDomain;
  title: string;
  done: boolean;
  category: string;
  timeLabel: string;
  tag: string;
}

export interface CalendarEventItem {
  id: string;
  dateKey: string;
  title: string;
  colorKey: EventColorKey;
}

export interface GroceryItemData {
  id: string;
  listId: string;
  name: string;
  qty: number;
  checked: boolean;
}

export interface GroceryListData {
  id: string;
  name: string;
  items: GroceryItemData[];
}

export interface MealSlotData {
  id: string;
  day: MealDay;
  lunch: string;
  dinner: string;
}

export interface WorkoutSetEntry {
  id: string;
  reps: number;
  weight: number;
  setType: SetType;
  completed: boolean;
}

export interface WorkoutExerciseEntry {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: EquipmentType;
  sets: WorkoutSetEntry[];
}

export interface WorkoutLogData {
  id: string;
  day: string;
  title: string;
  duration: number;
  calories: number;
  completed: boolean;
  notes?: string;
  exercises?: WorkoutExerciseEntry[];
}

export interface BodyMetricData {
  id: string;
  dateLabel: string;
  weightKg: number;
  note: string;
}

export interface MoneyRecordData {
  id: string;
  kind: MoneyKind;
  title: string;
  category: string;
  method: PaymentMethod;
  amount: number;
  dateLabel: string;
  paid: boolean;
}

export interface ShelfProduct {
  name: string;
  category: string;
  status: string;
}

export interface ScheduleSlot {
  time: string;
  title: string;
  tag: string;
}

export interface ComingUpItem {
  title: string;
  when: string;
}

export interface Next7DayItem {
  day: string;
  title: string;
  tag: string;
}

export interface AlbaWorkspaceState {
  settings: UserSettingsData;
  tasks: TaskItem[];
  events: CalendarEventItem[];
  groceryLists: GroceryListData[];
  meals: MealSlotData[];
  workouts: WorkoutLogData[];
  bodyMetrics: BodyMetricData[];
  transactions: MoneyRecordData[];
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
