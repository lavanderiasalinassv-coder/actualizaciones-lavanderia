<template>
  <AppShell>
    <main class="printer-page">
      <header class="printer-header">
        <button class="volver-ajustes" type="button" title="Volver a ajustes" aria-label="Volver a ajustes" @click="volverAjustes">
          <ion-icon :icon="arrowBackOutline" />
        </button>
        <div class="printer-title">
          <h1>Impresoras</h1>
          <p class="printer-subtitle">Administra la impresora que usarás para tus tickets</p>
        </div>
      </header>

      <section class="printer-card">
        <div class="status-icon" aria-hidden="true">🖨️</div>
        <div class="printer-info">
          <h2>{{ esElectron ? (impresoraSistema || 'Impresora predeterminada de Windows') : (impresora?.name || 'No hay impresora predeterminada') }}</h2>
          <p v-if="esElectron">Selecciona una impresora instalada en esta PC para imprimir tickets.</p>
          <p v-else-if="impresora">Esta selección se guarda solo en este navegador y dispositivo.</p>
          <p v-else>Al no seleccionar una impresora, se abrirá el diálogo normal de impresión.</p>
        </div>
        <span class="status" :class="{ connected: esElectron ? impresorasSistema.length > 0 : estado === 'lista' }">{{ esElectron ? `${impresorasSistema.length} detectada(s)` : textoEstado }}</span>
      </section>

      <label v-if="esElectron" class="silent-print-option">
        <span class="silent-print-copy"><strong>Impresión silenciosa a 80 mm</strong></span>
        <input v-model="impresionSilenciosa80" type="checkbox" aria-label="Activar impresión silenciosa a 80 milímetros" />
      </label>
      <section v-if="esElectron && datosPuente" class="bridge-pairing">
        <h2>Impresión móvil</h2>
        <img v-if="codigoQrPuente" class="bridge-qr" :src="codigoQrPuente" alt="QR seguro para emparejar la PWA con Electron" />
        <label>ID de esta PC <code>{{ datosPuente.stationId }}</code></label>
        <label>Clave de emparejamiento <code>{{ datosPuente.token }}</code></label>
      </section>

      <section v-if="esElectron" class="system-printer">
        <div class="section-heading">
          <div><h2>Impresoras disponibles</h2><p>Elige dónde se enviarán los tickets de esta PC.</p></div>
          <button class="refresh-button" type="button" :disabled="cargandoSistema" @click="cargarImpresorasSistema" aria-label="Actualizar lista de impresoras" title="Actualizar lista">
            <ion-icon :icon="refreshOutline" :class="{ spinning: cargandoSistema }" />
          </button>
        </div>
        <div v-if="cargandoSistema && !impresorasSistema.length" class="empty-state">Buscando impresoras…</div>
        <div v-else-if="!impresorasSistema.length" class="empty-state">
          <span class="empty-icon">🖨️</span><strong>No se encontraron impresoras</strong>
          <span>Comprueba que estén instaladas en Configuración de Windows y vuelve a actualizar.</span>
        </div>
        <div v-else class="printer-list" role="radiogroup" aria-label="Seleccionar impresora">
          <button class="printer-option" :class="{ selected: !impresoraSistema }" type="button" role="radio" :aria-checked="!impresoraSistema" @click="seleccionarImpresoraSistema('')">
            <span class="printer-option-icon">✦</span><span class="printer-option-copy"><strong>Predeterminada de Windows</strong><small>Usar la impresora configurada en esta PC</small></span><span class="radio-mark" />
          </button>
          <button v-for="p in impresorasSistema" :key="p.name" class="printer-option" :class="{ selected: impresoraSistema === p.name }" type="button" role="radio" :aria-checked="impresoraSistema === p.name" @click="seleccionarImpresoraSistema(p.name)">
            <span class="printer-option-icon">🖨</span><span class="printer-option-copy"><strong>{{ p.displayName || p.name }}</strong><small>{{ p.isDefault ? 'Impresora predeterminada' : 'Instalada en esta PC' }}</small></span><span class="radio-mark" />
          </button>
        </div>
        <button class="primary system-test" type="button" :disabled="imprimiendoPruebaSistema" @click="imprimirPruebaSistema">
          {{ imprimiendoPruebaSistema ? 'Enviando prueba…' : 'Imprimir prueba silenciosa · 80 mm' }}
        </button>
      </section>

      <label v-if="!esElectron" class="paper-width">
        Ancho del papel
        <select v-model.number="anchoPapel" :disabled="!impresora">
          <option :value="58">58 mm</option>
          <option :value="80">80 mm</option>
        </select>
      </label>

      <div v-if="!esElectron && !bluetoothCompatible" class="notice">
        Este navegador no admite Web Bluetooth. En iPhone/Safari se seguirá usando el diálogo de impresión del sistema.
        Para configurar BLE, abre la app en Chrome sobre Android mediante HTTPS.
      </div>
      <p v-if="mensaje" class="feedback" :class="{ error: error }" role="status">{{ mensaje }}</p>

      <div v-if="!esElectron" class="actions">
        <button class="primary" type="button" :disabled="ocupado || !bluetoothCompatible" @click="seleccionarImpresora">
          {{ ocupado ? 'Conectando…' : impresora ? 'Cambiar impresora' : 'Buscar impresoras' }}
        </button>
        <button v-if="impresora" class="secondary" type="button" :disabled="ocupado || !bluetoothCompatible" @click="imprimirPrueba">
          Imprimir prueba
        </button>
        <button v-if="impresora" class="secondary" type="button" :disabled="ocupado" @click="quitarImpresora">
          Quitar predeterminada
        </button>
      </div>
    </main>
  </AppShell>
