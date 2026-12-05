export function malaGeometry(offset: number) {
  const theta = offset * 0.16
  const diameter = 58 - 5.5 * Math.abs(offset)
  return {
    x: 260 * Math.sin(theta),
    y: 260 * (1 - Math.cos(theta)),
    diameter,
    opacity: 1 - 0.12 * Math.abs(offset),
    rotation: theta * 180 / Math.PI,
    scale: diameter / 58 * (offset === 0 ? 1.12 : 1),
  }
}
