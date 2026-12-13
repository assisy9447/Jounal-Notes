import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { CalendarEventItem, EventColorKey, LIMITS, TaskItem } from '../types/alba';
import { Modal } from './Modal';

interface CalendarViewProps {
  events: CalendarEventItem[];
  highlights: TaskItem[];
  onAddEvent: (dateKey: string, title: string, colorKey: EventColorKey) => void;
  onUpdateEvent: (eventId: string, dateKey: string, title: string, colorKey: EventColorKey) => void;
  onDeleteEvent: (eventId: string) => void;
  onAddHighlight: (title: string, dateLabel: string) => void;
  onUpdateHighlight: (taskId: string, title: string, dateLabel: string) => void;
  onDeleteHighlight: (taskId: string) => void;
}

const COLOR_STYLES: Record<EventColorKey, string> = {
  sand: 'bg-[#EAE4D7] text-[#1F1F1F]',
  sage: 'bg-[#DCE8DF] text-[#1F1F1F]',
  ink: 'bg-[#181818] text-white',
  blush: 'bg-[#F3DFD8] text-[#1F1F1F]',
};

export function CalendarView({
  events,
  highlights,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddHighlight,
  onUpdateHighlight,
  onDeleteHighlight,
}: CalendarViewProps) {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11);
  const [selectedDay, setSelectedDay] = useState(10);

  const [eventModal, setEventModal] = useState<{
    mode: 'add' | 'edit';
    eventId?: string;
    dateKey: string;
    title: string;
    colorKey: EventColorKey;
  } | null>(null);

  const [highlightModal, setHighlightModal] = useState<{
    mode: 'add' | 'edit';
    taskId?: string;
    title: string;
    dateLabel: string;
  } | null>(null);

  const monthName = new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedKey = `${year}-${month + 1}-${selectedDay}`;
  const selectedEvents = events.filter((e) => e.dateKey === selectedKey);

  const selectedLabel = new Date(year, month, selectedDay).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setYear(y);
    setMonth(m);
    setSelectedDay(1);
  };

  const resetToDefaultMonth = () => {
    setYear(2026);
    setMonth(11);
    setSelectedDay(10);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventModal) return;
    const trimmed = eventModal.title.trim();
    if (!trimmed) return;
    if (eventModal.mode === 'add') {
      onAddEvent(eventModal.dateKey, trimmed, eventModal.colorKey);
    } else if (eventModal.eventId) {
      onUpdateEvent(eventModal.eventId, eventModal.dateKey, trimmed, eventModal.colorKey);
    }
    setEventModal(null);
  };

  const handleSaveHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    if (!highlightModal) return;
    const trimmed = highlightModal.title.trim();
    if (!trimmed) return;
    const dateLabel = highlightModal.dateLabel.trim() || 'This month';
    if (highlightModal.mode === 'add') {
      onAddHighlight(trimmed, dateLabel);
    } else if (highlightModal.taskId) {
      onUpdateHighlight(highlightModal.taskId, trimmed, dateLabel);
    }
    setHighlightModal(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-white border border-[#EAE6DF] rounded-full p-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-7 h-7 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-7 h-7 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1F1F]">
            {monthName}
          </h1>
          <button
            type="button"
            onClick={resetToDefaultMonth}
            className="px-3 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
          >
            This month
          </button>
        </div>
        <button
          type="button"
          onClick={() =>
            setEventModal({ mode: 'add', dateKey: selectedKey, title: '', colorKey: 'sand' })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add event
        </button>
      </div>

      {/* 7-Column Calendar Grid */}
      <section className="bg-white border border-[#EAE6DF] rounded-[20px] shadow-[0_4px_20px_rgba(24,24,24,0.035)] overflow-hidden">
        <div className="grid grid-cols-7 border-b border-[#EAE6DF] bg-[#F7F5F2]/60">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="py-3 text-center text-xs font-semibold text-[#7A7670]">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-[#EAE6DF]">
          {cells.map((day, idx) => {
            if (!day) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[88px] sm:min-h-[108px] bg-[#F7F5F2]/30 p-2"
                />
              );
            }
            const key = `${year}-${month + 1}-${day}`;
            const dayEvents = events.filter((e) => e.dateKey === key);
            const isSelected = day === selectedDay;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`min-h-[88px] sm:min-h-[108px] p-2 text-left align-top flex flex-col transition-colors hover:bg-[#F7F5F2]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#181818] ${
                  isSelected ? 'bg-[#F7F5F2]/90' : 'bg-white'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold mb-1.5 tabular-nums ${
                    isSelected ? 'bg-[#181818] text-white' : 'text-[#1F1F1F]'
                  }`}
                >
                  {day}
                </span>
                <div className="space-y-1 w-full">
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded-md truncate ${COLOR_STYLES[ev.colorKey]}`}
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Section: Selected Day Details + Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="font-display font-semibold text-[15px] text-[#1F1F1F]">
              {selectedLabel}
            </h2>
            <button
              type="button"
              onClick={() =>
                setEventModal({ mode: 'add', dateKey: selectedKey, title: '', colorKey: 'sand' })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add event
            </button>
          </div>
          {selectedEvents.length > 0 ? (
            <div className="space-y-2">
              {selectedEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F7F5F2]"
                >
                  <span className="text-xs font-medium text-[#1F1F1F] truncate">{ev.title}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setEventModal({
                          mode: 'edit',
                          eventId: ev.id,
                          dateKey: ev.dateKey,
                          title: ev.title,
                          colorKey: ev.colorKey,
                        })
                      }
                      aria-label={`Edit ${ev.title}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev.id)}
                      aria-label={`Delete ${ev.title}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7A7670] leading-relaxed py-2">
              No events scheduled for this date. Click + Add event to plan something.
            </p>
          )}
        </section>

        <section className="bg-white border border-[#EAE6DF] rounded-[16px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-semibold text-[15px] text-[#1F1F1F]">
              This month's highlights
            </h2>
            <button
              type="button"
              onClick={() =>
                setHighlightModal({ mode: 'add', title: '', dateLabel: '' })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F2] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
          {highlights.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-2">
              No monthly highlights yet. Click + Add to note important milestones.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/70">
              {highlights.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-[#1F1F1F] block truncate">{h.title}</span>
                    <span className="text-[#7A7670] font-mono tabular-nums">{h.timeLabel}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightModal({
                          mode: 'edit',
                          taskId: h.id,
                          title: h.title,
                          dateLabel: h.timeLabel,
                        })
                      }
                      aria-label={`Edit ${h.title}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2]"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHighlight(h.id)}
                      aria-label={`Delete ${h.title}`}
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

      {/* Add / Edit Event Modal */}
      <Modal
        open={Boolean(eventModal)}
        title={eventModal?.mode === 'edit' ? 'Edit event' : 'New event'}
        subtitle={`${selectedLabel}, ${year}`}
        onClose={() => setEventModal(null)}
      >
        {eventModal && (
          <form onSubmit={handleSaveEvent} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1.5">
                Event title
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.EVENT_TITLE_MAX}
                value={eventModal.title}
                onChange={(e) => setEventModal({ ...eventModal, title: e.target.value })}
                placeholder="e.g., Coffee with Alex 11:00a"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>

            <div>
              <span className="text-xs font-medium text-[#7A7670] block mb-1.5">Tag color</span>
              <div className="flex items-center gap-2">
                {(['sand', 'sage', 'blush', 'ink'] as EventColorKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEventModal({ ...eventModal, colorKey: key })}
                    className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-all ${COLOR_STYLES[key]} ${
                      eventModal.colorKey === key
                        ? 'ring-2 ring-[#181818] ring-offset-2'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEventModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                Save event
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / Edit Highlight Modal */}
      <Modal
        open={Boolean(highlightModal)}
        title={highlightModal?.mode === 'edit' ? 'Edit highlight' : 'Add monthly highlight'}
        onClose={() => setHighlightModal(null)}
      >
        {highlightModal && (
          <form onSubmit={handleSaveHighlight} className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Title</label>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.TASK_TITLE_MAX}
                value={highlightModal.title}
                onChange={(e) => setHighlightModal({ ...highlightModal, title: e.target.value })}
                placeholder="e.g., Flight to NYC"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Date</label>
              <input
                type="text"
                required
                maxLength={LIMITS.TIME_LABEL_MAX}
                value={highlightModal.dateLabel}
                onChange={(e) =>
                  setHighlightModal({ ...highlightModal, dateLabel: e.target.value })
                }
                placeholder="e.g., Dec 18"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setHighlightModal(null)}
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
