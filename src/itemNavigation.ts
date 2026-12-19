// Measure rendered lines so arrow navigation also works with soft-wrapped text.
export function atItemEdge(input: HTMLTextAreaElement, direction: 'up' | 'down'): boolean {
  if (input.selectionStart !== input.selectionEnd) return false
  const mirror = document.createElement('div')
  const style = getComputedStyle(input)
  for (const property of ['box-sizing', 'font-family', 'font-size', 'font-weight', 'font-style',
    'line-height', 'letter-spacing', 'word-spacing', 'text-indent', 'text-transform', 'tab-size',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width',
    'border-right-width', 'border-bottom-width', 'border-left-width', 'border-style',
    'word-break', 'overflow-wrap', 'direction']) {
    mirror.style.setProperty(property, style.getPropertyValue(property))
  }
  Object.assign(mirror.style, {
    position:'fixed', left:'-10000px', top:'0', visibility:'hidden',
    width:style.width, whiteSpace:'pre-wrap', height:'auto'
  })
  document.body.append(mirror)
  function lineTop(position: number) {
    const caret = document.createElement('span')
    caret.textContent = '\u200b'
    mirror.replaceChildren(document.createTextNode(input.value.slice(0, position)), caret,
      document.createTextNode(input.value.slice(position)))
    return caret.offsetTop
  }
  try {
    return lineTop(input.selectionStart) === lineTop(direction === 'up' ? 0 : input.value.length)
  } finally {
    mirror.remove()
  }
}
