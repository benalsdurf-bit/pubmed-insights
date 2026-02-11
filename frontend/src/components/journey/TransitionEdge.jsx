import { memo } from 'react';
import { getBezierPath, EdgeLabelRenderer } from '@xyflow/react';

function TransitionEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  data,
  style,
  animated,
}) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isRelapseLoop = data?.isRelapseLoop;
  const hasGaps = data?.transitions?.some(t => t.coordinationGaps?.length > 0);

  return (
    <>
      <path
        id={id}
        className="react-flow__edge-path"
        d={edgePath}
        strokeWidth={2}
        stroke={isRelapseLoop ? '#ef4444' : hasGaps ? '#f59e0b' : '#94a3b8'}
        strokeDasharray={isRelapseLoop ? '5,5' : hasGaps ? '3,3' : 'none'}
        fill="none"
        style={style}
      />

      {/* Animated flow indicator */}
      {animated && (
        <circle r="4" fill="#ef4444">
          <animateMotion dur="2s" repeatCount="indefinite" path={edgePath} />
        </circle>
      )}

      {/* Edge Label */}
      {label && (
        <EdgeLabelRenderer>
          <div
            className="absolute bg-white px-2 py-1 rounded border border-slate-200 text-xs text-slate-600 shadow-sm pointer-events-none"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
          >
            {label}
            {hasGaps && (
              <span className="ml-1 text-amber-500" title="Care coordination gaps identified">
                !
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export default memo(TransitionEdge);
