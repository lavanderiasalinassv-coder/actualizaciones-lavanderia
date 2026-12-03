import { jsPDF } from 'jspdf'
import type { Orden } from '@/composables/useOrdenes'
import logoTicket from '@/assets/logo.jpg'
import { getApiBaseUrl } from '@/composables/useApiConfig'
import QRCode from 'qrcode'
import { crearPayloadCupon } from '@/utils/cuponQr'
import {
  bluetoothDisponible,
  imprimirHtmlEnImpresoraBluetooth,
  tieneImpresoraBluetoothPredeterminada,
} from '@/composables/useBluetoothPrinter'

export { logoTicket }

export type DisenoImpresion = { ancho:number; tamanoFuente:number; invertirImpresion:boolean; mostrarLogo:boolean; logoUrl:string; mostrarTelefono:boolean; mostrarCorreo:boolean; mostrarEntrega:boolean; mostrarDetalles:boolean; mostrarServicios:boolean; mostrarPrecios:boolean; mostrarPago:boolean; mostrarTotalOrden:boolean; mostrarCodigoBarras:boolean; mostrarNombreNegocio:boolean; nombreNegocio:string; mensajeFinal:string; instruccion:string; mostrarFirma:boolean; textoAceptacion:string; mostrarPoliticas:boolean; politicas:string[]; contactoPolitica:string; mostrarDireccion:boolean; direccion:string; mostrarPromocion:boolean; promocionId:string; promocionNombre:string; promocionDescripcion:string; promocionTipoDescuento:string; promocionValor:number; promocionFechaFin:string; textoPromocion:string }
export const disenoTicketEntregado: Partial<DisenoImpresion> = {
  mensajeFinal: 'Muchas gracias por su preferencia.',
  instruccion: ''
}
const politicasImpresionPredeterminadas = ['Para retirar las prendas, es indispensable presentar este recibo como único comprobante válido.','La mora por retraso en la entrega inicia después de 2 días calendario de gracia desde la fecha prometida; luego se aplica $0.50 por día.','El plazo para realizar cualquier reclamación sobre el servicio es de 2 días hábiles después de la entrega.','La lavandería no se responsabiliza por pérdidas o daños causados por eventos fortuitos o fuerza mayor, como robos, incendios o desastres naturales, siendo este riesgo asumido por el cliente.','Las prendas no retiradas en un plazo de 30 días serán consideradas abandonadas, liberando a la lavandería de toda responsabilidad sobre ellas.','Si dichas prendas no son reclamadas en un plazo adicional de 10 días (40 días en total desde su disponibilidad), la lavandería se reserva el derecho de donarlas a refugios u organizaciones benéficas sin posibilidad de reclamos futuros.']
const disenoPredeterminado:DisenoImpresion = { ancho:80,tamanoFuente:12,invertirImpresion:false,mostrarLogo:true,logoUrl:'',mostrarNombreNegocio:true,nombreNegocio:'LAVANDERÍA SALINAS',mostrarTelefono:true,mostrarCorreo:true,mostrarEntrega:true,mostrarDetalles:true,mostrarServicios:true,mostrarPrecios:true,mostrarPago:true,mostrarTotalOrden:false,mostrarCodigoBarras:true,mensajeFinal:'¡Gracias por su preferencia!',instruccion:'Presente este ticket al retirar sus prendas.',mostrarFirma:true,textoAceptacion:'Al firmar usted acepta que la información proporcionada es correcta y que está de acuerdo con nuestras condiciones y políticas del servicio.',mostrarPoliticas:true,politicas:politicasImpresionPredeterminadas,contactoPolitica:'Dudas: lavanderiasalinassv@gmail.com · WhatsApp 2497 6699',mostrarDireccion:true,direccion:'3 calle oriente, Barrio Las Flores, Ahuachapán local número dos, situado, Ahuachapán',mostrarPromocion:false,promocionId:'',promocionNombre:'',promocionDescripcion:'',promocionTipoDescuento:'porcentaje',promocionValor:0,promocionFechaFin:'',textoPromocion:'¡Aprovecha esta promoción en tu próxima visita!' }
const CLAVE_DISENO_TICKET = 'disenos_ticket_config'
const disenoPrendasPredeterminado: DisenoImpresion = { ...disenoPredeterminado, ancho:58, tamanoFuente:11, mostrarCorreo:false, mostrarServicios:false, mostrarTotalOrden:true, mostrarPrecios:false, mostrarPago:false, mensajeFinal:'', instruccion:'', mostrarFirma:false, mostrarPoliticas:false, mostrarPromocion:false }
const cargarDisenoImpresion = async (tipo:'ticket'|'prendas'):Promise<DisenoImpresion> => {
  const base = tipo === 'prendas' ? disenoPrendasPredeterminado : disenoPredeterminado
  try {
    const respuesta=await fetch(`${getApiBaseUrl()}/disenos-ticket`)
    if(respuesta.ok){
      const config=await respuesta.json()
      try { localStorage.setItem(CLAVE_DISENO_TICKET, JSON.stringify(config)) } catch { /* El diseño sigue disponible aunque el navegador no permita guardar la copia local. */ }
      const diseno = {...base,...config[tipo]}
      return diseno
    }
  } catch { /* Continúa con la copia local si no está disponible el servidor. */ }
  try {
    const local=JSON.parse(localStorage.getItem(CLAVE_DISENO_TICKET) || 'null')
    if(local?.[tipo]) {
      const diseno = {...base,...local[tipo]}
      return diseno
    }
  } catch { /* Ignora una copia local dañada y usa los valores predeterminados. */ }
  return base
}

