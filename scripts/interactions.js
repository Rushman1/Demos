// interactions.js

import { createShapeElement, updateShapeElement } from './shapes.js';

export function initializeInteractions({
  svg,
  diagram,

  createShape,
  createConnection,

  selectShape,
  selectConnection,

  getShapeById,
  updateShape,
  setActiveTool,
}) {
  const previewLayer = document.getElementById('previewLayer');

  let interaction = null;
  let previewElement = null;

  function getSvgPoint(event) {
    const point = svg.createSVGPoint();

    point.x = event.clientX;
    point.y = event.clientY;

    const matrix = svg.getScreenCTM();

    if (!matrix) return null;

    return point.matrixTransform(matrix.inverse());
  }

  function getShapeFromEvent(event) {
    const element = event.target.closest('[data-shape-id]');

    if (!element) return null;

    return getShapeById(element.dataset.shapeId);
  }

  function getBounds(start, end) {
    return {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    };
  }

  function startDrawing(event, point) {
    interaction = {
      type: 'draw',
      pointerId: event.pointerId,
      tool: diagram.activeTool,
      start: point,
    };

    const previewShape = {
      id: 'preview',
      type: diagram.activeTool,
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
    };

    previewElement = createShapeElement(previewShape);

    previewElement.removeAttribute('data-shape-id');
    previewElement.style.pointerEvents = 'none';
    previewElement.style.opacity = '0.5';

    previewLayer.appendChild(previewElement);
  }

  function updateDrawing(point) {
    const bounds = getBounds(interaction.start, point);

    updateShapeElement(previewElement, {
      type: interaction.tool,
      ...bounds,
    });
  }

  function finishDrawing(point) {
    const bounds = getBounds(interaction.start, point);

    previewElement?.remove();
    previewElement = null;

    if (bounds.width < 10 || bounds.height < 10) {
      return;
    }

    createShape(
      interaction.tool,
      ...[bounds.x, bounds.y, bounds.width, bounds.height],
    );

    setActiveTool('select');
  }

  function startMoving(event, shape, point) {
    interaction = {
      type: 'move',
      pointerId: event.pointerId,
      shapeId: shape.id,
      offsetX: point.x - shape.x,
      offsetY: point.y - shape.y,
    };
  }

  function updateMoving(point) {
    const shape = getShapeById(interaction.shapeId);

    if (!shape) return;

    shape.x = point.x - interaction.offsetX;
    shape.y = point.y - interaction.offsetY;

    updateShape(shape);
  }

  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }

    const point = getSvgPoint(event);

    if (!point) {
      return;
    }

    const shape = getShapeFromEvent(event);

    // ======================================
    // CONNECTION MODE
    // ======================================

    if (diagram.activeTool === 'connection') {
      handleConnectionClick(shape);
      return;
    }

    // ======================================
    // RESIZE HANDLE
    // ======================================

    const resizeHandle = event.target.closest('[data-resize-handle]');

    if (resizeHandle && diagram.activeTool === 'select') {
      const selectedShape = getShapeById(diagram.selectedShapeId);

      if (selectedShape) {
        startResizing(
          event,
          selectedShape,
          resizeHandle.dataset.resizeHandle,
          point,
        );
      }
    } else if (diagram.activeTool === 'select') {
      // ==================================
      // CONNECTION SELECTION
      // ==================================

      const connectionElement = event.target.closest('[data-connection-id]');

      if (connectionElement) {
        selectConnection(connectionElement.dataset.connectionId);

        return;
      }

      // ==================================
      // SHAPE SELECTION / MOVEMENT
      // ==================================

      if (shape) {
        selectShape(shape.id);

        startMoving(event, shape, point);
      } else {
        selectShape(null);
      }
    } else if (
      ['rectangle', 'circle', 'triangle'].includes(diagram.activeTool)
    ) {
      // ==================================
      // DRAW NEW SHAPE
      // ==================================

      if (!shape) {
        startDrawing(event, point);
      }
    }

    if (interaction) {
      svg.setPointerCapture(event.pointerId);

      event.preventDefault();
    }
  });

  svg.addEventListener('pointermove', (event) => {
    if (!interaction || event.pointerId !== interaction.pointerId) {
      return;
    }

    const point = getSvgPoint(event);

    if (!point) return;

    switch (interaction.type) {
      case 'draw':
        updateDrawing(point);
        break;

      case 'move':
        updateMoving(point);
        break;

      case 'resize':
        updateResizing(point);
        break;
    }
  });

  svg.addEventListener('pointerup', (event) => {
    if (!interaction || event.pointerId !== interaction.pointerId) {
      return;
    }

    const point = getSvgPoint(event);

    if (interaction.type === 'draw' && point) {
      finishDrawing(point);
    }

    interaction = null;

    if (svg.hasPointerCapture(event.pointerId)) {
      svg.releasePointerCapture(event.pointerId);
    }
  });

  svg.addEventListener('pointercancel', () => {
    previewElement?.remove();
    previewElement = null;
    interaction = null;
  });

  const MIN_SIZE = 20;

  function startResizing(event, shape, handle, point) {
    interaction = {
      type: 'resize',
      pointerId: event.pointerId,
      shapeId: shape.id,
      handle,

      start: point,

      original: {
        x: shape.x,
        y: shape.y,
        width: shape.width,
        height: shape.height,
      },
    };
  }

  function updateResizing(point) {
    const shape = getShapeById(interaction.shapeId);

    if (!shape) return;

    const { handle, start, original } = interaction;

    const dx = point.x - start.x;
    const dy = point.y - start.y;

    const originalRight = original.x + original.width;
    const originalBottom = original.y + original.height;

    let x = original.x;
    let y = original.y;
    let width = original.width;
    let height = original.height;

    // Resize from the left.
    if (handle.includes('w')) {
      x = Math.min(original.x + dx, originalRight - MIN_SIZE);

      width = originalRight - x;
    }

    // Resize from the right.
    if (handle.includes('e')) {
      width = Math.max(MIN_SIZE, original.width + dx);
    }

    // Resize from the top.
    if (handle.includes('n')) {
      y = Math.min(original.y + dy, originalBottom - MIN_SIZE);

      height = originalBottom - y;
    }

    // Resize from the bottom.
    if (handle.includes('s')) {
      height = Math.max(MIN_SIZE, original.height + dy);
    }

    shape.x = x;
    shape.y = y;
    shape.width = width;
    shape.height = height;

    updateShape(shape);
  }
  // ==========================================
  // CONNECTION INTERACTIONS
  // ==========================================

  function handleConnectionClick(shape) {
    if (!shape) {
      return;
    }

    const sourceId = diagram.pendingConnectionSourceId;

    // First shape selected.
    if (!sourceId) {
      diagram.pendingConnectionSourceId = shape.id;

      document.getElementById('currentTool').textContent =
        `Connect: ${shape.name} → Select destination`;

      return;
    }

    // Don't connect an object to itself.
    if (sourceId === shape.id) {
      return;
    }

    // Create the connection.
    const connection = createConnection(sourceId, shape.id);

    diagram.pendingConnectionSourceId = null;

    if (connection) {
      document.getElementById('currentTool').textContent = 'Connection created';
    } else {
      document.getElementById('currentTool').textContent =
        'Connection already exists';
    }
  }
}
