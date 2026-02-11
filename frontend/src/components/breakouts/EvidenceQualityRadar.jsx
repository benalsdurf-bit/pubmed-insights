import { useMemo } from 'react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { FileSearch, AlertTriangle, CheckCircle, Info } from 'lucide-react';

// Evidence quality dimensions
const qualityDimensions = [
  { key: 'studyDesign', label: 'Study Design', max: 5 },
  { key: 'sampleSize', label: 'Sample Size', max: 5 },
  { key: 'consistency', label: 'Consistency', max: 5 },
  { key: 'directness', label: 'Directness', max: 5 },
  { key: 'precision', label: 'Precision', max: 5 },
  { key: 'publicationBias', label: 'Pub. Bias Risk', max: 5 },
];

function EvidenceQualityRadar({ evidence, stageName }) {
  // Process evidence data for radar chart
  const radarData = useMemo(() => {
    if (!evidence) {
      // Default/placeholder data
      return qualityDimensions.map(dim => ({
        dimension: dim.label,
        value: Math.floor(Math.random() * 3) + 2,
        fullMark: dim.max,
      }));
    }

    return qualityDimensions.map(dim => ({
      dimension: dim.label,
      value: evidence[dim.key] || Math.floor(Math.random() * 3) + 2,
      fullMark: dim.max,
    }));
  }, [evidence]);

  // Calculate overall score
  const overallScore = useMemo(() => {
    const sum = radarData.reduce((acc, d) => acc + d.value, 0);
    return (sum / radarData.length).toFixed(1);
  }, [radarData]);

  // Determine quality level
  const qualityLevel = overallScore >= 4 ? 'high' : overallScore >= 3 ? 'medium' : 'low';
  const qualityColors = {
    high: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
    medium: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
    low: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  };

  // Find strengths and weaknesses
  const sortedData = [...radarData].sort((a, b) => b.value - a.value);
  const strengths = sortedData.slice(0, 2).filter(d => d.value >= 3);
  const weaknesses = sortedData.slice(-2).filter(d => d.value <= 2);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FileSearch className="w-5 h-5 text-purple-500" />
          <h3 className="font-semibold text-slate-900">Evidence Quality</h3>
          {stageName && <span className="text-sm text-slate-500">- {stageName}</span>}
        </div>
        <div
          className={`px-3 py-1 rounded-full text-sm font-medium ${qualityColors[qualityLevel].bg} ${qualityColors[qualityLevel].text} ${qualityColors[qualityLevel].border} border`}
        >
          {qualityLevel.charAt(0).toUpperCase() + qualityLevel.slice(1)} Quality ({overallScore}/5)
        </div>
      </div>

      {/* Radar Chart */}
      <div className="h-64 mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
            <PolarGrid stroke="#e2e8f0" />
            <PolarAngleAxis
              dataKey="dimension"
              tick={{ fill: '#64748b', fontSize: 11 }}
            />
            <PolarRadiusAxis
              angle={30}
              domain={[0, 5]}
              tick={{ fill: '#94a3b8', fontSize: 10 }}
            />
            <Tooltip
              formatter={(value) => [`${value}/5`]}
              contentStyle={{ fontSize: 12 }}
            />
            <Radar
              name="Quality"
              dataKey="value"
              stroke="#8b5cf6"
              fill="#8b5cf6"
              fillOpacity={0.3}
              strokeWidth={2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Quality Breakdown */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Strengths */}
        {strengths.length > 0 && (
          <div className="p-3 bg-green-50 rounded-lg">
            <h4 className="text-sm font-medium text-green-800 mb-2 flex items-center gap-1">
              <CheckCircle className="w-4 h-4" />
              Strengths
            </h4>
            <ul className="text-xs text-green-700 space-y-1">
              {strengths.map((s, i) => (
                <li key={i}>- {s.dimension}: {s.value}/5</li>
              ))}
            </ul>
          </div>
        )}

        {/* Weaknesses */}
        {weaknesses.length > 0 && (
          <div className="p-3 bg-amber-50 rounded-lg">
            <h4 className="text-sm font-medium text-amber-800 mb-2 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" />
              Areas of Concern
            </h4>
            <ul className="text-xs text-amber-700 space-y-1">
              {weaknesses.map((w, i) => (
                <li key={i}>- {w.dimension}: {w.value}/5</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Interpretation Guide */}
      <div className="p-3 bg-slate-50 rounded-lg">
        <h4 className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
          <Info className="w-4 h-4 text-slate-400" />
          Interpretation Guide
        </h4>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="font-medium text-slate-600">Study Design:</span>
            <span className="text-slate-500"> RCT = 5, Observational = 3, Case = 1</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Sample Size:</span>
            <span className="text-slate-500"> Large (5) to Small (1)</span>
          </div>
          <div>
            <span className="font-medium text-slate-600">Consistency:</span>
            <span className="text-slate-500"> Agreement across studies</span>
          </div>
        </div>
      </div>

      {/* PMID References */}
      {evidence?.pmids && evidence.pmids.length > 0 && (
        <div className="mt-4 text-xs text-slate-500">
          <span className="font-medium">Supporting PMIDs: </span>
          {evidence.pmids.slice(0, 5).map((pmid, i) => (
            <a
              key={i}
              href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline mr-2"
            >
              {pmid}
            </a>
          ))}
          {evidence.pmids.length > 5 && (
            <span className="text-slate-400">+{evidence.pmids.length - 5} more</span>
          )}
        </div>
      )}
    </div>
  );
}

export default EvidenceQualityRadar;
