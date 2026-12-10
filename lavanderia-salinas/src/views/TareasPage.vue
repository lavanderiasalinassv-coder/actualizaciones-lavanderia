<template>
  <AppShell>
    <TareasCompletadasAviso
      :active="route.path === '/tabs/tareas'"
      :pending-count="tareasPendientes.length"
      :completed-count="tareasCompletadas.length"
    />
    <div class="tareas-page force-light">
      <section class="stats-grid" :class="{ 'stats-personales': !esAdmin }">
        <article class="stat-card amarillo">
          <span class="stat-icon" aria-hidden="true">◷</span>
          <div class="stat-copy"><span>Pendientes</span><strong>{{ tareasPendientes.length }}</strong></div>
        </article>
        <article class="stat-card verde">
          <span class="stat-icon" aria-hidden="true">✓</span>
          <div class="stat-copy"><span>Completadas</span><strong>{{ tareasCompletadas.length }}</strong></div>
        </article>
        <article class="stat-card azul">
          <span class="stat-icon" aria-hidden="true">▤</span>
          <div class="stat-copy"><span>{{ esAdmin ? 'Total de tareas' : 'En tu lista' }}</span><strong>{{ tareasTotal }}</strong></div>
        </article>
        <article v-if="!esAdmin" class="stat-card morado progreso-stat">
          <span class="stat-icon" aria-hidden="true">↗</span>
          <div class="stat-copy">
            <span>Mi avance</span>
            <strong>{{ progresoTareas }}%</strong>
            <span class="progreso-riel"><span :style="{ width: `${progresoTareas}%` }"></span></span>
          </div>
        </article>
      </section>

      <section class="layout-grid">
        <div class="panel-main">
          <div class="panel-head">
            <div>
              <p class="panel-kicker">{{ esDesarrollador ? 'Desarrollador' : esAdmin ? 'Administrador' : 'Mis tareas' }}</p>
              <h2>{{ esAdmin ? 'Todas las tareas' : 'Asignadas para ti' }}</h2>
            </div>

            <div v-if="esAdmin" class="panel-actions">
              <button class="soft-btn" @click="limpiarCompletadas">
                🧹 Limpiar completadas
              </button>
            </div>
          </div>

          <div v-if="esAdmin" class="filters-row">
            <label class="select-field">
              <span>Filtrar por usuario</span>
              <select v-model="filtroUsuario">
                <option value="todos">Todas</option>
                <option value="mias">Mis tareas</option>
                <option v-for="usuario in usuariosActivos" :key="usuario.id" :value="usuario.id">
                  {{ usuario.nombre }}
                </option>
              </select>
            </label>

            <label class="select-field">
              <span>Estado</span>
              <select v-model="filtroEstado">
                <option value="todas">Todas</option>
                <option value="pendientes">Pendientes</option>
                <option value="completadas">Completadas</option>
              </select>
            </label>
          </div>

          <div class="tareas-workspace" :class="{ 'solo-lista': !esAdmin || !modoCrear }">
            <div v-if="esAdmin && modoCrear" class="creator-card">
              <div class="creator-header">
                <div>
                  <p class="panel-kicker">CREA Y ASIGNA</p>
                  <h3>Nueva tarea</h3>
                  <span>Define el trabajo y asígnalo a alguien del equipo.</span>
                </div>
              </div>

              <div class="creator-grid">
                <label class="field">
                  <span>Título</span>
                  <input v-model="formulario.titulo" type="text" placeholder="Ej: Revisar cajas del día" />
                </label>

                <label class="field field-wide">
                  <span>Descripción</span>
                  <textarea
                    v-model="formulario.descripcion"
                    rows="3"
                    placeholder="Escribe un detalle claro y breve..."
                  />
                </label>

                <label class="field">
                  <span>Prioridad</span>
                  <select v-model="formulario.prioridad">
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                  </select>
                </label>

                <label class="field">
                  <span>Asignar a</span>
                  <select v-model="formulario.asignadaAId">
                    <option v-for="usuario in usuariosActivos" :key="usuario.id" :value="usuario.id">
                      {{ usuario.nombre }} · {{ etiquetaRol(usuario.rol) }}
                    </option>
                  </select>
                </label>
              </div>

              <div class="creator-actions">
                <button class="ghost-pill" @click="resetFormulario">Limpiar</button>
                <button class="primary-pill" @click="guardarTarea">Crear tarea</button>
              </div>

              <button
                type="button"
                class="primary-pill abrir-asignacion-orden"
                :style="{ '--app-shell-header-color': apariencia.appShellHeaderColor }"
                @click="mostrarModalOrdenes = true"
              >
                Asignar orden como tarea
              </button>
            </div>

            <div class="task-list-panel">
              <div class="task-list-head">
                <div>
                  <p class="panel-kicker">{{ esAdmin ? 'SEGUIMIENTO DEL EQUIPO' : 'TU TRABAJO' }}</p>
                  <h3>{{ esAdmin ? 'Tareas del equipo' : 'Tareas asignadas' }}</h3>
                </div>
                <span class="task-count-pill">{{ tareasCargando ? 'Cargando tareas…' : `${tareasMostradas.length} de ${tareasFiltradas.length}` }}</span>
              </div>

              <div v-if="tareasCargando" class="tareas-loading" role="status" aria-live="polite">
                <ion-spinner name="crescent" />
                <span>Cargando tareas…</span>
              </div>
              <div v-else-if="errorTareas && tareasVisibles.length === 0" class="tareas-loading tareas-error" role="alert">
                <span>{{ errorTareas }}</span>
                <button type="button" class="cargar-mas-tareas" @click="recargarTareas">Reintentar</button>
              </div>
              <div v-else class="task-list">
                <article
                  v-if="tareasTotal > 0 && tareasPendientes.length === 0"
                  class="celebracion-tareas"
                  role="status"
                  aria-live="polite"
                >
                  <span class="celebracion-destello" aria-hidden="true">✦</span>
                  <span class="celebracion-pulgar" aria-hidden="true">👍</span>
                  <h3>Buen trabajo, lo lograste</h3>
                  <p class="celebracion-mensaje">No quedan más tareas pendientes.</p>
                </article>

                <article v-if="tareasFiltradas.length === 0" class="empty-state">
                  <span class="empty-emoji">🌿</span>
                  <h3>No hay tareas</h3>
                </article>

                <article
                  v-for="tarea in tareasMostradas"
                  :key="tarea.id"
                  class="task-card"
                  :class="[
                    { done: tarea.completada },
                    `prioridad-${tarea.prioridad}`
                  ]"
                >
                  <div class="task-emoji" aria-hidden="true">{{ tarea.emoji }}</div>

                  <div class="task-content">
                    <div class="task-topline">
                      <div>
                        <div class="task-title-row">
                          <h3>{{ tituloVisibleTarea(tarea.titulo, tarea.descripcion || '') }}</h3>
                          <span class="priority-badge" :class="tarea.prioridad">
                            {{ etiquetaPrioridad(tarea.prioridad) }}
                          </span>
                          <span class="task-completion" :class="{ completada: tarea.completada }">
                            {{ tarea.completada ? 'Completada' : 'Pendiente' }}
                          </span>
                        </div>
                        <p class="task-desc">
                          {{ limpiarDescripcionTarea(tarea.descripcion || '') || 'Sin descripción, pero con buenas vibras.' }}
                        </p>
                      </div>
                    </div>

                    <div class="task-meta">
                      <span v-if="esAdmin">👤 {{ tarea.asignadaANombre }}</span>
                      <span v-if="esAdmin">🧑‍💻 Creador: {{ tarea.creadaPorNombre }}</span>
                      <span>🕒 {{ formatearFecha(tarea.creadaEn) }}</span>
                    </div>

                  </div>

                  <div class="task-actions">
                    <button
                      class="status-btn"
                      :class="{ active: tarea.completada }"
                      :style="{ '--app-shell-header-color': apariencia.appShellHeaderColor }"
                      @click="alternar(tarea.id)"
                    >
                      {{ tarea.completada ? '↩️ Reabrir' : '✅ Completar' }}
                    </button>
                    <button
                      v-if="tieneOrdenVinculadaTarea(tarea.descripcion || '')"
                      type="button"
                      class="order-link-btn"
                      @click="abrirModalOrdenTarea(tarea.descripcion || '')"
                    >
                      📋 Ir a la orden
                    </button>
                    <button v-if="esAdmin" class="edit-btn" @click="abrirEditorTarea(tarea)">Editar</button>
                    <button v-if="esAdmin" class="delete-btn" @click="confirmarEliminar(tarea.id)">
                      🗑️ Eliminar
                    </button>
                  </div>
                </article>
                <button v-if="tareasMostradas.length < tareasFiltradas.length" type="button" class="cargar-mas-tareas" @click="mostrarMasTareas">
                  Cargar 30 más
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <ion-modal
      class="asignar-orden-modal"
      :is-open="mostrarModalOrdenes"
      :backdrop-dismiss="!guardandoOrdenes"
      @didDismiss="cerrarModalOrdenes"
    >
      <div class="ordenes-modal-contenido force-light">
        <header class="ordenes-modal-header">
          <div>
            <p class="panel-kicker">📋 Órdenes activas</p>
            <h2>Asignar orden como tarea</h2>
            <span>{{ totalOrdenesActivas }} órdenes disponibles</span>
          </div>
          <button
            type="button"
            class="ordenes-modal-cerrar"
            aria-label="Cerrar"
            :disabled="guardandoOrdenes"
            @click="cerrarModalOrdenes"
          >×</button>
        </header>

        <div class="ordenes-modal-asignacion">
          <label class="field ordenes-asignar-select">
            <span>Asignar estas tareas a</span>
            <select v-model="asignarOrdenesAId">
              <option v-for="usuario in usuariosActivos" :key="usuario.id" :value="usuario.id">
                {{ usuario.nombre }} · {{ etiquetaRol(usuario.rol) }}
              </option>
            </select>
          </label>
        </div>

        <div v-if="ordenesTareaVista.length === 0" class="ordenes-vacio">
          No hay órdenes activas para convertir en tarea.
        </div>

        <div v-else class="ordenes-check-grid">
          <label
            v-for="orden in ordenesTareaVista"
            :key="orden.id"
            class="orden-check-item"
            :class="{ bloqueada: ordenYaAsignada(orden.numero) }"
          >
            <input
              type="checkbox"
              :checked="ordenesMarcadasIds.includes(orden.id)"
              :disabled="ordenYaAsignada(orden.numero)"
              @change="alternarOrdenMarcada(orden.id)"
            />
            <span>{{ orden.numero }}</span>
          </label>
        </div>

        <div class="ordenes-acciones">
          <button type="button" class="ghost-pill" :disabled="guardandoOrdenes" @click="marcarTodasOrdenesVisibles">
            Marcar visibles
          </button>
          <button type="button" class="ghost-pill" :disabled="guardandoOrdenes" @click="limpiarOrdenesMarcadas">
            Limpiar selección
          </button>
          <button
            type="button"
            class="primary-pill"
            :style="{ '--app-shell-header-color': apariencia.appShellHeaderColor }"
            :disabled="!ordenesMarcadasIds.length || guardandoOrdenes"
            @click="crearTareasDesdeOrdenes"
          >
            {{ guardandoOrdenes ? 'Creando...' : `Crear ${ordenesMarcadasIds.length} tareas` }}
          </button>
        </div>
      </div>
    </ion-modal>
    <ion-modal
      class="editar-tarea-modal"
      :is-open="mostrarModalEditarTarea"
      :backdrop-dismiss="!guardandoEdicionTarea"
      @didDismiss="cerrarEditorTarea"
    >
      <form class="editar-tarea-contenido force-light" @submit.prevent="guardarEdicionTarea">
        <header class="editar-tarea-header">
          <div>
            <p class="panel-kicker">ADMINISTRAR TAREAS</p>
            <h2>Editar tarea</h2>
          </div>
          <button type="button" class="ordenes-modal-cerrar" :disabled="guardandoEdicionTarea" aria-label="Cerrar" @click="cerrarEditorTarea">×</button>
        </header>
        <label class="field">
          <span>Título</span>
          <input v-model="formularioEdicionTarea.titulo" maxlength="180" required />
        </label>
        <label class="field">
          <span>Descripción</span>
          <textarea v-model="formularioEdicionTarea.descripcion" rows="5" maxlength="4000" placeholder="Agrega detalles para completar la tarea" />
        </label>
        <label class="field">
          <span>Asignar a</span>
          <select v-model="formularioEdicionTarea.asignadaAId" required>
            <option v-for="usuario in usuariosActivos" :key="usuario.id" :value="usuario.id">{{ usuario.nombre }} · {{ etiquetaRol(usuario.rol) }}</option>
          </select>
        </label>
        <div class="editar-tarea-acciones">
          <button type="button" class="ghost-pill" :disabled="guardandoEdicionTarea" @click="cerrarEditorTarea">Cancelar</button>
          <button type="submit" class="primary-pill" :disabled="guardandoEdicionTarea || !formularioEdicionTarea.titulo.trim() || !formularioEdicionTarea.asignadaAId">
            {{ guardandoEdicionTarea ? 'Guardando…' : 'Guardar cambios' }}
          </button>
        </div>
      </form>
    </ion-modal>
    <OrdenesPageDetalle
      v-if="ordenDetalleId"
      :key="ordenDetalleId"
      :solo-detalle-id="ordenDetalleId"
      @cerrado="cerrarModalOrdenTarea"
    />
  </AppShell>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { IonModal, IonSpinner, toastController } from '@ionic/vue'
