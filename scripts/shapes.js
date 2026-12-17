// shapes.js

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tagName);

  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }

  return element;
}

export function createShapeElement(shape) {
  let element;

  const commonAttributes = {
    fill: '#cfe8ff',
    stroke: '#345b80',
    'stroke-width': 2,
  };

  switch (shape.type) {
    case 'rectangle':
      element = createSvgElement('rect', commonAttributes);
      break;

    case 'circle':
      element = createSvgElement('ellipse', commonAttributes);
      break;

    case 'triangle':
      element = createSvgElement('polygon', commonAttributes);
      break;

    default:
      throw new Error(`Unsupported shape: ${shape.type}`);
  }

  element.classList.add('diagram-shape');
  element.dataset.shapeId = shape.id;

  updateShapeElement(element, shape);

  return element;
}

export function updateShapeElement(element, shape) {
  const { x, y, width, height } = shape;

  switch (shape.type) {
    case 'rectangle':
      element.setAttribute('x', x);
      element.setAttribute('y', y);
      element.setAttribute('width', width);
      element.setAttribute('height', height);
      break;

    case 'circle':
      element.setAttribute('cx', x + width / 2);
      element.setAttribute('cy', y + height / 2);
      element.setAttribute('rx', width / 2);
      element.setAttribute('ry', height / 2);
      break;

    case 'triangle':
      element.setAttribute(
        'points',
        `${x + width / 2},${y} ` +
          `${x},${y + height} ` +
          `${x + width},${y + height}`,
      );
      break;
  }
}
