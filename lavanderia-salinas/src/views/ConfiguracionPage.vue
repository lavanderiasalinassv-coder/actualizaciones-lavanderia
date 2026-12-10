<template>
  <AppShell>
    <div class="configuracion-page">
      <header class="configuracion-header">
        <button
          v-if="esDesarrollador && puedePublicar"
          class="actualizacion-trigger"
          type="button"
          @click="abrirModalPublicacion"
        >
          Actualización
        </button>
      </header>

      <nav class="configuracion-menu" aria-label="Opciones de configuración">
        <button v-if="esAdministrador" class="configuracion-opcion tema-sali" @click="irA('/tabs/ticket')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono" aria-hidden="true">🧾</span>
          <span class="configuracion-opcion-texto"><strong>Diseño de tickets</strong><small>Personaliza tickets</small></span>
        </button>
        <button v-if="!['cajero', 'recepcionista', 'operador'].includes(rol)" class="configuracion-opcion tema-sali" @click="irA('/tabs/impresora')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono" aria-hidden="true">🖨️</span>
          <span class="configuracion-opcion-texto"><strong>Impresoras</strong><small>Conecta impresoras</small></span>
        </button>
        <button v-if="esAdministrador" class="configuracion-opcion tema-apariencia" @click="irA('/tabs/apariencia')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="colorPaletteOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>🎨 Apariencia</strong>
            <small>Colores y estilos</small>
          </span>
        </button>
        <button v-if="esAdministrador || esDesarrollador" class="configuracion-opcion tema-apariencia" @click="irA('/tabs/tematicas')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="sparklesOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>✨ Control de temáticas</strong>
            <small>Gestiona temas visuales</small>
          </span>
        </button>

        <button class="configuracion-opcion tema-guia" @click="irA('/tabs/guia')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="bookOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>📘 Guía de la aplicación</strong>
            <small>Ayuda y tutoriales</small>
          </span>
        </button>

       <button
          v-if="esDesarrollador"
          class="configuracion-opcion tema-sali"
          @click="irA('/tabs/api')"
        >
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="cloudOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>☁️ API del sistema </strong>
            <small>Conexiones del sistema</small>
          </span>
        </button>

        <!-- Base de datos (Protegido) -->
        <button
          v-if="esDesarrollador"
          class="configuracion-opcion tema-sali solo-desktop"
          @click="irA('/tabs/base-datos')"
        >
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="serverOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>🗄️ Base de datos</strong>
            <small>Gestiona datos</small>
          </span>
        </button>

        <button v-if="esAdministrador" class="configuracion-opcion tema-respaldo solo-desktop" @click="irA('/tabs/respaldo')">
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="cloudDownloadOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>📦 Respaldo</strong>
            <small>Copias de seguridad</small>
          </span>
        </button>

        <button
          v-if="esDesarrollador"
          class="configuracion-opcion tema-sali"
          @click="irA('/tabs/mantenimiento')"
        >
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="constructOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>🛠️ Mantenimiento </strong>
            <small>Herramientas técnicas</small>
          </span>
        </button>

        <button
          class="configuracion-opcion tema-sali"
          @click="irA('/tabs/ajustes-burbujita')"
        >
          <ion-icon :icon="chevronForwardOutline" class="configuracion-opcion-flecha" />
          <span class="configuracion-opcion-icono">
            <ion-icon :icon="sparklesOutline" />
          </span>
          <span class="configuracion-opcion-texto">
            <strong>🫧 Ajustes de Burbujita AI</strong>
            <small>Voz y respuestas</small>
          </span>
        </button>
      </nav>

      <div class="configuracion-watermark" aria-label="Powered by Bryan_Systems">
        Powered by <strong>Bryan_Systems</strong>
      </div>

      <ion-modal :is-open="modalPublicacionAbierto" class="modal-publicacion-pro" :backdrop-dismiss="!publicando" @didPresent="notificarModalPublicacion(true)" @didDismiss="cerrarModalPublicacion">
        <div class="publicacion-modal">
          <div class="publicacion-modal-header">
            <div class="publicacion-titulo-grupo">
              <div class="publicacion-icono" aria-hidden="true">🚀</div>
              <div>
              <p class="configuracion-eyebrow">Herramientas de desarrollador</p>
              <h3>Actualización</h3>
              </div>
            </div>
            <button class="publicacion-cerrar" type="button" aria-label="Cerrar" :disabled="publicando" @click="modalPublicacionAbierto = false">×</button>
          </div>
          <p v-if="estadoPublicacion === 'lista'" class="publicacion-descripcion">Versión local: <strong>{{ versionLocal }}</strong>. {{ versionYaPublicada ? 'Esta versión ya está publicada.' : 'La versión todavía no está publicada.' }}</p>
          <p v-else-if="mensajePublicacion && !publicando" class="publicacion-descripcion">{{ mensajePublicacion }}</p>
          <p v-else class="publicacion-descripcion">Comprueba la versión o inicia su compilación y publicación en GitHub.</p>

          <div v-if="publicando || estadoPublicacion === 'exito' || (estadoPublicacion === 'error' && consolaPublicacion.length > 0)" class="publicacion-progreso" role="status" aria-live="polite">
            <div class="publicacion-progreso-etiqueta"><span><i class="publicacion-punto-estado" />{{ textoProgreso }}</span><strong>{{ porcentajeProgreso }}%</strong></div>
            <div class="publicacion-barra"><span :style="{ width: `${porcentajeProgreso}%` }" /></div>
            <div class="publicacion-terminal">
              <div class="publicacion-terminal-cabecera"><span class="publicacion-terminal-luces"><i /><i /><i /></span><span>CONSOLA DE PUBLICACIÓN</span><span class="publicacion-terminal-en-vivo">{{ publicando ? 'EN VIVO' : 'FINALIZADO' }}</span></div>
              <div class="publicacion-console-layout">
                <div class="publicacion-consola" aria-label="Salida del proceso de publicación" aria-live="polite">
                  <p v-for="(linea, indice) in consolaPublicacion" :key="indice"><span class="publicacion-terminal-prompt">$</span>{{ linea }}</p>
                </div>
                <div class="publicacion-mascota" :class="{ 'publicacion-mascota-finalizada': !publicando }" aria-hidden="true">
                  <span class="publicacion-mascota-destello">✦</span>
                  <span class="publicacion-mascota-personaje">🧑‍🔧</span>
                  <span class="publicacion-mascota-sombra" />
                  <small>{{ publicando ? '¡Vamos!' : '¡Listo!' }}</small>
                </div>
              </div>
            </div>
          </div>
          <p v-if="estadoPublicacion === 'error'" class="publicacion-error">{{ mensajePublicacion }}</p>

          <div class="publicacion-acciones">
            <ion-button fill="outline" :disabled="publicando || comprobando" @click="comprobarVersion">
              {{ comprobando ? 'Comprobando…' : 'Comprobar versión' }}
            </ion-button>
            <ion-button :disabled="publicando || comprobando || versionYaPublicada || !versionLocal" color="primary" @click="publicarVersion">
              {{ publicando ? 'Publicando…' : 'Publicar' }}
            </ion-button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="modalAbierto" @didDismiss="cerrarModal">
        <div class="modal-clave-contenido">
          <div class="modal-header">
            <div class="modal-icono">
              <ion-icon :icon="lockClosedOutline" />
            </div>
            <h3>Acceso Protegido</h3>
            <p>Ingresa la contraseña para acceder a esta sección crítica.</p>
          </div>

          <form @submit.prevent="validarPassword">
            <div class="campo-password">
              <input
                v-model="passwordInput"
                type="password"
                placeholder="Ingresa la contraseña"
                ref="passwordRef"
                required
              />
            </div>

            <p v-if="errorPassword" class="mensaje-error">
              Contraseña incorrecta. Inténtalo de nuevo.
            </p>

            <div class="modal-acciones">
              <ion-button fill="clear" color="medium" type="button" @click="cerrarModal">
                Cancelar
              </ion-button>
              <ion-button type="submit" class="btn-confirmar">
                Ingresar
              </ion-button>
            </div>
          </form>
        </div>
      </ion-modal>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { IonButton, IonIcon, IonModal } from '@ionic/vue'
