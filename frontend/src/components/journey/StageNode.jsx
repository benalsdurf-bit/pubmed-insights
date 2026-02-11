import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Clock, AlertCircle, Heart, FileText } from 'lucide-react';

function StageNode({ data, selected }) {
  const {
    stageName,
    stageId,
    description,
    timing,
    emotional,
    breakoutFlags,
    evidence,
    color,
  } = data;

  // Stress level indicator
  const stressLevel = emotional?.stressLevel || 0;
  const stressColor = stressLevel <= 2 ? 'bg-green-500' : stressLevel <= 3 ? 'bg-yellow-500' : 'bg-red-500';

  return (
    <>
      <Handle type="target" position={Position.Left} className="w-3 h-3" />

      <div
        className={`
          rounded-xl border-2 p-4 min-w-[200px] max-w-[220px] cursor-pointer
          transition-all duration-200 hover:shadow-lg
          ${selected ? 'ring-2 ring-blue-500 ring-offset-2' : ''}
        `}
        style={{
          backgroundColor: color,
          borderColor: selected ? '#3b82f6' : 'rgba(0,0,0,0.1)',
        }}
      >
        {/* Stage Name */}
        <h3 className="font-semibold text-slate-800 text-sm mb-1">
          {stageName}
        </h3>

        {/* Brief Description */}
        <p className="text-xs text-slate-600 mb-3 line-clamp-2">
          {description}
        </p>

        {/* Metrics Row */}
        <div className="flex items-center gap-3 text-xs text-slate-500">
          {/* Timing */}
          {timing?.typicalDuration && (
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{timing.typicalDuration}</span>
            </div>
          )}

          {/* Evidence count */}
          {evidence?.pmids && (
            <div className="flex items-center gap-1">
              <FileText className="w-3 h-3" />
              <span>{evidence.pmids.length}</span>
            </div>
          )}
        </div>

        {/* Stress Level Bar */}
        {stressLevel > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="flex items-center gap-1">
                <Heart className="w-3 h-3" />
                Stress
              </span>
              <span>{stressLevel}/5</span>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full ${stressColor} rounded-full transition-all`}
                style={{ width: `${(stressLevel / 5) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Primary Emotions */}
        {emotional?.primaryEmotions && emotional.primaryEmotions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {emotional.primaryEmotions.slice(0, 3).map((emotion, i) => (
              <span
                key={i}
                className="text-xs px-1.5 py-0.5 bg-white/50 rounded text-slate-600"
              >
                {emotion}
              </span>
            ))}
          </div>
        )}

        {/* Breakout Indicators */}
        {breakoutFlags && breakoutFlags.length > 0 && (
          <div className="mt-3 pt-2 border-t border-black/10">
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <AlertCircle className="w-3 h-3 text-blue-500" />
              <span>{breakoutFlags.length} interactive {breakoutFlags.length === 1 ? 'tool' : 'tools'}</span>
            </div>
          </div>
        )}
      </div>

      <Handle type="source" position={Position.Right} className="w-3 h-3" />
    </>
  );
}

export default memo(StageNode);
