// Gizmo Yard — shared constants: world size, materials, tools, challenges.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 648,
  gravity: { earth: 1450, moon: 240, zero: 0 },
  substeps: 5,
  solverIterations: 10,
  maxBodies: 220,
};

// Material behaviour per part kind: density drives mass, friction grips,
// restitution bounces, and each kind paints differently in render.js.
export const MATERIALS = {
  crate:   { density: 1.0,  friction: 0.62, restitution: 0.08, label: 'Crate' },
  plank:   { density: 0.55, friction: 0.55, restitution: 0.06, label: 'Plank' },
  ball:    { density: 0.8,  friction: 0.35, restitution: 0.72, label: 'Rubber ball' },
  steel:   { density: 3.2,  friction: 0.30, restitution: 0.25, label: 'Steel ball' },
  wheel:   { density: 1.1,  friction: 0.95, restitution: 0.15, label: 'Wheel' },
  barrel:  { density: 0.9,  friction: 0.50, restitution: 0.10, label: 'Boom barrel' },
  balloon: { density: 0.08, friction: 0.10, restitution: 0.30, label: 'Balloon' },
  chassis: { density: 1.4,  friction: 0.50, restitution: 0.08, label: 'Cart body' },
  stone:   { density: 2.4,  friction: 0.70, restitution: 0.05, label: 'Stone block' },
};

// Toolbar tools in display order. `spawn` names the part a click drops.
export const TOOLS = [
  { id: 'drag',    label: 'Drag',    hint: 'Grab and throw parts',            key: '1' },
  { id: 'crate',   label: 'Crate',   hint: 'Wooden box, stacks well',         key: '2', spawn: 'crate' },
  { id: 'plank',   label: 'Plank',   hint: 'Long board — R rotates it',       key: '3', spawn: 'plank' },
  { id: 'ball',    label: 'Ball',    hint: 'Bouncy rubber ball',              key: '4', spawn: 'ball' },
  { id: 'steel',   label: 'Steel',   hint: 'Heavy wrecking ball',             key: '5', spawn: 'steel' },
  { id: 'wheel',   label: 'Wheel',   hint: 'Rolls far, grips hard',           key: '6', spawn: 'wheel' },
  { id: 'cart',    label: 'Cart',    hint: 'Ready vehicle — A/D drives it',   key: '7', spawn: 'cart' },
  { id: 'barrel',  label: 'Barrel',  hint: 'Explodes on a hard hit',          key: '8', spawn: 'barrel' },
  { id: 'balloon', label: 'Balloon', hint: 'Lifts what it is roped to',       key: '9', spawn: 'balloon' },
  { id: 'rope',    label: 'Rope',    hint: 'Click two parts to tie them',     key: '0' },
  { id: 'bomb',    label: 'Boom',    hint: 'Click to blast at the cursor',    key: 'B' },
  { id: 'erase',   label: 'Erase',   hint: 'Click a part to remove it',       key: 'X' },
];

// The three scored challenges. Free play is always available beside them.
export const CHALLENGES = [
  {
    id: 'topple',
    name: 'Topple the Tower',
    goal: 'Knock the golden crown crate to the ground',
    scene: 'castle',
  },
  {
    id: 'stack',
    name: 'Stack to the Line',
    goal: 'Pile parts above the dashed line and hold 3 s',
    scene: 'yard',
  },
  {
    id: 'flight',
    name: 'Cart Flight',
    goal: 'Launch the cart past the 40 m marker',
    scene: 'ramp',
  },
];

export const SCENES = [
  { id: 'castle', name: 'Castle' },
  { id: 'ramp',   name: 'Ramp Yard' },
  { id: 'bridge', name: 'Rope Bridge' },
  { id: 'yard',   name: 'Empty Yard' },
];
