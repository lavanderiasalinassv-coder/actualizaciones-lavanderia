<template>
  <button
    v-if="!lateral"
    class="asistente-sali"
    :class="[
      { 'modo-voz-activo': conversacionPorVoz, hablando: reproduciendoVoz, escuchando },
      { 'asistente-sali-izquierda': apariencia.saliAssistantPosition === 'left' }
    ]"
    :style="{ '--sali-acento': apariencia.appShellHeaderColor }"
    type="button"
    :disabled="asistenteBloqueado"
    :title="asistenteBloqueado ? 'Activa tu asistencia para usar Burbujita' : (reproduciendoVoz ? 'Interrumpir a Burbujita' : 'Abrir chat de Burbujita')"
    :aria-label="asistenteBloqueado ? 'Burbujita está deshabilitada hasta activar tu asistencia' : (reproduciendoVoz ? 'Interrumpir a Burbujita' : (conversacionPorVoz ? 'Detener escucha de Burbujita' : 'Activar Burbujita por voz'))"
    @click="manejarBotonBurbujita"
  >
    <span class="sali-logo sali-logo-mini" aria-hidden="true">
      <span class="sali-logo-tambor"></span>
      <span class="sali-logo-ojo ojo-a"></span>
      <span class="sali-logo-ojo ojo-b"></span>
      <span class="sali-logo-sonrisa"></span>
    </span>
  </button>
  <div v-if="abierto" class="sali-capa" :class="{ lateral, izquierda: ladoLateral === 'izquierda' }" :style="estiloViewportChat">
    <button v-if="!lateral" class="sali-respaldo" type="button" aria-label="Cerrar ayuda" @click="cerrar"></button>
    <section class="sali-ventana" role="dialog" :aria-modal="lateral ? undefined : 'true'" aria-label="Asistente Burbujita">
    <div class="sali-contenido">
      <div class="sali-fondo-decor" aria-hidden="true">
        <!-- Burbujas que nacen abajo y suben hasta el tope -->
        <span
          v-for="b in burbujasSubiendo"
          :key="'sube-' + b.id"
          class="fb-dinamica"
          :style="{
            left: b.left + '%',
            width: b.size + 'px',
            height: b.size + 'px',
            animationDuration: b.duration + 's',
          }"
          @animationend="burbujaLlegoArriba(b.id)"
        ></span>

        <!-- Burbujas acumuladas pegadas al tope; cuando llegan al límite, explotan -->
        <div class="burbujas-tope" :class="{ explota: explotando }">
          <span
            v-for="a in burbujasAcumuladas"
            :key="'acum-' + a.id"
            class="fb-acumulada"
            :style="{ left: a.left + '%', width: a.size + 'px', height: a.size + 'px' }"
          ></span>
        </div>

        <span class="fondo-espuma espuma-izq"></span>
        <span class="fondo-espuma espuma-der"></span>
      </div>

      <div class="sali-header">
        <div class="sali-header-left">
          <div class="sali-header-icono" aria-label="Burbujita, asistente de lavandería">
            <span class="sali-logo" aria-hidden="true">
              <span class="sali-logo-burbuja b-uno"></span>
              <span class="sali-logo-burbuja b-dos"></span>
              <span class="sali-logo-panel"><i></i><b></b></span>
              <span class="sali-logo-tambor"></span>
              <span class="sali-logo-ojo ojo-a"></span><span class="sali-logo-ojo ojo-b"></span>
              <span class="sali-logo-sonrisa"></span>
            </span>
          </div>
          <div>
            <p class="sali-titulo">¿Qué necesitas hoy?</p>
            <p class="sali-subtitulo">Estoy aquí para ayudarte</p>
          </div>
        </div>
        <div class="sali-acciones-header">
          <button
            class="sali-accion-header"
            :class="{ activa: lateral && ladoLateral === 'izquierda' }"
            type="button"
            title="Colocar chat a la izquierda"
            aria-label="Colocar chat a la izquierda"
            @click="colocarEnLateral('izquierda')"
          >
            <span class="panel-placement-icon panel-placement-left" aria-hidden="true"><i></i></span>
          </button>
          <button
            class="sali-accion-header"
            :class="{ activa: lateral && ladoLateral === 'derecha' }"
            type="button"
            title="Colocar chat a la derecha"
            aria-label="Colocar chat a la derecha"
            @click="colocarEnLateral('derecha')"
          >
            <span class="panel-placement-icon panel-placement-right" aria-hidden="true"><i></i></span>
          </button>
          <button
            class="sali-accion-header"
            type="button"
            :title="lateral ? 'Restaurar chat al centro' : 'Colocar chat al lateral'"
            :aria-label="lateral ? 'Restaurar chat al centro' : 'Colocar chat al lateral'"
            @click="alternarLateral"
          >
            <ion-icon :icon="lateral ? contractOutline : expandOutline" />
          </button>
          <button class="sali-cerrar" type="button" aria-label="Cerrar ayuda" @click="cerrar">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>
      </div>

      <div v-if="mensajeErrorAdjunto" class="sali-aviso sali-aviso-voz" role="status">
        {{ mensajeErrorAdjunto }}
      </div>
      <div v-if="capturandoVista" class="sali-aviso" role="status">
        Preparando la vista previa; no se enviará hasta que mandes el mensaje.
      </div>
      <div ref="contenedorMensajes" class="sali-mensajes" aria-live="polite">
        <div v-if="mensajes.length === 0" class="sali-bienvenida">
          {{ nombreSaludo }} ¿En qué te puedo ayudar?
        </div>
        <div
          v-for="(mensaje, indice) in mensajes"
          :key="indice"
          class="sali-mensaje"
          :class="mensaje.rol"
        >
          <div v-html="renderizarMensaje(mensaje)"></div>
          <img
            v-if="mensaje.archivoUrl"
            class="sali-imagen-mensaje"
            :src="mensaje.archivoUrl"
            :alt="`Imagen adjunta: ${mensaje.archivoNombre || 'archivo'}`"
          />
          <span v-else-if="mensaje.archivoNombre" class="sali-archivo-mensaje">
            Archivo: {{ mensaje.archivoNombre }}
          </span>
          <img
            v-if="mensaje.imagenGeneradaUrl"
            class="sali-imagen-mensaje"
            :src="mensaje.imagenGeneradaUrl"
            alt="Imagen generada por Burbujita"
            loading="lazy"
          />
          <a
            v-if="mensaje.imagenGeneradaUrl"
            class="sali-descargar-imagen"
            :href="mensaje.imagenGeneradaUrl"
            :download="mensaje.imagenGeneradaNombre"
          >
            Guardar imagen
          </a>
        </div>
        <div v-if="enviando" class="sali-cargando" aria-live="polite">
          <div class="lavadora-cargando" aria-hidden="true">
            <span class="lavadora-burbuja burbuja-uno"></span>
            <span class="lavadora-burbuja burbuja-dos"></span>
            <div class="lavadora-panel">
              <span class="lavadora-luz"></span>
              <span class="lavadora-ranura"></span>
            </div>
            <div class="lavadora-tambor"><span class="lavadora-agua">◔</span></div>
            <span class="lavadora-ojo ojo-uno"></span>
            <span class="lavadora-ojo ojo-dos"></span>
            <span class="lavadora-sonrisa"></span>
          </div>
          <div>
            <strong>{{ fraseCarga }}</strong>
            <span>Un momento, estoy revisando la información.</span>
          </div>
        </div>
        <div v-if="cargandoModeloVoz" class="sali-cargando sali-cargando-voz" aria-live="polite">
          <div class="lavadora-cargando" aria-hidden="true">
            <span class="lavadora-burbuja burbuja-uno"></span>
            <span class="lavadora-burbuja burbuja-dos"></span>
            <div class="lavadora-panel">
              <span class="lavadora-luz"></span>
              <span class="lavadora-ranura"></span>
            </div>
            <div class="lavadora-tambor"><span class="lavadora-agua">◔</span></div>
            <span class="lavadora-ojo ojo-uno"></span>
            <span class="lavadora-ojo ojo-dos"></span>
            <span class="lavadora-sonrisa"></span>
          </div>
          <div>
            <strong>Preparando el micrófono por primera vez...</strong>
            <span>Estoy descargando el reconocimiento de voz, solo pasa una vez.</span>
          </div>
        </div>
        <div v-else-if="transcribiendo" class="sali-cargando sali-cargando-voz" aria-live="polite">
          <div class="lavadora-cargando" aria-hidden="true">
            <span class="lavadora-burbuja burbuja-uno"></span>
            <span class="lavadora-burbuja burbuja-dos"></span>
            <div class="lavadora-panel">
              <span class="lavadora-luz"></span>
              <span class="lavadora-ranura"></span>
            </div>
            <div class="lavadora-tambor"><span class="lavadora-agua">◔</span></div>
            <span class="lavadora-ojo ojo-uno"></span>
            <span class="lavadora-ojo ojo-dos"></span>
            <span class="lavadora-sonrisa"></span>
          </div>
          <div>
            <strong>Transcribiendo tu audio...</strong>
            <span>Un momento, ya casi está listo.</span>
          </div>
        </div>
      </div>
      <div v-if="archivoAdjunto" class="sali-adjunto-pendiente" :title="archivoAdjunto.name">
        <img
          v-if="archivoPreviewUrl"
          class="sali-adjunto-vista"
          :src="archivoPreviewUrl"
          :alt="esCapturaAdjunta ? 'Captura adjunta' : 'Vista previa del archivo adjunto'"
        />
        <div class="sali-adjunto-detalle">
          <strong>{{ archivoAdjunto.name }}</strong>
        </div>
        <button class="sali-adjunto-quitar" type="button" aria-label="Quitar archivo adjunto" @click="quitarAdjunto">
          <ion-icon :icon="closeOutline" />
        </button>
      </div>
      <form class="sali-form" @submit.prevent="enviar(false)">
        <div class="sali-adjuntos">
          <button
            class="sali-adjuntar"
            type="button"
            :disabled="enviando || capturandoVista"
            :aria-expanded="menuAdjuntosAbierto"
            aria-label="Adjuntar archivo o capturar pantalla"
            title="Adjuntar"
            @click="menuAdjuntosAbierto = !menuAdjuntosAbierto"
          >
            <ion-icon :icon="addOutline" />
          </button>
          <div v-if="menuAdjuntosAbierto" class="sali-adjuntos-menu" role="menu">
            <button type="button" role="menuitem" @click="abrirSelectorImagen">
              <ion-icon :icon="imageOutline" /> Imagen
            </button>
            <button type="button" role="menuitem" @click="abrirSelectorArchivo">
              <ion-icon :icon="documentAttachOutline" /> PDF o documento
            </button>
            <button type="button" role="menuitem" @click="capturarVistaActual">
              <ion-icon :icon="cameraOutline" /> Capturar pantalla
            </button>
          </div>
          <input
            ref="selectorImagen"
            class="sali-selector-archivo"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            @change="seleccionarAdjunto"
          />
          <input
            ref="selectorDocumento"
            class="sali-selector-archivo"
            type="file"
            accept=".pdf,.docx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            @change="seleccionarAdjunto"
          />
        </div>
        <textarea
          ref="entradaTexto"
          v-model="pregunta"
          class="sali-input"
          maxlength="2000"
          placeholder="Pregunta o adjunta un archivo"
          @keydown.enter.exact.prevent="enviar(false)"
        ></textarea>
        <button
          v-if="microfonoDisponible"
          class="sali-mic"
          :class="{ activo: escuchando || reproduciendoVoz }"
          type="button"
          :disabled="transcribiendo || cargandoModeloVoz || capturandoVista"
          :title="reproduciendoVoz ? 'Interrumpir respuesta y hablar' : (conversacionPorVoz ? 'Finalizar conversación por voz' : 'Hablar')"
          :aria-label="reproduciendoVoz ? 'Interrumpir respuesta y hablar' : (conversacionPorVoz ? 'Finalizar conversación por voz' : 'Hablar con el micrófono')"
          @click="controlarMicrofono"
        >
          <ion-icon :icon="reproduciendoVoz ? pauseOutline : (escuchando ? micOffOutline : micOutline)" />
        </button>
        <button
          class="sali-enviar"
          type="submit"
          :disabled="enviando || capturandoVista || (!pregunta.trim() && !archivoAdjunto)"
          :aria-label="archivoAdjunto ? 'Enviar pregunta y archivo' : 'Enviar pregunta'"
        >
          <ion-icon :icon="sendOutline" />
        </button>
      </form>
    </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { 
  addOutline, cameraOutline, closeOutline, contractOutline,
  documentAttachOutline, expandOutline, imageOutline, micOffOutline, micOutline,
  pauseOutline, sendOutline
} from 'ionicons/icons'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import { useSesion } from '@/composables/useSesion'
import { useAccesoOperativo } from '@/composables/useAccesoOperativo'
import { getApiBaseUrl } from '@/composables/useApiConfig'
import { obtenerTranscriptor, decodificarAudioParaWhisper } from '@/composables/useTranscripcionLocal'
import { useOrdenes, type Orden } from '@/composables/useOrdenes'
import { useApariencia } from '@/composables/useApariencia'

