import React, { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import {
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  OPENGYM_EXERCISE_LIBRARY,
} from '../data/exerciseLibrary';
import {
  EquipmentType,
  generateSafeId,
  LIMITS,
  MuscleGroup,
  SetType,
  WorkoutExerciseEntry,
  WorkoutLogData,
} from '../types/alba';
import { Modal } from './Modal';

interface WorkoutBuilderModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialWorkout?: WorkoutLogData;
  onClose: () => void;
  onSave: (workout: Omit<WorkoutLogData, 'id'>, existingId?: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WorkoutBuilderModal({
  open,
  mode,
  initialWorkout,
  onClose,
  onSave,
}: WorkoutBuilderModalProps) {
  const [day, setDay] = useState(initialWorkout?.day ?? 'Mon');
  const [title, setTitle] = useState(initialWorkout?.title ?? '');
  const [duration, setDuration] = useState(String(initialWorkout?.duration ?? 45));
  const [calories, setCalories] = useState(String(initialWorkout?.calories ?? 300));
  const [notes, setNotes] = useState(initialWorkout?.notes ?? '');
  const [exercises, setExercises] = useState<WorkoutExerciseEntry[]>(
    initialWorkout?.exercises ? structuredClone(initialWorkout.exercises) : [],
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Chest');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Barbell');

  const filteredLibrary = OPENGYM_EXERCISE_LIBRARY.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.muscleGroup.toLowerCase().includes(q) ||
      item.equipment.toLowerCase().includes(q)
    );
  });

  const addExercise = (name: string, muscleGroup: MuscleGroup, equipment: EquipmentType) => {
    if (exercises.length >= LIMITS.WORKOUT_EXERCISES_MAX) return;
    const trimmed = name.trim().slice(0, LIMITS.EXERCISE_NAME_MAX);
    if (!trimmed) return;
    setExercises((prev) => [
      ...prev,
      {
        id: generateSafeId('ex'),
        name: trimmed,
        muscleGroup,
        equipment,
        sets: [
          { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
          { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
          { id: generateSafeId('st'), reps: 10, weight: 20, setType: 'working', completed: false },
        ],
      },
    ]);
    setPickerOpen(false);
    setSearchQuery('');
    setCustomName('');
  };

  const removeExercise = (exId: string) => {
    setExercises((prev) => prev.filter((e) => e.id !== exId));
  };

  const addSet = (exId: string) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.id !== exId || e.sets.length >= LIMITS.WORKOUT_SETS_MAX) return e;
        const last = e.sets[e.sets.length - 1];
        return {
          ...e,
          sets: [
            ...e.sets,
            {
              id: generateSafeId('st'),
              reps: last?.reps ?? 10,
              weight: last?.weight ?? 20,
              setType: 'working',
              completed: false,
            },
          ],
        };
      }),
    );
  };

  const updateSet = (
    exId: string,
    setId: string,
    patch: Partial<{ reps: number; weight: number; setType: SetType }>,
  ) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId
          ? {
              ...e,
              sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
          : e,
      ),
    );
  };

  const removeSet = (exId: string, setId: string) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e,
      ),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const dur = Math.max(1, Math.min(1440, Number(duration) || 30));
    const cal = Math.max(0, Math.min(20000, Number(calories) || 0));
    onSave(
      {
        day,
        title: trimmed,
        duration: dur,
        calories: cal,
        completed: initialWorkout?.completed ?? false,
        notes: notes.trim().slice(0, LIMITS.WORKOUT_NOTES_MAX),
        exercises,
      },
      initialWorkout?.id,
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit OpenGym workout' : 'Create OpenGym workout'}
      subtitle="Plan a routine or log exercises with sets, reps, and weights."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-medium text-[#7A7670] block mb-1">Day</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#7A7670] block mb-1">Workout title</label>
            <input
              type="text"
              required
              autoFocus
              maxLength={LIMITS.WORKOUT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Upper Body Push / Full Body A"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-[#7A7670] block mb-1">
              Duration (mins)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#7A7670] block mb-1">
              Est. Calories
            </label>
            <input
              type="number"
              min={0}
              max={20000}
              required
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
            />
          </div>
        </div>

        {/* Exercises Section */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1F1F1F]">
              Exercises ({exercises.length}/{LIMITS.WORKOUT_EXERCISES_MAX})
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
            >
              <Plus className="w-3 h-3" />
              Add exercise
            </button>
          </div>

          {pickerOpen && (
            <div className="rounded-2xl border border-[#EAE6DF] bg-[#FAF9F6] p-3 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7A7670] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search OpenGym library (e.g., Bench, Squat, Row)..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#EAE6DF] text-xs focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-[#EAE6DF]/70 bg-white rounded-xl border border-[#EAE6DF]">
                {filteredLibrary.slice(0, 12).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addExercise(item.name, item.muscleGroup, item.equipment)}
                    className="w-full px-3 py-2 text-left hover:bg-[#F7F5F2] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-[#1F1F1F] truncate">{item.name}</span>
                    <span className="text-[10px] text-[#7A7670] shrink-0">
                      {item.muscleGroup} · {item.equipment}
                    </span>
                  </button>
                ))}
              </div>
              <div className="pt-2 border-t border-[#EAE6DF] space-y-2">
                <span className="text-[11px] font-medium text-[#7A7670] block">
                  Or add a custom exercise
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Exercise name"
                    maxLength={LIMITS.EXERCISE_NAME_MAX}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE6DF] text-xs focus:outline-none focus:border-[#181818]"
                  />
                  <select
                    value={customMuscle}
                    onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                    className="px-2 py-1.5 rounded-lg bg-white border border-[#EAE6DF] text-xs"
                  >
                    {MUSCLE_GROUPS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={customEquipment}
                    onChange={(e) => setCustomEquipment(e.target.value as EquipmentType)}
                    className="px-2 py-1.5 rounded-lg bg-white border border-[#EAE6DF] text-xs"
                  >
                    {EQUIPMENT_TYPES.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!customName.trim()}
                  onClick={() => addExercise(customName, customMuscle, customEquipment)}
                  className="px-3 py-1 rounded-full bg-[#EFECE6] text-xs font-medium text-[#1F1F1F] hover:bg-[#E4DFD5] disabled:opacity-40"
                >
                  + Add custom
                </button>
              </div>
            </div>
          )}

          {exercises.length === 0 ? (
            <p className="text-xs text-[#7A7670] bg-[#F7F5F2] rounded-xl py-4 text-center">
              No exercises added yet. Add exercises from the OpenGym library or save as a simple workout.
            </p>
          ) : (
            <div className="space-y-3">
              {exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border border-[#EAE6DF] bg-[#FAF9F6] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1F1F1F] truncate">{ex.name}</p>
                      <span className="text-[10px] text-[#7A7670]">
                        {ex.muscleGroup} · {ex.equipment}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExercise(ex.id)}
                      aria-label={`Remove ${ex.name}`}
                      className="p-1 rounded-full text-[#7A7670] hover:text-[#9E3B24]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {ex.sets.map((s, idx) => (
                      <div key={s.id} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                        <span className="col-span-2 text-[11px] font-mono text-[#7A7670]">
                          #{idx + 1}
                        </span>
                        <select
                          value={s.setType}
                          onChange={(e) =>
                            updateSet(ex.id, s.id, { setType: e.target.value as SetType })
                          }
                          className="col-span-3 px-1.5 py-1 rounded-lg bg-white border border-[#EAE6DF] text-[11px]"
                        >
                          <option value="working">Normal</option>
                          <option value="warmup">Warmup</option>
                          <option value="drop">Drop</option>
                        </select>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={1000}
                          value={s.weight}
                          onChange={(e) =>
                            updateSet(ex.id, s.id, { weight: Math.max(0, Number(e.target.value) || 0) })
                          }
                          aria-label="Weight in kg"
                          className="col-span-3 px-2 py-1 rounded-lg bg-white border border-[#EAE6DF] text-xs font-mono tabular-nums"
                        />
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={s.reps}
                          onChange={(e) =>
                            updateSet(ex.id, s.id, { reps: Math.max(1, Number(e.target.value) || 1) })
                          }
                          aria-label="Reps"
                          className="col-span-3 px-2 py-1 rounded-lg bg-white border border-[#EAE6DF] text-xs font-mono tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => removeSet(ex.id, s.id)}
                          aria-label="Remove set"
                          className="col-span-1 text-[#7A7670] hover:text-[#9E3B24] flex justify-center"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-[#7A7670]">Set · Type · kg · Reps</span>
                      <button
                        type="button"
                        onClick={() => addSet(ex.id)}
                        className="text-[11px] font-medium text-[#1F1F1F] hover:underline"
                      >
                        + Add set
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-medium text-[#7A7670] block mb-1">Notes (optional)</label>
          <input
            type="text"
            maxLength={LIMITS.WORKOUT_NOTES_MAX}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Double progression — add 2.5 kg next week"
            className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-xs focus:outline-none focus:border-[#181818]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 sticky bottom-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
          >
            Save workout
          </button>
        </div>
      </form>
    </Modal>
  );
}
