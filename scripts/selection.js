// selection.js

import { createSvgElement } from './shapes.js';

const HANDLE_SIZE = 8;
const HANDLE_HALF = HANDLE_SIZE / 2;

const HANDLE_POSITIONS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function renderSelection(selectionLayer, shape) {
  // Remove any existing selection indicators.
  selectionLayer.replaceChildren();

  if (!shape) {
    return;
  }

  const { x, y, width, height } = shape;

  // Draw selection border.
  const border = createSvgElement('rect', {
    x,
    y,
    width,
    height,
    fill: 'none',
    stroke: '#0078d4',
    'stroke-width': 1,
    'stroke-dasharray': '4 3',
    'pointer-events': 'none',
  });

  selectionLayer.appendChild(border);

  // Calculate handle locations.
  const positions = {
    nw: [x, y],
    n: [x + width / 2, y],
    ne: [x + width, y],

    e: [x + width, y + height / 2],

    se: [x + width, y + height],
    s: [x + width / 2, y + height],
    sw: [x, y + height],

    w: [x, y + height / 2],
  };

  // Create each resize handle.
  HANDLE_POSITIONS.forEach((position) => {
    const [handleX, handleY] = positions[position];

    const handle = createSvgElement('rect', {
      x: handleX - HANDLE_HALF,
      y: handleY - HANDLE_HALF,
      width: HANDLE_SIZE,
      height: HANDLE_SIZE,
    });

    handle.classList.add('resize-handle');

    handle.dataset.resizeHandle = position;

    selectionLayer.appendChild(handle);
  });
}