type Mensaje = {
  rol: 'user' | 'assistant'
  texto: string
  archivoNombre?: string
  archivoUrl?: string
  imagenGeneradaUrl?: string
  imagenGeneradaNombre?: string
}

const extraerFechaEntregaSolicitada = (texto: string): string | null => {
  const normalizado = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const meses: Record<string, number> = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 }
  const fechaLarga = normalizado.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})\b/)
  if (fechaLarga) {
    const [, diaTexto, mesTexto, anioTexto] = fechaLarga
    const dia = Number(diaTexto); const anio = Number(anioTexto); const mes = meses[mesTexto]
    const fecha = new Date(anio, mes, dia)
    if (fecha.getFullYear() === anio && fecha.getMonth() === mes && fecha.getDate() === dia) return `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
  }
  const fechaNumerica = normalizado.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/)
  if (!fechaNumerica) return null
  const anio = Number(fechaNumerica[1] || fechaNumerica[6]); const mes = Number(fechaNumerica[2] || fechaNumerica[5]); const dia = Number(fechaNumerica[3] || fechaNumerica[4])
  const fecha = new Date(anio, mes - 1, dia)
  return fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia ? `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}` : null
}

const aplicarEdicionesPdfOrden = (orden: Orden, texto: string) => {
  const cambios: string[] = []
  const personalizada: Orden = { ...orden, items: orden.items.map((item) => ({ ...item })) }
  const valor = (campo: string) => {
    const match = texto.match(new RegExp(`${campo}\\s+(?:a|por|como|:|es)\\s*["“]?(.+?)["”]?(?=\\s*(?:,|;|$|\\by\\s+(?:el|la|los|las|su|sus|tel[eé]fono|correo|fecha|hora|cantidad|detalles|estado|m[eé]todo|descuento|subtotal|total|monto|pago|servicio)\\b))`, 'i'))
    return match?.[1]?.trim().replace(/[.!?]+$/, '').trim() || null
  }
  const nombre = valor('(?:nombre\\s+(?:del\\s+)?cliente|cliente)')
  if (nombre) { personalizada.nombreCliente = nombre; cambios.push('cliente') }
  const telefono = valor('tel[eé]fono')
  if (telefono) {
    if (telefono.trim().startsWith('+')) personalizada.codigoPais = ''
    personalizada.telefono = telefono.replace(/[\s-]/g, '')
    cambios.push('teléfono')
  }
  const correo = valor('(?:correo(?:\\s+electr[oó]nico)?|email)')
  if (correo) { personalizada.correo = correo; cambios.push('correo') }
  const fechaEntrega = /fecha\s+de\s+entrega|entrega/i.test(texto) ? extraerFechaEntregaSolicitada(texto) : null
  if (fechaEntrega) { personalizada.fechaEntrega = fechaEntrega; personalizada.fechaEntregaActiva = true; cambios.push('fecha de entrega') }
  const hora = valor('hora(?:\\s+de\\s+entrega)?')
  if (hora) { personalizada.horaEntrega = hora; cambios.push('hora de entrega') }
  const prendasTexto = valor('(?:cantidad\\s+de\\s+prendas|prendas\\s+recibidas)')
  if (prendasTexto && Number.isFinite(Number(prendasTexto))) { personalizada.cantidadPrendas = Math.max(0, Number(prendasTexto)); cambios.push('cantidad de prendas') }
  const detalles = valor('detalles?\\s+(?:de\\s+)?prendas')
  if (detalles) { personalizada.detallesPrendas = detalles; cambios.push('detalles de prendas') }
  const numero = valor('(?:n[uú]mero\\s+de\\s+(?:la\\s+)?orden|n[uú]mero\\s+de\\s+factura)')
  if (numero) { personalizada.numero = numero.replace(/^#/, ''); cambios.push('número de orden en el PDF') }
  const fechaCreacion = texto.match(/fecha\s+de\s+(?:creaci[oó]n|orden)[^0-9]*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4})/i)
  if (fechaCreacion) {
    const parsed = extraerFechaEntregaSolicitada(fechaCreacion[1])
    if (parsed) { personalizada.createdAt = parsed; cambios.push('fecha de creación') }
  }
  const estadoPago = valor('estado\\s+de\\s+pago')
  if (estadoPago) {
    const estadoNormalizado = estadoPago.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (/pagad/.test(estadoNormalizado)) personalizada.estadoPago = 'pagado'
    else if (/anticipo/.test(estadoNormalizado)) personalizada.estadoPago = 'anticipo'
    else if (/por cobrar|pendiente/.test(estadoNormalizado)) personalizada.estadoPago = 'porCobrar'
    else personalizada.estadoPago = estadoPago as Orden['estadoPago']
    cambios.push('estado de pago')
  }
  const metodoPago = valor('m[eé]todo\\s+de\\s+pago')
  if (metodoPago) {
    const metodoNormalizado = metodoPago.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (/tarjeta/.test(metodoNormalizado)) personalizada.metodoPago = 'tarjeta'
    else if (/transferencia/.test(metodoNormalizado)) personalizada.metodoPago = 'transferencia'
    else if (/efectivo/.test(metodoNormalizado)) personalizada.metodoPago = 'efectivo'
    cambios.push('método de pago')
  }
  const estadoOrden = valor('estado(?:\\s+(?:de\\s+)?(?:la\\s+)?orden)')
  if (estadoOrden) {
    const normalizado = estadoOrden.toLowerCase().replace(/[\s-]+/g, '_')
    const estados: Record<string, Orden['estado']> = { pendiente: 'pendiente', 'en_proceso': 'en_proceso', proceso: 'en_proceso', listo: 'listo', entregado: 'entregado', cerrada: 'cerrada', cancelada: 'cancelada' }
    if (estados[normalizado]) { personalizada.estado = estados[normalizado]; cambios.push('estado de la orden') }
  }
  const recibido = texto.match(/(?:monto\s+recibido|pago\s+recibido)\s+(?:a|por|de|:|es)\s*\$?([\d]+(?:[.,]\d{1,2})?)/i)
  if (recibido) { personalizada.montoRecibido = Number(recibido[1].replace(',', '.')); cambios.push('monto recibido') }
  const itemAgregado = texto.match(/agrega(?:r)?\s+(?:un\s+)?servicio\s+(.+?)\s+cantidad\s+(\d+)\s+precio\s+\$?([\d]+(?:[.,]\d{1,2})?)/i)
  if (itemAgregado) {
    personalizada.items.push({ id: `pdf-${Date.now()}`, nombre: itemAgregado[1].trim(), cantidad: Number(itemAgregado[2]), precio: Number(itemAgregado[3].replace(',', '.')), unidad: 'unidad', nota: '' })
    cambios.push('servicio agregado')
  }
  const itemEliminado = texto.match(/(?:elimina|eliminar|quita|quitar|borra|borrar)\s+(?:el\s+)?(?:servicio|art[ií]culo)\s*#?(\d+)/i)
  if (itemEliminado) {
    const indice = Number(itemEliminado[1]) - 1
    if (indice >= 0 && indice < personalizada.items.length) { personalizada.items.splice(indice, 1); cambios.push(`servicio ${indice + 1} eliminado`) }
  }
  const campoServicio = (campo: string) => texto.match(new RegExp(`(?:${campo}\\s+(?:del\\s+)?(?:servicio|art[ií]culo)\\s*#?(\\d+)|(?:servicio|art[ií]culo)\\s*#?(\\d+)\\s+${campo})\\s+(?:a|por|como|:|es)\\s*([^,;]+)`, 'i'))
  const nombreServicio = campoServicio('nombre')
  const cantidadServicio = campoServicio('cantidad')
  const precioServicio = campoServicio('precio')
  for (const [match, campo] of [[nombreServicio, 'nombre'], [cantidadServicio, 'cantidad'], [precioServicio, 'precio']] as const) {
    if (!match) continue
    const indice = Number(match[1] || match[2]) - 1
    const item = personalizada.items[indice]
    if (!item) continue
    const nuevoValor = match[3].trim().replace(/[.!?]+$/, '')
    if (campo === 'nombre') item.nombre = nuevoValor
    else {
      const numero = Number(nuevoValor.replace('$', '').replace(',', '.'))
      if (!Number.isFinite(numero) || numero < 0) continue
      if (campo === 'cantidad') item.cantidad = numero
      else item.precio = numero
    }
    cambios.push(`${campo} del servicio ${indice + 1}`)
  }
  const descuento = texto.match(/descuento\s+(?:a|por|de|:|es)\s*\$?([\d]+(?:[.,]\d{1,2})?)/i)
  const subtotalSolicitado = texto.match(/subtotal\s+(?:a|por|de|:|es)\s*\$?([\d]+(?:[.,]\d{1,2})?)/i)
  const totalSolicitado = texto.match(/total\s+(?:a|por|de|:|es)\s*\$?([\d]+(?:[.,]\d{1,2})?)/i)
  if (subtotalSolicitado) { personalizada.subtotal = Number(subtotalSolicitado[1].replace(',', '.')); cambios.push('subtotal') }
  if (descuento) { personalizada.total = Math.max(0, personalizada.subtotal - Number(descuento[1].replace(',', '.'))); cambios.push('descuento') }
  if (totalSolicitado) { personalizada.total = Number(totalSolicitado[1].replace(',', '.')); cambios.push('total') }
  if (cambios.some((cambio) => /servicio \d+|servicio.*(?:eliminado|agregado)/.test(cambio))) {
    const descuentoActual = Math.max(0, Number(orden.subtotal) - Number(orden.total))
    personalizada.subtotal = personalizada.items.reduce((suma, item) => suma + (Number(item.precio) || 0) * (Number(item.cantidad) || 0), 0)
    personalizada.total = Math.max(0, personalizada.subtotal - descuentoActual)
    if (descuento) personalizada.total = Math.max(0, personalizada.subtotal - Number(descuento[1].replace(',', '.')))
    if (totalSolicitado) personalizada.total = Number(totalSolicitado[1].replace(',', '.'))
  }
  return { orden: personalizada, cambios }
}

