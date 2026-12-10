<template>
  <AppShell>
    <TareasCompletadasAviso
      v-if="route.path === '/tabs/principal'"
      :active="true"
      :pending-count="tareasPendientes.length"
      :completed-count="tareasCompletadas.length"
    />
    <div class="home-page">
    <section
      v-if="usaVistaBienvenidaLateral"
      class="principal-sidebar-welcome"
      :style="{ '--welcome-accent': apariencia.appShellHeaderColor }"
      aria-label="Bienvenida"
    >
      <div class="principal-sidebar-welcome-glow" aria-hidden="true"></div>
      <div class="principal-sidebar-welcome-card">
        <div class="principal-sidebar-welcome-logo">
          <img :src="logoActual" alt="Logo de Lavandería Salinas" />
        </div>
        <div class="principal-sidebar-welcome-copy">
          <p class="principal-sidebar-welcome-date">{{ fechaCorta }}</p>
          <time class="principal-sidebar-welcome-time">{{ horaActual }}</time>
          <div class="principal-sidebar-welcome-divider"></div>
          <p class="principal-sidebar-welcome-greeting">{{ saludoHora }},</p>
          <h1>{{ nombreUsuario }}</h1>
          <span>Bienvenido a Lavandería Salinas</span>
        </div>
      </div>
    </section>
    <template v-else>
    <div class="home-banner-mobile">
      <div class="home-banner-mobile-top">
        <div class="home-banner-mobile-logo">
          <img :src="logoActual" alt="Lavandería Salinas" />
        </div>
        <div class="home-banner-mobile-actions">
          <div class="home-banner-mobile-notificaciones-container">
            <button
              class="home-banner-mobile-notificaciones"
              type="button"
              title="Notificaciones"
              aria-label="Notificaciones"
              @click="abrirMenuNotificaciones"
            >
              <ion-icon :icon="notificationsOutline" />
              <span v-if="totalNotificacionesNoLeidas > 0" class="notificaciones-badge">
                {{ totalNotificacionesNoLeidas }}
              </span>
            </button>
            <div v-if="mostrarMenuNotificaciones" class="notificacion-menu">
              <button class="notificacion-menu-item" @click="abrirModalNotificaciones">
                <ion-icon :icon="notificationsOutline" />
                <span>{{ esModoDesarrollador ? 'Historial de avisos' : 'Notificaciones' }}</span>
                <div v-if="totalNotificacionesNoLeidas > 0" class="notificacion-menu-burbuja">
                  {{ totalNotificacionesNoLeidas }}
                </div>
              </button>
              <button class="notificacion-menu-item" @click="mostrarMenuNotificaciones = false; irA('/tabs/guia')">
                <ion-icon :icon="bookOutline" />
                <span>Guía</span>
              </button>
              <button v-if="!esModoDesarrollador" class="notificacion-menu-item" @click="mostrarModalReportarProblema = true; mostrarMenuNotificaciones = false">
                <ion-icon :icon="documentTextOutline" />
                <span>Reportar problema</span>
              </button>
              <button v-if="esModoDesarrollador" class="notificacion-menu-item" @click="mostrarModalListaProblemas = true; mostrarMenuNotificaciones = false">
                <ion-icon :icon="listOutline" />
                <span>Lista de problemas</span>
                <div v-if="problemasPendientes.length > 0" class="notificacion-menu-burbuja">
                  {{ problemasPendientes.length }}
                </div>
              </button>
              <button v-if="esModoDesarrollador" class="notificacion-menu-item" @click="abrirHistorialAvisos">
                <ion-icon :icon="listOutline" />
                <span>Mis avisos enviados</span>
              </button>
              <button v-if="esAdministrador && !esModoDesarrollador" class="notificacion-menu-item" @click="abrirHistorialAvisos">
                <ion-icon :icon="listOutline" />
                <span>Mis avisos enviados</span>
              </button>
              <button v-if="esAdministrador || esModoDesarrollador" class="notificacion-menu-item" @click="abrirModalAviso">
                <ion-icon :icon="megaphoneOutline" />
                <span>Enviar aviso</span>
              </button>
              <button v-if="esModoDesarrollador" class="notificacion-menu-item notificacion-menu-item-peligro" @click="limpiarNotificacionesDesdeMenu">
                <ion-icon :icon="trashOutline" />
                <span>Limpiar notificaciones</span>
              </button>
              <button v-else class="notificacion-menu-item" @click="mostrarModalListaProblemas = true; mostrarMenuNotificaciones = false">
                <ion-icon :icon="listOutline" />
                <span>Mis reportes</span>
              </button>
            </div>
          </div>
          <button
            class="home-banner-mobile-user"
            type="button"
            title="Editar mi perfil"
            aria-label="Editar mi perfil"
            @click="abrirModalPerfil"
          >
            <img v-if="esDesarrollador" :src="imagenDesarrollador" :alt="`Foto de ${nombreUsuario}`" />
            <img v-else-if="imagenPerfil" :src="imagenPerfil" :alt="`Foto de ${nombreUsuario}`" />
            <ion-icon v-else :icon="personCircleOutline" />
          </button>
        </div>
      </div>
      <div class="home-banner-mobile-saludo">
        <p class="saludo-texto">{{ saludoHora }}</p>
        <p class="saludo-nombre">{{ nombreUsuario }}</p>
      </div>
      <div class="home-banner-mobile-reloj">
        <span class="reloj-hora">{{ horaActual }}</span>
        <span class="reloj-fecha">{{ fechaCorta }}</span>
      </div>

      <button
        class="home-banner-mobile-recargar"
        type="button"
        title="Recargar la app"
        aria-label="Recargar la app"
        :disabled="recargandoApp"
        @click="recargarApp"
      >
        <ion-icon :icon="refreshOutline" :class="{ girando: recargandoApp }" />
      </button>
    </div>

    <div v-if="alertaTurnoAntiguo" class="alerta-turno-antiguo alerta-turno-antiguo-movil">
      <div class="alerta-turno-contenido">
        <p class="alerta-turno-mensaje">{{ alertaTurnoAntiguo }}</p>
      </div>
      <button class="alerta-turno-cerrar" aria-label="Cerrar advertencia" @click="alertaTurnoAntiguo = ''">
        <ion-icon :icon="closeOutline" />
      </button>
    </div>

    <div class="home-body">
      <div v-if="!esAdministrador" class="config-card asistencia-card">
        <div class="card-header-row">
          <span class="card-title">
            <ion-icon :icon="timeOutline" />
            Mi entrada de hoy
          </span>
          <button class="config-add-btn" @click="irA('/tabs/horarios')" title="Ver calendario">
            <ion-icon :icon="calendarClearOutline" />
          </button>
        </div>

        <div v-if="!empleadoActivo" class="estado-vacio-mini">
          No encontramos tu perfil activo en equipo.
        </div>
        <template v-else>
          <div class="toggle-fila asistencia-unica">
            <span class="asistencia-icono">
              <ion-icon :icon="enHoraAlmuerzo || enPausaProgramada ? timeOutline : asistenciaActiva ? checkmarkCircleOutline : timeOutline" />
            </span>
            <div class="toggle-texto" :class="{ 'en-hora-almuerzo': enHoraAlmuerzo, 'en-pausa': enPausaProgramada || enPausaManual }">
              <span>{{ etiquetaAsistencia }}</span>
              <small>{{ detalleAsistencia }}</small>
            </div>
            <label class="switch" :class="{ 'switch-almuerzo': enHoraAlmuerzo, 'switch-pausa-programada': enPausaProgramada }">
              <input
                type="checkbox"
                :checked="asistenciaActiva"
                :disabled="asistenciaBloqueada"
                @change="onToggleAsistencia(($event.target as HTMLInputElement).checked)"
              />
              <span class="switch-riel"></span>
            </label>
          </div>
          <span v-if="accesoOperativoBloqueado && usuarioActual" class="turno-finalizado-mensaje">
            Tu turno ha finalizado
          </span>
        </template>
      </div>

      <!-- ───────────── Accesos rápidos + Tareas ───────────── -->
      <div class="home-grid-row" :class="{ 'home-grid-row-swapped': apariencia.principalPanelesInvertidos }">
        <div class="accesos-card">
          <div class="accesos-grid">
            <button
              v-for="a in accesos"
              :key="a.route"
              class="acceso-item"
              :class="{ destacado: a.destacado, active: route.path === a.route }"
              :style="{ '--acceso-color': a.destacado ? apariencia.appShellHeaderColor : a.color }"
              :disabled="
                !esAdministrador &&
                funcionesBloqueadas &&
                a.route !== '/tabs/horarios'
              "
              :title="
                !esAdministrador &&
                funcionesBloqueadas &&
                a.route !== '/tabs/calendario' &&
                a.route !== '/tabs/horarios'
                  ? 'Activa tu turno para continuar'
                  : undefined
              "
              @click="irA(a.route)"
            >
              <span class="acceso-icono">
                <ion-icon :icon="a.icon" />
                <span
                  v-if="a.route === '/tabs/ordenes' && (ordenesConIntervencion.length || entregasTardias.length)"
                  class="ordenes-alerta-badge"
                  :class="{ 'ordenes-alerta-intervencion': ordenesConIntervencion.length > 0 }"
                  :aria-label="
                    ordenesConIntervencion.length
                      ? `${ordenesConIntervencion.length} orden(es) requieren intervención`
                      : `${entregasTardias.length} entrega(s) con más de dos días de atraso`
                  "
                >
                  <ion-icon v-if="ordenesConIntervencion.length" :icon="warningOutline" />
                  <span v-else>{{ entregasTardias.length > 99 ? '99+' : entregasTardias.length }}</span>
                </span>
              </span>
              <span class="acceso-label">{{ a.label }}</span>
              <span
                v-if="a.route === '/tabs/reportes'"
                class="caja-estado-indicador"
                :class="turno.abierto ? 'caja-abierta' : 'caja-cerrada'"
                role="img"
                :aria-label="turno.abierto ? 'Caja abierta' : 'Caja cerrada'"
                :title="turno.abierto ? 'Caja abierta' : 'Caja cerrada'"
              ></span>
            </button>
          </div>

        </div>

        <div
          ref="tareasSeccionRef"
          class="tareas-card"
          :class="{
            'usuario-scroll': !esAdministrador,
            'tareas-resaltadas': resaltarSeccionTareas,
            'tareas-con-pendientes': tieneTareasPendientes
          }"
        >
          <span
            v-if="resaltarSeccionTareas"
            class="tareas-indicador-mano"
            role="img"
            aria-label="Sección de tareas"
          >👇</span>
          <div class="tareas-header">
            <span class="tareas-title">
              <span class="tareas-icono"><ion-icon :icon="clipboardOutline" /></span>
              <span class="tareas-title-copy">
                <span class="tareas-titulo-texto">Tareas</span>
                <small class="tareas-sub">{{ esAdministrador ? 'Resumen del equipo' : 'Tus tareas asignadas' }}</small>
              </span>
            </span>
            <button class="tareas-btn" @click="irA('/tabs/tareas')">
              <ion-icon :icon="checkmarkCircleOutline" />
              Administrar tareas
            </button>
          </div>

          <div v-if="tareasPrincipales.length === 0" class="tareas-vacio">
            <ion-icon :icon="listOutline" class="tareas-vacio-icon" />
            <p class="tareas-vacio-titulo">No hay tareas para mostrar</p>
          </div>

          <ul v-else id="principal-tareas-lista" class="tareas-lista">
            <li v-for="t in tareasPrincipales" :key="t.id" class="tarea-item" :class="{ bloqueada: funcionesBloqueadas, completada: t.completada }" @click="abrirModalTarea(t)">
              <div class="tarea-info">
                <span class="tarea-texto" :class="{ hecha: t.completada }">
                  {{ t.emoji }} {{ t.titulo }}
                </span>
                <small v-if="esAdministrador">{{ t.asignadaANombre }}</small>
              </div>
              <button
                class="tarea-accion-btn"
                :class="{ reactivar: t.completada }"
                type="button"
                :disabled="funcionesBloqueadas || guardandoTarea"
                @click.stop="abrirModalTarea(t)"
              >
                {{ t.completada ? 'Reactivar tarea' : 'Completar' }}
              </button>
            </li>
          </ul>
          <button
            v-if="esAdministrador && tareasVisibles.length > 4"
            class="tareas-extra"
            type="button"
            aria-controls="principal-tareas-lista"
            :aria-expanded="mostrarTodasLasTareas"
            @click="alternarTodasLasTareas"
          >
            {{ mostrarTodasLasTareas ? 'Ver menos' : 'Ver más' }}
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="!esAdministrador"
      class="asistencia-flotante"
      :class="{ 'asistencia-flotante-almuerzo': enHoraAlmuerzo, 'asistencia-flotante-pausado': enPausaProgramada || enPausaManual }"
      :title="`${etiquetaAsistencia} - ${detalleAsistencia}`"
    >
      <span class="sr-only">{{ etiquetaAsistencia }} - {{ detalleAsistencia }}</span>
      <span v-if="enHoraAlmuerzo || enPausaProgramada || enPausaManual" class="asistencia-almuerzo-estado" aria-hidden="true">
        <strong>{{ etiquetaAsistencia }}</strong>
        <small>{{ cuentaRegresivaEstadoJornada }}</small>
      </span>
      <label class="switch switch-asistencia" :class="{ 'switch-almuerzo': enHoraAlmuerzo, 'switch-pausa-programada': enPausaProgramada }" :aria-label="etiquetaAsistencia">
        <input
          type="checkbox"
          :checked="asistenciaActiva"
          :disabled="asistenciaBloqueada"
          @change="onToggleAsistencia(($event.target as HTMLInputElement).checked)"
        />
        <span class="switch-riel"></span>
      </label>
    </div>
    </template>

    <ion-modal :is-open="mostrarModalGasto" class="modal-home modal-gasto-shell" @didDismiss="mostrarModalGasto = false">
      <div class="modal-contenido modal-gasto-contenido force-light">
        <div class="modal-header modal-gasto-header">
          <div class="modal-header-left">
            <div class="modal-header-icon modal-gasto-icon">
              <ion-icon :icon="cutOutline" />
            </div>
            <div>
              <p class="modal-titulo">Registrar gasto</p>
              <p class="modal-subtitulo">Registra una salida de efectivo de la caja</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar registro de gasto" @click="mostrarModalGasto = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div class="modal-gasto-campo modal-gasto-monto-campo">
          <label class="modal-label" for="home-gasto-monto">Monto del gasto</label>
          <div class="modal-input-monto modal-gasto-monto">
            <span aria-hidden="true">$</span>
            <input id="home-gasto-monto" v-model.number="montoGasto" type="number" min="0" step="0.01" placeholder="0.00" />
            <span class="modal-gasto-moneda">USD</span>
          </div>
        </div>

        <div class="modal-gasto-campo">
          <label class="modal-label" for="home-gasto-motivo">Motivo</label>
          <textarea id="home-gasto-motivo" v-model="motivoGasto" class="modal-textarea" placeholder="Ej.: compra de detergente"></textarea>
          <span class="modal-gasto-ayuda">Describe brevemente en qué se utilizó el dinero.</span>
        </div>

        <div class="modal-botones modal-gasto-botones">
          <ion-button class="btn-fantasma" @click="mostrarModalGasto = false">Cancelar</ion-button>
          <ion-button class="btn-primario" @click="mostrarModalGasto = false">Guardar gasto</ion-button>
        </div>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalTarea" class="modal-home" @didDismiss="cerrarModalTarea">
      <div class="modal-contenido modal-tarea-contenido">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="createOutline" />
            </div>
            <div>
              <p class="modal-titulo">Detalle de tarea</p>
              <p class="modal-subtitulo">Revisa y completa sin salir de inicio</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar detalle de tarea" @click="cerrarModalTarea">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div v-if="tareaSeleccionada" class="modal-tarea-cuerpo">
          <div class="tarea-modal-hero">
            <span class="tarea-modal-emoji">{{ tareaSeleccionada.emoji }}</span>
            <div>
              <p class="tarea-modal-titulo">{{ tareaSeleccionada.titulo }}</p>
              <p v-if="esAdministrador" class="tarea-modal-meta">Asignada a: {{ tareaSeleccionada.asignadaANombre }}</p>
            </div>
          </div>

          <div class="tarea-modal-bloque">
            <span class="modal-label">Descripción</span>
            <p class="tarea-modal-descripcion">
              {{ tareaSeleccionada.descripcion || 'Sin descripción.' }}
            </p>
          </div>

          <div v-if="!tareaSeleccionada.completada" class="tarea-modal-bloque">
            <span class="modal-label">Nota al completar</span>
            <textarea
              v-model="notaCierreTarea"
              class="modal-textarea tarea-modal-nota"
              placeholder="Escribe una nota opcional para dejar contexto al equipo"
            ></textarea>
          </div>

          <div class="modal-botones tarea-modal-botones">
            <ion-button class="btn-fantasma" @click="cerrarModalTarea">Cerrar</ion-button>
            <ion-button
              class="btn-primario"
              :style="{ '--app-shell-header-color': apariencia.appShellHeaderColor }"
              :disabled="guardandoTarea || funcionesBloqueadas"
              @click="actualizarEstadoTareaDesdeModal"
            >
              {{ guardandoTarea ? (tareaSeleccionada.completada ? 'Reactivando...' : 'Completando...') : (tareaSeleccionada.completada ? 'Reactivar tarea' : 'Completar tarea') }}
            </ion-button>
          </div>
        </div>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalPerfil" class="modal-home modal-perfil-shell" @didDismiss="cerrarModalPerfil">
      <div class="modal-contenido modal-perfil-contenido">
        <div class="modal-header perfil-modal-header">
          <div class="modal-header-left">
            <div class="perfil-modal-icon"><ion-icon :icon="personCircleOutline" /></div>
            <div>
              <p class="modal-titulo">Mi perfil</p>
              <p class="modal-subtitulo">Administra tu información personal y acceso.</p>
              <p class="modal-fecha-miembro">Miembro desde {{ fechaMiembro }}</p>
            </div>
          </div>
          <button class="modal-cerrar perfil-modal-cerrar" type="button" aria-label="Cerrar perfil" @click="cerrarModalPerfil">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div class="perfil-imagen-editor">
          <div class="perfil-imagen-preview">
            <img v-if="esDesarrollador" :src="imagenDesarrollador" :alt="`Foto de ${nombreUsuario}`" />
            <img v-else-if="imagenPerfil" :src="imagenPerfil" :alt="`Foto de ${nombreUsuario}`" />
            <ion-icon v-else :icon="personOutline" />
          </div>
          <div v-if="!esDesarrollador" class="perfil-imagen-acciones">
            <strong class="perfil-seccion-titulo">Foto de perfil</strong>
            <span class="perfil-ayuda">Personaliza cómo te identifica el equipo.</span>
            <div class="perfil-imagen-botones">
              <label class="btn-foto-perfil" :class="{ deshabilitado: cambiosImagenPerfil >= 2 || subiendoImagen }">
                <ion-icon :icon="cameraOutline" />
                {{ subiendoImagen ? 'Subiendo...' : 'Cambiar foto' }}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  :disabled="cambiosImagenPerfil >= 2 || subiendoImagen"
                  @change="seleccionarImagenPerfil"
                />
              </label>
              <button
                v-if="imagenPerfil"
                class="btn-eliminar-foto"
                type="button"
                :disabled="cambiosImagenPerfil >= 2 || subiendoImagen"
                @click="eliminarImagenPerfil"
              >
                Eliminar foto
              </button>
            </div>
            <small>{{ cambiosImagenPerfil >= 2 ? 'Límite de 2 cambios alcanzado.' : `Puedes cambiarla ${2 - cambiosImagenPerfil} vez${2 - cambiosImagenPerfil === 1 ? '' : 'es'} más.` }}</small>
          </div>
          <div v-else class="perfil-imagen-acciones">
            <strong class="perfil-seccion-titulo">Foto de perfil</strong>
            <small>La foto de perfil del desarrollador no se puede cambiar.</small>
          </div>
        </div>

        <section class="perfil-form-section">
          <div class="perfil-seccion-heading">
            <span class="perfil-seccion-icono"><ion-icon :icon="personOutline" /></span>
            <div>
              <strong class="perfil-seccion-titulo">Información personal</strong>
              <span class="perfil-ayuda">Tu nombre se muestra en la aplicación.</span>
            </div>
          </div>
          <label class="modal-label" for="perfil-nombre">Nombre</label>
          <input
            id="perfil-nombre"
            v-model="perfilForm.nombre"
            class="modal-input-texto perfil-input"
            type="text"
            maxlength="80"
            :readonly="!esAdministrador || esDesarrollador"
            :aria-readonly="!esAdministrador || esDesarrollador"
          />
          <p v-if="!esAdministrador && !esDesarrollador" class="perfil-campo-nota">
            Solo un administrador puede cambiar el nombre de usuario. Puedes actualizar tu PIN y foto desde aquí.
          </p>
          <p v-else-if="esDesarrollador" class="perfil-campo-nota">
            El nombre del desarrollador no se puede cambiar desde la aplicación.
          </p>
        </section>

        <div v-if="!esDesarrollador">
          <section class="perfil-form-section">
            <div class="perfil-seccion-heading">
              <span class="perfil-seccion-icono perfil-seccion-icono-seguridad"><ion-icon :icon="shieldCheckmarkOutline" /></span>
              <div>
                <strong class="perfil-seccion-titulo">Seguridad</strong>
                <span class="perfil-ayuda">Deja estos campos vacíos si no necesitas cambiar tu PIN.</span>
              </div>
            </div>
            <label class="modal-label" for="perfil-pin">Nuevo PIN de acceso</label>
            <input id="perfil-pin" v-model="perfilForm.codigo" class="modal-input-texto perfil-input" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="6 dígitos" />

            <label class="modal-label" for="perfil-pin-confirmacion">Confirmar nuevo PIN</label>
            <input id="perfil-pin-confirmacion" v-model="perfilForm.confirmacion" class="modal-input-texto perfil-input" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="Repite el PIN" />
            <p class="perfil-campo-nota">Usa un PIN de 6 dígitos. No lo compartas con otras personas.</p>
          </section>
        </div>
        <div v-else class="perfil-desarrollador-info perfil-form-section">
          <ion-icon :icon="shieldCheckmarkOutline" />
          <small>El PIN del desarrollador no se puede cambiar desde la aplicación.</small>
        </div>

        <p v-if="perfilError" class="perfil-error" role="alert">{{ perfilError }}</p>

        <div class="modal-botones perfil-modal-botones">
          <ion-button class="btn-fantasma" @click="cerrarModalPerfil">Cancelar</ion-button>
          <ion-button class="btn-primario perfil-guardar-btn" :disabled="guardandoPerfil || subiendoImagen" @click="guardarPerfil">
            {{ guardandoPerfil ? 'Guardando...' : 'Guardar cambios' }}
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de notificaciones -->
    <ion-modal :is-open="mostrarModalNotificaciones" class="modal-shell modal-notificaciones-grande" @didDismiss="mostrarModalNotificaciones = false">
      <div class="modal-contenido modal-notificaciones-contenido modal-fondo-blanco">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="shirtOutline" />
            </div>
            <div>
              <p class="modal-titulo">{{ esModoDesarrollador || mostrandoHistorialAvisos ? 'Historial de avisos enviados' : 'Notificaciones' }}</p>
              <p class="modal-subtitulo">{{ esModoDesarrollador || mostrandoHistorialAvisos ? 'Edita o elimina cada aviso de forma individual' : `${notificacionesNoLeidas.length} notificaciones sin leer` }}</p>
            </div>
          </div>
          <div class="modal-header-right">
            <button 
              v-if="!esModoDesarrollador && !mostrandoHistorialAvisos && notificacionesNoLeidas.length > 0"
              class="modal-accion-secundaria" 
              @click="marcarTodasNotificacionesLeidas"
            >
              Marcar todas como leídas
            </button>
            <button class="modal-cerrar" @click="mostrarModalNotificaciones = false">
              <ion-icon :icon="closeOutline" />
            </button>
          </div>
        </div>

        <div class="notificaciones-contenido">
          <!-- Iconos de lavandería como marca de agua -->
          <div class="lavanderia-watermark">
            <ion-icon :icon="shirtOutline" class="watermark-icon watermark-icon-1" />
            <ion-icon :icon="bodyOutline" class="watermark-icon watermark-icon-2" />
            <ion-icon :icon="manOutline" class="watermark-icon watermark-icon-3" />
            <ion-icon :icon="womanOutline" class="watermark-icon watermark-icon-4" />
            <ion-icon :icon="shirtOutline" class="watermark-icon watermark-icon-5" />
            <ion-icon :icon="bodyOutline" class="watermark-icon watermark-icon-6" />
          </div>

          <div v-if="notificacionesUsuario.length === 0" class="notificaciones-vacio">
            <ion-icon :icon="notificationsOutline" class="notificaciones-vacio-icon" />
            <p class="notificaciones-vacio-texto">No hay notificaciones</p>
          </div>

          <div v-else class="notificaciones-lista">
            <div 
              v-for="notificacion in notificacionesUsuario" 
              :key="notificacion.id" 
              class="notificacion-item" 
              :class="[!notificacion.leida ? 'no-leida' : '', 'tipo-' + notificacion.tipo]"
            >
              <div class="notificacion-header">
                <div class="notificacion-info">
                  <span class="notificacion-tipo-icon" :class="`icono-${notificacion.tipo}`">
                    <ion-icon :icon="notificacion.tipo === 'success' ? checkmarkCircleOutline : notificationsOutline" />
                  </span>
                  <strong class="notificacion-titulo">{{ notificacion.titulo }}</strong>
                </div>
                <span class="notificacion-fecha">{{ new Date(notificacion.fecha).toLocaleDateString('es-ES') }}</span>
              </div>

              <p class="notificacion-mensaje" v-html="notificacion.mensaje" @click="manejarClickImagen($event)"></p>
              <div v-if="notificacion.imagenUrl && !esUrlVideo(notificacion.imagenUrl)" class="notificacion-imagen-container" @click="abrirModalImagenGrande(notificacion.imagenUrl)">
                <img :src="notificacion.imagenUrl" alt="Imagen del aviso" class="notificacion-imagen" />
                <div class="notificacion-imagen-lupa">
                  <ion-icon :icon="expandOutline" />
                </div>
              </div>
              <div v-else-if="notificacion.imagenUrl" class="notificacion-video-container">
                <div v-if="obtenerUrlVideoIncrustado(notificacion.imagenUrl)" class="video-embed-viewport" :class="{ 'drive-video-viewport': esUrlDrive(notificacion.imagenUrl) }">
                  <iframe
                    :src="obtenerUrlVideoIncrustado(notificacion.imagenUrl) || undefined"
                    class="aviso-video-player"
                    :class="{ 'drive-video-frame': esUrlDrive(notificacion.imagenUrl) }"
                    title="Video del aviso"
                    allow="encrypted-media; picture-in-picture; fullscreen *"
                    allowfullscreen
                    loading="lazy"
                  ></iframe>
                  <button type="button" class="video-fullscreen-button" title="Abrir video en pantalla completa" @click="abrirVideoPantallaCompleta(notificacion.imagenUrl)">
                    <ion-icon :icon="expandOutline" />
                  </button>
                </div>
                <video v-else-if="esUrlVideoDirecto(notificacion.imagenUrl)" :src="obtenerUrlVideoDirecto(notificacion.imagenUrl) || undefined" class="aviso-video-player" muted playsinline controls controlslist="nodownload noremoteplayback" preload="metadata"></video>
              </div>
              <div class="notificacion-footer">
                <p v-if="notificacion.autorNombre" class="notificacion-autor">Enviado por: {{ notificacion.autorNombre }}</p>
                <button v-if="(notificacion.imagenUrl && !esUrlVideo(notificacion.imagenUrl)) || tieneImagenEnMensaje(notificacion.mensaje)" class="btn-ampliar-imagen" @click="ampliarPrimeraImagen(notificacion)" title="Ampliar imagen">
                  <ion-icon :icon="expandOutline" />
                </button>
              </div>

              <div class="notificacion-acciones">
                <button
                  v-if="!esModoDesarrollador && !mostrandoHistorialAvisos && !notificacion.leida"
                  class="notificacion-marcar-leida"
                  @click="marcarNotificacionLeida(notificacion.id)"
                >
                  Marcar como leída
                </button>
                <button
                  v-if="puedeGestionarAviso(notificacion)"
                  class="notificacion-editar"
                  @click="editarAvisoIndividual(notificacion)"
                >
                  <ion-icon :icon="createOutline" />
                </button>
                <button
                  v-if="puedeGestionarAviso(notificacion)"
                  class="notificacion-eliminar"
                  @click="eliminarNotificacionIndividual(notificacion.id)"
                >
                  <ion-icon :icon="closeOutline" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de reportar problema -->
    <ion-modal :is-open="mostrarModalReportarProblema" class="modal-shell modal-problema-reportar" @didDismiss="mostrarModalReportarProblema = false">
      <div class="modal-contenido modal-problema-reportar-contenido">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon modal-header-icon-problema">
              <ion-icon :icon="documentTextOutline" />
            </div>
            <div>
              <p class="modal-titulo">Reportar problema</p>
              <p class="modal-subtitulo">Describe el problema que encontraste</p>
            </div>
          </div>
          <button class="modal-cerrar" @click="mostrarModalReportarProblema = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <label class="modal-label">Tema del problema</label>
        <input v-model="temaProblema" class="modal-input-texto modal-input-moderno" type="text" placeholder="Ej: Error en el sistema" />

        <label class="modal-label">Detalles</label>
        <textarea v-model="detallesProblema" class="modal-textarea modal-textarea-moderna" placeholder="Describe el problema en detalle"></textarea>

        <div class="modal-botones">
          <ion-button class="btn-fantasma" @click="mostrarModalReportarProblema = false">Cancelar</ion-button>
          <ion-button class="btn-primario" :disabled="!temaProblema.trim() || !detallesProblema.trim() || enviandoProblema" @click="enviarProblema">
            {{ enviandoProblema ? 'Enviando...' : 'Enviar reporte' }}
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de lista de problemas -->
    <ion-modal :is-open="mostrarModalListaProblemas" class="modal-shell modal-problemas-grande" @didDismiss="mostrarModalListaProblemas = false">
      <div class="modal-contenido modal-problemas-contenido">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="listOutline" />
            </div>
            <div>
              <p class="modal-titulo">{{ esModoDesarrollador ? 'Lista de problemas' : 'Mis reportes' }}</p>
              <p class="modal-subtitulo">{{ problemasPendientes.length }} pendientes</p>
            </div>
          </div>
          <button class="modal-cerrar" @click="mostrarModalListaProblemas = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div v-if="problemasPendientes.length === 0" class="problemas-vacio">
          <ion-icon :icon="checkmarkCircleOutline" class="problemas-vacio-icon" />
          <p class="problemas-vacio-texto">No hay problemas pendientes</p>
        </div>

        <div v-else class="problemas-lista">
          <div v-for="problema in problemasPendientes" :key="problema.id" class="problema-item">
            <div class="problema-header">
              <strong class="problema-tema">{{ problema.tema }}</strong>
              <span class="problema-fecha">{{ new Date(problema.fechaCreacion).toLocaleDateString('es-ES') }}</span>
            </div>
            <p class="problema-detalles">{{ problema.detalles }}</p>
            <div class="problema-acciones">
              <button v-if="esModoDesarrollador" class="problema-accion" @click="cambiarEstadoProblema(problema.id, 'resuelto')">
                Marcar como resuelto
              </button>
              <button class="problema-accion problema-eliminar" @click="eliminarProblema(problema.id)">
                {{ esModoDesarrollador ? 'Eliminar' : 'Eliminar reporte' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de enviar aviso -->
    <ion-modal :is-open="mostrarModalAviso" class="modal-shell modal-aviso-grande" @didDismiss="mostrarModalAviso = false">
      <div class="modal-contenido modal-aviso-contenido modal-fondo-blanco">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="megaphoneOutline" />
            </div>
            <div>
              <p class="modal-titulo">Enviar aviso</p>
              <p class="modal-subtitulo">Comunica algo importante al equipo</p>
            </div>
          </div>
          <button class="modal-cerrar" @click="mostrarModalAviso = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <label class="modal-label">Título</label>
        <input v-model="tituloAviso" class="modal-input-texto" type="text" placeholder="Ej: Mantenimiento programado" />

        <label class="modal-label">Destinatario</label>
        <select v-model="destinatarioAviso" class="modal-input-select">
          <option value="todos">Todos los usuarios</option>
          <option value="administrador">Solo administradores</option>
          <option value="recepcionista">Solo recepcionistas</option>
          <option value="cajero">Solo cajeros</option>
          <option value="operador">Solo operadores</option>
          <option value="individual">Usuario específico</option>
        </select>
        <select v-if="destinatarioAviso === 'individual'" v-model="destinatarioAvisoId" class="modal-input-select">
          <option value="" disabled>Selecciona un usuario</option>
          <option v-for="usuario in usuariosDestinatarios" :key="usuario.id" :value="usuario.id">
            {{ usuario.nombre }} ({{ usuario.rol }})
          </option>
        </select>

        <label class="modal-label">Mensaje</label>
        <div class="aviso-editor-container">
          <div class="aviso-html-toolbar">
            <button type="button" class="html-toolbar-btn" @click="insertarHtmlTag('strong')" title="Texto en negrita">
              <strong>B</strong>
            </button>
            <button type="button" style="color: black;" class="html-toolbar-btn" @click="insertarHtmlTag('em')" title="Texto en cursiva">
              <em>K</em>
            </button>
            <button type="button" style="color: black;" class="html-toolbar-btn" @click="insertarHtmlTag('u')" title="Texto subrayado">
              <u>S</u>
            </button>
            <div class="color-picker-wrapper">
              <input 
                type="color" 
                v-model="colorSeleccionado" 
                class="color-picker-input"
                @input="aplicarColor"
                title="Seleccionar color"
              />
            </div>
            <button type="button" style="color: black;" class="html-toolbar-btn" @click="insertarLista('bullet')" title="Puntos iniciales">
              •
            </button>
            <button type="button" style="color: black;" class="html-toolbar-btn" @click="insertarLista('asterisk')" title="Asteriscos">
              *
            </button>
            <button type="button" style="color: black;" class="html-toolbar-btn" @click="insertarLista('dash')" title="Guiones">
              -
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('⚠️')" title="Advertencia">
              ⚠️
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('✅')" title="Éxito">
              ✅
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('❌')" title="Error">
              ❌
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('ℹ️')" title="Información">
              ℹ️
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('🎉')" title="Celebración">
              🎉
            </button>
            <button type="button" class="html-toolbar-btn" @click="insertarEmoji('📢')" title="Anuncio">
              📢
            </button>
            <button type="button" class="html-toolbar-btn imagen-btn" @click="abrirModalImagenAviso" title="Agregar imagen o video desde URL">
              <ion-icon :icon="imageOutline" />
            </button>
          </div>
          
          <div 
            id="aviso-mensaje" 
            contenteditable="true" 
            class="modal-textarea modal-textarea-grande editor-textarea" 
            placeholder="Escribe aquí... (Soporta HTML y emojis)"
            @input="mensajeAviso = ($event.target as HTMLElement).innerHTML"
          ></div>
        </div>
        
        <div v-if="mensajeAviso || imagenesAviso.length > 0" class="aviso-preview-column">
          <p class="preview-label">Vista previa:</p>
          <div class="preview-content preview-content-grande">
            <div v-html="mensajeAviso"></div>
            <div v-for="(imagen, index) in imagenesAviso" :key="index" class="preview-imagen-container" :class="{ 'preview-video-container': esUrlVideo(imagen) }">
              <div v-if="obtenerUrlVideoIncrustado(imagen)" class="video-embed-viewport preview-video-embed" :class="{ 'drive-video-viewport': esUrlDrive(imagen) }">
                <iframe
                  :src="obtenerUrlVideoIncrustado(imagen) || undefined"
                  class="preview-video-player"
                  :class="{ 'drive-video-frame': esUrlDrive(imagen) }"
                  title="Vista previa del video"
                  allow="encrypted-media; picture-in-picture; fullscreen *"
                  allowfullscreen
                ></iframe>
                <button type="button" class="video-fullscreen-button" title="Abrir video en pantalla completa" @click="abrirVideoPantallaCompleta(imagen)">
                  <ion-icon :icon="expandOutline" />
                </button>
              </div>
              <video v-else-if="esUrlVideoDirecto(imagen)" :src="obtenerUrlVideoDirecto(imagen) || undefined" class="preview-video-player" muted playsinline controls controlslist="nodownload noremoteplayback" preload="metadata"></video>
              <img v-else :src="imagen" alt="Imagen del aviso" class="preview-imagen" />
              <button class="preview-imagen-eliminar" @click="eliminarImagenAviso(index)">
                <ion-icon :icon="trashOutline" />
              </button>
            </div>
          </div>
        </div>

        <div class="modal-botones">
          <ion-button class="btn-fantasma" @click="mostrarModalAviso = false">Cancelar</ion-button>
          <ion-button class="btn-primario" :disabled="!tituloAviso.trim() || !mensajeAviso.trim() || (destinatarioAviso === 'individual' && !destinatarioAvisoId) || enviandoAviso" @click="enviarAvisoDesdeModal">
            {{ enviandoAviso ? 'Enviando...' : 'Enviar aviso' }}
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de imagen URL -->
    <ion-modal :is-open="mostrarModalImagenAviso" class="modal-shell modal-imagen-url" @didDismiss="mostrarModalImagenAviso = false">
      <div class="modal-contenido modal-imagen-url-contenido modal-fondo-blanco">
        <div class="modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="imageOutline" />
            </div>
            <div>
              <p class="modal-titulo">Agregar imagen o video</p>
              <p class="modal-subtitulo">Pega la URL de la imagen o del video</p>
            </div>
          </div>
          <button class="modal-cerrar" @click="mostrarModalImagenAviso = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <label class="modal-label">URL de imagen o video</label>
        <input
          v-model="imagenAvisoUrl"
          class="modal-input-texto"
          type="url"
          placeholder="https://ejemplo.com/imagen.jpg o enlace de YouTube"
        />

        <div v-if="imagenAvisoUrl" class="imagen-url-preview">
          <p class="preview-info-text">Vista previa:</p>
          <div v-if="obtenerUrlVideoIncrustado(imagenAvisoUrl)" class="video-embed-viewport" :class="{ 'drive-video-viewport': esUrlDrive(imagenAvisoUrl) }">
            <iframe
              :src="obtenerUrlVideoIncrustado(imagenAvisoUrl) || undefined"
              class="imagen-url-preview-video"
              :class="{ 'drive-video-frame': esUrlDrive(imagenAvisoUrl) }"
              title="Vista previa del video"
              allow="encrypted-media; picture-in-picture; fullscreen *"
              allowfullscreen
            ></iframe>
              <button type="button" class="video-fullscreen-button" title="Abrir video en pantalla completa" @click="abrirVideoPantallaCompleta(imagenAvisoUrl)">
                <ion-icon :icon="expandOutline" />
              </button>
          </div>
          <video v-else-if="esUrlVideoDirecto(imagenAvisoUrl)" :src="obtenerUrlVideoDirecto(imagenAvisoUrl) || undefined" class="imagen-url-preview-video" muted playsinline controls controlslist="nodownload noremoteplayback" preload="metadata"></video>
          <img v-else :src="imagenAvisoUrl" alt="Vista previa" class="imagen-url-preview-img" @error="imagenError = true" @load="imagenError = false" />
          <p v-if="imagenError" class="preview-error-text">No se pudo cargar la imagen. Verifica la URL.</p>
          <button type="button" class="imagen-url-preview-eliminar" @click="imagenAvisoUrl = ''; imagenError = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div class="modal-botones">
          <ion-button class="btn-fantasma" @click="mostrarModalImagenAviso = false">Cancelar</ion-button>
          <ion-button class="btn-primario" :disabled="!imagenAvisoUrl.trim()" @click="confirmarImagenAviso">
            Agregar imagen o video
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <!-- Modal de imagen grande -->
    <ion-modal :is-open="mostrarModalImagenGrande" class="modal-shell modal-imagen-grande" @didDismiss="mostrarModalImagenGrande = false">
      <div class="modal-contenido modal-imagen-grande-contenido">
        <button class="modal-cerrar-imagen-grande" @click="mostrarModalImagenGrande = false">
          <ion-icon :icon="closeOutline" />
        </button>
        <img :src="imagenGrandeUrl" alt="Imagen en grande" class="imagen-grande" />
      </div>
    </ion-modal>

    <Teleport to="body">
      <div
        v-if="videoFullscreenAviso"
        class="video-fullscreen-overlay"
        :class="{ 'video-fullscreen-drive': videoFullscreenAviso.drive }"
        role="dialog"
        aria-modal="true"
        aria-label="Reproductor de video"
        tabindex="-1"
        @click.self="cerrarVideoPantallaCompleta"
      >
        <button class="video-fullscreen-close" type="button" aria-label="Cerrar video" @click="cerrarVideoPantallaCompleta">
          <ion-icon :icon="closeOutline" />
        </button>
        <iframe
          v-if="videoFullscreenAviso.incrustado"
          class="video-fullscreen-player"
          :src="videoFullscreenAviso.src"
          title="Video en pantalla completa"
          allow="encrypted-media; picture-in-picture; fullscreen *"
          allowfullscreen
        ></iframe>
        <video
          v-else
          class="video-fullscreen-player"
          :src="videoFullscreenAviso.src"
          muted
          playsinline
          controls
          controlslist="nodownload noremoteplayback"
          preload="metadata"
        ></video>
      </div>
    </Teleport>

  </div>
  <template #view-boundary-alert>
    <div v-if="alertaTurnoAntiguo" class="alerta-turno-antiguo">
      <div class="alerta-turno-contenido">
        <p class="alerta-turno-mensaje">{{ alertaTurnoAntiguo }}</p>
      </div>
      <button class="alerta-turno-cerrar" aria-label="Cerrar advertencia" @click="alertaTurnoAntiguo = ''">
        <ion-icon :icon="closeOutline" />
      </button>
    </div>
  </template>
  </AppShell>
</template>

<script setup lang="ts">
import { IonButton, IonIcon, IonModal, onIonViewWillEnter, toastController } from '@ionic/vue'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import TareasCompletadasAviso from '@/components/TareasCompletadasAviso.vue'
import { useSesion } from '@/composables/useSesion'
import { minutosRestantesAvisoFin, useHorarios } from '@/composables/Usehorarios'
import { useTareas, type TareaAsignada } from '@/composables/useTareas'
import { useTurno } from '@/composables/useTurno'
import { useApariencia } from '@/composables/useApariencia'
import { OPCIONES_ACCESO_PRINCIPAL, type AccesoDirecto, type RolAcceso } from '@/data/opcionesAccesoPrincipal'
import { combinarFechaHoraCentroamerica, fechaHoyCentroamerica, formatearFechaCentroamerica } from '@/composables/useFechas'
import logo from '@/assets/logo.png'
import imagenDesarrollador from '@/assets/perfilprogramador.png'
import { useAccesoOperativo } from '@/composables/useAccesoOperativo'
import { ordenRequiereIntervencion, useOrdenes } from '@/composables/useOrdenes'
import { editarUsuarioEquipo } from '@/composables/useEquipo'
import { subirImagenPerfil } from '@/composables/useCloudinary'
import { useNotificaciones } from '@/composables/useNotificaciones'
import { esUrlDrive, esUrlVideo, esUrlVideoDirecto, obtenerUrlVideoDirecto, obtenerUrlVideoIncrustado } from '../utils/mediaAvisos'
import {
  archiveOutline,
  businessOutline,
  calendarClearOutline,
  checkmarkCircleOutline,
  clipboardOutline,
  closeOutline,
  cutOutline,
  createOutline,
  documentTextOutline,
  ellipseOutline,
  homeOutline,
  listOutline,
  shieldCheckmarkOutline,
  shirtOutline,
  squareOutline,
  statsChartOutline,
  timeOutline,
  personOutline,
  personCircleOutline,
  cameraOutline,
  refreshOutline,
  notificationsOutline,
  bookOutline,
  bodyOutline,
  warningOutline,
  imageOutline,
  manOutline,
  womanOutline,
  megaphoneOutline,
  trashOutline,
  expandOutline,
} from 'ionicons/icons'

const route = useRoute()
const router = useRouter()
const tareasSeccionRef = ref<HTMLElement | null>(null)
const resaltarSeccionTareas = ref(false)
let temporizadorResaltadoTareas: ReturnType<typeof setTimeout> | null = null

watch(
  () => route.query.verTareasPendientes,
  async (valor) => {
    if (valor !== '1') return
    await nextTick()
    tareasSeccionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    resaltarSeccionTareas.value = true
    if (temporizadorResaltadoTareas) clearTimeout(temporizadorResaltadoTareas)
    temporizadorResaltadoTareas = setTimeout(() => {
      resaltarSeccionTareas.value = false
      temporizadorResaltadoTareas = null
    }, 3000)
    await router.replace({
      path: route.path,
      query: { ...route.query, verTareasPendientes: undefined }
    }).catch((error) => {
      console.error('No se pudo limpiar el indicador de tareas en Principal:', error)
    })
  },
  { immediate: true }
)

onUnmounted(() => {
  if (temporizadorResaltadoTareas) clearTimeout(temporizadorResaltadoTareas)
})

const navegando = ref(false)
const { turno, cargarTurno, verificarTurnosAntiguosAbiertos } = useTurno()
const { ordenes, cargarOrdenes, error: errorCargaOrdenes } = useOrdenes()
const ahora = ref(new Date())
const ordenesVisiblesEnTurno = computed(() => {
  if (esAdministrador.value) return ordenes.value
  if (!turno.abierto) return []
  return ordenes.value.filter((orden) => !orden.turnoId || orden.turnoId === turno.id)
})
const ordenesConIntervencion = computed(() =>
  esAdministrador.value ? ordenes.value.filter((orden) => ordenRequiereIntervencion(orden)) : []
)
const entregasTardias = computed(() => {
  const hoy = fechaHoyCentroamerica(ahora.value)
  const hoyEnMilisegundos = Date.parse(`${hoy}T00:00:00Z`)
  const estadosFinales = new Set(['entregado', 'cerrada', 'cancelada', 'Cerrada-Cancelada'])

  return ordenesVisiblesEnTurno.value.filter((orden) => {
    if (!orden.fechaEntrega || estadosFinales.has(orden.estado)) return false
    const fechaEntrega = Date.parse(`${orden.fechaEntrega.slice(0, 10)}T00:00:00Z`)
    return Number.isFinite(fechaEntrega) &&
      Math.floor((hoyEnMilisegundos - fechaEntrega) / 86400000) > 2
  })
})
const rutasQueRequierenTurno = new Set(['/tabs/home', '/tabs/ordenes'])
const mostrarAvisoTurno = ref(false)
const minutosAvisadosFinTurno = ref<number | null>(null)
const avisoInicioAlmuerzoMostrado = ref(false)
const minutosAvisadosFinAlmuerzo = ref<number | null>(null)
const pausaProgramadaAvisadaId = ref('')
const minutosAvisadosFinPausa = ref<number | null>(null)
const turnoAlmuerzoAvisado = ref('')
const alertaTurnoAntiguo = ref('')
const { empleadoActivo, asistenciaActiva, accesoOperativoBloqueado, funcionesBloqueadas } = useAccesoOperativo()

const { apariencia } = useApariencia()
const usaVistaBienvenidaLateral = computed(() => apariencia.appShellLayout !== 'top')
const logoActual = computed(() => apariencia.appShellImagen || logo)
const recargandoApp = ref(false)

const recargarApp = () => {
  if (recargandoApp.value) return
  recargandoApp.value = true
  // Fuerza recarga completa evitando la caché del navegador
  window.location.reload()
}

const mostrarAvisoTurnoRequerido = async () => {
  const toast = await toastController.create({
    message: 'Abre una caja desde Caja y Reportes antes de comenzar a vender.',
    duration: 4500,
    position: 'top',
    color: 'warning'
  })
  await toast.present()
}

const textoMinutosRestantes = (minutos: number) =>
  `${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`

const mostrarAvisoAlmuerzo = async (momento: 'inicio' | 'fin', minutosRestantes = 5) => {
  const toast = await toastController.create({
    message: momento === 'inicio'
      ? 'Tu almuerzo inicia en 5 minutos'
      : `Tu almuerzo termina en ${textoMinutosRestantes(minutosRestantes)}`,
    duration: 4500,
    position: 'top',
    cssClass: 'aviso-almuerzo',
  })
  await toast.present()
}

const mostrarAvisoDepositosRequiereTurno = async () => {
  const toast = await toastController.create({
    message: 'Necesitas una caja abierta para acceder a Depósitos.',
    duration: 4500,
    position: 'top',
    color: 'warning'
  })
  await toast.present()
}

const mostrarAvisoTurnoTerminado = async () => {
  const toast = await toastController.create({
    message: 'Tu turno ha finalizado',
    duration: 4500,
    position: 'top',
    color: 'warning'
  })
  await toast.present()
}

const mostrarAvisoCierreProximo = async (minutosRestantes: number) => {
  const toast = await toastController.create({
    message: `Tu turno termina en ${textoMinutosRestantes(minutosRestantes)}`,
    duration: 4500,
    position: 'top',
    color: 'warning'
  })
  await toast.present()
}

const mostrarAvisoPausaProgramada = async (minutosRestantes: number) => {
  const toast = await toastController.create({
    message: `Tu pausa termina en ${textoMinutosRestantes(minutosRestantes)}`,
    duration: 4500,
    position: 'top',
    cssClass: 'aviso-pausa',
  })
  await toast.present()
}

const mostrarAvisoDesdeRuta = () => {
  if (
    route.query.aviso !== 'turno-requerido' &&
    route.query.aviso !== 'turno-terminado' &&
    route.query.aviso !== 'depositos-requiere-turno'
  ) return

  if (esAdministrador.value && route.query.aviso === 'turno-terminado') {
    const query = { ...route.query }
    delete query.aviso
    void router.replace({ query }).catch(() => {})
    return
  }

  const query = { ...route.query }
  delete query.aviso
  void router.replace({ query }).catch(() => {})
  if (route.query.aviso === 'depositos-requiere-turno') {
    void mostrarAvisoDepositosRequiereTurno()
    return
  }
  void (route.query.aviso === 'turno-terminado'
    ? mostrarAvisoTurnoTerminado()
    : mostrarAvisoTurnoRequerido())
}

onIonViewWillEnter(mostrarAvisoDesdeRuta)
watch(() => route.query.aviso, (aviso) => {
  if (aviso === 'turno-requerido' || aviso === 'turno-terminado' || aviso === 'depositos-requiere-turno') {
    mostrarAvisoDesdeRuta()
  }
})
watch(() => turno.abierto, (abierto) => {
  if (abierto) mostrarAvisoTurno.value = false
})

const irA = async (r: string) => {
  if (navegando.value) return

  if (r === '/tabs/home') {
    const turnoActual = await cargarTurno()
    if (!turnoActual?.abierto) {
      void mostrarAvisoTurnoRequerido()
      return
    }
  }

  const rutasSinRestriccionDeTurno = new Set([
    '/tabs/calendario',
    '/tabs/horarios',
    '/tabs/tareas',
    '/tabs/guia',
    '/tabs/reportes'
  ])

  if (
    !esAdministrador.value &&
    funcionesBloqueadas.value &&
    !rutasSinRestriccionDeTurno.has(r)
  ) {
    void mostrarAvisoTurnoTerminado()
    return
  }

  if (rutasQueRequierenTurno.has(r) && !esOperador.value && !esAdministrador.value) {
    if (!turno.abierto) {
      const turnoActual = await cargarTurno()
      if (!turnoActual?.abierto) {
        void mostrarAvisoTurnoRequerido()
        return
      }
    }
  }

  navegando.value = true
  const destino = r === '/tabs/home'
    ? { path: r, query: { enfoque: 'venta' } }
    : r
  await router.replace(destino).catch(() => {})
  navegando.value = false
}

let relojId: any = null

onIonViewWillEnter(async () => {
  await cargarOrdenes()
  if (errorCargaOrdenes.value) {
    console.error('No se pudieron actualizar las alertas de órdenes:', errorCargaOrdenes.value)
  }
})

onMounted(() => {
  relojId = setInterval(() => {
    ahora.value = new Date()
    if (empleadoActivo.value) {
      verificarAutoSalida(empleadoActivo.value.id, ahora.value)
    }
    revisarAvisosAlmuerzo()
    revisarAvisosPausaProgramada()
    const turnoProgramado = turnoDeHoy.value
    if (!empleadoActivo.value || !turnoProgramado || turnoProgramado.libre || turnoProgramado.horasExtra) {
      minutosAvisadosFinTurno.value = null
      return
    }
    const finDelTurno = combinarFechaHoraCentroamerica(turnoProgramado.fecha, turnoProgramado.horaFin).getTime()
    const minutosRestantes = minutosRestantesAvisoFin(finDelTurno, ahora.value.getTime())
    if (minutosRestantes !== null && minutosRestantes !== minutosAvisadosFinTurno.value) {
      minutosAvisadosFinTurno.value = minutosRestantes
      void mostrarAvisoCierreProximo(minutosRestantes)
    } else if (minutosRestantes === null) {
      minutosAvisadosFinTurno.value = null
    }
  }, 1000)
  
  // Verificar si hay turnos antiguos abiertos
  verificarTurnosAntiguosAbiertos().then(resultado => {
    if (resultado.tieneTurnoAntiguoAbierto) {
      alertaTurnoAntiguo.value = resultado.mensaje.replace(
        /^⚠️\s*El turno del día\s*/i,
        '⚠️ La caja del día '
      )
    }
  })
})

onUnmounted(() => {
  if (relojId) clearInterval(relojId)
})

const fechaLarga = computed(() =>
  ahora.value.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) +
  ' a las ' +
  ahora.value.toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit', hour12: true })
)

const horaActual = computed(() =>
  ahora.value.toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit', hour12: true })
)

/* ───────────── Encabezado móvil (saludo / reloj) ───────────── */
const saludoHora = computed(() => {
  const h = ahora.value.getHours()
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
})

// Ajusta "usuarioActual.nombre" al campo real que exponga tu useSesion()
const nombreUsuario = computed(() => (usuarioActual as any)?.value?.nombre || 'Usuario')

const fechaCorta = computed(() =>
  ahora.value.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
)

const { usuarioActual, esAdministrador, esOperador, rol, recargarSesion } = useSesion()

const esDesarrollador = computed(() => usuarioActual.value?.nombre === 'Desarrollador')

// Lógica de notificaciones
const {
  notificacionesUsuario,
  notificacionesNoLeidas,
  totalNotificacionesNoLeidas,
  cargarNotificaciones,
  cargarAvisosEnviados,
  cargarUsuariosDestinatarios,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
  eliminarNotificacion,
  esModoDesarrollador,
  problemasPendientes,
  usuariosDestinatarios,
  reportarProblema,
  enviarAviso,
  editarAviso,
  cambiarEstadoProblema,
  eliminarProblema,
  limpiarNotificaciones
} = useNotificaciones()

const mostrarModalNotificaciones = ref(false)
const mostrandoHistorialAvisos = ref(false)
const mostrarMenuNotificaciones = ref(false)
const mostrarModalReportarProblema = ref(false)
const mostrarModalListaProblemas = ref(false)
const mostrarModalAviso = ref(false)
const insigniaNotificacionesOculta = ref(false)
const tituloAviso = ref('')
const mensajeAviso = ref('')
const destinatarioAviso = ref('todos')
const destinatarioAvisoId = ref('')
const imagenAvisoUrl = ref('')
const imagenesAviso = ref<string[]>([])
const imagenError = ref(false)
const mostrarModalImagenAviso = ref(false)
const imagenGrandeUrl = ref('')
const mostrarModalImagenGrande = ref(false)
const videoFullscreenAviso = ref<{ src: string; incrustado: boolean; drive: boolean } | null>(null)
const enviandoAviso = ref(false)

const abrirMenuNotificaciones = () => {
  insigniaNotificacionesOculta.value = true
  mostrarMenuNotificaciones.value = !mostrarMenuNotificaciones.value
}

const abrirModalNotificaciones = async () => {
  mostrandoHistorialAvisos.value = false
  await cargarNotificaciones(true)
  mostrarModalNotificaciones.value = true
  mostrarMenuNotificaciones.value = false
}

const abrirHistorialAvisos = async () => {
  mostrandoHistorialAvisos.value = true
  await cargarAvisosEnviados()
  mostrarModalNotificaciones.value = true
  mostrarMenuNotificaciones.value = false
}

const abrirModalAviso = async () => {
  try {
    await cargarUsuariosDestinatarios()
  } catch (error) {
    console.error('No se pudo cargar el listado de destinatarios:', error)
  }
  mostrarModalAviso.value = true
  mostrarMenuNotificaciones.value = false
}

const puedeGestionarAviso = (notificacion: typeof notificacionesUsuario.value[number]) => {
  if (esModoDesarrollador.value) return true
  if (!esAdministrador.value) return false
  return String(notificacion.autorId ?? '') === String(usuarioActual.value?.id ?? '')
}

const editarAvisoIndividual = async (notificacion: typeof notificacionesUsuario.value[number]) => {
  const titulo = window.prompt('Título del aviso:', notificacion.titulo)
  if (titulo === null || !titulo.trim()) return
  const mensaje = window.prompt('Mensaje del aviso:', notificacion.mensaje)
  if (mensaje === null || !mensaje.trim()) return
  const imagenUrl = window.prompt('URL de imagen o video (opcional):', notificacion.imagenUrl || '')
  
  // Validar URL si se proporciona
  if (imagenUrl && imagenUrl.trim()) {
    try {
      new URL(imagenUrl.trim())
    } catch {
      window.alert('La URL no es válida.')
      return
    }
  }

  try {
    await editarAviso(
      notificacion.id,
      titulo.trim(),
      mensaje.trim(),
      notificacion.destinatarioRol || 'todos',
      notificacion.destinatarioId,
      imagenUrl?.trim() || undefined
    )
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo editar el aviso.')
  }
}

const eliminarNotificacionIndividual = async (notificacionId: string) => {
  if (!window.confirm('¿Confirmas que deseas eliminar este aviso?')) return
  try {
    await eliminarNotificacion(notificacionId)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo eliminar el aviso.')
  }
}

const enviarAvisoDesdeModal = async () => {
  if (!tituloAviso.value.trim() || !mensajeAviso.value.trim() || enviandoAviso.value) return
  enviandoAviso.value = true
  try {
    // Enviar la primera imagen del array como imagenUrl
    const imagenUrl = imagenesAviso.value.length > 0 ? imagenesAviso.value[0] : undefined
    await enviarAviso(tituloAviso.value, mensajeAviso.value, destinatarioAviso.value, destinatarioAvisoId.value || undefined, imagenUrl)
    tituloAviso.value = ''
    mensajeAviso.value = ''
    destinatarioAviso.value = 'todos'
    destinatarioAvisoId.value = ''
    imagenAvisoUrl.value = ''
    imagenesAviso.value = []
    mostrarModalAviso.value = false
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudo enviar el aviso.')
  } finally {
    enviandoAviso.value = false
  }
}

const abrirModalImagenAviso = () => {
  console.log('abrirModalImagenAviso llamado')
  mostrarModalImagenAviso.value = true
  console.log('mostrarModalImagenAviso.value:', mostrarModalImagenAviso.value)
}

const confirmarImagenAviso = () => {
  if (!imagenAvisoUrl.value.trim()) return
  // Agregar la URL al array de imágenes
  imagenesAviso.value.push(imagenAvisoUrl.value)
  imagenAvisoUrl.value = ''
  mostrarModalImagenAviso.value = false
}

const eliminarImagenAviso = (index: number) => {
  imagenesAviso.value.splice(index, 1)
}

const eliminarImagenPreview = (event: MouseEvent) => {
  const target = event.target as HTMLElement
  if (target.tagName === 'IMG') {
    if (window.confirm('¿Eliminar esta imagen del aviso?')) {
      target.remove()
      mensajeAviso.value = (document.getElementById('aviso-mensaje') as HTMLElement).innerHTML
    }
  }
}

const abrirModalImagenGrande = (url: string) => {
  imagenGrandeUrl.value = url
  mostrarModalImagenGrande.value = true
}

const abrirVideoPantallaCompleta = (url: string) => {
  const incrustado = obtenerUrlVideoIncrustado(url)
  if (incrustado) {
    videoFullscreenAviso.value = { src: incrustado, incrustado: true, drive: esUrlDrive(url) }
    return
  }

  const directo = obtenerUrlVideoDirecto(url)
  if (directo) videoFullscreenAviso.value = { src: directo, incrustado: false, drive: false }
}

const cerrarVideoPantallaCompleta = () => {
  videoFullscreenAviso.value = null
}

const manejarEscapeVideoPantallaCompleta = (event: KeyboardEvent) => {
  if (event.key === 'Escape') cerrarVideoPantallaCompleta()
}

watch(videoFullscreenAviso, video => {
  if (video) window.addEventListener('keydown', manejarEscapeVideoPantallaCompleta)
  else window.removeEventListener('keydown', manejarEscapeVideoPantallaCompleta)
})

const manejarClickImagen = (event: MouseEvent) => {
  const target = event.target as HTMLElement
  if (target.tagName === 'IMG' && target instanceof HTMLImageElement) {
    abrirModalImagenGrande(target.src)
  }
}

const tieneImagenEnMensaje = (mensaje: string) => {
  return mensaje.includes('<img')
}

const ampliarPrimeraImagen = (notificacion: typeof notificacionesUsuario.value[number]) => {
  // Primero revisar imagenUrl
  if (notificacion.imagenUrl && !esUrlVideo(notificacion.imagenUrl)) {
    abrirModalImagenGrande(notificacion.imagenUrl)
    return
  }
  
  // Si no, buscar en el mensaje HTML
  const tempDiv = document.createElement('div')
  tempDiv.innerHTML = notificacion.mensaje
  const img = tempDiv.querySelector('img')
  if (img && img.src) {
    abrirModalImagenGrande(img.src)
  }
}

const limpiarNotificacionesDesdeMenu = async () => {
  mostrarMenuNotificaciones.value = false
  if (!window.confirm('Se eliminarán todos los avisos y reportes de la tabla. ¿Deseas continuar?')) return

  try {
    await limpiarNotificaciones()
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'No se pudieron limpiar las notificaciones.')
  }
}