import { ref, nextTick, onMounted, onBeforeUnmount, computed } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useSesion } from '@/composables/useSesion'
import {
  chevronForwardOutline,
  cloudDownloadOutline,
  cloudOutline,
  colorPaletteOutline,
  constructOutline,
  lockClosedOutline,
  micOutline,
  bookOutline,
  serverOutline,
  sparklesOutline
} from 'ionicons/icons'
import { getApiBaseUrl } from '@/composables/useApiConfig'

const ADMIN_PASSWORD = '592647'

const router = useRouter()
const { esAdministrador, usuarioActual, rol } = useSesion()
type ElectronPublicacionAPI = {
  puedePublicarActualizacion?: () => Promise<boolean>
  comprobarVersionPublicacion?: () => Promise<{ available: boolean; reason?: string; version?: string; publicada?: boolean }>
  publicarActualizacion?: () => Promise<{ version: string }>
  onProgresoPublicacion?: (callback: (detalle: { texto: string; porcentaje: number }) => void) => () => void
}
const electronAPI = (window as Window & { electronAPI?: ElectronPublicacionAPI }).electronAPI

const esDesarrollador = computed(() => {
  const nombre = usuarioActual.value?.nombre?.toLowerCase() || ''
  const rol = usuarioActual.value?.rol?.toLowerCase() || ''
  return nombre === 'desarrollador' || rol === 'developer' || rol === 'desarrollador'
})