const { usuarioActual, rol, esAdministrador } = useSesion()
const { apariencia } = useApariencia()
const { funcionesBloqueadas } = useAccesoOperativo()
const asistenteBloqueado = computed(() => !esAdministrador.value && funcionesBloqueadas.value)
const { ordenes, cargarOrdenes } = useOrdenes()
const route = useRoute()
const router = useRouter()
const abierto = ref(false)
const lateral = ref(false)
const ladoLateral = ref<'izquierda' | 'derecha'>('derecha')
const pregunta = ref('')
const enviando = ref(false)
const mensajes = ref<Mensaje[]>([])
const selectorImagen = ref<HTMLInputElement | null>(null)
const selectorDocumento = ref<HTMLInputElement | null>(null)
const archivoAdjunto = ref<File | null>(null)
const archivoPreviewUrl = ref<string | null>(null)
const esCapturaAdjunta = ref(false)
const capturandoVista = ref(false)
const menuAdjuntosAbierto = ref(false)
const mensajeErrorAdjunto = ref('')
const urlsTemporales = new Set<string>()
const ultimaOrdenPdf = ref<Orden | null>(null)
const contenedorMensajes = ref<HTMLElement | null>(null)
const entradaTexto = ref<HTMLTextAreaElement | null>(null)
const altoViewportChat = ref(0)
const desplazamientoViewportChat = ref(0)
const estiloViewportChat = computed(() => ({
  '--sali-alto-visible': `${altoViewportChat.value || window.innerHeight}px`,
  '--sali-desplazamiento-superior': `${desplazamientoViewportChat.value}px`,
  '--sali-acento': apariencia.appShellHeaderColor,
}))
const nombreUsuario = computed(() => usuarioActual.value?.nombre || 'Usuario')
const nombreSaludo = computed(() =>
  nombreUsuario.value !== 'Usuario' ? `¡Hola, ${nombreUsuario.value}!` : '¡Hola!',
)
const nombresVistas: Record<string, string> = {
  '/tabs/home': 'Vender',
  '/tabs/principal': 'Principal',
  '/tabs/ordenes': 'Órdenes',
  '/tabs/calendario': 'Calendario de entregas',
  '/tabs/clientes': 'Clientes',
  '/tabs/reportes': 'Caja y Reportes',
  '/tabs/configuracion': 'Configuración',
  '/tabs/equipo': 'Equipo',
  '/tabs/inventario': 'Inventario',
  '/tabs/productos': 'Catálogo',
  '/tabs/promociones': 'Promociones',
  '/tabs/horarios': 'Horarios',
  '/tabs/tareas': 'Tareas',
  '/tabs/depositos': 'Depósitos',
  '/tabs/facturas': 'Facturas',
  '/tabs/guia': 'Guía',
}
const vistaActual = computed(() => ({
  ruta: route.path,
  nombre: nombresVistas[route.path] || 'una sección de la aplicación',
}))
const frasesCarga = [
  'Buscando entre las prendas...',
  'Dando una vuelta a la información...',
  'Enjuagando los datos para darte una respuesta clara...',
  'Consultando el estado del negocio...',
  'Organizando los detalles de la lavandería...',
  'Buscando la mejor respuesta para ti...',
  'Sacando los datos del tambor...',
  'Doblando la información importante...',
  'Verificando cada detalle...',
  'Casi listo, sigo revisando...',
]
const fraseCarga = ref(frasesCarga[0])
let temporizadorFraseCarga: ReturnType<typeof setInterval> | null = null

// Efecto breve de tres burbujas al abrir el asistente. Se genera con Web Audio
// para no depender de un archivo externo y solo se ejecuta tras un toque del usuario.
let contextoSonidoBurbujas: AudioContext | null = null
const reproducirBurbujas = () => {
  if (typeof window === 'undefined') return

  try {
    contextoSonidoBurbujas ??= new AudioContext()
    const contexto = contextoSonidoBurbujas
    void contexto.resume()

    const inicio = contexto.currentTime
    ;[0, 0.13, 0.26].forEach((retraso, indice) => {
      const oscilador = contexto.createOscillator()
      const volumen = contexto.createGain()
      const momento = inicio + retraso
      const duracion = 0.1

      oscilador.type = 'sine'
      oscilador.frequency.setValueAtTime(580 + indice * 65, momento)
      oscilador.frequency.exponentialRampToValueAtTime(165 + indice * 20, momento + duracion)
      volumen.gain.setValueAtTime(0.0001, momento)
      volumen.gain.exponentialRampToValueAtTime(0.1, momento + 0.012)
      volumen.gain.exponentialRampToValueAtTime(0.0001, momento + duracion)

      oscilador.connect(volumen)
      volumen.connect(contexto.destination)
      oscilador.start(momento)
      oscilador.stop(momento + duracion)
    })
  } catch {
    // Algunos entornos no permiten Web Audio; abrir el chat sigue funcionando.
  }
}

// El escritorio muestra las respuestas sin sintetizar voz.
const reproduciendoVoz = ref(false)
const conversacionPorVoz = ref(false)
const detenerVoz = () => {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  reproduciendoVoz.value = false
}

// --- Render de mensajes con soporte de Markdown ---
const md = new MarkdownIt({
  breaks: true,
  linkify: true,
})

// Algunas respuestas de la IA traen tablas con la fila separadora (|---|---|)
// ausente, incompleta o mal formada. Si eso ocurre, el navegador no la reconoce
// como una tabla real y se pierden las líneas de columnas/filas. Esta función
// detecta bloques de líneas con "|" y, si la segunda línea no es un separador
// válido para el número de columnas detectado, la inserta o corrige.
const repararTablasMarkdown = (texto: string): string => {
  const lineas = texto.split('\n')
  const resultado: string[] = []
  let i = 0

  const contarColumnas = (fila: string) =>
    fila.split('|').map((celda) => celda.trim()).filter((celda) => celda !== '').length

  while (i < lineas.length) {
    const linea = lineas[i]
    if (linea.includes('|') && lineas[i + 1]?.includes('|')) {
      const bloque: string[] = [linea]
      let j = i + 1
      while (j < lineas.length && lineas[j].includes('|')) {
        bloque.push(lineas[j])
        j += 1
      }
      if (bloque.length >= 2) {
        const columnas = Math.max(...bloque.map(contarColumnas))
        const filaSeparador = bloque[1]
        const separadorValido =
          /^\s*\|?(\s*:?-{1,}:?\s*\|)+\s*:?-{0,}:?\s*\|?\s*$/.test(filaSeparador) &&
          contarColumnas(filaSeparador) >= columnas - 1
        if (!separadorValido && columnas > 0) {
          const nuevoSeparador = `|${Array(columnas).fill('---').join('|')}|`
          bloque.splice(1, 0, nuevoSeparador)
        }
        if (resultado.length && resultado[resultado.length - 1].trim() !== '') resultado.push('')
        resultado.push(...bloque)
        resultado.push('')
        i = j
        continue
      }
    }
    resultado.push(linea)
    i += 1
  }

  return resultado.join('\n')
}

const renderizarMensaje = (mensaje: Mensaje) => {
  if (mensaje.rol === 'assistant') {
    return DOMPurify.sanitize(md.render(repararTablasMarkdown(mensaje.texto)))
  }
  return DOMPurify.sanitize(md.utils.escapeHtml(mensaje.texto).replace(/\n/g, '<br>'))
}

const actualizarFraseCarga = () => {
  const opciones = frasesCarga.filter((frase) => frase !== fraseCarga.value)
  fraseCarga.value = opciones[Math.floor(Math.random() * opciones.length)]
}

const detenerFrasesCarga = () => {
  if (temporizadorFraseCarga) clearInterval(temporizadorFraseCarga)
  temporizadorFraseCarga = null
}

const desplazarAlFinal = async () => {
  await nextTick()
  requestAnimationFrame(() => {
    const contenedor = contenedorMensajes.value
    if (contenedor) contenedor.scrollTo({ top: contenedor.scrollHeight, behavior: 'smooth' })
  })
}

const enfocarEntrada = async () => {
  await nextTick()
  entradaTexto.value?.focus()
}

const abrir = () => {
  if (asistenteBloqueado.value) return
  reproducirBurbujas()
  abierto.value = true
  void enfocarEntrada()
}

const manejarBotonBurbujita = () => {
  abrir()
}

const cerrar = () => {
  // Permitir cerrar incluso cuando está enviando (para poder cerrar si tarda mucho)
  conversacionPorVoz.value = false
  cancelarEnvioVoz = true
  detenerVoz()
  detenerMicrofono()
  enviando.value = false
  abierto.value = false
  lateral.value = false
}

const actualizarEspacioLateral = () => {
  const activo = lateral.value && abierto.value
  const raiz = document.documentElement
  raiz.classList.toggle('sali-lateral-activo', activo)
  raiz.classList.toggle('sali-lateral-izquierdo', activo && ladoLateral.value === 'izquierda')
  raiz.classList.toggle('sali-lateral-derecho', activo && ladoLateral.value === 'derecha')
}

const alternarLateral = () => {
  lateral.value = !lateral.value
  abierto.value = true
  void enfocarEntrada()
}

const colocarEnLateral = (lado: 'izquierda' | 'derecha') => {
  ladoLateral.value = lado
  lateral.value = true
  abierto.value = true
  void enfocarEntrada()
}

const restaurarEnMovil = () => {
  if (window.innerWidth <= 700) lateral.value = false
}

// En Android el teclado puede cubrir los elementos fixed. visualViewport contiene
// el alto realmente visible, por lo que el chat se mantiene completo sobre él.
const actualizarViewportChat = () => {
  const viewport = window.visualViewport
  altoViewportChat.value = Math.round(viewport?.height ?? window.innerHeight)
  desplazamientoViewportChat.value = Math.round(viewport?.offsetTop ?? 0)
}

const normalizarLlamado = (texto: string) => texto
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[¿?¡!.,;:]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

const EXTENSIONES_ADJUNTAS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'pdf', 'docx', 'xlsx'
])
const LIMITE_ADJUNTO_BYTES = 5 * 1024 * 1024

const crearUrlTemporal = (archivo: Blob) => {
  const url = URL.createObjectURL(archivo)
  urlsTemporales.add(url)
  return url
}

const esArchivoImagen = (archivo: File) =>
  /\.(?:jpe?g|png|webp)$/i.test(archivo.name)

const quitarAdjunto = () => {
  const url = archivoPreviewUrl.value
  if (url && !mensajes.value.some((mensaje) => mensaje.archivoUrl === url)) {
    URL.revokeObjectURL(url)
    urlsTemporales.delete(url)
  }
  archivoAdjunto.value = null
  archivoPreviewUrl.value = null
  esCapturaAdjunta.value = false
  mensajeErrorAdjunto.value = ''
}

