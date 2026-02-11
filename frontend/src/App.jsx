import { useState, useCallback, useEffect, useRef } from 'react';
import { Search, ChevronDown, ExternalLink, ArrowRight, User, Stethoscope, Info } from 'lucide-react';
import JourneyNarrative from './components/journey/JourneyNarrative';
import EmotionalArcViz from './components/breakouts/EmotionalArcViz';
import ComparisonInsights from './components/breakouts/ComparisonInsights';

const API_BASE = '/api';

// Audience context for different views
const AUDIENCE_CONTEXT = {
  patient: {
    label: 'Patient & Family',
    description: 'Plain language, emotional support focus, actionable guidance',
    icon: User,
  },
  clinician: {
    label: 'Clinician',
    description: 'Clinical terminology, evidence citations, decision support',
    icon: Stethoscope,
  },
};

function App() {
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [audience, setAudience] = useState('patient'); // 'patient' or 'clinician'
  const contentRef = useRef(null);

  // Track scroll progress for animations
  useEffect(() => {
    const handleScroll = () => {
      if (!contentRef.current) return;
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      const progress = scrollTop / (scrollHeight - clientHeight);
      setScrollProgress(Math.min(1, Math.max(0, progress)));
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearch = useCallback(async (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;

    setLoading(true);
    setError(null);
    setAnalysis(null);

    try {
      setLoadingStage('Searching PubMed papers...');
      await new Promise(r => setTimeout(r, 500));

      setLoadingStage('Building patient journey...');
      const response = await fetch(
        `${API_BASE}/full-analysis/${encodeURIComponent(searchInput.trim())}`
      );

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || err.error);
      }

      setLoadingStage('Analyzing emotional patterns...');
      const data = await response.json();

      setLoadingStage('Finding similar conditions...');
      await new Promise(r => setTimeout(r, 300));

      setAnalysis(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingStage('');
    }
  }, [searchInput]);

  return (
    <div className="min-h-screen bg-stone-50" ref={contentRef}>
      {/* Hero Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden">
        {/* Subtle background gradient */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: 'radial-gradient(ellipse at 50% 0%, #dbeafe 0%, transparent 50%)',
          }}
        />

        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <h1 className="font-serif text-5xl md:text-7xl font-light text-stone-800 mb-6 tracking-tight">
            Patient Journey
            <span className="block text-blue-600">Insights</span>
          </h1>

          <p className="text-xl text-stone-500 mb-12 font-light leading-relaxed max-w-xl mx-auto">
            Explore the emotional and clinical landscape of medical conditions
            through research-backed visualization
          </p>

          {/* Search */}
          <form onSubmit={handleSearch} className="relative max-w-lg mx-auto">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Enter a condition..."
              className="w-full px-6 py-5 text-lg bg-white border-0 rounded-2xl shadow-lg shadow-stone-200/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-stone-800 placeholder:text-stone-400"
            />
            <button
              type="submit"
              disabled={loading || !searchInput.trim()}
              className="absolute right-3 top-1/2 -translate-y-1/2 px-6 py-3 bg-stone-900 text-white rounded-xl hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm font-medium"
            >
              {loading ? 'Analyzing...' : 'Explore'}
            </button>
          </form>

          {/* Example conditions */}
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <span className="text-sm text-stone-400">Try:</span>
            {['recurrent pericarditis', 'ulcerative colitis', 'migraine'].map((c) => (
              <button
                key={c}
                onClick={() => setSearchInput(c)}
                className="text-sm text-stone-500 hover:text-blue-600 transition-colors"
              >
                {c}
              </button>
            ))}
          </div>

          {/* Audience toggle */}
          <div className="mt-12 flex items-center justify-center gap-2">
            <span className="text-xs text-stone-400">View for:</span>
            <div className="flex bg-stone-100 rounded-lg p-1">
              {Object.entries(AUDIENCE_CONTEXT).map(([key, config]) => {
                const Icon = config.icon;
                return (
                  <button
                    key={key}
                    onClick={() => setAudience(key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm transition-all ${
                      audience === key
                        ? 'bg-white shadow-sm text-stone-800'
                        : 'text-stone-500 hover:text-stone-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {config.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        {analysis && (
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 animate-bounce">
            <ChevronDown className="w-6 h-6 text-stone-400" />
          </div>
        )}
      </section>

      {/* Loading State */}
      {loading && (
        <section className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 border-2 border-stone-200 border-t-blue-500 rounded-full animate-spin mx-auto mb-6" />
            <p className="text-stone-500 font-light">{loadingStage}</p>
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <section className="py-24 px-6">
          <div className="max-w-lg mx-auto bg-red-50 rounded-2xl p-8 text-center">
            <p className="text-red-700 mb-4">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-sm text-red-600 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Analysis Results */}
      {analysis && (
        <>
          {/* Condition Header */}
          <section className="py-24 px-6 bg-white border-y border-stone-100">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-baseline gap-4 mb-8">
                <span className="text-sm uppercase tracking-widest text-stone-400">
                  {analysis.journeyRaw?.conditionCategory || 'Condition'}
                </span>
                <span className="text-sm text-stone-300">|</span>
                <span className="text-sm text-stone-400">
                  {analysis.journeyRaw?.chronicityPattern || 'Unknown pattern'}
                </span>
              </div>

              <h2 className="font-serif text-4xl md:text-5xl text-stone-800 mb-6 capitalize">
                {analysis.condition}
              </h2>

              <p className="text-xl text-stone-500 font-light leading-relaxed max-w-2xl">
                {analysis.journeyRaw?.journeyStages?.[0]?.description ||
                  'A comprehensive analysis of the patient journey through diagnosis, treatment, and management.'}
              </p>

              {/* Key metrics */}
              <div className="grid grid-cols-3 gap-8 mt-12 pt-12 border-t border-stone-100">
                <div>
                  <p className="text-3xl font-light text-stone-800">
                    {analysis.journeyRaw?.overallTimeline?.symptomTodiagnosis?.typical || '—'}
                  </p>
                  <p className="text-sm text-stone-400 mt-1">Typical diagnostic delay</p>
                </div>
                <div>
                  <p className="text-3xl font-light text-stone-800">
                    {analysis.journeyRaw?.journeyStages?.length || 8}
                  </p>
                  <p className="text-sm text-stone-400 mt-1">Journey stages</p>
                </div>
                <div>
                  <p className="text-3xl font-light text-stone-800">
                    {analysis.similarConditions?.length || 0}
                  </p>
                  <p className="text-sm text-stone-400 mt-1">Similar conditions found</p>
                </div>
              </div>
            </div>
          </section>

          {/* Journey Narrative - Scrollytelling */}
          <JourneyNarrative
            journey={analysis.journeyRaw}
            stages={analysis.journey?.nodes || []}
          />

          {/* Emotional Arc Section */}
          {analysis.emotionalArc && (
            <section className="py-24 px-6 bg-gradient-to-b from-white to-blue-50/30">
              <div className="max-w-5xl mx-auto">
                <div className="text-center mb-16">
                  <span className="text-sm uppercase tracking-widest text-blue-500 mb-4 block">
                    Emotional Landscape
                  </span>
                  <h2 className="font-serif text-3xl md:text-4xl text-stone-800 mb-4">
                    The Patient Experience
                  </h2>
                  <p className="text-stone-500 font-light max-w-xl mx-auto">
                    How stress and emotions evolve across the journey, from first symptoms
                    through long-term management
                  </p>
                </div>

                <EmotionalArcViz
                  data={analysis.emotionalArc}
                  condition={analysis.condition}
                  comparisons={analysis.comparisons}
                />
              </div>
            </section>
          )}

          {/* Similar Conditions */}
          {analysis.similarConditions && analysis.similarConditions.length > 0 && (
            <section className="py-24 px-6 bg-white">
              <div className="max-w-5xl mx-auto">
                <div className="text-center mb-16">
                  <span className="text-sm uppercase tracking-widest text-stone-400 mb-4 block">
                    Comparable Journeys
                  </span>
                  <h2 className="font-serif text-3xl md:text-4xl text-stone-800 mb-4">
                    Conditions with Similar Patterns
                  </h2>
                  <p className="text-stone-500 font-light max-w-xl mx-auto">
                    Automatically identified conditions that share journey characteristics—
                    diagnostic challenges, emotional burden, or care coordination needs
                  </p>
                </div>

                <ComparisonInsights
                  primary={analysis.condition}
                  primaryProfile={analysis.profile}
                  similar={analysis.similarConditions}
                  comparisons={analysis.comparisons}
                />
              </div>
            </section>
          )}

          {/* Care Gaps */}
          {analysis.journeyRaw?.careGaps && analysis.journeyRaw.careGaps.length > 0 && (
            <section className="py-24 px-6 bg-stone-100/50">
              <div className="max-w-4xl mx-auto">
                <div className="text-center mb-16">
                  <span className="text-sm uppercase tracking-widest text-amber-600 mb-4 block">
                    Opportunities
                  </span>
                  <h2 className="font-serif text-3xl md:text-4xl text-stone-800 mb-4">
                    Care Gaps Identified
                  </h2>
                </div>

                <div className="space-y-6">
                  {analysis.journeyRaw.careGaps.map((gap, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl p-8 shadow-sm"
                    >
                      <div className="flex items-start gap-6">
                        <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-amber-600 font-medium">{i + 1}</span>
                        </div>
                        <div>
                          <h3 className="text-lg font-medium text-stone-800 mb-2">
                            {gap.gapLocation}
                          </h3>
                          <p className="text-stone-500 mb-4">{gap.gapDescription}</p>
                          {gap.potentialSolutions && (
                            <div className="flex flex-wrap gap-2">
                              {gap.potentialSolutions.map((solution, j) => (
                                <span
                                  key={j}
                                  className="text-sm px-3 py-1 bg-stone-100 text-stone-600 rounded-full"
                                >
                                  {solution}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Footer */}
          <footer className="py-16 px-6 bg-stone-900 text-stone-400">
            <div className="max-w-4xl mx-auto">
              {/* AI disclaimer */}
              <div className="bg-stone-800 rounded-xl p-6 mb-8">
                <div className="flex items-start gap-4">
                  <Info className="w-5 h-5 text-stone-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="text-stone-300 mb-2">
                      <strong>AI-Generated Content Notice</strong>
                    </p>
                    <p className="text-stone-400 mb-2">
                      This journey map was synthesized by AI from {analysis.journeyRaw?.paperCount || 'multiple'} published
                      research papers. While based on real research, the synthesis itself is AI-generated and should be
                      verified against primary sources.
                    </p>
                    <p className="text-stone-500">
                      This tool is for educational purposes only and does not constitute medical advice. Always consult
                      qualified healthcare providers for medical decisions.
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <p className="text-xs text-stone-500 mb-2">
                  Generated {new Date(analysis.generatedAt).toLocaleDateString()} using Gemini AI
                </p>
                <p className="text-xs text-stone-600">
                  Data source: PubMed Central Open Access
                </p>
              </div>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}

export default App;
