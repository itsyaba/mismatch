"use client";

import s from "./app.module.css";

export interface GraphNode {
  name: string;
  /** Data is flowing to this company in the state being shown. */
  active: boolean;
}

const W = 640;
const H = 440;
const CX = W / 2;
const CY = H / 2;

const monogram = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/**
 * The site in the middle, the companies it talks to around it.
 * A lit line means requests went to that company in the visit being shown.
 */
export function Graph({ site, nodes, label }: { site: string; nodes: GraphNode[]; label: string }) {
  const count = nodes.length;
  const placed = nodes.map((node, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(count, 1)) * Math.PI * 2 + (count % 2 === 0 ? Math.PI / count : 0);
    return { ...node, x: CX + Math.cos(angle) * 240, y: CY + Math.sin(angle) * 160 };
  });
  const live = nodes.filter((node) => node.active).length;

  return (
    <svg className={s.graph} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <ellipse className={s.graphOrbit} cx={CX} cy={CY} rx={240} ry={160} />
      {placed.map((node) => (
        <g key={node.name} className={node.active ? s.linkOn : s.linkOff}>
          <line x1={CX} y1={CY} x2={node.x} y2={node.y} />
          {node.active && (
            <circle r="4" className={s.packet}>
              <animateMotion dur="1.6s" repeatCount="indefinite" path={`M${CX},${CY} L${node.x},${node.y}`} />
            </circle>
          )}
        </g>
      ))}
      {placed.map((node) => (
        <g key={node.name} className={node.active ? s.nodeOn : s.nodeOff} transform={`translate(${node.x} ${node.y})`}>
          <circle r="26" />
          <text className={s.nodeMono} textAnchor="middle" dy="0.35em">
            {monogram(node.name)}
          </text>
          <text className={s.nodeLabel} textAnchor="middle" y={node.y > CY ? 48 : -38}>
            {node.name}
          </text>
        </g>
      ))}
      <g transform={`translate(${CX} ${CY})`} className={live > 0 ? s.coreOn : s.coreOff}>
        <rect x="-78" y="-30" width="156" height="60" rx="30" />
        <text className={s.coreText} textAnchor="middle" dy="0.35em">
          {site.length > 18 ? `${site.slice(0, 17)}…` : site}
        </text>
      </g>
    </svg>
  );
}
