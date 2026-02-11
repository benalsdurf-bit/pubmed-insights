import { useState, useEffect, useRef } from 'react';
import {
  Clock, Heart, AlertCircle, Users, ChevronRight, ChevronDown,
  MessageCircle, ShieldAlert, MapPin, HelpCircle, BookOpen, HandHeart
} from 'lucide-react';

// Stage visual configuration
const stageConfig = {
  symptom_onset: { color: '#fef3c7', accent: '#f59e0b', icon: '1' },
  care_seeking: { color: '#dbeafe', accent: '#3b82f6', icon: '2' },
  diagnostic_workup: { color: '#e0e7ff', accent: '#6366f1', icon: '3' },
  diagnosis: { color: '#fce7f3', accent: '#ec4899', icon: '4' },
  treatment_initiation: { color: '#d1fae5', accent: '#10b981', icon: '5' },
  treatment_optimization: { color: '#ccfbf1', accent: '#14b8a6', icon: '6' },
  maintenance: { color: '#f0fdf4', accent: '#22c55e', icon: '7' },
  relapse: { color: '#fee2e2', accent: '#ef4444', icon: '8' },
};

// Qualitative stress category to visual mapping
const stressCategoryConfig = {
  low: { width: '25%', label: 'Generally manageable', color: '#22c55e' },
  moderate: { width: '50%', label: 'Moderate challenge', color: '#f59e0b' },
  high: { width: '75%', label: 'Significant stress', color: '#f97316' },
  very_high: { width: '100%', label: 'Often overwhelming', color: '#ef4444' },
};