const textoSeguro = (valor: unknown) => String(valor ?? '').replace(/[\u0000-\u001f]/g, ' ').trim()
const monto = (valor: unknown) => `$${(Number(valor) || 0).toFixed(2)}`
const fechaLegible = (valor: string | null | undefined) => {
  if (!valor) return 'Sin fecha'
  const [anio, mes, dia] = valor.slice(0, 10).split('-').map(Number)
  if (!anio || !mes || !dia) return valor
  return new Intl.DateTimeFormat('es-SV', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(anio, mes - 1, dia)))
}
const fechaEntregaCorta = (valor: string) => {
  const [anio, mes, dia] = valor.slice(0, 10).split('-')
  if (!anio || !mes || !dia || !Number(anio) || !Number(mes) || !Number(dia)) return valor
  return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${anio.slice(-2)}`
}
const entregaLegible = (orden: Pick<OrdenImprimible, 'fechaEntrega' | 'horaEntrega' | 'fechaEntregaTexto'>) => {
  if (orden.fechaEntrega) return `${fechaEntregaCorta(orden.fechaEntrega)}${orden.horaEntrega ? ` a las ${textoSeguro(orden.horaEntrega)}` : ''}`
  const fechaTexto = textoSeguro(orden.fechaEntregaTexto)
  if (!fechaTexto) return ''
  return orden.horaEntrega && !fechaTexto.includes(textoSeguro(orden.horaEntrega)) ? `${fechaTexto} a las ${textoSeguro(orden.horaEntrega)}` : fechaTexto
}
const obtenerLogoBase64 = async () => {
  try {
    const response = await fetch(logoTicket)
    const blob = await response.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  } catch {
    return ''
  }
}

export const descargarPdfOrden = (orden: Orden) => {
  descargarPdfOrdenConPlantilla(orden)
}

const descargarPdfOrdenConPlantilla = (orden: Orden) => {
  const pdf = new jsPDF({ unit: 'mm', format: 'letter' })
  const margen = 16
  const ancho = pdf.internal.pageSize.getWidth()
  const alto = pdf.internal.pageSize.getHeight()
  const total = Number(orden.total) || 0
  const subtotal = Number(orden.subtotal) || (orden.items || []).reduce((s, item) => s + Number(item.precio || 0) * Number(item.cantidad || 0), 0)
  const recibido = Number(orden.montoRecibido) || 0
  let y = 18
  const encabezado = () => {
    pdf.setFillColor(255, 255, 255); pdf.rect(0, 0, ancho, alto, 'F')
    pdf.addImage(logoTicket, 'JPEG', margen, 10, 28, 28)
    pdf.setTextColor(10, 31, 56); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(22); pdf.text('Lavandería Salinas', margen + 34, 21)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(111, 131, 153); pdf.text('Tu orden', margen + 34, 28)
    pdf.setTextColor(10, 31, 56); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.text(`Orden ${textoSeguro(orden.numero) || 'Sin número'}`, ancho - margen, 20, { align: 'right' })
    pdf.setDrawColor(10, 31, 56); pdf.setLineWidth(.6); pdf.line(margen, 42, ancho - margen, 42); pdf.setTextColor(20, 39, 61); y = 53
  }
  const siguientePagina = () => { pdf.addPage(); encabezado() }
  encabezado()
  pdf.setFillColor(243, 251, 250); pdf.setDrawColor(205, 235, 230); pdf.roundedRect(margen, y, ancho - margen * 2, 58, 3, 3, 'FD')
  pdf.setTextColor(18, 58, 102); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.text(`Orden ${textoSeguro(orden.numero) || 'Sin número'}`, margen + 6, y + 8)
  const campo = (label: string, value: string, x: number, yy: number) => { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.text(`${label}:`, x, yy); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.text(pdf.splitTextToSize(value || '-', 76), x, yy + 5) }
  const fechaCreacion = orden.createdAt ? fechaLegible(orden.createdAt) : '-'
  const estadoOrden = ({ pendiente: 'Pendiente', en_proceso: 'En proceso', listo: 'Listo', entregado: 'Entregado', cerrada: 'Cerrada', cancelada: 'Cancelada', 'Cerrada-Cancelada': 'Cerrada y cancelada' } as Record<string, string>)[orden.estado] || textoSeguro(orden.estado)
  const estadoPago = ({ porCobrar: 'Por cobrar', anticipo: 'Anticipo', pagado: 'Pagado' } as Record<string, string>)[orden.estadoPago] || textoSeguro(orden.estadoPago)
  const metodoPago = ({ efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' } as Record<string, string>)[orden.metodoPago] || textoSeguro(orden.metodoPago)
  campo('Cliente', textoSeguro(orden.nombreCliente), margen + 6, y + 15); campo('Fecha de creación', fechaCreacion, margen + 6, y + 27); campo('Estado de orden', estadoOrden, margen + 6, y + 39); campo('Pago', `${estadoPago} · ${metodoPago}`, margen + 6, y + 51)
  campo('Teléfono', textoSeguro(`${orden.codigoPais || ''} ${orden.telefono || ''}`), margen + 86, y + 15); campo('Correo', textoSeguro(orden.correo), margen + 86, y + 27); campo('Entrega', [orden.fechaEntrega ? fechaLegible(orden.fechaEntrega) : '', orden.horaEntrega].filter(Boolean).join(' a las ') || 'Sin fecha', margen + 86, y + 39); campo('Prendas recibidas', String(Number(orden.cantidadPrendas) || 0), margen + 86, y + 51)
  y += 68
  if (orden.detallesPrendas) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.text('Detalles de prendas:', margen, y); const lines = pdf.splitTextToSize(textoSeguro(orden.detallesPrendas), ancho - margen * 2 - 36); pdf.setFontSize(10); pdf.text(lines, margen + 36, y); y += Math.max(7, lines.length * 4.5) + 3 }
  pdf.setTextColor(18, 58, 102); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.text('Servicios', margen, y); y += 8
  const tabla = () => { pdf.setFillColor(10, 31, 56); pdf.rect(margen, y, ancho - margen * 2, 9, 'F'); pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); pdf.text('SERVICIO', margen + 3, y + 5.8); pdf.text('CANT.', ancho - 67, y + 5.8, { align: 'right' }); pdf.text('PRECIO', ancho - 42, y + 5.8, { align: 'right' }); pdf.text('SUBTOTAL', ancho - margen - 3, y + 5.8, { align: 'right' }); y += 13 }
  tabla()
  for (const item of orden.items || []) {
    const qty = Number(item.cantidad) || 0; const price = Number(item.precio) || 0; const name = pdf.splitTextToSize(textoSeguro(item.nombre) || 'Servicio', 92); const rowHeight = Math.max(7, name.length * 4.5)
    if (y + rowHeight > alto - 62) { siguientePagina(); tabla() }
    pdf.setTextColor(20, 39, 61); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.text(name, margen + 3, y); pdf.text(String(qty), ancho - 67, y, { align: 'right' }); pdf.text(monto(price), ancho - 42, y, { align: 'right' }); pdf.text(monto(qty * price), ancho - margen - 3, y, { align: 'right' }); y += rowHeight
  }
  y += 4; if (y > alto - 62) siguientePagina()
  const cajaX = ancho - 82; pdf.setFillColor(248, 251, 254); pdf.setDrawColor(201, 217, 232); pdf.roundedRect(cajaX, y, 66, 42, 2, 2, 'FD'); y += 7
  const totalLinea = (label: string, value: number, bold = false) => { pdf.setTextColor(10, 31, 56); pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(bold ? 12 : 9); pdf.text(label, cajaX + 4, y); pdf.text(monto(value), cajaX + 62, y, { align: 'right' }); y += bold ? 8 : 6 }
  totalLinea('Subtotal', subtotal); totalLinea('Descuento', -Math.max(0, subtotal - total)); totalLinea('Total', total, true); totalLinea('Monto recibido', recibido); totalLinea('Saldo pendiente', Math.max(0, total - recibido))
  pdf.setTextColor(111, 131, 153); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text('Gracias por su preferencia.', margen, alto - 15); pdf.setDrawColor(216, 228, 238); pdf.line(margen, alto - 11, ancho - margen, alto - 11); pdf.text('Este documento es válido como comprobante de pago emitido por Lavandería Salinas.', margen, alto - 6)
  pdf.addPage(); pdf.setFillColor(255, 249, 230); pdf.setDrawColor(255, 215, 0); pdf.roundedRect(margen, 16, ancho - margen * 2, alto - 32, 3, 3, 'FD'); pdf.addImage(logoTicket, 'JPEG', margen + 8, 24, 20, 20); pdf.setTextColor(184, 134, 11); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.text('CONDICIONES DEL SERVICIO', margen + 34, 36)
  const politicas = ['Para retirar las prendas, es indispensable presentar este recibo como único comprobante válido.', 'La mora por retraso en la entrega inicia después de 2 días calendario de gracia desde la fecha prometida; luego se aplica $0.50 por día.', 'El plazo para realizar cualquier reclamación sobre el servicio es de 2 días hábiles después de la entrega.', 'La lavandería no se responsabiliza por pérdidas o daños causados por eventos fortuitos o fuerza mayor, como robos, incendios o desastres naturales, siendo este riesgo asumido por el cliente.', 'Las prendas no retiradas en un plazo de 30 días serán consideradas abandonadas, liberando a la lavandería de toda responsabilidad sobre ellas.', 'Si dichas prendas no son reclamadas en un plazo adicional de 10 días (40 días en total desde su disponibilidad), la lavandería se reserva el derecho de donarlas a refugios u organizaciones benéficas sin posibilidad de reclamos futuros.', 'En caso de dudas, comuníquese con nosotros: lavanderiasalinassv@gmail.com o 2497 6699 por WhatsApp.']
  y = 57; pdf.setTextColor(51, 51, 51); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10)
  for (const politica of politicas) { const lines = pdf.splitTextToSize(politica, ancho - margen * 2 - 16); pdf.text(lines, margen + 8, y); y += lines.length * 4.6 + 8 }
  pdf.setDrawColor(230, 237, 243); pdf.line(margen + 8, alto - 30, ancho - margen - 8, alto - 30); pdf.setTextColor(111, 131, 153); pdf.setFontSize(8); pdf.text('Este documento es válido como comprobante de pago emitido por Lavandería Salinas.', ancho / 2, alto - 22, { align: 'center' }); pdf.text('Gracias por confiar en nuestros servicios.', ancho / 2, alto - 16, { align: 'center' })
  const numeroSeguro = textoSeguro(orden.numero).replace(/[^a-z0-9_-]/gi, '') || textoSeguro(orden.id)
  pdf.save(`Factura-Lavandería-Salinas-${numeroSeguro || 'orden'}.pdf`)
  return
}

const esc = (valor: unknown) => textoSeguro(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export interface OrdenImprimible {
  numero: string
  nombreCliente: string
  items: Array<{ nombre: string; cantidad: number; precio: number }>
  subtotal: number
  total: number
  montoRecibido: number
  estado: string
  estadoPago: string
  createdAt?: string
  codigoPais?: string
  telefono?: string
  correo?: string
  cantidadPrendas?: number
  detallesPrendas?: string
  fechaEntrega?: string | null
  horaEntrega?: string | null
  fechaEntregaActiva?: boolean
  fechaEntregaTexto?: string
}

export const debeMostrarSaldoPendiente = (orden: Pick<OrdenImprimible, 'estado' | 'estadoPago'>) =>
  orden.estado !== 'entregado' && orden.estadoPago !== 'pagado'

const escaparEtiqueta = (valor: unknown) => esc(valor).replace(/\n/g, '<br/>')
const CODE39_ALFABETO = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%'
const CODE39_PATRONES = [0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,0x109,0x049,0x148,0x019,0x118,0x058,0x00D,0x10C,0x04C,0x01C,0x103,0x043,0x142,0x013,0x112,0x052,0x007,0x106,0x046,0x016,0x181,0x0C1,0x1C0,0x091,0x190,0x0D0,0x085,0x184,0x0C4,0x0A8,0x0A2,0x08A,0x02A]
export const crearCodigoBarrasOrden = (numero: string) => {
  const valor = String(numero || '').trim().replace(/^#\s*/, '').toUpperCase()
  if (!valor || [...valor].some(caracter => !CODE39_ALFABETO.includes(caracter))) return ''
  const codigos = [0x094, ...[...valor].map(caracter => CODE39_PATRONES[CODE39_ALFABETO.indexOf(caracter)]), 0x094]
  const margen = 10
  let cursor = margen
  const barras: string[] = []
  codigos.forEach((codigo, indiceCodigo) => {
    for (let indice = 8; indice >= 0; indice--) {
      const ancho = codigo & (1 << indice) ? 3 : 1
      if ((8 - indice) % 2 === 0) barras.push(`<rect x="${cursor}" y="0" width="${ancho}" height="34"/>`)
      cursor += ancho
    }
    if (indiceCodigo < codigos.length - 1) cursor += 1
  })
  const anchoTotal = cursor + margen
  return `<svg class="codigo-barras-orden" xmlns="http://www.w3.org/2000/svg" width="100%" height="18mm" viewBox="0 0 ${anchoTotal} 42" preserveAspectRatio="none" role="img" aria-label="Código de barras ${esc(valor)}" style="display:block;margin:0 auto 2px"><rect width="100%" height="100%" fill="#fff"/>${barras.join('')}<text x="${anchoTotal / 2}" y="41" text-anchor="middle" font-family="monospace" font-size="6" fill="#000">${esc(valor)}</text></svg>`
}
const ajustesTextoTicket = `.contenedor-ticket{min-width:0;overflow-wrap:anywhere;word-break:normal;line-height:1.4}.contenedor-ticket *{min-width:0;overflow-wrap:anywhere}.contenedor-ticket .nombre-local{font-size:1.12em!important}.contenedor-ticket .direccion,.contenedor-ticket header>span{font-size:.82em!important;line-height:1.3}.contenedor-ticket .num-orden{font-size:.9em!important}.contenedor-ticket section[style*="margin:8px 0"]>div{font-size:.9em}.contenedor-ticket table{table-layout:fixed}.contenedor-ticket th{font-size:.84em!important}.contenedor-ticket td{font-size:.92em!important;line-height:1.35}.contenedor-ticket p{font-size:.92em!important;line-height:1.35}.contenedor-ticket .resaltado{font-size:1em!important}.contenedor-ticket footer{display:block!important;font-size:.9em!important;line-height:1.35}.contenedor-ticket footer>strong,.contenedor-ticket footer>span{display:block;margin-top:4px}.contenedor-ticket footer small{font-size:.82em!important;line-height:1.35}.contenedor-ticket .promocion{font-size:.86em!important;line-height:1.35}.contenedor-ticket .promocion h2{font-size:1.08em!important}.contenedor-ticket .promocion p{font-size:1em!important}.contenedor-ticket .politica{font-size:.8em!important;line-height:1.4}.contenedor-ticket .politica h2{font-size:1.05em!important;line-height:1.3}.contenedor-ticket .politica li{line-height:1.4}.contenedor-ticket .politica .contacto{font-size:.92em!important;line-height:1.35}`
const imprimirHtml = async (ventana: Window | null, titulo: string, contenido: string, css: string, imprimirSilencioso = false, anchoMm = 80, mostrarCodigoBarras = true) => {
  if (!mostrarCodigoBarras) contenido = contenido.replace(/<svg class="codigo-barras-orden"[\s\S]*?<\/svg>/, '')
  if (imprimirSilencioso) {
    const api = (window as Window & { electronAPI?: { imprimirHtmlSilencioso?: (deviceName: string, html: string, anchoMm: number) => Promise<boolean> } }).electronAPI
    if (!api?.imprimirHtmlSilencioso) {
      window.alert('La impresión silenciosa no está disponible. Reinicia la aplicación de escritorio.')
      return
    }
    const cssPapel = css.replace(/@page\{size:[^}]+\}/, `@page{size:${anchoMm}mm auto;margin:0}`).replace(/body\{width:[^;]+;/, `body{width:${anchoMm}mm;`)
    const estilos = `${cssPapel}.etiqueta{break-inside:auto;page-break-inside:auto}.contenedor-ticket{break-inside:auto;page-break-inside:auto}.ticket-invertido{transform:rotate(180deg)}.contenedor-ticket section[style*="border-top:1px dashed #777"] p{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.contenedor-ticket section[style*="border-top:1px dashed #777"] p span{float:none;margin-left:auto;text-align:right;white-space:nowrap}.contenedor-ticket p[style*="border-block:1px solid #333"]{font-size:12px;font-weight:700}.contenedor-ticket p[style*="border-block:1px solid #333"] span{font-size:1.3em;font-weight:900}${ajustesTextoTicket}`
    const documento = `<!doctype html><html><head><meta charset="UTF-8"><title>${esc(titulo)}</title><style>${estilos}</style></head><body>${contenido}</body></html>`
    const impresora = localStorage.getItem('impresora_sistema_nombre') || ''
    try {
      await api.imprimirHtmlSilencioso(impresora, documento, anchoMm)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'No se pudo imprimir el ticket.')
    }
    return
  }
  if (!ventana) {
    try {
      if (await imprimirHtmlEnImpresoraBluetooth(contenido)) {
        return
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'No se pudo imprimir por Bluetooth.')
      return
    }
    window.alert('No se encontró una impresora Bluetooth disponible.')
    return
  }
  ventana.document.open()
  ventana.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>${esc(titulo)}</title><style>${css}.contenedor-ticket{break-inside:auto;page-break-inside:auto}.ticket-invertido{transform:rotate(180deg)}.contenedor-ticket section[style*="border-top:1px dashed #777"] p{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.contenedor-ticket section[style*="border-top:1px dashed #777"] p span{float:none;margin-left:auto;text-align:right;white-space:nowrap}.contenedor-ticket p[style*="border-block:1px solid #333"]{font-size:12px;font-weight:700}.contenedor-ticket p[style*="border-block:1px solid #333"] span{font-size:1.3em;font-weight:900}${ajustesTextoTicket}</style></head><body>${contenido}<script>async function _imprimir(){window.focus();const api=window.electronAPI;const p=localStorage.getItem('impresora_sistema_nombre')||'';if(api?.isElectron&&api.imprimirEnImpresoraSistema){await Promise.all([document.fonts?.ready||Promise.resolve(),...Array.from(document.images).map(img=>img.decode?.().catch(()=>{})||Promise.resolve())]);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const anchoPx=parseFloat(getComputedStyle(document.body).width);const ticket=document.querySelector(".contenedor-ticket");const rect=ticket?.getBoundingClientRect();const altoPx=Math.max(document.documentElement.scrollHeight,document.body.scrollHeight,Math.ceil((rect?.bottom||0)+window.scrollY));const pageSize={width:Math.round(anchoPx*25400/96),height:Math.ceil(altoPx*25400/96)+1500};const reglas=document.createElement('style');reglas.textContent='@page{size:'+pageSize.width/1000+'mm '+pageSize.height/1000+'mm;margin:0}html,body{height:auto!important;min-height:0!important}';document.head.appendChild(reglas);try{await api.imprimirEnImpresoraSistema(p,pageSize)}catch(e){alert(e.message||'No se pudo imprimir');return}window.close();return}window.print()}window.onload=()=>requestAnimationFrame(()=>setTimeout(_imprimir,200));window.onafterprint=()=>window.close();setTimeout(()=>{if(!window.closed)window.close()},60000);<\/script></body></html>`)
  ventana.document.close()
}

export const imprimirTicketOrden = async (orden: OrdenImprimible, disenoPersonalizado?: Partial<DisenoImpresion>, soloPrevisualizar = false): Promise<void | string> => {
  if (typeof window === 'undefined') return
  const esElectron = Boolean((window as Window & { electronAPI?: { isElectron?: boolean } }).electronAPI?.isElectron)
  const imprimirSilencioso = esElectron && localStorage.getItem('impresion_silenciosa_80mm') !== 'false'
  const usarBluetooth = !esElectron && bluetoothDisponible() && tieneImpresoraBluetoothPredeterminada()
  const ventana = soloPrevisualizar || usarBluetooth || imprimirSilencioso ? null : window.open('', '_blank', 'width=400,height=650')
  if (!soloPrevisualizar && !usarBluetooth && !imprimirSilencioso && !ventana) return window.alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.')
  ventana?.document.write('<!doctype html><html><body>Preparando ticket…</body></html>')
  const diseno = { ...await cargarDisenoImpresion('ticket'), ...disenoPersonalizado }
  const logoBase64 = await obtenerLogoBase64()
  const servicios = (orden.items || []).map((item) => `<tr><td class="cantidad">${Number(item.cantidad) || 0}</td><td>${escaparEtiqueta(item.nombre)}</td><td class="precio">${monto(item.precio)}</td><td class="precio">${monto(Number(item.precio) * Number(item.cantidad))}</td></tr>`).join('')
  const descuento = Math.min(Math.max(0, Number(orden.subtotal) || 0), Math.max(0, Number(orden.subtotal) - Number(orden.total)))
  const recibido = Math.max(0, Number(orden.montoRecibido) || 0)
  const saldo = Math.max(0, Number(orden.total) - recibido)
  const mostrarSaldoPendiente = debeMostrarSaldoPendiente(orden)
  const estadoPago = ({ porCobrar: 'Por cobrar', anticipo: 'Anticipo', pagado: 'Pagado' } as Record<string, string>)[orden.estadoPago] || textoSeguro(orden.estadoPago)
  const telefono = `${orden.codigoPais || ''}${orden.telefono || ''}`.trim()
  const urlLogo = diseno.logoUrl || logoBase64
  const logo = diseno.mostrarLogo && urlLogo ? `<div class="logo-wrap${diseno.logoUrl ? '' : ' logo-wrap-predeterminado'}"><img src="${esc(urlLogo)}" alt="Logo" class="logo"></div>` : ''
  const nombreNegocio = diseno.mostrarNombreNegocio && diseno.nombreNegocio.trim() ? `<strong class="nombre-local">${esc(diseno.nombreNegocio)}</strong>` : ''
  let promocionHtml = ''
  if (diseno.mostrarPromocion && diseno.promocionId) {
    try {
      const qr = await QRCode.toDataURL(crearPayloadCupon(diseno.promocionId), { width: 220, margin: 1, errorCorrectionLevel: 'M' })
      const detalle = `${diseno.promocionDescripcion || 'Promoción especial'} · ${diseno.promocionTipoDescuento === 'dinero' ? `$${Number(diseno.promocionValor || 0).toFixed(2)} de descuento` : `${Number(diseno.promocionValor || 0)}% de descuento`}${diseno.promocionFechaFin ? ` · Válida hasta ${diseno.promocionFechaFin}` : ''}`
      promocionHtml = `<section class="promocion"><h2>${esc(diseno.promocionNombre || 'Promoción especial')}</h2><p>${esc(detalle)}</p>${diseno.textoPromocion ? `<p>${esc(diseno.textoPromocion)}</p>` : ''}<img src="${qr}" alt="Cupón QR" /></section>`
    } catch { promocionHtml = '' }
  }
  const fecha = orden.createdAt ? new Date(orden.createdAt).toLocaleString('es-SV') : ''
  const entrega = entregaLegible(orden)
  const politicas = [
    'Para retirar las prendas, es indispensable presentar este recibo como único comprobante válido.',
    'La mora por retraso en la entrega inicia después de 2 días calendario de gracia desde la fecha prometida; luego se aplica $0.50 por día.',
    'Los reclamos sobre el servicio deben realizarse dentro de los 2 días hábiles posteriores a la entrega.',
    'La lavandería no se responsabiliza por pérdidas o daños causados por eventos fortuitos o fuerza mayor, como robos, incendios o desastres naturales; este riesgo es asumido por el cliente.',
    'Las prendas no retiradas en un plazo de 30 días serán consideradas abandonadas, liberando a la lavandería de toda responsabilidad sobre ellas.',
    'Si dichas prendas no son reclamadas en un plazo adicional de 10 días (40 días en total desde su disponibilidad), la lavandería se reserva el derecho de donarlas a refugios u organizaciones benéficas sin posibilidad de reclamos futuros.',
  ]
  const textosPolitica = Array.isArray(diseno.politicas) ? diseno.politicas : politicas
  const politicaHtml = diseno.mostrarPoliticas ? `<section class="politica"><h2>Condiciones del servicio</h2><ol>${textosPolitica.map((politica) => `<li>${esc(politica)}</li>`).join('')}</ol></section>` : ''
  const lineaDato = (etiqueta: string, valor: string) => valor ? `<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px dashed #c2c2bb"><span style="color:#555">${etiqueta}</span><strong style="text-align:right;overflow-wrap:anywhere">${valor}</strong></div>` : ''
  const cantidadPrendas = Number(orden.cantidadPrendas) || 0
  const datosTicket = `${lineaDato('Cliente', esc(orden.nombreCliente))}${diseno.mostrarTelefono ? lineaDato('Teléfono', esc(telefono)) : ''}${diseno.mostrarCorreo ? lineaDato('Correo', esc(orden.correo || '')) : ''}${fecha ? lineaDato('Fecha', esc(fecha)) : ''}${cantidadPrendas > 0 ? lineaDato('Cantidad de prendas', String(cantidadPrendas)) : ''}${lineaDato('Estado de pago', esc(estadoPago))}${diseno.mostrarEntrega ? lineaDato('F. Entrega', esc(entrega)) : ''}${diseno.mostrarDetalles ? lineaDato('Detalles', escaparEtiqueta(orden.detallesPrendas || '')) : ''}`
  const contenido = `<div class="contenedor-ticket ${diseno.invertirImpresion ? 'ticket-invertido' : ''}" style="padding:0 2mm 2mm"><header style="display:grid;justify-items:center;gap:3px;padding-bottom:6px;border-bottom:1px dashed #777;text-align:center">${logo}${nombreNegocio}${diseno.mostrarDireccion && diseno.direccion ? `<span class="direccion">${esc(diseno.direccion)}</span>` : ''}${diseno.contactoPolitica ? `<span class="contacto-negocio">${esc(diseno.contactoPolitica)}</span>` : ''}<span style="font-size:10px">Comprobante de servicio</span><strong class="num-orden" style="width:100%;margin-top:3px;padding:3px;border-top:1px solid #333;border-bottom:1px solid #333">ORDEN DE SERVICIO · ${esc(orden.numero)}</strong></header><section style="margin:4px 0">${datosTicket}</section>${diseno.mostrarServicios ? `<table><thead><tr><th class="cantidad">Cant.</th><th>Servicio</th><th class="precio">P.U.</th><th class="precio">Total</th></tr></thead><tbody>${servicios || '<tr><td colspan="4">Sin servicios registrados</td></tr>'}</tbody></table>` : ''}<p style="display:flex;justify-content:space-between;border-top:1px dashed #777;padding-top:3px"><span>Estado de orden</span><strong>${esc(orden.estado)}</strong></p>${diseno.mostrarPago ? `<section style="border-top:1px dashed #777;padding-top:3px"><p>Subtotal:<span>${monto(orden.subtotal)}</span></p>${descuento ? `<p>Descuento:<span>-${monto(descuento)}</span></p>` : ''}<p class="resaltado" style="border-block:1px solid #333;padding:6px 0">TOTAL:<span>${monto(orden.total)}</span></p>${recibido > 0 ? `<p>Pago recibido:<span>${monto(recibido)}</span></p>${mostrarSaldoPendiente ? `<p class="resaltado">Saldo pendiente:<span>${monto(saldo)}</span></p>` : ''}` : ''}</section>` : ''}<footer style="display:block;margin-top:6px;padding-top:5px;border-top:1px dashed #777;text-align:center">${crearCodigoBarrasOrden(orden.numero)}${diseno.mensajeFinal ? `<strong>${esc(diseno.mensajeFinal)}</strong>` : ''}${diseno.instruccion ? `<span>${esc(diseno.instruccion)}</span>` : ''}${diseno.mostrarFirma ? `<div style="width:100%;margin-top:14px;padding-top:8px;border-top:1px solid #333;text-align:center;font-weight:700">F.____________________________<small style="display:block;margin-top:5px;font-size:8px;font-weight:400">${esc(diseno.textoAceptacion)}</small></div>` : ''}</footer>${politicaHtml}${promocionHtml}</div>`
  const estilosTicket = `*{box-sizing:border-box}@page{size:${diseno.ancho}mm auto;margin:0}html,body{margin:0;padding:0}body{width:${diseno.ancho}mm;padding:0 2mm 0;font:${diseno.tamanoFuente}px/1.4 'Courier New',Courier,monospace;color:#000}.header,header,footer{text-align:center}.logo-wrap{margin-bottom:2px}.logo{display:block;width:120px;max-width:100%;height:auto;margin:0 auto}.logo-wrap-predeterminado{position:relative;top:-14px;margin-bottom:-12px}.nombre-local{font-size:14px;font-weight:bold;letter-spacing:.5px}.direccion{font-size:9px;line-height:1.25;max-width:100%;overflow-wrap:anywhere}.contacto-negocio{font-size:9px;line-height:1.25;max-width:100%;overflow-wrap:anywhere}.num-orden{font-weight:bold;margin-top:3px}hr{border:0;border-top:1px dashed #000;margin:6px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}th{font-size:10px;text-transform:uppercase;padding-bottom:2px;border-bottom:1px dashed #000}td{padding:2px 0;font-size:11px;vertical-align:top;overflow-wrap:anywhere}.cantidad{width:12%;text-align:center}.precio{width:20%;text-align:right}${diseno.mostrarPrecios?'':'.precio{display:none}'}p{margin:1px 0;font-size:11px}p span{float:right}.resaltado{font-size:12px;font-weight:bold}footer{font-size:11px;margin-top:8px}.promocion{display:grid;justify-items:center;gap:4px;margin-top:10px;padding-top:8px;border-top:1px dashed #000;text-align:center;font-size:9px;line-height:1.25}.promocion h2{margin:0;font-size:10px;text-transform:uppercase}.promocion p{margin:0;font-size:9px}.promocion img{width:92px;height:92px;object-fit:contain;margin-top:3px}.politica{margin-top:9px;padding-top:7px;border-top:1px dashed #000;font-size:8.5px;line-height:1.3}.politica h2{margin:0 0 5px;text-align:center;text-transform:uppercase;font-size:9px}.politica ol{margin:0;padding-left:14px}.politica li{margin:0 0 4px}.politica .contacto{margin:6px 0 0;text-align:center;font-size:8px;overflow-wrap:anywhere}`
  if (soloPrevisualizar) return '<!doctype html><html><head><meta charset="UTF-8"><style>' + estilosTicket + '.contenedor-ticket{break-inside:auto;page-break-inside:auto}.ticket-invertido{transform:rotate(180deg)}.contenedor-ticket section[style*="border-top:1px dashed #777"] p{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.contenedor-ticket section[style*="border-top:1px dashed #777"] p span{float:none;margin-left:auto;text-align:right;white-space:nowrap}.contenedor-ticket p[style*="border-block:1px solid #333"]{font-size:12px;font-weight:700}.contenedor-ticket p[style*="border-block:1px solid #333"] span{font-size:1.3em;font-weight:900}' + ajustesTextoTicket + '@media screen{html,body{height:auto!important;min-height:0!important}body{margin:0 auto!important}.ticket-invertido{transform:none!important}}</style></head><body>' + contenido + '</body></html>'
  await imprimirHtml(ventana, 'Ticket ' + orden.numero + ' - Lavandería Salinas', contenido, estilosTicket, imprimirSilencioso, diseno.ancho, diseno.mostrarCodigoBarras)
}

export const crearHtmlVistaPreviaTicketOrden = async (orden: OrdenImprimible, diseno: Partial<DisenoImpresion>) => {
  const html = await imprimirTicketOrden(orden, diseno, true)
  if (typeof html !== 'string' || diseno.mostrarCodigoBarras !== false) return typeof html === 'string' ? html : ''
  return html.replace(/<svg class="codigo-barras-orden"[\s\S]*?<\/svg>/, '')
}
export const crearContenidoTicketPrendas = (orden: OrdenImprimible, diseno: DisenoImpresion, logoSrc = '') => {
  const logo = diseno.mostrarLogo && (diseno.logoUrl || logoSrc)
    ? `<div class="logo-wrap"><img src="${esc(diseno.logoUrl || logoSrc)}" alt="Logo" class="logo"></div>`
    : ''
  const telefono = `${orden.codigoPais || ''}${orden.telefono || ''}`.trim()
  const entrega = entregaLegible(orden)
  const cantidadPrendas = Number(orden.cantidadPrendas) || 0
  const servicios = (orden.items || []).map((item) => `${Number(item.cantidad) || 0} × ${esc(item.nombre)}`).join('<br/>') || 'Sin servicios registrados'
  const estadoPago = ({ porCobrar: 'Por cobrar', anticipo: 'Anticipo', pagado: 'Pagado' } as Record<string, string>)[orden.estadoPago] || textoSeguro(orden.estadoPago) || 'Por cobrar'
  return `<div class="etiqueta ${diseno.invertirImpresion ? 'ticket-invertido' : ''}"><header>${logo}<div class="etiqueta-orden">Orden ${esc(orden.numero)}</div></header><hr><div class="campo"><strong>Cliente:</strong> ${esc(orden.nombreCliente || 'Sin nombre')}</div>${diseno.mostrarTelefono && telefono ? `<div class="campo"><strong>Teléfono:</strong> ${esc(telefono)}</div>` : ''}${diseno.mostrarCorreo && orden.correo ? `<div class="campo"><strong>Correo:</strong> ${esc(orden.correo)}</div>` : ''}<div class="campo"><strong>Estado de pago:</strong> ${esc(estadoPago)}</div>${cantidadPrendas > 0 ? `<hr><div class="campo"><strong>Total de prendas:</strong> ${cantidadPrendas}</div>` : ''}${diseno.mostrarDetalles && orden.detallesPrendas ? `<div class="campo"><strong>Detalles:</strong>${escaparEtiqueta(orden.detallesPrendas)}</div>` : ''}${diseno.mostrarServicios ? `<div class="campo"><strong>Servicios:</strong>${servicios}</div>` : ''}${diseno.mostrarTotalOrden ? `<div class="campo etiqueta-total"><strong>Total de la orden a pagar:</strong> ${monto(orden.total)}</div>` : ''}${diseno.mostrarEntrega && entrega ? `<div class="campo campo-entrega"><strong>F. Entrega:</strong>${esc(entrega)}</div>` : ''}${crearCodigoBarrasOrden(orden.numero)}${diseno.mensajeFinal ? `<hr><div class="campo" style="text-align:center">${esc(diseno.mensajeFinal)}</div>` : ''}</div>`
}

export const crearEstilosTicketPrendas = (diseno: DisenoImpresion) => `*{box-sizing:border-box}@page{size:${diseno.ancho}mm auto;margin:0}html,body{margin:0;padding:0}body{width:${diseno.ancho}mm;padding:0 2mm 0;font:${diseno.tamanoFuente}px/1.4 'Courier New',Courier,monospace;color:#000}.logo-wrap{text-align:center;margin-bottom:2px}.logo{width:66px;max-width:100%;height:auto}.etiqueta-orden{text-align:center;font-weight:bold;margin-bottom:4px}.codigo-barras-orden{display:block;width:100%;max-width:100%;margin:0!important;vertical-align:top}hr{border:0;border-top:1px dashed #000;margin:4px 0}.campo{margin:1px 0;line-height:1.2;overflow-wrap:anywhere}.campo strong{display:block}.campo-entrega{margin-bottom:0!important}.etiqueta-total{margin-top:6px;font-weight:bold;font-size:13px;text-align:center}`

export const crearHtmlVistaPreviaTicketPrendas = (orden: OrdenImprimible, diseno: DisenoImpresion, logoSrc = '') => {
  const contenido = crearContenidoTicketPrendas(orden, diseno, logoSrc)
  const estilos = crearEstilosTicketPrendas(diseno)
  return `<!doctype html><html><head><meta charset="UTF-8"><style>${estilos}@media screen{html,body{height:auto!important;min-height:0!important}body{margin:0 auto!important}.ticket-invertido{transform:none!important}}</style></head><body>${contenido}</body></html>`
}

export const imprimirTicketPrendas = async (orden: OrdenImprimible, disenoPersonalizado?: Partial<DisenoImpresion>) => {
  if (typeof window === 'undefined') return
  const esElectron = Boolean((window as Window & { electronAPI?: { isElectron?: boolean } }).electronAPI?.isElectron)
  const imprimirSilencioso = esElectron && localStorage.getItem('impresion_silenciosa_80mm') !== 'false'
  const usarBluetooth = !esElectron && bluetoothDisponible() && tieneImpresoraBluetoothPredeterminada()
  const ventana = usarBluetooth || imprimirSilencioso ? null : window.open('', '_blank', 'width=320,height=420')
  if (!usarBluetooth && !imprimirSilencioso && !ventana) return window.alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.')
  ventana?.document.write('<!doctype html><html><body>Preparando ticket de prendas…</body></html>')
  const diseno = { ...await cargarDisenoImpresion('prendas'), ...disenoPersonalizado }
  console.info(`[impresion-ticket] prendas: ancho configurado=${diseno.ancho}mm`)
  const logoBase64 = await obtenerLogoBase64()
  const contenido = crearContenidoTicketPrendas(orden, diseno, diseno.logoUrl || logoBase64)
  await imprimirHtml(ventana, `Etiqueta ${orden.numero}`, contenido, crearEstilosTicketPrendas(diseno), imprimirSilencioso, diseno.ancho)
}
