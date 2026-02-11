import { useMemo } from 'react';
import { AlertTriangle, CheckCircle, XCircle, ArrowRight, Lightbulb } from 'lucide-react';

function CareGapMatrix({ careGaps, guidelines, condition }) {
  // Process care gaps for display
  const processedGaps = useMemo(() => {
    if (!careGaps || careGaps.length === 0) {
      // Placeholder data if not provided
      return [
        {
          gapLocation: 'Symptom onset to diagnosis',
          gapDescription: 'Patients often wait before seeking care',
          impact: 'Delayed treatment initiation',
          potentialSolutions: ['Patient education', 'Awareness campaigns'],
          severity: 'high',
        },
        {
          gapLocation: 'Primary care to specialist',
          gapDescription: 'Long wait times for specialist appointments',
          impact: 'Treatment delays',
          potentialSolutions: ['Telemedicine consultations', 'Care pathways'],
          severity: 'medium',
        },
        {
          gapLocation: 'Hospital to outpatient',
          gapDescription: 'Follow-up care coordination gaps',
          impact: 'Risk of readmission',
          potentialSolutions: ['Discharge planning', 'Care coordinators'],
          severity: 'medium',
        },
      ];
    }

    return careGaps.map(gap => ({
      ...gap,
      severity: gap.impact?.toLowerCase().includes('significant') ||
                gap.impact?.toLowerCase().includes('high') ||
                gap.impact?.toLowerCase().includes('major')
        ? 'high'
        : gap.impact?.toLowerCase().includes('moderate') ||
          gap.impact?.toLowerCase().includes('medium')
        ? 'medium'
        : 'low',
    }));
  }, [careGaps]);

  // Severity colors
  const severityConfig = {
    high: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', icon: XCircle },
    medium: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', icon: AlertTriangle },
    low: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', icon: AlertTriangle },
  };

  // Guidelines comparison (placeholder structure)
  const guidelineComparison = useMemo(() => {
    if (!guidelines) {
      return [
        { recommendation: 'Regular follow-up every 3-6 months', adherence: 60 },
        { recommendation: 'Baseline imaging at diagnosis', adherence: 85 },
        { recommendation: 'Patient education on warning signs', adherence: 40 },
        { recommendation: 'Lifestyle modification counseling', adherence: 55 },
      ];
    }
    return guidelines;
  }, [guidelines]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center gap-2 mb-6">
        <AlertTriangle className="w-5 h-5 text-amber-500" />
        <h3 className="font-semibold text-slate-900">Care Gap Analysis</h3>
        {condition && <span className="text-sm text-slate-500">- {condition}</span>}
      </div>

      {/* Care Gaps List */}
      <div className="space-y-4 mb-6">
        {processedGaps.map((gap, i) => {
          const config = severityConfig[gap.severity];
          const Icon = config.icon;

          return (
            <div
              key={i}
              className={`p-4 rounded-lg border ${config.bg} ${config.border}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon className={`w-5 h-5 ${config.text}`} />
                  <h4 className={`font-medium ${config.text}`}>{gap.gapLocation}</h4>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${config.bg} ${config.text} border ${config.border}`}>
                  {gap.severity} severity
                </span>
              </div>

              <p className="text-sm text-slate-700 mb-2">{gap.gapDescription}</p>

              <div className="flex items-start gap-1 text-xs text-slate-500 mb-3">
                <ArrowRight className="w-3 h-3 mt-0.5 text-slate-400" />
                <span><strong>Impact:</strong> {gap.impact}</span>
              </div>

              {gap.potentialSolutions && gap.potentialSolutions.length > 0 && (
                <div className="bg-white/50 rounded p-2">
                  <p className="text-xs text-slate-600 mb-1 flex items-center gap-1">
                    <Lightbulb className="w-3 h-3 text-amber-500" />
                    Potential solutions:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {gap.potentialSolutions.map((solution, j) => (
                      <span
                        key={j}
                        className="text-xs px-2 py-0.5 bg-white rounded border border-slate-200 text-slate-600"
                      >
                        {solution}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Guideline Adherence */}
      <div className="border-t border-slate-100 pt-4">
        <h4 className="font-medium text-slate-900 mb-4 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          Guidelines vs Reality
        </h4>

        <div className="space-y-3">
          {guidelineComparison.map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-sm text-slate-700">{item.recommendation}</p>
              </div>
              <div className="w-32">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.adherence >= 70 ? 'bg-green-500' :
                        item.adherence >= 50 ? 'bg-amber-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${item.adherence}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-500 w-8">{item.adherence}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-green-500" />
            Good (70%+)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-amber-500" />
            Moderate (50-70%)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-red-500" />
            Poor (&lt;50%)
          </span>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <p className="text-sm text-blue-800">
          <strong>Summary:</strong> {processedGaps.filter(g => g.severity === 'high').length} high-severity gaps identified.
          Focus on {processedGaps[0]?.gapLocation} for immediate impact.
        </p>
      </div>
    </div>
  );
}

export default CareGapMatrix;
