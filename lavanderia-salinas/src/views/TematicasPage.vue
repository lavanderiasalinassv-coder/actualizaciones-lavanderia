<template>
  <AppShell>
    <main class="tematicas-page">
      <header class="tematicas-header">
        <button class="volver-btn" type="button" aria-label="Volver a configuración" @click="volver">
          <ion-icon :icon="arrowBackOutline" />
        </button>
        <div>
          <span class="eyebrow">Personalización</span>
          <h1>Control de temáticas</h1>
          <p>Los cambios se comparten con la app móvil. Escritorio usa sus propios efectos visuales.</p>
        </div>
      </header>

      <div v-if="!puedeEditar" class="sin-permiso">
        No tienes permisos para controlar las temáticas.
      </div>

      <template v-else>
        <p v-if="errorCarga" class="mensaje error" role="alert">
          {{ errorCarga }}
          <button type="button" :disabled="cargando || guardando" @click="cargarTematicas">
            Reintentar
          </button>
        </p>

        <section class="tematicas-grid" aria-label="Temáticas disponibles">
          <article
            v-for="tema in temas"
            :key="tema.nombre"
            class="tema-card"
            :class="[tema.nombre, { activa: estaActiva(tema.nombre) }]"
          >
            <div class="tema-banner">
              <span class="tema-icono" aria-hidden="true">{{ tema.icono }}</span>
              <span class="estado-tema" :class="{ activo: estaActiva(tema.nombre) }">
                {{ estaActiva(tema.nombre) ? 'Activa ahora' : 'Inactiva ahora' }}
              </span>
            </div>

            <div class="tema-contenido">
              <h2>{{ tema.titulo }}</h2>
              <label class="campo-tema">
                <span>Control</span>
                <select
                  :value="configuraciones[tema.nombre].modo"
                  :disabled="guardando || cargando"
                  @change="cambiarModo(tema.nombre, $event)"
                >
                  <option value="automatico">Automático por fecha</option>
                  <option v-if="configuraciones[tema.nombre].modo === 'activada'" value="activada" disabled>
                    Activada manualmente
                  </option>
                  <option value="desactivada">Desactivada</option>
                </select>
              </label>

              <p v-if="tema.nombre === 'santa'" class="ayuda-control">
                Semana Santa se activa automáticamente desde Domingo de Ramos hasta Domingo de Resurrección.
              </p>
              <div v-else class="fechas-tema">
                <label class="campo-tema">
                  <span>Desde</span>
                  <input
                    type="date"
                    :value="configuraciones[tema.nombre].inicio"
                    :disabled="guardando || cargando || configuraciones[tema.nombre].modo !== 'automatico'"
                    @change="cambiarFecha(tema.nombre, 'inicio', $event)"
                  />
                </label>
                <label class="campo-tema">
                  <span>Hasta</span>
                  <input
                    type="date"
                    :value="configuraciones[tema.nombre].fin"
                    :disabled="guardando || cargando || configuraciones[tema.nombre].modo !== 'automatico'"
                    @change="cambiarFecha(tema.nombre, 'fin', $event)"
                  />
                </label>
              </div>

              <button
                class="btn-activar-tema"
                :class="{ desactivar: estaActiva(tema.nombre) && configuraciones[tema.nombre].modo === 'activada' }"
                type="button"
                :disabled="guardando || cargando"
                @click="alternarActivacionManual(tema.nombre)"
              >
                {{ guardando ? 'Guardando...' : estaActiva(tema.nombre) && configuraciones[tema.nombre].modo === 'activada' ? 'Desactivar ahora' : 'Activar ahora' }}
              </button>
              <button
                class="restablecer-tema"
                type="button"
                :disabled="guardando || cargando"
                @click="restablecerTema(tema.nombre)"
              >
                {{ tema.nombre === 'santa' ? 'Restablecer configuración' : 'Restablecer fechas' }}
              </button>
            </div>
          </article>
        </section>

        <footer class="acciones-tematicas">
          <span v-if="guardado" class="mensaje exito" role="status">Cambios guardados.</span>
          <span v-if="errorGuardado" class="mensaje error" role="alert">{{ errorGuardado }}</span>
          <button class="btn-restablecer-todo" type="button" :disabled="guardando || cargando" @click="restablecerTodas">
            Restablecer todas
          </button>
        </footer>
      </template>
    </main>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { IonIcon, onIonViewWillEnter } from '@ionic/vue'
import { arrowBackOutline } from 'ionicons/icons'
import { useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useSesion } from '@/composables/useSesion'
import {
  type ConfiguracionesTematicas,
  type ModoTematica,
  useTematicas,
} from '@/composables/useTematicas'