const mostrarModalPerfil = ref(false)
const guardandoPerfil = ref(false)
const subiendoImagen = ref(false)
const perfilError = ref('')
const perfilForm = ref({ nombre: '', codigo: '', confirmacion: '' })
const CODIGOS_PROHIBIDOS = ['123456', '592647']
const imagenPerfil = computed(() => usuarioActual.value?.imagenPerfil || '')
const cambiosImagenPerfil = computed(() => usuarioActual.value?.cambiosImagenPerfil ?? 0)
const fechaMiembro = computed(() => formatearFechaCentroamerica(
  usuarioActual.value?.creadoEn ?? usuarioActual.value?.created_at ?? null,
  { day: '2-digit', month: 'long', year: 'numeric' }
))

const abrirModalPerfil = () => {
  perfilForm.value = {
    nombre: usuarioActual.value?.nombre ?? '',
    codigo: '',
    confirmacion: ''
  }
  perfilError.value = ''
  mostrarModalPerfil.value = true
}

const cerrarModalPerfil = () => {
  if (guardandoPerfil.value) return
  mostrarModalPerfil.value = false
  perfilError.value = ''
}

watch(() => route.query.perfil, (perfil) => {
  if (perfil !== '1') return
  abrirModalPerfil()
  const query = { ...route.query }
  delete query.perfil
  void router.replace({ query }).catch(() => {})
}, { immediate: true })

