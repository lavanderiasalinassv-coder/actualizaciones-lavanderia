import { computed, reactive, ref } from 'vue'
import { getApiOnlineBaseUrl } from '@/composables/useApiConfig'

export type ModoTematica = 'automatico' | 'activada' | 'desactivada'

export interface ConfiguracionTematica {
  modo: ModoTematica
  inicio: string
  fin: string
}

export type ConfiguracionesTematicas = {
  halloween: ConfiguracionTematica
  navidad: ConfiguracionTematica
  independencia: ConfiguracionTematica
  santa: ConfiguracionTematica
  cruz: ConfiguracionTematica
  madre: ConfiguracionTematica
  padre: ConfiguracionTematica
  agosto: ConfiguracionTematica
  farolitos: ConfiguracionTematica
  chico: ConfiguracionTematica
  difuntos: ConfiguracionTematica
}

export const configuracionTematicasPredeterminada: ConfiguracionesTematicas = {
  halloween: { modo: 'automatico', inicio: '2026-10-25', fin: '2026-11-02' },
  navidad: { modo: 'automatico', inicio: '2026-12-01', fin: '2026-12-31' },
  independencia: { modo: 'automatico', inicio: '2026-09-01', fin: '2026-09-30' },
  santa: { modo: 'automatico', inicio: '2027-03-21', fin: '2027-03-28' },
  cruz: { modo: 'automatico', inicio: '2026-05-03', fin: '2026-05-03' },
  madre: { modo: 'automatico', inicio: '2026-05-10', fin: '2026-05-10' },
  padre: { modo: 'automatico', inicio: '2026-06-17', fin: '2026-06-17' },
  agosto: { modo: 'automatico', inicio: '2026-08-01', fin: '2026-08-06' },
  farolitos: { modo: 'automatico', inicio: '2026-09-04', fin: '2026-09-07' },
  chico: { modo: 'automatico', inicio: '2026-10-01', fin: '2026-10-01' },
  difuntos: { modo: 'automatico', inicio: '2026-11-02', fin: '2026-11-02' },
}

const STORAGE_KEY = 'lavanderia-salinas-tematicas'
const nombresTematicas = Object.keys(configuracionTematicasPredeterminada) as Array<keyof ConfiguracionesTematicas>
const configuraciones = reactive<ConfiguracionesTematicas>(
  Object.fromEntries(
    nombresTematicas.map(nombre => [nombre, { ...configuracionTematicasPredeterminada[nombre] }]),
  ) as ConfiguracionesTematicas,
)
const ahora = ref(new Date())
const errorCarga = ref('')
let cargaRemotaEnCurso: Promise<void> | null = null
let ultimaCargaRemota = 0

const guardarConfiguracionLocal = () => {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(configuraciones))
  }
}

const cargarConfiguracionLocal = () => {
  if (typeof window === 'undefined') return
  try {
    const guardada = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<ConfiguracionesTematicas>
    for (const nombre of nombresTematicas) {
      configuraciones[nombre] = {
        ...configuracionTematicasPredeterminada[nombre],
        ...guardada[nombre],
      }
    }
  } catch {
    for (const nombre of nombresTematicas) {
      configuraciones[nombre] = { ...configuracionTematicasPredeterminada[nombre] }
    }
  }
}

const cargarConfiguracionRemota = async (forzar = false) => {
  if (typeof window === 'undefined') return
  if (cargaRemotaEnCurso) return cargaRemotaEnCurso
  if (!forzar && Date.now() - ultimaCargaRemota < 60_000) return

  cargaRemotaEnCurso = (async () => {
    try {
      const respuesta = await fetch(`${getApiOnlineBaseUrl()}/tematicas`)
      if (!respuesta.ok) throw new Error('No se pudieron cargar las temáticas desde el servidor.')
      const remota = await respuesta.json() as Partial<ConfiguracionesTematicas>
      for (const nombre of nombresTematicas) {
        configuraciones[nombre] = {
          ...configuracionTematicasPredeterminada[nombre],
          ...remota[nombre],
        }
      }
      guardarConfiguracionLocal()
      errorCarga.value = ''
    } catch (error) {
      errorCarga.value = error instanceof Error
        ? error.message
        : 'No se pudieron cargar las temáticas desde el servidor.'
    } finally {
      ultimaCargaRemota = Date.now()
    }
  })()

  try {
    await cargaRemotaEnCurso
  } finally {
    cargaRemotaEnCurso = null
  }
}

cargarConfiguracionLocal()
void cargarConfiguracionRemota()

const convertirClaveMesDia = (fecha: Date) =>
  `${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`

const extraerMesDia = (fecha: string) => {
  const partes = fecha?.split('-')
  return partes?.length === 3 ? `${partes[1]}-${partes[2]}` : ''
}

