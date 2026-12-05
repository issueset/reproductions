// Returns true when changing `scroll-snap-type` snaps a scroller at the next
// layout, and false when Blink defers that snap. A container is scrolled to 90
// with snapping off; with snap points at 0 and 150, turning snapping on must
// move it to 150 when the layout is forced by the `scrollLeft` read.
export function layoutSnapWorks() {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position: fixed; left: 0; bottom: 0; width: 100px; height: 10px; overflow: auto; scroll-snap-type: none; opacity: 0'
  probe.innerHTML = `
    <div style="position: relative; width: 250px; height: 10px">
      <i style="position: absolute; left: 0; width: 1px; height: 1px; scroll-snap-align: start"></i>
      <i style="position: absolute; left: 150px; width: 1px; height: 1px; scroll-snap-align: start"></i>
    </div>`
  document.body.append(probe)
  probe.scrollLeft = 90
  probe.style.scrollSnapType = 'x mandatory'
  const left = probe.scrollLeft
  probe.remove()
  return left === 150
}
