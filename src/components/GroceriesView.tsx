import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { GroceryItemData, GroceryListData, LIMITS, MealSlotData } from '../types/alba';
import { CheckCircle } from './CheckCircle';
import { Modal } from './Modal';

interface GroceriesViewProps {
  lists: GroceryListData[];
  meals: MealSlotData[];
  onCreateList: (name: string) => string;
  onRenameList: (listId: string, name: string) => void;
  onDeleteList: (listId: string) => void;
  onAddItem: (listId: string, name: string, qty: number) => void;
  onUpdateItem: (listId: string, itemId: string, name: string, qty: number) => void;
  onDeleteItem: (listId: string, itemId: string) => void;
  onToggleItem: (listId: string, itemId: string) => void;
  onClearChecked: (listId: string) => void;
  onUpdateMeal: (dayId: string, slot: 'lunch' | 'dinner', value: string) => void;
  onClearAllMeals: () => void;
  onNotify: (msg: string) => void;
}

export function GroceriesView({
  lists,
  meals,
  onCreateList,
  onRenameList,
  onDeleteList,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onToggleItem,
  onClearChecked,
  onUpdateMeal,
  onClearAllMeals,
  onNotify,
}: GroceriesViewProps) {
  const [activeListId, setActiveListId] = useState<string>(lists[0]?.id ?? '');
  const [itemName, setItemName] = useState('');
  const [qty, setQty] = useState(1);

  const [listModal, setListModal] = useState<{
    mode: 'add' | 'edit';
    listId?: string;
    name: string;
  } | null>(null);

  const [editingItem, setEditingItem] = useState<{
    listId: string;
    item: GroceryItemData;
    name: string;
    qty: number;
  } | null>(null);

  const [editingMeal, setEditingMeal] = useState<{
    dayId: string;
    day: string;
    slot: 'lunch' | 'dinner';
    value: string;
  } | null>(null);

  const activeList = lists.find((l) => l.id === activeListId) ?? lists[0];

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList) return;
    const trimmed = itemName.trim();
    if (!trimmed) return;
    onAddItem(activeList.id, trimmed, qty);
    setItemName('');
    setQty(1);
  };

  const handleSaveListModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listModal) return;
    const trimmed = listModal.name.trim();
    if (!trimmed) return;
    if (listModal.mode === 'add') {
      const createdId = onCreateList(trimmed);
      setActiveListId(createdId);
    } else if (listModal.listId) {
      onRenameList(listModal.listId, trimmed);
    }
    setListModal(null);
  };

  const handleSaveEditItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const trimmed = editingItem.name.trim();
    if (!trimmed) return;
    onUpdateItem(
      editingItem.listId,
      editingItem.item.id,
      trimmed,
      Math.max(1, Math.min(999, editingItem.qty)),
    );
    setEditingItem(null);
  };

  const handleSaveMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeal) return;
    onUpdateMeal(editingMeal.dayId, editingMeal.slot, editingMeal.value.trim());
    setEditingMeal(null);
  };

  return (
    <div className="space-y-6">
      {/* Top 2-Column Split: Lists Sidebar + Active List Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lists Sidebar */}
        <section className="lg:col-span-4 bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-[#1F1F1F]">Lists</h2>
            <button
              type="button"
              onClick={() => setListModal({ mode: 'add', name: '' })}
              className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-[#F7F5F2] text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              New list
            </button>
          </div>

          {lists.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-4">
              No shopping lists yet. Click + New list to create one.
            </p>
          ) : (
            <div className="space-y-2">
              {lists.map((list) => {
                const isActive = activeList?.id === list.id;
                const remaining = list.items.filter((i) => !i.checked).length;
                return (
                  <div
                    key={list.id}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl transition-colors ${
                      isActive
                        ? 'bg-[#181818] text-white shadow-sm'
                        : 'bg-[#F7F5F2]/85 text-[#1F1F1F] hover:bg-[#EFECE6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveListId(list.id)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                    >
                      <span className="text-sm font-medium truncate">{list.name}</span>
                      <span
                        className={`text-xs tabular-nums whitespace-nowrap shrink-0 ${
                          isActive ? 'text-white/75' : 'text-[#7A7670]'
                        }`}
                      >
                        {remaining} left
                      </span>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setListModal({ mode: 'edit', listId: list.id, name: list.name })
                        }
                        aria-label={`Rename ${list.name}`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          isActive
                            ? 'text-white/75 hover:text-white hover:bg-white/15'
                            : 'text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteList(list.id)}
                        aria-label={`Delete ${list.name}`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          isActive
                            ? 'text-white/75 hover:text-white hover:bg-white/15'
                            : 'text-[#7A7670] hover:text-[#9E3B24] hover:bg-white'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active List Detail */}
        <section className="lg:col-span-8 bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
          {activeList ? (
            <>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#1F1F1F]">
                    {activeList.name}
                  </h1>
                  <p className="text-xs text-[#7A7670] tabular-nums mt-0.5">
                    {activeList.items.filter((i) => i.checked).length} of {activeList.items.length}{' '}
                    checked off
                  </p>
                </div>
                {activeList.items.some((i) => i.checked) && (
                  <button
                    type="button"
                    onClick={() => onClearChecked(activeList.id)}
                    className="text-xs font-medium text-[#7A7670] hover:text-[#1F1F1F] hover:underline whitespace-nowrap shrink-0"
                  >
                    Clear checked
                  </button>
                )}
              </div>

              {/* Add Item Bar */}
              <form
                onSubmit={handleAddItem}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-[#F7F5F2] rounded-2xl p-2 mb-5"
              >
                <input
                  type="text"
                  value={itemName}
                  maxLength={LIMITS.ITEM_NAME_MAX}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="What's on the list?"
                  className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[#1F1F1F] placeholder-[#7A7670] focus:outline-none min-w-[160px]"
                />
                <div className="flex items-center gap-2 bg-white border border-[#EAE6DF] rounded-full px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="text-[#7A7670] hover:text-[#1F1F1F] p-0.5"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-semibold w-5 text-center tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(99, q + 1))}
                    aria-label="Increase quantity"
                    className="text-[#7A7670] hover:text-[#1F1F1F] p-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  Add
                </button>
              </form>

              {activeList.items.length === 0 ? (
                <p className="text-sm text-[#7A7670] py-6 text-center">
                  This list is empty. Add your first grocery item above.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeList.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[#EAE6DF] hover:bg-[#F7F5F2]/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleItem(activeList.id, item.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        <CheckCircle checked={item.checked} />
                        <span
                          className={`text-[13px] font-medium truncate ${
                            item.checked ? 'line-through text-[#7A7670]' : 'text-[#1F1F1F]'
                          }`}
                        >
                          {item.name}
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs font-mono text-[#7A7670] tabular-nums mr-1">
                          ×{item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingItem({
                              listId: activeList.id,
                              item,
                              name: item.name,
                              qty: item.qty,
                            })
                          }
                          aria-label={`Edit ${item.name}`}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F] hover:bg-white"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(activeList.id, item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[#7A7670] hover:text-[#9E3B24] hover:bg-white"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#7A7670]">
                No shopping list selected yet. Create your first list to start adding groceries.
              </p>
              <button
                type="button"
                onClick={() => setListModal({ mode: 'add', name: '' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                Create first list
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Full-Width Card: Meals This Week */}
      <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-display font-semibold text-lg text-[#1F1F1F]">Meals this week</h2>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#7A7670]">
              <button
                type="button"
                onClick={() => onNotify('Viewing Dec 1 – Dec 6 meal plan')}
                aria-label="Previous week"
                className="w-6 h-6 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums text-[#1F1F1F]">Dec 1 – Dec 6</span>
              <button
                type="button"
                onClick={() => onNotify('Viewing Dec 1 – Dec 6 meal plan')}
                aria-label="Next week"
                className="w-6 h-6 rounded-full hover:bg-[#F7F5F2] flex items-center justify-center text-[#7A7670] hover:text-[#1F1F1F]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {meals.some((m) => m.lunch || m.dinner) && (
            <button
              type="button"
              onClick={onClearAllMeals}
              className="text-xs font-medium text-[#7A7670] hover:text-[#1F1F1F] bg-[#F7F5F2] px-3.5 py-1.5 rounded-full hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
            >
              Clear this week
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {meals.map((m) => (
            <div
              key={m.id}
              className="bg-[#F7F5F2]/85 rounded-2xl p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="font-display font-semibold text-sm text-[#1F1F1F] border-b border-[#EAE6DF] pb-2">
                {m.day}
              </div>

              <div>
                <span className="text-[11px] font-medium text-[#7A7670] block mb-1">Lunch</span>
                {m.lunch ? (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMeal({ dayId: m.id, day: m.day, slot: 'lunch', value: m.lunch })
                    }
                    className="w-full text-left p-2.5 rounded-xl bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:border-[#181818]/40 transition-colors"
                  >
                    {m.lunch}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMeal({ dayId: m.id, day: m.day, slot: 'lunch', value: '' })
                    }
                    className="w-full py-2 rounded-xl border border-dashed border-[#C9C3B8] text-xs text-[#7A7670] hover:text-[#1F1F1F] hover:border-[#181818] transition-colors"
                  >
                    + Meal
                  </button>
                )}
              </div>

              <div>
                <span className="text-[11px] font-medium text-[#7A7670] block mb-1">Dinner</span>
                {m.dinner ? (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMeal({ dayId: m.id, day: m.day, slot: 'dinner', value: m.dinner })
                    }
                    className="w-full text-left p-2.5 rounded-xl bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:border-[#181818]/40 transition-colors"
                  >
                    {m.dinner}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMeal({ dayId: m.id, day: m.day, slot: 'dinner', value: '' })
                    }
                    className="w-full py-2 rounded-xl border border-dashed border-[#C9C3B8] text-xs text-[#7A7670] hover:text-[#1F1F1F] hover:border-[#181818] transition-colors"
                  >
                    + Meal
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Create / Rename List Modal */}
      <Modal
        open={Boolean(listModal)}
        title={listModal?.mode === 'edit' ? 'Rename shopping list' : 'New shopping list'}
        subtitle="Organize items by store or trip."
        onClose={() => setListModal(null)}
      >
        {listModal && (
          <form onSubmit={handleSaveListModal} className="space-y-4">
            <input
              type="text"
              required
              autoFocus
              maxLength={LIMITS.LIST_NAME_MAX}
              value={listModal.name}
              onChange={(e) => setListModal({ ...listModal, name: e.target.value })}
              placeholder="e.g., Trader Joe's Run"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setListModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                {listModal.mode === 'edit' ? 'Save name' : 'Create list'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Grocery Item Modal */}
      <Modal
        open={Boolean(editingItem)}
        title="Edit grocery item"
        onClose={() => setEditingItem(null)}
      >
        {editingItem && (
          <form onSubmit={handleSaveEditItem} className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Item name</label>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.ITEM_NAME_MAX}
                value={editingItem.name}
                onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#7A7670] block mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                max={999}
                required
                value={editingItem.qty}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, qty: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                Save item
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Meal Modal */}
      <Modal
        open={Boolean(editingMeal)}
        title={
          editingMeal
            ? `${editingMeal.day} — ${editingMeal.slot === 'lunch' ? 'Lunch' : 'Dinner'}`
            : ''
        }
        subtitle="Enter a meal idea or leave blank to clear."
        onClose={() => setEditingMeal(null)}
      >
        <form onSubmit={handleSaveMeal} className="space-y-4">
          <input
            type="text"
            autoFocus
            maxLength={LIMITS.MEAL_MAX}
            value={editingMeal?.value ?? ''}
            onChange={(e) =>
              setEditingMeal((prev) => (prev ? { ...prev, value: e.target.value } : null))
            }
            placeholder="e.g., Avocado & egg toast"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingMeal(null)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
            >
              Save meal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