const establecerAdjunto = (archivo: File, esCaptura = false) => {
  const extension = archivo.name.split('.').pop()?.toLowerCase() || ''
  if (!EXTENSIONES_ADJUNTAS.has(extension)) {
    mensajeErrorAdjunto.value = 'Ese formato no está permitido. Usa PDF, una imagen, DOCX o XLSX.'
    return false
  }
  if (archivo.size > LIMITE_ADJUNTO_BYTES) {
    mensajeErrorAdjunto.value = 'El archivo supera el límite de 5 MB.'
    return false
  }

  quitarAdjunto()
  archivoAdjunto.value = archivo
  esCapturaAdjunta.value = esCaptura
  if (esArchivoImagen(archivo)) archivoPreviewUrl.value = crearUrlTemporal(archivo)
  menuAdjuntosAbierto.value = false
  return true
}

const seleccionarAdjunto = (evento: Event) => {
  const selector = evento.target as HTMLInputElement
  const archivo = selector.files?.[0]
  selector.value = ''
  if (archivo) establecerAdjunto(archivo)
}

const abrirSelectorImagen = () => {
  menuAdjuntosAbierto.value = false
  selectorImagen.value?.click()
}

const abrirSelectorArchivo = () => {
  menuAdjuntosAbierto.value = false
  selectorDocumento.value?.click()
}

const capturarVistaActual = async () => {
  menuAdjuntosAbierto.value = false
  if (capturandoVista.value || enviando.value) return
  if (archivoAdjunto.value) {
    mensajeErrorAdjunto.value = 'Quita el archivo adjunto antes de capturar la pantalla.'
    return
  }

  capturandoVista.value = true
  mensajeErrorAdjunto.value = ''
  try {
    const area = document.body
    const ancho = document.documentElement.clientWidth || window.innerWidth
    const alto = document.documentElement.clientHeight || window.innerHeight
    if (!ancho || !alto) {
      throw new Error('No encontré una pantalla visible para capturar.')
    }
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(area, {
      backgroundColor: '#ffffff',
      foreignObjectRendering: true,
      height: alto,
      logging: false,
      onclone: (documentoClonado) => {
        documentoClonado.querySelectorAll('.sali-capa, .asistente-sali').forEach((elemento) => elemento.remove())
      },
      scale: Math.min(1, 1400 / ancho),
      useCORS: true,
      width: ancho,
      windowHeight: alto,
      windowWidth: ancho,
    })
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.72)
    })
    if (!blob) throw new Error('No se pudo preparar la vista previa de la captura.')
    const captura = new File([blob], 'captura-vista.jpg', { type: 'image/jpeg' })
    if (!establecerAdjunto(captura, true)) return
  } catch (error) {
    mensajeErrorAdjunto.value = error instanceof Error
      ? error.message
      : 'No se pudo capturar la vista actual.'
  } finally {
    capturandoVista.value = false
  }
}

const solicitaCaptura = (texto: string) => {
  const normalizado = normalizarLlamado(texto)
  const mencionaVista = /\b(?:pantalla|vista|seccion|aplicacion|app)\b/.test(normalizado)
  const pideCaptura = /^(?:(?:por favor|burbujita)\s+)?(?:captura|capturar|toma|tomar|mira|mirar|revisa|revisar|analiza|analizar|observa|observar)\b/.test(normalizado)
  const pideCapturaDirecta = /^(?:toma|tomar|haz|hacer|saca|sacar)\s+(?:una\s+)?(?:captura|pantallazo)\b/.test(normalizado)
  const preguntaPorVista = /\bque\s+(?:ves|aparece)\s+en\s+(?:mi\s+)?(?:pantalla|vista|app)\b/.test(normalizado)
  return pideCapturaDirecta || (pideCaptura && mencionaVista) || preguntaPorVista
}

const extraerPromptImagen = (texto: string): string | null => {
  const comando = texto.match(
    /^(?:(?:por favor|quiero que)\s+)?(?:genera(?:r|s)?|generes|crea(?:r|s)?|crees|dibuja(?:r|s)?|dibujes|ilustra(?:r|s)?|ilustres|haz(?:me)?)\s+(?:me\s+)?(?:una?\s+)?(?:imagen|ilustraci[oó]n|dibujo|foto)(?:\s+(?:de|del|sobre|para))?\s*([\s\S]*)$/i,
  )
  const solicitud = texto.match(
    /^quiero\s+(?:una?\s+)?(?:imagen|ilustraci[oó]n|dibujo|foto)(?:\s+(?:de|del|sobre|para))?\s*([\s\S]*)$/i,
  )
  if (comando) return comando[1].trim()
  if (solicitud) return solicitud[1].trim()
  return null
}

const solicitaAbrirGuia = (texto: string) => {
  const normalizado = normalizarLlamado(texto)
  const accionNavegacion = /\b(abre|abrir|llevame|lleva|ir|ve|vamos|entra|muestra|mostrar|consultar|consulta|buscar|busca|quiero ver|quiero abrir|quiero ir|navega|redirige)\b/
  return accionNavegacion.test(normalizado) && /\b(guia|ayuda|tutorial(?:es)?)\b/.test(normalizado)
}

// Frases con las que el usuario da por terminada la conversación. Al detectarlas,
// Burbujita se despide y cierra el chat (y detiene la conversación por voz si estaba activa).
const FRASES_DESPEDIDA = new Set([
  'gracias', 'muchas gracias', 'listo gracias', 'ok gracias', 'esta bien gracias',
  'de acuerdo gracias', 'vale gracias', 'perfecto gracias',
  'eso es todo', 'eso seria todo', 'eso era todo', 'eso es todo gracias',
  'es todo', 'es todo gracias', 'nada mas gracias', 'nada mas',
  'ya esta gracias', 'ya fue todo', 'listo eso es todo', 'eso nomas', 'eso no mas',
])

const esFraseDespedida = (texto: string) => FRASES_DESPEDIDA.has(normalizarLlamado(texto))

const FRASES_INTERRUMPIR = new Set([
  'para', 'parate', 'detente', 'deten', 'cancela', 'callate', 'silencio',
  'termina', 'deten la conversacion', 'termina la conversacion'
])

const esFraseInterrupcion = (texto: string) => FRASES_INTERRUMPIR.has(normalizarLlamado(texto))

// Whisper puede convertir silencios muy cortos o el eco del altavoz en estas
// palabras. En conversación por voz se ignoran para conservar la escucha.
const TRANSCRIPCIONES_DE_SILENCIO = new Set([
  'adios', 'adio', 'gracias por ver', 'subtitulos realizados por la comunidad de amara org'
])

const esTranscripcionDeSilencio = (texto: string) =>
  TRANSCRIPCIONES_DE_SILENCIO.has(normalizarLlamado(texto))

// `esPorVoz` determina si la consulta proviene del micrófono
const enviar = async (esPorVoz = false) => {
  const archivoEnviado = archivoAdjunto.value
  const textoUsuario = pregunta.value.trim()
  const texto = textoUsuario || (archivoEnviado ? 'Analiza el archivo adjunto y resume su contenido.' : '')
  if (!texto || enviando.value || capturandoVista.value) return
  detenerVoz()
  detenerMicrofono()

  if (!archivoEnviado && solicitaCaptura(texto)) {
    await capturarVistaActual()
    return
  }
  const promptImagen = archivoEnviado ? null : extraerPromptImagen(texto)

  if (esPorVoz && esFraseInterrupcion(texto)) {
    pregunta.value = ''
    detenerVoz()
    return
  }

  // Si el usuario se está despidiendo, Burbujita responde brevemente y cierra el chat,
  // deteniendo por completo la conversación (por texto o por voz).
  if (!archivoEnviado && esFraseDespedida(texto)) {
    const despedida = '¡De nada! 🫧 Que tengas un buen día.'
    mensajes.value.push({ rol: 'user', texto })
    mensajes.value.push({ rol: 'assistant', texto: despedida })
    pregunta.value = ''
    void desplazarAlFinal()

      setTimeout(() => cerrar(), 600)
    return
  }

  const historial = mensajes.value.slice(-12)
  menuAdjuntosAbierto.value = false
  const archivoUrl = archivoEnviado && esArchivoImagen(archivoEnviado)
    ? archivoPreviewUrl.value || crearUrlTemporal(archivoEnviado)
    : undefined
  mensajes.value.push({
    rol: 'user',
    texto: textoUsuario || (esCapturaAdjunta.value ? '' : texto),
    archivoNombre: archivoEnviado?.name,
    archivoUrl: archivoUrl || undefined,
  })
  pregunta.value = ''
  quitarAdjunto()
  enviando.value = true
  try {
    if (!archivoEnviado && solicitaAbrirGuia(texto)) {
      const respuestaGuia = 'Te llevo a la Guía, donde podrás consultar la información y los tutoriales de la aplicación.'
      mensajes.value.push({ rol: 'assistant', texto: respuestaGuia })
      await router.push('/tabs/guia')
      return
    }

    if (promptImagen !== null) {
      if (!promptImagen) {
        mensajes.value.push({
          rol: 'assistant',
          texto: 'Claro. Dime qué imagen quieres que cree y con qué estilo.',
        })
        return
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 180000)
      try {
        const respuesta = await fetch(`${getApiBaseUrl()}/ayuda-ia/imagen`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: promptImagen }),
          signal: controller.signal,
        })
        if (!respuesta.ok) {
          const datos = await respuesta.json()
          throw new Error(datos?.error || 'No se pudo generar la imagen.')
        }
        const blob = await respuesta.blob()
        if (!blob.type.startsWith('image/')) {
          throw new Error('El servicio no devolvió una imagen válida.')
        }
        const textoImagen = 'Aquí está la imagen que pediste.'
        let extensionImagen = 'png'
        if (blob.type === 'image/jpeg') extensionImagen = 'jpg'
        else if (blob.type === 'image/webp') extensionImagen = 'webp'
        mensajes.value.push({
          rol: 'assistant',
          texto: textoImagen,
          imagenGeneradaUrl: crearUrlTemporal(blob),
          imagenGeneradaNombre: `burbujita-imagen.${extensionImagen}`,
        })
      } finally {
        clearTimeout(timeoutId)
      }
      return
    }

    const solicitudPdf = !archivoEnviado && /\b(pdf|documento|archivo)\b/i.test(texto)
    const solicitudNumeroOrden = texto.match(/\borden(?:\s*(?:n(?:u|ú)mero)?\.?)?\s*#?\s*(\d{1,8})\b/i)
    const edicionPdf = ultimaOrdenPdf.value ? aplicarEdicionesPdfOrden(ultimaOrdenPdf.value, texto) : null
    const intencionDeEditarPdf = /\b(cambia|cambiar|modifica|modificar|edita|editar|pon|poner|ajusta|ajustar|quita|quitar|elimina|eliminar)\b/i.test(texto)
    if (!archivoEnviado && !solicitudPdf && ultimaOrdenPdf.value && edicionPdf?.cambios.length) {
      ultimaOrdenPdf.value = edicionPdf.orden
      const respuestaEdicion = `Listo. Para el PDF de la orden ${ultimaOrdenPdf.value.numero} ajusté: ${edicionPdf.cambios.join(', ')}. La orden guardada no se modifica. Pídeme el PDF de nuevo cuando quieras descargarlo.`
      mensajes.value.push({ rol: 'assistant', texto: respuestaEdicion })
      return
    }
    if (!archivoEnviado && !solicitudPdf && ultimaOrdenPdf.value && intencionDeEditarPdf) {
      const respuestaAclaracion = 'Puedo personalizar para el PDF el cliente, teléfono, correo, fechas y hora, prendas, detalles, estado, pago, subtotal, descuento, total y los servicios. Indica el campo y su nuevo valor, por ejemplo: “cambia el cliente a Ana López” o “servicio 1 cantidad a 3”. La orden guardada no se modifica.'
      mensajes.value.push({ rol: 'assistant', texto: respuestaAclaracion })
      return
    }
    const solicitudPdfOrden = solicitudPdf && (solicitudNumeroOrden || ultimaOrdenPdf.value)
    if (solicitudPdfOrden) {
      await cargarOrdenes()
      const numeroSolicitado = solicitudNumeroOrden ? Number(solicitudNumeroOrden[1]) : null
      const ordenBase = numeroSolicitado
        ? ordenes.value.find((item) => Number(String(item.numero).replace(/\D/g, '')) === numeroSolicitado)
        : ultimaOrdenPdf.value
      if (!ordenBase) throw new Error('No encontré la orden. Comprueba el número e inténtalo de nuevo.')
      const mismaOrdenPendiente = ultimaOrdenPdf.value?.id === ordenBase.id
      const basePdf = mismaOrdenPendiente && ultimaOrdenPdf.value
        ? { ...ordenBase, ...ultimaOrdenPdf.value, items: ultimaOrdenPdf.value.items.map((item) => ({ ...item })) }
        : ordenBase
      const { orden: ordenPdf, cambios: cambiosPdf } = aplicarEdicionesPdfOrden(basePdf, texto)
      ultimaOrdenPdf.value = ordenPdf
      const { descargarPdfOrden } = await import('@/utils/documentosOrden')
      descargarPdfOrden(ordenPdf)
      const respuestaPdf = `Listo. Generé el PDF de la orden ${ordenPdf.numero}${cambiosPdf.length ? `. Apliqué los cambios de ${cambiosPdf.join(', ')}` : ''} y comenzó la descarga. La orden guardada no se modifica.`
      mensajes.value.push({ rol: 'assistant', texto: respuestaPdf })
      return
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 180000)
    let respuestaTexto: string
    try {
      const solicitud: RequestInit = {
        method: 'POST',
        signal: controller.signal,
      }
      if (archivoEnviado) {
        const formulario = new FormData()
        formulario.append('mensaje', texto)
        formulario.append('historial', JSON.stringify(historial))
        formulario.append('usuario', JSON.stringify({
          nombre: nombreUsuario.value,
          rol: rol.value || 'usuario',
        }))
        formulario.append('vista', JSON.stringify(vistaActual.value))
        formulario.append('archivo', archivoEnviado, archivoEnviado.name)
        solicitud.body = formulario
      } else {
        solicitud.headers = { 'Content-Type': 'application/json' }
        solicitud.body = JSON.stringify({
          mensaje: texto,
          historial,
          usuario: { nombre: nombreUsuario.value, rol: rol.value || 'usuario' },
          vista: vistaActual.value,
        })
      }
      const respuesta = await fetch(`${getApiBaseUrl()}/ayuda-ia`, solicitud)

      const datos = await respuesta.json()
      if (!respuesta.ok) throw new Error(datos?.error || 'No se pudo consultar la ayuda.')
      respuestaTexto = datos.respuesta
    } finally {
      clearTimeout(timeoutId)
    }

    mensajes.value.push({ rol: 'assistant', texto: respuestaTexto })
  } catch (error) {
    let mensajeError = 'No se pudo conectar con la ayuda.'
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        mensajeError = 'La consulta tardó demasiado. Intenta de nuevo o reformula tu pregunta.'
      } else {
        mensajeError = error.message
      }
    }
    mensajes.value.push({ rol: 'assistant', texto: mensajeError })
  } finally {
    enviando.value = false
    if (esPorVoz && conversacionPorVoz.value) reanudarConversacionPorVoz()
    void enfocarEntrada()
  }
}

