import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from './supabase'
import logo from './logo.svg'

const APP = 'Gerencia Ecogis Geomatic'
let ACTOR = null
const registrar = (accion, detalle) => { if (ACTOR) supabase.from('activity').insert({ user_id: ACTOR.id, user_nombre: ACTOR.nombre || ACTOR.email, accion, detalle }).then(() => {}) }
const SUB_PROYECTO = ['01_Contrato-y-Propuesta', '02_Planeacion', '03_Captura-de-Campo', '04_Procesamiento-y-Analisis', '05_Control-de-Calidad', '06_Entregables', '07_Cierre-y-Evaluacion']

const TIPOS = ['Contrato', 'Informe técnico', 'Hoja de vida', 'Cartografía / SIG', 'Plano / CAD', 'Hoja de cálculo', 'Presentación', 'Imagen', 'Facturación', 'Legal', 'Otro']
const COLORES = ['#374845', '#2a2aff', '#00cdff', '#e53935', '#fb8c00', '#43a047', '#8e24aa', '#6d4c41']
const COL = { pdf: '#e53935', doc: '#2a2aff', docx: '#2a2aff', xls: '#2e7d32', xlsx: '#2e7d32', csv: '#2e7d32', ppt: '#fb8c00', pptx: '#fb8c00', dwg: '#6d4c41', dxf: '#6d4c41', shp: '#8e24aa', kml: '#8e24aa', kmz: '#8e24aa', geojson: '#8e24aa', tif: '#00a6cc', tiff: '#00a6cc', jpg: '#c2185b', jpeg: '#c2185b', png: '#c2185b', zip: '#546e7a' }
const fmt = b => (!b ? '—' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.ceil(b / 1024) + ' KB')
const fecha = d => new Date(d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
const ext = n => (n.includes('.') ? n.split('.').pop() : '').toLowerCase()
const detectar = n => {
  const e = ext(n)
  if (['shp', 'shx', 'dbf', 'prj', 'kml', 'kmz', 'geojson', 'gpkg', 'tif', 'tiff'].includes(e)) return 'Cartografía / SIG'
  if (['dwg', 'dxf'].includes(e)) return 'Plano / CAD'
  if (['xls', 'xlsx', 'csv'].includes(e)) return 'Hoja de cálculo'
  if (['ppt', 'pptx'].includes(e)) return 'Presentación'
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(e)) return 'Imagen'
  if (['pdf', 'doc', 'docx'].includes(e)) return 'Informe técnico'
  return 'Otro'
}
const signed = async (path, name) => {
  const { data, error } = await supabase.storage.from(path?.startsWith('hv/') ? 'hojas-vida' : 'documentos').createSignedUrl(path, 3600, name ? { download: name } : undefined)
  return error ? null : data.signedUrl
}
const cargarMammoth = () => window.mammoth ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js'
  s.onload = ok; s.onerror = no; document.head.appendChild(s)
})