</template>

<script setup lang="ts">
defineOptions({ name: 'ImpresoraPage' })

import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { IonIcon } from '@ionic/vue'
import { arrowBackOutline, refreshOutline } from 'ionicons/icons'
import QRCode from 'qrcode'
import AppShell from '@/components/AppShell.vue'
import {
  bluetoothDisponible,
  cargarImpresoraBluetooth,
  impresoraBluetoothAutorizada,
  imprimirHtmlEnImpresoraBluetooth,
  seleccionarImpresoraBluetooth,
  quitarImpresoraBluetooth,
  actualizarAnchoPapelBluetooth,
} from '@/composables/useBluetoothPrinter'
import type {
  ImpresoraBluetooth,
} from '@/composables/useBluetoothPrinter'

const router = useRouter()
const volverAjustes = () => void router.replace('/tabs/configuracion')
const bluetoothCompatible = bluetoothDisponible()
const electronAPI = (window as Window & { electronAPI?: { isElectron?: boolean; listarImpresorasSistema?: () => Promise<Array<{ name: string; displayName?: string; isDefault?: boolean }>>; imprimirHtmlSilencioso?: (deviceName: string, html: string, anchoMm: number) => Promise<boolean>; obtenerDatosPuenteImpresion?: () => Promise<{ stationId: string; token: string }> } }).electronAPI
const esElectron = Boolean(electronAPI?.isElectron && electronAPI.listarImpresorasSistema)
const impresorasSistema = ref<Array<{ name: string; displayName?: string; isDefault?: boolean }>>([])
const impresoraSistema = ref(localStorage.getItem('impresora_sistema_nombre') || '')
const datosPuente = ref<{ stationId: string; token: string } | null>(null)
const codigoQrPuente = ref('')
const impresionSilenciosa80 = ref(localStorage.getItem('impresion_silenciosa_80mm') !== 'false')
const cargandoSistema = ref(false)
const impresora = ref<ImpresoraBluetooth | null>(null)
const anchoPapel = ref<58 | 80>(58)
const estado = ref<'inicial' | 'lista' | 'no-autorizada'>('inicial')
const ocupado = ref(false)
const imprimiendoPruebaSistema = ref(false)
const mensaje = ref('')
const error = ref(false)
const textoEstado = computed(() => {
  if (!bluetoothCompatible) return 'No disponible en este navegador'
  if (!impresora.value) return 'Sin configurar'
  if (estado.value === 'no-autorizada') return 'Vuelve a seleccionar'
  return 'Predeterminada en este dispositivo'
})