import { useRoute } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import TareasCompletadasAviso from '@/components/TareasCompletadasAviso.vue'
import { useTareas, type PrioridadTarea, type TareaAsignada } from '@/composables/useTareas'
import { useOrdenes } from '@/composables/useOrdenes'
import { useApariencia } from '@/composables/useApariencia'

const route = useRoute()
const { apariencia } = useApariencia()
const OrdenesPageDetalle = defineAsyncComponent(() => import('@/views/OrdenesPage.vue'))

const {
  usuarioActual,
  esAdmin,
  esDesarrollador,
  tareasVisibles,
  tareasPendientes,
  tareasCompletadas,
  tareasTotal,
  usuariosActivos,
  cargando,
  error: errorTareas,
  cargarTareas,
  crearTarea,
  alternarCompletada,
  actualizarTarea,
  eliminarTarea,
  limpiarCompletadas,
  etiquetaPrioridad
} = useTareas()

const { ordenes, error: errorOrdenes, cargarOrdenes } = useOrdenes()

const modoCrear = ref(true)
const filtroUsuario = ref('todos')
const filtroEstado = ref<'todas' | 'pendientes' | 'completadas'>('todas')
const guardando = ref(false)
const guardandoOrdenes = ref(false)
const mostrarModalOrdenes = ref(false)
const asignarOrdenesAId = ref('')
const ordenesMarcadasIds = ref<string[]>([])
const ordenDetalleId = ref<string | null>(null)
const mostrarModalEditarTarea = ref(false)
const guardandoEdicionTarea = ref(false)
const tareaEnEdicion = ref<TareaAsignada | null>(null)
const formularioEdicionTarea = ref({ titulo: '', descripcion: '', asignadaAId: '' })
const tareasCargando = computed(() => cargando.value && tareasVisibles.value.length === 0)
const LIMITE_TAREAS_INICIAL = 30
const limiteTareas = ref(LIMITE_TAREAS_INICIAL)

