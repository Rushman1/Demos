// connections.js

import { createSvgElement } from './shapes.js';

// ==========================================
// GEOMETRY
// ==========================================

function getCenter(shape) {
  return {
    x: shape.x + shape.width / 2,
    y: shape.y + shape.height / 2,
  };
}

function getPolygonVertices(shape) {
  const { x, y, width, height } = shape;

  if (shape.type === 'triangle') {
    return [
      { x: x + width / 2, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ];
  }

  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

// Find where a ray from the shape's center intersects
// its boundary. Works for rectangles, triangles,
// and ellipses.

function getAttachmentPoint(shape, direction) {
  const center = getCenter(shape);

  const dx = direction.x;
  const dy = direction.y;

  if (dx === 0 && dy === 0) {
    return center;
  }

  if (shape.type === 'circle') {
    const rx = shape.width / 2;
    const ry = shape.height / 2;

    const scale = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));

    return {
      x: center.x + dx * scale,
      y: center.y + dy * scale,
    };
  }

  const vertices = getPolygonVertices(shape);

  let closest = null;
  let closestT = Infinity;

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];

    const ex = b.x - a.x;
    const ey = b.y - a.y;

    const qx = a.x - center.x;
    const qy = a.y - center.y;

    const cross = dx * ey - dy * ex;

    if (Math.abs(cross) < 0.000001) {
      continue;
    }

    const t = (qx * ey - qy * ex) / cross;
    const u = (qx * dy - qy * dx) / cross;

    if (t >= 0 && u >= 0 && u <= 1 && t < closestT) {
      closestT = t;

      closest = {
        x: center.x + dx * t,
        y: center.y + dy * t,
      };
    }
  }

  return closest ?? center;
}

// ==========================================
// CONNECTION ENDPOINTS
// ==========================================

function getConnectionEndpoints(source, target, style) {
  const a = getCenter(source);
  const b = getCenter(target);

  let dx = b.x - a.x;
  let dy = b.y - a.y;

  // Give overlapping centers a stable direction.
  if (dx === 0 && dy === 0) {
    dx = 1;
  }

  if (style === 'orthogonal') {
    // Prefer the axis with the greater separation.
    if (Math.abs(dx) >= Math.abs(dy)) {
      const direction = Math.sign(dx) || 1;

      return {
        start: getAttachmentPoint(source, {
          x: direction,
          y: 0,
        }),
        end: getAttachmentPoint(target, {
          x: -direction,
          y: 0,
        }),
        horizontal: true,
      };
    }

    const direction = Math.sign(dy) || 1;

    return {
      start: getAttachmentPoint(source, {
        x: 0,
        y: direction,
      }),
      end: getAttachmentPoint(target, {
        x: 0,
        y: -direction,
      }),
      horizontal: false,
    };
  }

  return {
    start: getAttachmentPoint(source, { x: dx, y: dy }),
    end: getAttachmentPoint(target, { x: -dx, y: -dy }),
    horizontal: Math.abs(dx) >= Math.abs(dy),
  };
}

// ==========================================
// PATH GENERATION
// ==========================================

export function getConnectionPath(connection, source, target) {
  const { start, end, horizontal } = getConnectionEndpoints(
    source,
    target,
    connection.style,
  );

  const x1 = start.x;
  const y1 = start.y;
  const x2 = end.x;
  const y2 = end.y;

  switch (connection.style) {
    case 'curved': {
      if (horizontal) {
        const midX = (x1 + x2) / 2;

        return `M ${x1} ${y1}
                        C ${midX} ${y1},
                          ${midX} ${y2},
                          ${x2} ${y2}`;
      }

      const midY = (y1 + y2) / 2;

      return `M ${x1} ${y1}
                    C ${x1} ${midY},
                      ${x2} ${midY},
                      ${x2} ${y2}`;
    }

    case 'orthogonal': {
      if (horizontal) {
        const midX = (x1 + x2) / 2;

        return `M ${x1} ${y1}
                        H ${midX}
                        V ${y2}
                        H ${x2}`;
      }

      const midY = (y1 + y2) / 2;

      return `M ${x1} ${y1}
                    V ${midY}
                    H ${x2}
                    V ${y2}`;
    }

    case 'straight':
    default:
      return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
}

// ==========================================
// RENDER CONNECTIONS
// ==========================================

export function renderConnections(
  connectionLayer,
  connections,
  shapes,
  selectedConnectionId,
) {
  connectionLayer.replaceChildren();

  for (const connection of connections) {
    const source = shapes.find((shape) => shape.id === connection.sourceId);

    const target = shapes.find((shape) => shape.id === connection.targetId);

    if (!source || !target) {
      continue;
    }

    const pathData = getConnectionPath(connection, source, target);

    const group = createSvgElement('g');

    group.dataset.connectionId = connection.id;

    // ==================================
    // VISIBLE CONNECTION
    // ==================================

    const path = createSvgElement('path', {
      d: pathData,
      fill: 'none',
      stroke: '#444444',
      'stroke-width': 2,
      'pointer-events': 'none',
    });

    path.classList.add('diagram-connection');

    if (connection.id === selectedConnectionId) {
      path.classList.add('selected');
    }

    // ==================================
    // ARROWHEADS
    // ==================================

    const arrow = connection.arrow ?? 'none';

    if (arrow === 'forward' || arrow === 'both') {
      path.setAttribute('marker-end', 'url(#diagram-arrow-end)');
    }

    if (arrow === 'reverse' || arrow === 'both') {
      path.setAttribute('marker-start', 'url(#diagram-arrow-start)');
    }

    group.appendChild(path);

    // ==================================
    // INVISIBLE HIT AREA
    // ==================================

    const hitArea = createSvgElement('path', {
      d: pathData,
      fill: 'none',
      stroke: 'transparent',
      'stroke-width': 14,
      'pointer-events': 'stroke',
    });

    group.appendChild(hitArea);

    // ==================================
    // CONNECTION LABEL
    // ==================================

    if (connection.label?.trim()) {
      const label = createSvgElement('text', {
        'text-anchor': 'middle',
        'dominant-baseline': 'middle',
        class: 'connection-label',
        'pointer-events': 'none',
      });

      label.textContent = connection.label;

      group.appendChild(label);

      // Calculate the actual midpoint along
      // the rendered SVG path.
      const length = path.getTotalLength();

      const midpoint = path.getPointAtLength(length / 2);

      label.setAttribute('x', midpoint.x);
      label.setAttribute('y', midpoint.y - 12);
    }

    connectionLayer.appendChild(group);
  }
}
// ==========================================
// ARROWHEAD DEFINITIONS
// ==========================================

export function initializeArrowMarkers(svg) {
  const defs = createSvgElement('defs');

  const createMarker = (id, pathData, refX) => {
    const marker = createSvgElement('marker', {
      id,
      markerWidth: 10,
      markerHeight: 10,
      refX,
      refY: 5,
      orient: 'auto',
      markerUnits: 'strokeWidth',
    });

    const path = createSvgElement('path', {
      d: pathData,
      fill: 'context-stroke',
    });

    marker.appendChild(path);
    defs.appendChild(marker);
  };

  // Arrowhead pointing toward the target.
  createMarker('diagram-arrow-end', 'M 0 0 L 10 5 L 0 10 Z', 10);

  // Arrowhead pointing toward the source.
  createMarker('diagram-arrow-start', 'M 10 0 L 0 5 L 10 10 Z', 0);

  svg.prepend(defs);
}