const seleccionarImagenPerfil = async (evento: Event) => {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  input.value = ''
  if (!archivo || subiendoImagen.value) return

  if (cambiosImagenPerfil.value >= 2) {
    perfilError.value = 'Ya utilizaste los 2 cambios permitidos para la foto de perfil.'
    return
  }
  if (!archivo.type.startsWith('image/')) {
    perfilError.value = 'Selecciona una imagen válida.'
    return
  }
  if (archivo.size > 5 * 1024 * 1024) {
    perfilError.value = 'La imagen no puede superar 5 MB.'
    return
  }
  if (!usuarioActual.value?.id) {
    perfilError.value = 'No se encontró el usuario de la sesión.'
    return
  }

  subiendoImagen.value = true
  perfilError.value = ''
  try {
    const actualizado = await subirImagenPerfil(usuarioActual.value.id, archivo)
    localStorage.setItem('usuario', JSON.stringify({
      ...usuarioActual.value,
      imagenPerfil: actualizado.imagenPerfil,
      cambiosImagenPerfil: actualizado.cambiosImagenPerfil ?? cambiosImagenPerfil.value + 1
    }))
    recargarSesion()
  } catch (error) {
    perfilError.value = error instanceof Error ? error.message : 'No se pudo actualizar la foto de perfil.'
  } finally {
    subiendoImagen.value = false
  }
}

