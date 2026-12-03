import { describe, expect, it } from 'vitest'
import { debeMostrarSaldoPendiente, disenoTicketEntregado, imprimirTicketOrden } from '@/utils/documentosOrden'

describe('debeMostrarSaldoPendiente', () => {
  it('oculta el saldo de órdenes entregadas o pagadas', () => {
    expect(debeMostrarSaldoPendiente({ estado: 'entregado', estadoPago: 'anticipo' })).toBe(false)
    expect(debeMostrarSaldoPendiente({ estado: 'pendiente', estadoPago: 'pagado' })).toBe(false)
  })

  describe('texto final del ticket', () => {
    const orden = {
      numero: '00042',
      nombreCliente: 'Cliente',
      items: [],
      subtotal: 10,
      total: 10,
      montoRecibido: 10,
      estado: 'entregado',
      estadoPago: 'pagado'
    }

    it('conserva la instrucción de retiro al crear el ticket de la orden', async () => {
      const html = await imprimirTicketOrden(orden, undefined, true) as string

      expect(html).toContain('Presente este ticket al retirar sus prendas.')
      expect(html).not.toContain('Muchas gracias por su preferencia.')
    })

    it('muestra el agradecimiento sin instrucción al imprimir una orden entregada', async () => {
      const html = await imprimirTicketOrden(orden, disenoTicketEntregado, true) as string

      expect(html).toContain('Muchas gracias por su preferencia.')
      expect(html).not.toContain('Presente este ticket al retirar sus prendas.')
    })
  })

  it('muestra el saldo de órdenes no entregadas con pago pendiente', () => {
    expect(debeMostrarSaldoPendiente({ estado: 'pendiente', estadoPago: 'anticipo' })).toBe(true)
  })
})
