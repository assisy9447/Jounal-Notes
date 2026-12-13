import {
  EventColorKey,
  MealDay,
  MoneyKind,
  PaymentMethod,
  TabName,
  TaskDomain,
} from './alba';

export interface VoiceExtractedTask {
  domain: TaskDomain;
  title: string;
  category?: string;
  timeLabel?: string;
  tag?: string;
  done?: boolean;
}

export interface VoiceExtractedVitals {
  hasVitals: boolean;
  waterDelta?: number;
  waterCurrent?: number;
  stepsDelta?: number;
  stepsCurrent?: number;
  sleepHours?: string;
  sleepQuality?: string;
  mood?: string;
}

export interface VoiceExtractedEvent {
  dateKey: string;
  title: string;
  colorKey: EventColorKey;
}

export interface VoiceExtractedGroceryItem {
  listName?: string;
  name: string;
  qty: number;
}

export interface VoiceExtractedMeal {
  day: MealDay;
  slot: 'lunch' | 'dinner';
  text: string;
}

export interface VoiceExtractedWorkout {
  day: string;
  title: string;
  duration: number;
  calories: number;
  completed: boolean;
  notes?: string;
}

export interface VoiceExtractedBodyMetric {
  dateLabel: string;
  weightKg: number;
  note?: string;
}

export interface VoiceExtractedHard75 {
  hasUpdates: boolean;
  diet?: boolean;
  workout1?: boolean;
  workout2Outdoor?: boolean;
  water?: boolean;
  read10Pages?: boolean;
  progressPhoto?: boolean;
  waterBottlesDelta?: number;
  dietPlan?: string;
  currentBook?: string;
  outdoorFocus?: string;
}

export interface VoiceExtractedMoney {
  kind: MoneyKind;
  title: string;
  category: string;
  method: PaymentMethod;
  amount: number;
  dateLabel: string;
  paid: boolean;
}

export type VoiceLanguageMode = 'auto' | 'ml' | 'en';

export interface VoiceJournalExtraction {
  summary: string;
  detectedLanguage?: string;
  englishTranslation?: string;
  tasks: VoiceExtractedTask[];
  vitals?: VoiceExtractedVitals;
  events: VoiceExtractedEvent[];
  groceryItems: VoiceExtractedGroceryItem[];
  meals: VoiceExtractedMeal[];
  workouts: VoiceExtractedWorkout[];
  bodyMetrics: VoiceExtractedBodyMetric[];
  hard75?: VoiceExtractedHard75;
  moneyRecords: VoiceExtractedMoney[];
}

export interface VoiceJournalRequest {
  audioBase64?: string;
  mimeType?: string;
  text?: string;
  languageMode?: VoiceLanguageMode;
  activeTab: TabName;
  existingListNames?: string[];
  currentDateIso?: string;
}

export interface VoiceJournalResponse {
  transcript: string;
  extraction: VoiceJournalExtraction;
}
