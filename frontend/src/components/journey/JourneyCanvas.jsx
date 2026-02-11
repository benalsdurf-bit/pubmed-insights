import { useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import StageNode from './StageNode';
import TransitionEdge from './TransitionEdge';

// Register custom node and edge types
const nodeTypes = {
  stageNode: StageNode,
};

const edgeTypes = {
  transitionEdge: TransitionEdge,
};

// Stage color mapping
const stageColors = {
  symptom_onset: '#fef3c7',
  care_seeking: '#dbeafe',
  diagnostic_workup: '#e0e7ff',
  diagnosis: '#fce7f3',
  treatment_initiation: '#d1fae5',
  treatment_optimization: '#ccfbf1',
  maintenance: '#f0fdf4',
  relapse: '#fee2e2',
};

function JourneyCanvas({ nodes: initialNodes, edges: initialEdges, metadata, onStageClick }) {
  // Process nodes to add colors and click handlers
  const processedNodes = useMemo(() => {
    return initialNodes.map((node, index) => ({
      ...node,
      position: { x: index * 280 + 50, y: 150 },
      data: {
        ...node.data,
        color: stageColors[node.data.stageId] || '#f1f5f9',
        onClick: () => onStageClick(node.data),
      },
    }));
  }, [initialNodes, onStageClick]);

  const [nodes, setNodes, onNodesChange] = useNodesState(processedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onNodeClick = useCallback((event, node) => {
    if (node.data.onClick) {
      node.data.onClick();
    }
  }, []);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden" style={{ height: '500px' }}>
      {/* Journey Header */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900">
              Patient Journey: {metadata?.condition}
            </h3>
            <p className="text-sm text-slate-500">
              Pattern: {metadata?.chronicityPattern || 'N/A'}
              {metadata?.overallTimeline?.symptomTodiagnosis && (
                <span className="ml-3">
                  Diagnosis delay: {metadata.overallTimeline.symptomTodiagnosis.typical}
                </span>
              )}
            </p>
          </div>
          <div className="text-sm text-slate-400">
            Click a stage for details
          </div>
        </div>
      </div>

      {/* React Flow Canvas */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.5}
        maxZoom={1.5}
        attributionPosition="bottom-left"
      >
        <Background color="#e2e8f0" gap={16} />
        <Controls className="bg-white border border-slate-200 rounded-lg" />
        <MiniMap
          nodeColor={(node) => stageColors[node.data?.stageId] || '#cbd5e1'}
          className="bg-white border border-slate-200 rounded-lg"
        />
      </ReactFlow>

      {/* Care Gaps Legend */}
      {metadata?.careGaps && metadata.careGaps.length > 0 && (
        <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur rounded-lg border border-slate-200 p-3 max-w-xs">
          <h4 className="text-xs font-semibold text-slate-700 mb-2">Care Gaps Identified</h4>
          <ul className="space-y-1">
            {metadata.careGaps.slice(0, 3).map((gap, i) => (
              <li key={i} className="text-xs text-slate-600 flex items-start gap-1">
                <span className="text-amber-500 mt-0.5">!</span>
                <span>{gap.gapDescription}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default JourneyCanvas;
