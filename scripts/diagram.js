// diagram.js

import { createShapeElement, updateShapeElement } from './shapes.js';

import { renderSelection } from './selection.js';

import { renderConnections, initializeArrowMarkers } from './connections.js';

import { initializeInteractions } from './interactions.js';

// ==========================================
// ELEMENT REFERENCES
// ==========================================

const svg = document.getElementById('drawingCanvas');

const shapeLayer = document.getElementById('shapeLayer');

const connectionLayer = document.getElementById('connectionLayer');

const selectionLayer = document.getElementById('selectionLayer');

// ==========================================
// DIAGRAM STATE
// ==========================================

const diagram = {
  shapes: [],
  connections: [],

  selectedShapeId: null,
  selectedConnectionId: null,

  pendingConnectionSourceId: null,

  activeTool: 'select',
  defaultConnectionStyle: 'straight',

  nextShapeId: 1,
  nextConnectionId: 1,
};

// ==========================================
// LOOKUP FUNCTIONS
// ==========================================

function getShapeById(id) {
  return diagram.shapes.find((shape) => shape.id === id) ?? null;
}

function getConnectionById(id) {
  return diagram.connections.find((connection) => connection.id === id) ?? null;
}

function getSelectedShape() {
  return getShapeById(diagram.selectedShapeId);
}

function getSelectedConnection() {
  return getConnectionById(diagram.selectedConnectionId);
}

// ==========================================
// CONNECTION RENDERING
// ==========================================

function updateConnections() {
  renderConnections(
    connectionLayer,
    diagram.connections,
    diagram.shapes,
    diagram.selectedConnectionId,
  );
}

// ==========================================
// SHAPE CREATION
// ==========================================

function createShape(type, x, y, width, height) {
  const id = `shape-${diagram.nextShapeId++}`;

  const shape = {
    id,
    type,
    name: `${type} ${id}`,
    x,
    y,
    width,
    height,
  };

  diagram.shapes.push(shape);

  const element = createShapeElement(shape);

  shapeLayer.appendChild(element);

  selectShape(id);

  return shape;
}

// ==========================================
// SELECTION
// ==========================================

function selectShape(id) {
  diagram.selectedShapeId = id;
  diagram.selectedConnectionId = null;

  shapeLayer.querySelectorAll('.diagram-shape').forEach((element) => {
    element.classList.toggle('selected', element.dataset.shapeId === id);
  });

  renderSelection(selectionLayer, getSelectedShape());

  updateConnections();
  updatePropertiesPanel();
}

function selectConnection(id) {
  diagram.selectedShapeId = null;
  diagram.selectedConnectionId = id;

  shapeLayer.querySelectorAll('.diagram-shape').forEach((element) => {
    element.classList.remove('selected');
  });

  renderSelection(selectionLayer, null);

  updateConnections();
  updatePropertiesPanel();
}

// ==========================================
// SHAPE UPDATES
// ==========================================

function updateShape(shape) {
  const element = shapeLayer.querySelector(`[data-shape-id="${shape.id}"]`);

  if (element) {
    updateShapeElement(element, shape);
  }

  if (diagram.selectedShapeId === shape.id) {
    renderSelection(selectionLayer, shape);
    updatePropertiesPanel();
  }

  // Moving or resizing a shape updates
  // every connection attached to it.
  updateConnections();
}

// ==========================================
// CONNECTION CREATION
// ==========================================

function createConnection(sourceId, targetId) {
  if (sourceId === targetId) {
    return null;
  }

  if (!getShapeById(sourceId) || !getShapeById(targetId)) {
    return null;
  }

  // Prevent duplicate connections.
  const exists = diagram.connections.some(
    (connection) =>
      (connection.sourceId === sourceId && connection.targetId === targetId) ||
      (connection.sourceId === targetId && connection.targetId === sourceId),
  );

  if (exists) {
    return null;
  }

  const connection = {
    id: `connection-${diagram.nextConnectionId++}`,
    sourceId,
    targetId,
    style: diagram.defaultConnectionStyle,

    label: '',
    arrow: 'forward',
  };

  diagram.connections.push(connection);

  selectConnection(connection.id);

  return connection;
}

// ==========================================
// DELETE
// ==========================================

function deleteSelected() {
  const connection = getSelectedConnection();

  if (connection) {
    diagram.connections = diagram.connections.filter(
      (item) => item.id !== connection.id,
    );

    selectConnection(null);
    return;
  }

  const shape = getSelectedShape();

  if (!shape) {
    return;
  }

  diagram.shapes = diagram.shapes.filter((item) => item.id !== shape.id);

  // Delete connections attached to this shape.
  diagram.connections = diagram.connections.filter(
    (connection) =>
      connection.sourceId !== shape.id && connection.targetId !== shape.id,
  );

  const element = shapeLayer.querySelector(`[data-shape-id="${shape.id}"]`);

  element?.remove();

  selectShape(null);
}