const modalAbierto = ref(false)
const rutaDestino = ref('')
const passwordInput = ref('')
const errorPassword = ref(false)
const passwordRef = ref<HTMLInputElement | null>(null)
const estadoPublicacion = ref<'inicial' | 'lista' | 'error' | 'exito'>('inicial')
const versionLocal = ref('')
const versionYaPublicada = ref(false)
const comprobando = ref(false)
const publicando = ref(false)
const mensajePublicacion = ref('')
const puedePublicar = ref(false)
const modalPublicacionAbierto = ref(false)
const porcentajeProgreso = ref(0)
const textoProgreso = ref('Preparando publicación…')
const consolaPublicacion = ref<string[]>([])
let quitarListenerProgreso: (() => void) | undefined

const limpiarLineaConsola = (texto: string) => texto
  .replace(/(?:\u001b|&#x0*1b;|\\x1b)\[[0-?]*[ -/]*[@-~]/gi, '')
  .replace(/&#x0*1b;|\\x1b/gi, '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, '')
  .replace(/[\u2500-\u257f]/g, '|')
  .replace(/\s{2,}/g, ' ')
  .trim()

const abrirModalPublicacion = () => {
  modalPublicacionAbierto.value = true
  estadoPublicacion.value = 'inicial'
  versionLocal.value = ''
  versionYaPublicada.value = false
  mensajePublicacion.value = ''
  porcentajeProgreso.value = 0
  consolaPublicacion.value = []
}

const notificarModalPublicacion = (abierto: boolean) => {
  window.dispatchEvent(new CustomEvent('modal-publicacion-actualizacion', { detail: { abierto } }))
}

const cerrarModalPublicacion = () => {
  modalPublicacionAbierto.value = false
  notificarModalPublicacion(false)
}

const comprobarVersion = async () => {
  if (!electronAPI?.comprobarVersionPublicacion) return
  comprobando.value = true
  mensajePublicacion.value = ''
  try {
    const resultado = await electronAPI.comprobarVersionPublicacion()
    if (!resultado.available) throw new Error(resultado.reason || 'La publicación no está disponible.')
    versionLocal.value = resultado.version || ''
    versionYaPublicada.value = Boolean(resultado.publicada)
    estadoPublicacion.value = 'lista'
  } catch (error) {
    estadoPublicacion.value = 'error'
    mensajePublicacion.value = error instanceof Error ? error.message : 'No se pudo consultar GitHub.'
  } finally {
    comprobando.value = false
  }
}

const publicarVersion = async () => {
  if (!electronAPI?.publicarActualizacion || versionYaPublicada.value) return
  publicando.value = true
  mensajePublicacion.value = 'Compilando y enviando la publicación a GitHub. Esto puede tardar varios minutos.'
  porcentajeProgreso.value = 5
  textoProgreso.value = 'Iniciando compilación…'
  consolaPublicacion.value = ['Iniciando npm run electron:publish']
  try {
    const resultado = await electronAPI.publicarActualizacion()
    estadoPublicacion.value = 'exito'
    versionLocal.value = resultado.version
    versionYaPublicada.value = true
    mensajePublicacion.value = `La versión ${resultado.version} se publicó correctamente.`
  } catch (error) {
    estadoPublicacion.value = 'error'
    mensajePublicacion.value = error instanceof Error ? error.message : 'No se pudo publicar la actualización.'
  } finally {
    publicando.value = false
  }
}

const irA = (ruta: string) => {
  void router.replace(ruta).catch(() => {})
}

const solicitarAcceso = (ruta: string) => {
  rutaDestino.value = ruta
  passwordInput.value = ''
  errorPassword.value = false
  modalAbierto.value = true

  void nextTick(() => {
    passwordRef.value?.focus()
  })
}

const cerrarModal = () => {
  modalAbierto.value = false
  passwordInput.value = ''
  errorPassword.value = false
}

const validarPassword = () => {
  if (passwordInput.value === ADMIN_PASSWORD) {
    const destino = rutaDestino.value
    cerrarModal()
    irA(destino)
  } else {
    errorPassword.value = true
    passwordInput.value = ''
  }
}

onMounted(async () => {
  puedePublicar.value = Boolean(await electronAPI?.puedePublicarActualizacion?.().catch(() => false))
  quitarListenerProgreso = electronAPI?.onProgresoPublicacion?.(({ texto, porcentaje }) => {
    porcentajeProgreso.value = porcentaje
    const lineaLimpia = limpiarLineaConsola(texto)
    textoProgreso.value = lineaLimpia || textoProgreso.value
    if (lineaLimpia) consolaPublicacion.value = [...consolaPublicacion.value.slice(-39), lineaLimpia]
  })
})

onBeforeUnmount(() => {
  notificarModalPublicacion(false)
  quitarListenerProgreso?.()
})
</script>

<style scoped>
.configuracion-page {
  display: grid;
  gap: 24px;
  min-height: 100%;
  color-scheme: light;
}

.actualizacion-trigger {
  flex: 0 0 auto;
  min-height: 34px;
  padding: 0 13px;
  border: 1px solid rgba(37, 99, 235, 0.28);
  border-radius: 10px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 0.82rem;
  font-weight: 750;
  cursor: pointer;
}
.actualizacion-trigger:hover { background: #dbeafe; }
.modal-publicacion-pro { --width: min(560px, calc(100vw - 28px)); --height: auto; }
.modal-publicacion-pro::part(content) { overflow: hidden; border-radius: 26px; background: transparent; box-shadow: 0 28px 90px rgba(15, 23, 42, .3); animation: publicacion-entrada .42s cubic-bezier(.2,.8,.2,1) both; }
@keyframes publicacion-entrada { from { opacity: 0; transform: translateY(22px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
.publicacion-modal {
  display: grid;
  gap: 18px;
  padding: 26px;
  border-radius: 26px;
  background: radial-gradient(ellipse at 100% 0%, rgba(56, 189, 248, .12), transparent 42%), #fff;
}
.publicacion-modal-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.publicacion-titulo-grupo { display: flex; align-items: center; gap: 14px; }
.publicacion-icono { display: grid; width: 52px; height: 52px; flex: 0 0 52px; place-items: center; border: 1px solid rgba(37, 99, 235, .14); border-radius: 17px; background: linear-gradient(145deg, #eff6ff, #e0f2fe); box-shadow: 0 8px 20px rgba(37, 99, 235, .12); font-size: 1.5rem; animation: publicacion-flotar 3s ease-in-out infinite; }
@keyframes publicacion-flotar { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-4px) rotate(3deg); } }
.publicacion-modal h3 { margin: 4px 0; color: #172554; font-size: 1.35rem; font-weight: 850; letter-spacing: -.025em; }
.publicacion-descripcion { margin: 0; padding: 13px 15px; border: 1px solid #e8eef6; border-radius: 14px; background: rgba(248, 250, 252, .82); color: #475569; line-height: 1.55; }
.publicacion-descripcion strong { color: #123a66; }
.publicacion-cerrar { width: 36px; height: 36px; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; color: #334155; font-size: 1.4rem; cursor: pointer; transition: transform .2s, background .2s; }
.publicacion-cerrar:hover:not(:disabled) { transform: rotate(90deg); background: #eaf2fb; }
.publicacion-cerrar:disabled { opacity: 0.5; cursor: default; }
.publicacion-acciones { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; padding-top: 2px; }
.publicacion-progreso { display: grid; gap: 11px; min-width: 0; animation: publicacion-revelar .35s ease both; }
@keyframes publicacion-revelar { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
.publicacion-progreso-etiqueta { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: #334155; font-size: 0.83rem; }
.publicacion-progreso-etiqueta > span { display: flex; align-items: center; gap: 9px; }
.publicacion-progreso-etiqueta strong { color: #123a66; font-variant-numeric: tabular-nums; font-size: .95rem; }
.publicacion-punto-estado { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 4px rgba(34, 197, 94, .12); animation: publicacion-pulso 1.6s ease-in-out infinite; }
@keyframes publicacion-pulso { 50% { box-shadow: 0 0 0 7px rgba(34, 197, 94, 0); } }
.publicacion-barra { height: 10px; overflow: hidden; border-radius: 999px; background: #e8eef6; box-shadow: inset 0 1px 2px rgba(15, 23, 42, .08); }
.publicacion-barra span { position: relative; display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #2563eb, #38bdf8, #60a5fa); background-size: 200% 100%; box-shadow: 0 1px 8px rgba(37, 99, 235, .28); transition: width 400ms cubic-bezier(.2,.8,.2,1); animation: publicacion-brillo 2s linear infinite; }
@keyframes publicacion-brillo { to { background-position: 200% 0; } }
.publicacion-terminal { overflow: hidden; border: 1px solid #26364f; border-radius: 15px; background: #0b1220; box-shadow: 0 12px 30px rgba(15, 23, 42, .16); }
.publicacion-terminal-cabecera { display: flex; min-height: 36px; align-items: center; gap: 10px; padding: 0 12px; border-bottom: 1px solid rgba(148, 163, 184, .14); background: linear-gradient(180deg, #172338, #111b2c); color: #94a3b8; font: 700 .62rem/1 ui-monospace, SFMono-Regular, Consolas, monospace; letter-spacing: .09em; }
.publicacion-terminal-luces { display: flex; gap: 5px; }
.publicacion-terminal-luces i { width: 7px; height: 7px; border-radius: 50%; background: #fb7185; }
.publicacion-terminal-luces i:nth-child(2) { background: #fbbf24; }
.publicacion-terminal-luces i:nth-child(3) { background: #34d399; }
.publicacion-terminal-en-vivo { margin-left: auto; color: #4ade80; font-size: .55rem; }
.publicacion-console-layout { display: flex; min-width: 0; align-items: stretch; }
.publicacion-consola { display: grid; flex: 1 1 auto; align-content: start; gap: 2px; max-height: 164px; min-height: 92px; min-width: 0; overflow: auto; padding: 12px 14px; color: #cbd5e1; font: 0.72rem/1.65 ui-monospace, SFMono-Regular, Consolas, monospace; scrollbar-color: #475569 transparent; scrollbar-width: thin; }
.publicacion-consola p { display: flex; gap: 9px; margin: 0; overflow-wrap: anywhere; animation: publicacion-linea .22s ease both; }
@keyframes publicacion-linea { from { opacity: 0; transform: translateX(5px); } to { opacity: 1; transform: translateX(0); } }
.publicacion-terminal-prompt { flex: 0 0 auto; color: #38bdf8; font-weight: 900; }
.publicacion-mascota { position: relative; display: flex; flex: 0 0 88px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; overflow: hidden; border-left: 1px solid rgba(148, 163, 184, .12); color: #7dd3fc; }
.publicacion-mascota-personaje { z-index: 1; display: block; font-size: 2.25rem; transform-origin: 50% 90%; animation: mascota-caminar-saltar 1.05s ease-in-out infinite; }
.publicacion-mascota small { color: #94a3b8; font: 600 .58rem/1 ui-monospace, SFMono-Regular, Consolas, monospace; }
.publicacion-mascota-sombra { position: absolute; top: 68%; width: 34px; height: 7px; border-radius: 50%; background: rgba(2, 6, 23, .65); filter: blur(2px); animation: mascota-sombra 1.05s ease-in-out infinite; }
.publicacion-mascota-destello { position: absolute; top: 17%; right: 15%; color: #fbbf24; animation: mascota-destello 1.4s ease-in-out infinite; }
.publicacion-mascota-finalizada .publicacion-mascota-personaje, .publicacion-mascota-finalizada .publicacion-mascota-sombra { animation-play-state: paused; }
.publicacion-mascota-finalizada .publicacion-mascota-personaje { transform: translateY(-3px) rotate(8deg); }
@keyframes mascota-caminar-saltar { 0%, 100% { transform: translateY(2px) rotate(-7deg) scaleX(.96); } 20% { transform: translateY(-2px) rotate(7deg) scaleX(1); } 45% { transform: translateY(-15px) rotate(-5deg) scaleX(.94); } 65% { transform: translateY(-4px) rotate(6deg) scaleX(1.02); } 82% { transform: translateY(1px) rotate(-4deg); } }
@keyframes mascota-sombra { 0%, 100% { transform: scaleX(1); opacity: .6; } 45% { transform: scaleX(.55); opacity: .24; } }
@keyframes mascota-destello { 0%, 100% { opacity: .35; transform: scale(.75) rotate(0); } 50% { opacity: 1; transform: scale(1.15) rotate(25deg); } }
.publicacion-error { color: #b91c1c !important; }
@media (max-width: 420px) { .publicacion-modal { padding: 20px; } .publicacion-mascota { flex-basis: 62px; } .publicacion-mascota-personaje { font-size: 1.9rem; } }
@media (prefers-reduced-motion: reduce) { .modal-publicacion-pro::part(content), .publicacion-icono, .publicacion-punto-estado, .publicacion-barra span, .publicacion-progreso, .publicacion-consola p, .publicacion-mascota *, .publicacion-mascota { animation: none !important; transition: none !important; } }

.configuracion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 2px 0;
}

.configuracion-watermark {
  margin-top: 12px;
  padding: 12px 0 4px;
  color: #6d829c;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-align: center;
  opacity: 0.28;
}

.configuracion-watermark strong {
  color: #123a66;
  font-weight: 800;
}

.configuracion-eyebrow {
  margin: 0 0 6px;
  color: #6d829c;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.configuracion-header h2 {
  margin: 0;
  color: #0a1f38;
  font-size: 1.6rem;
  font-weight: 900;
  background: linear-gradient(135deg, #123a66, #4fb3e0);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.configuracion-header p:last-child {
  margin: 8px 0 0;
  color: #6d829c;
}

/* ---------- Grid de cards cuadrados ---------- */

.configuracion-menu {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 20px;
  align-content: start;
}

.configuracion-opcion {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  aspect-ratio: 1 / 1;
  padding: 28px 20px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 24px;
  background: #ffffff;
  color: #0a1f38;
  text-align: center;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(10, 31, 56, 0.06);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.22s ease,
    border-color 0.22s ease,
    background 0.22s ease;
}

.configuracion-opcion:hover:not(:disabled) {
  transform: translateY(-6px) scale(1.03);
  box-shadow: 0 22px 40px rgba(10, 31, 56, 0.16);
}

.configuracion-opcion:active:not(:disabled) {
  transform: translateY(-2px) scale(0.99);
}

.configuracion-opcion-icono {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 20px;
  background: linear-gradient(135deg, rgba(102, 194, 184, 0.2), rgba(18, 58, 102, 0.12));
  color: #123a66;
  font-size: 34px;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease, color 0.22s ease;
}

.configuracion-opcion:hover:not(:disabled) .configuracion-opcion-icono {
  transform: scale(1.12) rotate(-4deg);
}

/* 🎨 Temas */
.tema-apariencia { border-color: rgba(236, 72, 153, 0.16); }
.tema-apariencia .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.16), rgba(236, 72, 153, 0.06));
  color: #db2777;
}
.tema-apariencia:hover:not(:disabled) {
  border-color: rgba(236, 72, 153, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #fdf2f8 100%);
}
.tema-apariencia:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #ec4899, #db2777);
  color: #ffffff;
}

.tema-voz { border-color: rgba(6, 182, 212, 0.18); }
.tema-voz .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.18), rgba(6, 182, 212, 0.06));
  color: #0e7490;
}
.tema-voz:hover:not(:disabled) {
  border-color: rgba(6, 182, 212, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #ecfeff 100%);
}
.tema-voz:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #22d3ee, #0e7490);
  color: #ffffff;
}

.tema-api { border-color: rgba(79, 179, 224, 0.16); }
.tema-api .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(79, 179, 224, 0.18), rgba(79, 179, 224, 0.06));
  color: #1c6f95;
}
.tema-api:hover:not(:disabled) {
  border-color: rgba(79, 179, 224, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #f0f9ff 100%);
}
.tema-api:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #4fb3e0, #1c6f95);
  color: #ffffff;
}

.tema-basedatos { border-color: rgba(124, 58, 237, 0.16); }
.tema-basedatos .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(124, 58, 237, 0.16), rgba(124, 58, 237, 0.06));
  color: #7c3aed;
}
.tema-basedatos:hover:not(:disabled) {
  border-color: rgba(124, 58, 237, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #f5f3ff 100%);
}
.tema-basedatos:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #8b5cf6, #7c3aed);
  color: #ffffff;
}

.tema-respaldo { border-color: rgba(22, 163, 74, 0.16); }
.tema-respaldo .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(22, 163, 74, 0.16), rgba(22, 163, 74, 0.06));
  color: #16a34a;
}
.tema-respaldo:hover:not(:disabled) {
  border-color: rgba(22, 163, 74, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%);
}
.tema-respaldo:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #22c55e, #16a34a);
  color: #ffffff;
}

.tema-mantenimiento { border-color: rgba(217, 119, 6, 0.16); }
.tema-mantenimiento .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(217, 119, 6, 0.18), rgba(217, 119, 6, 0.06));
  color: #d97706;
}
.tema-mantenimiento:hover:not(:disabled) {
  border-color: rgba(217, 119, 6, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #fffaf0 100%);
}
.tema-mantenimiento:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #ffffff;
}

.configuracion-opcion-texto {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.configuracion-opcion-texto strong {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0a1f38;
}

.configuracion-opcion-texto small {
  color: #60758d;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.35;
}

.configuracion-opcion-flecha {
  position: absolute;
  top: 16px;
  right: 16px;
  color: #b7c3d1;
  font-size: 18px;
  opacity: 0;
  transform: translateX(-6px);
  transition: opacity 0.22s ease, transform 0.22s ease, color 0.22s ease;
}

.configuracion-opcion:hover:not(:disabled) .configuracion-opcion-flecha {
  opacity: 1;
  transform: translateX(0);
  color: #4fb3e0;
}

.tema-sali { border-color: rgba(37, 99, 235, 0.18); }
.tema-sali .configuracion-opcion-icono { background: linear-gradient(135deg, rgba(37, 99, 235, 0.17), rgba(139, 92, 246, 0.08)); color: #2563eb; }
.tema-sali:hover:not(:disabled) { border-color: rgba(37, 99, 235, 0.45); background: linear-gradient(180deg, #ffffff 0%, #eff6ff 100%); }
.tema-sali:hover:not(:disabled) .configuracion-opcion-icono { background: linear-gradient(135deg, #2563eb, #7c3aed); color: #ffffff; }

.tema-guia { border-color: rgba(8, 126, 139, 0.2); }
.tema-guia .configuracion-opcion-icono {
  background: linear-gradient(135deg, rgba(8, 126, 139, 0.18), rgba(79, 179, 224, 0.08));
  color: #087e8b;
}
.tema-guia:hover:not(:disabled) {
  border-color: rgba(8, 126, 139, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #ecfeff 100%);
}
.tema-guia:hover:not(:disabled) .configuracion-opcion-icono {
  background: linear-gradient(135deg, #0f9b9d, #087e8b);
  color: #ffffff;
}

/* ---------- Estilos del Modal de Seguridad ---------- */
ion-modal {
  --width: 90%;
  --max-width: 400px;
  --height: auto;
  --border-radius: 20px;
  --box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
}

.modal-clave-contenido {
  padding: 24px;
  background: #ffffff;
  border-radius: 20px;
}

.modal-header {
  text-align: center;
  margin-bottom: 20px;
}

.modal-icono {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin: 0 auto 12px;
  border-radius: 16px;
  background: #fee2e2;
  color: #dc2626;
  font-size: 28px;
}

.modal-header h3 {
  margin: 0 0 6px;
  color: #0a1f38;
  font-size: 1.25rem;
  font-weight: 800;
}

.modal-header p {
  margin: 0;
  color: #6d829c;
  font-size: 0.85rem;
}

.campo-password input {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid #cbd7df;
  border-radius: 12px;
  font-size: 1rem;
  outline: none;
  transition: border-color 0.2s;
  background: white;
  color: #0a1f38;
}

.campo-password input:focus {
  border-color: #123a66;
  box-shadow: 0 0 0 3px rgba(18, 58, 102, 0.12);
  background: white;
}

.mensaje-error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 0.8rem;
  font-weight: 600;
  text-align: center;
}

.modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

.btn-confirmar {
  --background: #123a66;
  --border-radius: 10px;
  color: white;
}

/* ---------- Responsive ---------- */
@media (max-width: 900px) {
  .configuracion-page {
    padding: 14px;
    border-radius: 22px;
    background: linear-gradient(155deg, #f8fcff 0%, #eef5fb 58%, #e9f2f8 100%);
  }

  .solo-desktop {
    display: none !important;
  }

  .configuracion-menu {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .configuracion-opcion {
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    aspect-ratio: auto;
    padding: 14px 12px;
    border-radius: 18px;
    gap: 10px;
    min-height: 165px;
    background: linear-gradient(145deg, #ffffff 0%, #f1f7fc 100%);
    box-shadow: 0 8px 20px rgba(18, 58, 102, 0.1);
  }

  .configuracion-opcion.tema-apariencia {
    background: linear-gradient(145deg, #ffffff 0%, #fff1f7 100%);
  }

  .configuracion-opcion.tema-api,
  .configuracion-opcion.tema-voz {
    background: linear-gradient(145deg, #ffffff 0%, #eafaff 100%);
  }

  .configuracion-opcion.tema-basedatos {
    background: linear-gradient(145deg, #ffffff 0%, #f4efff 100%);
  }

  .configuracion-opcion.tema-respaldo {
    background: linear-gradient(145deg, #ffffff 0%, #effbf3 100%);
  }

  .configuracion-opcion.tema-mantenimiento {
    background: linear-gradient(145deg, #ffffff 0%, #fff8e9 100%);
  }

  .configuracion-opcion.tema-sali {
    background: linear-gradient(145deg, #ffffff 0%, #eef4ff 100%);
  }

  .configuracion-opcion.tema-guia {
    background: linear-gradient(145deg, #ffffff 0%, #e9fbfa 54%, #edf5ff 100%);
  }

  .configuracion-opcion-icono {
    width: 48px;
    height: 48px;
    font-size: 24px;
    border-radius: 14px;
  }

  .configuracion-opcion-flecha {
    position: absolute;
    top: 12px;
    right: 12px;
    opacity: 0.85;
    transform: none;
    margin-left: 0;
    color: #b7c3d1;
  }

  .configuracion-opcion:hover:not(:disabled) {
    transform: none;
  }

  .configuracion-opcion:active:not(:disabled) {
    transform: scale(0.98);
  }
}

@media (max-width: 480px) {
  .configuracion-menu {
    gap: 10px;
  }

  .configuracion-opcion {
    padding: 12px 10px;
    min-height: 150px;
    gap: 8px;
  }

  .configuracion-opcion-icono {
    width: 42px;
    height: 42px;
    font-size: 20px;
    border-radius: 12px;
  }

  .configuracion-opcion-texto strong {
    font-size: 0.9rem;
  }

}
</style>
