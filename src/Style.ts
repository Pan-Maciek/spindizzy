import Color from './Color'
import type { StyleData } from './types'

export interface TopStyle {
  fill: Color
  stroke: Color
}

export interface SideStyle {
  fill: Color
  fillLight: Color
  stroke: Color
}

export default class Style {
  readonly top: TopStyle
  readonly sides: SideStyle

  constructor(style: StyleData) {
    this.top = {
      fill: new Color(...style.top.fill),
      stroke: new Color(...style.top.stroke)
    }

    const fill = new Color(...style.sides.fill)
    this.sides = {
      fill,
      fillLight: Color.avg(fill, this.top.fill).mul(220 / 255),
      stroke: new Color(...style.sides.stroke)
    }
  }
}