const eliminarImagenPerfil = async () => {
  if (!usuarioActual.value?.id || !imagenPerfil.value || subiendoImagen.value) return
  if (cambiosImagenPerfil.value >= 2) {
    perfilError.value = 'Ya utilizaste los 2 cambios permitidos para la foto de perfil.'
    return
  }

  subiendoImagen.value = true
  perfilError.value = ''
  try {
    const actualizado = await editarUsuarioEquipo(usuarioActual.value.id, {
      imagenPerfil: null,
      cambiosImagenPerfil: cambiosImagenPerfil.value + 1
    })
    localStorage.setItem('usuario', JSON.stringify({
      ...usuarioActual.value,
      imagenPerfil: actualizado.imagenPerfil ?? null,
      cambiosImagenPerfil: actualizado.cambiosImagenPerfil ?? cambiosImagenPerfil.value + 1
    }))
    recargarSesion()
  } catch (error) {
    perfilError.value = error instanceof Error ? error.message : 'No se pudo eliminar la foto de perfil.'
  } finally {
    subiendoImagen.value = false
  }
}

const validarPerfil = () => {
  const nombre = perfilForm.value.nombre.trim()
  const codigo = perfilForm.value.codigo.trim()
  const confirmacion = perfilForm.value.confirmacion.trim()
  const quiereCambiarCodigo = Boolean(codigo || confirmacion)
  const cambioNombre = nombre !== (usuarioActual.value?.nombre ?? '').trim()

  if (!usuarioActual.value?.id) {
    perfilError.value = 'No se encontró el usuario de la sesión.'
    return false
  }

  // Restricciones para el desarrollador
  if (esDesarrollador.value) {
    if (cambioNombre) {
      perfilError.value = 'El nombre del desarrollador no se puede cambiar.'
      return false
    }
    if (quiereCambiarCodigo) {
      perfilError.value = 'El PIN del desarrollador no se puede cambiar desde la aplicación.'
      return false
    }
    perfilError.value = 'No se pueden realizar cambios al perfil del desarrollador.'
    return false
  }

  if (!nombre) {
    perfilError.value = 'El nombre es obligatorio.'
    return false
  }
  if (cambioNombre && !esAdministrador.value) {
    perfilError.value = 'Solo un administrador puede cambiar el nombre de usuario.'
    return false
  }
  if (!cambioNombre && !quiereCambiarCodigo) {
    perfilError.value = esAdministrador.value
      ? 'Modifica el nombre o escribe un PIN nuevo.'
      : 'Escribe un PIN nuevo para guardar cambios.'
    return false
  }
  if (quiereCambiarCodigo) {
    if (!/^\d{6}$/.test(codigo)) {
      perfilError.value = 'El PIN debe contener exactamente 6 dígitos.'
      return false
    }
    if (CODIGOS_PROHIBIDOS.includes(codigo)) {
      perfilError.value = 'Elige un PIN diferente.'
      return false
    }
    if (!esAdministrador.value && codigo.startsWith('0')) {
      perfilError.value = 'El PIN no puede iniciar con 0 para este rol.'
      return false
    }
    if (codigo !== confirmacion) {
      perfilError.value = 'La confirmación del PIN no coincide.'
      return false
    }
  }

  perfilError.value = ''
  return true
}

const guardarPerfil = async () => {
  if (guardandoPerfil.value || !validarPerfil() || !usuarioActual.value?.id) return

  guardandoPerfil.value = true
  try {
    const nombre = perfilForm.value.nombre.trim()
    const codigo = perfilForm.value.codigo.trim()
    const cambios: Record<string, string> = {}
    if (esAdministrador.value && nombre !== (usuarioActual.value.nombre ?? '').trim()) cambios.nombre = nombre
    if (codigo) cambios.codigo = codigo

    const actualizado = await editarUsuarioEquipo(usuarioActual.value.id, cambios)
    localStorage.setItem('usuario', JSON.stringify({
      ...usuarioActual.value,
      nombre: actualizado.nombre ?? usuarioActual.value.nombre,
      codigo: actualizado.codigo,
      imagenPerfil: actualizado.imagenPerfil ?? usuarioActual.value.imagenPerfil,
      cambiosImagenPerfil: actualizado.cambiosImagenPerfil ?? usuarioActual.value.cambiosImagenPerfil
    }))
    recargarSesion()
    cerrarModalPerfil()
    const toast = await toastController.create({ message: 'Perfil actualizado correctamente.', duration: 2200, color: 'success', position: 'top' })
    await toast.present()
  } catch (error) {
    perfilError.value = error instanceof Error ? error.message : 'No se pudo actualizar el perfil.'
  } finally {
    guardandoPerfil.value = false
  }
}

const accesos = computed<AccesoDirecto[]>(() => {
  const rolActual: RolAcceso = rol.value === 'admin' ? 'administrador' : (rol.value as RolAcceso)
  const orden = new Map(apariencia.principalAccesosOrden.map((ruta, index) => [ruta, index]))
  return OPCIONES_ACCESO_PRINCIPAL
    .filter((opcion) => opcion.route !== '/tabs/tareas' && opcion.roles.includes(rolActual))
    .sort((a, b) => (orden.get(a.route) ?? Number.MAX_SAFE_INTEGER) - (orden.get(b.route) ?? Number.MAX_SAFE_INTEGER))
})

/* ───────────── Tareas ───────────── */
const {
  encontrarEmpleadoPara,
  registroDeHoy,
  entradaMarcada,
  salidaMarcada,
  registrarEntrada,
  registrarSalida,
  ventanaEntrada,
  turnoSigueVigente,
  turnoDeHoyDe,
  pausaProgramadaActivaDe,
  verificarAutoSalida,
  formatearHora,
  cargarHorarios,
  refrescarPersonal,
} = useHorarios()

const cargarDatosAsistencia = async () => {
  try {
    await Promise.all([cargarHorarios(), refrescarPersonal()])
  } catch (error) {
    console.error('Error al cargar los datos de asistencia:', error)
  }
}

onMounted(cargarDatosAsistencia)
onIonViewWillEnter(cargarDatosAsistencia)

const turnoDeHoy = computed(() =>
  empleadoActivo.value ? turnoDeHoyDe(empleadoActivo.value.id).value : null
)

const horarioAlmuerzoDeHoy = computed(() => {
  const turno = turnoDeHoy.value
  if (!turno || turno.libre || !turno.horaAlmuerzoInicio || !turno.horaAlmuerzoFin) return null
  const inicio = combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoInicio).getTime()
  const fin = combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoFin).getTime()
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin <= inicio) return null
  return {
    clave: `${turno.empleadoId}-${turno.fecha}-${turno.horaAlmuerzoInicio}-${turno.horaAlmuerzoFin}`,
    inicio,
    fin,
  }
})
const pausaProgramadaActual = computed(() =>
  empleadoActivo.value
    ? pausaProgramadaActivaDe(empleadoActivo.value.id, ahora.value)
    : null
)
const enPausaProgramada = computed(() => !!pausaProgramadaActual.value)
const enHoraAlmuerzo = computed(() => {
  const almuerzo = horarioAlmuerzoDeHoy.value
  const ahoraMs = ahora.value.getTime()
  return !!asistenciaActiva.value &&
    !!almuerzo &&
    ahoraMs >= almuerzo.inicio &&
    ahoraMs < almuerzo.fin
})
const inicioPausaManualMs = computed(() => {
  const empleadoId = empleadoActivo.value?.id
  const turno = turnoDeHoy.value
  if (
    !empleadoId ||
    !turno ||
    turno.libre ||
    (!turno.horasExtra && ahora.value.getTime() >= combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()) ||
    asistenciaActiva.value ||
    !salidaMarcada(empleadoId) ||
    enHoraAlmuerzo.value ||
    enPausaProgramada.value
  ) return null
  const registro = registroDeHoy(empleadoId)
  const ultimaSalida = [...(registro?.segmentos ?? [])].reverse().find((segmento) => !!segmento.fin)?.fin
    ?? registro?.horaSalida
  const inicio = ultimaSalida ? new Date(ultimaSalida).getTime() : Number.NaN
  return Number.isFinite(inicio) ? inicio : null
})
const enPausaManual = computed(() => inicioPausaManualMs.value !== null)
const cuentaRegresivaPausaManual = computed(() => {
  const inicio = inicioPausaManualMs.value
  if (inicio === null) return ''
  const segundos = Math.max(0, Math.floor((ahora.value.getTime() - inicio) / 1000))
  const horas = Math.floor(segundos / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)
  const restantes = segundos % 60
  return [horas, minutos, restantes].map((valor) => String(valor).padStart(2, '0')).join(':')
})
const cuentaRegresivaAlmuerzo = computed(() => {
  if (!enHoraAlmuerzo.value || !horarioAlmuerzoDeHoy.value) return ''
  const segundos = Math.max(0, Math.ceil((horarioAlmuerzoDeHoy.value.fin - ahora.value.getTime()) / 1000))
  const horas = Math.floor(segundos / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)
  const restantes = segundos % 60
  return [horas, minutos, restantes].map((valor) => String(valor).padStart(2, '0')).join(':')
})
const cuentaRegresivaPausaProgramada = computed(() => {
  const pausa = pausaProgramadaActual.value
  if (!pausa) return ''
  const segundos = Math.max(
    0,
    Math.ceil((
      new Date(pausa.hora).getTime() +
      (pausa.minutos ?? 0) * 60_000 -
      ahora.value.getTime()
    ) / 1000)
  )
  const horas = Math.floor(segundos / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)
  const restantes = segundos % 60
  return [horas, minutos, restantes].map((valor) => String(valor).padStart(2, '0')).join(':')
})
const cuentaRegresivaEstadoJornada = computed(() =>
  enPausaProgramada.value
    ? cuentaRegresivaPausaProgramada.value
    : enPausaManual.value
      ? cuentaRegresivaPausaManual.value
      : cuentaRegresivaAlmuerzo.value
)
const revisarAvisosAlmuerzo = () => {
  const almuerzo = horarioAlmuerzoDeHoy.value
  if (!empleadoActivo.value || !almuerzo) {
    avisoInicioAlmuerzoMostrado.value = false
    minutosAvisadosFinAlmuerzo.value = null
    return
  }
  if (turnoAlmuerzoAvisado.value !== almuerzo.clave) {
    turnoAlmuerzoAvisado.value = almuerzo.clave
    avisoInicioAlmuerzoMostrado.value = false
    minutosAvisadosFinAlmuerzo.value = null
  }
  const ahoraMs = ahora.value.getTime()
  const antesDeInicio = minutosRestantesAvisoFin(almuerzo.inicio, ahoraMs) !== null
  if (antesDeInicio && !avisoInicioAlmuerzoMostrado.value) {
    avisoInicioAlmuerzoMostrado.value = true
    void mostrarAvisoAlmuerzo('inicio')
  } else if (ahoraMs < almuerzo.inicio - 5 * 60 * 1000) {
    avisoInicioAlmuerzoMostrado.value = false
  }
  const minutosParaFin = minutosRestantesAvisoFin(almuerzo.fin, ahoraMs)
  if (minutosParaFin !== null && minutosParaFin !== minutosAvisadosFinAlmuerzo.value) {
    minutosAvisadosFinAlmuerzo.value = minutosParaFin
    void mostrarAvisoAlmuerzo('fin', minutosParaFin)
  } else if (minutosParaFin === null) {
    minutosAvisadosFinAlmuerzo.value = null
  }
}
const revisarAvisosPausaProgramada = () => {
  const pausa = pausaProgramadaActual.value
  if (!pausa) {
    pausaProgramadaAvisadaId.value = ''
    minutosAvisadosFinPausa.value = null
    return
  }
  if (pausaProgramadaAvisadaId.value !== pausa.id) {
    pausaProgramadaAvisadaId.value = pausa.id
    minutosAvisadosFinPausa.value = null
  }
  const finPausa = new Date(pausa.hora).getTime() + (pausa.minutos ?? 0) * 60_000
  const minutosRestantes = minutosRestantesAvisoFin(finPausa, ahora.value.getTime())
  if (minutosRestantes !== null && minutosRestantes !== minutosAvisadosFinPausa.value) {
    minutosAvisadosFinPausa.value = minutosRestantes
    void mostrarAvisoPausaProgramada(minutosRestantes)
  } else if (minutosRestantes === null) {
    minutosAvisadosFinPausa.value = null
  }
}

