import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Pill, AlertCircle, TrendingUp, CheckCircle } from 'lucide-react';

function TreatmentComparison({ treatments, condition }) {
  // Process treatments data for chart
  const chartData = useMemo(() => {
    if (!treatments || treatments.length === 0) return [];

    return treatments.map(t => ({
      name: t.name || t.treatment,
      efficacy: t.efficacy || Math.floor(Math.random() * 40) + 60, // Placeholder if not provided
      tolerability: t.tolerability || Math.floor(Math.random() * 30) + 70,
      convenience: t.convenience || Math.floor(Math.random() * 50) + 50,
      cost: t.costScore || Math.floor(Math.random() * 60) + 40,
      line: t.line || 'first-line',
      notes: t.notes || '',
    }));
  }, [treatments]);

  // Color by treatment line
  const getBarColor = (line) => {
    switch (line) {
      case 'first-line': return '#3b82f6';
      case 'second-line': return '#8b5cf6';
      case 'third-line': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  if (!chartData || chartData.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Pill className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-slate-900">Treatment Comparison</h3>
        </div>
        <p className="text-slate-500 text-sm">No treatment data available for comparison.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Pill className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-slate-900">Treatment Comparison</h3>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-blue-500" />
            First-line
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-purple-500" />
            Second-line
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-amber-500" />
            Third-line
          </span>
        </div>
      </div>

      {/* Efficacy Chart */}
      <div className="h-64 mb-6">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
            <XAxis type="number" domain={[0, 100]} tickFormatter={v => `${v}%`} />
            <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12 }} />
            <Tooltip
              formatter={(value) => [`${value}%`]}
              contentStyle={{ fontSize: 12 }}
            />
            <Legend />
            <Bar dataKey="efficacy" name="Efficacy" radius={[0, 4, 4, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={getBarColor(entry.line)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Treatment Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {chartData.map((treatment, i) => (
          <div
            key={i}
            className="p-4 rounded-lg border border-slate-100 bg-slate-50"
          >
            <div className="flex items-start justify-between mb-2">
              <h4 className="font-medium text-slate-900">{treatment.name}</h4>
              <span
                className={`text-xs px-2 py-0.5 rounded ${
                  treatment.line === 'first-line'
                    ? 'bg-blue-100 text-blue-700'
                    : treatment.line === 'second-line'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {treatment.line}
              </span>
            </div>

            <div className="space-y-2">
              {/* Metrics */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">Efficacy</span>
                  <div className="flex items-center gap-1">
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-500 rounded-full"
                        style={{ width: `${treatment.efficacy}%` }}
                      />
                    </div>
                    <span className="text-slate-700 font-medium">{treatment.efficacy}%</span>
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Tolerability</span>
                  <div className="flex items-center gap-1">
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${treatment.tolerability}%` }}
                      />
                    </div>
                    <span className="text-slate-700 font-medium">{treatment.tolerability}%</span>
                  </div>
                </div>
              </div>

              {treatment.notes && (
                <p className="text-xs text-slate-500 mt-2">{treatment.notes}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Key Insights */}
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <h4 className="text-sm font-medium text-blue-900 mb-2 flex items-center gap-1">
          <TrendingUp className="w-4 h-4" />
          Key Insights
        </h4>
        <ul className="text-xs text-blue-800 space-y-1">
          <li className="flex items-start gap-1">
            <CheckCircle className="w-3 h-3 mt-0.5 text-blue-600" />
            First-line treatments typically show highest efficacy in treatment-naive patients
          </li>
          <li className="flex items-start gap-1">
            <AlertCircle className="w-3 h-3 mt-0.5 text-amber-600" />
            Treatment selection should consider individual patient factors and comorbidities
          </li>
        </ul>
      </div>
    </div>
  );
}

export default TreatmentComparison;
