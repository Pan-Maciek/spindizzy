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
  wallRadius: 0.32,
  wallRestitution: 0.2,
  spinSpeed: 2.4,
  controllerDeadzone: 0.18
}
