// Certificados laborales y contractuales de Ecogis Geomatic S.A.S.
// Este archivo no depende del resto de la página: recibe pdf-lib y devuelve los bytes del PDF.

export const EMPRESA = {
  razon: 'ECOGIS GEOMATIC S.A.S.',
  encabezado: 'ECOGIS GEOMATIC S.A.S',
  nit: '902.061.974-1',
  domicilio: 'CL 7B 21, Barrio La Esperanza – Valledupar, Cesar',
  correo: 'ecogisgeomatic@gmail.com',
  tel: '3123257225',
  ciudad: 'Valledupar, Cesar',
  representante: { nombre: 'ANDRÉS JOSÉ URQUIJO PARRA', documento: '1003168448', tipo_documento: 'CC', cargo: 'Representante Legal' }
}

export const TIPOS_DOC = { CC: 'cédula de ciudadanía', CE: 'cédula de extranjería', PPT: 'Permiso por Protección Temporal (PPT)', PAS: 'pasaporte' }
const ABREV_DOC = { CC: 'C.C. No.', CE: 'C.E. No.', PPT: 'PPT No.', PAS: 'Pasaporte No.' }
// Para quien ejerce un cargo directivo o de representación (p. ej. representante legal) y no tiene contrato de trabajo
export const SIN_CONTRATO = 'sin contrato de trabajo (cargo directivo)'
export const sinContrato = m => !m || /^sin contrato/i.test(String(m))
export const MODALIDADES = {
  empleado: ['a término indefinido', 'a término fijo', 'por obra o labor', SIN_CONTRATO],
  contratista: ['prestación de servicios profesionales', 'prestación de servicios de apoyo a la gestión', 'consultoría']
}
export const DEDICACIONES = ['tiempo completo', 'medio tiempo', 'tiempo parcial', 'por demanda']

// Plantillas de funciones: son un punto de partida, siempre se pueden editar antes de emitir.
export const PLANTILLAS_FUNCIONES = {
  'Representante legal': {
    intro: 'funciones directivas y actividades técnicas',
    items: [
      'Ejercer la representación legal, judicial y extrajudicial de la sociedad ante entidades públicas y privadas, así como estructurar, suscribir y supervisar contratos y convenios dentro del objeto social.',
      'Dirigir la planeación estratégica, operativa y financiera de la compañía, ordenando gastos y pagos y velando por el cumplimiento de las obligaciones legales, contables y tributarias.',
      'Formular, coordinar y ejecutar técnicamente proyectos de ingeniería, estudios territoriales y consultorías especializadas en geomática (CIIU 7112 y 7490).',
      'Capturar, estructurar, procesar y validar información geográfica y alfanumérica para la generación de cartografía temática, geodatabases y análisis espaciales mediante Sistemas de Información Geográfica (SIG).',
      'Planificar y ejecutar procesos de levantamiento de información en campo, fotogrametría, georreferenciación y procesamiento de imágenes satelitales para diagnóstico y modelamiento espacial.',
      'Diseñar, implementar y administrar bases de datos geográficas y herramientas informáticas aplicadas a la gestión territorial (CIIU 6202).',
      'Brindar asesoría técnica y capacitación especializada en el uso de herramientas SIG y análisis geoespacial (CIIU 8559).'
    ]
  },
  'Profesional SIG / geomática': {
    intro: 'funciones y actividades técnicas',
    items: [
      'Capturar, estructurar, procesar y validar información geográfica y alfanumérica mediante Sistemas de Información Geográfica (SIG).',
      'Elaborar cartografía temática, geodatabases y análisis espaciales para proyectos de ordenamiento y gestión territorial.',
      'Apoyar la formulación y la ejecución técnica de proyectos y consultorías en geomática.',
      'Documentar y entregar los productos técnicos conforme a los estándares de calidad de la empresa.'
    ]
  },
  'Técnico de campo / topografía': {
    intro: 'funciones y actividades de campo',
    items: [
      'Ejecutar levantamientos topográficos y toma de información en campo con equipos GNSS, estación total y drones.',
      'Georreferenciar, procesar y validar los datos capturados en campo.',
      'Elaborar planos, registros de campo y reportes de actividades.',
      'Cumplir las normas de seguridad y salud en el trabajo durante las jornadas de campo.'
    ]
  },
  'Apoyo administrativo': {
    intro: 'funciones y actividades administrativas',
    items: [
      'Apoyar la gestión documental, contable y de contratación de la empresa.',
      'Atender las solicitudes de clientes, proveedores y entidades.',
      'Elaborar y archivar informes, actas y demás documentos soporte.'
    ]
  }
}

