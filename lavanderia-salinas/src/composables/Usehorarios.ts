import { computed, nextTick, ref, watch } from 'vue'
import { getEquipo, type UsuarioEquipo } from '@/composables/useEquipo'
import type { UsuarioSesion } from '@/composables/useSesion'
import {
  combinarFechaHoraCentroamerica,
  fechaHoyCentroamerica,
  formatearFechaCentroamerica
} from '@/composables/useFechas'


export interface Empleado {
  id: string 
  nombre: string
  correo: string
  rol: string
  pagoPorHora: number
}

export interface RegistroJornada {
  id: string
  empleadoId: string
  fecha: string // YYYY-MM-DD
  horaEntrada: string | null // ISO
  horaSalida: string | null // ISO
  pagado: boolean
  horasPagadas?: number
  horasAjustadas?: number
  salidaAutomatica?: boolean
  segmentos?: Array<{
    inicio: string
    fin: string | null
  }>
}

export interface TurnoProgramado {
  id: string
  empleadoId: string
  fecha: string // YYYY-MM-DD
  horaInicio: string // HH:mm
  horaFin: string // HH:mm
  nota?: string
  libre?: boolean
  horaAlmuerzoInicio?: string | null
  horaAlmuerzoFin?: string | null
  /** Si está activo, el empleado puede marcar entrada antes y salida después del horario sin restricción ni cierre automático */
  horasExtra?: boolean
}

export type PeriodoPago = 'semanal' | 'quincenal'

export interface ProgramacionPago {
  frecuencia: 'semanal' | 'quincenal' | 'mensual'
  diaSemana?: number
  diaMes?: number
}

export interface PagoRealizado {
  id: string
  empleadoId: string
  fecha: string // ISO del momento en que se pagó
  monto: number
  horas: number
  registrosIds: string[]
  fechasPagadas?: string[]
  tipo?: 'nomina' | 'adelanto'
}

export interface ResultadoPagoNomina {
  pago: PagoRealizado
  movimiento: {
    id: string
    tipo: 'gasto'
    monto: number
    concepto: string
    turnoId: string
    numeroCaja: number
    usuario: string
    creadoAt: string
  } | null
  repetido: boolean
  saldoPendiente: number
}

export interface EstadoPuntualidad {
  tarde: boolean
  minutos: number
}

export interface EstadoSalida {
  temprano: boolean
  minutos: number
}

export interface VentanaEntrada {
  puedeActivar: boolean
  motivo: string
}

export interface DiaSemana {
  fecha: string
  turno: TurnoProgramado | null
}

export interface NotificacionHorario {
  id: string
  destinatario: 'administrador' | 'usuario'
  empleadoId: string
  empleadoNombre: string
  tipo: 'entrada_tarde' | 'salida' | 'pausa' | 'reanudacion' | 'falto'
  fecha: string
  hora: string
  mensaje: string
  minutos?: number
  programada?: boolean
  leida: boolean
  creadaAt: string
}

const cerrarSegmentosVencidos = () => {
  const hoy = fechaHoy()
  let huboCambios = false

  registros.value.forEach((registro) => {
    const segmentos = registro.segmentos ?? []
    const abierto = segmentos.find((s) => !s.fin)
    if (!abierto) return

    const turnoDelDia = turnos.value.find(
      (t) => t.empleadoId === registro.empleadoId && t.fecha === registro.fecha
    )
    if (turnoDelDia?.horasExtra) return

    const finTurno = turnoDelDia && !turnoDelDia.libre
      ? combinarFechaHora(turnoDelDia.fecha, turnoDelDia.horaFin)
      : null
    const ahora = new Date()
    if (registro.fecha === hoy && finTurno && ahora < finTurno) return

    const cierre = finTurno && !Number.isNaN(finTurno.getTime())
      ? finTurno.toISOString()
      : abierto.inicio // sin turno de referencia: no inventar horas

    abierto.fin = new Date(cierre).toISOString()
    registro.horaSalida = registro.horaSalida ?? abierto.fin
    registro.salidaAutomatica = true
    huboCambios = true
  })

  return huboCambios
}

/* ═══════════════════════════ Persistencia (API) ═══════════════════════════ */

import { getApiBaseUrl } from '@/composables/useApiConfig'

