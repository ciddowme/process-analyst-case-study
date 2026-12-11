#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BpmnModdle } from 'bpmn-moddle';

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('Usage: node scripts/check-layout.mjs <path/to/diagram.bpmn>');
  process.exit(1);
}

const targetPath = resolve(process.cwd(), fileArg);
if (!existsSync(targetPath)) {
  console.error(`Error: BPMN file not found: ${targetPath}`);
  process.exit(1);
}

function isFiniteBounds(b) {
  return (
    b != null &&
    Number.isFinite(b.x) &&
    Number.isFinite(b.y) &&
    Number.isFinite(b.width) &&
    Number.isFinite(b.height) &&
    b.width > 0 &&
    b.height > 0
  );
}

function isFinitePoint(p) {
  return p != null && Number.isFinite(p.x) && Number.isFinite(p.y);
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function rectsTouchOrOverlap(a, b) {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function isBoundaryEvent(el) {
  return el?.$type === 'bpmn:BoundaryEvent';
}

function isAttachedBoundaryPair(a, b) {
  return (
    (isBoundaryEvent(a.node) && a.node.attachedToRef?.id === b.id) ||
    (isBoundaryEvent(b.node) && b.node.attachedToRef?.id === a.id)
  );
}

function rectContains(outer, inner) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/**
 * Liang-Barsky segment-vs-closed-AABB intersection test.
 * Returns true if segment p0->p1 intersects, touches, or lies inside rect.
 */
function segmentIntersectsAABB(p0, p1, rect) {
  const rx1 = rect.x;
  const ry1 = rect.y;
  const rx2 = rect.x + rect.width;
  const ry2 = rect.y + rect.height;

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;

  let t0 = 0;
  let t1 = 1;

  const checks = [
    [-dx, p0.x - rx1],
    [dx, rx2 - p0.x],
    [-dy, p0.y - ry1],
    [dy, ry2 - p0.y]
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }

  return t0 <= t1;
}

function distPointToRect(p, rect) {
  const cx = Math.max(rect.x, Math.min(p.x, rect.x + rect.width));
  const cy = Math.max(rect.y, Math.min(p.y, rect.y + rect.height));
  return Math.hypot(p.x - cx, p.y - cy);
}

function distPointToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function segmentToRectDistance(p0, p1, rect) {
  if (segmentIntersectsAABB(p0, p1, rect)) return 0;
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x, y: rect.y + rect.height },
    { x: rect.x + rect.width, y: rect.y + rect.height }
  ];
  let minD = Math.min(distPointToRect(p0, rect), distPointToRect(p1, rect));
  for (const c of corners) {
    minD = Math.min(minD, distPointToSegment(c, p0, p1));
  }
  return minD;
}

function isFlowNodeOrDataStoreRef(el) {
  if (!el) return false;
  if (typeof el.$instanceOf === 'function' && el.$instanceOf('bpmn:FlowNode')) {
    return true;
  }
  return el.$type === 'bpmn:DataStoreReference';
}

const xml = readFileSync(targetPath, 'utf8');
const moddle = new BpmnModdle();

let definitions;
try {
  const res = await moddle.fromXML(xml);
  definitions = res.rootElement;
  if (res.warnings && res.warnings.length > 0) {
    const msgs = res.warnings.map((w) => w.message || String(w));
    console.error(`Layout check aborted due to XML parse warnings:\n- ${msgs.join('\n- ')}`);
    process.exit(1);
  }
} catch (err) {
  console.error(`Layout check failed to parse BPMN XML: ${err?.message || String(err)}`);
  process.exit(1);
}

const errors = [];
const diagrams = definitions.diagrams || [];
if (diagrams.length === 0 || !diagrams[0].plane) {
  console.error('Layout error: missing bpmndi:BPMNDiagram or bpmndi:BPMNPlane.');
  process.exit(1);
}

const planeElements = diagrams[0].plane.planeElement || [];
const shapes = [];
const edges = [];
const shapeByElemId = new Map();
const edgeByElemId = new Map();

