export default {
  // Rendering
  projectionAngle: 30,
  zoom: 1.15,
  blocksSpacing: 0.02, // %

  // Simulation
  fixedTimeStep: 1 / 120, // seconds
  maxFrameTime: 0.1, // seconds; prevents huge catch-up after tab switches
  maxSubSteps: 12,

  // Controls / physics (units per second)
  moveSpeed: 5.6,
  groundAcceleration: 42,
  groundFriction: 48,
  airAcceleration: 16,
  airFriction: 6,
  gravity: 26,
  maxFallSpeed: 16,
  spinSpeed: 2.4,
  controllerDeadzone: 0.18
}
