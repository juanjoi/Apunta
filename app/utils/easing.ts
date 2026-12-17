/**
 * The easing function of a CSS `cubic-bezier()`, so an animation driven from
 * script keeps the same pace as one done in CSS.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const curve = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    // x grows with t: halving finds the t for this x.
    let low = 0
    let high = 1
    let t = x
    for (let i = 0; i < 30; i++) {
      t = (low + high) / 2
      if (curve(x1, x2, t) < x) low = t
      else high = t
    }
    return curve(y1, y2, t)
  }
}