// --- Micrófono: reconocimiento nativo + respaldo local con Whisper ---
const escuchando = ref(false)
const transcribiendo = ref(false)
const cargandoModeloVoz = ref(false)
const usaSpeechRecognitionNativo = ref(false)
const microfonoDisponible = ref(false)
let reconocimiento: any = null
let grabador: MediaRecorder | null = null
let fragmentosAudio: Blob[] = []
let cancelarEnvioVoz = false
// Temporizador compartido: si Burbujita está esperando activamente una respuesta
// hablada (chat abierto o conversación por invocación ya iniciada) y no escucha
// ninguna frase dentro del límite, se cierra el chat.
let temporizadorEsperaFrase: ReturnType<typeof setTimeout> | null = null

const limpiarTemporizadorEspera = () => {
  if (temporizadorEsperaFrase) {
    clearTimeout(temporizadorEsperaFrase)
    temporizadorEsperaFrase = null
  }
}

// Detecta si la app corre dentro de Electron (escritorio) para ocultar el micrófono,
// ya que el reconocimiento de voz nativo del navegador no funciona ahí.
const esEntornoElectron = (): boolean => {
  const ua = navigator.userAgent.toLowerCase()
  return ua.includes('electron') || Boolean((window as any).electronAPI) || !!(window as any).process?.versions?.electron
}

const crearReconocimiento = () => {
  const SpeechRecognitionCtor =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  if (!SpeechRecognitionCtor) return null

  const instancia = new SpeechRecognitionCtor()
  instancia.lang = 'es-419'
  instancia.continuous = true
  instancia.interimResults = true
  instancia.maxAlternatives = 1

  let textoBase = ''
  let textoFinalAcumulado = ''
  let temporizadorPausa: ReturnType<typeof setTimeout> | null = null
  let procesandoPausa = false

  const procesarTrasPausa = () => {
    if (procesandoPausa || cancelarEnvioVoz) return
    procesandoPausa = true
    if (temporizadorPausa) clearTimeout(temporizadorPausa)
    temporizadorPausa = null
    const textoDetectado = pregunta.value.trim()
    try { instancia.stop() } catch { /* ya estaba detenido */ }
    escuchando.value = false
    if (textoDetectado) void enviar(true)
  }

  const esperarPausa = () => {
    if (temporizadorPausa) clearTimeout(temporizadorPausa)
    temporizadorPausa = setTimeout(procesarTrasPausa, 1500)
  }

  instancia.onstart = () => {
    detenerVoz()
    escuchando.value = true
    textoBase = pregunta.value.trim() ? pregunta.value.trim() + ' ' : ''
    textoFinalAcumulado = ''
    procesandoPausa = false
    limpiarTemporizadorEspera()
    if (abierto.value) {
      temporizadorEsperaFrase = setTimeout(() => {
        if (!pregunta.value.trim()) {
          try { instancia.stop() } catch { /* ya estaba detenido */ }
          escuchando.value = false
          cerrar()
        }
      }, 20000)
    }
  }

  instancia.onresult = (evento: any) => {
  limpiarTemporizadorEspera()
  let textoFinal = ''
  let textoIntermedio = ''
  for (let i = 0; i < evento.results.length; i += 1) {
    const transcripcion = evento.results[i][0].transcript
    if (evento.results[i].isFinal) textoFinal += transcripcion
    else textoIntermedio += transcripcion
  }
  pregunta.value = (textoBase + textoFinal + textoIntermedio).trim()
  if (pregunta.value) esperarPausa()
  }

  instancia.onerror = (evento: any) => {
    limpiarTemporizadorEspera()
    escuchando.value = false
    if (evento.error === 'not-allowed' || evento.error === 'permission-denied') {
      mensajes.value.push({
        rol: 'assistant',
        texto: 'No pude acceder al micrófono. Revisa los permisos de micrófono para esta app en tu navegador.',
      })
    }
  }

  instancia.onend = () => {
    limpiarTemporizadorEspera()
    escuchando.value = false
    if (procesandoPausa || cancelarEnvioVoz) return
    const textoDetectado = pregunta.value.trim()
    if (textoDetectado) esperarPausa()
    else reanudarConversacionPorVoz()
  }

  return instancia
}

const iniciarGrabacionAudio = async () => {
  detenerVoz()
  try {
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: true })
    fragmentosAudio = []
    // Opus/WebM es el formato que Chromium de Electron decodifica de forma
    // consistente. MP4 se deja como último respaldo para otros navegadores.
    const tipoMime = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
    ].find((tipo) => MediaRecorder.isTypeSupported(tipo))
    grabador = tipoMime
      ? new MediaRecorder(flujo, { mimeType: tipoMime })
      : new MediaRecorder(flujo)
    const esperandoRespuestaActiva = abierto.value

    // En Electron no existe SpeechRecognition para detectar el final de una
    // frase. Analizamos el volumen y detenemos la grabación al encontrar
    // silencio sostenido, en lugar de esperar los 20 segundos del temporizador.
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    let contextoDeteccion: AudioContext | null = null
    let intervaloSilencio: ReturnType<typeof setInterval> | null = null
    const limpiarDeteccionSilencio = () => {
      if (intervaloSilencio) clearInterval(intervaloSilencio)
      intervaloSilencio = null
      if (contextoDeteccion) void contextoDeteccion.close()
      contextoDeteccion = null
    }

    if (AudioCtx) {
      contextoDeteccion = new AudioCtx()
      const analizador = contextoDeteccion.createAnalyser()
      analizador.fftSize = 1024
      analizador.smoothingTimeConstant = 0.35
      const origen = contextoDeteccion.createMediaStreamSource(flujo)
      origen.connect(analizador)
      const muestrasVolumen = new Uint8Array(analizador.fftSize)
      let detectoVoz = false
      let ultimoSonido = Date.now()
      const inicioGrabacion = ultimoSonido
      void contextoDeteccion.resume()

      intervaloSilencio = setInterval(() => {
        if (!grabador || grabador.state === 'inactive') return
        analizador.getByteTimeDomainData(muestrasVolumen)
        let energia = 0
        for (const muestra of muestrasVolumen) {
          const amplitud = (muestra - 128) / 128
          energia += amplitud * amplitud
        }
        const volumen = Math.sqrt(energia / muestrasVolumen.length)
        const ahora = Date.now()

        if (volumen >= 0.018) {
          detectoVoz = true
          ultimoSonido = ahora
        } else if (detectoVoz && ahora - ultimoSonido >= 1200 && ahora - inicioGrabacion >= 700) {
          detenerGrabacionAudio()
        }
      }, 120)
    }

    grabador.ondataavailable = (evento) => {
      if (evento.data.size > 0) fragmentosAudio.push(evento.data)
    }

    grabador.onstop = async () => {
      limpiarTemporizadorEspera()
      limpiarDeteccionSilencio()
      flujo.getTracks().forEach((pista) => pista.stop())
      escuchando.value = false
      if (cancelarEnvioVoz) return
      transcribiendo.value = true
      try {
        const audioBlob = new Blob(fragmentosAudio, { type: grabador?.mimeType || tipoMime || 'audio/webm' })
        const muestras = await decodificarAudioParaWhisper(audioBlob)

        cargandoModeloVoz.value = true
        const transcriptor = await obtenerTranscriptor()
        cargandoModeloVoz.value = false

        const resultado = await transcriptor(muestras, {
          language: 'spanish',
          task: 'transcribe',
          // Evaluar varias alternativas mejora palabras cortas y nombres propios.
          num_beams: 3,
        })
        const textoTranscrito = (resultado?.text || '').trim()

        // No se envían al asistente falsos positivos producidos por el silencio
        // o por el eco de la respuesta anterior. En su lugar sigue escuchando.
        if (!textoTranscrito || esTranscripcionDeSilencio(textoTranscrito)) {
          pregunta.value = ''
          reanudarConversacionPorVoz()
          return
        }

        const textoPrevio = pregunta.value.trim()
        pregunta.value = (textoPrevio ? textoPrevio + ' ' : '') + textoTranscrito

        const textoDetectado = pregunta.value.trim()

        if (!textoDetectado) {
          pregunta.value = ''
          reanudarConversacionPorVoz()
          return
        }

        void enviar(true)
      } catch (error) {
        console.error('[Burbujita] Error al transcribir audio local:', error)
        const detalle = error instanceof Error ? error.message : ''
        const esErrorDeModelo = /fetch|network|wasm|onnx|model|session|qdq|scale/i.test(detalle)
        const esErrorDeAudio = !esErrorDeModelo && /decode|audio|media|format/i.test(detalle)
        mensajes.value.push({
          rol: 'assistant',
          texto: esErrorDeAudio
            ? 'No pude procesar el audio del micrófono. Verifica que otro programa no lo esté usando e intenta de nuevo.'
            : esErrorDeModelo
              ? 'No pude preparar el reconocimiento de voz. Verifica tu conexión la primera vez que uses el micrófono e intenta de nuevo.'
              : 'No se pudo transcribir el audio. Intenta de nuevo.',
        })
      } finally {
        cargandoModeloVoz.value = false
        transcribiendo.value = false
        void enfocarEntrada()
      }
    }

    grabador.start()
    escuchando.value = true

    limpiarTemporizadorEspera()
    temporizadorEsperaFrase = setTimeout(() => {
      detenerGrabacionAudio()
    }, esperandoRespuestaActiva ? 20000 : 6000)
  } catch (error) {
    mensajes.value.push({
      rol: 'assistant',
      texto: 'No pude acceder al micrófono. Revisa los permisos de micrófono para esta app.',
    })
  }
}

