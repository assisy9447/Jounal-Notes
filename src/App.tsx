import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { LogIn, LogOut, RotateCcw, Sparkles } from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { CenterPushToTalkMic } from './components/CenterPushToTalkMic';
import { FitnessView } from './components/FitnessView';
import { GroceriesView } from './components/GroceriesView';
import { Hard75View } from './components/Hard75View';
import { Modal } from './components/Modal';
import { MoneyView } from './components/MoneyView';
import { SelfCareView } from './components/SelfCareView';
import { TodayView } from './components/TodayView';
import { VoiceJournalModal } from './components/VoiceJournalModal';
import { WorkView } from './components/WorkView';
import { DEFAULT_WORKSPACE_STATE, DEMO_WORKSPACE_STATE } from './data/defaultState';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  deleteBodyMetricInCloud,
  deleteEventInCloud,
  deleteGroceryItemInCloud,
  deleteGroceryListInCloud,
  deleteMoneyRecordInCloud,
  deleteTaskInCloud,
  deleteWorkoutInCloud,
  loadUserWorkspace,
  replaceWorkspaceInCloud,
  sanitizeHard75,
  updateHard75InCloud,
  updateTrackersInCloud,
  updateVitalsInCloud,
  upsertBodyMetricInCloud,
  upsertEventInCloud,
  upsertGroceryItemInCloud,
  upsertGroceryListInCloud,
  upsertMealInCloud,
  upsertMoneyRecordInCloud,
  upsertTaskInCloud,
  upsertWorkoutInCloud,
} from './services/albaStore';
import {
  AlbaWorkspaceState,
  BodyMetricData,
  EventColorKey,
  generateSafeId,
  Hard75State,
  LIMITS,
  MoneyRecordData,
  sanitizeText,
  TabName,
  TABS,
  TaskDomain,
  TaskItem,
  UserSettingsData,
  WorkoutLogData,
} from './types/alba';
import type { VoiceJournalExtraction, VoiceJournalResponse } from './types/voiceJournal';

const LOCAL_STORAGE_KEY = 'alba_routine_workspace_v3';

function cloneWorkspace(state: AlbaWorkspaceState): AlbaWorkspaceState {
  return structuredClone(state);
}

function loadLocalDraft(): AlbaWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return cloneWorkspace(DEMO_WORKSPACE_STATE);
    const parsed = JSON.parse(raw) as Partial<AlbaWorkspaceState>;
    if (!parsed.settings || !Array.isArray(parsed.tasks)) {
      return cloneWorkspace(DEMO_WORKSPACE_STATE);
    }
    return {
      settings: {
        ...DEFAULT_WORKSPACE_STATE.settings,
        ...parsed.settings,
        hard75: sanitizeHard75(parsed.settings.hard75),
      },
      tasks: parsed.tasks,
      events: parsed.events ?? DEFAULT_WORKSPACE_STATE.events,
      groceryLists: parsed.groceryLists ?? DEFAULT_WORKSPACE_STATE.groceryLists,
      meals: parsed.meals ?? DEFAULT_WORKSPACE_STATE.meals,
      workouts: parsed.workouts ?? DEFAULT_WORKSPACE_STATE.workouts,
      bodyMetrics: parsed.bodyMetrics ?? DEFAULT_WORKSPACE_STATE.bodyMetrics,
      transactions: parsed.transactions ?? DEFAULT_WORKSPACE_STATE.transactions,
    };
  } catch {
    return cloneWorkspace(DEMO_WORKSPACE_STATE);
  }
}

