<template>
  <Teleport to="body">
    <Transition name="tareas-felicitacion">
      <div
        v-if="visible"
        class="tareas-felicitacion-overlay"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div class="tareas-felicitacion-card">
          <span class="tareas-felicitacion-pulgar" aria-hidden="true">👍</span>
          <p>Buen trabajo, lo lograste</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  active: boolean
  pendingCount: number
  completedCount: number
}>()

const visible = ref(false)
let timeout: ReturnType<typeof setTimeout> | null = null

const mostrarFelicitacion = () => {
  if (timeout) clearTimeout(timeout)
  visible.value = true
  timeout = setTimeout(() => {
    visible.value = false
    timeout = null
  }, 3000)
}

watch(
  () => [props.pendingCount, props.completedCount] as const,
  ([pendingCount, completedCount], [previousPendingCount, previousCompletedCount]) => {
    const seCompletoLaUltima =
      previousPendingCount > 0 &&
      pendingCount === 0 &&
      completedCount > previousCompletedCount

    if (props.active && seCompletoLaUltima) mostrarFelicitacion()
  }
)

onUnmounted(() => {
  if (timeout) clearTimeout(timeout)
})
</script>

<style scoped>
.tareas-felicitacion-overlay {
  position: fixed;
  z-index: 30000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(8, 24, 42, 0.22);
  backdrop-filter: blur(4px);
  pointer-events: none;
}

.tareas-felicitacion-card {
  display: flex;
  width: min(420px, 100%);
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 20px 24px;
  border: 1px solid rgba(22, 128, 82, 0.18);
  border-radius: 22px;
  background: linear-gradient(145deg, #f1fff6, #ffffff 72%);
  box-shadow: 0 18px 48px rgba(8, 24, 42, 0.2);
}

.tareas-felicitacion-pulgar {
  display: grid;
  width: 68px;
  height: 68px;
  flex: 0 0 68px;
  place-items: center;
  border-radius: 21px;
  background: #e2f6e9;
  font-size: 3.4rem;
  animation: pulgar-felicitacion 850ms ease-in-out infinite alternate;
}

.tareas-felicitacion-card p {
  margin: 0;
  color: #123a66;
  font-size: clamp(1.1rem, 4vw, 1.4rem);
  font-weight: 900;
  line-height: 1.25;
}

.tareas-felicitacion-enter-active,
.tareas-felicitacion-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.tareas-felicitacion-enter-from,
.tareas-felicitacion-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

@keyframes pulgar-felicitacion {
  from {
    transform: translateY(3px) rotate(-8deg);
  }
  to {
    transform: translateY(-5px) rotate(7deg);
  }
}

@media (max-width: 420px) {
  .tareas-felicitacion-card {
    gap: 12px;
    padding: 16px;
    border-radius: 18px;
  }

  .tareas-felicitacion-pulgar {
    width: 56px;
    height: 56px;
    flex-basis: 56px;
    border-radius: 17px;
    font-size: 2.8rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tareas-felicitacion-pulgar {
    animation: none;
  }

  .tareas-felicitacion-enter-active,
  .tareas-felicitacion-leave-active {
    transition: none;
  }
}
</style>
