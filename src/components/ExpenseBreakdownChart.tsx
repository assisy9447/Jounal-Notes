import { useState } from 'react';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MoneyRecordData } from '../types/alba';

interface ExpenseBreakdownChartProps {
  transactions: MoneyRecordData[];
}

interface CategoryDatum {
  category: string;
  amount: number;
  pct: number;
  color: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  Housing: '#181818',
  Bills: '#D9B68B',
  Utilities: '#B89B72',
  Subscriptions: '#A69F95',
  Food: '#89A88D',
  Shopping: '#E39B88',
  Transport: '#7E8E99',
  Health: '#5E7461',
  General: '#C7C2B8',
};

const FALLBACK_COLORS = ['#181818', '#89A88D', '#D9B68B', '#E39B88', '#7E8E99', '#A69F95'];

function formatInr(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function ExpenseBreakdownChart({ transactions }: ExpenseBreakdownChartProps) {
  const [chartType, setChartType] = useState<'pie' | 'bar'>('pie');

  const outgoing = transactions.filter((t) => t.kind === 'expense' || t.kind === 'bill');
  const totalsByCategory = new Map<string, number>();

  for (const item of outgoing) {
    const key = item.category.trim() || 'General';
    totalsByCategory.set(key, (totalsByCategory.get(key) ?? 0) + item.amount);
  }

  const grandTotal = Array.from(totalsByCategory.values()).reduce((a, b) => a + b, 0);

  const data: CategoryDatum[] = Array.from(totalsByCategory.entries())
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount], idx) => ({
      category,
      amount: Math.round(amount * 100) / 100,
      pct: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      color: CATEGORY_COLORS[category] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
    }));

  return (
    <section className="bg-white border border-[#EAE6DF] rounded-[20px] p-5 sm:p-6 shadow-[0_2px_10px_rgba(24,24,24,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display font-semibold text-base text-[#1F1F1F]">
            Expense breakdown by category
          </h2>
          <p className="text-xs text-[#7A7670]">
            {data.length > 0
              ? `${data.length} ${data.length === 1 ? 'category' : 'categories'} · ${formatInr(grandTotal)} total outgoing`
              : 'Add expenses or monthly bills to visualize your spending'}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#F7F5F2] p-1 rounded-full">
          <button
            type="button"
            onClick={() => setChartType('pie')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              chartType === 'pie'
                ? 'bg-[#181818] text-white'
                : 'text-[#7A7670] hover:text-[#1F1F1F]'
            }`}
          >
            <PieChartIcon className="w-3.5 h-3.5" />
            Pie
          </button>
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              chartType === 'bar'
                ? 'bg-[#181818] text-white'
                : 'text-[#7A7670] hover:text-[#1F1F1F]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Bar
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-[220px] rounded-2xl bg-[#F7F5F2] flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-medium text-[#1F1F1F]">No spending data yet</p>
          <p className="text-xs text-[#7A7670] mt-1 max-w-xs">
            Log an expense or monthly bill below to see a live pie or bar chart breakdown in ₹.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Recharts Visualization */}
          <div className="lg:col-span-7 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'pie' ? (
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={98}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {data.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatInr(Number(value ?? 0)), 'Spent']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #EAE6DF',
                      borderRadius: '14px',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(24,24,24,0.08)',
                    }}
                  />
                </PieChart>
              ) : (
                <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAE6DF" />
                  <XAxis
                    dataKey="category"
                    tick={{ fill: '#7A7670', fontSize: 11 }}
                    axisLine={{ stroke: '#EAE6DF' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#7A7670', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                    width={64}
                  />
                  <Tooltip
                    cursor={{ fill: '#F7F5F2' }}
                    formatter={(value) => [formatInr(Number(value ?? 0)), 'Spent']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #EAE6DF',
                      borderRadius: '14px',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(24,24,24,0.08)',
                    }}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={44}>
                    {data.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Category Share Legend */}
          <div className="lg:col-span-5 space-y-2.5">
            {data.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F7F5F2]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[#1F1F1F] truncate">
                    {item.category}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                  <span className="text-xs font-semibold text-[#1F1F1F]">
                    {formatInr(item.amount)}
                  </span>
                  <span className="text-[11px] text-[#7A7670] w-9 text-right">{item.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
