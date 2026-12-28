export default {
  // Rendering
  projectionAngle: 30,
  zoom: 1.15,
  blocksSpacing: 0.02, // %
  lineWidth: 1.35, // CSS pixels

  // Simulation
  fixedTimeStep: 1 / 240, // seconds
  maxFrameTime: 0.1, // seconds; prevents huge catch-up after tab switches
  maxSubSteps: 24,

  // Controls / physics (units per second)
  moveSpeed: 5.8,
  groundAcceleration: 42,
  airAcceleration: 14,
  groundDrag: 2.4, // exponential decay rate while coasting on the ground
  airDrag: 0.12, // exponential decay rate while airborne
  gravity: 26,
  maxFallSpeed: 16,
  maxSpeed: 12, // horizontal
  stepHeight: 0.36, // highest ledge the player rolls over instead of hitting
  wallRestitution: 1, // share of the impact speed kept when bouncing; 1 loses nothing
  minBounceSpeed: 0.8, // slower impacts just stop, so the player can rest against a wall
  spinSpeed: 2.4,
  controllerDeadzone: 0.18
}
