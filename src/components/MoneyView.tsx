import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { LIMITS, MoneyRecordData, PaymentMethod, UserSettingsData } from '../types/alba';
import { ExpenseBreakdownChart } from './ExpenseBreakdownChart';
import { Modal } from './Modal';

interface MoneyViewProps {
  settings: UserSettingsData;
  transactions: MoneyRecordData[];
  onUpdateMonthlyBudget: (budget: number) => void;
  onAddMoneyRecord: (record: Omit<MoneyRecordData, 'id'>) => void;
  onUpdateMoneyRecord: (txId: string, patch: Omit<MoneyRecordData, 'id' | 'kind'>) => void;
  onDeleteMoneyRecord: (txId: string) => void;
  onToggleBillPaid: (txId: string) => void;
  onNotify: (msg: string) => void;
}

type ExpenseModalState = {
  mode: 'add' | 'edit';
  txId?: string;
  title: string;
  amount: string;
  method: PaymentMethod;
  category: string;
  dateLabel: string;
} | null;

type BillModalState = {
  mode: 'add' | 'edit';
  txId?: string;
  title: string;
  amount: string;
  category: string;
  dateLabel: string;
  paid: boolean;
} | null;

type IncomeModalState = {
  mode: 'add' | 'edit';
  txId?: string;
  title: string;
  amount: string;
  dateLabel: string;
} | null;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function MoneyView({
  settings,
  transactions,
  onUpdateMonthlyBudget,
  onAddMoneyRecord,
  onUpdateMoneyRecord,
  onDeleteMoneyRecord,
  onToggleBillPaid,
  onNotify,
}: MoneyViewProps) {
  const [monthIdx, setMonthIdx] = useState(11);
  const [year, setYear] = useState(2026);
  const [spendingFilter, setSpendingFilter] = useState<'All' | 'Card' | 'Cash'>('All');

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(settings.monthlyBudget));

  const [expenseModal, setExpenseModal] = useState<ExpenseModalState>(null);
  const [billModal, setBillModal] = useState<BillModalState>(null);
  const [incomeModal, setIncomeModal] = useState<IncomeModalState>(null);

  const expenses = transactions.filter((t) => t.kind === 'expense');
  const bills = transactions.filter((t) => t.kind === 'bill');
  const income = transactions.filter((t) => t.kind === 'income');

  const expensesTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const billsTotal = bills.reduce((s, b) => s + b.amount, 0);
  const totalSpent = Math.round((expensesTotal + billsTotal) * 100) / 100;
  const remaining = Math.round((settings.monthlyBudget - totalSpent) * 100) / 100;
  const totalIncome = Math.round(income.reduce((s, i) => s + i.amount, 0) * 100) / 100;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round(((totalIncome - totalSpent) / totalIncome) * 100)) : 0;

  const filteredExpenses =
    spendingFilter === 'All' ? expenses : expenses.filter((e) => e.method === spendingFilter);

  // Dynamic category shares for top overview bar
  const housingSum = bills
    .filter((b) => b.category === 'Housing')
    .reduce((s, b) => s + b.amount, 0);
  const otherBillsSum = bills
    .filter((b) => b.category !== 'Housing')
    .reduce((s, b) => s + b.amount, 0);
  const foodSum = expenses.filter((e) => e.category === 'Food').reduce((s, e) => s + e.amount, 0);
  const shoppingSum = expenses
    .filter((e) => e.category === 'Shopping')
    .reduce((s, e) => s + e.amount, 0);
  const otherExpSum = Math.max(0, expensesTotal - foodSum - shoppingSum);
  const denom = Math.max(1, housingSum + otherBillsSum + foodSum + shoppingSum + otherExpSum);

  const segments = [
    { label: 'Housing', color: 'bg-[#181818]', pct: (housingSum / denom) * 100, amount: housingSum },
    { label: 'Bills', color: 'bg-[#D9B68B]', pct: (otherBillsSum / denom) * 100, amount: otherBillsSum },
    { label: 'Food', color: 'bg-[#9DB8A0]', pct: (foodSum / denom) * 100, amount: foodSum },
    { label: 'Shopping', color: 'bg-[#E39B88]', pct: (shoppingSum / denom) * 100, amount: shoppingSum },
    { label: 'Transport & Other', color: 'bg-[#C7C2B8]', pct: (otherExpSum / denom) * 100, amount: otherExpSum },
  ].filter((seg) => seg.amount > 0);

  const shiftMonth = (delta: number) => {
    let nextMonth = monthIdx + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonthIdx(nextMonth);
    setYear(nextYear);
    onNotify(`Viewing ${MONTHS[nextMonth]} ${nextYear}`);
  };

  const openBudgetModal = () => {
    setBudgetInput(settings.monthlyBudget > 0 ? String(settings.monthlyBudget) : '');
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(budgetInput || '0');
    if (Number.isNaN(parsed) || parsed < 0) return;
    onUpdateMonthlyBudget(Math.round(parsed * 100) / 100);
    setBudgetModalOpen(false);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseModal) return;
    const trimmed = expenseModal.title.trim();
    const parsed = parseFloat(expenseModal.amount);
    if (!trimmed || Number.isNaN(parsed) || parsed < 0) return;

    const payload = {
      title: trimmed,
      amount: Math.round(parsed * 100) / 100,
      method: expenseModal.method,
      category: expenseModal.category.trim() || 'General',
      dateLabel: expenseModal.dateLabel.trim() || 'Today',
      paid: true,
    };

    if (expenseModal.mode === 'edit' && expenseModal.txId) {
      onUpdateMoneyRecord(expenseModal.txId, payload);
    } else {
      onAddMoneyRecord({ kind: 'expense', ...payload });
    }
    setExpenseModal(null);
  };

  const handleSaveBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billModal) return;
    const trimmed = billModal.title.trim();
    const parsed = parseFloat(billModal.amount);
    if (!trimmed || Number.isNaN(parsed) || parsed < 0) return;

    const payload = {
      title: trimmed,
      amount: Math.round(parsed * 100) / 100,
      method: 'Bank' as PaymentMethod,
      category: billModal.category.trim() || 'Bills',
      dateLabel: billModal.dateLabel.trim() || 'Monthly',
      paid: billModal.paid,
    };

    if (billModal.mode === 'edit' && billModal.txId) {
      onUpdateMoneyRecord(billModal.txId, payload);
    } else {
      onAddMoneyRecord({ kind: 'bill', ...payload });
    }
    setBillModal(null);
  };

  const handleSaveIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incomeModal) return;
    const trimmed = incomeModal.title.trim();
    const parsed = parseFloat(incomeModal.amount);
    if (!trimmed || Number.isNaN(parsed) || parsed < 0) return;

    const payload = {
      title: trimmed,
      amount: Math.round(parsed * 100) / 100,
      method: 'Bank' as PaymentMethod,
      category: 'Income',
      dateLabel: incomeModal.dateLabel.trim() || 'Today',
      paid: true,
    };

    if (incomeModal.mode === 'edit' && incomeModal.txId) {
      onUpdateMoneyRecord(incomeModal.txId, payload);
    } else {
      onAddMoneyRecord({ kind: 'income', ...payload });
    }
    setIncomeModal(null);
  };

  const formatMoney = (value: number) =>
    value.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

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
            {MONTHS[monthIdx]} {year}
          </h1>
          <span className="text-xs font-medium text-[#7A7670]">
            {monthIdx === 11 && year === 2026 ? 'This month · INR (₹)' : 'Overview · INR (₹)'}
          </span>
        </div>

        <button
          type="button"
          onClick={openBudgetModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#1F1F1F] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
        >
          <Pencil className="w-3.5 h-3.5" />
          {settings.monthlyBudget > 0 ? 'Edit budget' : 'Set monthly budget'}
        </button>
      </div>

      {/* Top Budget Overview Banner */}
      <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-6 sm:p-7 shadow-[0_4px_20px_rgba(24,24,24,0.035)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6">
          <div>
            <span className="text-xs font-medium text-[#7A7670] block mb-1">Remaining budget</span>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span
                className={`font-display text-4xl sm:text-5xl font-bold tracking-tight tabular-nums ${
                  remaining < 0 ? 'text-[#9E3B24]' : 'text-[#1F1F1F]'
                }`}
              >
                {remaining < 0 ? `-₹${formatMoney(Math.abs(remaining))}` : `₹${formatMoney(remaining)}`}
              </span>
              <span className="text-xs sm:text-sm text-[#7A7670] tabular-nums">
                {settings.monthlyBudget > 0
                  ? `of ₹${formatMoney(settings.monthlyBudget)} monthly budget`
                  : 'Set a monthly budget to track remaining funds'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-6 bg-[#F7F5F2] rounded-2xl p-4">
            <div>
              <span className="text-[11px] font-medium text-[#7A7670] block">Total spent</span>
              <span className="font-display text-lg sm:text-xl font-bold text-[#1F1F1F] tabular-nums">
                ₹{formatMoney(totalSpent)}
              </span>
            </div>
            <div className="border-x border-[#EAE6DF] px-3 sm:px-6">
              <span className="text-[11px] font-medium text-[#7A7670] block">Total income</span>
              <span className="font-display text-lg sm:text-xl font-bold text-[#1F1F1F] tabular-nums">
                ₹{formatMoney(totalIncome)}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-medium text-[#7A7670] block">Savings rate</span>
              <span className="font-display text-lg sm:text-xl font-bold text-[#285935] tabular-nums">
                {savingsRate}%
              </span>
            </div>
          </div>
        </div>

        {/* Multi-Color Category Spending Breakdown Bar */}
        <div>
          <div className="w-full h-3 rounded-full overflow-hidden flex gap-1 bg-[#F7F5F2]">
            {segments.map((seg) => (
              <div
                key={seg.label}
                className={`h-full ${seg.color} first:rounded-l-full last:rounded-r-full transition-all duration-300`}
                style={{ width: `${seg.pct}%` }}
                title={`${seg.label}: ₹${formatMoney(seg.amount)} (${Math.round(seg.pct)}%)`}
              />
            ))}
          </div>
          {segments.length === 0 ? (
            <p className="text-xs text-[#7A7670] mt-3">
              Add expenses or monthly bills to see your category spending breakdown.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-[#7A7670]">
              {segments.map((seg) => (
                <span key={seg.label} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className={`w-2.5 h-2.5 rounded-sm ${seg.color}`} aria-hidden="true" />
                  <span>{seg.label}</span>
                  <span className="text-[#1F1F1F] font-medium">{Math.round(seg.pct)}%</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Recharts Pie / Bar Expense Breakdown Chart */}
      <ExpenseBreakdownChart transactions={transactions} />

      {/* Bottom 3-Column Grid: Spending | Monthly Bills | Income */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Column 1: Spending */}
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-semibold text-base text-[#1F1F1F]">Spending</h2>
            <button
              type="button"
              onClick={() =>
                setExpenseModal({
                  mode: 'add',
                  title: '',
                  amount: '',
                  method: 'Card',
                  category: 'Food',
                  dateLabel: `${MONTHS[monthIdx].slice(0, 3)} 10`,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add expense
            </button>
          </div>

          <div className="flex items-center gap-1.5 mb-4">
            {(['All', 'Card', 'Cash'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setSpendingFilter(filter)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  spendingFilter === filter
                    ? 'bg-[#181818] text-white'
                    : 'bg-[#F7F5F2] text-[#7A7670] hover:text-[#1F1F1F]'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          {filteredExpenses.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-6 text-center">
              {expenses.length === 0
                ? 'No expenses logged yet. Add your first expense above.'
                : 'No expenses match this payment filter.'}
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/70">
              {filteredExpenses.map((ex) => (
                <div
                  key={ex.id}
                  className="group flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#1F1F1F] truncate">{ex.title}</p>
                    <span className="text-[11px] text-[#7A7670]">
                      {ex.category} · {ex.method} · {ex.dateLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[13px] font-semibold font-mono text-[#1F1F1F] tabular-nums mr-1">
                      -₹{formatMoney(ex.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpenseModal({
                          mode: 'edit',
                          txId: ex.id,
                          title: ex.title,
                          amount: String(ex.amount),
                          method: ex.method,
                          category: ex.category,
                          dateLabel: ex.dateLabel,
                        })
                      }
                      aria-label={`Edit ${ex.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMoneyRecord(ex.id)}
                      aria-label={`Delete ${ex.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Column 2: Monthly Bills */}
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display font-semibold text-base text-[#1F1F1F] truncate">
                Monthly bills
              </h2>
              <span className="text-xs text-[#7A7670] tabular-nums shrink-0">
                {bills.filter((b) => b.paid).length}/{bills.length} paid
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setBillModal({
                  mode: 'add',
                  title: '',
                  amount: '',
                  category: 'Bills',
                  dateLabel: `${MONTHS[monthIdx].slice(0, 3)} 15`,
                  paid: false,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F7F5F2] text-[#1F1F1F] text-xs font-medium hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add bill
            </button>
          </div>

          {bills.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-6 text-center">
              No monthly bills added yet. Add rent, utilities, or subscriptions.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/70">
              {bills.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => onToggleBillPaid(b.id)}
                    className="min-w-0 flex-1 text-left hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181818] rounded-md"
                  >
                    <p className="text-[13px] font-medium text-[#1F1F1F] truncate">{b.title}</p>
                    <span className="text-[11px] text-[#7A7670]">
                      {b.category} · Due {b.dateLabel}
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[13px] font-semibold font-mono text-[#1F1F1F] tabular-nums">
                      ₹{formatMoney(b.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBillPaid(b.id)}
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full transition-colors ${
                        b.paid
                          ? 'bg-[#E9F3EC] text-[#285935]'
                          : 'bg-[#FBECE8] text-[#9E3B24]'
                      }`}
                    >
                      {b.paid ? 'Paid' : 'Due'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBillModal({
                          mode: 'edit',
                          txId: b.id,
                          title: b.title,
                          amount: String(b.amount),
                          category: b.category,
                          dateLabel: b.dateLabel,
                          paid: b.paid,
                        })
                      }
                      aria-label={`Edit ${b.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMoneyRecord(b.id)}
                      aria-label={`Delete ${b.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Column 3: Income */}
        <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-semibold text-base text-[#1F1F1F]">Income</h2>
            <button
              type="button"
              onClick={() =>
                setIncomeModal({
                  mode: 'add',
                  title: '',
                  amount: '',
                  dateLabel: `${MONTHS[monthIdx].slice(0, 3)} 1`,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F7F5F2] text-[#1F1F1F] text-xs font-medium hover:bg-[#EFECE6] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add income
            </button>
          </div>

          {income.length === 0 ? (
            <p className="text-xs text-[#7A7670] py-6 text-center">
              No income recorded yet. Add paychecks or freelance payments.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6DF]/70">
              {income.map((inc) => (
                <div
                  key={inc.id}
                  className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#1F1F1F] truncate">{inc.title}</p>
                    <span className="text-[11px] text-[#7A7670]">{inc.dateLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[13px] font-semibold font-mono text-[#285935] tabular-nums mr-1">
                      +₹{formatMoney(inc.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setIncomeModal({
                          mode: 'edit',
                          txId: inc.id,
                          title: inc.title,
                          amount: String(inc.amount),
                          dateLabel: inc.dateLabel,
                        })
                      }
                      aria-label={`Edit ${inc.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#1F1F1F] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMoneyRecord(inc.id)}
                      aria-label={`Delete ${inc.title}`}
                      className="p-1.5 rounded-full text-[#7A7670] hover:text-[#9E3B24] hover:bg-[#F7F5F2] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit Monthly Budget Modal */}
      <Modal
        open={budgetModalOpen}
        title="Monthly budget"
        subtitle="Set your target spending limit for the month in Indian Rupees (₹)."
        onClose={() => setBudgetModalOpen(false)}
      >
        <form onSubmit={handleSaveBudget} className="space-y-3.5">
          <div>
            <label htmlFor="budget-amount" className="text-xs font-medium text-[#7A7670] block mb-1">
              Budget amount (₹)
            </label>
            <input
              id="budget-amount"
              type="number"
              step="1"
              min="0"
              max="10000000"
              required
              autoFocus
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder="e.g., 50000"
              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBudgetModalOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
            >
              Save budget
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Expense Modal */}
      <Modal
        open={Boolean(expenseModal)}
        title={expenseModal?.mode === 'edit' ? 'Edit expense' : 'Add expense'}
        subtitle="Log or update a purchase to recalculate your remaining budget."
        onClose={() => setExpenseModal(null)}
      >
        {expenseModal && (
          <form onSubmit={handleSaveExpense} className="space-y-3.5">
            <div>
              <label htmlFor="exp-merchant" className="text-xs font-medium text-[#7A7670] block mb-1">
                Merchant or description
              </label>
              <input
                id="exp-merchant"
                type="text"
                required
                autoFocus
                maxLength={LIMITS.MONEY_TITLE_MAX}
                value={expenseModal.title}
                onChange={(e) => setExpenseModal({ ...expenseModal, title: e.target.value })}
                placeholder="e.g., Swiggy / Grocery Store"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-amount" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Amount (₹)
                </label>
                <input
                  id="exp-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={expenseModal.amount}
                  onChange={(e) => setExpenseModal({ ...expenseModal, amount: e.target.value })}
                  placeholder="450"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div>
                <label htmlFor="exp-method" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Payment method
                </label>
                <select
                  id="exp-method"
                  value={expenseModal.method}
                  onChange={(e) =>
                    setExpenseModal({ ...expenseModal, method: e.target.value as PaymentMethod })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                >
                  <option value="Card">Card</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank / UPI</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-cat" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Category
                </label>
                <select
                  id="exp-cat"
                  value={expenseModal.category}
                  onChange={(e) => setExpenseModal({ ...expenseModal, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                >
                  <option value="Food">Food</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Transport">Transport</option>
                  <option value="Health">Health</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label htmlFor="exp-date" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Date
                </label>
                <input
                  id="exp-date"
                  type="text"
                  maxLength={LIMITS.DATE_LABEL_MAX}
                  value={expenseModal.dateLabel}
                  onChange={(e) => setExpenseModal({ ...expenseModal, dateLabel: e.target.value })}
                  placeholder="e.g., Dec 10"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExpenseModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                {expenseModal.mode === 'edit' ? 'Save changes' : 'Save expense'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / Edit Bill Modal */}
      <Modal
        open={Boolean(billModal)}
        title={billModal?.mode === 'edit' ? 'Edit monthly bill' : 'Add monthly bill'}
        subtitle="Track recurring housing, utilities, or subscriptions."
        onClose={() => setBillModal(null)}
      >
        {billModal && (
          <form onSubmit={handleSaveBill} className="space-y-3.5">
            <div>
              <label htmlFor="bill-title" className="text-xs font-medium text-[#7A7670] block mb-1">
                Bill name
              </label>
              <input
                id="bill-title"
                type="text"
                required
                autoFocus
                maxLength={LIMITS.MONEY_TITLE_MAX}
                value={billModal.title}
                onChange={(e) => setBillModal({ ...billModal, title: e.target.value })}
                placeholder="e.g., House Rent"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bill-amount" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Amount (₹)
                </label>
                <input
                  id="bill-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={billModal.amount}
                  onChange={(e) => setBillModal({ ...billModal, amount: e.target.value })}
                  placeholder="15000"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div>
                <label htmlFor="bill-cat" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Category
                </label>
                <select
                  id="bill-cat"
                  value={billModal.category}
                  onChange={(e) => setBillModal({ ...billModal, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                >
                  <option value="Housing">Housing</option>
                  <option value="Bills">Bills</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Subscriptions">Subscriptions</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label htmlFor="bill-date" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Due date
                </label>
                <input
                  id="bill-date"
                  type="text"
                  maxLength={LIMITS.DATE_LABEL_MAX}
                  value={billModal.dateLabel}
                  onChange={(e) => setBillModal({ ...billModal, dateLabel: e.target.value })}
                  placeholder="e.g., Dec 1"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-xs font-medium text-[#1F1F1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={billModal.paid}
                  onChange={(e) => setBillModal({ ...billModal, paid: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#181818]"
                />
                Mark as paid
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBillModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                {billModal.mode === 'edit' ? 'Save changes' : 'Add bill'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add / Edit Income Modal */}
      <Modal
        open={Boolean(incomeModal)}
        title={incomeModal?.mode === 'edit' ? 'Edit income' : 'Add income'}
        subtitle="Record paychecks, freelance work, or other income."
        onClose={() => setIncomeModal(null)}
      >
        {incomeModal && (
          <form onSubmit={handleSaveIncome} className="space-y-3.5">
            <div>
              <label htmlFor="inc-source" className="text-xs font-medium text-[#7A7670] block mb-1">
                Source
              </label>
              <input
                id="inc-source"
                type="text"
                required
                autoFocus
                maxLength={LIMITS.MONEY_TITLE_MAX}
                value={incomeModal.title}
                onChange={(e) => setIncomeModal({ ...incomeModal, title: e.target.value })}
                placeholder="e.g., Monthly Salary"
                className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inc-amount" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Amount (₹)
                </label>
                <input
                  id="inc-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={incomeModal.amount}
                  onChange={(e) => setIncomeModal({ ...incomeModal, amount: e.target.value })}
                  placeholder="75000"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm tabular-nums focus:outline-none focus:border-[#181818]"
                />
              </div>
              <div>
                <label htmlFor="inc-date" className="text-xs font-medium text-[#7A7670] block mb-1">
                  Date
                </label>
                <input
                  id="inc-date"
                  type="text"
                  maxLength={LIMITS.DATE_LABEL_MAX}
                  value={incomeModal.dateLabel}
                  onChange={(e) => setIncomeModal({ ...incomeModal, dateLabel: e.target.value })}
                  placeholder="e.g., Dec 1"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F5F2] border border-[#EAE6DF] text-sm focus:outline-none focus:border-[#181818]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIncomeModal(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#7A7670] hover:bg-[#F7F5F2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#181818] text-white text-xs font-medium hover:opacity-90"
              >
                {incomeModal.mode === 'edit' ? 'Save changes' : 'Add income'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