for (const pe of planeElements) {
  if (pe.$type === 'bpmndi:BPMNShape') {
    shapes.push(pe);
    const elemId = pe.bpmnElement?.id;
    if (!elemId) {
      errors.push(`BPMNShape "${pe.id || '(unnamed)'}" does not reference a valid bpmnElement.`);
    } else if (shapeByElemId.has(elemId)) {
      errors.push(`Duplicate BPMNShape for element "${elemId}".`);
    } else {
      shapeByElemId.set(elemId, pe);
    }

    if (!isFiniteBounds(pe.bounds)) {
      errors.push(
        `BPMNShape "${pe.id || elemId || '(unnamed)'}" has invalid or non-positive dc:Bounds.`
      );
    }
  } else if (pe.$type === 'bpmndi:BPMNEdge') {
    edges.push(pe);
    const elemId = pe.bpmnElement?.id;
    if (!elemId) {
      errors.push(`BPMNEdge "${pe.id || '(unnamed)'}" does not reference a valid bpmnElement.`);
    } else if (edgeByElemId.has(elemId)) {
      errors.push(`Duplicate BPMNEdge for element "${elemId}".`);
    } else {
      edgeByElemId.set(elemId, pe);
    }

    const wps = pe.waypoint || [];
    if (wps.length < 2 || !wps.every(isFinitePoint)) {
      errors.push(
        `BPMNEdge "${pe.id || elemId || '(unnamed)'}" must have >= 2 valid finite di:waypoint points.`
      );
    }
  }
}

const rootElements = definitions.rootElements || [];
const collaborations = rootElements.filter((el) => el.$type === 'bpmn:Collaboration');
const processes = rootElements.filter((el) => el.$type === 'bpmn:Process');

const participants = collaborations.flatMap((c) => c.participants || []);
const messageFlows = collaborations.flatMap((c) => c.messageFlows || []);

// Map valid interaction targets (Participants + FlowNodes across processes)
const validInteractionIds = new Set();
for (const p of participants) {
  if (p.id) validInteractionIds.add(p.id);
}
for (const proc of processes) {
  for (const fe of proc.flowElements || []) {
    if (fe.id && typeof fe.$instanceOf === 'function' && fe.$instanceOf('bpmn:FlowNode')) {
      validInteractionIds.add(fe.id);
    }
  }
}

// 1. Check pool shapes and pairwise pool collisions
const poolEntries = [];
const whitePools = [];
const blackBoxIds = new Set();

for (const p of participants) {
  const shape = shapeByElemId.get(p.id);
  if (!shape || !isFiniteBounds(shape.bounds)) {
    errors.push(`Participant "${p.id}" is missing a valid BPMNShape with dc:Bounds.`);
    continue;
  }
  const entry = { id: p.id, participant: p, bounds: shape.bounds };
  poolEntries.push(entry);
  if (p.processRef) {
    whitePools.push(entry);
  } else {
    blackBoxIds.add(p.id);
  }
}

for (let i = 0; i < poolEntries.length; i += 1) {
  for (let j = i + 1; j < poolEntries.length; j += 1) {
    const a = poolEntries[i];
    const b = poolEntries[j];
    if (rectsOverlap(a.bounds, b.bounds)) {
      errors.push(`Pool collision: "${a.id}" overlaps with "${b.id}".`);
    }
  }
}

// 2. Check nodes inside each white pool (containment + no pairwise collisions)
for (const wp of whitePools) {
  const proc = wp.participant.processRef;
  const nodes = (proc.flowElements || []).filter(isFlowNodeOrDataStoreRef);
  const nodeShapes = [];

  for (const node of nodes) {
    const shape = shapeByElemId.get(node.id);
    if (!shape || !isFiniteBounds(shape.bounds)) {
      errors.push(`Process node "${node.id}" in "${proc.id}" is missing a valid BPMNShape.`);
      continue;
    }
    if (!rectContains(wp.bounds, shape.bounds)) {
      errors.push(
        `Containment violation: node "${node.id}" [${shape.bounds.x},${shape.bounds.y},${shape.bounds.width}x${shape.bounds.height}] lies outside white pool "${wp.id}" [${wp.bounds.x},${wp.bounds.y},${wp.bounds.width}x${wp.bounds.height}].`
      );
    }
    nodeShapes.push({ id: node.id, node, bounds: shape.bounds });
  }

  const shapeByNodeId = new Map(nodeShapes.map((entry) => [entry.id, entry]));

  for (const entry of nodeShapes) {
    if (!isBoundaryEvent(entry.node)) continue;
    const hostId = entry.node.attachedToRef?.id;
    const host = hostId ? shapeByNodeId.get(hostId) : null;
    if (!host) {
      errors.push(
        `BoundaryEvent "${entry.id}" in "${proc.id}" has missing or non-process attachedToRef "${hostId || ''}".`
      );
    } else if (!rectsTouchOrOverlap(entry.bounds, host.bounds)) {
      errors.push(
        `BoundaryEvent "${entry.id}" does not touch or overlap its attachedToRef "${host.id}".`
      );
    }
  }

  for (let i = 0; i < nodeShapes.length; i += 1) {
    for (let j = i + 1; j < nodeShapes.length; j += 1) {
      const a = nodeShapes[i];
      const b = nodeShapes[j];
      if (isAttachedBoundaryPair(a, b)) {
        continue;
      }
      if (rectsOverlap(a.bounds, b.bounds)) {
        errors.push(`Node collision inside "${wp.id}": "${a.id}" overlaps with "${b.id}".`);
      }
    }
  }
}

