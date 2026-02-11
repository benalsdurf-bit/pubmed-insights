import { useState } from 'react';
import { ArrowRight, Check, TrendingUp, TrendingDown, Minus, X, Info, AlertCircle } from 'lucide-react';

// Dimension labels for display
const dimensionLabels = {
  'Diagnostic Journey': 'How challenging is diagnosis',
  'Emotional Burden': 'Overall stress and emotional impact',
  'Uncertainty Level': 'Variability in outcomes and prognosis',
  'Treatment Decisions': 'Complexity of treatment choices',
  'Care Coordination': 'Number of providers and transitions',
  'Care Gaps': 'Gaps between guidelines and practice',
};

function ComparisonInsights({ primary, primaryProfile, similar, comparisons }) {
  const [expandedCondition, setExpandedCondition] = useState(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  if (!similar || similar.length === 0 || isDismissed) return null;

  return (
    <div className="space-y-8">
      {/* Explanation banner */}
      <div className="bg-stone-50 rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-stone-200 flex items-center justify-center flex-shrink-0">
              <Info className="w-5 h-5 text-stone-600" />
            </div>
            <div>
              <h4 className="font-medium text-stone-800 mb-2">Why show similar conditions?</h4>
              <p className="text-sm text-stone-600 mb-3">
                These conditions share similar <strong>patient journey patterns</strong> based on research literature—
                not clinical or biological similarity. This may help identify:
              </p>
              <ul className="text-sm text-stone-500 space-y-1 mb-3">
                <li>• Support resources from related patient communities</li>
                <li>• Coping strategies that have worked for similar journeys</li>
                <li>• Research on patient experience that might apply</li>
              </ul>
              <button
                onClick={() => setShowExplanation(!showExplanation)}
                className="text-xs text-blue-600 hover:underline"
              >
                {showExplanation ? 'Hide methodology' : 'How is similarity calculated?'}
              </button>
              {showExplanation && (
                <div className="mt-3 p-3 bg-white rounded-lg text-xs text-stone-500">
                  <p className="mb-2">
                    <strong>Note:</strong> This comparison is based on journey characteristics extracted from research papers,
                    including diagnostic complexity, emotional burden, care coordination needs, and treatment decision patterns.
                  </p>
                  <p>
                    This is NOT a clinical comparison. Conditions with similar journeys may have very different
                    biology, treatments, and prognoses. Always consult healthcare providers for medical guidance.
                  </p>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setIsDismissed(true)}
            className="p-2 hover:bg-stone-200 rounded-lg transition-colors"
            title="Hide this section"
          >
            <X className="w-4 h-4 text-stone-400" />
          </button>
        </div>
      </div>

      {/* Caveat notice */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-xl border border-amber-100">
        <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-800">
          <strong>Important:</strong> Journey similarity does not imply these conditions are medically related
          or should be treated similarly. This information is for understanding patient experience patterns only.
        </p>
      </div>

      {/* Similar conditions cards */}
      <div className="grid md:grid-cols-3 gap-6">
        {similar.slice(0, 3).map((match, index) => {
          const isExpanded = expandedCondition === match.condition;
          const similarity = Math.round((match.similarity || 0) * 100);

          return (
            <div
              key={match.condition}
              className={`bg-white rounded-2xl border transition-all cursor-pointer ${
                isExpanded ? 'border-blue-200 shadow-lg' : 'border-stone-100 hover:border-stone-200'
              }`}
              onClick={() => setExpandedCondition(isExpanded ? null : match.condition)}
            >
              {/* Header */}
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-stone-400 mb-1">
                      #{index + 1} Match
                    </p>
                    <h3 className="text-lg font-medium text-stone-800 capitalize">
                      {match.condition}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-light text-blue-600">{similarity}%</p>
                    <p className="text-xs text-stone-400">similarity</p>
                  </div>
                </div>

                {/* Similarity bar */}
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-gradient-to-r from-blue-400 to-blue-600 rounded-full transition-all duration-700"
                    style={{ width: `${similarity}%` }}
                  />
                </div>

                <p className="text-sm text-stone-500 line-clamp-2">{match.rationale}</p>
              </div>

              {/* Expanded content */}
              {isExpanded && match.matchDimensions && (
                <div className="px-6 pb-6 pt-2 border-t border-stone-100">
                  <p className="text-xs uppercase tracking-widest text-stone-400 mb-4">
                    Dimension Comparison
                  </p>

                  <div className="space-y-4">
                    {match.matchDimensions.slice(0, 5).map((dim) => {
                      const matchPercent = Math.round(dim.match * 100);
                      const diff = dim.comparator - dim.primary;

                      return (
                        <div key={dim.dimension}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm text-stone-600">{dim.dimension}</span>
                            <div className="flex items-center gap-2">
                              {diff > 0.1 ? (
                                <TrendingUp className="w-3 h-3 text-amber-500" />
                              ) : diff < -0.1 ? (
                                <TrendingDown className="w-3 h-3 text-green-500" />
                              ) : (
                                <Minus className="w-3 h-3 text-stone-400" />
                              )}
                              <span className="text-xs text-stone-400">{matchPercent}% match</span>
                            </div>
                          </div>
                          <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                matchPercent >= 80 ? 'bg-green-500' :
                                matchPercent >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                              }`}
                              style={{ width: `${matchPercent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Comparison details if we have emotional arc data */}
      {comparisons && comparisons.length > 0 && (
        <div className="bg-stone-50 rounded-2xl p-8">
          <h3 className="text-lg font-medium text-stone-800 mb-6">
            Why These Conditions Match
          </h3>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Primary condition summary */}
            <div>
              <p className="text-sm uppercase tracking-widest text-stone-400 mb-3">
                {primary}
              </p>
              {primaryProfile && (
                <div className="space-y-3">
                  <ProfileMetric
                    label="Category"
                    value={primaryProfile.category}
                  />
                  <ProfileMetric
                    label="Pattern"
                    value={primaryProfile.chronicityPattern}
                  />
                  {primaryProfile.keyFeatures && (
                    <div>
                      <p className="text-xs text-stone-400 mb-1">Key characteristics</p>
                      <div className="flex flex-wrap gap-1">
                        {primaryProfile.keyFeatures.slice(0, 4).map((feature, i) => (
                          <span
                            key={i}
                            className="text-xs px-2 py-1 bg-white rounded-full text-stone-600"
                          >
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Shared patterns */}
            <div>
              <p className="text-sm uppercase tracking-widest text-stone-400 mb-3">
                Shared Journey Patterns
              </p>
              <ul className="space-y-3">
                <SharedPattern
                  title="Diagnostic challenges"
                  description="Both conditions involve complex or delayed diagnosis"
                  applies={primaryProfile?.features?.diagnosticDelay > 0.5}
                />
                <SharedPattern
                  title="Emotional burden"
                  description="Significant stress and uncertainty during the journey"
                  applies={primaryProfile?.features?.avgStressLevel > 0.5}
                />
                <SharedPattern
                  title="Care fragmentation"
                  description="Multiple providers and care transitions involved"
                  applies={primaryProfile?.features?.careFragmentation > 0.4}
                />
                <SharedPattern
                  title="Treatment complexity"
                  description="Multiple decision points and treatment options"
                  applies={primaryProfile?.features?.decisionComplexity > 0.4}
                />
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* What can be learned */}
      <div className="bg-blue-50 rounded-2xl p-8">
        <h3 className="text-lg font-medium text-blue-900 mb-4">
          Insights from Comparable Conditions
        </h3>
        <p className="text-blue-800 mb-6">
          These conditions share similar patient journey patterns. Solutions that work for one
          may be transferable to others.
        </p>

        <div className="grid md:grid-cols-3 gap-6">
          <InsightCard
            title="Diagnostic Support"
            description="Patient education and symptom tracking tools that reduce diagnostic delay"
          />
          <InsightCard
            title="Emotional Support"
            description="Peer support programs and mental health resources at high-stress stages"
          />
          <InsightCard
            title="Care Coordination"
            description="Care navigators or digital tools to manage transitions between providers"
          />
        </div>
      </div>
    </div>
  );
}

function ProfileMetric({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-stone-500">{label}</span>
      <span className="text-sm font-medium text-stone-700 capitalize">
        {value?.replace(/_/g, ' ') || '—'}
      </span>
    </div>
  );
}

function SharedPattern({ title, description, applies }) {
  return (
    <li className="flex items-start gap-3">
      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
        applies ? 'bg-blue-100' : 'bg-stone-100'
      }`}>
        {applies ? (
          <Check className="w-3 h-3 text-blue-600" />
        ) : (
          <Minus className="w-3 h-3 text-stone-400" />
        )}
      </div>
      <div>
        <p className={`text-sm font-medium ${applies ? 'text-stone-700' : 'text-stone-400'}`}>
          {title}
        </p>
        <p className={`text-xs ${applies ? 'text-stone-500' : 'text-stone-400'}`}>
          {description}
        </p>
      </div>
    </li>
  );
}

function InsightCard({ title, description }) {
  return (
    <div className="bg-white rounded-xl p-5">
      <div className="flex items-center gap-2 mb-2">
        <ArrowRight className="w-4 h-4 text-blue-500" />
        <h4 className="font-medium text-stone-800">{title}</h4>
      </div>
      <p className="text-sm text-stone-500">{description}</p>
    </div>
  );
}

export default ComparisonInsights;
