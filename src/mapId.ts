export const MAP_AXIS_CODES = ['30', '20', '10', '00', '01', '02', '03']

export const encodeAxis = (value: number): string =>
  value > 0 ? `0${value}` : `${-value}0`

export const decodeAxis = (code: string): number =>
  code[0] === '0' ? Number(code[1]) : -Number(code[0])

export const encodeMapId = (n: number, e: number): string =>
  `${encodeAxis(n)}${encodeAxis(e)}`
