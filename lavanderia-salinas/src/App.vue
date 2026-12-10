<template>
  <ion-app :style="estilosAppConPanel">
    <ion-router-outlet />
    <div v-if="rutaProtegida && mostrarAvisoTareas" class="aviso-tareas-overlay">
      <aside
        class="aviso-tareas-asignadas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="aviso-tareas-titulo"
        aria-describedby="aviso-tareas-descripcion"
      >
        <button class="aviso-tareas-cerrar" type="button" aria-label="Cerrar aviso" @click="cerrarAvisoTareas">×</button>
        <span class="aviso-tareas-icono" aria-hidden="true">📋</span>
        <div class="aviso-tareas-mensaje">
          <strong id="aviso-tareas-titulo">Tienes tareas asignadas</strong>
          <span id="aviso-tareas-descripcion">Revísalas para continuar con tu trabajo.</span>
        </div>
        <label class="aviso-tareas-no-volver">
          <input
            type="checkbox"
            :checked="noMostrarAvisoTareas"
            @change="guardarPreferenciaAvisoTareas(($event.target as HTMLInputElement).checked)"
          />
          <span>No volver a mostrar</span>
        </label>
        <button class="aviso-tareas-ir" type="button" @click="irATareasAsignadas">Ir a ver</button>
      </aside>
    </div>
    <SaliAssistant v-if="rutaProtegida" />
    <WhatsappPanel
      v-if="rutaProtegida"
      :abierto="mostrarPanelWhatsapp"
      :url-inicial="urlWhatsappInicial"
      :solicitud-carga="solicitudCargaWhatsapp"
      :imagen-pendiente="imagenWhatsappPendiente"
      :pdf-pendiente="pdfWhatsappPendiente"
      :texto-adjunto="textoWhatsappPendiente"
      :solicitud-adjunto="solicitudAdjuntoWhatsapp"
      @adjunto-resuelto="limpiarAdjuntoWhatsapp"
      @cerrar="cerrarWhatsappConLimpieza"
      @modo-cambio="panelWhatsappLateral = $event"
      @lado-cambio="panelLado = $event"
    />
    <FacebookPannel
      v-if="rutaProtegida"
      :abierto="mostrarPanelFacebook"
      @cerrar="cerrarFacebook"
      @modo-cambio="panelFacebookLateral = $event"
      @lado-cambio="panelLado = $event"
    />
    <NavegadorPannel
      :abierto="mostrarPanelNavegador"
      :minimizado="panelNavegadorMinimizado"
      :oculto="!rutaProtegida"
      @cerrar="cerrarNavegador"
      @minimizar="minimizarNavegador"
      @modo-cambio="panelNavegadorLateral = $event"
      @lado-cambio="panelLado = $event"
    />

    <ion-modal
      :is-open="mostrarModalInactividad"
      class="modal-inactividad"
      :style="estiloAppShell"
      :backdrop-dismiss="false"
      @didDismiss="mantenerSesionActiva"
    >
      <div class="inactividad-contenido">
        <div class="inactividad-glow" aria-hidden="true"></div>

        <div class="inactividad-icono">
          <ion-icon :icon="timeOutline" />
        </div>

        <h2 class="inactividad-titulo">¿Sigues ahí?</h2>
        <p class="inactividad-subtitulo">
          Tu sesión en <strong>Lavandería Salinas</strong> está a punto de cerrarse por inactividad.
        </p>

        <div class="inactividad-contador-wrap">
          <svg class="inactividad-anillo" viewBox="0 0 120 120">
            <circle class="inactividad-anillo-fondo" cx="60" cy="60" r="52" />
            <circle
              class="inactividad-anillo-progreso"
              cx="60"
              cy="60"
              r="52"
              :style="{
                strokeDasharray: circunferencia,
                strokeDashoffset: circunferenciaOffset
              }"
            />
          </svg>
          <div class="inactividad-contador-numero">{{ tiempoFormateado }}</div>
        </div>

        <p class="inactividad-ayuda">
          Se cerrará tu sesión automáticamente al llegar a cero.
        </p>

        <div class="inactividad-botones">
          <button class="inactividad-btn-primario" @click="mantenerSesionActiva">
            <ion-icon :icon="checkmarkCircleOutline" />
            Seguir conectado
          </button>
          <button class="inactividad-btn-secundario" @click="cerrarSesionAhora">
            Cerrar sesión ahora
          </button>
        </div>
      </div>
    </ion-modal>
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet, IonModal, IonIcon } from '@ionic/vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { timeOutline, checkmarkCircleOutline } from 'ionicons/icons'
import { useSesion } from '@/composables/useSesion'
import SaliAssistant from '@/components/SaliAssistant.vue'
import WhatsappPanel from '@/components/WhatsappPanel.vue'
import FacebookPannel from '@/components/FacebookPannel.vue'
import NavegadorPannel from '@/components/NavegadorPannel.vue'
import { usePanelRedes } from '@/composables/usePanelRedes'
import { useApariencia } from '@/composables/useApariencia'
import { useTareas } from '@/composables/useTareas'