const api = async <T>(ruta: string, opciones: RequestInit = {}): Promise<T> => {
  const respuesta = await fetch(`${getApiBaseUrl()}${ruta}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opciones
  })

  if (!respuesta.ok) {
    let mensaje = `Error ${respuesta.status}`
    try {
      const cuerpo = await respuesta.json()
      if (cuerpo?.error) mensaje = cuerpo.error
    } catch {
      // sin body JSON, se usa el mensaje genérico
    }
    throw new Error(mensaje)
  }

  if (respuesta.status === 204) return undefined as T
  return respuesta.json() as Promise<T>
}

/** Pequeño debounce por clave: evita mandar un PUT por cada mutación individual
 *  cuando varias ocurren juntas (ej. programarTurnosSemana empuja 7 turnos seguidos). */
const temporizadores: Record<string, ReturnType<typeof setTimeout>> = {}
const conDebounce = (clave: string, fn: () => void, esperaMs = 250) => {
  if (temporizadores[clave]) clearTimeout(temporizadores[clave])
  temporizadores[clave] = setTimeout(() => {
    delete temporizadores[clave]
    fn()
  }, esperaMs)
}

const cancelarDebounce = (clave: string) => {
  if (!temporizadores[clave]) return
  clearTimeout(temporizadores[clave])
  delete temporizadores[clave]
}

function generarId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const solicitudesPagoRegularPendientes = new Map<string, string>()

const formatearMinutosComoHoras = (minutos: number) => {
  const total = Math.max(0, Math.floor(minutos))
  const horas = Math.floor(total / 60)
  const minutosRestantes = total % 60
  if (horas === 0) return `${minutosRestantes} min`
  if (minutosRestantes === 0) return `${horas} h`
  return `${horas} h ${minutosRestantes} min`
}

function normalizarRegistro(registro: RegistroJornada): RegistroJornada {
  if (Array.isArray(registro.segmentos)) {
    return {
      ...registro,
      segmentos: registro.segmentos
        .filter((segmento) => !!segmento?.inicio)
        .map((segmento) => ({
          inicio: segmento.inicio,
          fin: segmento.fin ?? null,
        })),
    }
  }

  const segmentos =
    registro.horaEntrada || registro.horaSalida
      ? [
          {
            inicio: registro.horaEntrada ?? registro.horaSalida ?? new Date().toISOString(),
            fin: registro.horaSalida ?? null,
          },
        ]
      : []

  return {
    ...registro,
    segmentos,
  }
}

/* ═══════════════════════════ Estado (singleton) ═══════════════════════════ */

const registros = ref<RegistroJornada[]>([])
const turnos = ref<TurnoProgramado[]>([])
const pagos = ref<PagoRealizado[]>([])
const periodoPago = ref<PeriodoPago>('semanal')
const notificaciones = ref<NotificacionHorario[]>([])
const pagoPorHoraConfig = ref<Record<string, number>>({})
const programacionPagoConfig = ref<Record<string, ProgramacionPago>>({})

const cargando = ref(false)
const error = ref<string | null>(null)
let estadoCargado = false
let watchersInstalados = false
let cargaHorariosEnCurso: Promise<void> | null = null

/** Carga inicial (o forzada) del estado completo desde el servidor */
function cargarHorarios(forzar = false): Promise<void> {
  if (estadoCargado && !forzar) return Promise.resolve()
  if (cargaHorariosEnCurso) return cargaHorariosEnCurso

  cargaHorariosEnCurso = cargarEstadoHorarios()
  return cargaHorariosEnCurso
}

async function cargarEstadoHorarios() {
  cargando.value = true
  error.value = null
  try {
    const estado = await api<{
      registros: RegistroJornada[]
      turnos: TurnoProgramado[]
      pagos: PagoRealizado[]
      notificaciones: NotificacionHorario[]
      pagoPorHora: Record<string, number>
      programacionPago?: Record<string, ProgramacionPago>
      periodoPago: PeriodoPago
    }>('/horarios/estado')

    registros.value = estado.registros.map(normalizarRegistro)
    turnos.value = estado.turnos
    pagos.value = estado.pagos
    notificaciones.value = estado.notificaciones
    pagoPorHoraConfig.value = estado.pagoPorHora
    programacionPagoConfig.value = estado.programacionPago ?? {}
    periodoPago.value = estado.periodoPago

    estadoCargado = true
    instalarWatchers()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Error al cargar los horarios.'
    throw err
  } finally {
    cargando.value = false
    cargaHorariosEnCurso = null
  }
}

/** Los watchers solo se instalan DESPUÉS de la carga inicial, para no pisar
 *  el estado del servidor con los arreglos vacíos con los que arrancan los refs. */
function instalarWatchers() {
  if (watchersInstalados) return
  watchersInstalados = true

  watch(
    registros,
    (v) => conDebounce('registros', () => {
      api('/horarios/registros', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudieron guardar los registros de jornada:', err)
      })
    }),
    { deep: true }
  )

  watch(
    turnos,
    (v) => conDebounce('turnos', () => {
      api('/horarios/turnos', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudieron guardar los turnos:', err)
      })
    }),
    { deep: true }
  )

  watch(
    pagos,
    (v) => conDebounce('pagos', () => {
      api('/horarios/pagos', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudieron guardar los pagos:', err)
      })
    }),
    { deep: true }
  )

  watch(periodoPago, (v) => {
    api('/horarios/periodo', { method: 'PUT', body: JSON.stringify({ periodo: v }) }).catch((err) => {
      console.error('No se pudo guardar el periodo de pago:', err)
    })
  })

  watch(
    notificaciones,
    (v) => conDebounce('notificaciones', () => {
      api('/horarios/notificaciones', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudieron guardar las notificaciones:', err)
      })
    }),
    { deep: true }
  )

  watch(
    pagoPorHoraConfig,
    (v) => conDebounce('pago-por-hora', () => {
      api('/horarios/pago-por-hora', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudo guardar el pago por hora:', err)
      })
    }),
    { deep: true }
  )

  watch(
    programacionPagoConfig,
    (v) => conDebounce('programacion-pago', () => {
      api('/horarios/programacion-pago', { method: 'PUT', body: JSON.stringify(v) }).catch((err) => {
        console.error('No se pudo guardar la programación de pago:', err)
      })
    }),
    { deep: true }
  )
}

void cargarHorarios().catch(() => {})
async function leerEquipo(): Promise<UsuarioEquipo[]> {
  try {
    return await getEquipo()
  } catch {
    return []
  }
}

const equipoUsuarios = ref<UsuarioEquipo[]>([])

leerEquipo().then((datos) => {
  equipoUsuarios.value = datos
})

const fechaHoy = () => {
  return fechaHoyCentroamerica()
}
const normalizar = (t: string) => t.trim().toLowerCase()

/** Combina "YYYY-MM-DD" + "HH:mm" en un Date real de Centroamérica */
const combinarFechaHora = combinarFechaHoraCentroamerica

const MIN_MS = 60 * 1000
const GRACIA_MIN = 1
const VENTANA_AVISO_FIN_MIN = 5
export const minutosRestantesAvisoFin = (finMs: number, ahoraMs: number) => {
  const minutosRestantes = Math.ceil((finMs - ahoraMs) / MIN_MS)
  return minutosRestantes > 0 && minutosRestantes <= VENTANA_AVISO_FIN_MIN
    ? minutosRestantes
    : null
}
type SegmentoJornada = NonNullable<RegistroJornada['segmentos']>[number]

const unirTramosConPausaBreve = (segmentos: SegmentoJornada[]) => {
  const unidos: SegmentoJornada[] = []
  for (const segmento of segmentos) {
    const anterior = unidos[unidos.length - 1]
    if (anterior?.fin) {
      const inicioSiguiente = new Date(segmento.inicio).getTime()
      const finAnterior = new Date(anterior.fin).getTime()
      const pausaMs = inicioSiguiente - finAnterior
      if (Number.isFinite(pausaMs) && pausaMs >= 0 && pausaMs < MIN_MS) {
        anterior.fin = segmento.fin
        continue
      }
    }
    unidos.push({ ...segmento })
  }
  return unidos
}

/* ═══════════════════════════ Composable ═══════════════════════════ */

export function useHorarios() {
  /** Vuelve a leer el equipo desde la API — llámalo al entrar a la vista */
  const refrescarPersonal = async () => {
    equipoUsuarios.value = await leerEquipo()
  }

  /** El personal de horarios = el equipo real activo + su pago por hora */
  const empleados = computed<Empleado[]>(() =>
    equipoUsuarios.value
      .filter((u) => u.activo !== false)
      .map((u) => ({
        id: u.id,
        nombre: u.nombre,
        correo: u.correo,
        rol: u.rol,
        pagoPorHora: pagoPorHoraConfig.value[u.id] ?? 0,
      }))
  )

  const actualizarPagoPorHora = (empleadoId: string, monto: number) => {
    pagoPorHoraConfig.value[empleadoId] = Math.max(monto, 0)
  }

  const guardarPagoPorHoraAhora = async () => {
    await nextTick()
    cancelarDebounce('pago-por-hora')
    await api('/horarios/pago-por-hora', {
      method: 'PUT',
      body: JSON.stringify(pagoPorHoraConfig.value)
    })
  }

  const actualizarProgramacionPago = (empleadoId: string, programacion: ProgramacionPago) => {
    programacionPagoConfig.value[empleadoId] = { ...programacion }
  }

  const guardarProgramacionPagoAhora = async () => {
    await nextTick()
    cancelarDebounce('programacion-pago')
    await api('/horarios/programacion-pago', {
      method: 'PUT',
      body: JSON.stringify(programacionPagoConfig.value)
    })
  }

  const crearSolicitudPagoNomina = () => generarId()

  const registrarPagoNomina = async (solicitud: {
    solicitudId: string
    empleadoId: string
    tipo: 'nomina' | 'adelanto'
    monto?: number
    usuario?: string
  }): Promise<ResultadoPagoNomina> => {
    const resultado = await api<ResultadoPagoNomina>('/horarios/pagos/registrar', {
      method: 'POST',
      body: JSON.stringify(solicitud)
    })
    await cargarHorarios(true)
    return resultado
  }

  const agregarNotificacion = (notificacion: Omit<NotificacionHorario, 'id' | 'creadaAt' | 'leida'>) => {
    notificaciones.value.unshift({
      id: generarId(),
      creadaAt: new Date().toISOString(),
      leida: false,
      ...notificacion,
    })
  }

  const guardarTurnosAhora = async () => {
    cancelarDebounce('turnos')
    await api('/horarios/turnos', {
      method: 'PUT',
      body: JSON.stringify(turnos.value)
    })
  }

  const guardarRegistrosAhora = async () => {
    await nextTick()
    cancelarDebounce('registros')
    await api('/horarios/registros', {
      method: 'PUT',
      body: JSON.stringify(registros.value)
    })
  }

  const guardarNotificacionesAhora = async () => {
    await nextTick()
    cancelarDebounce('notificaciones')
    await api('/horarios/notificaciones', {
      method: 'PUT',
      body: JSON.stringify(notificaciones.value)
    })
  }

  /**
   * Encuentra el empleado que corresponde a la cuenta que inició sesión.
   * Compara primero por id (login local con useEquipo) y, si no hay match,
   * por correo (por si el login vino de una API distinta).
   */
  const encontrarEmpleadoPara = (usuario: UsuarioSesion | null): Empleado | null => {
    if (!usuario) return null
    const correoUsuario = usuario.correo ? normalizar(usuario.correo) : ''

    return (
      empleados.value.find((e) => {
        if (usuario.id && e.id === usuario.id) return true
        if (correoUsuario && normalizar(e.correo) === correoUsuario) return true
        return false
      }) ?? null
    )
  }

  /* ---------- Marcaje de entrada / salida (toggle) ---------- */

  const registroDeHoy = (empleadoId: string) =>
    registros.value.find((r) => r.empleadoId === empleadoId && r.fecha === fechaHoy())

  const segmentosDelRegistro = (registro: RegistroJornada | undefined) => registro?.segmentos ?? []

  const segmentoAbiertoDelRegistro = (registro: RegistroJornada | undefined) =>
    [...segmentosDelRegistro(registro)].reverse().find((segmento) => !segmento.fin) ?? null

  const entradaMarcada = (empleadoId: string) => !!segmentoAbiertoDelRegistro(registroDeHoy(empleadoId))
  const salidaMarcada = (empleadoId: string) => {
    const r = registroDeHoy(empleadoId)
    return !!r?.segmentos?.some((segmento) => !!segmento.fin) && !entradaMarcada(empleadoId)
  }

  /** Enciende el toggle de entrada: crea el tramo actual del día o reanuda uno nuevo */
  const registrarEntrada = (empleadoId: string) => {
    const empleado = empleados.value.find((e) => e.id === empleadoId)
    const turno = turnoDeHoyDe(empleadoId).value
    const existente = registroDeHoy(empleadoId)
    const ahora = new Date().toISOString()
    const esPrimerTramo = !existente
    const esReconexion = !!existente && (existente.segmentos?.length ?? 0) > 0
    let duracionPausaMs: number | null = null
    let horaInicioPausa: string | null = null
    let reconexionBreve = false

    if (!existente) {
      registros.value.push({
        id: generarId(),
        empleadoId,
        fecha: fechaHoy(),
        horaEntrada: ahora,
        horaSalida: null,
        pagado: false,
        segmentos: [{ inicio: ahora, fin: null }],
      })
    } else {
      existente.horaEntrada = existente.horaEntrada ?? ahora
      existente.horaSalida = null
      existente.salidaAutomatica = false
      existente.segmentos = existente.segmentos ?? []
      const ultimo = existente.segmentos[existente.segmentos.length - 1]
      if (!ultimo || ultimo.fin) {
        if (ultimo?.fin) {
          horaInicioPausa = ultimo.fin
          const diferencia = new Date(ahora).getTime() - new Date(ultimo.fin).getTime()
          if (Number.isFinite(diferencia) && diferencia >= 0) {
            duracionPausaMs = diferencia
            reconexionBreve = diferencia < MIN_MS
          }
          if (reconexionBreve) {
            ultimo.fin = null
            const horaPausaMs = new Date(horaInicioPausa).getTime()
            notificaciones.value = notificaciones.value.filter((notificacion) =>
              !(
                notificacion.empleadoId === empleadoId &&
                notificacion.fecha === existente.fecha &&
                notificacion.tipo === 'pausa' &&
                Math.abs(new Date(notificacion.hora).getTime() - horaPausaMs) < 1000
              )
            )
          } else {
            existente.segmentos.push({ inicio: ahora, fin: null })
          }
        } else {
          existente.segmentos.push({ inicio: ahora, fin: null })
        }
      }
    }

    const registro = registroDeHoy(empleadoId)
    const puntualidad = esPrimerTramo ? estadoPuntualidad(registro, turno) : null
    if (empleado && turno && puntualidad?.tarde) {
      agregarNotificacion({
        destinatario: 'administrador',
        empleadoId,
        empleadoNombre: empleado.nombre,
        tipo: 'entrada_tarde',
        fecha: fechaHoy(),
        hora: registro?.horaEntrada ?? new Date().toISOString(),
        minutos: puntualidad.minutos,
        mensaje: `${empleado.nombre} llegó tarde ${formatearMinutosComoHoras(puntualidad.minutos)} al turno de ${turno.horaInicio} - ${turno.horaFin}.`,
      })
      agregarNotificacion({
        destinatario: 'usuario',
        empleadoId,
        empleadoNombre: empleado.nombre,
        tipo: 'entrada_tarde',
        fecha: fechaHoy(),
        hora: registro?.horaEntrada ?? new Date().toISOString(),
        minutos: puntualidad.minutos,
        mensaje: `Tu llegada quedó registrada con ${formatearMinutosComoHoras(puntualidad.minutos)} de retraso.`,
      })
    }

    if (empleado && turno && esReconexion && !reconexionBreve) {
      const finTurno = !turno.libre
        ? combinarFechaHora(turno.fecha, turno.horaFin).getTime()
        : Number.NaN
      const desconexionDuranteTurno = horaInicioPausa !== null &&
        Number.isFinite(finTurno) &&
        new Date(horaInicioPausa).getTime() <= finTurno + MIN_MS
      if (
        desconexionDuranteTurno &&
        horaInicioPausa &&
        duracionPausaMs !== null &&
        duracionPausaMs >= MIN_MS
      ) {
        const minutosPausa = Math.floor(duracionPausaMs / MIN_MS)
        const mensajePausaAdmin = `${empleado.nombre} se desconectó temporalmente por ${formatearMinutosComoHoras(minutosPausa)}.`
        const mensajePausaUsuario = `Tu jornada quedó en pausa por ${formatearMinutosComoHoras(minutosPausa)}.`
        agregarNotificacion({
          destinatario: 'administrador',
          empleadoId,
          empleadoNombre: empleado.nombre,
          tipo: 'pausa',
          fecha: existente?.fecha ?? fechaHoy(),
          hora: horaInicioPausa,
          minutos: minutosPausa,
          mensaje: mensajePausaAdmin,
        })
        agregarNotificacion({
          destinatario: 'usuario',
          empleadoId,
          empleadoNombre: empleado.nombre,
          tipo: 'pausa',
          fecha: existente?.fecha ?? fechaHoy(),
          hora: horaInicioPausa,
          minutos: minutosPausa,
          mensaje: mensajePausaUsuario,
        })
      }
      agregarNotificacion({
        destinatario: 'administrador',
        empleadoId,
        empleadoNombre: empleado.nombre,
        tipo: 'reanudacion',
        fecha: fechaHoy(),
        hora: ahora,
        mensaje: `${empleado.nombre} volvió a conectarse al turno de ${turno.horaInicio} - ${turno.horaFin}.`,
      })
      agregarNotificacion({
        destinatario: 'usuario',
        empleadoId,
        empleadoNombre: empleado.nombre,
        tipo: 'reanudacion',
        fecha: fechaHoy(),
        hora: ahora,
        mensaje: 'Volviste a conectarte a tu turno.',
      })
    }
  }

  /** Apaga el toggle de entrada (solo permitido si aún no se marcó salida) */
  const cancelarEntrada = (empleadoId: string) => {
    const r = registroDeHoy(empleadoId)
    if (!r) return
    if (r.horaSalida) return
    const ultimo = [...(r.segmentos ?? [])].reverse().find((segmento) => !segmento.fin) ?? null
    if (ultimo) {
      r.segmentos = (r.segmentos ?? []).filter((segmento) => segmento !== ultimo)
    }
    if ((r.segmentos ?? []).length === 0) {
      r.horaEntrada = null
    }
  }

  /** Enciende el toggle de salida: guarda la hora actual como salida */
  const registrarSalida = (empleadoId: string, automatica = false) => {
    const empleado = empleados.value.find((e) => e.id === empleadoId)
    const r = registroDeHoy(empleadoId)
    const ultimo = segmentoAbiertoDelRegistro(r)
    if (r && ultimo) {
      const ahora = new Date()
      const turno = turnoDeHoyDe(empleadoId).value
      const finTurno = turno && !turno.libre
        ? combinarFechaHora(turno.fecha, turno.horaFin)
        : null
      const esPausa = !!finTurno && !automatica && ahora.getTime() <= finTurno.getTime() + MIN_MS
      const salida = automatica && turno && !turno.libre && !turno.horasExtra && finTurno
        ? new Date(Math.max(finTurno.getTime(), new Date(ultimo.inicio).getTime())).toISOString()
        : ahora.toISOString()
      ultimo.fin = salida
      r.horaSalida = salida
      r.salidaAutomatica = automatica
      if (empleado && !esPausa) {
        agregarNotificacion({
          destinatario: 'administrador',
          empleadoId,
          empleadoNombre: empleado.nombre,
          tipo: 'salida',
          fecha: fechaHoy(),
          hora: r.horaSalida,
          mensaje: automatica
            ? `${empleado.nombre} salió automáticamente a las ${formatearHora(r.horaSalida)}.`
            : `La salida de ${empleado.nombre} quedó registrada a las ${formatearHora(r.horaSalida)}.`,
        })
        agregarNotificacion({
          destinatario: 'usuario',
          empleadoId,
          empleadoNombre: empleado.nombre,
          tipo: 'salida',
          fecha: fechaHoy(),
          hora: r.horaSalida,
          mensaje: automatica
            ? 'Tu salida fue registrada automáticamente por horario.'
            : `Tu salida quedó registrada a las ${formatearHora(r.horaSalida)}.`,
        })
      }
    }
  }

  const registrarConexionCompletaDeTurno = (turno: TurnoProgramado) => {
    if (turno.libre) return null
    const inicio = combinarFechaHora(turno.fecha, turno.horaInicio).toISOString()
    const fin = combinarFechaHora(turno.fecha, turno.horaFin).toISOString()
    const registro = registros.value.find((item) =>
      item.empleadoId === turno.empleadoId && item.fecha === turno.fecha
    )
    if (
      registro?.pagado ||
      registro?.horaEntrada ||
      registro?.horaSalida ||
      registro?.segmentos?.some((segmento) => !!segmento.inicio)
    ) return null

    if (registro) {
      registro.horaEntrada = inicio
      registro.horaSalida = fin
      registro.salidaAutomatica = false
      registro.segmentos = [{ inicio, fin }]
      delete registro.horasAjustadas
      return registro
    }

    const nuevoRegistro: RegistroJornada = {
      id: generarId(),
      empleadoId: turno.empleadoId,
      fecha: turno.fecha,
      horaEntrada: inicio,
      horaSalida: fin,
      pagado: false,
      salidaAutomatica: false,
      segmentos: [{ inicio, fin }],
    }
    registros.value.push(nuevoRegistro)
    return nuevoRegistro
  }

  /** Apaga el toggle de salida (permite corregir una marca) */
  const cancelarSalida = (empleadoId: string) => {
    const r = registroDeHoy(empleadoId)
    const ultimo = [...(r?.segmentos ?? [])].reverse().find((segmento) => !!segmento.fin) ?? null
    if (r && ultimo) {
      ultimo.fin = null
      r.horaSalida = null
      r.salidaAutomatica = false
    }
  }

  /* ---------- Turnos programados (los crea el admin) ---------- */

  const programarTurno = (turno: Omit<TurnoProgramado, 'id'>) => {
    turnos.value.push({ id: generarId(), ...turno })
  }

  const programarTurnosSemana = (turnosSemana: Omit<TurnoProgramado, 'id'>[]) => {
    if (turnosSemana.length === 0) return
    const empleadoId = turnosSemana[0].empleadoId
    const fechas = new Set(turnosSemana.map((t) => t.fecha))
    turnos.value = turnos.value.filter(
      (t) => !(t.empleadoId === empleadoId && fechas.has(t.fecha))
    )
    turnos.value.push(...turnosSemana.map((turno) => ({ id: generarId(), ...turno })))
  }

  const eliminarTurno = (turnoId: string) => {
    turnos.value = turnos.value.filter((t) => t.id !== turnoId)
  }

  const eliminarTurnoGuardado = async (turnoId: string) => {
    cancelarDebounce('turnos')
    await api(`/horarios/turnos/${turnoId}`, { method: 'DELETE' })
    eliminarTurno(turnoId)
  }

  const turnosDe = (empleadoId: string) =>
    computed(() =>
      turnos.value
        .filter((t) => t.empleadoId === empleadoId && t.fecha >= fechaHoy())
        .sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio))
    )

  const proximoTurnoDe = (empleadoId: string) =>
    computed(() => turnosDe(empleadoId).value[0] ?? null)

  const todosLosTurnosFuturos = computed(() =>
    turnos.value
      .filter((t) => t.fecha >= fechaHoy())
      .sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio))
  )

  const turnosDeFecha = (fecha: string) =>
    computed(() =>
      turnos.value
        .filter((t) => t.fecha === fecha)
        .sort((a, b) => (a.horaInicio + a.horaFin).localeCompare(b.horaInicio + b.horaFin))
    )

  /** El turno programado para hoy de este empleado (si existe) */
  const turnoDeHoyDe = (empleadoId: string) =>
    computed(
      () => turnos.value.find((t) => t.empleadoId === empleadoId && t.fecha === fechaHoy()) ?? null
    )

  /** Los 7 días de la semana actual (lunes a domingo) con el turno de cada día, si lo hay */
  const turnosSemanaDe = (empleadoId: string) =>
    computed<DiaSemana[]>(() => {
      const hoy = new Date()
      const diaSemana = hoy.getDay() // 0 = domingo ... 6 = sábado
      const offsetALunes = diaSemana === 0 ? -6 : 1 - diaSemana
      const lunes = new Date(hoy)
      lunes.setHours(0, 0, 0, 0)
      lunes.setDate(hoy.getDate() + offsetALunes)

      const dias: DiaSemana[] = []
      for (let i = 0; i < 7; i++) {
        const d = new Date(lunes)
        d.setDate(lunes.getDate() + i)
        const fechaStr = d.toISOString().slice(0, 10)
        const turno = turnos.value.find((t) => t.empleadoId === empleadoId && t.fecha === fechaStr) ?? null
        dias.push({ fecha: fechaStr, turno })
      }
      return dias
    })

  /* ---------- Ventana de marcaje (1 min antes / auto-cierre 1 min después) ---------- */

  /**
   * Indica si el toggle de entrada puede activarse ahora mismo, según el turno programado
   * para hoy. Si el turno tiene horasExtra, no hay restricción de horario.
   */
  const ventanaEntrada = (turno: TurnoProgramado | null, ahora: Date = new Date()): VentanaEntrada => {
    if (!turno) return { puedeActivar: false, motivo: 'No tienes un turno programado para hoy.' }
    if (turno.libre) return { puedeActivar: false, motivo: 'Hoy estás libre.' }
    if (turno.horasExtra) return { puedeActivar: true, motivo: '' }

    const inicio = combinarFechaHora(turno.fecha, turno.horaInicio)
    const inicioMenosUno = new Date(inicio.getTime() - MIN_MS)
    const finMasUno = new Date(combinarFechaHora(turno.fecha, turno.horaFin).getTime() + MIN_MS)

    if (ahora < inicioMenosUno) {
      return { puedeActivar: false, motivo: `Podrás marcar entrada a partir de las ${turno.horaInicio}.` }
    }
    if (ahora > finMasUno) {
      return { puedeActivar: false, motivo: 'Tu turno de hoy ya terminó.' }
    }
    return { puedeActivar: true, motivo: '' }
  }

  /** Indica si el turno sigue vivo y todavía permite reactivar el toggle. */
  const turnoSigueVigente = (turno: TurnoProgramado | null, ahora: Date = new Date()) => {
    if (!turno) return false
    if (turno.libre) return false
    if (turno.horasExtra) return true
    const finMasUno = new Date(combinarFechaHora(turno.fecha, turno.horaFin).getTime() + MIN_MS)
    return ahora <= finMasUno
  }

  /**
   * Revisa si corresponde cerrar la salida automáticamente (1 min después del fin del turno,
   * solo si el turno no tiene horas extra habilitadas). Se debe llamar periódicamente (p. ej.
   * en el reloj de la vista) pasando la hora actual.
   */
  const verificarAutoSalida = (empleadoId: string, ahora: Date = new Date()) => {
    const turno = turnoDeHoyDe(empleadoId).value
    if (!turno || turno.horasExtra) return
    if (!entradaMarcada(empleadoId)) return

    const finMasUno = new Date(combinarFechaHora(turno.fecha, turno.horaFin).getTime() + MIN_MS)
    if (ahora > finMasUno) {
      registrarSalida(empleadoId, true)
    }
  }

  const pausasProgramadasDe = (empleadoId: string) =>
    notificaciones.value.filter((notificacion) =>
      notificacion.empleadoId === empleadoId &&
      notificacion.destinatario === 'usuario' &&
      notificacion.tipo === 'pausa' &&
      notificacion.programada &&
      (notificacion.minutos ?? 0) > 0
    )

  const pausaProgramadaActivaDe = (empleadoId: string, ahora: Date = new Date()) => {
    const ahoraMs = ahora.getTime()
    return pausasProgramadasDe(empleadoId).find((notificacion) => {
      const inicio = new Date(notificacion.hora).getTime()
      return Number.isFinite(inicio) &&
        ahoraMs >= inicio &&
        ahoraMs < inicio + (notificacion.minutos ?? 0) * MIN_MS
    }) ?? null
  }

  const verificarEventosProgramados = (empleadoId: string, ahora: Date = new Date()) => {
    const ahoraMs = ahora.getTime()
    let huboCambios = false
    const programaciones = notificaciones.value.filter((notificacion) =>
      notificacion.empleadoId === empleadoId &&
      notificacion.destinatario === 'usuario' &&
      notificacion.programada &&
      (notificacion.tipo === 'pausa' || notificacion.tipo === 'salida') &&
      (notificacion.minutos ?? 0) > 0
    )

    programaciones.forEach((notificacion) => {
      const registro = registros.value.find((item) =>
        item.empleadoId === empleadoId && item.fecha === notificacion.fecha
      )
      if (!registro || registro.pagado) return

      const inicio = new Date(notificacion.hora).getTime()
      if (!Number.isFinite(inicio) || ahoraMs < inicio) return
      const minutos = notificacion.minutos ?? 0
      const fin = inicio + minutos * MIN_MS
      const segmentos = registro.segmentos ?? []
      registro.segmentos = segmentos

      if (notificacion.tipo === 'salida') {
        const yaAplicada = segmentos.some((segmento) =>
          !!segmento.fin &&
          Math.abs(new Date(segmento.fin).getTime() - inicio) < MIN_MS
        )
        if (yaAplicada) return

        const tramoActivo = [...segmentos].reverse().find((segmento) => {
          const inicioTramo = new Date(segmento.inicio).getTime()
          const finTramo = segmento.fin ? new Date(segmento.fin).getTime() : Number.POSITIVE_INFINITY
          return inicioTramo < inicio && finTramo > inicio
        })
        if (!tramoActivo) return

        tramoActivo.fin = new Date(inicio).toISOString()
        registro.horaSalida = tramoActivo.fin
        registro.salidaAutomatica = false
        huboCambios = true
        return
      }

      const indiceTramoActivo = segmentos.findIndex((segmento) => {
        const inicioTramo = new Date(segmento.inicio).getTime()
        const finTramo = segmento.fin ? new Date(segmento.fin).getTime() : Number.POSITIVE_INFINITY
        return inicioTramo < inicio && finTramo > inicio
      })
      let finOriginal: string | null = null
      let pausaAplicada = segmentos.some((segmento) =>
        !!segmento.fin &&
        Math.abs(new Date(segmento.fin).getTime() - inicio) < MIN_MS
      )

      if (indiceTramoActivo >= 0) {
        const tramoActivo = segmentos[indiceTramoActivo]
        finOriginal = tramoActivo.fin
        tramoActivo.fin = new Date(inicio).toISOString()
        registro.horaSalida = tramoActivo.fin
        registro.salidaAutomatica = false
        pausaAplicada = true
        huboCambios = true
      }

      if (ahoraMs < fin || !pausaAplicada) return
      const hayReconexionDurantePausa = segmentos.some((segmento) => {
        const inicioTramo = new Date(segmento.inicio).getTime()
        return inicioTramo > inicio && inicioTramo < fin
      })
      const yaReanudada = segmentos.some((segmento) =>
        new Date(segmento.inicio).getTime() >= fin - MIN_MS
      )
      if (hayReconexionDurantePausa || yaReanudada) return

      const tramoPausado = segmentos.find((segmento) =>
        !!segmento.fin &&
        Math.abs(new Date(segmento.fin).getTime() - inicio) < MIN_MS
      )
      if (!tramoPausado) return

      const finAnterior = finOriginal ? new Date(finOriginal).getTime() : Number.NaN
      const finReconexion = Number.isFinite(finAnterior) && finAnterior > fin
        ? finOriginal
        : null
      segmentos.push({
        inicio: new Date(fin).toISOString(),
        fin: finReconexion,
      })
      registro.horaSalida = finReconexion
      registro.salidaAutomatica = false
      huboCambios = true
    })

    return huboCambios
  }

  /* ---------- Puntualidad (llegada tardía / salida temprana) ---------- */

  const estadoPuntualidad = (
    registro: RegistroJornada | undefined,
    turno: TurnoProgramado | null
  ): EstadoPuntualidad | null => {
    if (!registro?.horaEntrada || !turno) return null
    if (turno.libre) return null
    const entradaReal = new Date(registro.horaEntrada)
    const horaProgramada = combinarFechaHora(turno.fecha, turno.horaInicio)
    const diffMin = Math.round((entradaReal.getTime() - horaProgramada.getTime()) / MIN_MS)
    if (diffMin > GRACIA_MIN) return { tarde: true, minutos: diffMin }
    return { tarde: false, minutos: 0 }
  }

  const estadoSalidaTemprana = (
    registro: RegistroJornada | undefined,
    turno: TurnoProgramado | null
  ): EstadoSalida | null => {
    if (!registro?.horaSalida || !turno) return null
    const salidaReal = new Date(registro.horaSalida)
    const horaProgramada = combinarFechaHora(turno.fecha, turno.horaFin)
    const diffMin = Math.round((horaProgramada.getTime() - salidaReal.getTime()) / MIN_MS)
    if (diffMin > GRACIA_MIN) return { temprano: true, minutos: diffMin }
    return { temprano: false, minutos: 0 }
  }

  /* ---------- Cálculo de horas y montos (uso administrativo) ---------- */

  const horasConectadasDeRegistro = (r: RegistroJornada, hasta: Date = new Date()) => {
    const segmentos = r.segmentos?.length
      ? r.segmentos
      : r.horaEntrada
        ? [{ inicio: r.horaEntrada, fin: r.horaSalida }]
        : []
    const segmentosContinuos = unirTramosConPausaBreve(segmentos)
    const turno = turnos.value.find((t) => t.empleadoId === r.empleadoId && t.fecha === r.fecha)
    const finTurno = turno && !turno.libre && !turno.horasExtra
      ? combinarFechaHora(turno.fecha, turno.horaFin)
      : null
    const inicioAlmuerzo = turno && !turno.libre && turno.horaAlmuerzoInicio && turno.horaAlmuerzoFin
      ? combinarFechaHora(turno.fecha, turno.horaAlmuerzoInicio)
      : null
    const finAlmuerzo = turno && !turno.libre && turno.horaAlmuerzoInicio && turno.horaAlmuerzoFin
      ? combinarFechaHora(turno.fecha, turno.horaAlmuerzoFin)
      : null
    const inicioTurno = turno && !turno.libre
      ? combinarFechaHora(turno.fecha, turno.horaInicio)
      : null
    const finTurnoProgramado = turno && !turno.libre
      ? combinarFechaHora(turno.fecha, turno.horaFin)
      : null
    const inicioAlmuerzoMs = inicioAlmuerzo && inicioTurno && finTurnoProgramado &&
      inicioAlmuerzo < finTurnoProgramado
      ? Math.max(inicioAlmuerzo.getTime(), inicioTurno.getTime())
      : null
    const finAlmuerzoMs = finAlmuerzo && finTurnoProgramado && inicioAlmuerzoMs !== null
      ? Math.min(finAlmuerzo.getTime(), finTurnoProgramado.getTime())
      : null

    return segmentosContinuos.reduce((total, segmento) => {
      const inicio = new Date(segmento.inicio)
      const finSegmento = segmento.fin ? new Date(segmento.fin) : hasta
      const fin = finTurno && !Number.isNaN(finTurno.getTime()) && finTurno < finSegmento
        ? finTurno
        : finSegmento
      const ms = fin.getTime() - inicio.getTime()
      const almuerzoConectadoMs = finAlmuerzoMs !== null &&
        inicioAlmuerzoMs !== null &&
        finAlmuerzoMs > inicioAlmuerzoMs
        ? Math.max(0, Math.min(fin.getTime(), finAlmuerzoMs) - Math.max(inicio.getTime(), inicioAlmuerzoMs))
        : 0
      return total + Math.max(ms - almuerzoConectadoMs, 0) / 1000 / 60 / 60
    }, 0)
  }

  const horasDeRegistro = (r: RegistroJornada, hasta: Date = new Date()) => {
    const horasConectadas = horasConectadasDeRegistro(r, hasta)
    if (typeof r.horasAjustadas === 'number' && Number.isFinite(r.horasAjustadas)) {
      return Math.min(Math.max(0, r.horasAjustadas), horasConectadas)
    }
    return horasConectadas
  }

  const montoDeRegistro = (r: RegistroJornada, hasta: Date = new Date()) => {
    const emp = empleados.value.find((e) => e.id === r.empleadoId)
    if (!emp) return 0
    return horasDeRegistro(r, hasta) * emp.pagoPorHora
  }

  const horasPendientesDeRegistro = (registro: RegistroJornada, hasta: Date = new Date()) => {
    const horas = horasDeRegistro(registro, hasta)
    const horasPagadas = registro.pagado
      ? horas
      : Math.max(0, Number(registro.horasPagadas) || 0)
    return Math.max(0, horas - horasPagadas)
  }

  const registrosDe = (empleadoId: string) =>
    computed(() =>
      registros.value
        .filter((r) => r.empleadoId === empleadoId)
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
    )

  const registrosDeHoyTodos = computed(() =>
    registros.value.filter((r) => r.fecha === fechaHoy())
  )

  const registrosPendientesDe = (empleadoId: string) =>
    registros.value.filter((r) => r.empleadoId === empleadoId && !r.pagado)

  const horasPendientesDe = (empleadoId: string, hasta: Date = new Date()) =>
    registrosPendientesDe(empleadoId).reduce((acc, r) => acc + horasPendientesDeRegistro(r, hasta), 0)

  const montoPendienteDe = (empleadoId: string) => {
    const pagoPorHora = empleados.value.find((empleado) => empleado.id === empleadoId)?.pagoPorHora ?? 0
    const monto = registrosPendientesDe(empleadoId).reduce(
      (total, registro) => total + horasPendientesDeRegistro(registro) * pagoPorHora,
      0
    )
    return Math.round((monto + Number.EPSILON) * 100) / 100
  }

  /* ---------- Pago (semanal / quincenal, con reinicio) — solo vista administrador ---------- */

  /** Marca como pagado todo lo pendiente del empleado y reinicia el conteo */
  const marcarComoPagado = async (empleadoId: string, usuario?: string): Promise<PagoRealizado | null> => {
    if (montoPendienteDe(empleadoId) <= 0) return null
    const solicitudId = solicitudesPagoRegularPendientes.get(empleadoId) ?? crearSolicitudPagoNomina()
    solicitudesPagoRegularPendientes.set(empleadoId, solicitudId)
    const { pago } = await registrarPagoNomina({ solicitudId, empleadoId, tipo: 'nomina', usuario })
    solicitudesPagoRegularPendientes.delete(empleadoId)
    return pago
  }

  const historialPagosDe = (empleadoId: string) =>
    computed(() => pagos.value.filter((p) => p.empleadoId === empleadoId))

  const ultimoPagoDe = (empleadoId: string) =>
    computed(() => pagos.value.find((p) => p.empleadoId === empleadoId) ?? null)

  /* ---------- Formato ---------- */

  const formatearHora = (iso: string | null) =>
    iso
      ? formatearFechaCentroamerica(iso, { hour: 'numeric', minute: '2-digit', hour12: true })
      : '--:--'

  const formatearMonto = (n: number) => `$${n.toFixed(2)}`

  const formatearHoras = (n: number) => `${n.toFixed(1)} h`

  const formatearFecha = (fecha: string) =>
    new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })

  const formatearDiaSemana = (fecha: string) =>
    new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'long' })

  const formatearRol = (rol: string) => {
    if (rol === 'administrador') return 'Administrador'
    if (rol === 'recepcionista') return 'Recepcionista'
    if (rol === 'cajero') return 'Cajero'
    if (rol === 'operador') return 'Operador'
    return rol
  }

  return {
    // carga / estado de red
    cargando,
    error,
    cargarHorarios,

    // personal (derivado del equipo real)
    empleados,
    refrescarPersonal,
    actualizarPagoPorHora,
    guardarPagoPorHoraAhora,
    actualizarProgramacionPago,
    guardarProgramacionPagoAhora,
    crearSolicitudPagoNomina,
    registrarPagoNomina,
    encontrarEmpleadoPara,

    // estado propio de horarios
    registros,
    turnos,
    pagos,
    periodoPago,
    programacionPago: programacionPagoConfig,

    // marcaje
    registroDeHoy,
    entradaMarcada,
    salidaMarcada,
    registrarEntrada,
    cancelarEntrada,
    registrarSalida,
    cancelarSalida,
    registrarConexionCompletaDeTurno,
    registrosDeHoyTodos,

    // ventana de marcaje / auto-cierre
    ventanaEntrada,
    turnoSigueVigente,
    verificarAutoSalida,
    pausasProgramadasDe,
    pausaProgramadaActivaDe,
    verificarEventosProgramados,

    // puntualidad
    estadoPuntualidad,
    estadoSalidaTemprana,

    // cálculo (uso administrativo)
    horasConectadasDeRegistro,
    horasDeRegistro,
    horasPendientesDeRegistro,
    montoDeRegistro,
    registrosDe,
    registrosPendientesDe,
    horasPendientesDe,
    montoPendienteDe,

    // pago (uso administrativo)
    marcarComoPagado,
    historialPagosDe,
    ultimoPagoDe,

    // turnos
    programarTurno,
    programarTurnosSemana,
    guardarTurnosAhora,
    guardarRegistrosAhora,
    guardarNotificacionesAhora,
    eliminarTurno,
    eliminarTurnoGuardado,
    turnosDe,
    turnosDeFecha,
    proximoTurnoDe,
    todosLosTurnosFuturos,
    turnoDeHoyDe,
    turnosSemanaDe,

    // notificaciones
    notificaciones,
    agregarNotificacion,

    // formato
    formatearHora,
    formatearMonto,
    formatearHoras,
    formatearFecha,
    formatearDiaSemana,
    formatearRol,
    cerrarSegmentosVencidos,
  }
}