const estaDentroDelPeriodo = (configuracion: ConfiguracionTematica, fecha: Date) => {
  const actual = convertirClaveMesDia(fecha)
  const inicio = extraerMesDia(configuracion.inicio)
  const fin = extraerMesDia(configuracion.fin)
  if (!inicio || !fin) return false
  if (inicio <= fin) return actual >= inicio && actual <= fin
  return actual >= inicio || actual <= fin
}

const inicioDelPeriodoActual = (configuracion: ConfiguracionTematica, fecha: Date) => {
  const inicio = extraerMesDia(configuracion.inicio)
  const [mes, dia] = inicio.split('-').map(Number)
  const año = inicio <= convertirClaveMesDia(fecha) ? fecha.getFullYear() : fecha.getFullYear() - 1
  return Date.UTC(año, mes - 1, dia)
}

const obtenerPeriodoSemanaSanta = (año: number) => {
  const siglo = Math.floor(año / 100)
  const añoEnCiclo = año % 19
  const ajusteCalendario = (siglo - Math.floor(siglo / 4) - Math.floor((siglo * 8 + 13) / 25) + 19 * añoEnCiclo + 15) % 30
  const ajusteSemana = ajusteCalendario - Math.floor(ajusteCalendario / 28) * (
    1 - Math.floor(ajusteCalendario / 28) * Math.floor(29 / (ajusteCalendario + 1))
      * Math.floor((21 - añoEnCiclo) / 11)
  )
  const diaSemana = (año + Math.floor(año / 4) + ajusteSemana + 2 - siglo + Math.floor(siglo / 4)) % 7
  const desplazamiento = ajusteSemana - diaSemana
  const mes = 3 + Math.floor((desplazamiento + 40) / 44)
  const dia = desplazamiento + 28 - 31 * Math.floor(mes / 4)
  const domingoResurreccion = Date.UTC(año, mes - 1, dia)
  return {
    inicio: domingoResurreccion - 7 * 24 * 60 * 60 * 1000,
    fin: domingoResurreccion,
  }
}

const estaEnSemanaSanta = (fecha: Date) => {
  const periodo = obtenerPeriodoSemanaSanta(fecha.getFullYear())
  const actual = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  return actual >= periodo.inicio && actual <= periodo.fin
}

const tematicaActiva = computed(() => {
  const activacionManual = nombresTematicas.find(nombre => configuraciones[nombre].modo === 'activada')
  if (activacionManual) return activacionManual

  return nombresTematicas
    .filter(nombre => {
      const configuracion = configuraciones[nombre]
      if (configuracion.modo !== 'automatico') return false
      return nombre === 'santa'
        ? estaEnSemanaSanta(ahora.value)
        : estaDentroDelPeriodo(configuracion, ahora.value)
    })
    .sort((a, b) => {
      const inicioA = a === 'santa'
        ? obtenerPeriodoSemanaSanta(ahora.value.getFullYear()).inicio
        : inicioDelPeriodoActual(configuraciones[a], ahora.value)
      const inicioB = b === 'santa'
        ? obtenerPeriodoSemanaSanta(ahora.value.getFullYear()).inicio
        : inicioDelPeriodoActual(configuraciones[b], ahora.value)
      return inicioB - inicioA
    })[0] ?? null
})
const navidadActiva = computed(() => tematicaActiva.value === 'navidad')

export const useTematicas = () => ({
  configuraciones,
  tematicaActiva,
  navidadActiva,
  errorCarga,
  actualizarAhora: () => { ahora.value = new Date() },
  actualizarConfiguracion: (nombre: keyof ConfiguracionesTematicas, cambios: Partial<ConfiguracionTematica>) => {
    Object.assign(configuraciones[nombre], cambios)
    guardarConfiguracionLocal()
  },
  restaurarConfiguracionLocal: (anterior: ConfiguracionesTematicas) => {
    for (const nombre of nombresTematicas) configuraciones[nombre] = { ...anterior[nombre] }
    guardarConfiguracionLocal()
  },
  restablecerConfiguracion: (nombre: keyof ConfiguracionesTematicas) => {
    configuraciones[nombre] = { ...configuracionTematicasPredeterminada[nombre] }
    guardarConfiguracionLocal()
  },
  restablecerTodas: () => {
    for (const nombre of nombresTematicas) {
      configuraciones[nombre] = { ...configuracionTematicasPredeterminada[nombre] }
    }
    guardarConfiguracionLocal()
  },
  cargarTematicasServidor: cargarConfiguracionRemota,
  guardarConfiguracionRemota: async () => {
    const respuesta = await fetch(`${getApiOnlineBaseUrl()}/tematicas`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(configuraciones),
    })
    if (!respuesta.ok) throw new Error('No se pudieron guardar las temáticas en el servidor.')
    const remota = await respuesta.json() as ConfiguracionesTematicas
    for (const nombre of nombresTematicas) configuraciones[nombre] = { ...remota[nombre] }
    guardarConfiguracionLocal()
    errorCarga.value = ''
  },
})