const route = useRoute()
const router = useRouter()
const { estiloAppShell } = useApariencia()
const RUTAS_SIN_CONTROL_INACTIVIDAD = new Set(['/', '/login', '/verificacion-2fa'])
const rutaProtegida = computed(() => !RUTAS_SIN_CONTROL_INACTIVIDAD.has(route.path))
const { cerrarSesion, validarSesion } = useSesion()
const {
  usuarioActual: usuarioTareas,
  esAdmin: esAdminTareas,
  tareas,
  cargando: cargandoTareas,
  error: errorTareas
} = useTareas()
const mostrarAvisoTareas = ref(false)
const noMostrarAvisoTareas = ref(false)
const tareasPendientesDelUsuario = computed(() => {
  const usuarioId = usuarioTareas.value?.id
  if (!usuarioId) return []
  return tareas.value.filter((tarea) => tarea.asignadaAId === usuarioId && !tarea.completada)
})
const usuarioEsAdministrador = computed(() => {
  const rol = usuarioTareas.value?.rol.trim().toLowerCase()
  const nombre = usuarioTareas.value?.nombre.trim().toLowerCase()
  return esAdminTareas.value || ['admin', 'administrador', 'developer', 'desarrollador'].includes(rol ?? '') ||
    nombre === 'desarrollador'
})
let usuarioIdAvisoTareas = ''
const clavePreferenciaAvisoTareas = (usuarioId: string) =>
  `lavanderia-electron:no-mostrar-aviso-tareas:${usuarioId}`

watch(
  [usuarioTareas, tareasPendientesDelUsuario, cargandoTareas, errorTareas, rutaProtegida],
  ([usuario, tareasPendientes, estaCargando, error, sesionProtegida]) => {
    const usuarioId = String(usuario?.id ?? '')
    if (!usuarioId) {
      if (usuarioIdAvisoTareas) sessionStorage.removeItem(`aviso-tareas-asignadas:${usuarioIdAvisoTareas}`)
      usuarioIdAvisoTareas = ''
      mostrarAvisoTareas.value = false
      noMostrarAvisoTareas.value = false
      return
    }

    usuarioIdAvisoTareas = usuarioId
    noMostrarAvisoTareas.value = localStorage.getItem(clavePreferenciaAvisoTareas(usuarioId)) === '1'
    if (!sesionProtegida || estaCargando || error) return
    if (noMostrarAvisoTareas.value) return

    const claveAviso = `aviso-tareas-asignadas:${usuarioId}`
    if (sessionStorage.getItem(claveAviso)) return

    sessionStorage.setItem(claveAviso, '1')
    if (!usuarioEsAdministrador.value && tareasPendientes.length > 0) {
      mostrarAvisoTareas.value = true
    }
  },
  { immediate: true }
)

const cerrarAvisoTareas = () => {
  mostrarAvisoTareas.value = false
}

