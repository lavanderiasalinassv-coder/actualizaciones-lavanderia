<template>
  <AppShell>
    <main class="diseno-page">
      <header class="page-header"><div class="page-heading-back"><button class="volver-ajustes" type="button" title="Volver a ajustes" aria-label="Volver a ajustes" @click="volverAjustes"><ion-icon :icon="arrowBackOutline" /></button><div><h1>Diseño de impresión</h1></div></div><div class="page-actions"><button class="restablecer" :disabled="guardando || cargando" @click="restablecerPredeterminado">Restablecer diseño actual</button><button class="imprimir-prueba" :disabled="cargando || imprimiendoPrueba" @click="imprimirPrueba">{{ imprimiendoPrueba ? 'Imprimiendo?' : 'Imprimir prueba' }}</button><button class="guardar" :disabled="guardando || cargando" @click="guardarDiseno">{{ guardando ? 'Guardando…' : 'Guardar diseño' }}</button></div></header>
      <nav class="tabs"><button :class="{ activo: vista === 'ticket' }" @click="vista = 'ticket'">Ticket de orden</button><button :class="{ activo: vista === 'prendas' }" @click="vista = 'prendas'">Etiqueta de prendas</button></nav>
      <p v-if="error" class="error">{{ error }}</p><p v-if="exito" class="exito">Diseño guardado en la base de datos. La impresión ya usará esta configuración.</p>
      <div class="editor-grid">
        <section class="panel controles"><h2>{{ vista === 'ticket' ? 'Diseño del ticket' : 'Diseño de prendas' }}</h2>
          <label>Ancho imprimible<select v-model.number="diseno.ancho"><option :value="58">58 mm</option><option :value="72">72 mm</option><option :value="80">80 mm</option></select></label>
          <label class="check"><input v-model="diseno.invertirImpresion" type="checkbox" />Girar {{ vista === 'ticket' ? 'el ticket' : 'la etiqueta de prendas' }} 180 grados al imprimir</label>
          <label>Tamaño de texto <output>{{ diseno.tamanoFuente }} px</output><input v-model.number="diseno.tamanoFuente" type="range" min="8" max="16" /></label>
          <h3>Imagen y contenido</h3>
          <div class="selector-imagen"><img :src="diseno.logoUrl || logoTicket" alt="Vista miniatura del logo" class="miniatura-logo" /><label class="subida-imagen"><span>{{ diseno.logoUrl ? 'Cambiar imagen' : 'Elegir imagen' }}</span><input type="file" accept="image/*" :disabled="subiendoImagen" @change="subirLogo" /><small>{{ subiendoImagen ? 'Subiendo a Cloudinary…' : diseno.logoUrl ? 'Imagen guardada en Cloudinary' : 'Usando el logotipo predeterminado' }}</small></label></div>
          <button v-if="diseno.logoUrl" class="quitar-imagen" type="button" @click="diseno.logoUrl = ''">Usar logotipo predeterminado</button>
          <h3>Contenido</h3>
          <label v-for="campo in camposVista" :key="campo.id" class="check"><input v-model="diseno[campo.id]" type="checkbox" />{{ campo.nombre }}</label>
          <template v-if="vista === 'ticket'">
            <label class="check"><input v-model="diseno.mostrarNombreNegocio" type="checkbox" />Mostrar nombre del negocio</label>
            <label v-if="diseno.mostrarNombreNegocio">Nombre del negocio<textarea v-model="diseno.nombreNegocio" rows="1" maxlength="100" placeholder="Nombre del negocio" /></label>
            <label class="check"><input v-model="diseno.mostrarDireccion" type="checkbox" />Mostrar dirección del local</label>
            <label v-if="diseno.mostrarDireccion">Dirección<textarea v-model="diseno.direccion" rows="2" maxlength="300" /></label>
            <label>Contacto del negocio<textarea v-model="diseno.contactoPolitica" rows="2" maxlength="300" /></label>
          </template>
          <template v-if="vista === 'ticket'">
            <h3>Promoción</h3>
            <label class="check"><input v-model="diseno.mostrarPromocion" type="checkbox" />Incluir cupón promocional al final</label>
            <template v-if="diseno.mostrarPromocion">
              <label>Seleccionar cupón QR<select v-model="diseno.promocionId" @change="seleccionarPromocion"><option value="">Selecciona una promoción</option><option v-for="promo in cupones" :key="promo.id" :value="promo.id">{{ promo.nombre }}</option></select></label>
              <p v-if="!cupones.length" class="estado-cupon">No hay cupones QR disponibles.</p>
              <label>Texto de promoción<textarea v-model="diseno.textoPromocion" rows="2" maxlength="300" placeholder="Ej.: ¡Aprovecha esta promoción en tu próxima visita!" /></label>
            </template>
          </template>
          <label>Mensaje final<textarea v-model="diseno.mensajeFinal" rows="2" maxlength="300" placeholder="Mensaje al pie del comprobante" /></label>
          <label v-if="vista === 'ticket'">Instrucción<textarea v-model="diseno.instruccion" rows="2" maxlength="300" placeholder="Indicación para retirar las prendas" /></label>
          <template v-if="vista === 'ticket'"><div class="opcion-destacada"><label class="check"><input v-model="diseno.mostrarFirma" type="checkbox" />Incluir firma y aceptación del cliente</label></div><label v-if="diseno.mostrarFirma">Texto de aceptación<textarea v-model="diseno.textoAceptacion" rows="2" maxlength="300" /></label><label class="check"><input v-model="diseno.mostrarPoliticas" type="checkbox" />Mostrar condiciones del servicio</label><label>Condiciones del servicio<textarea v-model="politicasTexto" rows="8" placeholder="Una condición por línea" /></label></template>
        </section>
        <section class="panel vista-previa"><header><div><h2>Vista previa</h2></div></header>
          <article class="papel papel-documento-preview" :style="{ width: diseno.ancho + 'mm' }">
            <iframe ref="iframePreview" :srcdoc="htmlVistaPrevia" :title="vista === 'ticket' ? 'Vista previa del ticket de orden' : 'Vista previa de la etiqueta de prendas'" @load="ajustarAlturaVistaPrevia" />
          </article>
        </section>
      </div>
    </main>
  </AppShell>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { arrowBackOutline } from 'ionicons/icons'
