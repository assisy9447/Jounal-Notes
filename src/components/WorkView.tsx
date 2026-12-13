import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { LIMITS, TaskDomain, TaskItem } from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';

interface WorkViewProps {
  tasks: TaskItem[];
  onAddSectionItem: (
    domain: TaskDomain,
    payload: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onUpdateTask: (
    taskId: string,
    patch: { title: string; category?: string; timeLabel?: string; tag?: string },
  ) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onMoveCarriedToToday: (taskId: string) => void;
}

const CATEGORIES = ['Work', 'Personal', 'Urgent'] as const;

type WorkModalState =
  | {
      domain: 'work_agenda' | 'work_carried' | 'work_upcoming';
      mode: 'add' | 'edit';
      taskId?: string;
      title: string;
      category: string;
      timeLabel: string;
    }
  | null;

export function WorkView({
  tasks,
  onAddSectionItem,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onMoveCarriedToToday,
}: WorkViewProps) {
  const [dayOffset, setDayOffset] = useState(0);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Work');
  const [showAllCarried, setShowAllCarried] = useState(false);
  const [modal, setModal] = useState<WorkModalState>(null);

  const agenda = tasks.filter((t) => t.domain === 'work_agenda');
  const carriedOver = tasks.filter((t) => t.domain === 'work_carried');
  const upcoming = tasks.filter((t) => t.domain === 'work_upcoming');
  const visibleCarried = showAllCarried ? carriedOver : carriedOver.slice(0, 3);

  const baseDate = new Date(2026, 11, 7 + dayOffset);
  const dateStr = baseDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const handleSubmitAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onAddSectionItem('work_agenda', {
      title: trimmed,
      category: newCategory,
      timeLabel: newTime.trim() || 'Scheduled',
      tag: newCategory === 'Urgent' ? 'High' : 'Medium',
    });
    setNewTitle('');
    setNewTime('');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const trimmed = modal.title.trim();
    if (!trimmed) return;
    const payload = {
      title: trimmed,
      category: modal.category || 'Work',
      timeLabel: modal.timeLabel.trim() || 'Scheduled',
      tag: modal.category || 'Work',
    };
    if (modal.mode === 'add') {
      onAddSectionItem(modal.domain, payload);
    } else if (modal.taskId) {
      onUpdateTask(modal.taskId, payload);
    }
    setModal(null);
  };