const guardarPreferenciaAvisoTareas = (noMostrar: boolean) => {
  const usuarioId = String(usuarioTareas.value?.id ?? '')
  if (!usuarioId) return

  noMostrarAvisoTareas.value = noMostrar
  const clave = clavePreferenciaAvisoTareas(usuarioId)
  if (noMostrar) {
    localStorage.setItem(clave, '1')
    return
  }
  localStorage.removeItem(clave)
}

const irATareasAsignadas = () => {
  mostrarAvisoTareas.value = false
  void router.push({ path: '/tabs/principal', query: { verTareasPendientes: '1' } }).catch((error) => {
    console.error('No se pudo enfocar las tareas asignadas en Principal:', error)
  })
}
const {
  mostrarPanelWhatsapp,
  mostrarPanelFacebook,
  mostrarPanelNavegador,
  panelNavegadorMinimizado,
  urlWhatsappInicial,
  solicitudCargaWhatsapp,
  panelWhatsappLateral,
  panelFacebookLateral,
  panelNavegadorLateral,
  panelLado,
  panelLateralAbierto,
  ladoPanelActivo,
  cerrarWhatsapp,
  cerrarFacebook,
  abrirWhatsapp,
  minimizarNavegador,
  cerrarNavegador
} = usePanelRedes()

watch([
  mostrarPanelWhatsapp,
  mostrarPanelFacebook,
  mostrarPanelNavegador,
  panelNavegadorMinimizado,
  panelWhatsappLateral,
  panelFacebookLateral,
  panelNavegadorLateral,
  panelLado,
  rutaProtegida
], ([whatsappAbierto, facebookAbierto, navegadorAbierto, navegadorMinimizado, whatsappLateral, facebookLateral, navegadorLateral, lado, sesionProtegida]) => {
  const panelLateralActivo = Boolean(
    sesionProtegida && (
      (whatsappAbierto && whatsappLateral) ||
      (facebookAbierto && facebookLateral) ||
      (navegadorAbierto && !navegadorMinimizado && navegadorLateral)
    )
  )
  document.documentElement.classList.toggle('app-panel-lateral-activo', panelLateralActivo)
  document.documentElement.classList.toggle('app-panel-lateral-izquierda', panelLateralActivo && lado === 'izquierda')
}, { immediate: true })

const abrirWhatsappConMensaje = (evento: Event) => {
  const detalle = (evento as CustomEvent<{ phone?: string; message?: string; image?: string; pdf?: string; fileName?: string }>).detail
  const phone = String(detalle?.phone || '').replace(/\D/g, '')
  const message = String(detalle?.message || '')
  const image = typeof detalle?.image === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(detalle.image)
    ? detalle.image
    : ''
  imagenWhatsappPendiente.value = image
  const pdf = typeof detalle?.pdf === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(detalle.pdf) && detalle.pdf.length <= 30_000_000
    ? detalle.pdf
    : ''
  pdfWhatsappPendiente.value = pdf ? { data: pdf, name: String(detalle?.fileName || 'factura.pdf').replace(/[^a-zA-Z0-9._-]/g, '_') } : null
  textoWhatsappPendiente.value = image ? message : ''
  solicitudAdjuntoWhatsapp.value += 1
  const textoEnUrl = image ? '' : message
  const parametros = new URLSearchParams()
  if (phone) parametros.set('phone', phone)
  if (textoEnUrl) parametros.set('text', textoEnUrl)
  const query = parametros.toString()
  const url = `https://web.whatsapp.com/send${query ? `?${query}` : ''}`
  abrirWhatsapp(url)
}

const imagenWhatsappPendiente = ref('')
const pdfWhatsappPendiente = ref<{ data: string; name: string } | null>(null)
const textoWhatsappPendiente = ref('')
const solicitudAdjuntoWhatsapp = ref(0)

const limpiarAdjuntoWhatsapp = () => {
  imagenWhatsappPendiente.value = ''
  pdfWhatsappPendiente.value = null
  textoWhatsappPendiente.value = ''
}

const cerrarWhatsappConLimpieza = () => {
  cerrarWhatsapp()
  limpiarAdjuntoWhatsapp()
}

