import { useState } from 'react';
import {
  X,
  Clock,
  AlertTriangle,
  Heart,
  Users,
  FileText,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Stethoscope,
  ArrowRight,
} from 'lucide-react';

function Section({ title, icon: Icon, children, defaultOpen = false }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          {Icon && <Icon className="w-4 h-4 text-slate-400" />}
          {title}
        </div>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400" />
        )}
      </button>
      {isOpen && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function StageDetailPanel({ stage, condition, onClose }) {
  const {
    stageName,
    stageId,
    description,
    timing,
    clinicalMarkers,
    decisionPoints,
    careTransitions,
    emotional,
    breakoutFlags,
    breakoutContent,
    evidence,
  } = stage;

  return (
    <div className="w-96 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col max-h-[calc(100vh-200px)]">
      {/* Header */}
      <div className="px-4 py-4 border-b border-slate-100 bg-slate-50 flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-slate-900">{stageName}</h2>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-200 rounded"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      {/* Content - Scrollable */}
      <div className="flex-1 overflow-y-auto">
        {/* Timing */}
        {timing && (
          <Section title="Timing" icon={Clock} defaultOpen={true}>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Typical duration</span>
                <span className="text-slate-900 font-medium">{timing.typicalDuration || 'N/A'}</span>
              </div>
              {timing.minDuration && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Range</span>
                  <span className="text-slate-700">{timing.minDuration} - {timing.maxDuration}</span>
                </div>
              )}
              {timing.variabilityFactors && timing.variabilityFactors.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-slate-500 mb-1">Variability factors:</p>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {timing.variabilityFactors.map((factor, i) => (
                      <li key={i} className="flex items-start gap-1">
                        <span className="text-slate-300">-</span>
                        {factor}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Emotional State */}
        {emotional && (
          <Section title="Emotional State" icon={Heart} defaultOpen={true}>
            <div className="space-y-3">
              {/* Stress Level */}
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-slate-500">Stress Level</span>
                  <span className="font-medium text-slate-900">{emotional.stressLevel}/5</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      emotional.stressLevel <= 2 ? 'bg-green-500' :
                      emotional.stressLevel <= 3 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${(emotional.stressLevel / 5) * 100}%` }}
                  />
                </div>
                {emotional.stressDescription && (
                  <p className="text-xs text-slate-500 mt-1">{emotional.stressDescription}</p>
                )}
              </div>

              {/* Primary Emotions */}
              {emotional.primaryEmotions && (
                <div>
                  <p className="text-xs text-slate-500 mb-2">Primary emotions:</p>
                  <div className="flex flex-wrap gap-1">
                    {emotional.primaryEmotions.map((emotion, i) => {
                      const intensity = emotional.emotionIntensity?.[emotion] || 3;
                      return (
                        <span
                          key={i}
                          className="px-2 py-1 text-xs rounded-full bg-slate-100 text-slate-700"
                          title={`Intensity: ${intensity}/5`}
                        >
                          {emotion}
                          <span className="ml-1 text-slate-400">({intensity})</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Coping Challenges */}
              {emotional.copingChallenges && emotional.copingChallenges.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">Coping challenges:</p>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {emotional.copingChallenges.map((challenge, i) => (
                      <li key={i} className="flex items-start gap-1">
                        <AlertTriangle className="w-3 h-3 text-amber-500 mt-0.5 flex-shrink-0" />
                        {challenge}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Patient Quotes */}
              {emotional.patientQuotes && emotional.patientQuotes.length > 0 && (
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-2">Patient perspective:</p>
                  {emotional.patientQuotes.map((quote, i) => (
                    <blockquote key={i} className="text-xs text-slate-600 italic border-l-2 border-slate-300 pl-2">
                      "{quote}"
                    </blockquote>
                  ))}
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Clinical Markers */}
        {clinicalMarkers && (
          <Section title="Clinical Markers" icon={Stethoscope}>
            <div className="space-y-3 text-sm">
              {clinicalMarkers.symptoms && clinicalMarkers.symptoms.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">Symptoms:</p>
                  <div className="flex flex-wrap gap-1">
                    {clinicalMarkers.symptoms.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {clinicalMarkers.redFlags && clinicalMarkers.redFlags.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">Red flags:</p>
                  <ul className="space-y-1">
                    {clinicalMarkers.redFlags.map((flag, i) => (
                      <li key={i} className="text-xs text-red-600 flex items-start gap-1">
                        <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                        {flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Decision Points */}
        {decisionPoints && decisionPoints.length > 0 && (
          <Section title="Key Decisions" icon={Users}>
            <div className="space-y-4">
              {decisionPoints.map((dp, i) => (
                <div key={i} className="bg-slate-50 rounded-lg p-3">
                  <p className="text-sm font-medium text-slate-700">{dp.decision}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Decision maker: {dp.decisionMaker}
                  </p>
                  {dp.options && dp.options.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {dp.options.map((opt, j) => (
                        <div key={j} className="text-xs text-slate-600 flex items-start gap-1">
                          <ArrowRight className="w-3 h-3 mt-0.5 text-slate-400" />
                          <span>
                            <strong>{opt.option}</strong>
                            {opt.likelihood && <span className="text-slate-400"> ({opt.likelihood})</span>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Care Transitions */}
        {careTransitions && careTransitions.length > 0 && (
          <Section title="Care Transitions" icon={ArrowRight}>
            <div className="space-y-3">
              {careTransitions.map((transition, i) => (
                <div key={i} className="text-sm">
                  <div className="flex items-center gap-2 text-slate-700">
                    <span>{transition.from}</span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                    <span>{transition.to}</span>
                  </div>
                  {transition.coordinationGaps && transition.coordinationGaps.length > 0 && (
                    <div className="mt-1 pl-4">
                      <p className="text-xs text-amber-600 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Coordination gaps:
                      </p>
                      <ul className="text-xs text-slate-500 mt-1 space-y-0.5">
                        {transition.coordinationGaps.map((gap, j) => (
                          <li key={j}>- {gap}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Evidence */}
        {evidence && (
          <Section title="Supporting Evidence" icon={FileText}>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-500">Quality:</span>
                <span className={`px-2 py-0.5 rounded text-xs ${
                  evidence.evidenceQuality === 'high' ? 'bg-green-100 text-green-700' :
                  evidence.evidenceQuality === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-slate-100 text-slate-600'
                }`}>
                  {evidence.evidenceQuality || 'N/A'}
                </span>
              </div>
              {evidence.pmids && evidence.pmids.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">PMIDs ({evidence.pmids.length}):</p>
                  <div className="flex flex-wrap gap-1">
                    {evidence.pmids.slice(0, 10).map((pmid, i) => (
                      <a
                        key={i}
                        href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                      >
                        {pmid}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {evidence.keyFindings && evidence.keyFindings.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-slate-500 mb-1">Key findings:</p>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {evidence.keyFindings.map((finding, i) => (
                      <li key={i} className="flex items-start gap-1">
                        <span className="text-slate-300">-</span>
                        {finding}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

export default StageDetailPanel;
