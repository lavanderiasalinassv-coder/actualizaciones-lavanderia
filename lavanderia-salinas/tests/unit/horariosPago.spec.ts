import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/composables/useEquipo', () => ({
  getEquipo: async () => [{
    id: 'empleado-1',
    nombre: 'Empleado',
    correo: 'empleado@example.com',
    rol: 'operador',
    activo: true
  }]
}))

const cargarComposable = async () => {
  vi.resetModules()
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  return import('@/composables/Usehorarios')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('cálculo de horas de jornada', () => {
  it('limita las horas al fin del turno regular aunque el segmento siga abierto', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    await horarios.refrescarPersonal()
    horarios.actualizarPagoPorHora('empleado-1', 1)
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: false
    }]

    const registro = {
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: null,
      pagado: false,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: null }]
    }
    const hasta = new Date('2026-12-01T23:10:00.000Z')

    expect(horarios.horasDeRegistro(registro, hasta)).toBe(1)
    expect(horarios.montoDeRegistro(registro, hasta)).toBe(1)
  })

  it('incluye el tiempo después del fin cuando el turno autoriza horas extra', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: true
    }]

    const horas = horarios.horasDeRegistro({
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: null,
      pagado: false,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: null }]
    }, new Date('2026-12-01T23:10:00.000Z'))

    expect(horas).toBeCloseTo(70 / 60)
  })

  it('suma los tramos conectados y excluye el intervalo de pausa', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '19:00',
      libre: false,
      horasExtra: false
    }]

    const horas = horarios.horasDeRegistro({
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-01T23:45:00.000Z',
      pagado: false,
      segmentos: [
        { inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-01T22:30:00.000Z' },
        { inicio: '2026-12-01T23:00:00.000Z', fin: '2026-12-01T23:45:00.000Z' }
      ]
    })

    expect(horas).toBe(1.25)
  })

  it('trata una reconexión antes de un minuto como conexión y desde un minuto como pausa', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: false
    }]
    const registroBase = {
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-01T23:00:00.000Z',
      pagado: false,
    }

    const reconexionAntesDelMinuto = horarios.horasDeRegistro({
      ...registroBase,
      segmentos: [
        { inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-01T22:30:00.000Z' },
        { inicio: '2026-12-01T22:30:59.000Z', fin: '2026-12-01T23:00:00.000Z' }
      ]
    })
    const reconexionAlMinuto = horarios.horasDeRegistro({
      ...registroBase,
      segmentos: [
        { inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-01T22:30:00.000Z' },
        { inicio: '2026-12-01T22:31:00.000Z', fin: '2026-12-01T23:00:00.000Z' }
      ]
    })

    expect(reconexionAntesDelMinuto).toBe(1)
    expect(reconexionAlMinuto).toBeCloseTo(59 / 60)
  })

  it('cuenta desde la entrada tardía y no paga una falta sin registro', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: false
    }]

    const tarde = horarios.horasDeRegistro({
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:20:00.000Z',
      horaSalida: '2026-12-01T23:00:00.000Z',
      pagado: false,
      segmentos: [{ inicio: '2026-12-01T22:20:00.000Z', fin: '2026-12-01T23:00:00.000Z' }]
    })
    const falta = horarios.horasDeRegistro({
      id: 'registro-2',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: null,
      horaSalida: null,
      pagado: false,
      segmentos: []
    })

    expect(tarde).toBeCloseTo(2 / 3)
    expect(falta).toBe(0)
  })

  it('limita el ajuste manual al tiempo realmente conectado', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '19:00',
      libre: false,
      horasExtra: false
    }]
    const registro = {
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-01T23:45:00.000Z',
      pagado: false,
      horasAjustadas: 2,
      segmentos: [
        { inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-01T22:30:00.000Z' },
        { inicio: '2026-12-01T23:00:00.000Z', fin: '2026-12-01T23:45:00.000Z' }
      ]
    }

    expect(horarios.horasDeRegistro(registro)).toBe(1.25)
    expect(horarios.horasDeRegistro({ ...registro, horasAjustadas: 0.5 })).toBe(0.5)
  })

  it('no cierra automáticamente una jornada con horas extra autorizadas', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2020-01-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: true
    }]
    horarios.registros.value = [{
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2020-01-01',
      horaEntrada: '2020-01-01T22:00:00.000Z',
      horaSalida: null,
      pagado: false,
      segmentos: [{ inicio: '2020-01-01T22:00:00.000Z', fin: null }]
    }]

    expect(horarios.cerrarSegmentosVencidos()).toBe(false)
    expect(horarios.registros.value[0].segmentos?.[0].fin).toBeNull()
  })
})