// ---------- Fechas y números en letras ----------
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const UNI = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve', 'treinta', 'treinta y uno']

export const diaEnLetras = n => (n === 1 ? 'primer' : n === 21 ? 'veintiún' : n === 31 ? 'treinta y un' : UNI[n] || String(n))
const partes = iso => String(iso).slice(0, 10).split('-').map(Number)
export const fechaLarga = iso => { const [y, m, d] = partes(iso); return `${d} de ${MESES[m - 1]} de ${y}` }
export const fechaExpedicionTexto = iso => {
  const [y, m, d] = partes(iso)
  return d === 1 ? `al primer (1) día del mes de ${MESES[m - 1]} de ${y}` : `a los ${diaEnLetras(d)} (${d}) días del mes de ${MESES[m - 1]} de ${y}`
}
export const hoyBogota = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
export const miles = n => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export const fmtDocumento = (doc, tipo) => { const d = String(doc ?? '').trim(); return tipo === 'CC' && /^\d{5,}$/.test(d) ? miles(d) : d }

// ---------- Datos del certificado ----------
// Arma la "foto" de lo que se certifica. El servidor vuelve a fijar identidad, fechas y firmante al emitir.
export const armarSnapshot = (v, f, firmante, hoyISO = hoyBogota()) => ({
  nombre: v.nombre, genero: v.genero || 'M', tipo_documento: v.tipo_documento || 'CC', documento: v.documento,
  tipo_vinculacion: v.tipo_vinculacion, fecha_inicio: v.fecha_inicio, fecha_fin: v.fecha_fin || null,
  cargo: (f.cargo ?? v.cargo ?? '').trim(), modalidad: f.modalidad ?? v.modalidad ?? '', numero_contrato: (f.numero_contrato ?? v.numero_contrato ?? '').trim(),
  objeto: (f.objeto ?? v.objeto ?? '').trim(), dedicacion: f.dedicacion ?? v.dedicacion ?? 'tiempo completo',
  funciones: (f.funciones ?? v.funciones ?? []).map(x => String(x).trim()).filter(Boolean),
  intro_funciones: (f.intro_funciones || '').trim(), sin_relacion_laboral: !!f.sin_relacion_laboral,
  destinatario: (f.destinatario || '').trim(), ciudad: f.ciudad || EMPRESA.ciudad,
  fecha_expedicion: hoyISO, incluye_valor: !!f.incluye_valor, ...(f.incluye_valor && v.valor_mensual != null ? { valor_mensual: Number(v.valor_mensual) } : {}),
  firmante: { nombre: firmante.nombre, documento: firmante.documento, cargo: firmante.cargo }
})

const b = t => ({ t, b: true })
const n = t => ({ t })

// Texto del certificado en "runs" (negrita / normal), igual al modelo de Ecogis.
export const construirTexto = s => {
  const fem = s.genero === 'F', emp = s.tipo_vinculacion === 'empleado', vigente = !s.fecha_fin
  const titulo = fem ? 'La señora ' : 'El señor ', ident = fem ? 'identificada' : 'identificado', vinc = fem ? 'vinculada' : 'vinculado'
  const dedic = /^(de|por|según)\s/i.test(s.dedicacion || '') ? s.dedicacion : 'de ' + (s.dedicacion || 'tiempo completo')
  const desde = fechaLarga(s.fecha_inicio)
  const periodo = vigente ? `desde el ${desde} hasta la fecha de expedición de la presente certificación` : `desde el ${desde} hasta el ${fechaLarga(s.fecha_fin)}`
  const doc = `${TIPOS_DOC[s.tipo_documento] || 'documento de identidad'} No. ${fmtDocumento(s.documento, s.tipo_documento)}`
  const valor = s.valor_mensual != null && s.incluye_valor ? `, ${emp ? 'con una asignación salarial mensual de' : 'con honorarios mensuales de'} $${miles(s.valor_mensual)}` : ''
  const intro = (s.intro_funciones || '').trim() || (emp ? 'funciones' : 'obligaciones y actividades')
  const runs = [n(titulo), b(String(s.nombre).toUpperCase()), n(`, ${ident} con ${doc}, ${vigente ? 'se encuentra' : 'estuvo'} ${vinc} con `), b(EMPRESA.razon)]
  if (emp) {
    runs.push(n(sinContrato(s.modalidad) ? ' ' : ` mediante contrato de trabajo ${s.modalidad}, `), n('desempeñando el cargo de '), b(String(s.cargo).toUpperCase()))
  } else {
    runs.push(n(' como contratista, mediante contrato de ' + (s.modalidad || 'prestación de servicios')))
    if (s.numero_contrato) runs.push(n(' No. '), b(s.numero_contrato))
    if (s.objeto) runs.push(n(`, cuyo objeto es “${s.objeto.replace(/[.\s]+$/, '')}”`))
    runs.push(n(', desempeñando el rol de '), b(String(s.cargo).toUpperCase()))
  }
  runs.push(n(`, ${periodo}, con dedicación ${dedic}${valor}, y ejecutando ${vigente && emp ? 'de manera permanente ' : ''}las siguientes ${intro}:`))
  const aclaracion = !emp && s.sin_relacion_laboral
    ? [n('Se deja constancia de que la vinculación descrita es de naturaleza contractual y, por tanto, no genera relación laboral entre las partes.')] : null
  const dest = (s.destinatario || '').trim()
  const cierre = [n(`La presente certificación se expide en la ciudad de ${s.ciudad || EMPRESA.ciudad}, ${fechaExpedicionTexto(s.fecha_expedicion)}, ` +
    (dest ? `a solicitud del interesado, para ser presentada ante ${dest}.` : 'a solicitud del interesado y para los fines que estime pertinentes.'))]
  return { parrafo: runs, items: s.funciones || [], aclaracion, cierre, firmante: s.firmante, abrevDoc: ABREV_DOC }
}

export const nombreArchivoCertificado = (s, consecutivo, firmado) =>
  `${consecutivo || 'CL'}_Certificado-${s.tipo_vinculacion === 'contratista' ? 'Contractual' : 'Laboral'}_${String(s.nombre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '')}${firmado ? '_firmado' : '_para-firma'}.pdf`

// ---------- QR (opcional): si la librería no carga, el certificado se genera igual con el código escrito ----------
export const matrizQR = async texto => {
  try {
    const mod = await import('qrcode-generator'), qrcode = mod.default || mod
    const q = qrcode(0, 'M'); q.addData(texto); q.make()
    const k = q.getModuleCount()
    return Array.from({ length: k }, (_, r) => Array.from({ length: k }, (_, c) => q.isDark(r, c)))
  } catch { return null }
}

export const formatoCodigo = c => String(c || '').replace(/^(.{5})(.{5})$/, '$1-$2')