const cargar = async () => {
  datosPuente.value = await electronAPI?.obtenerDatosPuenteImpresion?.().catch(() => null) || null
  if (datosPuente.value) {
    codigoQrPuente.value = await QRCode.toDataURL(JSON.stringify({ app: 'lavanderia-electron-print-bridge', version: 1, ...datosPuente.value }), { width: 280, margin: 2, errorCorrectionLevel: 'M' }).catch(() => '')
  }
  if (esElectron) {
    await cargarImpresorasSistema()
    return
  }
  try {
    impresora.value = cargarImpresoraBluetooth()
    if (!impresora.value) return
    anchoPapel.value = impresora.value.paperWidth
    if (!bluetoothCompatible) return
    estado.value = await impresoraBluetoothAutorizada(impresora.value.deviceId)
      ? 'lista'
      : 'no-autorizada'
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudo cargar la impresora guardada.'
  }
}

const cargarImpresorasSistema = async () => {
  if (!electronAPI?.listarImpresorasSistema) return
  cargandoSistema.value = true
  try {
    impresorasSistema.value = await electronAPI.listarImpresorasSistema()
    if (impresoraSistema.value && !impresorasSistema.value.some((p) => p.name === impresoraSistema.value)) {
      impresoraSistema.value = ''
      localStorage.removeItem('impresora_sistema_nombre')
    }
    mensaje.value = impresorasSistema.value.length ? `Se encontraron ${impresorasSistema.value.length} impresora(s).` : ''
    error.value = false
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudieron consultar las impresoras de Windows.'
  } finally {
    cargandoSistema.value = false
  }
}

const seleccionarImpresoraSistema = (nombre: string) => {
  impresoraSistema.value = nombre
  if (impresoraSistema.value) localStorage.setItem('impresora_sistema_nombre', impresoraSistema.value)
  else localStorage.removeItem('impresora_sistema_nombre')
  mensaje.value = impresoraSistema.value ? 'Impresora del sistema guardada.' : 'Se usará la impresora predeterminada de Windows.'
  error.value = false
}

const imprimirPruebaSistema = async () => {
  if (!electronAPI?.imprimirHtmlSilencioso) {
    error.value = true
    mensaje.value = 'La impresión silenciosa no está disponible. Reinicia la aplicación.'
    return
  }
  imprimiendoPruebaSistema.value = true
  mensaje.value = ''
  error.value = false
  const html = '<!doctype html><html><head><meta charset="UTF-8"><style>@page{size:80mm auto;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{width:80mm;padding:4mm;font:12px/1.4 Arial,sans-serif;color:#000}h2,p{margin:0 0 8px}hr{border:0;border-top:1px dashed #000}</style></head><body><h2>LAVANDERÍA SALINAS</h2><hr><p>Prueba de impresión silenciosa</p><p>80 mm · Impresora lista</p><hr></body></html>'
  try {
    await electronAPI.imprimirHtmlSilencioso(impresoraSistema.value, html, 80)
    mensaje.value = 'La prueba silenciosa se envió a la impresora.'
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudo imprimir la prueba silenciosa.'
  } finally {
    imprimiendoPruebaSistema.value = false
  }
}

watch(anchoPapel, (paperWidth) => {
  if (!impresora.value) return
  try {
    actualizarAnchoPapelBluetooth(paperWidth)
    impresora.value = { ...impresora.value, paperWidth }
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudo guardar el ancho del papel.'
  }
})

watch(impresionSilenciosa80, (habilitada) => {
  localStorage.setItem('impresion_silenciosa_80mm', String(habilitada))
})

const seleccionarImpresora = async () => {
  ocupado.value = true
  error.value = false
  mensaje.value = ''
  try {
    impresora.value = await seleccionarImpresoraBluetooth(anchoPapel.value)
    estado.value = 'lista'
    mensaje.value = `“${impresora.value.name}” quedó guardada como impresora predeterminada.`
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudo conectar con la impresora.'
  } finally {
    ocupado.value = false
  }
}

const quitarImpresora = () => {
  quitarImpresoraBluetooth()
  impresora.value = null
  estado.value = 'inicial'
  mensaje.value = 'Se quitó la impresora predeterminada. Se usará el diálogo normal de impresión.'
  error.value = false
}

const imprimirPrueba = async () => {
  ocupado.value = true
  error.value = false
  mensaje.value = ''
  try {
    const impresa = await imprimirHtmlEnImpresoraBluetooth(
      '<section><h2>LAVANDERÍA SALINAS</h2><p>Prueba de impresión</p><p>¡La impresora está lista!</p></section>',
    )
    if (!impresa) throw new Error('No se pudo acceder a la impresora BLE guardada en este navegador.')
    mensaje.value = 'La prueba se envió correctamente a la impresora.'
  } catch (e) {
    error.value = true
    mensaje.value = e instanceof Error ? e.message : 'No se pudo imprimir la prueba.'
  } finally {
    ocupado.value = false
  }
}

onMounted(cargar)
</script>

<style scoped>
.printer-page{max-width:880px;margin:0 auto;padding:clamp(20px,4vw,44px);color:#0a1f38}
.printer-header{display:flex;align-items:center;gap:14px}
.printer-title{min-width:0}
.printer-header h1{margin:0;font-size:clamp(1.7rem,4vw,2.3rem)}
.printer-subtitle{margin:6px 0 0;color:#718196;font-size:.92rem}
.volver-ajustes{display:grid;place-items:center;width:40px;height:40px;flex:0 0 auto;border:1px solid rgba(10,31,56,.12);border-radius:11px;background:rgba(255,255,255,.82);color:#123a66;font-size:20px;cursor:pointer;transition:transform .2s ease,background .2s ease}
.volver-ajustes:hover{transform:translateX(-3px);background:#fff}
.printer-card{display:flex;align-items:center;gap:18px;margin:28px 0;padding:22px;border:1px solid #dce6ee;border-radius:18px;background:#fff;box-shadow:0 8px 24px #0a1f380c}
.status-icon{display:grid;place-items:center;flex:none;width:58px;height:58px;border-radius:16px;background:#edf5fa;font-size:28px}
.printer-info{flex:1;min-width:0}
.printer-info h2{margin:0 0 6px;font-size:1.05rem;overflow-wrap:anywhere}
.printer-info p{margin:0;color:#6b7c8e;font-size:.88rem;line-height:1.5}
.status{padding:7px 10px;border-radius:99px;background:#f1f5f9;color:#64748b;font-size:.75rem;font-weight:700;text-align:center}
.status.connected{background:#ecfdf3;color:#15803d}
.silent-print-option{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:18px 0;padding:18px 20px;border:1px solid #cfe1eb;border-radius:14px;background:linear-gradient(135deg,#f5fbff,#fff);color:#123a66;cursor:pointer}
.silent-print-copy{display:grid;gap:5px}.silent-print-copy small{color:#6b7c8e;font-size:.84rem;line-height:1.45}.silent-print-option input{width:20px;height:20px;flex:none;accent-color:#167b78}
.driver-guidance{margin:0 0 20px;padding:12px 15px;border-left:3px solid #77a8bf;border-radius:0 9px 9px 0;background:#f3f8fb;color:#456579;font-size:.82rem;line-height:1.5}
.bridge-pairing{display:grid;justify-items:start;gap:10px;margin:18px 0;padding:18px;border:1px solid #cfe1eb;border-radius:14px;background:#f5fbff;color:#123a66}.bridge-pairing h2{margin:0;font-size:1rem}.bridge-pairing label{display:grid;gap:5px;font-size:.8rem;font-weight:700}.bridge-pairing code{padding:9px;border-radius:8px;background:#fff;overflow-wrap:anywhere;user-select:all;font-size:.82rem}.bridge-qr{width:210px;height:210px;padding:8px;border-radius:12px;background:#fff;image-rendering:pixelated}
.paper-width{display:flex;max-width:360px;flex-direction:column;gap:8px;margin:20px 0;font-weight:700}
.paper-width select{padding:12px;border:1px solid #cad7e2;border-radius:10px;background:#fff;color:#0a1f38;font:inherit}
.notice{margin:12px 0;padding:14px 16px;border-radius:12px;background:#eff6ff;color:#244b70;font-size:.88rem;line-height:1.55}
.feedback{color:#15803d;font-weight:600}
.feedback.error{color:#b42318}
.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}
.actions button{min-height:46px;padding:0 18px;border:0;border-radius:11px;font:inherit;font-weight:700;cursor:pointer}
.actions button:disabled{opacity:.55;cursor:wait}
.primary{background:#123a66;color:#fff}
.secondary{border:1px solid #d0dbe5!important;background:#fff;color:#31465b}
.system-printer{margin-top:22px;padding:24px;border:1px solid #dce6ee;border-radius:18px;background:#fff;box-shadow:0 8px 24px #0a1f3809}
.section-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:16px}
.section-heading h2{margin:0;color:#123a66;font-size:1.08rem}
.section-heading p{margin:5px 0 0;color:#718196;font-size:.86rem}
.refresh-button{display:grid;place-items:center;width:42px;height:42px;flex:none;border:1px solid #dce6ee;border-radius:12px;background:#f8fbfd;color:#315b7d;font-size:20px;cursor:pointer;transition:background .18s,transform .18s}
.refresh-button:hover{background:#edf5fa;transform:rotate(12deg)}
.refresh-button:disabled{opacity:.6;cursor:wait}
.spinning{animation:spin .8s linear infinite}
.printer-list{display:grid;gap:10px}
.printer-option{display:flex;align-items:center;gap:14px;width:100%;min-height:76px;padding:13px 16px;border:1px solid #e1e9ef;border-radius:14px;background:#fff;color:#12314d;text-align:left;cursor:pointer;transition:border-color .18s,background .18s,box-shadow .18s}
.printer-option:hover{border-color:#9bb8cf;background:#f8fbfd}
.printer-option.selected{border-color:#2e719b;background:#f0f8fc;box-shadow:0 0 0 2px #2e719b16}
.printer-option-icon{display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:12px;background:#edf4f8;color:#2c668d;font-size:20px}
.printer-option-copy{display:grid;gap:4px;flex:1;min-width:0}
.printer-option-copy strong{overflow-wrap:anywhere;font-size:.91rem}
.printer-option-copy small{color:#718196;font-size:.78rem}
.system-test{margin-top:16px}
.radio-mark{display:grid;place-items:center;width:20px;height:20px;flex:none;border:2px solid #bdcbd7;border-radius:50%}
.selected .radio-mark{border-color:#2e719b}
.selected .radio-mark:after{width:10px;height:10px;border-radius:50%;background:#2e719b;content:''}
.empty-state{display:grid;justify-items:center;gap:9px;padding:34px 18px;border:1px dashed #d7e2e9;border-radius:14px;background:#f9fbfc;color:#718196;text-align:center;font-size:.84rem;line-height:1.5}
.empty-state strong{color:#284761;font-size:.94rem}
.empty-icon{font-size:30px}
@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:600px){.printer-card{align-items:flex-start;flex-wrap:wrap}.status{margin-left:76px}.actions button{width:100%}}
</style>