// 3 & 4. Check MessageFlow referential integrity, edge waypoints, and white-pool crossing
let externalFlowsChecked = 0;

for (const mf of messageFlows) {
  const srcId = mf.sourceRef?.id;
  const tgtId = mf.targetRef?.id;

  if (!srcId || !validInteractionIds.has(srcId)) {
    errors.push(`MessageFlow "${mf.id}" has missing or invalid sourceRef.`);
  }
  if (!tgtId || !validInteractionIds.has(tgtId)) {
    errors.push(`MessageFlow "${mf.id}" has missing or invalid targetRef.`);
  }

  const edge = edgeByElemId.get(mf.id);
  if (!edge) {
    errors.push(`MessageFlow "${mf.id}" has no corresponding bpmndi:BPMNEdge.`);
    continue;
  }

  const wps = edge.waypoint || [];
  if (wps.length < 2 || !wps.every(isFinitePoint)) {
    continue;
  }

  if (srcId && tgtId && blackBoxIds.has(srcId) && blackBoxIds.has(tgtId)) {
    externalFlowsChecked += 1;
    for (let i = 0; i < wps.length - 1; i += 1) {
      const p0 = wps[i];
      const p1 = wps[i + 1];
      for (const wp of whitePools) {
        if (segmentIntersectsAABB(p0, p1, wp.bounds)) {
          errors.push(
            `External MessageFlow "${mf.id}" (${srcId} -> ${tgtId}) segment #${i + 1} (${p0.x},${p0.y})->(${p1.x},${p1.y}) crosses white pool "${wp.id}".`
          );
        }
      }
    }
  }
}

// 5. Check minimum 8px buffer between SequenceFlow / MessageFlow segments and other elements' BPMNLabel bounds
const MIN_EDGE_LABEL_BUFFER_PX = 8;
const labelEntries = [];
for (const pe of planeElements) {
  const elemId = pe.bpmnElement?.id;
  const lb = pe.label?.bounds;
  if (elemId && isFiniteBounds(lb)) {
    labelEntries.push({ elemId, bounds: lb });
  }
}

const sequenceFlows = processes.flatMap((proc) =>
  (proc.flowElements || []).filter((fe) => fe.$type === 'bpmn:SequenceFlow')
);
for (const sf of sequenceFlows) {
  if (!edgeByElemId.has(sf.id)) {
    errors.push(`SequenceFlow "${sf.id}" has no corresponding bpmndi:BPMNEdge.`);
  }
}
const flowEdgesToCheck = [
  ...sequenceFlows.map((sf) => ({ kind: 'SequenceFlow', flow: sf })),
  ...messageFlows.map((mf) => ({ kind: 'MessageFlow', flow: mf }))
];

for (const { kind, flow } of flowEdgesToCheck) {
  const edge = edgeByElemId.get(flow.id);
  if (!edge) continue;
  const wps = edge.waypoint || [];
  if (wps.length < 2 || !wps.every(isFinitePoint)) continue;

  const srcId = flow.sourceRef?.id;
  const tgtId = flow.targetRef?.id;

  for (let i = 0; i < wps.length - 1; i += 1) {
    const p0 = wps[i];
    const p1 = wps[i + 1];
    for (const lbl of labelEntries) {
      if (lbl.elemId === flow.id) continue;
      if (i === 0 && srcId && lbl.elemId === srcId) continue;
      if (i === wps.length - 2 && tgtId && lbl.elemId === tgtId) continue;

      const dist = segmentToRectDistance(p0, p1, lbl.bounds);
      if (dist < MIN_EDGE_LABEL_BUFFER_PX - 1e-6) {
        errors.push(
          `${kind} "${flow.id}" segment #${i + 1} (${p0.x},${p0.y})->(${p1.x},${p1.y}) violates ${MIN_EDGE_LABEL_BUFFER_PX}px buffer against BPMNLabel of "${lbl.elemId}" (distance=${dist.toFixed(1)}px).`
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`Layout check FAILED with ${errors.length} violation(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Layout OK: shapes=${shapes.length}, edges=${edges.length}, pools=${poolEntries.length}, messageFlows=${messageFlows.length}, externalFlowsChecked=${externalFlowsChecked}`
);