const mostrarToast = async (mensaje: string, color: 'success' | 'danger' = 'danger') => {
  const toast = await toastController.create({
    message: mensaje,
    duration: 2500,
    color,
    position: 'top'
  })
  await toast.present()
}

const formulario = ref({
  titulo: '',
  descripcion: '',
  prioridad: 'media' as PrioridadTarea,
  asignadaAId: ''
})

watch(
  usuariosActivos,
  (usuarios) => {
    if (!formulario.value.asignadaAId && usuarios.length > 0) {
      formulario.value.asignadaAId = usuarios[0].id
    }

    if (!asignarOrdenesAId.value && usuarios.length > 0) {
      asignarOrdenesAId.value = usuarios[0].id
    }
  },
  { immediate: true }
)

onMounted(() => {
  cargarOrdenes().catch(() => {})
})

const tareasFiltradas = computed(() => {
  let lista = tareasVisibles.value

  if (esAdmin.value) {
    if (filtroUsuario.value === 'mias') {
      lista = lista.filter((tarea) => tarea.asignadaAId === usuarioActual.value?.id)
    } else if (filtroUsuario.value !== 'todos') {
      lista = lista.filter((tarea) => tarea.asignadaAId === filtroUsuario.value)
    }

    if (filtroEstado.value === 'pendientes') {
      lista = lista.filter((tarea) => !tarea.completada)
    } else if (filtroEstado.value === 'completadas') {
      lista = lista.filter((tarea) => tarea.completada)
    }
  }

  return lista
})

const tareasMostradas = computed(() => tareasFiltradas.value.slice(0, limiteTareas.value))
const mostrarMasTareas = () => {
  limiteTareas.value += LIMITE_TAREAS_INICIAL
}
const recargarTareas = () => cargarTareas().catch(() => {})

watch([filtroUsuario, filtroEstado], () => {
  limiteTareas.value = LIMITE_TAREAS_INICIAL
})

const progresoTareas = computed(() =>
  tareasTotal.value
    ? Math.round((tareasCompletadas.value.length / tareasTotal.value) * 100)
    : 0
)

const resetFormulario = () => {
  formulario.value = {
    titulo: '',
    descripcion: '',
    prioridad: 'media',
    asignadaAId: usuariosActivos.value[0]?.id ?? ''
  }
}

const ORDEN_TAREA_MARCADOR = '[ORDEN:'

const extraerNumeroOrdenDesdeTarea = (descripcion: string) => {
  const inicio = descripcion.indexOf(ORDEN_TAREA_MARCADOR)
  if (inicio < 0) return null

  const segmento = descripcion.slice(inicio)
  const match = segmento.match(/\[ORDEN:([^\]]+)\]/)
  return match?.[1]?.trim() || null
}

const extraerIdOrdenDesdeTarea = (descripcion: string) =>
  descripcion.match(/\[ORDEN_ID:([^\]]+)\]/)?.[1]?.trim() || null

const tieneOrdenVinculadaTarea = (descripcion: string) =>
  Boolean(extraerIdOrdenDesdeTarea(descripcion) || extraerNumeroOrdenDesdeTarea(descripcion))

const tituloVisibleTarea = (titulo: string, descripcion: string) =>
  tieneOrdenVinculadaTarea(descripcion) ? titulo.replace(/^Tarea de\s+/i, '') : titulo

