export default class Color extends Float32Array {
  /** Creates new Color.
   *
   * @param r Range <0; 255> unless normalized is true.
   * @param g Range <0; 255> unless normalized is true.
   * @param b Range <0; 255> unless normalized is true.
   * @param normalized When true, components are already in <0; 1>.
   */
  constructor(r = 0, g = 0, b = 0, normalized = false) {
    super(3)
    const scale = normalized ? 1 : 1 / 255
    this[0] = r * scale
    this[1] = g * scale
    this[2] = b * scale
  }

  /** Returns new Color created from avg of passed colors. */
  static avg(...colors: ReadonlyArray<ArrayLike<number>>): Color {
    const n = colors.length

    let rSum = 0
    let gSum = 0
    let bSum = 0

    for (const color of colors) {
      rSum += color[0]
      gSum += color[1]
      bSum += color[2]
    }

    return new Color(rSum / n, gSum / n, bSum / n, true)
  }

  /** Returns random color. You can specify maximum value per component. */
  static random(r = 1, g = 1, b = 1): Color {
    return new Color(Math.random() * r, Math.random() * g, Math.random() * b, true)
  }

  /** Creates a color from hue (0..1), saturation (0..1) and value (0..1). */
  static fromHSV(h: number, s: number, v: number): Color {
    const hue = ((h % 1) + 1) % 1
    const i = Math.floor(hue * 6)
    const f = hue * 6 - i
    const p = v * (1 - s)
    const q = v * (1 - f * s)
    const t = v * (1 - (1 - f) * s)

    switch (i % 6) {
      case 0: return new Color(v, t, p, true)
      case 1: return new Color(q, v, p, true)
      case 2: return new Color(p, v, t, true)
      case 3: return new Color(p, q, v, true)
      case 4: return new Color(t, p, v, true)
      default: return new Color(v, p, q, true)
    }
  }

  /** Multiplies each component of color by passed value(s). */
  mul(r: number, g = r, b = r): this {
    this[0] *= r
    this[1] *= g
    this[2] *= b

    return this
  }
}
