import { computed, onMounted, onUnmounted } from 'vue'
import { useTematicas } from '@/composables/useTematicas'

export const useDiciembre = () => {
  const { navidadActiva, actualizarAhora } = useTematicas()
  let intervalo: ReturnType<typeof setInterval> | null = null

  onMounted(() => {
    intervalo = setInterval(actualizarAhora, 60_000)
  })

  onUnmounted(() => {
    if (intervalo) clearInterval(intervalo)
  })

  return computed(() => navidadActiva.value)
}