const detenerGrabacionAudio = () => {
  if (grabador && grabador.state !== 'inactive') grabador.stop()
}

const reanudarConversacionPorVoz = () => {
  if (
    !conversacionPorVoz.value || !abierto.value || enviando.value || reproduciendoVoz.value ||
    escuchando.value || transcribiendo.value || cargandoModeloVoz.value ||
    !microfonoDisponible.value
  ) return

  cancelarEnvioVoz = false
  if (usaSpeechRecognitionNativo.value) {
    if (!reconocimiento) reconocimiento = crearReconocimiento()
    if (!reconocimiento) return

    try {
      reconocimiento.start()
    } catch {
    }
    return
  }

  void iniciarGrabacionAudio()
}

const alternarMicrofono = () => {
  if (conversacionPorVoz.value) {
    conversacionPorVoz.value = false
    cancelarEnvioVoz = true
    detenerVoz()
    detenerMicrofono()
    return
  }

  conversacionPorVoz.value = true
  reanudarConversacionPorVoz()
}

const controlarMicrofono = () => {
  if (reproduciendoVoz.value) {
    detenerVoz()
    return
  }
  alternarMicrofono()
}

const detenerMicrofono = () => {
  limpiarTemporizadorEspera()
  if (usaSpeechRecognitionNativo.value) {
    if (reconocimiento && escuchando.value) reconocimiento.stop()
  } else if (escuchando.value) {
    detenerGrabacionAudio()
  }
}

interface BurbujaFlotante { id: number, left: number, size: number, duration: number }
interface BurbujaAcumulada { id: number, left: number, size: number }

const burbujasSubiendo = ref<BurbujaFlotante[]>([])
const burbujasAcumuladas = ref<BurbujaAcumulada[]>([])
const explotando = ref(false)
let contadorBurbujas = 0
let intervaloGenerador: ReturnType<typeof setInterval> | null = null

const LIMITE_ACUMULACION = 7
const MAX_BURBUJAS_ACTIVAS = 24

const generarBurbuja = () => {
  if (burbujasSubiendo.value.length >= MAX_BURBUJAS_ACTIVAS) return
  contadorBurbujas += 1
  burbujasSubiendo.value.push({
    id: contadorBurbujas,
    left: Math.random() * 90 + 4,
    size: Math.random() * 14 + 6,
    duration: Math.random() * 4 + 5,
  })
}

const explotarBurbujas = () => {
  explotando.value = true
  setTimeout(() => {
    burbujasAcumuladas.value = []
    explotando.value = false
  }, 480)
}

const burbujaLlegoArriba = (id: number) => {
  burbujasSubiendo.value = burbujasSubiendo.value.filter((b) => b.id !== id)
  burbujasAcumuladas.value.push({
    id,
    left: Math.random() * 82 + 6,
    size: Math.random() * 9 + 8,
  })
  if (burbujasAcumuladas.value.length >= LIMITE_ACUMULACION && !explotando.value) {
    explotarBurbujas()
  }
}

watch([abierto, () => mensajes.value.length, enviando], ([estaAbierto]) => {
  if (estaAbierto) void desplazarAlFinal()
})

watch([abierto, lateral, ladoLateral], actualizarEspacioLateral)
watch(abierto, (estaAbierto) => {
  // Si se cierra el chat, se detiene por completo la conversación por voz:
  // el micrófono ya solo se activa con un clic explícito, con el chat abierto.
  if (!estaAbierto) {
    conversacionPorVoz.value = false
    cancelarEnvioVoz = true
    detenerMicrofono()
  }
})
watch(enviando, (estaEnviando) => {
  detenerFrasesCarga()
  if (!estaEnviando) return
  actualizarFraseCarga()
  temporizadorFraseCarga = setInterval(actualizarFraseCarga, 2400)
})

onMounted(() => {
  if (!esEntornoElectron()) {
    usaSpeechRecognitionNativo.value = !!(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    )
    microfonoDisponible.value =
      usaSpeechRecognitionNativo.value || !!navigator.mediaDevices?.getUserMedia
  }

  window.addEventListener('resize', restaurarEnMovil)
  actualizarViewportChat()
  window.visualViewport?.addEventListener('resize', actualizarViewportChat)
  window.visualViewport?.addEventListener('scroll', actualizarViewportChat)
  for (let i = 0; i < 6; i += 1) {
    setTimeout(generarBurbuja, i * 320)
  }
  intervaloGenerador = setInterval(generarBurbuja, 550)
})

onUnmounted(() => {
  conversacionPorVoz.value = false
  cancelarEnvioVoz = true
  for (const url of urlsTemporales) URL.revokeObjectURL(url)
  urlsTemporales.clear()
  detenerVoz()
  detenerMicrofono()
  detenerFrasesCarga()
  window.removeEventListener('resize', restaurarEnMovil)
  window.visualViewport?.removeEventListener('resize', actualizarViewportChat)
  window.visualViewport?.removeEventListener('scroll', actualizarViewportChat)
  document.documentElement.classList.remove('sali-lateral-activo', 'sali-lateral-izquierdo', 'sali-lateral-derecho')
  if (intervaloGenerador) clearInterval(intervaloGenerador)
})
</script>