const ventana = computed(() => ventanaEntrada(turnoDeHoy.value, ahora.value))
const asistenciaBloqueada = computed(() => {
  if (!empleadoActivo.value) return true
  if (enHoraAlmuerzo.value || enPausaProgramada.value) return true
  if (entradaMarcada(empleadoActivo.value.id)) return false
  if (salidaMarcada(empleadoActivo.value.id) && turnoSigueVigente(turnoDeHoy.value, ahora.value)) return false
  return !ventana.value.puedeActivar
})
const etiquetaAsistencia = computed(() => {
  if (enHoraAlmuerzo.value) return 'En hora de almuerzo'
  if (enPausaProgramada.value || enPausaManual.value) return 'En pausa'
  if (!empleadoActivo.value) return 'Asistencia'
  if (entradaMarcada(empleadoActivo.value.id)) return 'Marcar salida'
  if (salidaMarcada(empleadoActivo.value.id)) {
    return turnoSigueVigente(turnoDeHoy.value, ahora.value) ? 'Reanudar turno' : 'Salida registrada'
  }
  return 'Marcar entrada'
})
const detalleAsistencia = computed(() => {
  if (enHoraAlmuerzo.value) return `Termina en ${cuentaRegresivaAlmuerzo.value}`
  if (enPausaProgramada.value) return `Termina en ${cuentaRegresivaPausaProgramada.value}`
  if (enPausaManual.value) return `Llevas ${cuentaRegresivaPausaManual.value} en pausa`
  if (!empleadoActivo.value) return 'No hay sesión activa.'
  const r = registroDeHoy(empleadoActivo.value.id)
  if (entradaMarcada(empleadoActivo.value.id)) return `Entrada: ${formatearHora(r?.horaEntrada ?? null)}`
  if (salidaMarcada(empleadoActivo.value.id)) {
    return turnoSigueVigente(turnoDeHoy.value, ahora.value)
      ? 'Turno en pausa. Puedes volver a activarlo.'
      : `Salida: ${formatearHora(r?.horaSalida ?? null)}`
  }
  if (!ventana.value.puedeActivar) return ventana.value.motivo
  return turnoDeHoy.value
    ? `Turno de hoy: ${turnoDeHoy.value.horaInicio} - ${turnoDeHoy.value.horaFin}`
    : 'Sin turno programado para hoy.'
})
const onToggleAsistencia = (activo: boolean) => {
  if (!empleadoActivo.value) return
  if (enHoraAlmuerzo.value || enPausaProgramada.value) return
  if (activo) {
    if (entradaMarcada(empleadoActivo.value.id)) return
    if (salidaMarcada(empleadoActivo.value.id) && turnoSigueVigente(turnoDeHoy.value, ahora.value)) {
      registrarEntrada(empleadoActivo.value.id)
      return
    }
    if (!ventana.value.puedeActivar) return
    registrarEntrada(empleadoActivo.value.id)
    return
  }
  if (entradaMarcada(empleadoActivo.value.id) && !salidaMarcada(empleadoActivo.value.id)) {
    registrarSalida(empleadoActivo.value.id)
  }
}
const { tareasVisibles, tareasPendientes, tareasCompletadas, completarTarea, cargarTareas } = useTareas()
const mostrarTodasLasTareas = ref(false)
const tareasPrincipales = computed(() =>
  esAdministrador.value && !mostrarTodasLasTareas.value
    ? tareasVisibles.value.slice(0, 4)
    : tareasVisibles.value
)
const alternarTodasLasTareas = () => {
  mostrarTodasLasTareas.value = !mostrarTodasLasTareas.value
}
const tieneTareasPendientes = computed(() =>
  tareasPrincipales.value.some((tarea) => !tarea.completada)
)

const mostrarModalTarea = ref(false)
const tareaSeleccionada = ref<TareaAsignada | null>(null)
const notaCierreTarea = ref('')
const guardandoTarea = ref(false)

const abrirModalTarea = (tarea: TareaAsignada) => {
  if (accesoOperativoBloqueado.value) {
    void mostrarAvisoTurnoTerminado()
    return
  }
  tareaSeleccionada.value = tarea
  notaCierreTarea.value = ''
  mostrarModalTarea.value = true
}

const cerrarModalTarea = () => {
  mostrarModalTarea.value = false
  tareaSeleccionada.value = null
  notaCierreTarea.value = ''
}

const actualizarEstadoTareaDesdeModal = async () => {
  if (funcionesBloqueadas.value || !tareaSeleccionada.value) return

  guardandoTarea.value = true
  try {
    const completada = !tareaSeleccionada.value.completada
    await completarTarea(
      tareaSeleccionada.value.id,
      completada,
      completada ? notaCierreTarea.value : ''
    )
    cerrarModalTarea()
  } catch (error) {
    const toast = await toastController.create({
      message: error instanceof Error ? error.message : 'No se pudo actualizar la tarea.',
      duration: 2500,
      color: 'danger',
      position: 'top'
    })
    await toast.present()
  } finally {
    guardandoTarea.value = false
  }
}

onIonViewWillEnter(() => {
  cargarTareas().catch(() => {})
})

/* ───────────── Modales banner ───────────── */
const mostrarModalGasto = ref(false)
const mostrarModalCierre = ref(false)
const mostrarModalDeposito = ref(false)
const montoGasto = ref(0)
const motivoGasto = ref('')

/* ───────────── Formularios notificaciones ───────────── */
const temaProblema = ref('')
const detallesProblema = ref('')
const enviandoProblema = ref(false)
const colorSeleccionado = ref('#000000')

const enviarProblema = async () => {
  if (!temaProblema.value.trim() || !detallesProblema.value.trim()) return

  enviandoProblema.value = true
  try {
    await reportarProblema(temaProblema.value, detallesProblema.value)
    mostrarModalReportarProblema.value = false
    temaProblema.value = ''
    detallesProblema.value = ''
    const toast = await toastController.create({
      message: 'Problema reportado correctamente.',
      duration: 2200,
      color: 'success',
      position: 'top'
    })
    await toast.present()
  } catch (error) {
    const toast = await toastController.create({
      message: error instanceof Error ? error.message : 'No se pudo reportar el problema.',
      duration: 2500,
      color: 'danger',
      position: 'top'
    })
    await toast.present()
  } finally {
    enviandoProblema.value = false
  }
}

const insertarHtmlTag = (tag: string) => {
  const textarea = document.getElementById('aviso-mensaje') as HTMLElement
  if (!textarea) return
  
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  
  const range = selection.getRangeAt(0)
  const selectedText = range.toString()
  
  const newElement = document.createElement(tag)
  newElement.textContent = selectedText || 'texto'
  
  range.deleteContents()
  range.insertNode(newElement)
  
  // Actualizar el mensaje
  mensajeAviso.value = textarea.innerHTML
}

const insertarEmoji = (emoji: string) => {
  const textarea = document.getElementById('aviso-mensaje') as HTMLElement
  if (!textarea) return
  
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  
  const range = selection.getRangeAt(0)
  const textNode = document.createTextNode(emoji)
  
  range.deleteContents()
  range.insertNode(textNode)
  
  mensajeAviso.value = textarea.innerHTML
}

const insertarLista = (tipo: string) => {
  const textarea = document.getElementById('aviso-mensaje') as HTMLElement
  if (!textarea) return
  
  const simbolo = tipo === 'bullet' ? '•' : (tipo === 'asterisk' ? '*' : '-')
  const textoLista = `\n${simbolo} Item 1\n${simbolo} Item 2\n${simbolo} Item 3`
  
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  
  const range = selection.getRangeAt(0)
  const textNode = document.createTextNode(textoLista)
  
  range.deleteContents()
  range.insertNode(textNode)
  
  mensajeAviso.value = textarea.innerHTML
}

const aplicarColor = () => {
  const textarea = document.getElementById('aviso-mensaje') as HTMLElement
  if (!textarea) return
  
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  
  const range = selection.getRangeAt(0)
  const selectedText = range.toString()
  
  if (!selectedText) return
  
  const span = document.createElement('span')
  span.style.color = colorSeleccionado.value
  span.textContent = selectedText
  
  range.deleteContents()
  range.insertNode(span)
  
  mensajeAviso.value = textarea.innerHTML
}
</script>

<style scoped>
.home-page {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-bottom: 32px;
  color-scheme: light;
}

.principal-sidebar-welcome {
  position: relative;
  isolation: isolate;
  display: grid;
  flex: 1;
  min-height: clamp(360px, calc(100dvh - 260px), 680px);
  place-items: center;
  box-sizing: border-box;
  overflow: hidden;
  padding: clamp(16px, 4vw, 38px);
  background:
    radial-gradient(ellipse at 16% 18%, rgba(79, 179, 224, 0.16), transparent 38%),
    radial-gradient(ellipse at 82% 86%, rgba(18, 58, 102, 0.08), transparent 40%);
}

.principal-sidebar-welcome-glow {
  position: absolute;
  top: -25%;
  right: -14%;
  z-index: -1;
  width: min(56vw, 560px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--welcome-accent) 24%, transparent), transparent 70%);
  filter: blur(12px);
}

.principal-sidebar-welcome-card {
  display: grid;
  width: min(820px, 100%);
  grid-template-columns: minmax(180px, 260px) minmax(0, 1fr);
  align-items: center;
  gap: clamp(24px, 6vw, 66px);
  box-sizing: border-box;
  padding: clamp(26px, 5vw, 58px);
}

.principal-sidebar-welcome-logo {
  position: relative;
  display: grid;
  width: min(100%, 250px);
  aspect-ratio: 1;
  place-items: center;
  justify-self: center;
  box-sizing: border-box;
  padding: 30px;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--welcome-accent) 78%, #4fb3e0), #072346 76%);
  box-shadow: 0 18px 38px color-mix(in srgb, var(--welcome-accent) 28%, transparent);
}

.principal-sidebar-welcome-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 10px 14px rgba(10, 31, 56, 0.16));
}

.principal-sidebar-welcome-copy {
  position: relative;
}

.principal-sidebar-welcome-copy::before {
  position: absolute;
  top: 2px;
  left: -22px;
  width: 3px;
  height: calc(100% - 4px);
  border-radius: 3px;
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--welcome-accent) 55%, #4fb3e0), transparent);
  content: '';
}

.principal-sidebar-welcome-copy {
  display: grid;
  justify-items: start;
  min-width: 0;
}

