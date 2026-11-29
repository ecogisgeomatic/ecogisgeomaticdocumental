// Contratos de Ecogis Geomatic S.A.S.: contrato individual de trabajo (empleado directo) y
// contrato de prestación de servicios (contratista). Plantillas base: deben ser revisadas por un asesor jurídico.
import { EMPRESA, TIPOS_DOC, fechaLarga, fechaExpedicionTexto, fmtDocumento, miles, hoyBogota } from './certificadoPdf.js'

// ---------- Números en letras ----------
const M30 = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const DEC = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']
const menosMil = n => {
  if (n === 100) return 'cien'
  const c = Math.floor(n / 100), r = n % 100; let t = c ? CEN[c] + ' ' : ''
  if (r < 30) t += r ? M30[r] : ''; else t += DEC[Math.floor(r / 10)] + (r % 10 ? ' y ' + M30[r % 10] : '')
  return t.trim()
}
const apocope = t => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')
const grande = n => {
  if (n < 1000) return menosMil(n)
  if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return (m === 1 ? 'mil' : apocope(grande(m)) + ' mil') + (r ? ' ' + menosMil(r) : '') }
  const m = Math.floor(n / 1e6), r = n % 1e6; return (m === 1 ? 'un millón' : apocope(grande(m)) + ' millones') + (r ? ' ' + grande(r) : '')
}
export const numeroALetras = n => (Math.round(n) === 0 ? 'cero' : grande(Math.round(n)))
export const valorEnLetras = n => `${numeroALetras(n).toUpperCase()}${n >= 1e6 && Math.round(n) % 1e6 === 0 ? ' DE' : ''} PESOS MONEDA CORRIENTE ($${miles(n)})`

// ---------- Duración ----------
const dUTC = iso => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d) }
export const diasEntre = (a, b) => Math.round((dUTC(b) - dUTC(a)) / 86400000) + 1
export const duracionTexto = (ini, fin) => {
  const [y1, m1, d1] = ini.split('-').map(Number), [y2, m2] = fin.split('-').map(Number), base = (y2 - y1) * 12 + (m2 - m1)
  for (const k of [base + 1, base, base - 1]) {
    if (k > 0 && new Date(Date.UTC(y1, m1 - 1 + k, d1 - 1)).toISOString().slice(0, 10) === fin) return `${numeroALetras(k)} (${k}) ${k === 1 ? 'mes' : 'meses'}`
  }
  const dias = diasEntre(ini, fin); return `${numeroALetras(dias)} (${dias}) días calendario`
}
export const pruebaPorDefecto = v => {
  if (v.modalidad === 'a término fijo' && v.fecha_fin) { const d = Math.min(60, Math.max(1, Math.floor(diasEntre(v.fecha_inicio, v.fecha_fin) / 5))); return `${numeroALetras(d)} (${d}) días` }
  return v.modalidad === 'por obra o labor' ? 'treinta (30) días' : 'dos (2) meses'
}

const b = t => ({ t, b: true }), n = t => ({ t })
const ORD = ['PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA', 'DÉCIMA', 'DÉCIMA PRIMERA', 'DÉCIMA SEGUNDA', 'DÉCIMA TERCERA', 'DÉCIMA CUARTA', 'DÉCIMA QUINTA', 'DÉCIMA SEXTA', 'DÉCIMA SÉPTIMA', 'DÉCIMA OCTAVA', 'DÉCIMA NOVENA', 'VIGÉSIMA']
const dedicTxt = d => (/^(de|por|según)\s/i.test(d || '') ? d : 'de ' + (d || 'tiempo completo'))

// Valores por defecto del formulario de contrato
export const extraPorDefecto = v => ({
  ciudad: EMPRESA.ciudad, fecha_suscripcion: hoyBogota(), lugar_ejecucion: `la sede de la empresa en ${EMPRESA.ciudad} y los sitios de ejecución de los proyectos`,
  valor: v.valor_mensual ?? '', direccion: '', correo: '', telefono: '', jornada: '', clausulas_extra: '',
  periodo_prueba: v.tipo_vinculacion === 'empleado' ? pruebaPorDefecto(v) : '',
  forma_pago: v.tipo_vinculacion === 'empleado' ? 'por mensualidades vencidas, el último día hábil de cada mes, mediante transferencia bancaria a la cuenta que el trabajador designe'
    : 'por mensualidades vencidas, dentro de los diez (10) días hábiles siguientes a la presentación de la cuenta de cobro o factura, del informe de actividades y de la certificación de pago de los aportes al Sistema de Seguridad Social Integral'
})

