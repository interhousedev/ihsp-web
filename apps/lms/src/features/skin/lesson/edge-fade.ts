export interface EdgeFade {
  start: boolean
  end: boolean
}

/** Which edges of a horizontal scroller still hide content: the left fade shows once scrolled, the right until the end. */
export function edgeFade(scrollLeft: number, clientWidth: number, scrollWidth: number): EdgeFade {
  const max = scrollWidth - clientWidth
  if (max <= 1) return { start: false, end: false }
  return { start: scrollLeft > 1, end: scrollLeft < max - 1 }
}
