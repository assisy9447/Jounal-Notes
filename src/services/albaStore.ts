import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { DEFAULT_HARD75_STATE } from '../data/defaultState';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AlbaWorkspaceState,
  BodyMetricData,
  CalendarEventItem,
  GroceryItemData,
  GroceryListData,
  Hard75State,
  LIMITS,
  MealDay,
  MealSlotData,
  MoneyRecordData,
  sanitizeText,
  TaskItem,
  UserSettingsData,
  WorkoutExerciseEntry,
  WorkoutLogData,
} from '../types/alba';

const MEAL_ORDER: MealDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function sanitizeHard75(raw?: Partial<Hard75State> | null): Hard75State {
  const base = DEFAULT_HARD75_STATE;
  const r = raw ?? {};
  const rules = r.todayRules ?? base.todayRules;
  const uniqueDays = Array.isArray(r.completedDays)
    ? Array.from(
        new Set(
          r.completedDays
            .map((d) => Math.round(Number(d)))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 75),
        ),
      )
        .sort((a, b) => a - b)
        .slice(0, LIMITS.HARD75_DAYS_MAX)
    : [];

  return {
    active: r.active !== undefined ? Boolean(r.active) : base.active,
    currentDay: Math.max(1, Math.min(75, Math.round(Number(r.currentDay ?? base.currentDay) || 1))),
    startDate:
      sanitizeText(String(r.startDate ?? base.startDate), LIMITS.HARD75_START_DATE_MAX) ||
      base.startDate,
    dietPlan: sanitizeText(String(r.dietPlan ?? base.dietPlan), LIMITS.HARD75_TEXT_MAX),
    currentBook: sanitizeText(String(r.currentBook ?? base.currentBook), LIMITS.HARD75_TEXT_MAX),
    outdoorFocus: sanitizeText(String(r.outdoorFocus ?? base.outdoorFocus), LIMITS.HARD75_TEXT_MAX),
    waterBottles: Math.max(0, Math.min(8, Math.round(Number(r.waterBottles ?? 0) || 0))),
    bestStreak: Math.max(0, Math.min(75, Math.round(Number(r.bestStreak ?? 0) || 0))),
    attempts: Math.max(1, Math.min(99, Math.round(Number(r.attempts ?? 1) || 1))),
    completedDays: uniqueDays,
    todayRules: {
      diet: Boolean(rules.diet),
      workout1: Boolean(rules.workout1),
      workout2Outdoor: Boolean(rules.workout2Outdoor),
      water: Boolean(rules.water),
      read10Pages: Boolean(rules.read10Pages),
      progressPhoto: Boolean(rules.progressPhoto),
    },
  };
}