// ---------- Texto ----------
export const construirContrato = (v, x) => {
  const emp = v.tipo_vinculacion === 'empleado', fem = v.genero === 'F', R = EMPRESA.representante
  const valor = Number(String(x.valor).replace(/\D/g, '')) || 0
  const ini = fechaLarga(v.fecha_inicio), fin = v.fecha_fin ? fechaLarga(v.fecha_fin) : null
  const docT = `${TIPOS_DOC[v.tipo_documento] || 'documento de identidad'} No. ${fmtDocumento(v.documento, v.tipo_documento)}`
  const nombre = String(v.nombre).toUpperCase(), cargo = String(v.cargo)
  const identif = fem ? 'identificada' : 'identificado', domic = fem ? 'domiciliada' : 'domiciliado'
  const funciones = (v.funciones || []).filter(Boolean)
  const dom = x.direccion ? `, ${domic} en ${x.direccion}` : ''
  const cierre = `Para constancia, las partes firman el presente contrato en dos (2) ejemplares del mismo tenor, en la ciudad de ${x.ciudad || EMPRESA.ciudad}, ${fechaExpedicionTexto(x.fecha_suscripcion)}.`
  const bl = []
  let ci = 0
  const CL = (titulo, ...parrs) => { parrs.forEach((p, i) => bl.push({ k: 'p', runs: i === 0 ? [b(`CLÁUSULA ${ORD[ci]}. ${titulo}. `), ...p] : p })); ci++ }
  const L = items => bl.push({ k: 'lista', items })
  const extra = (x.clausulas_extra || '').split('\n').map(t => t.trim()).filter(Boolean)
  const firmas = (r1, r2) => bl.push({ k: 'firmas', izq: r1, der: r2 })
  const repl = { nombre: R.nombre, doc: `C.C. No. ${fmtDocumento(R.documento, 'CC')}`, cargo: R.cargo + ' de ' + EMPRESA.razon }
  const emprPart = [b(EMPRESA.razon), n(`, sociedad identificada con NIT ${EMPRESA.nit}, con domicilio principal en ${EMPRESA.domicilio}, representada legalmente por `), b(R.nombre), n(`, mayor de edad, identificado con cédula de ciudadanía No. ${fmtDocumento(R.documento, 'CC')}, quien obra en calidad de ${R.cargo}`)]

  if (emp) {
    const mod = v.modalidad || 'a término indefinido'
    const tipo = mod === 'a término fijo' ? 'A TÉRMINO FIJO' : mod === 'por obra o labor' ? 'POR OBRA O LABOR DETERMINADA' : 'A TÉRMINO INDEFINIDO'
    const titulo = `CONTRATO INDIVIDUAL DE TRABAJO ${tipo}`
    const durTxt = mod === 'a término fijo' && v.fecha_fin ? `${duracionTexto(v.fecha_inicio, v.fecha_fin)} (del ${ini} al ${fin})` : mod === 'por obra o labor' ? 'Por la duración de la obra o labor contratada' : 'Indefinido'
    bl.push({ k: 'titulo', t: titulo })
    bl.push({ k: 'datos', filas: [
      ['Empleador', `${EMPRESA.razon} · NIT ${EMPRESA.nit}`], ['Domicilio del empleador', EMPRESA.domicilio], ['Representante legal', `${R.nombre} · C.C. No. ${fmtDocumento(R.documento, 'CC')}`],
      ['Trabajador' + (fem ? 'a' : ''), nombre], ['Documento de identidad', docT], ['Domicilio del trabajador', x.direccion || '—'], ['Correo y teléfono', [x.correo, x.telefono].filter(Boolean).join(' · ') || '—'],
      ['Cargo', cargo], ['Lugar de contratación', x.ciudad || EMPRESA.ciudad], ['Lugar de prestación del servicio', x.lugar_ejecucion || '—'],
      ['Fecha de inicio', ini], ['Duración', durTxt], ['Salario mensual', valor ? valorEnLetras(valor) : '—'], ['Periodo de prueba', x.periodo_prueba || 'No se pacta']
    ] })
    bl.push({ k: 'p', runs: [n('Entre '), ...emprPart, n(', en adelante '), b('EL EMPLEADOR'), n(`, y `), b(nombre), n(`, ${identif} con ${docT}${dom}, en adelante `), b(fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR'), n(`, se celebra el presente contrato individual de trabajo ${tipo.toLowerCase()}, regido por el Código Sustantivo del Trabajo y las siguientes cláusulas:`)] })
    CL('OBJETO Y CARGO', [n(`${fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR'} se obliga a poner al servicio de EL EMPLEADOR su capacidad normal de trabajo, de manera exclusiva en el desempeño del cargo de `), b(cargo.toUpperCase()), n(', y a cumplir las siguientes funciones principales, además de las afines y complementarias que EL EMPLEADOR le asigne de acuerdo con la ley:')])
    L(funciones.length ? funciones : ['Las propias del cargo, según las instrucciones de EL EMPLEADOR.'])
    CL('LUGAR DE PRESTACIÓN DEL SERVICIO', [n(`El servicio se prestará en ${x.lugar_ejecucion || 'la sede de la empresa'}. Dada la naturaleza de las actividades de EL EMPLEADOR, el trabajo podrá desarrollarse en campo, en los sitios donde se ejecuten sus proyectos, sin que ello modifique las condiciones esenciales del contrato; los gastos de desplazamiento, alojamiento y alimentación que se causen por comisiones de servicio serán asumidos por EL EMPLEADOR conforme a las políticas internas.`)])
    if (mod === 'a término fijo') CL('DURACIÓN', [n(`El contrato es a término fijo, por un plazo de ${v.fecha_fin ? duracionTexto(v.fecha_inicio, v.fecha_fin) : 'el término que se indica en el encabezado'}, contado desde el ${ini}${fin ? ' hasta el ' + fin : ''}. El contrato se prorrogará por periodos iguales o diferentes, hasta tres (3) veces conforme a la ley; si ninguna de las partes avisa por escrito a la otra su decisión de no prorrogarlo con una antelación no inferior a treinta (30) días al vencimiento, se entenderá renovado por un periodo igual al inicial.`)])
    else if (mod === 'por obra o labor') CL('DURACIÓN', [n(`El contrato se pacta por la duración de la obra o labor determinada que se describe a continuación: ${v.objeto || 'la ejecución de las actividades propias del cargo dentro del proyecto asignado por EL EMPLEADOR'}. Se inicia el ${ini} y terminará cuando finalice la obra o labor para la cual fue contratado ${fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR'}.`)])
    else CL('DURACIÓN', [n(`El contrato es a término indefinido y se inicia el ${ini}. Podrá terminar por las causas y con las formalidades previstas en la ley.`)])
    CL('PERIODO DE PRUEBA', [n(x.periodo_prueba ? `Las partes pactan un periodo de prueba de ${x.periodo_prueba}, contado desde la fecha de inicio, que no podrá exceder los límites legales. Durante este periodo cualquiera de las partes podrá terminar el contrato unilateralmente, en cualquier momento y sin previo aviso, sin que haya lugar a indemnización. Vencido el periodo de prueba, el contrato continúa con las condiciones pactadas.` : 'Las partes no pactan periodo de prueba.')])
    CL('REMUNERACIÓN', [n(`EL EMPLEADOR pagará a ${fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR'} un salario ordinario mensual de ${valor ? valorEnLetras(valor) : '________________'}, pagadero ${x.forma_pago}. El salario remunera también los descansos dominicales y festivos. Se reconocerá el auxilio de transporte y demás conceptos cuando legalmente correspondan, y el salario nunca será inferior al mínimo legal vigente.`)],
      [n('Conforme al artículo 128 del Código Sustantivo del Trabajo, las partes acuerdan que no constituyen salario, ni se tendrán en cuenta como base para liquidar prestaciones sociales o aportes, los beneficios o auxilios habituales u ocasionales que EL EMPLEADOR otorgue por mera liberalidad, ni los que se entreguen para facilitar el desempeño de las funciones.')])
    CL('JORNADA DE TRABAJO', [n(x.jornada ? x.jornada : 'La jornada ordinaria será la máxima legal vigente, distribuida en los horarios que defina EL EMPLEADOR de acuerdo con la ley y el reglamento interno de trabajo. El trabajo suplementario, nocturno, dominical o festivo solo se reconocerá cuando haya sido autorizado previamente por EL EMPLEADOR y se pagará con los recargos de ley.')])
    CL(`OBLIGACIONES ${fem ? 'DE LA TRABAJADORA' : 'DEL TRABAJADOR'}`, [n('Además de las obligaciones legales, el trabajador se compromete a:')])
    L(['Cumplir con diligencia, eficiencia y buena fe las funciones asignadas, y acatar las instrucciones de EL EMPLEADOR y de sus superiores.', 'Guardar absoluta lealtad y reserva sobre la información, bases de datos, cartografía, metodologías y demás asuntos de EL EMPLEADOR y de sus clientes.', 'Cuidar y devolver en buen estado los equipos, herramientas, software, licencias y demás bienes que se le entreguen.', 'Cumplir el Sistema de Gestión de Seguridad y Salud en el Trabajo, usar los elementos de protección personal y reportar de inmediato los incidentes y accidentes.', 'Cumplir el reglamento interno de trabajo y las políticas de la empresa, y abstenerse de realizar actividades que compitan con las de EL EMPLEADOR durante la vigencia del contrato.'])
    CL('OBLIGACIONES DEL EMPLEADOR', [n(`EL EMPLEADOR se obliga a pagar oportunamente el salario; a afiliar a ${fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR'} y mantenerlo${fem ? 'la' : ''} afiliado al Sistema de Seguridad Social Integral (salud, pensión y riesgos laborales) y a una caja de compensación familiar; a reconocer las prestaciones sociales (cesantías, intereses sobre las cesantías, prima de servicios) y las vacaciones de acuerdo con la ley; a entregar la dotación cuando corresponda; y a procurar condiciones seguras de trabajo.`)])
    CL('CONFIDENCIALIDAD', [n('El trabajador se obliga a no divulgar, copiar ni usar en beneficio propio o de terceros la información confidencial a la que tenga acceso por razón de su cargo. Esta obligación se mantiene después de terminado el contrato, y su incumplimiento dará lugar a las acciones legales correspondientes.')])
    CL('PROPIEDAD INTELECTUAL', [n('Los productos, obras, bases de datos, cartografía, códigos, informes y demás creaciones que el trabajador elabore en ejecución del contrato o con los recursos de EL EMPLEADOR pertenecerán a este, o a su cliente cuando así corresponda, y se le ceden los derechos patrimoniales de autor en los términos de la ley, sin perjuicio de los derechos morales que correspondan al autor.')])
    CL('PROTECCIÓN DE DATOS PERSONALES', [n('El trabajador autoriza a EL EMPLEADOR para tratar sus datos personales con fines laborales, de seguridad social, nómina, seguridad y salud en el trabajo y cumplimiento de obligaciones legales, conforme a la Ley 1581 de 2012 y a la política de tratamiento de datos de la empresa.')])
    CL('TERMINACIÓN', [n('El contrato terminará por las causas legales, por mutuo acuerdo, por justa causa de cualquiera de las partes en los términos de la ley o por decisión unilateral con el reconocimiento de la indemnización a que haya lugar. Al terminar, el trabajador devolverá los bienes de la empresa, suscribirá el paz y salvo y se practicará el examen médico de egreso.')])
    CL('MODIFICACIONES Y OTROSÍ', [n('Cualquier modificación al presente contrato deberá constar por escrito y estar firmada por las partes. Este contrato reemplaza cualquier acuerdo verbal o escrito anterior entre ellas sobre el mismo objeto.')])
    CL('NOTIFICACIONES', [n(`Las notificaciones a EL EMPLEADOR se enviarán a ${EMPRESA.domicilio} o a ${EMPRESA.correo}; las dirigidas al trabajador, a la dirección y los datos de contacto indicados en este contrato.`)])
    extra.forEach(t => CL('CLÁUSULA ADICIONAL', [n(t)]))
    bl.push({ k: 'p', runs: [n(cierre)] })
    firmas({ rol: 'EL EMPLEADOR', ...repl }, { rol: fem ? 'LA TRABAJADORA' : 'EL TRABAJADOR', nombre, doc: `${(TIPOS_DOC[v.tipo_documento] && { CC: 'C.C. No.', CE: 'C.E. No.', PPT: 'PPT No.', PAS: 'Pasaporte No.' }[v.tipo_documento]) || 'Doc. No.'} ${fmtDocumento(v.documento, v.tipo_documento)}`, cargo })
    return { blocks: bl, titulo, nombreArchivo: `Contrato-de-trabajo_${v.nombre}` }
  }

  // ----- Contratista -----
  const mod = v.modalidad || 'prestación de servicios'
  const tipoC = /consultor/i.test(mod) ? 'CONTRATO DE CONSULTORÍA' : /apoyo/i.test(mod) ? 'CONTRATO DE PRESTACIÓN DE SERVICIOS DE APOYO A LA GESTIÓN' : 'CONTRATO DE PRESTACIÓN DE SERVICIOS PROFESIONALES'
  const titulo = tipoC + (v.numero_contrato ? ` No. ${v.numero_contrato}` : '')
  bl.push({ k: 'titulo', t: titulo })
  bl.push({ k: 'datos', filas: [
    ['Contratante', `${EMPRESA.razon} · NIT ${EMPRESA.nit}`], ['Representante legal', `${R.nombre} · C.C. No. ${fmtDocumento(R.documento, 'CC')}`],
    ['Contratista', nombre], ['Documento de identidad', docT], ['Domicilio del contratista', x.direccion || '—'], ['Correo y teléfono', [x.correo, x.telefono].filter(Boolean).join(' · ') || '—'],
    ['Rol o perfil', cargo], ['Plazo', fin ? `${duracionTexto(v.fecha_inicio, v.fecha_fin)} (del ${ini} al ${fin})` : `Desde el ${ini}, hasta cumplir el objeto`], ['Honorarios mensuales', valor ? valorEnLetras(valor) : '—'], ['Lugar de ejecución', x.lugar_ejecucion || '—']
  ] })
  bl.push({ k: 'p', runs: [n('Entre '), ...emprPart, n(', en adelante '), b('EL CONTRATANTE'), n(', y '), b(nombre), n(`, ${identif} con ${docT}${dom}, en adelante `), b('EL CONTRATISTA'), n(`, se celebra el presente ${titulo.toLowerCase().replace(/ no\. .*/, '')}, previas las siguientes `), b('CONSIDERACIONES: '), n('(i) que EL CONTRATANTE desarrolla actividades de ingeniería, estudios territoriales y consultoría especializada en geomática y requiere apoyo para la ejecución de sus proyectos; (ii) que EL CONTRATISTA cuenta con la idoneidad, la experiencia y la autonomía para ejecutar el objeto aquí descrito; y (iii) que las actividades se contratan de manera independiente, sin que impliquen subordinación. En consecuencia, las partes acuerdan las siguientes cláusulas:')] })
  CL('OBJETO', [n(`EL CONTRATISTA se obliga con EL CONTRATANTE a prestar sus servicios como `), b(cargo), n(v.objeto ? `, con plena autonomía técnica y administrativa, para: ${v.objeto.replace(/[.\s]+$/, '')}.` : ', con plena autonomía técnica y administrativa, ejecutando las obligaciones descritas en la cláusula siguiente.')])
  CL('OBLIGACIONES DEL CONTRATISTA', [n('En desarrollo del objeto, EL CONTRATISTA se obliga a:')])
  L([...(funciones.length ? funciones : ['Ejecutar las actividades propias del objeto del contrato.']), 'Cumplir el objeto con calidad, oportunidad y conforme a los estándares técnicos y de calidad de EL CONTRATANTE, y presentar los informes y productos que se le soliciten.', 'Informar oportunamente cualquier novedad que afecte la ejecución del contrato.', 'Cumplir las normas de seguridad y salud en el trabajo cuando ejecute actividades en campo o en instalaciones de terceros.', 'Responder por los equipos, información y bienes que EL CONTRATANTE le entregue, y devolverlos al terminar el contrato.'])
  CL('OBLIGACIONES DEL CONTRATANTE', [n('EL CONTRATANTE se obliga a pagar los honorarios en la forma pactada, a suministrar la información y los recursos necesarios para la ejecución del objeto, y a revisar y pronunciarse sobre los productos entregados dentro de un plazo razonable.')])
  CL('PLAZO', [n(fin ? `El plazo de ejecución es de ${duracionTexto(v.fecha_inicio, v.fecha_fin)}, contado desde el ${ini} hasta el ${fin}, sin perjuicio de su terminación anticipada conforme a este contrato. Podrá prorrogarse por escrito de común acuerdo.` : `El contrato se inicia el ${ini} y se ejecutará por el tiempo requerido para el cumplimiento del objeto, sin perjuicio de su terminación conforme a este contrato.`), n(` EL CONTRATISTA prestará sus servicios con una dedicación ${dedicTxt(v.dedicacion)}, organizando libremente su tiempo y método de trabajo.`)])
  CL('VALOR Y FORMA DE PAGO', [n(`EL CONTRATANTE pagará a EL CONTRATISTA, por concepto de honorarios, la suma mensual de ${valor ? valorEnLetras(valor) : '________________'}, pagadera ${x.forma_pago}. Los pagos están sujetos a las retenciones e impuestos que establezca la ley.`)])
  CL('NATURALEZA E INDEPENDENCIA', [n('El presente contrato es de naturaleza civil y comercial. EL CONTRATISTA actúa con plena autonomía técnica, administrativa y financiera, por lo que entre las partes no existe relación laboral ni subordinación, y no se generan salarios, prestaciones sociales ni indemnizaciones laborales a cargo de EL CONTRATANTE. Las instrucciones que se impartan tendrán carácter de coordinación técnica para el cumplimiento del objeto.')])
  CL('SEGURIDAD SOCIAL', [n('Es responsabilidad exclusiva de EL CONTRATISTA afiliarse y cotizar al Sistema General de Seguridad Social (salud, pensión y riesgos laborales) conforme a la normativa vigente, y acreditar el pago de sus aportes como condición para cada pago. EL CONTRATANTE podrá abstenerse de pagar mientras no se acredite el cumplimiento de esta obligación.')])
  CL('SUPERVISIÓN', [n('La supervisión del contrato estará a cargo del Representante Legal de EL CONTRATANTE o de la persona que este designe por escrito, quien verificará el cumplimiento de las obligaciones y recibirá los productos.')])
  CL('CONFIDENCIALIDAD', [n('EL CONTRATISTA se obliga a guardar reserva sobre la información, bases de datos, cartografía, metodologías y demás asuntos de EL CONTRATANTE y de sus clientes a los que tenga acceso, durante la vigencia del contrato y por dos (2) años más.')])
  CL('PROPIEDAD INTELECTUAL', [n('Los productos, cartografía, bases de datos, códigos, informes y demás resultados elaborados en ejecución de este contrato serán de propiedad de EL CONTRATANTE, o de su cliente cuando así corresponda. EL CONTRATISTA cede los derechos patrimoniales de autor sobre ellos en los términos de la ley, sin perjuicio de los derechos morales, y garantiza su originalidad y el uso de software y datos debidamente licenciados.')])
  CL('PROTECCIÓN DE DATOS PERSONALES', [n('EL CONTRATISTA autoriza a EL CONTRATANTE para tratar sus datos personales con fines contractuales, tributarios y de cumplimiento legal, conforme a la Ley 1581 de 2012, y se obliga a tratar los datos personales a los que acceda en la ejecución del contrato únicamente para este fin y conforme a la ley.')])
  CL('CESIÓN Y SUBCONTRATACIÓN', [n('EL CONTRATISTA no podrá ceder el contrato ni subcontratar su ejecución sin autorización previa y escrita de EL CONTRATANTE.')])
  CL('TERMINACIÓN', [n('El contrato terminará por: (a) vencimiento del plazo; (b) cumplimiento del objeto; (c) mutuo acuerdo; (d) incumplimiento grave de las obligaciones, previo aviso escrito y un plazo de cinco (5) días hábiles para subsanar; (e) decisión de cualquiera de las partes, con aviso escrito de quince (15) días calendario; y (f) fuerza mayor o caso fortuito que impida su ejecución. En todos los casos se pagarán los honorarios proporcionales a lo ejecutado y recibido a satisfacción.')])
  CL('SOLUCIÓN DE CONTROVERSIAS', [n(`Las diferencias se buscarán resolver primero por arreglo directo y, de no lograrse, mediante conciliación ante un centro de conciliación de ${(x.ciudad || EMPRESA.ciudad).split(',')[0]}, antes de acudir a la jurisdicción competente.`)])
  CL('NOTIFICACIONES', [n(`Las notificaciones a EL CONTRATANTE se enviarán a ${EMPRESA.domicilio} o a ${EMPRESA.correo}; las dirigidas a EL CONTRATISTA, a la dirección y los datos de contacto indicados en este contrato.`)])
  CL('PERFECCIONAMIENTO', [n('El contrato se perfecciona con la firma de las partes, y se entiende que sustituye cualquier acuerdo anterior sobre el mismo objeto.')])
  extra.forEach(t => CL('CLÁUSULA ADICIONAL', [n(t)]))
  bl.push({ k: 'p', runs: [n(cierre)] })
  firmas({ rol: 'EL CONTRATANTE', ...repl }, { rol: 'EL CONTRATISTA', nombre, doc: `${{ CC: 'C.C. No.', CE: 'C.E. No.', PPT: 'PPT No.', PAS: 'Pasaporte No.' }[v.tipo_documento] || 'Doc. No.'} ${fmtDocumento(v.documento, v.tipo_documento)}`, cargo })
  return { blocks: bl, titulo, nombreArchivo: `${/consultor/i.test(mod) ? 'Contrato-de-consultoria' : 'Contrato-de-prestacion-de-servicios'}_${v.nombre}` }
}

// ---------- Edición de cláusulas: el texto se edita como texto plano; **así** se marca la negrita ----------
export const runsATexto = runs => runs.map(r => { if (!r.b) return r.t; const c = r.t.trimEnd(); return `**${c}**${r.t.slice(c.length)}` }).join('')
export const textoARuns = txt => String(txt).split('**').map((t, i) => ({ t, b: i % 2 === 1 })).filter(r => r.t !== '')
export const bloquesAEditable = bl => bl.map(x => (x.k === 'p' ? { k: 'p', texto: runsATexto(x.runs) } : x.k === 'lista' ? { k: 'lista', texto: x.items.join('\n') } : x.k === 'titulo' ? { k: 'titulo', texto: x.t } : x))
export const bloquesDesdeEditable = ed => ed
  .map(x => (x.k === 'p' ? { k: 'p', runs: textoARuns(x.texto) } : x.k === 'lista' ? { k: 'lista', items: x.texto.split('\n').map(t => t.trim()).filter(Boolean) } : x.k === 'titulo' ? { k: 'titulo', t: x.texto } : x))
  .filter(x => !(x.k === 'p' && !x.runs.length) && !(x.k === 'lista' && !x.items.length))

export const nombreArchivoContrato = (v, x) => construirContrato(v, x).nombreArchivo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') + '.pdf'

// ---------- PDF ----------
export const generarContratoPdf = async ({ PDFLib, v, x, logoPng, logoAsp, vistaPrevia, blocks: bloquesEditados }) => {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const W = 595.28, H = 841.89, M = 62, AN = W - 2 * M, SZ = 10, LEAD = 12.9, LIMITE = 96
  const tinta = rgb(0.07, 0.07, 0.08), azul = rgb(0.13, 0.22, 0.5), gris = rgb(0.46, 0.47, 0.5)
  let logo = null; try { if (logoPng) { logo = await pdf.embedPng(logoPng); logo.asp = logoAsp || 3.2 } } catch { logo = null }
  const { blocks: bloquesBase, titulo } = construirContrato(v, x), blocks = bloquesEditados || bloquesBase
  pdf.setTitle(titulo); pdf.setAuthor(EMPRESA.razon); pdf.setCreator('Gerencia Ecogis Geomatic')
  const limpio = t => String(t ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF\u2022\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u20AC]/g, '?')
  const wd = (t, f, sz = SZ) => { let w = 0; for (const ch of t) w += f.widthOfTextAtSize(ch, sz); return w }
  const palabras = runs => {
    const out = []; let nueva = true
    for (const r of runs) limpio(r.t).split(' ').forEach((p, i) => { if (i > 0) nueva = true; if (p === '') return; if (nueva || !out.length) out.push({ segs: [{ t: p, b: !!r.b }] }); else out[out.length - 1].segs.push({ t: p, b: !!r.b }); nueva = false })
    out.forEach(w => { w.w = w.segs.reduce((a, s) => a + wd(s.t, s.b ? bold : font), 0) }); return out
  }
  const envolver = (ws, maxW) => { const sp = wd(' ', font), ls = []; let l = [], w = 0; for (const p of ws) { const nw = l.length ? w + sp + p.w : p.w; if (nw > maxW && l.length) { ls.push(l); l = [p]; w = p.w } else { l.push(p); w = nw } } if (l.length) ls.push(l); return ls }
  const st = { page: null, y: 0, n: 0 }
  const nueva = () => {
    const pg = pdf.addPage([W, H]); st.page = pg; st.n++
    if (vistaPrevia) pg.drawText('VISTA PREVIA', { x: 110, y: 250, size: 84, font: bold, color: rgb(0.8, 0.82, 0.86), opacity: 0.5, rotate: degrees(40) })
    const hl = st.n === 1 ? 40 : 26
    if (logo) pg.drawImage(logo, { x: M, y: H - 40 - hl, width: hl * logo.asp, height: hl }); else pg.drawText(EMPRESA.razon, { x: M, y: H - 62, size: 13, font: bold, color: azul })
    const y = H - 40 - hl - 10; pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.9, color: azul }); st.y = y - 22
  }
  const asegurar = h => { if (st.y - h < LIMITE) nueva() }
  const linea = (ws, x, y, maxW, just) => {
    const sp = wd(' ', font); let gap = sp
    if (just && ws.length > 1) { const g = sp + (maxW - ws.reduce((a, p) => a + p.w, 0) - sp * (ws.length - 1)) / (ws.length - 1); if (g >= sp * 0.7 && g <= sp * 3.2) gap = g }
    let cx = x; for (const p of ws) { for (const s of p.segs) { const f = s.b ? bold : font; st.page.drawText(s.t, { x: cx, y, size: SZ, font: f, color: tinta }); cx += wd(s.t, f) } cx += gap }
  }
  const parrafo = (runs, { x = M, maxW = AN, despues = 7, marca = null } = {}) => {
    const ls = envolver(palabras(runs), maxW)
    ls.forEach((ws, i) => { asegurar(LEAD); if (marca && i === 0) st.page.drawText(marca, { x: x - 16, y: st.y, size: SZ, font, color: tinta }); linea(ws, x, st.y, maxW, i < ls.length - 1); st.y -= LEAD })
    st.y -= despues
  }
  nueva()
  for (const bk of blocks) {
    if (bk.k === 'titulo') {
      for (const ln of envolver(palabras([{ t: bk.t, b: true }]), (AN - 10) * 10 / 13)) {
        const txt = ln.map(p => p.segs.map(q => q.t).join('')).join(' '), w = wd(txt, bold, 13)
        st.page.drawText(txt, { x: (W - w) / 2, y: st.y, size: 13, font: bold, color: tinta }); st.y -= 17
      }
      st.y -= 6
    } else if (bk.k === 'datos') {
      const colW = 150
      for (const [k, val] of bk.filas) {
        const ls = envolver(palabras([n2(val)]), AN - colW - 8), alto = Math.max(1, ls.length) * LEAD + 3
        asegurar(alto); st.page.drawText(limpio(k), { x: M, y: st.y, size: 9, font: bold, color: gris })
        ls.forEach((ws, i) => linea(ws, M + colW, st.y - i * LEAD, AN - colW, false))
        const yl = st.y - (Math.max(1, ls.length) - 1) * LEAD - 5
        st.page.drawLine({ start: { x: M, y: yl }, end: { x: W - M, y: yl }, thickness: 0.3, color: rgb(0.86, 0.87, 0.89) })
        st.y -= alto
      }
      st.y -= 10
    } else if (bk.k === 'p') parrafo(bk.runs)
    else if (bk.k === 'lista') bk.items.forEach((it, i) => parrafo([{ t: it }], { x: M + 26, maxW: AN - 26, despues: 3.5, marca: String.fromCharCode(97 + i) + ')' }))
    else if (bk.k === 'firmas') {
      st.y -= 8; asegurar(130)
      const y0 = st.y - 50
      ;[[bk.izq, M], [bk.der, M + AN / 2 + 8]].forEach(([f, x0]) => {
        st.page.drawText(limpio(f.rol), { x: x0, y: y0 + 54, size: 9, font: bold, color: gris })
        st.page.drawLine({ start: { x: x0, y: y0 }, end: { x: x0 + AN / 2 - 24, y: y0 }, thickness: 0.8, color: tinta })
        ;[[f.nombre, bold], [f.doc, font], [f.cargo, font]].forEach(([t, fo], i) => { const ls = envolver(palabras([{ t, b: fo === bold }]), AN / 2 - 24); ls.forEach((ws, j) => linea(ws, x0, y0 - 13 - i * 13 - (j ? j * 11.5 : 0), AN / 2 - 24, false)) })
      })
      st.y = y0 - 60
    }
  }
  const pgs = pdf.getPages()
  pgs.forEach((pg, i) => {
    pg.drawText(limpio(`${EMPRESA.razon} · NIT ${EMPRESA.nit} · ${EMPRESA.domicilio}`), { x: M, y: 38, size: 7.5, font, color: gris })
    pg.drawLine({ start: { x: M, y: 50 }, end: { x: W - M, y: 50 }, thickness: 0.6, color: azul })
    const t = `Página ${i + 1} de ${pgs.length}`; pg.drawText(t, { x: W - M - wd(t, font, 8), y: 38, size: 8, font, color: gris })
  })
  return pdf.save()
}
const n2 = t => ({ t })
