// Gizmo Yard — shared constants for world size, gravity modes, and materials.
// Every other module imports from here so tuning lives in one place.

export const WORLD = {
  width: 960,
  height: 540,
  groundY: 492,
  wallLeft: 8,
  wallRight: 952,
  stackLineY: 176,
};

export const GRAVITY_MODES = [
  { id: 'earth', label: 'Earth', g: 980 },
  { id: 'moon', label: 'Moon', g: 162 },
  { id: 'zero', label: 'Zero-G', g: 0 },
];

export const MATERIALS = {
  wood: { density: 0.0016, restitution: 0.18, friction: 0.72, fill: '#c98a4b', edge: '#8a5a2b', label: 'Wood' },
  steel: { density: 0.006, restitution: 0.34, friction: 0.32, fill: '#9fb3c8', edge: '#5d7186', label: 'Steel' },
  balloon: { density: 0.00035, restitution: 0.5, friction: 0.1, fill: '#ef6f8f', edge: '#b83a5c', label: 'Balloon', lift: 1500 },
  barrel: { density: 0.0022, restitution: 0.22, friction: 0.5, fill: '#d9534f', edge: '#8e2f2c', label: 'Boom barrel', blastRadius: 170, blastPower: 620 },
  rubber: { density: 0.0012, restitution: 0.62, friction: 0.55, fill: '#4fbf9a', edge: '#2e7d63', label: 'Rubber' },
};

export const PARTS = [
  { id: 'crate', label: 'Crate', key: '1' },
  { id: 'plank', label: 'Plank', key: '2' },
  { id: 'ball', label: 'Steel ball', key: '3' },
  { id: 'balloon', label: 'Balloon', key: '4' },
  { id: 'barrel', label: 'Boom barrel', key: '5' },
  { id: 'cart', label: 'Cart', key: '6' },
];

export const PHYSICS = {
  fixedDt: 1 / 120,
  substeps: 2,
  iterations: 3,
  linearDamping: 0.999,
  angularDamping: 0.995,
  sleepSpeed: 4,
  maxSpeed: 1400,
  // Barrels detonate when a collision impulse exceeds this threshold.
  barrelImpulseThreshold: 260,
};
