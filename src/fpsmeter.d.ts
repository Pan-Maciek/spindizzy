interface FPSMeterInstance {
  tickStart(): void
  tick(): void
}

interface Window {
  FPSMeter: new () => FPSMeterInstance
}
