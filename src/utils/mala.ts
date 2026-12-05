export function ringBeads(count: number, target: number) {
  const total = Math.min(target, 108)
  const lit = Math.floor(count * total / target)
  return Array.from({ length: total }, (_, index) => {
    const position = index + 1
    return {
      position,
      lit: position <= lit,
      current: position === lit && lit > 0,
      spacer: target <= 108 && position % 27 === 0 && position <= 81,
    }
  })
}

export function stringBeads(count: number, target: number, rounds: number) {
  const center = rounds * target + count
  return Array.from({ length: 11 }, (_, slot) => {
    const offset = slot - 5
    const absolute = center + offset
    const position = ((absolute % target) + target) % target
    return {
      key: absolute,
      position,
      offset,
      guru: position === 0,
      lit: offset < 0,
      current: offset === 0,
      spacer: position > 0 && position <= 81 && position % 27 === 0,
    }
  })
}