function JourneyNarrative({ journey }) {
  const [activeStage, setActiveStage] = useState(0);
  const [visibleStages, setVisibleStages] = useState(new Set([0]));
  const [expandedSections, setExpandedSections] = useState({});
  const stageRefs = useRef([]);

  const journeyStages = journey?.journeyStages || [];

  // Intersection observer for scroll-triggered animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = parseInt(entry.target.dataset.index);
          if (entry.isIntersecting) {
            setVisibleStages((prev) => new Set([...prev, index]));
            if (entry.intersectionRatio > 0.5) {
              setActiveStage(index);
            }
          }
        });
      },
      { threshold: [0.2, 0.5, 0.8], rootMargin: '-10% 0px -10% 0px' }
    );

    stageRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, [journeyStages.length]);

  const toggleSection = (stageId, section) => {
    const key = `${stageId}-${section}`;
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const isSectionExpanded = (stageId, section) => {
    return expandedSections[`${stageId}-${section}`] ?? false;
  };

  if (journeyStages.length === 0) return null;

  return (
    <section className="py-24 relative">
      {/* AI-sourced data notice */}
      <div className="max-w-4xl mx-auto px-6 mb-12">
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h4 className="font-medium text-blue-900 mb-2">About this journey map</h4>
              <p className="text-sm text-blue-800 mb-3">
                This represents <strong>patterns from published research</strong>, not any individual's experience.
                Patient journeys vary significantly based on many factors including access to care, individual health,
                and personal circumstances.
              </p>
              {journey?.journeyNote && (
                <p className="text-sm text-blue-700 italic">{journey.journeyNote}</p>
              )}
              {journey?.metadata?.limitationsNote && (
                <p className="text-xs text-blue-600 mt-2">
                  <strong>Limitations:</strong> {journey.metadata.limitationsNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Progress indicator */}
      <div className="fixed left-8 top-1/2 -translate-y-1/2 z-40 hidden lg:block">
        <div className="flex flex-col gap-3">
          {journeyStages.map((stage, i) => {
            const config = stageConfig[stage.stageId] || stageConfig.symptom_onset;
            const isActive = i === activeStage;
            const isVisible = visibleStages.has(i);

            return (
              <button
                key={stage.stageId}
                onClick={() => {
                  stageRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={`w-3 h-3 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'scale-150'
                    : isVisible
                    ? 'scale-100 opacity-60'
                    : 'scale-75 opacity-30'
                }`}
                style={{ backgroundColor: config.accent }}
                title={stage.stageName}
              />
            );
          })}
        </div>
      </div>

      {/* Stages */}
      <div className="max-w-4xl mx-auto px-6">
        {journeyStages.map((stage, index) => {
          const config = stageConfig[stage.stageId] || stageConfig.symptom_onset;
          const isVisible = visibleStages.has(index);

          return (
            <div
              key={stage.stageId}
              ref={(el) => (stageRefs.current[index] = el)}
              data-index={index}
              className={`mb-32 last:mb-0 transition-all duration-700 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
              }`}
            >
              {/* Stage header */}
              <div className="flex items-center gap-4 mb-8">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-light"
                  style={{ backgroundColor: config.color, color: config.accent }}
                >
                  {config.icon}
                </div>
                <div>
                  <p className="text-sm uppercase tracking-widest text-stone-400 mb-1">
                    Stage {index + 1}
                    {stage.isOptional && <span className="ml-2 text-xs normal-case">(not all patients experience this)</span>}
                  </p>
                  <h3 className="text-2xl font-serif text-stone-800">{stage.stageName}</h3>
                </div>
              </div>

              {/* Stage content grid */}
              <div className="grid md:grid-cols-2 gap-8">
                {/* Left: Description and what patients report */}
                <div className="space-y-6">
                  <p className="text-lg text-stone-600 font-light leading-relaxed">
                    {stage.description}
                  </p>

                  {/* What patients report - humanized language */}
                  {stage.whatPatientsReport && (
                    <div className="p-4 bg-stone-50 rounded-xl border-l-4 border-stone-300">
                      <p className="text-sm text-stone-500 mb-2">What patients commonly describe:</p>
                      <p className="text-stone-700 italic">"{stage.whatPatientsReport}"</p>
                    </div>
                  )}

                  {/* Timing with ranges */}
                  {stage.timing && (
                    <div className="flex items-start gap-3 text-stone-500">
                      <Clock className="w-5 h-5 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="text-stone-700 font-medium">
                          {stage.timing.typicalRange || stage.timing.typicalDuration}
                        </span>
                        {stage.timing.variabilityNote && (
                          <p className="text-sm text-stone-400 mt-1">{stage.timing.variabilityNote}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Key symptoms - progressive disclosure */}
                  {stage.clinicalMarkers?.symptoms && stage.clinicalMarkers.symptoms.length > 0 && (
                    <CollapsibleSection
                      title="Common symptoms"
                      icon={<HelpCircle className="w-4 h-4" />}
                      isExpanded={isSectionExpanded(stage.stageId, 'symptoms')}
                      onToggle={() => toggleSection(stage.stageId, 'symptoms')}
                      color={config}
                    >
                      <div className="flex flex-wrap gap-2">
                        {stage.clinicalMarkers.symptoms.map((symptom, i) => (
                          <span
                            key={i}
                            className="text-sm px-3 py-1 rounded-full"
                            style={{ backgroundColor: config.color, color: config.accent }}
                          >
                            {symptom}
                          </span>
                        ))}
                      </div>
                    </CollapsibleSection>
                  )}

                  {/* When to seek care - actionable, not scary */}
                  {stage.whenToSeekCare && (
                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                      <p className="text-sm font-medium text-amber-800 mb-3 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4" />
                        When to seek care
                      </p>
                      {stage.whenToSeekCare.actionGuidance && (
                        <p className="text-sm text-amber-900 mb-3">{stage.whenToSeekCare.actionGuidance}</p>
                      )}
                      {stage.whenToSeekCare.urgentSigns && (
                        <div className="mb-2">
                          <p className="text-xs text-amber-600 mb-1">Contact your care team if you experience:</p>
                          <ul className="text-sm text-amber-800 space-y-1">
                            {stage.whenToSeekCare.urgentSigns.slice(0, 4).map((sign, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-amber-500 mt-1">•</span>
                                {sign}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {stage.whenToSeekCare.whoToContact && (
                        <p className="text-xs text-amber-700 mt-2 pt-2 border-t border-amber-200">
                          {stage.whenToSeekCare.whoToContact}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Legacy red flags support - but with softer framing */}
                  {!stage.whenToSeekCare && stage.clinicalMarkers?.redFlags && stage.clinicalMarkers.redFlags.length > 0 && (
                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                      <p className="text-sm font-medium text-amber-800 mb-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Signs to discuss with your care team
                      </p>
                      <ul className="text-sm text-amber-700 space-y-1">
                        {stage.clinicalMarkers.redFlags.slice(0, 3).map((flag, i) => (
                          <li key={i}>• {flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Right: Emotional state, conversations, barriers */}
                <div className="space-y-6">
                  {/* Emotional state - qualitative */}
                  {stage.emotional && (
                    <div
                      className="p-6 rounded-2xl"
                      style={{ backgroundColor: config.color }}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <p className="text-sm font-medium" style={{ color: config.accent }}>
                          Emotional Experience
                        </p>
                        <Heart className="w-4 h-4" style={{ color: config.accent }} />
                      </div>

                      {/* Qualitative stress description instead of bar */}
                      {(stage.emotional.stressDescription || stage.emotional.stressCategory) && (
                        <div className="mb-4">
                          <p className="text-sm text-stone-600 mb-2">
                            {stage.emotional.stressDescription ||
                             stressCategoryConfig[stage.emotional.stressCategory]?.label ||
                             'Stress level varies'}
                          </p>
                          {/* Visual indicator - but secondary to text */}
                          {stage.emotional.stressCategory && (
                            <div className="h-1.5 bg-white/50 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-1000"
                                style={{
                                  width: isVisible ? stressCategoryConfig[stage.emotional.stressCategory]?.width : '0%',
                                  backgroundColor: stressCategoryConfig[stage.emotional.stressCategory]?.color || config.accent,
                                }}
                              />
                            </div>
                          )}
                          {/* Legacy numeric support */}
                          {!stage.emotional.stressCategory && stage.emotional.stressLevel && (
                            <div className="h-1.5 bg-white/50 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-1000"
                                style={{
                                  width: isVisible ? `${(stage.emotional.stressLevel / 5) * 100}%` : '0%',
                                  backgroundColor: config.accent,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Emotions */}
                      {stage.emotional.primaryEmotions && (
                        <div className="flex flex-wrap gap-2 mb-4">
                          {stage.emotional.primaryEmotions.map((emotion, i) => (
                            <span
                              key={i}
                              className="text-xs px-2 py-1 bg-white/70 rounded-full text-stone-600"
                            >
                              {emotion}
                            </span>
                          ))}
                        </div>
                      )}

                      {(stage.emotional.narrativeSummary || stage.emotional.whatPatientsReport) && (
                        <p className="text-sm text-stone-600 italic">
                          "{stage.emotional.whatPatientsReport || stage.emotional.narrativeSummary}"
                        </p>
                      )}
                    </div>
                  )}

                  {/* Conversations to have - shared decision making */}
                  {stage.conversationsToHave && stage.conversationsToHave.length > 0 && (
                    <CollapsibleSection
                      title="Conversations with your care team"
                      icon={<MessageCircle className="w-4 h-4" />}
                      isExpanded={isSectionExpanded(stage.stageId, 'conversations')}
                      onToggle={() => toggleSection(stage.stageId, 'conversations')}
                      defaultExpanded={true}
                      color={config}
                    >
                      {stage.conversationsToHave.slice(0, 2).map((conv, i) => (
                        <div key={i} className="p-4 bg-stone-50 rounded-xl mb-3 last:mb-0">
                          <p className="text-sm font-medium text-stone-700 mb-2">
                            {conv.topic}
                          </p>
                          {conv.questionsToAsk && (
                            <div className="mb-2">
                              <p className="text-xs text-stone-400 mb-1">Questions you might ask:</p>
                              <ul className="text-sm text-stone-600 space-y-1">
                                {conv.questionsToAsk.slice(0, 3).map((q, j) => (
                                  <li key={j} className="flex items-start gap-2">
                                    <ChevronRight className="w-3 h-3 mt-1 flex-shrink-0 text-stone-400" />
                                    {q}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {conv.whatMatters && (
                            <p className="text-xs text-stone-500 mt-2 pt-2 border-t border-stone-200">
                              <strong>What matters:</strong> {conv.whatMatters}
                            </p>
                          )}
                        </div>
                      ))}
                    </CollapsibleSection>
                  )}

                  {/* Legacy decision points - reframed */}
                  {!stage.conversationsToHave && stage.decisionPoints && stage.decisionPoints.length > 0 && (
                    <CollapsibleSection
                      title="Key decisions at this stage"
                      icon={<Users className="w-4 h-4" />}
                      isExpanded={isSectionExpanded(stage.stageId, 'decisions')}
                      onToggle={() => toggleSection(stage.stageId, 'decisions')}
                      color={config}
                    >
                      {stage.decisionPoints.slice(0, 2).map((dp, i) => (
                        <div key={i} className="p-4 bg-stone-50 rounded-xl mb-3 last:mb-0">
                          <p className="text-sm font-medium text-stone-700 mb-2">
                            {dp.decision}
                          </p>
                          {dp.options && (
                            <div className="space-y-1">
                              {dp.options.slice(0, 2).map((opt, j) => (
                                <div key={j} className="flex items-center gap-2 text-xs text-stone-500">
                                  <ChevronRight className="w-3 h-3" />
                                  <span>{opt.option}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </CollapsibleSection>
                  )}

                  {/* Access barriers */}
                  {stage.accessBarriers && (
                    <CollapsibleSection
                      title="Potential barriers"
                      icon={<MapPin className="w-4 h-4" />}
                      isExpanded={isSectionExpanded(stage.stageId, 'barriers')}
                      onToggle={() => toggleSection(stage.stageId, 'barriers')}
                      color={config}
                    >
                      <div className="space-y-3">
                        {stage.accessBarriers.barriersForThisStage && (
                          <div>
                            <p className="text-xs text-stone-400 mb-2">Common challenges at this stage:</p>
                            <div className="flex flex-wrap gap-2">
                              {stage.accessBarriers.barriersForThisStage.map((barrier, i) => (
                                <span key={i} className="text-xs px-2 py-1 bg-stone-100 rounded-full text-stone-600">
                                  {barrier}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {stage.accessBarriers.workarounds && stage.accessBarriers.workarounds.length > 0 && (
                          <div className="pt-2 border-t border-stone-100">
                            <p className="text-xs text-green-600 mb-1">What may help:</p>
                            <ul className="text-sm text-stone-600 space-y-1">
                              {stage.accessBarriers.workarounds.map((tip, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="text-green-500">•</span>
                                  {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </CollapsibleSection>
                  )}

                  {/* Caregiver impact */}
                  {stage.caregiverImpact && (
                    <CollapsibleSection
                      title="For caregivers and loved ones"
                      icon={<HandHeart className="w-4 h-4" />}
                      isExpanded={isSectionExpanded(stage.stageId, 'caregiver')}
                      onToggle={() => toggleSection(stage.stageId, 'caregiver')}
                      color={config}
                    >
                      <div className="space-y-3">
                        {stage.caregiverImpact.burden && (
                          <p className="text-sm text-stone-600">{stage.caregiverImpact.burden}</p>
                        )}
                        {stage.caregiverImpact.howToHelp && (
                          <div className="p-3 bg-green-50 rounded-lg">
                            <p className="text-xs text-green-700 font-medium mb-1">How to support:</p>
                            <p className="text-sm text-green-800">{stage.caregiverImpact.howToHelp}</p>
                          </div>
                        )}
                      </div>
                    </CollapsibleSection>
                  )}
                </div>
              </div>

              {/* Care transitions */}
              {stage.careTransitions && stage.careTransitions.length > 0 && (
                <div className="mt-8 p-6 bg-stone-50 rounded-2xl">
                  <p className="text-sm text-stone-400 mb-4">Care transitions at this stage</p>
                  <div className="space-y-4">
                    {stage.careTransitions.map((transition, i) => (
                      <div key={i}>
                        <div className="flex items-center gap-3 text-sm mb-2">
                          <span className="px-3 py-1 bg-white rounded-lg text-stone-600">
                            {transition.from}
                          </span>
                          <ChevronRight className="w-4 h-4 text-stone-400" />
                          <span className="px-3 py-1 bg-white rounded-lg text-stone-600">
                            {transition.to}
                          </span>
                        </div>
                        {transition.howToAdvocate && (
                          <p className="text-xs text-stone-500 ml-2">
                            <strong>Tip:</strong> {transition.howToAdvocate}
                          </p>
                        )}
                        {transition.whatCanFallThroughCracks && transition.whatCanFallThroughCracks.length > 0 && (
                          <p className="text-xs text-amber-600 ml-2 mt-1">
                            Watch for: {transition.whatCanFallThroughCracks.slice(0, 2).join(', ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Evidence quality note */}
              {stage.supportingEvidence?.confidenceNote && (
                <p className="mt-4 text-xs text-stone-400 italic">
                  {stage.supportingEvidence.confidenceNote}
                </p>
              )}

              {/* Connector line to next stage */}
              {index < journeyStages.length - 1 && (
                <div className="flex justify-center mt-16">
                  <div
                    className="w-px h-24"
                    style={{
                      background: `linear-gradient(to bottom, ${config.accent}40, transparent)`,
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Uncertainty acknowledgment at end */}
      {journey?.uncertaintyAcknowledgment && (
        <div className="max-w-4xl mx-auto px-6 mt-16">
          <div className="bg-stone-100 rounded-2xl p-6">
            <h4 className="font-medium text-stone-700 mb-4">What we know and don't know</h4>
            <div className="grid md:grid-cols-2 gap-6 text-sm">
              {journey.uncertaintyAcknowledgment.whatWeKnowWell && (
                <div>
                  <p className="text-stone-500 mb-2">Areas with stronger evidence:</p>
                  <ul className="space-y-1 text-stone-600">
                    {journey.uncertaintyAcknowledgment.whatWeKnowWell.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {journey.uncertaintyAcknowledgment.whatWeKnowLess && (
                <div>
                  <p className="text-stone-500 mb-2">Areas needing more research:</p>
                  <ul className="space-y-1 text-stone-600">
                    {journey.uncertaintyAcknowledgment.whatWeKnowLess.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {journey.uncertaintyAcknowledgment.individualVariation && (
              <p className="text-xs text-stone-500 mt-4 pt-4 border-t border-stone-200">
                {journey.uncertaintyAcknowledgment.individualVariation}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// Collapsible section component for progressive disclosure
function CollapsibleSection({ title, icon, children, isExpanded, onToggle, defaultExpanded = false, color }) {
  const expanded = isExpanded ?? defaultExpanded;

  return (
    <div className="border border-stone-100 rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-stone-50 transition-colors"
      >
        <span className="text-sm text-stone-600 flex items-center gap-2">
          {icon}
          {title}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-stone-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="px-4 pb-4 pt-0">
          {children}
        </div>
      )}
    </div>
  );
}

export default JourneyNarrative;
