import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const stageLabels = {
  symptom_onset: 'Onset',
  care_seeking: 'Seeking Care',
  diagnostic_workup: 'Workup',
  diagnosis: 'Diagnosis',
  treatment_initiation: 'Treatment',
  treatment_optimization: 'Optimization',
  maintenance: 'Maintenance',
  relapse: 'Relapse',
};

const emotionColors = {
  anxiety: '#fbbf24',
  fear: '#ef4444',
  frustration: '#f97316',
  anger: '#dc2626',
  hope: '#22c55e',
  relief: '#06b6d4',
  uncertainty: '#a855f7',
  depression: '#64748b',
};

function EmotionalArcViz({ data, condition, comparisons = [] }) {
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [showComparisons, setShowComparisons] = useState(true);

  // Responsive dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const { width } = containerRef.current.getBoundingClientRect();
        setDimensions({ width: Math.min(width, 900), height: 420 });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // D3 visualization
  useEffect(() => {
    if (!svgRef.current || !data?.emotionalArc) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 40, right: 40, bottom: 80, left: 60 };
    const width = dimensions.width - margin.left - margin.right;
    const height = dimensions.height - margin.top - margin.bottom;

    const g = svg
      .attr('width', dimensions.width)
      .attr('height', dimensions.height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Prepare data
    const primaryData = data.emotionalArc.map((stage, i) => ({
      stageId: stage.stageId,
      stageName: stage.stageName,
      x: i,
      stress: stage.stressLevel || 3,
      emotions: stage.primaryEmotions || [],
      narrative: stage.narrativeSummary,
    }));

    const stages = primaryData.map((d) => d.stageId);

    // Scales
    const x = d3.scalePoint().domain(stages).range([0, width]).padding(0.5);
    const y = d3.scaleLinear().domain([0, 5.5]).range([height, 0]);

    // Gradient background
    const defs = svg.append('defs');

    const gradient = defs
      .append('linearGradient')
      .attr('id', 'stress-bg-gradient')
      .attr('x1', '0%')
      .attr('y1', '100%')
      .attr('x2', '0%')
      .attr('y2', '0%');

    gradient.append('stop').attr('offset', '0%').attr('stop-color', '#22c55e').attr('stop-opacity', 0.05);
    gradient.append('stop').attr('offset', '40%').attr('stop-color', '#fbbf24').attr('stop-opacity', 0.08);
    gradient.append('stop').attr('offset', '100%').attr('stop-color', '#ef4444').attr('stop-opacity', 0.1);

    // Background rect
    g.append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'url(#stress-bg-gradient)')
      .attr('rx', 8);

    // Horizontal grid lines with labels
    const yLevels = [
      { value: 1, label: 'Minimal', color: '#22c55e' },
      { value: 2, label: 'Mild', color: '#84cc16' },
      { value: 3, label: 'Moderate', color: '#fbbf24' },
      { value: 4, label: 'High', color: '#f97316' },
      { value: 5, label: 'Severe', color: '#ef4444' },
    ];

    yLevels.forEach((level) => {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', y(level.value))
        .attr('y2', y(level.value))
        .attr('stroke', level.color)
        .attr('stroke-opacity', 0.2)
        .attr('stroke-dasharray', '4,4');

      g.append('text')
        .attr('x', -10)
        .attr('y', y(level.value))
        .attr('text-anchor', 'end')
        .attr('dominant-baseline', 'middle')
        .attr('font-size', 10)
        .attr('fill', level.color)
        .attr('opacity', 0.7)
        .text(level.label);
    });

    // X axis labels
    g.selectAll('.stage-label')
      .data(primaryData)
      .enter()
      .append('text')
      .attr('class', 'stage-label')
      .attr('x', (d) => x(d.stageId))
      .attr('y', height + 30)
      .attr('text-anchor', 'middle')
      .attr('font-size', 11)
      .attr('fill', '#64748b')
      .text((d) => stageLabels[d.stageId] || d.stageName);

    // Line generator
    const line = d3
      .line()
      .x((d) => x(d.stageId))
      .y((d) => y(d.stress))
      .curve(d3.curveMonotoneX);

    // Area generator
    const area = d3
      .area()
      .x((d) => x(d.stageId))
      .y0(height)
      .y1((d) => y(d.stress))
      .curve(d3.curveMonotoneX);

    // Draw comparison lines first (if showing)
    if (showComparisons && comparisons.length > 0) {
      const compColors = ['#94a3b8', '#cbd5e1'];

      comparisons.forEach((comp, compIndex) => {
        if (!comp.emotionalArc?.emotionalArc) return;

        const compData = comp.emotionalArc.emotionalArc.map((stage, i) => ({
          stageId: stage.stageId,
          stress: stage.stressLevel || 3,
        }));

        // Line
        g.append('path')
          .datum(compData)
          .attr('fill', 'none')
          .attr('stroke', compColors[compIndex])
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '6,4')
          .attr('opacity', 0.6)
          .attr('d', line);

        // Small dots
        g.selectAll(`.comp-dot-${compIndex}`)
          .data(compData)
          .enter()
          .append('circle')
          .attr('cx', (d) => x(d.stageId))
          .attr('cy', (d) => y(d.stress))
          .attr('r', 4)
          .attr('fill', compColors[compIndex])
          .attr('opacity', 0.6);
      });
    }

    // Draw primary area
    g.append('path')
      .datum(primaryData)
      .attr('fill', '#3b82f6')
      .attr('fill-opacity', 0.1)
      .attr('d', area);

    // Draw primary line with animation
    const pathLine = g
      .append('path')
      .datum(primaryData)
      .attr('fill', 'none')
      .attr('stroke', '#3b82f6')
      .attr('stroke-width', 3)
      .attr('stroke-linecap', 'round')
      .attr('d', line);

    // Animate line
    const totalLength = pathLine.node().getTotalLength();
    pathLine
      .attr('stroke-dasharray', `${totalLength} ${totalLength}`)
      .attr('stroke-dashoffset', totalLength)
      .transition()
      .duration(1500)
      .ease(d3.easeQuadOut)
      .attr('stroke-dashoffset', 0);

    // Data points with animation
    g.selectAll('.data-point')
      .data(primaryData)
      .enter()
      .append('circle')
      .attr('class', 'data-point')
      .attr('cx', (d) => x(d.stageId))
      .attr('cy', (d) => y(d.stress))
      .attr('r', 0)
      .attr('fill', '#3b82f6')
      .attr('stroke', 'white')
      .attr('stroke-width', 3)
      .attr('cursor', 'pointer')
      .on('mouseenter', (event, d) => {
        d3.select(event.target).transition().duration(200).attr('r', 10);
        setHoveredPoint({ ...d, x: event.pageX, y: event.pageY });
      })
      .on('mouseleave', (event) => {
        d3.select(event.target).transition().duration(200).attr('r', 7);
        setHoveredPoint(null);
      })
      .transition()
      .delay((_, i) => 1500 + i * 100)
      .duration(300)
      .attr('r', 7);

    // Emotion indicators at each point
    primaryData.forEach((d, i) => {
      if (d.emotions.length > 0) {
        const topEmotion = d.emotions[0];
        const color = emotionColors[topEmotion] || '#94a3b8';

        g.append('circle')
          .attr('cx', x(d.stageId))
          .attr('cy', y(d.stress) - 20)
          .attr('r', 0)
          .attr('fill', color)
          .attr('opacity', 0.8)
          .transition()
          .delay(1800 + i * 100)
          .duration(300)
          .attr('r', 4);
      }
    });
  }, [data, dimensions, comparisons, showComparisons]);

  // Legend for comparisons
  const hasComparisons = comparisons && comparisons.length > 0;

  return (
    <div ref={containerRef} className="relative">
      {/* Legend */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-1 bg-blue-500 rounded" />
            <span className="text-sm text-stone-600 capitalize">{condition}</span>
          </div>

          {hasComparisons && showComparisons && (
            <>
              {comparisons.slice(0, 2).map((comp, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div
                    className="w-8 h-0.5 rounded"
                    style={{
                      backgroundColor: i === 0 ? '#94a3b8' : '#cbd5e1',
                      backgroundImage: 'repeating-linear-gradient(90deg, currentColor, currentColor 6px, transparent 6px, transparent 10px)',
                    }}
                  />
                  <span className="text-sm text-stone-400 capitalize">{comp.condition}</span>
                </div>
              ))}
            </>
          )}
        </div>

        {hasComparisons && (
          <button
            onClick={() => setShowComparisons(!showComparisons)}
            className="text-sm text-stone-500 hover:text-stone-700 transition-colors"
          >
            {showComparisons ? 'Hide comparisons' : 'Show comparisons'}
          </button>
        )}
      </div>

      {/* Chart */}
      <svg ref={svgRef} className="w-full" />

      {/* Tooltip */}
      {hoveredPoint && (
        <div
          className="fixed z-50 bg-white rounded-xl shadow-xl border border-stone-100 p-4 max-w-xs pointer-events-none"
          style={{
            left: Math.min(hoveredPoint.x + 15, window.innerWidth - 280),
            top: hoveredPoint.y - 10,
          }}
        >
          <p className="font-medium text-stone-800 mb-1">
            {stageLabels[hoveredPoint.stageId] || hoveredPoint.stageName}
          </p>
          <p className="text-2xl font-light text-stone-800 mb-2">
            {hoveredPoint.stress}<span className="text-sm text-stone-400">/5 stress</span>
          </p>

          {hoveredPoint.emotions.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {hoveredPoint.emotions.map((emotion, i) => (
                <span
                  key={i}
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: `${emotionColors[emotion] || '#94a3b8'}20`,
                    color: emotionColors[emotion] || '#64748b',
                  }}
                >
                  {emotion}
                </span>
              ))}
            </div>
          )}

          {hoveredPoint.narrative && (
            <p className="text-xs text-stone-500 italic line-clamp-3">
              "{hoveredPoint.narrative}"
            </p>
          )}
        </div>
      )}

      {/* Insights below chart */}
      {data?.overallEmotionalThemes && data.overallEmotionalThemes.length > 0 && (
        <div className="mt-8 grid md:grid-cols-2 gap-6">
          <div className="p-6 bg-stone-50 rounded-2xl">
            <p className="text-sm uppercase tracking-widest text-stone-400 mb-3">
              Key Emotional Themes
            </p>
            <ul className="space-y-2">
              {data.overallEmotionalThemes.slice(0, 3).map((theme, i) => (
                <li key={i} className="text-sm text-stone-600">
                  {theme}
                </li>
              ))}
            </ul>
          </div>

          {data.emotionalPeaks && data.emotionalPeaks.length > 0 && (
            <div className="p-6 bg-red-50 rounded-2xl">
              <p className="text-sm uppercase tracking-widest text-red-400 mb-3">
                Emotional Peaks
              </p>
              <ul className="space-y-2">
                {data.emotionalPeaks.map((peak, i) => (
                  <li key={i} className="text-sm text-red-700">
                    <strong>{stageLabels[peak.stageId] || peak.stageId}:</strong> {peak.peakEmotion}
                    {peak.trigger && <span className="text-red-500"> — {peak.trigger}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default EmotionalArcViz;