export async function ensureUserSettingsDoc(
  uid: string,
  fallbackSettings: UserSettingsData,
): Promise<boolean> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    await setDoc(ref, {
      ownerId: uid,
      waterCurrent: Math.max(0, Math.min(30, fallbackSettings.waterCurrent)),
      waterGoal: Math.max(1, Math.min(30, fallbackSettings.waterGoal)),
      stepsCurrent: Math.max(0, Math.min(200000, fallbackSettings.stepsCurrent)),
      stepsGoal: Math.max(500, Math.min(200000, fallbackSettings.stepsGoal)),
      sleepHours: sanitizeText(fallbackSettings.sleepHours, 32) || '0h 0m',
      sleepQuality: sanitizeText(fallbackSettings.sleepQuality, 32) || 'Not logged',
      mood: sanitizeText(fallbackSettings.mood, 64) || 'Not set',
      weeklyWorkoutGoal: Math.max(1, Math.min(21, fallbackSettings.weeklyWorkoutGoal)),
      monthlyBudget: Math.max(0, Math.min(10000000, fallbackSettings.monthlyBudget)),
      trainingDaysDec: fallbackSettings.trainingDaysDec
        .filter((d) => Number.isInteger(d) && d >= 1 && d <= 31)
        .slice(0, LIMITS.TRAINING_DAYS_MAX),
      selfCareDays: fallbackSettings.selfCareDays
        .map((d) => sanitizeText(d, 8))
        .slice(0, LIMITS.SELFCARE_DAYS_MAX),
      seeded: Boolean(fallbackSettings.seeded),
      hard75: sanitizeHard75(fallbackSettings.hard75),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function loadUserWorkspace(
  uid: string,
): Promise<{ exists: boolean; workspace: AlbaWorkspaceState | null }> {
  const userPath = `users/${uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      return { exists: false, workspace: null };
    }

    const rawSettings = userSnap.data();
    const settings: UserSettingsData = {
      waterCurrent: Number(rawSettings.waterCurrent ?? 0),
      waterGoal: Number(rawSettings.waterGoal ?? 8),
      stepsCurrent: Number(rawSettings.stepsCurrent ?? 0),
      stepsGoal: Number(rawSettings.stepsGoal ?? 10000),
      sleepHours: String(rawSettings.sleepHours ?? '0h 0m'),
      sleepQuality: String(rawSettings.sleepQuality ?? 'Not logged'),
      mood: String(rawSettings.mood ?? 'Not set'),
      weeklyWorkoutGoal: Number(rawSettings.weeklyWorkoutGoal ?? 5),
      monthlyBudget: Number(rawSettings.monthlyBudget ?? 0),
      trainingDaysDec: Array.isArray(rawSettings.trainingDaysDec)
        ? rawSettings.trainingDaysDec
        : [],
      selfCareDays: Array.isArray(rawSettings.selfCareDays) ? rawSettings.selfCareDays : [],
      seeded: Boolean(rawSettings.seeded),
      hard75: sanitizeHard75(rawSettings.hard75 as Partial<Hard75State> | undefined),
    };

    const [tasksSnap, eventsSnap, listsSnap, mealsSnap, workoutsSnap, bodySnap, txSnap] =
      await Promise.all([
        getDocs(query(collection(db, `users/${uid}/tasks`), where('ownerId', '==', uid), limit(200))),
        getDocs(query(collection(db, `users/${uid}/events`), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, `users/${uid}/groceryLists`), where('ownerId', '==', uid), limit(25))),
        getDocs(query(collection(db, `users/${uid}/meals`), where('ownerId', '==', uid), limit(10))),
        getDocs(query(collection(db, `users/${uid}/workouts`), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, `users/${uid}/bodyMetrics`), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(150))),
      ]);

    const tasks: TaskItem[] = tasksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        domain: data.domain,
        title: data.title,
        done: Boolean(data.done),
        category: data.category ?? '',
        timeLabel: data.timeLabel ?? '',
        tag: data.tag ?? '',
      };
    });

    const events: CalendarEventItem[] = eventsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        dateKey: data.dateKey,
        title: data.title,
        colorKey: data.colorKey ?? 'sand',
      };
    });

    const groceryLists: GroceryListData[] = await Promise.all(
      listsSnap.docs.map(async (listDoc) => {
        const itemsPath = `users/${uid}/groceryLists/${listDoc.id}/items`;
        const itemsSnap = await getDocs(
          query(collection(db, itemsPath), where('ownerId', '==', uid), limit(100)),
        );
        const items: GroceryItemData[] = itemsSnap.docs.map((itemDoc) => {
          const idata = itemDoc.data();
          return {
            id: itemDoc.id,
            listId: listDoc.id,
            name: idata.name,
            qty: Number(idata.qty ?? 1),
            checked: Boolean(idata.checked),
          };
        });
        return {
          id: listDoc.id,
          name: listDoc.data().name,
          items,
        };
      }),
    );

    const mealsMap = new Map<MealDay, MealSlotData>();
    mealsSnap.docs.forEach((d) => {
      const data = d.data();
      mealsMap.set(data.day as MealDay, {
        id: d.id,
        day: data.day as MealDay,
        lunch: data.lunch ?? '',
        dinner: data.dinner ?? '',
      });
    });

    const meals: MealSlotData[] = MEAL_ORDER.map(
      (day) =>
        mealsMap.get(day) ?? {
          id: `meal_${day.toLowerCase()}`,
          day,
          lunch: '',
          dinner: '',
        },
    );

    const workouts: WorkoutLogData[] = workoutsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        day: data.day,
        title: data.title,
        duration: Number(data.duration ?? 30),
        calories: Number(data.calories ?? 200),
        completed: Boolean(data.completed),
        notes: typeof data.notes === 'string' ? data.notes : '',
        exercises: Array.isArray(data.exercises) ? (data.exercises as WorkoutExerciseEntry[]) : [],
      };
    });

    const bodyMetrics: BodyMetricData[] = bodySnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        dateLabel: String(data.dateLabel ?? 'Today'),
        weightKg: Number(data.weightKg ?? 70),
        note: String(data.note ?? ''),
      };
    });

    const transactions: MoneyRecordData[] = txSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        kind: data.kind,
        title: data.title,
        category: data.category ?? 'General',
        method: data.method ?? 'Card',
        amount: Number(data.amount ?? 0),
        dateLabel: data.dateLabel ?? 'Dec 10',
        paid: Boolean(data.paid),
      };
    });

    return {
      exists: true,
      workspace: {
        settings,
        tasks,
        events,
        groceryLists,
        meals,
        workouts,
        bodyMetrics,
        transactions,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function updateVitalsInCloud(
  uid: string,
  patch: Partial<
    Pick<
      UserSettingsData,
      'waterCurrent' | 'waterGoal' | 'stepsCurrent' | 'stepsGoal' | 'sleepHours' | 'sleepQuality' | 'mood'
    >
  >,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.waterCurrent !== undefined)
      sanitized.waterCurrent = Math.max(0, Math.min(30, patch.waterCurrent));
    if (patch.waterGoal !== undefined)
      sanitized.waterGoal = Math.max(1, Math.min(30, patch.waterGoal));
    if (patch.stepsCurrent !== undefined)
      sanitized.stepsCurrent = Math.max(0, Math.min(200000, patch.stepsCurrent));
    if (patch.stepsGoal !== undefined)
      sanitized.stepsGoal = Math.max(500, Math.min(200000, patch.stepsGoal));
    if (patch.sleepHours !== undefined)
      sanitized.sleepHours = sanitizeText(patch.sleepHours, 32) || '0h 0m';
    if (patch.sleepQuality !== undefined)
      sanitized.sleepQuality = sanitizeText(patch.sleepQuality, 32) || 'Not logged';
    if (patch.mood !== undefined) sanitized.mood = sanitizeText(patch.mood, 64) || 'Not set';

    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTrackersInCloud(
  uid: string,
  patch: Partial<
    Pick<UserSettingsData, 'trainingDaysDec' | 'selfCareDays' | 'weeklyWorkoutGoal' | 'monthlyBudget'>
  >,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.trainingDaysDec !== undefined) {
      sanitized.trainingDaysDec = patch.trainingDaysDec
        .filter((d) => Number.isInteger(d) && d >= 1 && d <= 31)
        .slice(0, LIMITS.TRAINING_DAYS_MAX);
    }
    if (patch.selfCareDays !== undefined) {
      sanitized.selfCareDays = patch.selfCareDays
        .map((d) => sanitizeText(d, 8))
        .slice(0, LIMITS.SELFCARE_DAYS_MAX);
    }
    if (patch.weeklyWorkoutGoal !== undefined) {
      sanitized.weeklyWorkoutGoal = Math.max(1, Math.min(21, patch.weeklyWorkoutGoal));
    }
    if (patch.monthlyBudget !== undefined) {
      sanitized.monthlyBudget = Math.max(0, Math.min(10000000, patch.monthlyBudget));
    }

    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateHard75InCloud(
  uid: string,
  hard75: Hard75State,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    await updateDoc(doc(db, 'users', uid), {
      hard75: sanitizeHard75(hard75),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replaceWorkspaceInCloud(
  uid: string,
  previous: AlbaWorkspaceState,
  next: AlbaWorkspaceState,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const existed = await ensureUserSettingsDoc(uid, next.settings);
    if (existed) {
      await updateDoc(doc(db, 'users', uid), {
        waterCurrent: Math.max(0, Math.min(30, next.settings.waterCurrent)),
        waterGoal: Math.max(1, Math.min(30, next.settings.waterGoal)),
        stepsCurrent: Math.max(0, Math.min(200000, next.settings.stepsCurrent)),
        stepsGoal: Math.max(500, Math.min(200000, next.settings.stepsGoal)),
        sleepHours: sanitizeText(next.settings.sleepHours, 32) || '0h 0m',
        sleepQuality: sanitizeText(next.settings.sleepQuality, 32) || 'Not logged',
        mood: sanitizeText(next.settings.mood, 64) || 'Not set',
        weeklyWorkoutGoal: Math.max(1, Math.min(21, next.settings.weeklyWorkoutGoal)),
        monthlyBudget: Math.max(0, Math.min(10000000, next.settings.monthlyBudget)),
        trainingDaysDec: next.settings.trainingDaysDec
          .filter((d) => Number.isInteger(d) && d >= 1 && d <= 31)
          .slice(0, LIMITS.TRAINING_DAYS_MAX),
        selfCareDays: next.settings.selfCareDays
          .map((d) => sanitizeText(d, 8))
          .slice(0, LIMITS.SELFCARE_DAYS_MAX),
        seeded: Boolean(next.settings.seeded),
        hard75: sanitizeHard75(next.settings.hard75),
        updatedAt: serverTimestamp(),
      });
    }

    // Remove previous items that are not in next
    const nextTaskIds = new Set(next.tasks.map((t) => t.id));
    const nextEventIds = new Set(next.events.map((e) => e.id));
    const nextListIds = new Set(next.groceryLists.map((l) => l.id));
    const nextWorkoutIds = new Set(next.workouts.map((w) => w.id));
    const nextBodyIds = new Set(next.bodyMetrics.map((b) => b.id));
    const nextTxIds = new Set(next.transactions.map((t) => t.id));

    await Promise.all([
      ...previous.tasks
        .filter((t) => !nextTaskIds.has(t.id))
        .map((t) => deleteTaskInCloud(uid, t.id).catch(() => undefined)),
      ...previous.events
        .filter((e) => !nextEventIds.has(e.id))
        .map((e) => deleteEventInCloud(uid, e.id).catch(() => undefined)),
      ...previous.groceryLists
        .filter((l) => !nextListIds.has(l.id))
        .map((l) => deleteGroceryListInCloud(uid, l).catch(() => undefined)),
      ...previous.workouts
        .filter((w) => !nextWorkoutIds.has(w.id))
        .map((w) => deleteWorkoutInCloud(uid, w.id).catch(() => undefined)),
      ...previous.bodyMetrics
        .filter((b) => !nextBodyIds.has(b.id))
        .map((b) => deleteBodyMetricInCloud(uid, b.id).catch(() => undefined)),
      ...previous.transactions
        .filter((t) => !nextTxIds.has(t.id))
        .map((t) => deleteMoneyRecordInCloud(uid, t.id).catch(() => undefined)),
    ]);

    // Upsert new workspace items
    await Promise.all([
      ...next.tasks.map((t) => upsertTaskInCloud(uid, t, next.settings).catch(() => undefined)),
      ...next.events.map((e) => upsertEventInCloud(uid, e, next.settings).catch(() => undefined)),
      ...next.meals.map((m) => upsertMealInCloud(uid, m, next.settings).catch(() => undefined)),
      ...next.workouts.map((w) => upsertWorkoutInCloud(uid, w, next.settings).catch(() => undefined)),
      ...next.bodyMetrics.map((b) =>
        upsertBodyMetricInCloud(uid, b, next.settings).catch(() => undefined),
      ),
      ...next.transactions.map((t) =>
        upsertMoneyRecordInCloud(uid, t, next.settings).catch(() => undefined),
      ),
      ...next.groceryLists.map(async (list) => {
        await upsertGroceryListInCloud(uid, list, next.settings).catch(() => undefined);
        await Promise.all(
          list.items.map((item) =>
            upsertGroceryItemInCloud(uid, list, item, next.settings).catch(() => undefined),
          ),
        );
      }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertTaskInCloud(
  uid: string,
  task: TaskItem,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/tasks/${task.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/tasks`, task.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        domain: task.domain,
        title: sanitizeText(task.title, LIMITS.TASK_TITLE_MAX) || 'Item',
        done: Boolean(task.done),
        category: sanitizeText(task.category, LIMITS.CATEGORY_MAX),
        timeLabel: sanitizeText(task.timeLabel, LIMITS.TIME_LABEL_MAX),
        tag: sanitizeText(task.tag, LIMITS.TAG_MAX),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        domain: task.domain,
        title: sanitizeText(task.title, LIMITS.TASK_TITLE_MAX) || 'Item',
        done: Boolean(task.done),
        category: sanitizeText(task.category, LIMITS.CATEGORY_MAX),
        timeLabel: sanitizeText(task.timeLabel, LIMITS.TIME_LABEL_MAX),
        tag: sanitizeText(task.tag, LIMITS.TAG_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTaskInCloud(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/tasks`, taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertEventInCloud(
  uid: string,
  ev: CalendarEventItem,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/events/${ev.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/events`, ev.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        dateKey: ev.dateKey,
        title: sanitizeText(ev.title, LIMITS.EVENT_TITLE_MAX) || 'Event',
        colorKey: ev.colorKey,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateKey: ev.dateKey,
        title: sanitizeText(ev.title, LIMITS.EVENT_TITLE_MAX) || 'Event',
        colorKey: ev.colorKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEventInCloud(uid: string, eventId: string): Promise<void> {
  const path = `users/${uid}/events/${eventId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/events`, eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertGroceryListInCloud(
  uid: string,
  list: GroceryListData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/groceryLists/${list.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/groceryLists`, list.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: sanitizeText(list.name, LIMITS.LIST_NAME_MAX) || 'Shopping List',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        name: sanitizeText(list.name, LIMITS.LIST_NAME_MAX) || 'Shopping List',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGroceryListInCloud(
  uid: string,
  list: GroceryListData,
): Promise<void> {
  const path = `users/${uid}/groceryLists/${list.id}`;
  try {
    await Promise.all(
      list.items.map((item) =>
        deleteDoc(doc(db, `users/${uid}/groceryLists/${list.id}/items`, item.id)).catch(
          () => undefined,
        ),
      ),
    );
    await deleteDoc(doc(db, `users/${uid}/groceryLists`, list.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertGroceryItemInCloud(
  uid: string,
  list: GroceryListData,
  item: GroceryItemData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/groceryLists/${list.id}/items/${item.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const listRef = doc(db, `users/${uid}/groceryLists`, list.id);
    const listSnap = await getDoc(listRef);
    if (!listSnap.exists()) {
      await setDoc(listRef, {
        ownerId: uid,
        name: sanitizeText(list.name, LIMITS.LIST_NAME_MAX) || 'Shopping List',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const itemRef = doc(db, `users/${uid}/groceryLists/${list.id}/items`, item.id);
    const itemSnap = await getDoc(itemRef);
    if (itemSnap.exists()) {
      await updateDoc(itemRef, {
        name: sanitizeText(item.name, LIMITS.ITEM_NAME_MAX) || 'Item',
        qty: Math.max(1, Math.min(999, item.qty)),
        checked: Boolean(item.checked),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(itemRef, {
        ownerId: uid,
        listId: list.id,
        name: sanitizeText(item.name, LIMITS.ITEM_NAME_MAX) || 'Item',
        qty: Math.max(1, Math.min(999, item.qty)),
        checked: Boolean(item.checked),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGroceryItemInCloud(
  uid: string,
  listId: string,
  itemId: string,
): Promise<void> {
  const path = `users/${uid}/groceryLists/${listId}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/groceryLists/${listId}/items`, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMealInCloud(
  uid: string,
  meal: MealSlotData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/meals/${meal.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/meals`, meal.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        lunch: sanitizeText(meal.lunch, LIMITS.MEAL_MAX),
        dinner: sanitizeText(meal.dinner, LIMITS.MEAL_MAX),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        day: meal.day,
        lunch: sanitizeText(meal.lunch, LIMITS.MEAL_MAX),
        dinner: sanitizeText(meal.dinner, LIMITS.MEAL_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sanitizeWorkoutExercises(exercises?: WorkoutExerciseEntry[]): WorkoutExerciseEntry[] {
  if (!Array.isArray(exercises)) return [];
  return exercises.slice(0, LIMITS.WORKOUT_EXERCISES_MAX).map((ex) => ({
    id: sanitizeText(ex.id || 'ex', 64) || 'ex',
    name: sanitizeText(ex.name || 'Exercise', LIMITS.EXERCISE_NAME_MAX) || 'Exercise',
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    sets: Array.isArray(ex.sets)
      ? ex.sets.slice(0, LIMITS.WORKOUT_SETS_MAX).map((s) => ({
          id: sanitizeText(s.id || 'st', 64) || 'st',
          reps: Math.max(1, Math.min(200, Math.round(Number(s.reps) || 1))),
          weight: Math.max(0, Math.min(1000, Number(s.weight) || 0)),
          setType: s.setType === 'warmup' || s.setType === 'drop' ? s.setType : 'working',
          completed: Boolean(s.completed),
        }))
      : [],
  }));
}

export async function upsertWorkoutInCloud(
  uid: string,
  workout: WorkoutLogData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/workouts/${workout.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/workouts`, workout.id);
    const snap = await getDoc(ref);
    const cleanExercises = sanitizeWorkoutExercises(workout.exercises);
    const cleanNotes = sanitizeText(workout.notes ?? '', LIMITS.WORKOUT_NOTES_MAX);
    if (snap.exists()) {
      await updateDoc(ref, {
        day: sanitizeText(workout.day, 12) || 'Sat',
        title: sanitizeText(workout.title, LIMITS.WORKOUT_TITLE_MAX) || 'Workout',
        duration: Math.max(1, Math.min(1440, workout.duration)),
        calories: Math.max(0, Math.min(20000, workout.calories)),
        completed: Boolean(workout.completed),
        notes: cleanNotes,
        exercises: cleanExercises,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        day: sanitizeText(workout.day, 12) || 'Sat',
        title: sanitizeText(workout.title, LIMITS.WORKOUT_TITLE_MAX) || 'Workout',
        duration: Math.max(1, Math.min(1440, workout.duration)),
        calories: Math.max(0, Math.min(20000, workout.calories)),
        completed: Boolean(workout.completed),
        notes: cleanNotes,
        exercises: cleanExercises,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWorkoutInCloud(uid: string, workoutId: string): Promise<void> {
  const path = `users/${uid}/workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/workouts`, workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertBodyMetricInCloud(
  uid: string,
  metric: BodyMetricData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/bodyMetrics/${metric.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/bodyMetrics`, metric.id);
    const snap = await getDoc(ref);
    const cleanDate = sanitizeText(metric.dateLabel, LIMITS.DATE_LABEL_MAX) || 'Today';
    const cleanWeight = Math.max(20, Math.min(400, Number(metric.weightKg) || 70));
    const cleanNote = sanitizeText(metric.note ?? '', LIMITS.BODY_NOTE_MAX);
    if (snap.exists()) {
      await updateDoc(ref, {
        dateLabel: cleanDate,
        weightKg: cleanWeight,
        note: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateLabel: cleanDate,
        weightKg: cleanWeight,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBodyMetricInCloud(uid: string, metricId: string): Promise<void> {
  const path = `users/${uid}/bodyMetrics/${metricId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/bodyMetrics`, metricId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMoneyRecordInCloud(
  uid: string,
  tx: MoneyRecordData,
  fallbackSettings: UserSettingsData,
): Promise<void> {
  const path = `users/${uid}/transactions/${tx.id}`;
  try {
    await ensureUserSettingsDoc(uid, fallbackSettings);
    const ref = doc(db, `users/${uid}/transactions`, tx.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: sanitizeText(tx.title, LIMITS.MONEY_TITLE_MAX) || 'Entry',
        category: sanitizeText(tx.category, LIMITS.MONEY_CAT_MAX),
        method: tx.method,
        amount: Math.max(0, Math.min(10000000, tx.amount)),
        dateLabel: sanitizeText(tx.dateLabel, LIMITS.DATE_LABEL_MAX),
        paid: Boolean(tx.paid),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        kind: tx.kind,
        title: sanitizeText(tx.title, LIMITS.MONEY_TITLE_MAX) || 'Entry',
        category: sanitizeText(tx.category, LIMITS.MONEY_CAT_MAX),
        method: tx.method,
        amount: Math.max(0, Math.min(10000000, tx.amount)),
        dateLabel: sanitizeText(tx.dateLabel, LIMITS.DATE_LABEL_MAX),
        paid: Boolean(tx.paid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMoneyRecordInCloud(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/transactions`, txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