<style scoped>
.asistente-sali { position: fixed; right: 24px; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: 30010; display: grid; place-items: center; width: 56px; height: 56px; padding: 0; border: 1px solid rgba(255,255,255,.74); border-radius: 50%; background: radial-gradient(circle at 30% 18%, rgba(255,255,255,.34), transparent 38%), linear-gradient(145deg, color-mix(in srgb, var(--sali-acento, #126f9a) 72%, #63e4ef), color-mix(in srgb, var(--sali-acento, #126f9a) 88%, #08172e)); color: #fff; box-shadow: inset 0 1px 0 rgba(255,255,255,.55), 0 9px 22px rgba(5,25,48,.34), 0 0 0 4px rgba(255,255,255,.08), 0 0 21px color-mix(in srgb, var(--sali-acento, #126f9a) 34%, transparent); cursor: pointer; transition: transform .2s ease, box-shadow .2s ease, filter .2s ease; isolation: isolate; }
.asistente-sali-izquierda { right: auto; left: 24px; }
.asistente-sali ion-icon { font-size: 21px; }
.asistente-sali:hover:not(:disabled) { transform: translateY(-4px) scale(1.06); filter: brightness(1.08); box-shadow: inset 0 1px 0 rgba(255,255,255,.7), 0 15px 32px rgba(5,25,48,.44), 0 0 0 6px rgba(255,255,255,.1), 0 0 30px color-mix(in srgb, var(--sali-acento, #126f9a) 48%, transparent); }
.asistente-sali:focus-visible { outline: 3px solid #fff; outline-offset: 4px; }
.asistente-sali:disabled { cursor: not-allowed; opacity: .5; filter: grayscale(.45); transform: none; }
.asistente-sali::before, .asistente-sali::after { content: ''; position: absolute; inset: -7px; border: 2px solid rgba(146, 241, 255, .9); border-radius: inherit; opacity: 0; pointer-events: none; }
.asistente-sali.modo-voz-activo { background: radial-gradient(circle at 30% 18%, rgba(255,255,255,.38), transparent 38%), linear-gradient(145deg, #12a9b5, #385bd4); box-shadow: 0 0 0 5px rgba(88, 224, 244, .18), 0 12px 30px rgba(30, 106, 199, .45); }
.asistente-sali.modo-voz-activo::before { animation: ondas-burbujita 1.7s ease-out infinite; }
.asistente-sali.modo-voz-activo::after { animation: ondas-burbujita 1.7s ease-out .62s infinite; }
.asistente-sali.hablando { background: radial-gradient(circle at 30% 18%, rgba(255,255,255,.38), transparent 38%), linear-gradient(145deg, #6d48d8, #198abd); animation: brillo-burbujita .85s ease-in-out infinite alternate; }
.asistente-sali .sali-logo { z-index: 1; }
@keyframes ondas-burbujita { 0% { transform: scale(.82); opacity: .85; } 100% { transform: scale(1.65); opacity: 0; } }
@keyframes brillo-burbujita { from { filter: brightness(1); } to { filter: brightness(1.26); } }
.sali-logo { position: relative; display: inline-block; width: 34px; height: 38px; border: 2px solid #c9f5ff; border-radius: 10px 10px 12px 12px; background: linear-gradient(145deg, #8ee4f3, #318fbe); box-shadow: inset 0 2px 0 rgba(255,255,255,.48), 0 0 0 2px rgba(28, 178, 208, .18), 0 0 13px rgba(83, 220, 238, .45); }
.sali-logo::after { content: 'AI'; position: absolute; z-index: 5; right: -7px; bottom: -6px; display: grid; place-items: center; width: 15px; height: 15px; border: 2px solid #fff; border-radius: 50%; background: #1f8d9c; color: #fff; font: 800 6px/1 Arial, sans-serif; box-shadow: 0 2px 5px rgba(18, 58, 102, .25); }
.sali-logo-panel { position: absolute; top: 3px; left: 4px; right: 4px; height: 7px; border-radius: 3px; background: #e9fcff; }
.sali-logo-panel i { position: absolute; left: 3px; top: 2px; width: 3px; height: 3px; border-radius: 50%; background: #31c991; box-shadow: 0 0 4px #31c991; }.sali-logo-panel b { position: absolute; right: 3px; top: 2px; width: 10px; height: 3px; border-radius: 3px; background: #9fcbd9; }
.sali-logo-tambor { position: absolute; z-index: 1; left: 7px; top: 12px; width: 16px; height: 16px; border: 2px solid #dffcff; border-radius: 50%; background: radial-gradient(circle at 38% 35%, #b8f5ff 0 8%, #4db6d4 10% 28%, #1b557c 30% 68%, #64d3e6 70%); box-shadow: inset 0 0 0 2px #286b94; }
.sali-logo-tambor::after { content: ''; position: absolute; inset: 3px; border: 1px solid rgba(255,255,255,.55); border-left-color: transparent; border-radius: 50%; animation: sali-giro-tambor 1.8s linear infinite; }
.sali-logo-ojo { position: absolute; z-index: 2; top: 20px; width: 2px; height: 3px; border-radius: 50%; background: #103b5b; }.ojo-a { left: 13px; }.ojo-b { left: 19px; }
.sali-logo-sonrisa { position: absolute; z-index: 2; left: 14px; top: 24px; width: 7px; height: 3px; border-bottom: 1.5px solid #103b5b; border-radius: 0 0 8px 8px; }
.sali-logo-burbuja { position: absolute; z-index: 4; border-radius: 50%; background: #ddfbff; box-shadow: 0 0 4px rgba(255,255,255,.8); animation: sali-burbujas 1.8s ease-in infinite; }.b-uno { top: -5px; right: -5px; width: 6px; height: 6px; }.b-dos { top: -10px; right: 1px; width: 3px; height: 3px; animation-delay: .5s; }
.sali-logo-mini { width: 22px; height: 25px; border-width: 1.5px; border-radius: 7px; transform: scale(1.15); box-shadow: inset 0 1px 0 rgba(255,255,255,.42), 0 0 8px rgba(83, 220, 238, .38); }
.sali-logo-mini::after { content: 'IA'; display: grid; place-items: center; right: -10px; bottom: -5px; width: 17px; height: 12px; border-radius: 999px; background: linear-gradient(135deg, #a855f7, #25c9d8); font-size: 5px; box-shadow: 0 2px 6px rgba(18, 58, 102, .3), 0 0 8px rgba(83, 220, 238, .4); }
.sali-logo-mini .sali-logo-tambor { left: 4px; top: 7px; width: 11px; height: 11px; border-width: 1.5px; }
.sali-logo-mini .sali-logo-ojo { top: 9px; width: 1.5px; height: 2px; background: #eaffff; box-shadow: 0 0 2px rgba(255,255,255,.8); }
.sali-logo-mini .ojo-a { left: 7px; }
.sali-logo-mini .ojo-b { left: 10px; }
.sali-logo-mini .sali-logo-sonrisa { left: 7.5px; top: 12px; width: 4px; height: 3px; border-width: 1px; border-color: #eaffff; }

/* Panel del chat: contenedor relativo para poder colocar la decoración de fondo */
.sali-contenido { position: relative; overflow: hidden; height: min(650px, calc(var(--sali-alto-visible, 86vh) - 28px)); padding: 20px; display: flex; flex-direction: column; gap: 12px; background: radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--sali-acento, #4f9db5) 27%, transparent) 0%, transparent 45%), radial-gradient(circle at 0% 100%, color-mix(in srgb, var(--sali-acento, #4f9db5) 18%, transparent) 0%, transparent 50%), linear-gradient(160deg, color-mix(in srgb, var(--sali-acento, #4f9db5) 12%, #f5fbff) 0%, color-mix(in srgb, var(--sali-acento, #4f9db5) 7%, #eaf0f8) 45%, #eef2fb 100%); }

/* Capa decorativa: burbujas y espuma, siempre detrás del contenido y sin capturar clics */
.sali-fondo-decor { position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }

/* Burbujas dinámicas que suben desde abajo hasta cerca del tope */
.fb-dinamica {
  position: absolute;
  bottom: -20px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.92), color-mix(in srgb, var(--sali-acento, #4f9db5) 42%, #dffaff) 70%);
  box-shadow: 0 0 10px color-mix(in srgb, var(--sali-acento, #4f9db5) 28%, transparent);
  animation-name: sali-burbuja-subir-dinamica;
  animation-timing-function: linear;
  animation-iteration-count: 1;
  animation-fill-mode: forwards;
}

@keyframes sali-burbuja-subir-dinamica {
  0%   { bottom: -20px; opacity: 0; transform: translateX(0) scale(.6); }
  10%  { opacity: .9; }
  85%  { opacity: .85; }
  100% { bottom: 94%; opacity: .85; transform: translateX(6px) scale(1); }
}

/* Montón de burbujas que se quedan pegadas al tope */
.burbujas-tope {
  position: absolute;
  top: 4px;
  left: 0;
  right: 0;
  height: 44px;
}

.fb-acumulada {
  position: absolute;
  top: 0;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.95), color-mix(in srgb, var(--sali-acento, #4f9db5) 50%, #dffaff) 70%);
  box-shadow: 0 0 8px color-mix(in srgb, var(--sali-acento, #4f9db5) 36%, transparent);
  animation: sali-burbuja-asentar .3s ease-out;
}

@keyframes sali-burbuja-asentar {
  from { transform: scale(0); opacity: 0; }
  to   { transform: scale(1); opacity: 1; }
}

/* Cuando el montón llega al límite, todas explotan (se agrandan y desvanecen) */
.burbujas-tope.explota .fb-acumulada {
  animation: sali-burbuja-explotar .45s ease-in forwards;
}

@keyframes sali-burbuja-explotar {
  0%   { transform: scale(1); opacity: 1; }
  55%  { transform: scale(1.7); opacity: .65; }
  100% { transform: scale(2.6); opacity: 0; }
}

.fondo-espuma { position: absolute; bottom: -10px; width: 90px; height: 60px; background: radial-gradient(circle, rgba(255,255,255,.9) 0%, rgba(255,255,255,.5) 55%, transparent 75%); filter: blur(1px); opacity: .8; }
.fondo-espuma::before, .fondo-espuma::after { content: ''; position: absolute; border-radius: 50%; background: inherit; }
.espuma-izq { left: -20px; }
.espuma-izq::before { width: 40px; height: 40px; left: 30px; bottom: 20px; }
.espuma-izq::after  { width: 28px; height: 28px; left: 60px; bottom: 35px; }
.espuma-der { right: -20px; }
.espuma-der::before { width: 36px; height: 36px; right: 25px; bottom: 22px; }
.espuma-der::after  { width: 22px; height: 22px; right: 55px; bottom: 34px; }

/* El contenido real siempre por encima de la decoración de fondo */
.sali-header, .sali-mensajes, .sali-form, .sali-aviso, .sali-adjunto-pendiente { position: relative; z-index: 1; }

.sali-header, .sali-header-left, .sali-form { display: flex; }
.sali-header { align-items: flex-start; justify-content: space-between; padding: 2px 2px 12px; border-bottom: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 22%, transparent); }
.sali-header-left { align-items: center; gap: 12px; }
.sali-header-icono { width: 48px; height: 48px; border-radius: 16px; background: linear-gradient(145deg, color-mix(in srgb, var(--sali-acento, #4f9db5) 18%, #ffffff), color-mix(in srgb, var(--sali-acento, #4f9db5) 12%, #dceaf5)); display: grid; place-items: center; box-shadow: 0 7px 15px color-mix(in srgb, var(--sali-acento, #4f9db5) 20%, transparent); }
.sali-titulo, .sali-subtitulo { margin: 0; }
.sali-titulo { font-weight: 900; color: #123a66; font-size: 1.15rem; letter-spacing: -.02em; }
.sali-subtitulo { font-size: .88rem; color: #6d829c; }
.sali-acciones-header { display: flex; align-items: center; gap: 2px; }
.sali-cerrar, .sali-accion-header { border: none; background: none; color: #9fb4c9; font-size: 22px; cursor: pointer; }
.sali-cerrar { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; background: rgba(220, 38, 38, .1); color: #dc2626; transition: background .18s ease, color .18s ease; }
.sali-cerrar:hover { background: rgba(220, 38, 38, .18); color: #b91c1c; }
.sali-accion-header { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; color: #2563eb; }
.sali-accion-header:hover { background: #eff6ff; }
.sali-accion-header.activa { background: #dbeafe; color: #1d4ed8; }
.panel-placement-icon { position: relative; display: block; box-sizing: border-box; width: 17px; height: 17px; border: 1.5px solid currentColor; border-radius: 3px; }
.panel-placement-icon::after { content: ''; position: absolute; top: 2px; bottom: 2px; width: 4px; border-radius: 1px; background: currentColor; }
.panel-placement-left::after { left: 2px; }
.panel-placement-right::after { right: 2px; }
.sali-aviso { padding: 9px 11px; border-radius: 11px; background: #dcf2ee; color: #16756c; border: 1px solid rgba(22, 117, 108, .16); font-size: .78rem; line-height: 1.35; }
.sali-aviso-voz { background: #fff1f2; color: #a61b35; border-color: rgba(166, 27, 53, .2); }
.sali-adjunto-pendiente { display: inline-flex; align-self: flex-start; align-items: center; gap: 7px; width: fit-content; max-width: min(100%, 300px); box-sizing: border-box; padding: 5px 7px; border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 25%, #ffffff); border-radius: 11px; background: rgba(255,255,255,.92); color: #17486d; }
.sali-adjunto-vista { flex: 0 0 38px; width: 38px; height: 38px; border-radius: 7px; object-fit: cover; background: #e8f4f8; }
.sali-adjunto-detalle { min-width: 0; flex: 1; }
.sali-adjunto-detalle strong { display: block; overflow: hidden; text-overflow: ellipsis; font-size: .75rem; white-space: nowrap; }
.sali-adjunto-quitar { display: grid; flex: 0 0 26px; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--sali-acento, #4f9db5) 10%, #ffffff); color: #557a91; font-size: 17px; cursor: pointer; }
.sali-adjunto-quitar:hover { background: #fee2e2; color: #b91c1c; }
.sali-adjuntos { position: relative; z-index: 3; flex: 0 0 42px; }
.sali-selector-archivo { display: none; }
.sali-adjuntar { display: grid; place-items: center; width: 42px; height: 46px; border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 22%, #ffffff); border-radius: 14px; background: #fff; color: color-mix(in srgb, var(--sali-acento, #4f9db5) 78%, #123a66); font-size: 22px; box-shadow: 0 3px 10px color-mix(in srgb, var(--sali-acento, #4f9db5) 10%, transparent); }
.sali-adjuntar:disabled { opacity: .45; }
.sali-adjuntos-menu { position: absolute; bottom: calc(100% + 8px); left: 0; z-index: 10; width: 210px; padding: 7px; border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 24%, #ffffff); border-radius: 14px; background: rgba(255,255,255,.97); box-shadow: 0 10px 28px rgba(18, 58, 102, .2); }
.sali-adjuntos-menu button { display: flex; align-items: center; gap: 9px; width: 100%; padding: 10px; border: 0; border-radius: 9px; background: transparent; color: #17486d; text-align: left; font: inherit; font-size: .82rem; }
.sali-adjuntos-menu button:hover { background: color-mix(in srgb, var(--sali-acento, #4f9db5) 10%, #ffffff); }
.sali-imagen-mensaje { display: block; max-width: 100%; max-height: 320px; margin-top: 8px; border-radius: 10px; object-fit: contain; }
.sali-archivo-mensaje { display: inline-block; margin-top: 6px; padding: 4px 8px; border-radius: 8px; background: rgba(255,255,255,.16); font-size: .75rem; }
.sali-descargar-imagen { display: inline-block; margin-top: 6px; padding: 6px 9px; border-radius: 8px; background: color-mix(in srgb, var(--sali-acento, #4f9db5) 12%, #ffffff); color: color-mix(in srgb, var(--sali-acento, #4f9db5) 78%, #123a66); font-size: .76rem; font-weight: 700; text-decoration: none; }
.sali-mensajes { flex: 1; min-height: 200px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 8px 4px; scroll-behavior: smooth; scrollbar-width: none; -ms-overflow-style: none; }
.sali-mensajes::-webkit-scrollbar {display: none;}
.sali-bienvenida, .sali-mensaje { max-width: 88%; padding: 11px 13px; font-size: .9rem; line-height: 1.45; box-shadow: 0 3px 10px rgba(18, 58, 102, .07); }
.sali-bienvenida, .sali-mensaje.assistant { align-self: flex-start; border-radius: 15px 15px 15px 4px; background: color-mix(in srgb, var(--sali-acento, #4f9db5) 7%, #f7fcff); border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 20%, transparent); color: #17486d; }
.sali-bienvenida::before { content: '🫧  Burbujita está lista'; display: block; margin-bottom: 5px; color: color-mix(in srgb, var(--sali-acento, #4f9db5) 72%, #17486d); font-size: .73rem; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; }
.sali-mensaje { border-radius: 13px; white-space: pre-wrap; }
.sali-mensaje.user { align-self: flex-end; border-bottom-right-radius: 4px; background: linear-gradient(135deg, color-mix(in srgb, var(--sali-acento, #4f9db5) 82%, #173c61), color-mix(in srgb, var(--sali-acento, #4f9db5) 66%, #1b7189)); color: #fff; }
.sali-mensaje.cargando { color: #64748b; font-style: italic; }
.sali-mensaje p { margin: 0 0 6px; }
.sali-mensaje p:last-child { margin-bottom: 0; }
.sali-mensaje ul, .sali-mensaje ol { margin: 4px 0 4px 18px; padding: 0; }
.sali-mensaje strong { font-weight: 800; }
.sali-mensaje code {
  background: color-mix(in srgb, var(--sali-acento, #4f9db5) 12%, transparent);
  padding: 1px 5px;
  border-radius: 5px;
  font-size: .85em;
}
.sali-mensaje :deep(table) {
  display: table;
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin: 8px 0;
  font-size: .84rem;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 38%, #ffffff);
  box-shadow: 0 2px 8px rgba(18, 58, 102, .1);
}
.sali-mensaje > div { overflow-x: auto; }
.sali-mensaje :deep(th), .sali-mensaje :deep(td) {
  padding: 7px 10px;
  text-align: left;
  border-right: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 30%, #ffffff);
  border-bottom: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 30%, #ffffff);
  word-break: break-word;
}
.sali-mensaje :deep(th:last-child), .sali-mensaje :deep(td:last-child) { border-right: 0; }
.sali-mensaje :deep(tbody tr:last-child td) { border-bottom: 0; }
.sali-mensaje.user :deep(table) {
  border-color: rgba(255, 255, 255, .45);
}
.sali-mensaje.user :deep(th), .sali-mensaje.user :deep(td) {
  border-color: rgba(255, 255, 255, .35);
}
.sali-mensaje.assistant :deep(th) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--sali-acento, #4f9db5) 82%, #173c61), color-mix(in srgb, var(--sali-acento, #4f9db5) 66%, #1b7189));
  color: #fff;
  font-weight: 700;
}
.sali-mensaje.assistant :deep(tbody tr:nth-child(even)) {
  background: color-mix(in srgb, var(--sali-acento, #4f9db5) 9%, #ffffff);
}
.sali-mensaje.assistant :deep(tbody tr:hover) {
  background: color-mix(in srgb, var(--sali-acento, #4f9db5) 15%, #ffffff);
}
.sali-mensaje.user :deep(table) {
  background: rgba(255,255,255,.1);
}
.sali-mensaje.user :deep(th) {
  background: rgba(255,255,255,.16);
}

.sali-cargando { align-self: flex-start; display: flex; align-items: center; gap: 11px; max-width: 92%; padding: 10px 13px 10px 9px; border-radius: 16px 16px 16px 4px; background: #f2fafc; border: 1px solid rgba(70, 147, 179, .2); color: #17486d; box-shadow: 0 4px 12px rgba(18, 58, 102, .08); }
.sali-cargando strong, .sali-cargando span { display: block; }
.sali-cargando strong { font-size: .83rem; color: #176e88; }
.sali-cargando > div:last-child > span { margin-top: 2px; color: #6b879c; font-size: .72rem; }
.lavadora-cargando { position: relative; flex: 0 0 54px; width: 54px; height: 58px; border-radius: 12px 12px 15px 15px; background: linear-gradient(145deg, #a8e3f2, #4fa9cb); border: 2px solid #2f88ae; box-shadow: inset 0 2px 0 rgba(255,255,255,.45), 0 5px 10px rgba(23, 110, 136, .16); }
.lavadora-panel { position: absolute; top: 5px; left: 6px; right: 6px; height: 11px; border-radius: 5px; background: #eafaff; }
.lavadora-luz { position: absolute; left: 5px; top: 3px; width: 5px; height: 5px; border-radius: 50%; background: #35c98c; box-shadow: 0 0 5px #35c98c; }
.lavadora-ranura { position: absolute; right: 5px; top: 3px; width: 19px; height: 4px; border-radius: 3px; background: #86bed2; }
.lavadora-tambor { position: absolute; left: 10px; top: 20px; width: 30px; height: 30px; border-radius: 50%; background: #153e65; border: 3px solid #e5fbff; overflow: hidden; box-shadow: inset 0 0 0 3px #2b7397; }
.lavadora-agua { position: absolute; inset: -4px; display: grid; place-items: center; color: #8fe8f6; font-size: 35px; line-height: 1; animation: sali-giro-tambor 1.15s linear infinite; }
.lavadora-ojo { position: absolute; top: 37px; z-index: 2; width: 3px; height: 4px; border-radius: 50%; background: #153e65; }
.ojo-uno { left: 20px; }.ojo-dos { right: 20px; }
.lavadora-sonrisa { position: absolute; z-index: 2; left: 23px; top: 42px; width: 9px; height: 5px; border-bottom: 2px solid #153e65; border-radius: 0 0 10px 10px; }
.lavadora-burbuja { position: absolute; z-index: 3; border-radius: 50%; background: rgba(224, 251, 255, .9); animation: sali-burbujas 1.7s ease-in infinite; }
.burbuja-uno { width: 7px; height: 7px; right: -3px; top: 7px; }.burbuja-dos { width: 4px; height: 4px; right: 2px; top: -2px; animation-delay: .6s; }
@keyframes sali-giro-tambor { to { transform: rotate(360deg); } }
@keyframes sali-burbujas { 0% { transform: translateY(4px); opacity: 0; } 35% { opacity: 1; } 100% { transform: translateY(-14px); opacity: 0; } }
.sali-form { align-items: flex-end; gap: 8px; }
.sali-input { min-height: 48px; max-height: 100px; flex: 1; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--sali-acento, #4f9db5) 24%, #ffffff); border-radius: 14px; background: #fff; color: #111827; caret-color: #111827; resize: vertical; font: inherit; box-shadow: 0 3px 10px color-mix(in srgb, var(--sali-acento, #4f9db5) 10%, transparent); }
.sali-input:focus { outline: none; border-color: color-mix(in srgb, var(--sali-acento, #4f9db5) 64%, #ffffff); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sali-acento, #4f9db5) 18%, transparent); }
.sali-input::placeholder { color: #64748b; opacity: 1; }
.sali-enviar { width: 46px; height: 46px; border: none; border-radius: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--sali-acento, #4f9db5) 84%, #173c61), color-mix(in srgb, var(--sali-acento, #4f9db5) 66%, #1b7189)); color: #fff; display: grid; place-items: center; font-size: 20px; cursor: pointer; box-shadow: 0 7px 14px color-mix(in srgb, var(--sali-acento, #4f9db5) 25%, transparent); }
.sali-enviar:disabled { opacity: .45; cursor: not-allowed; }
.sali-mic { width: 46px; height: 46px; border: none; border-radius: 14px; background: color-mix(in srgb, var(--sali-acento, #4f9db5) 11%, #ffffff); color: color-mix(in srgb, var(--sali-acento, #4f9db5) 76%, #123a66); display: grid; place-items: center; font-size: 20px; cursor: pointer; box-shadow: 0 3px 10px color-mix(in srgb, var(--sali-acento, #4f9db5) 14%, transparent); transition: background .18s ease, color .18s ease; }
.sali-mic:disabled { opacity: .45; cursor: not-allowed; }
.sali-mic.activo { background: linear-gradient(135deg, #ef4444, #dc2626); color: #fff; animation: sali-mic-pulso 1.2s ease-in-out infinite; }
@keyframes sali-mic-pulso {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, .45); }
  50%      { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
}
.sali-capa { position: fixed; top: var(--sali-desplazamiento-superior, 0px); right: 0; left: 0; height: var(--sali-alto-visible, 100dvh); z-index: 30000; display: grid; place-items: center; pointer-events: none; }
.sali-respaldo { position: absolute; inset: 0; border: 0; background: rgba(10, 31, 56, .48); pointer-events: auto; cursor: default; }
.sali-ventana { position: relative; z-index: 1; width: min(460px, calc(100vw - 28px)); max-height: calc(var(--sali-alto-visible, 86vh) - 28px); border-radius: 20px; overflow: hidden; box-shadow: 0 20px 50px rgba(10, 31, 56, .28); pointer-events: auto; }
/* El router outlet no pertenece a este componente. Al reducir el contenedor
   completo, tanto la vista anidada de Ionic como el chat comparten el mismo
   borde y no queda una reserva blanca entre los dos. */
:global(html.sali-lateral-activo) { --sali-panel-ancho: min(430px, 34vw); --sali-reserva: var(--sali-panel-ancho); }
:global(html.sali-lateral-activo ion-app > ion-router-outlet) {
  position: absolute;
  inset: 0 var(--sali-reserva) 0 0;
  width: auto;
  transition: right .22s ease;
}
:global(html.sali-lateral-activo ion-router-outlet > .ion-page) {
  left: 0 !important;
  right: 0 !important;
  width: auto !important;
}
:global(html.sali-lateral-activo.sali-lateral-izquierdo ion-app > ion-router-outlet) {
  inset: 0 0 0 var(--sali-reserva);
}
.sali-capa.lateral { display: block; }
.sali-capa.lateral .sali-ventana { position: fixed; top: var(--sali-desplazamiento-superior, 0px); right: 0; bottom: auto; height: var(--sali-alto-visible, 100dvh); width: var(--sali-panel-ancho); max-width: none; max-height: none; border-radius: 0; }
.sali-capa.lateral.izquierda .sali-ventana { right: auto; left: 0; }
.sali-capa.lateral .sali-contenido { height: var(--sali-alto-visible, 100dvh); }
@media (max-width: 700px) { .asistente-sali { right: 16px; bottom: calc(82px + env(safe-area-inset-bottom)); } .asistente-sali-izquierda { right: auto; left: 16px; } .sali-accion-header { display: none; } }
@media (max-width: 1000px) { :global(html.sali-lateral-activo) { --sali-panel-ancho: min(390px, 44vw); } }
</style>
