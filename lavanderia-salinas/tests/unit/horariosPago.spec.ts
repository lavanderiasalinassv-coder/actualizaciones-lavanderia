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
  it('calcula avisos minuto a minuto durante los cinco minutos previos al fin', async () => {
    const { minutosRestantesAvisoFin } = await cargarComposable()
    const finMs = 1_000_000

    expect(minutosRestantesAvisoFin(finMs, finMs - 5 * 60_000)).toBe(5)
    expect(minutosRestantesAvisoFin(finMs, finMs - 4 * 60_000 - 1)).toBe(5)
    expect(minutosRestantesAvisoFin(finMs, finMs - 4 * 60_000)).toBe(4)
    expect(minutosRestantesAvisoFin(finMs, finMs - 1)).toBe(1)
    expect(minutosRestantesAvisoFin(finMs, finMs)).toBeNull()
    expect(minutosRestantesAvisoFin(finMs, finMs - 5 * 60_000 - 1)).toBeNull()
  })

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

  it('descuenta horas pagadas parcialmente del saldo de nómina', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    await horarios.refrescarPersonal()
    horarios.actualizarPagoPorHora('empleado-1', 12)
    horarios.registros.value = [{
      id: 'registro-parcial',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-02T00:00:00.000Z',
      pagado: false,
      horasPagadas: 0.5,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-02T00:00:00.000Z' }]
    }]

    expect(horarios.horasPendientesDe('empleado-1')).toBeCloseTo(1.5)
    expect(horarios.montoPendienteDe('empleado-1')).toBeCloseTo(18)
  })

  it('conserva como pagadas las jornadas antiguas sin horasPagadas', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    await horarios.refrescarPersonal()
    horarios.actualizarPagoPorHora('empleado-1', 12)
    horarios.registros.value = [{
      id: 'registro-antiguo-pagado',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-02T00:00:00.000Z',
      pagado: true,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-02T00:00:00.000Z' }]
    }]

    expect(horarios.horasPendientesDe('empleado-1')).toBe(0)
    expect(horarios.montoPendienteDe('empleado-1')).toBe(0)
  })

  it('descuenta el almuerzo programado del tiempo pagado mientras sigue conectado', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '19:00',
      horaAlmuerzoInicio: '16:30',
      horaAlmuerzoFin: '17:00',
      libre: false,
      horasExtra: false
    }]

    const horas = horarios.horasDeRegistro({
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-02T01:00:00.000Z',
      pagado: false,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-02T01:00:00.000Z' }]
    })

    expect(horas).toBe(2.5)
  })

  it('no descuenta dos veces el almuerzo si la desconexión ya cubrió ese intervalo', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    horarios.turnos.value = [{
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '19:00',
      horaAlmuerzoInicio: '16:30',
      horaAlmuerzoFin: '17:00',
      libre: false,
      horasExtra: false
    }]

    const horas = horarios.horasDeRegistro({
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-02T01:00:00.000Z',
      pagado: false,
      segmentos: [
        { inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-01T22:30:00.000Z' },
        { inicio: '2026-12-01T23:00:00.000Z', fin: '2026-12-02T01:00:00.000Z' }
      ]
    })

    expect(horas).toBe(2.5)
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

  it('convierte una falta retirada en conexión del turno y descuenta el almuerzo', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    const turno = {
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      horaAlmuerzoInicio: '16:15',
      horaAlmuerzoFin: '16:30',
      libre: false,
      horasExtra: false
    }
    horarios.turnos.value = [turno]

    const registro = horarios.registrarConexionCompletaDeTurno(turno)

    expect(registro).not.toBeNull()
    if (!registro) throw new Error('No se creó la conexión del turno.')
    expect(registro.segmentos).toEqual([{
      inicio: '2026-12-01T22:00:00.000Z',
      fin: '2026-12-01T23:00:00.000Z'
    }])
    expect(horarios.horasDeRegistro(registro)).toBe(0.75)
  })

  it('no convierte en conexión una jornada pagada o con conexión previa', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    const turno = {
      id: 'turno-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaInicio: '16:00',
      horaFin: '17:00',
      libre: false,
      horasExtra: false
    }
    horarios.registros.value = [{
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: null,
      horaSalida: null,
      pagado: true,
      segmentos: []
    }]
    expect(horarios.registrarConexionCompletaDeTurno(turno)).toBeNull()

    horarios.registros.value[0].pagado = false
    horarios.registros.value[0].horaEntrada = '2026-12-01T22:00:00.000Z'
    expect(horarios.registrarConexionCompletaDeTurno(turno)).toBeNull()
  })

  it('registra la nómina en el servidor antes de refrescar las jornadas pagadas', async () => {
    const { useHorarios } = await cargarComposable()
    const horarios = useHorarios()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const estadoInicial = {
      registros: [],
      turnos: [],
      pagos: [],
      notificaciones: [],
      pagoPorHora: {},
      programacionPago: {},
      periodoPago: 'semanal',
    }
    const mockRespuesta = (body: unknown, status = 200) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await horarios.refrescarPersonal()
    horarios.actualizarPagoPorHora('empleado-1', 12)
    horarios.registros.value = [{
      id: 'registro-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-01',
      horaEntrada: '2026-12-01T22:00:00.000Z',
      horaSalida: '2026-12-02T00:00:00.000Z',
      pagado: false,
      segmentos: [{ inicio: '2026-12-01T22:00:00.000Z', fin: '2026-12-02T00:00:00.000Z' }],
    }]
    const pago = {
      id: 'pago-1',
      empleadoId: 'empleado-1',
      fecha: '2026-12-02T00:00:00.000Z',
      monto: 24,
      horas: 2,
      registrosIds: ['registro-1'],
      fechasPagadas: ['2026-12-01'],
      tipo: 'nomina',
    }
    const estadoPagado = {
      ...estadoInicial,
      registros: [{ ...horarios.registros.value[0], pagado: true, horasPagadas: 2 }],
      pagos: [pago],
      pagoPorHora: { 'empleado-1': 12 },
    }
    fetchMock
      .mockResolvedValueOnce(mockRespuesta({ pago, movimiento: null, repetido: false, saldoPendiente: 0 }, 201))
      .mockResolvedValueOnce(mockRespuesta(estadoPagado))

    const resultado = await horarios.marcarComoPagado('empleado-1')

    expect(resultado?.fechasPagadas).toEqual(['2026-12-01'])
    expect(horarios.registros.value[0].pagado).toBe(true)
    expect(fetchMock.mock.calls[0][0]).toContain('/horarios/pagos/registrar')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      empleadoId: 'empleado-1',
      tipo: 'nomina',
    })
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
