import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from './supabase'
import logo from './logo.svg'
import { EMPRESA, TIPOS_DOC, SIN_CONTRATO, sinContrato, MODALIDADES as MODALIDADES_VINC, DEDICACIONES, PLANTILLAS_FUNCIONES, armarSnapshot, matrizQR, generarCertificadoPdf, nombreArchivoCertificado, formatoCodigo, miles } from './certificadoPdf.js'
import { generarContratoPdf, construirContrato, bloquesAEditable, bloquesDesdeEditable, extraPorDefecto, nombreArchivoContrato } from './contratoPdf.js'

const APP = 'Portal corporativo'
let ACTOR = null
const registrar = (accion, detalle) => { const tm = TOAST_ACCION[accion]; if (tm) toast.ok(tm, detalle ? String(detalle).slice(0, 70) : ''); if (ACTOR) supabase.from('activity').insert({ user_id: ACTOR.id, user_nombre: ACTOR.nombre || ACTOR.email, accion, detalle }).then(() => {}) }
const SUB_PROYECTO = ['01_Contrato-y-Propuesta', '02_Planeacion', '03_Captura-de-Campo', '04_Procesamiento-y-Analisis', '05_Control-de-Calidad', '06_Entregables', '07_Cierre-y-Evaluacion']

const NAVH = { max: 0, ultimo: null }
const TOAST_ACCION = { 'Envió informe de pago': 'Informe enviado', 'Revisó informe de pago': 'Informe actualizado', 'Generó contrato': 'Contrato generado', 'Emitió certificado laboral': 'Certificado generado', 'Firmó certificado laboral': 'Certificado firmado', 'Anuló certificado laboral': 'Certificado anulado', 'Solicitó certificado laboral': 'Solicitud enviada', 'Registró vinculación': 'Vinculación guardada', 'Subió': 'Archivo subido', 'Subió nueva versión': 'Nueva versión subida', 'Subió carpeta': 'Carpeta subida', 'Solicitó revisión/aprobación': 'Solicitud enviada', 'Solicitó firmas': 'Solicitud de firma enviada', 'Restauró': 'Elemento restaurado', 'Reservó equipo': 'Reserva registrada', 'Registró evento': 'Evento registrado', 'Registró en hoja de vida': 'Registro guardado', 'Gestionó PQRS': 'PQRS actualizada', 'Generó acta de entrega': 'Acta de entrega generada', 'Generó PDF firmado': 'PDF firmado generado', 'Firmó electrónicamente': 'Documento firmado', 'Exportó listado maestro': 'Listado maestro exportado', 'Exportó el banco de hojas de vida': 'Excel generado', 'Envió reporte de campo': 'Reporte de campo enviado', 'Envió a la papelera': 'Enviado a la papelera', 'Eliminó definitivamente': 'Eliminado definitivamente', 'Eliminó candidato': 'Candidato eliminado', 'Descargó respaldo': 'Respaldo descargado', 'Descargó carpeta en ZIP': 'ZIP descargado', 'Activó la verificación en dos pasos': 'Verificación en dos pasos activada', 'Desactivó la verificación en dos pasos': 'Verificación en dos pasos desactivada', 'Creó proyecto': 'Proyecto creado', 'Creó proyecto desde oportunidad': 'Proyecto creado', 'Creó enlace para compartir': 'Enlace creado', 'Creó encuesta': 'Encuesta creada', 'Canceló solicitud de firma': 'Solicitud cancelada', 'Cambió tarea': 'Tarea actualizada', 'Agregó hoja de vida': 'Hoja de vida guardada', 'Actualizó proyecto': 'Proyecto actualizado', 'Actualizó propiedades': 'Propiedades actualizadas', 'Actualizó habilitante': 'Habilitante actualizado', 'Actualizó candidato': 'Candidato actualizado', 'Aprobó': 'Documento aprobado', 'Rechazó': 'Documento rechazado' }

let emitirToast = null
const toast = { ok: (t, d) => emitirToast?.({ tipo: 'ok', t, d }), error: (t, d) => emitirToast?.({ tipo: 'error', t, d }), info: (t, d) => emitirToast?.({ tipo: 'info', t, d }) }
function ToastHost() {
  const [l, setL] = useState([])
  useEffect(() => {
    emitirToast = x => {
      const id = uuid()
      setL(a => (a.some(y => y.t === x.t && y.d === x.d) ? a : [...a.slice(-3), { ...x, id }]))
      setTimeout(() => setL(a => a.filter(y => y.id !== id)), x.tipo === 'error' ? 6500 : 3400)
    }
    return () => { emitirToast = null }
  }, [])
  return (
    <div className="toasts" aria-live="polite">
      {l.map(x => (
        <div key={x.id} className={'toast ' + x.tipo} role="status">
          <span className="toast-ic"><Ico n={x.tipo === 'error' ? 'alert' : x.tipo === 'info' ? 'info' : 'check'} size={15} /></span>
          <div><b>{x.t}</b>{x.d ? <span>{x.d}</span> : null}</div>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setL(a => a.filter(y => y.id !== x.id))}><Ico n="x" size={14} /></button>
        </div>
      ))}
    </div>
  )
}
const Vacio = ({ ic = 'inbox', t, d, children }) => <div className="vacio vacio-pro"><span className="vacio-ic"><Ico n={ic} size={26} /></span><b>{t}</b>{d ? <p>{d}</p> : null}{children}</div>
const Esq = ({ filas = 4, grid }) => grid
  ? <div className="esq-grid" aria-hidden="true">{Array.from({ length: filas }, (_, i) => <i key={i} className="sk esq-card" />)}</div>
  : <div aria-busy="true" aria-label="Cargando">{Array.from({ length: filas }, (_, i) => <div key={i} className="esq-fila"><i className="sk" style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }} /><div style={{ flex: 1 }}><i className="sk sk-linea" style={{ width: (64 - (i % 3) * 12) + '%' }} /><i className="sk sk-linea" style={{ width: (30 + (i % 2) * 16) + '%', height: 9, margin: '6px 0 0' }} /></div></div>)}</div>
function AtajosGlobales() {
  useEffect(() => {
    const k = e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (document.querySelector('.dlg-sm[role="dialog"]')) return
      const ms = document.querySelectorAll('.modal'), top = ms[ms.length - 1]
      if (top) { e.preventDefault(); top.click() }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  return null
}
const logoPng = async pdf => {
  try {
    const txt = await (await fetch(logo)).text(), vb = txt.match(/viewBox\s*=\s*["']([^"']+)["']/i)
    let asp = 3.2
    if (vb) { const p = vb[1].trim().split(/[\s,]+/).map(Number); if (p[2] > 0 && p[3] > 0) asp = p[2] / p[3] }
    const cw = 900, ch = Math.round(cw / asp), img = new Image()
    img.width = cw; img.height = ch; img.src = logo
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; cv.getContext('2d').drawImage(img, 0, 0, cw, ch)
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'))
    const png = await pdf.embedPng(await blob.arrayBuffer()); png.asp = asp; return png
  } catch { return null }
}

const ESTILOS_ECO = `
@keyframes ecoFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ecoPop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes ecoSpin { to { transform: rotate(360deg); } }
.page, .panel { animation: ecoFade .2s ease-out; }
.modal { animation: ecoFade .15s ease-out; }
.dlg { animation: ecoPop .18s ease-out; }
.eco-spin { display: inline-block; width: 28px; height: 28px; border: 2.5px solid rgba(55,72,69,.18); border-top-color: #2a2aff; border-radius: 50%; animation: ecoSpin .7s linear infinite; flex-shrink: 0; }
.btn .eco-spin { width: 14px; height: 14px; border-width: 2px; border-color: rgba(255,255,255,.4); border-top-color: #fff; vertical-align: -2px; margin-right: 8px; }
.cargando-pantalla { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; color: #374845; font-size: 14px; }
.cargando-inline { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 36px 16px; color: #374845; font-size: 14px; }
.login-form .btn:disabled { opacity: .75; cursor: progress; }
.login-hero .login-sello { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #fff; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.22); padding: 5px 11px; border-radius: 999px; margin-bottom: 14px; width: fit-content; }
.login-ind { display: flex; flex-direction: column; gap: 12px; margin-top: 26px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,.14); max-width: 470px; }
.login-ind-item { display: flex; align-items: flex-start; gap: 12px; font-size: 13px; line-height: 1.35; }
.login-ind-ic { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: rgba(255,255,255,.12); color: #fff; flex-shrink: 0; }
.login-ind-item b { display: block; font-size: 13px; font-weight: 600; color: #fff; }
.login-ind-item > div > span { display: block; font-size: 12px; color: #aebdba; margin-top: 1px; }
.kpi { transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease; }
button.kpi:hover { transform: translateY(-1px); }
.kpi-top { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; }
.kpi .kpi-ic { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 9px; background: rgba(42,42,255,.08); color: #2a2aff; margin-top: 0; flex-shrink: 0; transition: transform .15s ease, background .15s ease; }
.kpi:hover .kpi-ic { transform: scale(1.06); background: rgba(42,42,255,.14); }
.dlg.dlg-sm { width: min(460px, 100%); }
.dlg-marca { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #374845; opacity: .8; margin-bottom: 6px; }
.dlg-marca.peligro { color: #b3261e; opacity: 1; }
@media (max-width: 960px) { .login-ind { display: none; } }
@keyframes ecoShimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
@keyframes ecoToast { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.sk { display: block; border-radius: 6px; background: linear-gradient(90deg, #eceff0 25%, #f6f8f8 37%, #eceff0 63%); background-size: 400% 100%; animation: ecoShimmer 1.3s ease infinite; }
.sk-linea { height: 12px; margin: 10px 0; }
.sk-n { display: inline-block; width: 42px; height: 26px; vertical-align: middle; }
.esq-fila { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.esq-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; padding: 4px 0; }
.esq-card { height: 112px; border-radius: 10px; }
.vacio-pro { animation: ecoFade .25s ease .3s both; padding: 40px 20px; }
.vacio-ic { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 14px; background: var(--azs); color: var(--az); margin-bottom: 12px; }
.vacio-pro p { margin: 4px auto 14px; max-width: 420px; }
.vacio-pro .btn { margin: 4px; }
.toasts { position: fixed; right: 20px; bottom: 20px; display: flex; flex-direction: column; gap: 10px; z-index: 1300; pointer-events: none; width: min(380px, calc(100vw - 32px)); }
.toast { pointer-events: auto; display: flex; align-items: flex-start; gap: 11px; background: #fff; border: 1px solid var(--line); border-left: 4px solid #2e7d32; border-radius: 10px; padding: 11px 10px 11px 13px; box-shadow: var(--sh-md); animation: ecoToast .22s ease-out; }
.toast.error { border-left-color: #b3261e; } .toast.info { border-left-color: var(--az); }
.toast-ic { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%; background: #e8f5e9; color: #2e7d32; flex-shrink: 0; }
.toast.error .toast-ic { background: #fdecea; color: #b3261e; } .toast.info .toast-ic { background: var(--azs); color: var(--az); }
.toast > div { flex: 1; min-width: 0; } .toast b { display: block; font-size: 13.5px; font-weight: 600; color: var(--ink); } .toast > div > span { display: block; font-size: 12.5px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.toast button { background: none; border: 0; color: var(--mut); cursor: pointer; padding: 3px; border-radius: 6px; display: inline-flex; } .toast button:hover { background: #f1f4f4; }
.nav-atras { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid var(--line); border-radius: var(--r); padding: 7px 12px; font: inherit; font-size: 13px; font-weight: 600; color: var(--ink); cursor: pointer; flex-shrink: 0; }
.nav-atras:hover { border-color: #b8c2c0; background: #f8fafa; }
.sn-logo[role="button"] { cursor: pointer; transition: opacity .15s; } .sn-logo[role="button"]:hover { opacity: .85; }
.sn-logo[role="button"]:focus-visible { outline: 2px solid rgba(255,255,255,.6); outline-offset: -4px; border-radius: 6px; }
@media (max-width: 700px) { .nav-atras span { display: none; } .toasts { left: 16px; right: 16px; width: auto; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); } }
@media print { .toasts { display: none; } }
@media (prefers-reduced-motion: reduce) { .page, .panel, .modal, .dlg, .vacio-pro, .toast { animation: none; } .eco-spin { animation-duration: 1.6s; } .sk { animation: none; } }
`
const TEMA_MENU = 'perla'
const TEMAS_MENU = {
  marino: { bg: 'linear-gradient(180deg, #121d57 0%, #0d1540 100%)', borde: 'rgba(255,255,255,.09)', texto: '#dde3fa', item: '#c9d1f2', icono: '#8e9bd6', titulo: '#8d99d0', hover: 'rgba(255,255,255,.07)', hoverTx: '#fff', on: 'rgba(255,255,255,.13)', onTx: '#fff', acento: '#00cdff', badge: '#00cdff', badgeTx: '#06133d', logo: 'brightness(0) invert(1)' },
  bosque: { bg: 'linear-gradient(180deg, #3d524e 0%, #2e403c 100%)', borde: 'rgba(255,255,255,.10)', texto: '#e4ecea', item: '#d0dcd9', icono: '#9db4af', titulo: '#9db4af', hover: 'rgba(255,255,255,.08)', hoverTx: '#fff', on: 'rgba(255,255,255,.15)', onTx: '#fff', acento: '#00cdff', badge: '#00cdff', badgeTx: '#0b2a33', logo: 'brightness(0) invert(1)' },
  petroleo: { bg: 'linear-gradient(180deg, #0f4150 0%, #0a2f3b 100%)', borde: 'rgba(255,255,255,.10)', texto: '#dcecef', item: '#c3dade', icono: '#86b3bc', titulo: '#86b3bc', hover: 'rgba(255,255,255,.07)', hoverTx: '#fff', on: 'rgba(255,255,255,.13)', onTx: '#fff', acento: '#00cdff', badge: '#00cdff', badgeTx: '#052a33', logo: 'brightness(0) invert(1)' },
  grafito: { bg: 'linear-gradient(180deg, #343e4b 0%, #272f39 100%)', borde: 'rgba(255,255,255,.09)', texto: '#e0e5ec', item: '#cbd2dc', icono: '#93a0b1', titulo: '#93a0b1', hover: 'rgba(255,255,255,.07)', hoverTx: '#fff', on: 'rgba(255,255,255,.13)', onTx: '#fff', acento: '#00cdff', badge: '#00cdff', badgeTx: '#0a1d2b', logo: 'brightness(0) invert(1)' },
  perla: { bg: '#eef1f1', borde: '#dbe1e0', texto: '#2c3836', item: '#3b4a47', icono: '#6f7f7b', titulo: '#8a9794', hover: 'rgba(20,27,26,.05)', hoverTx: '#141b1a', on: '#ffffff', onTx: '#2338d8', acento: '#2338d8', badge: '#2338d8', badgeTx: '#fff', logo: 'none' },
  claro: { bg: '#ffffff', borde: '#e2e6e5', texto: '#2c3836', item: '#3b4a47', icono: '#6f7f7b', titulo: '#8a9794', hover: '#f2f5f5', hoverTx: '#141b1a', on: 'rgba(35,56,216,.09)', onTx: '#2338d8', acento: '#2338d8', badge: '#2338d8', badgeTx: '#fff', logo: 'none' }
}
const cssMenu = t => `
.sidenav { background: ${t.bg}; border-right-color: ${t.borde}; color: ${t.texto}; }
.sidenav .sn-logo, .sidenav .sn-pie { border-color: ${t.borde}; }
.sidenav .sn-logo img { filter: ${t.logo}; opacity: 1; }
.sidenav .sn-t, .sidenav .sn-pie { color: ${t.titulo}; }
.sidenav .sn-i { color: ${t.item}; }
.sidenav .sn-i svg { color: ${t.icono}; }
.sidenav .sn-i:hover { background: ${t.hover}; color: ${t.hoverTx}; }
.sidenav .sn-i:hover svg { color: ${t.hoverTx}; }
.sidenav .sn-i.on { background: ${t.on}; color: ${t.onTx}; box-shadow: inset 3px 0 0 ${t.acento}; }
.sidenav .sn-i.on svg { color: ${t.onTx}; }
.sidenav .sn-b { background: ${t.badge}; color: ${t.badgeTx}; }
`
const EstilosEco = () => {
  useEffect(() => {
    if (document.querySelector('link[href*="fonts.googleapis.com"]')) return
    const add = (rel, href, extra) => { const l = document.createElement('link'); l.rel = rel; l.href = href; if (extra) l.crossOrigin = ''; document.head.appendChild(l) }
    add('preconnect', 'https://fonts.googleapis.com'); add('preconnect', 'https://fonts.gstatic.com', true)
    add('stylesheet', 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap')
  }, [])
  return <style>{ESTILOS_ECO + cssMenu(TEMAS_MENU[TEMA_MENU] || TEMAS_MENU.bosque)}</style>
}
const Cargando = ({ texto = 'Cargando…', pantalla }) => <div className={pantalla ? 'cargando-pantalla' : 'cargando-inline'} role="status" aria-live="polite"><span className="eco-spin" /><span>{texto}</span></div>

let abrirDialogo = null
const dlg = {
  confirmar: opts => new Promise(res => { abrirDialogo ? abrirDialogo({ tipo: 'confirm', ...opts, res }) : res(false) }),
  pedir: opts => new Promise(res => { abrirDialogo ? abrirDialogo({ tipo: 'prompt', ...opts, res }) : res(null) }),
  form: opts => new Promise(res => { abrirDialogo ? abrirDialogo({ tipo: 'form', ...opts, res }) : res(null) })
}
const pedirProyecto = () => dlg.form({ titulo: 'Nuevo proyecto', mensaje: 'Se creará la carpeta del proyecto con su estructura estándar.', icono: 'briefcase', confirmarTexto: 'Crear proyecto', campos: [{ k: 'cliente', etiqueta: 'Cliente', placeholder: 'ej. Alcaldia Valledupar', requerido: true }, { k: 'nombre', etiqueta: 'Nombre corto del proyecto', placeholder: 'ej. Catastro Rural', requerido: true }] })

function DialogoHost() {
  const [d, setD] = useState(null), [val, setVal] = useState(''), [vals, setVals] = useState({}), [err, setErr] = useState('')
  const inpRef = useRef(), okRef = useRef(), noRef = useRef(), actual = useRef(null)
  const cerrar = useCallback(r => { const cur = actual.current; if (!cur) return; actual.current = null; setD(null); cur.res(r) }, [])
  useEffect(() => {
    abrirDialogo = cfg => {
      if (actual.current) actual.current.res(actual.current.tipo === 'confirm' ? false : null)
      actual.current = cfg; setErr('')
      if (cfg.tipo === 'prompt') setVal(cfg.valorInicial ?? '')
      if (cfg.tipo === 'form') setVals(Object.fromEntries((cfg.campos || []).map(c => [c.k, c.valorInicial ?? ''])))
      setD(cfg)
    }
    return () => { abrirDialogo = null }
  }, [])
  useEffect(() => {
    if (!d) return
    const t = setTimeout(() => {
      const el = inpRef.current
      if (el) {
        el.focus()
        if (d.seleccionarNombre && el.value) { const dot = el.value.lastIndexOf('.'); el.setSelectionRange(0, dot > 0 ? dot : el.value.length) } else if (el.select) el.select()
      } else (d.peligro ? noRef.current : okRef.current)?.focus()
    }, 20)
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(d.tipo === 'confirm' ? false : null) } }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
  }, [d, cerrar])
  if (!d) return null
  const cancelar = () => cerrar(d.tipo === 'confirm' ? false : null)
  const aceptar = e => {
    e?.preventDefault()
    if (d.tipo === 'confirm') return cerrar(true)
    if (d.tipo === 'prompt') {
      if (d.requerido && !val.trim()) return setErr(d.mensajeError || 'Este campo es obligatorio.')
      return cerrar(val)
    }
    for (const c of d.campos || []) if (c.requerido && !(vals[c.k] || '').trim()) return setErr(`El campo "${c.etiqueta}" es obligatorio.`)
    cerrar(vals)
  }
  return (
    <div className="modal" style={{ zIndex: 1200 }} onClick={e => { e.stopPropagation(); cancelar() }}>
      <form className="dlg dlg-sm" role="dialog" aria-modal="true" aria-labelledby="dlg-tit" onClick={e => e.stopPropagation()} onSubmit={aceptar} noValidate>
        <div className={'dlg-marca' + (d.peligro ? ' peligro' : '')}><Ico n={d.icono || (d.peligro ? 'shield' : 'briefcase')} size={13} /> Ecogis Geomatic</div>
        <h3 id="dlg-tit">{d.titulo}</h3>
        {d.mensaje && <p className="muted" style={{ marginTop: 4 }}>{d.mensaje}</p>}
        {d.tipo === 'prompt' && (
          <label className="et" style={{ marginTop: 12 }}>
            {d.etiqueta}
            {d.multilinea
              ? <textarea ref={inpRef} rows={3} placeholder={d.placeholder || ''} value={val} onChange={e => { setVal(e.target.value); setErr('') }} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) aceptar(e) }} style={{ font: 'inherit', padding: 10, border: '1px solid var(--line)', borderRadius: 8 }} />
              : <input ref={inpRef} placeholder={d.placeholder || ''} value={val} onChange={e => { setVal(e.target.value); setErr('') }} />}
          </label>
        )}
        {d.tipo === 'form' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {(d.campos || []).map((c, i) => (
              <label key={c.k} className="et" style={{ margin: 0 }}>
                {c.etiqueta}
                <input ref={i === 0 ? inpRef : undefined} placeholder={c.placeholder || ''} value={vals[c.k] || ''} onChange={e => { setVals({ ...vals, [c.k]: e.target.value }); setErr('') }} />
              </label>
            ))}
          </div>
        )}
        {err && <p className="msg">{err}</p>}
        <div className="dact">
          <button type="button" ref={noRef} className="btn ghost" onClick={cancelar}>{d.cancelarTexto || 'Cancelar'}</button>
          <button type="submit" ref={okRef} className={d.peligro ? 'chip no' : 'btn'} style={d.peligro ? { padding: '9px 16px', fontSize: 14 } : undefined}>{d.confirmarTexto || 'Aceptar'}</button>
        </div>
      </form>
    </div>
  )
}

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
      endpoint: `https://${ref}.storage.supabase.co/storage/v1/upload/resumable`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: { authorization: `Bearer ${session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, 'x-upsert': 'false' },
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
  const { data, error } = await supabase.from('folders').insert({ nombre: `${cod}_${limpio(cliente)}_${limpio(nombre)}`, parent_id: padreId, color: '#2a2aff', created_by: perfil.id }).select().single()
  if (error) return { error }
  await supabase.from('folders').insert(SUB_PROYECTO.map(n => ({ nombre: n, parent_id: data.id, color: '#2a2aff', created_by: perfil.id })))
  const { data: proyecto } = await supabase.from('proyectos').insert({ folder_id: data.id, codigo: cod, nombre: nombre.trim(), cliente: cliente.trim(), created_by: perfil.id }).select().single()
  registrar('Creó proyecto', `${cod} ${nombre.trim()}`)
  return { data, proyecto }
}
const hoyStr = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const GRUPOS = [
  { t: 'Gestión', items: [['proy', 'Proyectos'], ['tareas', 'Tareas y cronograma'], ['equipos', 'Equipos y reservas'], ['firmas', 'Firmas electrónicas'], ['ind', 'Indicadores']] },
  { t: 'Comercial', items: [['opor', 'Oportunidades'], ['hab', 'Documentos habilitantes'], ['pqrs', 'PQRS (posventa)']] }
]
const EST_T = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha', bloqueada: 'Bloqueada' }
const EST_O = { identificada: 'Identificada', evaluando: 'Evaluando', preparando: 'Preparando propuesta', presentada: 'Presentada', adjudicada: 'Adjudicada', perdida: 'Perdida', descartada: 'Descartada' }
const MODALIDADES = ['Licitación pública', 'Selección abreviada', 'Concurso de méritos', 'Contratación directa', 'Mínima cuantía', 'Cotización privada', 'Otra']
const CAT_H = ['Jurídico', 'Financiero', 'Técnico', 'Experiencia', 'Otro']
const ESTA = { pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado', cancelado: 'Cancelado' }
const useUsuarios = () => { const [us, setUs] = useState([]); useEffect(() => { supabase.from('profiles').select('id,nombre,email').eq('activo', true).order('nombre').then(({ data }) => setUs(data || [])) }, []); return us }
const nom = (us, id) => { const u = us.find(x => x.id === id); return u ? (u.nombre || u.email) : '' }
const vacioNull = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]))
const plata = v => (v == null ? '—' : '$ ' + Number(v).toLocaleString('es-CO'))
const sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('')
const EST_Q = { recibida: 'Recibida', en_tramite: 'En trámite', respondida: 'Respondida', cerrada: 'Cerrada' }
const TIPO_Q = { peticion: 'Petición', queja: 'Queja', reclamo: 'Reclamo', sugerencia: 'Sugerencia' }
const pin6 = () => String(Math.floor(100000 + Math.random() * 900000))
const wa = t => 'https://wa.me/?text=' + encodeURIComponent(t)
const PERFIL_KEY = 'geoteca_perfil', CAT_KEY = 'geoteca_cat'
const leerJSON = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const leerCat = () => leerJSON(CAT_KEY) || { proyectos: [], equipos: [] }
const refrescarCat = async () => {
  if (!navigator.onLine) return leerCat()
  try {
    const { data: p } = await supabase.from('proyectos').select('id,codigo,nombre,cliente,folder_id,estado').neq('estado', 'cerrado').order('codigo', { ascending: false })
    const { data: e } = await supabase.from('equipos').select('id,codigo,nombre,tipo').eq('estado', 'operativo').order('codigo')
    if (p && e) localStorage.setItem(CAT_KEY, JSON.stringify({ proyectos: p, equipos: e }))
  } catch { /* sin conexión: se usa lo guardado */ }
  return leerCat()
}
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)))
const abrirIDB = () => new Promise((ok, no) => { const r = indexedDB.open('geoteca', 1); r.onupgradeneeded = () => r.result.createObjectStore('reportes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const idbTodos = async () => { const db = await abrirIDB(); return new Promise((ok, no) => { const q = db.transaction('reportes').objectStore('reportes').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) }) }
const idbPoner = async r => { const db = await abrirIDB(); return new Promise((ok, no) => { const t = db.transaction('reportes', 'readwrite'); t.objectStore('reportes').put(r); t.oncomplete = ok; t.onerror = () => no(t.error) }) }
const idbBorrar = async id => { const db = await abrirIDB(); return new Promise((ok, no) => { const t = db.transaction('reportes', 'readwrite'); t.objectStore('reportes').delete(id); t.oncomplete = ok; t.onerror = () => no(t.error) }) }
const avisarReportes = () => window.dispatchEvent(new Event('geoteca-reportes'))
const comprimir = (file, max = 1600) => new Promise(ok => {
  const img = new Image()
  img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => ok(b || file), 'image/jpeg', 0.8); URL.revokeObjectURL(img.src) }
  img.onerror = () => ok(file); img.src = URL.createObjectURL(file)
})
const ubicar = (espera = 15000) => new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), prec: Math.round(p.coords.accuracy) }), () => ok(null), { enableHighAccuracy: true, timeout: espera, maximumAge: 60000 }) : ok(null))
const CHK_SEG = ['Elementos de protección personal completos', 'Botiquín de primeros auxilios', 'Comunicación disponible (celular o radio) y punto de contacto informado', 'Plan de emergencia conocido por el equipo', 'Riesgos evaluados (terreno, clima, orden público, fauna)', 'Salida reportada al jefe inmediato']
const CHK_DRON = ['Piloto con licencia o certificación vigente según la normativa aeronáutica', 'Zona y espacio aéreo sin restricciones verificados', 'Clima y viento aptos para el vuelo', 'Baterías cargadas y equipo revisado (hélices, GPS, control)', 'Plan de vuelo y zona de seguridad definidos', 'Personal ajeno alejado de la zona de operación']
const CLIMAS = ['Despejado', 'Nublado', 'Lluvia', 'Viento fuerte', 'Calor extremo']

const pdfBuilder = async () => {
  await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', 'PDFLib')
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const W = 595, H = 842, m = 50, c = rgb(0.22, 0.28, 0.27), az = rgb(0.16, 0.16, 1), gris = rgb(0.45, 0.5, 0.49), logoImg = await logoPng(pdf)
  const cab = pg => {
    pg.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: az })
    if (logoImg) { const hh = 28; pg.drawImage(logoImg, { x: m, y: H - 54, width: hh * logoImg.asp, height: hh }) } else pg.drawText('Ecogis Geomatic S.A.S.', { x: m, y: H - 42, size: 13, font: bold, color: az })
    const tx = 'Gerencia Ecogis Geomatic'; pg.drawText(tx, { x: W - m - font.widthOfTextAtSize(tx, 8), y: H - 38, size: 8, font, color: gris })
    pg.drawLine({ start: { x: m, y: H - 64 }, end: { x: W - m, y: H - 64 }, thickness: 0.6, color: rgb(0.86, 0.89, 0.88) })
  }
  const st = { page: pdf.addPage([W, H]), y: H - 92 }; cab(st.page)
  const nueva = () => { st.page = pdf.addPage([W, H]); cab(st.page); st.y = H - 92 }
  const limpio = x => String(x ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
  const lineas = (txt, f, size, ancho) => { const out = []; for (const par of txt.split('\n')) { let l = ''; for (const w of par.split(' ')) { const t2 = l ? l + ' ' + w : w; if (f.widthOfTextAtSize(t2, size) > ancho && l) { out.push(l); l = w } else l = t2 } out.push(l) } return out }
  const t = (txt, o = {}) => { const f = o.bold ? bold : font, size = o.size || 10; for (const ln of lineas(limpio(txt), f, size, W - 2 * m - (o.x || 0))) { if (st.y < 60) nueva(); st.page.drawText(ln, { x: m + (o.x || 0), y: st.y, size, font: f, color: o.color || c }); st.y -= size + 4 } st.y -= o.dy ?? 2 }
  const h = txt => { st.y -= 8; t(txt, { bold: true, size: 12, color: az, dy: 4 }) }
  const cerrar = async () => {
    const pgs = pdf.getPages(), n = pgs.length, hoy = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
    pgs.forEach((pg, i) => {
      pg.drawLine({ start: { x: m, y: 40 }, end: { x: W - m, y: 40 }, thickness: 0.6, color: rgb(0.86, 0.89, 0.88) })
      pg.drawText(limpio(`Ecogis Geomatic S.A.S. · Generado el ${hoy}`), { x: m, y: 27, size: 8, font, color: gris })
      const tx = limpio(`Página ${i + 1} de ${n}`); pg.drawText(tx, { x: W - m - font.widthOfTextAtSize(tx, 8), y: 27, size: 8, font, color: gris })
    })
    return pdf.save()
  }
  return { pdf, st, t, h, nueva, m, rgb, font, c, limpio, cerrar }
}
const altaDoc = async ({ carpeta, prefijo, blob, nombre, tipo, categoria, uid, unombre, extra = {} }) => {
  const path = `${carpeta || 'raiz'}/${prefijo}-${nombre.replace(/[^\w.\-]/g, '_')}`
  const up = await supabase.storage.from('documentos').upload(path, blob, { contentType: tipo })
  if (up.error && !/exist|duplicate/i.test(up.error.message)) throw up.error
  const { data: ex } = await supabase.from('documents').select('*').eq('path', path).maybeSingle(); if (ex) return ex
  const { data, error } = await supabase.from('documents').insert({ folder_id: carpeta, nombre, path, tamano: blob.size, tipo, categoria, uploaded_by: uid, uploaded_by_nombre: unombre, ...extra }).select().single()
  if (error) throw error; return data
}
const armarPdfReporte = async (r, pr, equipos) => {
  const b = await pdfBuilder(), { t, h, st, pdf, nueva, m, rgb } = b
  t('REPORTE DE CAMPO', { bold: true, size: 18, dy: 6 }); t(`Ecogis Geomatic S.A.S. · ${pr.codigo} · ${pr.nombre}`, { size: 11, dy: 8 })
  t(`Fecha: ${r.fecha}   Hora: ${r.hora}   Elaboró: ${r.autor}`); t(`Cliente: ${pr.cliente || '-'}`)
  t(`Ubicación: ${r.ubicacion ? `${r.ubicacion.lat}, ${r.ubicacion.lng} (precisión ${r.ubicacion.prec} m)` : 'no registrada'}`)
  t(`Clima: ${r.clima || '-'}   Personal en campo: ${r.personal || '-'}`)
  t(`Equipos: ${(r.equipos || []).map(id => equipos.find(e => e.id === id)?.nombre || id).join(', ') || '-'}`)
  h('Actividades realizadas'); t(r.actividades); h('Observaciones y novedades'); t(r.observaciones || 'Sin novedades.')
  if (r.incidente) { h('ACCIDENTE / INCIDENTE'); t(r.incidente_detalle || 'Sin detalle', { color: rgb(0.8, 0.1, 0.1) }) }
  h('Lista de chequeo de seguridad'); CHK_SEG.forEach((x, i) => t(`${r.checklist?.[i] ? '[X]' : '[  ]'} ${x}`))
  if (r.dron) { h('Operación con dron'); CHK_DRON.forEach((x, i) => t(`${r.dron_checklist?.[i] ? '[X]' : '[  ]'} ${x}`)) }
  if (r.fotos.length) {
    h('Registro fotográfico')
    for (let i = 0; i < r.fotos.length; i += 2) {
      const par = r.fotos.slice(i, i + 2), imgs = []
      for (const ft of par) imgs.push(await pdf.embedJpg(await (await comprimir(ft.blob, 800)).arrayBuffer()))
      const alto = Math.max(...imgs.map(im => (im.height / im.width) * 235))
      if (st.y - alto - 30 < 50) nueva()
      imgs.forEach((im, k) => st.page.drawImage(im, { x: m + k * 255, y: st.y - (im.height / im.width) * 235, width: 235, height: (im.height / im.width) * 235 }))
      st.y -= alto + 4
      par.forEach((ft, k) => st.page.drawText(b.limpio(`${i + k + 1}. ${ft.pie || ''}${ft.lat ? ` (${ft.lat}, ${ft.lng})` : ''}`).slice(0, 72), { x: m + k * 255, y: st.y - 8, size: 8, font: b.font, color: b.c }))
      st.y -= 22
    }
  }
  return b.cerrar()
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
    const d = await altaDoc({ ...base, blob: ft.blob, nombre: `${cod}_Foto-Campo-${String(i + 1).padStart(2, '0')}_v01_${f8}.jpg`, tipo: 'image/jpeg', categoria: 'Imagen', extra: { etiquetas: ['campo', 'reporte'] } })
    prog.fotos[ft.id] = d.id; await idbPoner(r)
  }
  if (!prog.fila) {
    const { error } = await supabase.from('reportes_campo').upsert({ id: r.id, proyecto_id: r.proyecto_id, user_id: r.user_id, fecha: r.fecha, hora: r.hora, ubicacion: r.ubicacion, clima: r.clima || null, personal: r.personal || null, equipos: r.equipos, actividades: r.actividades, observaciones: r.observaciones || null, checklist: r.checklist, dron: r.dron, dron_checklist: r.dron_checklist, incidente: r.incidente, incidente_detalle: r.incidente_detalle || null, fotos: r.fotos.map(x => ({ doc: prog.fotos[x.id], pie: x.pie, lat: x.lat, lng: x.lng, at: x.at })) })
    if (error) throw error; prog.fila = true; await idbPoner(r)
  }
  if (!prog.pdf) {
    const bytes = await armarPdfReporte(r, pr, leerCat().equipos)
    const d = await altaDoc({ ...base, blob: new Blob([bytes], { type: 'application/pdf' }), nombre: `${cod}_Reporte-Campo-${r.hora.replace(':', '')}_v01_${f8}.pdf`, tipo: 'application/pdf', categoria: 'Informe técnico' })
    await supabase.from('reportes_campo').update({ pdf_document_id: d.id }).eq('id', r.id); prog.pdf = d.id; await idbPoner(r)
  }
  if (r.incidente && !prog.evento) { await supabase.from('eventos_sgi').insert({ tipo: 'accidente', fecha: r.fecha, detalle: `Reporte de campo ${cod}: ${r.incidente_detalle || 'sin detalle'}`, created_by: r.user_id }); prog.evento = true; await idbPoner(r) }
  await idbBorrar(r.id); registrar('Envió reporte de campo', `${cod} ${r.fecha}`)
}
let sincronizando = false
const sincronizarReportes = async () => {
  if (sincronizando || !navigator.onLine) return
  sincronizando = true
  try {
    const { data: { session } } = await supabase.auth.getSession(); if (!session) return
    for (const r of await idbTodos()) {
      if (!['pendiente', 'error', 'enviando'].includes(r.estado)) continue
      try { await subirReporte(r) } catch (e) { r.estado = 'error'; r.error = String(e.message || e).slice(0, 160); await idbPoner(r); avisarReportes() }
    }
  } finally { sincronizando = false; avisarReportes() }
}
const generarActa = async (p, perfil) => {
  const { data: subs } = await supabase.from('folders').select('id,nombre').eq('parent_id', p.folder_id).is('deleted_at', null)
  const ent = subs?.find(x => x.nombre.startsWith('06_')), cie = subs?.find(x => x.nombre.startsWith('07_'))
  const { data: docs } = ent ? await supabase.from('documents').select('*').eq('folder_id', ent.id).is('deleted_at', null).order('nombre') : { data: [] }
  const b = await pdfBuilder(), { t, h, st, m, c } = b, hoy = hoyStr()
  t('ACTA DE ENTREGA', { bold: true, size: 18, dy: 6 }); t('Ecogis Geomatic S.A.S.', { size: 11, dy: 10 })
  t(`Proyecto: ${p.codigo} · ${p.nombre}`, { bold: true }); t(`Cliente: ${p.cliente || '-'}`); t(`Responsable del proyecto: ${p.responsable || '-'}`)
  t(`Inicio: ${p.fecha_inicio || '-'}   Entrega prevista: ${p.fecha_fin_prevista || '-'}   Fecha de esta acta: ${hoy}`)
  if (p.descripcion) { h('Descripción'); t(p.descripcion) }
  h('Productos entregados')
  if (docs?.length) docs.forEach((d, i) => t(`${i + 1}. ${d.nombre}  (versión ${d.version}, ${d.estado})`)); else t('[ Relacione aquí los productos entregados ]')
  h('Observaciones'); for (let i = 0; i < 3; i++) t('______________________________________________________________________', { dy: 6 })
  h('Constancia'); t('Se deja constancia de la entrega de los productos relacionados en la fecha indicada.', { dy: 30 })
  const linea = (x, y, txt) => { st.page.drawLine({ start: { x, y }, end: { x: x + 210, y }, thickness: 0.7, color: c }); st.page.drawText(b.limpio(txt), { x, y: y - 12, size: 9, font: b.font, color: c }) }
  if (st.y < 190) b.nueva()
  const y0 = st.y - 40; linea(m, y0, 'Entrega: Ecogis Geomatic S.A.S.'); linea(m + 260, y0, 'Recibe: Cliente'); linea(m, y0 - 55, 'Nombre y cargo'); linea(m + 260, y0 - 55, 'Nombre, cargo y documento')
  const bytes = await b.cerrar()
  return altaDoc({ carpeta: cie?.id || p.folder_id, prefijo: uuid().slice(0, 8), blob: new Blob([bytes], { type: 'application/pdf' }), nombre: `${p.codigo}_Acta-de-Entrega_v01_${hoy.replaceAll('-', '')}.pdf`, tipo: 'application/pdf', categoria: 'Informe técnico', uid: perfil.id, unombre: perfil.nombre || perfil.email, extra: { estado: 'borrador' } })
}
const FileIcon = ({ n }) => <div className="fi" style={{ background: COL[ext(n)] || '#546e7a' }}>{ext(n).slice(0, 4) || 'file'}</div>
const FolderIcon = ({ c }) => <svg width="46" height="46" viewBox="0 0 24 24" fill={c || '#374845'}><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" /></svg>
const useBanda = () => useEffect(() => { document.body.classList.add('con-banda'); return () => document.body.classList.remove('con-banda') }, [])
const Logo = ({ h = 40, sub = true }) => <div className="logo"><img src={logo} alt="Ecogis Geomatic SAS" height={h} />{sub && <span className="appn">Gerencia</span>}</div>
const ICONOS = { pay: 'M3 6h18v12H3zM3 10h18M7 15h3', cert: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4', home: 'M3 11l9-8 9 8M5 10v10h14V10', folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', briefcase: 'M3 8h18v11H3zM9 8V5h6v3', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', chat: 'M4 5h16v11H9l-5 4z', gps: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', okc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6', pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M17 5a3 3 0 0 1 0 6M18 14c2.5.5 4 2.5 4 6', download: 'M12 4v11M7 11l5 5 5-5M4 20h16', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', menu: 'M4 6h16M4 12h16M4 18h16', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', cv: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6', back: 'M15 6l-6 6 6 6', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01', inbox: 'M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5' }
const Ico = ({ n, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONOS[n]} /></svg>
const NAV = [
  { t: null, items: [['inicio', 'Inicio', 'home'], ['cal', 'Calendario', 'cal']] },
  { t: 'Documentos', items: [['docs', 'Archivos', 'folder'], ['fav', 'Destacados', 'star'], ['trash', 'Papelera', 'trash']] },
  { t: 'Misional', items: [['opor', 'Oportunidades', 'target'], ['hab', 'Documentos habilitantes', 'shield'], ['proy', 'Proyectos', 'briefcase'], ['tareas', 'Tareas y cronograma', 'list'], ['campo', 'Reportes de campo', 'pin'], ['pqrs', 'PQRS', 'chat', true]] },
  { t: 'Apoyo', items: [['equipos', 'Equipos y reservas', 'gps'], ['apr', 'Aprobaciones', 'okc'], ['firmas', 'Firmas electrónicas', 'pen'], ['cert', 'Certificados laborales', 'cert'], ['pagos', 'Pagos e informes', 'pay'], ['hv', 'Banco de hojas de vida', 'cv', 'th'], ['links', 'Accesos rápidos', 'link']] },
  { t: 'Evaluación', items: [['ind', 'Indicadores', 'chart'], ['log', 'Actividad', 'clock', true]] },
  { t: 'Administración', admin: true, items: [['users', 'Usuarios y áreas', 'users'], ['resp', 'Respaldo', 'download']] }
]
const urlAvatar = p => (p ? supabase.storage.from('avatares').getPublicUrl(p).data.publicUrl : null)
const Avatar = ({ u, size = 32 }) => u?.avatar ? <img className="avimg" src={urlAvatar(u.avatar)} alt="" width={size} height={size} /> : <span className="avini" style={{ width: size, height: size, fontSize: size * 0.42 }}>{((u?.nombre || u?.email || '?')[0] || '?').toUpperCase()}</span>
const recortarCuadrado = (file, px = 256) => new Promise(ok => { const img = new Image(); img.onload = () => { const l = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(img, (img.width - l) / 2, (img.height - l) / 2, l, l, 0, 0, px, px); c.toBlob(b => ok(b), 'image/jpeg', 0.85); URL.revokeObjectURL(img.src) }; img.src = URL.createObjectURL(file) })
const sumarMeses = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10) }
const payloadDoc = (f, d) => {
  const { revisado, ...r } = f, n = r.revision_meses === '' || r.revision_meses == null ? null : Number(r.revision_meses)
  return { ...r, etiquetas: r.etiquetas.split(',').map(x => x.trim().toLowerCase()).filter(Boolean), vence_at: r.vence_at || null, revision_meses: n,
    proxima_revision: n ? (revisado || !d.proxima_revision || d.revision_meses !== n ? sumarMeses(hoyStr(), n) : d.proxima_revision) : null }
}

function Mapa({ url, ext }) {
  const ref = useRef(), [msg, setMsg] = useState('Cargando mapa…'), [info, setInfo] = useState('')
  useEffect(() => {
    let mapa
    ;(async () => {
      try {
        if (!document.getElementById('leaflet-css')) { const l = document.createElement('link'); l.id = 'leaflet-css'; l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l) }
        await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', 'L')
        const L = window.L; L.Icon.Default.imagePath = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/'
        const buf = await (await fetch(url)).arrayBuffer()
        if (buf.byteLength > 30 * 1048576) throw new Error('El archivo pesa más de 30 MB; ábrelo en QGIS')
        let gj
        if (ext === 'geojson') gj = JSON.parse(new TextDecoder().decode(buf))
        else if (ext === 'kml' || ext === 'kmz') {
          await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/togeojson/0.16.0/togeojson.min.js', 'toGeoJSON')
          let txt
          if (ext === 'kmz') { await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip'); const z = await window.JSZip.loadAsync(buf); const n = Object.keys(z.files).find(k => k.toLowerCase().endsWith('.kml')); txt = await z.files[n].async('string') }
          else txt = new TextDecoder().decode(buf)
          gj = window.toGeoJSON.kml(new DOMParser().parseFromString(txt, 'text/xml'))
        } else { await cargarLib('https://cdn.jsdelivr.net/npm/shpjs@4.0.4/dist/shp.min.js', 'shp'); gj = await window.shp(buf) }
        const capas = Array.isArray(gj) ? gj : [gj]
        mapa = L.map(ref.current); L.control.scale().addTo(mapa)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa)
        const grupo = L.featureGroup(capas.map(c => L.geoJSON(c, { onEachFeature: (f, l) => {
          const pr = Object.entries(f.properties || {}).filter(([, v]) => v != null && typeof v !== 'object').slice(0, 12)
          if (pr.length) l.bindPopup(() => { const d = document.createElement('div'); pr.forEach(([k, v]) => { const r = document.createElement('div'); r.textContent = `${k}: ${v}`; d.appendChild(r) }); return d })
        } }))).addTo(mapa)
        if (!grupo.getBounds().isValid()) throw new Error('El archivo no tiene geometrías para mostrar')
        mapa.fitBounds(grupo.getBounds(), { padding: [20, 20] })
        setInfo(`${capas.reduce((a, c) => a + (c.features?.length || 0), 0)} elementos · clic en uno para ver sus atributos`); setMsg('')
      } catch (e) { setMsg('No se pudo mostrar el mapa: ' + (e.message || e) + '. Descarga el archivo para abrirlo en QGIS.') }
    })()
    return () => { if (mapa) mapa.remove() }
  }, [url, ext])
  return <div className="mapw"><div ref={ref} className="mapa" />{msg && <div className="vacio mapmsg">{msg.startsWith('Cargando') ? <Cargando texto={msg} /> : msg}</div>}{info && <div className="mapinfo">{info}</div>}</div>
}

function Preview({ d, onClose }) {
  const [u, setU] = useState(null), [html, setHtml] = useState(''), [txt, setTxt] = useState(''), [err, setErr] = useState('')
  const e = ext(d.nombre)
  useEffect(() => {
    (async () => {
      const url = await signed(d.path); setU(url); if (!url) return setErr('No se pudo abrir el archivo')
      try {
        if (e === 'docx') { await cargarMammoth(); const r = await window.mammoth.convertToHtml({ arrayBuffer: await (await fetch(url)).arrayBuffer() }); setHtml(r.value || '<p>Documento vacío</p>') }
        else if (['txt', 'csv', 'json', 'md'].includes(e)) setTxt((await (await fetch(url)).text()).slice(0, 200000))
      } catch { setErr('No se pudo generar la vista previa. Descárgalo para abrirlo.') }
    })()
  }, [d])
  const bajar = async () => { const x = await signed(d.path, d.nombre); if (x) { registrar('Descargó', d.nombre); window.open(x, '_blank') } }
  return (
    <div className="modal" onClick={onClose}><div className="pv" onClick={e => e.stopPropagation()}>
      <div className="pvh"><b>{d.nombre}</b><span><button className="btn" onClick={bajar}>Descargar</button> <button className="btn ghost" onClick={onClose}>Cerrar</button></span></div>
      <div className="pvb">
        {err ? <div className="vacio">{err}</div> : !u ? <Cargando texto="Abriendo archivo…" />
          : ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(e) ? <img src={u} alt={d.nombre} />
          : e === 'pdf' ? <iframe src={u} title={d.nombre} />
          : e === 'docx' ? <div className="word" dangerouslySetInnerHTML={{ __html: html }} />
          : ['geojson', 'kml', 'kmz', 'zip'].includes(e) ? <Mapa url={u} ext={e} />
          : txt ? <pre className="txt">{txt}</pre>
          : <div className="vacio"><b>Sin vista previa para .{e || 'este formato'}</b><p>{e === 'doc' ? 'Guárdalo como .docx para verlo aquí, o descárgalo.' : e === 'shp' ? 'Para verlo en el mapa, sube el shapefile completo en un .zip (.shp, .dbf, .prj).' : 'Descárgalo para abrirlo en tu equipo.'}</p></div>}
      </div>
    </div></div>
  )
}

function Compartir({ t, i, perfil, onClose }) {
  const [lista, setLista] = useState([]), [exp, setExp] = useState('0'), [ok, setOk] = useState('')
  const tipo = t === 'f' ? 'folder' : 'document'
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('shares').select('*').eq('item_type', tipo).eq('item_id', i.id).order('created_at', { ascending: false })
    setLista(data || [])
  }, [i.id, tipo])
  useEffect(() => { cargar() }, [cargar])
  const crear = async () => {
    await supabase.from('shares').insert({ item_type: tipo, item_id: i.id, expires_at: exp === '0' ? null : new Date(Date.now() + exp * 864e5).toISOString(), created_by: perfil.id }); registrar('Creó enlace para compartir', i.nombre); cargar()
  }
  const link = s => `${location.origin}/?s=${s.token}`
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Compartir {t === 'f' ? 'carpeta' : 'archivo'}: {i.nombre}</h3>
      <p className="muted">Cualquiera con el enlace podrá ver y descargar {t === 'f' ? 'todo el contenido de esta carpeta' : 'este archivo'} sin iniciar sesión.</p>
      <div className="bar2"><select value={exp} onChange={e => setExp(e.target.value)}><option value="0">Sin vencimiento</option><option value="1">Vence en 1 día</option><option value="7">Vence en 7 días</option><option value="30">Vence en 30 días</option></select>
        <button className="btn" onClick={crear}>Crear enlace</button></div>
      {lista.map(s => <div key={s.id} className="lnk">
        <input readOnly value={link(s)} onFocus={e => e.target.select()} />
        <button className="btn" onClick={async () => { await navigator.clipboard.writeText(link(s)); setOk(s.id); toast.ok('Enlace copiado') }}>{ok === s.id ? '¡Copiado!' : 'Copiar'}</button>
        <button className="btn ghost" onClick={async () => { await supabase.from('shares').delete().eq('id', s.id); cargar() }}>Quitar</button>
        <small>{s.expires_at ? 'Vence ' + fecha(s.expires_at) : 'Sin vencimiento'}</small></div>)}
      <div className="dact"><button className="btn ghost" onClick={onClose}>Listo</button></div>
    </div></div>
  )
}

function Compartido({ token }) {
  useBanda()
  const [data, setData] = useState(undefined), [cur, setCur] = useState(null), [prev, setPrev] = useState(null)
  useEffect(() => { supabase.rpc('get_share', { p_token: token }).then(({ data }) => { setData(data); setCur(data?.root || null) }) }, [token])
  if (data === undefined) return <Cargando pantalla texto="Abriendo contenido compartido…" />
  if (!data) return <div className="auth"><div className="auth-box"><Logo /><h2>Enlace no válido o vencido</h2><p className="muted">Pide a quien te lo envió que genere uno nuevo.</p></div></div>
  const ruta = []; for (let f = data.carpetas.find(x => x.id === cur); f; f = f.id === data.root ? null : data.carpetas.find(x => x.id === f.parent_id)) ruta.unshift(f)
  const subs = data.carpetas.filter(f => f.parent_id === cur && f.id !== data.root), docs = data.documentos.filter(d => data.tipo === 'document' || d.folder_id === cur)
  return (
    <div className="app"><header className="top"><Logo /><span className="muted">Contenido compartido · {data.nombre}</span></header>
      <div className="panel pub">
        {data.tipo === 'folder' && <div className="crumbs">{ruta.map((f, k) => <span key={f.id}>{k > 0 && ' › '}<button onClick={() => setCur(f.id)}>{f.nombre}</button></span>)}</div>}
        <div className="grid">
          {subs.map(f => <div key={f.id} className="it" onClick={() => setCur(f.id)}><div className="ic"><FolderIcon c={f.color} /></div><div className="nm">{f.nombre}</div></div>)}
          {docs.map(d => <div key={d.id} className="it" onClick={() => setPrev(d)}><div className="ic"><FileIcon n={d.nombre} /></div><div className="nm">{d.nombre}</div><div className="meta">{fmt(d.tamano)}</div></div>)}
        </div>
        {!subs.length && !docs.length && <Vacio ic="folder" t="Esta carpeta está vacía" />}
      </div>
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
    </div>
  )
}

function Auth() {
  const [modo, setModo] = useState('in'), [f, setF] = useState({ email: '', pass: '', nombre: '' }), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const enviar = async e => {
    e.preventDefault(); setMsg(''); setEnv(true)
    const { error } = modo === 'in' ? await supabase.auth.signInWithPassword({ email: f.email, password: f.pass })
      : await supabase.auth.signUp({ email: f.email, password: f.pass, options: { data: { nombre: f.nombre } } })
    setEnv(false)
    if (error) setMsg(error.message)
  }
  const olvide = async e => {
    e.preventDefault(); if (!f.email) return setMsg('Escribe tu correo arriba y vuelve a pulsar aquí.')
    setEnv(true)
    const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: window.location.origin })
    setEnv(false); setMsg(error ? error.message : 'Te enviamos un enlace para crear una contraseña nueva. Revisa tu correo.')
  }
  return (
    <div className="login">
      <div className="login-hero"><img className="login-logo" src="/logo-blanco.svg" alt="Ecogis Geomatic" />
        <div>
          <span className="login-sello"><Ico n="lock" size={13} /> ACCESO CORPORATIVO</span>
          <h1>Gerencia Ecogis Geomatic</h1><p>Soluciones geomáticas precisas para decidir mejor sobre el territorio.</p>
          <div className="login-ind">
            <div className="login-ind-item"><span className="login-ind-ic"><Ico n="shield" size={15} /></span><div><b>Sistema de Gestión Integral</b><span>Control documental, proyectos, equipos y gestión de riesgos</span></div></div>
            <div className="login-ind-item"><span className="login-ind-ic"><Ico n="okc" size={15} /></span><div><b>Trazabilidad y firma electrónica</b><span>Verificación SHA-256, aprobaciones y bitácora de actividad</span></div></div>
            <div className="login-ind-item"><span className="login-ind-ic"><Ico n="gps" size={15} /></span><div><b>Operación geomática en campo</b><span>Reportes georreferenciados con soporte sin conexión</span></div></div>
          </div>
        </div>
        <small>Ecogis Geomatic S.A.S. · Entorno protegido</small></div>
      <div className="login-form"><form onSubmit={enviar}>
        <h2>{modo === 'in' ? 'Ingresar' : 'Crear cuenta'}</h2><p className="muted">{modo === 'in' ? 'Usa tu correo y tu contraseña.' : 'Un administrador activará tu acceso.'}</p>
        {modo === 'up' && <input placeholder="Nombre completo" required value={f.nombre} onChange={set('nombre')} />}
        <input type="email" placeholder="Correo" required value={f.email} onChange={set('email')} />
        <input type="password" placeholder="Contraseña (mínimo 6)" minLength={6} required value={f.pass} onChange={set('pass')} />
        <button className="btn" disabled={env}>{env && <span className="eco-spin" />}{env ? (modo === 'in' ? 'Ingresando…' : 'Creando cuenta…') : (modo === 'in' ? 'Ingresar' : 'Crear cuenta')}</button>{msg && <p className="msg">{msg}</p>}
        <a href="#" onClick={e => { e.preventDefault(); setModo(modo === 'in' ? 'up' : 'in'); setMsg('') }}>{modo === 'in' ? 'Crear una cuenta nueva' : 'Ya tengo cuenta'}</a>
        {modo === 'in' && <a href="#" onClick={olvide}>¿Olvidaste tu contraseña?</a>}
      </form></div>
    </div>
  )
}

function MfaCodigo({ onListo }) {
  const [c, setC] = useState(''), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const verificar = async e => {
    e.preventDefault(); setEnv(true); setMsg('')
    const { data: fs } = await supabase.auth.mfa.listFactors(), fac = fs?.totp?.[0]
    if (!fac) { setEnv(false); return setMsg('No se encontró el factor de verificación.') }
    const { data: ch, error: e1 } = await supabase.auth.mfa.challenge({ factorId: fac.id }); if (e1) { setEnv(false); return setMsg(e1.message) }
    const { error } = await supabase.auth.mfa.verify({ factorId: fac.id, challengeId: ch.id, code: c.trim() })
    if (error) { setEnv(false); return setMsg('Código incorrecto. Revisa la hora de tu celular e intenta de nuevo.') }
    onListo()
  }
  return <div className="auth"><form onSubmit={verificar} className="auth-box"><Logo sub={false} /><h2>Verificación en dos pasos</h2><p className="muted">Escribe el código de 6 números que muestra tu aplicación de autenticación.</p>
    <input inputMode="numeric" maxLength={6} autoFocus value={c} onChange={e => setC(e.target.value.replace(/\D/g, ''))} /><button className="btn" disabled={env || c.length !== 6}>{env ? 'Verificando…' : 'Verificar'}</button>{msg && <p className="msg">{msg}</p>}
    <a href="#" onClick={e => { e.preventDefault(); supabase.auth.signOut() }}>Salir</a></form></div>
}

function MfaActivar({ onClose }) {
  const [est, setEst] = useState('cargando'), [d, setD] = useState(null), [fid, setFid] = useState(null), [c, setC] = useState(''), [msg, setMsg] = useState('')
  useEffect(() => {
    (async () => {
      const { data: fs } = await supabase.auth.mfa.listFactors(), ver = fs?.totp?.[0]
      if (ver) { setFid(ver.id); return setEst('activo') }
      for (const x of fs?.all || []) if (x.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: x.id })
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Celular ' + hoyStr() })
      if (error) { setMsg(error.message); return setEst('error') }
      setD(data); setFid(data.id); setEst('nuevo')
    })()
  }, [])
  const confirmar = async () => {
    const { data: ch, error: e1 } = await supabase.auth.mfa.challenge({ factorId: fid }); if (e1) return setMsg(e1.message)
    const { error } = await supabase.auth.mfa.verify({ factorId: fid, challengeId: ch.id, code: c.trim() }); if (error) return setMsg('Código incorrecto. Intenta de nuevo.')
    registrar('Activó la verificación en dos pasos', ''); setEst('listo')
  }
  const quitar = async () => {
    if (!(await dlg.confirmar({ titulo: 'Desactivar verificación en dos pasos', mensaje: 'Tu cuenta quedará protegida solo por la contraseña.', confirmarTexto: 'Desactivar', peligro: true, icono: 'lock' }))) return
    const { error } = await supabase.auth.mfa.unenroll({ factorId: fid }); if (error) return setMsg(error.message)
    registrar('Desactivó la verificación en dos pasos', ''); setEst('quitado')
  }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Verificación en dos pasos</h3>
      {est === 'cargando' && <Cargando texto="Preparando verificación…" />}
      {est === 'nuevo' && <><p className="muted">1. Instala Google Authenticator o Microsoft Authenticator en tu celular. 2. Escanea este código QR. 3. Escribe el código de 6 números que aparece.</p>
        <div style={{ textAlign: 'center' }}><img src={d.totp.qr_code} alt="Código QR" width={190} height={190} /><small>¿No puedes escanear? Escribe esta clave: <b>{d.totp.secret}</b></small></div>
        <div className="lnk"><input inputMode="numeric" maxLength={6} placeholder="Código de 6 números" value={c} onChange={e => setC(e.target.value.replace(/\D/g, ''))} /><button className="btn" disabled={c.length !== 6} onClick={confirmar}>Activar</button></div></>}
      {est === 'listo' && <p><b>Listo.</b> Desde ahora, al ingresar se te pedirá el código de tu aplicación. Si cambias de celular o lo pierdes, un administrador debe quitarte el factor desde el panel de Supabase.</p>}
      {est === 'activo' && <><p>La verificación en dos pasos está <b>activa</b> en tu cuenta.</p><button className="chip no" onClick={quitar}>Desactivar</button></>}
      {est === 'quitado' && <p>Verificación en dos pasos desactivada.</p>}
      {msg && <p className="msg">{msg}</p>}
      <div className="dact"><button className="btn" onClick={onClose}>Cerrar</button></div>
    </div></div>
  )
}

function Inicio({ perfil, ir, pend, pendF, pendCampo, esTH }) {
  const admin = perfil.rol === 'admin'
  const [d, setD] = useState({ tareas: [], venc: [], proy: [], opor: [], pq: 0, act: [], hv: 0 }), [listo, setListo] = useState(false)
  useEffect(() => {
    (async () => {
      const f30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), q = (t, fn) => fn(supabase.from(t)).then(r => r.data || [])
      const [tareas, eq, hb, dc, proy, opor, pq, act, hv] = await Promise.all([
        q('tareas', t => t.select('id,titulo,fecha_fin').eq('responsable', perfil.id).neq('estado', 'hecha')),
        q('equipos', t => t.select('nombre,codigo,proxima_calibracion,proximo_mantenimiento,vence_seguro').neq('estado', 'baja')),
        q('habilitantes', t => t.select('nombre,fecha_vence').not('fecha_vence', 'is', null)),
        q('documents', t => t.select('nombre,vence_at,proxima_revision').is('deleted_at', null).or(`vence_at.lte.${f30},proxima_revision.lte.${f30}`)),
        q('proyectos', t => t.select('id,codigo,nombre,cliente,fecha_fin_prevista').eq('estado', 'ejecucion').order('fecha_fin_prevista', { nullsFirst: false })),
        q('oportunidades', t => t.select('id,entidad,objeto,fecha_cierre').in('estado', ['identificada', 'evaluando', 'preparando']).order('fecha_cierre', { nullsFirst: false })),
        admin ? q('pqrs', t => t.select('id').in('estado', ['recibida', 'en_tramite'])) : Promise.resolve([]),
        admin ? q('activity', t => t.select('*').order('created_at', { ascending: false }).limit(8)) : Promise.resolve([]),
        esTH ? q('candidatos', t => t.select('id').eq('estado', 'nuevo')) : Promise.resolve([])
      ])
      const venc = []
      eq.forEach(e => [['proxima_calibracion', 'Calibración'], ['proximo_mantenimiento', 'Mantenimiento'], ['vence_seguro', 'Seguro o licencia']].forEach(([k, t]) => { if (e[k] && e[k] <= f30) venc.push({ f: e[k], t: `${t}: ${e.codigo ? e.codigo + ' · ' : ''}${e.nombre}` }) }))
      hb.forEach(h => { if (h.fecha_vence <= f30) venc.push({ f: h.fecha_vence, t: `Habilitante: ${h.nombre}` }) })
      dc.forEach(x => { if (x.vence_at && x.vence_at <= f30) venc.push({ f: x.vence_at, t: `Documento: ${x.nombre}` }); if (x.proxima_revision && x.proxima_revision <= f30) venc.push({ f: x.proxima_revision, t: `Revisión: ${x.nombre}` }) })
      venc.sort((a, b) => a.f.localeCompare(b.f)); setD({ tareas, venc, proy, opor, pq: pq.length, act, hv: hv.length }); setListo(true)
    })()
  }, [perfil.id, admin, esTH])
  const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches', atras = d.tareas.filter(t => t.fecha_fin && t.fecha_fin < hoyStr()).length
  const K = ({ k, ic, n, t, sub }) => <button className="kpi" onClick={() => ir(k)}><div className="kpi-top"><b>{listo ? n : <i className="sk sk-n" />}</b><span className="kpi-ic"><Ico n={ic} size={18} /></span></div><span>{t}</span>{sub && <small>{sub}</small>}</button>
  return (
    <div className="page">
      <div className="head"><div><h2>{saludo}, {(perfil.nombre || '').split(' ')[0] || 'bienvenido'}</h2><p className="muted">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></div>
      <div className="kpis"><K k="tareas" ic="list" n={d.tareas.length} t="Tareas abiertas" sub={atras ? `${atras} atrasada(s)` : 'Al día'} /><K k="apr" ic="okc" n={pend - pendF} t="Aprobaciones pendientes" /><K k="firmas" ic="pen" n={pendF} t="Firmas pendientes" /><K k="campo" ic="pin" n={pendCampo} t="Reportes sin enviar" />{admin && <K k="pqrs" ic="chat" n={d.pq} t="PQRS por responder" />}{esTH && <K k="hv" ic="cv" n={d.hv} t="Hojas de vida nuevas" />}</div>
      <div className="cols2">
        <section className="card"><h3>Vencimientos en los próximos 30 días</h3>{!listo ? <Esq filas={3} /> : !d.venc.length ? <p className="muted">No hay nada por vencer.</p> : d.venc.slice(0, 10).map((v, i) => { const [c, tx] = semaforo(v.f); return <div key={i} className="fila"><span>{v.t}</span><span className={'sem ' + c}>{tx}</span></div> })}</section>
        <section className="card"><h3>Proyectos en ejecución ({d.proy.length})</h3>{!listo ? <Esq filas={3} /> : !d.proy.length ? <p className="muted">No hay proyectos en ejecución.</p> : d.proy.slice(0, 6).map(p => <div key={p.id} className="fila"><span><b>{p.codigo}</b> · {p.nombre}<small>{p.cliente}</small></span><span className="muted">{p.fecha_fin_prevista ? fecha(p.fecha_fin_prevista) : ''}</span></div>)}<button className="btn ghost" style={{ marginTop: 10 }} onClick={() => ir('proy')}>Ver proyectos</button></section>
        <section className="card"><h3>Oportunidades abiertas ({d.opor.length})</h3>{!listo ? <Esq filas={3} /> : !d.opor.length ? <p className="muted">No hay oportunidades abiertas.</p> : d.opor.slice(0, 6).map(o => { const [c, tx] = semaforo(o.fecha_cierre); return <div key={o.id} className="fila"><span>{o.entidad || 'Sin entidad'}<small>{(o.objeto || '').slice(0, 70)}</small></span>{o.fecha_cierre && <span className={'sem ' + c}>{tx}</span>}</div> })}<button className="btn ghost" style={{ marginTop: 10 }} onClick={() => ir('opor')}>Ver oportunidades</button></section>
        {admin && <section className="card"><h3>Actividad reciente</h3>{!listo ? <Esq filas={3} /> : !d.act.length ? <p className="muted">Sin movimientos.</p> : d.act.map(a => <div key={a.id} className="fila"><span>{a.user_nombre} · {a.accion}<small>{a.detalle}</small></span><small>{new Date(a.created_at).toLocaleDateString('es-CO')}</small></div>)}</section>}
      </div>
    </div>
  )
}

const TIPOS_CAL = { tarea: ['Tareas', '#2a2aff'], proyecto: ['Entregas de proyectos', '#374845'], reserva: ['Reservas de equipos', '#00a6cc'], equipo: ['Calibración, mantenimiento y seguros', '#e37400'], habilitante: ['Documentos habilitantes', '#8e24aa'], opor: ['Cierre de oportunidades', '#c2185b'], doc: ['Vencimiento y revisión de documentos', '#6d4c41'], pqrs: ['PQRS', '#c62828'] }
const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function Calendario({ perfil }) {
  const admin = perfil.rol === 'admin'
  const [ev, setEv] = useState([]), [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) }), [sel, setSel] = useState(hoyStr()), [oc, setOc] = useState([])
  useEffect(() => {
    (async () => {
      const q = (t, fn) => fn(supabase.from(t)).then(r => r.data || []), E = []
      const [ta, pr, rs, eq, hb, op, dc, pq] = await Promise.all([
        q('tareas', t => t.select('titulo,fecha_fin').not('fecha_fin', 'is', null).neq('estado', 'hecha')),
        q('proyectos', t => t.select('codigo,nombre,fecha_fin_prevista').eq('estado', 'ejecucion').not('fecha_fin_prevista', 'is', null)),
        q('reservas', t => t.select('equipo_id,desde,hasta,nota')),
        q('equipos', t => t.select('id,nombre,proxima_calibracion,proximo_mantenimiento,vence_seguro')),
        q('habilitantes', t => t.select('nombre,fecha_vence').not('fecha_vence', 'is', null)),
        q('oportunidades', t => t.select('entidad,objeto,fecha_cierre').not('fecha_cierre', 'is', null).in('estado', ['identificada', 'evaluando', 'preparando'])),
        q('documents', t => t.select('nombre,vence_at,proxima_revision').is('deleted_at', null).or('vence_at.not.is.null,proxima_revision.not.is.null')),
        admin ? q('pqrs', t => t.select('radicado,asunto,fecha_limite').in('estado', ['recibida', 'en_tramite'])) : Promise.resolve([])
      ])
      ta.forEach(x => E.push({ f: x.fecha_fin, t: 'tarea', n: x.titulo }))
      pr.forEach(x => E.push({ f: x.fecha_fin_prevista, t: 'proyecto', n: `Entrega ${x.codigo} · ${x.nombre}` }))
      rs.forEach(x => { const n = eq.find(e => e.id === x.equipo_id)?.nombre || 'Equipo'; let k = 0; for (const d = new Date(x.desde + 'T12:00:00'); d <= new Date(x.hasta + 'T12:00:00') && k < 90; d.setDate(d.getDate() + 1), k++) E.push({ f: isoLocal(d), t: 'reserva', n: `${n}${x.nota ? ' · ' + x.nota : ''}` }) })
      eq.forEach(e => [['proxima_calibracion', 'Calibración'], ['proximo_mantenimiento', 'Mantenimiento'], ['vence_seguro', 'Seguro o licencia']].forEach(([k, t]) => { if (e[k]) E.push({ f: e[k], t: 'equipo', n: `${t}: ${e.nombre}` }) }))
      hb.forEach(h => E.push({ f: h.fecha_vence, t: 'habilitante', n: h.nombre }))
      op.forEach(o => E.push({ f: o.fecha_cierre, t: 'opor', n: `${o.entidad || ''} · ${(o.objeto || '').slice(0, 50)}` }))
      dc.forEach(x => { if (x.vence_at) E.push({ f: x.vence_at, t: 'doc', n: `Vence: ${x.nombre}` }); if (x.proxima_revision) E.push({ f: x.proxima_revision, t: 'doc', n: `Revisar: ${x.nombre}` }) })
      pq.forEach(x => E.push({ f: x.fecha_limite, t: 'pqrs', n: `${x.radicado} · ${x.asunto}` }))
      setEv(E)
    })()
  }, [admin])
  const vis = ev.filter(e => !oc.includes(e.t)), off = (mes.getDay() + 6) % 7, nd = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const celdas = [...Array(off).fill(null), ...Array.from({ length: nd }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1))]
  while (celdas.length % 7) celdas.push(null)
  const delDia = iso => vis.filter(e => e.f === iso)
  return (
    <div className="page">
      <div className="head"><div><h2>Calendario</h2><p className="muted">Todas las fechas importantes en un solo lugar.</p></div>
        <div className="lnk" style={{ marginTop: 0 }}><button className="btn ghost" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>←</button><b style={{ minWidth: 150, textAlign: 'center' }}>{(t => t[0].toUpperCase() + t.slice(1))(mes.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }))}</b>
          <button className="btn ghost" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>→</button><button className="btn ghost" onClick={() => { const d = new Date(); setMes(new Date(d.getFullYear(), d.getMonth(), 1)); setSel(hoyStr()) }}>Hoy</button></div></div>
      <div className="cal-ley">{Object.entries(TIPOS_CAL).filter(([k]) => k !== 'pqrs' || admin).map(([k, [t, c]]) => <button key={k} className={'cal-chip' + (oc.includes(k) ? ' off' : '')} onClick={() => setOc(oc.includes(k) ? oc.filter(x => x !== k) : [...oc, k])}><i style={{ background: c }} />{t}</button>)}</div>
      <div className="cal"><div className="cal-h">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => <span key={d}>{d}</span>)}</div>
        <div className="cal-g">{celdas.map((d, i) => { if (!d) return <div key={'v' + i} className="cal-v" />; const iso = isoLocal(d), es = delDia(iso)
          return <button key={iso} className={'cal-d' + (iso === hoyStr() ? ' cal-hoy' : '') + (iso === sel ? ' sel' : '')} onClick={() => setSel(iso)}><b>{d.getDate()}</b>
            {es.slice(0, 3).map((e, k) => <span key={k} className="cal-e" style={{ borderColor: TIPOS_CAL[e.t][1] }}>{e.n}</span>)}{es.length > 3 && <small>+{es.length - 3} más</small>}</button> })}</div></div>
      <section className="card" style={{ marginTop: 16 }}><h3>{new Date(sel + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        {!delDia(sel).length ? <p className="muted">No hay fechas importantes este día.</p> : delDia(sel).map((e, i) => <div key={i} className="fila"><span><i className="cal-pt" style={{ background: TIPOS_CAL[e.t][1] }} />{e.n}</span><small>{TIPOS_CAL[e.t][0]}</small></div>)}</section>
    </div>
  )
}

const AREAS_HV = ['Topografía y fotogrametría', 'SIG y gestión de datos', 'Percepción remota y análisis espacial', 'Profesional geomático o ambiental', 'Técnico o auxiliar de campo', 'Piloto de drones', 'Administrativa y financiera', 'Comercial', 'Talento humano', 'Calidad, SST y ambiente', 'Tecnología (TI)', 'Practicante o pasante', 'Otra']
const NIVELES_HV = ['Bachiller', 'Técnico', 'Tecnólogo', 'Profesional', 'Especialización', 'Maestría o superior']
const HERR_HV = ['ArcGIS', 'QGIS', 'AutoCAD / Civil 3D', 'Python / SQL', 'ENVI / ERDAS', 'Pix4D / Agisoft', 'GNSS / estación total', 'Excel avanzado', 'SIG web', 'Gestión de proyectos']
const EST_HV = { nuevo: 'Nuevo', en_revision: 'En revisión', preseleccionado: 'Preseleccionado', entrevista: 'Entrevista', contratado: 'Contratado', banco: 'Banco de talento', descartado: 'Descartado' }
const CLASE_HV = { nuevo: 'revision', en_revision: 'revision', preseleccionado: '', entrevista: '', contratado: '', banco: 'obsoleto', descartado: 'borrador' }
const MIME_HV = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
const tel57 = t => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? '57' + d : d }
const estrellas = n => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0))

// ================= Política de tratamiento de datos personales (Anexo D · MO-001) =================
const POLITICA = { version: '1.0', pdf: '/politica-tratamiento-datos.pdf', codigo: 'Anexo D · MO-001', canal: EMPRESA.correo }
const DERECHOS_DATOS = [['Conocer, actualizar y rectificar', 'Acceder a tus datos y corregirlos si son inexactos o incompletos.'], ['Prueba de la autorización', 'Pedir copia de la autorización que otorgaste.'], ['Ser informado del uso', 'Saber qué uso se ha dado a tus datos.'], ['Acceso gratuito', 'Consultar tus datos sin costo.'], ['Revocar y suprimir', 'Retirar la autorización o pedir que se eliminen tus datos.'], ['Quejas ante la SIC', 'Acudir a la Superintendencia de Industria y Comercio, tras agotar el trámite con Ecogis.'], ['Autorización informada', 'Conocer las finalidades y decidir libremente.'], ['No condicionamiento', 'No estás obligado a entregar datos sensibles.']]

const Card = ({ ic, t, children }) => <div className="pol-card"><h4><span><Ico n={ic} size={16} /></span>{t}</h4>{children}</div>
function ResumenPolitica() {
  return (
    <div className="pol-grid">
      <Card ic="shield" t="Quién es el responsable"><p><b>{EMPRESA.razon}</b><br />NIT {EMPRESA.nit}<br />{EMPRESA.domicilio}<br />{EMPRESA.correo} · {EMPRESA.tel}</p></Card>
      <Card ic="cv" t="Para qué usamos tus datos"><p>Evaluar tu perfil y tu hoja de vida, contactarte sobre oportunidades laborales y, si eres seleccionado o seleccionada, formalizar tu vinculación (contratación, afiliaciones, seguridad social y obligaciones laborales).</p></Card>
      <Card ic="okc" t="Tus derechos"><ul>{DERECHOS_DATOS.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}</ul></Card>
      <Card ic="inbox" t="Cómo ejercerlos"><ul><li>Escribe a <b>{POLITICA.canal}</b> con tu identificación y lo que solicitas (formato F2 del documento).</li><li><b>Consultas:</b> respuesta en hasta 10 días hábiles (prórroga de hasta 5 días hábiles más).</li><li><b>Reclamos</b> (corrección, actualización, supresión o revocatoria): respuesta en hasta 15 días hábiles (prórroga de hasta 8 más).</li><li>Si el reclamo está incompleto, tienes 5 días para completarlo.</li></ul></Card>
      <Card ic="lock" t="Datos sensibles y menores"><p>Los datos sensibles (salud, religión, afiliación política, entre otros) son de entrega <b>opcional</b>: este formulario no los solicita y te pedimos no incluirlos. No tratamos datos de niños, niñas y adolescentes, salvo las excepciones de la política.</p></Card>
      <Card ic="shield" t="Cómo los protegemos"><p>Acceso por roles y solo para el personal autorizado, copias de respaldo, contraseñas robustas y autenticación en dos pasos, y acuerdos de confidencialidad con trabajadores y contratistas.</p></Card>
    </div>
  )
}

function PoliticaDatos({ onClose }) {
  const movil = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 760)
  const [tab, setTab] = useState(movil ? 'resumen' : 'pdf')
  return (
    <div className="modal" style={{ zIndex: 95 }} onClick={e => { e.stopPropagation(); onClose() }}><div className="pv" onClick={e => e.stopPropagation()}>
      <div className="pvh"><b>Política de tratamiento de datos personales</b><span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><a className="cx-b" href={POLITICA.pdf} target="_blank" rel="noopener noreferrer">Abrir PDF</a><a className="cx-b" href={POLITICA.pdf} download>Descargar</a><button type="button" className="cx-b" onClick={onClose}>Cerrar</button></span></div>
      <div className="cx-tabs" style={{ padding: '0 18px', margin: 0 }}><button type="button" className={tab === 'resumen' ? 'on' : ''} onClick={() => setTab('resumen')}>Resumen</button><button type="button" className={tab === 'pdf' ? 'on' : ''} onClick={() => setTab('pdf')}>Documento completo (PDF)</button></div>
      <div className="pvb" style={tab === 'resumen' ? { overflow: 'auto', padding: 20 } : undefined}>
        {tab === 'pdf' ? <iframe src={POLITICA.pdf + '#view=FitH'} title="Política de tratamiento de datos personales" /> : <div style={{ width: '100%', minWidth: 0 }}>
          <p className="muted" style={{ marginTop: 0 }}>Resumen de la {POLITICA.codigo} · versión {POLITICA.version}. El documento completo incluye el marco legal, las definiciones, los formatos de autorización (F1) y de ejercicio de derechos (F2).</p><ResumenPolitica />
          <div style={{ marginTop: 16 }}><a className="cx-b pri" href={POLITICA.pdf} target="_blank" rel="noopener noreferrer">Leer el documento completo (PDF)</a></div></div>}
      </div>
    </div></div>
  )
}
function LeerPolitica({ children = 'Leer la política de tratamiento de datos' }) {
  const [a, setA] = useState(false)
  return <><button type="button" className="cx-link" onClick={() => setA(true)}>{children}</button>{a && <PoliticaDatos onClose={() => setA(false)} />}</>
}

function PoliticaPublica() {
  const movil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 760
  return (
    <PubLayout plano>
      <div className="hv-card"><h3 style={{ fontSize: 20 }}>Política de tratamiento de datos personales</h3><p className="muted" style={{ marginTop: 0 }}>{EMPRESA.razon} · {POLITICA.codigo} · versión {POLITICA.version}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0 18px' }}><a className="cx-b pri" href={POLITICA.pdf} target="_blank" rel="noopener noreferrer">Abrir el PDF completo</a><a className="cx-b" href={POLITICA.pdf} download>Descargar</a></div>
        <ResumenPolitica /></div>
      {!movil && <div className="hv-card" style={{ padding: 0, overflow: 'hidden' }}><iframe src={POLITICA.pdf + '#view=FitH'} title="Política de tratamiento de datos personales" style={{ width: '100%', height: '78vh', border: 0, display: 'block' }} /></div>}
    </PubLayout>
  )
}

function ConsentimientoDatos({ acepta, onChange, finalidad = 'seleccion' }) {
  const pq = finalidad === 'pqrs'
  return (
    <div className="hv-consent">
      <div className="hv-consent-h"><span><Ico n="shield" size={20} /></span><div><b>Tratamiento de tus datos personales</b><small>Ley 1581 de 2012 · {POLITICA.codigo} · versión {POLITICA.version}</small></div></div>
      <ul>
        <li><b>Responsable:</b> {EMPRESA.razon} (NIT {EMPRESA.nit}).</li>
        <li><b>Para qué:</b> {pq ? 'recibir, gestionar y responder tu solicitud, y conservar la trazabilidad de la atención.' : 'evaluar tu perfil, contactarte sobre oportunidades laborales y, si eres seleccionado o seleccionada, formalizar tu vinculación.'}</li>
        <li><b>Tus derechos:</b> conocer, actualizar, rectificar y suprimir tus datos y revocar esta autorización, escribiendo a <b>{POLITICA.canal}</b>.</li>
        <li><b>Datos sensibles:</b> son opcionales; por favor no los incluyas {pq ? 'en tu solicitud.' : 'en tu hoja de vida.'}</li>
      </ul>
      <div style={{ margin: '4px 0 12px' }}><LeerPolitica>Leer la política completa (PDF)</LeerPolitica></div>
      <label className={'cx-check' + (acepta ? ' on' : '')}><input type="checkbox" checked={acepta} onChange={e => onChange(e.target.checked)} /><span><b>Autorizo el tratamiento de mis datos personales *</b>
        <small>Autorizo de manera previa, expresa e informada a {EMPRESA.razon}, NIT {EMPRESA.nit}, para que recolecte, almacene, use, circule, transmita y suprima mis datos personales{pq ? '' : ' y mi hoja de vida'}, conforme a su Política de Tratamiento de Datos Personales, para {pq ? 'recibir, gestionar y responderme esta solicitud.' : 'los procesos de selección y para contactarme sobre oportunidades laborales.'} Sé que puedo conocer, actualizar, rectificar y suprimir mis datos y revocar esta autorización en cualquier momento.</small></span></label>
    </div>
  )
}

// ================= Formulario de hoja de vida =================
// Importante: los componentes con campos de texto van SIEMPRE fuera de otros componentes; si no, cada tecla los recrea y se pierde el cursor.
const SecHV = ({ interno, n, t, children }) => interno ? <><div className="cx-sec">{t}</div>{children}</> : <section className="hv-card"><h3><i>{n}</i>{t}</h3>{children}</section>
function FormHV({ interno, onListo }) {
  const [f, setF] = useState({ nombre: '', documento: '', email: '', telefono: '', ciudad: '', titulo: '', nivel: 'Profesional', experiencia: '', area: AREAS_HV[0], herramientas: [], otras: '', dron: false, viaje: false, aspiracion: '', mensaje: '', enlace: '', acepta: false, hp: '' })
  const [file, setFile] = useState(null), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }))
  const enviar = async e => {
    e.preventDefault(); setMsg('')
    if (!file) return setMsg('Adjunta la hoja de vida (PDF o Word).')
    const ext = file.name.split('.').pop().toLowerCase()
    if (!MIME_HV[ext]) return setMsg('La hoja de vida debe ser PDF, DOC o DOCX.')
    if (file.size > 5 * 1048576) return setMsg('El archivo pesa más de 5 MB. Redúcelo e intenta de nuevo.')
    if (!f.acepta) return setMsg(interno ? 'Confirma que cuentas con la autorización del titular.' : 'Debes autorizar el tratamiento de tus datos personales para enviar tu hoja de vida.')
    setEnv(true)
    const path = `hv/${uuid()}.${ext}`
    const up = await supabase.storage.from('hojas-vida').upload(path, file, { contentType: MIME_HV[ext] })
    if (up.error) { setEnv(false); return setMsg('No se pudo subir el archivo: ' + up.error.message) }
    const herr = [...f.herramientas, ...f.otras.split(',').map(x => x.trim()).filter(Boolean)]
    const { error } = await supabase.rpc('postular', { p_nombre: f.nombre, p_documento: f.documento || null, p_email: f.email, p_telefono: f.telefono || null, p_ciudad: f.ciudad || null, p_titulo: f.titulo || null, p_nivel: f.nivel, p_experiencia: f.experiencia === '' ? null : Number(f.experiencia), p_area: f.area, p_herramientas: herr, p_dron: f.dron, p_viaje: f.viaje, p_aspiracion: f.aspiracion || null, p_mensaje: f.mensaje || null, p_enlace: f.enlace || null, p_acepta: f.acepta, p_path: path, p_archivo: file.name, p_hp: f.hp })
    setEnv(false); if (error) return setMsg(error.message)
    // Constancia de la autorización (migración 15). Si aún no existe, no se interrumpe el envío.
    try { await supabase.rpc('registrar_autorizacion', { p_nombre: f.nombre, p_email: f.email, p_documento: f.documento || null, p_finalidad: 'seleccion', p_version: POLITICA.version, p_origen: interno ? 'interno' : 'formulario_empleo' }) } catch { /* sin constancia */ }
    if (interno) registrar('Agregó hoja de vida', f.nombre); onListo()
  }
  return (
    <form onSubmit={enviar}>
      <SecHV interno={interno} n="1" t="Datos de contacto">
        <div className="frm">
          <label>Nombre completo *<input required autoComplete="name" value={f.nombre} onChange={set('nombre')} /></label><label>Documento de identidad<input inputMode="numeric" value={f.documento} onChange={set('documento')} /></label>
          <label>Correo electrónico *<input type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></label><label>Teléfono o WhatsApp<input type="tel" autoComplete="tel" value={f.telefono} onChange={set('telefono')} /></label>
          <label className="et2">Ciudad de residencia<input autoComplete="address-level2" value={f.ciudad} onChange={set('ciudad')} /></label>
        </div>
      </SecHV>
      <SecHV interno={interno} n="2" t="Perfil profesional">
        <div className="frm">
          <label>Profesión u oficio<input value={f.titulo} onChange={set('titulo')} placeholder="ej. Ingeniero catastral y geodesta" /></label><label>Nivel de estudios<select value={f.nivel} onChange={set('nivel')}>{NIVELES_HV.map(n => <option key={n}>{n}</option>)}</select></label>
          <label>Años de experiencia<input type="number" min="0" max="60" step="0.5" value={f.experiencia} onChange={set('experiencia')} /></label><label>Área de interés<select value={f.area} onChange={set('area')}>{AREAS_HV.map(n => <option key={n}>{n}</option>)}</select></label>
          <label className="et2">Aspiración salarial (opcional)<input value={f.aspiracion} onChange={set('aspiracion')} placeholder="ej. $3.500.000" /></label>
        </div>
      </SecHV>
      <SecHV interno={interno} n="3" t="Herramientas y disponibilidad">
        <p className="cx-hint" style={{ marginTop: 0 }}>Marca las que manejas.</p>
        <div className="hv-chips">{HERR_HV.map(h => { const on = f.herramientas.includes(h); return <button type="button" key={h} className={'hv-chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setF(x => ({ ...x, herramientas: on ? x.herramientas.filter(y => y !== h) : [...x.herramientas, h] }))}>{on ? '✓ ' : ''}{h}</button> })}</div>
        <div className="frm" style={{ marginTop: 14 }}><label className="et2">Otras herramientas (separadas por coma)<input value={f.otras} onChange={set('otras')} /></label></div>
        <label className="cx-check"><input type="checkbox" checked={f.dron} onChange={e => setF({ ...f, dron: e.target.checked })} /><span><b>Tengo licencia o certificación de piloto de drones</b></span></label>
        <label className="cx-check"><input type="checkbox" checked={f.viaje} onChange={e => setF({ ...f, viaje: e.target.checked })} /><span><b>Tengo disponibilidad para viajar a campo</b></span></label>
      </SecHV>
      <SecHV interno={interno} n="4" t="Tu hoja de vida">
        <label className={'cx-slot' + (file ? ' ok' : '')}><input type="file" accept=".pdf,.doc,.docx" onChange={e => setFile(e.target.files[0] || null)} />
          <span className={'cx-ft ' + (file ? claseExt(file.name) : 'doc')}>{file ? extArch(file.name) : '＋'}</span><div><b>{file ? file.name : 'Adjunta tu hoja de vida *'}</b><small>{file ? kb(file.size) : 'PDF, DOC o DOCX · máximo 5 MB'}</small></div><span className="cx-b">{file ? 'Cambiar' : 'Elegir archivo'}</span></label>
        <div className="frm" style={{ marginTop: 12 }}>
          <label className="et2">Enlace de LinkedIn o portafolio (opcional)<input value={f.enlace} onChange={set('enlace')} placeholder="https://" /></label>
          <label className="et2">Cuéntanos brevemente por qué quieres trabajar con nosotros (opcional)<textarea rows={3} value={f.mensaje} onChange={set('mensaje')} /></label>
        </div>
      </SecHV>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.hp} onChange={set('hp')} />
      {interno
        ? <><div className="cx-sec">Autorización de datos</div><label className="cx-check"><input type="checkbox" checked={f.acepta} onChange={e => setF({ ...f, acepta: e.target.checked })} /><span><b>Cuento con la autorización del titular *</b><small>La persona autorizó el tratamiento de sus datos (formato F1, correo o mensaje de aceptación) conforme a la política de tratamiento de datos. <LeerPolitica>Ver política</LeerPolitica></small></span></label></>
        : <section className="hv-card"><h3><i>5</i>Autorización de datos</h3><ConsentimientoDatos acepta={f.acepta} onChange={v => setF(x => ({ ...x, acepta: v }))} /></section>}
      {msg && <div className="cx-alert">{msg}</div>}
      <div className={interno ? 'cx-df' : 'hv-envio'} style={interno ? { margin: '16px -24px -18px' } : undefined}>
        {!interno && <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>Tu hoja de vida llega directamente al área de Talento Humano.</p>}
        <button className="btn" disabled={env}>{env ? 'Enviando…' : interno ? 'Guardar hoja de vida' : 'Enviar hoja de vida'}</button>
      </div>
    </form>
  )
}

function EmpleoPublico() {
  const [ok, setOk] = useState(false)
  return (
    <PubLayout plano>
      {ok ? <div className="hv-card hv-ok"><div className="hv-ok-ic"><Ico n="okc" size={34} /></div><h2>¡Recibimos tu hoja de vida!</h2><p className="muted">Gracias por tu interés en Ecogis Geomatic S.A.S. Si tu perfil se ajusta a una oportunidad, te contactaremos por correo o WhatsApp. Puedes escribirnos a {EMPRESA.correo} para actualizar o eliminar tus datos cuando quieras.</p></div> : <>
        <div className="hv-hero">
          <h2>Trabaja con Ecogis Geomatic</h2>
          <p>Hacemos levantamientos topográficos y geodésicos, fotogrametría con drones, sistemas de información geográfica, percepción remota y cartografía. Déjanos tu hoja de vida y te tendremos en cuenta para nuestros próximos proyectos.</p>
          <div className="hv-tags">{['Topografía', 'Drones', 'SIG', 'Percepción remota', 'Cartografía', 'Catastro'].map(t => <span key={t}>{t}</span>)}</div>
        </div>
        <div className="hv-aviso"><Ico n="info" size={18} /><span>Por favor no incluyas datos sensibles (salud, religión, afiliación política) ni copias de documentos de identidad. Los campos con * son obligatorios.</span></div>
        <FormHV onListo={() => setOk(true)} /></>}
    </PubLayout>
  )
}

// ================= Banco de hojas de vida (equipo de Talento Humano) =================
const ESTILO_HV = { nuevo: 'info', en_revision: 'wait', preseleccionado: 'teal', entrevista: 'teal', contratado: 'ok', banco: '', descartado: 'bad' }
const EstadoHV = ({ e }) => <span className={'cx-st ' + (ESTILO_HV[e] ?? '')}>{EST_HV[e] || e}</span>
const Estrellas = ({ n }) => n ? <span className="hv-stars" title={n + ' de 5'}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span> : <span className="muted">—</span>

const Dato = ({ t, v }) => v ? <div><small>{t}</small><b>{v}</b></div> : null
function FichaCandidato({ c, admin, onClose, onChange, onAbrir }) {
  const [e, setE] = useState({ estado: c.estado, calificacion: c.calificacion || 0, notas: c.notas || '' }), [doc, setDoc] = useState(null), [prev, setPrev] = useState(false), [msg, setMsg] = useState(''), [aut, setAut] = useState(undefined)
  useEffect(() => { if (c.document_id) supabase.from('documents').select('*').eq('id', c.document_id).maybeSingle().then(({ data }) => setDoc(data)) }, [c.document_id])
  useEffect(() => { supabase.from('autorizaciones_datos').select('created_at,version_politica,origen').eq('email', String(c.email || '').toLowerCase()).order('created_at', { ascending: false }).limit(1).then(({ data, error }) => setAut(error ? null : data?.[0] || null)) }, [c.email])
  const guardar = async () => {
    const d = { estado: e.estado, calificacion: e.calificacion || null, notas: e.notas || null, actualizado_at: new Date().toISOString() }
    if (c.estado === 'nuevo' && e.estado !== 'nuevo' && !c.primera_respuesta_at) d.primera_respuesta_at = d.actualizado_at
    const { error } = await supabase.from('candidatos').update(d).eq('id', c.id); if (error) return setMsg(error.message)
    registrar('Actualizó candidato', `${c.nombre} → ${EST_HV[e.estado]}`); onChange(); onClose()
  }
  const borrar = async () => {
    if (!(await dlg.confirmar({ titulo: 'Eliminar candidato definitivamente', mensaje: `Se eliminará a ${c.nombre} y su hoja de vida de forma permanente. No se puede deshacer.`, confirmarTexto: 'Eliminar definitivamente', peligro: true, icono: 'trash' }))) return
    if (c.document_id) { const r = await supabase.from('documents').delete().eq('id', c.document_id); if (r.error) return setMsg(r.error.message) }
    const { error } = await supabase.from('candidatos').delete().eq('id', c.id); if (error) return setMsg(error.message)
    if (doc?.path) await supabase.storage.from('hojas-vida').remove([doc.path])
    registrar('Eliminó candidato', c.nombre); onChange(); onClose()
  }
  const saludo = encodeURIComponent(`Hola ${c.nombre.split(' ')[0]}, te escribimos de Ecogis Geomatic S.A.S. sobre tu hoja de vida.`)
  return (<>
    <Dlg ic="cv" titulo={c.nombre} sub={`${c.titulo || 'Sin profesión indicada'} · ${c.ciudad || 'Ciudad no indicada'} · recibida el ${fecha(c.created_at)}${c.postulaciones > 1 ? ` · se postuló ${c.postulaciones} veces` : ''}`} ancho={800} onClose={onClose}
      foot={<>{admin && <button className="cx-b" style={{ marginRight: 'auto', color: '#b3261e' }} onClick={borrar}>Eliminar definitivamente</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></>}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '14px 0 4px' }}>
        {doc && <button className="cx-b pri" onClick={() => setPrev(true)}>Ver hoja de vida</button>}{doc && <button className="cx-b" onClick={() => { onClose(); onAbrir(doc.folder_id) }}>Abrir carpeta</button>}
        {c.telefono && <a className="cx-b" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${tel57(c.telefono)}?text=${saludo}`}>WhatsApp</a>}<a className="cx-b" href={`mailto:${c.email}?subject=${encodeURIComponent('Ecogis Geomatic S.A.S.')}&body=${saludo}`}>Correo</a>
        {c.enlace && <a className="cx-b" href={c.enlace} target="_blank" rel="noopener noreferrer">Portafolio / LinkedIn</a>}</div>
      <div className="cx-sec">Perfil</div>
      <div className="hv-datos">
        <Dato t="Área de interés" v={c.area} /><Dato t="Nivel de estudios" v={c.nivel} /><Dato t="Experiencia" v={c.experiencia != null ? c.experiencia + ' años' : ''} />
        <Dato t="Correo" v={c.email} /><Dato t="Teléfono" v={c.telefono} /><Dato t="Documento" v={c.documento} />
        <Dato t="Piloto de drones" v={c.licencia_dron ? 'Sí' : 'No'} /><Dato t="Disponibilidad para viajar" v={c.disponibilidad_viaje ? 'Sí' : 'No'} /><Dato t="Aspiración" v={c.aspiracion} />
      </div>
      {(c.herramientas || []).length > 0 && <><div className="cx-sec">Herramientas</div><div className="hv-chips">{c.herramientas.map(h => <span key={h} className="hv-chip fijo">{h}</span>)}</div></>}
      {c.mensaje && <><div className="cx-sec">Mensaje del candidato</div><div className="cx-quote">{c.mensaje}</div></>}
      <div className="cx-sec">Autorización de datos</div>
      {aut === undefined ? <p className="muted">Consultando…</p> : aut ? <div className="cx-alert ok"><b>Autorización registrada</b> el {fecha(aut.created_at)} · política v{aut.version_politica} · {aut.origen === 'interno' ? 'cargada por el equipo (con autorización del titular)' : 'formulario público'}</div>
        : <div className="cx-alert info">Esta persona aceptó el tratamiento de datos al postularse{c.origen === 'formulario' ? '' : ' (o el equipo confirmó contar con su autorización)'}. {admin ? 'La constancia detallada se registra desde la migración 15.' : ''} <LeerPolitica>Ver política</LeerPolitica></div>}
      <div className="cx-sec">Proceso de selección</div>
      <div className="hv-chips">{Object.entries(EST_HV).map(([k, v]) => <button type="button" key={k} className={'hv-chip' + (e.estado === k ? ' on' : '')} onClick={() => setE({ ...e, estado: k })}>{v}</button>)}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0 4px' }}><small style={{ color: 'var(--mut)', fontWeight: 600 }}>Calificación interna</small><span className="estr">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className={'est5' + (e.calificacion >= n ? ' on' : '')} onClick={() => setE({ ...e, calificacion: e.calificacion === n ? 0 : n })}>★</button>)}</span></div>
      <div className="frm"><label className="et2">Notas internas (solo Talento Humano)<textarea rows={3} value={e.notas} onChange={x => setE({ ...e, notas: x.target.value })} /></label></div>
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
    {prev && doc && <Preview d={doc} onClose={() => setPrev(false)} />}
  </>)
}

function ResumenHV({ l }) {
  const ahora = Date.now(), dias = d => (ahora - new Date(d)) / 864e5
  const cuenta = (fn, orden) => { const m = {}; l.forEach(x => [].concat(fn(x)).forEach(k => { if (k) m[k] = (m[k] || 0) + 1 })); return orden ? orden.filter(k => m[k]).map(k => [EST_HV[k] || k, m[k]]) : Object.entries(m).sort((a, b) => b[1] - a[1]) }
  const barras = (t, datos, max = 8) => <section className="card"><h3>{t}</h3>{!datos.length ? <p className="muted">Sin datos.</p> : datos.slice(0, max).map(([k, v]) => <div key={k} className="barfila"><span title={k}>{k}</span><div className="barbg"><i style={{ width: (v / Math.max(...datos.slice(0, max).map(x => x[1]))) * 100 + '%' }} /></div><b>{v}</b></div>)}</section>
  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - 5 + i); return d.toISOString().slice(0, 7) })
  const porMes = meses.map(m => [m, l.filter(x => (x.created_at || '').slice(0, 7) === m).length])
  const resp = l.filter(x => x.primera_respuesta_at).map(x => (new Date(x.primera_respuesta_at) - new Date(x.created_at)) / 864e5), avgResp = resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : null
  const exp = l.filter(x => x.experiencia != null), avgExp = exp.length ? exp.reduce((a, x) => a + Number(x.experiencia), 0) / exp.length : null
  const proceso = l.filter(x => ['en_revision', 'preseleccionado', 'entrevista'].includes(x.estado)).length, avanz = l.filter(x => ['preseleccionado', 'entrevista', 'contratado'].includes(x.estado)).length
  return (
    <div>
      <div className="cx-kpis">
        <Kpi ic="cv" n={l.length} t="Hojas de vida en el banco" /><Kpi ic="inbox" n={l.filter(x => dias(x.created_at) <= 30).length} t="Recibidas en 30 días" /><Kpi ic="clock" n={proceso} t={`En proceso · ${l.filter(x => x.estado === 'nuevo').length} sin revisar`} tono="warn" /><Kpi ic="okc" n={l.filter(x => x.estado === 'contratado').length} t="Contratadas" tono="ok" />
        <Kpi ic="chart" n={l.length ? Math.round((avanz / l.length) * 100) + ' %' : '—'} t="Llegan a preselección" /><Kpi ic="clock" n={avgResp != null ? avgResp.toFixed(1) + ' días' : '—'} t="Primera respuesta (promedio)" /><Kpi ic="gps" n={l.length ? Math.round((l.filter(x => x.licencia_dron).length / l.length) * 100) + ' %' : '—'} t="Con licencia de dron" /><Kpi ic="users" n={avgExp != null ? avgExp.toFixed(1) + ' años' : '—'} t="Experiencia promedio" /></div>
      <div className="cols2">
        {barras('Embudo del proceso', cuenta(x => x.estado, Object.keys(EST_HV)), 7)}{barras('Por área de interés', cuenta(x => x.area), 13)}
        {barras('Postulaciones por mes', porMes, 6)}{barras('Por nivel de estudios', cuenta(x => x.nivel))}{barras('Herramientas más frecuentes', cuenta(x => x.herramientas || []), 10)}{barras('Por ciudad', cuenta(x => x.ciudad))}
        {barras('Por origen', cuenta(x => (x.origen === 'formulario' ? 'Formulario público' : 'Cargadas por el equipo')))}
      </div>
    </div>
  )
}

function BancoHV({ perfil, onAbrir }) {
  useCerrarMenus()
  const admin = perfil.rol === 'admin'
  const [l, setL] = useState(null), [tab, setTab] = useState('lista'), [sel, setSel] = useState(null), [nuevo, setNuevo] = useState(false), [ok, setOk] = useState(false), [msg, setMsg] = useState('')
  const [f, setF] = useState({ q: '', area: '', estado: '', nivel: '', dron: false, viejos: false, orden: 'recientes' })
  const cargar = useCallback(async () => { const { data } = await supabase.from('candidatos').select('*').order('created_at', { ascending: false }).limit(5000); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  if (l === null) return <div className="panel solo"><Esq filas={6} /></div>
  const q = f.q.trim().toLowerCase(), hace12 = Date.now() - 365 * 864e5
  let v = l.filter(x => (!q || [x.nombre, x.email, x.titulo, x.ciudad, ...(x.herramientas || [])].join(' ').toLowerCase().includes(q)) && (!f.area || x.area === f.area) && (!f.estado || x.estado === f.estado) && (!f.nivel || x.nivel === f.nivel) && (!f.dron || x.licencia_dron) && (!f.viejos || new Date(x.actualizado_at) < hace12))
  v = [...v].sort((a, b) => f.orden === 'experiencia' ? (b.experiencia || 0) - (a.experiencia || 0) : f.orden === 'calificacion' ? (b.calificacion || 0) - (a.calificacion || 0) : 0)
  const enlace = `${window.location.origin}/?empleo=1`, viejos = l.filter(x => new Date(x.actualizado_at) < hace12).length
  const nEst = k => l.filter(x => x.estado === k).length
  const exportar = async () => {
    try {
      await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX')
      const filas = v.map(x => ({ Nombre: x.nombre, Documento: x.documento || '', Correo: x.email, 'Teléfono': x.telefono || '', Ciudad: x.ciudad || '', 'Profesión': x.titulo || '', Nivel: x.nivel || '', 'Experiencia (años)': x.experiencia ?? '', 'Área': x.area, Herramientas: (x.herramientas || []).join(', '), 'Piloto de drones': x.licencia_dron ? 'Sí' : 'No', 'Puede viajar': x.disponibilidad_viaje ? 'Sí' : 'No', Estado: EST_HV[x.estado], 'Calificación': x.calificacion || '', Recibida: fecha(x.created_at) }))
      const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(filas), 'Hojas de vida'); window.XLSX.writeFile(wb, `Banco-Hojas-de-Vida_${hoyStr().replaceAll('-', '')}.xlsx`); registrar('Exportó el banco de hojas de vida', `${filas.length} registros`)
    } catch { setMsg('No se pudo generar el Excel.') }
  }
  const sf = k => e => setF({ ...f, [k]: e.target.value })
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Banco de hojas de vida</h2><p className="muted">Acceso restringido a Talento Humano y administradores. Las hojas de vida se archivan solas en 06_TALENTO-HUMANO / 02_Hojas-de-Vida, ordenadas por área.</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn ghost" onClick={exportar}>Exportar Excel</button><button className="btn" onClick={() => setNuevo(true)}>+ Agregar hoja de vida</button></div></div>
      <div className="cx-kpis"><Kpi ic="cv" n={l.length} t="Hojas de vida" /><Kpi ic="inbox" n={nEst('nuevo')} t="Nuevas sin revisar" tono="warn" /><Kpi ic="clock" n={nEst('en_revision') + nEst('preseleccionado') + nEst('entrevista')} t="En proceso" /><Kpi ic="okc" n={nEst('contratado')} t="Contratadas" tono="ok" /></div>
      <div className="cx-callout hv-link"><h4><Ico n="link" size={16} /> Formulario público de postulación</h4>
        <div className="hv-linkrow"><input readOnly value={enlace} onFocus={e => e.target.select()} /><button className="cx-b pri" onClick={async () => { await navigator.clipboard.writeText(enlace); setOk(true); toast.ok('Enlace del formulario copiado') }}>{ok ? 'Copiado' : 'Copiar enlace'}</button><a className="cx-b" href={enlace} target="_blank" rel="noopener noreferrer">Abrir</a></div>
        <small>Publícalo en tus redes o envíaselo a quien quiera postularse. El formulario incluye la autorización de datos y el acceso a la <LeerPolitica>política de tratamiento de datos</LeerPolitica>.</small></div>
      {msg && <div className="cx-alert">{msg}</div>}
      <div className="cx-tabs">{[['lista', 'Candidatos', l.length], ['res', 'Métricas', null]].map(([k, t, c]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}{c != null && <em>{c}</em>}</button>)}</div>
      {tab === 'res' ? <ResumenHV l={l} /> : <>
        <div className="hv-estados"><button className={!f.estado ? 'on' : ''} onClick={() => setF({ ...f, estado: '' })}>Todos <em>{l.length}</em></button>{Object.entries(EST_HV).map(([k, t]) => <button key={k} className={f.estado === k ? 'on' : ''} onClick={() => setF({ ...f, estado: f.estado === k ? '' : k })}>{t} <em>{nEst(k)}</em></button>)}</div>
        <div className="hv-barra"><div className="cx-search" style={{ flex: 1, minWidth: 220, maxWidth: 'none', margin: 0 }}><Ico n="search" size={16} /><input placeholder="Buscar por nombre, profesión, ciudad o herramienta" value={f.q} onChange={sf('q')} /></div>
          <select value={f.area} onChange={sf('area')}><option value="">Todas las áreas</option>{AREAS_HV.map(a => <option key={a}>{a}</option>)}</select>
          <select value={f.nivel} onChange={sf('nivel')}><option value="">Todo nivel</option>{NIVELES_HV.map(a => <option key={a}>{a}</option>)}</select>
          <select value={f.orden} onChange={sf('orden')}><option value="recientes">Más recientes</option><option value="experiencia">Mayor experiencia</option><option value="calificacion">Mejor calificados</option></select></div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '4px 0 14px' }}><label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={f.dron} onChange={e => setF({ ...f, dron: e.target.checked })} /> Solo con licencia de dron</label>
          <label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={f.viejos} onChange={e => setF({ ...f, viejos: e.target.checked })} /> Sin actualizar hace más de 12 meses ({viejos})</label></div>
        {!v.length ? <Vacio ic="cv" t={l.length ? 'Ningún candidato coincide' : 'Aún no hay hojas de vida'} d={l.length ? 'Cambia los filtros.' : 'Comparte el enlace del formulario o agrega una manualmente.'}>{!l.length && <button className="btn" onClick={() => setNuevo(true)}>+ Agregar hoja de vida</button>}</Vacio> : <div className="cx-tw"><table className="cx-t hv-t">
          <thead><tr><th>Candidato</th><th>Perfil</th><th>Área</th><th>Exp.</th><th>Estado</th><th>Calif.</th><th>Recibida</th></tr></thead>
          <tbody>{v.map(x => <tr key={x.id} className="clic" onClick={() => setSel(x)}>
            <td><Persona nombre={x.nombre} sub={x.email} /></td><td>{x.titulo || '—'}<small>{[x.nivel, x.ciudad].filter(Boolean).join(' · ')}</small></td>
            <td><span className="cx-pill gris">{x.area}</span></td><td>{x.experiencia != null ? x.experiencia + ' años' : '—'}</td><td><EstadoHV e={x.estado} /></td><td><Estrellas n={x.calificacion} /></td><td>{fecha(x.created_at)}</td></tr>)}</tbody></table></div>}</>}
      {sel && <FichaCandidato c={sel} admin={admin} onClose={() => setSel(null)} onChange={cargar} onAbrir={onAbrir} />}
      {nuevo && <Dlg ic="cv" titulo="Agregar hoja de vida" sub="Para hojas de vida que llegaron por correo o WhatsApp." ancho={780} onClose={() => setNuevo(false)}><FormHV interno onListo={() => { setNuevo(false); cargar() }} /></Dlg>}
    </div>
  )
}

function Respaldo() {
  const [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const bajar = async () => {
    setEnv(true); setMsg('Reuniendo la información…')
    const tablas = ['folders', 'documents', 'candidatos', 'proyectos', 'tareas', 'equipos', 'equipo_eventos', 'reservas', 'habilitantes', 'oportunidades', 'reportes_campo', 'aprobaciones', 'firmas_solicitudes', 'pqrs', 'encuestas', 'eventos_sgi', 'links', 'grupos', 'grupo_miembros', 'profiles', 'activity']
    try {
      await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX'); const wb = window.XLSX.utils.book_new()
      for (const t of tablas) {
        const { data } = await supabase.from(t).select('*').limit(20000)
        const filas = (data || []).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'object' && v !== null ? JSON.stringify(v).slice(0, 3000) : v])))
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(filas.length ? filas : [{ info: 'sin registros' }]), t.slice(0, 31))
      }
      window.XLSX.writeFile(wb, `Respaldo-Ecogis_${hoyStr().replaceAll('-', '')}.xlsx`); registrar('Descargó respaldo', ''); setMsg('Respaldo descargado.')
    } catch (e) { setMsg('No se pudo generar el respaldo: ' + (e.message || e)) }
    setEnv(false)
  }
  return (
    <div className="panel solo"><div className="head"><div><h2>Respaldo</h2><p className="muted">Copia de la información de la página en un archivo de Excel.</p></div></div>
      <p>Incluye carpetas, archivos (datos, no el contenido), proyectos, tareas, equipos, reservas, habilitantes, oportunidades, reportes de campo, aprobaciones, firmas, PQRS, usuarios y actividad.</p>
      <p className="muted">No incluye el contenido de los archivos: para eso usa <b>Descargar como ZIP</b> en cada carpeta y revisa las copias automáticas que ofrece tu plan de Supabase. Se recomienda descargar este respaldo cada semana y guardarlo fuera de la página.</p>
      <div className="lnk"><button className="btn" disabled={env} onClick={bajar}>{env ? 'Generando…' : 'Descargar respaldo (Excel)'}</button></div>{msg && <p className="msg ok">{msg}</p>}</div>
  )
}

function NuevaClave({ onListo }) {
  const [p, setP] = useState(''), [msg, setMsg] = useState('')
  const guardar = async e => { e.preventDefault(); const { error } = await supabase.auth.updateUser({ password: p }); if (error) setMsg(error.message); else onListo() }
  return <div className="auth"><form onSubmit={guardar} className="auth-box"><Logo /><h2>Crea tu nueva contraseña</h2>
    <input type="password" minLength={6} required placeholder="Nueva contraseña (mínimo 6)" value={p} onChange={e => setP(e.target.value)} />
    <button className="btn">Guardar contraseña</button>{msg && <p className="msg">{msg}</p>}</form></div>
}

function Permisos({ f, onClose, onChange }) {
  const [users, setUsers] = useState([]), [acc, setAcc] = useState([]), [priv, setPriv] = useState(!!f.restringida), [gs, setGs] = useState([]), [ga, setGa] = useState([])
  const cargar = useCallback(async () => {
    const { data: u } = await supabase.from('profiles').select('id,nombre,email,rol').eq('activo', true).order('nombre'); setUsers(u || [])
    const { data: a } = await supabase.from('folder_access').select('user_id').eq('folder_id', f.id); setAcc((a || []).map(x => x.user_id))
    const { data: g } = await supabase.from('grupos').select('*').order('nombre'); setGs(g || [])
    const { data: gg } = await supabase.from('folder_access_grupos').select('grupo_id').eq('folder_id', f.id); setGa((gg || []).map(x => x.grupo_id))
  }, [f.id])
  useEffect(() => { cargar() }, [cargar])
  const alternar = async () => {
    const { error } = await supabase.from('folders').update({ restringida: !priv }).eq('id', f.id); if (error) return
    setPriv(!priv); registrar(!priv ? 'Hizo privada la carpeta' : 'Quitó la privacidad de la carpeta', f.nombre); onChange()
  }
  const dar = async (u, on) => {
    if (on) await supabase.from('folder_access').insert({ folder_id: f.id, user_id: u.id }); else await supabase.from('folder_access').delete().eq('folder_id', f.id).eq('user_id', u.id)
    registrar(on ? 'Dio acceso' : 'Quitó acceso', `${f.nombre} → ${u.nombre || u.email}`); cargar()
  }
  const darG = async (g, on) => { if (on) await supabase.from('folder_access_grupos').insert({ folder_id: f.id, grupo_id: g.id }); else await supabase.from('folder_access_grupos').delete().eq('folder_id', f.id).eq('grupo_id', g.id); registrar(on ? 'Dio acceso a grupo' : 'Quitó acceso a grupo', `${f.nombre} → ${g.nombre}`); cargar() }
  const miembros = users.filter(u => u.rol !== 'admin')
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Permisos: {f.nombre}</h3>
      <label className="chk"><input type="checkbox" checked={priv} onChange={alternar} /> Carpeta privada: solo las personas marcadas y los administradores</label>
      <p className="muted">Aplica también a todas sus subcarpetas y archivos.</p>
      {priv && <div className="plist">{miembros.map(u => <label key={u.id} className="prow chk"><input type="checkbox" checked={acc.includes(u.id)} onChange={e => dar(u, e.target.checked)} /> {u.nombre || u.email}</label>)}{!miembros.length && <p className="muted">Aún no hay miembros activos.</p>}</div>}
      {priv && <><b>Áreas con acceso</b><div className="plist">{gs.map(g => <label key={g.id} className="prow chk"><input type="checkbox" checked={ga.includes(g.id)} onChange={e => darG(g, e.target.checked)} /> {g.nombre}</label>)}{!gs.length && <p className="muted">Crea áreas en Usuarios y áreas.</p>}</div></>}
      <div className="dact"><button className="btn" onClick={onClose}>Listo</button></div>
    </div></div>
  )
}

function Papelera({ perfil }) {
  const [fs, setFs] = useState([]), [ds, setDs] = useState([]), [msg, setMsg] = useState('')
  const cargar = useCallback(async () => {
    const { data: f } = await supabase.from('folders').select('*'); const { data: d } = await supabase.from('documents').select('*').not('deleted_at', 'is', null)
    setFs(f || []); setDs(d || [])
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const raizF = fs.filter(f => f.deleted_at && !(fs.find(x => x.id === f.parent_id)?.deleted_at === f.deleted_at))
  const raizD = ds.filter(d => fs.find(x => x.id === d.folder_id)?.deleted_at !== d.deleted_at)
  const dias = ts => 30 - Math.floor((Date.now() - new Date(ts)) / 864e5)
  const sub = (id, ts) => [id, ...fs.filter(f => f.parent_id === id && f.deleted_at === ts).flatMap(f => sub(f.id, ts))]
  const restaurar = async (t, x) => {
    setMsg('')
    if (t === 'd') {
      const vivo = !x.folder_id || fs.some(f => f.id === x.folder_id && !f.deleted_at)
      const { error } = await supabase.from('documents').update({ deleted_at: null, ...(vivo ? {} : { folder_id: null }) }).eq('id', x.id); if (error) return setMsg(error.message)
    } else {
      const ids = sub(x.id, x.deleted_at), padreVivo = !x.parent_id || fs.some(f => f.id === x.parent_id && !f.deleted_at)
      const { error } = await supabase.from('folders').update({ deleted_at: null }).in('id', ids).eq('deleted_at', x.deleted_at); if (error) return setMsg(error.message)
      if (!padreVivo) await supabase.from('folders').update({ parent_id: null }).eq('id', x.id)
      await supabase.from('documents').update({ deleted_at: null }).in('folder_id', ids).eq('deleted_at', x.deleted_at)
    }
    registrar('Restauró', x.nombre); cargar()
  }
  const eliminar = async (t, x, auto) => {
    if (!auto && !(await dlg.confirmar({ titulo: 'Eliminar para siempre', mensaje: `¿Eliminar "${x.nombre}" para siempre? No se puede deshacer.`, confirmarTexto: 'Eliminar definitivamente', peligro: true, icono: 'trash' }))) return
    setMsg(''); let paths = []
    if (t === 'd') {
      paths = [x.path]; const { data: vs } = await supabase.from('document_versions').select('path').eq('document_id', x.id); paths.push(...(vs || []).map(r => r.path))
    } else {
      const ids = sub(x.id, x.deleted_at); const { data } = await supabase.from('documents').select('id,path').in('folder_id', ids)
      paths = (data || []).map(r => r.path)
      const { data: vs } = await supabase.from('document_versions').select('path').in('document_id', (data || []).map(r => r.id)); paths.push(...(vs || []).map(r => r.path))
    }
    const { error } = await supabase.from(t === 'd' ? 'documents' : 'folders').delete().eq('id', x.id); if (error) return setMsg(error.message)
    if (paths.length) { const hv = paths.filter(x => x.startsWith('hv/')), otros = paths.filter(x => !x.startsWith('hv/')); if (otros.length) await supabase.storage.from('documentos').remove(otros); if (hv.length) await supabase.storage.from('hojas-vida').remove(hv) }
    registrar('Eliminó definitivamente', x.nombre); if (!auto) cargar()
  }
  const vaciarVencidos = async () => {
    const v = [...raizF.filter(f => dias(f.deleted_at) < 0).map(f => ['f', f]), ...raizD.filter(d => dias(d.deleted_at) < 0).map(d => ['d', d])]
    if (!v.length) return setMsg('No hay elementos vencidos.')
    if (!(await dlg.confirmar({ titulo: 'Vaciar elementos vencidos', mensaje: `¿Eliminar para siempre ${v.length} elemento(s) con más de 30 días en la papelera? No se puede deshacer.`, confirmarTexto: 'Eliminar para siempre', peligro: true, icono: 'trash' }))) return
    for (const [t, x] of v) await eliminar(t, x, true)
    cargar()
  }
  const fila = (t, x) => <tr key={t + x.id}><td>{x.nombre}</td><td>{t === 'f' ? 'Carpeta' : 'Archivo'}</td><td>{fecha(x.deleted_at)}</td><td>{dias(x.deleted_at) >= 0 ? `${dias(x.deleted_at)} días` : 'Vencido'}</td>
    <td><button className="chip si" onClick={() => restaurar(t, x)}>Restaurar</button> <button className="chip no" onClick={() => eliminar(t, x)}>Eliminar para siempre</button></td></tr>
  return (
    <div className="panel solo"><h2>Papelera</h2><p className="muted">Lo que eliminas queda aquí y puedes restaurarlo. Pasados 30 días se considera vencido y un administrador puede eliminarlo para siempre.</p>
      {perfil.rol === 'admin' && <button className="btn ghost" onClick={vaciarVencidos}>Vaciar vencidos (más de 30 días)</button>}
      {msg && <p className="msg">{msg}</p>}
      {!raizF.length && !raizD.length ? <Vacio ic="trash" t="La papelera está vacía" d="Lo que elimines aparecerá aquí para que puedas restaurarlo." />
        : <table><thead><tr><th>Nombre</th><th>Tipo</th><th>Eliminado</th><th>Quedan</th><th /></tr></thead><tbody>{raizF.map(f => fila('f', f))}{raizD.map(d => fila('d', d))}</tbody></table>}
    </div>
  )
}

function Actividad() {
  const [l, setL] = useState([])
  useEffect(() => { supabase.from('activity').select('*').order('created_at', { ascending: false }).limit(300).then(({ data }) => setL(data || [])) }, [])
  return (
    <div className="panel solo"><h2>Registro de actividad</h2><p className="muted">Últimos 300 movimientos hechos desde la página.</p>
      <table><thead><tr><th>Fecha</th><th>Persona</th><th>Acción</th><th>Detalle</th></tr></thead>
        <tbody>{l.map(a => <tr key={a.id}><td>{new Date(a.created_at).toLocaleString('es-CO')}</td><td>{a.user_nombre}</td><td>{a.accion}</td><td>{a.detalle}</td></tr>)}</tbody></table>
    </div>
  )
}

function Ficha({ d, onClose, onChange }) {
  const [f, setF] = useState({ codigo: d.codigo || '', version: d.version || '1.0', estado: d.estado || 'vigente', categoria: d.categoria || 'Otro', etiquetas: (d.etiquetas || []).join(', '), vence_at: d.vence_at || '', revision_meses: d.revision_meses ?? '', revisado: false })
  const [vs, setVs] = useState([]), [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('document_versions').select('*').eq('document_id', d.id).order('created_at', { ascending: false }).then(({ data }) => setVs(data || [])) }, [d.id])
  const guardar = async () => {
    const { error } = await supabase.from('documents').update(payloadDoc(f, d)).eq('id', d.id); if (error) return setMsg(error.message)
    registrar('Actualizó propiedades', `${d.nombre} · v${f.version} · ${ESTADOS[f.estado]}`); onChange(); onClose()
  }
  const bajar = async v => { const u = await signed(v.path, v.nombre); if (u) { registrar('Descargó versión anterior', `${v.nombre} v${v.version}`); window.open(u, '_blank') } }
  const set = k => e => setF({ ...f, [k]: e.target.value })
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Propiedades: {d.nombre}</h3>
      <div className="frm">
        <label>Código del documento<input placeholder="ej. PR-GP-002" value={f.codigo} onChange={set('codigo')} /></label>
        <label>Versión<input value={f.version} onChange={set('version')} /></label>
        <label>Estado<select value={f.estado} onChange={set('estado')}>{Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Tipo de documento<select value={f.categoria} onChange={set('categoria')}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></label>
      </div>
      <div className="frm"><label>Vence el (si aplica)<input type="date" value={f.vence_at} onChange={set('vence_at')} /></label><label>Revisar cada (meses)<input type="number" min="1" max="60" placeholder="ej. 12" value={f.revision_meses} onChange={set('revision_meses')} /></label></div>
      {f.revision_meses !== '' && <label className="chk"><input type="checkbox" checked={f.revisado} onChange={e => setF({ ...f, revisado: e.target.checked })} /> Lo revisé hoy: reiniciar la próxima revisión{d.proxima_revision ? ` (actual: ${d.proxima_revision})` : ''}</label>}
      <label className="et">Etiquetas (separadas por coma)<input placeholder="ej. catastro, valledupar, 2026" value={f.etiquetas} onChange={set('etiquetas')} /></label>
      {vs.length > 0 && <><b>Versiones anteriores</b>{vs.map(v => <div className="lnk" key={v.id}><span>v{v.version} · reemplazada el {fecha(v.created_at)} · {fmt(v.tamano)}</span><button className="btn ghost" onClick={() => bajar(v)}>Descargar</button></div>)}</>}
      {msg && <p className="msg">{msg}</p>}
      <Aprobacion d={d} onChange={onChange} />
      <Comentarios tipo="d" id={d.id} />
      <div className="dact"><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></div>
    </div></div>
  )
}

const EST_P = { propuesta: 'Propuesta', contratado: 'Contratado', ejecucion: 'En ejecución', entregado: 'Entregado', suspendido: 'Suspendido', cerrado: 'Cerrado' }
const EST_EQ = { operativo: 'Operativo', mantenimiento: 'En mantenimiento', baja: 'De baja' }
const EV_EQ = { calibracion: 'Calibración', mantenimiento: 'Mantenimiento', reparacion: 'Reparación', incidente: 'Incidente', asignacion: 'Asignación' }
const EV = { no_conformidad: 'No conformidad', accidente: 'Accidente / incidente', capacitacion_programada: 'Capacitación programada', capacitacion_ejecutada: 'Capacitación ejecutada' }
const TIPOS_EQ = ['GNSS', 'Estación total', 'Dron', 'Nivel', 'Computador', 'Vehículo', 'Otro']
const semaforo = f => { if (!f) return ['', '—']; const d = Math.ceil((new Date(f) - new Date()) / 864e5); return [d < 0 ? 'rojo' : d <= 30 ? 'amar' : 'verde', d < 0 ? `Vencido hace ${-d} d` : `${d} días`] }

function Comentarios({ tipo, id }) {
  const [l, setL] = useState([]), [t, setT] = useState('')
  const cargar = useCallback(async () => { const { data } = await supabase.from('comentarios').select('*').eq('item_type', tipo).eq('item_id', id).order('created_at'); setL(data || []) }, [tipo, id])
  useEffect(() => { cargar() }, [cargar])
  const enviar = async () => { if (!t.trim() || !ACTOR) return; await supabase.from('comentarios').insert({ item_type: tipo, item_id: id, user_id: ACTOR.id, user_nombre: ACTOR.nombre || ACTOR.email, texto: t.trim() }); setT(''); cargar() }
  return (
    <div className="coms"><b>Comentarios</b>
      {l.map(c => <div key={c.id} className="com"><small>{c.user_nombre} · {new Date(c.created_at).toLocaleString('es-CO')}{(ACTOR?.rol === 'admin' || ACTOR?.id === c.user_id) && <button className="x2" title="Borrar" onClick={async () => { await supabase.from('comentarios').delete().eq('id', c.id); cargar() }}>×</button>}</small><p>{c.texto}</p></div>)}
      <div className="lnk"><input placeholder="Escribe un comentario…" value={t} onChange={e => setT(e.target.value)} onKeyDown={e => e.key === 'Enter' && enviar()} /><button className="btn" onClick={enviar}>Enviar</button></div>
    </div>
  )
}

function FichaProyecto({ p, admin, onClose, onChange, onAbrir }) {
  const [f, setF] = useState({ nombre: p.nombre, cliente: p.cliente || '', responsable: p.responsable || '', estado: p.estado, fecha_inicio: p.fecha_inicio || '', fecha_fin_prevista: p.fecha_fin_prevista || '', fecha_entrega_real: p.fecha_entrega_real || '', satisfaccion: p.satisfaccion ?? '', descripcion: p.descripcion || '' })
  const [fin, setFin] = useState({ valor: '', costo: '' }), [msg, setMsg] = useState('')
  useEffect(() => { if (admin) supabase.from('proyecto_finanzas').select('*').eq('proyecto_id', p.id).maybeSingle().then(({ data }) => data && setFin({ valor: data.valor ?? '', costo: data.costo ?? '' })) }, [p.id, admin])
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const acta = async () => { setMsg('Generando acta…'); try { const d = await generarActa(p, ACTOR); registrar('Generó acta de entrega', p.codigo); setMsg(''); onClose(); onAbrir(d.folder_id) } catch (e) { setMsg('No se pudo generar el acta: ' + (e.message || e)) } }
  const guardar = async () => {
    const d = { ...f }; ['fecha_inicio', 'fecha_fin_prevista', 'fecha_entrega_real'].forEach(k => { if (!d[k]) d[k] = null }); d.satisfaccion = d.satisfaccion === '' ? null : Number(d.satisfaccion)
    const { error } = await supabase.from('proyectos').update(d).eq('id', p.id); if (error) return setMsg(error.message)
    if (admin) await supabase.from('proyecto_finanzas').upsert({ proyecto_id: p.id, valor: fin.valor === '' ? null : Number(fin.valor), costo: fin.costo === '' ? null : Number(fin.costo) })
    registrar('Actualizó proyecto', `${p.codigo || ''} ${f.nombre}`); onChange(); onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{p.codigo} · {p.nombre}</h3>
      <div className="frm">
        <label>Nombre<input value={f.nombre} onChange={set('nombre')} /></label>
        <label>Cliente<input value={f.cliente} onChange={set('cliente')} /></label>
        <label>Responsable<input value={f.responsable} onChange={set('responsable')} /></label>
        <label>Estado<select value={f.estado} onChange={set('estado')}>{Object.entries(EST_P).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Inicio<input type="date" value={f.fecha_inicio} onChange={set('fecha_inicio')} /></label>
        <label>Entrega prevista<input type="date" value={f.fecha_fin_prevista} onChange={set('fecha_fin_prevista')} /></label>
        <label>Entrega real<input type="date" value={f.fecha_entrega_real} onChange={set('fecha_entrega_real')} /></label>
        <label>Satisfacción del cliente (0-100 %)<input type="number" min="0" max="100" value={f.satisfaccion} onChange={set('satisfaccion')} /></label>
        {admin && <label>Valor del contrato ($)<input type="number" value={fin.valor} onChange={e => setFin({ ...fin, valor: e.target.value })} /></label>}
        {admin && <label>Costo real ($)<input type="number" value={fin.costo} onChange={e => setFin({ ...fin, costo: e.target.value })} /></label>}
      </div>
      <label className="et">Descripción<input value={f.descripcion} onChange={set('descripcion')} /></label>
      {msg && <p className="msg">{msg}</p>}
      <EncuestasProyecto p={p} />
      <Comentarios tipo="p" id={p.id} />
      <div className="dact">{p.folder_id && <button className="btn ghost" onClick={() => { onClose(); onAbrir(p.folder_id) }}>Abrir carpeta</button>}{p.folder_id && <button className="btn ghost" onClick={acta}>Generar acta de entrega</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></div>
    </div></div>
  )
}

function Proyectos({ perfil, onAbrir }) {
  const [l, setL] = useState([]), [sel, setSel] = useState(null), [msg, setMsg] = useState('')
  const admin = perfil.rol === 'admin'
  const cargar = useCallback(async () => { const { data } = await supabase.from('proyectos').select('*').order('codigo', { ascending: false }); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  const raiz = async () => (await supabase.from('folders').select('id').eq('nombre', '04_PROYECTOS').is('parent_id', null).is('deleted_at', null).maybeSingle()).data
  const nuevo = async () => {
    const pr = await pedirProyecto(); if (!pr) return
    const { cliente, nombre } = pr
    const r = await raiz(); const { data: hs } = r ? await supabase.from('folders').select('nombre').eq('parent_id', r.id) : { data: [] }
    const { error } = await crearProyectoCompleto(r?.id || null, (hs || []).map(h => h.nombre), perfil, cliente, nombre)
    if (error) setMsg(error.message); cargar()
  }
  const sincronizar = async () => {
    const r = await raiz(); if (!r) return setMsg('No encontré la carpeta 04_PROYECTOS.')
    const { data: fs } = await supabase.from('folders').select('id,nombre').eq('parent_id', r.id).is('deleted_at', null)
    const nuevos = (fs || []).filter(f => /^\d{4}-\d{3}_/.test(f.nombre) && !l.some(x => x.folder_id === f.id))
    if (!nuevos.length) return setMsg('Todo está al día: no hay carpetas sin ficha.')
    await supabase.from('proyectos').insert(nuevos.map(f => { const [cod, cli, ...r2] = f.nombre.split('_'); return { folder_id: f.id, codigo: cod, cliente: (cli || '').replace(/-/g, ' '), nombre: r2.join(' ').replace(/-/g, ' ') || f.nombre, created_by: perfil.id } }))
    setMsg(`Se crearon ${nuevos.length} ficha(s).`); cargar()
  }
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Proyectos</h2><p className="muted">Tablero por estado. Haz clic en un proyecto para ver su ficha.</p></div>
        <div className="lnk"><button className="btn" onClick={nuevo}>+ Nuevo proyecto</button>{admin && <button className="btn ghost" onClick={sincronizar}>Sincronizar con carpetas</button>}</div></div>
      {msg && <p className="msg ok">{msg}</p>}
      <div className="kan">{Object.entries(EST_P).map(([k, t]) => <div key={k} className="col"><b>{t} <span className="muted">({l.filter(p => p.estado === k).length})</span></b>
        {l.filter(p => p.estado === k).map(p => <div key={p.id} className="pc" onClick={() => setSel(p)}><b>{p.codigo}</b> · {p.nombre}<small>{p.cliente}{p.responsable ? ' · ' + p.responsable : ''}</small>
          {p.fecha_fin_prevista && <small className={k === 'ejecucion' && p.fecha_fin_prevista < hoyStr() ? 'rojo' : ''}>Entrega: {fecha(p.fecha_fin_prevista)}</small>}</div>)}</div>)}</div>
      {sel && <FichaProyecto p={sel} admin={admin} onClose={() => setSel(null)} onChange={cargar} onAbrir={onAbrir} />}
    </div>
  )
}

function FichaEquipo({ e, admin, onClose, onChange }) {
  const vacio = { codigo: '', nombre: '', tipo: 'GNSS', marca: '', modelo: '', serial: '', responsable: '', estado: 'operativo', fecha_adquisicion: '', proxima_calibracion: '', proximo_mantenimiento: '', vence_seguro: '', notas: '' }
  const [f, setF] = useState({ ...vacio, ...Object.fromEntries(Object.entries(e).filter(([k, v]) => k in vacio && v != null)) })
  const [ev, setEv] = useState([]), [msg, setMsg] = useState('')
  const [nv, setNv] = useState({ tipo: 'calibracion', fecha: hoyStr(), detalle: '', proxima: '' })
  const cargarEv = useCallback(async () => { if (e.id) { const { data } = await supabase.from('equipo_eventos').select('*').eq('equipo_id', e.id).order('fecha', { ascending: false }); setEv(data || []) } }, [e.id])
  useEffect(() => { cargarEv() }, [cargarEv])
  const set = k => x => setF({ ...f, [k]: x.target.value })
  const limpiar = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]))
  const guardar = async () => {
    if (!f.nombre.trim()) return setMsg('El nombre es obligatorio.')
    const { error } = e.id ? await supabase.from('equipos').update(limpiar(f)).eq('id', e.id) : await supabase.from('equipos').insert(limpiar(f))
    if (error) return setMsg(error.message); registrar(e.id ? 'Actualizó equipo' : 'Creó equipo', f.nombre); onChange(); onClose()
  }
  const agregar = async () => {
    if (!nv.detalle.trim()) return setMsg('Escribe el detalle del evento.')
    await supabase.from('equipo_eventos').insert({ equipo_id: e.id, tipo: nv.tipo, fecha: nv.fecha, detalle: nv.detalle.trim(), created_by: ACTOR.id })
    if (nv.tipo === 'calibracion') { await supabase.from('equipos').update({ ultima_calibracion: nv.fecha, proxima_calibracion: nv.proxima || null }).eq('id', e.id); setF({ ...f, proxima_calibracion: nv.proxima }) }
    if (nv.tipo === 'mantenimiento') { await supabase.from('equipos').update({ ultimo_mantenimiento: nv.fecha, proximo_mantenimiento: nv.proxima || null }).eq('id', e.id); setF({ ...f, proximo_mantenimiento: nv.proxima }) }
    setNv({ ...nv, detalle: '', proxima: '' }); registrar('Registró en hoja de vida', `${f.nombre}: ${EV_EQ[nv.tipo]}`); setMsg(''); cargarEv(); onChange()
  }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={x => x.stopPropagation()}>
      <h3>{e.id ? `Hoja de vida: ${e.nombre}` : 'Nuevo equipo'}</h3>
      <fieldset disabled={!admin} className="fs"><div className="frm">
        <label>Código interno<input placeholder="ej. GNSS-001" value={f.codigo} onChange={set('codigo')} /></label>
        <label>Nombre<input value={f.nombre} onChange={set('nombre')} /></label>
        <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{TIPOS_EQ.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Estado<select value={f.estado} onChange={set('estado')}>{Object.entries(EST_EQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Marca<input value={f.marca} onChange={set('marca')} /></label>
        <label>Modelo<input value={f.modelo} onChange={set('modelo')} /></label>
        <label>Serial<input value={f.serial} onChange={set('serial')} /></label>
        <label>Responsable<input value={f.responsable} onChange={set('responsable')} /></label>
        <label>Fecha de adquisición<input type="date" value={f.fecha_adquisicion} onChange={set('fecha_adquisicion')} /></label>
        <label>Próxima calibración<input type="date" value={f.proxima_calibracion} onChange={set('proxima_calibracion')} /></label>
        <label>Próximo mantenimiento<input type="date" value={f.proximo_mantenimiento} onChange={set('proximo_mantenimiento')} /></label>
        <label>Vence seguro / licencia<input type="date" value={f.vence_seguro} onChange={set('vence_seguro')} /></label>
      </div><label className="et">Notas<input value={f.notas} onChange={set('notas')} /></label></fieldset>
      {e.id && <><b>Hoja de vida</b>
        {admin && <div className="frm"><label>Evento<select value={nv.tipo} onChange={x => setNv({ ...nv, tipo: x.target.value })}>{Object.entries(EV_EQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Fecha<input type="date" value={nv.fecha} onChange={x => setNv({ ...nv, fecha: x.target.value })} /></label>
          <label>Detalle<input value={nv.detalle} onChange={x => setNv({ ...nv, detalle: x.target.value })} /></label>
          <label>Próxima fecha (si aplica)<input type="date" value={nv.proxima} onChange={x => setNv({ ...nv, proxima: x.target.value })} /></label></div>}
        {admin && <button className="btn ghost" onClick={agregar}>Agregar a la hoja de vida</button>}
        {ev.map(v => <div key={v.id} className="com"><small>{fecha(v.fecha)} · {EV_EQ[v.tipo]}</small><p>{v.detalle}</p></div>)}</>}
      {msg && <p className="msg">{msg}</p>}
      <div className="dact"><button className="btn ghost" onClick={onClose}>{admin ? 'Cancelar' : 'Cerrar'}</button>{admin && <button className="btn" onClick={guardar}>Guardar</button>}</div>
    </div></div>
  )
}

function Equipos({ perfil }) {
  const [l, setL] = useState([]), [sel, setSel] = useState(null), admin = perfil.rol === 'admin'
  const cargar = useCallback(async () => { const { data } = await supabase.from('equipos').select('*').order('codigo'); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  const cel = f => { const [c, t] = semaforo(f); return <td><span className={'sem ' + c}>{t}</span></td> }
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Equipos</h2><p className="muted">GNSS, estaciones totales, drones y demás activos, con sus vencimientos de calibración, mantenimiento y seguro.</p></div>
        {admin && <button className="btn" onClick={() => setSel({})}>+ Nuevo equipo</button>}</div>
      {!l.length ? <Vacio ic="gps" t="Aún no hay equipos registrados" d="Registra tus equipos para controlar calibraciones, seguros y reservas." /> : <div className="tabla-w"><table><thead><tr><th>Código</th><th>Equipo</th><th>Tipo</th><th>Responsable</th><th>Estado</th><th>Calibración</th><th>Mantenimiento</th><th>Seguro / licencia</th></tr></thead>
        <tbody>{l.map(e => <tr key={e.id} className="clic" onClick={() => setSel(e)}><td>{e.codigo}</td><td>{e.nombre}<small>{[e.marca, e.modelo].filter(Boolean).join(' ')}</small></td><td>{e.tipo}</td><td>{e.responsable}</td><td>{EST_EQ[e.estado]}</td>{cel(e.proxima_calibracion)}{cel(e.proximo_mantenimiento)}{cel(e.vence_seguro)}</tr>)}</tbody></table></div>}
      <Reservas perfil={perfil} equipos={l} />
      {sel && <FichaEquipo e={sel} admin={admin} onClose={() => setSel(null)} onChange={cargar} />}
    </div>
  )
}

function Indicadores({ perfil }) {
  const admin = perfil.rol === 'admin'
  const [P, setP] = useState([]), [E, setE] = useState([]), [FN, setFN] = useState([])
  const [form, setForm] = useState({ tipo: 'no_conformidad', fecha: hoyStr(), detalle: '' })
  const cargar = useCallback(async () => {
    const { data: p } = await supabase.from('proyectos').select('*'); setP(p || [])
    const { data: e } = await supabase.from('eventos_sgi').select('*').order('fecha', { ascending: false }); setE(e || [])
    if (admin) { const { data: f } = await supabase.from('proyecto_finanzas').select('*'); setFN(f || []) }
  }, [admin])
  useEffect(() => { cargar() }, [cargar])
  const reg = async () => { if (!form.detalle.trim()) return; await supabase.from('eventos_sgi').insert({ ...form, created_by: perfil.id }); registrar('Registró evento', EV[form.tipo]); setForm({ ...form, detalle: '' }); cargar() }
  const man = new Date(Date.now() + 864e5), hace = n => new Date(Date.now() - n * 864e5)
  const entre = (t, a, b) => E.filter(e => e.tipo === t && new Date(e.fecha) >= a && new Date(e.fecha) < b).length
  const ent = P.filter(p => p.fecha_entrega_real && p.fecha_fin_prevista), aT = ent.filter(p => p.fecha_entrega_real <= p.fecha_fin_prevista).length
  const sat = P.filter(p => p.satisfaccion != null), satP = sat.length ? sat.reduce((a, p) => a + p.satisfaccion, 0) / sat.length : null
  const nc1 = entre('no_conformidad', hace(90), man), nc0 = entre('no_conformidad', hace(180), hace(90))
  const anio = new Date(new Date().getFullYear(), 0, 1), prog = entre('capacitacion_programada', anio, man), ejec = entre('capacitacion_ejecutada', anio, man)
  const acc = entre('accidente', new Date(new Date().getFullYear(), new Date().getMonth(), 1), man)
  const rent = FN.filter(f => f.valor > 0 && f.costo != null).map(f => ((f.valor - f.costo) / f.valor) * 100), rentP = rent.length ? rent.reduce((a, b) => a + b, 0) / rent.length : null
  const cards = [
    { t: 'Cumplimiento de entregas', v: ent.length ? ((aT / ent.length) * 100).toFixed(0) + ' %' : '—', m: 'Meta ≥ 95 %', ok: ent.length ? aT / ent.length >= 0.95 : null, n: `${aT} de ${ent.length} entregados a tiempo` },
    { t: 'Satisfacción del cliente', v: satP != null ? satP.toFixed(0) + ' %' : '—', m: 'Meta ≥ 90 %', ok: satP != null ? satP >= 90 : null, n: `${sat.length} proyecto(s) calificados` },
    { t: 'No conformidades (90 días)', v: nc1, m: 'Tendencia a la baja', ok: nc1 <= nc0, n: `Trimestre anterior: ${nc0}` },
    { t: 'Plan de capacitación (año)', v: prog ? Math.min(100, (ejec / prog) * 100).toFixed(0) + ' %' : '—', m: 'Meta 100 %', ok: prog ? ejec >= prog : null, n: `${ejec} de ${prog} ejecutadas` },
    { t: 'Accidentalidad (mes)', v: acc, m: 'Meta 0', ok: acc === 0, n: 'Accidentes e incidentes reportados' },
    { t: 'Rentabilidad por proyecto', v: !admin ? 'Solo administradores' : rentP != null ? rentP.toFixed(0) + ' %' : '—', m: 'Meta definida por la gerencia', ok: null, n: admin ? `${rent.length} proyecto(s) con valor y costo` : '' }
  ]
  return (
    <div className="panel solo"><h2>Indicadores</h2><p className="muted">Calculados automáticamente con las fichas de proyecto y los eventos registrados (manual, numeral 12).</p>
      <div className="inds">{cards.map(c => <div key={c.t} className={'ind ' + (c.ok === null ? 'na' : c.ok ? 'ok' : 'mal')}><small>{c.t}</small><b>{c.v}</b><span>{c.m}</span><small>{c.n}</small></div>)}</div>
      <h3 className="gt">Registrar un evento</h3>
      <div className="frm"><label>Tipo<select value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>{Object.entries(EV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Fecha<input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} /></label>
        <label className="et2">Detalle<input value={form.detalle} onChange={e => setForm({ ...form, detalle: e.target.value })} /></label></div>
      <button className="btn" onClick={reg}>Registrar</button>
      {admin && E.length > 0 && <><h3 className="gt">Últimos eventos</h3><div className="tabla-w"><table><tbody>{E.slice(0, 15).map(e => <tr key={e.id}><td>{fecha(e.fecha)}</td><td>{EV[e.tipo]}</td><td>{e.detalle}</td><td><button className="x2" title="Borrar" onClick={async () => { await supabase.from('eventos_sgi').delete().eq('id', e.id); cargar() }}>×</button></td></tr>)}</tbody></table></div></>}
    </div>
  )
}

function Destacados({ onAbrir }) {
  const [fs, setFs] = useState([]), [ds, setDs] = useState([]), [prev, setPrev] = useState(null)
  useEffect(() => {
    (async () => {
      const { data: fv } = await supabase.from('favoritos').select('*')
      const fi = (fv || []).filter(x => x.item_type === 'f').map(x => x.item_id), di = (fv || []).filter(x => x.item_type === 'd').map(x => x.item_id)
      setFs(fi.length ? (await supabase.from('folders').select('*').in('id', fi).is('deleted_at', null)).data || [] : [])
      setDs(di.length ? (await supabase.from('documents').select('*').in('id', di).is('deleted_at', null)).data || [] : [])
    })()
  }, [])
  return (
    <div className="panel solo"><h2>Destacados</h2><p className="muted">Tus carpetas y archivos favoritos. Para destacar algo, clic derecho → Destacar.</p>
      {!fs.length && !ds.length ? <Vacio ic="star" t="Aún no has destacado nada" d="Marca con la estrella tus archivos y carpetas clave para tenerlos a la mano." /> : <div className="grid">
        {fs.map(f => <div key={f.id} className="it" onClick={() => onAbrir(f.id)}><div className="ic"><FolderIcon c={f.color} /></div><div className="nm">{f.nombre}</div></div>)}
        {ds.map(d => <div key={d.id} className="it" onClick={() => setPrev(d)}><div className="ic"><FileIcon n={d.nombre} /></div><div className="nm">{d.nombre}</div></div>)}</div>}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
    </div>
  )
}

function Aprobacion({ d, onChange }) {
  const us = useUsuarios()
  const [l, setL] = useState([]), [rev, setRev] = useState(''), [apr, setApr] = useState(''), [msg, setMsg] = useState('')
  const cargar = useCallback(async () => { const { data } = await supabase.from('aprobaciones').select('*').eq('document_id', d.id).order('ronda').order('orden'); setL(data || []) }, [d.id])
  useEffect(() => { cargar() }, [cargar])
  const solicitar = async () => {
    if (!apr) return setMsg('Elige quién aprueba.')
    const ronda = Math.max(0, ...l.map(x => x.ronda)) + 1
    const filas = [...(rev ? [{ rol: 'revision', orden: 1, user_id: rev }] : []), { rol: 'aprobacion', orden: 2, user_id: apr }].map(x => ({ ...x, document_id: d.id, ronda, version: d.version, solicitado_por: ACTOR.id }))
    const { error } = await supabase.from('aprobaciones').insert(filas); if (error) return setMsg(error.message)
    await supabase.from('documents').update({ estado: 'revision' }).eq('id', d.id)
    registrar('Solicitó revisión/aprobación', d.nombre); setMsg(''); setRev(''); setApr(''); cargar(); onChange()
  }
  const sel = (v, set, ph) => <select value={v} onChange={e => set(e.target.value)}><option value="">{ph}</option>{us.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select>
  return (
    <div className="coms"><b>Revisión y aprobación</b>
      {l.map(a => <div key={a.id} className="apr"><b>Ronda {a.ronda} · {a.rol === 'revision' ? 'Revisa' : 'Aprueba'}:</b> {nom(us, a.user_id)} — <span className={'est ' + (a.estado === 'aprobado' ? '' : a.estado === 'pendiente' ? 'revision' : 'borrador')}>{ESTA[a.estado]}</span>{a.comentario && <small>“{a.comentario}”</small>}</div>)}
      {!l.some(x => x.estado === 'pendiente') && <div className="frm">{sel(rev, setRev, 'Revisa (opcional)')}{sel(apr, setApr, 'Aprueba (obligatorio)')}<button className="btn ghost" onClick={solicitar}>Solicitar aprobación</button></div>}
      {msg && <p className="msg">{msg}</p>}
    </div>
  )
}

function MisAprobaciones({ perfil }) {
  const us = useUsuarios()
  const [l, setL] = useState([]), [prev, setPrev] = useState(null), [msg, setMsg] = useState('')
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('aprobaciones').select('*, documents(id,nombre,path,version,estado)').or(`user_id.eq.${perfil.id},solicitado_por.eq.${perfil.id}`).order('created_at', { ascending: false }).limit(100); setL(data || [])
  }, [perfil.id])
  useEffect(() => { cargar() }, [cargar])
  const resolver = async (a, estado) => {
    const ap = estado === 'aprobado'
    const c = await dlg.pedir({ titulo: ap ? 'Aprobar documento' : 'Rechazar documento', mensaje: a.documents?.nombre, etiqueta: ap ? 'Comentario (opcional)' : 'Motivo del rechazo', requerido: !ap, mensajeError: 'Escribe el motivo del rechazo.', confirmarTexto: ap ? 'Aprobar' : 'Rechazar', peligro: !ap, icono: ap ? 'okc' : 'shield' }); if (c === null) return
    if (estado === 'rechazado' && !c.trim()) return setMsg('Escribe el motivo del rechazo.')
    const { error } = await supabase.rpc('resolver_aprobacion', { p_id: a.id, p_estado: estado, p_comentario: c.trim() || null }); if (error) return setMsg(error.message)
    registrar(estado === 'aprobado' ? 'Aprobó' : 'Rechazó', a.documents?.nombre); setMsg(''); cargar()
  }
  const mias = l.filter(a => a.user_id === perfil.id && a.estado === 'pendiente'), enviadas = l.filter(a => a.solicitado_por === perfil.id)
  return (
    <div className="panel solo"><h2>Mis aprobaciones</h2><p className="muted">Documentos que te piden revisar o aprobar, y el estado de los que tú solicitaste.</p>
      {msg && <p className="msg">{msg}</p>}
      <h3 className="gt">Pendientes para mí ({mias.length})</h3>
      {!mias.length ? <Vacio ic="okc" t="Estás al día" d="No tienes aprobaciones pendientes." /> : mias.map(a => <div key={a.id} className="lnk"><span><b>{a.documents?.nombre}</b> · {a.rol === 'revision' ? 'Revisar' : 'Aprobar'} v{a.version}</span>
        <button className="btn ghost" onClick={() => setPrev(a.documents)}>Ver documento</button><button className="btn" onClick={() => resolver(a, 'aprobado')}>Aprobar</button><button className="chip no" onClick={() => resolver(a, 'rechazado')}>Rechazar</button></div>)}
      <h3 className="gt">Solicitudes que envié</h3>
      {!enviadas.length ? <Vacio ic="okc" t="Aún no has solicitado aprobaciones" /> : <table><tbody>{enviadas.map(a => <tr key={a.id}><td>{a.documents?.nombre}</td><td>{a.rol === 'revision' ? 'Revisión' : 'Aprobación'}: {nom(us, a.user_id)}</td><td>{ESTA[a.estado]}</td><td>{a.comentario}</td></tr>)}</tbody></table>}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
    </div>
  )
}

function FichaTarea({ t, ps, us, perfil, onClose, onChange }) {
  const [f, setF] = useState({ titulo: t.titulo || '', descripcion: t.descripcion || '', proyecto_id: t.proyecto_id || '', responsable: t.responsable || perfil.id, fecha_inicio: t.fecha_inicio || '', fecha_fin: t.fecha_fin || '', estado: t.estado || 'pendiente', prioridad: t.prioridad || 'media' })
  const [msg, setMsg] = useState(''), set = k => e => setF({ ...f, [k]: e.target.value })
  const guardar = async () => {
    if (!f.titulo.trim()) return setMsg('Escribe el nombre de la tarea.')
    if (f.fecha_inicio && f.fecha_fin && f.fecha_fin < f.fecha_inicio) return setMsg('La fecha final no puede ser anterior a la inicial.')
    const { error } = t.id ? await supabase.from('tareas').update(vacioNull(f)).eq('id', t.id) : await supabase.from('tareas').insert({ ...vacioNull(f), created_by: perfil.id })
    if (error) return setMsg(error.message); registrar(t.id ? 'Editó tarea' : 'Creó tarea', f.titulo); onChange(); onClose()
  }
  const borrar = async () => { if (!(await dlg.confirmar({ titulo: 'Eliminar tarea', mensaje: '¿Eliminar esta tarea? No se puede deshacer.', confirmarTexto: 'Eliminar', peligro: true, icono: 'trash' }))) return; const { error } = await supabase.from('tareas').delete().eq('id', t.id); if (error) return setMsg(error.message); onChange(); onClose() }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{t.id ? 'Editar tarea' : 'Nueva tarea'}</h3>
      <div className="frm">
        <label className="et2">Tarea<input value={f.titulo} onChange={set('titulo')} /></label>
        <label>Proyecto<select value={f.proyecto_id} onChange={set('proyecto_id')}><option value="">General (sin proyecto)</option>{ps.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}</select></label>
        <label>Responsable<select value={f.responsable} onChange={set('responsable')}>{us.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select></label>
        <label>Inicio<input type="date" value={f.fecha_inicio} onChange={set('fecha_inicio')} /></label>
        <label>Fin<input type="date" value={f.fecha_fin} onChange={set('fecha_fin')} /></label>
        <label>Estado<select value={f.estado} onChange={set('estado')}>{Object.entries(EST_T).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Prioridad<select value={f.prioridad} onChange={set('prioridad')}><option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option></select></label>
      </div>
      <label className="et">Descripción<input value={f.descripcion} onChange={set('descripcion')} /></label>
      {msg && <p className="msg">{msg}</p>}
      <div className="dact">{t.id && <button className="chip no" onClick={borrar}>Eliminar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></div>
    </div></div>
  )
}

function Tareas({ perfil }) {
  const us = useUsuarios()
  const [l, setL] = useState([]), [ps, setPs] = useState([]), [sel, setSel] = useState(null), [modo, setModo] = useState('lista')
  const [fp, setFp] = useState(''), [fr, setFr] = useState(''), [fe, setFe] = useState('')
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('tareas').select('*').order('fecha_fin', { ascending: true, nullsFirst: false }); setL(data || [])
    const { data: p } = await supabase.from('proyectos').select('id,codigo,nombre').order('codigo'); setPs(p || [])
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const v = l.filter(t => (!fp || (fp === '-' ? !t.proyecto_id : t.proyecto_id === fp)) && (!fr || t.responsable === (fr === 'yo' ? perfil.id : fr)) && (!fe || t.estado === fe))
  const pn = id => { const p = ps.find(x => x.id === id); return p ? `${p.codigo || ''} ${p.nombre}` : 'General' }
  const atras = t => t.estado !== 'hecha' && t.fecha_fin && t.fecha_fin < hoyStr()
  const cambiar = async (t, estado) => { await supabase.from('tareas').update({ estado }).eq('id', t.id); registrar('Cambió tarea', `${t.titulo} → ${EST_T[estado]}`); cargar() }
  const gantt = () => {
    const t = v.filter(x => x.fecha_inicio && x.fecha_fin); if (!t.length) return <div className="vacio">Las tareas que tengan fecha de inicio y fin aparecen aquí</div>
    const a = Math.min(...t.map(x => +new Date(x.fecha_inicio))), b = Math.max(...t.map(x => +new Date(x.fecha_fin))) + 864e5, span = b - a, hoy = ((Date.now() - a) / span) * 100
    return <div className="gantt">{t.map(x => <div key={x.id} className="gr"><span className="gn" title={x.titulo}>{x.titulo}</span>
      <div className="gt2" onClick={() => setSel(x)}><i className={'gb ' + x.estado} title={`${x.fecha_inicio} → ${x.fecha_fin}`} style={{ left: ((+new Date(x.fecha_inicio) - a) / span) * 100 + '%', width: Math.max(1.5, ((+new Date(x.fecha_fin) + 864e5 - +new Date(x.fecha_inicio)) / span) * 100) + '%' }} />{hoy >= 0 && hoy <= 100 && <u className="hoy" style={{ left: hoy + '%' }} />}</div></div>)}
      <div className="gx"><small>{fecha(a)}</small><small>Línea roja: hoy</small><small>{fecha(b - 864e5)}</small></div></div>
  }
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Tareas y cronograma</h2><p className="muted">Quién hace qué y para cuándo.</p></div><button className="btn" onClick={() => setSel({})}>+ Nueva tarea</button></div>
      <div className="bar2">
        <select value={fp} onChange={e => setFp(e.target.value)}><option value="">Todos los proyectos</option><option value="-">General</option>{ps.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}</select>
        <select value={fr} onChange={e => setFr(e.target.value)}><option value="">Todas las personas</option><option value="yo">Solo mis tareas</option>{us.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select>
        <select value={fe} onChange={e => setFe(e.target.value)}><option value="">Todos los estados</option>{Object.entries(EST_T).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>
        <div className="seg"><button className={modo === 'lista' ? 'on' : ''} onClick={() => setModo('lista')}>Lista</button><button className={modo === 'gantt' ? 'on' : ''} onClick={() => setModo('gantt')}>Cronograma</button></div>
      </div>
      {modo === 'gantt' ? gantt() : !v.length ? <Vacio ic="list" t="No hay tareas con estos filtros" d="Cambia los filtros o crea una tarea nueva." /> : <div className="tabla-w"><table><thead><tr><th>Tarea</th><th>Proyecto</th><th>Responsable</th><th>Inicio</th><th>Fin</th><th>Prioridad</th><th>Estado</th></tr></thead>
        <tbody>{v.map(t => <tr key={t.id}><td className={'clic' + (atras(t) ? ' rojo' : '')} onClick={() => setSel(t)}>{t.titulo}{atras(t) && ''}</td><td>{pn(t.proyecto_id)}</td><td>{nom(us, t.responsable)}</td><td>{t.fecha_inicio ? fecha(t.fecha_inicio) : '—'}</td><td>{t.fecha_fin ? fecha(t.fecha_fin) : '—'}</td><td>{t.prioridad}</td>
          <td><select value={t.estado} onChange={e => cambiar(t, e.target.value)}>{Object.entries(EST_T).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></td></tr>)}</tbody></table></div>}
      {sel && <FichaTarea t={sel} ps={ps} us={us} perfil={perfil} onClose={() => setSel(null)} onChange={cargar} />}
    </div>
  )
}

function Reservas({ perfil, equipos }) {
  const us = useUsuarios()
  const [l, setL] = useState([]), [ps, setPs] = useState([]), [msg, setMsg] = useState('')
  const [f, setF] = useState({ equipo_id: '', proyecto_id: '', desde: hoyStr(), hasta: hoyStr(), nota: '' })
  const cargar = useCallback(async () => { const { data } = await supabase.from('reservas').select('*').gte('hasta', hoyStr()).order('desde'); setL(data || []) }, [])
  useEffect(() => { cargar(); supabase.from('proyectos').select('id,codigo,nombre').neq('estado', 'cerrado').then(({ data }) => setPs(data || [])) }, [cargar])
  const en = id => equipos.find(e => e.id === id)?.nombre || '—'
  const reservar = async () => {
    if (!f.equipo_id) return setMsg('Elige el equipo.'); if (f.hasta < f.desde) return setMsg('La fecha final no puede ser anterior a la inicial.')
    const { error } = await supabase.from('reservas').insert({ ...vacioNull(f), user_id: perfil.id })
    if (error) return setMsg(/exclu|overlap|conflict/i.test(error.message) ? 'Ese equipo ya está reservado en esas fechas. Mira la lista y elige otras.' : error.message)
    registrar('Reservó equipo', `${en(f.equipo_id)} · ${f.desde} a ${f.hasta}`); setMsg(''); setF({ ...f, nota: '' }); cargar()
  }
  const set = k => e => setF({ ...f, [k]: e.target.value })
  return (
    <div><h3 className="gt">Reservas de equipos</h3>
      <div className="frm">
        <label>Equipo<select value={f.equipo_id} onChange={set('equipo_id')}><option value="">Elige…</option>{equipos.filter(e => e.estado === 'operativo').map(e => <option key={e.id} value={e.id}>{e.codigo} · {e.nombre}</option>)}</select></label>
        <label>Proyecto (opcional)<select value={f.proyecto_id} onChange={set('proyecto_id')}><option value="">—</option>{ps.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}</select></label>
        <label>Desde<input type="date" value={f.desde} onChange={set('desde')} /></label><label>Hasta<input type="date" value={f.hasta} onChange={set('hasta')} /></label>
        <label className="et2">Nota<input value={f.nota} onChange={set('nota')} placeholder="ej. Comisión de campo Valledupar" /></label>
      </div>
      <button className="btn" onClick={reservar}>Reservar</button>{msg && <p className="msg">{msg}</p>}
      {l.length > 0 && <div className="tabla-w"><table><thead><tr><th>Equipo</th><th>Quién</th><th>Desde</th><th>Hasta</th><th>Nota</th><th /></tr></thead>
        <tbody>{l.map(r => <tr key={r.id}><td>{en(r.equipo_id)}</td><td>{nom(us, r.user_id)}</td><td>{fecha(r.desde)}</td><td>{fecha(r.hasta)}</td><td>{r.nota}</td>
          <td>{(perfil.rol === 'admin' || r.user_id === perfil.id) && <button className="x2" title="Cancelar reserva" onClick={async () => { await supabase.from('reservas').delete().eq('id', r.id); cargar() }}>×</button>}</td></tr>)}</tbody></table></div>}
    </div>
  )
}

function FichaOpor({ o, us, perfil, onClose, onChange }) {
  const [f, setF] = useState({ entidad: o.entidad || '', objeto: o.objeto || '', proceso: o.proceso || '', enlace: o.enlace || '', modalidad: o.modalidad || '', valor: o.valor ?? '', fecha_cierre: o.fecha_cierre || '', responsable: o.responsable || '', estado: o.estado || 'identificada', notas: o.notas || '' })
  const [msg, setMsg] = useState(''), set = k => e => setF({ ...f, [k]: e.target.value })
  const crearProy = async () => {
    if (!(await dlg.confirmar({ titulo: 'Crear proyecto', mensaje: '¿Crear el proyecto con su carpeta y estructura estándar?', confirmarTexto: 'Crear proyecto', icono: 'briefcase' }))) return
    const { data: raiz } = await supabase.from('folders').select('id').eq('nombre', '04_PROYECTOS').is('parent_id', null).is('deleted_at', null).maybeSingle()
    const { data: hs } = raiz ? await supabase.from('folders').select('nombre').eq('parent_id', raiz.id) : { data: [] }
    const { proyecto, error } = await crearProyectoCompleto(raiz?.id || null, (hs || []).map(h => h.nombre), perfil, f.entidad || 'Cliente', (f.objeto || '').slice(0, 40))
    if (error) return setMsg(error.message)
    if (perfil.rol === 'admin' && f.valor !== '' && proyecto) await supabase.from('proyecto_finanzas').upsert({ proyecto_id: proyecto.id, valor: Number(f.valor) })
    await supabase.from('oportunidades').update({ proyecto_id: proyecto?.id || null }).eq('id', o.id)
    registrar('Creó proyecto desde oportunidad', f.objeto.slice(0, 60)); onChange(); onClose()
  }
  const guardar = async () => {
    if (!f.objeto.trim()) return setMsg('Escribe el objeto del proceso.')
    const d = vacioNull(f); if (d.enlace && !/^https?:\/\//i.test(d.enlace)) d.enlace = 'https://' + d.enlace
    const { error } = o.id ? await supabase.from('oportunidades').update(d).eq('id', o.id) : await supabase.from('oportunidades').insert({ ...d, created_by: perfil.id })
    if (error) return setMsg(error.message); registrar(o.id ? 'Actualizó oportunidad' : 'Creó oportunidad', f.objeto.slice(0, 80)); onChange(); onClose()
  }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{o.id ? 'Oportunidad' : 'Nueva oportunidad'}</h3>
      <div className="frm">
        <label>Entidad / cliente<input value={f.entidad} onChange={set('entidad')} /></label><label>N.º de proceso<input value={f.proceso} onChange={set('proceso')} /></label>
        <label className="et2">Objeto<input value={f.objeto} onChange={set('objeto')} /></label>
        <label>Enlace (SECOP II u otro)<input value={f.enlace} onChange={set('enlace')} /></label>
        <label>Modalidad<select value={f.modalidad} onChange={set('modalidad')}><option value="">—</option>{MODALIDADES.map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Valor estimado ($)<input type="number" value={f.valor} onChange={set('valor')} /></label><label>Fecha de cierre<input type="date" value={f.fecha_cierre} onChange={set('fecha_cierre')} /></label>
        <label>Responsable<select value={f.responsable} onChange={set('responsable')}><option value="">—</option>{us.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select></label>
        <label>Estado<select value={f.estado} onChange={set('estado')}>{Object.entries(EST_O).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="et">Notas<input value={f.notas} onChange={set('notas')} /></label>
      {msg && <p className="msg">{msg}</p>}
      <div className="dact">{o.id && f.estado === 'adjudicada' && !o.proyecto_id && <button className="btn ghost" onClick={crearProy}>Crear proyecto</button>}{o.enlace && <a className="btn ghost" href={o.enlace} target="_blank" rel="noopener noreferrer">Abrir proceso</a>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></div>
    </div></div>
  )
}

function Oportunidades({ perfil }) {
  const us = useUsuarios()
  const [l, setL] = useState([]), [sel, setSel] = useState(null)
  const cargar = useCallback(async () => { const { data } = await supabase.from('oportunidades').select('*').order('fecha_cierre', { nullsFirst: false }); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  const abiertas = l.filter(o => ['identificada', 'evaluando', 'preparando'].includes(o.estado))
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Oportunidades</h2><p className="muted">Procesos que están siguiendo: {abiertas.length} abiertos · {plata(abiertas.reduce((a, o) => a + (Number(o.valor) || 0), 0))} en juego.</p></div><button className="btn" onClick={() => setSel({})}>+ Nueva oportunidad</button></div>
      <div className="kan">{Object.entries(EST_O).map(([k, t]) => <div key={k} className="col"><b>{t} <span className="muted">({l.filter(o => o.estado === k).length})</span></b>
        {l.filter(o => o.estado === k).map(o => { const [c, tx] = semaforo(o.fecha_cierre); return <div key={o.id} className="pc" onClick={() => setSel(o)}><b>{o.entidad || 'Sin entidad'}</b><small>{o.objeto}</small><small>{plata(o.valor)}</small>
          {o.fecha_cierre && ['identificada', 'evaluando', 'preparando'].includes(k) && <small><span className={'sem ' + c}>Cierra: {fecha(o.fecha_cierre)} · {tx}</span></small>}{o.responsable && <small>{nom(us, o.responsable)}</small>}</div> })}</div>)}</div>
      {sel && <FichaOpor o={sel} us={us} perfil={perfil} onClose={() => setSel(null)} onChange={cargar} />}
    </div>
  )
}

function FichaHab({ h, onClose, onChange }) {
  const [f, setF] = useState({ nombre: h.nombre || '', categoria: h.categoria || 'Jurídico', fecha_expedicion: h.fecha_expedicion || '', fecha_vence: h.fecha_vence || '', observaciones: h.observaciones || '' })
  const [doc, setDoc] = useState(null), [q, setQ] = useState(''), [res, setRes] = useState([]), [msg, setMsg] = useState('')
  useEffect(() => { if (h.document_id) supabase.from('documents').select('id,nombre').eq('id', h.document_id).maybeSingle().then(({ data }) => setDoc(data)) }, [h.document_id])
  const buscar = async v => { setQ(v); if (v.trim().length < 2) return setRes([]); const { data } = await supabase.from('documents').select('id,nombre').is('deleted_at', null).ilike('nombre', `%${v.trim().replace(/[%,]/g, '')}%`).limit(6); setRes(data || []) }
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const guardar = async () => {
    if (!f.nombre.trim()) return setMsg('Escribe el nombre del documento.')
    const d = { ...vacioNull(f), document_id: doc?.id || null }
    const { error } = h.id ? await supabase.from('habilitantes').update(d).eq('id', h.id) : await supabase.from('habilitantes').insert(d)
    if (error) return setMsg(error.message); registrar('Actualizó habilitante', f.nombre); onChange(); onClose()
  }
  const borrar = async () => { if (!(await dlg.confirmar({ titulo: 'Quitar documento', mensaje: '¿Quitar este documento de la lista?', confirmarTexto: 'Quitar', peligro: true, icono: 'trash' }))) return; await supabase.from('habilitantes').delete().eq('id', h.id); onChange(); onClose() }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{h.id ? 'Documento habilitante' : 'Nuevo documento habilitante'}</h3>
      <div className="frm"><label className="et2">Nombre<input value={f.nombre} onChange={set('nombre')} /></label>
        <label>Categoría<select value={f.categoria} onChange={set('categoria')}>{CAT_H.map(c => <option key={c}>{c}</option>)}</select></label><label>Fecha de expedición<input type="date" value={f.fecha_expedicion} onChange={set('fecha_expedicion')} /></label>
        <label>Vence<input type="date" value={f.fecha_vence} onChange={set('fecha_vence')} /></label></div>
      <label className="et">Observaciones<input value={f.observaciones} onChange={set('observaciones')} /></label>
      <label className="et">Archivo vigente: {doc ? <b>{doc.nombre} <button className="x2" onClick={() => setDoc(null)}>× quitar</button></b> : 'ninguno'}<input placeholder="Busca el archivo por nombre…" value={q} onChange={e => buscar(e.target.value)} /></label>
      {res.map(r => <button key={r.id} className="nav small" onClick={() => { setDoc(r); setRes([]); setQ('') }}>{r.nombre}</button>)}
      {msg && <p className="msg">{msg}</p>}
      <div className="dact">{h.id && <button className="chip no" onClick={borrar}>Quitar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></div>
    </div></div>
  )
}

function Habilitantes({ perfil }) {
  const admin = perfil.rol === 'admin'
  const [l, setL] = useState([]), [ds, setDs] = useState({}), [sel, setSel] = useState(null), [prev, setPrev] = useState(null)
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('habilitantes').select('*').order('nombre'); setL(data || [])
    const ids = (data || []).map(x => x.document_id).filter(Boolean)
    if (ids.length) { const { data: d } = await supabase.from('documents').select('*').in('id', ids); setDs(Object.fromEntries((d || []).map(x => [x.id, x]))) }
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const est = h => (!h.document_id ? ['rojo', 'Sin archivo'] : !h.fecha_vence ? ['amar', 'Sin fecha de vencimiento'] : semaforo(h.fecha_vence))
  const cuenta = c => l.filter(h => est(h)[0] === c).length
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Documentos habilitantes</h2><p className="muted">Lo que piden en las licitaciones, siempre vigente y a un clic.</p></div>{admin && <button className="btn" onClick={() => setSel({})}>+ Agregar</button>}</div>
      <div className="hsum"><span className="sem verde">{cuenta('verde')} vigentes</span><span className="sem amar">{cuenta('amar')} por vencer o sin fecha</span><span className="sem rojo">{cuenta('rojo')} vencidos o sin archivo</span></div>
      {CAT_H.filter(c => l.some(h => h.categoria === c)).map(c => <div key={c}><h3 className="gt">{c}</h3><div className="tabla-w"><table><tbody>
        {l.filter(h => h.categoria === c).map(h => { const [cl, tx] = est(h); const d = ds[h.document_id]; return <tr key={h.id}><td className={admin ? 'clic' : ''} onClick={() => admin && setSel(h)}>{h.nombre}</td><td><span className={'sem ' + cl}>{tx}</span></td><td>{h.fecha_vence ? 'Vence ' + fecha(h.fecha_vence) : ''}</td>
          <td>{d ? <button className="chip si" onClick={() => setPrev(d)}>Ver archivo</button> : ''}</td></tr> })}</tbody></table></div></div>)}
      {sel && <FichaHab h={sel} onClose={() => setSel(null)} onChange={cargar} />}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
    </div>
  )
}

function Lienzo({ onData }) {
  const ref = useRef(), dib = useRef(false)
  const pos = e => { const r = ref.current.getBoundingClientRect(); return [(e.clientX - r.left) * (ref.current.width / r.width), (e.clientY - r.top) * (ref.current.height / r.height)] }
  const ini = e => { dib.current = true; const c = ref.current.getContext('2d'); c.lineWidth = 2.5; c.lineCap = 'round'; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(...pos(e)); ref.current.setPointerCapture(e.pointerId) }
  const mov = e => { if (dib.current) { const c = ref.current.getContext('2d'); c.lineTo(...pos(e)); c.stroke() } }
  const fin = () => { if (dib.current) { dib.current = false; onData(ref.current.toDataURL('image/png')) } }
  return <div><canvas ref={ref} width={600} height={200} className="lienzo" onPointerDown={ini} onPointerMove={mov} onPointerUp={fin} onPointerLeave={fin} />
    <button className="chip no" onClick={() => { ref.current.getContext('2d').clearRect(0, 0, 600, 200); onData('') }}>Borrar y repetir</button></div>
}

function PanelFirma({ path, hashEsperado, nombre0, externo, onFirmar, onRechazar }) {
  const [url, setUrl] = useState(null), [hash, setHash] = useState(''), [integro, setIntegro] = useState(null)
  const [f, setF] = useState({ nombre: nombre0 || '', cedula: '', ok: false }), [firma, setFirma] = useState(''), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  useEffect(() => { (async () => { const u = await signed(path); setUrl(u); try { const h = await sha256(await (await fetch(u)).arrayBuffer()); setHash(h); setIntegro(h === hashEsperado) } catch { setIntegro(false) } })() }, [path, hashEsperado])
  const ir = async () => {
    if (externo && (!f.nombre.trim() || !f.cedula.trim())) return setMsg('Escribe tu nombre completo y tu documento de identidad.')
    if (!firma) return setMsg('Dibuja tu firma en el recuadro.'); if (!f.ok) return setMsg('Debes aceptar la declaración para firmar.')
    setEnv(true); setMsg(''); const err = await onFirmar({ nombre: f.nombre.trim(), cedula: f.cedula.trim(), firma, hash }); if (err) { setMsg(err); setEnv(false) }
  }
  return (
    <div>
      {url ? <><iframe src={url} title="Documento a firmar" className="pdfv" /><p><a href={url} target="_blank" rel="noopener noreferrer">Abrir el documento en otra pestaña</a></p></> : <Cargando texto="Cargando documento…" />}
      {integro === false && <p className="msg">No se pudo verificar la integridad del documento (cambió o no se pudo leer). No es posible firmar. Pide una nueva solicitud.</p>}
      {integro && <>
        <p className="msg ok">Documento verificado. Huella SHA-256: <small>{hash}</small></p>
        {externo && <div className="frm"><label>Nombre completo<input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label><label>Documento de identidad<input value={f.cedula} onChange={e => setF({ ...f, cedula: e.target.value })} /></label></div>}
        <b>Tu firma</b><Lienzo onData={setFirma} />
        <label className="chk"><input type="checkbox" checked={f.ok} onChange={e => setF({ ...f, ok: e.target.checked })} /> Declaro que leí el documento, que lo que firmo corresponde a su contenido y que manifiesto mi voluntad de firmarlo por medios electrónicos. Autorizo el registro de mi firma, fecha, hora y dirección IP como constancia.</label>
        {msg && <p className="msg">{msg}</p>}
        <div className="dact">{onRechazar && <button className="chip no" onClick={onRechazar}>No firmar</button>}<button className="btn" disabled={env} onClick={ir}>{env ? 'Firmando…' : 'Firmar documento'}</button></div></>}
    </div>
  )
}

function PubLayout({ children, plano }) {
  useBanda()
  return <div className="app"><header className="top"><Logo /></header>
    {plano ? <div className="hv-wrap">{children}</div> : <div className="panel pub narrow">{children}</div>}
    <footer className="pub-pie"><span>{EMPRESA.razon} · NIT {EMPRESA.nit}</span><span><LeerPolitica>Política de tratamiento de datos personales</LeerPolitica></span></footer></div>
}

function FirmaPublica({ token }) {
  const [paso, setPaso] = useState('pin'), [pin, setPin] = useState(''), [d, setD] = useState(null), [msg, setMsg] = useState('')
  const abrir = async () => {
    setMsg(''); const { data, error } = await supabase.rpc('abrir_firma', { p_token: token, p_pin: pin.trim() })
    if (error) return setMsg(error.message); if (data?.error) return setMsg(data.error)
    setD(data); setPaso(data.estado_firmante === 'pendiente' ? 'firmar' : 'listo')
  }
  const firmar = async x => { const { data, error } = await supabase.rpc('firmar_externo', { p_token: token, p_pin: pin.trim(), p_nombre: x.nombre, p_cedula: x.cedula, p_firma: x.firma, p_hash: x.hash, p_ua: navigator.userAgent }); const e = error?.message || data?.error; if (e) return e; setD({ ...d, estado_firmante: 'firmado' }); setPaso('listo') }
  const rechazar = async () => { const m = await dlg.pedir({ titulo: 'Rechazar la firma', mensaje: 'Cuéntanos por qué no firmas. El motivo quedará registrado.', etiqueta: 'Motivo (obligatorio)', requerido: true, mensajeError: 'Escribe el motivo.', confirmarTexto: 'Rechazar firma', peligro: true, icono: 'pen' }); if (!m?.trim()) return; const { data, error } = await supabase.rpc('rechazar_firma', { p_token: token, p_pin: pin.trim(), p_motivo: m.trim() }); if (error || data?.error) return setMsg(error?.message || data.error); setD({ ...d, estado_firmante: 'rechazado' }); setPaso('listo') }
  return (
    <PubLayout>
      {paso === 'pin' && <><h2>Firma electrónica</h2><p className="muted">Ecogis Geomatic S.A.S. te envió un documento para firmar. Escribe el PIN de 6 números que te dieron por otro medio (llamada o mensaje).</p>
        <div className="lnk"><input inputMode="numeric" maxLength={6} placeholder="PIN de 6 números" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /><button className="btn" onClick={abrir}>Continuar</button></div>{msg && <p className="msg">{msg}</p>}</>}
      {paso === 'firmar' && <><h2>{d.titulo}</h2>{d.mensaje && <p className="muted">{d.mensaje}</p>}<p className="muted">Archivo: {d.nombre_doc}</p>
        <PanelFirma path={d.path} hashEsperado={d.hash_documento} nombre0={d.firmante_nombre} externo onFirmar={firmar} onRechazar={rechazar} /></>}
      {paso === 'listo' && <div className="vacio"><b>{d.estado_firmante === 'firmado' ? 'Documento firmado' : d.estado_firmante === 'rechazado' ? 'Respondiste que no firmas' : ''}</b><p>Gracias. Ecogis Geomatic S.A.S. recibió tu respuesta.</p></div>}
    </PubLayout>
  )
}

function EncuestaPublica({ token }) {
  const [d, setD] = useState(undefined), [r, setR] = useState({ p1: 0, p2: 0, p3: 0, p4: 0 }), [com, setCom] = useState(''), [ok, setOk] = useState(false), [msg, setMsg] = useState('')
  useEffect(() => { supabase.rpc('get_encuesta', { p_token: token }).then(({ data }) => setD(data)) }, [token])
  const PREG = [['p1', 'Cumplimiento de los plazos acordados'], ['p2', 'Calidad técnica de los productos entregados'], ['p3', 'Atención y comunicación del equipo'], ['p4', '¿Nos recomendaría a otras entidades o empresas?']]
  const enviar = async () => {
    if (Object.values(r).some(v => !v)) return setMsg('Por favor califica las cuatro preguntas.')
    const { error } = await supabase.rpc('responder_encuesta', { p_token: token, p1: r.p1, p2: r.p2, p3: r.p3, p4: r.p4, p_comentario: com.trim() || null }); if (error) return setMsg(error.message); setOk(true)
  }
  if (d === undefined) return <PubLayout><Cargando texto="Verificando enlace…" /></PubLayout>
  if (!d) return <PubLayout><div className="vacio"><b>Enlace no válido</b><p>Pide uno nuevo a Ecogis Geomatic.</p></div></PubLayout>
  if (d.respondida || ok) return <PubLayout><div className="vacio"><b>¡Gracias por tu opinión!</b><p>Nos ayuda a mejorar cada proyecto.</p></div></PubLayout>
  return (
    <PubLayout><h2>Encuesta de satisfacción</h2><p className="muted">Proyecto: <b>{d.proyecto}</b>{d.cliente ? ` · ${d.cliente}` : ''}. Califica de 1 (muy mal) a 5 (excelente). Toma menos de un minuto.</p>
      {PREG.map(([k, t]) => <div key={k} className="preg"><span>{t}</span><div>{[1, 2, 3, 4, 5].map(n => <button key={n} className={'est5' + (r[k] >= n ? ' on' : '')} aria-label={n + ' de 5'} onClick={() => setR({ ...r, [k]: n })}>★</button>)}</div></div>)}
      <label className="et">Comentarios (opcional)<input value={com} onChange={e => setCom(e.target.value)} /></label>
      {msg && <p className="msg">{msg}</p>}<button className="btn" onClick={enviar}>Enviar</button></PubLayout>
  )
}

// ================= PQRS: formulario público y bandeja interna =================
const INFO_TIPO_Q = { peticion: 'Solicitar información, un documento o un servicio.', queja: 'Inconformidad con la atención de una persona de la empresa.', reclamo: 'Inconformidad con un servicio o producto recibido.', sugerencia: 'Una idea para mejorar lo que hacemos.' }
const ESTILO_Q = { recibida: 'info', en_tramite: 'wait', respondida: 'ok', cerrada: '' }
const ESTILO_TIPO_Q = { peticion: 'azul', queja: 'amar', reclamo: 'rojo', sugerencia: 'teal' }
const TipoQ = ({ t }) => <span className={'cx-pill ' + ESTILO_TIPO_Q[t]}>{TIPO_Q[t]}</span>
const EstadoQ = ({ e }) => <span className={'cx-st ' + ESTILO_Q[e]}>{EST_Q[e]}</span>
const plazoQ = x => {
  if (['respondida', 'cerrada'].includes(x.estado)) return ['', '—']
  const d = Math.floor((new Date(x.fecha_limite + 'T23:59:59') - Date.now()) / 864e5)
  return d < 0 ? ['bad', `Vencida hace ${-d} d`] : d === 0 ? ['wait', 'Vence hoy'] : [d <= 3 ? 'wait' : 'ok', `${d} día${d === 1 ? '' : 's'}`]
}
const PASOS_Q = ['recibida', 'en_tramite', 'respondida', 'cerrada']
const FORM_Q = { tipo: 'peticion', nombre: '', documento: '', email: '', telefono: '', asunto: '', mensaje: '', acepta: false, hp: '' }

function PqrsPublica() {
  const [f, setF] = useState(FORM_Q), [res, setRes] = useState(null), [msg, setMsg] = useState(''), [env, setEnv] = useState(false), [copiado, setCopiado] = useState(false)
  const [cr, setCr] = useState(''), [ce, setCe] = useState(''), [est, setEst] = useState(null), [cons, setCons] = useState(false)
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }))
  const enviar = async e => {
    e.preventDefault(); setMsg('')
    if (!f.acepta) return setMsg('Debes autorizar el tratamiento de tus datos personales para radicar tu solicitud.')
    setEnv(true)
    const { data, error } = await supabase.rpc('radicar_pqrs', { p_tipo: f.tipo, p_nombre: f.nombre, p_documento: f.documento || null, p_email: f.email, p_telefono: f.telefono || null, p_asunto: f.asunto, p_mensaje: f.mensaje, p_acepta: f.acepta, p_hp: f.hp })
    setEnv(false); if (error) return setMsg(error.message)
    try { await supabase.rpc('registrar_autorizacion', { p_nombre: f.nombre, p_email: f.email, p_documento: f.documento || null, p_finalidad: 'pqrs', p_version: POLITICA.version, p_origen: 'formulario_pqrs' }) } catch { /* sin constancia */ }
    setRes(data); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const consultar = async () => {
    if (!cr.trim() || !ce.trim()) return setEst({ error: 'Escribe el número de radicado y el correo con el que radicaste.' })
    setCons(true); const { data, error } = await supabase.rpc('consultar_pqrs', { p_radicado: cr, p_email: ce }); setCons(false)
    setEst(error ? { error: error.message } : data || { error: 'No encontramos una solicitud con esos datos. Revisa el radicado y el correo.' })
  }
  const idx = est && !est.error ? PASOS_Q.indexOf(est.estado) : -1
  return (
    <PubLayout plano>
      {res ? <div className="hv-card hv-ok"><div className="hv-ok-ic"><Ico n="okc" size={34} /></div><h2>Solicitud radicada</h2><p className="muted">Guarda este número: lo necesitas para consultar el estado de tu solicitud.</p>
        <div className="pq-rad"><span>{res.radicado}</span><button type="button" className="cx-b" onClick={async () => { try { await navigator.clipboard.writeText(res.radicado); setCopiado(true) } catch { /* sin portapapeles */ } }}>{copiado ? 'Copiado' : 'Copiar'}</button></div>
        <p>Fecha límite de respuesta: <b>{fecha(res.fecha_limite + 'T12:00:00')}</b></p><p className="muted">Te responderemos al correo que registraste.</p>
        <button type="button" className="btn ghost" onClick={() => { setRes(null); setF(FORM_Q); setCopiado(false) }}>Radicar otra solicitud</button></div> : <>
        <div className="hv-hero">
          <h2>Peticiones, quejas, reclamos y sugerencias</h2>
          <p>Tu opinión nos ayuda a mejorar. Cuéntanos qué necesitas y Ecogis Geomatic S.A.S. te responderá al correo que escribas.</p>
          <div className="hv-tags"><span>Número de radicado</span><span>Fecha límite de respuesta</span><span>Consulta de estado en línea</span></div>
          <div style={{ marginTop: 16 }}><a className="cx-b" href="#consulta" style={{ background: 'rgba(255,255,255,.95)' }}>Ya radiqué: consultar el estado</a></div>
        </div>
        <form onSubmit={enviar}>
          <section className="hv-card"><h3><i>1</i>¿Qué tipo de solicitud es?</h3>
            <div className="cx-opts pq-tipos">{Object.entries(TIPO_Q).map(([k, v]) => <button type="button" key={k} className={'cx-opt' + (f.tipo === k ? ' on' : '')} aria-pressed={f.tipo === k} onClick={() => setF(x => ({ ...x, tipo: k }))}><b>{v}</b><small>{INFO_TIPO_Q[k]}</small></button>)}</div></section>
          <section className="hv-card"><h3><i>2</i>Tus datos</h3>
            <div className="frm">
              <label>Nombre completo *<input required autoComplete="name" value={f.nombre} onChange={set('nombre')} /></label><label>Documento de identidad (opcional)<input inputMode="numeric" value={f.documento} onChange={set('documento')} /></label>
              <label>Correo electrónico *<input type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></label><label>Teléfono (opcional)<input type="tel" autoComplete="tel" value={f.telefono} onChange={set('telefono')} /></label>
            </div></section>
          <section className="hv-card"><h3><i>3</i>Tu solicitud</h3>
            <div className="frm">
              <label className="et2">Asunto *<input required maxLength={200} value={f.asunto} onChange={set('asunto')} placeholder="Resume en una frase de qué se trata" /></label>
              <label className="et2">Cuéntanos con detalle *<textarea required rows={6} maxLength={5000} value={f.mensaje} onChange={set('mensaje')} placeholder="Describe lo ocurrido o lo que necesitas: fechas, proyecto, personas involucradas y lo que esperas de nosotros." /></label>
            </div><div className="pq-cuenta">{f.mensaje.length} / 5000</div>
            <p className="cx-hint" style={{ marginBottom: 0 }}>Por favor no incluyas datos sensibles (salud, religión, afiliación política) ni copias de documentos de identidad.</p></section>
          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.hp} onChange={set('hp')} />
          <section className="hv-card"><h3><i>4</i>Autorización de datos</h3><ConsentimientoDatos finalidad="pqrs" acepta={f.acepta} onChange={v => setF(x => ({ ...x, acepta: v }))} /></section>
          {msg && <div className="cx-alert">{msg}</div>}
          <div className="hv-envio"><p className="muted" style={{ margin: 0, fontSize: 12.5 }}>Al radicar recibirás un número para consultar el estado.</p><button className="btn" disabled={env}>{env ? 'Enviando…' : 'Enviar solicitud'}</button></div>
        </form>
        <section className="hv-card" id="consulta"><h3><i><Ico n="search" size={14} /></i>Consulta el estado de tu solicitud</h3>
          <div className="frm"><label>Número de radicado<input placeholder="PQRS-2026-0001" value={cr} onChange={e => setCr(e.target.value.toUpperCase())} /></label><label>Correo con el que radicaste<input type="email" value={ce} onChange={e => setCe(e.target.value)} onKeyDown={e => e.key === 'Enter' && consultar()} /></label></div>
          <div style={{ marginTop: 12 }}><button type="button" className="btn ghost" disabled={cons} onClick={consultar}>{cons ? 'Consultando…' : 'Consultar'}</button></div>
          {est?.error && <div className="cx-alert">{est.error}</div>}
          {est && !est.error && <div style={{ marginTop: 16 }}>
            <div className="pq-estado"><b>{est.radicado}</b><TipoQ t={est.tipo} /><EstadoQ e={est.estado} /></div>
            <div className="cx-flow">{PASOS_Q.map((p, i) => <div key={p} className={'cx-fs ' + (est.estado === 'cerrada' || i < idx ? 'done' : i === idx ? 'now' : '')}><i>{est.estado === 'cerrada' || i < idx ? '✓' : i + 1}</i>{EST_Q[p]}</div>)}</div>
            <p className="muted" style={{ margin: '10px 0' }}>Fecha límite de respuesta: <b>{fecha(est.fecha_limite + 'T12:00:00')}</b></p>
            {est.respuesta && <><div className="cx-sec">Respuesta</div><div className="cx-quote">{est.respuesta}</div></>}</div>}
        </section></>}
    </PubLayout>
  )
}

function EncuestasProyecto({ p }) {
  const [l, setL] = useState([]), [ok, setOk] = useState('')
  const cargar = useCallback(async () => { const { data } = await supabase.from('encuestas').select('*').eq('proyecto_id', p.id).order('created_at', { ascending: false }); setL(data || []) }, [p.id])
  useEffect(() => { cargar() }, [cargar])
  const link = e => `${window.location.origin}/?encuesta=${e.token}`
  const msg = e => `Hola, para Ecogis Geomatic S.A.S. su opinión sobre el proyecto "${p.nombre}" es muy importante. Responder toma 1 minuto: ${link(e)}`
  return (
    <div className="coms"><b>Encuesta de satisfacción</b> <button className="btn ghost" onClick={async () => { await supabase.from('encuestas').insert({ proyecto_id: p.id, created_by: ACTOR.id }); registrar('Creó encuesta', p.nombre); cargar() }}>+ Crear enlace</button>
      {l.map(e => <div key={e.id} className="lnk"><input readOnly value={link(e)} onFocus={x => x.target.select()} />
        {e.respondida_at ? <span className="sem verde">Respondida · {Math.round(((e.p1 + e.p2 + e.p3 + e.p4) / 4) * 20)} %</span> : <>
          <button className="btn" onClick={async () => { await navigator.clipboard.writeText(link(e)); setOk(e.id) }}>{ok === e.id ? '¡Copiado!' : 'Copiar'}</button>
          <a className="btn ghost" target="_blank" rel="noopener noreferrer" href={wa(msg(e))}>WhatsApp</a>
          <a className="btn ghost" href={'mailto:?subject=' + encodeURIComponent('Encuesta de satisfacción · Ecogis Geomatic') + '&body=' + encodeURIComponent(msg(e))}>Correo</a></>}
        {e.comentario && <small>“{e.comentario}”</small>}</div>)}
    </div>
  )
}

function Pqrs({ perfil }) {
  useCerrarMenus()
  const [l, setL] = useState(null), [sel, setSel] = useState(null), [f, setF] = useState({ q: '', estado: '', tipo: '' }), [ok, setOk] = useState(false), [msg, setMsg] = useState('')
  const cargar = useCallback(async () => { const { data } = await supabase.from('pqrs').select('*').order('created_at', { ascending: false }); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  if (perfil.rol !== 'admin') return <div className="panel solo"><Vacio ic="lock" t="Solo los administradores gestionan las PQRS" d="Contienen datos personales de los solicitantes." /></div>
  if (l === null) return <div className="panel solo"><Esq filas={6} /></div>
  const pub = `${window.location.origin}/?pqrs=1`, q = f.q.trim().toLowerCase(), hoy = new Date().toISOString().slice(0, 10)
  const abiertas = l.filter(x => ['recibida', 'en_tramite'].includes(x.estado)), vencidas = abiertas.filter(x => x.fecha_limite < hoy)
  const cerradas = l.filter(x => ['respondida', 'cerrada'].includes(x.estado) && x.respondida_at), aTiempo = cerradas.filter(x => x.respondida_at.slice(0, 10) <= x.fecha_limite)
  const nEst = k => l.filter(x => x.estado === k).length
  const v = l.filter(x => (!f.estado || x.estado === f.estado) && (!f.tipo || x.tipo === f.tipo) && (!q || [x.radicado, x.nombre, x.email, x.asunto].join(' ').toLowerCase().includes(q)))
  const guardar = async () => {
    const d = { estado: sel.estado, respuesta: sel.respuesta || null }; if (sel.estado === 'respondida' && !sel.respondida_at) d.respondida_at = new Date().toISOString()
    const { error } = await supabase.from('pqrs').update(d).eq('id', sel.id); if (error) return setMsg(error.message)
    registrar('Gestionó PQRS', `${sel.radicado} → ${EST_Q[sel.estado]}`); setSel(null); setMsg(''); cargar()
  }
  return (
    <div className="panel solo">
      <div className="head"><div><h2>PQRS</h2><p className="muted">Peticiones, quejas, reclamos y sugerencias de clientes y usuarios. Contienen datos personales: acceso solo para administradores.</p></div></div>
      <div className="cx-kpis"><Kpi ic="chat" n={l.length} t="Solicitudes recibidas" /><Kpi ic="inbox" n={abiertas.length} t="Por atender" tono="warn" /><Kpi ic="alert" n={vencidas.length} t="Con plazo vencido" tono="bad" /><Kpi ic="okc" n={cerradas.length ? Math.round((aTiempo.length / cerradas.length) * 100) + ' %' : '—'} t="Respondidas a tiempo" tono="ok" /></div>
      <div className="cx-callout hv-link"><h4><Ico n="link" size={16} /> Formulario público de PQRS</h4>
        <div className="hv-linkrow"><input readOnly value={pub} onFocus={e => e.target.select()} /><button className="cx-b pri" onClick={async () => { await navigator.clipboard.writeText(pub); setOk(true); toast.ok('Enlace del formulario copiado') }}>{ok ? 'Copiado' : 'Copiar enlace'}</button><a className="cx-b" href={pub} target="_blank" rel="noopener noreferrer">Abrir</a></div>
        <small>Compártelo con tus clientes. Quien radica recibe un número y puede consultar el estado en el mismo enlace. Incluye la <LeerPolitica>política de tratamiento de datos</LeerPolitica>.</small></div>
      <div className="hv-estados"><button className={!f.estado ? 'on' : ''} onClick={() => setF({ ...f, estado: '' })}>Todas <em>{l.length}</em></button>{Object.entries(EST_Q).map(([k, t]) => <button key={k} className={f.estado === k ? 'on' : ''} onClick={() => setF({ ...f, estado: f.estado === k ? '' : k })}>{t} <em>{nEst(k)}</em></button>)}</div>
      <div className="hv-barra"><div className="cx-search" style={{ flex: 1, minWidth: 220, maxWidth: 'none', margin: 0 }}><Ico n="search" size={16} /><input placeholder="Buscar por radicado, nombre, correo o asunto" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
        <select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="">Todos los tipos</option>{Object.entries(TIPO_Q).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      {!v.length ? <Vacio ic="chat" t={l.length ? 'Ninguna solicitud coincide' : 'Aún no hay solicitudes'} d={l.length ? 'Cambia los filtros.' : 'Cuando alguien radique una PQRS aparecerá aquí.'} />
        : <div className="cx-tw"><table className="cx-t hv-t"><thead><tr><th>Radicado</th><th>Solicitante</th><th>Asunto</th><th>Estado</th><th>Plazo</th><th>Recibida</th></tr></thead>
          <tbody>{v.map(x => { const [c, t] = plazoQ(x); return <tr key={x.id} className="clic" onClick={() => { setSel(x); setMsg('') }}>
            <td><span className="cx-code">{x.radicado}</span><div style={{ marginTop: 5 }}><TipoQ t={x.tipo} /></div></td><td><Persona nombre={x.nombre} sub={x.email} /></td>
            <td style={{ maxWidth: 280 }}><b style={{ fontWeight: 600 }}>{x.asunto}</b></td><td><EstadoQ e={x.estado} /></td><td>{c ? <span className={'cx-st ' + c}>{t}</span> : <span className="muted">—</span>}</td><td>{fecha(x.created_at)}</td></tr> })}</tbody></table></div>}
      {sel && <Dlg ic="chat" titulo={sel.radicado} sub={`${TIPO_Q[sel.tipo]} · recibida el ${new Date(sel.created_at).toLocaleString('es-CO')} · plazo ${fecha(sel.fecha_limite + 'T12:00:00')}`} ancho={760} onClose={() => setSel(null)}
        foot={<><a className="cx-b" style={{ marginRight: 'auto' }} href={`mailto:${sel.email}?subject=${encodeURIComponent('Respuesta a su solicitud ' + sel.radicado)}&body=${encodeURIComponent(sel.respuesta || '')}`}>Responder por correo</a><button className="btn ghost" onClick={() => setSel(null)}>Cancelar</button><button className="btn" onClick={guardar}>Guardar</button></>}>
        <div className="cx-sec">Solicitante</div>
        <div className="hv-datos"><div><small>Nombre</small><b>{sel.nombre}</b></div><div><small>Correo</small><b>{sel.email}</b></div><div><small>Teléfono</small><b>{sel.telefono || '—'}</b></div>{sel.documento && <div><small>Documento</small><b>{sel.documento}</b></div>}</div>
        <div className="cx-sec">Solicitud</div><p style={{ margin: '4px 0 8px', fontWeight: 600 }}>{sel.asunto}</p><div className="cx-quote">{sel.mensaje}</div>
        {sel.acepta_datos && <div className="cx-alert ok" style={{ marginTop: 14 }}>El solicitante autorizó el tratamiento de sus datos personales el {fecha(sel.created_at)}. <LeerPolitica>Ver política</LeerPolitica></div>}
        <div className="cx-sec">Gestión</div>
        <div className="hv-chips">{Object.entries(EST_Q).map(([k, x]) => <button type="button" key={k} className={'hv-chip' + (sel.estado === k ? ' on' : '')} onClick={() => setSel({ ...sel, estado: k })}>{x}</button>)}</div>
        <div className="frm" style={{ marginTop: 12 }}><label className="et2">Respuesta al solicitante<textarea rows={5} value={sel.respuesta || ''} onChange={e => setSel({ ...sel, respuesta: e.target.value })} placeholder="Escribe aquí la respuesta. El solicitante la verá al consultar su radicado." /></label></div>
        {msg && <div className="cx-alert">{msg}</div>}
      </Dlg>}
    </div>
  )
}

function EnlacesFirma({ titulo, items, onClose }) {
  const [it, setIt] = useState(items), [ok, setOk] = useState('')
  const link = x => `${window.location.origin}/?firma=${x.token}`
  const msg = x => `Hola ${x.nombre}, Ecogis Geomatic S.A.S. te envía "${titulo}" para firma electrónica: ${link(x)}\nEl PIN de acceso te lo daré por otro medio.`
  const nuevo = async x => { const pin = pin6(); const { data, error } = await supabase.rpc('regenerar_firmante', { p_fid: x.id, p_pin: pin }); if (error) return alert(error.message); setIt(it.map(y => (y.id === x.id ? { ...y, token: data, pin } : y))) }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Enlaces de firma</h3><p className="muted">Envía el <b>enlace</b> por un medio (WhatsApp o correo) y dile el <b>PIN</b> por otro (llamada o mensaje aparte). Así solo quien tiene ambos puede firmar. El PIN no se puede volver a ver: si se pierde, genera uno nuevo.</p>
      {it.length === 0 && <p className="vacio">No hay firmantes externos pendientes</p>}
      {it.map(x => <div key={x.id} className="com"><b>{x.nombre}</b>{x.pin && <div className="pinbig">PIN: {x.pin}</div>}
        <div className="lnk"><input readOnly value={link(x)} onFocus={e => e.target.select()} /><button className="btn" onClick={async () => { await navigator.clipboard.writeText(link(x)); setOk(x.id) }}>{ok === x.id ? '¡Copiado!' : 'Copiar'}</button>
          <a className="btn ghost" target="_blank" rel="noopener noreferrer" href={wa(msg(x))}>WhatsApp</a><a className="btn ghost" href={'mailto:?subject=' + encodeURIComponent('Firma de documento · Ecogis Geomatic') + '&body=' + encodeURIComponent(msg(x))}>Correo</a><button className="chip no" onClick={() => nuevo(x)}>Nuevo PIN y enlace</button></div></div>)}
      <div className="dact"><button className="btn" onClick={onClose}>Listo</button></div>
    </div></div>
  )
}

function NuevaFirma({ onClose, onCreada }) {
  const us = useUsuarios()
  const [doc, setDoc] = useState(null), [q, setQ] = useState(''), [res, setRes] = useState([]), [titulo, setTitulo] = useState(''), [mensaje, setMensaje] = useState('')
  const [fs, setFs] = useState([]), [ext, setExt] = useState({ nombre: '', email: '', cedula: '' }), [uid, setUid] = useState(''), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const buscar = async v => { setQ(v); if (v.trim().length < 2) return setRes([]); const { data } = await supabase.from('documents').select('id,nombre,path').is('deleted_at', null).ilike('nombre', `%${v.trim().replace(/[%,]/g, '')}%.pdf`).limit(8); setRes(data || []) }
  const addInt = () => { const u = us.find(x => x.id === uid); if (!u || fs.some(f => f.user_id === uid)) return; setFs([...fs, { tipo: 'interno', user_id: uid, nombre: u.nombre || u.email }]); setUid('') }
  const addExt = () => { if (!ext.nombre.trim()) return setMsg('Escribe el nombre de la persona externa.'); setMsg(''); setFs([...fs, { tipo: 'externo', nombre: ext.nombre.trim(), email: ext.email.trim(), cedula: ext.cedula.trim(), pin: pin6() }]); setExt({ nombre: '', email: '', cedula: '' }) }
  const crear = async () => {
    if (!doc) return setMsg('Elige el PDF a firmar.'); if (!fs.length) return setMsg('Agrega al menos un firmante.')
    setEnv(true); setMsg('')
    try {
      const hash = await sha256(await (await fetch(await signed(doc.path))).arrayBuffer())
      const { data, error } = await supabase.rpc('crear_solicitud_firma', { p_document: doc.id, p_titulo: titulo.trim() || doc.nombre, p_mensaje: mensaje.trim() || null, p_hash: hash, p_firmantes: fs })
      if (error) throw error
      registrar('Solicitó firmas', titulo.trim() || doc.nombre)
      const ext2 = data.firmantes.filter(x => x.tipo === 'externo').map(x => ({ ...x, pin: fs.find(f => f.tipo === 'externo' && f.nombre === x.nombre)?.pin }))
      onCreada(titulo.trim() || doc.nombre, ext2)
    } catch (e) { setMsg(e.message || 'No se pudo crear la solicitud'); setEnv(false) }
  }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>Nueva solicitud de firma</h3>
      <label className="et">Documento (solo PDF): {doc ? <b>{doc.nombre} <button className="x2" onClick={() => setDoc(null)}>×</button></b> : 'ninguno'}<input placeholder="Busca el PDF por nombre…" value={q} onChange={e => buscar(e.target.value)} /></label>
      {res.map(r => <button key={r.id} className="nav small" onClick={() => { setDoc(r); setTitulo(r.nombre.replace(/\.pdf$/i, '')); setRes([]); setQ('') }}>{r.nombre}</button>)}
      <div className="frm"><label>Título<input value={titulo} onChange={e => setTitulo(e.target.value)} /></label><label>Mensaje para los firmantes<input value={mensaje} onChange={e => setMensaje(e.target.value)} /></label></div>
      <b>Firmantes</b>{fs.map((f, i) => <div key={i} className="apr">{f.tipo === 'interno' ? 'Ecogis' : 'Externo'} · {f.nombre} <button className="x2" onClick={() => setFs(fs.filter((_, j) => j !== i))}>×</button></div>)}
      <div className="lnk"><select value={uid} onChange={e => setUid(e.target.value)}><option value="">Persona de Ecogis…</option>{us.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select><button className="btn ghost" onClick={addInt}>Agregar</button></div>
      <div className="lnk"><input placeholder="Externo: nombre" value={ext.nombre} onChange={e => setExt({ ...ext, nombre: e.target.value })} /><input placeholder="correo (opcional)" value={ext.email} onChange={e => setExt({ ...ext, email: e.target.value })} /><button className="btn ghost" onClick={addExt}>Agregar externo</button></div>
      {msg && <p className="msg">{msg}</p>}
      <div className="dact"><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={env} onClick={crear}>{env ? 'Creando…' : 'Crear solicitud'}</button></div>
    </div></div>
  )
}

function Firmas({ perfil }) {
  const [ss, setSs] = useState([]), [fm, setFm] = useState([]), [docs, setDocs] = useState({}), [nuevo, setNuevo] = useState(false), [firmando, setFirmando] = useState(null), [enl, setEnl] = useState(null), [prev, setPrev] = useState(null), [msg, setMsg] = useState('')
  const cargar = useCallback(async () => {
    const { data: s } = await supabase.from('firmas_solicitudes').select('*').order('created_at', { ascending: false }); setSs(s || [])
    const { data: f } = await supabase.from('firmas_firmantes').select('id,solicitud_id,tipo,user_id,nombre,email,cedula,estado,firmado_at,ip,firma_png,hash_firmado,motivo'); setFm(f || [])
    const ids = [...new Set((s || []).flatMap(x => [x.document_id, x.doc_firmado_id]).filter(Boolean))]
    if (ids.length) { const { data: d } = await supabase.from('documents').select('*').in('id', ids); setDocs(Object.fromEntries((d || []).map(x => [x.id, x]))) }
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const mias = fm.filter(f => f.user_id === perfil.id && f.estado === 'pendiente' && ss.find(x => x.id === f.solicitud_id)?.estado === 'abierta')
  const verEnlaces = async s => { const { data, error } = await supabase.rpc('ver_enlaces_firma', { p_sid: s.id }); if (error) return setMsg(error.message); setEnl({ titulo: s.titulo, items: (data || []).filter(x => x.estado === 'pendiente') }) }
  const cancelar = async s => { if (!(await dlg.confirmar({ titulo: 'Cancelar solicitud de firma', mensaje: 'Los enlaces enviados dejarán de funcionar.', confirmarTexto: 'Cancelar solicitud', cancelarTexto: 'Volver', peligro: true, icono: 'pen' }))) return; await supabase.from('firmas_solicitudes').update({ estado: 'cancelada' }).eq('id', s.id); registrar('Canceló solicitud de firma', s.titulo); cargar() }
  const generar = async s => {
    setMsg('Generando PDF firmado…')
    try {
      await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', 'PDFLib')
      const { PDFDocument, StandardFonts, rgb } = window.PDFLib, d = docs[s.document_id]
      const bytes = await (await fetch(await signed(d.path))).arrayBuffer()
      if ((await sha256(bytes)) !== s.hash_documento) return setMsg('El archivo original cambió; no se puede generar el PDF firmado.')
      const pdf = await PDFDocument.load(bytes), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold)
      const wa1 = x => String(x ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
      let page = pdf.addPage([595, 842]), y = 800
      const t = (txt, o = {}) => { if (y < 70) { page = pdf.addPage([595, 842]); y = 800 } page.drawText(wa1(txt), { x: 50, y, size: o.size || 10, font: o.bold ? bold : font, color: rgb(0.2, 0.28, 0.27), maxWidth: 495 }); y -= o.dy || 15 }
      t('CERTIFICADO DE FIRMAS ELECTRONICAS', { size: 16, bold: true, dy: 26 }); t('Ecogis Geomatic S.A.S. - Gerencia Ecogis Geomatic', { dy: 20 })
      t('Documento: ' + d.nombre, { bold: true }); t('Titulo: ' + s.titulo); t('Huella SHA-256 del documento original:'); t(s.hash_documento, { size: 8, dy: 22 })
      for (const f of fm.filter(x => x.solicitud_id === s.id)) {
        if (y < 190) { page = pdf.addPage([595, 842]); y = 800 }
        t(`${f.nombre} (${f.tipo === 'interno' ? 'Ecogis, cuenta verificada' : 'externo, enlace + PIN'})`, { bold: true }); if (f.cedula) t('Documento de identidad: ' + f.cedula); if (f.email) t('Correo: ' + f.email)
        t(`Estado: ${f.estado === 'firmado' ? 'FIRMADO' : f.estado.toUpperCase()} - ${f.firmado_at ? new Date(f.firmado_at).toLocaleString('es-CO') : ''}`); t('IP: ' + (f.ip || 'no disponible'), { dy: 8 })
        if (f.firma_png) { const img = await pdf.embedPng(f.firma_png); const w = 150, h = (img.height / img.width) * w; y -= h; page.drawImage(img, { x: 50, y, width: w, height: h }); y -= 6 }
        y -= 14
      }
      t('Este certificado deja constancia de la voluntad de firmar por medios electronicos. No equivale a una firma digital emitida por una entidad de certificacion.', { size: 8 })
      const out = await pdf.save(), base = d.nombre.replace(/\.pdf$/i, ''), path = `${d.folder_id || 'raiz'}/${Date.now()}-${(base + '_firmado').replace(/[^\w.\-]/g, '_')}.pdf`
      const up = await supabase.storage.from('documentos').upload(path, new Blob([out], { type: 'application/pdf' })); if (up.error) throw up.error
      const { data: nd, error } = await supabase.from('documents').insert({ folder_id: d.folder_id, nombre: base + '_firmado.pdf', path, tamano: out.length, tipo: 'application/pdf', categoria: d.categoria, estado: 'vigente', uploaded_by: perfil.id, uploaded_by_nombre: perfil.nombre || perfil.email }).select().single(); if (error) throw error
      await supabase.from('firmas_solicitudes').update({ doc_firmado_id: nd.id }).eq('id', s.id); registrar('Generó PDF firmado', base); setMsg(''); cargar()
    } catch (e) { setMsg('No se pudo generar el PDF firmado: ' + (e.message || e)) }
  }
  const chip = e => <span className={'est ' + (e === 'firmado' || e === 'completa' ? '' : e === 'pendiente' || e === 'abierta' ? 'revision' : 'borrador')}>{e === 'firmado' ? 'Firmado' : e === 'completa' ? 'Completa' : e === 'abierta' ? 'Abierta' : e === 'pendiente' ? 'Pendiente' : e === 'rechazado' ? 'Rechazó' : 'Cancelada'}</span>
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Firmas electrónicas</h2><p className="muted">Firma documentos PDF y pídele firma a clientes y empleados.</p></div><button className="btn" onClick={() => setNuevo(true)}>+ Solicitar firmas</button></div>
      {msg && <p className="msg ok">{msg}</p>}
      <h3 className="gt">Pendientes por firmar ({mias.length})</h3>
      {!mias.length ? <Vacio ic="pen" t="Nada por firmar" d="No tienes documentos pendientes de tu firma." /> : mias.map(f => { const s = ss.find(x => x.id === f.solicitud_id); return <div key={f.id} className="lnk"><span><b>{s?.titulo}</b></span><button className="btn" onClick={() => setFirmando({ f, s })}>Revisar y firmar</button></div> })}
      <h3 className="gt">Solicitudes</h3>
      {!ss.length ? <Vacio ic="pen" t="Aún no hay solicitudes de firma" /> : ss.map(s => <div key={s.id} className="com"><b>{s.titulo}</b> {chip(s.estado)} <small>{docs[s.document_id]?.nombre} · {fecha(s.created_at)}</small>
        {fm.filter(f => f.solicitud_id === s.id).map(f => <div key={f.id} className="apr">{f.tipo === 'interno' ? 'Ecogis ·' : 'Externo ·'} {f.nombre} — {chip(f.estado)}{f.firmado_at && ` · ${new Date(f.firmado_at).toLocaleString('es-CO')}`}{f.motivo && <small>Motivo: {f.motivo}</small>}</div>)}
        <div className="lnk">{s.estado === 'abierta' && (s.creada_por === perfil.id || perfil.rol === 'admin') && <><button className="btn ghost" onClick={() => verEnlaces(s)}>Enlaces para externos</button><button className="chip no" onClick={() => cancelar(s)}>Cancelar</button></>}
          {s.estado === 'completa' && !s.doc_firmado_id && (s.creada_por === perfil.id || perfil.rol === 'admin') && <button className="btn" onClick={() => generar(s)}>Generar PDF firmado</button>}
          {s.doc_firmado_id && docs[s.doc_firmado_id] && <button className="btn ghost" onClick={() => setPrev(docs[s.doc_firmado_id])}>Ver PDF firmado</button>}</div></div>)}
      {nuevo && <NuevaFirma onClose={() => setNuevo(false)} onCreada={(titulo, items) => { setNuevo(false); cargar(); if (items.length) setEnl({ titulo, items }) }} />}
      {enl && <EnlacesFirma titulo={enl.titulo} items={enl.items} onClose={() => setEnl(null)} />}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
      {firmando && <div className="modal" onClick={() => setFirmando(null)}><div className="pv" onClick={e => e.stopPropagation()}><div className="pvh"><b>{firmando.s?.titulo}</b><button className="btn ghost" onClick={() => setFirmando(null)}>Cerrar</button></div>
        <div className="pvb" style={{ display: 'block', overflow: 'auto', padding: 16 }}><PanelFirma path={docs[firmando.s.document_id]?.path} hashEsperado={firmando.s.hash_documento} onFirmar={async x => { const { error } = await supabase.rpc('firmar_interno', { p_firmante: firmando.f.id, p_firma: x.firma, p_hash: x.hash, p_ua: navigator.userAgent }); if (error) return error.message; registrar('Firmó electrónicamente', firmando.s.titulo); setFirmando(null); cargar() }} /></div></div></div>}
    </div>
  )
}

const Mini = ({ blob }) => { const [u, setU] = useState(); useEffect(() => { const x = URL.createObjectURL(blob); setU(x); return () => URL.revokeObjectURL(x) }, [blob]); return <img src={u} alt="" className="mini" /> }

function FormReporte({ r, cat, perfil, onClose }) {
  const [f, setF] = useState(r || { id: uuid(), proyecto_id: '', fecha: hoyStr(), hora: new Date().toTimeString().slice(0, 5), ubicacion: null, clima: '', personal: '', equipos: [], actividades: '', observaciones: '', checklist: {}, dron: false, dron_checklist: {}, incidente: false, incidente_detalle: '', fotos: [] })
  const [msg, setMsg] = useState(''), [proc, setProc] = useState(false), cam = useRef(), gal = useRef()
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }))
  const ubic = async () => { setProc(true); const u = await ubicar(); setProc(false); if (u) setF(x => ({ ...x, ubicacion: u })); else setMsg('No se pudo obtener la ubicación. Revisa el permiso de ubicación del navegador.') }
  useEffect(() => { if (!r) ubic() }, [])
  const fotos = async files => {
    setProc(true); const u = await ubicar(8000), nuevas = []
    for (const file of files) nuevas.push({ id: uuid(), blob: await comprimir(file), lat: u?.lat ?? f.ubicacion?.lat ?? null, lng: u?.lng ?? f.ubicacion?.lng ?? null, at: new Date().toISOString(), pie: '' })
    setF(x => ({ ...x, fotos: [...x.fotos, ...nuevas] })); setProc(false)
  }
  const guardar = async enviar => {
    if (!f.proyecto_id) return setMsg('Elige el proyecto.'); if (!f.actividades.trim()) return setMsg('Describe las actividades realizadas.')
    await idbPoner({ ...f, estado: enviar ? 'pendiente' : 'borrador', error: null, user_id: perfil.id, autor: perfil.nombre || perfil.email, creado_at: f.creado_at || new Date().toISOString(), progreso: f.progreso || { fotos: {} } })
    avisarReportes(); if (enviar) sincronizarReportes(); onClose()
  }
  const chk = (lista, clave) => lista.map((x, i) => <label key={i} className="chk"><input type="checkbox" checked={!!f[clave][i]} onChange={e => setF(y => ({ ...y, [clave]: { ...y[clave], [i]: e.target.checked } }))} /> {x}</label>)
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{r ? 'Editar reporte de campo' : 'Nuevo reporte de campo'}</h3>
      <div className="frm">
        <label className="et2">Proyecto<select value={f.proyecto_id} onChange={set('proyecto_id')}><option value="">Elige el proyecto…</option>{cat.proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}</select></label>
        <label>Fecha<input type="date" value={f.fecha} onChange={set('fecha')} /></label><label>Hora<input type="time" value={f.hora} onChange={set('hora')} /></label>
        <label>Clima<select value={f.clima} onChange={set('clima')}><option value="">—</option>{CLIMAS.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Personal en campo<input value={f.personal} onChange={set('personal')} placeholder="Nombres" /></label>
      </div>
      <p>Ubicación: {f.ubicacion ? `${f.ubicacion.lat}, ${f.ubicacion.lng} (±${f.ubicacion.prec} m)` : 'Sin ubicación'} <button className="chip si" onClick={ubic}>Tomar ubicación</button></p>
      <b>Equipos usados</b><div className="plist">{cat.equipos.map(e => <label key={e.id} className="chk"><input type="checkbox" checked={f.equipos.includes(e.id)} onChange={x => setF(y => ({ ...y, equipos: x.target.checked ? [...y.equipos, e.id] : y.equipos.filter(i => i !== e.id) }))} /> {e.codigo} · {e.nombre}</label>)}{!cat.equipos.length && <small>Sin equipos cargados (se actualizan cuando abres la página con internet).</small>}</div>
      <label className="et">Actividades realizadas<textarea rows={4} value={f.actividades} onChange={set('actividades')} style={{ font: 'inherit', padding: 10, border: '1px solid var(--line)', borderRadius: 8 }} /></label>
      <label className="et">Observaciones y novedades<textarea rows={3} value={f.observaciones} onChange={set('observaciones')} style={{ font: 'inherit', padding: 10, border: '1px solid var(--line)', borderRadius: 8 }} /></label>
      <b>Lista de chequeo de seguridad</b>{chk(CHK_SEG, 'checklist')}
      <label className="chk"><b><input type="checkbox" checked={f.dron} onChange={e => setF({ ...f, dron: e.target.checked })} /> Hubo operación con dron</b></label>{f.dron && chk(CHK_DRON, 'dron_checklist')}
      <label className="chk"><b><input type="checkbox" checked={f.incidente} onChange={e => setF({ ...f, incidente: e.target.checked })} /> Hubo accidente o incidente</b></label>{f.incidente && <label className="et">¿Qué pasó?<input value={f.incidente_detalle} onChange={set('incidente_detalle')} /></label>}
      <b>Fotos ({f.fotos.length})</b>
      <div className="lnk"><button className="btn ghost" onClick={() => cam.current.click()}>Tomar foto</button><button className="btn ghost" onClick={() => gal.current.click()}>Elegir de la galería</button>{proc && <small>Procesando…</small>}</div>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={e => { fotos([...e.target.files]); e.target.value = '' }} /><input ref={gal} type="file" accept="image/*" multiple hidden onChange={e => { fotos([...e.target.files]); e.target.value = '' }} />
      <div className="fotos">{f.fotos.map(ft => <div key={ft.id}><Mini blob={ft.blob} /><input placeholder="Descripción" value={ft.pie} onChange={e => setF(y => ({ ...y, fotos: y.fotos.map(z => (z.id === ft.id ? { ...z, pie: e.target.value } : z)) }))} /><button className="x2" onClick={() => setF(y => ({ ...y, fotos: y.fotos.filter(z => z.id !== ft.id) }))}>× quitar</button></div>)}</div>
      {msg && <p className="msg">{msg}</p>}
      <div className="dact"><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn ghost" onClick={() => guardar(false)}>Guardar borrador</button><button className="btn" onClick={() => guardar(true)}>Guardar y enviar</button></div>
      <small>{navigator.onLine ? 'Se enviará ahora.' : 'Sin internet: se guarda en tu celular y se envía solo cuando vuelva la señal.'}</small>
    </div></div>
  )
}

function Campo({ perfil }) {
  const [l, setL] = useState([]), [edit, setEdit] = useState(null), [cat, setCat] = useState(leerCat()), [srv, setSrv] = useState([]), [prev, setPrev] = useState(null)
  const cargar = useCallback(async () => setL((await idbTodos()).sort((a, b) => (b.creado_at || '').localeCompare(a.creado_at || ''))), [])
  useEffect(() => {
    cargar(); window.addEventListener('geoteca-reportes', cargar); navigator.storage?.persist?.()
    refrescarCat().then(setCat)
    if (navigator.onLine) supabase.from('reportes_campo').select('id,fecha,hora,proyecto_id,actividades,pdf_document_id').order('created_at', { ascending: false }).limit(15).then(({ data }) => setSrv(data || []))
    return () => window.removeEventListener('geoteca-reportes', cargar)
  }, [cargar])
  const pn = id => { const p = cat.proyectos.find(x => x.id === id); return p ? `${p.codigo} · ${p.nombre}` : 'Proyecto' }
  const ESTADO = { borrador: ['borrador', 'Borrador'], pendiente: ['revision', navigator.onLine ? 'En cola' : 'Esperando internet'], enviando: ['revision', 'Enviando…'], error: ['borrador', 'Error'] }
  const verPdf = async id => { const { data } = await supabase.from('documents').select('*').eq('id', id).maybeSingle(); if (data) setPrev(data) }
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Reportes de campo</h2><p className="muted">Funcionan sin internet: se guardan en tu celular y se envían solos cuando vuelve la señal (con la página abierta).</p></div><button className="btn" onClick={() => setEdit({})}>+ Nuevo reporte</button></div>
      {l.length > 0 && <><h3 className="gt">En este celular ({l.length})</h3>
        {navigator.onLine && l.some(r => r.estado !== 'borrador') && <button className="btn ghost" onClick={() => sincronizarReportes()}>Enviar ahora</button>}
        {l.map(r => { const [c, t] = ESTADO[r.estado] || ESTADO.borrador; return <div key={r.id} className="com"><b>{pn(r.proyecto_id)}</b> · {r.fecha} {r.hora} <span className={'est ' + c}>{t}</span><small>{r.fotos.length} foto(s) · {r.actividades.slice(0, 80)}</small>{r.error && <small className="rojo">{r.error}</small>}
          <div className="lnk">{r.estado !== 'enviando' && <button className="chip si" onClick={() => setEdit(r)}>Editar</button>}{r.estado === 'borrador' && <button className="btn" onClick={async () => { await idbPoner({ ...r, estado: 'pendiente' }); avisarReportes(); sincronizarReportes() }}>Enviar</button>}
            {r.estado !== 'enviando' && <button className="chip no" onClick={async () => { if (await dlg.confirmar({ titulo: 'Eliminar reporte del celular', mensaje: '¿Eliminar este reporte del celular? No se podrá recuperar.', confirmarTexto: 'Eliminar', peligro: true, icono: 'trash' })) { await idbBorrar(r.id); avisarReportes(); toast.ok('Reporte eliminado') } }}>Eliminar</button>}</div></div> })}</>}
      <h3 className="gt">Enviados recientemente</h3>
      {!srv.length ? <Vacio ic="pin" t={navigator.onLine ? 'Aún no hay reportes enviados' : 'Se muestran cuando tengas internet'} /> : srv.map(r => <div key={r.id} className="apr"><b>{pn(r.proyecto_id)}</b> · {r.fecha} {r.hora} <small>{(r.actividades || '').slice(0, 100)}</small>{r.pdf_document_id && <button className="chip si" onClick={() => verPdf(r.pdf_document_id)}>Ver PDF</button>}</div>)}
      {edit && <FormReporte r={edit.id ? edit : null} cat={cat} perfil={perfil} onClose={() => setEdit(null)} />}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
    </div>
  )
}

function SinConexion({ onCampo }) {
  return <div className="panel solo"><div className="vacio"><b>Sin conexión a internet</b><p>Esta sección necesita internet. Puedes seguir llenando reportes de campo: se guardan en tu celular y se envían solos cuando vuelva la señal.</p><button className="btn" onClick={onCampo}>Ir a Reportes de campo</button></div></div>
}

function Grupos() {
  const [gs, setGs] = useState([]), [ms, setMs] = useState([]), [us, setUs] = useState([])
  const cargar = useCallback(async () => {
    const { data: g } = await supabase.from('grupos').select('*').order('nombre'); setGs(g || [])
    const { data: m } = await supabase.from('grupo_miembros').select('*'); setMs(m || [])
    const { data: u } = await supabase.from('profiles').select('id,nombre,email').eq('activo', true).order('nombre'); setUs(u || [])
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const crear = async () => { const n = await dlg.pedir({ titulo: 'Nueva área de trabajo', etiqueta: 'Nombre del área', placeholder: 'ej. Técnica, Administrativa, Talento Humano', requerido: true, confirmarTexto: 'Crear área', icono: 'users' }); if (!n?.trim()) return; const { error } = await supabase.from('grupos').insert({ nombre: n.trim() }); if (error) toast.error('No se pudo crear el área', error.message); else toast.ok('Área creada', n.trim()); cargar() }
  const marcar = async (g, u, on) => { if (on) await supabase.from('grupo_miembros').insert({ grupo_id: g.id, user_id: u.id }); else await supabase.from('grupo_miembros').delete().eq('grupo_id', g.id).eq('user_id', u.id); registrar(on ? 'Agregó a grupo' : 'Quitó de grupo', `${g.nombre}: ${u.nombre || u.email}`); cargar() }
  return (
    <div style={{ marginTop: 32 }}><div className="head"><div><h3 className="gt" style={{ margin: 0 }}>Áreas de trabajo</h3><p className="muted">Agrupa a las personas por dependencia y dale acceso a una carpeta privada a toda un área (clic derecho en la carpeta → Permisos y privacidad).</p></div><button className="btn" onClick={crear}>+ Nueva área</button></div>
      {!gs.length && <Vacio ic="users" t="Aún no hay áreas" d="Crea la primera, por ejemplo “Dirección Técnica / Operaciones”." />}
      {gs.map(g => <div key={g.id} className="com"><b>{g.nombre}</b> <button className="x2" onClick={async () => { if (await dlg.confirmar({ titulo: 'Eliminar área', mensaje: `¿Eliminar el área "${g.nombre}"?`, confirmarTexto: 'Eliminar', peligro: true, icono: 'users' })) { await supabase.from('grupos').delete().eq('id', g.id); toast.ok('Área eliminada'); cargar() } }}>× eliminar área</button>
        <div className="plist">{us.map(u => <label key={u.id} className="chk"><input type="checkbox" checked={ms.some(m => m.grupo_id === g.id && m.user_id === u.id)} onChange={e => marcar(g, u, e.target.checked)} /> {u.nombre || u.email}</label>)}</div></div>)}
    </div>
  )
}

function Drive({ perfil, q, inicio, irVista }) {
  const [folders, setFolders] = useState([]), [docs, setDocs] = useState([]), [cur, setCur] = useState(() => window.history.state?.f ?? null), [idx, setIdx] = useState(() => window.history.state?.i ?? 0), [listo, setListo] = useState(false)
  const [vista, setVista] = useState('grid'), [ft, setFt] = useState(''), [menu, setMenu] = useState(null), [nuevo, setNuevo] = useState(false)
  const [prev, setPrev] = useState(null), [share, setShare] = useState(null), [pend, setPend] = useState(null)
  const [over, setOver] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [rec, setRec] = useState(false), [uso, setUso] = useState(0), [perm, setPerm] = useState(null), [prog, setProg] = useState(null), [ficha, setFicha] = useState(null), [favs, setFavs] = useState(new Set())
  const drag = useRef(null), inp = useRef(), nvInp = useRef(), nvDoc = useRef(null), dirInp = useRef()

  const cargar = useCallback(async () => {
    const { data: f } = await supabase.from('folders').select('*').is('deleted_at', null).order('nombre'); setFolders(f || [])
    const { data: fv } = await supabase.from('favoritos').select('item_type,item_id'); setFavs(new Set((fv || []).map(x => x.item_type + x.item_id)))
    let qq = supabase.from('documents').select('*').order('nombre')
    qq = q ? qq.or(`nombre.ilike.%${q.replace(/[,(){}"]/g, '')}%,etiquetas.cs.{${q.toLowerCase().replace(/[,(){}"\s]/g, '')}}`) : rec ? supabase.from('documents').select('*').order('created_at', { ascending: false }).limit(30) : cur ? qq.eq('folder_id', cur) : qq.is('folder_id', null)
    const { data: d } = await qq.is('deleted_at', null); setDocs(d || []); setListo(true)
    const { data: u } = await supabase.from('documents').select('tamano'); setUso((u || []).reduce((a, x) => a + (x.tamano || 0), 0))
  }, [cur, q, rec])
  useEffect(() => { cargar() }, [cargar])
  useEffect(() => {
    const p = e => { setRec(false); setCur(e.state?.f ?? null); setIdx(e.state?.i ?? 0) }
    const c = () => { setMenu(null); setNuevo(false) }
    window.addEventListener('popstate', p); window.addEventListener('click', c)
    return () => { window.removeEventListener('popstate', p); window.removeEventListener('click', c) }
  }, [])
  const ir = id => { const i = (window.history.state?.i ?? 0) + 1; NAVH.max = i; window.history.pushState({ v: 'docs', f: id, i }, ''); setRec(false); setCur(id); setIdx(i) }

  useEffect(() => { if (inicio && inicio !== NAVH.ultimo) { NAVH.ultimo = inicio; ir(inicio.id) } }, [inicio])
  const descend = id => [id, ...folders.filter(f => f.parent_id === id).flatMap(f => descend(f.id))]
  const actual = folders.find(x => x.id === cur)
  const ruta = []; for (let f = actual; f; f = folders.find(x => x.id === f.parent_id)) ruta.unshift(f)
  const subs = rec && !q ? [] : q ? folders.filter(f => f.nombre.toLowerCase().includes(q.toLowerCase())) : folders.filter(f => f.parent_id === cur)
  const lista = docs.filter(d => !ft || d.categoria === ft)

  const crearCarpeta = async () => {
    const nombre = await dlg.pedir({ titulo: 'Nueva carpeta', etiqueta: 'Nombre de la carpeta o proyecto', requerido: true, confirmarTexto: 'Crear', icono: 'folder' }); if (!nombre?.trim()) return
    const { error } = await supabase.from('folders').insert({ nombre: nombre.trim(), parent_id: cur, created_by: perfil.id })
    if (error) setMsg(error.message); else toast.ok('Carpeta creada', nombre.trim()); cargar()
  }
  const crearProyecto = async () => {
    const pr = await pedirProyecto(); if (!pr) return
    const { cliente, nombre } = pr
    const { data, error } = await crearProyectoCompleto(cur, folders.filter(f => f.parent_id === cur).map(f => f.nombre), perfil, cliente, nombre)
    if (error) return setMsg(error.message)
    await cargar(); ir(data.id)
  }
  const alternarFav = async (t, x) => {
    if (favs.has(t + x.id)) await supabase.from('favoritos').delete().eq('item_type', t).eq('item_id', x.id)
    else await supabase.from('favoritos').insert({ item_type: t, item_id: x.id, user_id: perfil.id })
    cargar()
  }
  const enviar = async (file, path, nombre) => {
    setProg({ nombre, pct: 0 })
    try {
      if (file.size > 6 * 1024 * 1024) return await subirGrande(file, path, pct => setProg({ nombre, pct }))
      const { error } = await supabase.storage.from('documentos').upload(path, file); return error
    } catch (e) { return { message: 'No se pudo subir: ' + (e.message || e) } } finally { setProg(null) }
  }
  const nuevaVersion = async file => {
    const d = nvDoc.current; if (!file || !d) return
    const pt = (d.version || '1.0').split('.'); pt[pt.length - 1] = String((parseInt(pt[pt.length - 1]) || 0) + 1)
    const ver = await dlg.pedir({ titulo: 'Subir nueva versión', mensaje: d.nombre, etiqueta: 'Número de la nueva versión', valorInicial: pt.join('.'), requerido: true, confirmarTexto: 'Subir versión', icono: 'download' }); if (!ver?.trim()) return
    setBusy(true); setMsg('')
    const path = `${d.folder_id || 'raiz'}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`
    const ue = await enviar(file, path, file.name); if (ue) { setBusy(false); return setMsg(ue.message) }
    await supabase.from('document_versions').insert({ document_id: d.id, version: d.version, path: d.path, tamano: d.tamano, nombre: d.nombre, created_by: perfil.id })
    const { error } = await supabase.from('documents').update({ path, tamano: file.size, tipo: file.type, version: ver.trim(), estado: 'borrador' }).eq('id', d.id)
    if (error) setMsg(error.message); else registrar('Subió nueva versión', `${d.nombre} → v${ver.trim()}`)
    setBusy(false); cargar()
  }
  const bajarZip = async f => {
    setMsg('Preparando ZIP…')
    const ids = descend(f.id)
    const { data } = await supabase.from('documents').select('*').in('folder_id', ids).is('deleted_at', null)
    if (!data?.length) return setMsg('La carpeta no tiene archivos.')
    const total = data.reduce((a, d) => a + (d.tamano || 0), 0)
    if (total > 500 * 1048576 && !(await dlg.confirmar({ titulo: 'ZIP de gran tamaño', mensaje: `El ZIP pesa ${fmt(total)} y puede ser lento o fallar en el navegador. ¿Continuar?`, confirmarTexto: 'Continuar', icono: 'download' }))) return setMsg('')
    try {
      await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip')
      const zip = new window.JSZip(); let n = 0
      const ruta = id => { const r = []; for (let x = folders.find(y => y.id === id); x && x.id !== f.parent_id; x = folders.find(y => y.id === x.parent_id)) r.unshift(x.nombre); return r.join('/') }
      for (const d of data) {
        const u = await signed(d.path); if (!u) continue
        zip.file(`${ruta(d.folder_id)}/${d.nombre}`, await (await fetch(u)).blob()); setMsg(`Armando ZIP… ${++n}/${data.length}`)
      }
      const out = await zip.generateAsync({ type: 'blob' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(out); a.download = `${f.nombre}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      registrar('Descargó carpeta en ZIP', f.nombre); setMsg('')
    } catch { setMsg('No se pudo armar el ZIP. Prueba con una carpeta más pequeña.') }
  }
  const exportarMaestro = async () => {
    setMsg('Generando listado maestro…')
    const { data } = await supabase.from('documents').select('*').is('deleted_at', null).order('nombre')
    try { await cargarLib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX') } catch { return setMsg('No se pudo cargar el generador de Excel.') }
    const ruta = id => { const r = []; for (let x = folders.find(y => y.id === id); x; x = folders.find(y => y.id === x.parent_id)) r.unshift(x.nombre); return r.join(' / ') || 'Raíz' }
    const filas = (data || []).map(d => ({ 'Código': d.codigo || '', Documento: d.nombre, Tipo: d.categoria || '', 'Versión': d.version, Estado: ESTADOS[d.estado] || d.estado, Carpeta: ruta(d.folder_id), 'Subido por': d.uploaded_by_nombre || '', Fecha: fecha(d.created_at), 'Tamaño (KB)': Math.ceil((d.tamano || 0) / 1024) }))
    const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(filas), 'Listado maestro')
    window.XLSX.writeFile(wb, `Listado-Maestro_${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.xlsx`)
    registrar('Exportó listado maestro', `${filas.length} documentos`); setMsg('')
  }
  const subirCarpeta = async lista => {
    const files = [...lista]; if (!files.length) return
    setBusy(true); setMsg(''); const mapa = new Map([['', cur]]); let n = 0
    const asegurar = async partes => {
      let ruta = '', padre = cur
      for (const nombre of partes) {
        ruta += '/' + nombre
        if (!mapa.has(ruta)) {
          const ex = folders.find(f => f.parent_id === padre && f.nombre === nombre)
          if (ex) mapa.set(ruta, ex.id)
          else { const { data, error } = await supabase.from('folders').insert({ nombre, parent_id: padre, created_by: perfil.id }).select().single(); if (error) throw error; mapa.set(ruta, data.id) }
        }
        padre = mapa.get(ruta)
      }
      return padre
    }
    try {
      for (const file of files) {
        const carpeta = await asegurar(file.webkitRelativePath.split('/').slice(0, -1))
        const path = `${carpeta || 'raiz'}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`
        const ue = await enviar(file, path, file.name); if (ue) { setMsg(ue.message); continue }
        const { error } = await supabase.from('documents').insert({ folder_id: carpeta, nombre: file.name, path, tamano: file.size, tipo: file.type, categoria: detectar(file.name), uploaded_by: perfil.id, uploaded_by_nombre: perfil.nombre || perfil.email })
        if (error) setMsg(error.message); else n++
      }
    } catch (e) { setMsg(e.message) }
    setBusy(false); registrar('Subió carpeta', `${files[0].webkitRelativePath.split('/')[0]} (${n} archivos)`); cargar()
  }
  const preparar = files => files.length && setPend(files.map(file => ({ file, tipo: detectar(file.name) })))
  const subir = async arr => {
    setPend(null); setBusy(true); setMsg('')
    for (const { file, tipo } of arr) {
      const path = `${cur || 'raiz'}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`
      const ue = await enviar(file, path, file.name); if (ue) { setMsg(ue.message); continue }
      const { error } = await supabase.from('documents').insert({ folder_id: cur, nombre: file.name, path, tamano: file.size, tipo: file.type, categoria: tipo, uploaded_by: perfil.id, uploaded_by_nombre: perfil.nombre || perfil.email })
      if (error) setMsg(error.message); else registrar('Subió', file.name)
    }
    setBusy(false); cargar()
  }
  const descargar = async d => { const u = await signed(d.path, d.nombre); if (u) { registrar('Descargó', d.nombre); window.open(u, '_blank') } }
  const renombrar = async (t, x) => { const n = await dlg.pedir({ titulo: t === 'f' ? 'Renombrar carpeta' : 'Renombrar archivo', etiqueta: 'Nuevo nombre', valorInicial: x.nombre, seleccionarNombre: t === 'd', requerido: true, confirmarTexto: 'Renombrar', icono: 'pen' }); if (!n?.trim()) return; await supabase.from(t === 'f' ? 'folders' : 'documents').update({ nombre: n.trim() }).eq('id', x.id); toast.ok('Nombre actualizado'); cargar() }
  const colorear = async (f, c) => { await supabase.from('folders').update({ color: c }).eq('id', f.id); setMenu(null); cargar() }
  const borrar = async (t, x) => {
    if (!(await dlg.confirmar({ titulo: 'Enviar a la papelera', mensaje: `¿Enviar "${x.nombre}" a la papelera?${t === 'f' ? ' Se incluye todo su contenido.' : ''} Podrás restaurarlo.`, confirmarTexto: 'Enviar a la papelera', peligro: true, icono: 'trash' }))) return
    const ts = new Date().toISOString(); setMsg('')
    if (t === 'd') { const { error } = await supabase.from('documents').update({ deleted_at: ts }).eq('id', x.id); if (error) return setMsg(error.message) }
    else {
      const ids = descend(x.id)
      const { error } = await supabase.from('folders').update({ deleted_at: ts }).in('id', ids).is('deleted_at', null); if (error) return setMsg(error.message)
      await supabase.from('documents').update({ deleted_at: ts }).in('folder_id', ids).is('deleted_at', null)
      if (ids.includes(cur)) ir(x.parent_id)
    }
    registrar('Envió a la papelera', x.nombre); cargar()
  }
  const mover = async dest => {
    const d = drag.current; drag.current = null; if (!d) return
    if (d.tipo === 'f') { if (d.id === dest || descend(d.id).includes(dest)) return; await supabase.from('folders').update({ parent_id: dest }).eq('id', d.id) }
    else await supabase.from('documents').update({ folder_id: dest }).eq('id', d.id)
    cargar()
  }
  const dnd = id => ({ onDragOver: e => drag.current && e.preventDefault(), onDrop: e => { e.stopPropagation(); mover(id) } })
  const dz = {
    onDragOver: e => { if (!drag.current && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }, onDragLeave: () => setOver(false),
    onDrop: e => { setOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); preparar([...e.dataTransfer.files]) } }
  }
  const item = (t, x) => {
    const f = t === 'f'
    return (
      <div key={t + x.id} className="it" draggable onDragStart={e => { drag.current = { tipo: t, id: x.id }; e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => { drag.current = null }}
        onClick={() => (f ? ir(x.id) : setPrev(x))} onContextMenu={e => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, t, i: x }) }} {...(f ? dnd(x.id) : {})}>
        <div className="ic">{f ? <FolderIcon c={x.color} /> : <FileIcon n={x.nombre} />}</div>
        <div className="nm" title={x.nombre}>{x.nombre}{x.restringida && <span className="lockic" title="Carpeta privada"><Ico n="lock" size={13} /></span>}{favs.has(t + x.id) ? ' ★' : ''}{!f && x.estado && x.estado !== 'vigente' && <span className={'est ' + x.estado}>{ESTADOS[x.estado]}</span>}{!f && (x.etiquetas || []).slice(0, 2).map(g => <span key={g} className="tg">#{g}</span>)}{!f && x.vence_at && (() => { const [c, tx] = semaforo(x.vence_at); return c !== 'verde' ? <span className={'sem ' + c}>Vence: {tx}</span> : null })()}</div>
        <div className="meta">{f ? 'Carpeta' : x.categoria || '—'}</div><div className="meta">{f ? '' : fmt(x.tamano)}</div><div className="meta">{f ? '' : x.uploaded_by_nombre}</div><div className="meta">{fecha(x.created_at)}</div>
        <button className="dots" aria-label="Más opciones" onClick={e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: r.left - 140, y: r.bottom, t, i: x }) }}>⋮</button>
      </div>
    )
  }

  return (
    <div className="drive">
      <aside className="side">
        <div style={{ position: 'relative' }}>
          <button className="nuevo" onClick={e => { e.stopPropagation(); setNuevo(!nuevo) }}><span>＋</span> Nuevo</button>
          {nuevo && <div className="pop" onClick={e => e.stopPropagation()}>
            <button onClick={() => { setNuevo(false); crearProyecto() }}>Nuevo proyecto (estructura estándar)</button>
            <button onClick={() => { setNuevo(false); crearCarpeta() }}>Nueva carpeta</button>
            <button onClick={() => { setNuevo(false); inp.current.click() }}>Subir archivos</button>
            <button onClick={() => { setNuevo(false); dirInp.current.click() }}>Subir carpeta completa</button></div>}
          <input ref={inp} type="file" multiple hidden onChange={e => { preparar([...e.target.files]); e.target.value = '' }} />
          <input ref={nvInp} type="file" hidden onChange={e => { nuevaVersion(e.target.files[0]); e.target.value = '' }} />
          <input ref={dirInp} type="file" webkitdirectory="" directory="" multiple hidden onChange={e => { subirCarpeta(e.target.files); e.target.value = '' }} />
        </div>
        <button className={'nav' + (!cur && !q && !rec ? ' on' : '')} onClick={() => ir(null)} {...dnd(null)}>Unidad de Ecogis</button>
        <button className={'nav' + (rec && !q ? ' on' : '')} onClick={() => setRec(true)}>Recientes</button>
        <button className="nav" onClick={() => irVista('fav')}>Destacados</button>
        <div className="sub">Dependencias</div>
        {folders.filter(f => !f.parent_id).map(f => <button key={f.id} className={'nav small' + (ruta[0]?.id === f.id ? ' on' : '')} onClick={() => ir(f.id)} {...dnd(f.id)}><i style={{ background: f.color || '#374845' }} />{f.nombre}</button>)}
        {perfil.rol === 'admin' && <button className="nav small" onClick={exportarMaestro}>Listado maestro (Excel)</button>}
        <div className="uso"><div className="barra"><i style={{ width: Math.min(100, (uso / 1073741824) * 100) + '%' }} /></div><small>{uso ? fmt(uso) : '0 KB'} usados de 1 GB</small></div>
      </aside>
      <main className={'panel' + (over ? ' over' : '')} {...dz}>
        <div className="bar">
          <div className="navb">
            <button disabled={idx < 1} onClick={() => window.history.back()} title="Atrás">←</button>
            <button disabled={idx >= NAVH.max} onClick={() => window.history.forward()} title="Adelante">→</button>
            <button disabled={!cur} onClick={() => ir(actual?.parent_id ?? null)} title="Subir un nivel">↑</button>
          </div>
          <div className="crumbs">
            {rec && !q ? <b>Archivos recientes</b> : q ? <b>Resultados para “{q}”</b> : <><button onClick={() => ir(null)} {...dnd(null)}>Unidad de Ecogis</button>
              {ruta.map(f => <span key={f.id}> › <button onClick={() => ir(f.id)} {...dnd(f.id)}>{f.nombre}</button></span>)}</>}
          </div>
          <select className="ftipo" value={ft} onChange={e => setFt(e.target.value)}><option value="">Todos los tipos</option>{TIPOS.map(t => <option key={t}>{t}</option>)}</select>
          <div className="seg"><button className={vista === 'list' ? 'on' : ''} onClick={() => setVista('list')} title="Lista">☰</button><button className={vista === 'grid' ? 'on' : ''} onClick={() => setVista('grid')} title="Cuadrícula">▦</button></div>
        </div>
        {busy && <p className="msg ok">{prog ? `Subiendo ${prog.nombre}… ${prog.pct}%` : 'Subiendo archivos…'}</p>}{msg && <p className="msg">{msg}</p>}
        {vista === 'list' && subs.length + lista.length > 0 && <div className="it head"><div /><div>Nombre</div><div>Tipo</div><div>Tamaño</div><div>Subido por</div><div>Fecha</div><div /></div>}
        <div className={vista}>{subs.map(f => item('f', f))}{lista.map(d => item('d', d))}</div>
        {!listo && <Esq grid={vista === 'grid'} filas={vista === 'grid' ? 8 : 5} />}
        {listo && subs.length + lista.length === 0 && <Vacio ic={q ? 'search' : 'folder'} t={q ? 'Sin resultados' : 'Aquí no hay nada todavía'} d={q ? 'Prueba con otro nombre.' : 'Arrastra archivos aquí o usa los botones.'}>{!q && <><button className="btn" onClick={() => inp.current?.click()}>Subir archivos</button><button className="btn ghost" onClick={crearCarpeta}>Nueva carpeta</button></>}</Vacio>}
        {over && <div className="drop">Suelta los archivos para subirlos</div>}
      </main>
      {menu && <div className="ctx" style={{ left: Math.min(menu.x, window.innerWidth - 200), top: Math.min(menu.y, window.innerHeight - 260) }} onClick={e => e.stopPropagation()}>
        <button onClick={() => { menu.t === 'f' ? ir(menu.i.id) : setPrev(menu.i); setMenu(null) }}>Abrir</button>
        <button onClick={() => { setShare(menu); setMenu(null) }}>Compartir</button>
        <button onClick={() => { alternarFav(menu.t, menu.i); setMenu(null) }}>{favs.has(menu.t + menu.i.id) ? 'Quitar de destacados' : 'Destacar'}</button>
        {menu.t === 'f' && perfil.rol === 'admin' && <button onClick={() => { setPerm(menu.i); setMenu(null) }}>Permisos y privacidad</button>}
        {menu.t === 'd' && <button onClick={() => { descargar(menu.i); setMenu(null) }}>Descargar</button>}
        {menu.t === 'd' && <button onClick={() => { setFicha(menu.i); setMenu(null) }}>Propiedades y versiones</button>}
        {menu.t === 'd' && <button onClick={() => { nvDoc.current = menu.i; nvInp.current.click(); setMenu(null) }}>Subir nueva versión</button>}
        {menu.t === 'f' && <button onClick={() => { bajarZip(menu.i); setMenu(null) }}>Descargar como ZIP</button>}
        <button onClick={() => { renombrar(menu.t, menu.i); setMenu(null) }}>Cambiar nombre</button>
        {menu.t === 'f' && <div className="sw">{COLORES.map(c => <button key={c} aria-label={'Color ' + c} style={{ background: c }} onClick={() => colorear(menu.i, c)} />)}</div>}
        <button className="rojo" onClick={() => { borrar(menu.t, menu.i); setMenu(null) }}>Enviar a la papelera</button>
      </div>}
      {prev && <Preview d={prev} onClose={() => setPrev(null)} />}
      {share && <Compartir t={share.t} i={share.i} perfil={perfil} onClose={() => setShare(null)} />}
      {perm && <Permisos f={perm} onClose={() => setPerm(null)} onChange={cargar} />}
      {ficha && <Ficha d={ficha} onClose={() => setFicha(null)} onChange={cargar} />}
      {pend && <div className="modal" onClick={() => setPend(null)}><div className="dlg" onClick={e => e.stopPropagation()}>
        <h3>Subir {pend.length} archivo{pend.length > 1 ? 's' : ''}</h3><p className="muted">El formato se reconoce solo. Cambia el tipo de documento si hace falta.</p>
        <div className="plist">{pend.map((p, k) => <div key={k} className="prow"><FileIcon n={p.file.name} /><div className="nm">{p.file.name}<small>{ext(p.file.name).toUpperCase() || 'Archivo'} · {fmt(p.file.size)}</small></div>
          <select value={p.tipo} onChange={e => setPend(pend.map((x, j) => (j === k ? { ...x, tipo: e.target.value } : x)))}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></div>)}</div>
        <div className="dact"><button className="btn ghost" onClick={() => setPend(null)}>Cancelar</button><button className="btn" onClick={() => subir(pend)}>Subir</button></div>
      </div></div>}
    </div>
  )
}

function AccesoUsuario({ u, onClose, onChange }) {
  const [gs, setGs] = useState([]), [mi, setMi] = useState([]), [fo, setFo] = useState([]), [ac, setAc] = useState([]), [fg, setFg] = useState([])
  const cargar = useCallback(async () => {
    const { data: g } = await supabase.from('grupos').select('*').order('nombre'); setGs(g || [])
    const { data: m } = await supabase.from('grupo_miembros').select('grupo_id').eq('user_id', u.id); setMi((m || []).map(x => x.grupo_id))
    const { data: f } = await supabase.from('folders').select('id,nombre,restringida').is('parent_id', null).is('deleted_at', null).order('nombre'); setFo(f || [])
    const { data: a } = await supabase.from('folder_access').select('folder_id').eq('user_id', u.id); setAc((a || []).map(x => x.folder_id))
    const { data: x } = await supabase.from('folder_access_grupos').select('*'); setFg(x || [])
  }, [u.id])
  useEffect(() => { cargar() }, [cargar])
  const area = async (g, on) => { if (on) await supabase.from('grupo_miembros').insert({ grupo_id: g.id, user_id: u.id }); else await supabase.from('grupo_miembros').delete().eq('grupo_id', g.id).eq('user_id', u.id); registrar(on ? 'Asignó área' : 'Quitó área', `${u.nombre || u.email}: ${g.nombre}`); cargar(); onChange() }
  const directo = async (f, on) => { if (on) await supabase.from('folder_access').insert({ folder_id: f.id, user_id: u.id }); else await supabase.from('folder_access').delete().eq('folder_id', f.id).eq('user_id', u.id); registrar(on ? 'Dio acceso a carpeta' : 'Quitó acceso a carpeta', `${u.nombre || u.email}: ${f.nombre}`); cargar() }
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={e => e.stopPropagation()}>
      <h3>{u.nombre || u.email}</h3><p className="muted">Define a qué áreas pertenece y a qué carpetas principales puede entrar.{u.rol === 'admin' ? ' Es administrador: ve todo.' : ''}</p>
      <h4 className="gt">Áreas (dependencias)</h4>{!gs.length && <p className="muted">Aún no hay áreas. Créalas abajo, en “Áreas de trabajo”.</p>}
      {gs.map(g => <label key={g.id} className="chk"><input type="checkbox" checked={mi.includes(g.id)} onChange={e => area(g, e.target.checked)} /> {g.nombre}</label>)}
      <h4 className="gt">Carpetas principales</h4>
      <table><tbody>{fo.map(f => { const via = fg.filter(x => x.folder_id === f.id && mi.includes(x.grupo_id)).map(x => gs.find(g => g.id === x.grupo_id)?.nombre).filter(Boolean)
        return <tr key={f.id}><td>{f.nombre}</td><td>{!f.restringida ? <span className="sem verde">Libre para todos</span> : via.length ? <span className="sem verde">Por área: {via.join(', ')}</span>
          : <label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={ac.includes(f.id)} onChange={e => directo(f, e.target.checked)} /> Acceso directo</label>}</td></tr> })}</tbody></table>
      <p className="muted">Para hacer privada una carpeta: Archivos → clic derecho → Permisos y privacidad.</p>
      <div className="dact"><button className="btn" onClick={onClose}>Listo</button></div>
    </div></div>
  )
}

function Usuarios({ perfil }) {
  const [users, setUsers] = useState([]), [ms, setMs] = useState([]), [gs, setGs] = useState([]), [sel, setSel] = useState(null), [vs, setVs] = useState([]), [fv, setFv] = useState(null)
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at'); setUsers(data || [])
    const { data: m } = await supabase.from('grupo_miembros').select('*'); setMs(m || [])
    const { data: g } = await supabase.from('grupos').select('*').order('nombre'); setGs(g || [])
    const { data: v } = await supabase.from('vinculaciones').select('*').order('fecha_inicio', { ascending: false }); setVs(v || [])
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const cambiar = async (id, c) => { await supabase.from('profiles').update(c).eq('id', id); cargar() }
  return (
    <div className="panel solo"><div className="head"><div><h2>Usuarios y áreas</h2><p className="muted">Quienes se registran quedan inactivos hasta que los actives. El acceso a carpetas se da por área o directamente.</p></div></div>
      <div className="tabla-w"><table><thead><tr><th>Persona</th><th>Rol</th><th>Áreas</th><th>Vinculación</th><th>Acceso</th><th /></tr></thead>
        <tbody>{users.map(u => <tr key={u.id}>
          <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Avatar u={u} size={34} /><div>{u.nombre || '—'}<small>{u.email}</small></div></div></td>
          <td><select disabled={u.id === perfil.id} value={u.rol} onChange={e => cambiar(u.id, { rol: e.target.value })}><option value="miembro">Miembro</option><option value="admin">Administrador</option></select></td>
          <td>{u.rol === 'admin' ? <span className="muted">Todas</span> : ms.filter(m => m.user_id === u.id).map(m => gs.find(g => g.id === m.grupo_id)?.nombre).filter(Boolean).join(', ') || <span className="muted">Sin área</span>}</td>
          <td>{(() => { const v = vs.find(x => x.user_id === u.id && !x.fecha_fin) || vs.find(x => x.user_id === u.id); return <button className={'chip ' + (v ? 'si' : 'no')} onClick={() => setFv(v || { user_id: u.id, nombre: u.nombre || '' })}>{v ? `${ETQ_VINC[v.tipo_vinculacion]}${v.fecha_fin ? ' (terminada)' : ''}` : 'Sin registrar · agregar'}</button> })()}</td>
          <td><button className={'chip ' + (u.activo ? 'si' : 'no')} disabled={u.id === perfil.id} onClick={() => cambiar(u.id, { activo: !u.activo })}>{u.activo ? 'Activo' : 'Inactivo · activar'}</button></td>
          <td><button className="btn ghost" onClick={() => setSel(u)}>Áreas y carpetas</button></td></tr>)}</tbody></table></div>
      <Grupos />{sel && <AccesoUsuario u={sel} onClose={() => setSel(null)} onChange={cargar} />}
      {fv && <FormVinculacion v={fv} usuarios={users.filter(x => x.activo).map(x => ({ id: x.id, nombre: x.nombre, email: x.email }))} onClose={() => setFv(null)} onChange={cargar} />}
    </div>
  )
}

function MiCuenta({ perfil, onPerfil, onSeg }) {
  const [n, setN] = useState(null), [msg, setMsg] = useState(''), foto = useRef()
  useEffect(() => { supabase.from('documents').select('id', { count: 'exact', head: true }).eq('uploaded_by', perfil.id).then(({ count }) => setN(count)) }, [perfil.id])
  const cambiarFoto = async file => {
    if (!file) return; setMsg('Subiendo foto…')
    try {
      const blob = await recortarCuadrado(file), path = `${perfil.id}/${Date.now()}.jpg`
      const up = await supabase.storage.from('avatares').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error
      const { error } = await supabase.rpc('actualizar_mi_perfil', { p_nombre: perfil.nombre, p_avatar: path }); if (error) throw error
      if (perfil.avatar) supabase.storage.from('avatares').remove([perfil.avatar])
      onPerfil({ avatar: path }); setMsg('')
    } catch (e) { setMsg('No se pudo cambiar la foto: ' + (e.message || e)) }
  }
  const cambiarNombre = async () => { const v = await dlg.pedir({ titulo: 'Editar nombre', etiqueta: 'Tu nombre', valorInicial: perfil.nombre || '', requerido: true, confirmarTexto: 'Guardar', icono: 'users' }); if (!v?.trim()) return; const { error } = await supabase.rpc('actualizar_mi_perfil', { p_nombre: v.trim(), p_avatar: null }); if (!error) { onPerfil({ nombre: v.trim() }); toast.ok('Nombre actualizado') } }
  return (
    <div className="acct" onClick={e => e.stopPropagation()}>
      <div className="acct-top"><Avatar u={perfil} size={52} /><div><b>{perfil.nombre || 'Sin nombre'}</b><span>{perfil.email}</span></div></div>
      <div className="kv"><span>Rol</span><b>{perfil.rol === 'admin' ? 'Administrador' : 'Miembro'}</b></div>
      <div className="kv"><span>Archivos subidos</span><b>{n ?? '…'}</b></div><div className="kv"><span>Miembro desde</span><b>{fecha(perfil.created_at)}</b></div>
      <input ref={foto} type="file" accept="image/*" hidden onChange={e => { cambiarFoto(e.target.files[0]); e.target.value = '' }} />
      <button className="mi" onClick={() => foto.current.click()}>Cambiar foto</button><button className="mi" onClick={cambiarNombre}>Editar nombre</button>
      <button className="mi" onClick={onSeg}>Verificación en dos pasos</button><button className="mi rojo" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
      {msg && <p className="msg">{msg}</p>}
    </div>
  )
}

function Accesos({ perfil }) {
  const [l, setL] = useState([])
  const cargar = useCallback(async () => { const { data } = await supabase.from('links').select('*').order('orden'); setL(data || []) }, [])
  useEffect(() => { cargar() }, [cargar])
  const admin = perfil.rol === 'admin'
  const agregar = async () => {
    const fm = await dlg.form({ titulo: 'Agregar acceso rápido', icono: 'link', confirmarTexto: 'Agregar', campos: [{ k: 'nombre', etiqueta: 'Nombre del acceso', placeholder: 'ej. Página de la empresa', requerido: true }, { k: 'url', etiqueta: 'Dirección web', placeholder: 'https://…', requerido: true }, { k: 'grupo', etiqueta: 'Grupo', placeholder: 'ej. Empresa, Contratación, Impuestos DIAN', valorInicial: 'Empresa' }] }); if (!fm) return
    const nombre = fm.nombre; let url = fm.url
    if (!/^https?:\/\//i.test(url.trim())) url = 'https://' + url.trim()
    const grupo = (fm.grupo || '').trim() || 'Otros'
    await supabase.from('links').insert({ nombre: nombre.trim(), url: url.trim(), grupo: grupo.trim(), orden: 100 + l.length }); toast.ok('Acceso agregado', nombre.trim()); cargar()
  }
  const quitar = async x => { if (await dlg.confirmar({ titulo: 'Quitar acceso', mensaje: `¿Quitar "${x.nombre}"?`, confirmarTexto: 'Quitar', peligro: true, icono: 'link' })) { await supabase.from('links').delete().eq('id', x.id); toast.ok('Acceso eliminado'); cargar() } }
  const grupos = [...new Set(l.map(x => x.grupo))]
  const pal = ['#2a2aff', '#00a6cc', '#374845', '#8e24aa', '#e37400', '#2e7d32', '#c2185b']
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Accesos rápidos</h2><p className="muted">Las páginas y trámites que usa Ecogis Geomatic, en un solo lugar.</p></div>
        {admin && <button className="btn" onClick={agregar}>+ Agregar acceso</button>}</div>
      {grupos.map((g, k) => <div key={g}><h3 className="gt">{g}</h3>
        <div className="links">{l.filter(x => x.grupo === g).map(x =>
          <a key={x.id} className="lk" href={x.url} target="_blank" rel="noopener noreferrer">
            <span className="lki" style={{ background: pal[k % pal.length] }}>{x.nombre[0]}</span>
            <span><b>{x.nombre}</b><small>{x.descripcion}</small></span>
            {admin && <button className="x" title="Quitar" onClick={e => { e.preventDefault(); quitar(x) }}>×</button>}
          </a>)}</div></div>)}
    </div>
  )
}

// ================= CERTIFICADOS LABORALES (migración 13) =================
const PDFLIB_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js'
const ETQ_CERT = { solicitado: 'Solicitado', borrador: 'Borrador', pendiente_firma: 'Pendiente de firma', firmado: 'Firmado', anulado: 'Anulado' }
const clsCert = e => (e === 'firmado' ? '' : e === 'anulado' ? 'obsoleto' : e === 'pendiente_firma' || e === 'solicitado' ? 'revision' : 'borrador')
const ETQ_VINC = { empleado: 'Empleado directo', contratista: 'Contratista' }
const periodoV = v => `${fecha(v.fecha_inicio + 'T12:00:00')} → ${v.fecha_fin ? fecha(v.fecha_fin + 'T12:00:00') : 'vigente'}`
const soloDigitos = x => String(x || '').replace(/\D/g, '')
let logoCertCache = null
const logoParaPdf = async () => {
  if (logoCertCache) return logoCertCache
  try {
    const txt = await (await fetch(logo)).text(), vb = txt.match(/viewBox\s*=\s*["']([^"']+)["']/i)
    let asp = 3.2
    if (vb) { const p = vb[1].trim().split(/[\s,]+/).map(Number); if (p[2] > 0 && p[3] > 0) asp = p[2] / p[3] }
    const cw = 900, ch = Math.round(cw / asp), img = new Image()
    img.width = cw; img.height = ch; img.src = logo
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; cv.getContext('2d').drawImage(img, 0, 0, cw, ch)
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'))
    logoCertCache = { bytes: new Uint8Array(await blob.arrayBuffer()), asp }; return logoCertCache
  } catch { return null }
}
const armarCertPdf = async ({ snap, c, firmaPng, firmadoEn, vistaPrevia }) => {
  await cargarLib(PDFLIB_URL, 'PDFLib')
  const lg = await logoParaPdf(), url = `${window.location.origin}/?verificar=${c?.codigo || ''}`
  const qr = c?.codigo ? await matrizQR(url) : null
  return generarCertificadoPdf({ PDFLib: window.PDFLib, snap, consecutivo: c?.consecutivo || 'VISTA-PREVIA', codigo: c?.codigo, urlVerificacion: url, logoPng: lg?.bytes, logoAsp: lg?.asp, firmaPng, firmadoEn, qr, vistaPrevia })
}
const subirCertPdf = async (c, bytes, sufijo) => {
  const path = `certificados/${c.id}/${c.consecutivo}_${sufijo}_${Date.now()}.pdf`
  const up = await supabase.storage.from('documentos').upload(path, new Blob([bytes], { type: 'application/pdf' }), { contentType: 'application/pdf' })
  if (up.error) throw up.error; return path
}
const descargarBytes = (bytes, nombre) => {
  const u = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a')
  a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000)
}
const bajarCert = async (c, firmado) => {
  const path = firmado ? c.path_firmado : c.path_pdf, u = await signed(path, nombreArchivoCertificado(c.snapshot, c.consecutivo, firmado))
  if (u) window.open(u, '_blank'); else toast.error('No se pudo abrir el archivo')
}

const iniciales = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase()
const COLORES_AV = ['#2338d8', '#009ec7', '#374845', '#7a4bd8', '#c2410c', '#0f766e']
function Persona({ nombre, sub }) {
  const h = [...String(nombre || '')].reduce((a, c) => a + c.charCodeAt(0), 0)
  return <div className="cx-person"><span className="cx-av" style={{ background: COLORES_AV[h % COLORES_AV.length] }}>{iniciales(nombre)}</span><div><b>{nombre}</b>{sub && <small>{sub}</small>}</div></div>
}
const PillV = ({ t }) => <span className={'cx-pill ' + (t === 'empleado' ? 'emp' : 'con')}>{ETQ_VINC[t]}</span>
const ESTILO_CERT = { solicitado: 'info', borrador: '', pendiente_firma: 'wait', firmado: 'ok', anulado: 'bad' }
const EstadoCert = ({ e }) => <span className={'cx-st ' + ESTILO_CERT[e]}>{ETQ_CERT[e]}</span>
const Kpi = ({ ic, n, t, tono = '' }) => <div className={'cx-kpi ' + tono}><i><Ico n={ic} size={19} /></i><div><b>{n}</b><span>{t}</span></div></div>
const Menu = ({ children }) => <details className="cx-menu"><summary aria-label="Más acciones">⋯</summary><div onClick={e => e.currentTarget.parentElement.removeAttribute('open')}>{children}</div></details>
const useCerrarMenus = () => useEffect(() => { const h = e => document.querySelectorAll('.cx-menu[open]').forEach(d => { if (!d.contains(e.target)) d.removeAttribute('open') }); document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [])
const kb = b => (b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB')
const extArch = nom => (String(nom).split('.').pop() || '').toUpperCase().slice(0, 4)
const claseExt = nom => (/^(DOC|DOCX)$/.test(extArch(nom)) ? 'doc' : /^(XLS|XLSX|CSV)$/.test(extArch(nom)) ? 'xls' : /^(PNG|JPG|JPEG|WEBP)$/.test(extArch(nom)) ? 'img' : '')

// Marco común de los diálogos: encabezado con icono, cuerpo con scroll y pie fijo
function Dlg({ ic = 'cert', titulo, sub, ancho = 720, z, onClose, foot, children }) {
  return (
    <div className="modal" style={z ? { zIndex: z } : undefined} onClick={e => { e.stopPropagation(); onClose() }}>
      <div className="dlg cx-dlg" style={{ width: `min(${ancho}px,100%)` }} onClick={e => e.stopPropagation()}>
        <div className="cx-dh"><span className="cx-dic"><Ico n={ic} size={20} /></span><div><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div><button className="cx-x" aria-label="Cerrar" onClick={onClose}>×</button></div>
        <div className="cx-db">{children}</div>
        {foot && <div className="cx-df">{foot}</div>}
      </div>
    </div>
  )
}

function VisorCert({ titulo, bytes, path, onClose, children }) {
  const [u, setU] = useState(null)
  useEffect(() => {
    let x = null
    if (bytes) { x = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); setU(x) } else if (path) signed(path).then(setU)
    return () => { if (x) URL.revokeObjectURL(x) }
  }, [bytes, path])
  return (
    <div className="modal" style={{ zIndex: 95 }} onClick={e => { e.stopPropagation(); onClose() }}><div className="pv" onClick={e => e.stopPropagation()}>
      <div className="pvh"><b>{titulo}</b><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{children} <button className="cx-b" onClick={onClose}>Cerrar</button></span></div>
      <div className="pvb">{u ? <iframe src={u} title={titulo} /> : <Cargando texto="Abriendo documento…" />}</div>
    </div></div>
  )
}

function FormVinculacion({ v, usuarios = [], onClose, onChange }) {
  const [f, setF] = useState({
    user_id: v?.user_id || '', nombre: v?.nombre || '', genero: v?.genero || 'M', tipo_documento: v?.tipo_documento || 'CC', documento: v?.documento || '',
    tipo_vinculacion: v?.tipo_vinculacion || 'empleado', cargo: v?.cargo || '', modalidad: v?.modalidad || '', numero_contrato: v?.numero_contrato || '', objeto: v?.objeto || '',
    fecha_inicio: v?.fecha_inicio || '', fecha_fin: v?.fecha_fin || '', dedicacion: v?.dedicacion || 'tiempo completo', valor_mensual: v?.valor_mensual ?? '', funciones: (v?.funciones || []).join('\n')
  })
  const [msg, setMsg] = useState(''), [gu, setGu] = useState(false), [ct, setCt] = useState(null)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const elegirUsuario = id => { const u = usuarios.find(x => x.id === id); setF({ ...f, user_id: id, nombre: f.nombre || u?.nombre || '' }) }
  const cambiarTipo = t => setF({ ...f, tipo_vinculacion: t, modalidad: MODALIDADES_VINC[t].includes(f.modalidad) ? f.modalidad : '' })
  const guardar = async () => {
    if (!f.nombre.trim() || !f.documento.trim() || !f.cargo.trim() || !f.fecha_inicio) return setMsg('Completa nombre, documento, cargo y fecha de inicio.')
    if (f.fecha_fin && f.fecha_fin < f.fecha_inicio) return setMsg('La fecha de terminación no puede ser anterior al inicio.')
    setGu(true); setMsg('')
    const d = {
      user_id: f.user_id || null, nombre: f.nombre.trim(), genero: f.genero, tipo_documento: f.tipo_documento, documento: f.documento.trim(), tipo_vinculacion: f.tipo_vinculacion,
      cargo: f.cargo.trim(), modalidad: f.modalidad || null, numero_contrato: f.numero_contrato.trim() || null, objeto: f.objeto.trim() || null, fecha_inicio: f.fecha_inicio, fecha_fin: f.fecha_fin || null,
      dedicacion: f.dedicacion, valor_mensual: f.valor_mensual === '' ? null : Number(soloDigitos(f.valor_mensual)), funciones: f.funciones.split('\n').map(x => x.trim()).filter(Boolean), updated_at: new Date().toISOString()
    }
    let fila = null, error
    if (v?.id) ({ error } = await supabase.from('vinculaciones').update(d).eq('id', v.id))
    else ({ data: fila, error } = await supabase.from('vinculaciones').insert({ ...d, created_by: ACTOR?.id }).select().single())
    if (error) { setGu(false); return setMsg(error.message) }
    registrar('Registró vinculación', f.nombre); onChange()
    if (fila && await dlg.confirmar({ titulo: 'Vinculación guardada', mensaje: 'Quieres generar ahora el contrato, con todas sus cláusulas según el tipo de vinculación?', confirmarTexto: 'Generar contrato', cancelarTexto: 'Más tarde', icono: 'cert' })) { setGu(false); setCt(fila); return }
    onClose()
  }
  const borrar = async () => {
    if (!(await dlg.confirmar({ titulo: 'Eliminar vinculación', mensaje: 'Solo se puede eliminar si no tiene certificados emitidos.', confirmarTexto: 'Eliminar', peligro: true, icono: 'trash' }))) return
    const { error } = await supabase.from('vinculaciones').delete().eq('id', v.id)
    if (error) return setMsg(/foreign key|violates/i.test(error.message) ? 'Tiene certificados emitidos; no se puede eliminar. Pon la fecha de terminación.' : error.message)
    onChange(); onClose()
  }
  const emp = f.tipo_vinculacion === 'empleado'
  return (<>
    <Dlg ic="users" titulo={v?.id ? 'Editar vinculación' : 'Nueva vinculación'} sub="De aquí salen los datos de los certificados, los contratos y los pagos." ancho={740} onClose={onClose}
      foot={<>{v?.id && <button className="cx-b" style={{ marginRight: 'auto', color: '#b3261e' }} onClick={borrar}>Eliminar</button>}{v?.id && <button className="btn ghost" onClick={() => setCt(v)}>Generar contrato</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={gu} onClick={guardar}>{gu ? 'Guardando…' : 'Guardar'}</button></>}>
      <div className="cx-sec">Tipo de vinculación</div>
      <div className="cx-opts">
        <button className={'cx-opt' + (emp ? ' on' : '')} onClick={() => cambiarTipo('empleado')}><b>Empleado directo</b><small>Contrato individual de trabajo</small></button>
        <button className={'cx-opt' + (!emp ? ' on' : '')} onClick={() => cambiarTipo('contratista')}><b>Contratista</b><small>Prestación de servicios o consultoría</small></button>
      </div>
      <div className="cx-sec">Persona</div>
      <div className="frm">
        <label className="et2">Cuenta en la página (opcional)<select value={f.user_id} onChange={e => elegirUsuario(e.target.value)}><option value="">Sin cuenta / persona externa</option>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select></label>
        <label className="et2">Nombre completo (como saldrá en el certificado)<input value={f.nombre} onChange={set('nombre')} /></label>
        <label>Género<select value={f.genero} onChange={set('genero')}><option value="M">Masculino (el señor)</option><option value="F">Femenino (la señora)</option></select></label>
        <label>Tipo de documento<select value={f.tipo_documento} onChange={set('tipo_documento')}>{Object.keys(TIPOS_DOC).map(k => <option key={k} value={k}>{TIPOS_DOC[k]}</option>)}</select></label>
        <label className="et2">Número de documento<input inputMode="numeric" value={f.documento} onChange={set('documento')} /></label>
      </div>
      <div className="cx-sec">Contrato</div>
      <div className="frm">
        <label>{emp ? 'Cargo' : 'Rol o perfil'}<input value={f.cargo} onChange={set('cargo')} placeholder={emp ? 'ej. Técnico topógrafo' : 'ej. Profesional SIG'} /></label>
        <label>{emp ? 'Tipo de contrato de trabajo' : 'Tipo de contrato'}<select value={f.modalidad} onChange={set('modalidad')}><option value="">—</option>{MODALIDADES_VINC[f.tipo_vinculacion].map(m => <option key={m}>{m}</option>)}</select></label>
        {!emp && <label className="et2">Número de contrato<input value={f.numero_contrato} onChange={set('numero_contrato')} placeholder="ej. PS-004-2026" /></label>}
        <label>Fecha de inicio<input type="date" value={f.fecha_inicio} onChange={set('fecha_inicio')} /></label>
        <label>Fecha de terminación (vacío = vigente)<input type="date" value={f.fecha_fin} onChange={set('fecha_fin')} /></label>
        <label>Dedicación<select value={f.dedicacion} onChange={set('dedicacion')}>{DEDICACIONES.map(d => <option key={d}>{d}</option>)}</select></label>
        <label>{emp ? 'Salario mensual' : 'Honorarios mensuales'} (COP)<input inputMode="numeric" value={f.valor_mensual} onChange={set('valor_mensual')} placeholder="No se imprime salvo que lo elijas" /></label>
        {!emp && <label className="et2">Objeto del contrato<textarea rows={2} value={f.objeto} onChange={set('objeto')} /></label>}
      </div>
      <div className="cx-sec">{emp ? 'Funciones' : 'Obligaciones y actividades'}</div>
      <p className="cx-hint">Una por línea. También se pueden ajustar al emitir cada certificado.</p>
      <div className="frm"><label className="et2"><textarea rows={5} value={f.funciones} onChange={set('funciones')} /></label></div>
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
    {ct && <ContratoDialog v={ct} onClose={() => { setCt(null); onClose() }} />}
  </>)
}

function EmitirCert({ vincs, v0, sol, firmantes, onClose, onListo }) {
  const [vid, setVid] = useState(v0?.id || sol?.vinculacion_id || vincs[0]?.id || ''), [f, setF] = useState(null), [msg, setMsg] = useState(''), [env, setEnv] = useState(false), [prev, setPrev] = useState(null)
  const v = vincs.find(x => x.id === vid)
  useEffect(() => {
    if (!v) return setF(null)
    setF({ cargo: v.cargo, modalidad: v.modalidad || '', numero_contrato: v.numero_contrato || '', objeto: v.objeto || '', dedicacion: v.dedicacion, funciones: (v.funciones || []).join('\n'), intro_funciones: '', sin_relacion_laboral: v.tipo_vinculacion === 'contratista', destinatario: '', incluye_valor: false, firmante_id: '' })
  }, [vid])
  const validos = v ? firmantes.filter(x => x.activo && !(x.user_id && x.user_id === v.user_id) && soloDigitos(x.documento) !== soloDigitos(v.documento)) : []
  const fir = f && (validos.find(x => x.id === f.firmante_id) || validos[0])
  const snap = v && f && fir ? armarSnapshot(v, { ...f, funciones: f.funciones.split('\n') }, fir) : null
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const plantilla = k => { const p = PLANTILLAS_FUNCIONES[k]; if (p) setF({ ...f, funciones: p.items.join('\n'), intro_funciones: p.intro }) }
  const revisar = () => { if (!snap) { setMsg(!fir ? 'No hay un firmante autorizado distinto de la persona certificada. Agrégalo en la pestaña Firmantes.' : 'Completa los datos.'); return false } if (!snap.funciones.length) { setMsg('Agrega al menos una función u obligación.'); return false } setMsg(''); return true }
  const vista = async () => { if (!revisar()) return; try { setPrev(await armarCertPdf({ snap, vistaPrevia: true })) } catch (e) { setMsg('No se pudo generar la vista previa: ' + (e.message || e)) } }
  const emitir = async () => {
    if (!revisar()) return
    setEnv(true)
    try {
      const { data, error } = await supabase.rpc('emitir_certificado', { p_id: sol?.id || null, p_vinculacion: v.id, p_snapshot: snap, p_destinatario: f.destinatario, p_incluye_valor: f.incluye_valor, p_firmante: fir.id })
      if (error) throw error
      const c = Array.isArray(data) ? data[0] : data
      const bytes = await armarCertPdf({ snap: c.snapshot, c }), path = await subirCertPdf(c, bytes, 'para-firma')
      const { data: d2, error: e2 } = await supabase.rpc('registrar_pdf_certificado', { p_id: c.id, p_tipo: 'borrador', p_path: path, p_tamano: bytes.length, p_hash: null, p_ua: navigator.userAgent })
      if (e2) throw e2
      registrar('Emitió certificado laboral', c.consecutivo); onListo(Array.isArray(d2) ? d2[0] : d2, bytes)
    } catch (e) { setMsg(e.message || String(e)); setEnv(false) }
  }
  const emp = v?.tipo_vinculacion === 'empleado'
  return (<>
    <Dlg ic="cert" titulo={emp === false ? 'Certificación contractual' : 'Certificado laboral'} sub="Revisa los datos, mira la vista previa y genera el certificado con su código de verificación." ancho={780} onClose={onClose}
      foot={vincs.length ? <><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn ghost" disabled={!snap} onClick={vista}>Vista previa</button><button className="btn" disabled={env || !snap} onClick={emitir}>{env ? 'Generando…' : 'Generar certificado'}</button></> : null}>
      {sol?.nota && <div className="cx-alert info"><b>Solicitud:</b> {sol.nota}</div>}
      {!vincs.length ? <Vacio ic="users" t="Aún no hay vinculaciones" d="Primero registra a la persona en la pestaña Personal." /> : <>
        <div className="cx-sec">Persona</div>
        <label className="et"><select value={vid} disabled={!!sol} onChange={e => setVid(e.target.value)}>{vincs.map(x => <option key={x.id} value={x.id}>{x.nombre} · {ETQ_VINC[x.tipo_vinculacion]} · {x.cargo}{x.fecha_fin ? ' (terminada)' : ''}</option>)}</select></label>
        {f && v && <>
          <div className="cx-sec">Datos del certificado</div>
          <div className="frm">
            <label>{emp ? 'Cargo' : 'Rol o perfil'}<input value={f.cargo} onChange={set('cargo')} /></label>
            <label>Dedicación<select value={f.dedicacion} onChange={set('dedicacion')}>{DEDICACIONES.map(d => <option key={d}>{d}</option>)}</select></label>
            <label className={emp ? '' : 'et2'}>Vinculación que dirá el certificado<select value={f.modalidad} onChange={set('modalidad')}><option value="">No mencionar el tipo de contrato</option>{[...new Set([...MODALIDADES_VINC[v.tipo_vinculacion], ...(f.modalidad ? [f.modalidad] : [])])].map(m => <option key={m} value={m}>{m}</option>)}</select></label>
            {!emp && <label>Número de contrato<input value={f.numero_contrato} onChange={set('numero_contrato')} /></label>}
            <label className={emp ? 'et2' : ''}>Dirigido a (opcional)<input value={f.destinatario} onChange={set('destinatario')} placeholder="Vacío = para los fines que estime pertinentes" /></label>
            {!emp && <label className="et2">Objeto del contrato (opcional)<textarea rows={2} value={f.objeto} onChange={set('objeto')} /></label>}
          </div>
          <div className="cx-sec">{emp ? 'Funciones' : 'Obligaciones y actividades'}</div>
          <div className="frm">
            <label className="et2">Plantilla<select value="" onChange={e => plantilla(e.target.value)}><option value="">Elegir una plantilla (reemplaza la lista)…</option>{Object.keys(PLANTILLAS_FUNCIONES).map(k => <option key={k}>{k}</option>)}</select></label>
            <label className="et2">Una por línea<textarea rows={6} value={f.funciones} onChange={set('funciones')} /></label>
            <label className="et2">Encabezado de la lista (opcional, ej. «funciones directivas y actividades técnicas»)<input value={f.intro_funciones} onChange={set('intro_funciones')} /></label>
          </div>
          <div className="cx-sec">Firma</div>
          <div className="frm"><label className="et2">Firma el certificado<select value={fir?.id || ''} onChange={set('firmante_id')}>{validos.map(x => <option key={x.id} value={x.id}>{x.nombre} · {x.cargo}{x.user_id ? '' : ' (firma fuera de la página)'}</option>)}</select></label></div>
          {!fir && <div className="cx-alert">No hay un firmante autorizado distinto de la persona certificada. Agrégalo en la pestaña Firmantes.</div>}
          <div className="cx-sec">Opciones</div>
          {!emp && <label className="cx-check"><input type="checkbox" checked={f.sin_relacion_laboral} onChange={set('sin_relacion_laboral')} /><span><b>Aclarar que no hay relación laboral</b><small>Agrega que la vinculación es contractual y no genera relación laboral.</small></span></label>}
          <label className="cx-check"><input type="checkbox" checked={f.incluye_valor} disabled={v.valor_mensual == null} onChange={set('incluye_valor')} /><span><b>Incluir {emp ? 'el salario mensual' : 'los honorarios mensuales'}</b><small>{v.valor_mensual == null ? 'No hay un valor registrado en la vinculación.' : `Se imprimirá $${miles(v.valor_mensual)}.`}</small></span></label>
        </>}
        {msg && <div className="cx-alert">{msg}</div>}
      </>}
    </Dlg>
    {prev && <VisorCert titulo="Vista previa (no tiene validez)" bytes={prev} onClose={() => setPrev(null)} />}
  </>)
}

function FirmarCert({ c, onClose, onListo }) {
  const [guardada, setGuardada] = useState(undefined), [nueva, setNueva] = useState(''), [redibujar, setRedibujar] = useState(false), [guardarFirma, setGuardarFirma] = useState(true), [ok, setOk] = useState(false), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  useEffect(() => { supabase.rpc('mi_firma').then(({ data }) => setGuardada(data || null)) }, [])
  const firmar = async () => {
    const png = redibujar || !guardada ? nueva : guardada
    if (!png) return setMsg('Dibuja o sube tu firma.'); if (!ok) return setMsg('Debes aceptar la declaración para firmar.')
    setEnv(true); setMsg('')
    try {
      const ahora = new Date(), bytes = await armarCertPdf({ snap: c.snapshot, c, firmaPng: png, firmadoEn: ahora }), path = await subirCertPdf(c, bytes, 'firmado')
      const { data, error } = await supabase.rpc('registrar_pdf_certificado', { p_id: c.id, p_tipo: 'firmado_app', p_path: path, p_tamano: bytes.length, p_hash: await sha256(bytes), p_ua: navigator.userAgent })
      if (error) throw error
      if (guardarFirma && (redibujar || !guardada) && nueva) await supabase.rpc('guardar_mi_firma', { p_png: nueva })
      registrar('Firmó certificado laboral', c.consecutivo); onListo(Array.isArray(data) ? data[0] : data, bytes)
    } catch (e) { setMsg(e.message || String(e)); setEnv(false) }
  }
  return (
    <Dlg ic="pen" titulo={`Firmar ${c.consecutivo}`} sub={`Certificado de ${c.snapshot?.nombre}. Al firmar se estampa tu firma, la fecha y el código de verificación.`} ancho={780} z={90} onClose={onClose}
      foot={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={env} onClick={firmar}>{env ? 'Firmando…' : 'Firmar certificado'}</button></>}>
      <div className="cx-sec">Documento</div>
      {c.path_pdf && <PdfEmbebido path={c.path_pdf} />}
      <div className="cx-sec">Tu firma</div>
      {guardada === undefined ? <Cargando texto="Cargando tu firma…" /> : <>
        {guardada && !redibujar ? <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}><img src={guardada} alt="Tu firma" style={{ maxWidth: 240, maxHeight: 90, border: '1px solid var(--line)', borderRadius: 10, padding: 8, background: '#fff' }} /><button className="cx-b" onClick={() => setRedibujar(true)}>Usar otra firma</button></div>
          : <div><FirmaInput onData={setNueva} /><label className="cx-check"><input type="checkbox" checked={guardarFirma} onChange={e => setGuardarFirma(e.target.checked)} /><span><b>Guardar para próximas veces</b><small>Se guarda en tu cuenta y solo se usa cuando tú firmas.</small></span></label></div>}
        <label className="cx-check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span><b>Declaración</b><small>Leí el certificado, su contenido es correcto y manifiesto mi voluntad de firmarlo por medios electrónicos. Autorizo el registro de fecha, hora y dirección IP como constancia.</small></span></label>
      </>}
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
  )
}
function PdfEmbebido({ path }) { const [u, setU] = useState(null); useEffect(() => { signed(path).then(setU) }, [path]); return u ? <iframe src={u} title="Certificado" className="pdfv" style={{ width: '100%', height: 260, border: '1px solid var(--line)', borderRadius: 10 }} /> : <Cargando texto="Cargando certificado…" /> }

function SubirFirmado({ c, onClose, onListo }) {
  const [arch, setArch] = useState(null), [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const subir = async () => {
    if (!arch) return setMsg('Elige el PDF firmado.'); if (!/\.pdf$/i.test(arch.name)) return setMsg('Debe ser un archivo PDF.')
    setEnv(true); setMsg('')
    try {
      const buf = await arch.arrayBuffer(), bytes = new Uint8Array(buf), path = await subirCertPdf(c, bytes, 'firmado-externo')
      const { data, error } = await supabase.rpc('registrar_pdf_certificado', { p_id: c.id, p_tipo: 'firmado_externo', p_path: path, p_tamano: bytes.length, p_hash: await sha256(buf), p_ua: navigator.userAgent })
      if (error) throw error
      registrar('Firmó certificado laboral', c.consecutivo + ' (firma externa)'); onListo(Array.isArray(data) ? data[0] : data)
    } catch (e) { setMsg(e.message || String(e)); setEnv(false) }
  }
  return (
    <Dlg ic="download" titulo="Subir certificado firmado" sub={`${c.consecutivo} · firmado a mano (escaneado) o con firma digital.`} ancho={520} z={90} onClose={onClose}
      foot={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={env} onClick={subir}>{env ? 'Subiendo…' : 'Marcar como firmado'}</button></>}>
      <p className="cx-hint">El PDF debe conservar el código de verificación impreso en el certificado.</p>
      <label className={'cx-slot' + (arch ? ' ok' : '')}><input type="file" accept="application/pdf" onChange={e => setArch(e.target.files[0] || null)} /><span className={'cx-ft'}>PDF</span><div><b>{arch ? arch.name : 'Elegir el PDF firmado'}</b><small>{arch ? kb(arch.size) : 'Solo archivos PDF'}</small></div><span className="cx-b">{arch ? 'Cambiar' : 'Elegir'}</span></label>
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
  )
}

function MiFirma({ onClose }) {
  const [png, setPng] = useState(''), [msg, setMsg] = useState('')
  const guardar = async () => { if (!png) return setMsg('Dibuja o sube tu firma.'); const { error } = await supabase.rpc('guardar_mi_firma', { p_png: png }); if (error) return setMsg(error.message); toast.ok('Firma guardada'); onClose() }
  return (
    <Dlg ic="pen" titulo="Mi firma" sub="Se guarda en tu cuenta y solo se usa cuando tú firmas un certificado." ancho={560} onClose={onClose}
      foot={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" onClick={guardar}>Guardar firma</button></>}>
      <FirmaInput onData={setPng} />{msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
  )
}

function FirmantesCert({ firmantes, onChange }) {
  const [us, setUs] = useState([]), [f, setF] = useState({ user_id: '', nombre: '', documento: '', cargo: '' }), [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('profiles').select('id,nombre,email').eq('activo', true).order('nombre').then(({ data }) => setUs(data || [])) }, [])
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const elegir = id => { const u = us.find(x => x.id === id); setF({ ...f, user_id: id, nombre: u?.nombre || f.nombre }) }
  const agregar = async () => {
    if (!f.nombre.trim() || !f.documento.trim() || !f.cargo.trim()) return setMsg('Completa nombre, documento y cargo.')
    const { error } = await supabase.from('certificados_firmantes').insert({ user_id: f.user_id || null, nombre: f.nombre.trim(), documento: f.documento.trim(), cargo: f.cargo.trim() })
    if (error) return setMsg(/duplicate|unique/i.test(error.message) ? 'Esa persona ya es firmante.' : error.message)
    setF({ user_id: '', nombre: '', documento: '', cargo: '' }); setMsg(''); onChange()
  }
  const alternar = async x => { await supabase.from('certificados_firmantes').update({ activo: !x.activo }).eq('id', x.id); onChange() }
  const quitar = async x => { if (!(await dlg.confirmar({ titulo: 'Quitar firmante', mensaje: `¿Quitar a ${x.nombre}? Los certificados ya emitidos no cambian.`, confirmarTexto: 'Quitar', peligro: true, icono: 'pen' }))) return; const { error } = await supabase.from('certificados_firmantes').delete().eq('id', x.id); if (error) return toast.error('No se pudo quitar', 'Tiene certificados asociados: desactívalo.'); onChange() }
  return (
    <div>
      <div className="cx-alert info">Aquí defines quién puede firmar certificados. Quien tiene cuenta firma dentro de la página; quien no, recibe el PDF para firmarlo a mano o con firma digital. La persona certificada nunca puede firmar su propio certificado.</div>
      {!firmantes.length ? <Vacio ic="pen" t="Aún no hay firmantes" d="Agrega a la persona que firmará los certificados." /> : <div className="cx-tw"><table className="cx-t"><thead><tr><th>Firmante</th><th>Firma</th><th>Estado</th><th /></tr></thead><tbody>
        {firmantes.map(x => <tr key={x.id}><td><Persona nombre={x.nombre} sub={`${x.cargo} · ${x.documento}`} /></td>
          <td>{x.user_id ? <span className={'cx-st ' + (x.tiene_firma ? 'ok' : 'wait')}>{x.tiene_firma ? 'Guardada' : 'Pendiente de registrar'}</span> : <span className="cx-st">Fuera de la página</span>}</td>
          <td><button className={'cx-st ' + (x.activo ? 'ok' : '')} style={{ border: 0, cursor: 'pointer' }} onClick={() => alternar(x)}>{x.activo ? 'Activo' : 'Inactivo'}</button></td>
          <td><div className="cx-acts"><button className="cx-b" style={{ color: '#b3261e' }} onClick={() => quitar(x)}>Quitar</button></div></td></tr>)}</tbody></table></div>}
      <div className="cx-sec" style={{ marginTop: 26 }}>Agregar firmante</div>
      <div className="frm">
        <label className="et2">Persona con cuenta (opcional)<select value={f.user_id} onChange={e => elegir(e.target.value)}><option value="">Sin cuenta (firma fuera de la página)</option>{us.filter(u => !firmantes.some(x => x.user_id === u.id)).map(u => <option key={u.id} value={u.id}>{u.nombre || u.email}</option>)}</select></label>
        <label>Nombre completo<input value={f.nombre} onChange={set('nombre')} /></label><label>Cédula<input inputMode="numeric" value={f.documento} onChange={set('documento')} /></label>
        <label className="et2">Cargo<input value={f.cargo} onChange={set('cargo')} placeholder="ej. Suplente del Representante Legal" /></label>
      </div>
      {msg && <div className="cx-alert">{msg}</div>}<button className="btn" onClick={agregar}>Agregar firmante</button>
    </div>
  )
}

function FirmaInput({ onData }) {
  const [modo, setModo] = useState('dibujar'), [img, setImg] = useState(''), [msg, setMsg] = useState('')
  const cambiar = m => { setModo(m); setImg(''); setMsg(''); onData('') }
  const subir = async e => {
    const f = e.target.files[0]; if (!f) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setMsg('Usa una imagen PNG, JPG o WEBP.')
    if (f.size > 6e6) return setMsg('La imagen pesa demasiado (máximo 6 MB).')
    try {
      const url = URL.createObjectURL(f), im = new Image(); im.src = url
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no })
      const k = Math.min(1, 600 / im.width, 220 / im.height), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k))
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h
      const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url)
      const d = cx.getImageData(0, 0, w, h), a = d.data   // el fondo blanco o gris claro del papel se vuelve transparente
      for (let i = 0; i < a.length; i += 4) { const lum = (a[i] + a[i + 1] + a[i + 2]) / 3; if (lum > 225) a[i + 3] = 0; else if (lum > 165) a[i + 3] = Math.round(a[i + 3] * (225 - lum) / 60) }
      cx.putImageData(d, 0, 0)
      const png = cv.toDataURL('image/png')
      if (png.length > 390000) return setMsg('La imagen es muy compleja. Usa una foto más simple o recortada a la firma.')
      setImg(png); onData(png); setMsg('')
    } catch { setMsg('No se pudo leer la imagen.') }
  }
  return (
    <div>
      <div className="cx-opts" style={{ gridTemplateColumns: '1fr 1fr', margin: '4px 0 12px' }}>
        <button className={'cx-opt' + (modo === 'dibujar' ? ' on' : '')} onClick={() => cambiar('dibujar')}><b>Dibujar</b><small>Con el mouse o el dedo</small></button>
        <button className={'cx-opt' + (modo === 'imagen' ? ' on' : '')} onClick={() => cambiar('imagen')}><b>Subir imagen</b><small>Foto o escaneo de tu firma</small></button>
      </div>
      {modo === 'dibujar' ? <Lienzo onData={onData} /> : <div>
        <p className="cx-hint">Usa una foto de tu firma en papel blanco, bien recortada y con buena luz. El fondo se quita automáticamente.</p>
        <label className={'cx-slot' + (img ? ' ok' : '')}><input type="file" accept="image/png,image/jpeg,image/webp" onChange={subir} /><span className="cx-ft img">IMG</span><div><b>{img ? 'Imagen cargada' : 'Elegir imagen de la firma'}</b><small>PNG, JPG o WEBP · máximo 6 MB</small></div><span className="cx-b">{img ? 'Cambiar' : 'Elegir'}</span></label>
        {img && <div style={{ marginTop: 10, padding: 14, border: '1px solid var(--line)', borderRadius: 12, background: 'repeating-conic-gradient(#f3f4f6 0% 25%, #fff 0% 50%) 50% / 16px 16px', textAlign: 'center' }}><img src={img} alt="Tu firma" style={{ maxWidth: '100%', maxHeight: 120 }} /></div>}
        {msg && <div className="cx-alert">{msg}</div>}</div>}
    </div>
  )
}

function ContratoDialog({ v, onClose }) {
  const emp = v.tipo_vinculacion === 'empleado', [x, setX] = useState(() => extraPorDefecto(v)), [paso, setPaso] = useState(1), [ed, setEd] = useState(null), [prev, setPrev] = useState(null), [msg, setMsg] = useState(''), [gen, setGen] = useState(false)
  const set = k => e => setX({ ...x, [k]: e.target.value })
  const validar = () => {
    if (!Number(soloDigitos(x.valor))) { setMsg(`Escribe ${emp ? 'el salario' : 'los honorarios'} mensual.`); return false }
    if (emp && sinContrato(v.modalidad)) { setMsg('Esta vinculación está registrada sin contrato de trabajo (cargo directivo). Si necesitas un contrato, cambia el tipo de contrato en la vinculación.'); return false }
    if (v.modalidad === 'a término fijo' && !v.fecha_fin) { setMsg('El contrato a término fijo necesita la fecha de terminación: edítala en la vinculación.'); return false }
    setMsg(''); return true
  }
  const base = () => bloquesAEditable(construirContrato(v, x).blocks)
  const irEditar = () => { if (validar()) { setEd(base()); setPaso(2) } }
  const restaurar = async () => { if (await dlg.confirmar({ titulo: 'Restaurar texto original', mensaje: 'Se perderán los cambios que hiciste en las cláusulas.', confirmarTexto: 'Restaurar', peligro: true, icono: 'cert' })) setEd(base()) }
  const cambiar = (i, texto) => setEd(ed.map((b, j) => (j === i ? { ...b, texto } : b)))
  const quitar = i => setEd(ed.filter((_, j) => j !== i))
  const mover = (i, d) => { const j = i + d; if (j < 0 || j >= ed.length || !['p', 'lista'].includes(ed[j].k)) return; const c = [...ed];[c[i], c[j]] = [c[j], c[i]]; setEd(c) }
  const agregar = () => { let f = ed.length - 1; while (f >= 0 && ed[f].k !== 'firmas') f--; const pos = Math.max(0, f - 1), c = [...ed]; c.splice(pos, 0, { k: 'p', texto: '**CLÁUSULA NUEVA. TÍTULO.** Escribe aquí el texto de la cláusula.' }); setEd(c) }
  const generar = async vista => {
    if (!validar()) return
    setGen(true); setMsg('')
    try {
      await cargarLib(PDFLIB_URL, 'PDFLib'); const lg = await logoParaPdf()
      const bytes = await generarContratoPdf({ PDFLib: window.PDFLib, v, x, logoPng: lg?.bytes, logoAsp: lg?.asp, vistaPrevia: vista, blocks: ed ? bloquesDesdeEditable(ed) : undefined })
      if (!vista) registrar('Generó contrato', `${v.nombre} · ${ETQ_VINC[v.tipo_vinculacion]}`)
      setPrev({ bytes, vista })
    } catch (e) { setMsg('No se pudo generar el contrato: ' + (e.message || e)) }
    setGen(false)
  }
  const etiqueta = t => { const m = String(t).match(/^\*\*(.+?)\*\*/); return m ? m[1].replace(/\.$/, '') : 'Párrafo' }
  const nota = <div className="cx-alert info" style={{ marginTop: 16 }}>Es una plantilla base según el tipo de contrato. Antes de firmarlo, que lo revise tu asesor jurídico, sobre todo el periodo de prueba, la jornada y las condiciones salariales.</div>
  let nCl = 0
  return (<>
    <Dlg ic="cert" z={85} ancho={840} titulo={emp ? 'Contrato individual de trabajo' : (/consultor/i.test(v.modalidad || '') ? 'Contrato de consultoría' : 'Contrato de prestación de servicios')}
      sub={`${v.nombre} · ${v.cargo} · ${v.modalidad || (emp ? 'a término indefinido' : 'prestación de servicios')}`} onClose={onClose}
      foot={paso === 1 ? <><button className="btn ghost" onClick={onClose}>Cerrar</button><button className="btn ghost" disabled={gen} onClick={() => generar(false)}>{gen ? 'Generando…' : 'Generar con el texto estándar'}</button><button className="btn" onClick={irEditar}>Revisar y editar cláusulas →</button></>
        : <><button className="btn ghost" style={{ marginRight: 'auto' }} onClick={() => setPaso(1)}>← Datos</button><button className="btn ghost" disabled={gen} onClick={() => generar(true)}>Vista previa</button><button className="btn" disabled={gen} onClick={() => generar(false)}>{gen ? 'Generando…' : 'Generar contrato'}</button></>}>
      <div className="cx-steps" style={{ margin: '0 -24px', padding: '12px 24px' }}>
        <div className={'cx-step ' + (paso === 1 ? 'on' : 'done')}><i>{paso === 1 ? 1 : '✓'}</i>Datos del contrato</div><span className="cx-step-line" />
        <div className={'cx-step ' + (paso === 2 ? 'on' : '')}><i>2</i>Cláusulas</div>
      </div>
      {paso === 1 && <>
        <p className="cx-hint" style={{ marginTop: 12 }}>Las cláusulas se arman solas según el tipo de contrato; completa los datos que faltan.</p>
        <div className="cx-sec">Firma y valor</div>
        <div className="frm">
          <label>Ciudad de suscripción<input value={x.ciudad} onChange={set('ciudad')} /></label><label>Fecha de suscripción<input type="date" value={x.fecha_suscripcion} onChange={set('fecha_suscripcion')} /></label>
          <label>{emp ? 'Salario mensual (COP)' : 'Honorarios mensuales (COP)'}<input inputMode="numeric" value={x.valor} onChange={set('valor')} /></label>
          {emp ? <label>Periodo de prueba (vacío = no se pacta)<input value={x.periodo_prueba} onChange={set('periodo_prueba')} /></label> : <label>Correo de {v.nombre.split(' ')[0]}<input value={x.correo} onChange={set('correo')} /></label>}
        </div>
        <div className="cx-sec">Lugar y contacto</div>
        <div className="frm">
          <label className="et2">Lugar de prestación / ejecución<input value={x.lugar_ejecucion} onChange={set('lugar_ejecucion')} /></label>
          <label>Dirección de {v.nombre.split(' ')[0]}<input value={x.direccion} onChange={set('direccion')} /></label><label>Teléfono<input value={x.telefono} onChange={set('telefono')} /></label>
          {emp && <label className="et2">Correo<input value={x.correo} onChange={set('correo')} /></label>}
          {emp && <label className="et2">Jornada (vacío = máxima legal vigente)<textarea rows={2} value={x.jornada} onChange={set('jornada')} placeholder="ej. De lunes a viernes de 7:30 a. m. a 5:30 p. m., con una hora de almuerzo." /></label>}
        </div>
        <div className="cx-sec">Pago y cláusulas extra</div>
        <div className="frm">
          <label className="et2">Forma de pago<textarea rows={2} value={x.forma_pago} onChange={set('forma_pago')} /></label>
          <label className="et2">Cláusulas adicionales (una por línea, opcional)<textarea rows={3} value={x.clausulas_extra} onChange={set('clausulas_extra')} /></label>
        </div>
        {nota}{msg && <div className="cx-alert">{msg}</div>}
      </>}
      {paso === 2 && ed && <>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '14px 0 4px', alignItems: 'center' }}><button className="cx-b" onClick={agregar}>+ Agregar cláusula</button><button className="cx-b" onClick={restaurar}>Restaurar texto original</button><span className="cx-hint" style={{ margin: '0 0 0 auto' }}>Usa **texto** para la negrita.</span></div>
        {ed.map((b, i) => b.k === 'datos' ? <div key={i} className="cx-clause fijo"><Ico n="list" size={18} /><div><b>Cuadro de datos del contrato</b>Se arma con los datos del paso anterior.</div></div>
          : b.k === 'firmas' ? <div key={i} className="cx-clause fijo"><Ico n="pen" size={18} /><div><b>Bloque de firmas de las dos partes</b>Siempre va al final.</div></div>
          : <div key={i} className="cx-clause">
            <div className="cx-clause-h"><span>{b.k !== 'titulo' && <em>{++nCl}</em>}{b.k === 'titulo' ? 'TÍTULO DEL CONTRATO' : b.k === 'lista' ? 'Lista (una por línea)' : etiqueta(b.texto)}</span>
              {b.k !== 'titulo' && <span style={{ display: 'flex', gap: 6 }}><button className="cx-mini" title="Subir" onClick={() => mover(i, -1)}>↑</button><button className="cx-mini" title="Bajar" onClick={() => mover(i, 1)}>↓</button><button className="cx-mini rojo" title="Quitar" onClick={() => quitar(i)}>×</button></span>}</div>
            {b.k === 'titulo' ? <input value={b.texto} onChange={e => cambiar(i, e.target.value)} /> : <textarea rows={Math.min(14, Math.max(3, Math.ceil(b.texto.length / 92)))} value={b.texto} onChange={e => cambiar(i, e.target.value)} />}</div>)}
        {nota}{msg && <div className="cx-alert">{msg}</div>}
      </>}
    </Dlg>
    {prev && <VisorCert titulo={prev.vista ? 'Vista previa (no tiene validez)' : 'Contrato listo para firmar'} bytes={prev.bytes} onClose={() => setPrev(null)}>{!prev.vista && <button className="cx-b pri" onClick={() => descargarBytes(prev.bytes, nombreArchivoContrato(v, x))}>Descargar PDF</button>}</VisorCert>}
  </>)
}

// ================= INFORMES PARA PAGO (migración 14) =================
const ETQ_PAGO = { enviado: 'En revisión', devuelto: 'Devuelto para corregir', aprobado: 'Aprobado · por pagar', pagado: 'Pagado', rechazado: 'Rechazado' }
const ESTILO_PAGO = { enviado: 'info', devuelto: 'wait', aprobado: 'teal', pagado: 'ok', rechazado: 'bad' }
const EstadoPago = ({ e }) => <span className={'cx-st ' + ESTILO_PAGO[e]}>{ETQ_PAGO[e]}</span>
const ETQ_SOPORTE = { informe: 'Informe de actividades', cuenta_cobro: 'Cuenta de cobro o factura', seguridad_social: 'Planilla de seguridad social', otro: 'Otro soporte', soporte_pago: 'Comprobante de pago' }
const rangoMesAnterior = () => { const h = new Date(Date.now() - 5 * 3600e3), y = h.getUTCFullYear(), m = h.getUTCMonth(); return [new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10), new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)] }
const nombreSeguro = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)
const rangoTxt = i => `${fecha(i.periodo_desde + 'T12:00:00')} → ${fecha(i.periodo_hasta + 'T12:00:00')}`
const subirSoportePago = async (vid, tipo, file) => {
  if (file.size > 20e6) throw new Error(`«${file.name}» pesa más de 20 MB.`)
  const path = `pagos/${vid}/${Date.now()}_${tipo}_${nombreSeguro(file.name)}`
  const up = await supabase.storage.from('documentos').upload(path, file, { contentType: file.type || 'application/octet-stream' })
  if (up.error) throw up.error; return { tipo, nombre: file.name, path, tamano: file.size }
}
const abrirSoporte = async a => { const u = await signed(a.path, a.nombre); if (u) window.open(u, '_blank'); else toast.error('No se pudo abrir el archivo') }
const ArchivoFila = ({ a, etq }) => <div className="cx-file"><span className={'cx-ft ' + claseExt(a.nombre)}>{extArch(a.nombre)}</span><div><b>{etq}</b><small>{a.nombre}{a.tamano ? ' · ' + kb(a.tamano) : ''}</small></div><button className="cx-b" onClick={() => abrirSoporte(a)}>Abrir</button></div>

function FormInforme({ vincs, previo, onClose, onListo }) {
  const [d0, h0] = rangoMesAnterior()
  const [vid, setVid] = useState(previo?.vinculacion_id || vincs[0]?.id || ''), v = vincs.find(x => x.id === vid)
  const [desde, setDesde] = useState(previo?.periodo_desde || d0), [hasta, setHasta] = useState(previo?.periodo_hasta || h0)
  const [valor, setValor] = useState(previo?.valor_cobrado ?? v?.valor_mensual ?? ''), [resumen, setResumen] = useState(previo?.resumen || '')
  const [arch, setArch] = useState(() => Object.fromEntries((previo?.archivos || []).map(a => [a.tipo, { ya: a }])))
  const [msg, setMsg] = useState(''), [env, setEnv] = useState(false)
  const emp = v?.tipo_vinculacion === 'empleado'
  const slots = emp ? [['informe', 'Informe de actividades o novedades', true], ['otro', 'Otro soporte', false]]
    : [['informe', 'Informe de actividades', true], ['cuenta_cobro', 'Cuenta de cobro o factura', true], ['seguridad_social', 'Planilla de seguridad social', true], ['otro', 'Otro soporte', false]]
  const enviar = async () => {
    if (!v) return setMsg('No tienes una vinculación registrada.')
    if (!desde || !hasta || hasta < desde) return setMsg('Revisa las fechas del periodo.')
    if (resumen.trim().length < 20) return setMsg('Describe las actividades realizadas (mínimo 20 caracteres).')
    const falta = slots.find(([t, , req]) => req && !arch[t]); if (falta) return setMsg(`Adjunta: ${falta[1]}.`)
    setEnv(true); setMsg('')
    try {
      const archivos = []
      for (const [t] of slots) { const a = arch[t]; if (!a) continue; archivos.push(a.file ? await subirSoportePago(vid, t, a.file) : a.ya) }
      const { error } = await supabase.rpc('enviar_informe_pago', { p_id: previo?.id || null, p_vinculacion: vid, p_desde: desde, p_hasta: hasta, p_resumen: resumen, p_valor: Number(soloDigitos(valor)) || null, p_archivos: archivos })
      if (error) throw error
      registrar('Envió informe de pago', `${desde} a ${hasta}`); onListo()
    } catch (e) { setMsg(e.message || String(e)); setEnv(false) }
  }
  return (
    <Dlg ic="pay" titulo={previo ? 'Corregir y reenviar informe' : 'Enviar informe para pago'} sub="Cuando lo apruebe Talento Humano o administración, queda programado tu pago." ancho={720} onClose={onClose}
      foot={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={env} onClick={enviar}>{env ? 'Enviando…' : previo ? 'Reenviar informe' : 'Enviar informe'}</button></>}>
      {previo?.observaciones && <div className="cx-alert"><b>Observaciones de la revisión:</b> {previo.observaciones}</div>}
      <div className="cx-sec">Periodo y valor</div>
      <div className="frm">
        {vincs.length > 1 && <label className="et2">Vinculación<select value={vid} disabled={!!previo} onChange={e => setVid(e.target.value)}>{vincs.map(x => <option key={x.id} value={x.id}>{x.cargo} · {ETQ_VINC[x.tipo_vinculacion]}{x.numero_contrato ? ' · ' + x.numero_contrato : ''}</option>)}</select></label>}
        <label>Periodo desde<input type="date" value={desde} onChange={e => setDesde(e.target.value)} /></label><label>Periodo hasta<input type="date" value={hasta} onChange={e => setHasta(e.target.value)} /></label>
        <label className="et2">Valor que cobras (COP)<input inputMode="numeric" value={valor} onChange={e => setValor(e.target.value)} /></label>
      </div>
      <div className="cx-sec">Actividades realizadas</div>
      <div className="frm"><label className="et2"><textarea rows={5} value={resumen} onChange={e => setResumen(e.target.value)} placeholder="Describe lo que hiciste, los productos entregados y los avances del periodo." /></label></div>
      <div className="cx-sec">Soportes</div>
      {slots.map(([t, etq, req]) => { const a = arch[t], nom = a?.file?.name || a?.ya?.nombre
        return <label key={t} className={'cx-slot' + (a ? ' ok' : '')}><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={e => { const f = e.target.files[0]; setArch(s => (f ? { ...s, [t]: { file: f } } : s)) }} />
          <span className={'cx-ft ' + (nom ? claseExt(nom) : 'doc')}>{nom ? extArch(nom) : '＋'}</span><div><b>{etq}{req ? ' *' : ''}</b><small>{nom ? nom + (a.file ? ' · ' + kb(a.file.size) : ' · ya cargado') : req ? 'Obligatorio · PDF, Word, Excel o imagen' : 'Opcional'}</small></div><span className="cx-b">{a ? 'Cambiar' : 'Elegir'}</span></label> })}
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
  )
}

function RevisarInforme({ p, v, onClose, onListo }) {
  const [msg, setMsg] = useState(''), [env, setEnv] = useState(false), [fp, setFp] = useState(() => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)), [soporte, setSoporte] = useState(null)
  const llamar = async (accion, obs, extra = {}) => {
    setEnv(true); setMsg('')
    const { error } = await supabase.rpc('revisar_informe_pago', { p_id: p.id, p_accion: accion, p_obs: obs || null, p_fecha_pago: extra.fecha || null, p_soporte: extra.soporte || null })
    if (error) { setMsg(error.message); setEnv(false); return }
    registrar('Revisó informe de pago', `${v?.nombre || ''} · ${accion}`); onListo()
  }
  const pedirObs = async (accion, titulo) => { const o = await dlg.pedir({ titulo, mensaje: 'La persona verá este mensaje.', etiqueta: 'Observaciones (obligatorio)', requerido: true, mensajeError: 'Escribe las observaciones.', confirmarTexto: titulo, peligro: accion === 'rechazar', icono: 'cert' }); if (o?.trim()) llamar(accion, o) }
  const pagar = async () => {
    try { setEnv(true); const sp = soporte ? await subirSoportePago(p.vinculacion_id, 'soporte_pago', soporte) : null; await llamar('pagar', null, { fecha: fp, soporte: sp && { nombre: sp.nombre, path: sp.path } }) } catch (e) { setMsg(e.message || String(e)); setEnv(false) }
  }
  const e = p.estado, parada = e === 'devuelto' || e === 'rechazado'
  const pasos = [['Enviado', 'done'], ['Revisión', e === 'enviado' ? 'now' : parada ? 'stop' : 'done'], ['Aprobado', e === 'aprobado' ? 'now' : e === 'pagado' ? 'done' : ''], ['Pagado', e === 'pagado' ? 'done' : '']]
  return (
    <Dlg ic="pay" titulo={`Informe de ${v?.nombre || ''}`} sub={`${v ? ETQ_VINC[v.tipo_vinculacion] + ' · ' + v.cargo + ' · ' : ''}Periodo ${rangoTxt(p)}`} ancho={720} onClose={onClose}
      foot={<><button className="btn ghost" onClick={onClose}>Cerrar</button>
        {e === 'enviado' && <><button className="cx-b" style={{ color: '#b3261e' }} disabled={env} onClick={() => pedirObs('rechazar', 'Rechazar')}>Rechazar</button><button className="btn ghost" disabled={env} onClick={() => pedirObs('devolver', 'Devolver')}>Devolver para corregir</button><button className="btn" disabled={env} onClick={() => llamar('aprobar')}>Aprobar</button></>}
        {e === 'aprobado' && <button className="btn" disabled={env} onClick={pagar}>Marcar como pagado</button>}</>}>
      <div className="cx-flow">{pasos.map(([t, c], i) => <div key={t} className={'cx-fs ' + c}><i>{c === 'done' ? '✓' : c === 'stop' ? '!' : i + 1}</i>{i === 1 && parada ? (e === 'devuelto' ? 'Devuelto' : 'Rechazado') : t}</div>)}</div>
      <div className="cx-sum">
        <div><small>Periodo</small><b style={{ fontSize: 13.5 }}>{rangoTxt(p)}</b></div>
        <div><small>Valor que cobra</small><b>{p.valor_cobrado != null ? '$' + miles(p.valor_cobrado) : '—'}</b></div>
        <div><small>{v?.tipo_vinculacion === 'empleado' ? 'Salario pactado' : 'Honorarios pactados'}</small><b>{v?.valor_mensual != null ? '$' + miles(v.valor_mensual) : '—'}</b></div>
      </div>
      <div className="cx-sec">Actividades</div><div className="cx-quote">{p.resumen}</div>
      <div className="cx-sec">Soportes</div>
      {p.archivos.map((a, i) => <ArchivoFila key={i} a={a} etq={ETQ_SOPORTE[a.tipo] || a.tipo} />)}
      {p.observaciones && <div className={'cx-alert ' + (e === 'aprobado' || e === 'pagado' ? 'ok' : '')}><b>Observaciones:</b> {p.observaciones}</div>}
      {e === 'pagado' && <><div className="cx-sec">Pago</div><div className="cx-sum" style={{ gridTemplateColumns: '1fr 1fr' }}><div><small>Fecha de pago</small><b>{fecha(p.fecha_pago + 'T12:00:00')}</b></div><div><small>Estado</small><b>Pagado</b></div></div>{p.soporte_pago && <ArchivoFila a={p.soporte_pago} etq="Comprobante de pago" />}</>}
      {e === 'aprobado' && <><div className="cx-sec">Registrar pago</div><div className="frm"><label>Fecha de pago<input type="date" value={fp} onChange={ev => setFp(ev.target.value)} /></label>
        <label className="et">Comprobante (opcional)<input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={ev => setSoporte(ev.target.files[0] || null)} /></label></div></>}
      {msg && <div className="cx-alert">{msg}</div>}
    </Dlg>
  )
}

function Pagos({ perfil, esTH }) {
  useCerrarMenus()
  const gestion = perfil.rol === 'admin' || esTH
  const [inf, setInf] = useState([]), [vincs, setVincs] = useState([]), [cargado, setCargado] = useState(false), [form, setForm] = useState(null), [rev, setRev] = useState(null), [tab, setTab] = useState('pend'), [q, setQ] = useState('')
  const cargar = useCallback(async () => {
    const [a, b] = await Promise.all([supabase.from('pagos_informes').select('*').order('created_at', { ascending: false }), supabase.from('vinculaciones').select('*')])
    setInf(a.data || []); setVincs(b.data || []); setCargado(true)
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const vinc = id => vincs.find(v => v.id === id)
  const mias = vincs.filter(v => v.user_id === perfil.id && (!v.fecha_fin || v.fecha_fin >= new Date(Date.now() - 5 * 3600e3 - 120 * 86400e3).toISOString().slice(0, 10)))
  const propios = inf.filter(i => i.user_id === perfil.id)
  const base = gestion ? inf : propios
  const lista = base.filter(i => (!gestion || tab === 'todos' || (tab === 'pend' ? i.estado === 'enviado' : i.estado === 'aprobado')) && (!q.trim() || (vinc(i.vinculacion_id)?.nombre || '').toLowerCase().includes(q.trim().toLowerCase())))
  const n = e => base.filter(i => i.estado === e).length
  const mesActual = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 7)
  const porPagar = inf.filter(i => i.estado === 'aprobado').reduce((a, i) => a + Number(i.valor_cobrado || 0), 0)
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Pagos e informes</h2><p className="muted">{gestion ? 'Revisa los informes para pago de contratistas y trabajadores.' : 'Envía tu informe de actividades y soportes para que te paguen.'}</p></div>
        {mias.length > 0 && <button className="btn" onClick={() => setForm({})}>+ Enviar informe para pago</button>}</div>
      {!cargado ? <Cargando /> : <>
        {gestion ? <div className="cx-kpis"><Kpi ic="inbox" n={n('enviado')} t="Por revisar" /><Kpi ic="pay" n={porPagar ? '$' + miles(porPagar) : '$0'} t={`Por pagar (${n('aprobado')})`} tono="warn" /><Kpi ic="okc" n={inf.filter(i => i.estado === 'pagado' && String(i.fecha_pago).startsWith(mesActual)).length} t="Pagados este mes" tono="ok" /><Kpi ic="alert" n={n('devuelto')} t="Devueltos para corregir" tono="bad" /></div>
          : propios.length > 0 && <div className="cx-kpis" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><Kpi ic="clock" n={n('enviado')} t="En revisión" /><Kpi ic="alert" n={n('devuelto')} t="Por corregir" tono="warn" /><Kpi ic="okc" n={n('pagado')} t="Pagados" tono="ok" /></div>}
        {gestion && <div className="cx-tabs">{[['pend', 'Por revisar', n('enviado')], ['pagar', 'Por pagar', n('aprobado')], ['todos', 'Historial', base.length]].map(([k, t, c]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}<em>{c}</em></button>)}</div>}
        {gestion && <div className="cx-search"><Ico n="search" size={16} /><input placeholder="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} /></div>}
        {!gestion && !mias.length && !propios.length && <Vacio ic="pay" t="Aún no tienes una vinculación vigente registrada" d="Talento Humano debe registrar tu contrato para que puedas enviar informes." />}
        {(gestion || mias.length > 0 || propios.length > 0) && (!lista.length ? <Vacio ic="pay" t={gestion ? 'No hay informes en esta vista' : 'Aún no has enviado informes'} d={gestion ? 'Cuando alguien envíe su informe para pago aparecerá aquí.' : 'Usa «Enviar informe para pago» cuando termines el periodo.'} />
          : <div className="cx-tw"><table className="cx-t"><thead><tr>{gestion && <th>Persona</th>}<th>Periodo</th><th>Valor</th><th>Estado</th><th /></tr></thead><tbody>
            {lista.map(i => { const v = vinc(i.vinculacion_id); return <tr key={i.id}>{gestion && <td><Persona nombre={v?.nombre} sub={v ? ETQ_VINC[v.tipo_vinculacion] + ' · ' + v.cargo : ''} /></td>}
              <td>{rangoTxt(i)}<small>Enviado {fecha(i.created_at)}</small></td><td><b>{i.valor_cobrado != null ? '$' + miles(i.valor_cobrado) : '—'}</b></td>
              <td><EstadoPago e={i.estado} />{i.estado === 'pagado' && <small>El {fecha(i.fecha_pago + 'T12:00:00')}</small>}{!gestion && i.observaciones && <small>{i.observaciones}</small>}</td>
              <td><div className="cx-acts">{gestion ? <button className={'cx-b' + (i.estado === 'enviado' || i.estado === 'aprobado' ? ' pri' : '')} onClick={() => setRev(i)}>{i.estado === 'enviado' ? 'Revisar' : i.estado === 'aprobado' ? 'Registrar pago' : 'Ver'}</button>
                : <>{i.estado === 'devuelto' && <button className="cx-b pri" onClick={() => setForm({ previo: i })}>Corregir y reenviar</button>}<button className="cx-b" onClick={() => setRev(i)}>Ver</button></>}</div></td></tr> })}</tbody></table></div>)}</>}
      {form && <FormInforme vincs={form.previo ? vincs.filter(v => v.id === form.previo.vinculacion_id) : mias} previo={form.previo} onClose={() => setForm(null)} onListo={() => { setForm(null); toast.ok('Informe enviado'); cargar() }} />}
      {rev && <RevisarInforme p={rev} v={vinc(rev.vinculacion_id)} onClose={() => setRev(null)} onListo={() => { setRev(null); toast.ok('Informe actualizado'); cargar() }} />}
    </div>
  )
}

function Certificados({ perfil, esTH }) {
  useCerrarMenus()
  const admin = perfil.rol === 'admin', gestion = admin || esTH
  const [tab, setTab] = useState('cert'), [vincs, setVincs] = useState([]), [certs, setCerts] = useState([]), [firmantes, setFirmantes] = useState([]), [usuarios, setUsuarios] = useState([]), [cargado, setCargado] = useState(false)
  const [formV, setFormV] = useState(null), [emitir, setEmitir] = useState(null), [listo, setListo] = useState(null), [firmando, setFirmando] = useState(null), [subiendo, setSubiendo] = useState(null), [ver, setVer] = useState(null), [miFirma, setMiFirma] = useState(false), [contrato, setContrato] = useState(null), [q, setQ] = useState('')
  const cargar = useCallback(async () => {
    const [a, b, c] = await Promise.all([supabase.from('vinculaciones').select('*').order('nombre'), supabase.from('certificados').select('*').order('created_at', { ascending: false }), supabase.from('certificados_firmantes').select('id,user_id,nombre,documento,cargo,activo,tiene_firma,created_at').order('nombre')])
    setVincs(a.data || []); setCerts(b.data || []); setFirmantes(c.data || []); setCargado(true)
    if (gestion) { const { data } = await supabase.rpc('usuarios_para_vinculacion'); setUsuarios(data || []) }
  }, [gestion])
  useEffect(() => { cargar() }, [cargar])
  const vinc = id => vincs.find(v => v.id === id)
  const soyFirmante = firmantes.some(x => x.user_id === perfil.id && x.activo)
  const porFirmar = certs.filter(c => c.estado === 'pendiente_firma' && c.firmante_user === perfil.id)
  const solicitudes = certs.filter(c => c.estado === 'solicitado')
  const mias = vincs.filter(v => v.user_id === perfil.id)
  const emitidos = certs.filter(c => c.estado !== 'solicitado')
  const lista = emitidos.filter(c => !q.trim() || `${c.consecutivo} ${c.snapshot?.nombre || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  const solicitar = async v => {
    const nota = await dlg.pedir({ titulo: 'Solicitar certificado', mensaje: `Para tu vinculación como ${v.cargo}.`, etiqueta: 'Para qué o ante quién lo necesitas (opcional)', confirmarTexto: 'Enviar solicitud', icono: 'cert' })
    if (nota === null) return
    const { error } = await supabase.rpc('solicitar_certificado', { p_vinculacion: v.id, p_nota: nota }); if (error) return toast.error('No se pudo enviar', error.message)
    registrar('Solicitó certificado laboral', v.cargo); cargar()
  }
  const anular = async c => {
    const m = await dlg.pedir({ titulo: 'Anular certificado', mensaje: `${c.consecutivo} quedará anulado y la verificación en línea lo mostrará así.`, etiqueta: 'Motivo (obligatorio)', requerido: true, mensajeError: 'Escribe el motivo.', confirmarTexto: 'Anular', peligro: true, icono: 'cert' })
    if (!m?.trim()) return
    const { error } = await supabase.rpc('anular_certificado', { p_id: c.id, p_motivo: m }); if (error) return toast.error('No se pudo anular', error.message)
    registrar('Anuló certificado laboral', c.consecutivo); cargar()
  }
  const copiar = async c => { try { await navigator.clipboard.writeText(`${window.location.origin}/?verificar=${c.codigo}`); toast.ok('Enlace de verificación copiado') } catch { toast.error('No se pudo copiar') } }
  const alListo = (c, bytes) => { setEmitir(null); setListo({ c, bytes }); cargar() }
  const vigentes = vincs.filter(v => !v.fecha_fin).length
  return (
    <div className="panel solo">
      <div className="head"><div><h2>Certificados laborales</h2><p className="muted">Certificados de vinculación para empleados directos y contratistas, con código de verificación y firma.</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{soyFirmante && <button className="btn ghost" onClick={() => setMiFirma(true)}>Mi firma</button>}{gestion && <button className="btn" onClick={() => setEmitir({})}>+ Nuevo certificado</button>}</div></div>
      {!cargado ? <Cargando /> : <>
        {gestion && <div className="cx-kpis"><Kpi ic="okc" n={certs.filter(c => c.estado === 'firmado').length} t="Certificados firmados" tono="ok" /><Kpi ic="pen" n={certs.filter(c => c.estado === 'pendiente_firma').length} t="Pendientes de firma" tono="warn" /><Kpi ic="inbox" n={solicitudes.length} t="Solicitudes por atender" /><Kpi ic="users" n={vigentes} t="Personal vinculado" /></div>}
        {porFirmar.length > 0 && <div className="cx-callout"><h4><Ico n="pen" size={16} /> Tienes {porFirmar.length === 1 ? 'un certificado' : porFirmar.length + ' certificados'} por firmar</h4>
          {porFirmar.map(c => <div key={c.id} className="cx-row"><Persona nombre={c.snapshot?.nombre} sub={`${c.consecutivo} · ${ETQ_VINC[c.snapshot?.tipo_vinculacion]} · ${c.snapshot?.cargo}`} /><button className="cx-b pri" onClick={() => setFirmando(c)}>Revisar y firmar</button></div>)}</div>}
        {gestion && <div className="cx-tabs">{[['cert', 'Certificados', emitidos.length], ['personal', 'Personal', vincs.length], ...(admin ? [['firmantes', 'Firmantes', firmantes.length]] : [])].map(([k, t, c]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}<em>{c}</em></button>)}</div>}
        {!gestion && <div style={{ marginBottom: 18 }}>
          <div className="cx-sec" style={{ marginTop: 0 }}>Mi vinculación</div>
          {!mias.length ? <Vacio ic="cert" t="Aún no tienes una vinculación registrada" d="Talento Humano debe registrarla para que puedas solicitar certificados." />
            : mias.map(v => { const pendiente = certs.some(c => c.vinculacion_id === v.id && c.estado === 'solicitado'); return <div key={v.id} className="cx-file"><span className="cx-av" style={{ background: '#2338d8' }}><Ico n="cert" size={17} /></span><div><b>{v.cargo}</b><small>{ETQ_VINC[v.tipo_vinculacion]} · {periodoV(v)}</small></div><button className={'cx-b' + (pendiente ? '' : ' pri')} disabled={pendiente} onClick={() => solicitar(v)}>{pendiente ? 'Solicitud en trámite' : 'Solicitar certificado'}</button></div> })}
          <div className="cx-sec">Mis certificados</div></div>}
        {gestion && tab === 'cert' && solicitudes.length > 0 && <div className="cx-callout"><h4><Ico n="inbox" size={16} /> Solicitudes por atender ({solicitudes.length})</h4>
          {solicitudes.map(c => <div key={c.id} className="cx-row"><Persona nombre={vinc(c.vinculacion_id)?.nombre} sub={`${vinc(c.vinculacion_id)?.cargo || ''} · ${fecha(c.created_at)}${c.nota ? ' · ' + c.nota : ''}`} /><button className="cx-b pri" onClick={() => setEmitir({ sol: c })}>Generar</button></div>)}</div>}
        {(!gestion || tab === 'cert') && <>
          {gestion && <div className="cx-search"><Ico n="search" size={16} /><input placeholder="Buscar por nombre o consecutivo" value={q} onChange={e => setQ(e.target.value)} /></div>}
          {!lista.length ? <Vacio ic="cert" t="Aún no hay certificados" d={gestion ? 'Genera el primero con «Nuevo certificado».' : 'Cuando Talento Humano emita tu certificado aparecerá aquí.'} />
            : <div className="cx-tw"><table className="cx-t"><thead><tr><th>Certificado</th><th>Persona</th><th>Estado</th><th>Expedido</th><th /></tr></thead><tbody>
              {lista.map(c => <tr key={c.id}>
                <td><span className="cx-code">{c.consecutivo}</span><small>{c.codigo ? 'Código ' + formatoCodigo(c.codigo) : ''}</small></td>
                <td><Persona nombre={c.snapshot?.nombre} sub={c.snapshot?.cargo} /><div style={{ marginTop: 5 }}><PillV t={c.snapshot?.tipo_vinculacion} /></div></td>
                <td><EstadoCert e={c.estado} />{c.estado === 'firmado' && <small>{c.origen_firma === 'app' ? 'En la página' : 'Firma externa'} · {fecha(c.firmado_at)}</small>}{c.estado === 'pendiente_firma' && <small>Firma: {c.snapshot?.firmante?.nombre}</small>}{c.estado === 'anulado' && <small>{c.anulado_motivo}</small>}</td>
                <td>{c.snapshot?.fecha_expedicion ? fecha(c.snapshot.fecha_expedicion + 'T12:00:00') : '—'}</td>
                <td><div className="cx-acts">
                  {c.estado === 'pendiente_firma' && c.firmante_user === perfil.id && <button className="cx-b pri" onClick={() => setFirmando(c)}>Firmar</button>}
                  {c.estado === 'firmado' && <><button className="cx-b" onClick={() => setVer({ c, firmado: true })}>Ver</button><button className="cx-b" onClick={() => bajarCert(c, true)}>Descargar</button></>}
                  {c.estado === 'pendiente_firma' && gestion && <button className="cx-b" onClick={() => setVer({ c, firmado: false })}>Ver</button>}
                  {gestion && c.estado !== 'anulado' && <Menu>
                    {c.estado === 'pendiente_firma' && <button onClick={() => bajarCert(c, false)}>Descargar para firmar</button>}
                    {c.estado === 'pendiente_firma' && <button onClick={() => setSubiendo(c)}>Subir versión firmada</button>}
                    {c.codigo && <button onClick={() => copiar(c)}>Copiar enlace de verificación</button>}
                    <button className="rojo" onClick={() => anular(c)}>Anular certificado</button></Menu>}</div></td></tr>)}</tbody></table></div>}</>}
        {gestion && tab === 'personal' && <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}><p className="muted" style={{ margin: 0 }}>Cada persona (con o sin cuenta) tiene una vinculación por contrato o periodo.</p><button className="btn ghost" onClick={() => setFormV({})}>+ Nueva vinculación</button></div>
          {!vincs.length ? <Vacio ic="users" t="Aún no hay vinculaciones" d="Registra a la primera persona para poder certificarla." />
            : <div className="cx-tw"><table className="cx-t"><thead><tr><th>Persona</th><th>Tipo</th><th>Periodo</th><th /></tr></thead><tbody>
              {vincs.map(v => <tr key={v.id}><td><Persona nombre={v.nombre} sub={`${v.cargo} · ${usuarios.find(u => u.id === v.user_id) ? 'Con cuenta' : 'Sin cuenta'}`} /></td><td><PillV t={v.tipo_vinculacion} /><small>{v.modalidad || ''}</small></td>
                <td>{periodoV(v)}</td>
                <td><div className="cx-acts"><button className="cx-b" onClick={() => setEmitir({ v })}>Certificado</button><button className="cx-b" onClick={() => setContrato(v)}>Contrato</button><button className="cx-b" onClick={() => setFormV(v)}>Editar</button></div></td></tr>)}</tbody></table></div>}</div>}
        {admin && tab === 'firmantes' && <FirmantesCert firmantes={firmantes} onChange={cargar} />}
      </>}
      {formV && <FormVinculacion v={formV.id ? formV : null} usuarios={usuarios} onClose={() => setFormV(null)} onChange={cargar} />}
      {emitir && <EmitirCert vincs={vincs} v0={emitir.v} sol={emitir.sol} firmantes={firmantes} onClose={() => setEmitir(null)} onListo={alListo} />}
      {listo && <VisorCert titulo={`${listo.c.consecutivo} · listo para firmar`} bytes={listo.bytes} onClose={() => setListo(null)}>
        <button className="cx-b" onClick={() => descargarBytes(listo.bytes, nombreArchivoCertificado(listo.c.snapshot, listo.c.consecutivo, false))}>Descargar para firmar</button>
        {listo.c.firmante_user === perfil.id ? <button className="cx-b pri" onClick={() => { setFirmando(listo.c); setListo(null) }}>Firmar ahora</button> : <button className="cx-b pri" onClick={() => { setSubiendo(listo.c); setListo(null) }}>Subir versión firmada</button>}</VisorCert>}
      {firmando && <FirmarCert c={firmando} onClose={() => setFirmando(null)} onListo={() => { setFirmando(null); toast.ok('Certificado firmado'); cargar() }} />}
      {subiendo && <SubirFirmado c={subiendo} onClose={() => setSubiendo(null)} onListo={() => { setSubiendo(null); toast.ok('Certificado marcado como firmado'); cargar() }} />}
      {ver && <VisorCert titulo={ver.c.consecutivo} path={ver.firmado ? ver.c.path_firmado : ver.c.path_pdf} onClose={() => setVer(null)} />}
      {contrato && <ContratoDialog v={contrato} onClose={() => setContrato(null)} />}
      {miFirma && <MiFirma onClose={() => { setMiFirma(false); cargar() }} />}
    </div>
  )
}

function VerificarCertificado({ codigo }) {
  const [cod, setCod] = useState(codigo || ''), [r, setR] = useState(null), [carg, setCarg] = useState(false), [cmp, setCmp] = useState(null)
  const buscar = useCallback(async c => {
    setCarg(true); setCmp(null); const { data, error } = await supabase.rpc('verificar_certificado', { p_codigo: c }); setR(error ? { error: 'No se pudo consultar. Intenta de nuevo.' } : data); setCarg(false)
  }, [])
  useEffect(() => { if (codigo) buscar(codigo) }, [codigo, buscar])
  const comparar = async file => { if (!file) return; const h = await sha256(await file.arrayBuffer()); setCmp(h === r?.hash_pdf) }
  const estado = r?.estado, valido = estado === 'firmado', anulado = estado === 'anulado'
  const F = t => fecha(t + 'T12:00:00')
  return (
    <PubLayout>
      <div className="cx-ver">
        <h2>Verificación de certificados</h2>
        <p className="muted">Escribe el código impreso en el certificado (o escanea su QR) para confirmar que fue expedido por Ecogis Geomatic S.A.S.</p>
        <div className="cx-codebox"><input placeholder="CÓDIGO" maxLength={11} value={cod} onChange={e => setCod(e.target.value.toUpperCase())} onKeyDown={e => e.key === 'Enter' && buscar(cod)} /><button className="btn" onClick={() => buscar(cod)} disabled={carg}>{carg ? 'Verificando…' : 'Verificar'}</button></div>
      </div>
      {r?.error && <div className="cx-alert">{r.error}</div>}
      {r && !r.error && <div className="cx-ver">
        <div className={'cx-ver-ic ' + (valido ? '' : anulado ? 'bad' : 'wait')}><Ico n={valido ? 'okc' : 'alert'} size={34} /></div>
        <h2>{valido ? 'Certificado auténtico' : anulado ? 'Certificado anulado' : 'Certificado pendiente de firma'}</h2>
        <p className="muted">{valido ? 'Este documento fue expedido y firmado por Ecogis Geomatic S.A.S.' : anulado ? 'Este certificado fue anulado y ya no tiene validez.' : 'El certificado fue emitido, pero aún no tiene la firma.'}</p>
        <dl className="cx-dl"><dt>Consecutivo</dt><dd>{r.consecutivo}</dd><dt>Titular</dt><dd>{r.nombre}</dd><dt>Documento</dt><dd>{r.documento}</dd><dt>Vinculación</dt><dd>{ETQ_VINC[r.tipo_vinculacion]} · {r.cargo}</dd>
          <dt>Periodo</dt><dd>{F(r.fecha_inicio)} → {r.fecha_fin ? F(r.fecha_fin) : 'vigente'}</dd><dt>Expedido el</dt><dd>{F(r.fecha_expedicion)}</dd><dt>Firma</dt><dd>{r.firmante}<br /><span className="muted" style={{ fontWeight: 400 }}>{r.firmante_cargo}</span></dd>
          {r.firmado_at && <><dt>Firmado</dt><dd>{new Date(r.firmado_at).toLocaleString('es-CO')}</dd></>}</dl>
        {r.hash_pdf && <div style={{ marginTop: 18, textAlign: 'left' }}><div className="cx-sec">Comprobar el archivo</div><p className="cx-hint">¿Tienes el PDF? Súbelo y comprobamos que no fue alterado.</p>
          <label className="cx-slot"><input type="file" accept="application/pdf" onChange={e => comparar(e.target.files[0])} /><span className="cx-ft">PDF</span><div><b>Subir el PDF del certificado</b><small>El archivo no se guarda: solo se compara su huella digital.</small></div><span className="cx-b">Elegir</span></label>
          {cmp === true && <div className="cx-alert ok">El archivo es idéntico al original firmado.</div>}{cmp === false && <div className="cx-alert">El archivo NO coincide con el original firmado. Puede haber sido modificado o ser otra versión.</div>}</div>}
      </div>}
    </PubLayout>
  )
}

function Principal() {
  const [sesion, setSesion] = useState(undefined), [perfil, setPerfil] = useState(null), [vista, setVistaRaw] = useState('inicio'), [navI, setNavI] = useState(() => window.history.state?.i ?? 0), [q, setQ] = useState(''), [cuenta, setCuenta] = useState(false), [recuperar, setRecuperar] = useState(false), [mas, setMas] = useState(false), [inicio, setInicio] = useState(null), [pend, setPend] = useState(0), [pendF, setPendF] = useState(0), [offline, setOffline] = useState(!navigator.onLine), [pendCampo, setPendCampo] = useState(0), [navAb, setNavAb] = useState(false), [esTH, setEsTH] = useState(false), [mfa, setMfa] = useState('ok'), [seg, setSeg] = useState(false), [tieneMfa, setTieneMfa] = useState(true)
  const [pendCert, setPendCert] = useState(0), [pendPagos, setPendPagos] = useState(0)
  useEffect(() => { document.body.classList.toggle('con-banda', !!perfil?.activo); return () => document.body.classList.remove('con-banda') }, [perfil?.activo])
  const setVista = v => {
    if (window.history.state?.v === v) return setVistaRaw(v)
    const i = (window.history.state?.i ?? 0) + 1; NAVH.max = i
    window.history.pushState({ v, f: null, i }, ''); setNavI(i); setVistaRaw(v)
  }
  useEffect(() => {
    if (window.history.state?.v === undefined) window.history.replaceState({ v: 'inicio', f: null, i: 0 }, '')
    else { setVistaRaw(window.history.state.v); setNavI(window.history.state.i ?? 0) }
    const p = e => { const st = e.state; if (st?.v) { setVistaRaw(st.v); setNavI(st.i ?? 0) } }
    window.addEventListener('popstate', p); return () => window.removeEventListener('popstate', p)
  }, [])
  useEffect(() => {
    const cache = () => { const c = leerJSON(PERFIL_KEY); return c ? { user: { id: c.id }, offline: true } : null }
    supabase.auth.getSession().then(({ data }) => setSesion(data.session || (!navigator.onLine ? cache() : null))).catch(() => setSesion(cache()))
    const on = () => { setOffline(false); supabase.auth.getSession().then(({ data }) => data.session && setSesion(data.session)) }, off = () => setOffline(true)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    const { data: s } = supabase.auth.onAuthStateChange((ev, ses) => { if (ev === 'PASSWORD_RECOVERY') setRecuperar(true); if (!ses && !navigator.onLine && leerJSON(PERFIL_KEY)) return; setSesion(ses) }); return () => { s.subscription.unsubscribe(); window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  useEffect(() => {
    if (!sesion) return setPerfil(null)
    supabase.from('profiles').select('*').eq('id', sesion.user.id).single().then(({ data }) => { if (data) { setPerfil(data); try { localStorage.setItem(PERFIL_KEY, JSON.stringify(data)) } catch { /* sin espacio */ } } else { const c = leerJSON(PERFIL_KEY); if (c && c.id === sesion.user.id) setPerfil(c) } })
  }, [sesion])
  useEffect(() => { const c = () => { setCuenta(false); setMas(false) }; window.addEventListener('click', c); return () => window.removeEventListener('click', c) }, [])
  useEffect(() => { ACTOR = perfil }, [perfil])
  const abrir = id => { setInicio({ id }); setVistaRaw('docs') }
  useEffect(() => {
    if (!perfil) return
    const contar = async () => setPendCampo((await idbTodos()).length), h = () => contar(), on = () => sincronizarReportes()
    contar(); refrescarCat(); sincronizarReportes()
    const t = setInterval(() => { sincronizarReportes(); contar() }, 45000)
    window.addEventListener('geoteca-reportes', h); window.addEventListener('online', on)
    return () => { clearInterval(t); window.removeEventListener('geoteca-reportes', h); window.removeEventListener('online', on) }
  }, [perfil])
  useEffect(() => { if (offline) setVista('campo') }, [offline])
  useEffect(() => { if (perfil?.activo) supabase.rpc('puede_ver_hv').then(({ data }) => setEsTH(data === true)) }, [perfil])
  useEffect(() => {
    if (!sesion || sesion.offline) return
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => { if (data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2') setMfa('pedir'); else { setMfa('ok'); setTieneMfa(data?.nextLevel === 'aal2' || data?.currentLevel === 'aal2') } })
  }, [sesion])
  useEffect(() => { if (!perfil?.activo) return; supabase.from('pagos_informes').select('id', { count: 'exact', head: true }).in('estado', perfil.rol === 'admin' || esTH ? ['enviado'] : ['devuelto']).then(({ count }) => setPendPagos(count || 0)) }, [perfil, vista, esTH])
  useEffect(() => { if (!perfil?.activo) return; supabase.from('certificados').select('id', { count: 'exact', head: true }).eq('firmante_user', perfil.id).eq('estado', 'pendiente_firma').then(({ count }) => setPendCert(count || 0)) }, [perfil, vista])
  useEffect(() => { if (!perfil?.activo) return; const c = t => supabase.from(t).select('id', { count: 'exact', head: true }).eq('user_id', perfil.id).eq('estado', 'pendiente'); Promise.all([c('aprobaciones'), c('firmas_firmantes')]).then(([x, y]) => { setPend((x.count || 0) + (y.count || 0)); setPendF(y.count || 0) }) }, [perfil, vista])
  if (sesion === undefined) return <Cargando pantalla texto="Verificando sesión…" />
  if (recuperar) return <NuevaClave onListo={() => setRecuperar(false)} />
  if (mfa === 'pedir') return <MfaCodigo onListo={() => { setMfa('ok'); setSesion(x => ({ ...x })) }} />
  if (!sesion) return <Auth />
  if (!perfil) return <Cargando pantalla texto="Cargando tu espacio de trabajo…" />
  if (!perfil.activo) return <div className="auth"><div className="auth-box"><Logo /><h2>Cuenta pendiente de activación</h2><p className="muted">Un administrador de Ecogis debe activar tu acceso.</p><button className="btn" onClick={() => supabase.auth.signOut()}>Salir</button></div></div>
  const esAdmin = perfil.rol === 'admin', badge = k => (k === 'apr' ? pend - pendF : k === 'firmas' ? pendF : k === 'campo' ? pendCampo : k === 'cert' ? pendCert : k === 'pagos' ? pendPagos : 0)
  return (
    <div className="shell">
      <aside className={'sidenav' + (navAb ? ' abierto' : '')}>
        <div className="sn-logo" role="button" tabIndex={0} title="Ir al inicio" aria-label="Ir al inicio" onClick={() => { setQ(''); setNavAb(false); setCuenta(false); setVista('inicio') }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } }}><Logo h={34} sub={false} /></div>
        <nav>{NAV.filter(g => !g.admin || esAdmin).map((g, i) => <div key={i}>{g.t && <div className="sn-t">{g.t}</div>}
          {g.items.filter(it => !it[3] || (it[3] === 'th' ? esAdmin || esTH : esAdmin)).map(([k, t, ic]) => <button key={k} className={'sn-i' + (vista === k ? ' on' : '')} onClick={() => { setVista(k); setNavAb(false) }}><Ico n={ic} /><span>{t}</span>{badge(k) > 0 && <b className="sn-b">{badge(k)}</b>}</button>)}</div>)}</nav>
        <div className="sn-pie">Ecogis Geomatic S.A.S.</div>
      </aside>
      {navAb && <div className="sn-vel" onClick={() => setNavAb(false)} />}
      <div className="mainc">
        <header className="topbar">
          <button className="ib" onClick={() => setNavAb(true)} aria-label="Abrir menú"><Ico n="menu" /></button>
          {navI > 0 && vista !== 'docs' && <button type="button" className="nav-atras" onClick={() => window.history.back()} title="Volver a la pantalla anterior"><Ico n="back" size={16} /><span>Atrás</span></button>}<div className="buscar"><Ico n="search" size={16} /><input placeholder="Buscar archivos y carpetas" value={q} onChange={e => { setQ(e.target.value); setVista('docs') }} /></div>
          <div className="tb-der">{offline && <span className="chipoff">Sin conexión</span>}
            <div className="avw"><button className="av" title="Mi cuenta" onClick={e => { e.stopPropagation(); setCuenta(!cuenta) }}><Avatar u={perfil} size={34} /></button>
              {cuenta && <MiCuenta perfil={perfil} onPerfil={c => { const n = { ...perfil, ...c }; setPerfil(n); try { localStorage.setItem(PERFIL_KEY, JSON.stringify(n)) } catch { /* sin espacio */ } }} onSeg={() => { setCuenta(false); setSeg(true) }} />}</div></div>
        </header>
        {offline && <div className="banner">Sin conexión: tus reportes de campo se guardan en el celular y se envían solos cuando vuelva el internet.</div>}
        {esAdmin && !tieneMfa && !offline && <div className="banner">Recomendado para administradores: activa la verificación en dos pasos. <button className="lnk-b" onClick={() => setSeg(true)}>Activar ahora</button></div>}
        <main className={'content' + (vista === 'docs' && !offline ? ' full' : '')}>
          {vista === 'campo' ? <Campo perfil={perfil} /> : offline ? <SinConexion onCampo={() => setVista('campo')} />
            : vista === 'docs' ? <Drive perfil={perfil} q={q} inicio={inicio} irVista={setVista} />
            : vista === 'proy' ? <Proyectos perfil={perfil} onAbrir={abrir} /> : vista === 'equipos' ? <Equipos perfil={perfil} /> : vista === 'tareas' ? <Tareas perfil={perfil} />
            : vista === 'opor' ? <Oportunidades perfil={perfil} /> : vista === 'hab' ? <Habilitantes perfil={perfil} /> : vista === 'firmas' ? <Firmas perfil={perfil} /> : vista === 'cert' ? <Certificados perfil={perfil} esTH={esTH} /> : vista === 'pagos' ? <Pagos perfil={perfil} esTH={esTH} /> : vista === 'pqrs' ? <Pqrs perfil={perfil} />
            : vista === 'ind' ? <Indicadores perfil={perfil} /> : vista === 'fav' ? <Destacados onAbrir={abrir} /> : vista === 'links' ? <Accesos perfil={perfil} />
            : vista === 'apr' ? <MisAprobaciones perfil={perfil} /> : vista === 'trash' ? <Papelera perfil={perfil} /> : vista === 'log' ? <Actividad />
            : vista === 'hv' ? <BancoHV perfil={perfil} onAbrir={abrir} /> : vista === 'cal' ? <Calendario perfil={perfil} /> : vista === 'resp' ? <Respaldo /> : vista === 'users' ? <Usuarios perfil={perfil} /> : <Inicio perfil={perfil} ir={setVista} pend={pend} pendF={pendF} pendCampo={pendCampo} esTH={esTH || esAdmin} />}
        </main>
      </div>
      {seg && <MfaActivar onClose={() => { setSeg(false); supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => setTieneMfa(!!data && (data.nextLevel === 'aal2' || data.currentLevel === 'aal2'))) }} />}
    </div>
  )
}

export default function App() {
  const q = new URLSearchParams(window.location.search)
  const pagina = q.get('s') ? <Compartido token={q.get('s')} />
    : q.get('encuesta') ? <EncuestaPublica token={q.get('encuesta')} />
    : q.get('firma') ? <FirmaPublica token={q.get('firma')} />
    : q.has('verificar') ? <VerificarCertificado codigo={q.get('verificar')} />
    : q.has('pqrs') ? <PqrsPublica />
    : q.has('empleo') ? <EmpleoPublico />
    : q.has('politica') ? <PoliticaPublica />
    : <Principal />
  return <><EstilosEco /><DialogoHost /><ToastHost /><AtajosGlobales />{pagina}</>
}