const ESTADOS = { borrador: 'Borrador', revision: 'En revisión', vigente: 'Vigente', obsoleto: 'Obsoleto' }
const cargarLib = (src, g) => window[g] ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s) })
const subirGrande = async (file, path, onProg) => {
  await cargarLib('https://cdn.jsdelivr.net/npm/tus-js-client@4.1.0/dist/tus.min.js', 'tus')
  const { data: { session } } = await supabase.auth.getSession()
  const ref = new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]
  return new Promise(resolve => {
    const up = new window.tus.Upload(file, {
      endpoint: `https://${ref}.storage.supabase.co/storage/v1/upload/resumable`, retryDelays: [0, 3000, 5000, 10000, 20000], headers: { authorization: `Bearer ${session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, 'x-upsert': 'false' },
      uploadDataDuringCreation: true, removeFingerprintOnSuccess: true, chunkSize: 6 * 1024 * 1024,
      metadata: { bucketName: 'documentos', objectName: path, contentType: file.type || 'application/octet-stream', cacheControl: 3600 },
      onError: e => resolve({ message: 'No se pudo subir (' + (e.message || e) + '). Revisa el límite de tamaño de tu plan en Supabase.' }),
      onProgress: (a, t) => onProg(Math.round((a / t) * 100)), onSuccess: () => resolve(null)
    })
    up.findPreviousUploads().then(prev => { if (prev.length) up.resumeFromPreviousUpload(prev[0]); up.start() })
  })
}
const limpio = t => t.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')
const crearProyectoCompleto = async (padreId, hermanos, perfil, cliente, nombre) => {
  const anio = new Date().getFullYear()
  const nums = hermanos.filter(n => n.startsWith(anio + '-')).map(n => parseInt(n.slice(5, 8)) || 0)
  const cod = `${anio}-${String(Math.max(0, ...nums) + 1).padStart(3, '0')}`
  const { data, error } = await supabase.from('folders').insert({ nombre: `${cod}_${limpio(cliente)}_${limpio(nombre)}`, parent_id: padreId, color: '#2a2aff', created_by: perfil.id }).select().single() if (error) return { error } await supabase.from('folders').insert(SUB_PROYECTO.map(n => ({ nombre: n, parent_id: data.id, color: '#2a2aff', created_by: perfil.id }))) const { data: proyecto } = await supabase.from('proyectos').insert({ folder_id: data.id, codigo: cod, nombre: nombre.trim(), cliente: cliente.trim(), created_by: perfil.id }).select().single() registrar('Creó proyecto', `${cod} ${nombre.trim()}`) return { data, proyecto } } const hoyStr = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) } const GRUPOS = [ { t: 'Gestión', items: [['proy', 'Proyectos'], ['tareas', 'Tareas y cronograma'], ['equipos', 'Equipos y reservas'], ['firmas', 'Firmas electrónicas'], ['ind', 'Indicadores']] }, { t: 'Comercial', items: [['opor', 'Oportunidades'], ['hab', 'Documentos habilitantes'], ['pqrs', 'PQRS (posventa)']] } ] const EST_T = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha', bloqueada: 'Bloqueada' } const EST_O = { identificada: 'Identificada', evaluando: 'Evaluando', preparando: 'Preparando propuesta', presentada: 'Presentada', adjudicada: 'Adjudicada', perdida: 'Perdida', descartada: 'Descartada' } const MODALIDADES = ['Licitación pública', 'Selección abreviada', 'Concurso de méritos', 'Contratación directa', 'Mínima cuantía', 'Cotización privada', 'Otra'] const CAT_H = ['Jurídico', 'Financiero', 'Técnico', 'Experiencia', 'Otro'] const ESTA = { pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', cancelado: 'Cancelado' } const useUsuarios = () => { const [us, setUs] = useState([]); useEffect(() => { supabase.from('profiles').select('id,nombre,email').eq('activo', true).order('nombre').then(({ data }) => setUs(data \vert{}\vert{} [])) }, []); return us } const nom = (us, id) => { const u = us.find(x => x.id === id); return u ? (u.nombre \vert{}\vert{} u.email) : '' } const vacioNull = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v])) const plata = v => (v == null ? '—' : '$ ' + Number(v).toLocaleString('es-CO')) const sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('') const EST_Q = { recibida: 'Recibida', en_tramite: 'En trámite', respondida: 'Respondida', cerrada: 'Cerrada' } const TIPO_Q = { peticion: 'Petición', queja: 'Queja', reclamo: 'Reclamo', sugerencia: 'Sugerencia' } const pin6 = () => String(Math.floor(100000 + Math.random() * 900000)) const wa = t => 'https://wa.me/?text=' + encodeURIComponent(t) const PERFIL_KEY = 'geoteca_perfil', CAT_KEY = 'geoteca_cat' const leerJSON = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } } const leerCat = () => leerJSON(CAT_KEY) \vert{}\vert{} { proyectos: [], equipos: [] } const refrescarCat = async () => { if (!navigator.onLine) return leerCat() try { const { data: p } = await supabase.from('proyectos').select('id,codigo,nombre,cliente,folder_id,estado').neq('estado', 'cerrado').order('codigo', { ascending: false }) const { data: e } = await supabase.from('equipos').select('id,codigo,nombre,tipo').eq('estado', 'operativo').order('codigo') if (p && e) localStorage.setItem(CAT_KEY, JSON.stringify({ proyectos: p, equipos: e })) } catch { /* sin conexión: se usa lo guardado */ } return leerCat() } const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16))) const abrirIDB = () => new Promise((ok, no) => { const r = indexedDB.open('geoteca', 1); r.onupgradeneeded = () => r.result.createObjectStore('reportes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) const idbTodos = async () => { const db = await abrirIDB(); return new Promise((ok, no) => { const q = db.transaction('reportes').objectStore('reportes').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) }) } const idbPoner = async r => { const db = await abrirIDB(); return new Promise((ok, no) => { const t = db.transaction('reportes', 'readwrite'); t.objectStore('reportes').put(r); t.oncomplete = ok; t.onerror = () => no(t.error) }) } const idbBorrar = async id => { const db = await abrirIDB(); return new Promise((ok, no) => { const t = db.transaction('reportes', 'readwrite'); t.objectStore('reportes').delete(id); t.oncomplete = ok; t.onerror = () => no(t.error) }) } const avisarReportes = () => window.dispatchEvent(new Event('geoteca-reportes')) const comprimir = (file, max = 1600) => new Promise(ok => { const img = new Image() img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => ok(b \vert{}\vert{} file), 'image/jpeg', 0.8); URL.revokeObjectURL(img.src) } img.onerror = () => ok(file); img.src = URL.createObjectURL(file) }) const ubicar = (espera = 15000) => new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), prec: Math.round(p.coords.accuracy) }), () => ok(null), { enableHighAccuracy: true, timeout: espera, maximumAge: 60000 }) : ok(null)) const CHK_SEG = ['Elementos de protección personal completos', 'Botiquín de primeros auxilios', 'Comunicación disponible (celular o radio) y punto de contacto informado', 'Plan de emergencia conocido por el equipo', 'Riesgos evaluados (terreno, clima, orden público, fauna)', 'Salida reportada al jefe inmediato'] const CHK_DRON = ['Piloto con licencia o certificación vigente según la normativa aeronáutica', 'Zona y espacio aéreo sin restricciones verificados', 'Clima y viento aptos para el vuelo', 'Baterías cargadas y equipo revisado (hélices, GPS, control)', 'Plan de vuelo y zona de seguridad definidos', 'Personal ajeno alejado de la zona de operación'] const CLIMAS = ['Despejado', 'Nublado', 'Lluvia', 'Viento fuerte', 'Calor extremo']  const pdfBuilder = async () => { await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', 'PDFLib') const { PDFDocument, StandardFonts, rgb } = window.PDFLib const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold) const W = 595, H = 842, m = 50, c = rgb(0.22, 0.28, 0.27), az = rgb(0.16, 0.16, 1), st = { page: pdf.addPage([W, H]), y: H - 60 } const nueva = () => { st.page = pdf.addPage([W, H]); st.y = H - 60 } const limpio = x => String(x ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?') const lineas = (txt, f, size, ancho) => { const out = []; for (const par of txt.split('\n')) { let l = ''; for (const w of par.split(' ')) { const t2 = l ? l + ' ' + w : w; if (f.widthOfTextAtSize(t2, size) > ancho && l) { out.push(l); l = w } else l = t2 } out.push(l) } return out } const t = (txt, o = {}) => { const f = o.bold ? bold : font, size = o.size \vert{}\vert{} 10; for (const ln of lineas(limpio(txt), f, size, W - 2 * m - (o.x \vert{}\vert{} 0))) { if (st.y < 60) nueva(); st.page.drawText(ln, { x: m + (o.x \vert{}\vert{} 0), y: st.y, size, font: f, color: o.color \vert{}\vert{} c }); st.y -= size + 4 } st.y -= o.dy ?? 2 } const h = txt => { st.y -= 8; t(txt, { bold: true, size: 12, color: az, dy: 4 }) } return { pdf, st, t, h, nueva, m, rgb, font, c, limpio } } const altaDoc = async ({ carpeta, prefijo, blob, nombre, tipo, categoria, uid, unombre, extra = {} }) => { const path = `${carpeta || 'raiz'}/${prefijo}-${nombre.replace(/[^\w.\-]/g, '_')}`
  const up = await supabase.storage.from('documentos').upload(path, blob, { contentType: tipo })
  if (up.error && !/exist|duplicate/i.test(up.error.message)) throw up.error
  const { data: ex } = await supabase.from('documents').select('*').eq('path', path).maybeSingle(); if (ex) return ex
  const { data, error } = await supabase.from('documents').insert({ folder_id: carpeta, nombre, path, tamano: blob.size, tipo, categoria, uploaded_by: uid, uploaded_by_nombre: unombre, ...extra }).select().single()
  if (error) throw error; return data
}
const armarPdfReporte = async (r, pr, equipos) => {
  const b = await pdfBuilder(), { t, h, st, pdf, nueva, m, rgb } = b
  t('REPORTE DE CAMPO', { bold: true, size: 18, dy: 6 }); t(`Ecogis Geomatic S.A.S. · ${pr.codigo} · ${pr.nombre}`, { size: 11, dy: 8 }) t(`Fecha: ${r.fecha}   Hora: ${r.hora}   Elaboró: ${r.autor}`); t(`Cliente: ${pr.cliente \vert{}\vert{} '-'}`) t(`Ubicación: ${r.ubicacion ? `${r.ubicacion.lat}, ${r.ubicacion.lng} (precisión ${r.ubicacion.prec} m)` : 'no registrada'}`)
  t(`Clima: ${r.clima \vert{}\vert{} '-'}   Personal en campo:${r.personal || '-'}`)
  t(`Equipos: ${(r.equipos \vert{}\vert{} []).map(id => equipos.find(e => e.id === id)?.nombre \vert{}\vert{} id).join(', ') \vert{}\vert{} '-'}`) h('Actividades realizadas'); t(r.actividades); h('Observaciones y novedades'); t(r.observaciones \vert{}\vert{} 'Sin novedades.') if (r.incidente) { h('ACCIDENTE / INCIDENTE'); t(r.incidente_detalle \vert{}\vert{} 'Sin detalle', { color: rgb(0.8, 0.1, 0.1) }) } h('Lista de chequeo de seguridad'); CHK_SEG.forEach((x, i) => t(`${r.checklist?.[i] ? '[X]' : '[  ]'} ${x}`)) if (r.dron) { h('Operación con dron'); CHK_DRON.forEach((x, i) => t(`${r.dron_checklist?.[i] ? '[X]' : '[  ]'} ${x}`)) } if (r.fotos.length) { h('Registro fotográfico') for (let i = 0; i < r.fotos.length; i += 2) { const par = r.fotos.slice(i, i + 2), imgs = [] for (const ft of par) imgs.push(await pdf.embedJpg(await (await comprimir(ft.blob, 800)).arrayBuffer())) const alto = Math.max(...imgs.map(im => (im.height / im.width) * 235)) if (st.y - alto - 30 < 50) nueva() imgs.forEach((im, k) => st.page.drawImage(im, { x: m + k * 255, y: st.y - (im.height / im.width) * 235, width: 235, height: (im.height / im.width) * 235 })) st.y -= alto + 4 par.forEach((ft, k) => st.page.drawText(b.limpio(`${i + k + 1}. ${ft.pie \vert{}\vert{} ''}${ft.lat ? ` (${ft.lat}, ${ft.lng})` : ''}`).slice(0, 72), { x: m + k * 255, y: st.y - 8, size: 8, font: b.font, color: b.c }))
      st.y -= 22
    }
  }
  return pdf.save()
}
const subirReporte = async r => {
  const prog = r.progreso || (r.progreso = { fotos: {} })
  r.estado = 'enviando'; await idbPoner(r); avisarReportes()
  const { data: pr, error: e0 } = await supabase.from('proyectos').select('*').eq('id', r.proyecto_id).single(); if (e0) throw e0
  let carpeta = pr.folder_id
  if (carpeta) { const { data: sf } = await supabase.from('folders').select('id').eq('parent_id', carpeta).eq('nombre', '03_Captura-de-Campo').is('deleted_at', null).maybeSingle(); if (sf) carpeta = sf.id }
  const f8 = r.fecha.replaceAll('-', ''), cod = pr.codigo || 'SIN-CODIGO', base = { carpeta, prefijo: r.id.slice(0, 8), uid: r.user_id, unombre: r.autor }
  for (const [i, ft] of r.fotos.entries()) {
    if (prog.fotos[ft.id]) continue
    const d = await altaDoc({ ...base, blob: ft.blob, nombre: `${cod}_Foto-Campo-${String(i + 1).padStart(2, '0')}_v01_${f8}.jpg`, tipo: 'image/jpeg', categoria: 'Imagen', extra: { etiquetas: ['campo', 'reporte'] } }) prog.fotos[ft.id] = d.id; await idbPoner(r) } if (!prog.fila) { const { error } = await supabase.from('reportes_campo').upsert({ id: r.id, proyecto_id: r.proyecto_id, user_id: r.user_id, fecha: r.fecha, hora: r.hora, ubicacion: r.ubicacion, clima: r.clima \vert{}\vert{} null, personal: r.personal \vert{}\vert{} null, equipos: r.equipos, actividades: r.actividades, observaciones: r.observaciones \vert{}\vert{} null, checklist: r.checklist, dron: r.dron, dron_checklist: r.dron_checklist, incidente: r.incidente, incidente_detalle: r.incidente_detalle \vert{}\vert{} null, fotos: r.fotos.map(x => ({ doc: prog.fotos[x.id], pie: x.pie, lat: x.lat, lng: x.lng, at: x.at })) }) if (error) throw error; prog.fila = true; await idbPoner(r) } if (!prog.pdf) { const bytes = await armarPdfReporte(r, pr, leerCat().equipos) const d = await altaDoc({ ...base, blob: new Blob([bytes], { type: 'application/pdf' }), nombre: `${cod}_Reporte-Campo-${r.hora.replace(':', '')}_v01_${f8}.pdf`, tipo: 'application/pdf', categoria: 'Informe técnico' })
    await supabase.from('reportes_campo').update({ pdf_document_id: d.id }).eq('id', r.id); prog.pdf = d.id; await idbPoner(r)
  }
  if (r.incidente && !prog.evento) { await supabase.from('eventos_sgi').insert({ tipo: 'accidente', fecha: r.fecha, detalle: `Reporte de campo ${cod}: ${r.incidente_detalle \vert{}\vert{} 'sin detalle'}`, created_by: r.user_id }); prog.evento = true; await idbPoner(r) } await idbBorrar(r.id); registrar('Envió reporte de campo', `${cod} ${r.fecha}`) } let sincronizando = false const sincronizarReportes = async () => { if (sincronizando \vert{}\vert{} !navigator.onLine) return sincronizando = true try { const { data: { session } } = await supabase.auth.getSession(); if (!session) return for (const r of await idbTodos()) { if (!['pendiente', 'error', 'enviando'].includes(r.estado)) continue try { await subirReporte(r) } catch (e) { r.estado = 'error'; r.error = String(e.message \vert{}\vert{} e).slice(0, 160); await idbPoner(r); avisarReportes() } } } finally { sincronizando = false; avisarReportes() } } const generarActa = async (p, perfil) => { const { data: subs } = await supabase.from('folders').select('id,nombre').eq('parent_id', p.folder_id).is('deleted_at', null) const ent = subs?.find(x => x.nombre.startsWith('06_')), cie = subs?.find(x => x.nombre.startsWith('07_')) const { data: docs } = ent ? await supabase.from('documents').select('*').eq('folder_id', ent.id).is('deleted_at', null).order('nombre') : { data: [] } const b = await pdfBuilder(), { t, h, st, m, c } = b, hoy = hoyStr() t('ACTA DE ENTREGA', { bold: true, size: 18, dy: 6 }); t('Ecogis Geomatic S.A.S.', { size: 11, dy: 10 }) t(`Proyecto: ${p.codigo} · ${p.nombre}`, { bold: true }); t(`Cliente: ${p.cliente || '-'}`); t(`Responsable del proyecto: ${p.responsable \vert{}\vert{} '-'}`) t(`Inicio: ${p.fecha_inicio || '-'}   Entrega prevista: ${p.fecha_fin_prevista \vert{}\vert{} '-'}   Fecha de esta acta:${hoy}`)
  if (p.descripcion) { h('Descripción'); t(p.descripcion) }
  h('Productos entregados')
  if (docs?.length) docs.forEach((d, i) => t(`${i + 1}.${d.nombre}  (versión ${d.version},${d.estado})`)); else t('[ Relacione aquí los productos entregados ]')
  h('Observaciones'); for (let i = 0; i < 3; i++) t('______________________________________________________________________', { dy: 6 })
  h('Constancia'); t('Se deja constancia de la entrega de los productos relacionados en la fecha indicada.', { dy: 30 })
  const linea = (x, y, txt) => { st.page.drawLine({ start: { x, y }, end: { x: x + 210, y }, thickness: 0.7, color: c }); st.page.drawText(b.limpio(txt), { x, y: y - 12, size: 9, font: b.font, color: c }) }
  if (st.y < 190) b.nueva()
  const y0 = st.y - 40; linea(m, y0, 'Entrega: Ecogis Geomatic S.A.S.'); linea(m + 260, y0, 'Recibe: Cliente'); linea(m, y0 - 55, 'Nombre y cargo'); linea(m + 260, y0 - 55, 'Nombre, cargo y documento')
  const bytes = await b.pdf.save()
  return altaDoc({ carpeta: cie?.id || p.folder_id, prefijo: uuid().slice(0, 8), blob: new Blob([bytes], { type: 'application/pdf' }), nombre: `${p.codigo}_Acta-de-Entrega_v01_${hoy.replaceAll('-', '')}.pdf`, tipo: 'application/pdf', categoria: 'Informe técnico', uid: perfil.id, unombre: perfil.nombre || perfil.email, extra: { estado: 'borrador' } })
}
const FileIcon = ({ n }) => <div className="fi" style={{ background: COL[ext(n)] || '#546e7a' }}>{ext(n).slice(0, 4) || 'file'}</div>
const FolderIcon = ({ c }) => <svg width="46" height="46" viewBox="0 0 24 24" fill={c || '#374845'}><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" /></svg>
const Logo = ({ h = 40, sub = true }) => <div className="logo"><img src={logo} alt="Ecogis Geomatic SAS" height={h} />{sub && <span className="appn">Gerencia</span>}</div>
const ICONOS = { home: 'M3 11l9-8 9 8M5 10v10h14V10', folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', briefcase: 'M3 8h18v11H3zM9 8V5h6v3', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', chat: 'M4 5h16v11H9l-5 4z', gps: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', okc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6', pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M17 5a3 3 0 0 1 0 6M18 14c2.5.5 4 2.5 4 6', download: 'M12 4v11M7 11l5 5 5-5M4 20h16', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', menu: 'M4 6h16M4 12h16M4 18h16', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', cv: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6', check: 'M5 13l4 4L19 7' }
const Ico = ({ n, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONOS[n]} /></svg>
const Cargando = ({ texto = 'Cargando…' }) => <div className="ecogis-loader" role="status"><span className="ecogis-spin" /><span>{texto}</span></div>

let abrirDialogoGlobal = null
const pedirDialogo = cfg => new Promise(resolve => {
  if (abrirDialogoGlobal) abrirDialogoGlobal({ ...cfg, resolve })
  else resolve(cfg.tipo === 'confirm' ? false : null)
})
const confirmar = opts => pedirDialogo({ tipo: 'confirm', ...opts })
const pedirTexto = opts => pedirDialogo({ tipo: 'text', ...opts })
const pedirCampos = opts => pedirDialogo({ tipo: 'fields', ...opts })

function EcogisEstilos() {
  return (
    <style>{`
      @keyframes ecogisFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes ecogisModal { from { opacity: 0; transform: scale(0.985); } to { opacity: 1; transform: scale(1); } }
      @keyframes ecogisSpin { to { transform: rotate(360deg); } }
      .content > .page, .content > .panel, .drive > .panel { animation: ecogisFade 0.22s ease-out; }
      .modal { animation: ecogisFade 0.16s ease-out; }
      .modal > .dlg, .modal > .pv { animation: ecogisModal 0.18s ease-out; }
      .ecogis-loader { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 52px 20px; color: #5f6f6c; font-size: 0.92rem; animation: ecogisFade 0.2s ease-out; }
      .ecogis-spin { width: 24px; height: 24px; border-radius: 50%; border: 2.5px solid rgba(55, 72, 69, 0.18); border-top-color: #2a2aff; animation: ecogisSpin 0.75s linear infinite; }
      .ecogis-dlg-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
      .ecogis-dlg-head h3 { margin: 0; }
      .ecogis-dlg-ico { width: 32px; height: 32px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; background: rgba(42, 42, 255, 0.09); color: #2a2aff; flex-shrink: 0; }
      .ecogis-dlg-ico.peligro { background: rgba(229, 57, 53, 0.1); color: #c62828; }
      .ecogis-dlg-ta { width: 100%; font: inherit; padding: 10px; border: 1px solid var(--line, #dce3e1); border-radius: 8px; resize: vertical; box-sizing: border-box; }
      .kpi-tech { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; text-align: left; transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease; }
      .kpi-tech:hover { transform: translateY(-2px); }
      .kpi-top { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .kpi-ico { width:
