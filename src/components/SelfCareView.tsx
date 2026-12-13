import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { SELFCARE_WEEK_LABELS } from '../data/defaultState';
import { LIMITS, TaskDomain, TaskItem } from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';

interface SelfCareViewProps {
  tasks: TaskItem[];
  completedDays: string[];
  onToggleStep: (taskId: string) => void;
  onAddSectionItem: (
    domain: TaskDomain,
    payload: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onUpdateTask: (
    taskId: string,
    patch: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleWeekDay: (day: string) => void;
}

type SelfCareModalState =
  | {
      kind: 'step';
      mode: 'add' | 'edit';
      domain: 'sc_morning' | 'sc_night' | 'sc_hair';
      label: string;
      taskId?: string;
      title: string;
      tag: string;
    }
  | {
      kind: 'product';
      mode: 'add' | 'edit';
      taskId?: string;
      title: string;
      category: string;
      status: string;
    }
  | null;

export function SelfCareView({
  tasks,
  completedDays,
  onToggleStep,
  onAddSectionItem,
  onUpdateTask,
  onDeleteTask,
  onToggleWeekDay,
}: SelfCareViewProps) {
  const [subTab, setSubTab] = useState<'Routine' | 'Products'>('Routine');
  const [selectedDayIdx, setSelectedDayIdx] = useState(6);
  const [modal, setModal] = useState<SelfCareModalState>(null);

  const selectedDayLabel = SELFCARE_WEEK_LABELS[selectedDayIdx];
  const dayDates = [
    'Sun, Nov 29',
    'Mon, Nov 30',
    'Tue, Dec 1',
    'Wed, Dec 2',
    'Thu, Dec 3',
    'Fri, Dec 4',
    'Saturday, Dec 5',
  ];

  const morning = tasks.filter((t) => t.domain === 'sc_morning');
  const night = tasks.filter((t) => t.domain === 'sc_night');
  const hair = tasks.filter((t) => t.domain === 'sc_hair');
  const products = tasks.filter((t) => t.domain === 'sc_product');

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const trimmed = modal.title.trim();
    if (!trimmed) return;

    if (modal.kind === 'step') {
      const payload = {
        title: trimmed,
        category: modal.label,
        tag: modal.tag.trim() || 'Daily',
      };
      if (modal.mode === 'add') {
        onAddSectionItem(modal.domain, payload);
      } else if (modal.taskId) {
        onUpdateTask(modal.taskId, payload);
      }
    } else {
      const payload = {
        title: trimmed,
        category: modal.category.trim() || 'Skincare',
        tag: modal.status.trim() || 'New',
      };
      if (modal.mode === 'add') {
        onAddSectionItem('sc_product', payload);
      } else if (modal.taskId) {
        onUpdateTask(modal.taskId, payload);
      }
    }
    setModal(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1 bg-[#F7F5F2] rounded-full p-1">
              <button
                type="button"
                onClick={() => setSelectedDayIdx((i) => (i + 6) % 7)}
                aria-label="Previous day"
                className="w-7 h-7 rounded-full hover:bg-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayIdx((i) => (i + 1) % 7)}
                aria-label="Next day"
                className="w-7 h-7 rounded-full hover:bg-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1F1F]">
              {dayDates[selectedDayIdx]}
            </h1>
            <span className="text-xs font-medium text-[#7A7670]">This week</span>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
            {SELFCARE_WEEK_LABELS.map((day, idx) => {
              const isSelected = day === selectedDayLabel;
              const isDone = completedDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDayIdx(idx);
                    onToggleWeekDay(day);
                  }}
                  className="flex flex-col items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181818] rounded-xl p-1"
                >
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected ? 'text-[#1F1F1F]' : 'text-[#7A7670]'
                    }`}
                  >
                    {day}
                  </span>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all ${
                      isDone
                        ? 'bg-[#181818] border-[#181818] text-white'
                        : 'bg-[#F7F5F2] border-[#EAE6DF] text-[#7A7670]'
                    } ${isSelected ? 'ring-2 ring-[#181818]/25 ring-offset-2' : ''}`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : '·'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-[#EAE6DF] flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex bg-[#F7F5F2] p-1 rounded-full">
            {(['Routine', 'Products'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSubTab(tab)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === tab
                    ? 'bg-[#181818] text-white shadow-sm'
                    : 'text-[#7A7670] hover:text-[#1F1F1F]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#7A7670] tabular-nums">
            {completedDays.length} of 7 days logged this week
          </span>
        </div>
      </section>

      {subTab === 'Routine' ? (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <RoutineColumn
            title="Morning skin"
            items={morning}
            onToggle={onToggleStep}
            onAdd={() =>
              setModal({
                kind: 'step',
                mode: 'add',
                domain: 'sc_morning',
                label: 'Morning skin',
                title: '',
                tag: 'Daily',
              })
            }
            onEdit={(step) =>
              setModal({
                kind: 'step',
                mode: 'edit',
                domain: 'sc_morning',
                label: 'Morning skin',
                taskId: step.id,
                title: step.title,
                tag: step.tag,
              })
            }
            onDelete={onDeleteTask}
          />
          <RoutineColumn
            title="Night skin"
            items={night}
            onToggle={onToggleStep}
            onAdd={() =>
              setModal({
                kind: 'step',
                mode: 'add',
                domain: 'sc_night',
                label: 'Night skin',
                title: '',
                tag: 'Daily',
              })
            }
            onEdit={(step) =>
              setModal({
                kind: 'step',
                mode: 'edit',
                domain: 'sc_night',
                label: 'Night skin',
                taskId: step.id,
                title: step.title,
                tag: step.tag,
              })
            }
            onDelete={onDeleteTask}
          />
          <RoutineColumn
            title="Hair"
            items={hair}
            onToggle={onToggleStep}
            onAdd={() =>
              setModal({
                kind: 'step',
                mode: 'add',
                domain: 'sc_hair',
                label: 'Hair',
                title: '',
                tag: 'Weekly',
              })
            }
            onEdit={(step) =>
              setModal({
                kind: 'step',
                mode: 'edit',
                domain: 'sc_hair',
                label: 'Hair',
                taskId: step.id,
                title: step.title,
                tag: step.tag,
              })
            }
            onDelete={onDeleteTask}
          />
        </section>
      ) : (
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">
                Active skincare & hair shelf
              </h2>
              <p className="text-xs text-[#7A7670] tabular-nums mt-0.5">
                {products.length} products in rotation
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setModal({
                  kind: 'product',
                  mode: 'add',
                  title: '',
                  category: 'Morning Serum',
                  status: 'New',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add product
            </button>
          </div>

          {products.length === 0 ? (
            <p className="text-sm text-[#7A7670] py-8 text-center">
              Your shelf is empty. Click + Add product to track your active skincare and hair care
              items.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[#F7F5F2]/85 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-[#7A7670]">{p.category}</span>
                      <h3 className="font-display font-semibold text-sm text-[#1F1F1F] mt-1">
                        {p.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            kind: 'product',
                            mode: 'edit',
                            taskId: p.id,
                            title: p.title,
                            category: p.category,
                            status: p.tag,
                          })
                        }
                        aria-label={`Edit ${p.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 pt-2.5 border-t border-[#EAE6DF] flex items-center justify-between text-xs">
                    <span className="text-[#7A7670]">Bottle status</span>
                    <span
                      className={`font-semibold ${
                        p.tag.toLowerCase() === 'low' ? 'text-[#9E3B24]' : 'text-[#1F1F1F]'
                      }`}
                    >
                      {p.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={Boolean(modal)}
        title={
          modal?.kind === 'step'
            ? `${modal.mode === 'add' ? 'Add' : 'Edit'} ${modal.label.toLowerCase()} step`
            : `${modal?.mode === 'add' ? 'Add' : 'Edit'} product`
        }
        onClose={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={handleSaveModal} className="space-y-3.5">
            {modal.kind === 'step' ? (
              <>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">Step name</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={LIMITS.TASK_TITLE_MAX}
                    value={modal.title}
                    onChange={(e) => setModal({ ...modal, title: e.target.value })}
                    placeholder="e.g., Gentle Cleanser"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">Frequency</label>
                  <input
                    type="text"
                    maxLength={LIMITS.TAG_MAX}
                    value={modal.tag}
                    onChange={(e) => setModal({ ...modal, tag: e.target.value })}
                    placeholder="e.g., Daily, Tue/Thu/Sat, Weekly"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-xs font-medium text-[#7A7670] block mb-1">
                    Product name
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={LIMITS.TASK_TITLE_MAX}
                    value={modal.title}
                    onChange={(e) => setModal({ ...modal, title: e.target.value })}
                    placeholder="e.g., Vitamin C Serum"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[#7A7670] block mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.CATEGORY_MAX}
                      value={modal.category}
                      onChange={(e) => setModal({ ...modal, category: e.target.value })}
                      placeholder="e.g., Sunscreen"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#7A7670] block mb-1">
                      Bottle status
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.TAG_MAX}
                      value={modal.status}
                      onChange={(e) => setModal({ ...modal, status: e.target.value })}
                      placeholder="e.g., New, 80% full, Low"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                    />
                  </div>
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
    </div>
  );
}

interface RoutineColumnProps {
  title: string;
  items: TaskItem[];
  onToggle: (id: string) => void;
  onAdd: () => void;
  onEdit: (item: TaskItem) => void;
  onDelete: (id: string) => void;
}

function RoutineColumn({ title, items, onToggle, onAdd, onEdit, onDelete }: RoutineColumnProps) {
  const doneCount = items.filter((i) => i.done).length;
  return (
    <div className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="font-display font-semibold text-base text-[#1F1F1F]">{title}</h2>
          <span className="text-xs font-semibold text-[#7A7670] tabular-nums">
            {doneCount}/{items.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
        >
          <Plus className="w-3 h-3" />
          Add
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[#7A7670] py-4">
          No steps yet. Click + Add to build your {title.toLowerCase()} routine.
        </p>
      ) : (
        <div className="divide-y divide-[#EAE6DF]/70">
          {items.map((step) => (
            <div
              key={step.id}
              className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 group"
            >
              <button
                type="button"
                onClick={() => onToggle(step.id)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <CheckCircle checked={step.done} />
                <div className="min-w-0">
                  <span
                    className={`text-[13px] font-medium block truncate ${
                      step.done ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                    }`}
                  >
                    {step.title}
                  </span>
                  {step.tag && <span className="text-[11px] text-[#7A7670]">{step.tag}</span>}
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEdit(step)}
                  aria-label={`Edit ${step.title}`}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(step.id)}
                  aria-label={`Delete ${step.title}`}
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
  );
}