.principal-sidebar-welcome-date {
  margin: 0 0 3px;
  color: #72839a;
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.principal-sidebar-welcome-time {
  color: var(--welcome-accent);
  font-size: clamp(3.2rem, 8vw, 6rem);
  font-weight: 900;
  letter-spacing: -0.07em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.principal-sidebar-welcome-divider {
  width: 74px;
  height: 4px;
  margin: 22px 0 18px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--welcome-accent), #4fb3e0);
}

.principal-sidebar-welcome-greeting {
  margin: 0 0 4px;
  color: #687a91;
  font-size: clamp(1.05rem, 2vw, 1.35rem);
  font-weight: 600;
}

.principal-sidebar-welcome-copy h1 {
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: #10243d;
  font-size: clamp(1.8rem, 4vw, 3rem);
  font-weight: 850;
  letter-spacing: -0.04em;
  text-overflow: ellipsis;
}

.principal-sidebar-welcome-copy > span {
  margin-top: 9px;
  color: #72839a;
  font-size: 0.96rem;
}

@media (max-width: 700px) {
  .principal-sidebar-welcome {
    min-height: clamp(340px, calc(100dvh - 280px), 520px);
    padding: 14px;
  }

  .principal-sidebar-welcome-card {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 20px;
    padding: 24px 18px;
    text-align: center;
  }

  .principal-sidebar-welcome-logo {
    width: clamp(130px, 38vw, 190px);
    padding: 20px;
  }

  .principal-sidebar-welcome-copy {
    justify-items: center;
  }

  .principal-sidebar-welcome-copy::before {
    display: none;
  }

  .principal-sidebar-welcome-date {
    font-size: 0.76rem;
  }

  .principal-sidebar-welcome-time {
    font-size: clamp(3rem, 15vw, 4.5rem);
  }

  .principal-sidebar-welcome-divider {
    margin: 14px 0;
  }
}

.alerta-turno-antiguo {
  position: relative;
  width: min(560px, 100%);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  overflow: hidden;
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 82%, #ffffff),
    var(--app-shell-header-color, #072346)
  );
  border: 2px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 62%, #ffffff);
  border-radius: 12px;
  color: var(--app-shell-header-text-color, #ffffff);
  box-shadow:
    0 12px 32px color-mix(in srgb, var(--app-shell-header-color, #072346) 30%, transparent),
    0 0 12px color-mix(in srgb, var(--app-shell-header-color, #072346) 20%, transparent);
}

.alerta-turno-antiguo-movil {
  display: none;
}

.alerta-turno-contenido {
  flex: 1;
  min-width: 0;
}

.alerta-turno-mensaje {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--app-shell-header-text-color, #ffffff);
  line-height: 1.4;
}

.alerta-turno-cerrar {
  display: flex;
  margin-left: auto;
  position: relative;
  z-index: 1;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: none;
  border-radius: 50%;
  color: var(--app-shell-header-text-color, #ffffff);
  cursor: pointer;
  transition: background 0.2s ease;
  flex-shrink: 0;
}

.alerta-turno-cerrar:hover {
  background: color-mix(in srgb, var(--app-shell-header-text-color, #ffffff) 16%, transparent);
}

.alerta-turno-cerrar ion-icon {
  font-size: 1rem;
}

@media (min-width: 901px) {
  .alerta-turno-contenido {
    position: absolute;
    right: 52px;
    left: 52px;
    text-align: center;
    pointer-events: none;
  }
}
.home-banner-mobile {
  display: none;
}

.perfil-acceso-desktop {
  position: absolute;
  top: 18px;
  right: 22px;
  z-index: 3;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 2px solid rgba(18, 58, 102, 0.18);
  border-radius: 50%;
  background: #ffffff;
  color: #123a66;
  box-shadow: 0 8px 18px rgba(10, 31, 56, 0.14);
  cursor: pointer;
}

.perfil-acceso img,
.home-banner-mobile-user img,
.modal-header-icon img,
.perfil-imagen-preview img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.perfil-acceso ion-icon {
  font-size: 1.45rem;
}

.perfil-imagen-editor {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 0 0 4px;
}

.perfil-imagen-preview {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  background: #eef4f8;
  color: #123a66;
  font-size: 1.8rem;
}

.perfil-imagen-acciones {
  display: grid;
  gap: 4px;
}

.perfil-imagen-botones {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-foto-perfil {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 8px 10px;
  border-radius: 8px;
  background: #eef4f8;
  color: #123a66;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-foto-perfil.deshabilitado {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-eliminar-foto {
  padding: 8px 10px;
  border: 1px solid rgba(185, 28, 28, 0.22);
  border-radius: 8px;
  background: #fff5f5;
  color: #b91c1c;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-eliminar-foto:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.perfil-imagen-acciones small {
  color: #6d829c;
  font-size: 0.75rem;
}

.modal-perfil-shell {
  --width: min(500px, calc(100vw - 28px));
  --height: auto;
  --border-radius: 24px;
}

.modal-perfil-contenido {
  width: 100%;
  max-height: min(88dvh, 760px);
  overflow-y: auto;
  gap: 15px;
  padding: 24px;
  border: 1px solid rgba(18, 58, 102, 0.12);
  border-radius: 24px;
  background: linear-gradient(155deg, #ffffff 0%, #fbfdff 72%, #f0f6fb 100%) !important;
  box-shadow: 0 24px 70px rgba(10, 31, 56, 0.24);
}

.perfil-modal-header {
  align-items: center;
  padding-bottom: 16px;
  border-bottom: 1px solid #e7eef4;
}

.perfil-modal-header .modal-header-left {
  align-items: center;
  gap: 13px;
}

.perfil-modal-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  border: 1px solid #d3e3f0;
  border-radius: 16px;
  background: linear-gradient(145deg, #eaf5fb, #d8e8f5);
  color: #123a66;
  box-shadow: 0 6px 16px rgba(18, 58, 102, 0.12);
  font-size: 27px;
}

.perfil-modal-header .modal-titulo {
  color: #12304e !important;
  font-size: 1.25rem;
  letter-spacing: -0.025em;
}

.perfil-modal-header .modal-subtitulo {
  margin-top: 3px;
  color: #63788e !important;
  font-size: 0.82rem;
}

.perfil-modal-header .modal-fecha-miembro {
  margin-top: 7px;
  color: #4d6d88;
  font-size: 0.74rem;
}

.perfil-modal-cerrar {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border: 1px solid #e1e9ef;
  border-radius: 12px;
  background: #ffffff;
  color: #60758a;
  box-shadow: 0 3px 9px rgba(10, 31, 56, 0.07);
}

.perfil-modal-cerrar:hover {
  background: #f2f7fb;
  color: #123a66;
}

.modal-perfil-contenido .perfil-imagen-editor {
  gap: 16px;
  margin: 0;
  padding: 16px;
  border: 1px solid #e2ebf2;
  border-radius: 18px;
  background: linear-gradient(135deg, #f7fbfe, #ffffff);
  box-shadow: 0 6px 18px rgba(18, 58, 102, 0.06);
}

.modal-perfil-contenido .perfil-imagen-preview {
  width: 78px;
  height: 78px;
  border: 3px solid #ffffff;
  outline: 1px solid #d5e3ed;
  background: linear-gradient(145deg, #e3eff8, #f4f8fb);
  box-shadow: 0 7px 18px rgba(18, 58, 102, 0.14);
  font-size: 2.3rem;
}

.modal-perfil-contenido .perfil-imagen-acciones {
  flex: 1;
  gap: 7px;
}

.perfil-seccion-titulo {
  color: #173d60;
  font-size: 0.9rem;
  font-weight: 850;
}

.perfil-ayuda {
  display: block;
  color: #718397;
  font-size: 0.76rem;
  line-height: 1.45;
}

.modal-perfil-contenido .perfil-imagen-acciones small {
  color: #73879a;
  line-height: 1.45;
}

.modal-perfil-contenido .btn-foto-perfil {
  padding: 9px 12px;
  border: 1px solid #d5e3ed;
  border-radius: 10px;
  background: #ffffff;
  box-shadow: 0 3px 8px rgba(18, 58, 102, 0.06);
}

.modal-perfil-contenido .perfil-form-section {
  display: grid;
  gap: 9px;
  padding: 16px;
  border: 1px solid #e3ebf1;
  border-radius: 17px;
  background: #ffffff;
  box-shadow: 0 5px 16px rgba(18, 58, 102, 0.055);
}

.perfil-seccion-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 2px;
}

.perfil-seccion-icono {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 12px;
  background: #edf5fb;
  color: #315f88;
  font-size: 19px;
}

.perfil-seccion-icono-seguridad {
  background: #eaf6f1;
  color: #267454;
}

.modal-perfil-contenido .modal-label {
  margin-top: 3px;
  color: #526a80;
  font-size: 0.72rem;
}

.modal-perfil-contenido .perfil-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #d7e2eb;
  border-radius: 11px;
  outline: none;
  background: #fbfdff;
  color: #17324d;
  font: inherit;
  font-size: 0.91rem;
  transition: border-color 150ms ease, box-shadow 150ms ease, background 150ms ease;
}

.modal-perfil-contenido .perfil-input:focus {
  border-color: #5f91bb;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(76, 133, 179, 0.14);
}

.modal-perfil-contenido .perfil-input[readonly] {
  border-color: #e0e8ee;
  background: #f3f6f8;
  color: #536b80;
  cursor: default;
}

.perfil-campo-nota {
  margin: 0;
  color: #718397;
  font-size: 0.75rem;
  line-height: 1.5;
}

.modal-perfil-contenido .perfil-desarrollador-info {
  grid-template-columns: auto 1fr;
  align-items: center;
  color: #5a7085;
}

.perfil-desarrollador-info ion-icon {
  color: #4b7398;
  font-size: 20px;
}

.perfil-desarrollador-info small {
  line-height: 1.55;
}

.modal-perfil-contenido .perfil-error {
  padding: 11px 13px;
  border-color: #f0d1cd;
  border-radius: 12px;
  background: #fff5f3;
  line-height: 1.5;
}

.modal-perfil-contenido .perfil-modal-botones {
  gap: 11px;
  margin-top: 1px;
}

.perfil-modal-botones ion-button {
  min-height: 43px;
  margin: 0;
  font-weight: 750;
}

.perfil-modal-botones .perfil-guardar-btn {
  --background: linear-gradient(135deg, #1b527d, #123a66);
  --background-hover: #0d2b4e;
  --box-shadow: 0 7px 16px rgba(18, 58, 102, 0.2);
}

.perfil-modal-botones .btn-fantasma {
  --background: #ffffff;
  --color: #526a80;
  --border-color: #d8e2ea;
}

@media (max-width: 520px) {
  .modal-perfil-contenido {
    max-height: 90dvh;
    gap: 12px;
    padding: 18px;
  }

  .modal-perfil-contenido .perfil-imagen-editor,
  .modal-perfil-contenido .perfil-form-section {
    padding: 13px;
  }

  .modal-perfil-contenido .perfil-imagen-preview {
    width: 66px;
    height: 66px;
  }

  .perfil-modal-botones ion-button {
    font-size: 0.78rem;
  }
}

.modal-input-select{
  background-color: white;
  color: black;
  border-block-color: white;
}

.modal-header-icon {
  overflow: hidden;
}

.modal-header-icon img {
  display: block;
}

.aviso-turno-requerido {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border: 1px solid rgba(217, 119, 6, 0.24);
  border-radius: 16px;
  background: #fffaf0;
  color: #6b4a13;
}

.aviso-turno-requerido-copy {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.aviso-turno-requerido-copy ion-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  color: #d97706;
}

.aviso-turno-requerido-copy div {
  display: grid;
  gap: 2px;
}

.aviso-turno-requerido-copy strong {
  color: #6b4a13;
  font-size: 0.92rem;
}

.aviso-turno-requerido-copy span {
  color: #876b3c;
  font-size: 0.84rem;
  line-height: 1.35;
}

.aviso-turno-requerido button {
  flex-shrink: 0;
  padding: 9px 13px;
  border: 1px solid rgba(217, 119, 6, 0.28);
  border-radius: 10px;
  background: #d97706;
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 800;
  cursor: pointer;
}

.aviso-turno-requerido button:hover {
  background: #b45309;
}

/* ── Banner (a todo el ancho, sin tarjeta) ── */
.home-banner {
  flex-shrink: 0;
  background: linear-gradient(160deg, #0a1f38 0%, #0d2b4e 55%, #123a66 100%);
  margin: -24px -28px 0;
  padding: 20px 28px 28px;
  color: #eaf4fa;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.banner-top-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.banner-brand {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  overflow: hidden;
  background: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.banner-logo {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.banner-breadcrumb {
  font-size: 0.95rem;
  font-weight: 700;
  color: #f5f9fc;
}

.banner-centro {
  text-align: center;
}

.banner-fecha {
  margin: 0;
  font-size: 0.9rem;
  color: #a9d8ee;
  font-weight: 600;
}

.banner-reloj {
  margin: 6px 0 0;
  font-size: 3.4rem;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: #f5f9fc;
}

.banner-marca {
  margin: 0;
  font-size: 0.9rem;
  color: #cfe9f5;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.banner-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.modal-input-texto{
  background-color: white;
  color: black;
  border-block-color: white;
}

.banner-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 18px;
  border-radius: 12px;
  border: 1px solid rgba(169, 216, 238, 0.22);
  background: rgba(169, 216, 238, 0.10);
  color: #eaf4fa;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.banner-btn ion-icon {
  font-size: 18px;
}

.banner-btn:hover {
  background: rgba(169, 216, 238, 0.18);
}

/* ── Cuerpo (con scroll propio, debajo del banner) ── */
.home-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 0;
}

/* ── Sucursal ── */
.config-card {
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 16px;
  padding: 18px 20px;
  box-shadow: 0 4px 12px rgba(10, 31, 56, 0.05);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.asistencia-card {
  display: none;
}

.config-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.config-card-label {
  font-size: 0.78rem;
  font-weight: 800;
  color: #6d829c;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.config-add-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: none;
  background: rgba(18, 58, 102, 0.08);
  color: #123a66;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.asistencia-flotante {
  position: fixed;
  left: 16px;
  bottom: 16px;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0;
  width: fit-content;
  padding: 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(10, 31, 56, 0.10);
  box-shadow: 0 14px 32px rgba(10, 31, 56, 0.16);
  backdrop-filter: blur(10px);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 46px;
  height: 26px;
  flex-shrink: 0;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.switch-riel {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  background: #d6e6f2;
  transition: background 0.2s ease;
}

.switch-riel::before {
  content: '';
  position: absolute;
  width: 20px;
  height: 20px;
  left: 3px;
  top: 3px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.18);
  transition: transform 0.2s ease;
}

.switch input:checked + .switch-riel {
  background: #123a66;
}

.switch input:checked + .switch-riel::before {
  transform: translateX(20px);
}

.switch input:disabled + .switch-riel {
  opacity: 0.55;
  cursor: not-allowed;
}

.switch.switch-almuerzo input:checked + .switch-riel {
  background: #94a3b8;
}

.switch.switch-almuerzo input:disabled + .switch-riel {
  opacity: 1;
}

.toggle-texto.en-hora-almuerzo span,
.asistencia-almuerzo-estado strong {
  color: #7c3aed;
}

.toggle-texto.en-hora-almuerzo small,
.asistencia-almuerzo-estado small {
  color: #6d28d9;
  font-variant-numeric: tabular-nums;
  font-size: 1.15rem;
  font-weight: 800;
}

.toggle-texto.en-pausa span,
.asistencia-flotante-pausado .asistencia-almuerzo-estado strong {
  color: #f97316;
}

.toggle-texto.en-pausa small,
.asistencia-flotante-pausado .asistencia-almuerzo-estado small {
  color: #ea580c;
}

.asistencia-flotante.asistencia-flotante-almuerzo {
  gap: 10px;
  padding: 8px 14px;
  border-radius: 16px;
}

.asistencia-almuerzo-estado {
  display: grid;
  gap: 2px;
  font-size: 0.82rem;
  line-height: 1.2;
}

:global(ion-toast.aviso-almuerzo) {
  --background: #7c3aed;
  --button-color: #ffffff;
  --color: #ffffff;
}

:global(ion-toast.aviso-pausa) {
  --background: #f97316;
  --button-color: #ffffff;
  --color: #ffffff;
}

/* ── Accesos + tareas ── */
.home-grid-row {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  grid-template-areas: "access tasks";
  gap: 18px;
  align-items: start;
}

.home-grid-row-swapped {
  grid-template-areas: "tasks access";
}

.accesos-card {
  grid-area: access;
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 18px;
  padding: 18px;
  box-shadow: 0 4px 12px rgba(10, 31, 56, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.accesos-toggle {
  align-self: flex-end;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(10, 31, 56, 0.10);
  background: #f5f9fc;
  color: #4a627e;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}

.accesos-toggle.active {
  background: #123a66;
  border-color: #123a66;
  color: #f5f9fc;
}

.acceso-destacado {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  border-radius: 14px;
  border: none;
  background: linear-gradient(135deg, #123a66, #0d2b4e);
  color: #f5f9fc;
  font-weight: 800;
  font-size: 1rem;
  cursor: pointer;
}

.acceso-destacado ion-icon {
  font-size: 20px;
  color: #a9d8ee;
}

.accesos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(142px, 1fr));
  gap: 10px;
}

.acceso-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 10px;
  border-radius: 12px;
  border: 1px solid rgba(10, 31, 56, 0.08);
  background: #f5f9fc;
  color: #0a1f38;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.caja-estado-indicador {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 12px;
  height: 12px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(10, 31, 56, 0.16);
}

.caja-estado-indicador.caja-abierta {
  background: #16a34a;
}

.caja-estado-indicador.caja-cerrada {
  background: #dc2626;
}

.acceso-item:hover {
  background: rgba(18, 58, 102, 0.08);
  transform: translateY(-1px);
}

.acceso-item:disabled {
  cursor: not-allowed;
  filter: grayscale(0.55);
  opacity: 0.48;
  transform: none;
}

.acceso-item:disabled:hover {
  background: #f5f9fc;
}

.turno-finalizado-mensaje {
  color: #b91c1c;
  font-size: 0.78rem;
  font-weight: 800;
  text-align: right;
}

.acceso-item.destacado {
  background: var(--acceso-color, var(--app-shell-header-color, #072346));
  color: #f5f9fc;
  border-color: transparent;
}

.acceso-item.active {
  box-shadow: 0 0 0 2px rgba(18, 58, 102, 0.18);
}

.acceso-item.destacado .acceso-icono,
.acceso-item.destacado .acceso-label {
  color: #f5f9fc;
}

.acceso-icono {
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(18, 58, 102, 0.10);
  color: #123a66;
  display: grid;
  place-items: center;
  font-size: 18px;
}

.ordenes-alerta-badge {
  position: absolute;
  top: -8px;
  right: -10px;
  display: grid;
  min-width: 21px;
  height: 21px;
  place-items: center;
  padding: 0 4px;
  border: 2px solid #f5f9fc;
  border-radius: 999px;
  background: #dc2626;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 900;
  line-height: 1;
  box-shadow: 0 2px 7px rgba(127, 29, 29, 0.28);
}

.ordenes-alerta-badge ion-icon {
  font-size: 13px;
}

.ordenes-alerta-intervencion {
  background: #b91c1c;
}

.acceso-label {
  font-size: 0.82rem;
  font-weight: 700;
}

.acceso-full {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 13px;
  border-radius: 12px;
  border: none;
  background: #0a1f38;
  color: #f5f9fc;
  font-weight: 800;
  font-size: 0.95rem;
  cursor: pointer;
}

/* ── Tareas ── */
.tareas-card {
  grid-area: tasks;
  background: #ffffff;
  position: relative;
  isolation: isolate;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 18px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(10, 31, 56, 0.05);
  min-height: 220px;
}

@property --tareas-borde-angulo-principal {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}

.tareas-card.tareas-con-pendientes::after {
  content: "";
  position: absolute;
  inset: 0;
  padding: 2px;
  border-radius: inherit;
  background: conic-gradient(
    from var(--tareas-borde-angulo-principal),
    transparent 0deg,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 38%, transparent) 18deg,
    var(--app-shell-header-color, #072346) 32deg,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 40%, transparent) 50deg,
    transparent 72deg 360deg
  );
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
  animation: correr-borde-tareas-principal 3s linear infinite;
}

@keyframes correr-borde-tareas-principal {
  to {
    --tareas-borde-angulo-principal: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tareas-card.tareas-con-pendientes::after {
    animation: none;
    background: color-mix(in srgb, var(--app-shell-header-color, #072346) 55%, transparent);
  }
}

.tareas-card.tareas-resaltadas {
  outline: 3px solid #38bdf8;
  outline-offset: 3px;
  animation: brillo-tareas-principal 0.9s ease-in-out 4;
}

.tareas-indicador-mano {
  position: absolute;
  z-index: 2;
  top: 12px;
  right: 24px;
  font-size: 2rem;
  line-height: 1;
  pointer-events: none;
  animation: indicar-tareas 0.55s ease-in-out infinite alternate;
}

@keyframes indicar-tareas {
  to {
    transform: translateY(7px);
  }
}

@keyframes brillo-tareas-principal {
  50% {
    outline-color: #facc15;
    box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.26), 0 0 28px rgba(56, 189, 248, 0.48);
  }
}

.tareas-card.usuario-scroll {
  max-height: 420px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.tareas-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.tareas-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  color: #0a1f38;
  font-size: 1rem;
}

.tareas-title ion-icon {
  color: #d97706;
}

.tareas-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid rgba(10, 31, 56, 0.10);
  background: #f5f9fc;
  color: #123a66;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}

.tareas-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 4px;
  padding: 30px 10px;
  color: #6d829c;
}

.tareas-vacio-icon {
  font-size: 34px;
  color: #a9c3d8;
  margin-bottom: 4px;
}

.tareas-vacio-titulo {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
}

.tareas-vacio-texto {
  margin: 0;
  font-size: 0.88rem;
}

.tareas-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tareas-card.usuario-scroll .tareas-lista {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}

.tarea-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f5f9fc;
  cursor: pointer;
}

.tarea-info {
  flex: 1;
  display: grid;
  gap: 2px;
  color: #0a1f38;
}

.tarea-accion-btn {
  border: 1px solid rgba(18, 58, 102, 0.14);
  background: #ffffff;
  color: #123a66;
  border-radius: 9px;
  padding: 7px 10px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.tarea-accion-btn.reactivar {
  border-color: rgba(180, 83, 9, 0.2);
  background: #fff7ed;
  color: #9a3412;
}

.tarea-accion-btn:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.tarea-texto {
  flex: 1;
  font-size: 0.92rem;
  color: #0a1f38;
  font-weight: 600;
}

.tarea-texto.hecha {
  text-decoration: line-through;
  color: #9fb4c9;
}

.tarea-item.bloqueada {
  cursor: not-allowed;
  opacity: 0.5;
}

.tareas-extra {
  margin: 10px 0 0;
  color: #6d829c;
  font-size: 0.84rem;
  text-align: center;
}

.tarea-borrar {
  border: none;
  background: none;
  color: #9fb4c9;
  cursor: pointer;
  font-size: 16px;
}

/* ── Modales ── */
.modal-home {
  --width: 420px;
  --height: auto;
  --border-radius: 20px;
}

.modal-gasto-shell {
  --width: min(460px, calc(100vw - 28px));
  --border-radius: 24px;
}

.modal-contenido {
  background: #ffffff !important;
  color: #000000 !important;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(10, 31, 56, 0.15);
}

.modal-gasto-contenido {
  gap: 17px;
  padding: 24px;
  border: 1px solid rgba(18, 58, 102, 0.14);
  background: linear-gradient(160deg, #ffffff 0%, #fbfdff 68%, #edf3f9 100%) !important;
  box-shadow: 0 20px 54px rgba(41, 46, 58, 0.2);
}

.modal-gasto-header {
  align-items: center;
  padding-bottom: 15px;
  border-bottom: 1px solid rgba(18, 58, 102, 0.09);
}

.modal-gasto-header .modal-header-left {
  gap: 13px;
}

.modal-gasto-icon {
  width: 48px;
  height: 48px;
  border: 1px solid rgba(18, 58, 102, 0.16);
  border-radius: 15px;
  background: linear-gradient(145deg, #edf4fb, #d7e4f1);
  color: #123a66;
  box-shadow: inset 0 1px 0 #ffffff, 0 5px 13px rgba(18, 58, 102, 0.12);
}

.modal-gasto-contenido .modal-titulo {
  color: #122d49 !important;
  font-size: 1.18rem;
  letter-spacing: -0.02em;
}

.modal-gasto-contenido .modal-subtitulo {
  margin-top: 3px;
  color: #718197 !important;
  font-size: 0.82rem;
}

.modal-gasto-contenido .modal-cerrar {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 11px;
  background: #f3f6f9;
  color: #62758a;
  transition: background 0.18s ease, color 0.18s ease;
}

.modal-gasto-contenido .modal-cerrar:hover {
  background: #e9eef3;
  color: #173b5f;
}

.modal-gasto-campo {
  display: grid;
  gap: 8px;
}

.modal-gasto-contenido .modal-label {
  color: #425b73;
  font-size: 0.72rem;
  letter-spacing: 0.065em;
}

.modal-gasto-monto {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  min-height: 66px;
  padding: 11px 14px;
  border: 1px solid #bdcddd;
  border-radius: 16px;
  background: linear-gradient(110deg, #f2f6fb, #ffffff 72%);
  box-shadow: inset 0 2px 5px rgba(18, 58, 102, 0.05);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.modal-gasto-monto:focus-within {
  border-color: #123a66;
  box-shadow: 0 0 0 4px rgba(18, 58, 102, 0.12);
}

.modal-gasto-monto > span:first-child {
  color: #123a66;
  font-size: 1.25rem;
  font-weight: 800;
}

.modal-gasto-contenido .modal-gasto-monto input {
  box-sizing: border-box;
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  padding: 0;
  background: transparent !important;
  color: #182f47 !important;
  font-size: 1.55rem;
  font-weight: 800;
}

.modal-gasto-contenido .modal-gasto-monto input:focus {
  outline: none;
}

.modal-gasto-moneda {
  padding: 5px 8px;
  border-radius: 8px;
  background: #e8eff7;
  color: #123a66;
  font-size: 0.66rem;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.modal-gasto-contenido .modal-textarea {
  min-height: 96px;
  padding: 12px 13px;
  border: 1px solid #dce4eb;
  border-radius: 14px;
  background: #ffffff;
  color: #182f47 !important;
  font-size: 0.9rem;
  line-height: 1.45;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.modal-gasto-contenido .modal-textarea:focus {
  border-color: #123a66;
  outline: none;
  box-shadow: 0 0 0 4px rgba(18, 58, 102, 0.1);
}

.modal-gasto-ayuda {
  color: #8391a1;
  font-size: 0.72rem;
  line-height: 1.35;
}

.modal-gasto-botones {
  gap: 11px;
  margin-top: 1px;
  padding-top: 14px;
  border-top: 1px solid rgba(18, 58, 102, 0.08);
}

.modal-gasto-botones ion-button {
  min-height: 45px;
  margin: 0;
  font-size: 0.86rem;
  font-weight: 800;
}

.modal-gasto-botones .btn-primario {
  --background: linear-gradient(135deg, #1b4a78, #123a66);
  --background-hover: #0d2b4e;
  --box-shadow: 0 5px 13px rgba(18, 58, 102, 0.2);
}

.modal-gasto-botones .btn-fantasma {
  --background: #ffffff;
  --color: #50667c;
  --border-color: #d7e0e8;
}

@media (max-width: 520px) {
  .modal-gasto-contenido {
    padding: 20px;
  }

  .modal-gasto-botones ion-button {
    font-size: 0.8rem;
  }
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.modal-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.modal-header-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: rgba(18, 58, 102, 0.08);
  color: #123a66;
  display: grid;
  place-items: center;
  font-size: 22px;
}

.modal-titulo {
  margin: 0;
  font-weight: 800;
  color: #000000 !important;
  font-size: 1.1rem;
}

.modal-subtitulo {
  margin: 0;
  font-size: 0.88rem;
  color: #000000 !important;
}

.modal-fecha-miembro {
  margin: 4px 0 0;
  font-size: 0.78rem;
  color: #123a66;
  font-weight: 700;
}

.perfil-error {
  margin: 0;
  padding: 9px 10px;
  border: 1px solid rgba(185, 28, 28, 0.18);
  border-radius: 9px;
  background: #fff5f5;
  color: #b91c1c;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.35;
}

.modal-cerrar {
  border: none;
  background: none;
  color: #9fb4c9;
  font-size: 22px;
  cursor: pointer;
}

.modal-label {
  font-size: 0.8rem;
  font-weight: 800;
  color: #4a627e;
  text-transform: uppercase;
  letter-spacing: 0.06em;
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
  font-size: 1.05rem;
  font-weight: 700;
}

.modal-textarea {
  width: 100%;
  min-height: 70px;
  border-radius: 12px;
  border: 1px solid rgba(10, 31, 56, 0.14);
  padding: 10px 12px;
  font-size: 0.95rem;
  color: #0a1f38;
  resize: none;
  font-family: inherit;
}

.tarea-modal-nota {
  background-color: #ffffff !important;
  color: #0a1f38 !important;
  color-scheme: light;
}

.modal-botones {
  display: flex;
  gap: 10px;
  margin-top: 6px;
}

.modal-botones ion-button {
  flex: 1;
}

.modal-tarea-contenido {
  max-height: 84vh;
  overflow: auto;
}

.modal-tarea-cuerpo {
  display: grid;
  gap: 12px;
}

.tarea-modal-hero {
  display: flex;
  gap: 10px;
  align-items: center;
  background: #f5f9fc;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 12px;
  padding: 10px;
}

.tarea-modal-emoji {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #ffffff;
  font-size: 1.3rem;
}

.tarea-modal-titulo {
  margin: 0;
  color: #0a1f38;
  font-weight: 800;
}

.tarea-modal-meta {
  margin: 2px 0 0;
  color: #6d829c;
  font-size: 0.85rem;
}

.tarea-modal-bloque {
  display: grid;
  gap: 7px;
}

.tarea-modal-descripcion {
  margin: 0;
  white-space: pre-line;
  background: #f8fbfe;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 10px;
  padding: 10px 12px;
  color: #123a66;
  font-size: 0.9rem;
  line-height: 1.45;
}

.tarea-modal-botones {
  margin-top: 4px;
}

.btn-primario {
  --background: #123a66;
  --background-hover: #0d2b4e;
  --color: #f5f9fc;
  --border-radius: 12px;
  font-weight: 700;
}

.tarea-modal-botones .btn-primario {
  --background: linear-gradient(
    135deg,
    var(--app-shell-header-color, #081a30),
    color-mix(in srgb, var(--app-shell-header-color, #081a30) 82%, #000000)
  );
  --color: var(--app-shell-header-text-color, #ffffff);
  --background-hover: color-mix(in srgb, var(--app-shell-header-color, #081a30) 72%, #000000);
  --background-activated: color-mix(in srgb, var(--app-shell-header-color, #081a30) 64%, #000000);
  --box-shadow: 0 5px 13px color-mix(in srgb, var(--app-shell-header-color, #081a30) 24%, transparent);
}

.btn-fantasma {
  --background: transparent;
  --color: #123a66;
  --border-radius: 12px;
  --border-width: 1px;
  --border-style: solid;
  --border-color: rgba(18, 58, 102, 0.25);
  font-weight: 700;
}

/* ── Responsive: SOLO se toca este bloque para el nuevo diseño móvil ── */
@media (max-width: 900px) {
  .alerta-turno-antiguo-movil {
    display: flex;
    width: 100%;
    margin: 12px 0 0;
    box-sizing: border-box;
  }

  .home-banner-mobile {
    position: relative; /* necesario para posicionar el botón absoluto */
  }

  .home-banner-mobile-notificaciones-container {
    position: relative;
  }

  .home-banner-mobile-recargar {
  position: absolute;
  right: 18px;   /* antes: left: 18px */
  bottom: 14px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0);
  background: rgba(255, 255, 255, 0);
  color: #eaf4fa;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  cursor: pointer;
  transition: background 0.18s ease, transform 0.18s ease;
}

  .home-banner-mobile-recargar:hover,
  .home-banner-mobile-recargar:focus-visible {
    background: rgba(255, 255, 255, 0.24);
    transform: translateY(-1px);
    outline: none;
  }

  .home-banner-mobile-recargar:disabled {
    opacity: 0.7;
    cursor: not-allowed;
  }

  .home-banner-mobile-recargar ion-icon.girando {
    animation: sali-girar-recarga 0.9s linear infinite;
  }

  @keyframes sali-girar-recarga {
    to { transform: rotate(360deg); }
  }

  .asistente-pc {
    display: none;
  }

  .perfil-acceso-desktop {
    display: none;
  }

  /* Encabezado móvil: logo + saludo + reloj, reemplaza el banner viejo */
  .home-banner-mobile {
    display: flex;
    flex-direction: column;
    gap: 14px;
    background: linear-gradient(160deg, #0a1f38 0%, #0d2b4e 55%, #123a66 100%);
    margin: -18px -18px 0;
    padding: 18px 18px 26px;
  }

  .home-banner-mobile-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .home-banner-mobile-actions {
    display: flex;
    align-items: center;
    gap: 9px;
  }

  .home-banner-mobile-notificaciones {
    position: relative;
    min-width: 40px;
    height: 40px;
    padding: 0;
    border: 2px solid rgba(255, 255, 255, 0.42);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.2);
    color: white;
    font-size: 1.3rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .home-banner-mobile-notificaciones:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: scale(1.05);
  }

  .notificaciones-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    background: #dc2626;
    color: white;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid white;
  }

  .home-banner-mobile-notificaciones-container {
    position: relative;
  }

  .notificacion-menu {
    position: absolute;
    top: calc(100% + 12px);
    right: 0;
    min-width: 220px;
    background: linear-gradient(135deg, rgba(8, 16, 28, 0.98) 0%, rgba(13, 43, 78, 0.98) 100%);
    border: 2px solid rgba(79, 179, 224, 0.4);
    border-radius: 18px;
    backdrop-filter: blur(16px);
    padding: 10px 0;
    z-index: 1000;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5), 0 4px 12px rgba(79, 179, 224, 0.2);
    animation: fadeInDown 0.3s ease;
  }

  @keyframes fadeInDown {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .notificacion-menu-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 18px;
    border: none;
    background: transparent;
    color: #eaf4fa;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    text-align: left;
    border-radius: 12px;
    margin: 2px 8px;
  }

  .notificacion-menu-item:hover {
    background: linear-gradient(135deg, rgba(79, 179, 224, 0.2) 0%, rgba(79, 179, 224, 0.1) 100%);
    color: #4fb3e0;
    transform: translateX(-2px);
    box-shadow: 0 4px 12px rgba(79, 179, 224, 0.2);
  }

  .notificacion-menu-item-peligro {
    color: #f7a6a6;
  }

  .notificacion-menu-item-peligro:hover {
    background: linear-gradient(135deg, rgba(220, 38, 38, 0.2) 0%, rgba(220, 38, 38, 0.1) 100%);
    color: #fecaca;
    box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
  }

  .notificacion-menu-item ion-icon {
    font-size: 20px;
  }

  .notificacion-menu-burbuja {
    margin-left: auto;
    padding: 4px 10px;
    background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
    color: white;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 700;
    border: 2px solid rgba(255, 255, 255, 0.2);
    box-shadow: 0 2px 8px rgba(220, 38, 38, 0.4);
  }

/* Estilos para modal de notificaciones */
.modal-notificaciones-grande {
  --width: min(760px, 94vw);
  --height: auto;
  --max-height: 85vh;
  --border-radius: 24px;
  --background: #ffffff;
}

.modal-notificaciones-contenido {
  height: auto;
  max-height: 85vh;
  overflow-y: auto;
  padding: 0;
  border-radius: 24px;
  background: #ffffff !important;
  color: #000000 !important;
}

.modal-notificaciones-contenido > .modal-header {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 28px 32px 24px;
  background: #ffffff !important;
  color: #000000 !important;
  border-bottom: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 24px 24px 0 0;
  box-shadow: 0 4px 20px rgba(10, 31, 56, 0.08);
}

.notificaciones-contenido {
  padding: 16px;
  position: relative;
}

.lavanderia-watermark {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.watermark-icon {
  position: absolute;
  opacity: 0.08;
  font-size: 80px;
  color: #124c63;
}

.watermark-icon-1 {
  top: 10%;
  left: 5%;
  transform: rotate(-15deg);
}

.watermark-icon-2 {
  top: 20%;
  right: 10%;
  transform: rotate(20deg);
}

.watermark-icon-3 {
  top: 50%;
  left: 15%;
  transform: rotate(-10deg);
}

.watermark-icon-4 {
  top: 60%;
  right: 5%;
  transform: rotate(15deg);
}

.watermark-icon-5 {
  bottom: 20%;
  left: 30%;
  transform: rotate(-5deg);
}

.watermark-icon-6 {
  bottom: 15%;
  right: 25%;
  transform: rotate(10deg);
}

.notificaciones-lista,
.notificaciones-vacio {
  position: relative;
  z-index: 1;
  padding: 20px;
}

.notificaciones-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 30px;
  gap: 20px;
  color: #000000 !important;
  background: #ffffff !important;
}

.notificaciones-vacio-icon {
  font-size: 56px;
  color: #4fb3e0 !important;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 0.6;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.05);
  }
}

.notificaciones-vacio-texto {
  margin: 0;
  font-size: 16px;
  color: #000000 !important;
  font-weight: 600;
}

.notificaciones-lista {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.notificacion-item {
  padding: 18px;
  background: #ffffff !important;
  color: #000000 !important;
  border: 2px solid rgba(79, 179, 224, 0.2);
  border-radius: 18px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(10, 31, 56, 0.1);
}

.notificacion-item:hover {
  background: #ffffff !important;
  color: #000000 !important;
  border-color: rgba(79, 179, 224, 0.4);
  transform: translateY(-3px);
  box-shadow: 0 8px 24px rgba(79, 179, 224, 0.2);
}

.notificacion-item.no-leida {
  background: #ffffff !important;
  color: #000000 !important;
  border-color: rgba(79, 179, 224, 0.5);
  border-left: 5px solid #4fb3e0;
  box-shadow: 0 6px 20px rgba(79, 179, 224, 0.25);
}

.notificacion-item.tipo-success {
  border-left: 5px solid #16a34a;
}

.notificacion-item.tipo-warning {
  border-left: 5px solid #d97706;
}

.notificacion-item.tipo-error {
  border-left: 5px solid #dc2626;
}

.notificacion-item.tipo-info {
  border-left: 5px solid #4fb3e0;
}

.notificacion-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.notificacion-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notificacion-tipo-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.icono-success {
  background: linear-gradient(135deg, rgba(22, 163, 74, 0.25) 0%, rgba(22, 163, 74, 0.15) 100%);
  color: #16a34a;
  box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
}

.icono-warning {
  background: linear-gradient(135deg, rgba(217, 119, 6, 0.25) 0%, rgba(217, 119, 6, 0.15) 100%);
  color: #d97706;
  box-shadow: 0 4px 12px rgba(217, 119, 6, 0.3);
}

.icono-error {
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.25) 0%, rgba(220, 38, 38, 0.15) 100%);
  color: #dc2626;
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3);
}

.icono-info {
  background: linear-gradient(135deg, rgba(79, 179, 224, 0.25) 0%, rgba(79, 179, 224, 0.15) 100%);
  color: #4fb3e0;
  box-shadow: 0 4px 12px rgba(79, 179, 224, 0.3);
}

.notificacion-titulo {
  font-size: 16px;
  font-weight: 700;
  color: #000000 !important;
}

.notificacion-fecha {
  font-size: 12px;
  color: #000000 !important;
  font-weight: 600;
  background: #f0f0f0 !important;
  padding: 4px 10px;
  border-radius: 10px;
}

.notificacion-mensaje {
  margin: 10px 0;
  font-size: 14px;
  color: #000000 !important;
  line-height: 1.6;
}

.notificacion-mensaje img {
  cursor: pointer;
  transition: transform 0.2s ease;
  border-radius: 8px;
  max-width: 100%;
}

.notificacion-mensaje img:hover {
  transform: scale(1.02);
}

.notificacion-autor {
  margin: 6px 0 0;
  font-size: 12px;
  color: #000000 !important;
  font-style: italic;
  font-weight: 600;
}

.notificacion-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(79, 179, 224, 0.15);
}

.btn-ampliar-imagen {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  background: linear-gradient(135deg, #4fb3e0, #22d3ee);
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 2px 8px rgba(79, 179, 224, 0.3);
}

.btn-ampliar-imagen:hover {
  background: linear-gradient(135deg, #22d3ee, #0ea5e9);
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(34, 211, 238, 0.4);
}

.btn-ampliar-imagen ion-icon {
  font-size: 1.2rem;
}

.notificacion-acciones {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.notificacion-marcar-leida {
  padding: 8px 16px;
  background: linear-gradient(135deg, #4fb3e0 0%, #3ba8cc 100%);
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(79, 179, 224, 0.3);
}

.notificacion-marcar-leida:hover {
  background: linear-gradient(135deg, #3ba8cc 0%, #2d8db5 100%);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(79, 179, 224, 0.4);
}

.notificacion-eliminar {
  padding: 8px 12px;
  background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
  color: #dc2626;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
}

.notificacion-eliminar:hover {
  background: linear-gradient(135deg, #fecaca 0%, #fca5a5 100%);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(220, 38, 38, 0.3);
}

  .home-banner-mobile-help {
    min-height: 40px;
    padding: 0 10px;
    border: 1px solid rgba(255, 255, 255, 0.42);
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.14);
    color: #eaf4fa;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.76rem;
    font-weight: 800;
    cursor: pointer;
  }

  .home-banner-mobile-help ion-icon {
    font-size: 19px;
  }

  .home-banner-mobile-logo {
    width: 70px;
    height: 70px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }

  .home-banner-mobile-logo img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .home-banner-mobile-user {
    border: 2px solid rgba(255, 255, 255, 0.42);
    padding: 0;
    cursor: pointer;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.14);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #eaf4fa;
    font-size: 23px;
    flex-shrink: 0;
    transition: background 0.18s ease, transform 0.18s ease;
  }

  .home-banner-mobile-user:hover,
  .home-banner-mobile-user:focus-visible {
    background: rgba(255, 255, 255, 0.24);
    transform: translateY(-1px);
    outline: none;
  }

  .home-banner-mobile-saludo {
    margin: 0;
  }

  .saludo-texto {
    margin: 0;
    font-size: 0.82rem;
    color: #9fc3e0;
    font-weight: 600;
  }

  .saludo-nombre {
    margin: 2px 0 0;
    font-size: 1.25rem;
    font-weight: 800;
    color: #f5f9fc;
  }

  .home-banner-mobile-reloj {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }

  .reloj-hora {
    font-size: 2.4rem;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: #f5f9fc;
  }

  .reloj-fecha {
    font-size: 0.82rem;
    color: #9fc3e0;
    font-weight: 600;
  }

  .aviso-turno-requerido {
    align-items: flex-start;
    flex-direction: column;
  }

  .aviso-turno-requerido button {
    width: 100%;
  }



  /* Tarjeta de asistencia integrada en el flujo (reemplaza el botón flotante) */
  .asistencia-card {
    display: flex;
    margin-top: -18px;
    position: relative;
    z-index: 2;
    border-radius: 16px;
    box-shadow: 0 10px 26px rgba(10, 31, 56, 0.14);
  }

  .card-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .card-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.78rem;
    font-weight: 800;
    color: #6d829c;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .toggle-fila.asistencia-unica {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .asistencia-icono {
    width: 38px;
    height: 38px;
    border-radius: 11px;
    background: rgba(18, 58, 102, 0.08);
    color: #123a66;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 19px;
    flex-shrink: 0;
  }

  .toggle-texto {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
  }

  .toggle-texto span {
    font-size: 0.92rem;
    font-weight: 700;
    color: #0a1f38;
  }

  .toggle-texto small {
    font-size: 0.78rem;
    color: #6d829c;
  }

  /* El botón flotante deja de mostrarse en móvil: su función ya la cubre la tarjeta de arriba */
  .asistencia-flotante {
    display: none;
  }

  .home-grid-row {
    grid-template-columns: 1fr;
    grid-template-areas: "access" "tasks";
  }

  .home-grid-row.home-grid-row-swapped {
    grid-template-areas: "tasks" "access";
  }

  /* Accesos: grid compacto de 3 columnas con icono en chip de color */
  .accesos-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .acceso-item {
    padding: 12px 6px;
    border-radius: 14px;
    gap: 6px;
  }

  .acceso-icono {
    width: 36px;
    height: 36px;
    font-size: 18px;
  }

  .acceso-label {
    font-size: 0.72rem;
    text-align: center;
    line-height: 1.2;
  }

  /* Tareas: lista más compacta */
  .tareas-card {
    padding: 16px;
    border-radius: 16px;
  }

  .tarea-item {
    padding: 9px 10px;
  }

  .tarea-texto {
    font-size: 0.86rem;
  }

  .home-banner {
    margin: -18px -18px 0;
    padding: 16px 18px 22px;
  }

  .banner-reloj {
    font-size: 2.6rem;
  }

  .home-page {
    padding-bottom: 32px;
  }

  .home-body {
    padding-top: 14px;
  }
}

.acceso-icono {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--acceso-color, #123a66) 14%, white);
  color: var(--acceso-color, #123a66);
  display: grid;
  place-items: center;
  font-size: 19px;
  transition: transform 0.15s ease, background 0.15s ease;
}

.acceso-item:hover .acceso-icono {
  transform: scale(1.08) rotate(-2deg);
}

.acceso-item.destacado {
  background: var(--acceso-color, var(--app-shell-header-color, #072346));
  color: #f5f9fc;
  border-color: transparent;
}

.acceso-item.destacado .acceso-icono {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.acceso-item.destacado .acceso-label {
  color: #f5f9fc;
}

/* ── Estilos para modales de problemas y avisos ── */
.modal-problema-reportar {
  --width: min(480px, 92vw);
  --height: auto;
  --max-height: 85vh;
  --border-radius: 24px;
  --background: #ffffff;
}

.modal-problema-reportar-contenido {
  height: auto;
  max-height: 85vh;
  overflow-y: auto;
  padding: 0;
  border-radius: 24px;
  background: #ffffff !important;
  color: #000000 !important;
}

.modal-problemas-grande {
  --width: min(620px, 94vw);
  --height: auto;
  --max-height: 86vh;
  --border-radius: 24px;
  --background: #ffffff;
}

.modal-problemas-contenido {
  height: auto;
  max-height: 86vh;
  overflow-y: auto;
  padding: 0;
  border-radius: 24px;
  background: #ffffff !important;
  color: #000000 !important;
}

.problemas-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 30px;
  text-align: center;
  background: #ffffff !important;
  color: #000000 !important;
  border-radius: 20px;
  margin: 20px;
}

.problemas-vacio-icon {
  font-size: 64px;
  color: #4fb3e0;
  margin-bottom: 20px;
  animation: bounce 2s ease-in-out infinite;
}

@keyframes bounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

.problemas-vacio-texto {
  font-size: 1rem;
  color: #6d829c;
  margin: 0;
  font-weight: 600;
}

.problemas-lista {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
}

.problema-item {
  padding: 20px;
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 20px;
  background: #ffffff !important;
  color: #000000 !important;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4px 16px rgba(10, 31, 56, 0.08);
  position: relative;
  overflow: hidden;
}

.problema-item::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, #4fb3e0 0%, #3ba8cc 100%);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.problema-item:hover::before {
  opacity: 1;
}

.problema-item:hover {
  background: #ffffff !important;
  color: #000000 !important;
  border-color: rgba(79, 179, 224, 0.4);
  transform: translateY(-4px) scale(1.02);
  box-shadow: 0 12px 32px rgba(79, 179, 224, 0.2);
}

.problema-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  gap: 12px;
}

.problema-tema {
  font-size: 1.05rem;
  font-weight: 700;
  color: #000000 !important;
  flex: 1;
}

.problema-fecha {
  font-size: 0.85rem;
  color: #000000 !important;
  font-weight: 600;
  background: #f0f0f0 !important;
  padding: 6px 12px;
  border-radius: 12px;
  white-space: nowrap;
}

.problema-detalles {
  font-size: 0.92rem;
  color: #000000 !important;
  margin: 12px 0;
  line-height: 1.6;
  font-weight: 500;
}

.problema-acciones {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.problema-accion {
  padding: 10px 18px;
  background: linear-gradient(135deg, #4fb3e0 0%, #3ba8cc 100%);
  color: white;
  border: none;
  border-radius: 14px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.3);
  flex: 1;
  min-width: 120px;
}

.problema-accion:hover {
  background: linear-gradient(135deg, #3ba8cc 0%, #2d8db5 100%);
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(79, 179, 224, 0.4);
}

.problema-eliminar {
  background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
  color: #dc2626;
  box-shadow: 0 4px 16px rgba(220, 38, 38, 0.3);
}

.problema-eliminar:hover {
  background: linear-gradient(135deg, #fecaca 0%, #fca5a5 100%);
  box-shadow: 0 8px 24px rgba(220, 38, 38, 0.4);
}

.modal-aviso-grande {
  --width: min(720px, 94vw);
  --height: auto;
  --max-height: 92vh;
  --border-radius: 24px;
  --background: #ffffff;
}

.modal-aviso-contenido {
  height: auto;
  max-height: 92vh;
  overflow-y: auto;
  padding: 0;
  border-radius: 24px;
  background: #ffffff !important;
  color: #000000 !important;
}

.aviso-editor-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.aviso-html-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px;
  background: #f5f5f5 !important;
  color: #000000 !important;
  border: 2px solid rgba(79, 179, 224, 0.2);
  border-radius: 18px;
  align-items: center;
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.1);
}

.html-toolbar-btn {
  padding: 10px 16px;
  background: #ffffff !important;
  color: #000000 !important;
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 12px;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 700;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.08);
  min-height: 40px;
}

.html-toolbar-btn:hover {
  background: #f0f0f0 !important;
  color: #000000 !important;
  border-color: #4fb3e0;
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(79, 179, 224, 0.25);
}

.imagen-btn {
  background: linear-gradient(135deg, #4fb3e0, #22d3ee) !important;
  color: white !important;
  border-color: #4fb3e0 !important;
  font-size: 1rem;
  padding: 10px 14px;
  min-height: 40px;
}

.imagen-btn:hover {
  background: linear-gradient(135deg, #22d3ee, #0ea5e9) !important;
  border-color: #22d3ee !important;
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(34, 211, 238, 0.35);
}

.color-picker-wrapper {
  position: relative;
  width: 40px;
  height: 40px;
}

.color-picker-input {
  width: 100%;
  height: 100%;
  border: 2px solid rgba(79, 179, 224, 0.2);
  border-radius: 12px;
  cursor: pointer;
  padding: 0;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.1);
}

.color-picker-input:hover {
  border-color: #4fb3e0;
  transform: scale(1.1) rotate(5deg);
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.3);
}

.editor-textarea {
  min-height: 180px;
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 18px;
  padding: 20px;
  font-size: 1rem;
  line-height: 1.7;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 4px 16px rgba(10, 31, 56, 0.08);
}

.editor-textarea:focus {
  outline: none;
  border-color: #4fb3e0;
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 8px 32px rgba(79, 179, 224, 0.2);
  transform: scale(1.01);
}

.aviso-preview-column {
  margin-top: 16px;
}

.preview-label {
  font-size: 0.9rem;
  font-weight: 700;
  color: #6d829c;
  margin: 0 0 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.preview-content {
  padding: 20px;
  background: #ffffff !important;
  color: #000000 !important;
  border: 2px solid rgba(79, 179, 224, 0.25);
  border-radius: 18px;
  font-size: 0.95rem;
  line-height: 1.6;
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.1);
}

.preview-content-grande {
  min-height: 100px;
}

.preview-imagen-container {
  margin-top: 12px;
  position: relative;
  display: inline-block;
}

.preview-imagen-container.preview-video-container {
  display: block;
  width: min(100%, 360px);
}

.preview-imagen {
  max-width: 100%;
  max-height: 200px;
  border-radius: 12px;
  border: 2px solid rgba(79, 179, 224, 0.25);
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.1);
}

.preview-video-player {
  display: block;
  width: min(100%, 360px);
  max-height: 200px;
  aspect-ratio: 16 / 9;
  border: 2px solid rgba(79, 179, 224, 0.25);
  border-radius: 12px;
  background: #111827;
}

.video-embed-viewport {
  position: relative;
  isolation: isolate;
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 12px;
  background: #111827;
}

.video-embed-viewport iframe {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  max-height: none;
  border: 0;
}

.video-embed-viewport.preview-video-embed {
  width: 100%;
}

.video-embed-viewport.drive-video-viewport .drive-video-frame {
  position: absolute;
  top: -48px;
  left: 0;
  width: 100%;
  height: calc(100% + 48px);
  max-height: none;
  aspect-ratio: auto;
  border: 0;
}

.video-fullscreen-button {
  position: absolute;
  z-index: 10;
  top: 10px;
  right: 10px;
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  cursor: pointer;
  pointer-events: auto;
}

.video-fullscreen-button ion-icon {
  font-size: 1.25rem;
}

.video-fullscreen-button:hover {
  background: rgba(15, 23, 42, 0.94);
}

.video-fullscreen-overlay {
  position: fixed;
  z-index: 2147483647;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: #000000;
}

.video-fullscreen-player {
  display: block;
  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  border: 0;
  background: #000000;
  object-fit: contain;
}

.video-fullscreen-drive .video-fullscreen-player {
  position: absolute;
  top: -48px;
  height: calc(100% + 48px);
}

.video-fullscreen-close {
  position: absolute;
  z-index: 2;
  top: 16px;
  right: 16px;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.68);
  color: #ffffff;
  cursor: pointer;
}

.video-fullscreen-close ion-icon {
  font-size: 1.5rem;
}

.preview-imagen-eliminar {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 24px;
  height: 24px;
  background: #ef4444;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
  transition: all 0.2s ease;
}

.preview-imagen-eliminar:hover {
  background: #dc2626;
  transform: scale(1.1);
}

.imagen-btn {
  position: relative;
}

.imagen-url-preview {
  margin-top: 16px;
  position: relative;
  display: inline-block;
  width: 100%;
}

.preview-info-text {
  font-size: 0.85rem;
  font-weight: 600;
  color: #6d829c;
  margin: 0 0 8px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.preview-error-text {
  font-size: 0.9rem;
  color: #ef4444;
  margin: 8px 0;
  font-weight: 500;
}

.imagen-url-preview-img {
  max-width: 100%;
  max-height: 300px;
  border-radius: 12px;
  border: 2px solid rgba(79, 179, 224, 0.25);
  box-shadow: 0 4px 16px rgba(79, 179, 224, 0.1);
  display: block;
}

.imagen-url-preview-video {
  display: block;
  width: 100%;
  max-height: 300px;
  aspect-ratio: 16 / 9;
  border: 2px solid rgba(79, 179, 224, 0.25);
  border-radius: 12px;
  background: #111827;
}

.imagen-url-preview-eliminar {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 24px;
  height: 24px;
  background: #ef4444;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
  transition: all 0.2s ease;
}

.imagen-url-preview-eliminar:hover {
  background: #dc2626;
  transform: scale(1.1);
}

.notificacion-imagen-container {
  margin-top: 12px;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid rgba(79, 179, 224, 0.15);
  position: relative;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.notificacion-imagen-container:hover {
  transform: scale(1.02);
}

.notificacion-video-container {
  margin-top: 12px;
  overflow: hidden;
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 12px;
  background: #111827;
}

.notificacion-imagen {
  width: 100%;
  max-height: 300px;
  object-fit: cover;
  display: block;
}

.aviso-video-player {
  display: block;
  width: 100%;
  max-height: 300px;
  aspect-ratio: 16 / 9;
  border: 0;
  background: #111827;
}

.notificacion-imagen-lupa {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 48px;
  height: 48px;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  pointer-events: none;
}

.notificacion-imagen-lupa ion-icon {
  font-size: 1.4rem;
}

.notificacion-imagen-container:hover .notificacion-imagen-lupa {
  background: rgba(0, 0, 0, 0.8);
  transform: translate(-50%, -50%) scale(1.1);
}

.modal-imagen-grande {
  --width: 100vw;
  --height: 100vh;
  --max-width: 100vw;
  --max-height: 100vh;
  --border-radius: 0;
  --backdrop-opacity: 0.95;
  --background: rgba(0, 0, 0, 0.9);
}

.modal-imagen-grande-contenido {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.95);
  position: relative;
}

.modal-cerrar-imagen-grande {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 50px;
  height: 50px;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  border: 2px solid rgba(255, 255, 255, 0.5);
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  z-index: 10;
}

.modal-cerrar-imagen-grande:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: white;
  transform: scale(1.1);
}

.modal-cerrar-imagen-grande ion-icon {
  font-size: 1.5rem;
}

.imagen-grande {
  max-width: 90vw;
  max-height: 90vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
}

.btn-agregar-imagen {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 12px 20px;
  background: linear-gradient(135deg, #4fb3e0, #22d3ee);
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(79, 179, 224, 0.3);
}

.btn-agregar-imagen:hover {
  background: linear-gradient(135deg, #22d3ee, #0ea5e9);
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(34, 211, 238, 0.4);
}

.btn-agregar-imagen ion-icon {
  font-size: 1.2rem;
}

.modal-imagen-url {
  --width: min(480px, 90vw);
  --height: auto;
  --max-height: 80vh;
  --border-radius: 20px;
  --backdrop-opacity: 0.6;
  --background: rgba(0, 0, 0, 0.4);
}

.modal-imagen-url-contenido {
  max-width: 480px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 20px;
  background: #ffffff;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
}

/* Estilos modernos para inputs y textareas en modales */
.modal-input-moderno {
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 14px;
  padding: 14px 18px;
  font-size: 1rem;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.08);
}

.modal-input-moderno:focus {
  outline: none;
  border-color: #4fb3e0;
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 4px 20px rgba(79, 179, 224, 0.2);
  transform: scale(1.01);
}

.modal-input-moderno::placeholder {
  color: #666666 !important;
  font-weight: 500;
}

.modal-textarea-moderna {
  border: 2px solid rgba(79, 179, 224, 0.15);
  border-radius: 14px;
  padding: 16px;
  font-size: 1rem;
  line-height: 1.6;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 2px 8px rgba(10, 31, 56, 0.08);
  min-height: 120px;
  resize: vertical;
}

.modal-textarea-moderna:focus {
  outline: none;
  border-color: #4fb3e0;
  background: #ffffff !important;
  color: #000000 !important;
  box-shadow: 0 4px 20px rgba(79, 179, 224, 0.2);
  transform: scale(1.01);
}

.modal-textarea-moderna::placeholder {
  color: #666666 !important;
  font-weight: 500;
}

.modal-header-icon-problema {
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.15) 0%, rgba(220, 38, 38, 0.05) 100%);
  color: #dc2626;
  box-shadow: 0 4px 16px rgba(220, 38, 38, 0.2);
}

/* Responsive para móviles y tablets */
@media (max-width: 768px) {
  .modal-problema-reportar {
    --width: 95vw;
    --border-radius: 20px;
  }

  .modal-problemas-grande {
    --width: 95vw;
    --border-radius: 20px;
  }

  .modal-aviso-grande {
    --width: 95vw;
    --border-radius: 20px;
  }

  .modal-problema-reportar-contenido,
  .modal-problemas-contenido,
  .modal-aviso-contenido {
    padding: 16px;
  }

  .problemas-lista {
    padding: 16px;
    gap: 12px;
  }

  .problema-item {
    padding: 16px;
    border-radius: 16px;
  }

  .problema-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .problema-fecha {
    align-self: flex-start;
  }

  .problema-acciones {
    flex-direction: column;
    gap: 8px;
  }

  .problema-accion {
    width: 100%;
    min-width: auto;
  }

  .aviso-html-toolbar {
    padding: 10px;
    gap: 6px;
  }

  .html-toolbar-btn {
    padding: 8px 12px;
    font-size: 0.8rem;
    min-height: 36px;
  }

  .imagen-btn {
    background: linear-gradient(135deg, #4fb3e0, #22d3ee) !important;
    color: white !important;
    border-color: #4fb3e0 !important;
    font-size: 1rem;
    padding: 10px 14px;
    min-height: 40px;
  }

  .imagen-btn:hover {
    background: linear-gradient(135deg, #22d3ee, #0ea5e9) !important;
    border-color: #22d3ee !important;
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(34, 211, 238, 0.35);
  }

  .color-picker-wrapper {
    width: 36px;
    height: 36px;
  }

  .editor-textarea {
    min-height: 150px;
    padding: 16px;
    font-size: 0.95rem;
  }

  .modal-input-moderno,
  .modal-textarea-moderna {
    padding: 12px 16px;
    font-size: 0.95rem;
  }

  .modal-textarea-moderna {
    min-height: 100px;
  }
}

@media (min-width: 769px) and (max-width: 1024px) {
  .modal-problema-reportar {
    --width: min(550px, 90vw);
  }

  .modal-problemas-grande {
    --width: min(650px, 90vw);
  }

  .modal-aviso-grande {
    --width: min(750px, 90vw);
  }

  .problema-item {
    padding: 18px;
  }

  .problema-acciones {
    gap: 10px;
  }

  .aviso-html-toolbar {
    padding: 12px;
  }
}

.tareas-card {
  padding: clamp(14px, 1.7vw, 20px);
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 14%, #ffffff);
  border-radius: 22px;
  background: linear-gradient(
    155deg,
    #ffffff,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 3%, #ffffff)
  );
  box-shadow: 0 12px 28px rgba(10, 31, 56, 0.075);
}

.tareas-header {
  gap: 14px;
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 12%, #ffffff);
}

.tareas-title {
  min-width: 0;
  gap: 12px;
}

.tareas-icono {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  place-items: center;
  border-radius: 14px;
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 10%, #ffffff);
  color: var(--app-shell-header-color, #072346);
}

.tareas-icono ion-icon {
  color: var(--app-shell-header-color, #072346);
  font-size: 21px;
}

.tareas-title-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.tareas-titulo-texto {
  color: #123a66;
  font-size: 1.08rem;
  font-weight: 900;
  line-height: 1.15;
}

.tareas-sub {
  color: #71849a;
  font-size: 0.73rem;
  font-weight: 600;
}

.tareas-btn {
  min-height: 42px;
  padding: 0 15px;
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 18%, #ffffff);
  border-radius: 12px;
  background: var(--app-shell-header-color, #072346);
  box-shadow: 0 5px 13px color-mix(in srgb, var(--app-shell-header-color, #072346) 19%, transparent);
  color: var(--app-shell-header-text-color, #ffffff);
  font-weight: 800;
  transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
}

.tareas-btn:hover {
  transform: translateY(-1px);
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 84%, #000000);
  box-shadow: 0 8px 17px color-mix(in srgb, var(--app-shell-header-color, #072346) 24%, transparent);
}

.tareas-btn:focus-visible,
.tarea-accion-btn:focus-visible,
.tareas-extra:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 30%, #ffffff);
  outline-offset: 2px;
}

.tareas-lista {
  gap: 10px;
}

.tareas-card.usuario-scroll .tareas-lista {
  scrollbar-color: color-mix(in srgb, var(--app-shell-header-color, #072346) 28%, #ffffff) transparent;
  scrollbar-width: thin;
}

.tarea-item {
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid rgba(18, 58, 102, 0.09);
  border-left: 4px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 48%, #ffffff);
  border-radius: 14px;
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 3%, #ffffff);
  box-shadow: 0 3px 9px rgba(10, 31, 56, 0.035);
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}

.tarea-item:hover:not(.bloqueada) {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--app-shell-header-color, #072346) 22%, #ffffff);
  box-shadow: 0 7px 16px rgba(10, 31, 56, 0.075);
}

.tarea-item.completada {
  border-left-color: #42a477;
  background: linear-gradient(100deg, #f3fbf6, #ffffff);
}

.tarea-info {
  min-width: 0;
  gap: 4px;
}

.tarea-info small {
  color: #71849a;
  font-size: 0.74rem;
  font-weight: 600;
}

.tarea-texto {
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.tarea-accion-btn {
  flex: 0 0 auto;
  padding: 8px 11px;
  border-color: color-mix(in srgb, var(--app-shell-header-color, #072346) 20%, #ffffff);
  border-radius: 10px;
  color: var(--app-shell-header-color, #072346);
  font-weight: 800;
  transition: background 150ms ease, transform 150ms ease;
}

.tarea-accion-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 8%, #ffffff);
}

.tareas-vacio {
  min-height: 145px;
  border: 1px dashed color-mix(in srgb, var(--app-shell-header-color, #072346) 22%, #ffffff);
  border-radius: 16px;
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 3%, #ffffff);
}

.tareas-vacio-icon {
  color: color-mix(in srgb, var(--app-shell-header-color, #072346) 42%, #ffffff);
}

.tareas-extra {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 16%, #ffffff);
  border-radius: 10px;
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 5%, #ffffff);
  color: var(--app-shell-header-color, #072346);
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background 150ms ease, border-color 150ms ease;
}

.tareas-extra:hover {
  border-color: color-mix(in srgb, var(--app-shell-header-color, #072346) 28%, #ffffff);
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 9%, #ffffff);
}

@media (max-width: 560px) {
  .tareas-header {
    align-items: center;
    gap: 10px;
  }

  .tareas-title {
    flex: 1 1 140px;
  }

  .tareas-btn {
    min-height: 40px;
    padding: 0 11px;
    font-size: 0.74rem;
  }

  .tarea-item {
    gap: 8px;
    padding: 11px;
  }
}

@media (max-width: 380px) {
  .tareas-header {
    align-items: stretch;
    flex-direction: column;
  }

  .tareas-btn {
    justify-content: center;
  }
}
</style>