interface ToastMessage {
  id: number;
  text: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabName>('Today');
  const [workspace, setWorkspace] = useState<AlbaWorkspaceState>(() => loadLocalDraft());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceInitialResult, setVoiceInitialResult] = useState<VoiceJournalResponse | null>(null);
  const [voiceInitialError, setVoiceInitialError] = useState('');
  const [isSyncingPreset, setIsSyncingPreset] = useState(false);

  const showToast = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  // Persist guest draft locally when signed out
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(workspace));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [workspace, user]);

  // Auth listener & cloud workspace loader
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setWorkspace(loadLocalDraft());
        return;
      }

      try {
        const result = await loadUserWorkspace(nextUser.uid);
        if (result.workspace) {
          setWorkspace(result.workspace);
        } else {
          setWorkspace(cloneWorkspace(DEMO_WORKSPACE_STATE));
        }
      } catch {
        showToast('Unable to load cloud data right now');
      }
    });
    return unsub;
  }, [showToast]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google');
    } catch {
      showToast('Sign-in was cancelled');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      showToast('Signed out');
    } catch {
      showToast('Could not sign out');
    }
  };

  // --- Shared Task / Section Item Actions ---
  const handleToggleTask = (taskId: string) => {
    const existing = workspace.tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const updatedTask: TaskItem = { ...existing, done: !existing.done };

    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? updatedTask : t)),
    }));

    if (user) {
      void upsertTaskInCloud(user.uid, updatedTask, workspace.settings).catch(() =>
        showToast('Failed to save change'),
      );
    }
  };

  const handleAddSectionItem = (
    domain: TaskDomain,
    payload: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => {
    const title = sanitizeText(payload.title, LIMITS.TASK_TITLE_MAX);
    if (!title) return;
    const newTask: TaskItem = {
      id: generateSafeId('tk'),
      domain,
      title,
      done: false,
      category: sanitizeText(payload.category ?? '', LIMITS.CATEGORY_MAX),
      timeLabel: sanitizeText(payload.timeLabel ?? '', LIMITS.TIME_LABEL_MAX),
      tag: sanitizeText(payload.tag ?? '', LIMITS.TAG_MAX),
    };
    setWorkspace((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
    showToast('Item added');

    if (user) {
      void upsertTaskInCloud(user.uid, newTask, workspace.settings).catch(() =>
        showToast('Failed to save item'),
      );
    }
  };

  const handleUpdateTask = (
    taskId: string,
    patch: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => {
    const existing = workspace.tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const title = sanitizeText(patch.title, LIMITS.TASK_TITLE_MAX);
    if (!title) return;

    const updated: TaskItem = {
      ...existing,
      title,
      category:
        patch.category !== undefined
          ? sanitizeText(patch.category, LIMITS.CATEGORY_MAX)
          : existing.category,
      timeLabel:
        patch.timeLabel !== undefined
          ? sanitizeText(patch.timeLabel, LIMITS.TIME_LABEL_MAX)
          : existing.timeLabel,
      tag: patch.tag !== undefined ? sanitizeText(patch.tag, LIMITS.TAG_MAX) : existing.tag,
    };

    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
    }));
    showToast('Changes saved');

    if (user) {
      void upsertTaskInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update item'),
      );
    }
  };

  const handleDeleteTask = (taskId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    showToast('Item removed');

    if (user) {
      void deleteTaskInCloud(user.uid, taskId).catch(() => showToast('Failed to delete item'));
    }
  };

  const handleMoveCarriedToToday = (taskId: string) => {
    const target = workspace.tasks.find((t) => t.id === taskId);
    if (!target) return;
    const moved: TaskItem = {
      ...target,
      domain: 'work_agenda',
      timeLabel: target.timeLabel || 'Carried over',
      done: false,
    };
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? moved : t)),
    }));
    showToast(`Moved "${target.title}" to Agenda`);
    if (user) {
      void upsertTaskInCloud(user.uid, moved, workspace.settings).catch(() =>
        showToast('Failed to move task'),
      );
    }
  };

  // --- Today Vitals Actions ---
  const handleUpdateVitals = (
    patch: Partial<
      Pick<
        UserSettingsData,
        'waterCurrent' | 'waterGoal' | 'stepsCurrent' | 'stepsGoal' | 'sleepHours' | 'sleepQuality' | 'mood'
      >
    >,
  ) => {
    const nextSettings: UserSettingsData = {
      ...workspace.settings,
      ...(patch.waterCurrent !== undefined
        ? { waterCurrent: Math.max(0, Math.min(30, patch.waterCurrent)) }
        : {}),
      ...(patch.waterGoal !== undefined
        ? { waterGoal: Math.max(1, Math.min(30, patch.waterGoal)) }
        : {}),
      ...(patch.stepsCurrent !== undefined
        ? { stepsCurrent: Math.max(0, Math.min(200000, patch.stepsCurrent)) }
        : {}),
      ...(patch.stepsGoal !== undefined
        ? { stepsGoal: Math.max(500, Math.min(200000, patch.stepsGoal)) }
        : {}),
      ...(patch.sleepHours !== undefined
        ? { sleepHours: sanitizeText(patch.sleepHours, 32) || '0h 0m' }
        : {}),
      ...(patch.sleepQuality !== undefined
        ? { sleepQuality: sanitizeText(patch.sleepQuality, 32) || 'Not logged' }
        : {}),
      ...(patch.mood !== undefined ? { mood: sanitizeText(patch.mood, 64) || 'Not set' } : {}),
    };

    setWorkspace((prev) => ({ ...prev, settings: nextSettings }));

    if (user) {
      void updateVitalsInCloud(user.uid, patch, nextSettings).catch(() =>
        showToast('Failed to update vitals'),
      );
    }
  };

  // --- Calendar Actions ---
  const handleAddEvent = (dateKey: string, title: string, colorKey: EventColorKey) => {
    const cleanTitle = sanitizeText(title, LIMITS.EVENT_TITLE_MAX);
    if (!cleanTitle) return;
    const ev = {
      id: generateSafeId('ev'),
      dateKey,
      title: cleanTitle,
      colorKey,
    };
    setWorkspace((prev) => ({ ...prev, events: [...prev.events, ev] }));
    showToast('Event added');
    if (user) {
      void upsertEventInCloud(user.uid, ev, workspace.settings).catch(() =>
        showToast('Failed to save event'),
      );
    }
  };

  const handleUpdateEvent = (
    eventId: string,
    dateKey: string,
    title: string,
    colorKey: EventColorKey,
  ) => {
    const cleanTitle = sanitizeText(title, LIMITS.EVENT_TITLE_MAX);
    if (!cleanTitle) return;
    const updated = { id: eventId, dateKey, title: cleanTitle, colorKey };
    setWorkspace((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? updated : e)),
    }));
    showToast('Event updated');
    if (user) {
      void upsertEventInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update event'),
      );
    }
  };

  const handleDeleteEvent = (eventId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
    }));
    showToast('Event removed');
    if (user) {
      void deleteEventInCloud(user.uid, eventId).catch(() => showToast('Failed to remove event'));
    }
  };

  const handleAddHighlight = (title: string, dateLabel: string) => {
    handleAddSectionItem('cal_highlight', { title, timeLabel: dateLabel });
  };

  const handleUpdateHighlight = (taskId: string, title: string, dateLabel: string) => {
    handleUpdateTask(taskId, { title, timeLabel: dateLabel });
  };

  // --- Groceries & Meals Actions ---
  const handleCreateGroceryList = (name: string): string => {
    const cleanName = sanitizeText(name, LIMITS.LIST_NAME_MAX) || 'Shopping List';
    const newList = {
      id: generateSafeId('list'),
      name: cleanName,
      items: [],
    };
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: [...prev.groceryLists, newList],
    }));
    showToast(`Created "${cleanName}"`);
    if (user) {
      void upsertGroceryListInCloud(user.uid, newList, workspace.settings).catch(() =>
        showToast('Failed to create list'),
      );
    }
    return newList.id;
  };

  const handleRenameGroceryList = (listId: string, name: string) => {
    const target = workspace.groceryLists.find((l) => l.id === listId);
    if (!target) return;
    const cleanName = sanitizeText(name, LIMITS.LIST_NAME_MAX);
    if (!cleanName) return;
    const updated = { ...target, name: cleanName };
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) => (l.id === listId ? updated : l)),
    }));
    showToast('List renamed');
    if (user) {
      void upsertGroceryListInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to rename list'),
      );
    }
  };

  const handleDeleteGroceryList = (listId: string) => {
    const target = workspace.groceryLists.find((l) => l.id === listId);
    if (!target) return;
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.filter((l) => l.id !== listId),
    }));
    showToast('List deleted');
    if (user) {
      void deleteGroceryListInCloud(user.uid, target).catch(() =>
        showToast('Failed to delete list'),
      );
    }
  };

  const handleAddGroceryItem = (listId: string, name: string, qty: number) => {
    const targetList = workspace.groceryLists.find((l) => l.id === listId);
    if (!targetList) return;
    const cleanName = sanitizeText(name, LIMITS.ITEM_NAME_MAX);
    if (!cleanName) return;
    const newItem = {
      id: generateSafeId('gi'),
      listId,
      name: cleanName,
      qty: Math.max(1, Math.min(999, qty)),
      checked: false,
    };
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) =>
        l.id === listId ? { ...l, items: [newItem, ...l.items] } : l,
      ),
    }));
    if (user) {
      void upsertGroceryItemInCloud(user.uid, targetList, newItem, workspace.settings).catch(() =>
        showToast('Failed to save item'),
      );
    }
  };

  const handleUpdateGroceryItem = (listId: string, itemId: string, name: string, qty: number) => {
    const targetList = workspace.groceryLists.find((l) => l.id === listId);
    const targetItem = targetList?.items.find((i) => i.id === itemId);
    if (!targetList || !targetItem) return;
    const cleanName = sanitizeText(name, LIMITS.ITEM_NAME_MAX);
    if (!cleanName) return;
    const updatedItem = {
      ...targetItem,
      name: cleanName,
      qty: Math.max(1, Math.min(999, qty)),
    };
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) =>
        l.id === listId
          ? { ...l, items: l.items.map((i) => (i.id === itemId ? updatedItem : i)) }
          : l,
      ),
    }));
    showToast('Item updated');
    if (user) {
      void upsertGroceryItemInCloud(user.uid, targetList, updatedItem, workspace.settings).catch(
        () => showToast('Failed to update item'),
      );
    }
  };

  const handleDeleteGroceryItem = (listId: string, itemId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) =>
        l.id === listId ? { ...l, items: l.items.filter((i) => i.id !== itemId) } : l,
      ),
    }));
    showToast('Item removed');
    if (user) {
      void deleteGroceryItemInCloud(user.uid, listId, itemId).catch(() =>
        showToast('Failed to remove item'),
      );
    }
  };

  const handleToggleGroceryItem = (listId: string, itemId: string) => {
    const targetList = workspace.groceryLists.find((l) => l.id === listId);
    const targetItem = targetList?.items.find((i) => i.id === itemId);
    if (!targetList || !targetItem) return;
    const updatedItem = { ...targetItem, checked: !targetItem.checked };

    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) =>
        l.id === listId
          ? { ...l, items: l.items.map((i) => (i.id === itemId ? updatedItem : i)) }
          : l,
      ),
    }));

    if (user) {
      void upsertGroceryItemInCloud(user.uid, targetList, updatedItem, workspace.settings).catch(
        () => showToast('Failed to update item'),
      );
    }
  };

  const handleClearCheckedGroceries = (listId: string) => {
    const targetList = workspace.groceryLists.find((l) => l.id === listId);
    if (!targetList) return;
    const checkedIds = targetList.items.filter((i) => i.checked).map((i) => i.id);
    if (checkedIds.length === 0) return;

    setWorkspace((prev) => ({
      ...prev,
      groceryLists: prev.groceryLists.map((l) =>
        l.id === listId ? { ...l, items: l.items.filter((i) => !i.checked) } : l,
      ),
    }));
    showToast('Cleared checked items');

    if (user) {
      checkedIds.forEach((itemId) => {
        void deleteGroceryItemInCloud(user.uid, listId, itemId).catch(() => undefined);
      });
    }
  };

  const handleUpdateMeal = (dayId: string, slot: 'lunch' | 'dinner', value: string) => {
    const target = workspace.meals.find((m) => m.id === dayId);
    if (!target) return;
    const updatedMeal = {
      ...target,
      [slot]: sanitizeText(value, LIMITS.MEAL_MAX),
    };
    setWorkspace((prev) => ({
      ...prev,
      meals: prev.meals.map((m) => (m.id === dayId ? updatedMeal : m)),
    }));
    if (user) {
      void upsertMealInCloud(user.uid, updatedMeal, workspace.settings).catch(() =>
        showToast('Failed to save meal'),
      );
    }
  };

  const handleClearAllMeals = () => {
    const cleared = workspace.meals.map((m) => ({ ...m, lunch: '', dinner: '' }));
    setWorkspace((prev) => ({ ...prev, meals: cleared }));
    showToast('Cleared weekly meal slots');
    if (user) {
      cleared.forEach((m) => {
        void upsertMealInCloud(user.uid, m, workspace.settings).catch(() => undefined);
      });
    }
  };

  // --- Self-Care Actions ---
  const handleToggleSelfCareDay = (day: string) => {
    const exists = workspace.settings.selfCareDays.includes(day);
    const nextDays = exists
      ? workspace.settings.selfCareDays.filter((d) => d !== day)
      : [...workspace.settings.selfCareDays, day].slice(0, LIMITS.SELFCARE_DAYS_MAX);
    const nextSettings = { ...workspace.settings, selfCareDays: nextDays };
    setWorkspace((prev) => ({ ...prev, settings: nextSettings }));
    if (user) {
      void updateTrackersInCloud(user.uid, { selfCareDays: nextDays }, nextSettings).catch(() =>
        showToast('Failed to save day'),
      );
    }
  };

  // --- Fitness Actions ---
  const handleToggleWorkout = (workoutId: string) => {
    const target = workspace.workouts.find((w) => w.id === workoutId);
    if (!target) return;
    const updated = { ...target, completed: !target.completed };
    setWorkspace((prev) => ({
      ...prev,
      workouts: prev.workouts.map((w) => (w.id === workoutId ? updated : w)),
    }));
    if (user) {
      void upsertWorkoutInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update workout'),
      );
    }
  };

  const handleSaveWorkout = (workout: Omit<WorkoutLogData, 'id'>, existingId?: string) => {
    const cleanTitle = sanitizeText(workout.title, LIMITS.WORKOUT_TITLE_MAX);
    if (!cleanTitle) return;
    const saved: WorkoutLogData = {
      id: existingId ?? generateSafeId('fw'),
      day: sanitizeText(workout.day, 12) || 'Mon',
      title: cleanTitle,
      duration: Math.max(1, Math.min(1440, workout.duration)),
      calories: Math.max(0, Math.min(20000, workout.calories)),
      completed: Boolean(workout.completed),
      notes: sanitizeText(workout.notes ?? '', LIMITS.WORKOUT_NOTES_MAX),
      exercises: workout.exercises ?? [],
    };
    setWorkspace((prev) => ({
      ...prev,
      workouts: existingId
        ? prev.workouts.map((w) => (w.id === existingId ? saved : w))
        : [saved, ...prev.workouts],
    }));
    showToast(existingId ? 'Workout updated' : 'Workout saved');
    if (user) {
      void upsertWorkoutInCloud(user.uid, saved, workspace.settings).catch(() =>
        showToast('Failed to save workout'),
      );
    }
  };

  const handleImportWorkouts = (imported: WorkoutLogData[]) => {
    if (imported.length === 0) return;
    setWorkspace((prev) => ({
      ...prev,
      workouts: [...imported, ...prev.workouts],
    }));
    if (user) {
      imported.forEach((w) => {
        void upsertWorkoutInCloud(user.uid, w, workspace.settings).catch(() => undefined);
      });
    }
  };

  const handleDeleteWorkout = (workoutId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== workoutId),
    }));
    showToast('Workout removed');
    if (user) {
      void deleteWorkoutInCloud(user.uid, workoutId).catch(() =>
        showToast('Failed to delete workout'),
      );
    }
  };

  const handleAddBodyMetric = (dateLabel: string, weightKg: number, note: string) => {
    const created: BodyMetricData = {
      id: generateSafeId('bm'),
      dateLabel: sanitizeText(dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today',
      weightKg: Math.max(20, Math.min(400, weightKg)),
      note: sanitizeText(note, LIMITS.BODY_NOTE_MAX),
    };
    setWorkspace((prev) => ({
      ...prev,
      bodyMetrics: [created, ...prev.bodyMetrics],
    }));
    showToast('Body weight logged');
    if (user) {
      void upsertBodyMetricInCloud(user.uid, created, workspace.settings).catch(() =>
        showToast('Failed to save weight entry'),
      );
    }
  };

  const handleUpdateBodyMetric = (
    metricId: string,
    dateLabel: string,
    weightKg: number,
    note: string,
  ) => {
    const updated: BodyMetricData = {
      id: metricId,
      dateLabel: sanitizeText(dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today',
      weightKg: Math.max(20, Math.min(400, weightKg)),
      note: sanitizeText(note, LIMITS.BODY_NOTE_MAX),
    };
    setWorkspace((prev) => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.map((m) => (m.id === metricId ? updated : m)),
    }));
    showToast('Weight entry updated');
    if (user) {
      void upsertBodyMetricInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update weight entry'),
      );
    }
  };

  const handleDeleteBodyMetric = (metricId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.filter((m) => m.id !== metricId),
    }));
    showToast('Weight entry removed');
    if (user) {
      void deleteBodyMetricInCloud(user.uid, metricId).catch(() =>
        showToast('Failed to delete weight entry'),
      );
    }
  };

  const handleUpdateWeeklyGoal = (goal: number) => {
    const clamped = Math.max(1, Math.min(21, Math.round(goal)));
    const nextSettings = { ...workspace.settings, weeklyWorkoutGoal: clamped };
    setWorkspace((prev) => ({ ...prev, settings: nextSettings }));
    showToast('Weekly goal updated');
    if (user) {
      void updateTrackersInCloud(user.uid, { weeklyWorkoutGoal: clamped }, nextSettings).catch(
        () => showToast('Failed to update goal'),
      );
    }
  };

  const handleToggleTrainingDay = (day: number) => {
    const exists = workspace.settings.trainingDaysDec.includes(day);
    const nextDays = exists
      ? workspace.settings.trainingDaysDec.filter((d) => d !== day)
      : [...workspace.settings.trainingDaysDec, day].slice(0, LIMITS.TRAINING_DAYS_MAX);
    const nextSettings = { ...workspace.settings, trainingDaysDec: nextDays };
    setWorkspace((prev) => ({ ...prev, settings: nextSettings }));
    if (user) {
      void updateTrackersInCloud(user.uid, { trainingDaysDec: nextDays }, nextSettings).catch(
        () => showToast('Failed to update training day'),
      );
    }
  };

  // --- Money Actions ---
  const handleUpdateMonthlyBudget = (budget: number) => {
    const clamped = Math.max(0, Math.min(10000000, budget));
    const nextSettings = { ...workspace.settings, monthlyBudget: clamped };
    setWorkspace((prev) => ({ ...prev, settings: nextSettings }));
    showToast('Monthly budget updated');
    if (user) {
      void updateTrackersInCloud(user.uid, { monthlyBudget: clamped }, nextSettings).catch(() =>
        showToast('Failed to update budget'),
      );
    }
  };

  const handleAddMoneyRecord = (record: Omit<MoneyRecordData, 'id'>) => {
    const prefix = record.kind === 'expense' ? 'ex' : record.kind === 'bill' ? 'bl' : 'in';
    const created: MoneyRecordData = {
      id: generateSafeId(prefix),
      kind: record.kind,
      title: sanitizeText(record.title, LIMITS.MONEY_TITLE_MAX) || 'Entry',
      category: sanitizeText(record.category, LIMITS.MONEY_CAT_MAX) || 'General',
      method: record.method,
      amount: Math.max(0, Math.min(10000000, record.amount)),
      dateLabel: sanitizeText(record.dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today',
      paid: Boolean(record.paid),
    };
    setWorkspace((prev) => ({
      ...prev,
      transactions: [created, ...prev.transactions],
    }));
    showToast(
      record.kind === 'expense'
        ? 'Expense added'
        : record.kind === 'bill'
          ? 'Bill added'
          : 'Income added',
    );
    if (user) {
      void upsertMoneyRecordInCloud(user.uid, created, workspace.settings).catch(() =>
        showToast('Failed to save entry'),
      );
    }
  };

  const handleUpdateMoneyRecord = (txId: string, patch: Omit<MoneyRecordData, 'id' | 'kind'>) => {
    const target = workspace.transactions.find((t) => t.id === txId);
    if (!target) return;
    const updated: MoneyRecordData = {
      ...target,
      title: sanitizeText(patch.title, LIMITS.MONEY_TITLE_MAX) || target.title,
      category: sanitizeText(patch.category, LIMITS.MONEY_CAT_MAX) || target.category,
      method: patch.method,
      amount: Math.max(0, Math.min(10000000, patch.amount)),
      dateLabel: sanitizeText(patch.dateLabel, LIMITS.DATE_LABEL_MAX) || target.dateLabel,
      paid: Boolean(patch.paid),
    };
    setWorkspace((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === txId ? updated : t)),
    }));
    showToast('Entry updated');
    if (user) {
      void upsertMoneyRecordInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update entry'),
      );
    }
  };

  const handleDeleteMoneyRecord = (txId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId),
    }));
    showToast('Entry removed');
    if (user) {
      void deleteMoneyRecordInCloud(user.uid, txId).catch(() =>
        showToast('Failed to delete entry'),
      );
    }
  };

  const handleToggleBillPaid = (txId: string) => {
    const target = workspace.transactions.find((t) => t.id === txId);
    if (!target) return;
    const updated = { ...target, paid: !target.paid };
    setWorkspace((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === txId ? updated : t)),
    }));
    if (user) {
      void upsertMoneyRecordInCloud(user.uid, updated, workspace.settings).catch(() =>
        showToast('Failed to update bill'),
      );
    }
  };

  // --- 75 Hard Actions ---
  const handleUpdateHard75 = (nextHard75: Hard75State, toastMsg?: string) => {
    const cleanHard75 = sanitizeHard75(nextHard75);
    const nextSettings: UserSettingsData = {
      ...workspace.settings,
      hard75: cleanHard75,
    };
    setWorkspace((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
    if (toastMsg) {
      showToast(toastMsg);
    }
    if (user) {
      void updateHard75InCloud(user.uid, cleanHard75, nextSettings).catch(() =>
        showToast('Failed to save 75 Hard progress'),
      );
    }
  };

  // --- Demo Routine / Blank Reset ---
  const handleApplyPreset = async (preset: 'demo' | 'blank') => {
    const previous = workspace;
    const next = cloneWorkspace(
      preset === 'demo' ? DEMO_WORKSPACE_STATE : DEFAULT_WORKSPACE_STATE,
    );
    setWorkspace(next);
    setDemoModalOpen(false);
    showToast(
      preset === 'demo'
        ? 'Loaded full demo routine across all 8 tabs'
        : 'Workspace cleared to blank',
    );
    if (user) {
      setIsSyncingPreset(true);
      try {
        await replaceWorkspaceInCloud(user.uid, previous, next);
      } catch {
        showToast('Could not sync preset to cloud');
      } finally {
        setIsSyncingPreset(false);
      }
    }
  };

  // --- Voice AI Extraction Handler (atomic across all 8 tabs) ---
  const handleApplyVoiceExtraction = (
    extraction: VoiceJournalExtraction,
    selectedKeys: Set<string>,
  ) => {
    let appliedCount = 0;
    let nextSettings = { ...workspace.settings, hard75: { ...workspace.settings.hard75, todayRules: { ...workspace.settings.hard75.todayRules } } };
    const newTasks: TaskItem[] = [];
    const newEvents = [...workspace.events];
    const addedEvents: typeof workspace.events = [];
    const nextLists = workspace.groceryLists.map((l) => ({ ...l, items: [...l.items] }));
    const createdOrTouchedLists: typeof workspace.groceryLists = [];
    const addedGroceryItems: Array<{ list: (typeof nextLists)[number]; item: (typeof nextLists)[number]['items'][number] }> = [];
    const nextMeals = workspace.meals.map((m) => ({ ...m }));
    const updatedMeals: typeof nextMeals = [];
    const addedWorkouts: WorkoutLogData[] = [];
    const addedMetrics: BodyMetricData[] = [];
    const addedMoney: MoneyRecordData[] = [];
    let vitalsChanged = false;
    let hard75Changed = false;

    // 1. Tasks & Journal notes
    extraction.tasks.forEach((t, idx) => {
      if (!selectedKeys.has(`task_${idx}`)) return;
      const title = sanitizeText(t.title, LIMITS.TASK_TITLE_MAX);
      if (!title) return;
      newTasks.push({
        id: generateSafeId('tk'),
        domain: t.domain,
        title,
        done: Boolean(t.done),
        category: sanitizeText(t.category ?? '', LIMITS.CATEGORY_MAX),
        timeLabel: sanitizeText(t.timeLabel ?? '', LIMITS.TIME_LABEL_MAX),
        tag: sanitizeText(t.tag ?? '', LIMITS.TAG_MAX),
      });
      appliedCount += 1;
    });

    // 2. Vitals
    if (selectedKeys.has('vitals_0') && extraction.vitals?.hasVitals) {
      const v = extraction.vitals;
      if (v.waterCurrent !== undefined) {
        nextSettings.waterCurrent = Math.max(0, Math.min(30, Math.round(v.waterCurrent)));
        vitalsChanged = true;
      } else if (v.waterDelta) {
        nextSettings.waterCurrent = Math.max(
          0,
          Math.min(30, nextSettings.waterCurrent + Math.round(v.waterDelta)),
        );
        vitalsChanged = true;
      }
      if (v.stepsCurrent !== undefined) {
        nextSettings.stepsCurrent = Math.max(0, Math.min(200000, Math.round(v.stepsCurrent)));
        vitalsChanged = true;
      } else if (v.stepsDelta) {
        nextSettings.stepsCurrent = Math.max(
          0,
          Math.min(200000, nextSettings.stepsCurrent + Math.round(v.stepsDelta)),
        );
        vitalsChanged = true;
      }
      if (v.sleepHours) {
        nextSettings.sleepHours = sanitizeText(v.sleepHours, 32) || nextSettings.sleepHours;
        vitalsChanged = true;
      }
      if (v.sleepQuality) {
        nextSettings.sleepQuality = sanitizeText(v.sleepQuality, 32) || nextSettings.sleepQuality;
        vitalsChanged = true;
      }
      if (v.mood) {
        nextSettings.mood = sanitizeText(v.mood, 64) || nextSettings.mood;
        vitalsChanged = true;
      }
      if (vitalsChanged) appliedCount += 1;
    }

    // 3. Calendar events
    extraction.events.forEach((ev, idx) => {
      if (!selectedKeys.has(`event_${idx}`)) return;
      const cleanTitle = sanitizeText(ev.title, LIMITS.EVENT_TITLE_MAX);
      if (!cleanTitle) return;
      const dateKey = LIMITS.DATE_KEY_PATTERN.test(ev.dateKey)
        ? ev.dateKey
        : `${new Date().getFullYear()}-${new Date().getMonth() + 1}-${new Date().getDate()}`;
      const created = {
        id: generateSafeId('ev'),
        dateKey,
        title: cleanTitle,
        colorKey: ev.colorKey ?? 'sand',
      };
      newEvents.push(created);
      addedEvents.push(created);
      appliedCount += 1;
    });

    // 4. Grocery items
    extraction.groceryItems.forEach((gi, idx) => {
      if (!selectedKeys.has(`grocery_${idx}`)) return;
      const cleanName = sanitizeText(gi.name, LIMITS.ITEM_NAME_MAX);
      if (!cleanName) return;
      const targetListName = sanitizeText(gi.listName ?? '', LIMITS.LIST_NAME_MAX);
      let targetList = targetListName
        ? nextLists.find((l) => l.name.toLowerCase() === targetListName.toLowerCase())
        : nextLists[0];
      if (!targetList) {
        targetList = {
          id: generateSafeId('list'),
          name: targetListName || 'Weekly Groceries',
          items: [],
        };
        nextLists.push(targetList);
        createdOrTouchedLists.push(targetList);
      }
      const newItem = {
        id: generateSafeId('gi'),
        listId: targetList.id,
        name: cleanName,
        qty: Math.max(1, Math.min(999, Math.round(Number(gi.qty) || 1))),
        checked: false,
      };
      targetList.items.unshift(newItem);
      addedGroceryItems.push({ list: targetList, item: newItem });
      appliedCount += 1;
    });

    // 5. Meal plan slots
    extraction.meals.forEach((m, idx) => {
      if (!selectedKeys.has(`meal_${idx}`)) return;
      const target = nextMeals.find((slot) => slot.day === m.day);
      if (!target) return;
      const cleanText = sanitizeText(m.text, LIMITS.MEAL_MAX);
      if (!cleanText) return;
      target[m.slot] = cleanText;
      updatedMeals.push({ ...target });
      appliedCount += 1;
    });

    // 6. Workouts
    extraction.workouts.forEach((w, idx) => {
      if (!selectedKeys.has(`workout_${idx}`)) return;
      const cleanTitle = sanitizeText(w.title, LIMITS.WORKOUT_TITLE_MAX);
      if (!cleanTitle) return;
      addedWorkouts.push({
        id: generateSafeId('fw'),
        day: sanitizeText(w.day, 12) || 'Today',
        title: cleanTitle,
        duration: Math.max(1, Math.min(1440, Math.round(Number(w.duration) || 30))),
        calories: Math.max(0, Math.min(20000, Math.round(Number(w.calories) || 250))),
        completed: Boolean(w.completed),
        notes: sanitizeText(w.notes ?? '', LIMITS.WORKOUT_NOTES_MAX),
        exercises: [],
      });
      appliedCount += 1;
    });

    // 7. Body metrics
    extraction.bodyMetrics.forEach((b, idx) => {
      if (!selectedKeys.has(`bodyMetric_${idx}`)) return;
      addedMetrics.push({
        id: generateSafeId('bm'),
        dateLabel: sanitizeText(b.dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today',
        weightKg: Math.max(20, Math.min(400, Number(b.weightKg) || 70)),
        note: sanitizeText(b.note ?? '', LIMITS.BODY_NOTE_MAX),
      });
      appliedCount += 1;
    });

    // 8. 75 Hard updates
    if (selectedKeys.has('hard75_0') && extraction.hard75?.hasUpdates) {
      const h = extraction.hard75;
      const rules = { ...nextSettings.hard75.todayRules };
      if (h.diet) rules.diet = true;
      if (h.workout1) rules.workout1 = true;
      if (h.workout2Outdoor) rules.workout2Outdoor = true;
      if (h.water) rules.water = true;
      if (h.read10Pages) rules.read10Pages = true;
      if (h.progressPhoto) rules.progressPhoto = true;
      let bottles = nextSettings.hard75.waterBottles;
      if (h.waterBottlesDelta) {
        bottles = Math.max(0, Math.min(8, bottles + Math.round(h.waterBottlesDelta)));
        if (bottles >= 8) rules.water = true;
      } else if (h.water) {
        bottles = 8;
      }
      nextSettings.hard75 = sanitizeHard75({
        ...nextSettings.hard75,
        waterBottles: bottles,
        dietPlan: h.dietPlan ? sanitizeText(h.dietPlan, LIMITS.HARD75_TEXT_MAX) : nextSettings.hard75.dietPlan,
        currentBook: h.currentBook ? sanitizeText(h.currentBook, LIMITS.HARD75_TEXT_MAX) : nextSettings.hard75.currentBook,
        outdoorFocus: h.outdoorFocus ? sanitizeText(h.outdoorFocus, LIMITS.HARD75_TEXT_MAX) : nextSettings.hard75.outdoorFocus,
        todayRules: rules,
      });
      hard75Changed = true;
      appliedCount += 1;
    }

    // 9. Money records
    extraction.moneyRecords.forEach((m, idx) => {
      if (!selectedKeys.has(`money_${idx}`)) return;
      const prefix = m.kind === 'expense' ? 'ex' : m.kind === 'bill' ? 'bl' : 'in';
      addedMoney.push({
        id: generateSafeId(prefix),
        kind: m.kind,
        title: sanitizeText(m.title, LIMITS.MONEY_TITLE_MAX) || 'Entry',
        category: sanitizeText(m.category, LIMITS.MONEY_CAT_MAX) || 'General',
        method: m.method === 'Cash' || m.method === 'Bank' ? m.method : 'Card',
        amount: Math.max(0, Math.min(10000000, Number(m.amount) || 0)),
        dateLabel: sanitizeText(m.dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today',
        paid: Boolean(m.paid),
      });
      appliedCount += 1;
    });

    if (appliedCount === 0) return;

    setWorkspace((prev) => ({
      ...prev,
      settings: nextSettings,
      tasks: [...prev.tasks, ...newTasks],
      events: newEvents,
      groceryLists: nextLists,
      meals: nextMeals,
      workouts: [...addedWorkouts, ...prev.workouts],
      bodyMetrics: [...addedMetrics, ...prev.bodyMetrics],
      transactions: [...addedMoney, ...prev.transactions],
    }));

    showToast(`Added ${appliedCount} voice detail${appliedCount === 1 ? '' : 's'} to Journal notes`);

    if (user) {
      if (vitalsChanged) {
        void updateVitalsInCloud(
          user.uid,
          {
            waterCurrent: nextSettings.waterCurrent,
            stepsCurrent: nextSettings.stepsCurrent,
            sleepHours: nextSettings.sleepHours,
            sleepQuality: nextSettings.sleepQuality,
            mood: nextSettings.mood,
          },
          nextSettings,
        ).catch(() => undefined);
      }
      if (hard75Changed) {
        void updateHard75InCloud(user.uid, nextSettings.hard75, nextSettings).catch(() => undefined);
      }
      newTasks.forEach((t) => void upsertTaskInCloud(user.uid, t, nextSettings).catch(() => undefined));
      addedEvents.forEach((ev) => void upsertEventInCloud(user.uid, ev, nextSettings).catch(() => undefined));
      createdOrTouchedLists.forEach(
        (list) => void upsertGroceryListInCloud(user.uid, list, nextSettings).catch(() => undefined),
      );
      addedGroceryItems.forEach(({ list, item }) =>
        void upsertGroceryItemInCloud(user.uid, list, item, nextSettings).catch(() => undefined),
      );
      updatedMeals.forEach((m) => void upsertMealInCloud(user.uid, m, nextSettings).catch(() => undefined));
      addedWorkouts.forEach((w) => void upsertWorkoutInCloud(user.uid, w, nextSettings).catch(() => undefined));
      addedMetrics.forEach((b) => void upsertBodyMetricInCloud(user.uid, b, nextSettings).catch(() => undefined));
      addedMoney.forEach((tx) => void upsertMoneyRecordInCloud(user.uid, tx, nextSettings).catch(() => undefined));
    }
  };

  const userInitials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AL';

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#1F1F1F]">
      {/* Sticky Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-[#F7F5F2]/90 backdrop-blur-md border-b border-[#EAE6DF]/70">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Minimalist App Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('Today')}
            className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181818] rounded-full pr-1"
          >
            <span className="w-8 h-8 rounded-full bg-[#181818] flex items-center justify-center shadow-[0_2px_10px_rgba(24,24,24,0.06)] group-hover:scale-105 transition-transform">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <ellipse cx="12" cy="17.5" rx="7.5" ry="2.8" fill="#E6C79C" />
                <ellipse cx="12" cy="12" rx="5.5" ry="2.5" fill="#B5C9B6" />
                <ellipse cx="12" cy="7" rx="3.6" ry="2.2" fill="#E89B84" />
              </svg>
            </span>
            <span className="font-display font-semibold text-[15px] tracking-tight text-[#1F1F1F] hidden sm:inline whitespace-nowrap">
              Journal notes
            </span>
          </button>

          {/* Center: 8 Tab Switcher */}
          <nav
            aria-label="Workspace sections"
            className="flex items-center gap-1 bg-white/85 border border-[#EAE6DF] p-1 rounded-full shadow-[0_2px_10px_rgba(24,24,24,0.03)] overflow-x-auto no-scrollbar max-w-full"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181818] ${
                    isActive
                      ? 'bg-[#181818] text-white shadow-sm'
                      : 'text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#EFECE6]/70'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </nav>

          {/* Right: Demo Routine Switcher + Auth Control */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              disabled={isSyncingPreset}
              title="Load demo routine or reset workspace"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8B6A3E]" />
              <span className="hidden xl:inline">Demo</span>
            </button>

            {authReady && !user && (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}
            {authReady && user && (
              <div className="flex items-center gap-2">
                <span
                  title={user.displayName || user.email || 'Signed in'}
                  className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#D8C3A5] to-[#EAE7DC] border border-[#DFD8CC] flex items-center justify-center text-xs font-semibold text-[#1F1F1F]"
                >
                  {userInitials}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="w-8 h-8 rounded-full bg-white border border-[#EAE6DF] flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-28">
        <div key={activeTab} className="tab-enter">
          {activeTab === 'Today' && (
            <TodayView
              settings={workspace.settings}
              tasks={workspace.tasks}
              onToggleTask={handleToggleTask}
              onAddSectionItem={handleAddSectionItem}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onUpdateVitals={handleUpdateVitals}
            />
          )}
          {activeTab === 'Work' && (
            <WorkView
              tasks={workspace.tasks}
              onAddSectionItem={handleAddSectionItem}
              onUpdateTask={handleUpdateTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onMoveCarriedToToday={handleMoveCarriedToToday}
            />
          )}
          {activeTab === 'Calendar' && (
            <CalendarView
              events={workspace.events}
              highlights={workspace.tasks.filter((t) => t.domain === 'cal_highlight')}
              onAddEvent={handleAddEvent}
              onUpdateEvent={handleUpdateEvent}
              onDeleteEvent={handleDeleteEvent}
              onAddHighlight={handleAddHighlight}
              onUpdateHighlight={handleUpdateHighlight}
              onDeleteHighlight={handleDeleteTask}
            />
          )}
          {activeTab === 'Groceries' && (
            <GroceriesView
              lists={workspace.groceryLists}
              meals={workspace.meals}
              onCreateList={handleCreateGroceryList}
              onRenameList={handleRenameGroceryList}
              onDeleteList={handleDeleteGroceryList}
              onAddItem={handleAddGroceryItem}
              onUpdateItem={handleUpdateGroceryItem}
              onDeleteItem={handleDeleteGroceryItem}
              onToggleItem={handleToggleGroceryItem}
              onClearChecked={handleClearCheckedGroceries}
              onUpdateMeal={handleUpdateMeal}
              onClearAllMeals={handleClearAllMeals}
              onNotify={showToast}
            />
          )}
          {activeTab === 'Self-care' && (
            <SelfCareView
              tasks={workspace.tasks}
              completedDays={workspace.settings.selfCareDays}
              onToggleStep={handleToggleTask}
              onAddSectionItem={handleAddSectionItem}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onToggleWeekDay={handleToggleSelfCareDay}
            />
          )}
          {activeTab === 'Fitness' && (
            <FitnessView
              settings={workspace.settings}
              workouts={workspace.workouts}
              bodyMetrics={workspace.bodyMetrics}
              onToggleWorkout={handleToggleWorkout}
              onSaveWorkout={handleSaveWorkout}
              onImportWorkouts={handleImportWorkouts}
              onDeleteWorkout={handleDeleteWorkout}
              onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
              onToggleTrainingDay={handleToggleTrainingDay}
              onAddBodyMetric={handleAddBodyMetric}
              onUpdateBodyMetric={handleUpdateBodyMetric}
              onDeleteBodyMetric={handleDeleteBodyMetric}
              onUpdateVitals={handleUpdateVitals}
              onNotify={showToast}
            />
          )}
          {activeTab === '75 Hard' && (
            <Hard75View
              hard75={workspace.settings.hard75}
              notes={workspace.tasks.filter((t) => t.domain === 'hard75_note')}
              onUpdateHard75={handleUpdateHard75}
              onToggleTask={handleToggleTask}
              onAddSectionItem={handleAddSectionItem}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          )}
          {activeTab === 'Money' && (
            <MoneyView
              settings={workspace.settings}
              transactions={workspace.transactions}
              onUpdateMonthlyBudget={handleUpdateMonthlyBudget}
              onAddMoneyRecord={handleAddMoneyRecord}
              onUpdateMoneyRecord={handleUpdateMoneyRecord}
              onDeleteMoneyRecord={handleDeleteMoneyRecord}
              onToggleBillPaid={handleToggleBillPaid}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {/* Demo Routine / Clear Workspace Modal */}
      <Modal
        open={demoModalOpen}
        title="Workspace Routine Preset"
        subtitle="Load a full sample routine across all 8 tabs or start from a clean slate."
        onClose={() => setDemoModalOpen(false)}
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => void handleApplyPreset('demo')}
            className="w-full text-left p-4 rounded-2xl bg-[#181818] text-white hover:bg-[#2B2B2B] transition-colors flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-white/12 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-[#E6C79C]" />
            </span>
            <div>
              <p className="font-display font-semibold text-sm">Load Full Demo Routine</p>
              <p className="text-xs text-white/75 mt-0.5">
                Populates Today, Work, Calendar, Groceries &amp; Meals, Self-care, OpenGym
                Fitness, 75 Hard (Day 14), and Money with realistic routines.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleApplyPreset('blank')}
            className="w-full text-left p-4 rounded-2xl bg-[#F7F5F2] border border-[#EAE6DF] text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-white border border-[#EAE6DF] flex items-center justify-center shrink-0 mt-0.5">
              <RotateCcw className="w-4 h-4 text-[#7A7670]" />
            </span>
            <div>
              <p className="font-display font-semibold text-sm">Start Blank</p>
              <p className="text-xs text-[#7A7670] mt-0.5">
                Clears all sections so you can build your own routine from scratch.
              </p>
            </div>
          </button>
        </div>
      </Modal>

      {/* Voice AI Mic Modal */}
      <VoiceJournalModal
        open={voiceModalOpen}
        activeTab={activeTab}
        existingListNames={workspace.groceryLists.map((l) => l.name)}
        initialResult={voiceInitialResult}
        initialError={voiceInitialError}
        onClose={() => {
          setVoiceModalOpen(false);
          setVoiceInitialResult(null);
          setVoiceInitialError('');
        }}
        onApplyExtraction={handleApplyVoiceExtraction}
      />

      {/* Bottom-Center Press & Talk Mic Button */}
      {!voiceModalOpen && !demoModalOpen && (
        <CenterPushToTalkMic
          activeTab={activeTab}
          existingListNames={workspace.groceryLists.map((l) => l.name)}
          onResultReady={(res) => {
            setVoiceInitialError('');
            setVoiceInitialResult(res);
            setVoiceModalOpen(true);
          }}
          onQuickTapOpen={(err) => {
            setVoiceInitialResult(null);
            setVoiceInitialError(err ?? '');
            setVoiceModalOpen(true);
          }}
        />
      )}

      {/* Floating Toasts */}
      <div
        aria-live="polite"
        className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex flex-col items-center gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="bg-[#181818] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg tab-enter whitespace-nowrap"
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