const router = useRouter()
const { esAdministrador, usuarioActual } = useSesion()
const puedeEditar = computed(() => {
  const nombre = usuarioActual.value?.nombre?.toLowerCase() || ''
  const rol = usuarioActual.value?.rol?.toLowerCase() || ''
  return esAdministrador.value || nombre === 'desarrollador' || rol === 'developer' || rol === 'desarrollador'
})
const {
  configuraciones,
  tematicaActiva,
  errorCarga,
  actualizarConfiguracion,
  restaurarConfiguracionLocal,
  restablecerConfiguracion,
  restablecerTodas: restablecerTodasTematicas,
  cargarTematicasServidor,
  guardarConfiguracionRemota,
} = useTematicas()

const guardado = ref(false)
const errorGuardado = ref('')
const guardando = ref(false)
const cargando = ref(false)

const temas: Array<{ nombre: keyof ConfiguracionesTematicas; titulo: string; icono: string }> = [
  { nombre: 'halloween', titulo: 'Halloween', icono: '🎃' },
  { nombre: 'navidad', titulo: 'Navidad', icono: '🎄' },
  { nombre: 'independencia', titulo: 'Día de Independencia', icono: '🇸🇻' },
  { nombre: 'santa', titulo: 'Semana Santa', icono: '✝️' },
  { nombre: 'cruz', titulo: 'Día de la Cruz', icono: '🌺' },
  { nombre: 'madre', titulo: 'Día de la Madre', icono: '💐' },
  { nombre: 'padre', titulo: 'Día del Padre', icono: '👔' },
  { nombre: 'agosto', titulo: 'Fiestas Agostinas', icono: '🎉' },
  { nombre: 'farolitos', titulo: 'Día de los Farolitos', icono: '🏮' },
  { nombre: 'chico', titulo: 'Día del Niño', icono: '🧸' },
  { nombre: 'difuntos', titulo: 'Día de los Difuntos', icono: '🕯️' },
]

const volver = () => void router.replace('/tabs/configuracion')
const estaActiva = (nombre: keyof ConfiguracionesTematicas) => tematicaActiva.value === nombre

const copiarConfiguraciones = (): ConfiguracionesTematicas => Object.fromEntries(
  temas.map(({ nombre }) => [nombre, { ...configuraciones[nombre] }]),
) as ConfiguracionesTematicas

const cargarTematicas = async () => {
  cargando.value = true
  await cargarTematicasServidor(true)
  cargando.value = false
}

onIonViewWillEnter(cargarTematicas)

const marcarGuardado = () => {
  guardado.value = true
  window.setTimeout(() => { guardado.value = false }, 2200)
}

const guardarCambios = async (anterior: ConfiguracionesTematicas) => {
  errorGuardado.value = ''
  guardando.value = true
  try {
    await guardarConfiguracionRemota()
    marcarGuardado()
  } catch (error) {
    restaurarConfiguracionLocal(anterior)
    errorGuardado.value = error instanceof Error ? error.message : 'No se pudieron guardar los cambios.'
  } finally {
    guardando.value = false
  }
}

const cambiarModo = async (nombre: keyof ConfiguracionesTematicas, event: Event) => {
  const modo = (event.target as HTMLSelectElement).value as ModoTematica
  if (modo === 'activada') return
  const anterior = copiarConfiguraciones()
  actualizarConfiguracion(nombre, { modo })
  await guardarCambios(anterior)
}

const cambiarFecha = async (
  nombre: keyof ConfiguracionesTematicas,
  campo: 'inicio' | 'fin',
  event: Event,
) => {
  const valor = (event.target as HTMLInputElement).value
  if (!valor) return
  const anterior = copiarConfiguraciones()
  actualizarConfiguracion(nombre, { [campo]: valor })
  await guardarCambios(anterior)
}

const alternarActivacionManual = async (nombre: keyof ConfiguracionesTematicas) => {
  const anterior = copiarConfiguraciones()
  if (estaActiva(nombre) && configuraciones[nombre].modo === 'activada') {
    actualizarConfiguracion(nombre, { modo: 'desactivada' })
  } else {
    for (const tema of temas) {
      if (tema.nombre !== nombre && configuraciones[tema.nombre].modo === 'activada') {
        actualizarConfiguracion(tema.nombre, { modo: 'desactivada' })
      }
    }
    actualizarConfiguracion(nombre, { modo: 'activada' })
  }
  await guardarCambios(anterior)
}

const restablecerTema = async (nombre: keyof ConfiguracionesTematicas) => {
  const anterior = copiarConfiguraciones()
  restablecerConfiguracion(nombre)
  await guardarCambios(anterior)
}

const restablecerTodas = async () => {
  const anterior = copiarConfiguraciones()
  restablecerTodasTematicas()
  await guardarCambios(anterior)
}
</script>