onMounted(() => window.addEventListener('whatsapp-compose', abrirWhatsappConMensaje))
onUnmounted(() => window.removeEventListener('whatsapp-compose', abrirWhatsappConMensaje))

// ---------- Control de inactividad ----------
// Tiempo total de inactividad antes de cerrar sesión: 2 minutos.
// De ese total, los primeros 110s (1:50) son "silenciosos" y los últimos
// 10s se muestran como cuenta regresiva en el modal.
const TIEMPO_SILENCIO_MS = 110 * 1000 // 1 minuto 50 segundos
const TIEMPO_AVISO_SEG = 10 // últimos 10 segundos, mostrados en el modal

const EVENTOS_ACTIVIDAD = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'] as const

const mostrarModalInactividad = ref(false)
const segundosRestantes = ref(TIEMPO_AVISO_SEG)
const modalPublicacionActualizacionAbierto = ref(false)

let timerAviso: ReturnType<typeof setTimeout> | null = null
let timerCuentaRegresiva: ReturnType<typeof setInterval> | null = null

// Estilos dinámicos para ajustar la app cuando hay paneles laterales abiertos
const estilosAppConPanel = computed(() => {
  return { ...estiloAppShell.value }
})

const tiempoFormateado = computed(() => {
  const minutos = Math.floor(segundosRestantes.value / 60)
  const segundos = segundosRestantes.value % 60
  return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`
})

const circunferencia = 2 * Math.PI * 52
const circunferenciaOffset = computed(() => {
  const progreso = segundosRestantes.value / TIEMPO_AVISO_SEG
  return circunferencia * (1 - progreso)
})

const detenerCuentaRegresiva = () => {
  if (timerCuentaRegresiva) {
    clearInterval(timerCuentaRegresiva)
    timerCuentaRegresiva = null
  }
}

const cerrarSesionAhora = () => {
  detenerCuentaRegresiva()
  mostrarModalInactividad.value = false
  cerrarSesion()
  router.replace('/login').catch(() => {})
}

const iniciarCuentaRegresiva = () => {
  segundosRestantes.value = TIEMPO_AVISO_SEG
  detenerCuentaRegresiva()
  timerCuentaRegresiva = setInterval(() => {
    segundosRestantes.value -= 1
    if (segundosRestantes.value <= 0) {
      cerrarSesionAhora()
    }
  }, 1000)
}

const mostrarAvisoInactividad = () => {
  if (modalPublicacionActualizacionAbierto.value) return
  console.log('[inactividad] 1:50 sin actividad -> mostrando modal de cuenta regresiva') // TEMP: quitar cuando confirmes que funciona
  if (!rutaProtegida.value) return
  mostrarModalInactividad.value = true
  iniciarCuentaRegresiva()
}

const reiniciarTimerAviso = () => {
  if (timerAviso) clearTimeout(timerAviso)
  if (!rutaProtegida.value || modalPublicacionActualizacionAbierto.value) return
  timerAviso = setTimeout(mostrarAvisoInactividad, TIEMPO_SILENCIO_MS)
}

const manejarModalPublicacionActualizacion = (evento: Event) => {
  const detalle = (evento as CustomEvent<{ abierto?: boolean }>).detail
  modalPublicacionActualizacionAbierto.value = Boolean(detalle?.abierto)
  if (modalPublicacionActualizacionAbierto.value) {
    if (timerAviso) clearTimeout(timerAviso)
    timerAviso = null
    detenerCuentaRegresiva()
    mostrarModalInactividad.value = false
    return
  }
  reiniciarTimerAviso()
}

// El usuario tocó, hizo clic o presionó una tecla: se mantiene la sesión.
const mantenerSesionActiva = () => {
  detenerCuentaRegresiva()
  mostrarModalInactividad.value = false
  reiniciarTimerAviso()
}

const manejarActividad = () => {
  if (modalPublicacionActualizacionAbierto.value) return
  if (mostrarModalInactividad.value) {
    // Cualquier actividad mientras el modal está abierto cuenta como "sigo aquí".
    mantenerSesionActiva()
  } else {
    reiniciarTimerAviso()
  }
}

const manejarRecuperacionApp = async () => {
  if (document.visibilityState !== 'visible' && !document.hasFocus()) return

  const tieneToken = !!localStorage.getItem('auth_token')
  if (!tieneToken) return

  const sesionValida = await validarSesion()

  if (!sesionValida && route.path !== '/login' && route.path !== '/verificacion-2fa') {
    await router.replace('/login').catch(() => {})
  }
}

const manejarVisibilityChange = () => {
  if (document.visibilityState === 'visible') {
    void manejarRecuperacionApp()
  }
}

const manejarPageshow = () => {
  void manejarRecuperacionApp()
}

const manejarFocus = () => {
  void manejarRecuperacionApp()
}

watch(rutaProtegida, (esProtegida) => {
  if (esProtegida) {
    reiniciarTimerAviso()
  } else {
    if (timerAviso) clearTimeout(timerAviso)
    detenerCuentaRegresiva()
    mostrarModalInactividad.value = false
    // Cerrar paneles cuando se va a una ruta no protegida (login)
    cerrarWhatsapp()
    cerrarFacebook()
  }
})

onMounted(() => {
  console.log('[inactividad] App.vue montado, control de inactividad activo. Ruta protegida:', rutaProtegida.value) // TEMP: quitar cuando confirmes que funciona
  EVENTOS_ACTIVIDAD.forEach((evento) => {
    window.addEventListener(evento, manejarActividad, { passive: true })
  })
  window.addEventListener('modal-publicacion-actualizacion', manejarModalPublicacionActualizacion)

  document.addEventListener('visibilitychange', manejarVisibilityChange)

  window.addEventListener('pageshow', manejarPageshow)

  window.addEventListener('focus', manejarFocus)

  reiniciarTimerAviso()
})

onUnmounted(() => {
  EVENTOS_ACTIVIDAD.forEach((evento) => {
    window.removeEventListener(evento, manejarActividad)
  })
  window.removeEventListener('modal-publicacion-actualizacion', manejarModalPublicacionActualizacion)
  document.removeEventListener('visibilitychange', manejarVisibilityChange)
  window.removeEventListener('pageshow', manejarPageshow)
  window.removeEventListener('focus', manejarFocus)
  if (timerAviso) clearTimeout(timerAviso)
  detenerCuentaRegresiva()
  document.documentElement.classList.remove('app-panel-lateral-activo', 'app-panel-lateral-izquierda')
})
</script>

<style scoped>
.aviso-tareas-overlay {
  position: fixed;
  inset: 0;
  z-index: 12000;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(8, 26, 48, 0.32);
  backdrop-filter: blur(7px);
  -webkit-backdrop-filter: blur(7px);
  animation: entrada-fondo-aviso-tareas 0.2s ease-out;
}

.aviso-tareas-asignadas {
  position: relative;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: min(390px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  box-sizing: border-box;
  overflow: auto;
  padding: 16px 42px 16px 16px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  border-radius: 16px;
  background: #ffffff;
  color: #173b5f;
  box-shadow: 0 16px 42px rgba(8, 26, 48, 0.24), 0 0 22px rgba(56, 189, 248, 0.2);
  animation: entrada-aviso-tareas 0.24s ease-out;
}

.aviso-tareas-icono {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #e0f2fe;
  font-size: 20px;
}

.aviso-tareas-mensaje {
  display: grid;
  gap: 3px;
  min-width: 0;
  font-size: 0.85rem;
}

.aviso-tareas-mensaje strong {
  color: #123a66;
  font-size: 0.94rem;
}

.aviso-tareas-mensaje span {
  color: #64748b;
  line-height: 1.35;
}

.aviso-tareas-ir {
  grid-column: 1 / -1;
  justify-self: center;
  width: 100%;
  min-height: 38px;
  padding: 0 13px;
  border: 0;
  border-radius: 10px;
  background: #123a66;
  color: #ffffff;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.aviso-tareas-no-volver {
  grid-column: 1 / -1;
  display: inline-flex;
  align-items: center;
  justify-self: center;
  gap: 8px;
  color: #64748b;
  font-size: 0.82rem;
  cursor: pointer;
}

.aviso-tareas-no-volver input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: #123a66;
}

.aviso-tareas-cerrar {
  position: absolute;
  top: 7px;
  right: 9px;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #64748b;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

@keyframes entrada-aviso-tareas {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes entrada-fondo-aviso-tareas {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (max-width: 560px) {
  .aviso-tareas-asignadas {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 9px;
    padding: 13px 36px 13px 12px;
  }

  .aviso-tareas-icono {
    width: 34px;
    height: 34px;
  }

  .aviso-tareas-mensaje {
    font-size: 0.78rem;
  }

  .aviso-tareas-mensaje strong {
    font-size: 0.86rem;
  }

  .aviso-tareas-ir {
    min-height: 36px;
    padding: 0 10px;
    font-size: 0.76rem;
  }
}

.modal-inactividad {
  --width: min(420px, calc(100vw - 24px));
  --height: auto;
  --border-radius: 24px;
  --backdrop-opacity: 0.55;
}

.inactividad-contenido {
  position: relative;
  overflow: hidden;
  background: var(--app-shell-header-color, #081a30);
  color: #eaf4fa;
  padding: 34px 28px 28px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}

.inactividad-glow {
  position: absolute;
  top: -70px;
  right: -60px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--app-shell-header-color, #081a30) 45%, transparent) 0%,
    transparent 70%
  );
  pointer-events: none;
}

.inactividad-icono {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: rgba(255, 255, 255, 0.9);
  font-size: 28px;
  margin-bottom: 4px;
}

.inactividad-titulo {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 900;
  color: #f5f9fc;
  letter-spacing: -0.01em;
}

.inactividad-subtitulo {
  margin: 0;
  color: rgba(255, 255, 255, 0.82);
  font-size: 0.92rem;
  line-height: 1.5;
  max-width: 300px;
}

.inactividad-subtitulo strong {
  color: #ffffff;
}

.inactividad-contador-wrap {
  position: relative;
  width: 132px;
  height: 132px;
  display: grid;
  place-items: center;
  margin: 14px 0 4px;
}

.inactividad-anillo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.inactividad-anillo-fondo {
  fill: none;
  stroke: rgba(255, 255, 255, 0.18);
  stroke-width: 8;
}

.inactividad-anillo-progreso {
  fill: none;
  stroke: color-mix(in srgb, var(--app-shell-header-color, #081a30) 20%, #ffffff);
  stroke-width: 8;
  stroke-linecap: round;
  transition: stroke-dashoffset 1s linear, stroke 0.3s ease;
}

.inactividad-contador-numero {
  position: relative;
  z-index: 1;
  font-size: 2rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  letter-spacing: -0.02em;
}

.inactividad-ayuda {
  margin: 0;
  color: rgba(255, 255, 255, 0.68);
  font-size: 0.8rem;
}

.inactividad-botones {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  margin-top: 12px;
}

.inactividad-btn-primario,
.inactividad-btn-secundario {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 13px 16px;
  border-radius: 14px;
  font-weight: 800;
  font-size: 0.92rem;
  cursor: pointer;
  border: none;
  transition: transform 0.15s ease, background 0.15s ease, opacity 0.15s ease;
}

.inactividad-btn-primario {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--app-shell-header-color, #081a30) 30%, #ffffff),
    color-mix(in srgb, var(--app-shell-header-color, #081a30) 48%, #ffffff)
  );
  color: #081a30;
  box-shadow: 0 10px 22px color-mix(in srgb, var(--app-shell-header-color, #081a30) 32%, transparent);
}

.inactividad-btn-primario:hover {
  transform: translateY(-1px);
}

.inactividad-btn-primario ion-icon {
  font-size: 18px;
}

.inactividad-btn-secundario {
  background: transparent;
  color: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.28);
}

.inactividad-btn-secundario:hover {
  background: rgba(255, 255, 255, 0.1);
}
</style>
