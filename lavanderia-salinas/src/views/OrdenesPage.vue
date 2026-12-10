<template>
  <component :is="soloDetalleId ? 'div' : AppShell">
    <div class="ordenes-page force-light" :class="{ 'modo-solo-detalle': soloDetalleId }">
      <div v-if="eliminandoOrdenIndividual" class="loading-overlay">
        <div class="loading-content">
          <ion-spinner name="crescent" />
          <p>Eliminando orden...</p>
        </div>
      </div>
      <div class="ordenes-resumen">
        <div class="ordenes-resumen-titulo">
          <h1>
            {{ estadoActivo === 'todos' ? 'Todas las órdenes'
              : estadoActivo === 'intervencion' ? 'Requieren intervención'
              : textoEstado(estadoActivo) }}
          </h1>
          <div class="ordenes-resumen-acciones">
            <div class="ayuda-alertas-ordenes">
              <button
                type="button"
                class="ayuda-alertas-boton"
                :class="{ activo: ayudaAlertasAbierta }"
                :aria-expanded="ayudaAlertasAbierta"
                aria-label="Ayuda sobre alertas e información de órdenes"
                @click="ayudaAlertasAbierta = !ayudaAlertasAbierta; explicacionIndicadorAbierta = false"
              >
                <ion-icon :icon="helpCircleOutline" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        <div v-if="!soloDetalleId && (ordenesQueRequierenIntervencion.length || entregasTardias.length)" class="ordenes-resumen-alertas">
        <button
          v-if="ordenesQueRequierenIntervencion.length"
          type="button"
          class="ordenes-indicador-alerta"
          :class="{ 'ordenes-indicador-intervencion': ordenesQueRequierenIntervencion.length > 0 }"
          :aria-label="
            ordenesQueRequierenIntervencion.length
              ? `Ver a qué se refiere la alerta de intervención de ${ordenesQueRequierenIntervencion.length} órdenes`
              : `Ver a qué se refiere el número ${entregasTardias.length}`
          "
          :title="
            ordenesQueRequierenIntervencion.length
              ? 'Ver a qué se refiere la alerta de intervención'
              : 'Ver a qué se refiere el número de entregas tardías'
          "
          @click="abrirExplicacionIndicador"
        >
          <ion-icon v-if="ordenesQueRequierenIntervencion.length" :icon="warningOutline" />
          <span v-else>{{ entregasTardias.length > 99 ? '99+' : entregasTardias.length }}</span>
        </button>
          <button
            v-if="entregasTardias.length"
            type="button"
            class="ordenes-retraso-trigger"
            :aria-label="`Ver ${entregasTardias.length} ordenes con retraso`"
            title="Ver ordenes con mas de dos dias de retraso"
            @click="mostrarModalRetrasos = true"
          >
            <span>Con retraso</span>
            <strong>{{ ordenesConRetraso.length }} {{ ordenesConRetraso.length === 1 ? 'orden' : 'ordenes' }}</strong>
          </button>
        </div>
      </div>

      <div v-if="totalPaginas > 1" class="paginacion-ordenes" aria-label="Paginación de órdenes">
        <button
          type="button"
          class="paginacion-btn"
          :disabled="paginaActual === 1"
          @click="paginaAnterior"
        >
          Anterior
        </button>
        <span>Página {{ paginaActual }} de {{ totalPaginas }}</span>
        <button
          type="button"
          class="paginacion-btn"
          :disabled="paginaActual === totalPaginas"
          @click="paginaSiguiente"
        >
          Siguiente
        </button>
      </div>

      <section class="controles-superiores">
        <div class="ordenes-filtros-panel">
          <div class="ordenes-filtros-cabecera">
            <div>
              <strong>Buscar y filtrar órdenes</strong>
            </div>
          </div>

          <div class="search-bar" role="search">
            <ion-icon :icon="searchOutline" aria-hidden="true" />
            <input
              v-model="busqueda"
              type="search"
              aria-label="Buscar órdenes"
              placeholder="Buscar por cliente, teléfono o número de orden..."
            />
            <button
              v-if="!soloDetalleId"
              type="button"
              class="escanear-orden-btn"
              aria-label="Escanear código de barras de una orden"
              title="Escanear orden"
              @click="abrirEscanerOrden"
            >
              <ion-icon :icon="scanOutline" aria-hidden="true" />
            </button>
            <button
              v-if="busqueda"
              type="button"
              class="limpiar-busqueda"
              aria-label="Limpiar búsqueda"
              @click="busqueda = ''"
            >
              <ion-icon :icon="closeOutline" />
            </button>
          </div>

          <div class="ordenes-conteo">
            <span class="resumen-chip">{{ ordenesFiltradas.length }} órdenes</span>
          </div>

          <ion-modal :is-open="mostrarModalRetrasos" class="modal-retrasos" @didDismiss="mostrarModalRetrasos = false">
            <div class="retrasos-modal-contenido force-light" role="dialog" aria-labelledby="titulo-modal-retrasos">
              <header class="retrasos-modal-header">
                <div>
                  <p class="ayuda-modal-etiqueta">Seguimiento de entregas</p>
                  <h2 id="titulo-modal-retrasos">Órdenes con retraso</h2>
                  <p class="retrasos-modal-descripcion">{{ ordenesConRetraso.length }} {{ ordenesConRetraso.length === 1 ? 'orden lleva' : 'órdenes llevan' }} más de 2 días desde su fecha prometida.</p>
                </div>
                <button type="button" class="ayuda-modal-cerrar" aria-label="Cerrar" @click="mostrarModalRetrasos = false">
                  <ion-icon :icon="closeOutline" />
                </button>
              </header>
              <p class="retrasos-modal-contador">Recordatorios abiertos hoy: <strong>{{ totalRecordatoriosAbiertosHoy }}</strong></p>
              <div class="retrasos-modal-lista" aria-label="Lista de órdenes con retraso">
                <p v-if="ordenesConRetraso.length === 0" class="lista-retrasadas-vacia">No hay órdenes con más de dos días de retraso.</p>
                <div v-for="orden in ordenesConRetraso" :key="orden.id" class="orden-retrasada-fila">
                  <button type="button" class="orden-retrasada-numero" @click="verOrdenRetrasada(orden)">
                    Orden {{ orden.numero }}
                  </button>
                  <span class="orden-retrasada-cliente">{{ orden.nombreCliente }}</span>
                  <strong class="orden-retrasada-dias">{{ diasDeRetraso(orden) }} {{ diasDeRetraso(orden) === 1 ? 'día' : 'días' }} de retraso</strong>
                  <span v-if="recordatorioAbiertoHoy(orden.id)" class="orden-retrasada-estado">Enviado hoy</span>
                  <button
                    type="button"
                    class="orden-retrasada-whatsapp"
                    :disabled="!telefonoWhatsAppDeOrden(orden)"
                    :aria-label="`Enviar recordatorio por WhatsApp para la orden ${orden.numero}`"
                    :title="`Enviar recordatorio por WhatsApp a ${orden.nombreCliente}`"
                    @click.stop="enviarRecordatorioWhatsapp(orden)"
                  >
                    <ion-icon :icon="logoWhatsapp" aria-hidden="true" />
                    <span aria-hidden="true">!</span>
                  </button>
                </div>
              </div>
            </div>
          </ion-modal>

          <div class="ordenes-filtros-seccion">
            <span class="ordenes-filtros-etiqueta">Estado</span>
            <div class="chip-row">
              <button
                v-for="filtro in filtrosEstadoVisibles"
                :key="filtro.value"
                class="filtro-chip"
                :class="{ active: estadoActivo === filtro.value }"
                :style="estadoActivo === filtro.value ? { background: filtro.color, borderColor: filtro.color, color: filtro.textOn } : {}"
                @click="seleccionarEstado(filtro.value)"
              >
                <span class="dot" :style="{ background: estadoActivo === filtro.value ? filtro.textOn : filtro.color }"></span>
                {{ filtro.label }}
              </button>
              <button
                type="button"
                class="filtro-chip"
                :class="{ active: soloConMora }"
                :style="soloConMora ? { background: '#b42318', borderColor: '#b42318', color: '#ffffff' } : {}"
                :aria-pressed="soloConMora"
                @click="alternarFiltroMora"
              >
                <span class="dot" :style="{ background: soloConMora ? '#ffffff' : '#b42318' }"></span>
                Con mora
              </button>

            </div>

          </div>

          <div class="ordenes-filtros-pie">
            <div class="filtros-fecha">
              <label class="fecha-filtro-campo" for="filtro-fecha-creacion">
                <span>Creación</span>
                <input
                  id="filtro-fecha-creacion"
                  :value="fechaCreacionFiltro"
                  type="date"
                  class="fecha-filtro-input"
                  @input="onFechaCreacionInput"
                />
              </label>

              <label class="fecha-filtro-campo" for="filtro-fecha-entrega">
                <span>Entrega</span>
                <input
                  id="filtro-fecha-entrega"
                  :value="fechaEntregaFiltro"
                  type="date"
                  class="fecha-filtro-input"
                  @input="onFechaEntregaInput"
                />
              </label>

              <button
                v-if="fechaCreacionFiltro || fechaEntregaFiltro"
                type="button"
                class="filtro-chip filtro-chip-secundario filtro-chip-limpiar"
                @click="limpiarFiltroFecha"
              >
                Limpiar fechas
              </button>
            </div>

            <button
              v-if="esAdministrador"
              type="button"
              class="btn-eliminar-dia"
              title="Eliminar órdenes de un día"
              aria-label="Eliminar órdenes de un día"
              @click="abrirModalEliminarDia"
            >
              <ion-icon :icon="trashOutline" />
              <span>Eliminar por día</span>
            </button>
          </div>
        </div>
      </section>

      <ion-modal :is-open="mostrarModalIntervencion" class="modal-confirmacion" @didDismiss="cerrarModalIntervencion">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">
              <ion-icon :icon="warningOutline" />
            </div>
            <div>
              <p class="modal-confirmacion-titulo">Órdenes que requieren intervención</p>
              <p class="modal-confirmacion-subtitulo">
                Hay {{ ordenesQueRequierenIntervencion.length }} orden{{ ordenesQueRequierenIntervencion.length === 1 ? '' : 'es' }} con pagos, anticipos o entregas que necesitan revisión.
              </p>
            </div>
          </div>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" type="button" @click="cerrarModalIntervencion">Cerrar</button>
            <button class="btn-principal" type="button" @click="irAIntervencion">Ver órdenes</button>
          </div>
        </div>
      </ion-modal>

      <ion-modal
        :is-open="mostrarModalMotivoIntervencion"
        class="modal-confirmacion modal-motivo-intervencion"
        @didDismiss="cerrarModalMotivoIntervencion"
      >
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon peligro-icono">
              <ion-icon :icon="warningOutline" />
            </div>
            <div>
              <p class="modal-confirmacion-titulo">Orden {{ ordenIntervencionSeleccionada?.numero }}</p>
              <p class="modal-confirmacion-subtitulo">Esta orden requiere intervención porque:</p>
            </div>
          </div>

          <p class="motivo-intervencion-modal-texto">
            {{ motivoIntervencion(ordenIntervencionSeleccionada) }}
          </p>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" type="button" @click="cerrarModalMotivoIntervencion">Cerrar</button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalEliminarDia" class="modal-confirmacion" @didDismiss="cerrarModalEliminarDia">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon peligro-icono">
              <ion-icon :icon="trashOutline" />
            </div>
            <div>
              <p class="modal-confirmacion-titulo">Eliminar órdenes por día</p>
              <p class="modal-confirmacion-subtitulo">
                Esta acción eliminará permanentemente las órdenes creadas en la fecha seleccionada.
              </p>
            </div>
          </div>

          <label class="modal-label" for="fecha-eliminar-ordenes">Fecha de creación</label>
          <input id="fecha-eliminar-ordenes" v-model="fechaEliminarDia" type="date" class="modal-input-fecha" />

          <div v-if="fechaEliminarDia" class="resumen-eliminacion-dia">
            <strong>{{ ordenesDelDiaParaEliminar.length }} órdenes encontradas</strong>
            <span>Se eliminarán junto con sus servicios, fotos, anticipos y movimientos.</span>
          </div>

          <p v-if="fechaEliminarDia && ordenesDelDiaParaEliminar.length === 0" class="hint-texto-vacio">
            No hay órdenes creadas en esa fecha.
          </p>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" :disabled="eliminandoOrdenesDia" @click="cerrarModalEliminarDia">Cancelar</button>
            <button
              class="btn-principal peligro"
              :disabled="!fechaEliminarDia || ordenesDelDiaParaEliminar.length === 0 || eliminandoOrdenesDia"
              @click="confirmarEliminarOrdenesDia"
            >
              {{ eliminandoOrdenesDia ? 'Eliminando...' : 'Eliminar órdenes' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <section class="contenido-principal">
        <ion-modal
          :is-open="ayudaAlertasAbierta"
          :backdrop-dismiss="true"
          class="modal-ayuda-alertas"
          @didDismiss="cerrarAyudaAlertas"
        >
          <div class="ayuda-modal-contenido force-light" role="dialog" aria-labelledby="titulo-ayuda-alertas">
            <header class="ayuda-modal-header">
              <div>
                <p class="ayuda-modal-etiqueta">{{ explicacionIndicadorAbierta ? 'Indicador de órdenes' : 'Guía de órdenes' }}</p>
                <h2 id="titulo-ayuda-alertas">
                  {{ explicacionIndicadorAbierta ? '¿Qué significa este indicador?' : 'Alertas e información importante' }}
                </h2>
              </div>
              <button
                type="button"
                class="ayuda-modal-cerrar"
                aria-label="Cerrar ayuda"
                @click="cerrarAyudaAlertas"
              >
                <ion-icon :icon="closeOutline" />
              </button>
            </header>
            <div class="ayuda-modal-secciones">
              <div v-if="explicacionIndicadorAbierta && ordenesQueRequierenIntervencion.length" class="ayuda-alerta-item">
                <ion-icon :icon="warningOutline" aria-hidden="true" />
                <p>
                  El indicador rojo señala {{ ordenesQueRequierenIntervencion.length }} orden{{ ordenesQueRequierenIntervencion.length === 1 ? '' : 'es' }} que requiere{{ ordenesQueRequierenIntervencion.length === 1 ? '' : 'n' }} intervención. Se revisan por posibles inconsistencias de pago, anticipos o entregas al cierre de caja.
                </p>
              </div>
              <div v-else-if="explicacionIndicadorAbierta && entregasTardias.length" class="ayuda-alerta-item">
                <span class="ayuda-alerta-color rojo" aria-hidden="true" />
                <p>
                  El número {{ entregasTardias.length }} corresponde a las entregas pendientes cuya fecha prometida tiene más de 2 días calendario de atraso. No incluye órdenes entregadas, cerradas ni canceladas.
                </p>
              </div>
              <template v-else>
                <div class="ayuda-alerta-item">
                <span class="ayuda-alerta-color naranja" aria-hidden="true" />
                <p><strong>Brillo naranja:</strong> ya pasó la hora prometida de entrega. Es una alerta de retraso; todavía puede estar dentro de los 2 días de gracia.</p>
              </div>
              <div class="ayuda-alerta-item">
                <span class="ayuda-alerta-color rojo" aria-hidden="true" />
                <p><strong>Brillo rojo:</strong> ya transcurrieron los 2 días calendario de gracia y la mora está activa. Se cobra $0.50 por día. Si la mora está suspendida o desactivada, no se muestra en rojo.</p>
              </div>
              <div class="ayuda-alerta-item">
                <ion-icon :icon="warningOutline" aria-hidden="true" />
                <p><strong>Requiere intervención:</strong> revisa la orden porque puede tener un pago incompleto al cerrarse, una entrega que no aparece en el cierre o un anticipo que no aparece en el cierre.</p>
              </div>
              </template>
            </div>
            <p v-if="!explicacionIndicadorAbierta" class="ayuda-alertas-nota">Las órdenes entregadas, cerradas o canceladas no muestran alertas de vencimiento. Selecciona «Requieren intervención» para revisar esas órdenes.</p>
            <div class="ayuda-modal-acciones">
              <button type="button" class="btn-principal" @click="cerrarAyudaAlertas">Cerrar</button>
            </div>
          </div>
        </ion-modal>

        <div class="cards-grid">
            <button
              v-for="orden in ordenesPagina"
              :key="orden.id"
              class="orden-card"
              :class="{ selected: orden.id === ordenSeleccionadaId, ...clasesAlertaEntrega(orden) }"
              :style="{
                '--card-accent': estadoColores[orden.estado].dot,
                '--card-accent-bg': estadoColores[orden.estado].bg,
                '--card-accent-fuerte': estadoColores[orden.estado].textStrong
              }"
              @touchstart.passive="iniciarSwipeTarjeta($event, orden)"
              @touchend="finalizarSwipeTarjeta($event, orden)"
              @touchcancel="cancelarSwipeTarjeta"
              @click="manejarClickTarjeta($event, orden.id)"
            >
            <div class="card-top">
              <div class="card-top-identidad">
                <div class="header-numero">
                  <strong>{{ orden.numero }}</strong>
                </div>
                <span
                  class="pill estado-chip"
                  :style="{ background: '#ffffff', color: estadoColores[orden.estado].textStrong }"
                >
                  {{ textoEstado(orden.estado) }}
                </span>
              </div>
              <button
                v-if="requiereIntervencion(orden)"
                type="button"
                class="card-top-intervencion"
                title="Ver razón de la intervención"
                @click.stop="abrirModalMotivoIntervencion(orden)"
              >
                <ion-icon :icon="warningOutline" />
                <span>Requiere atención</span>
              </button>
            </div>

            <p class="cliente">{{ orden.nombreCliente }}</p>
            <p class="prendas">🧦 {{ Number(orden.cantidadPrendas || 0) }} prenda{{ Number(orden.cantidadPrendas || 0) === 1 ? '' : 's' }}</p>
            <p class="entrega">Entrega: {{ textoEntrega(orden) }}</p>

            <div class="card-bottom">
              <div class="precios-info">
                <span v-if="puedeVerMontos" class="total-label">
                  {{ orden.estadoPago === 'pagado' ? 'Total pagado' : orden.estadoPago === 'anticipo' ? 'Saldo pendiente' : montoMoraOrden(orden) > 0 ? 'Total con mora' : 'Total a pagar' }}
                </span>

                <strong
                  v-if="puedeVerMontos"
                  class="total"
                  :style="{ color: estadoColores[orden.estado].textStrong }"
                >
                  ${{ totalFinalOrden(orden).toFixed(2) }}
                </strong>
              </div>

              <span v-if="puedeVerMontos && orden.estado !== 'cancelada'" class="pill pago pago-card" :class="`pago-${orden.estadoPago}`">
                <ion-icon :icon="orden.estadoPago === 'anticipo' ? cardOutline : iconoEstadoPago(orden.estadoPago) || timeOutline" />
                {{ textoEstadoPago(orden.estadoPago) }}
              </span>
              <div
                v-if="puedeVerMontos && montoMoraOrden(orden) > 0"
                class="card-mora-resumen"
                :aria-label="`Esta orden incluye mora por ${montoMoraOrden(orden).toFixed(2)} dólares`"
              >
                <span aria-hidden="true">⚠️</span>
                <span>Esta orden incluye mora por <strong>${{ montoMoraOrden(orden).toFixed(2) }}</strong></span>
              </div>
            </div>

            </button>

            <div v-if="cargando && ordenesFiltradas.length === 0" class="grid-vacio" aria-live="polite">
              Cargando órdenes...
            </div>
            <div v-else-if="!cargando && errorOrdenes" class="grid-vacio" role="alert">
              No se pudieron cargar las órdenes: {{ errorOrdenes }}
            </div>
            <div v-else-if="!cargando && ordenesFiltradas.length === 0" class="grid-vacio">
              Sin ordenes{{ estadoActivo !== 'todos' ? ' en este estado' : '' }}
            </div>
        </div>

        <div v-if="totalPaginas > 1" class="paginacion-ordenes paginacion-ordenes-inferior" aria-label="Paginación inferior de órdenes">
          <button
            type="button"
            class="paginacion-btn"
            :disabled="paginaActual === 1"
            @click="paginaAnterior"
          >
            Anterior
          </button>
          <span>Página {{ paginaActual }} de {{ totalPaginas }}</span>
          <button
            type="button"
            class="paginacion-btn"
            :disabled="paginaActual === totalPaginas"
            @click="paginaSiguiente"
          >
            Siguiente
          </button>
        </div>
      </section>

      <ion-modal :is-open="detalleAbierto" class="modal-ordenes" @didDismiss="cerrarDetalle">
        <div
          class="modal-detalle force-light"
          :style="ordenSeleccionada ? { '--modal-estado-color': estadoColores[ordenSeleccionada.estado].dot } : {}"
        >
          <div
            class="modal-header orden-header-estado"
            :style="ordenSeleccionada ? {
              background: estadoColores[ordenSeleccionada.estado].bg,
              borderColor: estadoColores[ordenSeleccionada.estado].dot
            } : {}"
          >
            <div class="modal-header-left">
              <div
                class="modal-icon"
                :style="ordenSeleccionada ? {
                  background: estadoColores[ordenSeleccionada.estado].dot,
                  color: '#ffffff'
                } : {}"
              >
                <ion-icon :icon="receiptOutline" />
              </div>
              <div>
                <p
                  class="detalle-numero"
                  :style="ordenSeleccionada ? { color: estadoColores[ordenSeleccionada.estado].textStrong } : {}"
                >Orden {{ ordenSeleccionada?.numero ?? '' }}</p>
                <h2>Detalle de orden</h2>
                <p v-if="ordenSeleccionada?.estado === 'cerrada'" class="orden-cerrada-header">
                  {{ textoCierreOrden(ordenSeleccionada) }}
                </p>
                <p v-else-if="ordenCanceladaCerrada" class="orden-cerrada-header">
                  Orden cancelada y archivada al cierre del turno.
                </p>
              </div>
            </div>

            <div v-if="ordenSeleccionada && requiereIntervencion(ordenSeleccionada)" class="motivo-intervencion-header">
              <ion-icon :icon="warningOutline" />
              <span>{{ motivoIntervencion(ordenSeleccionada) }}</span>
            </div>

            <div class="modal-header-acciones">
              <button v-if="!esOperador" class="btn-icono accion-whatsapp" title="Enviar por WhatsApp" :disabled="peticionOrdenEnCurso" @click="enviarWhatsApp">
                <ion-icon :icon="logoWhatsapp" />
              </button>
              <button
                v-if="!esOperador && ordenSeleccionada?.correo"
                class="btn-icono accion-correo"
                :disabled="enviandoCorreo || peticionOrdenEnCurso"
                :title="enviandoCorreo ? 'Enviando factura...' : 'Enviar factura automáticamente por correo'"
                @click="enviarEmail"
              >
                <ion-spinner v-if="enviandoCorreo" name="crescent" />
                <ion-icon v-else :icon="mailOutline" />
              </button>
              <button
                v-if="ordenSeleccionada"
                class="btn-icono accion-impresion"
                type="button"
                :disabled="impresionEnCurso !== null"
                :title="impresionEnCurso === 'ticket' ? 'Imprimiendo ticket…' : 'Imprimir ticket de orden'"
                :aria-label="impresionEnCurso === 'ticket' ? 'Imprimiendo ticket' : 'Imprimir ticket de orden'"
                @click="imprimirOrdenConBloqueo('ticket', ordenSeleccionada)"
              >
                <ion-spinner v-if="impresionEnCurso === 'ticket'" name="crescent" />
                <ion-icon v-else :icon="printOutline" />
              </button>
              <button
                v-if="ordenSeleccionada"
                class="btn-icono accion-impresion"
                type="button"
                :disabled="impresionEnCurso !== null"
                :title="impresionEnCurso === 'prendas' ? 'Imprimiendo etiqueta…' : 'Imprimir ticket de prendas'"
                :aria-label="impresionEnCurso === 'prendas' ? 'Imprimiendo etiqueta' : 'Imprimir ticket de prendas'"
                @click="imprimirOrdenConBloqueo('prendas', ordenSeleccionada)"
              >
                <ion-spinner v-if="impresionEnCurso === 'prendas'" name="crescent" />
                <ion-icon v-else :icon="shirtOutline" />
              </button>
              <button
                v-if="esAdministrador && !esOperador && !ordenCanceladaCerrada"
                class="btn-icono peligro"
                :disabled="peticionOrdenEnCurso || eliminandoOrdenIndividual"
                title="Eliminar orden"
                @click="confirmarEliminarOrden"
              >
                <ion-icon :icon="trashOutline" />
              </button>
              <button class="cerrar-detalle" @click="cerrarDetalle">
                <ion-icon :icon="closeOutline" />
              </button>
            </div>
          </div>

          <div v-if="ordenSeleccionada" class="modal-body">
            <div class="modal-columna acciones-columna">
              <button
                v-if="mostrarRestaurarCerrada && (ordenSeleccionada.estado === 'cerrada' || ordenCanceladaCerrada)"
                type="button"
                class="restaurar-orden-boton"
                :disabled="restaurandoOrdenCerrada"
                @click="restaurarOrdenCerrada"
              >
                <ion-icon :icon="refreshOutline" />
                <span>{{ restaurandoOrdenCerrada ? 'Restaurando...' : 'Restaurar orden' }}</span>
              </button>
              <fieldset :disabled="ordenCanceladaCerrada" class="orden-detalle-campos">
              <p class="columna-titulo">⚙️ Opciones de modificacion</p>

              <section class="estado-deslizador">
                <div class="estado-barra-header">
                  <div>
                    <p class="label">📍 Progreso de la orden</p>
                    <span class="estado-barra-ayuda">Selecciona una etapa para actualizarla</span>
                  </div>
                  <span
                    class="estado-actual-badge"
                    :style="{
                      '--estado-cuadrito-color': ordenCerradaEstable ? '#6b7280' : estadoColores[ordenSeleccionada.estado].dot,
                      '--estado-cuadrito-fondo': ordenCerradaEstable ? 'rgba(107, 114, 128, 0.16)' : estadoColores[ordenSeleccionada.estado].bg,
                      '--estado-cuadrito-texto': ordenCerradaEstable ? '#4b5563' : estadoColores[ordenSeleccionada.estado].text
                    }"
                  >{{ ordenCanceladaCerrada ? 'Cerrada-Cancelada' : ordenCerradaEstable ? 'Cerrada' : textoEstado(ordenSeleccionada.estado) }}</span>
                </div>

                <div
                  class="estado-pasos"
                  :class="{ 'estado-pasos-cerrados': ordenCerradaEstable }"
                  :style="{ '--estado-progreso-color': colorBarraProgresoEstado, '--estado-progreso-ancho': progresoBarraEstadoPct + '%' }"
                >
                  <div class="estado-pasos-track" aria-hidden="true">
                    <span class="estado-pasos-track-fill"></span>
                  </div>
                  <button
                    v-for="(estado, idx) in estadosCambio"
                    :key="estado.value"
                    type="button"
                    class="estado-paso"
                    :class="{
                      actual: !ordenCerradaEstable && idx === indiceEstadoActualBarra,
                      completado: idx < indiceEstadoActualBarra || ordenCerradaEstable
                    }"
                    :style="{
                      '--estado-cuadrito-color': estadoColores[estado.value].dot,
                      '--estado-cuadrito-fondo': estadoColores[estado.value].bg,
                      '--estado-cuadrito-texto': estadoColores[estado.value].text,
                      '--estado-paso-color': estadoColores[estado.value].dot
                    }"
                    :aria-current="!ordenCerradaEstable && idx === indiceEstadoActualBarra ? 'step' : undefined"
                    :disabled="ordenCerradaEstable || peticionOrdenEnCurso || (ordenSeleccionada.estado === estado.value && !(estado.value === 'entregado' && esAdministrador)) || !estadosCambioVisibles.some((visible) => visible.value === estado.value) || !puedeCambiarEstado(ordenSeleccionada.estado, estado.value) || (turnoCerrado && estado.value !== 'entregado')"
                    :title="ordenCerradaEstable ? 'Orden cerrada' : ordenSeleccionada.estado === estado.value && estado.value === 'entregado' && esAdministrador ? 'Cambiar caja de entrega' : ordenSeleccionada.estado === estado.value ? 'Estado actual' : puedeCambiarEstado(ordenSeleccionada.estado, estado.value) && estadosCambioVisibles.some((visible) => visible.value === estado.value) ? `Cambiar a ${estado.label}` : 'Avanza al siguiente estado'"
                    @click="solicitarCambioEstado(ordenSeleccionada.id, estado.value, 'detalle')"
                  >
                    <span class="estado-paso-indicador" aria-hidden="true">
                      <ion-icon
                        :icon="estado.value !== 'pendiente' && (idx < indiceEstadoActualBarra || ordenCerradaEstable) ? checkmarkCircleOutline : estado.icono"
                      />
                    </span>
                    <span class="estado-paso-titulo">{{ estado.label }}</span>
                    <span v-if="!ordenCerradaEstable && idx === indiceEstadoActualBarra" class="estado-paso-nota">Actual</span>
                    <span v-else-if="idx < indiceEstadoActualBarra || ordenCerradaEstable" class="estado-paso-nota">Completado</span>
                    <span v-else class="estado-paso-nota">Pendiente</span>
                  </button>
                </div>

                <button
                  v-if="ordenSeleccionada.estado !== 'cerrada' && ordenSeleccionada.estado !== 'Cerrada-Cancelada' && esAdministrador && ordenSeleccionada.estado !== 'cancelada'"
                  type="button"
                  class="cancelar-orden-boton"
                  @click="abrirModalCancelarOrden"
                >
                  <ion-icon :icon="banOutline" />
                  Cancelar orden
                </button>

              </section>

              <p v-if="ordenSeleccionada.turnoHuerfano" class="anticipo-error-badge turno-huerfano-badge">
                ⚠️ La entrega no aparece en el cierre de {{ etiquetaCajaTurno(ordenSeleccionada.turnoId) }}.
              </p>

              <section class="detalle-bloque">
                <div class="seccion-titulo">
                  <strong>🧼 Servicios</strong>
                  <div class="seccion-titulo-acciones">
                    <span class="mini-badge">📦 {{ ordenSeleccionada.items.length }} items</span>
                    <button v-if="ordenSeleccionada.estado !== 'cancelada' && ordenSeleccionada.estado !== 'cerrada'" class="link extra" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="abrirModalAgregarProducto">
                      + Agregar servicio
                    </button>
                  </div>
                </div>

                <div class="prendas-editable">
                  <span class="prendas-editable-label">🧦 Prendas recibidas</span>
                  <div class="prendas-editable-control">
                    <input
                      v-model.number="cantidadPrendasBorrador"
                      type="number"
                      min="0"
                      step="1"
                      class="prendas-editable-input"
                      :disabled="!esAdministrador || guardandoPrendas || ordenSeleccionada.estado === 'cerrada'"
                      @input="corregirCantidadPrendasNegativa"
                    />
                    <button
                      v-if="esAdministrador && ordenSeleccionada.estado !== 'cerrada'"
                      type="button"
                      class="prendas-editable-cero"
                      :disabled="guardandoPrendas || (Number(cantidadPrendasBorrador) === 0 && cantidadPrendasAntesDeCero === null)"
                      @click="alternarCantidadPrendasCero"
                    >
                      {{ Number(cantidadPrendasBorrador) === 0 && cantidadPrendasAntesDeCero !== null ? 'Deshacer' : 'Dejar en cero' }}
                    </button>
                    <button
                      v-if="esAdministrador && ordenSeleccionada.estado !== 'cerrada'"
                      type="button"
                      class="prendas-editable-guardar"
                      :disabled="guardandoPrendas || cantidadPrendasBorrador === Number(ordenSeleccionada.cantidadPrendas || 0)"
                      @click="guardarCantidadPrendas"
                    >
                      {{ guardandoPrendas ? 'Guardando...' : '💾 Guardar' }}
                    </button>
                  </div>
                  <p v-if="Number(cantidadPrendasBorrador) === 0" class="prendas-editable-ayuda">
                    <span class="prendas-editable-ayuda-icono" aria-hidden="true">i</span>
                    Si la cantidad queda en 0, omitiremos este dato a ser enviado por WhatsApp o por correo al cliente.
                  </p>
                </div>

                <div class="servicios-lista">
                  <article v-for="item in ordenSeleccionada.items" :key="item.id" class="servicio-linea">
                    <div>
                      <strong>{{ item.nombre }}</strong>
                      <span>{{ item.cantidad }}<template v-if="puedeVerMontos"> x ${{ item.precio.toFixed(2) }}</template></span>
                    </div>
                    <div class="linea-derecha">
                      <strong v-if="puedeVerMontos">${{ (item.precio * item.cantidad).toFixed(2) }}</strong>
                      <button v-if="esAdministrador && !['cerrada', 'Cerrada-Cancelada'].includes(ordenSeleccionada.estado)" type="button" class="btn-quitar-mini" title="Quitar producto" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="abrirModalQuitarItem(item)">
                        <ion-icon :icon="trashOutline" />
                      </button>
                    </div>
                  </article>
                  <p v-if="ordenSeleccionada.items.length === 0" class="hint-texto-vacio">
                    Sin productos en esta orden.
                  </p>
                </div>
              </section>

              <section class="detalle-bloque">
                <div class="seccion-titulo">
                  <strong>💵 Cargos extra</strong>
                  <button v-if="ordenSeleccionada.estado !== 'cancelada' && ordenSeleccionada.estado !== 'cerrada'" type="button" class="link extra" :disabled="peticionOrdenEnCurso || turnoCerrado" @click.stop="abrirModalCargoExtra">
                    + Agregar cargo extra
                  </button>
                </div>

                <div v-if="ordenSeleccionada.cargosExtra.length" class="servicios-lista cargos-extra-lista">
                  <article v-for="cargo in ordenSeleccionada.cargosExtra" :key="cargo.id" class="servicio-linea">
                    <div>
                      <strong>{{ textoCargoExtra(cargo.descripcion) }}</strong>
                      <span>{{ formatearFechaHoraModal(cargo.fecha) }}</span>
                    </div>
                    <div class="linea-derecha">
                      <strong v-if="puedeVerMontos">${{ cargo.monto.toFixed(2) }}</strong>
                      <button v-if="esAdministrador && ordenSeleccionada.estado !== 'cerrada' && ordenSeleccionada.estado !== 'Cerrada-Cancelada'" type="button" class="btn-quitar-mini" title="Eliminar cargo" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="eliminarCargoExtraSeleccionado(cargo.id)">
                        <ion-icon :icon="trashOutline" />
                      </button>
                    </div>
                  </article>
                </div>
                <p v-else class="hint-texto-vacio">Sin cargos extra registrados.</p>
              </section>

              <section class="detalle-bloque orden-tareas-bloque">
                <div class="seccion-titulo">
                  <strong>✅ Tareas</strong>
                  <button
                    v-if="puedeGestionarTareasOrden"
                    type="button"
                    class="link extra"
                    :disabled="peticionOrdenEnCurso || cargandoTareasOrden || !ordenPermiteTareas"
                    @click="abrirAsignacionTareasDesdeDetalle"
                  >+ Asignar tarea</button>
                </div>
                <p v-if="ordenSeleccionada.estado === 'listo'" class="orden-tareas-cerradas">
                  Estado en listo: no hay más trabajo por hacer en la orden.
                </p>
                <div v-if="cargandoTareasOrden" class="orden-tareas-cargando" role="status">
                  <ion-spinner name="crescent" /> Cargando tareas...
                </div>
                <p v-else-if="errorTareasOrden" class="asignacion-tareas-error" role="alert">{{ errorTareasOrden }}</p>
                <div v-else-if="tareasOrdenDetalle.length" class="servicios-lista orden-tareas-lista">
                  <article v-for="tarea in tareasOrdenDetalle" :key="tarea.id" class="servicio-linea orden-tarea-linea">
                    <template v-if="tareaEnEdicionId === tarea.id">
                      <div class="orden-tarea-edicion">
                        <input v-model="tituloTareaEdicion" class="modal-input-texto" maxlength="120" aria-label="Título de la tarea" />
                        <select v-model="asignadoTareaEdicion" class="modal-input-select" aria-label="Asignar tarea a">
                          <option v-for="usuario in usuariosTareasDisponibles" :key="usuario.id" :value="usuario.id">{{ usuario.nombre }}</option>
                        </select>
                        <div class="orden-tarea-edicion-acciones">
                          <button type="button" class="orden-tarea-edicion-cancelar" :disabled="guardandoEdicionTarea" @click="cancelarEdicionTarea">Cancelar</button>
                          <button type="button" class="orden-tarea-edicion-guardar" :disabled="guardandoEdicionTarea" @click="guardarEdicionTarea(tarea)">{{ guardandoEdicionTarea ? 'Guardando...' : 'Guardar' }}</button>
                        </div>
                      </div>
                    </template>
                    <template v-else>
                      <div>
                        <strong><span class="orden-tarea-emoji">{{ tarea.emoji || '📋' }}</span> {{ tituloVisibleTareaOrden(tarea.titulo) }}</strong>
                        <span>{{ tarea.asignadaA }} · {{ tarea.completada ? 'Completada' : 'Pendiente' }}</span>
                      </div>
                      <div v-if="esAdministrador && ordenPermiteTareas" class="linea-derecha orden-tarea-acciones">
                        <button type="button" class="link extra" :disabled="guardandoEdicionTarea || eliminandoTareaOrdenId === tarea.id" @click="iniciarEdicionTarea(tarea)">Editar</button>
                        <button type="button" class="btn-quitar-mini" :disabled="guardandoEdicionTarea || eliminandoTareaOrdenId === tarea.id" aria-label="Eliminar tarea" @click="eliminarTareaDeOrden(tarea)">
                          <ion-spinner v-if="eliminandoTareaOrdenId === tarea.id" name="crescent" />
                          <ion-icon v-else :icon="trashOutline" />
                        </button>
                      </div>
                    </template>
                  </article>
                </div>
                <p v-else class="hint-texto-vacio">No hay tareas asignadas a esta orden.</p>
              </section>

              <section v-if="esAdministrador && ordenSeleccionada.estado !== 'cerrada' && ordenSeleccionada.estado !== 'cancelada'" class="detalle-bloque">
                <div class="seccion-titulo">
                  <strong>🏷️ Descuentos</strong>
                  <button class="link extra" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="abrirModalDescuento">
                    + Aplicar descuento
                  </button>
                </div>

                <div v-if="ordenSeleccionada.descuento > 0" class="servicios-lista">
                  <article class="servicio-linea">
                    <div>
                      <strong>Descuento aplicado</strong>
                      <span>{{ formatearFechaHoraModal(ordenSeleccionada.updatedAt) }}</span>
                    </div>
                    <div class="linea-derecha">
                      <strong v-if="puedeVerMontos">-${{ ordenSeleccionada.descuento.toFixed(2) }}</strong>
                    </div>
                  </article>
                </div>
                <p v-else class="hint-texto-vacio">Sin descuentos aplicados.</p>
              </section>

              <section class="detalle-bloque">
                <div class="seccion-titulo">
                  <strong>📸 Fotos</strong>
                    <label v-if="ordenSeleccionada.estado !== 'cancelada' && ordenSeleccionada.estado !== 'cerrada'" class="link btn-subir-foto-link">
                    + Agregar
                    <input type="file" accept="image/*" multiple hidden :disabled="peticionOrdenEnCurso || turnoCerrado" @change="manejarFotosOrden" />
                  </label>
                </div>
                <div class="fotos-grid">
                  <div v-for="(foto, index) in ordenSeleccionada.fotos" :key="foto" class="foto-item">
                    <img :src="foto" alt="Foto de la orden" />
                    <button v-if="ordenSeleccionada.estado !== 'cerrada'" type="button" class="btn-quitar-foto" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="eliminarFotoSeleccionada(index)">×</button>
                  </div>
                  <div v-if="ordenSeleccionada.fotos.length === 0" class="foto-vacia">
                    📷 Foto
                  </div>
                </div>
              </section>

              <section class="detalle-bloque notas">
                <div class="seccion-titulo">
                  <strong>📝 Notas internas</strong>
                  <button v-if="ordenSeleccionada.estado !== 'cerrada'" class="link extra" :disabled="guardandoNota || peticionOrdenEnCurso || turnoCerrado" @click="guardarNota">
                    <ion-icon :icon="saveOutline" />
                    {{ guardandoNota ? 'Guardando...' : 'Guardar nota' }}
                  </button>
                </div>
                <textarea
                  v-model="notaBorrador"
                  class="nota-input"
                  :disabled="ordenSeleccionada.estado === 'cerrada'"
                  :aria-busy="guardandoNota"
                  aria-label="Nota interna de la orden"
                  placeholder="Ej: Se embolso, falta planchar, cliente pide entrega temprano..."
                />
                <p v-if="notaGuardada" class="nota-estado nota-estado-exito" aria-live="polite">
                  ✅ Nota guardada correctamente.
                </p>
                <p v-if="errorNota" class="nota-estado nota-estado-error" role="alert">
                  ⚠️ {{ errorNota }}
                </p>
              </section>
              </fieldset>
            </div>

            <div class="modal-columna info-columna">
              <fieldset :disabled="ordenCanceladaCerrada" class="orden-detalle-campos">
              <p class="columna-titulo">{{ esOperador ? '📋 Información de la orden' : '💰 Informacion de la orden y dinero' }}</p>

              <section class="detalle-bloque cliente-box">
                <div class="detalle-bloque-head">
                  <div>
                    <p class="label">👤 Informacion del cliente</p>
                    <strong v-if="!editandoCliente">{{ ordenSeleccionada.nombreCliente }}</strong>
                  </div>
                  <div class="cliente-indicadores">
                    <div
                      v-if="clienteFrecuenteOrdenSeleccionada"
                      class="cliente-lealtad-insignia"
                      :title="`Cliente recurrente · ${clienteFrecuenteOrdenSeleccionada.totalOrdenes} órdenes`"
                    >
                      <ion-icon :icon="starOutline" aria-hidden="true" />
                      <span class="cliente-lealtad-detalle">
                        <strong>Recurrente</strong>
                        <span>{{ clienteFrecuenteOrdenSeleccionada.totalOrdenes }} órdenes</span>
                      </span>
                    </div>
                    <a
                      v-if="tarjetaLealtadOrdenSeleccionada"
                      href="#"
                      role="button"
                      class="cliente-programa-lealtad"
                      aria-label="Lealtad: ver visitas del cliente"
                      title="Ver visitas del programa de lealtad"
                      @click.prevent="mostrarModalInformacionLealtad = true"
                      @keydown.space.prevent="mostrarModalInformacionLealtad = true"
                    >
                      <ion-icon :icon="giftOutline" aria-hidden="true" />
                      <span>Lealtad</span>
                    </a>
                    <ion-spinner
                      v-else-if="cargandoTarjetaLealtadOrden"
                      class="cliente-lealtad-consultando"
                      name="crescent"
                      aria-label="Consultando lealtad"
                    />
                    <span
                      v-else-if="errorConsultaTarjetaLealtadOrden"
                      class="cliente-lealtad-error"
                      role="alert"
                      title="No se pudo consultar la tarjeta de lealtad"
                    >
                      Error
                    </span>
                  </div>
                </div>

                <template v-if="editandoCliente && ordenSeleccionada.estado !== 'cerrada'">
                  <label class="modal-label cliente-edicion-label">Nombre</label>
                  <input v-model="clienteBorrador.nombre" class="modal-input-texto" type="text" />
                  <label class="modal-label cliente-edicion-label">Celular</label>
                  <div class="cliente-telefono-edicion">
                    <input
                      v-model="clienteBorrador.codigoPais"
                      class="modal-input-texto cliente-codigo-pais-input"
                      type="tel"
                      inputmode="tel"
                      maxlength="5"
                      aria-label="Código de país"
                      placeholder="+503"
                    />
                    <input v-model="clienteBorrador.telefono" class="modal-input-texto" type="tel" inputmode="numeric" />
                  </div>
                  <label class="modal-label cliente-edicion-label">Correo electronico</label>
                  <input v-model="clienteBorrador.correo" class="modal-input-texto" type="email" />
                  <p v-if="errorEdicionCliente" class="nota-estado nota-estado-error">{{ errorEdicionCliente }}</p>
                  <div class="cliente-edicion-acciones">
                    <button type="button" class="btn-outline" :disabled="guardandoCliente" @click="cancelarEdicionCliente">Cancelar</button>
                    <button type="button" class="btn-principal" :disabled="guardandoCliente" @click="guardarEdicionCliente">
                      {{ guardandoCliente ? 'Guardando...' : 'Guardar cambios' }}
                    </button>
                  </div>
                </template>
                <template v-else>
                  <span>📱 {{ ordenSeleccionada.codigoPais }} {{ ordenSeleccionada.telefono }}</span>
                  <span v-if="ordenSeleccionada.correo">✉️ {{ ordenSeleccionada.correo }}</span>
                  <button v-if="esAdministrador && ordenSeleccionada.estado !== 'cerrada'" type="button" class="link cliente-editar-btn" @click="iniciarEdicionCliente">
                    Editar datos del cliente
                  </button>
                </template>
                <span v-if="ordenSeleccionada.envioDomicilio && ordenSeleccionada.direccionEntrega">
                  🏠 Dirección de entrega: {{ ordenSeleccionada.direccionEntrega }}
                </span>
              </section>

              <section class="detalle-grid">
                <div v-if="puedeVerMontos" class="mini-card">
                  <p class="label">💳 Estado de pago</p>
                  <strong>{{ textoEstadoPago(ordenSeleccionada.estadoPago) }}</strong>
                  <button
                    v-if="ordenSeleccionada.estado !== 'cancelada' && (ordenSeleccionada.estado !== 'cerrada' || requiereIntervencion(ordenSeleccionada)) && (ordenSeleccionada.estadoPago === 'porCobrar' || (esAdministrador && ordenSeleccionada.estadoPago === 'pagado'))"
                    class="link"
                    :disabled="peticionOrdenEnCurso || turnoCerrado"
                    @click="cambiarEstadoPago(ordenSeleccionada.id)"
                  >
                    {{ ordenSeleccionada.estadoPago === 'pagado' ? 'Regresar a por cobrar' : 'Marcar Pagado' }}
                  </button>
                </div>

                <div class="mini-card">
                  <p class="label">📅 Fecha de entrega</p>
                  <div class="selector-fecha-orden">
                    <span class="fecha-orden-input fecha-orden-visual" aria-hidden="true">
                      <span>{{ textoFechaEditable(fechaEntregaBorrador) }}</span>
                      <ion-icon :icon="calendarOutline" />
                    </span>
                    <input
                      v-model="fechaEntregaBorrador"
                      type="date"
                      class="fecha-orden-picker"
                      aria-label="Fecha de entrega"
                      :disabled="!esAdministrador || ordenSeleccionada.estado === 'cerrada'"
                    />
                  </div>
                  <input v-model="horaEntregaBorrador" type="time" class="fecha-orden-input" :disabled="!esAdministrador || ordenSeleccionada.estado === 'cerrada'" />
                  <span v-if="ordenSeleccionada.moraDiasCobrados > 0">Mora acumulada: ${{ (ordenSeleccionada.moraDiasCobrados * 0.5).toFixed(2) }} ({{ ordenSeleccionada.moraDiasCobrados }} días)</span>
                  <span
                    v-if="recalculandoMoraOrdenId === ordenSeleccionada.id"
                    class="mora-recalculando"
                    role="status"
                    aria-live="polite"
                  >
                    <ion-spinner name="crescent" />
                    Recalculando mora...
                  </span>
                  <button
                    v-else-if="
                      moraRecalculoPendienteId === ordenSeleccionada.id &&
                      ordenSeleccionada.moraActiva !== false &&
                      !ordenSeleccionada.moraDetenida
                    "
                    type="button"
                    class="mora-reintentar"
                    @click="reintentarRecalculoMora"
                  >
                    Reintentar cálculo de mora
                  </button>
                </div>

                <div class="mini-card">
                  <p class="label">🗓️ Fecha de creacion</p>
                  <div class="selector-fecha-orden">
                    <span class="fecha-orden-input fecha-orden-visual" aria-hidden="true">
                      <span>{{ textoFechaEditable(fechaCreacionBorrador) }}</span>
                      <ion-icon :icon="calendarOutline" />
                    </span>
                    <input
                      v-model="fechaCreacionBorrador"
                      type="date"
                      class="fecha-orden-picker"
                      aria-label="Fecha de creación"
                      :disabled="!esAdministrador"
                    />
                  </div>
                  <span>🕒 Hora: {{ formatearHora(ordenSeleccionada.createdAt) }}</span>
                </div>
              </section>

              <button
                v-if="esAdministrador"
                type="button"
                class="guardar-fechas-orden"
                :disabled="
                  guardandoFechas ||
                  peticionOrdenEnCurso ||
                  recalculandoMoraOrdenId === ordenSeleccionada.id
                "
                @click="guardarFechasOrden"
              >
                {{ guardandoFechas ? 'Actualizando...' : '💾 Guardar fechas' }}
              </button>

              <section v-if="esAdministrador && !['entregado','cerrada','cancelada'].includes(ordenSeleccionada.estado)" class="detalle-bloque mora-control">
                <div class="seccion-titulo">
                  <strong>⚠️ Control de mora</strong>
                  <div class="seccion-titulo-acciones">
                    <button
                      v-if="!esOperador && montoMoraOrden(ordenSeleccionada) > 0"
                      type="button"
                      class="mora-recordatorio-whatsapp"
                      :disabled="!numeroWhatsappOrden"
                      title="Notificar cargo de mora por WhatsApp"
                      aria-label="Notificar cargo de mora por WhatsApp"
                      @click="notificarCargoMoraWhatsapp"
                    >
                      <ion-icon :icon="logoWhatsapp" aria-hidden="true" />
                      <span aria-hidden="true">!</span>
                    </button>
                    <button
                      v-if="ordenSeleccionada.moraActiva !== false && !ordenSeleccionada.moraDetenida"
                      type="button"
                      class="mora-accion mora-accion-detener"
                      :disabled="peticionOrdenEnCurso"
                      @click="detenerMoraSeleccionada"
                    >
                      <span aria-hidden="true">Ⅱ</span> Suspender mora
                    </button>
                    <button
                      v-else-if="ordenSeleccionada.moraActiva !== false && ordenSeleccionada.moraDetenida"
                      type="button"
                      class="mora-accion mora-accion-reanudar"
                      :disabled="peticionOrdenEnCurso"
                      @click="reanudarMoraSeleccionada"
                    >
                      <span aria-hidden="true">▶</span> Reanudar mora
                    </button>
                    <button
                      v-else
                      type="button"
                      class="mora-accion mora-accion-aplicar"
                      :disabled="peticionOrdenEnCurso"
                      @click="aplicarMoraSeleccionada"
                    >
                      <span aria-hidden="true">⚠</span> Aplicar mora
                    </button>
                    <button
                      v-if="
                        ordenSeleccionada.moraAntiguaDiasPendientes > 0 &&
                        ordenSeleccionada.moraActiva !== false &&
                        !ordenSeleccionada.moraDetenida
                      "
                      type="button"
                      class="mora-accion mora-accion-aplicar-antigua"
                      :disabled="peticionOrdenEnCurso"
                      @click="aplicarMoraAntiguaSeleccionada"
                    >
                      <ion-spinner v-if="peticionOrdenEnCurso && aplicandoMoraAntigua" name="crescent" />
                      <span v-else aria-hidden="true">↻</span>
                      {{ peticionOrdenEnCurso && aplicandoMoraAntigua ? 'Aplicando...' : 'Aplicar mora antigua' }}
                    </button>
                    <button
                      v-if="montoMoraOrden(ordenSeleccionada) > 0"
                      type="button"
                      class="mora-accion mora-accion-eliminar"
                      :disabled="peticionOrdenEnCurso"
                      @click="eliminarMoraSeleccionada"
                    >
                      <span aria-hidden="true">×</span> Eliminar mora
                    </button>
                  </div>
                </div>
                <p v-if="ordenSeleccionada.moraDetenida" class="hint-texto-vacio mora-estado mora-estado-detenida">Acumulación detenida</p>
                <p v-else-if="ordenSeleccionada.moraActiva === false" class="hint-texto-vacio mora-estado mora-estado-inactiva">Mora desactivada</p>
                <p v-else class="hint-texto-vacio mora-estado mora-estado-activa">Activa: $0.50 por día después de 2 días calendario de gracia</p>
              </section>

              <section
                v-if="puedeVerMontos"
                class="total-box"
                :class="ordenSeleccionada.estadoPago === 'pagado' ? 'total-box-pagado' : 'total-box-pendiente'"
              >
                <div class="total-box-principal">
                  <span>
                    {{ ordenSeleccionada.estadoPago === 'pagado'
                      ? '✓ Orden pagada'
                      : (ordenSeleccionada.estadoPago === 'anticipo' ? '💵 Saldo restante' : '💵 Total a pagar') }}
                  </span>
                  <strong>${{ totalFinalOrden(ordenSeleccionada).toFixed(2) }} USD</strong>
                </div>
                <div v-if="ordenSeleccionada.estadoPago === 'anticipo'" class="total-box-detalle">
                  <span>➖ Anticipo recibido</span>
                  <strong>-${{ ordenSeleccionada.montoRecibido.toFixed(2) }}</strong>
                </div>
                <div v-if="montoMoraOrden(ordenSeleccionada) > 0" class="total-box-detalle">
                  <span>🧾 Total de la orden</span>
                  <strong>${{ (ordenSeleccionada.total - montoMoraOrden(ordenSeleccionada)).toFixed(2) }}</strong>
                </div>
                <div v-if="montoMoraOrden(ordenSeleccionada) > 0" class="total-box-detalle total-box-mora">
                  <span>⚠️ Cargo por mora</span>
                  <strong>+${{ montoMoraOrden(ordenSeleccionada).toFixed(2) }}</strong>
                </div>
                <div v-if="ordenSeleccionada.estadoPago === 'anticipo' && montoMoraOrden(ordenSeleccionada) === 0" class="total-box-detalle total-box-total">
                  <span>🧾 Total de la orden</span>
                  <strong>${{ ordenSeleccionada.total.toFixed(2) }}</strong>
                </div>
              </section>

              <section v-if="puedeVerMontos" class="detalle-bloque pago-box">
                <div class="seccion-titulo">
                  <strong>💰 Pago y anticipos</strong>
                  <button
                    v-if="ordenSeleccionada.estado !== 'cancelada'"
                    class="link extra"
                    :disabled="peticionOrdenEnCurso"
                    @click="abrirModalAnticipo"
                  >
                    + Registrar anticipo
                  </button>
                </div>

                <div class="pago-resumen">
                  <div>
                    <p class="label">✅ Recibido</p>
                    <strong>${{ ordenSeleccionada.montoRecibido.toFixed(2) }}</strong>
                  </div>
                  <div>
                    <p class="label">📍 Estado</p>
                    <strong>{{ textoEstadoPago(ordenSeleccionada.estadoPago) }}</strong>
                  </div>
                </div>

                <div v-if="ordenSeleccionada.metodoPago === 'tarjeta' && (ordenSeleccionada.tarjetaMonto || ordenSeleccionada.tarjetaReferencia)" class="metodo-pago-detalle">
                  <div class="metodo-pago-header">
                    <ion-icon :icon="cardOutline" />
                    <strong>💳 Pago con tarjeta</strong>
                  </div>
                  <div v-if="ordenSeleccionada.tarjetaMonto" class="pago-detalle-linea">
                    <span>Monto:</span>
                    <strong>${{ ordenSeleccionada.tarjetaMonto.toFixed(2) }}</strong>
                  </div>
                  <div v-if="ordenSeleccionada.tarjetaReferencia" class="pago-detalle-linea">
                    <span>Referencia:</span>
                    <strong>{{ ordenSeleccionada.tarjetaReferencia }}</strong>
                  </div>
                </div>

                <div v-if="ordenSeleccionada.metodoPago === 'transferencia' && (ordenSeleccionada.transferenciaMonto || ordenSeleccionada.transferenciaComprobante)" class="metodo-pago-detalle">
                  <div class="metodo-pago-header">
                    <ion-icon :icon="swapHorizontalOutline" />
                    <strong>🔁 Transferencia</strong>
                  </div>
                  <div v-if="ordenSeleccionada.transferenciaMonto" class="pago-detalle-linea">
                    <span>Monto:</span>
                    <strong>${{ ordenSeleccionada.transferenciaMonto.toFixed(2) }}</strong>
                  </div>
                  <div v-if="ordenSeleccionada.transferenciaComprobante" class="pago-detalle-linea">
                    <span>Comprobante:</span>
                    <button type="button" class="comprobante-link" @click="abrirModalComprobante(ordenSeleccionada.transferenciaComprobante)">
                      <ion-icon :icon="imageOutline" />
                      Ver comprobante
                    </button>
                  </div>
                </div>

                <div v-if="ordenSeleccionada.anticipos.length" class="servicios-lista">
                  <article v-for="(anticipo, indice) in ordenSeleccionada.anticipos" :key="anticipo.id" class="servicio-linea" :class="{ 'anticipo-huerfano': anticipo.cierreHuerfano }">
                    <div>
                      <strong>💵 {{ textoTipoCobro(ordenSeleccionada, indice) }}</strong>
                      <span>{{ formatearFechaHoraModal(anticipo.fecha) }}</span>
                      <span v-if="anticipo.cierreHuerfano" class="anticipo-error-badge">⚠️ El anticipo no aparece en el cierre de {{ etiquetaCajaTurno(anticipo.turnoId) }}</span>
                    </div>
                    <div class="linea-derecha">
                      <strong>${{ anticipo.monto.toFixed(2) }}</strong>
                      <button v-if="esAdministrador && ordenSeleccionada.estado !== 'cancelada'" type="button" class="btn-quitar-mini" title="Eliminar anticipo" :disabled="peticionOrdenEnCurso || turnoCerrado" @click="eliminarAnticipoSeleccionado(anticipo.id)">
                        <ion-icon :icon="trashOutline" />
                      </button>
                    </div>
                  </article>
                </div>
                <p v-else class="hint-texto-vacio">Sin anticipos registrados.</p>

                <button
                  v-if="ordenSeleccionada.estado !== 'cancelada' && (ordenSeleccionada.estado !== 'cerrada' || requiereIntervencion(ordenSeleccionada)) && (ordenSeleccionada.estadoPago === 'porCobrar' || (esAdministrador && ordenSeleccionada.estadoPago === 'pagado'))"
                  class="link"
                  :disabled="peticionOrdenEnCurso || turnoCerrado"
                  @click="cambiarEstadoPago(ordenSeleccionada.id)"
                >
                  {{ ordenSeleccionada.estadoPago === 'pagado' ? 'Regresar a por cobrar' : 'Marcar facturada' }}
                </button>
              </section>

              <section class="detalle-bloque movimientos">
                <div class="seccion-titulo">
                  <strong>📜 Movimientos</strong>
                </div>
                <div class="movimientos-filtros" role="group" aria-label="Filtrar movimientos">
                  <button
                    v-for="filtro in filtrosMovimiento"
                    :key="filtro.valor"
                    type="button"
                    class="movimientos-filtro"
                    :class="{ activo: filtroMovimientoActivo === filtro.valor }"
                    :aria-pressed="filtroMovimientoActivo === filtro.valor"
                    @click="filtroMovimientoActivo = filtro.valor"
                  >
                    {{ filtro.etiqueta }}
                  </button>
                </div>
                <div class="movimientos-lista">
                  <article
                    v-for="mov in movimientosFiltrados"
                    :key="mov.id"
                    class="movimiento"
                    :class="mov.esIntervencion ? 'movimiento-rojo movimiento-intervencion' : claseMovimiento(mov.texto)"
                    :style="mov.esIntervencion ? {} : estiloColorMovimiento(mov.texto)"
                  >
                    <div class="movimiento-bullet" :class="mov.esIntervencion ? 'movimiento-rojo' : claseMovimientoBullet(mov.texto)">+</div>
                    <div>
                      <strong :class="mov.esIntervencion ? 'movimiento-texto-rojo' : claseTextoMovimiento(mov.texto)">{{ textoMovimientoVisible(mov.texto) }}</strong>
                      <span>👤 Usuario a cargo: {{ mov.usuarioNombre || 'Sistema' }}</span> <br>
                      <span v-if="mov.esIntervencion">⚠️ Estado actual de la orden</span>
                      <span v-else>🕒 Fecha: {{ formatearFechaHoraModal(mov.fecha) }}</span>
                    </div>
                  </article>
                  <p v-if="movimientosFiltrados.length === 0" class="hint-texto-vacio">
                    No hay movimientos para este filtro.
                  </p>
                </div>
              </section>
              </fieldset>
            </div>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalRestaurar" class="modal-confirmacion" @didDismiss="cerrarModalRestaurar">
        <div class="modal-restaurar-contenido force-light">
          <div class="modal-restaurar-icono">
            <ion-icon :icon="refreshOutline" />
          </div>
          <p class="modal-confirmacion-titulo">Restaurar orden</p>
          <p class="modal-confirmacion-subtitulo">
            La orden {{ ordenSeleccionada?.numero ?? '' }} volverá a estado pendiente para asignarla a una caja válida.
          </p>

          <p v-if="ordenCanceladaCerrada" class="modal-confirmacion-subtitulo">
            Los pagos eliminados al cancelar no se recuperarán; los insumos de la orden volverán a descontarse del inventario.
          </p>
          <div v-else class="restaurar-resumen">
            <div class="restaurar-resumen-item restaurar-resumen-eliminar">
              <ion-icon :icon="trashOutline" />
              <div>
                <strong>Se eliminará el pago del cierre</strong>
                <span>
                  ${{ montoPagosTurnoEntrega.toFixed(2) }} del turno donde se marcó la entrega.
                </span>
              </div>
            </div>
            <div class="restaurar-resumen-item restaurar-resumen-conservar">
              <ion-icon :icon="checkmarkCircleOutline" />
              <div>
                <strong>Se conservarán los anticipos anteriores</strong>
                <span>
                  {{ anticiposOtrosTurnos.length }} anticipo{{ anticiposOtrosTurnos.length === 1 ? '' : 's' }} de otros turnos no se tocará{{ anticiposOtrosTurnos.length === 1 ? '' : 'n' }}.
                </span>
              </div>
            </div>
          </div>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" type="button" :disabled="restaurandoOrdenCerrada" @click="cerrarModalRestaurar">Cancelar</button>
            <button class="btn-principal" type="button" :disabled="restaurandoOrdenCerrada" @click="confirmarRestaurarOrden">
              <ion-spinner v-if="restaurandoOrdenCerrada" name="crescent" />
              {{ restaurandoOrdenCerrada ? 'Restaurando...' : 'Restaurar orden' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalComprobante" class="modal-comprobante" @didDismiss="cerrarModalComprobante">
        <div class="modal-comprobante-contenido force-light">
          <div class="modal-comprobante-header">
            <strong>Comprobante de transferencia</strong>
            <button class="cerrar-detalle" @click="cerrarModalComprobante">
              <ion-icon :icon="closeOutline" />
            </button>
          </div>

          <div class="modal-comprobante-body">
            <img
              v-if="comprobanteEsImagen"
              :src="comprobanteActual"
              alt="Comprobante de transferencia"
              class="comprobante-imagen"
            />
            <iframe
              v-else
              :src="comprobanteActual"
              title="Comprobante de transferencia"
              class="comprobante-frame"
            />
          </div>

          <a :href="comprobanteActual" target="_blank" rel="noreferrer" class="comprobante-externo-link">
            Abrir en nueva pestaña
          </a>
        </div>
      </ion-modal>

      <ion-modal
        :is-open="mostrarConfirmacionPagoEntrega"
        :animated="false"
        class="modal-confirmacion"
        :backdrop-dismiss="false"
        @didDismiss="alCerrarConfirmacionPagoEntrega"
      >
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">$</div>
            <div>
              <p class="modal-confirmacion-titulo">Confirmar pago pendiente</p>
              <p class="modal-confirmacion-subtitulo">
                Pago a procesar por
                <strong>${{ saldoPendienteEntrega.toFixed(2) }} USD</strong>
                para la orden {{ ordenCambioPendiente?.numero ?? '' }}.
              </p>
            </div>
          </div>
          <div class="modal-confirmacion-botones">
            <button class="btn-outline" type="button" :disabled="peticionOrdenEnCurso" @click="cancelarConfirmacionPagoEntrega">Cancelar</button>
            <button class="btn-principal" type="button" :disabled="peticionOrdenEnCurso" @click="aceptarConfirmacionPagoEntrega">
              {{ peticionOrdenEnCurso ? 'Procesando...' : 'Aceptar' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarConfirmacionEstado" :animated="false" class="modal-confirmacion" @didDismiss="cancelarCambioEstado">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">!</div>
            <div>
            <p class="modal-confirmacion-titulo">
              {{ confirmarTareasPendientesOrden ? 'Tareas pendientes en esta orden' : (verificandoTareasPendientesOrden ? 'Revisando tareas pendientes' : 'Confirmar cambio de estado') }}
            </p>
              <p v-if="!confirmarTareasPendientesOrden" class="modal-confirmacion-subtitulo">
              {{ mensajeConfirmacionEstado }}
              </p>
            </div>
          </div>

          <div v-if="confirmarTareasPendientesOrden" class="tareas-pendientes-confirmacion">
            <div
              v-for="tarea in tareasPendientesOrden"
              :key="tarea.id"
              class="tarea-pendiente-confirmacion"
            >
              <strong>{{ tarea.titulo }}</strong>
              <span>Asignada a {{ tarea.asignadaA }}</span>
            </div>
            <label class="modal-label" for="motivo-confirmacion-tareas">
              Motivo para confirmar estas tareas (obligatorio)
            </label>
            <textarea
              id="motivo-confirmacion-tareas"
              v-model="motivoConfirmacionTareas"
              class="nota-input"
              maxlength="500"
              rows="3"
              placeholder="Escribe la razón por la cual estás completando estas tareas por la persona asignada."
            />
          </div>

          <template v-if="estadoObjetivoCambio === 'entregado'">
            <div
              v-if="esAdministrador && !turno.abierto"
              style="margin-top: 12px; padding: 12px 14px; border-radius: 12px; background: linear-gradient(135deg, #fff7ed, #ffedd5); border: 1px solid #fdba74; color: #9a4d00; font-weight: 600; line-height: 1.4;"
            >
              No se pueden entregar órdenes del día actual si no hay una caja abierta. Solo se pueden registrar entregas en cajas antiguas.
            </div>
            <div v-if="esAdministrador" class="anticipo-antiguo-toggle">
              <label class="toggle-check">
                <input type="checkbox" v-model="registrarEntregaAntigua" @change="alCambiarEntregaAntigua" />
                {{ ordenCambioPendiente?.estado === 'entregado' ? 'Cambiar caja de entrega' : 'Registrar entrega antigua' }}
              </label>
            </div>
            <template v-if="esAdministrador && registrarEntregaAntigua">
              <label class="modal-label">Turno</label>
              <select v-model="turnoIdEntregaAntigua" class="modal-input-select">
                <option value="" disabled>Selecciona un turno</option>
                <option v-for="opcion in turnosParaAnticipoAntiguo" :key="opcion.id" :value="opcion.id">
                  {{ opcion.etiqueta }}
                </option>
              </select>
            </template>
          </template>

          <label v-if="esAdministrador" class="toggle-check">
            <input type="checkbox" v-model="enviarNotificacionCambioEstado" />
            Enviar notificación por correo
          </label>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cancelarCambioEstado">Cancelar</button>
            <button
              class="btn-principal"
              :disabled="peticionOrdenEnCurso || verificandoTareasPendientesOrden || (confirmarTareasPendientesOrden && !motivoConfirmacionTareas.trim()) || (turnoCerrado && estadoObjetivoCambio !== 'entregado') || (esAdministrador && registrarEntregaAntigua && !turnoIdEntregaAntigua)"
              @click="confirmarCambioEstado"
            >
              {{ verificandoTareasPendientesOrden ? 'Revisando...' : peticionOrdenEnCurso ? (confirmarTareasPendientesOrden ? 'Completando...' : 'Guardando...') : confirmarTareasPendientesOrden ? 'Confirmar completadas' : 'Confirmar' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <ion-modal
        :is-open="mostrarConfirmacionImpresionEntrega"
        :animated="false"
        class="modal-confirmacion"
        @didDismiss="cerrarConfirmacionImpresionEntrega"
      >
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon"><ion-icon :icon="printOutline" /></div>
            <div>
              <p class="modal-confirmacion-titulo">¿Imprimir el ticket?</p>
              <p class="modal-confirmacion-subtitulo">
                La orden {{ ordenTicketPendiente?.numero ?? '' }} se entregó correctamente.
              </p>
            </div>
          </div>
          <div class="modal-confirmacion-botones">
            <button class="btn-outline" type="button" @click="responderConfirmacionImpresionEntrega(false)">No, continuar</button>
            <button class="btn-principal" type="button" @click="responderConfirmacionImpresionEntrega(true)">Sí, imprimir</button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalCargoExtra" class="modal-confirmacion" @didDismiss="cerrarModalCargoExtra">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">$</div>
            <div>
              <p class="modal-confirmacion-titulo">Agregar cargo extra</p>
              <p class="modal-confirmacion-subtitulo">
                Se sumará al total de la orden {{ ordenSeleccionada?.numero ?? '' }}.
              </p>
            </div>
          </div>

          <template v-if="!extraAgregadoEnModal">
          <label class="modal-label">Descripción</label>
          <input
            v-model="descripcionCargoExtra"
            class="modal-input-texto"
            type="text"
            placeholder="Ej: Mancha difícil, planchado extra..."
          />

          <label class="modal-label">Monto</label>
          <div class="modal-input-monto">
            <span>$</span>
            <input v-model.number="montoCargoExtra" type="number" min="0" step="0.01" placeholder="0.00" />
          </div>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cerrarModalCargoExtra">Cancelar</button>
            <button class="btn-principal" :disabled="montoCargoExtra <= 0 || peticionOrdenEnCurso || turnoCerrado" @click="confirmarCargoExtra">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Agregar' }}
            </button>
          </div>
          </template>
          <section v-else class="extra-notificacion" aria-live="polite">
            <p class="extra-guardado">Cargo extra agregado a la orden {{ ordenSeleccionada?.numero }}.</p>
            <p v-if="mensajeNotificacionExtra" class="extra-contacto-ayuda" aria-live="polite">{{ mensajeNotificacionExtra }}</p>
            <button v-if="!mostrarOpcionesNotificacion" class="btn-principal" type="button" @click="mostrarOpcionesNotificacion = true">Notificar al cliente</button>
            <template v-else>
              <p class="extra-notificacion-titulo">¿Cómo deseas notificarle?</p>
              <div class="modal-confirmacion-botones">
                <button class="btn-outline" type="button" :disabled="!ordenSeleccionada?.correo || enviandoCorreo" @click="notificarExtraPorCorreo">{{ enviandoCorreo ? 'Enviando...' : 'Vía correo' }}</button>
                <button class="btn-principal" type="button" :disabled="!ordenSeleccionada?.telefono" @click="notificarExtraPorWhatsApp">Vía WhatsApp</button>
              </div>
              <p v-if="!ordenSeleccionada?.correo || !ordenSeleccionada?.telefono" class="extra-contacto-ayuda">
                {{ !ordenSeleccionada?.correo ? 'La orden no tiene correo registrado. ' : '' }}{{ !ordenSeleccionada?.telefono ? 'La orden no tiene teléfono registrado.' : '' }}
              </p>
            </template>
            <button class="btn-outline" type="button" @click="cerrarModalCargoExtra">Listo</button>
          </section>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalEliminarMora" class="modal-confirmacion" @didDismiss="cerrarModalEliminarMora">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">!</div>
            <div>
              <p class="modal-confirmacion-titulo">Eliminar cargos por mora</p>
              <p class="modal-confirmacion-subtitulo">
                ¿Qué deseas hacer después de eliminar los cargos actuales de la orden {{ ordenSeleccionada?.numero ?? '' }}?
              </p>
            </div>
          </div>
          <p class="hint-texto-vacio">
            Si reinicias el conteo, los días de mora anteriores quedarán sin cobrar y podrás aplicarlos después con el botón «Aplicar mora antigua». Si la orden ya venció, el próximo cargo se generará mañana; si aún no vence, se respetarán la fecha de entrega y los dos días de gracia. También puedes suspender la mora futura.
          </p>
          <div class="modal-confirmacion-botones mora-eliminar-botones">
            <button class="btn-outline" type="button" :disabled="peticionOrdenEnCurso" @click="cerrarModalEliminarMora">Cancelar</button>
            <button class="btn-outline" type="button" :disabled="peticionOrdenEnCurso" @click="confirmarEliminarMora(false)">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Eliminar y reiniciar conteo' }}
            </button>
            <button class="btn-principal peligro" type="button" :disabled="peticionOrdenEnCurso" @click="confirmarEliminarMora(true)">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Eliminar y suspender' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalAnticipo" class="modal-confirmacion" @didDismiss="cerrarModalAnticipo">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">$</div>
            <div>
              <p class="modal-confirmacion-titulo">Registrar anticipo</p>
              <p class="modal-confirmacion-subtitulo">
                Se sumará al monto recibido de la orden {{ ordenSeleccionada?.numero ?? '' }}.
              </p>
            </div>
          </div>

          <label class="modal-label">Monto</label>
          <div class="modal-input-monto">
            <span>$</span>
            <input v-model.number="montoAnticipoModal" type="number" min="0" step="0.01" placeholder="0.00" />
          </div>

          <div v-if="esAdministrador" class="anticipo-antiguo-toggle">
            <label class="toggle-check">
              <input type="checkbox" v-model="registrarAnticipoAntiguo" />
              Registrar anticipo antiguo
            </label>
          </div>
          <template v-if="esAdministrador && registrarAnticipoAntiguo">
            <label class="modal-label">Turno</label>
            <select v-model="turnoIdAnticipoAntiguo" class="modal-input-select">
              <option value="" disabled>Selecciona un turno</option>
              <option v-for="opcion in turnosParaAnticipoAntiguo" :key="opcion.id" :value="opcion.id">
                {{ opcion.etiqueta }}
              </option>
            </select>
          </template>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cerrarModalAnticipo">Cancelar</button>
            <button class="btn-principal" :disabled="montoAnticipoModal <= 0 || peticionOrdenEnCurso" @click="confirmarAnticipoModal">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Registrar' }}
            </button>
          </div>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalAgregarProducto" class="modal-confirmacion" @didDismiss="cerrarModalAgregarProducto">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">+</div>
            <div>
              <p class="modal-confirmacion-titulo">Agregar servicio</p>
              <p class="modal-confirmacion-subtitulo">
                Se sumará a la orden {{ ordenSeleccionada?.numero ?? '' }}.
              </p>
            </div>
          </div>

          <template v-if="!extraAgregadoEnModal">
          <input
            v-model="busquedaProducto"
            class="modal-input-texto"
            type="text"
            placeholder="Buscar servicio..."
          />

          <div class="lista-productos-modal">
            <div
              v-for="servicio in productosFiltrados"
              :key="servicio.id"
              class="producto-modal-item"
            >
              <div>
                <strong>{{ servicio.nombre }}</strong>
                <span v-if="puedeVerMontos">${{ servicio.precio.toFixed(2) }} / {{ etiquetaUnidadProducto(servicio.unidad) }}</span>
              </div>
              <div class="producto-cantidad-control">
                <button type="button" class="cantidad-btn" :disabled="cantidadServicio(servicio.id) === 0" @click="cambiarCantidadServicio(servicio.id, -1)">-</button>
                <span>{{ cantidadServicio(servicio.id) }}</span>
                <button type="button" class="cantidad-btn" @click="cambiarCantidadServicio(servicio.id, 1)">+</button>
              </div>
            </div>
            <p v-if="productosFiltrados.length === 0" class="hint-texto-vacio">
              No se encontraron servicios.
            </p>
          </div>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cerrarModalAgregarProducto">Cancelar</button>
            <button class="btn-principal" :disabled="!hayServiciosSeleccionados || peticionOrdenEnCurso || turnoCerrado" @click="agregarServiciosSeleccionados">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Agregar seleccionados' }}
            </button>
          </div>
          </template>
          <section v-else class="extra-notificacion" aria-live="polite">
            <p class="extra-guardado">Servicio extra agregado a la orden {{ ordenSeleccionada?.numero }}.</p>
            <p v-if="mensajeNotificacionExtra" class="extra-contacto-ayuda" aria-live="polite">{{ mensajeNotificacionExtra }}</p>
            <button v-if="!mostrarOpcionesNotificacion" class="btn-principal" type="button" @click="mostrarOpcionesNotificacion = true">Notificar al cliente</button>
            <template v-else>
              <p class="extra-notificacion-titulo">¿Cómo deseas notificarle?</p>
              <div class="modal-confirmacion-botones">
                <button class="btn-outline" type="button" :disabled="!ordenSeleccionada?.correo || enviandoCorreo" @click="notificarExtraPorCorreo">{{ enviandoCorreo ? 'Enviando...' : 'Vía correo' }}</button>
                <button class="btn-principal" type="button" :disabled="!ordenSeleccionada?.telefono" @click="notificarExtraPorWhatsApp">Vía WhatsApp</button>
              </div>
              <p v-if="!ordenSeleccionada?.correo || !ordenSeleccionada?.telefono" class="extra-contacto-ayuda">
                {{ !ordenSeleccionada?.correo ? 'La orden no tiene correo registrado. ' : '' }}{{ !ordenSeleccionada?.telefono ? 'La orden no tiene teléfono registrado.' : '' }}
              </p>
            </template>
            <button class="btn-outline" type="button" @click="cerrarModalAgregarProducto">Listo</button>
          </section>
        </div>
      </ion-modal>

      <ion-modal :is-open="mostrarModalQuitarItem" class="modal-confirmacion" @didDismiss="cerrarModalQuitarItem">
        <div class="modal-confirmacion-contenido force-light">
          <div class="modal-confirmacion-header">
            <div class="modal-confirmacion-icon">!</div>
            <div>
              <p class="modal-confirmacion-titulo">Quitar producto</p>
              <p class="modal-confirmacion-subtitulo">
                {{ itemAQuitar ? `Se quitará "${itemAQuitar.nombre}" de la orden ${ordenSeleccionada?.numero ?? ''}.` : '' }}
              </p>
            </div>
          </div>

          <label class="modal-label">Motivo (requerido)</label>
          <textarea
            v-model="razonQuitarItem"
            class="nota-input"
            placeholder="Ej: Se agregó por error, cliente lo canceló..."
          />

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cerrarModalQuitarItem">Cancelar</button>
            <button class="btn-principal peligro" :disabled="!razonQuitarItem.trim() || peticionOrdenEnCurso || turnoCerrado" @click="confirmarQuitarItem">
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Quitar producto' }}
            </button>
          </div>
        </div>
      </ion-modal>
    <ion-modal :is-open="mostrarModalCancelarOrden" class="modal-confirmacion" @didDismiss="cerrarModalCancelarOrden">
      <div class="modal-confirmacion-contenido force-light">
        <div class="modal-confirmacion-header">
          <div class="modal-confirmacion-icon">!</div>
          <div>
            <p class="modal-confirmacion-titulo">Cancelar orden</p>
            <p class="modal-confirmacion-subtitulo">
              Orden {{ ordenSeleccionada?.numero ?? '' }} se marcará como cancelada.
            </p>
          </div>
        </div>

        <label class="modal-label">Motivo (requerido)</label>
        <textarea v-model="razonCancelacion" class="nota-input" placeholder="Ej: Cliente canceló, orden duplicada..." />

        <label v-if="esAdministrador" class="toggle-check">
          <input type="checkbox" v-model="enviarNotificacionCancelacion" />
          Enviar notificación por correo
        </label>

        <div class="modal-confirmacion-botones">
          <button class="btn-outline" @click="cerrarModalCancelarOrden">Volver</button>
          <button class="btn-principal peligro" :disabled="cancelandoOrden || peticionOrdenEnCurso || !turno.abierto" @click="confirmarCancelarOrden">
            {{ cancelandoOrden || peticionOrdenEnCurso ? 'Cancelando...' : 'Cancelar orden' }}
          </button>
        </div>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalDescuento" class="modal-confirmacion" @didDismiss="cerrarModalDescuento">
      <div class="modal-confirmacion-contenido force-light">
        <div class="modal-confirmacion-header">
          <div class="modal-confirmacion-icon">%</div>
          <div>
            <p class="modal-confirmacion-titulo">Aplicar descuento</p>
            <p class="modal-confirmacion-subtitulo">
              Se aplicará un descuento a la orden {{ ordenSeleccionada?.numero ?? '' }}.
            </p>
          </div>
        </div>

        <label class="modal-label">Tipo de descuento</label>
        <div class="descuento-tipo-selector">
          <button
            type="button"
            class="descuento-tipo-btn"
            :class="{ active: tipoDescuento === 'porcentaje' }"
            @click="tipoDescuento = 'porcentaje'"
          >
            Porcentaje
          </button>
          <button
            type="button"
            class="descuento-tipo-btn"
            :class="{ active: tipoDescuento === 'monto' }"
            @click="tipoDescuento = 'monto'"
          >
            Monto fijo
          </button>
        </div>

        <label class="modal-label">
          {{ tipoDescuento === 'porcentaje' ? 'Porcentaje de descuento' : 'Monto de descuento' }}
        </label>
        <div class="modal-input-monto">
          <span>{{ tipoDescuento === 'porcentaje' ? '%' : '$' }}</span>
          <input
            v-model.number="valorDescuento"
            :type="tipoDescuento === 'porcentaje' ? 'number' : 'number'"
            :min="tipoDescuento === 'porcentaje' ? 1 : 0.01"
            :max="tipoDescuento === 'porcentaje' ? 100 : undefined"
            :step="tipoDescuento === 'porcentaje' ? 1 : 0.01"
            :placeholder="tipoDescuento === 'porcentaje' ? '0' : '0.00'"
          />
        </div>

        <div v-if="ordenSeleccionada && valorDescuento > 0" class="descuento-preview">
          <p>
            <strong>Subtotal actual:</strong> ${{ ordenSeleccionada.subtotal.toFixed(2) }}
          </p>
          <p>
            <strong>Descuento a aplicar:</strong> ${{ calcularDescuentoPreview().toFixed(2) }}
          </p>
          <p>
            <strong>Total con descuento:</strong> ${{ (ordenSeleccionada.subtotal - calcularDescuentoPreview()).toFixed(2) }}
          </p>
        </div>

        <div class="modal-confirmacion-botones">
          <button class="btn-outline" @click="cerrarModalDescuento">Cancelar</button>
          <button
            class="btn-principal"
            :disabled="valorDescuento <= 0 || peticionOrdenEnCurso || turnoCerrado"
            @click="confirmarDescuento"
          >
            {{ peticionOrdenEnCurso ? 'Aplicando...' : 'Aplicar descuento' }}
          </button>
        </div>
      </div>
    </ion-modal>

    <ion-modal
      :is-open="mostrarModalAsignarTareas"
      class="modal-confirmacion modal-asignar-tareas"
      :backdrop-dismiss="false"
    >
      <div class="modal-confirmacion-contenido force-light">
        <div class="modal-confirmacion-header asignacion-tareas-header">
          <div class="modal-confirmacion-icon">✓</div>
          <div>
            <p class="modal-confirmacion-titulo">{{ modoTareasEnDetalle ? 'Agregar tareas a la orden' : 'Asignar tareas a la orden' }}</p>
            <p class="modal-confirmacion-subtitulo">
              Orden {{ ordenRecepcionPendiente?.numero ?? '' }}.
            </p>
            <p v-if="tareasAsignadasGuardadasEnModal" class="asignacion-tareas-guardadas" role="status">
              {{ tareasAsignadasGuardadasEnModal }} {{ tareasAsignadasGuardadasEnModal === 1 ? 'tarea asignada' : 'tareas asignadas' }}{{ modoTareasEnDetalle ? ' a la orden.' : '. La orden seguirá pendiente hasta continuar.' }}
            </p>
          </div>
          <button
            type="button"
            class="asignacion-tareas-cerrar"
            aria-label="Cancelar asignación"
            :disabled="guardandoTareasAsignacion || accionTareasEnCurso !== ''"
            @click="cancelarAsignacionTareas"
          >
            <ion-icon :icon="closeOutline" aria-hidden="true" />
          </button>
        </div>

        <template v-if="puedeAsignarTareasOrden">
          <div v-if="cargandoUsuariosTareas" class="asignacion-tareas-estado">
            <ion-spinner name="crescent" /> Cargando usuarios...
          </div>
          <p v-else-if="errorUsuariosTareas" class="asignacion-tareas-error" role="alert">
            {{ errorUsuariosTareas }}
          </p>
          <p v-else-if="usuariosTareasDisponibles.length === 0" class="asignacion-tareas-error" role="alert">
            No hay usuarios activos disponibles para asignar.
          </p>

          <div v-else class="asignacion-tareas-contenido">
            <div class="asignacion-tareas-lista">
              <div v-for="(tarea, index) in borradoresTareasOrden" :key="tarea.id" class="asignacion-tarea-fila">
                <div class="asignacion-tarea-titulo">
                  <strong>Tarea {{ index + 1 }}</strong>
                  <button
                    v-if="borradoresTareasOrden.length > 1"
                    type="button"
                    class="asignacion-tarea-quitar"
                    :aria-label="`Quitar tarea ${index + 1}`"
                    @click="quitarBorradorTareaOrden(index)"
                  >
                    ×
                  </button>
                </div>
                <div class="asignacion-tarea-campos">
                  <label class="modal-label" :for="`tipo-tarea-orden-${tarea.id}`">Tarea</label>
                  <select :id="`tipo-tarea-orden-${tarea.id}`" v-model="tarea.tipo" class="modal-input-select">
                    <option value="" disabled>Selecciona una tarea</option>
                    <option v-for="opcion in opcionesTareasOrden" :key="opcion.valor" :value="opcion.valor">
                      {{ opcion.etiqueta }}
                    </option>
                  </select>
                  <input
                    v-if="tarea.tipo === 'otra'"
                    v-model="tarea.otra"
                    class="modal-input-texto"
                    type="text"
                    maxlength="120"
                    placeholder="Escribe la tarea que se asignará"
                  />
                  <label class="modal-label" :for="`usuario-tarea-orden-${tarea.id}`">Asignar a</label>
                  <select :id="`usuario-tarea-orden-${tarea.id}`" v-model="tarea.asignadaAId" class="modal-input-select">
                    <option value="" disabled>Selecciona un usuario</option>
                    <option v-for="usuario in usuariosTareasDisponibles" :key="usuario.id" :value="usuario.id">
                      {{ usuario.nombre }} · {{ usuario.rol }}
                    </option>
                  </select>
                </div>
              </div>
            </div>
            <button
              type="button"
              class="asignacion-tarea-agregar"
              :disabled="guardandoTareasAsignacion || accionTareasEnCurso !== ''"
              @click="agregarBorradorTareaOrden"
            >
              <span aria-hidden="true">+</span>
              Agregar tarea para otra persona
            </button>
          </div>
          <p v-if="errorAsignacionTareas" class="asignacion-tareas-error" role="alert">
            {{ errorAsignacionTareas }}
          </p>
        </template>
        <p v-else class="asignacion-tareas-aviso">
          Solo cajeros y administradores pueden asignar tareas. Puedes continuar sin asignar.
        </p>

        <div class="modal-confirmacion-botones asignacion-tareas-acciones">
          <button
            v-if="!modoTareasEnDetalle"
            class="btn-outline"
            type="button"
            :disabled="guardandoTareasAsignacion || accionTareasEnCurso !== '' || tareasAsignadasGuardadasEnModal > 0"
            @click="continuarSinAsignarTareas"
          >
            <ion-spinner v-if="accionTareasEnCurso === 'no-asignar'" name="crescent" />
            {{ accionTareasEnCurso === 'no-asignar' ? 'Continuando...' : 'No asignar y continuar' }}
          </button>
          <button
            v-if="puedeAsignarTareasOrden"
            class="btn-outline"
            type="button"
            :disabled="guardandoTareasAsignacion || accionTareasEnCurso !== '' || cargandoUsuariosTareas || usuariosTareasDisponibles.length === 0 || Boolean(errorUsuariosTareas)"
            @click="guardarAsignacionTareas"
          >
            <ion-spinner v-if="accionTareasEnCurso === 'crear' || guardandoTareasAsignacion" name="crescent" />
            {{ guardandoTareasAsignacion || accionTareasEnCurso === 'crear' ? 'Guardando...' : (modoTareasEnDetalle ? 'Asignar tarea' : 'Solo crear tarea') }}
          </button>
          <button
            v-if="puedeAsignarTareasOrden && !modoTareasEnDetalle"
            class="btn-principal"
            type="button"
            :disabled="guardandoTareasAsignacion || accionTareasEnCurso !== '' || cargandoUsuariosTareas || usuariosTareasDisponibles.length === 0 || Boolean(errorUsuariosTareas)"
            @click="continuarConTareasAsignadas"
          >
            <ion-spinner v-if="accionTareasEnCurso === 'continuar' || guardandoTareasAsignacion" name="crescent" />
            {{ accionTareasEnCurso === 'continuar' ? 'Continuando...' : 'Asignar y continuar' }}
          </button>
        </div>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalRecepcion" class="modal-confirmacion" @didDismiss="cerrarModalRecepcion">
      <div class="modal-confirmacion-contenido force-light">
        <div class="modal-confirmacion-header">
          <div class="modal-confirmacion-icon">📦</div>
          <div>
            <p class="modal-confirmacion-titulo">Confirmar recepción</p>
            <p class="modal-confirmacion-subtitulo">
              Orden {{ ordenRecepcionPendiente?.numero ?? ordenSeleccionada?.numero ?? '' }}
            </p>
          </div>
        </div>

        <div class="detalle-recepcion">
          <p class="recepcion-resumen">
            Registradas en la orden: <strong>{{ ordenRecepcionPendiente?.cantidadPrendas ?? 0 }}</strong> prendas
          </p>

          <label class="modal-label">Prendas recibidas ahora</label>
          <div class="modal-input-monto">
            <span>#</span>
            <input
              v-model.number="cantidadRecibidaModal"
              type="number"
              min="0"
              step="1"
              placeholder="0"
            />
          </div>

          <label class="modal-label">Nota de recepción</label>
          <textarea
            v-model="notaRecepcionModal"
            class="nota-input"
            placeholder="Ej: faltan 2 prendas negras del lote"
          />

          <p class="recepcion-ayuda">
            Si la cantidad recibida es diferente a la registrada, la nota es obligatoria.
          </p>

          <label v-if="esAdministrador" class="toggle-check">
            <input type="checkbox" v-model="enviarNotificacionRecepcion" />
            Enviar notificación por correo
          </label>

          <div class="modal-confirmacion-botones">
            <button class="btn-outline" @click="cerrarModalRecepcion">Cancelar</button>
            <button
              class="btn-principal"
              :disabled="peticionOrdenEnCurso || turnoCerrado"
              @click="confirmarRecepcionModal"
            >
              {{ peticionOrdenEnCurso ? 'Guardando...' : 'Confirmar recepción' }}
            </button>
          </div>
        </div>
      </div>
    </ion-modal>
    <ion-modal :is-open="mostrarEscanerOrden" class="modal-escaner-orden" @didPresent="conectarEscanerOrden" @didDismiss="cerrarEscanerOrden">
      <section class="escaner-orden-contenido" role="dialog" aria-labelledby="titulo-escaner-orden">
        <header class="escaner-orden-header">
          <div>
            <p class="escaner-orden-eyebrow">Búsqueda de orden</p>
            <h2 id="titulo-escaner-orden">Escanear código de barras</h2>
            <p>Centra el código de la etiqueta dentro del recuadro.</p>
          </div>
          <button type="button" class="escaner-orden-cerrar" aria-label="Cerrar escáner" @click="cerrarEscanerOrden">
            <ion-icon :icon="closeOutline" aria-hidden="true" />
          </button>
        </header>
        <div class="escaner-orden-camara">
          <video ref="videoEscanerOrden" autoplay playsinline muted aria-label="Cámara para escanear el código de barras de la orden" />
          <span class="escaner-orden-marco" aria-hidden="true"><span class="escaner-orden-linea" /></span>
          <p v-if="cargandoEscanerOrden" role="status">Activando cámara...</p>
          <p v-else-if="errorEscanerOrden" class="escaner-orden-error" role="alert">{{ errorEscanerOrden }}</p>
          <p v-else>Apunta al código de barras de la etiqueta de prendas.</p>
        </div>
        <footer class="escaner-orden-acciones">
          <button v-if="errorEscanerOrden" type="button" class="escaner-orden-reintentar" :disabled="cargandoEscanerOrden" @click="conectarEscanerOrden">
            {{ cargandoEscanerOrden ? 'Activando...' : 'Reintentar c\u00e1mara' }}
          </button>
          <button type="button" class="escaner-orden-cancelar" @click="cerrarEscanerOrden">Cerrar</button>
        </footer>
      </section>
    </ion-modal>
    <ConfirmarVisitaLealtadModal
      :is-open="mostrarModalLealtad"
      :nombre-cliente="ordenLealtadPendiente?.nombreCliente ?? 'el cliente'"
      :orden-numero="ordenLealtadPendiente?.numero ?? ''"
      :procesando="procesandoVisitaLealtad"
      :error="errorVisitaLealtad"
      :resultado="resultadoVisitaLealtad"
      @close="cerrarModalLealtad"
      @confirm="confirmarVisitaLealtad"
    />
    <ion-modal
      :is-open="mostrarModalInformacionLealtad"
      class="modal-confirmacion modal-lealtad-detalle"
      @didDismiss="mostrarModalInformacionLealtad = false"
    >
      <section class="lealtad-info-contenido force-light" role="dialog" aria-labelledby="titulo-lealtad-orden">
        <button
          type="button"
          class="lealtad-info-cerrar"
          aria-label="Cerrar información de lealtad"
          @click="mostrarModalInformacionLealtad = false"
        >
          <ion-icon :icon="closeOutline" aria-hidden="true" />
        </button>
        <div class="lealtad-info-icono"><ion-icon :icon="giftOutline" aria-hidden="true" /></div>
        <p class="lealtad-info-etiqueta">Programa de lealtad</p>
        <h2 id="titulo-lealtad-orden">{{ tarjetaLealtadOrdenSeleccionada?.nombre || ordenSeleccionada?.nombreCliente }}</h2>
        <p class="lealtad-info-descripcion">Este cliente pertenece al programa de lealtad.</p>
        <div class="lealtad-info-visitas">
          <strong>{{ tarjetaLealtadOrdenSeleccionada?.sellos ?? 0 }}</strong>
          <span>visitas acumuladas</span>
        </div>
        <p v-if="tarjetaLealtadOrdenSeleccionada?.meta" class="lealtad-info-meta">
          Meta: {{ tarjetaLealtadOrdenSeleccionada.meta }} visitas
        </p>
        <button type="button" class="lealtad-info-entendido" @click="mostrarModalInformacionLealtad = false">
          Entendido
        </button>
      </section>
    </ion-modal>
    </div>
  </component>
</template>

<script setup lang="ts">
const props = defineProps<{
  soloDetalleId?: string | null
  mostrarRestaurarCerrada?: boolean
}>()
const emit = defineEmits<{
  cerrado: []
  'restaurar-cerrada': [id: string]
}>()

import AppShell from '@/components/AppShell.vue'
import ConfirmarVisitaLealtadModal from '@/components/ConfirmarVisitaLealtadModal.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiBaseUrl } from '@/composables/useApiConfig'
import { IonIcon, IonModal, IonSpinner, onIonViewWillEnter, toastController } from '@ionic/vue'
import {
  useOrdenes,
  ordenRequiereIntervencion,
  type Orden,
  type OrdenEstado,
  type OrdenItem,
  type EstadoPago,
  type TareaOrden
} from '@/composables/useOrdenes'
import { combinarFechaHoraCentroamerica, fechaHoyCentroamerica, fechaISOaCentroamerica, formatearFechaCentroamerica, formatearFechaCentroamericaMesCorto } from '@/composables/useFechas'
import { useCatalogo } from '@/composables/Usecatalogo'
import { useClientes } from '@/composables/useClientes'
import { getEquipo, type UsuarioEquipo } from '@/composables/useEquipo'
import { useHistorialCierres } from '@/composables/useHistorialCierres'
import { buscarTarjetaLealtadPorTelefono, registrarVisitaLealtad, type TarjetaLealtad } from '@/composables/useLealtad'
import { useTurno } from '@/composables/useTurno'
import { useSesion } from '@/composables/useSesion'
import { useTareas } from '@/composables/useTareas'
import { enviarCorreoNotificacion } from '@/composables/useCorreo'
import { enviarFacturaOrdenPorCorreo, generarHtmlFacturaOrden, resumirCargosExtraMora } from '@/composables/Usepedido'
import { disenoTicketEntregado, imprimirTicketOrden as imprimirTicketOrdenCompartido, imprimirTicketPrendas as imprimirTicketPrendasCompartido } from '@/utils/documentosOrden'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import {
  checkmarkCircleOutline,
  closeOutline,
  logoWhatsapp,
  saveOutline,
  mailOutline,
  receiptOutline,
  cardOutline,
  swapHorizontalOutline,
  imageOutline,
  searchOutline,
  trashOutline,
  addCircleOutline,
  timeOutline,
  refreshOutline,
  checkmarkDoneOutline,
  bagCheckOutline,
  lockClosedOutline,
  banOutline,
  warningOutline,
  helpCircleOutline,
  giftOutline,
  printOutline,
  shirtOutline,
  starOutline,
  calendarOutline,
  scanOutline,
} from 'ionicons/icons'
const route = useRoute()
const router = useRouter()

let pingModalInterval: number | undefined
let refrescarOrdenModalInterval: number | undefined
let pingModalAbortController: AbortController | null = null
let pingModalEnCurso = false
let refrescarOrdenModalEnCurso = false
let pingModalErrorRegistrado = false

const detenerPingModal = () => {
  if (pingModalInterval !== undefined) {
    window.clearInterval(pingModalInterval)
    pingModalInterval = undefined
  }
  pingModalAbortController?.abort()
  pingModalAbortController = null
  pingModalEnCurso = false
  if (refrescarOrdenModalInterval !== undefined) {
    window.clearInterval(refrescarOrdenModalInterval)
    refrescarOrdenModalInterval = undefined
  }
  refrescarOrdenModalEnCurso = false
}

const pingServidorMientrasEditaOrden = async () => {
  if (pingModalEnCurso) return
  pingModalEnCurso = true
  const controlador = new AbortController()
  pingModalAbortController = controlador
  const timeout = window.setTimeout(() => controlador.abort(), 4000)
  try {
    const respuesta = await fetch(`${getApiBaseUrl()}/ping`, {
      cache: 'no-store',
      signal: controlador.signal
    })
    if (!respuesta.ok) throw new Error(`El servidor respondió con HTTP ${respuesta.status}.`)
    pingModalErrorRegistrado = false
  } catch (error) {
    if (!controlador.signal.aborted && !pingModalErrorRegistrado) {
      console.warn('No se pudo mantener activo el servidor mientras se edita la orden:', error)
      pingModalErrorRegistrado = true
    }
  } finally {
    window.clearTimeout(timeout)
    if (pingModalAbortController === controlador) pingModalAbortController = null
    pingModalEnCurso = false
  }
}

const { servicios, cargarCatalogo } = useCatalogo()
const { clientesConEstado } = useClientes()
const { turno } = useTurno()
const { esAdministrador, esOperador, usuarioActual } = useSesion()
const { cargarTareas, actualizarTarea, eliminarTarea } = useTareas()
const puedeAsignarTareasOrden = computed(() => {
  const rolActual = usuarioActual.value?.rol.trim().toLowerCase()
  return esAdministrador.value || rolActual === 'cajero'
})
const puedeGestionarTareasOrden = puedeAsignarTareasOrden
const puedeVerMontos = computed(() => true)
const { historialCierres, cargarHistorial } = useHistorialCierres()
const mostrarRestaurarCerrada = computed(() =>
  props.mostrarRestaurarCerrada === true || esAdministrador.value
)

const {
  ordenes,
  totalOrdenes,
  cargando,
  error: errorOrdenes,
  cargarOrdenes,
  obtenerOrdenPorId,
  refrescarOrden,
  actualizarOrden,
  asignarTareasAOrden,
  obtenerTareasOrden,
  consultarTareasPendientesOrden,
  cambiarEstado,
  marcarPago,
  registrarAnticipo,
  agregarCargoExtra,
  eliminarCargoExtra,
  detenerMora,
  reanudarMora,
  eliminarMora,
  aplicarMora,
  aplicarMoraAntigua,
  recalcularMora,
  eliminarAnticipo,
  eliminarFoto,
  agregarItemAOrden,
  eliminarItemDeOrden,
  cancelarOrden,
  restaurarOrden,
  eliminarOrden,
  registrarMovimiento,
  aplicarDescuento,
} = useOrdenes()

const busqueda = ref('')
const mostrarEscanerOrden = ref(false)
const cargandoEscanerOrden = ref(false)
const errorEscanerOrden = ref('')
const videoEscanerOrden = ref<HTMLVideoElement | null>(null)
let controlesEscanerOrden: IScannerControls | null = null
let procesandoEscaneoOrden = false
let contextoSonidoEscanerOrden: AudioContext | null = null

const obtenerContextoSonidoEscanerOrden = () => {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null
  try {
    contextoSonidoEscanerOrden ??= new window.AudioContext()
    return contextoSonidoEscanerOrden
  } catch (error) {
    console.warn('No se pudo preparar el sonido del lector de órdenes:', error)
    return null
  }
}

const prepararSonidoEscanerOrden = () => {
  const contexto = obtenerContextoSonidoEscanerOrden()
  if (contexto?.state === 'suspended') {
    void contexto.resume().catch((error: unknown) => {
      console.warn('No se pudo activar el sonido del lector de órdenes:', error)
    })
  }
}

const reproducirSonidoEscanerOrden = (tipo: 'exito' | 'error') => {
  const contexto = obtenerContextoSonidoEscanerOrden()
  if (!contexto) return

  const reproducir = () => {
    try {
      const inicio = contexto.currentTime
      const emitirTono = (
        retraso: number,
        duracion: number,
        frecuenciaInicial: number,
        frecuenciaFinal: number,
        forma: OscillatorType,
        volumenMaximo: number,
      ) => {
        const momento = inicio + retraso
        const oscilador = contexto.createOscillator()
        const volumen = contexto.createGain()
        oscilador.type = forma
        oscilador.frequency.setValueAtTime(frecuenciaInicial, momento)
        if (frecuenciaInicial !== frecuenciaFinal) {
          oscilador.frequency.exponentialRampToValueAtTime(frecuenciaFinal, momento + duracion * 0.8)
        }
        volumen.gain.setValueAtTime(0.0001, momento)
        volumen.gain.exponentialRampToValueAtTime(volumenMaximo, momento + 0.012)
        volumen.gain.exponentialRampToValueAtTime(0.0001, momento + duracion)
        oscilador.connect(volumen)
        volumen.connect(contexto.destination)
        oscilador.start(momento)
        oscilador.stop(momento + duracion)
      }

      if (tipo === 'exito') {
        emitirTono(0, 0.3, 1950, 1950, 'sine', 0.1)
      } else {
        emitirTono(0, 0.16, 320, 190, 'square', 0.055)
        emitirTono(0.22, 0.16, 250, 150, 'square', 0.055)
      }
    } catch (error) {
      console.warn('No se pudo reproducir el sonido del lector de órdenes:', error)
    }
  }

  if (contexto.state === 'suspended') {
    void contexto.resume().then(reproducir).catch((error: unknown) => {
      console.warn('No se pudo activar el sonido del lector de órdenes:', error)
    })
    return
  }

  reproducir()
}

const detenerCamaraEscanerOrden = () => {
  controlesEscanerOrden?.stop()
  controlesEscanerOrden = null
  cargandoEscanerOrden.value = false
}

const abrirEscanerOrden = () => {
  errorEscanerOrden.value = ''
  procesandoEscaneoOrden = false
  prepararSonidoEscanerOrden()
  mostrarEscanerOrden.value = true
}

const cerrarEscanerOrden = () => {
  mostrarEscanerOrden.value = false
  detenerCamaraEscanerOrden()
}

const conectarEscanerOrden = async () => {
  if (!mostrarEscanerOrden.value || cargandoEscanerOrden.value) return
  detenerCamaraEscanerOrden()
  errorEscanerOrden.value = ''
  cargandoEscanerOrden.value = true
  procesandoEscaneoOrden = false
  await nextTick()
  try {
    if (!videoEscanerOrden.value || !mostrarEscanerOrden.value) return
    const controles = await new BrowserMultiFormatReader().decodeFromVideoDevice(
      undefined,
      videoEscanerOrden.value,
      (resultado) => {
        if (!resultado || !mostrarEscanerOrden.value || procesandoEscaneoOrden) return
        procesandoEscaneoOrden = true
        const numeroLeido = resultado.getText().trim().replace(/^\*+|\*+$/g, '').replace(/^#\s*/, '').toLocaleUpperCase()
        const orden = ordenes.value.find((item) => String(item.numero).trim().replace(/^\*+|\*+$/g, '').replace(/^#\s*/, '').toLocaleUpperCase() === numeroLeido)
        if (!orden) {
          const mensajeError = `No se encontr\u00f3 una orden con el n\u00famero ${numeroLeido}.`
          if (errorEscanerOrden.value !== mensajeError) reproducirSonidoEscanerOrden('error')
          errorEscanerOrden.value = mensajeError
          procesandoEscaneoOrden = false
          return
        }
        reproducirSonidoEscanerOrden('exito')
        cerrarEscanerOrden()
        void abrirDetalle(orden.id)
      }
    )
    if (mostrarEscanerOrden.value) controlesEscanerOrden = controles
    else controles.stop()
  } catch (error) {
    errorEscanerOrden.value = error instanceof Error
      ? `No se pudo abrir la cámara: ${error.message}`
      : 'No se pudo acceder a la cámara en este dispositivo.'
    reproducirSonidoEscanerOrden('error')
  } finally {
    cargandoEscanerOrden.value = false
  }
}

const estadoActivo = ref<'todos' | 'intervencion' | OrdenEstado>('todos')
const soloConMora = ref(false)
const mostrarModalRetrasos = ref(false)
const seleccionarEstado = (estado: typeof estadoActivo.value) => {
  estadoActivo.value = estado
  soloConMora.value = false
}
const alternarFiltroMora = () => {
  soloConMora.value = !soloConMora.value
  if (soloConMora.value) estadoActivo.value = 'todos'
}
const ayudaAlertasAbierta = ref(false)
const explicacionIndicadorAbierta = ref(false)
const ahoraTablero = ref(Date.now())
const CLAVE_RECORDATORIOS_RETRASO = 'ordenes-recordatorio-retraso-diario'
const leerRegistroRecordatorios = () => {
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  try {
    const registro = JSON.parse(localStorage.getItem(CLAVE_RECORDATORIOS_RETRASO) || 'null') as { fecha?: string; ordenes?: string[] } | null
    return registro?.fecha === hoy
      ? { fecha: hoy, ordenes: new Set(registro.ordenes || []) }
      : { fecha: hoy, ordenes: new Set<string>() }
  } catch {
    return { fecha: hoy, ordenes: new Set<string>() }
  }
}
const registroRecordatorios = ref(leerRegistroRecordatorios())
const totalRecordatoriosAbiertosHoy = computed(() => {
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  return registroRecordatorios.value.fecha === hoy ? registroRecordatorios.value.ordenes.size : 0
})
const recordatorioAbiertoHoy = (ordenId: string) => {
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  return registroRecordatorios.value.fecha === hoy && registroRecordatorios.value.ordenes.has(ordenId)
}
const registrarRecordatorioAbierto = (ordenId: string) => {
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  const ordenesDelDia = registroRecordatorios.value.fecha === hoy
    ? new Set(registroRecordatorios.value.ordenes)
    : new Set<string>()
  ordenesDelDia.add(ordenId)
  registroRecordatorios.value = { fecha: hoy, ordenes: ordenesDelDia }
  try {
    localStorage.setItem(CLAVE_RECORDATORIOS_RETRASO, JSON.stringify({ fecha: hoy, ordenes: [...ordenesDelDia] }))
  } catch { /* El contador sigue disponible durante esta sesión aunque el almacenamiento esté bloqueado. */ }
}
let relojTableroIntervalo: number | undefined
const mostrarModalEliminarDia = ref(false)
const mostrarModalMotivoIntervencion = ref(false)
const ordenIntervencionSeleccionada = ref<Orden | null>(null)
const fechaEliminarDia = ref('')
const eliminandoOrdenesDia = ref(false)
const eliminandoOrdenIndividual = ref(false)
const restaurandoOrdenCerrada = ref(false)
const mostrarModalRestaurar = ref(false)
const ordenSeleccionadaId = ref('')
const notaBorrador = ref('')
const guardandoNota = ref(false)
const notaGuardada = ref(false)
const errorNota = ref('')
const editandoCliente = ref(false)
const guardandoCliente = ref(false)
const errorEdicionCliente = ref('')
const clienteBorrador = ref({ nombre: '', codigoPais: '', telefono: '', correo: '' })

const estadoColores: Record<OrdenEstado, { dot: string; bg: string; text: string; textStrong: string }> = {
  pendiente: { dot: '#e8a317', bg: 'rgba(232, 163, 23, 0.16)', text: '#8a5a09', textStrong: '#a5691c' },
  en_proceso: { dot: '#3b82f6', bg: 'rgba(59, 130, 246, 0.14)', text: '#1d4ed8', textStrong: '#1d4ed8' },
  listo: { dot: '#16a34a', bg: 'rgba(22, 163, 74, 0.14)', text: '#15803d', textStrong: '#15803d' },
  entregado: { dot: '#2b8da0', bg: 'rgba(43, 141, 160, 0.16)', text: '#1f6e7d', textStrong: '#1f6e7d' },
  cerrada: { dot: '#6b7280', bg: 'rgba(107, 114, 128, 0.16)', text: '#4b5563', textStrong: '#374151' },
  cancelada: { dot: '#dc2626', bg: 'rgba(220, 38, 38, 0.14)', text: '#b91c1c', textStrong: '#b91c1c' },
  'Cerrada-Cancelada': { dot: '#7f1d1d', bg: 'rgba(127, 29, 29, 0.14)', text: '#7f1d1d', textStrong: '#7f1d1d' }
}

const filtrosEstado = [
  { label: 'Todas', value: 'todos' as const, color: 'var(--app-shell-header-color, #123a66)', textOn: 'var(--app-shell-header-text-color, #ffffff)' },
  { label: 'Intervención', value: 'intervencion' as const, color: '#d97706', textOn: '#ffffff' },
  { label: 'Pendiente', value: 'pendiente' as const, color: estadoColores.pendiente.dot, textOn: '#ffffff' },
  { label: 'En proceso', value: 'en_proceso' as const, color: estadoColores.en_proceso.dot, textOn: '#ffffff' },
  { label: 'Listo', value: 'listo' as const, color: estadoColores.listo.dot, textOn: '#ffffff' },
  { label: 'Entregado', value: 'entregado' as const, color: estadoColores.entregado.dot, textOn: '#ffffff' },
  { label: 'Cancelada', value: 'cancelada' as const, color: estadoColores.cancelada.dot, textOn: '#ffffff' }
]

const ordenamientosDisponibles = [
  { label: 'Fecha creación', value: 'createdAt' as const },
  { label: 'Fecha entrega', value: 'fechaEntrega' as const }
]

const ordenamientoActivo = ref<'createdAt' | 'fechaEntrega'>('createdAt')
const fechaCreacionFiltro = ref('')
const fechaEntregaFiltro = ref('')

const limpiarFiltroFecha = () => {
  fechaCreacionFiltro.value = ''
  fechaEntregaFiltro.value = ''
}

const onFechaFiltroChange = (tipo: 'creacion' | 'entrega', valor: string) => {
  if (tipo === 'creacion') {
    fechaCreacionFiltro.value = valor
    fechaEntregaFiltro.value = ''
    return
  }

  fechaEntregaFiltro.value = valor
  fechaCreacionFiltro.value = ''
}

const onFechaCreacionInput = (event: Event) => {
  const target = event.target as HTMLInputElement | null
  onFechaFiltroChange('creacion', target?.value || '')
}

const onFechaEntregaInput = (event: Event) => {
  const target = event.target as HTMLInputElement | null
  onFechaFiltroChange('entrega', target?.value || '')
}

const filtrosEstadoVisibles = computed(() =>
  filtrosEstado.filter((filtro) => {
    if (filtro.value === 'intervencion') {
      return esAdministrador.value && ordenesQueRequierenIntervencion.value.length > 0
    }
    return true
  })
)

const mostrarModalIntervencion = ref(false)
const intervencionNotificada = ref(false)

const ordenesDelDiaParaEliminar = computed(() => {
  if (!fechaEliminarDia.value) return []
  return ordenes.value.filter((orden) => fechaISOaCentroamerica(orden.createdAt) === fechaEliminarDia.value)
})

const columnas = [
  { estado: 'pendiente' as const, label: 'Pendiente', color: estadoColores.pendiente.dot, textStrong: estadoColores.pendiente.textStrong, icono: timeOutline, arrastrable: true },
  { estado: 'en_proceso' as const, label: 'En proceso', color: estadoColores.en_proceso.dot, textStrong: estadoColores.en_proceso.textStrong, icono: refreshOutline, arrastrable: true },
  { estado: 'listo' as const, label: 'Listo', color: estadoColores.listo.dot, textStrong: estadoColores.listo.textStrong, icono: checkmarkDoneOutline, arrastrable: true },
  { estado: 'entregado' as const, label: 'Entregado', color: estadoColores.entregado.dot, textStrong: estadoColores.entregado.textStrong, icono: bagCheckOutline, arrastrable: true },
  { estado: 'cancelada' as const, label: 'Cancelada', color: estadoColores.cancelada.dot, textStrong: estadoColores.cancelada.textStrong, icono: banOutline, arrastrable: false }
]

const estadosOrden: OrdenEstado[] = ['pendiente', 'en_proceso', 'listo', 'entregado']

const estadosCambio = [
  { value: 'pendiente' as const, label: 'Pendiente', icono: timeOutline },
  { value: 'en_proceso' as const, label: 'En proceso', icono: refreshOutline },
  { value: 'listo' as const, label: 'Listo', icono: checkmarkDoneOutline },
  { value: 'entregado' as const, label: 'Entregado', icono: bagCheckOutline }
]

const estadosCambioVisibles = computed(() => estadosCambio)

// Una orden cerrada ya completó todo el flujo: la barra queda fija en gris,
// 100% llena y sin el destello del último punto.
const ordenCanceladaCerrada = computed(() => ordenSeleccionada.value?.estado === 'Cerrada-Cancelada')
const ordenCerradaEstable = computed(() =>
  ordenSeleccionada.value?.estado === 'cerrada' || ordenCanceladaCerrada.value
)

const colorBarraProgresoEstado = computed(() => {
  if (ordenCerradaEstable.value) return '#9aabbd'
  if (!ordenSeleccionada.value) return '#9aabbd'
  return estadoColores[ordenSeleccionada.value.estado].dot
})

const indiceEstadoActualBarra = computed(() => {
  if (ordenCerradaEstable.value) return estadosCambio.length - 1
  if (!ordenSeleccionada.value) return 0
  return estadosCambio.findIndex((estado) => estado.value === ordenSeleccionada.value!.estado)
})

const progresoBarraEstadoPct = computed(() => {
  if (ordenCerradaEstable.value) return 100
  const idx = indiceEstadoActualBarra.value
  if (idx < 0) return 0
  return (idx / (estadosCambio.length - 1)) * 100
})

const estadosVisibles: OrdenEstado[] = [
  'pendiente',
  'en_proceso',
  'listo',
  'entregado',
  'cancelada'
]

const prioridadEstado: Record<string, number> = {
  pendiente: 0,
  en_proceso: 1,
  listo: 2,
  entregado: 3,
  cancelada: 4,
  'Cerrada-Cancelada': 4,
  cerrada: 5
}

const arrastrandoOrdenId = ref('')
const columnaActivaDrop = ref<OrdenEstado | ''>('')
const swipeTarjetaActivo = ref<{ ordenId: string; touchId: number; x: number; y: number } | null>(null)
const swipeTarjetaConsumidoId = ref('')
let limpiarSwipeTarjetaTimeout: number | undefined
const mostrarConfirmacionPagoEntrega = ref(false)
const avanzandoConfirmacionPagoEntrega = ref(false)
const restaurarConfirmacionPagoEntrega = ref(false)
const mostrarConfirmacionEstado = ref(false)
const verificandoTareasPendientesOrden = ref(false)
const confirmarTareasPendientesOrden = ref(false)
const tareasPendientesOrden = ref<Array<{ id: string; titulo: string; asignadaA: string }>>([])
const motivoConfirmacionTareas = ref('')
let solicitudTareasPendientesOrden = 0
const mostrarModalLealtad = ref(false)
const ordenLealtadPendiente = ref<Orden | null>(null)
const tokenTarjetaLealtadPendiente = ref('')
const procesandoVisitaLealtad = ref(false)
const errorVisitaLealtad = ref('')
const resultadoVisitaLealtad = ref<{ nombre: string; sellos: number; meta: number; premioDisponible: boolean } | null>(null)
let consultaTarjetaEntrega: {
  ordenId: string
  resultado: Promise<{ tarjeta: TarjetaLealtad | null; error?: unknown }>
} | null = null
const ordenCambioPendienteId = ref('')
const estadoObjetivoCambio = ref<OrdenEstado | ''>('')
const mostrarModalRecepcion = ref(false)
const mostrarModalAsignarTareas = ref(false)
const ordenRecepcionPendienteId = ref('')
const modoTareasEnDetalle = ref(false)
const cantidadRecibidaModal = ref<number | ''>(0)
const notaRecepcionModal = ref('')
const opcionesTareasOrden = [
  { valor: 'clasificar', etiqueta: 'Clasificar prendas' },
  { valor: 'revisar_bolsillos', etiqueta: 'Revisar bolsillos' },
  { valor: 'tratar_manchas', etiqueta: 'Tratar manchas' },
  { valor: 'lavar', etiqueta: 'Lavar prendas' },
  { valor: 'secar', etiqueta: 'Secar prendas' },
  { valor: 'planchar', etiqueta: 'Planchar prendas' },
  { valor: 'doblar', etiqueta: 'Doblar prendas' },
  { valor: 'preparar_entrega', etiqueta: 'Preparar para entrega' },
  { valor: 'otra', etiqueta: 'Otra...' }
]
type BorradorTareaOrden = { id: number; tipo: string; otra: string; asignadaAId: string }
type TareaOrdenParaGuardar = { titulo: string; asignadaAId: string }
const usuariosTareasDisponibles = ref<UsuarioEquipo[]>([])
const cargandoUsuariosTareas = ref(false)
const errorUsuariosTareas = ref('')
const errorAsignacionTareas = ref('')
const borradoresTareasOrden = ref<BorradorTareaOrden[]>([])
const tareasAsignadasGuardadasEnModal = ref(0)
const guardandoTareasAsignacion = ref(false)
const accionTareasEnCurso = ref<'' | 'no-asignar' | 'crear' | 'continuar'>('')
const tareasOrdenDetalle = ref<TareaOrden[]>([])
const cargandoTareasOrden = ref(false)
const errorTareasOrden = ref('')
const tareaEnEdicionId = ref('')
const tituloTareaEdicion = ref('')
const asignadoTareaEdicion = ref('')
const guardandoEdicionTarea = ref(false)
const eliminandoTareaOrdenId = ref('')
const noAsignarTareasOrden = ref(false)
const mostrarModalCargoExtra = ref(false)
const descripcionCargoExtra = ref('')
const montoCargoExtra = ref(0)
const extraAgregadoEnModal = ref(false)
const tipoExtraAgregado = ref<'cargo' | 'servicio' | null>(null)
const mostrarOpcionesNotificacion = ref(false)
const mensajeNotificacionExtra = ref('')
const mostrarModalDescuento = ref(false)
const tipoDescuento = ref<'porcentaje' | 'monto'>('porcentaje')
const valorDescuento = ref(0)
const enviandoCorreo = ref(false)
const peticionOrdenEnCurso = ref(false)
const aplicandoMoraAntigua = ref(false)
const mostrarModalComprobante = ref(false)
const comprobanteActual = ref('')
const mostrarModalEliminarMora = ref(false)

const comprobanteEsImagen = computed(() => {
  const comprobante = comprobanteActual.value
  return /^data:image\//i.test(comprobante)
    || /\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i.test(comprobante)
})

const abrirModalComprobante = (url?: string) => {
  if (!url) return
  comprobanteActual.value = url
  mostrarModalComprobante.value = true
}

const cerrarModalComprobante = () => {
  mostrarModalComprobante.value = false
  comprobanteActual.value = ''
}

const abrirModalCargoExtra = () => {
  if (ordenSeleccionada.value?.estado === 'cancelada') return
  extraAgregadoEnModal.value = false
  tipoExtraAgregado.value = null
  mostrarOpcionesNotificacion.value = false
  mensajeNotificacionExtra.value = ''
  descripcionCargoExtra.value = ''
  montoCargoExtra.value = 0
  mostrarModalCargoExtra.value = true
}

const mostrarModalAgregarProducto = ref(false)
const busquedaProducto = ref('')
const cantidadesServicios = ref<Record<string, number>>({})

const productosFiltrados = computed(() => {
  const consulta = busquedaProducto.value.trim().toLowerCase()
  if (!consulta) return servicios.value
  return servicios.value.filter((s) => s.nombre.toLowerCase().includes(consulta))
})

const abrirModalAgregarProducto = () => {
  if (ordenSeleccionada.value?.estado === 'cancelada') return
  extraAgregadoEnModal.value = false
  tipoExtraAgregado.value = null
  mostrarOpcionesNotificacion.value = false
  mensajeNotificacionExtra.value = ''
  busquedaProducto.value = ''
  cantidadesServicios.value = {}
  mostrarModalAgregarProducto.value = true
}

const cerrarModalAgregarProducto = () => {
  mostrarModalAgregarProducto.value = false
  cantidadesServicios.value = {}
  extraAgregadoEnModal.value = false
  tipoExtraAgregado.value = null
  mostrarOpcionesNotificacion.value = false
  mensajeNotificacionExtra.value = ''
}

const cantidadServicio = (id: string) => cantidadesServicios.value[id] ?? 0

const cambiarCantidadServicio = (id: string, cambio: number) => {
  const cantidad = Math.max(0, cantidadServicio(id) + cambio)
  if (cantidad === 0) delete cantidadesServicios.value[id]
  else cantidadesServicios.value[id] = cantidad
}

const hayServiciosSeleccionados = computed(() => Object.values(cantidadesServicios.value).some((cantidad) => cantidad > 0))

const agregarServiciosSeleccionados = async () => {
  if (!ordenSeleccionada.value || ordenSeleccionada.value.estado === 'cancelada' || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true

  try {
    for (const [id, cantidad] of Object.entries(cantidadesServicios.value)) {
      const servicio = servicios.value.find((item) => item.id === id)
      if (servicio && cantidad > 0) {
        await agregarItemAOrden(ordenSeleccionada.value.id, servicio, cantidad)
        extraAgregadoEnModal.value = true
        tipoExtraAgregado.value = 'servicio'
      }
    }
    cantidadesServicios.value = {}
    busquedaProducto.value = ''
    mostrarOpcionesNotificacion.value = false
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudieron agregar los servicios.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const etiquetaUnidadProducto = (u: string) => {
  const map: Record<string, string> = {
    kilo: 'kilo',
    libra: 'lb',
    pieza: 'pieza',
    m2: 'm²',
    galon: 'galón',
    mililitro: 'mL',
    otro: 'unidad'
  }
  return map[u] ?? 'unidad'
}

const mostrarModalQuitarItem = ref(false)
const itemAQuitar = ref<OrdenItem | null>(null)
const razonQuitarItem = ref('')

const abrirModalQuitarItem = (item: OrdenItem) => {
  if (!esAdministrador.value || esOperador.value) return
  itemAQuitar.value = item
  razonQuitarItem.value = ''
  mostrarModalQuitarItem.value = true
}

const cerrarModalQuitarItem = () => {
  mostrarModalQuitarItem.value = false
  itemAQuitar.value = null
}

const confirmarQuitarItem = async () => {
  if (!esAdministrador.value || !ordenSeleccionada.value || !itemAQuitar.value || !razonQuitarItem.value.trim() || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true

  try {
    await eliminarItemDeOrden(ordenSeleccionada.value.id, itemAQuitar.value.id, razonQuitarItem.value)
    cerrarModalQuitarItem()
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo quitar el producto.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const cerrarModalCargoExtra = () => {
  mostrarModalCargoExtra.value = false
  extraAgregadoEnModal.value = false
  tipoExtraAgregado.value = null
  mostrarOpcionesNotificacion.value = false
  mensajeNotificacionExtra.value = ''
}

const confirmarCargoExtra = async () => {
  if (!ordenSeleccionada.value || ordenSeleccionada.value.estado === 'cancelada' || montoCargoExtra.value <= 0 || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true

  try {
    await agregarCargoExtra(ordenSeleccionada.value.id, descripcionCargoExtra.value, montoCargoExtra.value)
    extraAgregadoEnModal.value = true
    tipoExtraAgregado.value = 'cargo'
    mostrarOpcionesNotificacion.value = false
    mensajeNotificacionExtra.value = ''
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo agregar el cargo extra.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const enviarEmail = async () => {
  const orden = ordenSeleccionada.value
  if (!orden?.correo || enviandoCorreo.value) return

  enviandoCorreo.value = true
  try {
    await enviarFacturaOrdenPorCorreo(crearFacturaCorreo(orden))
    const toast = await toastController.create({
      message: 'Factura enviada por correo exitosamente.',
      duration: 2500,
      color: 'success'
    })
    await toast.present()
  } catch (error) {
    const toast = await toastController.create({
      message: error instanceof Error ? error.message : 'No se pudo enviar la factura por correo.',
      duration: 3000,
      color: 'danger'
    })
    await toast.present()
  } finally {
    enviandoCorreo.value = false
  }
}

const avisoExtraAgregado = (orden: Orden) => tipoExtraAgregado.value === 'cargo'
  ? `Se ha agregado un cargo extra a tu orden ${orden.numero}.`
  : `Se han agregado servicios extra a tu orden ${orden.numero}.`

const crearFacturaCorreo = (orden: Orden, avisoActualizacion?: string) => ({
  numero: orden.numero,
  nombreCliente: orden.nombreCliente,
  createdAt: orden.createdAt,
  total: orden.total,
  subtotal: orden.subtotal,
  descuento: orden.descuento,
  items: orden.items,
  correo: orden.correo,
  fechaEntregaActiva: orden.fechaEntregaActiva,
  fechaEntregaTexto: orden.fechaEntregaActiva ? textoEntrega(orden) : '',
  cantidadPrendas: orden.cantidadPrendas,
  detallesPrendas: orden.detallesPrendas,
  estado: orden.estado,
  estadoPago: orden.estadoPago,
  montoRecibido: orden.montoRecibido,
  cargosExtra: orden.cargosExtra,
  avisoActualizacion
})

const notificarExtraPorCorreo = async () => {
  const orden = ordenSeleccionada.value
  if (!orden?.correo || enviandoCorreo.value) return
  enviandoCorreo.value = true
  mensajeNotificacionExtra.value = ''
  try {
    await enviarFacturaOrdenPorCorreo(crearFacturaCorreo(orden, avisoExtraAgregado(orden)))
    mensajeNotificacionExtra.value = `Factura actualizada enviada a ${orden.correo}.`
    const toast = await toastController.create({ message: 'Factura actualizada enviada por correo.', duration: 2500, color: 'success' })
    await toast.present()
  } catch (error) {
    mensajeNotificacionExtra.value = error instanceof Error ? error.message : 'No se pudo enviar la factura por correo.'
  } finally {
    enviandoCorreo.value = false
  }
}

const notificarExtraPorWhatsApp = () => {
  const orden = ordenSeleccionada.value
  if (!orden?.telefono) return
  const mensaje = construirMensajeWhatsApp(avisoExtraAgregado(orden))
  if (!mensaje) return
  const numero = `${orden.codigoPais}${orden.telefono}`.replace(/\D/g, '')
  window.dispatchEvent(new CustomEvent('whatsapp-compose', { detail: { phone: numero, message: mensaje } }))
  mensajeNotificacionExtra.value = 'Se abrió WhatsApp con el resumen actualizado de la orden.'
}

const ordenPerteneceATurnoActivo = (orden: Orden) => {
  if (esAdministrador.value) return true
  if (!turno.abierto) return false
  if (!orden.turnoId) return true
  return orden.turnoId === turno.id
}

const turnoCerrado = computed(() => !turno.abierto && !esAdministrador.value)

function requiereIntervencion(orden?: Pick<Orden, 'estado' | 'anticipos' | 'turnoHuerfano' | 'estadoPago'> | null) {
  return ordenRequiereIntervencion(orden)
}

function motivoIntervencion(orden?: Pick<Orden, 'estado' | 'anticipos' | 'turnoHuerfano' | 'estadoPago'> | null) {
  if (!orden) return ''

  const ordenCerrada = orden.estado === 'cerrada' || orden.estado === 'Cerrada-Cancelada'
  const pagoInconsistente = ordenCerrada && orden.estadoPago !== 'pagado'
  const anticipoFueraDeCierre = tieneAnticiposHuerfanos(orden)
  const entregaFueraDeCierre = orden.turnoHuerfano === true

  if (pagoInconsistente && anticipoFueraDeCierre && entregaFueraDeCierre) {
    return 'Orden cerrada sin pago completo, anticipo no encontrado en el cierre y entrega no encontrada en el cierre'
  }
  if (pagoInconsistente && anticipoFueraDeCierre) {
    return 'Orden cerrada sin pago completo y anticipo no encontrado en el cierre'
  }
  if (pagoInconsistente && entregaFueraDeCierre) {
    return 'Orden cerrada sin pago completo y entrega no encontrada en el cierre'
  }
  if (pagoInconsistente) return 'Orden cerrada sin pago completo'
  if (anticipoFueraDeCierre && entregaFueraDeCierre) return 'Anticipo no encontrado en el cierre y entrega no encontrada en el cierre'
  if (anticipoFueraDeCierre) return 'Anticipo no encontrado en el cierre'
  if (entregaFueraDeCierre) return 'Entrega no encontrada en el cierre'
  return ''
}

const abrirModalMotivoIntervencion = (orden: Orden) => {
  ordenIntervencionSeleccionada.value = orden
  mostrarModalMotivoIntervencion.value = true
}

const cerrarModalMotivoIntervencion = () => {
  mostrarModalMotivoIntervencion.value = false
  ordenIntervencionSeleccionada.value = null
}

const ordenesQueRequierenIntervencion = computed(() =>
  esAdministrador.value ? ordenes.value.filter((orden) => requiereIntervencion(orden)) : []
)

const entregasTardias = computed(() => {
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  const hoyEnMilisegundos = Date.parse(`${hoy}T00:00:00Z`)
  const estadosFinales = new Set<OrdenEstado>(['entregado', 'cerrada', 'cancelada', 'Cerrada-Cancelada'])
  const ordenesVisibles = esAdministrador.value
    ? ordenes.value
    : turno.abierto
      ? ordenes.value.filter((orden) => !orden.turnoId || orden.turnoId === turno.id)
      : []

  return ordenesVisibles.filter((orden) => {
    if (!orden.fechaEntrega || estadosFinales.has(orden.estado)) return false
    const fechaEntrega = Date.parse(`${orden.fechaEntrega.slice(0, 10)}T00:00:00Z`)
    return Number.isFinite(fechaEntrega) &&
      Math.floor((hoyEnMilisegundos - fechaEntrega) / 86400000) > 2
  })
})

const ordenesConRetraso = computed(() =>
  [...entregasTardias.value].sort((a, b) =>
    String(a.fechaEntrega || '').localeCompare(String(b.fechaEntrega || ''))
  )
)

const diasDeRetraso = (orden: Orden) => {
  if (!orden.fechaEntrega) return 0
  const hoy = fechaHoyCentroamerica(new Date(ahoraTablero.value))
  const fechaPrometida = Date.parse(`${orden.fechaEntrega.slice(0, 10)}T00:00:00Z`)
  const fechaActual = Date.parse(`${hoy}T00:00:00Z`)
  if (!Number.isFinite(fechaPrometida) || !Number.isFinite(fechaActual)) return 0
  return Math.max(0, Math.floor((fechaActual - fechaPrometida) / 86400000))
}

const telefonoWhatsAppDeOrden = (orden: Orden) =>
  `${orden.codigoPais || ''}${orden.telefono || ''}`.replace(/\D/g, '')

const numeroWhatsappOrden = computed(() => {
  const orden = ordenSeleccionada.value
  return orden ? telefonoWhatsAppDeOrden(orden) : ''
})

const abrirExplicacionIndicador = () => {
  explicacionIndicadorAbierta.value = true
  ayudaAlertasAbierta.value = true
}

const cerrarAyudaAlertas = () => {
  ayudaAlertasAbierta.value = false
  explicacionIndicadorAbierta.value = false
}

const cerrarModalIntervencion = () => {
  mostrarModalIntervencion.value = false
}

const irAIntervencion = () => {
  estadoActivo.value = 'intervencion'
  cerrarModalIntervencion()
}

watch(ordenesQueRequierenIntervencion, (ordenesIntervencion) => {
  if (estadoActivo.value === 'intervencion' && ordenesIntervencion.length === 0) {
    estadoActivo.value = 'todos'
  }

  if (ordenesIntervencion.length === 0) {
    intervencionNotificada.value = false
    return
  }
  if (esAdministrador.value && !intervencionNotificada.value) {
    mostrarModalIntervencion.value = true
    intervencionNotificada.value = true
  }
}, { immediate: true })

const ordenesFiltradas = computed(() => {
  const consulta = busqueda.value.trim().toLowerCase()
  const inicioTurno = turno.horaInicio ? new Date(turno.horaInicio) : null
  const inicioTurnoValido = inicioTurno && !Number.isNaN(inicioTurno.getTime())

  return ordenes.value.filter((orden) => {
    const intervencion = requiereIntervencion(orden)
    const ordenCerrada = orden.estado === 'cerrada' || orden.estado === 'Cerrada-Cancelada'

    if (fechaCreacionFiltro.value) {
      const fechaCreacion = fechaISOaCentroamerica(orden.createdAt)
      if (fechaCreacion !== fechaCreacionFiltro.value) return false
    }

    if (fechaEntregaFiltro.value) {
      const fechaEntrega = String(orden.fechaEntrega || '').slice(0, 10)
      if (fechaEntrega !== fechaEntregaFiltro.value) return false
    }

    if (intervencion && !esAdministrador.value) return false
    if (estadoActivo.value === 'intervencion') return intervencion
    if (ordenCerrada) return false
    if (soloConMora.value && !clasesAlertaEntrega(orden)['alerta-mora']) return false

    // Las canceladas solo se muestran durante el turno donde se cancelaron.
    if (orden.estado === 'cancelada') {
      if (!turno.abierto) return false

      const canceladaAt = new Date(orden.updatedAt)
      const canceladaAtValida = !Number.isNaN(canceladaAt.getTime())

      if (inicioTurnoValido && canceladaAtValida && canceladaAt < inicioTurno) {
        return false
      }
    }

    const coincideEstado =
      estadoActivo.value === 'todos' ||
      orden.estado === estadoActivo.value

    if (!coincideEstado) return false

    if (!consulta) return true

    const texto = [
      orden.numero,
      orden.nombreCliente,
      orden.telefono,
      orden.codigoPais,
      ...orden.items.map((item) => item.nombre)
    ]
      .join(' ')
      .toLowerCase()

    return texto.includes(consulta)
  }).sort((a, b) => {
    // Mantener el orden habitual por estado y luego aplicar el tipo de ordenamiento seleccionado.
    const prioridadA = prioridadEstado[a.estado] ?? 99
    const prioridadB = prioridadEstado[b.estado] ?? 99
    if (prioridadA !== prioridadB) return prioridadA - prioridadB

    return b.secuencia - a.secuencia
  })
})

const ordenesPorPagina = ref(16)
const paginaActual = ref(1)
const totalPaginas = computed(() => Math.max(1, Math.ceil(ordenesFiltradas.value.length / ordenesPorPagina.value)))
const ordenesPagina = computed(() => {
  const inicio = (paginaActual.value - 1) * ordenesPorPagina.value
  return ordenesFiltradas.value.slice(inicio, inicio + ordenesPorPagina.value)
})

const actualizarOrdenesPorPagina = () => {
  if (typeof window === 'undefined') return
  ordenesPorPagina.value = window.matchMedia('(max-width: 900px)').matches ? 9 : 16
  paginaActual.value = 1
}

const paginaAnterior = () => {
  paginaActual.value = Math.max(1, paginaActual.value - 1)
}

const paginaSiguiente = () => {
  paginaActual.value = Math.min(totalPaginas.value, paginaActual.value + 1)
}

watch([busqueda, estadoActivo, soloConMora], () => {
  paginaActual.value = 1
})

watch(totalPaginas, (total) => {
  if (paginaActual.value > total) paginaActual.value = total
})

const MAX_FOTOS_ORDEN = 6

const mostrarModalAnticipo = ref(false)
const montoAnticipoModal = ref(0)
const enviarNotificacionCambioEstado = ref(true)
const registrarAnticipoAntiguo = ref(false)
const turnoIdAnticipoAntiguo = ref('')
const registrarEntregaAntigua = ref(false)
const mostrarConfirmacionImpresionEntrega = ref(false)
const ordenTicketPendiente = ref<Orden | null>(null)
const turnoIdEntregaAntigua = ref('')
const fechaCreacionBorrador = ref('')
const fechaEntregaBorrador = ref('')
const cantidadPrendasBorrador = ref(0)
const cantidadPrendasAntesDeCero = ref<number | null>(null)
const guardandoPrendas = ref(false)
const horaEntregaBorrador = ref('')
const guardandoFechas = ref(false)
const recalculandoMoraOrdenId = ref<string | null>(null)
const moraRecalculoPendienteId = ref<string | null>(null)

const turnosParaAnticipoAntiguo = computed(() => {
  const lista: { id: string; etiqueta: string; horaInicio: string | null; numeroCaja: number }[] = []

  for (const cierre of historialCierres.value) {
    if (turno.abierto && cierre.turnoId === turno.id) continue

    lista.push({
      id: cierre.turnoId,
      etiqueta: `Caja #${cierre.numeroCaja} - ${cierre.horaInicio ? new Date(cierre.horaInicio).toLocaleDateString('es-ES') : 'fecha desconocida'}`,
      horaInicio: cierre.horaInicio,
      numeroCaja: cierre.numeroCaja
    })
  }

  return lista
})

const etiquetaCajaTurno = (turnoId?: string | null) => {
  if (!turnoId) return 'una caja identificada'
  const cierre = historialCierres.value.find((item) => item.turnoId === turnoId)
  return cierre ? `Caja #${cierre.numeroCaja}` : 'la caja asignada'
}

const textoCierreOrden = (orden?: Pick<Orden, 'turnoId' | 'entregadoAt'> | null) => {
  if (orden?.entregadoAt) {
    const fecha = formatearFechaCentroamerica(orden.entregadoAt, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
    return `Orden cerrada el ${fecha}`
  }

  if (!orden?.turnoId) return 'Orden cerrada sin caja asignada'
  const cierre = historialCierres.value.find((item) => item.turnoId === orden.turnoId)
  if (!cierre) return 'Orden cerrada en una caja cuyo cierre no está registrado'

  const fecha = cierre.horaInicio
    ? formatearFechaCentroamerica(cierre.horaInicio, { day: '2-digit', month: '2-digit', year: 'numeric' })
    : 'fecha no disponible'
  return `Orden cerrada en Caja #${cierre.numeroCaja} del ${fecha}`
}

const fechaAnticipoAntiguo = computed(() => {
  const elegido = turnosParaAnticipoAntiguo.value.find((opcion) => opcion.id === turnoIdAnticipoAntiguo.value)
  return elegido?.horaInicio ? fechaISOaCentroamerica(elegido.horaInicio) : ''
})

const mostrarToastAnticipo = async (mensaje: string) => {
  const toast = await toastController.create({
    message: mensaje,
    duration: 3500,
    color: 'success',
    position: 'top'
  })
  await toast.present()
}

const esMovimientoEliminarMora = (texto: string) =>
  texto.toLocaleLowerCase().includes('mora eliminada')

const esMovimientoNota = (texto: string) => texto.includes('📝')

const textoMovimientoVisible = (texto: string) =>
  (texto.toLocaleLowerCase().includes('mora') && !esMovimientoEliminarMora(texto) && !texto.includes('⚠️') ? `⚠️ ${texto}` : texto)
    .replace(/(Caja\s+#\d+)\s*\([^)]*\)/gi, '$1')
    .replace(/\s*\(turno\s+[^)]+\)/gi, '')

const textoCargoExtra = (descripcion: string) =>
  descripcion.toLocaleLowerCase().includes('mora') && !descripcion.includes('⚠️')
    ? `⚠️ Cargo por mora · ${descripcion}`
    : descripcion

const montoMoraOrden = (orden?: Pick<Orden, 'cargosExtra'> | null) =>
  Number((orden?.cargosExtra
    .filter((cargo) => cargo.descripcion.toLocaleLowerCase().includes('mora'))
    .reduce((suma, cargo) => suma + Number(cargo.monto || 0), 0) ?? 0).toFixed(2))

const estadoDelMovimiento = (texto: string): OrdenEstado | null => {
  const textoLimpio = texto.toLocaleLowerCase()
  if (!textoLimpio.includes('estado cambiado a')) return null
  if (textoLimpio.includes('pendiente')) return 'pendiente'
  if (textoLimpio.includes('en_proceso') || textoLimpio.includes('en proceso')) return 'en_proceso'
  if (textoLimpio.includes('listo')) return 'listo'
  if (textoLimpio.includes('entregado')) return 'entregado'
  if (textoLimpio.includes('cancelada')) return 'cancelada'
  if (textoLimpio.includes('cerrada')) return 'cerrada'
  return null
}

const estiloColorMovimiento = (texto: string): Record<string, string> => {
  const estado = estadoDelMovimiento(texto)
  const textoLimpio = texto.toLocaleLowerCase()
  const colores = esMovimientoNota(texto)
    ? { dot: '#16a34a', textStrong: '#15803d', bg: 'rgba(22, 163, 74, 0.12)' }
    : estado
      ? estadoColores[estado]
    : esMovimientoEliminarMora(texto)
      ? { dot: '#dc2626', textStrong: '#b91c1c', bg: 'rgba(220, 38, 38, 0.10)' }
      : textoLimpio.includes('mora')
        ? { dot: '#d97706', textStrong: '#b45309', bg: 'rgba(245, 158, 11, 0.12)' }
      : textoLimpio.includes('se elimin')
      ? { dot: '#dc2626', textStrong: '#b91c1c', bg: 'rgba(220, 38, 38, 0.10)' }
      : textoLimpio.includes('descuento aplicado')
        ? { dot: '#f97316', textStrong: '#ea580c', bg: 'rgba(249, 115, 22, 0.10)' }
        : textoLimpio.includes('pagado') || textoLimpio.includes('anticipo')
          ? { dot: '#16a34a', textStrong: '#15803d', bg: 'rgba(22, 163, 74, 0.10)' }
          : null
  if (!colores) return {}
  return {
    '--estado-mov-color': colores.dot,
    '--estado-mov-text': colores.textStrong,
    '--estado-mov-bg': colores.bg
  }
}

const claseMovimiento = (texto: string) => {
  const textoLimpio = texto.toLowerCase()
  if (esMovimientoNota(texto)) return 'movimiento-verde'
  if (esMovimientoEliminarMora(texto)) return 'movimiento-rojo'
  if (textoLimpio.includes('mora')) return 'movimiento-mora'
  if (textoLimpio.includes('se elimin')) return 'movimiento-rojo'
  if (textoLimpio.includes('descuento aplicado')) return 'movimiento-naranja'
  if (estadoDelMovimiento(texto)) return 'movimiento-estado'
  if (textoLimpio.includes('pagado') || textoLimpio.includes('entregado')) return 'movimiento-verde'
  return ''
}

const claseMovimientoBullet = (texto: string) => {
  return claseMovimiento(texto) || ''
}

const claseTextoMovimiento = (texto: string) => {
  const textoLimpio = texto.toLowerCase()
  if (esMovimientoNota(texto)) return 'movimiento-texto-verde'
  if (esMovimientoEliminarMora(texto)) return 'movimiento-texto-rojo'
  if (textoLimpio.includes('mora')) return 'movimiento-texto-mora'
  if (textoLimpio.includes('se elimin')) return 'movimiento-texto-rojo'
  if (textoLimpio.includes('descuento aplicado')) return 'movimiento-texto-naranja'
  if (estadoDelMovimiento(texto)) return 'movimiento-texto-estado'
  if (textoLimpio.includes('pagado') || textoLimpio.includes('entregado')) return 'movimiento-texto-verde'
  return ''
}

const abrirModalAnticipo = () => {
  if (esOperador.value) return
  if (!turno.abierto) {
    void mostrarToastSinTurno()
    return
  }
  if (ordenSeleccionada.value?.estado === 'cancelada') return

  montoAnticipoModal.value = 0
  registrarAnticipoAntiguo.value = false
  turnoIdAnticipoAntiguo.value = turno.id || ''

  if (esAdministrador.value) void cargarHistorial()
  mostrarModalAnticipo.value = true
}

const cerrarModalAnticipo = () => {
  mostrarModalAnticipo.value = false
}

const confirmarAnticipoModal = async () => {
  if (!turno.abierto) {
    await mostrarToastSinTurno()
    return
  }
  if (!ordenSeleccionada.value || ordenSeleccionada.value.estado === 'cancelada' || montoAnticipoModal.value <= 0 || peticionOrdenEnCurso.value) return

  const orden = ordenSeleccionada.value
  const usarAnticipoAntiguo = esAdministrador.value && registrarAnticipoAntiguo.value

  if (usarAnticipoAntiguo && (!fechaAnticipoAntiguo.value || !turnoIdAnticipoAntiguo.value)) {
    void mostrarToastAnticipo('Selecciona la caja para registrar el anticipo antiguo.')
    return
  }

  peticionOrdenEnCurso.value = true
  const saldoPendiente = Math.max(0, orden.total - orden.montoRecibido)
  const cambio = Math.max(0, montoAnticipoModal.value - saldoPendiente)

  try {
    const resultado = await registrarAnticipo(
      orden.id,
      montoAnticipoModal.value,
      usarAnticipoAntiguo
        ? { fecha: fechaAnticipoAntiguo.value, turnoId: turnoIdAnticipoAntiguo.value }
        : { turnoId: turno.id }
    )
    if (resultado) {
      if (usarAnticipoAntiguo) await cargarHistorial()
      cerrarModalAnticipo()

      if (cambio > 0) {
        void mostrarToastAnticipo(
          `Cambio a entregar: $${cambio.toFixed(2)}. La orden quedó totalmente cobrada.`
        )
      } else if (orden.montoRecibido + montoAnticipoModal.value >= orden.total) {
        void mostrarToastAnticipo('La orden quedó totalmente cobrada.')
      } else {
        void mostrarToastAnticipo('Anticipo registrado correctamente.')
      }
    } else {
      void mostrarToastAnticipo('Error al registrar anticipo. Intenta nuevamente.')
    }
  } catch (error) {
    void mostrarToastAnticipo(error instanceof Error ? error.message : 'Error al registrar anticipo. Intenta nuevamente.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const eliminarCargoExtraSeleccionado = async (idCargo: string) => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true

  try {
    await eliminarCargoExtra(ordenSeleccionada.value.id, idCargo)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo eliminar el cargo extra.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const detenerMoraSeleccionada = async () => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true
  try {
    await detenerMora(ordenSeleccionada.value.id)
  } catch (error) {
    window.alert(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'La solicitud para detener la mora tardó demasiado. Verifica la conexión y vuelve a abrir la orden para confirmar el estado.'
        : error instanceof Error ? error.message : 'No se pudo detener la mora.'
    )
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const reanudarMoraSeleccionada = async () => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true
  try {
    await reanudarMora(ordenSeleccionada.value.id)
  } catch (error) {
    window.alert(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'La solicitud para reanudar la mora tardó demasiado. Verifica la conexión y vuelve a abrir la orden para confirmar el estado.'
        : error instanceof Error ? error.message : 'No se pudo reanudar la mora.'
    )
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const aplicarMoraAntiguaSeleccionada = async () => {
  const orden = ordenSeleccionada.value
  if (
    !orden ||
    peticionOrdenEnCurso.value ||
    orden.moraAntiguaDiasPendientes <= 0 ||
    orden.moraActiva === false ||
    orden.moraDetenida
  ) {
    return
  }

  peticionOrdenEnCurso.value = true
  aplicandoMoraAntigua.value = true
  try {
    await aplicarMoraAntigua(orden.id)
  } catch (error) {
    window.alert(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'La aplicación de la mora antigua tardó demasiado. Vuelve a abrir la orden para confirmar el resultado antes de intentarlo de nuevo.'
        : error instanceof Error ? error.message : 'No se pudo aplicar la mora antigua.'
    )
  } finally {
    aplicandoMoraAntigua.value = false
    peticionOrdenEnCurso.value = false
  }
}

const eliminarMoraSeleccionada = async () => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  mostrarModalEliminarMora.value = true
}

const cerrarModalEliminarMora = () => {
  if (peticionOrdenEnCurso.value) return
  mostrarModalEliminarMora.value = false
}

const confirmarEliminarMora = async (suspenderFuturas: boolean) => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true
  try {
    await eliminarMora(ordenSeleccionada.value.id, suspenderFuturas)
    mostrarModalEliminarMora.value = false
  } catch (error) {
    window.alert(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'La solicitud para eliminar la mora tardó demasiado. No se confirmó el resultado; vuelve a abrir la orden para verificar el estado antes de intentarlo de nuevo.'
        : error instanceof Error ? error.message : 'No se pudo eliminar la mora.'
    )
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const aplicarMoraSeleccionada = async () => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  const ordenId = ordenSeleccionada.value.id
  peticionOrdenEnCurso.value = true
  try {
    await aplicarMora(ordenId)
    try {
      await refrescarOrden(ordenId)
    } catch (error) {
      window.alert(
        `La mora se activó, pero no se pudo actualizar la información de la orden. ${error instanceof Error ? error.message : 'Vuelve a abrir la orden para actualizarla.'}`
      )
    }
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo aplicar la mora.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const eliminarAnticipoSeleccionado = async (idAnticipo: string) => {
  if (!esAdministrador.value || !ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  const anticipo = ordenSeleccionada.value.anticipos.find((item) => item.id === idAnticipo)
  if (!anticipo) return
  const confirmado = window.confirm(
    `¿Eliminar el anticipo de $${anticipo.monto.toFixed(2)} de la orden ${ordenSeleccionada.value.numero}? También se actualizará el cierre de caja correspondiente.`
  )
  if (!confirmado) return

  peticionOrdenEnCurso.value = true

  try {
    await eliminarAnticipo(ordenSeleccionada.value.id, idAnticipo)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo eliminar el anticipo.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const eliminarFotoSeleccionada = async (index: number) => {
  if (!ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true

  try {
    await eliminarFoto(ordenSeleccionada.value.id, index)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo eliminar la foto.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const abrirModalDescuento = () => {
  if (!ordenSeleccionada.value || ordenSeleccionada.value.estado === 'cerrada' || ordenSeleccionada.value.estado === 'cancelada') return
  tipoDescuento.value = 'porcentaje'
  valorDescuento.value = 0
  mostrarModalDescuento.value = true
}

const cerrarModalDescuento = () => {
  mostrarModalDescuento.value = false
  tipoDescuento.value = 'porcentaje'
  valorDescuento.value = 0
}

const calcularDescuentoPreview = () => {
  if (!ordenSeleccionada.value) return 0
  const subtotal = ordenSeleccionada.value.subtotal
  
  if (tipoDescuento.value === 'porcentaje') {
    const porcentaje = Math.max(0, Math.min(100, valorDescuento.value))
    return Number((subtotal * (porcentaje / 100)).toFixed(2))
  } else {
    return Math.max(0, Math.min(subtotal, valorDescuento.value))
  }
}

const confirmarDescuento = async () => {
  if (!ordenSeleccionada.value || valorDescuento.value <= 0 || peticionOrdenEnCurso.value) return
  if (ordenSeleccionada.value.estado === 'cerrada' || ordenSeleccionada.value.estado === 'cancelada') {
    window.alert('No se puede aplicar descuento a una orden cerrada o cancelada.')
    return
  }
  
  peticionOrdenEnCurso.value = true
  
  try {
    const resultado = await aplicarDescuento(ordenSeleccionada.value.id, tipoDescuento.value, valorDescuento.value)
    if (resultado) {
      cerrarModalDescuento()
      const toast = await toastController.create({
        message: 'Descuento aplicado correctamente.',
        duration: 2500,
        color: 'success'
      })
      await toast.present()
    }
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo aplicar el descuento.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const manejarFotosOrden = async (event: Event) => {
  if (peticionOrdenEnCurso.value) return
  const input = event.target as HTMLInputElement
  const id = ordenSeleccionada.value?.id
  if (!id || ordenSeleccionada.value?.estado === 'cancelada' || !input?.files?.length) return

  const fotosActuales = obtenerOrdenPorId(id)?.fotos ?? []
  const archivos = Array.from(input.files).slice(0, MAX_FOTOS_ORDEN - fotosActuales.length)

  const nuevasFotos = await Promise.all(
    archivos.map(
      (archivo) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result as string)
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(archivo)
        })
    )
  )

  if (nuevasFotos.length === 0) {
    input.value = ''
    return
  }

  peticionOrdenEnCurso.value = true
  try {
    await actualizarOrden(id, { fotos: [...fotosActuales, ...nuevasFotos] })
    input.value = ''
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudieron guardar las fotos.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const mostrarModalCancelarOrden = ref(false)
const razonCancelacion = ref('')
const cancelandoOrden = ref(false)
const enviarNotificacionCancelacion = ref(true)
const enviarNotificacionRecepcion = ref(true)

const mostrarToastSinTurno = async () => {
  const toast = await toastController.create({
    message: 'No hay un turno abierto.',
    duration: 3000,
    color: 'warning',
    position: 'top'
  })
  await toast.present()
}

const abrirModalCancelarOrden = () => {
  if (esOperador.value) return
  if (!turno.abierto) {
    void mostrarToastSinTurno()
    return
  }
  razonCancelacion.value = ''
  enviarNotificacionCancelacion.value = true
  mostrarModalCancelarOrden.value = true
}

const cerrarModalCancelarOrden = () => {
  mostrarModalCancelarOrden.value = false
}

const confirmarCancelarOrden = async () => {
  if (!turno.abierto) {
    await mostrarToastSinTurno()
    return
  }
  if (!razonCancelacion.value.trim()) {
    window.alert('Es necesario indicar una razón por la cual se cancela la orden.')
    return
  }
  if (!ordenSeleccionada.value || cancelandoOrden.value || peticionOrdenEnCurso.value) return

  const orden = ordenSeleccionada.value
  cancelandoOrden.value = true
  peticionOrdenEnCurso.value = true

  try {
    const ordenCancelada = await cancelarOrden(orden.id, razonCancelacion.value)
    if (!ordenCancelada) {
      window.alert('No se pudo cancelar la orden. Intenta nuevamente.')
      return
    }

    if (enviarNotificacionCancelacion.value) {
      void enviarNotificacionEstado(orden, 'cancelada')
    }
    cerrarModalCancelarOrden()
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo cancelar la orden.')
  } finally {
    cancelandoOrden.value = false
    peticionOrdenEnCurso.value = false
  }
}

const confirmarEliminarOrden = async () => {
  if (!esAdministrador.value || esOperador.value || !ordenSeleccionada.value || peticionOrdenEnCurso.value) return
  const ok = window.confirm(
    `¿Deseas eliminar definitivamente la orden ${ordenSeleccionada.value.numero}? El inventario se restaurará.`
  )
  if (!ok) return

  const idOrden = ordenSeleccionada.value.id
  
  cerrarDetalle()
  eliminandoOrdenIndividual.value = true
  
  try {
    await eliminarOrden(idOrden)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo eliminar la orden.')
  } finally {
    eliminandoOrdenIndividual.value = false
  }
}

const abrirModalEliminarDia = () => {
  if (!esAdministrador.value || esOperador.value) return
  fechaEliminarDia.value = fechaHoyCentroamerica()
  mostrarModalEliminarDia.value = true
}

const cerrarModalEliminarDia = () => {
  if (eliminandoOrdenesDia.value) return
  mostrarModalEliminarDia.value = false
  fechaEliminarDia.value = ''
}

const confirmarEliminarOrdenesDia = async () => {
  if (
    !esAdministrador.value ||
    esOperador.value ||
    !fechaEliminarDia.value ||
    ordenesDelDiaParaEliminar.value.length === 0 ||
    eliminandoOrdenesDia.value
  ) return

  const ordenesAEliminar = [...ordenesDelDiaParaEliminar.value]
  const fecha = fechaEliminarDia.value
  const confirmado = window.confirm(
    `¿Eliminar definitivamente ${ordenesAEliminar.length} orden${ordenesAEliminar.length === 1 ? '' : 'es'} creada${ordenesAEliminar.length === 1 ? '' : 's'} el ${fecha}? Esta acción no se puede deshacer.`
  )
  if (!confirmado) return

  eliminandoOrdenesDia.value = true
  peticionOrdenEnCurso.value = true
  try {
    if (ordenSeleccionadaId.value && ordenesAEliminar.some((orden) => orden.id === ordenSeleccionadaId.value)) {
      cerrarDetalle()
    }

    for (const orden of ordenesAEliminar) {
      await eliminarOrden(orden.id)
    }

    mostrarModalEliminarDia.value = false
    fechaEliminarDia.value = ''
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudieron eliminar todas las órdenes seleccionadas.')
  } finally {
    eliminandoOrdenesDia.value = false
    peticionOrdenEnCurso.value = false
  }
}

type EstadoVisible = 'pendiente' | 'en_proceso' | 'listo' | 'entregado' | 'cancelada'

const pedidosPorEstado = computed<Record<EstadoVisible, Orden[]>>(() => ({
  pendiente: ordenesFiltradas.value.filter((orden) => orden.estado === 'pendiente'),
  en_proceso: ordenesFiltradas.value.filter((orden) => orden.estado === 'en_proceso'),
  listo: ordenesFiltradas.value.filter((orden) => orden.estado === 'listo'),
  entregado: ordenesFiltradas.value.filter((orden) => orden.estado === 'entregado'),
  cancelada: ordenesFiltradas.value.filter((orden) => orden.estado === 'cancelada')
}))

const ordenSeleccionada = computed(() =>
  ordenSeleccionadaId.value ? obtenerOrdenPorId(ordenSeleccionadaId.value) : null
)
const ordenPermiteTareas = computed(() =>
  ordenSeleccionada.value?.estado === 'pendiente' || ordenSeleccionada.value?.estado === 'en_proceso'
)

const cargarTareasDelDetalle = async (ordenId: string) => {
  cargandoTareasOrden.value = true
  errorTareasOrden.value = ''
  try {
    tareasOrdenDetalle.value = await obtenerTareasOrden(ordenId)
  } catch (error) {
    errorTareasOrden.value = error instanceof Error ? error.message : 'No se pudieron cargar las tareas de la orden.'
  } finally {
    cargandoTareasOrden.value = false
  }
}

watch(() => ordenSeleccionada.value?.id, (id) => {
  tareasOrdenDetalle.value = []
  tareaEnEdicionId.value = ''
  if (id) void cargarTareasDelDetalle(id)
})

const tituloVisibleTareaOrden = (titulo: string) => {
  const numero = ordenSeleccionada.value?.numero
  const sufijo = numero ? ` en la orden ${numero}` : ''
  return sufijo && titulo.endsWith(sufijo) ? titulo.slice(0, -sufijo.length) : titulo
}

const abrirAsignacionTareasDesdeDetalle = () => {
  const orden = ordenSeleccionada.value
  if (!orden || !ordenPermiteTareas.value || !puedeGestionarTareasOrden.value) return
  modoTareasEnDetalle.value = true
  ordenRecepcionPendienteId.value = orden.id
  borradoresTareasOrden.value = [crearBorradorTareaOrden()]
  tareasAsignadasGuardadasEnModal.value = 0
  errorAsignacionTareas.value = ''
  accionTareasEnCurso.value = ''
  mostrarModalAsignarTareas.value = true
  void cargarUsuariosParaAsignarTareas()
}

const iniciarEdicionTarea = async (tarea: TareaOrden) => {
  if (!ordenPermiteTareas.value || !esAdministrador.value) return
  tareaEnEdicionId.value = tarea.id
  tituloTareaEdicion.value = tituloVisibleTareaOrden(tarea.titulo)
  asignadoTareaEdicion.value = tarea.asignadaAId
  if (usuariosTareasDisponibles.value.length === 0) await cargarUsuariosParaAsignarTareas()
}

const cancelarEdicionTarea = () => {
  tareaEnEdicionId.value = ''
  tituloTareaEdicion.value = ''
  asignadoTareaEdicion.value = ''
}

const guardarEdicionTarea = async (tarea: TareaOrden) => {
  const orden = ordenSeleccionada.value
  const titulo = tituloTareaEdicion.value.trim()
  if (!orden || !ordenPermiteTareas.value || !titulo || !asignadoTareaEdicion.value || guardandoEdicionTarea.value) return
  guardandoEdicionTarea.value = true
  try {
    await actualizarTarea(tarea.id, {
      titulo: `${titulo} en la orden ${orden.numero}`,
      descripcion: tarea.descripcion,
      asignadaAId: asignadoTareaEdicion.value
    })
    await cargarTareasDelDetalle(orden.id)
    cancelarEdicionTarea()
  } catch (error) {
    errorTareasOrden.value = error instanceof Error ? error.message : 'No se pudo actualizar la tarea.'
  } finally {
    guardandoEdicionTarea.value = false
  }
}

const eliminarTareaDeOrden = async (tarea: TareaOrden) => {
  const orden = ordenSeleccionada.value
  if (!orden || !ordenPermiteTareas.value || !esAdministrador.value || eliminandoTareaOrdenId.value) return
  if (!window.confirm(`¿Eliminar la tarea «${tituloVisibleTareaOrden(tarea.titulo)}» de la orden ${orden.numero}?`)) return
  eliminandoTareaOrdenId.value = tarea.id
  try {
    await eliminarTarea(tarea.id)
    await cargarTareasDelDetalle(orden.id)
  } catch (error) {
    errorTareasOrden.value = error instanceof Error ? error.message : 'No se pudo eliminar la tarea.'
  } finally {
    eliminandoTareaOrdenId.value = ''
  }
}

const impresionEnCurso = ref<'ticket' | 'prendas' | null>(null)
const imprimirOrdenConBloqueo = async (tipo: 'ticket' | 'prendas', orden: Orden | null, disenoPersonalizado?: typeof disenoTicketEntregado) => {
  if (!orden || impresionEnCurso.value) return
  impresionEnCurso.value = tipo
  try {
    if (tipo === 'ticket') await imprimirTicketOrdenCompartido(orden, disenoPersonalizado)
    else await imprimirTicketPrendasCompartido(orden)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo imprimir la orden.')
  } finally {
    impresionEnCurso.value = null
  }
}

const movimientosOrdenSeleccionada = computed(() => {
  const orden = ordenSeleccionada.value
  if (!orden) return []

  const movimientos = orden.movimientos.map((movimiento) => ({
    ...movimiento,
    esIntervencion: false
  }))

  if (requiereIntervencion(orden)) {
    movimientos.push({
      id: `intervencion-${orden.id}`,
      texto: `Orden requiere intervención: ${motivoIntervencion(orden)}`,
      fecha: orden.updatedAt,
      usuarioId: null,
      usuarioNombre: 'Sistema',
      esIntervencion: true
    })
  }

  const prioridadMovimiento = (texto: string) => {
    const normalizado = texto.toLocaleLowerCase()
    if (normalizado.includes('estado cambiado a entregado') || normalizado.includes('entrega antigua')) return 0
    if (normalizado.includes('pago actualizado a pagado') || normalizado.includes('se registró el pago final')) return 1
    return 2
  }
  return movimientos.sort((a, b) => {
    if (a.esIntervencion !== b.esIntervencion) return a.esIntervencion ? -1 : 1
    const diferenciaFecha = Date.parse(b.fecha) - Date.parse(a.fecha)
    if (Number.isFinite(diferenciaFecha) && diferenciaFecha !== 0) return diferenciaFecha
    return prioridadMovimiento(a.texto) - prioridadMovimiento(b.texto)
  })
})

type FiltroMovimiento = 'todos' | 'pagos' | 'cargos' | 'estados' | 'notas' | 'tareas'

const filtrosMovimiento: { valor: FiltroMovimiento; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'pagos', etiqueta: 'Pagos' },
  { valor: 'cargos', etiqueta: 'Cargos' },
  { valor: 'estados', etiqueta: 'Estados' },
  { valor: 'notas', etiqueta: 'Notas' },
  { valor: 'tareas', etiqueta: 'Tareas' }
]

const filtroMovimientoActivo = ref<FiltroMovimiento>('todos')

const movimientoCoincideFiltro = (
  texto: string,
  filtro: Exclude<FiltroMovimiento, 'todos'>
): boolean => {
  const normalizado = texto.toLocaleLowerCase()
  if (filtro === 'notas') return texto.includes('📝') || normalizado.includes('nota')
  if (filtro === 'tareas') return normalizado.includes('tarea')
  if (filtro === 'pagos') {
    return ['pago', 'pagad', 'anticipo', 'cobro'].some((termino) => normalizado.includes(termino))
  }
  if (filtro === 'cargos') return normalizado.includes('cargo') || normalizado.includes('mora')
  return Boolean(
    estadoDelMovimiento(texto) ||
    normalizado.includes('recepción confirmada') ||
    normalizado.includes('recepcion confirmada') ||
    normalizado.includes('marcada como lista') ||
    normalizado.includes('entrega antigua') ||
    normalizado.includes('entrega trasladada') ||
    normalizado.includes('requiere intervención') ||
    normalizado.includes('requiere intervencion') ||
    normalizado.includes('cancelada') ||
    normalizado.includes('restaurada')
  )
}

const movimientosFiltrados = computed(() => {
  const filtro = filtroMovimientoActivo.value
  if (filtro === 'todos') return movimientosOrdenSeleccionada.value
  return movimientosOrdenSeleccionada.value.filter(
    (movimiento) => movimientoCoincideFiltro(movimiento.texto, filtro)
  )
})

const clienteFrecuenteOrdenSeleccionada = computed(() => {
  const orden = ordenSeleccionada.value
  if (!orden) return null

  const telefonosOrden = new Set(
    [`${orden.codigoPais}${orden.telefono}`, orden.telefono]
      .map((telefono) => telefono.replace(/\D/g, ''))
      .filter(Boolean)
  )
  const cliente = clientesConEstado.value.find((registro) =>
    telefonosOrden.has(registro.celular.replace(/\D/g, ''))
  )
  return cliente?.esRecurrente ? cliente : null
})

const tarjetaLealtadOrdenSeleccionada = ref<TarjetaLealtad | null>(null)
const mostrarModalInformacionLealtad = ref(false)
const cargandoTarjetaLealtadOrden = ref(false)
const errorConsultaTarjetaLealtadOrden = ref('')
let solicitudTarjetaLealtadOrden = 0

const anticiposDelTurnoEntrega = computed(() => {
  const orden = ordenSeleccionada.value
  if (!orden?.turnoId) return []
  return orden.anticipos.filter((anticipo) => anticipo.turnoId === orden.turnoId)
})

const anticiposOtrosTurnos = computed(() => {
  const orden = ordenSeleccionada.value
  if (!orden?.turnoId) return orden?.anticipos ?? []
  return orden.anticipos.filter((anticipo) => anticipo.turnoId !== orden.turnoId)
})

const montoPagosTurnoEntrega = computed(() =>
  anticiposDelTurnoEntrega.value.reduce((total, anticipo) => total + Number(anticipo.monto || 0), 0)
)

const iniciarEdicionCliente = () => {
  const orden = ordenSeleccionada.value
  if (!esAdministrador.value || !orden) return
  clienteBorrador.value = {
    nombre: orden.nombreCliente,
    codigoPais: orden.codigoPais || '+503',
    telefono: orden.telefono,
    correo: orden.correo
  }
  errorEdicionCliente.value = ''
  editandoCliente.value = true
}

const cancelarEdicionCliente = () => {
  editandoCliente.value = false
  errorEdicionCliente.value = ''
}

const guardarEdicionCliente = async () => {
  const orden = ordenSeleccionada.value
  const nombre = clienteBorrador.value.nombre.trim()
  const codigoPaisDigitos = clienteBorrador.value.codigoPais.replace(/\D/g, '')
  const telefono = clienteBorrador.value.telefono.replace(/\D/g, '')
  const correo = clienteBorrador.value.correo.trim().toLowerCase()

  if (!orden || !esAdministrador.value || guardandoCliente.value) return
  if (!nombre) {
    errorEdicionCliente.value = 'El nombre del cliente es obligatorio.'
    return
  }
  if (!/^\d{7,15}$/.test(telefono)) {
    errorEdicionCliente.value = 'El celular debe tener entre 7 y 15 dígitos.'
    return
  }
  if (!/^\d{1,4}$/.test(codigoPaisDigitos)) {
    errorEdicionCliente.value = 'Ingresa un código de país válido de 1 a 4 dígitos.'
    return
  }
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    errorEdicionCliente.value = 'Ingresa un correo electrónico válido.'
    return
  }

  guardandoCliente.value = true
  errorEdicionCliente.value = ''
  try {
    await actualizarOrden(orden.id, {
      nombreCliente: nombre,
      codigoPais: `+${codigoPaisDigitos}`,
      telefono,
      correo
    })
    editandoCliente.value = false
  } catch (error) {
    errorEdicionCliente.value = error instanceof Error ? error.message : 'No se pudieron guardar los datos.'
  } finally {
    guardandoCliente.value = false
  }
}

const detalleAbierto = computed(() => Boolean(ordenSeleccionada.value))

watch(detalleAbierto, (abierto) => {
  detenerPingModal()
  if (!abierto) return
  void pingServidorMientrasEditaOrden()
  pingModalInterval = window.setInterval(() => {
    void pingServidorMientrasEditaOrden()
  }, 5000)
  refrescarOrdenModalInterval = window.setInterval(() => {
    const id = ordenSeleccionada.value?.id
    if (!id || refrescarOrdenModalEnCurso) return
    refrescarOrdenModalEnCurso = true
    void refrescarOrden(id)
      .catch((error) => {
        console.warn('No se pudo actualizar la orden mientras el modal está abierto:', error)
      })
      .finally(() => {
        refrescarOrdenModalEnCurso = false
      })
  }, 30000)
}, { immediate: true })

const siguienteEstado = (estado: OrdenEstado): OrdenEstado | null => {
  const indice = estadosOrden.indexOf(estado)

  return indice >= 0 && indice < estadosOrden.length - 1
    ? estadosOrden[indice + 1]
    : null
}

const siguienteEstadoDisponible = computed(() =>
  ordenSeleccionada.value ? siguienteEstado(ordenSeleccionada.value.estado) : null
)

const estadoAnterior = (estado: OrdenEstado): OrdenEstado | null => {
  const indice = estadosOrden.indexOf(estado)
  return indice > 0 ? estadosOrden[indice - 1] : null
}

const estadoAnteriorDisponible = computed(() =>
  ordenSeleccionada.value ? estadoAnterior(ordenSeleccionada.value.estado) : null
)

const ordenCambioPendiente = computed(() =>
  ordenCambioPendienteId.value ? obtenerOrdenPorId(ordenCambioPendienteId.value) : null
)

const saldoPendienteEntrega = computed(() => {
  const orden = ordenCambioPendiente.value
  return Math.max(0, Number((orden?.total ?? 0) - (orden?.montoRecibido ?? 0)))
})

const ordenRecepcionPendiente = computed(() =>
  ordenRecepcionPendienteId.value ? obtenerOrdenPorId(ordenRecepcionPendienteId.value) : null
)

const estadoObjetivoTexto = computed(() =>
  estadoObjetivoCambio.value ? textoEstado(estadoObjetivoCambio.value) : ''
)

const mensajeConfirmacionEstado = computed(() => {
  if (verificandoTareasPendientesOrden.value) {
    return 'Revisando si esta orden tiene tareas pendientes de completar.'
  }
  return ordenCambioPendiente.value
    ? `Orden ${ordenCambioPendiente.value.numero} pasará de ${textoEstado(ordenCambioPendiente.value.estado)} a ${estadoObjetivoTexto.value}`
    : 'Revisa el cambio antes de aplicarlo.'
})

const reiniciarArrastre = () => {
  arrastrandoOrdenId.value = ''
  columnaActivaDrop.value = ''
}

const verOrdenRetrasada = (orden: Orden) => {
  mostrarModalRetrasos.value = false
  void abrirDetalle(orden.id)
}

const abrirDetalle = async (id: string) => {
  const orden = obtenerOrdenPorId(id)
  if (requiereIntervencion(orden) && !esAdministrador.value) return

  ordenSeleccionadaId.value = id
  if (orden) {
    fechaCreacionBorrador.value = fechaISOaCentroamerica(orden.createdAt)
    fechaEntregaBorrador.value = orden.fechaEntrega ?? ''
    horaEntregaBorrador.value = orden.horaEntrega ?? ''
    cantidadPrendasBorrador.value = Number(orden.cantidadPrendas || 0)
  }
  void refrescarOrden(id).catch((error) => {
    console.error('No se pudo cargar la orden al abrirla:', error)
    if (ordenSeleccionadaId.value === id) {
      window.alert(error instanceof Error ? error.message : 'No se pudo actualizar la orden. Revisa la conexión e intenta de nuevo.')
    }
  })
  if (props.soloDetalleId) return
  const query = { ...route.query, id }
  router.replace({ query }).catch(() => {})
}

watch(
  () => props.soloDetalleId,
  (id) => {
    if (id) abrirDetalle(id)
  },
  { immediate: true }
)

const recalcularMoraConIndicador = async (id: string) => {
  recalculandoMoraOrdenId.value = id
  try {
    await recalcularMora(id)
    moraRecalculoPendienteId.value = null
  } catch (error) {
    moraRecalculoPendienteId.value = id
    throw error
  } finally {
    if (recalculandoMoraOrdenId.value === id) {
      recalculandoMoraOrdenId.value = null
    }
  }
}

const reintentarRecalculoMora = async () => {
  const orden = ordenSeleccionada.value
  if (
    !orden ||
    moraRecalculoPendienteId.value !== orden.id ||
    orden.moraActiva === false ||
    orden.moraDetenida
  ) {
    moraRecalculoPendienteId.value = null
    return
  }

  try {
    await recalcularMoraConIndicador(orden.id)
  } catch (error) {
    console.error('No se pudo reintentar el recálculo de mora:', error)
    window.alert(
      `No se pudo recalcular la mora. ${error instanceof Error ? error.message : 'Intenta de nuevo en unos momentos.'}`
    )
  }
}

const guardarFechasOrden = async () => {
  const orden = ordenSeleccionada.value
  if (!esAdministrador.value || !orden || !fechaCreacionBorrador.value || guardandoFechas.value) return

  guardandoFechas.value = true
  try {
    const fechaEntregaCambio = Boolean(fechaEntregaBorrador.value) && fechaEntregaBorrador.value !== (orden.fechaEntrega ?? '')
    const horaEntregaCambio = Boolean(horaEntregaBorrador.value) && horaEntregaBorrador.value !== (orden.horaEntrega ?? '')
    const cambios: {
      fechaCreacion: string
      fechaEntrega?: string
      horaEntrega?: string
    } = {
      fechaCreacion: fechaCreacionBorrador.value
    }
    if (fechaEntregaCambio) cambios.fechaEntrega = fechaEntregaBorrador.value
    if (horaEntregaCambio) cambios.horaEntrega = horaEntregaBorrador.value
    const ordenActualizada = await actualizarOrden(orden.id, cambios)
    if (ordenActualizada) {
      fechaCreacionBorrador.value = fechaISOaCentroamerica(ordenActualizada.createdAt)
      fechaEntregaBorrador.value = ordenActualizada.fechaEntrega ?? ''
      horaEntregaBorrador.value = ordenActualizada.horaEntrega ?? ''
    }

    guardandoFechas.value = false
    const requiereRecalcularMora =
      (fechaEntregaCambio || horaEntregaCambio) &&
      Boolean(ordenActualizada && ordenActualizada.moraActiva !== false) &&
      !ordenActualizada?.moraDetenida
    if (requiereRecalcularMora) {
      try {
        await recalcularMoraConIndicador(orden.id)
      } catch (error) {
        console.error('Las fechas se guardaron, pero no se pudo recalcular la mora:', error)
        window.alert(
          `Las fechas se guardaron, pero no se pudo recalcular la mora. ${error instanceof Error ? error.message : 'Puedes reintentar el cálculo desde el detalle de la orden.'}`
        )
        return
      }
    }
    window.alert('Fechas de la orden actualizadas correctamente.')
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudieron actualizar las fechas.')
  } finally {
    guardandoFechas.value = false
  }
}

const guardarCantidadPrendas = async () => {
  const orden = ordenSeleccionada.value
  if (!esAdministrador.value || !orden || guardandoPrendas.value) return

  const cantidad = Number(cantidadPrendasBorrador.value)
  if (!Number.isFinite(cantidad) || cantidad < 0) {
    window.alert('Ingresa una cantidad de prendas válida.')
    return
  }

  guardandoPrendas.value = true
  try {
    await actualizarOrden(orden.id, { cantidadPrendas: cantidad })
    cantidadPrendasAntesDeCero.value = null
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo actualizar la cantidad de prendas.')
  } finally {
    guardandoPrendas.value = false
  }
}

const corregirCantidadPrendasNegativa = (evento: Event) => {
  cantidadPrendasAntesDeCero.value = null
  const input = evento.currentTarget as HTMLInputElement
  const cantidad = Number(input.value)
  if (input.value !== '' && Number.isFinite(cantidad) && cantidad < 0) {
    cantidadPrendasBorrador.value = 0
    input.value = '0'
  }
}

const alternarCantidadPrendasCero = () => {
  if (Number(cantidadPrendasBorrador.value) === 0 && cantidadPrendasAntesDeCero.value !== null) {
    cantidadPrendasBorrador.value = cantidadPrendasAntesDeCero.value
    cantidadPrendasAntesDeCero.value = null
    return
  }

  const cantidadActual = Number(cantidadPrendasBorrador.value)
  cantidadPrendasAntesDeCero.value = Number.isFinite(cantidadActual) && cantidadActual > 0
    ? cantidadActual
    : null
  cantidadPrendasBorrador.value = 0
}

watch(() => ordenSeleccionada.value?.id, (id) => {
  if (!id) return
  const orden = obtenerOrdenPorId(id)
  if (!orden) return
  fechaCreacionBorrador.value = fechaISOaCentroamerica(orden.createdAt)
  fechaEntregaBorrador.value = orden.fechaEntrega ?? ''
  horaEntregaBorrador.value = orden.horaEntrega ?? ''
  cantidadPrendasBorrador.value = Number(orden.cantidadPrendas || 0)
  cantidadPrendasAntesDeCero.value = null
}, { immediate: true })

watch([ordenSeleccionada, () => turno.abierto], ([orden]) => {
  if (!orden) cerrarModalRecepcion()
})

watch(
  () => {
    const orden = ordenSeleccionada.value
    return orden ? `${orden.id}|${orden.codigoPais || '+503'}${orden.telefono || ''}` : ''
  },
  async () => {
    const solicitud = ++solicitudTarjetaLealtadOrden
    const orden = ordenSeleccionada.value
    tarjetaLealtadOrdenSeleccionada.value = null
    mostrarModalInformacionLealtad.value = false
    cargandoTarjetaLealtadOrden.value = false
    errorConsultaTarjetaLealtadOrden.value = ''

    if (!orden) return
    const telefono = `${orden.codigoPais || '+503'}${orden.telefono || ''}`
    const digitosTelefono = telefono.replace(/\D/g, '')
    if (digitosTelefono.length < 7 || digitosTelefono.length > 20) return

    cargandoTarjetaLealtadOrden.value = true
    try {
      const tarjeta = await buscarTarjetaLealtadPorTelefono(telefono)
      if (solicitud === solicitudTarjetaLealtadOrden) tarjetaLealtadOrdenSeleccionada.value = tarjeta
    } catch (error) {
      if (solicitud === solicitudTarjetaLealtadOrden) {
        errorConsultaTarjetaLealtadOrden.value = 'No se pudo consultar la tarjeta de lealtad.'
        console.error('No se pudo consultar la tarjeta de lealtad del cliente:', error)
      }
    } finally {
      if (solicitud === solicitudTarjetaLealtadOrden) cargandoTarjetaLealtadOrden.value = false
    }
  },
  { immediate: true }
)

const cerrarDetalle = () => {
  ordenSeleccionadaId.value = ''
  notaBorrador.value = ''

  if (props.soloDetalleId) {
    emit('cerrado')
  } else {
    const { id, ...resto } = route.query
    void id
    router.replace({ query: resto }).catch(() => {})
  }
}

const restaurarOrdenCerrada = async () => {
  const orden = ordenSeleccionada.value
  if (!esAdministrador.value || !orden || (orden.estado !== 'cerrada' && orden.estado !== 'Cerrada-Cancelada') || restaurandoOrdenCerrada.value) return

  mostrarModalRestaurar.value = true
}

const cerrarModalRestaurar = () => {
  if (restaurandoOrdenCerrada.value) return
  mostrarModalRestaurar.value = false
}

const confirmarRestaurarOrden = async () => {
  const orden = ordenSeleccionada.value
  if (!esAdministrador.value || !orden || (orden.estado !== 'cerrada' && orden.estado !== 'Cerrada-Cancelada') || restaurandoOrdenCerrada.value) return

  const esCanceladaCerrada = orden.estado === 'Cerrada-Cancelada'
  restaurandoOrdenCerrada.value = true
  try {
    const restaurada = await restaurarOrden(orden.id)
    if (!restaurada) throw new Error('No se pudo restaurar la orden.')
    mostrarModalRestaurar.value = false
    window.alert(
      esCanceladaCerrada
        ? 'Orden restaurada a pendiente. Los pagos eliminados al cancelar no se recuperaron.'
        : 'Orden restaurada a pendiente. El pago del turno de entrega se eliminó y los anticipos de otros turnos se conservaron.'
    )
    cerrarDetalle()
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo restaurar la orden.')
  } finally {
    restaurandoOrdenCerrada.value = false
  }
}

watch(
  () => route.query.id,
  (id) => {
    if (typeof id === 'string' && id) {
      ordenSeleccionadaId.value = id
    }
  },
  { immediate: true }
)

watch(ordenSeleccionadaId, () => {
  notaBorrador.value = ''
  notaGuardada.value = false
  errorNota.value = ''
  filtroMovimientoActivo.value = 'todos'
}, { immediate: true })

watch(notaBorrador, () => {
  if (!guardandoNota.value) {
    notaGuardada.value = false
    errorNota.value = ''
  }
})

const textoEstado = (estado: OrdenEstado) => {
  const map: Record<OrdenEstado, string> = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    listo: 'Listo',
    entregado: 'Entregado',
    cerrada: 'Cerrada',
    cancelada: 'Cancelada',
    'Cerrada-Cancelada': 'Cerrada-Cancelada'
  }
  return map[estado]
}

const textoEstadoPago = (estado: EstadoPago) => {
  const map: Record<EstadoPago, string> = {
    porCobrar: 'Por cobrar',
    anticipo: 'Anticipo',
    pagado: 'Pagado'
  }
  return map[estado]
}

const textoTipoCobro = (orden: Orden, indice: number) => {
  if (orden.estadoPago !== 'pagado') return 'Anticipo'
  if (orden.anticipos.length === 1) return 'Pago Total'
  return indice === orden.anticipos.length - 1 ? 'Pago complementario' : 'Anticipo'
}

const iconoEstadoPago = (estado: EstadoPago) => {
  if (estado === 'porCobrar') return timeOutline
  if (estado === 'pagado') return checkmarkCircleOutline
  return null
}

const totalFinalOrden = (orden?: Pick<Orden, 'total' | 'montoRecibido' | 'estado' | 'estadoPago'> | null) =>
  Number(((orden?.estado === 'cancelada' ? -1 : 1) * Math.abs(
    orden?.estadoPago === 'pagado'
      ? (orden?.total ?? 0)
      : Math.max(0, (orden?.total ?? 0) - (orden?.montoRecibido ?? 0))
  )).toFixed(2))

// Se usa durante el cálculo de la lista de órdenes, que se evalúa antes que
// las utilidades declaradas al final del módulo. Una declaración de función se
// eleva de forma segura y evita el acceso temporal antes de inicializarla.
function tieneAnticiposHuerfanos(orden?: Pick<Orden, 'anticipos'> | null) {
  return orden?.anticipos?.some((anticipo) => anticipo.cierreHuerfano === true) === true
}

const necesitaAtencion = (orden?: Orden | null) =>
  tieneAnticiposHuerfanos(orden) || orden?.turnoHuerfano === true

const escaparHtml = (texto: string) =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const formatearFechaCorta = (valor: string) =>
  formatearFechaCentroamerica(valor, {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })

const construirMensajeWhatsApp = (avisoActualizacion = '') => {
  const orden = ordenSeleccionada.value
  if (!orden) return ''

  // --- Helpers para alinear texto en las secciones "monospace" (estilo ticket) ---
  const pad = (texto: string, ancho: number) =>
    texto.length >= ancho ? texto.slice(0, ancho) : texto + ' '.repeat(ancho - texto.length)

  const padIzq = (texto: string, ancho: number) =>
    texto.length >= ancho ? texto.slice(0, ancho) : ' '.repeat(ancho - texto.length) + texto

  const formatoMonto = (monto: number) => {
    const signo = monto < 0 ? '-' : ''
    return `${signo}$${Math.abs(monto).toFixed(2)}`
  }

  const lineaItem = (item: typeof orden.items[number]) => {
    const cantidad = Number(item.cantidad) || 0
    const precioUnitario = Number(item.precio) || 0
    const subtotalServicio = precioUnitario * cantidad
    return [
      `${cantidad}x ${item.nombre}`,
      `   Precio por unidad: ${formatoMonto(precioUnitario)}`,
      `   Subtotal servicio: ${formatoMonto(subtotalServicio)}`
    ].join('\n')
  }

  const lineaTotal = (etiqueta: string, monto: number) =>
    `${pad(etiqueta, 14)}${padIzq(formatoMonto(monto), 10)}`

  // --- Datos de la orden ---
  const servicios = orden.items.length
    ? orden.items.map((item) => lineaItem(item)).join('\n')
    : 'Sin servicios registrados'

  const descuento = Math.max(0, Number(orden.descuento) || 0)
  const cargosExtra = orden.cargosExtra.length
    ? resumirCargosExtraMora(orden.cargosExtra)
        .map((cargo) => `${cargo.descripcion}: ${formatoMonto(cargo.monto)}`)
        .join('\n')
    : ''
  const entrega = orden.fechaEntrega
    ? textoEntrega(orden)
    : 'Te avisaremos cuando esté lista para recoger.'

  return [
    '🧺 *LAVANDERÍA SALINAS* 🧺',
    '🎟️ *TICKET DE ORDEN*',
    avisoActualizacion ? `📢 *${avisoActualizacion}*` : '',
    '----------',
    '📋 DATOS DE LA ORDEN',
    `ORDEN  : ${orden.numero}`,
    `FECHA  : ${formatearFechaCorta(orden.createdAt)}`,
    `CLIENTE: ${orden.nombreCliente}`,
    `PRENDAS: ${Number(orden.cantidadPrendas || 0)}`,
    '----------',
    '🧼 *SERVICIOS*',
    servicios,
    orden.detallesPrendas ? `DETALLES: ${orden.detallesPrendas}` : '',
    cargosExtra ? '-------*CARGOS EXTRA*--------' : '',
    cargosExtra,
    '----------',
    '💰 *RESUMEN DE PAGO*',
    lineaTotal('Subtotal', orden.subtotal),
    lineaTotal('Descuento', -descuento),
    ...(orden.cargosExtra.length ? [lineaTotal('Cargos extra', orden.cargosExtra.reduce((total, cargo) => total + Number(cargo.monto || 0), 0))] : []),
    '----------',
    lineaTotal('TOTAL', orden.total),
    lineaTotal('Recibido', orden.montoRecibido),
    '----------',
    `PAGO   : *${textoEstadoPago(orden.estadoPago)}*`,
    `ESTADO : *${textoEstado(orden.estado)}*`,
    `Entrega estimada: ${entrega}`,
    ...(orden.estado === 'entregado'
      ? [`Entregada el: *${formatearFechaHora(orden.updatedAt)}*`]
      : []),
    '----------',
    '📌 *POLÍTICA DEL SERVICIO*',
    '• Presenta este mensaje o tu recibo al retirar tu ropa.',
    '• Las prendas deben retirarse en máx. 1 día después de estar listas.',
    '• Reclamos dentro de los 2 días hábiles posteriores a la entrega.',
    '',
    '🙏 Gracias por confiar en *Lavandería Salinas* 💙',
    '📧 lavanderiasalinassv@gmail.com'
  ].filter(Boolean).join('\n')
}

const enviarWhatsApp = () => {
  const orden = ordenSeleccionada.value
  if (!orden || typeof window === 'undefined') return

  const mensaje = construirMensajeWhatsApp()
  if (!mensaje) return

  const numero = `${orden.codigoPais}${orden.telefono}`.replace(/\D/g, '')

  window.dispatchEvent(new CustomEvent('whatsapp-compose', {
    detail: { phone: numero, message: mensaje }
  }))
}

const abrirWhatsAppConPlantilla = (mensaje: string, orden: Orden | null = ordenSeleccionada.value) => {
  const phone = orden ? telefonoWhatsAppDeOrden(orden) : ''
  if (!phone || typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('whatsapp-compose', {
    detail: { phone, message: mensaje }
  }))
}

const enviarRecordatorioWhatsapp = (orden: Orden | null = ordenSeleccionada.value) => {
  if (!orden || !telefonoWhatsAppDeOrden(orden)) return
  abrirWhatsAppConPlantilla(
  '¡Hola! 👋 Te escribimos de Lavandería Salinas. Tus prendas ya están limpias y listas para que pases por ellas. Estamos en 3ra calle oriente, barrio Las Flores, #2-3, a media cuadra de ANDA. Atendemos de lunes a viernes de 8:00 am a 5:00 pm y sábados de 8:00 am a 12:00 pm. ¡Gracias por preferirnos! 😊'
    , orden
  )
  registrarRecordatorioAbierto(orden.id)
}

const notificarCargoMoraWhatsapp = () => {
  const orden = ordenSeleccionada.value
  if (!orden || montoMoraOrden(orden) <= 0 || !telefonoWhatsAppDeOrden(orden)) return
  const cargoMora = montoMoraOrden(orden)
  const mensaje = [
    `¡Hola, ${orden.nombreCliente}! 👋 Le saludamos de Lavandería Salinas 🫧.`,
    `Le informamos que a su orden ${orden.numero} se le aplicó un cargo por mora. De acuerdo con la política del servicio, después de 2 días calendario de gracia desde la fecha prometida de entrega, se aplica un cargo de $0.50 por cada día de retraso hasta retirar las prendas.`,
    orden.fechaEntrega ? `📅 Fecha prometida de entrega: ${formatearFechaCorta(orden.fechaEntrega)}.` : '',
    `🧾 Cargo por mora acumulado: $${cargoMora.toFixed(2)} USD.\n💰 Total actualizado de su orden: $${orden.total.toFixed(2)} USD.`,
    'Si tiene alguna consulta, con gusto le atenderemos. Gracias por su comprensión y por confiar en Lavandería Salinas. 🙏'
  ].filter(Boolean).join('\n\n')
  abrirWhatsAppConPlantilla(mensaje, orden)
}

const generarHtmlReporteOrden = (orden: Orden) => {
  const fecha = formatearFechaCorta(orden.createdAt)

  const itemsHtml = orden.items
    .map(
      (item) => `
        <tr>
          <td>${escaparHtml(item.nombre)}</td>
          <td style="text-align:right">${item.cantidad}</td>
          <td style="text-align:right">$${item.precio.toFixed(2)}</td>
          <td style="text-align:right">$${(item.precio * item.cantidad).toFixed(2)}</td>
        </tr>
      `
    )
    .join('')

  const cargosExtraHtml = orden.cargosExtra.length
    ? `
      <div class="bloque">
        <h3>Cargos extra</h3>
        <table>
          <thead><tr><th>Descripción</th><th style="text-align:right">Fecha</th><th style="text-align:right">Monto</th></tr></thead>
          <tbody>
            ${orden.cargosExtra
              .map(
                (c) => `
                  <tr>
                    <td>${escaparHtml(c.descripcion)}</td>
                    <td style="text-align:right">${formatearFechaHora(c.fecha)}</td>
                    <td style="text-align:right">$${c.monto.toFixed(2)}</td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `
    : ''

  const anticiposHtml = orden.anticipos.length
    ? `
      <div class="bloque">
        <h3>Historial de anticipos</h3>
        <table>
          <thead><tr><th>Fecha</th><th style="text-align:right">Monto</th></tr></thead>
          <tbody>
            ${orden.anticipos
              .map(
                (a) => `
                  <tr>
                    <td>${formatearFechaHora(a.fecha)}</td>
                    <td style="text-align:right">$${a.monto.toFixed(2)}</td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `
    : ''

  const notasHtml = orden.notaInterna
    ? `
      <div class="bloque">
        <h3>Notas internas</h3>
        <p class="nota">${escaparHtml(orden.notaInterna)}</p>
      </div>
    `
    : ''

  const fotosHtml = orden.fotos.length
    ? `
      <div class="bloque">
        <h3>Fotos</h3>
        <div class="fotos">
          ${orden.fotos.map((foto) => `<img src="${foto}" />`).join('')}
        </div>
      </div>
    `
    : ''

  return `
    <html>
      <head>
      <meta charset="UTF-8" />
        <title>${escaparHtml(orden.numero)} - Lavandería Salinas</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 0; padding: 28px; color: #0a1f38; }
          .sheet { max-width: 760px; margin: 0 auto; border: 1px solid #e5edf3; border-radius: 18px; padding: 24px; }
          .header { margin-bottom: 18px; }
          h1 { margin: 0; font-size: 1.5rem; }
          h3 { margin: 0 0 10px; font-size: 1rem; color: #123a66; }
          .muted { color: #6f8399; margin: 4px 0 0; }
          .hero { background: #f3fbfa; border: 1px solid #cdebe6; border-radius: 16px; padding: 18px; margin: 18px 0; }
          .hero strong { color: #123a66; }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; margin: 18px 0; }
          .info-grid div { font-size: 0.9rem; }
          .info-grid span { display: block; color: #6f8399; font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.05em; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { padding: 10px 8px; border-bottom: 1px solid #e6edf3; font-size: 0.95rem; }
          th { text-align: left; color: #5c7289; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.05em; }
          .bloque { margin-top: 24px; }
          .nota { background: #fef9ec; border: 1px solid #f0e0b0; border-radius: 12px; padding: 12px; font-size: 0.9rem; white-space: pre-wrap; }
          .fotos { display: flex; flex-wrap: wrap; gap: 10px; }
          .fotos img { width: 120px; height: 120px; object-fit: cover; border-radius: 10px; border: 1px solid #e5edf3; }
          .total { display: flex; justify-content: space-between; margin-top: 24px; font-size: 1.1rem; font-weight: 800; }
          .footer { margin-top: 18px; color: #6f8399; font-size: 0.88rem; }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="header">
            <h1>Lavandería Salinas</h1>
            <p class="muted">Tu orden</p>
          </div>
          <div class="hero">
            <div><strong>Orden ${escaparHtml(orden.numero)}</strong></div>
            <p>Cliente: ${escaparHtml(orden.nombreCliente)}</p>
            <p>Fecha de creación: ${fecha}</p>
            <p>Prendas recibidas: <strong>${Number(orden.cantidadPrendas || 0)}</strong></p>
            ${orden.detallesPrendas ? `<p>Detalles: ${escaparHtml(orden.detallesPrendas)}</p>` : ''}
            <p><strong>Total a pagar:</strong> $${totalFinalOrden(orden).toFixed(2)}</p>
          </div>

          <div class="info-grid">
            <div><span>Estado de la orden</span>${textoEstado(orden.estado)}</div>
            <div><span>Estado de pago</span>${textoEstadoPago(orden.estadoPago)}</div>
            <div><span>Monto recibido</span>$${orden.montoRecibido.toFixed(2)}</div>
            <div><span>Entrega</span>${textoEntrega(orden)}</div>
            <div><span>Prendas recibidas</span>${Number(orden.cantidadPrendas || 0)}</div>
            <div><span>Detalles</span>${orden.detallesPrendas ? escaparHtml(orden.detallesPrendas) : 'Sin detalles'}</div>
          </div>

          <div class="bloque">
            <h3>Servicios</h3>
            <table>
              <thead>
                <tr><th>Servicio</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>
              </thead>
              <tbody>${itemsHtml}</tbody>
            </table>
          </div>

          ${cargosExtraHtml}
          ${anticiposHtml}
          ${notasHtml}
          ${fotosHtml}

          <div class="total">
            <span>Total a pagar</span>
            <span>$${totalFinalOrden(orden).toFixed(2)}</span>
          </div>
          <div class="footer">Gracias por su preferencia.</div>
          <p>Contrato de servicio
            Para retirar las prendas, es indispensable presentar este recibo como único comprobante válido. La mora por retraso en la entrega inicia después de 2 días calendario de gracia desde la fecha prometida; luego se aplica $0.50 por día. El plazo para realizar cualquier reclamación sobre el servicio es de 2 días hábiles después de la entrega. La lavandería no se responsabiliza por pérdidas o daños causados por eventos fortuitos o fuerza mayor, como robos, incendios o desastres naturales, siendo este riesgo asumido por el clienteb. Las prendas no retiradas en un plazo de 30 días serán consideradas abandonadas, liberando a la lavandería de toda responsabilidad sobre ellas. Si dichas prendas no son reclamadas en un plazo adicional de 10 días (40 días en total desde su disponibilidad), la lavandería se reserva el derecho de donarlas a refugios u organizaciones benéficas sin posibilidad de reclamos futuros. En caso de dudas, comuníquese con nosotros a lavanderiasalinassv@gmail.com o al teléfono 2497 6699.
            Este documento es válido como comprobante de pago emitido por Lavandería Salinas.</p>
          </div>
      </body>
    </html>
  `
}

const textoEntrega = (orden: Orden) => {
  if (!orden.fechaEntrega) return 'Sin fecha'
  const fecha = new Date(`${orden.fechaEntrega}T00:00:00`)
  const fechaTexto = fecha.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
  if (orden.horaEntrega) {
    return `${fechaTexto} a las ${orden.horaEntrega}`
  }
  return fechaTexto
}

const clasesAlertaEntrega = (orden: Orden) => {
  ahoraTablero.value
  const estadosFinales: OrdenEstado[] = ['entregado', 'cerrada', 'cancelada', 'Cerrada-Cancelada']
  if (!orden.fechaEntrega || estadosFinales.includes(orden.estado)) {
    return { 'alerta-entrega': false, 'alerta-mora': false }
  }

  const fechaPrometida = orden.fechaEntrega.slice(0, 10)
  const horaPrometida = orden.horaEntrega?.slice(0, 5) || '23:59'
  const fechaLimite = combinarFechaHoraCentroamerica(fechaPrometida, horaPrometida).getTime()
  if (!Number.isFinite(fechaLimite) || ahoraTablero.value < fechaLimite) {
    return { 'alerta-entrega': false, 'alerta-mora': false }
  }

  const hoy = fechaHoyCentroamerica()
  const diasAtraso = Math.floor(
    (Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${fechaPrometida}T00:00:00Z`)) / 86400000
  )
  const enMora = diasAtraso > 2 && orden.moraActiva !== false && !orden.moraDetenida
  return {
    'alerta-entrega': !enMora,
    'alerta-mora': enMora
  }
}

const formatearFecha = (valor: string) =>
  formatearFechaCentroamerica(valor, {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })

const formatearHora = (valor: string) =>
  formatearFechaCentroamerica(valor, {
    hour: '2-digit',
    minute: '2-digit'
  })

const formatearFechaHora = (valor: string) =>
  formatearFechaCentroamerica(valor, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

const formatearFechaHoraModal = (valor: string) =>
  formatearFechaCentroamericaMesCorto(valor, {
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

const textoFechaEditable = (valor: string) =>
  valor
    ? formatearFechaCentroamericaMesCorto(valor, { day: '2-digit', year: 'numeric' })
    : 'Selecciona una fecha'

const iniciarSwipeTarjeta = (event: TouchEvent, orden: Orden) => {
  const target = event.target instanceof Element ? event.target : null
  const control = target?.closest('button, a, input, textarea, select, [data-no-swipe]')
  if (control && control !== event.currentTarget) return
  const touch = event.changedTouches[0]
  if (!touch) return
  swipeTarjetaActivo.value = {
    ordenId: orden.id,
    touchId: touch.identifier,
    x: touch.clientX,
    y: touch.clientY
  }
}

const cancelarSwipeTarjeta = () => {
  swipeTarjetaActivo.value = null
}

const finalizarSwipeTarjeta = (event: TouchEvent, orden: Orden) => {
  const gesto = swipeTarjetaActivo.value
  if (!gesto || gesto.ordenId !== orden.id) return
  const touch = Array.from(event.changedTouches).find((candidato) => candidato.identifier === gesto.touchId)
  if (!touch) return
  swipeTarjetaActivo.value = null

  const desplazamientoX = touch.clientX - gesto.x
  const desplazamientoY = touch.clientY - gesto.y
  if (Math.abs(desplazamientoX) < 60 || Math.abs(desplazamientoX) < Math.abs(desplazamientoY) * 1.3) return

  event.preventDefault()
  swipeTarjetaConsumidoId.value = orden.id
  if (limpiarSwipeTarjetaTimeout !== undefined) window.clearTimeout(limpiarSwipeTarjetaTimeout)
  limpiarSwipeTarjetaTimeout = window.setTimeout(() => {
    swipeTarjetaConsumidoId.value = ''
    limpiarSwipeTarjetaTimeout = undefined
  }, 700)

  const indiceActual = estadosOrden.indexOf(orden.estado)
  const indiceDestino = indiceActual + (desplazamientoX > 0 ? 1 : -1)
  const estadoDestino = estadosOrden[indiceDestino]
  if (indiceActual < 0 || !estadoDestino || !puedeCambiarEstado(orden.estado, estadoDestino)) return
  solicitarCambioEstado(orden.id, estadoDestino, 'tablero')
}

const manejarClickTarjeta = (event: MouseEvent, ordenId: string) => {
  if (swipeTarjetaConsumidoId.value === ordenId) {
    event.preventDefault()
    swipeTarjetaConsumidoId.value = ''
    if (limpiarSwipeTarjetaTimeout !== undefined) {
      window.clearTimeout(limpiarSwipeTarjetaTimeout)
      limpiarSwipeTarjetaTimeout = undefined
    }
    return
  }
  abrirDetalle(ordenId)
}

const iniciarArrastreOrden = (id: string) => {
  arrastrandoOrdenId.value = id
  columnaActivaDrop.value = ''
}

const finalizarArrastreOrden = () => {
  reiniciarArrastre()
}

const puedeCambiarEstado = (estadoActual: OrdenEstado, estadoDestino: OrdenEstado) => {
  if (estadoActual === 'entregado' && estadoDestino === 'entregado') {
    return esAdministrador.value
  }
  if (esOperador.value) {
    return (estadoActual === 'pendiente' && estadoDestino === 'en_proceso') ||
           (estadoActual === 'en_proceso' && estadoDestino === 'listo') ||
           (estadoActual === 'listo' && estadoDestino === 'entregado')
  }

  const indiceDestino = estadosOrden.indexOf(estadoDestino)
  if (indiceDestino === -1) return false
  if (esAdministrador.value && estadoActual === 'cancelada') return true

  const indiceActual = estadosOrden.indexOf(estadoActual)
  if (indiceActual === -1 || indiceActual === indiceDestino) return false

  return esAdministrador.value
    ? true
    : indiceDestino === indiceActual + 1
}

const puedeSoltarEnColumna = (orden: Orden, estadoDestino: OrdenEstado) => {
  const indiceActual = estadosOrden.indexOf(orden.estado)
  const indiceDestino = estadosOrden.indexOf(estadoDestino)
  if (indiceActual === -1 || indiceDestino === -1) return false
  return puedeCambiarEstado(orden.estado, estadoDestino)
}

const activarDrop = (estadoDestino: OrdenEstado) => {
  columnaActivaDrop.value = estadoDestino
}

const limpiarDrop = () => {
  columnaActivaDrop.value = ''
}

const soltarEnColumna = async (estadoDestino: OrdenEstado) => {
  if (!arrastrandoOrdenId.value) return

  const orden = obtenerOrdenPorId(arrastrandoOrdenId.value)
  if (!orden) return

  if (!puedeSoltarEnColumna(orden, estadoDestino)) {
    reiniciarArrastre()
    return
  }

  solicitarCambioEstado(orden.id, estadoDestino, 'tablero')
  reiniciarArrastre()
}

let siguienteIdBorradorTareaOrden = 0
let solicitudUsuariosTareasActual = 0

const crearBorradorTareaOrden = (): BorradorTareaOrden => ({
  id: ++siguienteIdBorradorTareaOrden,
  tipo: '',
  otra: '',
  asignadaAId: ''
})

const cargarUsuariosParaAsignarTareas = async () => {
  const solicitud = ++solicitudUsuariosTareasActual
  cargandoUsuariosTareas.value = true
  errorUsuariosTareas.value = ''
  try {
    const usuarios = await getEquipo()
    if (solicitud !== solicitudUsuariosTareasActual) return
    usuariosTareasDisponibles.value = usuarios
      .filter((usuario) => {
        const rolUsuario = usuario.rol.trim().toLowerCase()
        return usuario.activo !== false && !['administrador', 'admin', 'developer', 'desarrollador'].includes(rolUsuario)
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
  } catch (error) {
    if (solicitud === solicitudUsuariosTareasActual) {
      errorUsuariosTareas.value = error instanceof Error
        ? error.message
        : 'No se pudieron cargar los usuarios del equipo.'
    }
  } finally {
    if (solicitud === solicitudUsuariosTareasActual) cargandoUsuariosTareas.value = false
  }
}

const agregarBorradorTareaOrden = () => {
  borradoresTareasOrden.value.push(crearBorradorTareaOrden())
  errorAsignacionTareas.value = ''
}

const quitarBorradorTareaOrden = (indice: number) => {
  borradoresTareasOrden.value.splice(indice, 1)
  errorAsignacionTareas.value = ''
}

const continuarAConfirmarRecepcion = () => {
  mostrarModalAsignarTareas.value = false
  mostrarModalRecepcion.value = true
}

const continuarSinAsignarTareas = async () => {
  if (accionTareasEnCurso.value || tareasAsignadasGuardadasEnModal.value > 0 || guardandoTareasAsignacion.value) return
  accionTareasEnCurso.value = 'no-asignar'
  await nextTick()
  noAsignarTareasOrden.value = true
  borradoresTareasOrden.value = []
  errorAsignacionTareas.value = ''
  continuarAConfirmarRecepcion()
  await nextTick()
  accionTareasEnCurso.value = ''
}

const validarBorradoresTareasOrden = (): TareaOrdenParaGuardar[] | null => {
  const tareasValidas: TareaOrdenParaGuardar[] = []
  for (const [indice, tarea] of borradoresTareasOrden.value.entries()) {
    const estaVacia = !tarea.tipo && !tarea.otra.trim() && !tarea.asignadaAId
    if (estaVacia && tareasAsignadasGuardadasEnModal.value > 0) continue
    const opcion = opcionesTareasOrden.find((item) => item.valor === tarea.tipo)
    const titulo = tarea.tipo === 'otra'
      ? tarea.otra.trim()
      : opcion?.valor !== 'otra'
        ? opcion?.etiqueta ?? ''
        : ''
    if (!titulo) {
      errorAsignacionTareas.value = `Selecciona una tarea o escribe el detalle de la tarea ${indice + 1}.`
      return null
    }
    if (!usuariosTareasDisponibles.value.some((usuario) => usuario.id === tarea.asignadaAId)) {
      errorAsignacionTareas.value = `Selecciona un usuario activo para la tarea ${indice + 1}.`
      return null
    }
    tareasValidas.push({ titulo, asignadaAId: tarea.asignadaAId })
  }

  errorAsignacionTareas.value = ''
  return tareasValidas
}

const persistirTareasAsignadas = async (
  tareas: TareaOrdenParaGuardar[],
  dejarBorradorVacio: boolean
) => {
  const ordenId = ordenRecepcionPendienteId.value
  if (!ordenId || tareas.length === 0 || guardandoTareasAsignacion.value) return false
  guardandoTareasAsignacion.value = true
  errorAsignacionTareas.value = ''
  try {
    await asignarTareasAOrden(ordenId, tareas)
    tareasAsignadasGuardadasEnModal.value += tareas.length
    noAsignarTareasOrden.value = false
    borradoresTareasOrden.value = dejarBorradorVacio ? [crearBorradorTareaOrden()] : []
    void cargarTareas().catch(async (error) => {
      console.error('Las tareas de la orden se guardaron, pero no se pudo actualizar la lista:', error)
      const toast = await toastController.create({
        message: 'Las tareas se asignaron, pero no se pudo actualizar la lista. Recárgala para verlas.',
        duration: 3500,
        color: 'warning'
      })
      await toast.present()
    })
    if (modoTareasEnDetalle.value) void cargarTareasDelDetalle(ordenId)
    return true
  } catch (error) {
    errorAsignacionTareas.value = error instanceof Error
      ? error.message
      : 'No se pudieron asignar las tareas.'
    return false
  } finally {
    guardandoTareasAsignacion.value = false
  }
}

const guardarAsignacionTareas = async () => {
  if (accionTareasEnCurso.value || guardandoTareasAsignacion.value) return
  const tareas = validarBorradoresTareasOrden()
  if (!tareas) return
  if (tareas.length === 0) {
    errorAsignacionTareas.value = 'Completa una tarea antes de asignarla.'
    return
  }
  accionTareasEnCurso.value = 'crear'
  try {
    const guardadas = await persistirTareasAsignadas(tareas, true)
    if (guardadas && modoTareasEnDetalle.value) {
      // Permite seguir asignando desde el mismo modal.
      borradoresTareasOrden.value = [crearBorradorTareaOrden()]
    }
  } finally {
    accionTareasEnCurso.value = ''
  }
}

const continuarConTareasAsignadas = async () => {
  if (accionTareasEnCurso.value || guardandoTareasAsignacion.value) return
  accionTareasEnCurso.value = 'continuar'
  await nextTick()
  try {
    const tareas = validarBorradoresTareasOrden()
    if (!tareas) return
    if (tareas.length > 0 && !(await persistirTareasAsignadas(tareas, false))) return
    if (tareasAsignadasGuardadasEnModal.value === 0) {
      errorAsignacionTareas.value = 'Asigna al menos una tarea o elige «No asignar y continuar».'
      return
    }

    noAsignarTareasOrden.value = false
    errorAsignacionTareas.value = ''
    continuarAConfirmarRecepcion()
  } finally {
    accionTareasEnCurso.value = ''
  }
}

const cancelarAsignacionTareas = () => {
  if (accionTareasEnCurso.value || guardandoTareasAsignacion.value) return
  if (modoTareasEnDetalle.value) {
    mostrarModalAsignarTareas.value = false
    modoTareasEnDetalle.value = false
    ordenRecepcionPendienteId.value = ''
    borradoresTareasOrden.value = []
    errorAsignacionTareas.value = ''
    return
  }
  solicitudUsuariosTareasActual += 1
  cerrarModalRecepcion()
}

const solicitarCambioEstado = (
  idOrden: string,
  estadoDestino: OrdenEstado,
  _origen: 'tablero' | 'detalle'
) => {
  const orden = obtenerOrdenPorId(idOrden)
  if (!orden) return

  const reasignarEntregaExistente =
    estadoDestino === 'entregado' &&
    orden.estado === 'entregado' &&
    esAdministrador.value
  if (estadoDestino === 'entregado' && !turno.abierto && !reasignarEntregaExistente) {
    void mostrarToastSinTurno()
    return
  }
  if (!puedeCambiarEstado(orden.estado, estadoDestino)) return

  ordenCambioPendienteId.value = idOrden
  estadoObjetivoCambio.value = estadoDestino
  solicitudTareasPendientesOrden += 1
  verificandoTareasPendientesOrden.value = false
  confirmarTareasPendientesOrden.value = false
  tareasPendientesOrden.value = []
  motivoConfirmacionTareas.value = ''
  enviarNotificacionCambioEstado.value = !reasignarEntregaExistente
  if (estadoDestino !== 'entregado') {
    registrarEntregaAntigua.value = false
    turnoIdEntregaAntigua.value = ''
  }
  if (estadoDestino === 'entregado') {
    registrarEntregaAntigua.value = reasignarEntregaExistente && !turno.abierto
    turnoIdEntregaAntigua.value = registrarEntregaAntigua.value ? '' : turno.id || ''
    if (registrarEntregaAntigua.value) {
      void cargarHistorial().catch((error) => console.error('No se pudo cargar el historial de cajas:', error))
    }
    if (!reasignarEntregaExistente) void consultarTarjetaParaEntrega(orden)
  }

  if (
    estadoDestino === 'en_proceso' &&
    orden.estado === 'pendiente'
  ) {
    ordenRecepcionPendienteId.value = idOrden
    cantidadRecibidaModal.value = Number(orden.cantidadPrendas || 0)
    notaRecepcionModal.value = ''
    noAsignarTareasOrden.value = false
    tareasAsignadasGuardadasEnModal.value = 0
    guardandoTareasAsignacion.value = false
    errorAsignacionTareas.value = ''
    if (!puedeAsignarTareasOrden.value) {
      continuarAConfirmarRecepcion()
      return
    }

    mostrarModalAsignarTareas.value = true
    borradoresTareasOrden.value = [crearBorradorTareaOrden()]
    void cargarUsuariosParaAsignarTareas()
    return
  }

  // El operador puede cambiar a "listo" sin modal de recepción
  if (
    esOperador.value &&
    estadoDestino === 'listo' &&
    orden.estado === 'en_proceso'
  ) {
    // No se requiere modal de recepción para este cambio
  }

  if (
    estadoDestino === 'entregado' &&
    saldoPendienteEntrega.value > 0
  ) {
    mostrarConfirmacionPagoEntrega.value = true
    return
  }

  if (estadoDestino === 'listo' && orden.estado === 'en_proceso') {
    const solicitud = ++solicitudTareasPendientesOrden
    verificandoTareasPendientesOrden.value = true
    mostrarConfirmacionEstado.value = true
    void consultarTareasPendientesOrden(idOrden)
      .then((tareas) => {
        if (solicitud !== solicitudTareasPendientesOrden) return
        tareasPendientesOrden.value = tareas
        confirmarTareasPendientesOrden.value = tareas.length > 0
      })
      .catch((error) => {
        if (solicitud !== solicitudTareasPendientesOrden) return
        window.alert(error instanceof Error ? error.message : 'No se pudieron revisar las tareas pendientes.')
        cancelarCambioEstado()
      })
      .finally(() => {
        if (solicitud === solicitudTareasPendientesOrden) {
          verificandoTareasPendientesOrden.value = false
        }
      })
    return
  }

  mostrarConfirmacionEstado.value = true
}

const cancelarConfirmacionPagoEntrega = () => {
  mostrarConfirmacionPagoEntrega.value = false
  ordenCambioPendienteId.value = ''
  estadoObjetivoCambio.value = ''
}

const alCerrarConfirmacionPagoEntrega = () => {
  if (avanzandoConfirmacionPagoEntrega.value) {
    avanzandoConfirmacionPagoEntrega.value = false
    mostrarConfirmacionEstado.value = true
    return
  }
  cancelarConfirmacionPagoEntrega()
}

const aceptarConfirmacionPagoEntrega = async () => {
  const orden = ordenCambioPendiente.value
  if (!orden || peticionOrdenEnCurso.value) return
  peticionOrdenEnCurso.value = true
  avanzandoConfirmacionPagoEntrega.value = true
  mostrarConfirmacionPagoEntrega.value = false
  try {
    const movimiento = await registrarMovimiento(
      orden.id,
      `Pago a procesar por $${saldoPendienteEntrega.value.toFixed(2)} USD`
    )
    if (!movimiento) throw new Error('No se pudo registrar el movimiento de pago pendiente.')
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : 'No se pudo registrar el movimiento de pago pendiente.'
    )
    restaurarConfirmacionPagoEntrega.value = true
    mostrarConfirmacionEstado.value = false
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const cancelarCambioEstado = () => {
  mostrarConfirmacionEstado.value = false
  solicitudTareasPendientesOrden += 1
  verificandoTareasPendientesOrden.value = false
  confirmarTareasPendientesOrden.value = false
  tareasPendientesOrden.value = []
  motivoConfirmacionTareas.value = ''
  if (restaurarConfirmacionPagoEntrega.value) {
    restaurarConfirmacionPagoEntrega.value = false
    mostrarConfirmacionPagoEntrega.value = true
    return
  }
  ordenCambioPendienteId.value = ''
  estadoObjetivoCambio.value = ''
  registrarEntregaAntigua.value = false
  turnoIdEntregaAntigua.value = ''
  consultaTarjetaEntrega = null
}

const alCambiarEntregaAntigua = () => {
  turnoIdEntregaAntigua.value = registrarEntregaAntigua.value
    ? ''
    : turno.id || ''
  if (registrarEntregaAntigua.value) {
    void cargarHistorial().catch((error) => console.error('No se pudo cargar el historial de cajas:', error))
  }
}

const consultarTarjetaParaEntrega = (orden: Orden) => {
  if (consultaTarjetaEntrega?.ordenId === orden.id) return consultaTarjetaEntrega.resultado

  const telefono = `${orden.codigoPais || '+503'}${orden.telefono || ''}`
  const digitosTelefono = telefono.replace(/\D/g, '')
  if (digitosTelefono.length < 7 || digitosTelefono.length > 20) {
    consultaTarjetaEntrega = {
      ordenId: orden.id,
      resultado: Promise.resolve({ tarjeta: null })
    }
    return consultaTarjetaEntrega.resultado
  }

  const resultado: Promise<{ tarjeta: TarjetaLealtad | null; error?: unknown }> = buscarTarjetaLealtadPorTelefono(telefono)
    .then((tarjeta) => ({ tarjeta }))
    .catch((error: unknown) => ({ tarjeta: null, error }))
  consultaTarjetaEntrega = { ordenId: orden.id, resultado }
  return resultado
}

const cerrarModalRecepcion = () => {
  mostrarModalAsignarTareas.value = false
  mostrarModalRecepcion.value = false
  modoTareasEnDetalle.value = false
  accionTareasEnCurso.value = ''
  ordenRecepcionPendienteId.value = ''
  cantidadRecibidaModal.value = 0
  notaRecepcionModal.value = ''
  ordenCambioPendienteId.value = ''
  estadoObjetivoCambio.value = ''
  borradoresTareasOrden.value = []
  tareasAsignadasGuardadasEnModal.value = 0
  guardandoTareasAsignacion.value = false
  noAsignarTareasOrden.value = false
  errorAsignacionTareas.value = ''
}

const confirmarRecepcionModal = async () => {
  const orden = obtenerOrdenPorId(ordenRecepcionPendienteId.value)
  if (!orden || peticionOrdenEnCurso.value) return

  const cantidadOriginal = Number(orden.cantidadPrendas || 0)
  const cantidadRecibidaEntrada = cantidadRecibidaModal.value
  const cantidadRecibida = Number(cantidadRecibidaEntrada)
  const notaLimpia = notaRecepcionModal.value.trim()

  if (cantidadRecibidaEntrada === '' || !Number.isFinite(cantidadRecibida) || cantidadRecibida < 0) {
    window.alert('La cantidad recibida debe ser cero o mayor.')
    return
  }

  if (cantidadRecibida !== cantidadOriginal && !notaLimpia) {
    window.alert('Si la cantidad recibida es diferente a la registrada, agrega una nota de recepción para dejar constancia.')
    return
  }

  peticionOrdenEnCurso.value = true

  try {
    const ordenActualizada = await cambiarEstado(orden.id, 'en_proceso', {
      cantidadPrendas: cantidadRecibida,
      notaInterna: notaLimpia,
      ...(noAsignarTareasOrden.value
        ? { tareasAsignadas: [], noAsignarTareas: true }
        : {})
    })

    if (enviarNotificacionRecepcion.value) {
      void enviarNotificacionEstado(ordenActualizada, 'en_proceso', ordenActualizada.updatedAt)
    }
    cerrarModalRecepcion()
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : 'No se pudo registrar la recepción de la orden.'
    )
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

// Arma asunto + mensaje según el estado y envía la notificación por correo.
// Se usa tanto para cambios normales de estado como para cancelación.
const enviarNotificacionEstado = async (orden: Orden, estado: OrdenEstado, entregadaAt?: string) => {
  if (!orden.correo || !orden.correo.trim()) return

  let asunto = ''
  let mensaje = ''

  switch (estado) {
    case 'pendiente':
      asunto = `Orden ${orden.numero} recibida - Lavandería Salinas`
      mensaje = `
        <div style="text-align:center; padding:8px 0 4px;">
          <div style="display:inline-block; width:64px; height:64px; line-height:64px; border-radius:50%; background:#fff4d6; color:#b7791f; font-size:30px;">🕒</div>
          <h1 style="margin:18px 0 8px; color:#b7791f; font-size:26px;">Orden recibida</h1>
          <p style="margin:0 auto; max-width:460px; color:#526b82; font-size:16px; line-height:1.6;">Hola ${orden.nombreCliente}, hemos recibido tu orden <strong>${orden.numero}</strong>. Te notificaremos cuando comencemos a trabajar en ella.</p>
        </div>
      `
      break
    case 'en_proceso':
      asunto = `Orden ${orden.numero} en proceso - Lavandería Salinas`
      mensaje = `
        <div style="text-align:center; padding:8px 0 4px;">
          <div style="display:inline-block; width:64px; height:64px; line-height:64px; border-radius:50%; background:#fff0df; color:#ea7a16; font-size:30px;">🧺</div>
          <h1 style="margin:18px 0 8px; color:#ea7a16; font-size:26px;">¡Estamos trabajando en tu orden!</h1>
          <p style="margin:0 auto; max-width:460px; color:#526b82; font-size:16px; line-height:1.6;">Hola ${orden.nombreCliente}, tu orden <strong>${orden.numero}</strong> está en proceso. Te avisaremos cuando esté lista para recoger.</p>
        </div>
      `
      break
    case 'listo':
      asunto = `¡Tu orden ${orden.numero} está lista! - Lavandería Salinas`
      mensaje = `
        <div style="text-align:center; padding:8px 0 4px;">
          <div style="display:inline-block; width:64px; height:64px; line-height:64px; border-radius:50%; background:#e7f7ed; color:#15803d; font-size:30px;">✅</div>
          <h1 style="margin:18px 0 8px; color:#15803d; font-size:26px;">¡Tu orden está lista!</h1>
          <p style="margin:0 auto; max-width:460px; color:#526b82; font-size:16px; line-height:1.6;">Hola ${orden.nombreCliente}, tu orden <strong>${orden.numero}</strong> ha sido completada y ya está lista para recoger.</p>
        </div>
      `
      break
    case 'entregado':
      asunto = 'Queremos conocer tu opinión - Lavandería Salinas'
      mensaje = `
        <div style="text-align:center; padding:8px 0 4px;">
          <div style="display:inline-block; width:64px; height:64px; line-height:64px; border-radius:50%; background:#e3f5fb; color:#1685a5; font-size:30px;">🤝</div>
          <h1 style="margin:18px 0 8px; color:#1685a5; font-size:26px;">¡Gracias por elegirnos!</h1>
          <p style="margin:0 auto; max-width:460px; color:#526b82; font-size:16px; line-height:1.6;">Hola ${orden.nombreCliente}, tu orden <strong>${orden.numero}</strong> ya fue entregada. Nos encantaría conocer cómo fue tu experiencia con Lavandería Salinas.</p>
          <p style="margin:12px auto 0; max-width:460px; color:#526b82; font-size:15px; line-height:1.6;">Prendas recibidas: <strong>${Number(orden.cantidadPrendas || 0)}</strong>${orden.detallesPrendas ? `<br>Detalles: ${escaparHtml(orden.detallesPrendas)}` : ''}</p>
          <a href="https://docs.google.com/forms/d/e/1FAIpQLSewoIMcvfk8VAIfbtt69r5tqoYmDT5xpsorehrrPxAASVY5cA/viewform?usp=preview" style="display:inline-block; margin:24px 0 12px; padding:14px 28px; border-radius:10px; background:#168276; color:#ffffff; font-size:16px; font-weight:bold; text-decoration:none;">Queremos conocer tu opinión</a>
          <p style="margin:8px 0 0; color:#8295a6; font-size:13px;">Tu opinión nos ayuda a seguir mejorando.</p>
        </div>
      `
      break
    case 'cancelada':
      asunto = `Orden ${orden.numero} cancelada - Lavandería Salinas`
      mensaje = `
        <div style="text-align:center; padding:8px 0 4px;">
          <div style="display:inline-block; width:64px; height:64px; line-height:64px; border-radius:50%; background:#fee8e7; color:#dc2626; font-size:30px;">❌</div>
          <h1 style="margin:18px 0 8px; color:#dc2626; font-size:26px;">Orden cancelada</h1>
          <p style="margin:0 auto; max-width:460px; color:#526b82; font-size:16px; line-height:1.6;">Hola ${orden.nombreCliente}, lamentamos informarte que tu orden <strong>${orden.numero}</strong> ha sido cancelada. Si tienes alguna duda, contáctanos.</p>
        </div>
      `
      break
    default:
      asunto = `Actualización de orden ${orden.numero} - Lavandería Salinas`
      mensaje = `Hola ${orden.nombreCliente}, el estado de tu orden ${orden.numero} ha sido actualizado a: ${estado}.`
  }

  try {
    const facturaEntregada = estado === 'entregado'
      ? generarHtmlFacturaOrden({
          ...crearFacturaCorreo(orden),
          estado: 'entregado',
          estadoPago: 'pagado',
          montoRecibido: orden.total,
          esFacturaFinal: true,
          deliveredAt: entregadaAt
        })
      : undefined

    if (estado === 'entregado' && facturaEntregada) {
      await enviarCorreoNotificacion(
        orden.correo,
        orden.nombreCliente,
        orden.numero,
        orden.total.toFixed(2),
        mensaje,
        asunto
      )

      await enviarCorreoNotificacion(
        orden.correo,
        orden.nombreCliente,
        orden.numero,
        orden.total.toFixed(2),
        `<p>Hola ${orden.nombreCliente},</p><p>Adjuntamos tu factura final correspondiente a la orden <strong>${orden.numero}</strong>.</p><p>Prendas recibidas: <strong>${Number(orden.cantidadPrendas || 0)}</strong>${orden.detallesPrendas ? `<br>Detalles: ${escaparHtml(orden.detallesPrendas)}` : ''}</p>`,
        'Adjuntamos tu factura final',
        facturaEntregada,
        true
      )
    } else {
      await enviarCorreoNotificacion(
        orden.correo,
        orden.nombreCliente,
        orden.numero,
        orden.total.toFixed(2),
        mensaje,
        asunto
      )
    }
    console.log(`Notificación enviada al cliente para estado: ${estado}`)
  } catch (error) {
    console.error('Error al enviar notificación:', error)
    // No fallar el flujo principal si falla el correo
  }
}

const confirmarCambioEstado = async () => {
  const orden = ordenCambioPendiente.value
  const estado = estadoObjetivoCambio.value

  if (!orden || !estado || peticionOrdenEnCurso.value) return
  if (confirmarTareasPendientesOrden.value && !motivoConfirmacionTareas.value.trim()) return
  const cambioAListo = estado === 'listo' && orden.estado === 'en_proceso'
  if (
    estado === 'entregado' &&
    !turno.abierto &&
    !(esAdministrador.value && registrarEntregaAntigua.value)
  ) {
    await mostrarToastSinTurno()
    return
  }
  const usarEntregaAntigua =
    estado === 'entregado' &&
    esAdministrador.value &&
    registrarEntregaAntigua.value
  if (usarEntregaAntigua && !turnoIdEntregaAntigua.value) {
    window.alert('Selecciona el turno para la entrega antigua.')
    return
  }
  peticionOrdenEnCurso.value = true

  try {
    const reasignandoEntregaExistente =
      estado === 'entregado' && orden.estado === 'entregado'
    const consultaLealtad = estado === 'entregado' && !reasignandoEntregaExistente
      ? consultarTarjetaParaEntrega(orden)
      : null
    // La reasignación de una entrega no debe volver a cobrar la orden.
    if (!reasignandoEntregaExistente && estado === 'entregado' && orden.estadoPago !== 'pagado') {
      await marcarPago(orden.id, 'pagado', {
        turnoId: usarEntregaAntigua ? turnoIdEntregaAntigua.value : turno.id
      })
    }

    const estadoParaActualizar = usarEntregaAntigua ? 'cerrada' : estado
    const ordenActualizada = await cambiarEstado(orden.id, estadoParaActualizar, {
      ...(usarEntregaAntigua ? { turnoId: turnoIdEntregaAntigua.value } : {}),
      confirmarTareasPendientes: confirmarTareasPendientesOrden.value,
      ...(confirmarTareasPendientesOrden.value
        ? { motivoConfirmacionTareas: motivoConfirmacionTareas.value.trim() }
        : {})
    })

    if (cambioAListo) {
      void cargarTareas().catch(async (error) => {
        console.error('La orden pasó a Listo, pero no se pudo actualizar la lista de tareas:', error)
        const toast = await toastController.create({
          message: 'La orden pasó a Listo, pero no se pudo actualizar la lista de tareas. Recárgala para ver los cambios.',
          duration: 4000,
          color: 'warning'
        })
        await toast.present()
      })
    }

    if (usarEntregaAntigua) await cargarHistorial()

    if (enviarNotificacionCambioEstado.value) {
      void enviarNotificacionEstado(orden, estado, estado === 'entregado' ? ordenActualizada.entregadoAt ?? ordenActualizada.updatedAt : undefined)
    }
    cancelarCambioEstado()
    if (estado === 'entregado' && !reasignandoEntregaExistente) {
      const resultadoLealtad = await consultaLealtad
      if (resultadoLealtad?.error) {
        window.alert(
          `La orden fue entregada, pero no se pudo verificar la tarjeta de lealtad: ${resultadoLealtad.error instanceof Error ? resultadoLealtad.error.message : 'inténtalo de nuevo.'}`
        )
      } else if (resultadoLealtad?.tarjeta?.token) {
        ordenLealtadPendiente.value = ordenActualizada
        tokenTarjetaLealtadPendiente.value = resultadoLealtad.tarjeta.token
        errorVisitaLealtad.value = ''
        resultadoVisitaLealtad.value = null
        mostrarModalLealtad.value = true
      }
    }
    if (estado === 'entregado') {
      ordenTicketPendiente.value = {
        ...ordenActualizada,
        estado: 'entregado',
        estadoPago: 'pagado',
        montoRecibido: Number(orden.total)
      }
      if (!mostrarModalLealtad.value) mostrarConfirmacionImpresionEntrega.value = true
    }
  } catch (error) {
    window.alert(
      error instanceof Error
        ? error.message
        : 'No se pudo actualizar el estado de la orden.'
    )
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

const cerrarModalLealtad = () => {
  mostrarModalLealtad.value = false
  ordenLealtadPendiente.value = null
  tokenTarjetaLealtadPendiente.value = ''
  procesandoVisitaLealtad.value = false
  errorVisitaLealtad.value = ''
  resultadoVisitaLealtad.value = null
  if (ordenTicketPendiente.value) mostrarConfirmacionImpresionEntrega.value = true
}

const cerrarConfirmacionImpresionEntrega = () => {
  mostrarConfirmacionImpresionEntrega.value = false
  ordenTicketPendiente.value = null
}

const responderConfirmacionImpresionEntrega = async (imprimir: boolean) => {
  const orden = ordenTicketPendiente.value
  cerrarConfirmacionImpresionEntrega()
  if (imprimir) await imprimirOrdenConBloqueo('ticket', orden, disenoTicketEntregado)
}

const confirmarVisitaLealtad = async () => {
  const orden = ordenLealtadPendiente.value
  if (!orden || procesandoVisitaLealtad.value) return
  procesandoVisitaLealtad.value = true
  errorVisitaLealtad.value = ''
  try {
    if (!tokenTarjetaLealtadPendiente.value) throw new Error('No se encontró una tarjeta de lealtad asociada a esta orden.')
    const actualizada = await registrarVisitaLealtad(tokenTarjetaLealtadPendiente.value, orden.id)
    resultadoVisitaLealtad.value = {
      nombre: actualizada.nombre || orden.nombreCliente,
      sellos: actualizada.sellos,
      meta: actualizada.meta,
      premioDisponible: actualizada.premioDisponible
    }
  } catch (error) {
    errorVisitaLealtad.value = error instanceof Error ? error.message : 'No se pudo registrar la visita de lealtad.'
  } finally {
    procesandoVisitaLealtad.value = false
  }
}

const guardarNota = async () => {
  if (esOperador.value || !ordenSeleccionada.value || guardandoNota.value || peticionOrdenEnCurso.value) return

  const notaTexto = notaBorrador.value.trim()
  if (!notaTexto) return

  guardandoNota.value = true
  peticionOrdenEnCurso.value = true
  notaGuardada.value = false
  errorNota.value = ''

  try {
    // Registrar como movimiento en lugar de solo actualizar nota interna
    const textoMovimiento = notaTexto.startsWith('📝') ? notaTexto : `📝 ${notaTexto}`
    const movimientoCreado = await registrarMovimiento(ordenSeleccionada.value.id, textoMovimiento)
    if (!movimientoCreado) throw new Error('No se pudo registrar el movimiento.')
    
    // Limpiar el textarea después de guardar
    notaBorrador.value = ''
    notaGuardada.value = true
  } catch (error) {
    errorNota.value = error instanceof Error
      ? error.message
      : 'No se pudo guardar la nota. Intenta nuevamente.'
  } finally {
    guardandoNota.value = false
    peticionOrdenEnCurso.value = false
  }
}

const cambiarEstadoPago = async (id: string) => {
  if (esOperador.value) return
  const orden = obtenerOrdenPorId(id)
  if (!orden || orden.estado === 'cancelada' || peticionOrdenEnCurso.value) return

  const nuevoEstado = orden.estadoPago === 'pagado' ? 'porCobrar' : 'pagado'
  if (orden.estadoPago === 'pagado' && !esAdministrador.value) return
  if (nuevoEstado === 'porCobrar') {
    const ultimoCobro = [...orden.anticipos].sort((a, b) =>
      `${b.fecha}-${b.id}`.localeCompare(`${a.fecha}-${a.id}`)
    )[0]
    const detalleCobro = ultimoCobro
      ? ` Se eliminará el último cobro de $${ultimoCobro.monto.toFixed(2)}${orden.anticipos.length > 1 ? ' y se conservarán los anticipos anteriores.' : '.'}`
      : ''
    const confirmado = window.confirm(
      `¿Regresar la orden ${orden.numero} a Por cobrar?${detalleCobro} También se actualizará el cierre de caja correspondiente.`
    )
    if (!confirmado) return
  }

  peticionOrdenEnCurso.value = true
  try {
    await marcarPago(id, nuevoEstado)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo actualizar el pago.')
  } finally {
    peticionOrdenEnCurso.value = false
  }
}

onMounted(() => {
  actualizarOrdenesPorPagina()
  window.addEventListener('resize', actualizarOrdenesPorPagina)
  relojTableroIntervalo = window.setInterval(() => {
    ahoraTablero.value = Date.now()
  }, 60000)
  void cargarCatalogo()
})

onIonViewWillEnter(() => {
  void cargarOrdenes()
})

onBeforeUnmount(() => {
  detenerCamaraEscanerOrden()
  window.removeEventListener('resize', actualizarOrdenesPorPagina)
  if (limpiarSwipeTarjetaTimeout !== undefined) window.clearTimeout(limpiarSwipeTarjetaTimeout)
  if (relojTableroIntervalo !== undefined) {
    window.clearInterval(relojTableroIntervalo)
    relojTableroIntervalo = undefined
  }
  detenerPingModal()
})

</script>

<style scoped>
.force-light {
  --ion-background-color: #ffffff;
  --ion-text-color: #0a1f38;
  --ion-item-background: #ffffff;
  --ion-card-background: #ffffff;
  --ion-toolbar-background: #ffffff;
  --ion-color-step-50: #f7fbfc;
  --ion-color-step-100: #eef4f7;
  --ion-color-step-150: #e5edf1;
  color: #0a1f38;
  color-scheme: light;
}

.force-light button,
.force-light input,
.force-light textarea,
.force-light select {
  color-scheme: light;
}

.force-light input,
.force-light textarea,
.force-light select {
  color: #0a1f38;
  background-color: #ffffff;
}

.force-light input::placeholder,
.force-light textarea::placeholder {
  color: #7b8fa5;
  opacity: 1;
}

.ordenes-page {
  display: grid;
  grid-template-columns: minmax(220px, 250px) minmax(0, 1fr);
  grid-template-rows: auto auto 1fr;
  align-items: start;
  column-gap: 18px;
  row-gap: 16px;
  min-height: calc(100% + 220px);
}

.ordenes-page > ion-modal {
  grid-column: 1 / -1;
  grid-row: 1;
}

.ordenes-page.modo-solo-detalle > :not(ion-modal) {
  display: none !important;
}

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.header-row h1 {
  margin: 0;
  font-size: clamp(1.8rem, 2.5vw, 2.6rem);
  color: #0a1f38;
  font-weight: 900;
}

.subtitulo {
  margin: 6px 0 0;
  color: #5c7289;
  max-width: 700px;
}

.ordenes-resumen {
  grid-column: 1 / -1;
  grid-row: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto auto;
  align-items: start;
  column-gap: 14px;
  row-gap: 2px;
  width: 100%;
  min-width: 0;
}

.ordenes-resumen-titulo {
  grid-column: 1;
  grid-row: 1 / span 2;
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
}

.ordenes-resumen h1 {
  min-width: 0;
  margin: 0;
  color: #0a1f38;
  font-size: 1.4rem;
  font-weight: 900;
  line-height: 1.2;
}

.ordenes-resumen-acciones {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 24px;
}

.ordenes-resumen-alertas {
  grid-column: 2;
  grid-row: 1 / span 2;
  display: flex;
  align-items: flex-start;
  justify-self: end;
  gap: 7px;
  max-width: 100%;
}

.ordenes-indicador-alerta {
  appearance: none;
  display: inline-flex;
  align-self: start;
  justify-self: end;
  min-width: 34px;
  height: 30px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 9px;
  border: 1px solid #fecaca;
  border-radius: 999px;
  background: #fff1f2;
  color: #b91c1c;
  font-size: 0.78rem;
  font-weight: 900;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 2px 7px rgba(127, 29, 29, 0.12);
  transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
}

.ordenes-indicador-alerta:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(127, 29, 29, 0.2);
}

.ordenes-indicador-alerta:focus-visible {
  outline: 2px solid #b91c1c;
  outline-offset: 2px;
}

.ordenes-indicador-alerta ion-icon {
  font-size: 17px;
}

.ordenes-indicador-intervencion {
  min-width: 30px;
  width: 30px;
  padding: 0;
  border-color: #dc2626;
  background: #dc2626;
  color: #fff;
}

.ordenes-conteo {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ordenes-retraso-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 30px;
  padding: 4px 9px;
  border: 1px solid #fecaca;
  border-radius: 10px;
  background: #fff7f7;
  color: #b42318;
  font: inherit;
  font-size: .72rem;
  cursor: pointer;
}

.ordenes-retraso-trigger strong { font-size: .68rem; }
.ordenes-retraso-trigger:hover { background: #fee2e2; }

.btn-subir-foto-link {
  cursor: pointer;
}

.resumen-chip {
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(102, 194, 184, 0.14);
  color: #2c7f78;
  font-weight: 700;
  font-size: 0.85rem;
}

.controles-superiores {
  display: flex;
  flex-direction: column;
  grid-column: 1;
  grid-row: 3;
  position: sticky;
  top: 16px;
  align-self: start;
  gap: 10px;
  min-width: 0;
}

.ordenes-filtros-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 13px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 15px;
  background: linear-gradient(145deg, #ffffff 0%, #f8fbfd 100%);
  box-shadow: 0 6px 18px rgba(10, 31, 56, 0.05);
}

.ordenes-filtros-cabecera {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ordenes-filtros-cabecera > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ordenes-filtros-cabecera strong {
  color: #123a66;
  font-size: 0.86rem;
  font-weight: 850;
}

.ordenes-filtros-cabecera > div > span {
  color: #718198;
  font-size: 0.68rem;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  box-sizing: border-box;
  background: #f8fafc;
  border: 1px solid #dce5ed;
  border-radius: 12px;
  padding: 7px 10px;
  color: #648098;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
}

.search-bar:focus-within {
  border-color: #66c2b8;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(102, 194, 184, 0.15);
}

.search-bar input {
  border: none;
  outline: none;
  flex: 1;
  min-width: 0;
  font-size: 0.82rem;
  background: transparent;
  color: #0a1f38;
}

.search-bar input::placeholder {
  color: #92a1b1;
}

.search-bar input::-webkit-search-cancel-button {
  display: none;
}

.limpiar-busqueda {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: #e9eff4;
  color: #536b80;
  cursor: pointer;
}

.limpiar-busqueda:hover {
  background: #dce6ed;
}

.escanear-orden-btn {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #c8e3df;
  border-radius: 10px;
  background: #eaf7f5;
  color: #11766f;
  cursor: pointer;
}
.escanear-orden-btn ion-icon { font-size: 1.2rem; }
.escanear-orden-btn:hover { background: #d9f0ec; }

.ordenes-filtros-seccion {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ordenes-filtros-etiqueta {
  color: #6e8194;
  font-size: 0.64rem;
  font-weight: 850;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.chip-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.lista-retrasadas-vacia { margin: 3px; color: #74869a; font-size: .76rem; }

.orden-retrasada-fila {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto 34px;
  align-items: center;
  gap: 9px;
  min-height: 38px;
  padding: 3px 5px;
  border-bottom: 1px solid rgba(180, 35, 24, .08);
}

.orden-retrasada-numero {
  padding: 0;
  border: 0;
  background: transparent;
  color: #123a66;
  font: inherit;
  font-size: .76rem;
  font-weight: 800;
  cursor: pointer;
}

.orden-retrasada-numero:hover { text-decoration: underline; }
.orden-retrasada-cliente { overflow: hidden; color: #687c90; font-size: .73rem; text-overflow: ellipsis; white-space: nowrap; }
.orden-retrasada-dias { color: #b42318; font-size: .7rem; white-space: nowrap; }
.orden-retrasada-estado { color: #168443; font-size: .68rem; font-weight: 750; white-space: nowrap; }

.orden-retrasada-whatsapp {
  position: relative;
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 1px solid #bbf7d0;
  border-radius: 50%;
  background: #f0fdf4;
  color: #16a34a;
  cursor: pointer;
}

.orden-retrasada-whatsapp ion-icon { font-size: 19px; }
.orden-retrasada-whatsapp span { position: absolute; top: -4px; right: -3px; color: #dc2626; font-size: 14px; font-weight: 900; line-height: 1; }
.orden-retrasada-whatsapp:disabled { opacity: .45; cursor: not-allowed; }

.ordenes-filtros-pie {
  display: flex;
  align-items: stretch;
  flex-direction: column;
  gap: 9px;
  padding-top: 9px;
  border-top: 1px solid rgba(18, 58, 102, 0.09);
}

.filtros-fecha {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
}

.fecha-filtro-campo {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
  color: #657a8e;
  font-size: 0.66rem;
  font-weight: 700;
}

.filtro-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  border-radius: 10px;
  border: 1px solid rgba(10, 31, 56, 0.11);
  background: #ffffff;
  color: #123a66;
  cursor: pointer;
  font-size: 0.7rem;
  font-weight: 750;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

.fecha-filtro-input {
  min-height: 32px;
  width: 145px;
  max-width: 68%;
  box-sizing: border-box;
  border: 1px solid #dce5ed;
  border-radius: 9px;
  background: #f8fafc;
  color: #0a1f38;
  padding: 6px 9px;
  font-size: 0.82rem;
}

.filtro-chip-secundario {
  padding: 6px 9px;
  font-size: 0.72rem;
}

.filtro-chip-limpiar {
  border-color: rgba(18, 58, 102, 0.2);
  background: #eef3fb;
  color: #123a66;
}

.filtro-chip:hover {
  transform: translateY(-1px);
}

.filtro-chip.active {
  color: #ffffff;
}

.btn-eliminar-dia {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 32px;
  padding: 6px 9px;
  border: 1px solid rgba(220, 38, 38, 0.24);
  border-radius: 9px;
  background: #fff7f7;
  color: #b91c1c;
  font-size: 0.72rem;
  font-weight: 750;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.btn-eliminar-dia:hover {
  background: #fee2e2;
  transform: translateY(-1px);
}

.resumen-eliminacion-dia {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 14px;
  padding: 12px;
  border: 1px solid rgba(220, 38, 38, 0.18);
  border-radius: 10px;
  background: #fff7f7;
  color: #7f1d1d;
}

.resumen-eliminacion-dia span {
  font-size: 0.82rem;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

@media (max-width: 600px) {
  .ordenes-filtros-panel {
    gap: 13px;
    padding: 14px;
    border-radius: 15px;
  }

  .ordenes-filtros-cabecera strong {
    font-size: 0.9rem;
  }

  .ordenes-filtros-cabecera > div > span {
    font-size: 0.7rem;
  }

  .ordenes-filtros-pie {
    align-items: stretch;
    flex-direction: column;
  }

  .filtros-fecha {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .fecha-filtro-campo,
  .fecha-filtro-input {
    width: 100%;
    min-width: 0;
  }

  .filtro-chip-limpiar {
    grid-column: 1 / -1;
    justify-content: center;
  }

  .btn-eliminar-dia {
    justify-content: center;
  }
}

/* ---------- Estilos para detalles de método de pago ---------- */
.metodo-pago-detalle {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid rgba(18, 58, 102, 0.08);
  border-radius: 10px;
  background: rgba(245, 249, 252, 0.5);
}

.metodo-pago-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: #123a66;
  font-size: 0.9rem;
}

.pago-detalle-linea {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  font-size: 0.85rem;
  color: #4a627e;
}

.pago-detalle-linea strong {
  color: #0a1f38;
  font-weight: 700;
}

.comprobante-link {
  display: flex;
  align-items: center;
  gap: 6px;
  border: none;
  color: #4169a1;
  text-decoration: none;
  font-weight: 700;
  font-size: 0.85rem;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(65, 105, 161, 0.1);
  cursor: pointer;
  transition: background 0.15s ease;
}

.comprobante-link:hover {
  background: rgba(65, 105, 161, 0.2);
}

.modal-comprobante {
  --width: min(940px, calc(100vw - 24px));
  --height: min(92vh, 860px);
  --border-radius: 20px;
}

.modal-comprobante-contenido {
  background: #ffffff;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px;
  gap: 12px;
}

.modal-comprobante-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: #123a66;
}

.modal-comprobante-body {
  flex: 1;
  min-height: 0;
  border: 1px solid rgba(18, 58, 102, 0.12);
  border-radius: 12px;
  overflow: hidden;
  background: #f7fbff;
}

.comprobante-imagen {
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #f7fbff;
}

.comprobante-frame {
  width: 100%;
  height: 100%;
  border: none;
  background: #ffffff;
}

.comprobante-externo-link {
  align-self: flex-end;
  color: #4169a1;
  font-weight: 700;
  text-decoration: none;
}

.comprobante-externo-link:hover {
  text-decoration: underline;
}

/* ---------- Contenido principal: grid de cards por estado ---------- */

.contenido-principal {
  display: flex;
  flex-direction: column;
  gap: 16px;
  grid-column: 2;
  grid-row: 3;
  container-name: ordenes-grid;
  container-type: inline-size;
  min-width: 0;
  min-height: 0;
  flex: 1;
}

.ayuda-alertas-ordenes {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 22px;
}

.ayuda-alertas-boton {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #edf4f8;
  color: #315f82;
  cursor: pointer;
}

.ayuda-alertas-boton ion-icon {
  font-size: 20px;
}

.ayuda-alertas-boton:hover,
.ayuda-alertas-boton.activo {
  background: #dcebf4;
  color: #123a66;
}

.ayuda-alertas-boton:focus-visible {
  outline: 2px solid #123a66;
  outline-offset: 2px;
}

ion-modal.modal-ayuda-alertas {
  --width: min(520px, calc(100vw - 32px));
  --height: auto;
  --border-radius: 18px;
}

ion-modal.modal-ayuda-alertas::part(backdrop) {
  backdrop-filter: blur(7px);
  -webkit-backdrop-filter: blur(7px);
}

ion-modal.modal-ayuda-alertas::part(content) {
  border: 1px solid rgba(18, 58, 102, 0.14);
  border-radius: 18px;
  box-shadow: 0 24px 70px rgba(10, 31, 56, 0.28);
}

ion-modal.modal-retrasos {
  --width: min(560px, calc(100vw - 32px));
  --height: min(620px, calc(100dvh - 32px));
  --border-radius: 18px;
}

ion-modal.modal-escaner-orden {
  --width: min(540px, calc(100vw - 28px));
  --height: auto;
  --border-radius: 20px;
}
ion-modal.modal-escaner-orden::part(content) {
  border: 1px solid rgba(18, 58, 102, .14);
  border-radius: 20px;
  box-shadow: 0 24px 70px rgba(10, 31, 56, .3);
}
.escaner-orden-contenido {
  display: grid;
  gap: 16px;
  max-height: 92dvh;
  overflow-y: auto;
  padding: 20px;
  background: #fff;
  color: #123a66;
}
.escaner-orden-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.escaner-orden-header h2 { margin: 4px 0; font-size: 1.15rem; }
.escaner-orden-header p:last-child { margin: 0; color: #687c90; font-size: .82rem; }
.escaner-orden-eyebrow { margin: 0; color: #16817e; font-size: .68rem; font-weight: 850; letter-spacing: .08em; text-transform: uppercase; }
.escaner-orden-cerrar { display: grid; width: 36px; height: 36px; flex: 0 0 auto; place-items: center; border: 0; border-radius: 10px; background: #f0f4f7; color: #526b80; cursor: pointer; }
.escaner-orden-camara { position: relative; display: grid; gap: 10px; }
.escaner-orden-camara video { display: block; width: 100%; max-height: 54vh; min-height: 220px; border-radius: 14px; background: #0a1f38; object-fit: cover; }
.escaner-orden-marco { position: absolute; top: 38%; left: 8%; width: 84%; height: 27%; overflow: hidden; border-radius: 12px; background: linear-gradient(#ff3655,#ff3655) left top/22px 3px no-repeat,linear-gradient(#ff3655,#ff3655) left top/3px 22px no-repeat,linear-gradient(#ff3655,#ff3655) right top/22px 3px no-repeat,linear-gradient(#ff3655,#ff3655) right top/3px 22px no-repeat,linear-gradient(#ff3655,#ff3655) left bottom/22px 3px no-repeat,linear-gradient(#ff3655,#ff3655) left bottom/3px 22px no-repeat,linear-gradient(#ff3655,#ff3655) right bottom/22px 3px no-repeat,linear-gradient(#ff3655,#ff3655) right bottom/3px 22px no-repeat; box-shadow: 0 0 0 999px rgba(5, 19, 35, .18),inset 0 0 22px rgba(255,54,85,.08); pointer-events: none; }
.escaner-orden-linea { position: absolute; top: 0; left: 4px; right: 4px; height: 2px; border-radius: 50%; background: linear-gradient(90deg,transparent,#ff304f 18%,#ff304f 82%,transparent); box-shadow: 0 0 12px 2px rgba(255,48,79,.8); animation: barrer-escaner-orden 1.9s ease-in-out infinite alternate; }
@keyframes barrer-escaner-orden { from { top: 3px; } to { top: calc(100% - 5px); } }
.escaner-orden-camara p { margin: 0; color: #687c90; font-size: .82rem; text-align: center; }
.escaner-orden-camara .escaner-orden-error { color: #b42318; font-weight: 750; }
.escaner-orden-acciones { display: flex; justify-content: flex-end; gap: 9px; flex-wrap: wrap; }
.escaner-orden-acciones button { min-height: 40px; padding: 0 14px; border: 1px solid #d5e0e8; border-radius: 10px; background: #fff; color: #35536d; font: inherit; font-weight: 750; cursor: pointer; }
.escaner-orden-acciones .escaner-orden-reintentar { border-color: #127c75; background: #127c75; color: #fff; }
@media (prefers-reduced-motion: reduce) { .escaner-orden-linea { animation: none; top: 50%; } }

ion-modal.modal-retrasos::part(content) {
  border: 1px solid rgba(18, 58, 102, 0.14);
  border-radius: 18px;
  box-shadow: 0 24px 70px rgba(10, 31, 56, 0.28);
}

.retrasos-modal-contenido {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 14px;
  height: 100%;
  padding: 20px;
  background: #fff;
}

.retrasos-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.retrasos-modal-header h2 { margin: 0; color: #123a66; font-size: 1.15rem; }
.retrasos-modal-descripcion { margin: 6px 0 0; color: #687c90; font-size: .8rem; }
.retrasos-modal-contador { margin: 0; color: #123a66; font-size: .82rem; }
.retrasos-modal-contador strong { color: #168443; font-size: .95rem; }

.retrasos-modal-lista {
  display: grid;
  align-content: start;
  gap: 5px;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
  border: 1px solid #f3c6c2;
  border-radius: 12px;
  background: #fffafa;
}

.ayuda-modal-contenido {
  display: grid;
  gap: 18px;
  padding: 22px;
  background: #ffffff;
}

.ayuda-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.ayuda-modal-etiqueta {
  margin: 0 0 5px;
  color: #168b83;
  font-size: 0.7rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.ayuda-modal-header h2 {
  margin: 0;
  color: #123a66;
  font-size: 1.2rem;
  line-height: 1.25;
}

.ayuda-modal-cerrar {
  display: grid;
  place-items: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #edf4f8;
  color: #315f82;
  font-size: 20px;
  cursor: pointer;
}

.ayuda-modal-cerrar:hover {
  background: #dcebf4;
  color: #123a66;
}

.ayuda-modal-secciones {
  display: grid;
  gap: 14px;
}

.ayuda-modal-acciones {
  display: flex;
  justify-content: flex-end;
}

.ayuda-alerta-item {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  align-items: start;
  gap: 9px;
}

.ayuda-alerta-item p,
.ayuda-alertas-nota {
  margin: 0;
  color: #40566d;
  font-size: 0.76rem;
  line-height: 1.45;
}

.ayuda-alerta-item strong {
  color: #123a66;
}

.ayuda-alerta-color {
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border-radius: 50%;
}

.ayuda-alerta-color.naranja {
  background: #f97316;
  box-shadow: 0 0 7px rgba(249, 115, 22, 0.65);
}

.ayuda-alerta-color.rojo {
  background: #dc2626;
  box-shadow: 0 0 7px rgba(220, 38, 38, 0.65);
}

.ayuda-alerta-item > ion-icon {
  color: #d97706;
  font-size: 15px;
}

.ayuda-alertas-nota {
  padding-top: 8px;
  border-top: 1px solid #e7eef3;
  color: #657b90;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

@media (min-width: 901px) {
  @container ordenes-grid (max-width: 1120px) {
    .cards-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
}

.paginacion-ordenes {
  display: flex;
  align-items: center;
  justify-content: center;
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  gap: 14px;
  margin: 0;
  color: #5c7289;
  font-size: 0.82rem;
  font-weight: 800;
}

.paginacion-btn {
  border: 1px solid rgba(18, 58, 102, 0.18);
  border-radius: 9px;
  padding: 8px 14px;
  color: #123a66;
  background: #ffffff;
  font: inherit;
  cursor: pointer;
}

.paginacion-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.orden-card {
  text-align: left;
  position: relative;
  overflow: hidden;
  touch-action: pan-y;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 16px;
  padding: 16px;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  height: 230px;
  box-sizing: border-box;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.orden-card.alerta-entrega::before,
.orden-card.alerta-mora::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 2px solid;
  border-radius: inherit;
  pointer-events: none;
  z-index: 2;
}

.orden-card.alerta-entrega::before {
  border-color: #f97316;
  animation: destello-vencida-naranja 1.4s ease-in-out infinite;
}

.orden-card.alerta-mora::before {
  border-color: #dc2626;
  animation: destello-vencida-rojo 1.4s ease-in-out infinite;
}

@keyframes destello-vencida-naranja {
  0%, 100% { opacity: 0.25; box-shadow: inset 0 0 0 rgba(249, 115, 22, 0), 0 0 0 rgba(249, 115, 22, 0); }
  50% { opacity: 1; box-shadow: inset 0 0 10px rgba(249, 115, 22, 0.3), 0 0 14px rgba(249, 115, 22, 0.65); }
}

@keyframes destello-vencida-rojo {
  0%, 100% { opacity: 0.2; box-shadow: inset 0 0 0 rgba(220, 38, 38, 0), 0 0 0 rgba(220, 38, 38, 0); }
  50% { opacity: 1; box-shadow: inset 0 0 10px rgba(220, 38, 38, 0.35), 0 0 14px rgba(220, 38, 38, 0.75); }
}

.orden-card:hover,
.orden-card.selected {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(10, 31, 56, 0.1);
  border-color: var(--card-accent, #66c2b8);
}

.card-top,
.card-bottom {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
}

.card-top {
  margin: -16px -16px 0;
  padding: 0;
  background: #ffffff;
  min-height: 48px;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 7fr 3fr;
  align-items: stretch;
}

.card-top-identidad {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 12px 8px;
  box-sizing: border-box;
  background: var(--card-accent, #66c2b8);
  color: #ffffff;
}

.header-numero {
  display: flex;
  flex: 0 0 auto;
  min-width: max-content;
}

.header-numero strong {
  font-size: 1rem;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.card-top-identidad .estado-chip {
  flex: 0 0 auto;
  width: max-content;
  max-width: 100%;
  min-width: 0;
  justify-content: center;
  margin: 0;
  padding: 5px 8px;
  border-radius: 999px;
  font-size: 0.56rem;
  line-height: 1.05;
  text-align: center;
  white-space: normal;
  overflow-wrap: anywhere;
}

.card-top-intervencion {
  border: 0;
  font: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 6px 8px;
  box-sizing: border-box;
  background: #fff1f2;
  color: #b91c1c;
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 1.1;
  text-align: center;
  cursor: pointer;
}

.card-top-intervencion ion-icon {
  color: #dc2626;
  font-size: 0.9rem;
  flex-shrink: 0;
}

.card-top-intervencion:hover {
  background: #ffe4e6;
}

.motivo-intervencion-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  max-width: 42%;
  margin: 0 auto;
  padding: 6px 10px;
  border-radius: 6px;
  background: #fff1f2;
  color: #b91c1c;
  font-size: 0.95rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
}

.motivo-intervencion-header ion-icon {
  color: #eab308;
  font-size: 1.2rem;
  flex-shrink: 0;
}

.alerta-requiere-atencion {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #dc2626;
  font-weight: 600;
  font-size: 0.9rem;
  padding: 8px 12px;
  margin: 8px 0;
  border-radius: 6px;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.2);
}

.alerta-requiere-atencion ion-icon {
  font-size: 1.1rem;
  flex-shrink: 0;
}

.precios-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.saldo-pendiente {
  font-size: 0.65rem;
  font-weight: 700;
  color: #dc2626;
}

.estado-chip {
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 800;
  flex-shrink: 0;
}

.cliente {
  margin: 2px 0 0;
  font-weight: 800;
  color: #0a1f38;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.entrega,
.prendas {
  margin: 0;
  color: #6f8399;
  font-size: 0.84rem;
  line-height: 1.35;
}

.entrega {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  width: 100%;
}

.card-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: flex-end;
  gap: 5px 10px;
  margin-top: 3px;
  padding-top: 7px;
  border-top: 1px solid rgba(18, 58, 102, 0.09);
}

.precios-info {
  min-width: 0;
  gap: 3px;
}

.total-label {
  color: #718198;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.025em;
}

.pago-card {
  flex: 0 0 auto;
  justify-content: center;
  min-height: 30px;
  padding: 6px 11px;
  border: 1px solid currentColor;
  border-color: color-mix(in srgb, currentColor 18%, transparent);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  white-space: nowrap;
  box-shadow: 0 2px 5px rgba(10, 31, 56, 0.06);
}

.pago-card ion-icon {
  font-size: 14px;
}

.pago-porCobrar.pago-card {
  border-color: rgba(249, 115, 22, 0.3);
  background: linear-gradient(135deg, #fff7ed, #ffedd5);
  color: #c2410c;
}

.pago-anticipo.pago-card {
  border-color: rgba(18, 58, 102, 0.18);
  background: linear-gradient(135deg, #eef5ff, #e1edfc);
  color: #204c78;
}

.pago-pagado.pago-card {
  border-color: rgba(22, 163, 74, 0.24);
  background: linear-gradient(135deg, #effcf3, #dcf7e5);
  color: #16713a;
}

.card-bottom .total {
  display: block;
  color: #183b5b;
  font-size: 1.2rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}

.card-bottom .total-pagada {
  color: #183b5b !important;
}

.card-mora-resumen {
  display: flex;
  align-items: center;
  grid-column: 1 / -1;
  justify-content: flex-start;
  gap: 6px;
  min-width: 0;
  margin-top: 1px;
  padding: 6px 8px;
  border: 1px solid #fed7aa;
  border-radius: 8px;
  background: #fff7ed;
  color: #9a3412;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2;
}

.card-mora-resumen > span:first-child {
  flex: 0 0 auto;
  font-size: 0.85rem;
}

.card-mora-resumen strong {
  color: #c2410c;
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 380px) {
  .card-bottom {
    align-items: flex-start;
  }

  .pago-card {
    padding: 5px 8px;
    font-size: 0.64rem;
  }

  .card-bottom .total {
    font-size: 1.08rem;
  }

  .card-mora-resumen {
    gap: 5px;
    padding: 5px 7px;
    font-size: 0.63rem;
  }

  .card-mora-resumen strong {
    font-size: 0.67rem;
  }
}

.total {
  font-size: 1.05rem;
}

.total-pagada {
  color: #15803d !important;
}

.grid-vacio {
  grid-column: 1 / -1;
  min-height: 220px;
  display: grid;
  place-items: center;
  color: #9fb4c9;
  background: rgba(10, 31, 56, 0.02);
  border-radius: 16px;
  border: 1px dashed rgba(10, 31, 56, 0.08);
}

.pill {
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.72rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.pill ion-icon {
  font-size: 13px;
}

.pago-porCobrar {
  background: rgba(249, 115, 22, 0.14);
  color: #c2410c;
}

.pago-anticipo {
  background: rgba(18, 58, 102, 0.1);
  color: #123a66;
}

.pago-pagado {
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
}

/* ---------- Modal detalle ---------- */

.modal-ordenes {
  --width: min(1120px, calc(100vw - 24px));
  --height: min(92vh, 980px);
  --border-radius: 24px;
  --backdrop-opacity: 0.32;
}

.modal-detalle {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  background-color: #ffffff;
  background-image:
    radial-gradient(ellipse at 0% 0%, color-mix(in srgb, var(--modal-estado-color, #5b9da5) 40%, transparent), transparent 50%),
    radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--modal-estado-color, #5b9da5) 40%, transparent), transparent 50%),
    radial-gradient(ellipse at 0% 100%, color-mix(in srgb, var(--modal-estado-color, #5b9da5) 40%, transparent), transparent 50%),
    radial-gradient(ellipse at 100% 100%, color-mix(in srgb, var(--modal-estado-color, #5b9da5) 40%, transparent), transparent 50%);
  border-radius: 24px;
  overflow: hidden;
}

@property --borde-angulo {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.modal-detalle::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 3px;
  background: conic-gradient(
    from var(--borde-angulo),
    transparent 0deg,
    transparent 260deg,
    color-mix(in srgb, var(--modal-estado-color, #5b9da5) 55%, transparent) 310deg,
    var(--modal-estado-color, #5b9da5) 335deg,
    transparent 360deg
  );
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  animation: borde-recorrido 4.5s linear infinite;
  pointer-events: none;
  z-index: 5;
}

@keyframes borde-recorrido {
  to {
    --borde-angulo: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .modal-detalle::before,
  .orden-card.alerta-entrega::before,
  .orden-card.alerta-mora::before {
    animation: none;
  }
}

.modal-detalle .detalle-bloque,
.modal-detalle .mini-card,
.modal-detalle .foto-vacia,
.modal-detalle .servicio-linea {
  background: #ffffff;
  border-color: rgba(10, 31, 56, 0.12);
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.08);
}

.modal-detalle .estado-deslizador {
  padding: 17px;
  border-color: rgba(27, 61, 93, 0.12);
  background: linear-gradient(145deg, #ffffff 0%, #f7fafc 100%);
  box-shadow: 0 8px 22px rgba(17, 43, 70, 0.08);
}

.modal-detalle .fecha-orden-input,
.modal-detalle .prendas-editable-input,
.modal-detalle .nota-input {
  background: #f8fbfd;
  border-color: #cbdde9;
}

.modal-detalle .notas,
.modal-detalle .prendas-editable,
.modal-detalle .total-box {
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.08);
}

.modal-detalle .btn-outline {
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(10, 31, 56, 0.08);
}

.modal-detalle,
.modal-detalle * {
  scrollbar-width: thin;
  scrollbar-color: #929ba1 rgba(160, 169, 174, 0.2);
}

.modal-detalle *::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.modal-detalle *::-webkit-scrollbar-track {
  background: rgba(160, 169, 174, 0.2);
  border-radius: 999px;
}

.modal-detalle *::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, #aeb6bb, #858f96);
  border: 2px solid rgba(228, 236, 239, 0.88);
  border-radius: 999px;
}

.modal-detalle *::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(180deg, #929ba1, #707b82);
}

.modal-detalle *::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

.modal-header-acciones {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
}

.btn-icono {
  border: 1px solid #d1d5db;
  background: transparent;
  color: #374151;
  font-size: 1.1rem;
  cursor: pointer;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.btn-icono.accion-whatsapp {
  border-color: #25d366;
  color: #25d366;
}

.btn-icono.accion-whatsapp:hover:not(:disabled) {
  color: #1ebe5d;
}

.btn-icono.accion-correo {
  border-color: #2563eb;
  color: #2563eb;
}

.btn-icono.accion-correo:hover:not(:disabled) {
  color: #1d4ed8;
}

.btn-icono.accion-impresion {
  border-color: #0f766e;
  color: #0f766e;
}

.btn-icono.accion-impresion:hover:not(:disabled) {
  color: #115e59;
}

.btn-icono.peligro {
  border-color: #dc2626;
  color: #dc2626;
}

.btn-icono.peligro:hover:not(:disabled) {
  color: #b91c1c;
}

.btn-icono:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.modal-header.orden-header-estado {
  padding: 12px;
  border: 0;
  border-bottom: 1px solid transparent;
  border-radius: 14px;
  transition: background-color 0.2s ease, border-bottom-color 0.2s ease;
}

.modal-header-left {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
}

.modal-icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: rgba(102, 194, 184, 0.14);
  color: #123a66;
  display: grid;
  place-items: center;
  font-size: 1.15rem;
  flex-shrink: 0;
}

.detalle-numero {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 900;
  color: #0a1f38;
}

.modal-header h2 {
  margin: 2px 0 0;
  font-size: 0.95rem;
  color: #5b7088;
  font-weight: 600;
}

.orden-cerrada-header {
  margin: 4px 0 0;
  color: #4b5563;
  font-size: 0.78rem;
  font-weight: 700;
}

.cerrar-detalle {
  border: 1px solid #d1d5db;
  background: transparent;
  color: #5b7088;
  font-size: 1.1rem;
  cursor: pointer;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
}

.modal-body {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  overflow: auto;
  padding-right: 4px;
}

.modal-columna {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.orden-detalle-campos {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.columna-titulo {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 850;
  letter-spacing: 0.075em;
  text-transform: uppercase;
  color: #123a66;
  background: linear-gradient(90deg, rgba(102, 194, 184, 0.13), rgba(18, 58, 102, 0.035));
  border: 1px solid rgba(18, 58, 102, 0.09);
  border-radius: 11px;
  padding: 8px 11px;
}

.detalle-bloque {
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 14px;
  padding: 14px;
  background: #ffffff;
}

.detalle-bloque-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: flex-start;
  margin-bottom: 8px;
}

.cliente-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.label {
  margin: 0;
  color: #9aaaba;
  text-transform: uppercase;
  letter-spacing: 0.065em;
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1.25;
}

.modal-detalle .label {
  color: #587087;
  font-size: 0.65rem;
  font-weight: 850;
}

.modal-detalle .detalle-bloque-head .label,
.modal-detalle .mini-card > .label {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  margin-bottom: 7px;
  color: #426078;
}

.modal-detalle .detalle-bloque-head .label::after,
.modal-detalle .mini-card > .label::after {
  content: '';
  width: 100%;
  height: 2px;
  border-radius: 99px;
  background: #66c2b8;
}

.cliente-box strong {
  font-size: 1.05rem;
  color: #0a1f38;
}

.cliente-indicadores {
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 68%;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  flex-wrap: nowrap;
}

.cliente-lealtad-insignia {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid #d6b85d;
  border-radius: 9px;
  background: linear-gradient(135deg, #fff9df, #f4e6ad);
  color: #805f0b;
}

.cliente-lealtad-insignia > ion-icon {
  flex: 0 0 auto;
  color: #c08c12;
  font-size: 0.9rem;
}

.cliente-lealtad-detalle {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cliente-lealtad-detalle strong {
  color: #765607;
  font-size: 0.61rem;
  font-weight: 900;
  line-height: 1.1;
}

.cliente-lealtad-detalle span {
  color: #806f41;
  font-size: 0.56rem;
  font-weight: 700;
  line-height: 1.1;
}

.cliente-programa-lealtad {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 7px;
  border: 1px solid #bfdbfe;
  border-radius: 9px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 0.65rem;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.cliente-programa-lealtad ion-icon {
  color: #2563eb;
  font-size: 0.9rem;
}

.cliente-programa-lealtad:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.cliente-lealtad-consultando {
  width: 16px;
  height: 16px;
  color: #805f0b;
}

.cliente-lealtad-error {
  padding: 3px 5px;
  border-radius: 6px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 0.62rem;
  font-weight: 700;
}

@media (max-width: 560px) {
  .cliente-indicadores {
    max-width: 70%;
    gap: 3px;
  }

  .cliente-lealtad-insignia {
    gap: 4px;
    padding: 3px 4px;
  }

  .cliente-lealtad-detalle strong {
    font-size: 0.56rem;
  }

  .cliente-lealtad-detalle span {
    font-size: 0.52rem;
  }

  .cliente-programa-lealtad {
    padding: 4px 6px;
    font-size: 0.62rem;
  }
}

.modal-lealtad-detalle {
  --width: min(410px, calc(100% - 32px));
  --height: auto;
  --border-radius: 24px;
}

.modal-lealtad-detalle::part(content) {
  height: auto;
  max-height: 90vh;
  align-self: center;
  border-radius: 24px;
}

.lealtad-info-contenido {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 30px 24px 24px;
  border-radius: 24px;
  background: #ffffff;
  color: #0f172a;
  text-align: center;
}

.lealtad-info-cerrar {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: #f1f5f9;
  color: #475569;
  font-size: 1.1rem;
  cursor: pointer;
}

.lealtad-info-icono {
  display: grid;
  width: 58px;
  height: 58px;
  place-items: center;
  border-radius: 18px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 1.8rem;
}

.lealtad-info-etiqueta {
  margin: 0;
  color: #2563eb;
  font-size: 0.74rem;
  font-weight: 850;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.lealtad-info-contenido h2 {
  margin: 0;
  color: #0f172a;
  font-size: 1.2rem;
}

.lealtad-info-descripcion,
.lealtad-info-meta {
  margin: 0;
  color: #64748b;
  font-size: 0.88rem;
}

.lealtad-info-visitas {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin-top: 4px;
  color: #1d4ed8;
}

.lealtad-info-visitas strong {
  font-size: 2.2rem;
  line-height: 1;
}

.lealtad-info-visitas span {
  color: #475569;
  font-size: 0.84rem;
  font-weight: 700;
}

.lealtad-info-entendido {
  width: 100%;
  min-height: 42px;
  margin-top: 8px;
  border: 0;
  border-radius: 12px;
  background: #2563eb;
  color: #ffffff;
  font-weight: 800;
  cursor: pointer;
}

.cliente-box span {
  color: #6f8399;
  font-size: 0.88rem;
}

.cliente-edicion-label {
  margin-top: 4px;
}

.cliente-telefono-edicion {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #123a66;
  font-weight: 800;
}

.cliente-telefono-edicion .modal-input-texto {
  flex: 1;
}

.cliente-telefono-edicion .cliente-codigo-pais-input {
  flex: 0 0 82px;
  text-align: center;
}

.cliente-edicion-acciones {
  display: flex;
  gap: 10px;
}

.cliente-edicion-acciones button {
  flex: 1;
}

.cliente-editar-btn {
  margin-top: 6px;
}

.estado-pill {
  width: fit-content;
}

.estado-rapido,
.estado-deslizador {
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 18px;
  padding: 14px;
  background: linear-gradient(180deg, #ffffff 0%, #f9fcfd 100%);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.estado-meta {
  color: #5c7289;
  font-weight: 700;
  font-size: 0.85rem;
}

.estado-hint {
  margin: 0;
  color: #6f8399;
  font-size: 0.84rem;
}

.estado-acciones {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.estado-barra-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.estado-barra-header .label {
  margin: 0;
}

.estado-barra-ayuda {
  display: block;
  margin-top: 4px;
  color: #718198;
  font-size: 0.76rem;
}

.estado-actual-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  padding: 7px 12px;
  border: 1px solid color-mix(in srgb, var(--estado-cuadrito-color) 28%, #ffffff);
  border-radius: 999px;
  background: var(--estado-cuadrito-fondo);
  color: var(--estado-cuadrito-texto);
  font-size: 0.76rem;
  font-weight: 800;
}

.estado-actual-badge::before {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--estado-cuadrito-color);
  content: '';
}

.estado-pasos {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 5px 0 2px;
}

.estado-pasos-track {
  position: absolute;
  top: 24px;
  right: 12.5%;
  left: 12.5%;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: #e4eaf0;
}

.estado-pasos-track-fill {
  display: block;
  width: var(--estado-progreso-ancho);
  height: 100%;
  border-radius: inherit;
  background: var(--estado-progreso-color);
  transition: width 0.35s ease;
}

.estado-pasos-cerrados .estado-pasos-track-fill {
  background: #9aa6b2;
}

.estado-paso {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0 2px 6px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: #8997a7;
  font: inherit;
  text-align: center;
  cursor: default;
  transition: color 0.18s ease, transform 0.18s ease;
}

.estado-paso:not(:disabled) {
  cursor: pointer;
}

.estado-paso:not(:disabled):hover {
  transform: translateY(-2px);
  color: var(--estado-cuadrito-texto);
}

.estado-paso:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--estado-cuadrito-color) 35%, #ffffff);
  outline-offset: 2px;
}

.estado-paso-indicador {
  position: relative;
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 2px solid #d8e0e8;
  border-radius: 50%;
  background: #ffffff;
  color: #8695a5;
  font-size: 1rem;
  box-shadow: 0 0 0 5px #ffffff;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.estado-paso-indicador ion-icon {
  font-size: 1.1rem;
}

.estado-paso.actual .estado-paso-indicador::before,
.estado-paso.actual .estado-paso-indicador::after {
  position: absolute;
  inset: -2px;
  border: 2px solid var(--estado-cuadrito-color);
  border-radius: 50%;
  content: '';
  pointer-events: none;
  animation: estado-paso-onda 2.2s ease-out infinite;
}

.estado-paso.actual .estado-paso-indicador::after {
  animation-delay: 1.1s;
}

@keyframes estado-paso-onda {
  0% {
    transform: scale(1);
    opacity: 0.55;
  }
  100% {
    transform: scale(1.8);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .estado-paso.actual .estado-paso-indicador::before,
  .estado-paso.actual .estado-paso-indicador::after {
    display: none;
  }
}

.estado-paso.completado {
  color: var(--estado-paso-color);
}

.estado-paso.completado .estado-paso-indicador {
  border-color: color-mix(in srgb, var(--estado-paso-color) 60%, #ffffff);
  background: color-mix(in srgb, var(--estado-paso-color) 12%, #ffffff);
  color: var(--estado-paso-color);
  font-weight: 900;
}

.estado-paso.actual {
  color: var(--estado-cuadrito-texto);
}

.estado-paso.actual .estado-paso-indicador {
  border-color: var(--estado-cuadrito-color);
  background: var(--estado-cuadrito-color);
  color: #ffffff;
  box-shadow: 0 0 0 5px #ffffff, 0 4px 12px color-mix(in srgb, var(--estado-cuadrito-color) 30%, transparent);
}

.estado-paso-titulo {
  max-width: 100%;
  color: #344b63;
  font-size: 0.74rem;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.estado-paso-nota {
  font-size: 0.64rem;
  font-weight: 600;
  line-height: 1;
}

.estado-paso.actual .estado-paso-nota {
  color: var(--estado-cuadrito-texto);
}

.estado-paso.completado .estado-paso-nota {
  color: #64748b;
}

.cancelar-orden-boton {
  min-height: 42px;
  border: 1px solid rgba(220, 38, 38, 0.25);
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.07);
  color: #b91c1c;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-weight: 800;
  cursor: pointer;
}

.cancelar-orden-boton:hover {
  background: rgba(220, 38, 38, 0.14);
}

.restaurar-orden-boton {
  min-height: 44px;
  width: 100%;
  border: 1px solid rgba(22, 163, 74, 0.28);
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(22, 163, 74, 0.12), rgba(18, 58, 102, 0.08));
  color: #147044;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.restaurar-orden-boton ion-icon {
  font-size: 1.15rem;
}

.restaurar-orden-boton:hover {
  border-color: rgba(22, 163, 74, 0.5);
  background: linear-gradient(135deg, rgba(22, 163, 74, 0.2), rgba(18, 58, 102, 0.12));
  box-shadow: 0 5px 12px rgba(22, 163, 74, 0.14);
  transform: translateY(-1px);
}

.restaurar-orden-boton:active {
  transform: translateY(0);
}

.modal-restaurar-contenido {
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 22px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 20px 50px rgba(10, 31, 56, 0.18);
  text-align: center;
}

.modal-restaurar-icono {
  width: 54px;
  height: 54px;
  margin: 0 auto 12px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
  font-size: 1.55rem;
}

.modal-restaurar-contenido .modal-confirmacion-titulo {
  margin-bottom: 8px;
  font-size: 1.2rem;
}

.modal-restaurar-contenido .modal-confirmacion-subtitulo {
  margin-bottom: 20px;
}

.restaurar-resumen {
  display: grid;
  gap: 10px;
  margin-bottom: 22px;
  text-align: left;
}

.restaurar-resumen-item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid;
}

.restaurar-resumen-item ion-icon {
  margin-top: 2px;
  font-size: 1.2rem;
  flex-shrink: 0;
}

.restaurar-resumen-item div {
  display: grid;
  gap: 3px;
}

.restaurar-resumen-item strong {
  font-size: 0.88rem;
}

.restaurar-resumen-item span {
  font-size: 0.78rem;
  line-height: 1.35;
}

.restaurar-resumen-eliminar {
  border-color: rgba(220, 38, 38, 0.2);
  background: rgba(254, 226, 226, 0.55);
  color: #991b1b;
}

.restaurar-resumen-conservar {
  border-color: rgba(22, 163, 74, 0.2);
  background: rgba(220, 252, 231, 0.55);
  color: #166534;
}

@media (max-width: 480px) {
  .estado-pasos {
    gap: 0;
  }

  .estado-paso-indicador {
    width: 36px;
    height: 36px;
  }

  .estado-paso-titulo {
    font-size: 0.66rem;
  }

  .estado-paso-nota {
    font-size: 0.58rem;
  }
}

.mini {
  width: auto;
  flex: 1 1 220px;
}

.detalle-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.mini-card {
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 14px;
  padding: 12px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mini-card strong {
  color: #0a1f38;
}

.mini-card span {
  color: #6f8399;
  font-size: 0.86rem;
}

.fecha-orden-input {
  width: 100%;
  min-height: 40px;
  box-sizing: border-box;
  border: 1px solid #cbdde9;
  border-radius: 10px;
  padding: 8px 10px;
  background: #f8fbfd;
  color: #0a1f38;
  color-scheme: light;
  font: inherit;
  font-weight: 700;
  outline: none;
}

.selector-fecha-orden {
  position: relative;
}

.fecha-orden-visual {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
}

.fecha-orden-picker {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  cursor: pointer;
  opacity: 0;
}

.fecha-orden-picker:disabled {
  cursor: not-allowed;
}

.selector-fecha-orden:focus-within .fecha-orden-visual {
  border-color: #168b83;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(22, 139, 131, 0.13);
}

.fecha-orden-input:focus {
  border-color: #168b83;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(22, 139, 131, 0.13);
}

.guardar-fechas-orden {
  width: 100%;
  border: 1px solid rgba(22, 139, 131, 0.2);
  border-radius: 11px;
  padding: 10px 14px;
  background: #e8f7f4;
  color: #126e68;
  font-weight: 800;
  cursor: pointer;
}

.guardar-fechas-orden:hover:not(:disabled) {
  background: #d8f0eb;
}

.guardar-fechas-orden:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.link {
  border: none;
  background: none;
  color: #66c2b8;
  font-weight: 800;
  cursor: pointer;
  padding: 0;
  text-align: left;
}

.link:disabled {
  opacity: 0.6;
  cursor: wait;
}

.seccion-titulo {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px 12px;
  margin-bottom: 11px;
}

.modal-detalle .seccion-titulo > strong {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 auto;
  min-height: 25px;
  padding: 0 0 6px;
  color: #193c5c;
  font-size: 0.77rem;
  font-weight: 850;
  line-height: 1.25;
}

.modal-detalle .seccion-titulo > strong::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 2px;
  border-radius: 99px;
  background: #66c2b8;
}

.modal-detalle .seccion-titulo .link,
.modal-detalle .seccion-titulo .btn-subir-foto-link {
  flex: 0 0 auto;
  align-self: center;
  font-size: 0.76rem;
}

@media (max-width: 560px) {
  .modal-detalle .seccion-titulo {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .modal-detalle .seccion-titulo-acciones {
    width: 100%;
    justify-content: space-between;
  }
}

.fotos-grid {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.foto-item,
.foto-vacia {
  width: 94px;
  height: 94px;
  border-radius: 12px;
  border: 1px dashed rgba(10, 31, 56, 0.12);
  background: #fbfdfe;
  display: grid;
  place-items: center;
  color: #9fb4c9;
  overflow: hidden;
}

.foto-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.notas {
  background: rgba(240, 196, 25, 0.08);
  border-color: rgba(240, 196, 25, 0.28);
}

.nota-input {
  width: 100%;
  min-height: 80px;
  border: 1px solid rgba(10, 31, 56, 0.12);
  border-radius: 12px;
  padding: 12px;
  resize: vertical;
  font-family: inherit;
  color: #0a1f38;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.nota-input:focus {
  border-color: #66c2b8;
  box-shadow: 0 0 0 3px rgba(102, 194, 184, 0.16);
}

.nota-estado {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 700;
}

.nota-estado-exito {
  color: #15803d;
}

.nota-estado-error {
  color: #b91c1c;
}

.mini-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(10, 31, 56, 0.06);
  color: #6f8399;
  font-size: 0.74rem;
  font-weight: 700;
}

.prendas-editable {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 12px;
  background: rgba(102, 194, 184, 0.06);
}

.prendas-editable-ayuda {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex: 0 0 100%;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid rgba(49, 95, 141, 0.14);
  border-radius: 9px;
  background: #f2f6fa;
  color: #526b83;
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 1.4;
}

.prendas-editable-ayuda-icono {
  display: grid;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  place-items: center;
  border-radius: 50%;
  background: #dce9f5;
  color: #315f8d;
  font-size: 0.66rem;
  font-weight: 900;
}

.prendas-editable-label {
  font-weight: 700;
  color: #0a1f38;
  font-size: 0.86rem;
}

.prendas-editable-control {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.prendas-editable-input {
  width: 80px;
  padding: 7px 10px;
  border: 1px solid rgba(10, 31, 56, 0.14);
  border-radius: 8px;
  color: #0a1f38;
  font-weight: 800;
  text-align: center;
}

.prendas-editable-input:disabled {
  opacity: 0.6;
  background: #f1f5f7;
}

.prendas-editable-cero {
  border: 1px solid #c6d7e8;
  border-radius: 8px;
  padding: 7px 10px;
  background: #edf3f9;
  color: #123a66;
  font-weight: 800;
  font-size: 0.78rem;
  cursor: pointer;
  white-space: nowrap;
}

.prendas-editable-cero:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.prendas-editable-guardar {
  border: none;
  border-radius: 8px;
  padding: 7px 12px;
  background: #66c2b8;
  color: #ffffff;
  font-weight: 800;
  font-size: 0.8rem;
  cursor: pointer;
  white-space: nowrap;
}

.prendas-editable-guardar:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.servicios-lista {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cargos-extra-lista {
  max-height: 330px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.servicio-linea {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 12px;
  padding: 10px 12px;
}

.linea-derecha {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.btn-quitar-mini {
  border: none;
  background: rgba(220, 38, 38, 0.08);
  color: #dc2626;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-quitar-mini:hover {
  background: rgba(220, 38, 38, 0.16);
}

.foto-item {
  position: relative;
}

.btn-quitar-foto {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(10, 31, 56, 0.65);
  color: #ffffff;
  font-size: 12px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  padding: 0;
}

.servicio-linea strong {
  color: #0a1f38;
}

.servicio-linea span {
  display: block;
  color: #6f8399;
  font-size: 0.84rem;
}

.anticipo-huerfano {
  border-color: rgba(239, 68, 68, 0.3) !important;
  background-color: rgba(239, 68, 68, 0.08) !important;
}

.anticipo-error-badge {
  display: block;
  color: #dc2626;
  font-size: 0.8rem;
  font-weight: 600;
  margin-top: 4px;
}

.extra {
  margin-top: 10px;
}

.total-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(102, 194, 184, 0.35);
  background: #ffffff;
}

.total-box-principal {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.total-box-principal span {
  font-weight: 700;
  color: #0a1f38;
}

.total-box-principal strong {
  font-size: 1.35rem;
  color: #2c7f78;
}

.total-box-pendiente {
  background: #fdf1e2;
  border-color: #f2b566;
}

.total-box-pendiente .total-box-principal span,
.total-box-pendiente .total-box-principal strong {
  color: #b9610a;
}

.total-box-pagado {
  background: #e7f8ed;
  border-color: #7fd49c;
}

.total-box-pagado .total-box-principal span,
.total-box-pagado .total-box-principal strong {
  color: #15803d;
}

.total-box-detalle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px dashed rgba(10, 31, 56, 0.14);
}

.total-box-detalle span {
  font-size: 0.82rem;
  color: #6f8399;
  font-weight: 700;
}

.total-box-detalle strong {
  font-size: 0.92rem;
  color: #0a1f38;
}

.total-box-total strong {
  color: #123a66;
}

.total-box-mora span,
.total-box-mora strong {
  color: #b45309;
}

.saldo-pendiente-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.08);
  margin-top: 8px;
}

.saldo-pendiente-box span {
  font-weight: 700;
  color: #0a1f38;
}

.saldo-pendiente-box strong {
  font-size: 1.2rem;
  color: #dc2626;
}

.btn-outline,
.btn-verde,
.btn-principal {
  width: 100%;
  border: none;
  border-radius: 14px;
  padding: 13px 16px;
  font-weight: 800;
  cursor: pointer;
}

.btn-outline {
  background: #ffffff;
  color: #66c2b8;
  border: 1px solid #66c2b8;
}

.btn-verde {
  background: #16a34a;
  color: #ffffff;
}

.btn-principal {
  background: #66c2b8;
  color: #ffffff;
}

.movimientos-lista {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 4px 0 4px 30px;
}

.movimientos-filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 0 8px;
}

.movimientos-filtro {
  min-height: 32px;
  padding: 6px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  background: #ffffff;
  color: #334155;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.movimientos-filtro.activo {
  border-color: #15803d;
  background: #dcfce7;
  color: #166534;
}

.movimientos-filtro:focus-visible {
  outline: 2px solid #15803d;
  outline-offset: 2px;
}

.movimientos-lista::before {
  content: '';
  position: absolute;
  left: 12px;
  top: 10px;
  bottom: 10px;
  width: 3px;
  border-radius: 999px;
  background: linear-gradient(180deg, #66c2b8, #66c2b8 45%, rgba(102, 194, 184, 0.18));
}

.movimiento {
  position: relative;
  display: flex;
  gap: 0;
  align-items: flex-start;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--estado-mov-bg, transparent);
}

.movimiento-intervencion {
  border: 1px solid rgba(220, 38, 38, 0.2);
  background: rgba(220, 38, 38, 0.1);
}

.movimiento-estado {
  --bullet-color: var(--estado-mov-color);
}

.movimiento-estado .movimiento-bullet {
  --bullet-color: var(--estado-mov-color);
  background: var(--bullet-color);
}

.movimiento-estado .movimiento-texto-estado {
  color: var(--estado-mov-text);
}

.movimiento:not(:last-child)::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -10px;
  left: 0;
  height: 1px;
  background: #c5cbd2;
}

.movimiento-bullet {
  position: absolute;
  left: -24px;
  top: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  --bullet-color: #66c2b8;
  background: var(--bullet-color);
  color: #66c2b8;
  font-size: 0;
  z-index: 1;
  box-shadow: 0 0 0 3px #ffffff;
}

.movimiento-verde .movimiento-bullet,
.movimiento-verde .movimiento-texto-verde {
  color: #16a34a;
}

.movimiento-rojo .movimiento-bullet,
.movimiento-rojo .movimiento-texto-rojo {
  color: #dc2626;
}

.movimiento-naranja .movimiento-bullet,
.movimiento-naranja .movimiento-texto-naranja {
  color: #ea580c;
}

.movimiento-mora .movimiento-bullet,
.movimiento-mora .movimiento-texto-mora {
  color: #b45309;
}

.movimiento-mora .movimiento-bullet {
  --bullet-color: #d97706;
}

.movimiento-verde .movimiento-bullet {
  --bullet-color: #16a34a;
}

.movimiento-rojo .movimiento-bullet {
  --bullet-color: #dc2626;
}

.movimiento-naranja .movimiento-bullet {
  --bullet-color: #f97316;
}

.movimiento:not(:first-child) .movimiento-bullet {
  background: color-mix(in srgb, var(--bullet-color) 40%, #ffffff 60%);
}

/* El movimiento más reciente (primero en el arreglo) queda como punto activo */
.movimiento:first-child .movimiento-bullet {
  width: 16px;
  height: 16px;
  left: -25px;
  top: 1px;
}

.movimiento:first-child .movimiento-bullet::before,
.movimiento:first-child .movimiento-bullet::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: currentColor;
  z-index: -1;
  animation: movimiento-onda 2.4s ease-out infinite;
}

.movimiento:first-child .movimiento-bullet::after {
  animation-delay: 1.2s;
}

@keyframes movimiento-onda {
  0% {
    transform: scale(1);
    opacity: 0.55;
  }
  100% {
    transform: scale(2.8);
    opacity: 0;
  }
}

.movimiento strong {
  display: block;
  color: #0a1f38;
  font-size: 0.9rem;
}

.movimiento span {
  color: #7b8fa5;
  font-size: 0.8rem;
}

.modal-confirmacion {
  --width: min(520px, calc(100vw - 24px));
  --height: auto;
  --max-height: calc(100vh - 32px);
  --border-radius: 22px;
}

.modal-confirmacion-contenido {
  background: #ffffff;
  width: 100%;
  box-sizing: border-box;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.modal-confirmacion-header {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.modal-confirmacion-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: rgba(240, 196, 25, 0.18);
  color: #a5791f;
  display: grid;
  place-items: center;
  font-weight: 900;
  flex-shrink: 0;
}

.modal-confirmacion-titulo {
  margin: 0;
  font-size: 1rem;
  font-weight: 900;
  color: #0a1f38;
}

.modal-confirmacion-subtitulo {
  margin: 4px 0 0;
  color: #5c7289;
  line-height: 1.45;
}

.tareas-pendientes-confirmacion {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 260px;
  overflow-y: auto;
}

.tarea-pendiente-confirmacion {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border: 1px solid #d8e7ec;
  border-radius: 12px;
  background: #f7fbfc;
  color: #173c55;
}

.tarea-pendiente-confirmacion span {
  color: #5c7289;
  font-size: 0.82rem;
}

.tareas-pendientes-confirmacion .modal-label {
  margin-top: 4px;
}

.modal-confirmacion-botones {
  display: flex;
  gap: 10px;
}

.mora-eliminar-botones {
  flex-direction: column;
}

.modal-confirmacion-botones button {
  flex: 1;
}

.asignacion-tareas-header {
  position: relative;
  padding-right: 40px;
}

.asignacion-tareas-cerrar {
  position: absolute;
  top: -4px;
  right: -4px;
  display: grid;
  width: 36px;
  height: 36px;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: #f1f5f9;
  color: #475569;
  font-size: 1.3rem;
}

.asignacion-tareas-cerrar:disabled {
  opacity: 0.5;
}

.asignacion-tareas-guardadas {
  margin: 8px 0 0;
  color: #15803d;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.4;
}

.asignacion-tareas-acciones {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.asignacion-tareas-acciones button {
  min-width: 0;
  padding-inline: 8px;
}

.orden-tareas-bloque {
  scroll-margin: 1rem;
}

.orden-tareas-cerradas {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f1f5f9;
  color: #526274;
  font-size: 0.88rem;
}

.orden-tareas-cargando {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
}

.orden-tarea-linea {
  align-items: center;
  gap: 12px;
}

.orden-tarea-linea > div:first-child {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.orden-tarea-linea > div:first-child span {
  color: #64748b;
  font-size: 0.8rem;
}

.orden-tarea-acciones {
  gap: 10px;
}

.orden-tarea-edicion {
  display: grid;
  width: 100%;
  gap: 8px;
}

.orden-tarea-edicion-acciones {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 4px;
}

.orden-tarea-edicion-acciones button {
  min-width: 112px;
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-weight: 700;
  cursor: pointer;
}

.orden-tarea-edicion-cancelar {
  background: #ffffff;
  color: #475569;
}

.orden-tarea-edicion-guardar {
  border-color: #123a66 !important;
  background: #123a66;
  color: #ffffff;
}

.orden-tarea-edicion-acciones button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.asignacion-tareas-acciones button ion-spinner {
  width: 18px;
  height: 18px;
  margin-right: 7px;
  vertical-align: middle;
}

.modal-asignar-tareas .modal-confirmacion-contenido {
  max-height: calc(100vh - 32px);
  overflow-y: auto;
}

.asignacion-tareas-lista {
  display: grid;
  gap: 12px;
  max-height: 38vh;
  overflow-y: auto;
  padding: 2px;
}

.asignacion-tareas-contenido {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.asignacion-tarea-agregar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border: 1px dashed #238e87;
  border-radius: 10px;
  background: #effcf9;
  color: #176f69;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.asignacion-tarea-agregar span {
  display: grid;
  width: 23px;
  height: 23px;
  place-items: center;
  border-radius: 50%;
  background: #d7f4ed;
  font-size: 1.15rem;
  line-height: 1;
}

.asignacion-tarea-agregar:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.asignacion-tarea-fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: end;
  padding: 12px;
  border: 1px solid #dbe4ed;
  border-radius: 12px;
  background: #f8fafc;
}

.asignacion-tarea-campos {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.asignacion-tarea-campos {
  grid-column: 1 / -1;
  display: grid;
  gap: 7px;
  min-width: 0;
}

.asignacion-tarea-campos label {
  display: grid;
  gap: 5px;
  color: #334155;
  font-size: 0.82rem;
  font-weight: 700;
}

.asignacion-tarea-campos select,
.asignacion-tarea-campos input {
  width: 100%;
  min-width: 0;
  min-height: 40px;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font: inherit;
}

.modal-asignar-tareas .asignacion-tarea-campos input {
  background-color: #ffffff !important;
  color: #0f172a !important;
  color-scheme: light;
}

.asignacion-tarea-quitar {
  min-height: 40px;
  padding: 8px 10px;
  border: 1px solid #fecaca;
  border-radius: 8px;
  background: #fff1f2;
  color: #b91c1c;
  font-weight: 700;
}

.asignacion-tareas-estado,
.asignacion-tareas-aviso {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: #475569;
  line-height: 1.45;
}

.asignacion-tareas-error {
  margin: 0;
  color: #b91c1c;
  font-size: 0.88rem;
  font-weight: 700;
  line-height: 1.4;
}

.extra-notificacion {
  display: grid;
  gap: 12px;
  margin-top: 10px;
  padding: 14px;
  border: 1px solid #bfdbfe;
  border-radius: 14px;
  background: linear-gradient(135deg, #eff6ff, #f8fbff);
}
.extra-notificacion > p { margin: 0; }
.extra-guardado { color: #166534; font-weight: 700; }
.extra-notificacion-titulo { color: #1e3a8a; font-weight: 700; }
.extra-contacto-ayuda { color: #64748b; font-size: .82rem; line-height: 1.4; }
.extra-notificacion > .btn-principal,
.extra-notificacion > .btn-outline { min-height: 42px; }

.motivo-intervencion-modal-texto {
  margin: 0;
  padding: 11px 12px;
  border-radius: 8px;
  background: #fff1f2;
  color: #b91c1c;
  font-size: 0.9rem;
  font-weight: 700;
  line-height: 1.4;
}

@media (max-width: 1200px) {
  .modal-body {
    grid-template-columns: 1fr;
  }

  .detalle-grid {
    grid-template-columns: 1fr;
  }

  .modal-ordenes {
    --width: min(100vw - 16px, 1120px);
  }
}

@media (max-width: 900px) {
  .ordenes-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .ordenes-page > ion-modal {
    grid-column: auto;
    grid-row: auto;
  }

  .ordenes-resumen,
  .controles-superiores,
  .paginacion-ordenes,
  .contenido-principal {
    grid-column: auto;
    grid-row: auto;
  }

  .paginacion-ordenes {
    justify-content: center;
    width: 100%;
  }

  .controles-superiores {
    position: static;
    width: 100%;
    margin-top: 0;
  }

  .ordenes-filtros-panel {
    width: 100%;
  }

  .card-top-identidad {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 12px;
    padding-block: 12px;
  }

  .card-top {
    min-height: 48px;
  }

  .card-top-identidad .estado-chip {
    align-self: center;
    flex: 0 0 auto;
    width: max-content;
    max-width: 100%;
    padding: 5px 8px;
    border-radius: 999px;
    font-size: 0.62rem;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .cards-grid {
    grid-template-columns: 1fr;
  }

  .motivo-intervencion-header {
    max-width: 180px;
    margin: 0;
    font-size: 0.72rem;
  }

  .modal-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
  }

  .modal-header-acciones {
    grid-column: 1 / -1;
    justify-content: flex-end;
    width: 100%;
    padding-top: 2px;
  }

  .modal-ordenes {
    --width: 100vw;
    --height: 100vh;
    --border-radius: 0;
  }

  .modal-detalle {
    padding: 26px 14px 14px;
  }
}

@media (max-width: 480px) {
  .asignacion-tarea-fila {
    grid-template-columns: minmax(0, 1fr);
  }

  .asignacion-tareas-acciones {
    grid-template-columns: minmax(0, 1fr);
  }

  .asignacion-tarea-quitar {
    width: 100%;
  }

  .cards-grid {
    grid-template-columns: 1fr;
  }

  .card-top-intervencion {
    gap: 2px;
    padding-inline: 4px;
    font-size: 0.56rem;
    overflow-wrap: anywhere;
  }

  .card-top-intervencion ion-icon {
    font-size: 0.75rem;
  }

  .motivo-intervencion-header {
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
    max-width: none;
    padding: 0;
    border-radius: 50%;
    gap: 0;
  }

  .motivo-intervencion-header span {
    display: none;
  }
}

@media (min-width: 901px) {
  .motivo-intervencion-header ion-icon {
    font-size: 1.05rem;
  }
}

@media (min-width: 481px) and (max-width: 600px) {
  .motivo-intervencion-header {
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
    max-width: none;
    padding: 0;
    border-radius: 50%;
    gap: 0;
  }

  .motivo-intervencion-header span {
    display: none;
  }

  .motivo-intervencion-header ion-icon {
    font-size: 1.05rem;
  }
}

.modal-label {
  font-size: 0.78rem;
  font-weight: 800;
  color: #4a627e;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  display: block;
  margin-top: 10px;
  margin-bottom: 6px;
}

.toggle-check {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-top: 14px;
  padding: 11px 13px;
  border: 1px solid #d8e7ec;
  border-radius: 12px;
  background: #f7fbfc;
  color: #28566d;
  font-size: 0.88rem;
  font-weight: 750;
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
}

.toggle-check:hover {
  border-color: #91cfc9;
  background: #f1fbfa;
}

.toggle-check:has(input:focus-visible) {
  border-color: #2c9b96;
  box-shadow: 0 0 0 3px rgba(44, 155, 150, 0.14);
}

.toggle-check input {
  appearance: none;
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  margin: 0;
  border: 1.5px solid #9dbac3;
  border-radius: 6px;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
}

.toggle-check input:checked {
  border-color: #238e87;
  background: #238e87;
  box-shadow: inset 0 0 0 4px #ffffff;
}

.toggle-check input:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(44, 155, 150, 0.18);
}

.modal-input-select,
.modal-input-fecha {
  width: 100%;
  min-height: 44px;
  padding: 10px 13px;
  border: 1px solid #cfe0e5;
  border-radius: 12px;
  background: #ffffff;
  color: #173c55;
  font: inherit;
  font-size: 0.92rem;
  outline: none;
  transition: border-color 160ms ease, box-shadow 160ms ease, background 160ms ease;
}

.modal-input-select {
  cursor: pointer;
}

.modal-input-select:hover,
.modal-input-fecha:hover {
  border-color: #91cfc9;
  background: #fbfefe;
}

.modal-input-select:focus,
.modal-input-fecha:focus {
  border-color: #2c9b96;
  box-shadow: 0 0 0 3px rgba(44, 155, 150, 0.14);
}

.modal-input-select option {
  color: #173c55;
  background: #ffffff;
}

.modal-input-texto {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(10, 31, 56, 0.14);
  font-size: 0.9rem;
  color: #0a1f38;
  outline: none;
}

.modal-input-monto {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1.5px solid #a9d8ee;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 1rem;
  font-weight: 700;
  color: #0a1f38;
}

.modal-input-monto input {
  border: none;
  outline: none;
  flex: 1;
  font-size: 1rem;
  font-weight: 700;
}

.descuento-tipo-selector {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}

.descuento-tipo-btn {
  flex: 1;
  padding: 10px 14px;
  border: 1.5px solid #a9d8ee;
  border-radius: 12px;
  background: #fbfdfe;
  color: #0a1f38;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.descuento-tipo-btn:hover {
  background: #f0f8ff;
}

.descuento-tipo-btn.active {
  background: #0a1f38;
  color: #ffffff;
  border-color: #0a1f38;
}

.descuento-preview {
  margin-top: 16px;
  padding: 12px 14px;
  background: linear-gradient(135deg, #f0f8ff, #e6f3ff);
  border: 1px solid #a9d8ee;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.descuento-preview p {
  margin: 0;
  font-size: 0.9rem;
  color: #0a1f38;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.descuento-preview strong {
  font-weight: 700;
}

.hint-texto-vacio {
  margin: 0;
  color: #9fb4c9;
  font-size: 0.86rem;
}
.seccion-titulo-acciones {
  display: flex;
  align-items: center;
  gap: 14px;
}

.mora-control .seccion-titulo {
  align-items: center;
}

.mora-control .seccion-titulo-acciones {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 7px;
}

.mora-recordatorio-whatsapp {
  position: relative;
  display: inline-grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #bbf7d0;
  border-radius: 50%;
  background: #f0fdf4;
  color: #16a34a;
  cursor: pointer;
}

.mora-recordatorio-whatsapp ion-icon { font-size: 20px; }
.mora-recordatorio-whatsapp span {
  position: absolute;
  top: -5px;
  right: -4px;
  display: grid;
  width: 15px;
  height: 15px;
  place-items: center;
  border: 1px solid #fff;
  border-radius: 50%;
  background: #dc2626;
  color: #fff;
  font-size: 10px;
  font-weight: 900;
  line-height: 1;
}
.mora-recordatorio-whatsapp:hover:not(:disabled) { background: #dcfce7; }
.mora-recordatorio-whatsapp:disabled { opacity: .5; cursor: not-allowed; }

.mora-accion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 6px 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  font: inherit;
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.mora-accion:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 3px 9px rgba(10, 31, 56, 0.12);
}

.mora-accion:focus-visible {
  outline: 3px solid rgba(59, 130, 246, 0.32);
  outline-offset: 2px;
}

.mora-accion:disabled {
  opacity: 0.55;
  cursor: wait;
}

.mora-accion-detener {
  color: #475569;
  background: #f1f5f9;
  border-color: #cbd5e1;
}

.mora-accion-reanudar {
  color: #047857;
  background: #ecfdf5;
  border-color: #a7f3d0;
}

.mora-accion-aplicar {
  color: #a16207;
  background: #fffbeb;
  border-color: #fde68a;
}

.mora-accion-aplicar-antigua {
  color: #1d4ed8;
  background: #eff6ff;
  border-color: #bfdbfe;
}

.mora-accion-eliminar {
  color: #b91c1c;
  background: #fef2f2;
  border-color: #fecaca;
}

.mora-estado {
  width: fit-content;
  margin-top: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.69rem;
  font-weight: 650;
  line-height: 1.3;
}

.mora-recalculando {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  color: #0a1f38;
  font-size: 0.78rem;
  font-weight: 650;
}

.mora-recalculando ion-spinner {
  width: 16px;
  height: 16px;
  --color: #0a1f38;
}

.mora-reintentar {
  align-self: flex-start;
  margin-top: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #b45309;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  text-decoration: underline;
  cursor: pointer;
}

.mora-estado-detenida {
  color: #475569;
  background: #f1f5f9;
}

.mora-estado-inactiva {
  color: #a16207;
  background: #fffbeb;
}

.mora-estado-activa {
  color: #047857;
  background: #ecfdf5;
}

@media (max-width: 560px) {
  .mora-control .seccion-titulo-acciones {
    justify-content: flex-start;
  }

  .mora-accion {
    min-height: 30px;
    padding: 6px 9px;
    font-size: 0.71rem;
  }
}

.lista-productos-modal {
  max-height: 280px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.producto-modal-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 12px;
  padding: 10px 12px;
  background: #fbfdfe;
  cursor: pointer;
  text-align: left;
}

.producto-modal-item:hover {
  border-color: #66c2b8;
  background: rgba(102, 194, 184, 0.06);
}

.producto-modal-item strong {
  display: block;
  color: #0a1f38;
  font-size: 0.9rem;
}

.producto-modal-item span {
  color: #6f8399;
  font-size: 0.78rem;
}

.producto-modal-item ion-icon {
  font-size: 20px;
  color: #66c2b8;
  flex-shrink: 0;
}

.producto-cantidad-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.producto-cantidad-control > span {
  min-width: 22px;
  color: #123a66;
  font-weight: 900;
  text-align: center;
}

.cantidad-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid rgba(102, 194, 184, 0.4);
  border-radius: 8px;
  background: #ffffff;
  color: #2c7f78;
  font-size: 1.05rem;
  font-weight: 900;
  cursor: pointer;
}

.cantidad-btn:hover:not(:disabled) {
  background: #e8f7f4;
}

.cantidad-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-principal.peligro {
  background: #dc2626;
}
.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.loading-content {
  background: white;
  padding: 30px 40px;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
}

.loading-content ion-spinner {
  --color: #123a66;
  width: 40px;
  height: 40px;
}

.loading-content p {
  margin: 0;
  color: #0a1f38;
  font-weight: 600;
  font-size: 1rem;
}
</style>