import AppShell from '@/components/AppShell.vue'
import { getApiBaseUrl } from '@/composables/useApiConfig'
import { crearHtmlVistaPreviaTicketOrden, crearHtmlVistaPreviaTicketPrendas, imprimirTicketOrden, imprimirTicketPrendas, logoTicket } from '@/utils/documentosOrden'
import type { OrdenImprimible } from '@/utils/documentosOrden'

const router = useRouter()
const volverAjustes = () => void router.replace('/tabs/configuracion')

type Vista = 'ticket' | 'prendas'
type Diseno = { ancho:number; tamanoFuente:number; invertirImpresion:boolean; mostrarLogo:boolean; logoUrl:string; mostrarTelefono:boolean; mostrarCorreo:boolean; mostrarEntrega:boolean; mostrarDetalles:boolean; mostrarServicios:boolean; mostrarPrecios:boolean; mostrarPago:boolean; mostrarTotalOrden:boolean; mostrarCodigoBarras:boolean; mostrarNombreNegocio:boolean; nombreNegocio:string; mensajeFinal:string; instruccion:string; mostrarFirma:boolean; textoAceptacion:string; mostrarPoliticas:boolean; politicas:string[]; contactoPolitica:string; mostrarDireccion:boolean; direccion:string; mostrarPromocion:boolean; promocionId:string; promocionNombre:string; promocionDescripcion:string; promocionTipoDescuento:string; promocionValor:number; promocionFechaFin:string; textoPromocion:string }
type Cupon = { id:string; nombre:string; descripcion:string; tipoDescuento:'porcentaje'|'dinero'; valor:number; vigente:boolean; generarQr:boolean; fechaInicio:string; fechaFin:string }
type CampoToggle = { id:keyof Pick<Diseno,'mostrarLogo'|'mostrarTelefono'|'mostrarCorreo'|'mostrarEntrega'|'mostrarDetalles'|'mostrarServicios'|'mostrarPrecios'|'mostrarPago'|'mostrarTotalOrden'|'mostrarCodigoBarras'>; nombre:string }
const politicasPredeterminadas=['Para retirar las prendas, es indispensable presentar este recibo como único comprobante válido.','La mora por retraso en la entrega inicia después de 2 días calendario de gracia desde la fecha prometida; luego se aplica $0.50 por día.','El plazo para realizar cualquier reclamación sobre el servicio es de 2 días hábiles después de la entrega.','La lavandería no se responsabiliza por pérdidas o daños causados por eventos fortuitos o fuerza mayor, como robos, incendios o desastres naturales, siendo este riesgo asumido por el cliente.','Las prendas no retiradas en un plazo de 30 días serán consideradas abandonadas, liberando a la lavandería de toda responsabilidad sobre ellas.','Si dichas prendas no son reclamadas en un plazo adicional de 10 días (40 días en total desde su disponibilidad), la lavandería se reserva el derecho de donarlas a refugios u organizaciones benéficas sin posibilidad de reclamos futuros.']
const predeterminado:Diseno={ancho:80,tamanoFuente:12,invertirImpresion:false,mostrarLogo:true,logoUrl:'',mostrarNombreNegocio:true,nombreNegocio:'LAVANDERÍA SALINAS',mostrarTelefono:true,mostrarCorreo:true,mostrarEntrega:true,mostrarDetalles:true,mostrarServicios:true,mostrarPrecios:true,mostrarPago:true,mostrarTotalOrden:false,mostrarCodigoBarras:true,mensajeFinal:'¡Gracias por su preferencia!',instruccion:'Presente este ticket al retirar sus prendas.',mostrarFirma:true,textoAceptacion:'Al firmar usted acepta nuestras condiciones y políticas del servicio.',mostrarPoliticas:true,politicas:[...politicasPredeterminadas],contactoPolitica:'Dudas: lavanderiasalinassv@gmail.com · WhatsApp 2497 6699',mostrarDireccion:true,direccion:'3 calle oriente, Barrio Las Flores, Ahuachapán local número dos, situado, Ahuachapán',mostrarPromocion:false,promocionId:'',promocionNombre:'',promocionDescripcion:'',promocionTipoDescuento:'porcentaje',promocionValor:0,promocionFechaFin:'',textoPromocion:'¡Aprovecha esta promoción en tu próxima visita!'}
const plantillaPrendas:Diseno={...predeterminado,ancho:58,tamanoFuente:11,mostrarCorreo:false,mostrarServicios:false,mostrarTotalOrden:true,mostrarPrecios:false,mostrarPago:false,mensajeFinal:'',instruccion:'',mostrarFirma:false,mostrarPoliticas:false,politicas:[...politicasPredeterminadas]}
const plantillasPredeterminadas:Record<Vista,Diseno>={ticket:{...predeterminado,politicas:[...politicasPredeterminadas]},prendas:plantillaPrendas}
const disenos=reactive<Record<Vista,Diseno>>({ticket:{...plantillasPredeterminadas.ticket,politicas:[...plantillasPredeterminadas.ticket.politicas]},prendas:{...plantillaPrendas,politicas:[...plantillaPrendas.politicas]}})
const vista=ref<Vista>('ticket'), cargando=ref(false), guardando=ref(false), subiendoImagen=ref(false), error=ref(''), exito=ref(false), imprimiendoPrueba=ref(false)
const cupones=ref<Cupon[]>([])
const seleccionarPromocion=()=>{const promo=cupones.value.find(p=>p.id===diseno.value.promocionId);if(!promo)return;Object.assign(diseno.value,{promocionNombre:promo.nombre,promocionDescripcion:promo.descripcion,promocionTipoDescuento:promo.tipoDescuento,promocionValor:promo.valor,promocionFechaFin:promo.fechaFin})}
const diseno=computed(()=>disenos[vista.value])
const muestraPrendas: OrdenImprimible = { numero:'00042', nombreCliente:'María López', items:[{nombre:'Lavado y planchado',cantidad:2,precio:6},{nombre:'Desmanchado',cantidad:1,precio:4}], subtotal:16, total:16, montoRecibido:5, estado:'en_proceso', estadoPago:'anticipo', createdAt:'2026-12-03T12:00:00.000Z', codigoPais:'+503', telefono:'7000 0000', correo:'cliente@ejemplo.com', cantidadPrendas:3, detallesPrendas:'Camisa blanca, pantalón azul y blusa delicada.', fechaEntrega:'2026-12-03', horaEntrega:'15:30', fechaEntregaActiva:true }
const iframePreview = ref<HTMLIFrameElement | null>(null)
const htmlTicketPreview = ref('')
const htmlPrendasPreview = computed(() => crearHtmlVistaPreviaTicketPrendas(muestraPrendas, disenos.prendas, disenos.prendas.logoUrl || logoTicket))
const htmlVistaPrevia = computed(() => vista.value === 'ticket' ? htmlTicketPreview.value : htmlPrendasPreview.value)
let versionVistaPrevia = 0
watch([vista, disenos.ticket], async () => {
  if (vista.value !== 'ticket') return
  const version = ++versionVistaPrevia
  const html = await crearHtmlVistaPreviaTicketOrden(muestraPrendas, disenos.ticket)
  if (version === versionVistaPrevia) htmlTicketPreview.value = html
}, { deep: true, immediate: true })
const ajustarAlturaVistaPrevia = () => {
  const iframe = iframePreview.value
  const documento = iframe?.contentDocument
  if (!iframe || !documento) return
  iframe.style.height = '1px'
  requestAnimationFrame(() => {
    if (iframe !== iframePreview.value || !iframe.contentDocument) return
    const contenido = iframe.contentDocument
    const elementoTicket = contenido.querySelector('.etiqueta, .contenedor-ticket')
    const estiloBody = contenido.defaultView?.getComputedStyle(contenido.body)
    const altoContenido = elementoTicket
      ? elementoTicket.getBoundingClientRect().height + parseFloat(estiloBody?.paddingTop || '0') + parseFloat(estiloBody?.paddingBottom || '0')
      : Math.max(contenido.documentElement.scrollHeight, contenido.body?.scrollHeight || 0)
    iframe.style.height = `${Math.ceil(altoContenido)}px`
  })
}
const politicasTexto=computed({get:()=>diseno.value.politicas.join('\n'),set:(valor:string)=>{diseno.value.politicas=valor.split('\n').slice(0,20)}})
const camposVista=computed<CampoToggle[]>(()=>vista.value==='ticket'?[{id:'mostrarLogo',nombre:'Logo del negocio'},{id:'mostrarTelefono',nombre:'Teléfono del cliente'},{id:'mostrarCorreo',nombre:'Correo del cliente'},{id:'mostrarEntrega',nombre:'Fecha de entrega'},{id:'mostrarDetalles',nombre:'Detalles de prendas'},{id:'mostrarServicios',nombre:'Servicios y cantidades'},{id:'mostrarPrecios',nombre:'Precios'},{id:'mostrarPago',nombre:'Resumen de pago'},{id:'mostrarCodigoBarras',nombre:'Código de barras de la orden'}] : [{id:'mostrarLogo',nombre:'Logo del negocio'},{id:'mostrarTelefono',nombre:'Teléfono del cliente'},{id:'mostrarEntrega',nombre:'Fecha de entrega'},{id:'mostrarDetalles',nombre:'Descripción de prendas'},{id:'mostrarServicios',nombre:'Servicios de la orden'},{id:'mostrarTotalOrden',nombre:'Total de la orden a pagar'}])
const api=getApiBaseUrl()+'/disenos-ticket'
const subirLogo=async(event:Event)=>{const archivo=(event.target as HTMLInputElement).files?.[0];if(!archivo)return;const datos=new FormData();datos.append('imagen',archivo);datos.append('tipo',vista.value);subiendoImagen.value=true;error.value='';try{const r=await fetch(api+'/imagen',{method:'POST',body:datos});const resultado=await r.json().catch(()=>null);if(!r.ok)throw new Error(resultado?.error||'No se pudo subir la imagen.');diseno.value.logoUrl=resultado.url;diseno.value.mostrarLogo=true;exito.value=true}catch(e){error.value=e instanceof Error?e.message:'No se pudo subir la imagen.'}finally{subiendoImagen.value=false;(event.target as HTMLInputElement).value=''}}
const cargar=async()=>{cargando.value=true;try{const r=await fetch(api);if(!r.ok)throw new Error('No se pudo cargar el diseño guardado.');const d=await r.json();try{localStorage.setItem('disenos_ticket_config',JSON.stringify(d))}catch{}Object.assign(disenos.ticket,{...predeterminado,...d.ticket});Object.assign(disenos.prendas,{...disenos.prendas,...d.prendas});try{const rc=await fetch(getApiBaseUrl()+'/promociones');if(rc.ok){const lista=await rc.json();const hoy=new Date().toISOString().slice(0,10);cupones.value=(Array.isArray(lista)?lista:[]).filter((p:Cupon)=>p.generarQr&&p.vigente&&p.fechaInicio<=hoy&&p.fechaFin>=hoy)}}catch{cupones.value=[]}}catch(e){error.value=e instanceof Error?e.message:'No se pudo cargar el diseño.'}finally{cargando.value=false}}
const guardarDiseno=async()=>{guardando.value=true;error.value='';exito.value=false;try{try{localStorage.setItem('disenos_ticket_config',JSON.stringify(disenos))}catch{}const r=await fetch(api,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(disenos)});const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.error||'No se pudo guardar el diseño.');Object.assign(disenos.ticket,d.ticket);Object.assign(disenos.prendas,d.prendas);try{localStorage.setItem('disenos_ticket_config',JSON.stringify(d))}catch{}exito.value=true}catch(e){error.value=e instanceof Error?e.message:'No se pudo guardar el diseño.'}finally{guardando.value=false}}
const restablecerPredeterminado=async()=>{const plantilla=plantillasPredeterminadas[vista.value];Object.assign(disenos[vista.value],{...plantilla,politicas:[...plantilla.politicas]});await guardarDiseno()}
const imprimirPrueba=async()=>{if(imprimiendoPrueba.value)return;imprimiendoPrueba.value=true;error.value='';await guardarDiseno();const fecha=new Date();const muestra:OrdenImprimible={numero:'00042',nombreCliente:'Mar?a L?pez',items:[{nombre:'Lavado y planchado',cantidad:2,precio:6},{nombre:'Desmanchado',cantidad:1,precio:4}],subtotal:16,total:16,montoRecibido:5,estado:'en proceso',estadoPago:'anticipo',createdAt:fecha.toISOString(),codigoPais:'+503',telefono:'7000 0000',correo:'cliente@ejemplo.com',cantidadPrendas:3,detallesPrendas:'Camisa blanca, pantal?n azul y blusa delicada.',fechaEntrega:fecha.toISOString().slice(0,10),horaEntrega:'15:00',fechaEntregaActiva:true};try{if(vista.value==='ticket')await imprimirTicketOrden(muestra,disenos.ticket);else await imprimirTicketPrendas(muestra,disenos.prendas)}catch(e){error.value=e instanceof Error?e.message:'No se pudo preparar la impresi?n de prueba.'}finally{imprimiendoPrueba.value=false}}
onMounted(cargar)
</script>

