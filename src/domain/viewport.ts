/** Layout values share ScrollView content coordinates; touching an edge is not visible. */
export function intersectsViewport(top: number, height: number, scrollY: number, viewportHeight: number): boolean {
  return height > 0 && viewportHeight > 0 && top < scrollY + viewportHeight && top + height > scrollY;
}