  const categoryTextColor = (cat: string) => {
    if (cat === 'Urgent') return 'text-[#9E3B24]';
    if (cat === 'Personal') return 'text-[#285935]';
    return 'text-[#7A7670]';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-white border border-[#EAE6DF] rounded-full p-1">
            <button
              type="button"
              onClick={() => setDayOffset((d) => d - 1)}
              aria-label="Previous day"
              className="w-7 h-7 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#1F1F1F] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDayOffset((d) => d + 1)}
              aria-label="Next day"
              className="w-7 h-7 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#1F1F1F] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1F1F]">
            {dateStr}
          </h1>
          {dayOffset === 0 ? (
            <span className="text-xs font-semibold text-[#1F1F1F]">Today</span>
          ) : (
            <button
              type="button"
              onClick={() => setDayOffset(0)}
              className="px-3 py-1 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
            >
              Back to Today
            </button>
          )}
        </div>
        <div className="text-xs text-[#7A7670] tabular-nums">
          {agenda.filter((t) => t.done).length} of {agenda.length} completed
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Today's Agenda */}
        <section className="lg:col-span-7 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
          <h2 className="font-display font-semibold text-lg text-[#1F1F1F] mb-4">
            Today's agenda
          </h2>

          <form onSubmit={handleSubmitAgenda} className="bg-[#F7F5F2] rounded-[16px] p-3.5 mb-5">
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="text"
                value={newTitle}
                maxLength={LIMITS.TASK_TITLE_MAX}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Plan a task..."
                className="flex-1 bg-transparent text-sm text-[#1F1F1F] placeholder-[#7A7670] focus:outline-none"
              />
              <input
                type="text"
                value={newTime}
                maxLength={LIMITS.TIME_LABEL_MAX}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="Time (e.g. 10:00 AM)"
                className="sm:w-36 bg-white/80 rounded-lg px-2.5 py-1 text-xs text-[#1F1F1F] placeholder-[#7A7670] focus:outline-none border border-[#EAE6DF]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#EAE6DF]">
              <div className="flex items-center gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      newCategory === cat
                        ? 'bg-[#181818] text-white'
                        : 'bg-white text-[#7A7670] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                Add task
              </button>
            </div>
          </form>

          {agenda.length === 0 ? (
            <p className="text-sm text-[#7A7670] py-8 text-center">
              Your agenda is empty. Add your first task above to start planning.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/80">
              {agenda.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1 group"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <CheckCircle checked={task.done} size="md" />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          task.done ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#7A7670] mt-0.5">
                        <span className="tabular-nums">{task.timeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${categoryTextColor(task.category)}`}>
                          {task.category}
                        </span>
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setModal({
                          domain: 'work_agenda',
                          mode: 'edit',
                          taskId: task.id,
                          title: task.title,
                          category: task.category || 'Work',
                          timeLabel: task.timeLabel,
                        })
                      }
                      aria-label={`Edit ${task.title}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Carried Over + Next 7 Days */}
        <div className="lg:col-span-5 space-y-6">
          {/* Carried Over */}
          <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                Carried over
              </h2>
              <div className="flex items-center gap-2">
                {carriedOver.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCarried((prev) => !prev)}
                    className="text-xs font-medium text-[#7A7670] hover:text-[#1F1F1F] whitespace-nowrap shrink-0"
                  >
                    {showAllCarried ? 'Show less' : `All (${carriedOver.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      domain: 'work_carried',
                      mode: 'add',
                      title: '',
                      category: 'Work',
                      timeLabel: '',
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
            </div>
            {carriedOver.length === 0 ? (
              <p className="text-xs text-[#7A7670] py-2">
                No carried-over tasks. Click + Add to track unfinished items.
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleCarried.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F7F5F2]/85"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(item.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 group"
                    >
                      <CheckCircle checked={item.done} />
                      <div className="min-w-0">
                        <span
                          className={`text-[13px] font-medium block truncate ${
                            item.done ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-[11px] text-[#7A7670]">{item.timeLabel}</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveCarriedToToday(item.id)}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-[#EAE6DF] text-[#1F1F1F] hover:bg-[#181818] hover:text-white hover:border-[#181818] transition-colors whitespace-nowrap"
                      >
                        + Today
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            domain: 'work_carried',
                            mode: 'edit',
                            taskId: item.id,
                            title: item.title,
                            category: item.category || 'Work',
                            timeLabel: item.timeLabel,
                          })
                        }
                        aria-label={`Edit ${item.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Next 7 Days */}
          <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
                Next 7 days
              </h2>
              <button
                type="button"
                onClick={() =>
                  setModal({
                    domain: 'work_upcoming',
                    mode: 'add',
                    title: '',
                    category: 'Work',
                    timeLabel: '',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
            {upcoming.length === 0 ? (
              <p className="text-xs text-[#7A7670] py-2">
                No upcoming tasks planned for the next 7 days.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE6DF]/70">
                {upcoming.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[#1F1F1F] truncate">{n.title}</p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#7A7670] mt-0.5">
                        <span>{n.timeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className={categoryTextColor(n.category)}>{n.category}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            domain: 'work_upcoming',
                            mode: 'edit',
                            taskId: n.id,
                            title: n.title,
                            category: n.category || 'Work',
                            timeLabel: n.timeLabel,
                          })
                        }
                        aria-label={`Edit ${n.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(n.id)}
                        aria-label={`Delete ${n.title}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Add / Edit Work Item Modal */}
      <Modal
        open={Boolean(modal)}
        title={
          modal
            ? `${modal.mode === 'add' ? 'Add' : 'Edit'} ${
                modal.domain === 'work_agenda'
                  ? 'agenda task'
                  : modal.domain === 'work_carried'
                    ? 'carried-over task'
                    : 'upcoming task'
              }`
            : ''
        }
        onClose={() => setModal(null)}
      >
        {modal && (
          <form onSubmit={handleSaveModal} className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Task title</label>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.TASK_TITLE_MAX}
                value={modal.title}
                onChange={(e) => setModal({ ...modal, title: e.target.value })}
                placeholder="e.g., Review roadmap"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#7A7670] block mb-1">
                  {modal.domain === 'work_agenda' ? 'Time' : 'Day / Date'}
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.TIME_LABEL_MAX}
                  value={modal.timeLabel}
                  onChange={(e) => setModal({ ...modal, timeLabel: e.target.value })}
                  placeholder={modal.domain === 'work_agenda' ? '10:30 AM' : 'Tue, Dec 8'}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#7A7670] block mb-1">Category</label>
                <select
                  value={modal.category}
                  onChange={(e) => setModal({ ...modal, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