<style scoped>
.diseno-page{padding:26px clamp(16px,3vw,38px);color:#17324b}.page-header{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:22px}.eyebrow{margin:0 0 5px;color:#61809a;text-transform:uppercase;letter-spacing:.12em;font-size:.72rem;font-weight:800}h1{margin:0;color:#123a66;font-size:clamp(1.5rem,2.4vw,2rem)}.page-header p:last-child,.ayuda{color:#6c8094}.guardar{border:0;border-radius:11px;padding:11px 17px;background:#167b78;color:#fff;font-weight:800;cursor:pointer}.guardar:disabled{opacity:.6}.tabs{display:flex;gap:8px;margin-bottom:16px;border-bottom:1px solid #dce5ed}.tabs button{padding:12px 16px;border:0;border-bottom:3px solid transparent;background:transparent;color:#5c7388;font-weight:800;cursor:pointer}.tabs button.activo{border-color:#16817e;color:#126b68}.editor-grid{display:grid;grid-template-columns:minmax(280px,.85fr) minmax(320px,1.15fr);gap:18px}.panel{border:1px solid #dce5ed;border-radius:16px;background:#fff;box-shadow:0 8px 28px #17324b0c;padding:20px}.panel h2{margin:0;color:#123a66;font-size:1.15rem}.ayuda{margin:7px 0 18px;font-size:.88rem}.controles>label:not(.check){display:flex;flex-direction:column;gap:7px;margin:14px 0;color:#48647c;font-size:.85rem;font-weight:750}.controles select,.controles textarea{border:1px solid #cdd9e4;border-radius:9px;padding:10px;background:#fff;color:#193c59;font:inherit}.controles input[type=range]{width:100%;accent-color:#16817e}.controles output{align-self:end}.controles h3{margin:20px 0 8px;color:#234760;font-size:.92rem}.check{display:flex;gap:9px;align-items:center;padding:7px 0;color:#36546d;font-size:.88rem}.check input{accent-color:#16817e}.subida-imagen input{display:block;max-width:100%;margin-top:8px}.subida-imagen small{font-size:.76rem;color:#75889a}.imagen-acciones{display:flex;align-items:center;gap:12px}.imagen-acciones img{width:70px;height:54px;object-fit:contain;border:1px solid #dce5ed;border-radius:8px}.imagen-acciones button{border:0;background:none;color:#a43b3b;cursor:pointer}.vista-previa{background:#f4f7fa}.vista-previa>header{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}.vista-previa header span{color:#74879a;font-size:.78rem}.estado-preview{border-radius:20px;padding:6px 10px;background:#e7eff4}.papel{max-width:100%;min-height:360px;margin:0 auto;padding:20px 14px;background:#fff;border:1px dashed #aaa99f;border-radius:3px;box-shadow:0 8px 25px #1d344722;color:#171717;font-family:'Courier New',monospace;line-height:1.45;overflow-wrap:anywhere}.ticket-cabecera{display:grid;justify-items:center;gap:5px;padding-bottom:12px;border-bottom:1px dashed #777;text-align:center}.ticket-logo{width:27mm;max-width:100%;max-height:18mm;object-fit:contain}.ticket-cabecera .marca{font-size:.82rem;font-weight:900}.ticket-cabecera span{font-size:.72rem}.ticket-cabecera .numero{width:100%;margin-top:3px;padding:6px 3px;border-top:1px solid #333;border-bottom:1px solid #333;font-size:.66rem}.datos{display:grid;gap:0;margin-top:8px}.dato{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px dashed #c2c2bb;font-size:.78em}.dato span{color:#555}.dato b{text-align:right;overflow-wrap:anywhere}.servicios{margin-top:10px}.servicios-titulo,.fila{display:grid;grid-template-columns:36px 1fr auto;gap:6px}.servicios-titulo{padding-bottom:4px;border-bottom:1px solid #333;font-size:.68em;font-weight:800;text-transform:uppercase}.fila{padding:5px 0;font-size:.76em}.totales{margin-top:6px;border-top:1px dashed #777}.totales .total{font-weight:900;font-size:.9em}.pie-ticket{display:grid;gap:5px;margin-top:12px;padding-top:9px;border-top:1px dashed #777;text-align:center;font-size:.76em}.politica-preview{margin-top:12px;padding-top:8px;border-top:1px dashed #777;font-size:.62em;line-height:1.3}.politica-preview h3{margin:0 0 5px;text-align:center;text-transform:uppercase;font-size:1.05em}.politica-preview ol{margin:0;padding-left:16px}.politica-preview li{margin-bottom:4px}.politica-preview small{display:block;margin-top:6px;text-align:center;overflow-wrap:anywhere}.error,.exito{padding:11px 14px;border-radius:9px}.error{background:#fff0f0;color:#a32d2d}.exito{background:#eaf7ef;color:#1d7041}@media(max-width:800px){.editor-grid{grid-template-columns:1fr}.page-header{align-items:flex-start}.papel{min-height:280px}} 
/* Controles de carga e identidad visual del editor */
.page-header{padding:22px 24px;border:1px solid #dfeaf0;border-radius:20px;background:radial-gradient(circle at 90% 15%,#d8f2ef 0,transparent 34%),linear-gradient(135deg,#fff,#f2f8fb);box-shadow:0 12px 32px rgba(18,58,102,.08)}
.page-heading-back{display:flex;align-items:center;gap:14px}
.volver-ajustes{display:grid;place-items:center;width:40px;height:40px;flex:0 0 auto;border:1px solid rgba(10,31,56,.12);border-radius:11px;background:rgba(255,255,255,.82);color:#123a66;font-size:20px;cursor:pointer;transition:transform .2s ease,background .2s ease}
.volver-ajustes:hover{transform:translateX(-3px);background:#fff}
.page-actions{display:flex;align-items:center;gap:10px}.imprimir-prueba,.restablecer{border:1px solid #cbdde7;border-radius:11px;padding:10px 14px;background:#fff;color:#214f6b;font-weight:800;cursor:pointer;box-shadow:0 5px 14px rgba(18,58,102,.07);transition:transform .18s,background .18s}.imprimir-prueba:hover:not(:disabled),.restablecer:hover:not(:disabled){transform:translateY(-1px);background:#f2f8fb}.imprimir-prueba:disabled,.restablecer:disabled{opacity:.55;cursor:wait}.restablecer{color:#587089;background:#f8fbfd}
.page-header p:last-child{margin-bottom:0}.guardar{box-shadow:0 8px 18px rgba(22,123,120,.2);transition:transform .18s,box-shadow .18s}.guardar:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 11px 22px rgba(22,123,120,.28)}
.tabs button{border-radius:12px 12px 0 0;transition:color .18s,background .18s}.tabs button.activo{background:#e9f5f4}
.panel{border-color:#e2eaf0;box-shadow:0 12px 32px rgba(17,52,77,.07)}.controles{padding:24px}.vista-previa{padding:24px;background:linear-gradient(145deg,#f1f6fa,#e9f1f6)}
.selector-imagen{display:flex;align-items:center;gap:14px;margin:10px 0;padding:12px;border:1px solid #dbe7ee;border-radius:14px;background:linear-gradient(135deg,#f9fcfd,#eef5f8)}.miniatura-logo{flex:0 0 72px;width:72px;height:62px;padding:5px;border:1px solid #d7e2e9;border-radius:10px;background:#fff;object-fit:contain;box-shadow:0 3px 9px rgba(14,50,73,.08)}.subida-imagen{display:grid;gap:5px;color:#34536b;font-size:.83rem;font-weight:800}.subida-imagen input{max-width:100%;font-size:.75rem}.subida-imagen small{color:#71869a;font-size:.72rem;font-weight:500}.quitar-imagen{margin:-3px 0 8px;padding:4px 2px;border:0;background:none;color:#56758c;font-size:.76rem;font-weight:700;cursor:pointer}.quitar-imagen:hover{color:#a43b3b}
.ayuda-impresora{color:#71869a;font-size:.72rem;font-weight:500}
.opcion-destacada{margin:16px 0 8px;padding:12px 14px;border:1px solid #d5e9e6;border-radius:12px;background:linear-gradient(135deg,#f1faf8,#f8fbfd)}.opcion-destacada .check{padding:2px 0;font-weight:800;color:#1a6261}.opcion-destacada p{margin:5px 0 0 26px;color:#71869a;font-size:.76rem;line-height:1.45}.firma-preview{display:grid;gap:5px;margin-top:7px;text-align:center;font-weight:700}.firma-preview small{font-size:.78em;font-weight:400;text-align:center}.direccion-preview{max-width:100%;font-size:.66rem!important;line-height:1.25}.promocion-preview{display:grid;justify-items:center;gap:4px;margin-top:12px;padding-top:9px;border-top:1px dashed #777;text-align:center;font-size:.72em}.promocion-preview h3{margin:0;font-size:1.05em}.promocion-preview p{margin:0}.qr-promo-preview{width:100px;height:100px;object-fit:contain}.estado-cupon{margin:0;color:#71869a;font-size:.78rem}
.totales{margin-top:8px;padding-top:5px;border-top:1px dashed #777}.totales .fila{grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:12px;padding:4px 0}.totales .fila b{justify-self:end;text-align:right;white-space:nowrap}.totales .fila.total{margin-top:2px;padding:7px 0;border-block:1px solid #333;font-weight:900;font-size:1em}.totales .fila.total b{font-size:1.35em;line-height:1;letter-spacing:.02em}
.papel{transition:width .2s ease,box-shadow .2s ease}.politica-preview{color:#303b45}.politica-preview li{padding-left:1px}
.papel-prendas-preview{box-sizing:border-box;min-height:0;padding:0;overflow:hidden;background:#fff}
.papel-prendas-preview iframe{display:block;width:100%;min-height:180px;border:0;background:#fff}
.papel-documento-preview{box-sizing:border-box;min-height:0;padding:0;overflow:hidden;border:0;border-radius:0;background:#fff;box-shadow:none}
.papel-documento-preview iframe{display:block;width:100%;height:1px;min-height:0;border:0;background:#fff}
.impresora-ayuda{margin:-6px 0 14px;padding:10px 12px;border-left:3px solid #16817e;border-radius:0 8px 8px 0;background:#eef8f7;color:#48647c;font-size:.78rem;line-height:1.5}
@media(max-width:560px){.page-header{padding:18px;flex-direction:column}.page-heading-back{align-self:flex-start}.page-actions{width:100%;flex-direction:column-reverse}.guardar,.imprimir-prueba,.restablecer{width:100%}.controles,.vista-previa{padding:16px}.selector-imagen{align-items:flex-start}.miniatura-logo{flex-basis:60px;width:60px;height:56px}}
/* El control de tamaño del ticket es la base para todas sus secciones. */
.papel{min-width:0;overflow-wrap:anywhere;word-break:normal}
.papel .ticket-cabecera .marca{font-size:1.12em}
.papel .ticket-cabecera>span,.papel .direccion-preview{font-size:.82em!important;line-height:1.3}
.papel .ticket-cabecera .numero{font-size:.88em}
.papel .dato{min-width:0;font-size:.9em;align-items:flex-start}
.papel .dato span,.papel .dato b{min-width:0;overflow-wrap:anywhere}
.papel .servicios-titulo{font-size:.84em;grid-template-columns:minmax(2.6em,auto) minmax(0,1fr) minmax(0,auto)}
.papel .fila{min-width:0;font-size:.92em;grid-template-columns:minmax(2.6em,auto) minmax(0,1fr) minmax(0,auto)}
.papel .fila>span,.papel .fila>b{min-width:0;overflow-wrap:anywhere}
.papel .totales .fila{grid-template-columns:minmax(0,1fr) auto}
.papel .pie-ticket{font-size:.9em;overflow-wrap:anywhere}
.papel .politica-preview{font-size:.8em;line-height:1.4;overflow-wrap:anywhere}
.papel .politica-preview li{padding-left:0;overflow-wrap:anywhere}
.papel .politica-preview small{font-size:.92em;line-height:1.35}
.papel .promocion-preview{font-size:.86em;line-height:1.35;overflow-wrap:anywhere}
</style>