const limpiarDescripcionTarea = (descripcion: string) =>
  descripcion
    .replace(/\s*\[ORDEN_ID:[^\]]+\]/g, '')
    .replace(/\s*\[ORDEN:#?\d+\]/g, '')
    .trim()

const abrirModalOrdenTarea = async (descripcion: string) => {
  let ordenId = extraerIdOrdenDesdeTarea(descripcion)
  const numeroOrden = extraerNumeroOrdenDesdeTarea(descripcion)
  if (!ordenId && numeroOrden) {
    const secuenciaTexto = numeroOrden.replace(/\D/g, '')
    if (secuenciaTexto) {
      const secuencia = Number(secuenciaTexto)
      let orden = ordenes.value.find((item) => item.secuencia === secuencia)
      if (!orden) {
        await cargarOrdenes()
        orden = ordenes.value.find((item) => item.secuencia === secuencia)
      }
      ordenId = orden?.id ?? null
    }
  }

  if (!ordenId) {
    await mostrarToast(errorOrdenes.value || 'No se encontró la orden relacionada con esta tarea.')
    return
  }

  ordenDetalleId.value = ordenId
}

const cerrarModalOrdenTarea = () => {
  ordenDetalleId.value = null
}

const ordenesActivas = computed(() => {
  return [...ordenes.value]
    .filter((orden) => ['pendiente', 'en_proceso', 'listo'].includes(orden.estado))
    .sort((a, b) => b.secuencia - a.secuencia)
})

const ordenesTareaVista = computed(() => ordenesActivas.value.slice(0, 40))
const totalOrdenesActivas = computed(() => ordenesActivas.value.length)

const ordenesYaAsignadasSet = computed(() => {
  const set = new Set<string>()

  for (const tarea of tareasVisibles.value) {
    if (tarea.asignadaAId !== asignarOrdenesAId.value) continue
    const numero = extraerNumeroOrdenDesdeTarea(tarea.descripcion || '')
    if (numero) set.add(numero)
  }

  return set
})

const ordenYaAsignada = (numeroOrden: string) => ordenesYaAsignadasSet.value.has(numeroOrden)

const alternarOrdenMarcada = (ordenId: string) => {
  const indice = ordenesMarcadasIds.value.indexOf(ordenId)
  if (indice >= 0) {
    ordenesMarcadasIds.value.splice(indice, 1)
    return
  }
  ordenesMarcadasIds.value.push(ordenId)
}

const limpiarOrdenesMarcadas = () => {
  ordenesMarcadasIds.value = []
}

const cerrarModalOrdenes = () => {
  if (guardandoOrdenes.value) return
  mostrarModalOrdenes.value = false
}

const marcarTodasOrdenesVisibles = () => {
  const visiblesNoAsignadas = ordenesTareaVista.value
    .filter((orden) => !ordenYaAsignada(orden.numero))
    .map((orden) => orden.id)
  ordenesMarcadasIds.value = visiblesNoAsignadas
}

const crearTareasDesdeOrdenes = async () => {
  if (!esAdmin.value) return

  const asignadaAId = asignarOrdenesAId.value
  if (!asignadaAId) {
    await mostrarToast('Selecciona primero un usuario para asignar las tareas.')
    return
  }

  const ordenesSeleccionadas = ordenesTareaVista.value.filter((orden) =>
    ordenesMarcadasIds.value.includes(orden.id)
  )

  if (ordenesSeleccionadas.length === 0) {
    await mostrarToast('No hay órdenes seleccionadas para crear tareas.')
    return
  }

  guardandoOrdenes.value = true
  let creadas = 0
  let omitidas = 0

  try {
    for (const orden of ordenesSeleccionadas) {
      if (ordenYaAsignada(orden.numero)) {
        omitidas += 1
        continue
      }

      await crearTarea({
        emoji: '📋',
        titulo: `Orden ${orden.numero}`,
        descripcion: `Atender orden ${orden.numero}. [ORDEN:${orden.numero}]`,
        prioridad: 'media',
        asignadaAId
      })
      creadas += 1
    }

    const mensaje = omitidas > 0
      ? `Tareas creadas: ${creadas}. Omitidas por duplicado: ${omitidas}.`
      : `Se crearon ${creadas} tareas desde órdenes.`
    await mostrarToast(mensaje, 'success')
    limpiarOrdenesMarcadas()
    mostrarModalOrdenes.value = false
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudieron crear tareas desde órdenes.')
  } finally {
    guardandoOrdenes.value = false
  }
}

const guardarTarea = async () => {
  guardando.value = true
  try {
    await crearTarea({
      emoji: '📋',
      titulo: formulario.value.titulo,
      descripcion: formulario.value.descripcion,
      prioridad: formulario.value.prioridad,
      asignadaAId: formulario.value.asignadaAId
    })
    resetFormulario()
    modoCrear.value = true
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudo crear la tarea.')
  } finally {
    guardando.value = false
  }
}

const abrirEditorTarea = (tarea: TareaAsignada) => {
  tareaEnEdicion.value = tarea
  formularioEdicionTarea.value = {
    titulo: tarea.titulo,
    descripcion: limpiarDescripcionTarea(tarea.descripcion || ''),
    asignadaAId: tarea.asignadaAId
  }
  mostrarModalEditarTarea.value = true
}

const cerrarEditorTarea = () => {
  if (guardandoEdicionTarea.value) return
  mostrarModalEditarTarea.value = false
  tareaEnEdicion.value = null
}

const guardarEdicionTarea = async () => {
  const tarea = tareaEnEdicion.value
  if (!tarea || !formularioEdicionTarea.value.titulo.trim() || !formularioEdicionTarea.value.asignadaAId) return

  guardandoEdicionTarea.value = true
  try {
    const marcadoresOrden = tarea.descripcion.match(/\[ORDEN(?:_ID)?:[^\]]+\]/g) ?? []
    const descripcionVisible = formularioEdicionTarea.value.descripcion
      .replace(/\s*\[ORDEN(?:_ID)?:[^\]]+\]/g, '')
      .trim()
    const descripcion = [...new Set([descripcionVisible, ...marcadoresOrden].filter(Boolean))].join('\n\n')
    await actualizarTarea(tarea.id, {
      titulo: formularioEdicionTarea.value.titulo,
      descripcion,
      asignadaAId: formularioEdicionTarea.value.asignadaAId
    })
    await mostrarToast('Tarea actualizada correctamente.', 'success')
    mostrarModalEditarTarea.value = false
    tareaEnEdicion.value = null
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudo actualizar la tarea.')
  } finally {
    guardandoEdicionTarea.value = false
  }
}

const alternar = async (id: string) => {
  try {
    await alternarCompletada(id)
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudo actualizar la tarea.')
  }
}

const confirmarEliminar = async (id: string) => {
  const ok = window.confirm('¿Deseas eliminar esta tarea?')
  if (!ok) return

  try {
    await eliminarTarea(id)
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudo eliminar la tarea.')
  }
}

const confirmarLimpiarCompletadas = async () => {
  const ok = window.confirm('¿Deseas eliminar todas las tareas completadas?')
  if (!ok) return

  try {
    await limpiarCompletadas()
  } catch (error) {
    await mostrarToast(error instanceof Error ? error.message : 'No se pudieron limpiar las tareas.')
  }
}

const formatearFecha = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return 'Fecha reciente'
  }
}

const etiquetaRol = (rol: string) => {
  const mapa: Record<string, string> = {
    administrador: 'Admin',
    recepcionista: 'Recepción',
    cajero: 'Caja'
  }

  return mapa[rol] ?? rol
}

