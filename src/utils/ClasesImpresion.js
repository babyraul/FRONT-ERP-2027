export class Style {
  constructor(size, type, lineHeightFactor = 1.15, align = 'left', heightCorrection = 0.7) {
    this.size = size
    this.type = type
    this.lineHeightFactor = lineHeightFactor
    this.align = align
    this.heightCorrection = heightCorrection
  }
}

export class Section {
  constructor(
    doc,
    x,
    y,
    style,
    width = null,
    height = null,
    paddingX = 0,
    paddingY = paddingX
  ) {
    this.doc = doc
    this.style = style
    this.paddingX = paddingX
    this.paddingY = paddingY
    this.flagBorderDrawn = false
    this.flagFirstDraw = true

    // Coordenadas donde se va a escribir
    this.x = x + this.paddingX
    this.y = y + this.paddingY
    this.width = width && width - this.paddingX * 2
    if (!this.width) this.fluidWidth = 0

    // Coordenadas límites de la Sección
    this.startX = x
    this.startY = y
    this.endX = this.startX + (width || 0)
    this.endY = this.startY + (height || 0)
  }

  write(data, style = this.style) {
    const textList = typeof data === 'string' ? [data] : Array.isArray(data) ? data : [String(data ?? '')]
    textList.forEach((text) => {
      if (text === null || text === undefined) return
      const safeText = String(text)

      // Activar estilos (compatible con jsPDF v4)
      const { size, type, lineHeightFactor, align, heightCorrection } = style
      this.doc.setFontSize(size)
      this.doc.setFont('helvetica', String(type || 'normal').trim() || 'normal')
      this.doc.setLineHeightFactor(lineHeightFactor)

      // Corregir altura de texto en la primera escritura del texto
      if (this.flagFirstDraw) {
        this.flagFirstDraw = false
        this.y += this.doc.getTextDimensions('T').h * heightCorrection
      }

      let wrappedText
      if (this.width) {
        wrappedText = this.doc.splitTextToSize(safeText, this.width)
      } else {
        wrappedText = [safeText]
        const currentTextMaxWidth = Math.max(
          ...wrappedText.map((t) => this.doc.getTextDimensions(t).w),
          0
        )
        if (currentTextMaxWidth > this.fluidWidth) this.fluidWidth = currentTextMaxWidth
      }

      let x
      switch (align) {
        case 'right':
          x = this.x + (this.width || 0)
          break
        case 'center':
          x = this.x + (this.width || 0) / 2
          break
        default:
          x = this.x
          break
      }

      this.doc.text(wrappedText, x, this.y, { align })

      const lineHeight = lineHeightFactor * this.doc.getTextDimensions(safeText || 'T').h
      const extraLines = wrappedText.length > 1 ? wrappedText.length - 1 : 0
      this.endY = this.y + extraLines * lineHeight
      this.y += lineHeight * wrappedText.length
    })
  }

  getHeight(text, style = this.style) {
    const safeInput = text || ''
    const textList = typeof safeInput === 'string' ? [safeInput] : safeInput
    const { size, type, lineHeightFactor } = style
    this.doc.setFontSize(size)
    this.doc.setFont('helvetica', String(type || 'normal').trim() || 'normal')
    this.doc.setLineHeightFactor(lineHeightFactor)

    const totalQuantityLines = textList.reduce((lines, t) => {
      const quantityLines = this.width ? this.doc.splitTextToSize(String(t), this.width).length : 1
      return lines + quantityLines
    }, 0)

    const lineHeight = lineHeightFactor * this.doc.getTextDimensions('T').h
    return (totalQuantityLines - 1) * lineHeight
  }

  calcularLimites() {
    if (this.flagBorderDrawn) return
    this.flagBorderDrawn = true

    const width = this.width || this.fluidWidth
    this.endX = this.startX + width + this.paddingX * 2
    this.endY += this.paddingY
  }

  drawBox(borderRadiusX, borderRadiusY = borderRadiusX) {
    this.calcularLimites()

    this.doc.roundedRect(
      this.startX,
      this.startY,
      this.endX - this.startX,
      this.endY - this.startY,
      borderRadiusX,
      borderRadiusY
    )
  }

  drawBorder(borderLeft, borderTop, borderRight = borderLeft, borderBottom = borderTop) {
    this.calcularLimites()

    if (borderLeft) this.doc.line(this.startX, this.startY, this.startX, this.endY)
    if (borderTop) this.doc.line(this.startX, this.startY, this.endX, this.startY)
    if (borderRight) this.doc.line(this.endX, this.startY, this.endX, this.endY)
    if (borderBottom) this.doc.line(this.startX, this.endY, this.endX, this.endY)
  }
}

export class DynamicSection {
  constructor(doc, x, y, style, limit = 200) {
    this.doc = doc
    this.x = x
    this.y = y
    this.style = style
    this.limit = limit
  }

  write(text, style = this.style) {
    const splitText = this.doc.splitTextToSize(String(text ?? ''), this.limit)
    const size = style.size || style.fontSize || 8
    const fontType = String(style.type || style.fontWeight || 'normal').trim() || 'normal'
    const lh = style.lineHeightFactor || style.lineHeight || 1.15
    this.doc.setFontSize(size)
    this.doc.setFont('helvetica', fontType)
    splitText.forEach((line) => {
      this.doc.text(line, this.x, this.y)
      this.y += (lh * size) / 2
    })
  }

  drawLine(offsetX1 = 0, offsetX2 = 0) {
    const size = this.style?.size || this.style?.fontSize || 8
    const lh = this.style?.lineHeightFactor || this.style?.lineHeight || 1.15
    this.doc.setDrawColor(0, 0, 0)
    this.doc.line(this.x + offsetX1, this.y, this.x + this.limit - offsetX2, this.y)
    this.y += (lh * size) / 2
  }

  getCurrentY() {
    return this.y
  }
}