// ---------- PDF ----------
// opts: { PDFLib, snap, consecutivo, codigo, urlVerificacion, logoPng, logoAsp, firmaPng, firmadoEn, qr, vistaPrevia }
// logoPng y firmaPng son bytes PNG (o data URL en el caso de la firma); logoAsp es ancho/alto del logo.
export const generarCertificadoPdf = async opts => {
  const { PDFLib, snap, consecutivo, codigo, urlVerificacion, logoPng, logoAsp, firmaPng, firmadoEn, qr, vistaPrevia } = opts
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const W = 595.28, H = 841.89, M = 64, AN = W - 2 * M
  const tinta = rgb(0.07, 0.07, 0.08), azul = rgb(0.13, 0.22, 0.5), gris = rgb(0.46, 0.47, 0.5)
  const SZ = 10.5, LEAD = 13.6, LIMITE = 112
  let logo = null
  try { if (logoPng) { logo = await pdf.embedPng(logoPng); logo.asp = logoAsp || 3.2 } } catch { logo = null }
  pdf.setTitle(`Certificación ${consecutivo || ''}`.trim()); pdf.setAuthor(EMPRESA.razon); pdf.setSubject('Certificación de vinculación'); pdf.setCreator('Gerencia Ecogis Geomatic')

  const limpio = x => String(x ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF\u2022\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u20AC]/g, '?')
  // pdf-lib mide con kerning pero dibuja sin él: se mide letra por letra para que los espacios no se coman
  const ancho = (t, f, sz) => { let w = 0; for (const ch of t) w += f.widthOfTextAtSize(ch, sz); return w }

  // Palabras con sus tramos (una palabra puede mezclar negrita y texto normal, p. ej. "PARRA,")
  const palabras = runs => {
    const out = []; let nueva = true
    for (const r of runs) limpio(r.t).split(' ').forEach((p, i) => {
      if (i > 0) nueva = true
      if (p === '') return
      if (nueva || !out.length) out.push({ segs: [{ t: p, b: !!r.b }] }); else out[out.length - 1].segs.push({ t: p, b: !!r.b })
      nueva = false
    })
    out.forEach(w => { w.w = w.segs.reduce((a, s) => a + ancho(s.t, s.b ? bold : font, SZ), 0) })
    return out
  }
  const envolver = (ws, maxW) => {
    const sp = ancho(' ', font, SZ), ls = []; let l = [], w = 0
    for (const p of ws) {
      const nw = l.length ? w + sp + p.w : p.w
      if (nw > maxW && l.length) { ls.push(l); l = [p]; w = p.w } else { l.push(p); w = nw }
    }
    if (l.length) ls.push(l); return ls
  }

  const st = { page: null, y: 0, n: 0 }
  const marcaAgua = pg => {
    if (!vistaPrevia) return
    pg.drawText('VISTA PREVIA', { x: 110, y: 250, size: 84, font: bold, color: rgb(0.8, 0.82, 0.86), opacity: 0.5, rotate: degrees(40) })
  }
  const nuevaPagina = () => {
    const pg = pdf.addPage([W, H]); st.page = pg; st.n++
    marcaAgua(pg)
    const hl = st.n === 1 ? 46 : 30
    if (logo) pg.drawImage(logo, { x: M, y: H - 46 - hl, width: hl * logo.asp, height: hl })
    else pg.drawText(EMPRESA.razon, { x: M, y: H - 70, size: 14, font: bold, color: azul })
    if (st.n === 1) {
      let y = H - 46 - hl - 38
      pg.drawText(EMPRESA.encabezado, { x: M, y, size: 13, font: bold, color: tinta }); y -= 16
      pg.drawText('CERTIFICA QUE:', { x: M, y, size: 10.5, font: bold, color: tinta }); y -= 8
      pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.9, color: azul })
      st.y = y - 22
    } else {
      const y = H - 46 - hl - 10
      pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.9, color: azul }); st.y = y - 22
    }
  }
  const asegurar = h => { if (st.y - h < LIMITE) nuevaPagina() }

  const dibujarLinea = (pg, ws, x, y, maxW, justificar) => {
    const sp = ancho(' ', font, SZ); let gap = sp
    if (justificar && ws.length > 1) {
      const extra = maxW - ws.reduce((a, p) => a + p.w, 0) - sp * (ws.length - 1)
      const g = sp + extra / (ws.length - 1); if (g >= sp * 0.7 && g <= sp * 3.2) gap = g
    }
    let cx = x
    for (const p of ws) { for (const s of p.segs) { const f = s.b ? bold : font; pg.drawText(s.t, { x: cx, y, size: SZ, font: f, color: tinta }); cx += ancho(s.t, f, SZ) } cx += gap }
  }
  const parrafo = (runs, { x = M, maxW = AN, despues = 8, vinieta = false } = {}) => {
    const ls = envolver(palabras(runs), maxW)
    ls.forEach((ws, i) => {
      asegurar(LEAD)
      if (vinieta && i === 0) st.page.drawText('•', { x: x - 14, y: st.y, size: SZ, font, color: tinta })
      dibujarLinea(st.page, ws, x, st.y, maxW, i < ls.length - 1)
      st.y -= LEAD
    })
    st.y -= despues
  }
  const texto = (t, x, y, { f = font, sz = SZ, color = tinta } = {}) => st.page.drawText(limpio(t), { x, y, size: sz, font: f, color })

  nuevaPagina()
  const T = construirTexto(snap)
  parrafo(T.parrafo, { despues: 7 })
  T.items.forEach(it => parrafo([n(it)], { x: M + 24, maxW: AN - 24, despues: 4.5, vinieta: true }))
  st.y -= 3
  if (T.aclaracion) parrafo(T.aclaracion, { despues: 7 })
  parrafo(T.cierre, { despues: 14 })

  // ---- Bloque de firma ----
  asegurar(156)
  texto('Atentamente,', M, st.y); st.y -= 66
  const yl = st.y
  if (firmaPng) {
    const img = await pdf.embedPng(firmaPng), mw = 175, mh = 58, k = Math.min(mw / img.width, mh / img.height)
    st.page.drawImage(img, { x: M + 6, y: yl + 3, width: img.width * k, height: img.height * k })
  }
  st.page.drawLine({ start: { x: M, y: yl }, end: { x: M + 215, y: yl }, thickness: 0.8, color: tinta })
  const f = T.firmante
  texto(String(f.nombre).toUpperCase(), M, yl - 14, { f: bold })
  texto(`${ABREV_DOC.CC} ${fmtDocumento(f.documento, 'CC')}`, M, yl - 27)
  texto(f.cargo, M, yl - 40)
  texto(EMPRESA.razon, M, yl - 53)

  // QR + código de verificación
  if (qr && qr.length) {
    const tam = 64, mod = tam / qr.length, qx = W - M - tam, qy = yl - 53
    for (let r = 0; r < qr.length; r++) {
      let c = 0
      while (c < qr.length) {
        if (!qr[r][c]) { c++; continue }
        let e = c; while (e < qr.length && qr[r][e]) e++
        st.page.drawRectangle({ x: qx + c * mod, y: qy + (qr.length - 1 - r) * mod, width: (e - c) * mod + 0.15, height: mod + 0.15, color: tinta }); c = e
      }
    }
  }
  let yn = yl - 72
  if (firmaPng && firmadoEn) {
    let cuando = ''
    try { cuando = new Date(firmadoEn).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { cuando = String(firmadoEn) }
    texto(`Firmado electrónicamente por ${f.nombre} el ${cuando} (hora de Colombia).`, M, yn, { sz: 7.5, color: gris }); yn -= 10.5
  }
  if (codigo) {
    const url = String(urlVerificacion || '').replace(/^https?:\/\//, '')
    texto(`Certificación ${consecutivo || ''} · Código de verificación ${formatoCodigo(codigo)}${url ? ' · ' + url : ''}`, M, yn, { sz: 7.5, color: gris })
  }

  // ---- Pie de página en todas las hojas ----
  const pgs = pdf.getPages()
  pgs.forEach((pg, i) => {
    const l = [`NIT: ${EMPRESA.nit}`, `Domicilio principal: ${EMPRESA.domicilio}`, `Correo: ${EMPRESA.correo} | Tel: ${EMPRESA.tel}`]
    l.forEach((t, k) => pg.drawText(limpio(t), { x: M, y: 74 - k * 12.5, size: 8.5, font: bold, color: gris }))
    pg.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.8, color: azul })
    if (pgs.length > 1) { const t = `Página ${i + 1} de ${pgs.length}`; pg.drawText(t, { x: W - M - ancho(t, font, 8), y: 74, size: 8, font, color: gris }) }
  })
  return pdf.save()
}