// ==========================================
// TOOLBAR
// ==========================================

function setActiveTool(tool) {
  diagram.activeTool = tool;

  diagram.pendingConnectionSourceId = null;

  document.querySelectorAll('.tool-button[data-tool]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tool === tool);
  });

  document.getElementById('currentTool').textContent = `Tool: ${tool}`;
}

function initializeToolbar() {
  document.querySelectorAll('.tool-button[data-tool]').forEach((button) => {
    button.addEventListener('click', () => {
      setActiveTool(button.dataset.tool);
    });
  });

  document
    .getElementById('deleteObject')
    .addEventListener('click', deleteSelected);

  const connectionStyle = document.getElementById('connectionStyle');

  connectionStyle.addEventListener('change', (event) => {
    diagram.defaultConnectionStyle = event.target.value;
  });

  diagram.defaultConnectionStyle = connectionStyle.value;
}

// ==========================================
// PROPERTIES PANEL
// ==========================================

function updatePropertiesPanel() {
  const shape = getSelectedShape();
  const connection = getSelectedConnection();

  const fields = {
    objectName: shape?.name ?? '',
    objectType: shape?.type ?? '',
    objectX: shape?.x ?? '',
    objectY: shape?.y ?? '',
    objectWidth: shape?.width ?? '',
    objectHeight: shape?.height ?? '',
  };

  for (const [id, value] of Object.entries(fields)) {
    const input = document.getElementById(id);

    input.value = value;
    input.disabled = !shape && id !== 'objectType';
  }

  const styleSelect = document.getElementById('selectedConnectionStyle');

  // ==========================================
  // CONNECTION LABEL
  // ==========================================

  const labelInput = document.getElementById('connectionLabel');

  labelInput.disabled = !connection;
  labelInput.value = connection?.label ?? '';

  // ==========================================
  // CONNECTION ARROW
  // ==========================================

  const arrowSelect = document.getElementById('connectionArrow');

  arrowSelect.disabled = !connection;
  arrowSelect.value = connection?.arrow ?? 'none';

  styleSelect.disabled = !connection;

  styleSelect.value = connection?.style ?? diagram.defaultConnectionStyle;

  const selectedLabel = document.getElementById('selectedObject');

  if (shape) {
    selectedLabel.textContent = `Selected: ${shape.name}`;
  } else if (connection) {
    const source = getShapeById(connection.sourceId);
    const target = getShapeById(connection.targetId);

    selectedLabel.textContent = `Connection: ${source?.name} → ${target?.name}`;
  } else {
    selectedLabel.textContent = 'No object selected';
  }
}

function initializeProperties() {
  const nameInput = document.getElementById('objectName');

  nameInput.addEventListener('change', (event) => {
    const shape = getSelectedShape();

    if (!shape) return;

    shape.name = event.target.value.trim() || shape.name;

    updatePropertiesPanel();
  });

  const numericFields = {
    objectX: 'x',
    objectY: 'y',
    objectWidth: 'width',
    objectHeight: 'height',
  };

  for (const [elementId, property] of Object.entries(numericFields)) {
    document.getElementById(elementId).addEventListener('change', (event) => {
      const shape = getSelectedShape();

      if (!shape) return;

      const value = Number(event.target.value);

      if (!Number.isFinite(value)) {
        updatePropertiesPanel();
        return;
      }

      shape[property] =
        property === 'width' || property === 'height'
          ? Math.max(20, value)
          : value;

      updateShape(shape);
    });
  }

  document
    .getElementById('selectedConnectionStyle')
    .addEventListener('change', (event) => {
      const connection = getSelectedConnection();

      if (!connection) return;

      connection.style = event.target.value;

      updateConnections();
    });

  // ==========================================
  // CONNECTION LABEL
  // ==========================================

  document
    .getElementById('connectionLabel')
    .addEventListener('change', (event) => {
      const connection = getSelectedConnection();

      if (!connection) return;

      connection.label = event.target.value.trim();

      updateConnections();
    });

  // ==========================================
  // ARROW DIRECTION
  // ==========================================

  document
    .getElementById('connectionArrow')
    .addEventListener('change', (event) => {
      const connection = getSelectedConnection();

      if (!connection) return;

      connection.arrow = event.target.value;

      updateConnections();
    });
}

// ==========================================
// INITIALIZATION
// ==========================================

initializeArrowMarkers(svg);

initializeToolbar();
initializeProperties();

initializeInteractions({
  svg,
  diagram,

  createShape,
  createConnection,

  selectShape,
  selectConnection,

  getShapeById,
  updateShape,
  setActiveTool,
});

updatePropertiesPanel();
updateConnections();