<style scoped>
.tematicas-page { display: flex; flex-direction: column; gap: 18px; padding: 8px 4px 20px; color: #0a1f38; }
.tematicas-header { display: flex; align-items: flex-start; gap: 14px; }
.volver-btn { display: grid; width: 40px; height: 40px; flex: 0 0 auto; place-items: center; border: 1px solid rgba(10,31,56,.12); border-radius: 12px; background: #fff; color: #123a66; font-size: 20px; cursor: pointer; }
.eyebrow { color: #16817e; font-size: .72rem; font-weight: 850; letter-spacing: .09em; text-transform: uppercase; }
.tematicas-header h1 { margin: 3px 0 5px; font-size: clamp(1.45rem, 3vw, 2rem); }
.tematicas-header p { margin: 0; color: #647d94; font-size: .88rem; }
.tematicas-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 15px; }
.tema-card { overflow: hidden; border: 1px solid rgba(10,31,56,.09); border-radius: 18px; background: #fff; box-shadow: 0 10px 24px rgba(10,31,56,.06); }
.tema-banner { display: flex; min-height: 82px; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 18px; background: linear-gradient(135deg, #fff4de, #f6c873); }
.tema-card.halloween .tema-banner { background: linear-gradient(135deg, #34213f, #a05228); }
.tema-card.navidad .tema-banner { background: linear-gradient(135deg, #eaf8ff, #91c9ac); }
.tema-card.independencia .tema-banner { background: linear-gradient(135deg, #e9f4ff, #8bb9df); }
.tema-card.santa .tema-banner { background: linear-gradient(135deg, #fff9e9, #d5bd85); }
.tema-card.cruz .tema-banner, .tema-card.madre .tema-banner { background: linear-gradient(135deg, #fff0f5, #e7a5bc); }
.tema-card.padre .tema-banner { background: linear-gradient(135deg, #edf5ff, #98b3db); }
.tema-card.agosto .tema-banner, .tema-card.farolitos .tema-banner { background: linear-gradient(135deg, #fff3da, #f0b968); }
.tema-card.chico .tema-banner { background: linear-gradient(135deg, #eefaff, #9fd1e1); }
.tema-card.difuntos .tema-banner { background: linear-gradient(135deg, #f5efff, #bba8d7); }
.tema-icono { font-size: 48px; filter: drop-shadow(0 5px 7px rgba(10,31,56,.18)); }
.estado-tema { border: 1px solid rgba(255,255,255,.55); border-radius: 999px; padding: 7px 10px; background: rgba(255,255,255,.88); color: #66788b; font-size: .7rem; font-weight: 850; white-space: nowrap; }
.estado-tema.activo { background: #08766f; color: #fff; }
.tema-contenido { display: grid; gap: 11px; padding: 16px; }
.tema-contenido h2 { margin: 0; font-size: 1rem; }
.campo-tema { display: grid; gap: 5px; color: #4a627e; font-size: .76rem; font-weight: 800; }
.campo-tema select, .campo-tema input { width: 100%; min-height: 39px; border: 1px solid rgba(10,31,56,.14); border-radius: 9px; padding: 7px 9px; background: #fff; color: #123a66; font: inherit; }
.campo-tema :disabled { background: #edf2f5; opacity: .7; }
.fechas-tema { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ayuda-control { margin: 0; color: #71869b; font-size: .76rem; line-height: 1.45; }
.btn-activar-tema { justify-self: start; min-height: 38px; border: 0; border-radius: 9px; padding: 8px 12px; background: #08766f; color: #fff; font-weight: 800; cursor: pointer; }
.btn-activar-tema.desactivar { background: #a34141; }
.restablecer-tema, .btn-restablecer-todo { justify-self: start; min-height: 36px; border: 1px solid rgba(18,58,102,.14); border-radius: 9px; padding: 7px 11px; background: #f8fbfd; color: #41627f; font-weight: 750; cursor: pointer; }
button:disabled { cursor: wait; opacity: .62; }
.acciones-tematicas { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding-top: 12px; border-top: 1px solid rgba(10,31,56,.1); }
.mensaje { font-size: .82rem; font-weight: 750; }
.mensaje.exito { color: #08776f; }
.mensaje.error { color: #b74444; }
.mensaje button { margin-left: 8px; border: 0; background: transparent; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
.sin-permiso { border: 1px solid #eed4d4; border-radius: 14px; padding: 18px; background: #fff7f7; color: #9a4545; }
@media (max-width: 1050px) { .tematicas-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 680px) {
  .tematicas-grid { grid-template-columns: 1fr; }
  .fechas-tema { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .acciones-tematicas { align-items: stretch; flex-direction: column; }
  .btn-restablecer-todo { width: 100%; }
}
</style>