watch(asignarOrdenesAId, () => {
  limpiarOrdenesMarcadas()
})
</script>

<style scoped>
.tareas-page {
  display: grid;
  gap: 18px;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
}

.hero-card,
.panel-main,
.side-card,
.creator-card,
.task-list-panel,
.task-card,
.stat-card,
.empty-state {
  border-radius: 22px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  background: #ffffff;
  box-shadow: 0 12px 28px rgba(10, 31, 56, 0.06);
}

.hero-card {
  padding: 18px 20px;
  background: linear-gradient(135deg, #0a1f38 0%, #123a66 55%, #1f5b8f 100%);
  color: #f5f9fc;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: flex-end;
}

.hero-copy {
  display: grid;
  gap: 10px;
  max-width: 520px;
}

.hero-eyebrow,
.panel-kicker {
  margin: 0;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 900;
}

.hero-card h1,
.panel-main h2,
.side-card h3,
.empty-state h3 {
  margin: 0;
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-tag {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(8px);
  font-weight: 700;
  font-size: 0.82rem;
}

.hero-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.ghost-pill,
.primary-pill,
.soft-btn,
.status-btn,
.order-link-btn,
.edit-btn,
.delete-btn {
  border: none;
  border-radius: 14px;
  padding: 11px 16px;
  font-weight: 800;
  cursor: pointer;
}

.ghost-pill,
.soft-btn {
  background: #f5f9fc;
  color: #123a66;
  border: 1px solid rgba(18, 58, 102, 0.12);
}

.primary-pill {
  background: linear-gradient(135deg, #f59e0b, #f97316);
  color: #ffffff;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.stat-card {
  padding: 12px 14px;
  display: grid;
  gap: 4px;
}

.stat-card span {
  font-size: 0.8rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6d829c;
}

.stat-card strong {
  font-size: 1.35rem;
  color: #0a1f38;
}

.stat-card.amarillo {
  background: linear-gradient(180deg, #fff8e6, #ffffff);
}

.stat-card.verde {
  background: linear-gradient(180deg, #e9fbf0, #ffffff);
}

.stat-card.azul {
  background: linear-gradient(180deg, #eaf4ff, #ffffff);
}

.stat-card.morado {
  background: linear-gradient(180deg, #f4edff, #ffffff);
}

.layout-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: start;
}

.panel-main,
.side-card,
.creator-card {
  padding: 14px;
}

.panel-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}

.panel-head p {
  margin: 8px 0 0;
  color: #6d829c;
}

.panel-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.creator-grid,
.creator-actions,
.task-meta,
.task-actions,
.assign-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.filters-row {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 10px;
  border: 1px solid rgba(18, 58, 102, 0.12);
  border-radius: 14px;
  background: linear-gradient(180deg, #f9fcff, #f2f7fb);
}

.select-field,
.field,
.assign-select {
  display: grid;
  gap: 8px;
}

.select-field,
.field {
  flex: 1;
  min-width: 220px;
}

.select-field span,
.field span,
.assign-select span {
  font-size: 0.78rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #6d829c;
  letter-spacing: 0.05em;
}

select,
input,
textarea {
  width: 100%;
  border: 1px solid rgba(10, 31, 56, 0.12);
  border-radius: 14px;
  background: #fbfdfe;
  color: #0a1f38;
  padding: 12px 14px;
  font: inherit;
  outline: none;
}

textarea {
  resize: vertical;
}

.creator-card {
  margin-top: 16px;
  background: linear-gradient(180deg, #ffffff, #f8fbfd);
  border-color: rgba(18, 58, 102, 0.14);
  box-shadow: 0 10px 24px rgba(10, 31, 56, 0.06);
}

.tareas-workspace {
  margin-top: 16px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

.tareas-workspace.solo-lista {
  grid-template-columns: 1fr;
}

.tareas-workspace .creator-card {
  margin-top: 0;
  position: sticky;
  top: 12px;
}

.task-list-panel {
  padding: 14px;
  background: linear-gradient(180deg, #ffffff, #f8fbfd);
}

.task-list-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.task-list-head h3 {
  margin: 0;
  color: #0a1f38;
}

.creator-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
  color: #0a1f38;
}

.field-wide {
  min-width: 100%;
}

.creator-actions {
  justify-content: flex-end;
  margin-top: 10px;
}

.abrir-asignacion-orden {
  margin-top: 12px;
  background: var(--app-shell-header-color, #081a30);
  color: var(--app-shell-header-text-color, #ffffff);
}

.abrir-asignacion-orden:hover:not(:disabled),
.ordenes-acciones .primary-pill:hover:not(:disabled) {
  background: color-mix(in srgb, var(--app-shell-header-color, #081a30) 82%, #000000);
}

.ordenes-acciones .primary-pill {
  background: var(--app-shell-header-color, #081a30);
  color: var(--app-shell-header-text-color, #ffffff);
}

.asignar-orden-modal {
  --width: min(760px, calc(100vw - 28px));
  --height: fit-content;
  --min-height: 0;
  --border-radius: 24px;
}

.asignar-orden-modal::part(content) {
  height: fit-content;
  min-height: 0;
  max-height: 90vh;
  border: 1px solid rgba(18, 58, 102, 0.12);
  border-radius: 24px;
  background: #ffffff;
}

.ordenes-modal-contenido {
  display: grid;
  max-height: 90vh;
  gap: 18px;
  overflow: auto;
  padding: 24px;
  background: linear-gradient(180deg, #ffffff, #f7fafd);
}

.ordenes-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.ordenes-modal-header .panel-kicker {
  margin: 0 0 5px;
  color: #a76508;
}

.ordenes-modal-header h2 {
  margin: 0;
  color: #123a66;
  font-size: 1.35rem;
  font-weight: 900;
}

.ordenes-modal-header span {
  display: block;
  margin-top: 5px;
  color: #6d829c;
  font-size: 0.88rem;
}

.ordenes-modal-cerrar {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  place-items: center;
  border: 1px solid rgba(18, 58, 102, 0.12);
  border-radius: 12px;
  background: #ffffff;
  color: #526a82;
  font-size: 1.5rem;
  cursor: pointer;
}

.ordenes-modal-asignacion {
  padding: 14px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 16px;
  background: #ffffff;
}

.ordenes-asignar-select {
  min-width: 0;
}

.ordenes-vacio {
  border-radius: 14px;
  border: 1px dashed rgba(109, 130, 156, 0.5);
  background: #ffffff;
  color: #6d829c;
  padding: 12px;
  text-align: center;
}

.ordenes-check-grid {
  max-height: min(42vh, 360px);
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding-right: 2px;
}

.orden-check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 12px;
  background: #ffffff;
  padding: 9px 10px;
  font-weight: 700;
  color: #123a66;
}

.orden-check-item.bloqueada {
  opacity: 0.55;
}

.orden-check-item input {
  width: 16px;
  height: 16px;
  padding: 0;
}

.ordenes-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  padding-top: 14px;
  border-top: 1px solid rgba(18, 58, 102, 0.1);
}

.ordenes-acciones button:disabled,
.ordenes-modal-cerrar:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.task-list {
  display: grid;
  gap: 12px;
}

.task-card {
  padding: 12px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 10px;
  align-items: start;
}

.task-card.done {
  background: linear-gradient(180deg, #f3fff7, #ffffff);
}

.task-emoji {
  width: 44px;
  height: 44px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(18, 58, 102, 0.08), rgba(245, 158, 11, 0.10));
  display: grid;
  place-items: center;
  font-size: 1.35rem;
}

.task-content {
  display: grid;
  gap: 12px;
}

.task-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.task-title-row h3 {
  font-size: 0.96rem;
  color: #0a1f38;
}

.task-desc {
  margin: 6px 0 0;
  color: #4a627e;
  line-height: 1.5;
  font-size: 0.88rem;
}

.priority-badge {
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 800;
}

.priority-badge.baja {
  background: rgba(34, 197, 94, 0.12);
  color: #0f7a3a;
}

.priority-badge.media {
  background: rgba(245, 158, 11, 0.14);
  color: #a45b00;
}

.priority-badge.alta {
  background: rgba(239, 68, 68, 0.12);
  color: #b91c1c;
}

.task-meta {
  color: #6d829c;
  font-size: 0.8rem;
}

.assign-row {
  align-items: end;
}

.assign-select {
  min-width: 240px;
}

.task-actions {
  align-items: center;
  justify-content: flex-end;
}

.status-btn {
  background: linear-gradient(
    135deg,
    var(--app-shell-header-color, #081a30),
    color-mix(in srgb, var(--app-shell-header-color, #081a30) 82%, #000000)
  );
  color: var(--app-shell-header-text-color, #ffffff);
}

.status-btn.active {
  background: linear-gradient(135deg, #0f7a3a, #16a34a);
}

.delete-btn {
  background: rgba(220, 38, 38, 0.12);
  color: #b91c1c;
}

.empty-state {
  padding: 34px 20px;
  text-align: center;
  display: grid;
  gap: 8px;
  color: #6d829c;
}

.empty-emoji {
  font-size: 2.2rem;
}

.panel-side {
  display: grid;
  gap: 14px;
  color:#0a1f38
}

.mini-list {
  list-style: none;
  padding: 0;
  margin: 14px 0 0;
  display: grid;
  gap: 10px;
}

.mini-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f5f9fc;
}

.mini-list span {
  color: #6d829c;
}

.fade-scale-enter-active,
.fade-scale-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-scale-enter-from,
.fade-scale-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

@media (max-width: 1100px) {
  .stats-grid {
    grid-template-columns: 1fr 1fr;
  }

  .tareas-workspace {
    grid-template-columns: 1fr;
  }

  .tareas-workspace .creator-card {
    position: static;
  }
}

@media (max-width: 860px) {
  .hero-card {
    flex-direction: column;
    align-items: stretch;
  }

  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .task-card {
    grid-template-columns: 1fr;
  }

  .task-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .tareas-workspace {
    grid-template-columns: 1fr;
  }

  .filters-row {
    grid-template-columns: 1fr;
  }

  .task-actions,
  .hero-actions {
    justify-content: flex-start;
  }

  .panel-head {
    flex-direction: column;
  }

  .ordenes-check-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .stat-card {
    padding: 10px 12px;
    gap: 2px;
  }

  .ordenes-modal-contenido {
    gap: 14px;
    padding: 18px 14px;
  }

  .ordenes-modal-header h2 {
    font-size: 1.12rem;
  }

  .ordenes-acciones {
    justify-content: stretch;
  }

  .ordenes-acciones button {
    flex: 1 1 100%;
  }

  .stat-card span {
    font-size: 0.68rem;
  }

  .stat-card strong {
    font-size: 1.05rem;
  }

  .task-card {
    grid-template-columns: 1fr;
    padding: 10px;
    gap: 8px;
  }

  .task-emoji {
    width: 38px;
    height: 38px;
    border-radius: 14px;
    font-size: 1.15rem;
  }

  .task-content {
    gap: 8px;
  }

  .task-title-row {
    gap: 6px;
  }

  .task-title-row h3 {
    font-size: 0.84rem;
  }

  .priority-badge {
    padding: 4px 8px;
    font-size: 0.62rem;
  }

  .task-desc {
    margin-top: 4px;
    font-size: 0.76rem;
    line-height: 1.35;
  }

  .task-meta {
    font-size: 0.66rem;
  }

  .task-actions {
    width: 100%;
    justify-content: stretch;
    gap: 6px;
    flex-wrap: wrap;
  }

  .task-actions .status-btn,
  .task-actions .order-link-btn,
  .task-actions .delete-btn {
    width: 100%;
  }

  .assign-select {
    min-width: 0;
    width: 100%;
  }

  .empty-state {
    grid-column: 1 / -1;
  }
}

.tareas-page {
  max-width: 1380px;
  gap: 20px;
}

.stats-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.stat-card {
  --stat-color: #1d5ca8;
  position: relative;
  overflow: hidden;
  display: flex;
  min-height: 88px;
  align-items: center;
  gap: 12px;
  padding: 13px 15px;
  border: 1px solid rgba(10, 31, 56, 0.09);
  border-top: 3px solid var(--stat-color);
  border-radius: 15px;
  background: #ffffff;
  box-shadow: 0 5px 14px rgba(10, 31, 56, 0.045);
}

.stat-card.amarillo {
  --stat-color: #d89520;
  background: #ffffff;
}

.stat-card.verde {
  --stat-color: #25845d;
  background: #ffffff;
}

.stat-card.azul {
  --stat-color: #3479b9;
  background: #ffffff;
}

.stat-card.morado {
  --stat-color: #7957b4;
  background: #ffffff;
}

.stat-card .stat-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  place-items: center;
  border-radius: 12px;
  background: color-mix(in srgb, var(--stat-color) 11%, #ffffff);
  color: var(--stat-color);
  font-size: 1.2rem;
  font-weight: 900;
}

.stat-card.amarillo .stat-icon {
  background: #fff4dc;
  color: #a96b07;
}

.stat-card.verde .stat-icon {
  background: #e5f5ec;
  color: #217a54;
}

.stat-card.azul .stat-icon {
  background: #e8f1fb;
  color: #2c69a3;
}

.stat-card.morado .stat-icon {
  background: #f0eafb;
  color: #714da9;
}

.stat-card .stat-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.stat-card .stat-copy > span:first-child {
  color: #718197;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.stat-card .stat-copy strong {
  color: #173858;
  font-size: 1.48rem;
  line-height: 1;
}

.stat-card .progreso-riel {
  display: block;
  width: min(120px, 100%);
  height: 5px;
  overflow: hidden;
  margin-top: 4px;
  border-radius: 999px;
  background: rgba(113, 70, 181, 0.14);
}

.stat-card .progreso-riel span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #7650bc, #a67be4);
  transition: width 220ms ease;
}

.panel-main {
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}

.panel-head {
  align-items: center;
  padding: 0 2px;
}

.panel-head .panel-kicker,
.task-list-head .panel-kicker,
.creator-header .panel-kicker {
  margin: 0 0 5px;
  color: #8192a6;
  font-size: 0.67rem;
  letter-spacing: 0.13em;
}

.panel-head h2 {
  color: #123a66;
  font-size: 1.35rem;
  font-weight: 900;
  letter-spacing: -0.02em;
}

.soft-btn {
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 0.8rem;
}

.filters-row {
  padding: 13px;
  border-color: rgba(18, 58, 102, 0.08);
  border-radius: 16px;
  background: #f5f8fb;
}

.filters-row select {
  min-height: 42px;
  border-radius: 11px;
  background: #ffffff;
}

.creator-card {
  padding: 20px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 20px;
  background:
    radial-gradient(circle at 100% 0%, rgba(79, 179, 224, 0.09), transparent 35%),
    linear-gradient(180deg, #ffffff, #f7fafd);
  box-shadow: 0 10px 26px rgba(10, 31, 56, 0.07);
}

.creator-header {
  margin-bottom: 16px;
}

.creator-header h3 {
  margin: 0;
  color: #123a66;
  font-size: 1.12rem;
  font-weight: 900;
}

.creator-header span {
  display: block;
  margin-top: 4px;
  color: #76889d;
  font-size: 0.78rem;
}

.creator-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.creator-card .field {
  min-width: 0;
}

.creator-card .field-wide {
  grid-column: 1 / -1;
}

.creator-card input,
.creator-card textarea,
.creator-card select,
.assign-select select {
  border-radius: 11px;
  background: #ffffff;
}

.creator-card textarea {
  min-height: 88px;
}

.creator-actions {
  margin-top: 16px;
}

.creator-actions button,
.abrir-asignacion-orden {
  min-height: 42px;
  border-radius: 12px;
}

.abrir-asignacion-orden {
  width: 100%;
  margin-top: 14px;
  background: var(--app-shell-header-color, #081a30);
}

.tareas-workspace {
  grid-template-columns: minmax(360px, 0.92fr) minmax(0, 1.28fr);
  gap: 18px;
}

.tareas-workspace .creator-card {
  position: static;
}

.task-list-panel {
  min-width: 0;
  padding: 20px;
  border: 1px solid rgba(18, 58, 102, 0.09);
  border-radius: 20px;
  background: #f7f9fc;
  box-shadow: none;
}

.task-list-head {
  margin-bottom: 16px;
}

.task-list-head h3 {
  color: #123a66;
  font-size: 1.2rem;
  font-weight: 900;
}

.task-count-pill {
  flex-shrink: 0;
  padding: 7px 11px;
  border: 1px solid rgba(18, 58, 102, 0.09);
  border-radius: 999px;
  background: #ffffff;
  color: #567089;
  font-size: 0.72rem;
  font-weight: 800;
}

.task-list {
  gap: 11px;
}

.task-card {
  position: relative;
  overflow: hidden;
  padding: 15px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-left: 4px solid #9eb0bf;
  border-radius: 17px;
  background: #ffffff;
  box-shadow: 0 5px 14px rgba(10, 31, 56, 0.045);
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}

.task-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 22px rgba(10, 31, 56, 0.09);
}

.task-card.prioridad-alta {
  border-left-color: #e25c58;
}

.task-card.prioridad-media {
  border-left-color: #e6a434;
}

.task-card.prioridad-baja {
  border-left-color: #42a477;
}

.task-card.done {
  border-left-color: #42a477;
  background: linear-gradient(110deg, #f1fbf5, #ffffff 42%);
}

.task-emoji {
  width: 46px;
  height: 46px;
  border: 1px solid rgba(18, 58, 102, 0.07);
  border-radius: 15px;
  background: #f0f5f9;
}

.task-content {
  min-width: 0;
  gap: 10px;
}

.task-title-row {
  gap: 7px;
}

.task-title-row h3 {
  margin: 0 3px 0 0;
  color: #173858;
  font-size: 0.98rem;
  font-weight: 850;
}

.priority-badge,
.task-completion {
  padding: 5px 9px;
  border-radius: 999px;
  font-size: 0.67rem;
  font-weight: 850;
}

.task-completion {
  background: #fff3d6;
  color: #95620d;
}

.task-completion.completada {
  background: #dcf5e6;
  color: #168052;
}

.task-desc {
  margin-top: 7px;
  color: #687d92;
  font-size: 0.84rem;
  white-space: pre-line;
}

.task-meta {
  gap: 7px;
}

.task-meta span {
  padding: 5px 8px;
  border-radius: 8px;
  background: #f4f7fa;
  color: #71849a;
  font-size: 0.71rem;
}

.assign-row {
  margin-top: 2px;
}

.assign-select {
  min-width: 0;
  width: min(100%, 290px);
}

.assign-select span {
  font-size: 0.65rem;
}

.assign-select select {
  padding: 9px 11px;
  border-radius: 10px;
  font-size: 0.8rem;
}

.task-actions {
  align-items: stretch;
  flex-direction: column;
  justify-content: center;
  min-width: 130px;
}

.task-actions button {
  min-height: 38px;
  padding: 9px 12px;
  border-radius: 11px;
  font-size: 0.75rem;
}

.status-btn {
  background: var(--app-shell-header-color, #081a30);
  color: var(--app-shell-header-text-color, #ffffff);
  box-shadow: 0 4px 10px color-mix(in srgb, var(--app-shell-header-color, #081a30) 20%, transparent);
}

.status-btn:hover:not(.active) {
  background: color-mix(in srgb, var(--app-shell-header-color, #081a30) 82%, #000000);
}

.status-btn.active {
  background: #168052;
}

.delete-btn {
  background: #fff0ef;
}

.order-link-btn {
  border: 1px solid #d5e5f3;
  background: #edf5fc;
  color: #24577f;
}

.empty-state {
  border: 1px dashed rgba(18, 58, 102, 0.18);
  border-radius: 18px;
  background: #ffffff;
}

@media (max-width: 1100px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tareas-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 860px) {
  .tareas-workspace {
    grid-template-columns: minmax(0, 1fr);
  }

  .task-card {
    grid-template-columns: 46px minmax(0, 1fr);
  }

  .task-actions {
    grid-column: 2;
    flex-direction: row;
    justify-content: flex-start;
  }
}

@media (max-width: 560px) {
  .tareas-page {
    gap: 14px;
  }

  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .stat-card {
    min-height: 72px;
    gap: 8px;
    padding: 9px;
    border-radius: 13px;
  }

  .stat-card .stat-icon {
    width: 31px;
    height: 31px;
    flex-basis: 31px;
    border-radius: 10px;
    font-size: 0.92rem;
  }

  .stat-card .stat-copy > span:first-child {
    font-size: 0.56rem;
  }

  .stat-card .stat-copy strong {
    font-size: 1.15rem;
  }

  .panel-head h2 {
    font-size: 1.18rem;
  }

  .task-list-panel,
  .creator-card {
    padding: 14px;
    border-radius: 17px;
  }

  .task-list-head {
    align-items: flex-start;
  }

  .task-list-head h3 {
    font-size: 1.03rem;
  }

  .task-count-pill {
    padding: 6px 8px;
    font-size: 0.64rem;
  }

  .task-card {
    grid-template-columns: 36px minmax(0, 1fr);
    padding: 12px;
    border-radius: 14px;
  }

  .task-emoji {
    width: 36px;
    height: 36px;
    border-radius: 12px;
    font-size: 1.05rem;
  }

  .task-actions {
    grid-column: 1 / -1;
  }

  .task-actions .status-btn,
  .task-actions .order-link-btn,
  .task-actions .delete-btn {
    width: auto;
    flex: 1;
  }

  .task-meta span {
    font-size: 0.64rem;
  }
}

.task-list-panel {
  border: 1px solid rgba(18, 58, 102, 0.09);
  border-radius: 20px;
  box-shadow: 0 8px 22px rgba(10, 31, 56, 0.055);
}

.task-list-head {
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(18, 58, 102, 0.08);
}

.task-card {
  border-radius: 17px;
  box-shadow: 0 5px 14px rgba(10, 31, 56, 0.045);
}

.task-title-row h3 {
  line-height: 1.35;
}

.task-actions button {
  min-height: 40px;
  transition: transform 150ms ease, box-shadow 150ms ease, background 150ms ease;
}

.task-actions button:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 5px 12px rgba(10, 31, 56, 0.12);
}

.task-actions button:focus-visible,
.panel-actions button:focus-visible,
.creator-actions button:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--app-shell-header-color, #123a66) 34%, #ffffff);
  outline-offset: 2px;
}

.celebracion-tareas {
  position: relative;
  display: grid;
  grid-column: 1 / -1;
  justify-items: center;
  gap: 7px;
  overflow: hidden;
  padding: 26px 18px;
  border: 1px solid rgba(22, 128, 82, 0.18);
  border-radius: 20px;
  background:
    radial-gradient(circle at 50% 0%, rgba(250, 204, 21, 0.17), transparent 46%),
    linear-gradient(145deg, #f1fff6, #ffffff 68%);
  box-shadow: 0 10px 24px rgba(22, 128, 82, 0.09);
  text-align: center;
  animation: celebrar-tareas-entrada 600ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.celebracion-destello {
  position: absolute;
  top: 17px;
  right: calc(50% - 68px);
  color: #eab308;
  font-size: 1.8rem;
  animation: celebrar-tareas-destello 1.8s ease-in-out infinite;
}

.celebracion-pulgar {
  display: grid;
  width: 104px;
  height: 104px;
  place-items: center;
  border: 1px solid rgba(22, 128, 82, 0.12);
  border-radius: 32px;
  background: linear-gradient(145deg, #ffffff, #e6f8ed);
  box-shadow: 0 10px 25px rgba(22, 128, 82, 0.15);
  font-size: 4.7rem;
  line-height: 1;
  animation: celebrar-tareas-pulgar 1.4s ease-in-out infinite;
}

.celebracion-mensaje {
  margin: 0;
}

.celebracion-tareas h3 {
  margin: 0;
  color: #123a66;
  font-size: 1.45rem;
  font-weight: 900;
}

.celebracion-mensaje {
  color: #587168;
  font-size: 0.9rem;
}

@keyframes celebrar-tareas-entrada {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes celebrar-tareas-pulgar {
  0%,
  100% {
    transform: translateY(0) rotate(-5deg) scale(1);
  }
  50% {
    transform: translateY(-8px) rotate(5deg) scale(1.07);
  }
}

@keyframes celebrar-tareas-destello {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.8) rotate(-12deg);
  }
  50% {
    opacity: 1;
    transform: scale(1.15) rotate(12deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .celebracion-tareas,
  .celebracion-pulgar,
  .celebracion-destello {
    animation: none;
  }
}

.tareas-loading {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  color: #58718a;
  font-weight: 700;
}

.tareas-loading ion-spinner {
  width: 34px;
  height: 34px;
  color: var(--app-shell-header-color, #123a66);
}

.tareas-error {
  color: #9f2d2d;
}

.cargar-mas-tareas {
  justify-self: center;
  padding: 10px 18px;
  border: 1px solid rgba(18, 58, 102, 0.18);
  border-radius: 999px;
  background: #f1f7fc;
  color: #123a66;
  font-weight: 800;
  cursor: pointer;
}

.edit-btn {
  background: #edf5fc;
  color: #24577f;
  border: 1px solid #d5e5f3;
}

.editar-tarea-modal {
  --width: min(560px, calc(100vw - 28px));
  --height: fit-content;
  --min-height: 0;
  --border-radius: 22px;
}

.editar-tarea-modal::part(content) {
  max-height: min(90vh, 760px);
  overflow-y: auto;
}

.editar-tarea-contenido {
  display: grid;
  gap: 16px;
  padding: 24px;
  color: #0a1f38;
  background: #fff;
}

.editar-tarea-header,
.editar-tarea-acciones {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.editar-tarea-header h2 {
  margin: 5px 0 0;
}

.editar-tarea-acciones {
  justify-content: flex-end;
  flex-wrap: wrap;
}

.editar-tarea-acciones button:disabled {
  opacity: 0.55;
  cursor: wait;
}

</style>
