import halloween from '@/assets/halloween-animado.png'
import navidad from '@/assets/logo-navidad.png'
import independencia from '@/assets/independencia-sv-animado.png'
import santa from '@/assets/semana-santa-animado.png'
import cruz from '@/assets/dia-de-la-cruz-animado.png'
import madre from '@/assets/dia-de-la-madre-animado.png'
import padre from '@/assets/dia-del-padre-animado.png'
import agosto from '@/assets/fiestas-agostinas-animado.png'
import farolitos from '@/assets/farolitos-ataco-animado.png'
import chico from '@/assets/dia-del-nino-animado.png'
import difuntos from '@/assets/dia-de-los-difuntos-animado.png'
import type { ConfiguracionesTematicas } from '@/composables/useTematicas'

const imagenesTematicas: Record<keyof ConfiguracionesTematicas, string> = {
  halloween,
  navidad,
  independencia,
  santa,
  cruz,
  madre,
  padre,
  agosto,
  farolitos,
  chico,
  difuntos,
}

export const obtenerImagenTematica = (tematica: keyof ConfiguracionesTematicas | null) =>
  tematica ? imagenesTematicas[tematica] : null
