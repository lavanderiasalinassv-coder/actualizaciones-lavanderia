<template>
  <AppShell>
    <div class="horarios-page">
      <div v-if="esAdministrador" class="config-card calendario-admin-card">
        <div class="card-header-row calendario-admin-header">
          <div class="calendario-admin-acciones">
            <div class="calendario-controles">
              <button :class="{ active: vistaCalendario === 'semana' }" @click="vistaCalendario = 'semana'">Semana</button>
              <button :class="{ active: vistaCalendario === 'mes' }" @click="vistaCalendario = 'mes'">Mes</button>
            </div>
            <button class="btn-ver-horario" type="button" @click="abrirHorarioPersonalAdmin">
              <ion-icon :icon="calendarClearOutline" />
              Calabrio
            </button>
            <button class="btn-programar btn-programar-esquina" @click="abrirModalHorario">
              <ion-icon :icon="addOutline" />
              Programar semana
            </button>
            <button
              class="btn-descargar-horario-pdf"
              type="button"
              :disabled="generandoHorarioPdf"
              title="Descargar horario mensual en PDF"
              @click="descargarHorarioMensualPdf"
            >
              <ion-icon :icon="downloadOutline" />
              {{ generandoHorarioPdf ? 'Preparando...' : 'Descargar PDF' }}
            </button>
          </div>
        </div>

        <div v-if="vistaCalendario === 'semana'" class="calendario-mes-navegacion calendario-semana-navegacion">
          <button class="calendario-flecha semana-anterior" type="button" aria-label="Semana anterior" @click="semanaAdminOffset--">Anterior</button>
          <div class="calendario-semana-centro">
            <strong>{{ rangoSemanaAdmin }}</strong>
            <button class="calendario-flecha" type="button" :disabled="semanaAdminOffset === 0" @click="semanaAdminOffset = 0">Hoy</button>
          </div>
          <button class="calendario-flecha semana-siguiente" type="button" aria-label="Semana siguiente" @click="semanaAdminOffset++">Siguiente</button>
        </div>
        <div v-if="vistaCalendario === 'semana'" class="calendario-admin-grid">
          <article
            v-for="dia in calendarioAdminSemana"
            :key="dia.fecha"
            class="calendario-admin-dia"
            :class="{ hoy: dia.fecha === fechaDeHoy }"
          >
            <div class="calendario-admin-dia-cabecera">
              <div>
                <p class="calendario-admin-nombre">{{ formatearDiaSemana(dia.fecha) }}</p>
                <p class="calendario-admin-fecha">{{ formatearFecha(dia.fecha) }}</p>
              </div>
              <button v-if="dia.fecha >= fechaDeHoy" class="btn-agregar-dia" type="button" title="Agregar horario individual" :aria-label="`Agregar horario para ${formatearDiaSemana(dia.fecha)}`" @click="abrirModalHorarioIndividual(dia.fecha)">
                <ion-icon :icon="addOutline" />
              </button>
            </div>
            <span v-if="dia.fecha === fechaDeHoy" class="chip-hoy">Hoy</span>
            <div v-if="dia.turnos.length === 0" class="calendario-admin-vacio">No definido</div>
            <div v-else class="calendario-admin-turnos">
              <div
                v-for="turno in dia.turnos"
                :key="turno.id"
                class="calendario-admin-turno"
                :class="{ libre: turno.libre, horasExtra: turno.horasExtra }"
              >
                <div class="calendario-admin-turno-header">
                  <strong>{{ turno.nombre }}</strong>
                  <button
                    class="btn-editar-turno"
                    title="Editar turno"
                    @click="abrirModalEditarTurno(turno.id)"
                  >
                    <ion-icon :icon="createOutline" />
                  </button>
                </div>
                <small v-if="turno.libre">Libre</small>
                <small v-else>{{ turno.horaInicio }} - {{ turno.horaFin }}</small>
              </div>
            </div>
          </article>
        </div>

        <div v-else class="calendario-mensual">
          <div class="calendario-mes-navegacion">
            <button class="calendario-flecha" :disabled="mesCalendarioOffset <= -24" @click="mesCalendarioOffset--">Anterior</button>
            <strong>{{ nombreMesCalendario }}</strong>
            <button class="calendario-flecha" :disabled="mesCalendarioOffset === 2" @click="mesCalendarioOffset++">Siguiente</button>
          </div>
          <div class="calendario-mes-cabecera">
            <span v-for="dia in nombresDiasSemana" :key="dia">{{ dia }}</span>
          </div>
          <div class="calendario-mes-grid">
            <article
              v-for="dia in calendarioAdminMes"
              :key="dia.clave"
              class="calendario-mes-dia"
              :class="{ hoy: dia.fecha === fechaDeHoy, vacio: dia.esRelleno }"
            >
              <div v-if="!dia.esRelleno" class="calendario-mes-dia-cabecera">
                <strong>{{ dia.numero }}</strong>
                <button v-if="dia.fecha >= fechaDeHoy" class="btn-agregar-dia mini" type="button" title="Agregar horario individual" :aria-label="`Agregar horario para ${dia.fecha}`" @click="abrirModalHorarioIndividual(dia.fecha)">
                  <ion-icon :icon="addOutline" />
                </button>
              </div>
              <template v-if="!dia.esRelleno">
                <div v-if="dia.turnos.length === 0" class="calendario-mes-no-definido">No definido</div>
                <div v-for="turno in dia.turnos" :key="turno.id" class="calendario-mes-turno" :class="{ libre: turno.libre }">
                  <div class="calendario-mes-turno-header">
                    <span>{{ turno.nombre }}</span>
                    <button
                      class="btn-editar-turno mini"
                      title="Editar turno"
                      @click="abrirModalEditarTurno(turno.id)"
                    >
                      <ion-icon :icon="createOutline" />
                    </button>
                  </div>
                  <small>{{ turno.libre ? 'Libre' : `${turno.horaInicio} - ${turno.horaFin}` }}</small>
                </div>
              </template>
            </article>
          </div>
        </div>
      </div>

      <div v-if="esAdministrador" class="config-card panel-reportes">
        <div class="card-header-row">
          <span class="card-title">
            <ion-icon :icon="alertCircleOutline" />
            Reportes del día
          </span>
          <button class="btn-reportes" @click="mostrarModalReportes = true">
            Ver detalle
          </button>
        </div>
        <div class="reportes-resumen">
          <article class="reporte-resumen-card">
            <strong>{{ reportesEntradaHoy.length }}</strong>
            <span>Entradas registradas</span>
          </article>
          <article class="reporte-resumen-card warning">
            <strong>{{ tardanzasHoy.length }}</strong>
            <span>Llegadas tardías</span>
          </article>
          <article class="reporte-resumen-card calm">
            <strong>{{ notificacionesAdmin.length }}</strong>
            <span>Alertas recientes</span>
          </article>
        </div>
      </div>

      <!-- ══════════════════════ VISTA ADMINISTRADOR ══════════════════════ -->
      <template v-if="esAdministrador">
        <div class="home-grid-row">
          <!-- Personal y pago por hora -->
          <div class="accesos-card">
            <div class="card-header-row">
              <span class="card-title">
                <ion-icon :icon="peopleOutline" />
                Pagos y Conexión de personal
              </span>
              <button class="config-add-btn" title="Actualizar lista" @click="refrescarPersonal">
                <ion-icon :icon="refreshOutline" />
              </button>
            </div>

            <div v-if="empleados.length === 0" class="estado-vacio">
              <ion-icon :icon="peopleOutline" class="estado-vacio-icon" />
              <p class="estado-vacio-titulo">Aún no hay personal en el equipo</p>
              <p class="estado-vacio-texto">Agrega personas en la sección "Equipo" y aparecerán aquí para asignarles pago por hora y turnos.</p>
            </div>

            <ul v-else class="lista-empleados">
              <li
                v-for="emp in empleadosOrdenadosConexion"
                :key="emp.id"
                class="empleado-item"
                :class="`estado-${estadoJornadaAdmin(emp.id).clase}`"
              >
                <div class="empleado-info">
                  <span class="empleado-avatar">{{ inicial(emp.nombre) }}</span>
                  <div class="empleado-texto">
                    <span class="empleado-nombre">{{ emp.nombre }}</span>
                  </div>
                </div>
                <div class="empleado-pago">
                  <span>$</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    :value="pagosPorHoraEditando[emp.id] ?? emp.pagoPorHora"
                    @input="actualizarPagoPorHoraEnEdicion(emp.id, ($event.target as HTMLInputElement).value)"
                    @blur="guardarPagoPorHora(emp.id)"
                  />
                  <span class="empleado-pago-sufijo">/h</span>
                </div>
                <div class="empleado-estado-admin">
                  <span class="badge-jornada" :class="estadoJornadaAdmin(emp.id).clase">
                    {{ textoEstadoJornadaAdmin(emp.id) }}
                  </span>
                  <button
                    class="btn-estado-admin"
                    :class="`modo-${estadoJornadaAdmin(emp.id).modo}`"
                    :disabled="estadoJornadaAdmin(emp.id).modo === 'bloqueado'"
                    @click="alternarConexionAdmin(emp.id)"
                  >
                    {{ estadoJornadaAdmin(emp.id).accion }}
                  </button>
                </div>
              </li>
            </ul>
          </div>

          <!-- Nómina -->
          <div class="tareas-card">
            <div class="card-header-row">
              <span class="card-title">
                <ion-icon :icon="cashOutline" />
                Nómina
              </span>
              <button
                class="btn-ciclos-pagados"
                type="button"
                @click="abrirModalCiclosPagados"
              >
                Ciclos pagados
              </button>
            </div>

            <div v-if="empleados.length === 0" class="estado-vacio-mini">Sin personal registrado.</div>
            <div v-else>
              <ul class="lista-pagos">
                <li v-for="emp in empleadosOrdenadosNomina" :key="emp.id" class="pago-item">
                  <div class="pago-info">
                    <span class="empleado-avatar chico">{{ inicial(emp.nombre) }}</span>
                    <div>

                  <ion-modal :is-open="mostrarModalHorarioIndividual" class="modal-horario-individual" @didDismiss="cerrarModalHorarioIndividual">
                    <div class="modal-contenido horario-individual-contenido">
                      <div class="modal-header horario-modal-header">
                        <div class="modal-header-left">
                          <div class="modal-header-icon"><ion-icon :icon="addOutline" /></div>
                          <div>
                            <p class="modal-titulo">Agregar horario</p>
                            <p class="modal-subtitulo">Asigna un turno para un día</p>
                          </div>
                        </div>
                        <button class="modal-cerrar" type="button" aria-label="Cerrar modal de horario individual" @click="cerrarModalHorarioIndividual">
                          <ion-icon :icon="closeOutline" />
                        </button>
                      </div>

                      <label class="modal-label">Usuario</label>
                      <select v-model="horarioIndividual.empleadoId" class="input-select">
                        <option value="" disabled>Selecciona usuario</option>
                        <option v-for="emp in empleados" :key="emp.id" :value="emp.id">{{ emp.nombre }}</option>
                      </select>
                      <label class="modal-label">Fecha</label>
                      <input v-model="horarioIndividual.fecha" type="date" :min="fechaDeHoy" class="input-select" />

                      <div class="dia-modal-grid">
                        <label><span>Entrada</span><input v-model="horarioIndividual.horaInicio" type="time" class="input-select" /></label>
                        <label><span>Salida</span><input v-model="horarioIndividual.horaFin" type="time" class="input-select" /></label>
                      </div>
                      <div class="dia-modal-grid">
                        <label><span>Inicio de almuerzo</span><input v-model="horarioIndividual.horaAlmuerzoInicio" type="time" class="input-select" /></label>
                        <label><span>Fin de almuerzo</span><input v-model="horarioIndividual.horaAlmuerzoFin" type="time" class="input-select" /></label>
                      </div>
                      <p v-if="!esAlmuerzoValido(horarioIndividual.horaInicio, horarioIndividual.horaFin, horarioIndividual.horaAlmuerzoInicio, horarioIndividual.horaAlmuerzoFin)" class="horario-individual-error">
                        El almuerzo debe quedar dentro del turno y tener una hora de inicio anterior a la hora de fin.
                      </p>

                      <p v-if="errorHorarioIndividual" class="horario-individual-error">{{ errorHorarioIndividual }}</p>
                      <div class="modal-botones">
                        <ion-button class="btn-fantasma" @click="cerrarModalHorarioIndividual">Cancelar</ion-button>
                        <ion-button class="btn-primario" :disabled="!puedeGuardarHorarioIndividual || guardandoHorarioIndividual" @click="guardarHorarioIndividual">Guardar horario</ion-button>
                      </div>
                    </div>
                  </ion-modal>
                      <p class="pago-nombre">{{ emp.nombre }}</p>
                      <small>{{ formatearDuracion(horasPendientesDe(emp.id)) }} de conexión · {{ formatearMonto(emp.pagoPorHora) }}/h</small>
                    </div>
                  </div>
                  <div class="pago-monto">
                    <span class="pago-monto-cifra">{{ formatearMonto(montoPendienteDe(emp.id)) }}</span>
                    <small v-if="ultimoPagoDe(emp.id).value">
                      Último pago: {{ formatearMonto(ultimoPagoDe(emp.id).value!.monto) }}
                    </small>
                  </div>
                  <button
                    class="btn-editar-conexion"
                    type="button"
                    title="Editar tiempo de conexión"
                    @click="abrirEditorConexion(emp.id)"
                  >
                    Editar tiempo
                  </button>
                  <button
                    class="btn-pagar"
                    :disabled="montoPendienteDe(emp.id) === 0"
                    @click="marcarComoPagado(emp.id)"
                  >
                    Marcar pagado
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </template>

      <!-- ══════════════════════ VISTA PERSONAL ══════════════════════ -->
      <template v-else>
        <div v-if="!empleadoActivo" class="config-card">
          <div class="estado-vacio">
            <ion-icon :icon="alertCircleOutline" class="estado-vacio-icon" />
            <p class="estado-vacio-titulo">No encontramos tu registro de personal</p>
            <p class="estado-vacio-texto">
              Pide al administrador que confirme que tu cuenta ({{ usuarioActual?.nombre }}) está activa en "Equipo".
            </p>
          </div>
        </div>

        <template v-else>
          <div class="config-card">
            <div class="card-header-row">
              <span class="card-title">
                <ion-icon :icon="calendarClearOutline" />
                Mi calendario semanal
              </span>
              <div class="calendario-controles">
                <button :class="{ active: vistaCalendario === 'semana' }" @click="vistaCalendario = 'semana'">Semana</button>
                <button :class="{ active: vistaCalendario === 'mes' }" @click="vistaCalendario = 'mes'">Mes</button>
              </div>
              <button class="config-add-btn" @click="irA('/tabs/principal')" title="Marcar entrada">
                <ion-icon :icon="timeOutline" />
              </button>
            </div>

            <div v-if="vistaCalendario === 'semana'" class="calendario-mes-navegacion calendario-semana-navegacion">
              <button class="calendario-flecha semana-anterior" type="button" aria-label="Semana anterior" @click="semanaUsuarioOffset--">Anterior</button>
              <div class="calendario-semana-centro">
                <strong>{{ rangoSemanaUsuario }}</strong>
                <button class="calendario-flecha" type="button" :disabled="semanaUsuarioOffset === 0" @click="semanaUsuarioOffset = 0">Hoy</button>
              </div>
              <button class="calendario-flecha semana-siguiente" type="button" aria-label="Semana siguiente" @click="semanaUsuarioOffset++">Siguiente</button>
            </div>

            <div v-if="vistaCalendario === 'semana'" class="usuario-semana-scroll">
              <div class="usuario-semana-calendario">
                <div class="usuario-semana-cabecera">
                  <div class="usuario-semana-eje-cabecera">Hora</div>
                  <div
                    v-for="dia in calendarioSemanaUsuario"
                    :key="dia.fecha"
                    ref="diasSemanaRefs"
                    class="usuario-semana-dia-cabecera"
                    :class="{ hoy: dia.fecha === fechaDeHoy, futuro: dia.fecha > fechaDeHoy }"
                  >
                    <strong>{{ formatearDiaSemana(dia.fecha) }}</strong>
                    <span>{{ formatearFecha(dia.fecha) }}</span>
                    <div
                      v-if="dia.turno && !dia.turno.libre"
                      class="usuario-semana-turno-programado"
                    >
                      <span class="usuario-semana-turno-hora">
                        <small>Hora inicio</small>
                        <strong>{{ dia.turno.horaInicio }}</strong>
                      </span>
                      <span
                        v-if="dia.turno.horaAlmuerzoInicio && dia.turno.horaAlmuerzoFin"
                        class="usuario-semana-turno-almuerzo"
                      >
                        <small>Almuerzo</small>
                        <strong>{{ dia.turno.horaAlmuerzoInicio }}–{{ dia.turno.horaAlmuerzoFin }}</strong>
                      </span>
                      <span class="usuario-semana-turno-hora">
                        <small>Hora salida</small>
                        <strong>{{ dia.turno.horaFin }}</strong>
                      </span>
                    </div>
                    <div v-else class="usuario-semana-turno-programado sin-horario">
                      {{ dia.turno?.libre ? 'Libre' : 'Sin turno' }}
                    </div>
                  </div>
                </div>
                <div
                  class="usuario-semana-cuerpo"
                  :style="{ height: `${rangoHorarioSemana.duracion * 56}px` }"
                >
                  <div class="usuario-semana-eje">
                    <span
                      v-for="hora in rangoHorarioSemana.marcas"
                      :key="hora"
                      :style="{ top: `${((hora - rangoHorarioSemana.inicio) / rangoHorarioSemana.duracion) * 100}%` }"
                    >
                      {{ formatearHoraCalendario(hora) }}
                    </span>
                  </div>
                  <div
                    v-for="dia in calendarioSemanaUsuario"
                    :key="dia.fecha"
                    class="usuario-semana-columna"
                    :class="{ hoy: dia.fecha === fechaDeHoy }"
                  >
                    <span
                      v-for="hora in rangoHorarioSemana.marcas"
                      :key="hora"
                      class="usuario-semana-linea"
                      :style="{ top: `${((hora - rangoHorarioSemana.inicio) / rangoHorarioSemana.duracion) * 100}%` }"
                    ></span>
                    <article
                      v-if="dia.turno && !dia.turno.libre && dia.progreso && dia.posicion"
                      class="usuario-semana-turno"
                      :style="{
                        top: `${dia.posicion.top}%`,
                        height: `${dia.posicion.alto}%`
                      }"
                      :title="`${dia.turno.horaInicio} - ${dia.turno.horaFin} · ${dia.progreso.estado}`"
                    >
                      <div
                        class="usuario-semana-progreso"
                        :class="{ 'sin-control-asistencia': dia.progreso.sinControlAsistencia }"
                        :aria-label="dia.progreso.estado"
                      >
                        <span class="usuario-semana-segmento retraso" :style="{ height: `${dia.progreso.retraso}%` }" aria-hidden="true"></span>
                        <span class="usuario-semana-segmento pasado" :style="{ height: `${dia.progreso.pasado}%` }" aria-hidden="true"></span>
                        <span class="usuario-semana-segmento restante" :style="{ height: `${dia.progreso.restante}%` }" aria-hidden="true"></span>
                        <div
                          v-if="dia.almuerzo"
                          class="usuario-semana-almuerzo"
                          :style="{ top: `${dia.almuerzo.top}%`, height: `${dia.almuerzo.alto}%` }"
                          :title="`Almuerzo ${dia.almuerzo.horaInicio}–${dia.almuerzo.horaFin}`"
                          :aria-label="`Almuerzo de ${dia.almuerzo.horaInicio} a ${dia.almuerzo.horaFin}`"
                        >
                          <span>Almuerzo · {{ dia.almuerzo.horaInicio }}–{{ dia.almuerzo.horaFin }}</span>
                        </div>
                        <button
                          v-for="incidencia in dia.progreso.incidencias"
                          :key="`${incidencia.tipo}-${incidencia.inicio}`"
                          type="button"
                          class="usuario-semana-incidencia"
                          :class="incidencia.tipo"
                          :style="{
                            top: `${incidencia.top}%`,
                            height: `${incidencia.alto}%`
                          }"
                          :aria-label="`Ver detalle: ${incidencia.etiqueta}`"
                          :title="incidencia.etiqueta"
                          @click="abrirDetalleIncidenciaSemana(incidencia, dia.progreso.incidencias)"
                        >
                          <span>
                            {{ incidencia.tipo === 'falto' ? 'Faltó · ' : '' }}{{ formatearHoraIncidencia(incidencia.inicio) }}–{{ formatearHoraIncidencia(incidencia.fin) }}
                          </span>
                        </button>
                      </div>
                    </article>
                    <div
                      v-if="dia.fecha === fechaDeHoy && posicionHoraActual !== null"
                      class="usuario-semana-ahora"
                      :style="{ top: `${posicionHoraActual}%` }"
                      aria-hidden="true"
                    ></div>
                  </div>
                </div>
              </div>
              <div class="usuario-semana-leyenda" aria-label="Leyenda del progreso del turno">
                <span><i class="restante"></i>Restante / futuro</span>
                <span><i class="pasado"></i>Transcurrido</span>
                <span><i class="retraso"></i>Tarde / salida temprana / falta</span>
                <span><i class="pausado"></i>Pausado</span>
                <span><i class="almuerzo"></i>Almuerzo</span>
                <button class="usuario-semana-ayuda" type="button" aria-label="Ayuda sobre los colores del calendario" @click="abrirAyudaSemana">
                  ?
                </button>
              </div>
            </div>
            <div v-else class="calendario-mensual">
              <div class="calendario-mes-navegacion">
                <button class="calendario-flecha" :disabled="mesCalendarioOffset === 0" @click="mesCalendarioOffset--">Anterior</button>
                <strong>{{ nombreMesCalendario }}</strong>
                <button class="calendario-flecha" :disabled="mesCalendarioOffset >= 24" @click="mesCalendarioOffset++">Siguiente</button>
              </div>
              <div class="calendario-mes-cabecera">
                <span v-for="dia in nombresDiasSemana" :key="dia">{{ dia }}</span>
              </div>
              <div class="calendario-mes-grid">
                <article
                  v-for="dia in calendarioUsuarioMes"
                  :key="dia.clave"
                  class="calendario-mes-dia"
                  :class="{ hoy: dia.fecha === fechaDeHoy, vacio: dia.esRelleno }"
                >
                  <strong v-if="!dia.esRelleno">{{ dia.numero }}</strong>
                  <template v-if="!dia.esRelleno">
                    <div v-if="!dia.turno" class="calendario-mes-no-definido">No definido</div>
                    <div v-else class="calendario-mes-turno" :class="{ libre: dia.turno.libre }">
                      <span>{{ dia.turno.libre ? 'Libre' : 'Turno asignado' }}</span>
                      <small>{{ dia.turno.libre ? 'Libre' : `${dia.turno.horaInicio} - ${dia.turno.horaFin}` }}</small>
                      <div
                        v-if="dia.fecha === fechaDeHoy && progresoTurnoHoy"
                        class="usuario-turno-progreso"
                      >
                        <span
                          class="usuario-turno-progreso-estado"
                          :class="{ tarde: progresoTurnoHoy.tarde }"
                        >
                          {{ progresoTurnoHoy.estado }}
                        </span>
                        <div
                          class="usuario-turno-progreso-barra"
                          role="progressbar"
                          :aria-valuemin="0"
                          :aria-valuemax="100"
                          :aria-valuenow="Math.round(progresoTurnoHoy.transcurrido)"
                          :aria-valuetext="progresoTurnoHoy.estado"
                        >
                          <span class="usuario-turno-progreso-segmento retraso" :style="{ width: `${progresoTurnoHoy.retraso}%` }"></span>
                          <span class="usuario-turno-progreso-segmento pasado" :style="{ width: `${progresoTurnoHoy.pasado}%` }"></span>
                          <span class="usuario-turno-progreso-segmento restante" :style="{ width: `${progresoTurnoHoy.restante}%` }"></span>
                        </div>
                      </div>
                    </div>
                  </template>
                </article>
              </div>
            </div>
          </div>

          <div v-if="false" class="home-grid-row">
            <!-- Mi jornada -->
            <div class="accesos-card">
              <div class="card-header-row">
                <span class="card-title">
                  <ion-icon :icon="timeOutline" />
                  Mi jornada de hoy
                </span>
              </div>

              <div class="toggle-fila asistencia-unica">
                <div class="toggle-texto">
                  <span>{{ etiquetaAsistencia }}</span>
                  <small>{{ detalleAsistencia }}</small>
                </div>
                <label class="switch">
                  <input
                    type="checkbox"
                    :checked="asistenciaActiva"
                    :disabled="asistenciaBloqueada"
                    @change="onToggleAsistencia(($event.target as HTMLInputElement).checked)"
                  />
                  <span class="switch-riel"></span>
                </label>
              </div>

              <div class="jornada-resumen">
                <div>
                  <p class="jornada-cifra">{{ formatearHoras(horasHoyEnVivo) }}</p>
                  <small>Horas de hoy</small>
                </div>
                <div>
                  <p class="jornada-cifra">{{ formatearMonto(montoHoyEnVivo) }}</p>
                  <small>Ganado hoy</small>
                </div>
              </div>
            </div>

            <!-- Mi próximo turno -->
            <div class="tareas-card">
              <div class="card-header-row">
                <span class="card-title">
                  <ion-icon :icon="calendarClearOutline" />
                  Mi próximo turno
                </span>
              </div>

              <div v-if="!proximoTurno" class="estado-vacio-mini">Sin turnos programados.</div>
              <div v-else class="proximo-turno">
                <p class="proximo-turno-fecha">{{ formatearFecha(proximoTurno?.fecha ?? '') }}</p>
                <p class="proximo-turno-horas">{{ proximoTurno?.horaInicio }} - {{ proximoTurno?.horaFin }}</p>
                <p v-if="proximoTurno?.nota" class="proximo-turno-nota">{{ proximoTurno?.nota }}</p>
              </div>
            </div>
          </div>

          <!-- Mi pago -->
          <div v-if="false" class="config-card">
            <div class="card-header-row">
              <span class="card-title">
                <ion-icon :icon="cashOutline" />
                Mi pago
              </span>
            </div>
            <div class="jornada-resumen tres">
              <div>
                <p class="jornada-cifra">{{ formatearHoras(horasPendientesDe(empleadoActivo?.id ?? '')) }}</p>
                <small>Horas pendientes</small>
              </div>
              <div>
                <p class="jornada-cifra">{{ formatearMonto(empleadoActivo?.pagoPorHora ?? 0) }}</p>
                <small>Pago por hora</small>
              </div>
              <div>
                <p class="jornada-cifra destacada">{{ formatearMonto(montoPendienteDe(empleadoActivo?.id ?? '')) }}</p>
                <small>Total a cobrar ({{ periodoPago }})</small>
              </div>
            </div>
            <p v-if="ultimoPagoDe(empleadoActivo?.id ?? '').value" class="ultimo-pago-texto">
              Último pago recibido: {{ formatearMonto(ultimoPagoDe(empleadoActivo?.id ?? '').value!.monto) }}
            </p>
          </div>
        </template>
      </template>
    </div>

    <ion-modal :is-open="mostrarModalHorario" class="modal-horario" @didDismiss="cerrarModalHorario">
      <div class="modal-contenido horario-modal-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="calendarClearOutline" />
            </div>
            <div>
              <p class="modal-titulo">Programar semana</p>
              <p class="modal-subtitulo">Define horarios y días libres</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar modal de horarios" @click="cerrarModalHorario">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <label class="modal-label">Empleado</label>
        <select v-model="empleadoHorarioId" class="input-select">
          <option value="" disabled>Selecciona empleado</option>
          <option v-for="emp in empleados" :key="emp.id" :value="emp.id">{{ emp.nombre }}</option>
        </select>

        <label class="modal-label">Inicio de semana</label>
        <input v-model="semanaInicioHorario" type="date" class="input-select" />

        <div class="plantilla-rapida">
          <div class="plantilla-rapida-header">
            <p class="plantilla-rapida-titulo">Copiar horario a varios días</p>
            <p class="plantilla-rapida-subtitulo">Define un horario una vez y aplícalo a los días que elijas, en vez de escribirlo día por día.</p>
          </div>

          <div class="dia-modal-grid">
            <label>
              <span>Entrada</span>
              <input v-model="plantillaRapida.horaInicio" type="time" :disabled="plantillaRapida.libre" class="input-select" />
            </label>
            <label>
              <span>Salida</span>
              <input v-model="plantillaRapida.horaFin" type="time" :disabled="plantillaRapida.libre" class="input-select" />
            </label>
          </div>
          <div class="dia-modal-grid">
            <label>
              <span>Inicio de almuerzo</span>
              <input v-model="plantillaRapida.horaAlmuerzoInicio" type="time" :disabled="plantillaRapida.libre" class="input-select" />
            </label>
            <label>
              <span>Fin de almuerzo</span>
              <input v-model="plantillaRapida.horaAlmuerzoFin" type="time" :disabled="plantillaRapida.libre" class="input-select" />
            </label>
          </div>

          <label class="plantilla-rapida-libre">
            <input v-model="plantillaRapida.libre" type="checkbox" />
            <span>Marcar como día libre</span>
          </label>

          <div class="plantilla-rapida-dias">
            <span class="plantilla-rapida-dias-label">Aplicar a:</span>
            <div class="plantilla-rapida-chips">
              <button
                v-for="dia in planSemanaHorario"
                :key="dia.fecha"
                type="button"
                class="chip-dia"
                :class="{ activo: diasSeleccionados.includes(dia.fecha) }"
                :disabled="dia.pasado"
                @click="alternarDiaSeleccionado(dia.fecha)"
              >
                {{ formatearDiaSemana(dia.fecha).slice(0, 3) }}
              </button>
            </div>
            <div class="plantilla-rapida-atajos">
              <button type="button" class="btn-atajo" @click="seleccionarTodosLosDias">Todos</button>
              <button type="button" class="btn-atajo" @click="seleccionarDiasLaborales">Lun-Vie</button>
              <button type="button" class="btn-atajo" @click="limpiarSeleccionDias">Ninguno</button>
            </div>
          </div>

          <ion-button class="btn-aplicar-plantilla" :disabled="!puedeAplicarPlantilla" @click="aplicarPlantillaADias">
            Aplicar a {{ diasSeleccionados.length }} día(s)
          </ion-button>
        </div>

        <div class="dias-modal-lista">
          <article
            v-for="dia in planSemanaHorario"
            :key="dia.fecha"
            class="dia-modal-card"
            :class="{ pasado: dia.pasado, libre: dia.libre && !dia.pasado }"
          >
            <div class="dia-modal-header">
              <div class="dia-modal-header-texto">
                <p class="dia-modal-titulo">{{ formatearDiaSemana(dia.fecha) }}</p>
                <small>{{ formatearFecha(dia.fecha) }}</small>
              </div>

              <span v-if="dia.pasado" class="dia-modal-chip pasado">
                <ion-icon :icon="closeOutline" /> Día ya pasado
              </span>
              <label v-else class="dia-modal-libre">
                <input v-model="dia.libre" type="checkbox" />
                <span>Libre</span>
              </label>
            </div>

            <div v-if="!dia.pasado" class="dia-modal-grid">
              <label>
                <span>Entrada</span>
                <input v-model="dia.horaInicio" type="time" :disabled="dia.libre" class="input-select" />
              </label>
              <label>
                <span>Salida</span>
                <input v-model="dia.horaFin" type="time" :disabled="dia.libre" class="input-select" />
              </label>
            </div>
            <div v-if="!dia.pasado" class="dia-modal-grid">
              <label>
                <span>Inicio de almuerzo</span>
                <input v-model="dia.horaAlmuerzoInicio" type="time" :disabled="dia.libre" class="input-select" />
              </label>
              <label>
                <span>Fin de almuerzo</span>
                <input v-model="dia.horaAlmuerzoFin" type="time" :disabled="dia.libre" class="input-select" />
              </label>
            </div>
            <p
              v-if="!dia.pasado && !dia.libre && !esAlmuerzoValido(dia.horaInicio, dia.horaFin, dia.horaAlmuerzoInicio, dia.horaAlmuerzoFin)"
              class="horario-individual-error"
            >
              El almuerzo debe quedar dentro del turno y tener una hora de inicio anterior a la hora de fin.
            </p>

            <div v-if="dia.pasado" class="dia-modal-bloqueado-texto">
              No se puede editar el horario de un día que ya pasó.
            </div>

            <div v-if="!dia.pasado && !dia.libre" class="dia-modal-resumen">
              {{ dia.horaInicio && dia.horaFin ? `${dia.horaInicio} - ${dia.horaFin}` : 'Sin horario definido' }}
            </div>
          </article>
        </div>

        <div class="modal-botones">
          <ion-button class="btn-fantasma" @click="cerrarModalHorario">Cancelar</ion-button>
          <ion-button class="btn-primario" :disabled="!puedeGuardarHorario" @click="guardarHorarioSemanal">
            Guardar semana
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalEditarTurno" class="modal-editar-turno" @didDismiss="cerrarModalEditarTurno">
      <div class="modal-contenido editar-turno-modal-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon">
              <ion-icon :icon="createOutline" />
            </div>
            <div>
              <p class="modal-titulo">Editar turno</p>
              <p class="modal-subtitulo" v-if="turnoEditando">
                {{ nombreDe(turnoEditando.empleadoId) }} · {{ formatearDiaSemana(turnoEditando.fecha) }} {{ formatearFecha(turnoEditando.fecha) }}
              </p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar modal de edición" @click="cerrarModalEditarTurno">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <template v-if="turnoEditando">
          <label class="dia-modal-libre editar-turno-libre">
            <input v-model="turnoEditando.libre" type="checkbox" />
            <span>Día libre</span>
          </label>

          <div v-if="!turnoEditando.libre" class="dia-modal-grid">
            <label>
              <span>Entrada</span>
              <input v-model="turnoEditando.horaInicio" type="time" class="input-select" />
            </label>
            <label>
              <span>Salida</span>
              <input v-model="turnoEditando.horaFin" type="time" class="input-select" />
            </label>
          </div>
          <div v-if="!turnoEditando.libre" class="dia-modal-grid">
            <label>
              <span>Inicio de almuerzo</span>
              <input v-model="turnoEditando.horaAlmuerzoInicio" type="time" class="input-select" />
            </label>
            <label>
              <span>Fin de almuerzo</span>
              <input v-model="turnoEditando.horaAlmuerzoFin" type="time" class="input-select" />
            </label>
          </div>
          <p
            v-if="!turnoEditando.libre && !esAlmuerzoValido(turnoEditando.horaInicio, turnoEditando.horaFin, turnoEditando.horaAlmuerzoInicio, turnoEditando.horaAlmuerzoFin)"
            class="horario-individual-error"
          >
            El almuerzo debe quedar dentro del turno y tener una hora de inicio anterior a la hora de fin.
          </p>

          <div class="modal-botones editar-turno-botones">
            <ion-button class="btn-eliminar-turno" @click="eliminarTurnoDesdeModal">
              <ion-icon :icon="trashOutline" slot="start" />
              Eliminar turno
            </ion-button>
            <div class="editar-turno-botones-derecha">
              <ion-button class="btn-fantasma" @click="cerrarModalEditarTurno">Cancelar</ion-button>
              <ion-button class="btn-primario" :disabled="!puedeGuardarEdicionTurno || guardandoEdicionTurno" @click="guardarEdicionTurno">
                Guardar cambios
              </ion-button>
            </div>
          </div>
        </template>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalReportes" class="modal-reportes" @didDismiss="mostrarModalReportes = false">
      <div class="modal-contenido reportes-modal-contenido">
        <div class="modal-header">
          <div class="modal-header-left">
          </div>
          <button class="modal-cerrar" @click="mostrarModalReportes = false">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div class="reportes-modal-resumen">
          <article class="reporte-resumen-card">
            <strong>{{ reportesEntradaHoy.length }}</strong>
            <span>Entradas registradas</span>
          </article>
          <article class="reporte-resumen-card warning">
            <strong>{{ tardanzasHoy.length }}</strong>
            <span>Tardanzas notificadas</span>
          </article>
          <article class="reporte-resumen-card calm">
            <strong>{{ notificacionesAdmin.length }}</strong>
            <span>Alertas totales</span>
          </article>
        </div>

        <div class="reportes-modal-grid">
          <section class="reporte-panel">
            <div class="reporte-panel-header">
              <div>
                <p class="subtitulo-lista">Tiempo de Conexión</p>
                <label class="eventos-filtro-nombre">
                  <ion-icon :icon="searchOutline" aria-hidden="true" />
                  <input
                    v-model="busquedaConexion"
                    type="search"
                    placeholder="Filtrar por nombre"
                    aria-label="Filtrar conexiones por nombre del empleado"
                  />
                  <button
                    v-if="busquedaConexion || estadoConexionActivo"
                    type="button"
                    aria-label="Limpiar filtro de conexión"
                    @click="limpiarFiltrosConexion"
                  >×</button>
                </label>
                <div class="eventos-filtros-tipo" role="group" aria-label="Filtrar conexiones por puntualidad">
                  <button
                    v-for="filtro in filtrosEstadoConexion"
                    :key="filtro.etiqueta"
                    type="button"
                    :class="[`filtro-evento-${filtro.clase}`, { activo: estadoConexionActivo === filtro.estado }]"
                    :aria-pressed="estadoConexionActivo === filtro.estado"
                    @click="estadoConexionActivo = estadoConexionActivo === filtro.estado ? null : filtro.estado"
                  >
                    {{ filtro.etiqueta }}
                  </button>
                </div>
              </div>
            </div>
            <div v-if="reportesEntradaHoy.length === 0" class="estado-vacio-mini">
              No hay registros de entrada hoy.
            </div>
            <div v-else-if="reportesEntradaFiltrados.length === 0" class="estado-vacio-mini">
              No hay conexiones para esos filtros.
            </div>
            <div v-else class="reporte-tabla-contenedor">
              <table class="reporte-tabla">
                <thead>
                  <tr>
                    <th scope="col">Empleado</th>
                    <th scope="col">Reporte</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in reportesEntradaFiltrados" :key="item.registro.id">
                    <th scope="row">
                      <span class="reporte-empleado">
                        <span class="empleado-avatar chico">{{ inicial(item.empleado?.nombre ?? '') }}</span>
                        <span>{{ item.empleado?.nombre }}</span>
                      </span>
                    </th>
                    <td>
                      <div class="reporte-tabla-detalle">
                        <span class="reporte-tabla-metricas">
                          {{ formatearHoras(item.totalHoras) }} trabajado
                          <span aria-hidden="true">·</span>
                          {{ formatearMonto(item.totalMonto) }} estimado
                        </span>
                        <span class="reporte-tabla-horas">
                          {{ formatearHora(item.registro.horaEntrada) }} – {{ formatearHora(item.registro.horaSalida) }}
                        </span>
                        <span
                          class="badge-minutos"
                          :class="{ warning: !!item.puntualidad?.tarde, calm: !item.puntualidad?.tarde }"
                        >
                          {{ item.puntualidad?.tarde ? `Tarde ${formatearMinutosComoHoras(item.puntualidad.minutos)}` : 'A tiempo' }}
                        </span>
                        <span v-if="item.segmentos.length" class="reporte-tabla-tramos">
                          <span v-for="segmento in item.segmentos" :key="segmento.index">
                            {{ formatearHora(segmento.inicio) }}–{{ formatearHora(segmento.fin) }}<template v-if="segmento.activo"> · Activo</template>
                          </span>
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="reporte-panel">
            <div class="reporte-panel-header">
              <div>
                <p class="subtitulo-lista">Eventos de jornada</p>
                <strong>Pausas, reanudaciones, tardanzas y faltas</strong>
                <div class="eventos-filtro-controles">
                  <div class="reporte-fecha-control">
                    <button
                      class="reporte-fecha-boton"
                      type="button"
                      aria-label="Seleccionar fecha de eventos de jornada"
                      @click="abrirSelectorFechaReporte"
                    >
                      <ion-icon :icon="calendarClearOutline" aria-hidden="true" />
                      <span>{{ fechaReporteEtiqueta }}</span>
                    </button>
                    <input
                      ref="fechaReporteInput"
                      v-model="fechaReporteSeleccionada"
                      class="reporte-fecha-input"
                      type="date"
                      :max="fechaDeHoy"
                      aria-label="Filtrar eventos de jornada por fecha"
                    />
                  </div>
                  <label class="eventos-filtro-nombre">
                    <ion-icon :icon="searchOutline" aria-hidden="true" />
                    <input
                      v-model="busquedaEventos"
                      type="search"
                      placeholder="Filtrar por nombre"
                      aria-label="Filtrar eventos por nombre del empleado"
                    />
                    <button
                      v-if="busquedaEventos || tipoEventoActivo"
                      type="button"
                      aria-label="Limpiar filtro"
                      @click="limpiarFiltrosEventos"
                    >×</button>
                  </label>
                </div>
                <div class="eventos-filtros-tipo" role="group" aria-label="Filtrar eventos por categoría">
                  <button
                    v-for="filtro in filtrosTipoEvento"
                    :key="filtro.tipo"
                    type="button"
                    :class="[`filtro-evento-${filtro.clase}`, { activo: tipoEventoActivo === filtro.tipo }]"
                    :aria-pressed="tipoEventoActivo === filtro.tipo"
                    @click="tipoEventoActivo = tipoEventoActivo === filtro.tipo ? null : filtro.tipo"
                  >
                    {{ filtro.etiqueta }}
                  </button>
                </div>
                <button class="reporte-evento-agregar" type="button" @click="abrirAgregarEvento">
                  <ion-icon :icon="addOutline" aria-hidden="true" />
                  Agregar evento
                </button>
              </div>
            </div>
            <div v-if="eventosJornadaSeleccionada.length === 0" class="estado-vacio-mini">
              No hay eventos de jornada para mostrar.
            </div>
            <div v-else-if="eventosJornadaFiltrados.length === 0" class="estado-vacio-mini">
              No hay eventos para ese nombre.
            </div>
            <div v-else class="reporte-tabla-contenedor">
              <table class="reporte-tabla">
                <thead>
                  <tr>
                    <th scope="col">Empleado</th>
                    <th scope="col">Reporte</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="n in eventosJornadaFiltrados"
                    :key="n.id"
                    :class="claseFilaEvento(n.tipo)"
                  >
                    <th scope="row">
                      <span class="reporte-empleado">{{ n.empleadoNombre }}</span>
                    </th>
                    <td>
                      <div class="reporte-tabla-detalle">
                        <span class="reporte-evento-tipo" :class="claseTipoEvento(n.tipo)">
                          {{
                            n.tipo === 'falto'
                              ? 'Faltó'
                              : n.tipo === 'almuerzo'
                                ? `Almuerzo ${formatearMinutosComoHoras(n.minutos ?? 0)}`
                                : n.tipo === 'salida_temprana'
                                  ? `Salida temprana ${formatearMinutosComoHoras(n.minutos ?? 0)}`
                              : n.tipo === 'entrada_tarde'
                              ? n.minutos
                                ? `Tarde ${formatearMinutosComoHoras(n.minutos)}`
                                : 'Tarde'
                              : n.tipo === 'reanudacion'
                                ? 'Reanudación'
                                : n.tipo === 'pausa'
                                    ? minutosPausaEvento(n) !== null
                                      ? `Pausa ${formatearMinutosComoHoras(minutosPausaEvento(n) ?? 0)}`
                                      : 'Pausa'
                                  : 'Salida'
                          }}
                        </span>
                        <span class="reporte-tabla-mensaje">{{ textoEventoJornada(n) }}</span>
                        <span class="reporte-tabla-horas">{{ formatearFecha(n.fecha) }} · {{ formatearHora(n.hora) }}</span>
                      </div>
                    </td>
                    <td>
                      <button
                        v-if="eventoEditable(n)"
                        class="reporte-evento-editar"
                        type="button"
                        @click="abrirEditorEvento(n)"
                      >
                        <ion-icon :icon="createOutline" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </ion-modal>

    <ion-modal
      :is-open="mostrarEditorEvento"
      class="modal-horario-individual modal-editor-evento"
      @didDismiss="cerrarEditorEvento"
    >
      <div class="modal-contenido horario-individual-contenido evento-editor-contenido">
        <div class="modal-header horario-modal-header evento-editor-header">
          <div class="modal-header-left">
            <div class="modal-header-icon"><ion-icon :icon="createOutline" /></div>
            <div>
              <p class="modal-titulo">{{ modoEditorEvento === 'agregar' ? 'Agregar evento' : 'Editar evento' }}</p>
              <p class="modal-subtitulo">{{ modoEditorEvento === 'editar' ? empleadoEventoNombre : 'Ajuste de conexión' }}</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar editor de evento" @click="cerrarEditorEvento">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div
          v-if="turnoEditorEvento && !turnoEditorEvento.libre"
          class="evento-turno-programado"
          aria-label="Horario programado"
        >
          <ion-icon :icon="timeOutline" aria-hidden="true" />
          <div>
            <span>Horario programado</span>
            <strong>{{ turnoEditorEvento.horaInicio }} – {{ turnoEditorEvento.horaFin }}</strong>
          </div>
        </div>

        <div class="evento-edicion-campos">
          <label v-if="modoEditorEvento === 'agregar'">
            <span>Empleado</span>
            <select v-model="eventoEmpleadoId" class="input-select" @change="alCambiarEmpleadoEditorEvento">
              <option value="">Seleccionar empleado</option>
              <option v-for="empleado in empleadosConJornadaEvento" :key="empleado.id" :value="empleado.id">
                {{ empleado.nombre }}
              </option>
            </select>
          </label>
          <label v-if="modoEditorEvento === 'agregar'">
            <span>Fecha</span>
            <input
              v-model="eventoFecha"
              type="date"
              :max="tipoEditorEvento === 'almuerzo' || tipoEditorEvento === 'pausa' || tipoEditorEvento === 'salida_temprana' ? undefined : fechaDeHoy"
              class="input-select"
              @input="errorEditorEvento = ''"
            />
          </label>
          <label v-if="modoEditorEvento === 'agregar'">
            <span>Tipo de evento</span>
            <select v-model="tipoEditorEvento" class="input-select" @change="alCambiarTipoEditorEvento">
              <option value="entrada_tarde">Tardanza</option>
              <option value="pausa">Pausa</option>
              <option value="almuerzo">Almuerzo</option>
              <option value="salida_temprana">Salida temprana</option>
              <option value="falto">Faltó</option>
            </select>
          </label>
          <label v-if="tipoEditorEvento !== 'falto'">
            <span>{{ tipoEditorEvento === 'entrada_tarde' ? 'Inicio del turno (fijo)' : tipoEditorEvento === 'salida_temprana' ? 'Hora de salida calculada' : tipoEditorEvento === 'almuerzo' ? 'Inicio del almuerzo' : tipoEditorEvento === 'salida' ? 'Hora de salida' : tipoEditorEvento === 'reanudacion' ? 'Hora de reanudación' : 'Inicio de pausa' }}</span>
            <input
              v-if="tipoEditorEvento === 'entrada_tarde'"
              :value="horaInicioTurnoEditor"
              type="time"
              class="input-select"
              disabled
            />
            <input
              v-else-if="tipoEditorEvento === 'salida_temprana'"
              :value="horaSalidaTempranaEditor"
              type="time"
              class="input-select"
              disabled
            />
            <input
              v-else
              v-model="horaEditorEvento"
              type="time"
              class="input-select"
              :disabled="modoEditorEvento === 'editar' && tipoEditorEvento === 'pausa' && !eventoSeleccionado?.programada"
              @input="errorEditorEvento = ''"
            />
          </label>
          <label v-if="tipoEditorEvento !== 'falto' && tipoEditorEvento !== 'salida' && tipoEditorEvento !== 'reanudacion'">
            <span>Duración de {{ tipoEditorEvento === 'entrada_tarde' ? 'tardanza' : tipoEditorEvento === 'salida_temprana' ? 'salida temprana' : tipoEditorEvento === 'almuerzo' ? 'almuerzo' : 'pausa' }}</span>
            <div class="evento-duracion-control">
              <input
                v-model.number="duracionEditorValor"
                type="number"
                :min="unidadDuracionEditor === 'horas' ? 0.02 : 1"
                :step="unidadDuracionEditor === 'horas' ? 0.01 : 1"
                class="input-select"
                @input="errorEditorEvento = ''"
              />
              <select v-model="unidadDuracionEditor" class="input-select" @change="errorEditorEvento = ''">
                <option value="minutos">Minutos</option>
                <option value="horas">Horas</option>
              </select>
            </div>
          </label>
          <p v-if="tipoEditorEvento === 'falto'" class="horario-individual-ayuda evento-edicion-resumen">
            {{ modoEditorEvento === 'agregar' ? 'El turno completo se marcará como falta y aparecerá en rojo.' : 'Al quitar la falta, el turno completo se registrará como conexión y aparecerá en gris.' }}
          </p>
          <p v-else-if="tipoEditorEvento === 'entrada_tarde'" class="horario-individual-ayuda evento-edicion-resumen">
            La tardanza se calcula desde el inicio programado del turno: {{ formatearMinutosComoHoras(duracionEditorMinutos) }}.
            Puedes ajustar la tardanza desde el inicio del turno; usa «Eliminar evento» para quitarla.
          </p>
          <p v-if="tipoEditorEvento === 'salida_temprana'" class="horario-individual-ayuda evento-edicion-resumen">
            La salida se calcula hacia atrás desde el fin del turno. El tramo hasta esa hora se marca en rojo y no suma tiempo pagado.
          </p>
          <p v-if="tipoEditorEvento === 'pausa' && modoEditorEvento === 'editar'" class="horario-individual-ayuda evento-edicion-resumen">
            Puedes reducir la pausa hasta 1 minuto; usa «Eliminar evento» para unir los tramos conectados.
          </p>
        </div>

        <div v-if="errorEditorEvento" class="evento-editor-error" role="alert" aria-live="assertive">
          <ion-icon :icon="alertCircleOutline" aria-hidden="true" />
          <span>{{ errorEditorEvento }}</span>
        </div>
        <div
          class="evento-editor-acciones"
          :class="{ 'modo-edicion': modoEditorEvento === 'editar' }"
        >
          <ion-button
            v-if="modoEditorEvento === 'editar'"
            class="evento-editor-eliminar"
            :disabled="guardandoEvento"
            @click="eliminarEvento"
          >
            <ion-icon slot="start" :icon="trashOutline" aria-hidden="true" />
            {{ guardandoEvento ? 'Guardando...' : tipoEditorEvento === 'falto' ? 'Quitar falta y contar conexión' : 'Eliminar evento' }}
          </ion-button>
          <ion-button class="evento-editor-cancelar" @click="cerrarEditorEvento">
            Cancelar
          </ion-button>
          <ion-button
            v-if="modoEditorEvento === 'agregar' || tipoEditorEvento !== 'falto'"
            class="evento-editor-guardar"
            :disabled="guardandoEvento"
            @click="guardarEvento"
          >
            <ion-icon
              slot="start"
              :icon="guardandoEvento ? timeOutline : modoEditorEvento === 'agregar' ? addOutline : createOutline"
              aria-hidden="true"
            />
            {{ guardandoEvento ? 'Guardando...' : modoEditorEvento === 'agregar' ? 'Agregar evento' : 'Guardar cambio' }}
          </ion-button>
        </div>
      </div>
    </ion-modal>

    <ion-modal
      :is-open="mostrarModalCiclosPagados"
      class="modal-ciclos-pagados"
      @didDismiss="mostrarModalCiclosPagados = false"
    >
      <div class="modal-contenido ciclos-pagados-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon"><ion-icon :icon="cashOutline" /></div>
            <div>
              <p class="modal-titulo">Ciclos pagados</p>
              <p class="modal-subtitulo">Historial de conexión y pagos realizados</p>
            </div>
          </div>
          <button
            class="modal-cerrar"
            type="button"
            aria-label="Cerrar ciclos pagados"
            @click="mostrarModalCiclosPagados = false"
          >
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div v-if="pagosCiclosOrdenados.length === 0" class="estado-vacio-mini">
          Aún no hay ciclos pagados.
        </div>
        <template v-else>
          <div class="ciclos-pagados-resumen">
            <label>
              <span>Filtrar por mes</span>
              <input
                v-model="mesCicloPagoSeleccionado"
                type="month"
                :max="fechaDeHoy.slice(0, 7)"
                aria-label="Filtrar ciclos pagados por mes"
              />
            </label>
            <article>
              <span>Total de nómina · {{ nombreMesCicloPago }}</span>
              <strong>{{ formatearMonto(totalNominaMesSeleccionado) }}</strong>
            </article>
          </div>
          <div v-if="pagosMesSeleccionado.length === 0" class="estado-vacio-mini">
            No hay ciclos pagados en este mes.
          </div>
          <div v-else class="reporte-tabla-contenedor ciclos-pagados-tabla-contenedor">
          <table class="reporte-tabla ciclos-pagados-tabla">
            <thead>
              <tr>
                <th scope="col">Fecha de pago</th>
                <th scope="col">Personal</th>
                <th scope="col">Conexión</th>
                <th scope="col">Pago realizado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="pago in pagosMesSeleccionado" :key="pago.id">
                <td>{{ formatearFechaHoraPago(pago.fecha) }}</td>
                <th scope="row">{{ pago.empleadoNombre }}</th>
                <td>{{ formatearDuracion(pago.horas) }}</td>
                <td class="ciclo-pago-monto">{{ formatearMonto(pago.monto) }}</td>
              </tr>
            </tbody>
          </table>
          </div>
        </template>
      </div>
    </ion-modal>

    <ion-modal :is-open="mostrarModalEditarConexion" class="modal-horario-individual" @didDismiss="cerrarEditorConexion">
      <div class="modal-contenido horario-individual-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon"><ion-icon :icon="createOutline" /></div>
            <div>
              <p class="modal-titulo">Editar tiempo de conexión</p>
              <p class="modal-subtitulo">{{ empleadoConexionEditandoNombre }}</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar edición de conexión" @click="cerrarEditorConexion">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <p class="horario-individual-ayuda">
          Corrige las horas de cada registro pendiente. Este ajuste no modifica la entrada ni la salida originales.
        </p>

        <div v-if="registrosConexionEditando.length === 0" class="estado-vacio-mini">
          No hay registros pendientes para editar.
        </div>
        <div v-else class="conexion-edicion-lista">
          <div v-for="registro in registrosConexionEditando" :key="registro.id" class="conexion-edicion-item">
            <div>
              <strong>{{ formatearFecha(registro.fecha) }}</strong>
              <small>{{ registro.horaEntrada ? formatearHora(registro.horaEntrada) : '--:--' }} - {{ registro.horaSalida ? formatearHora(registro.horaSalida) : 'En curso' }}</small>
            </div>
            <label>
              <span>Horas</span>
                <input v-model="horasConexionBorrador[registro.id].horas" type="number" min="0" step="1" class="input-select" />
              </label>
              <label>
                <span>Minutos</span>
                <input v-model="horasConexionBorrador[registro.id].minutos" type="number" min="0" max="59" step="1" class="input-select" />
            </label>
          </div>
        </div>

        <p v-if="errorEdicionConexion" class="horario-individual-error">{{ errorEdicionConexion }}</p>
        <div class="modal-botones">
          <ion-button class="btn-fantasma" @click="cerrarEditorConexion">Cancelar</ion-button>
          <ion-button class="btn-primario" :disabled="guardandoEdicionConexion || registrosConexionEditando.length === 0" @click="guardarEdicionConexion">
            {{ guardandoEdicionConexion ? 'Guardando...' : 'Guardar ajustes' }}
          </ion-button>
        </div>
      </div>
    </ion-modal>
    <ion-modal
      :is-open="mostrarModalHorarioPersonalAdmin"
      class="modal-horario-individual calendario-admin-persona-modal"
      @didDismiss="cerrarHorarioPersonalAdmin"
    >
      <div class="horario-individual-contenido calendario-admin-persona-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon"><ion-icon :icon="calendarClearOutline" /></div>
            <div>
              <p class="modal-titulo">Calabrio</p>
              <p class="modal-subtitulo">Toca una conexión para agregar una pausa, o un área verde o gris para programar almuerzo.</p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar horario del personal" @click="cerrarHorarioPersonalAdmin">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <label class="calendario-admin-persona-selector">
          <span>Empleado</span>
          <select v-model="empleadoCalendarioAdminId" class="input-select">
            <option value="">Selecciona un empleado</option>
            <option v-for="empleado in empleadosOrdenadosCalabrio" :key="empleado.id" :value="empleado.id">
              {{ empleado.nombre }}
            </option>
          </select>
        </label>

        <template v-if="empleadoCalendarioAdminId">
          <div class="calendario-mes-navegacion calendario-semana-navegacion">
            <button class="calendario-flecha semana-anterior" type="button" aria-label="Semana anterior" @click="semanaAdminPersonaOffset--">Anterior</button>
            <div class="calendario-semana-centro">
              <strong>{{ rangoSemanaAdminPersona }}</strong>
              <button class="calendario-flecha" type="button" :disabled="semanaAdminPersonaOffset === 0" @click="semanaAdminPersonaOffset = 0">Hoy</button>
            </div>
            <button class="calendario-flecha semana-siguiente" type="button" aria-label="Semana siguiente" @click="semanaAdminPersonaOffset++">Siguiente</button>
          </div>

          <div class="usuario-semana-scroll calendario-admin-persona-scroll">
            <div class="usuario-semana-calendario">
              <div class="usuario-semana-cabecera">
                <div class="usuario-semana-eje-cabecera">Hora</div>
                <div
                  v-for="dia in calendarioAdminPersonaSemana"
                  :key="dia.fecha"
                  ref="diasAdminPersonaRefs"
                  class="usuario-semana-dia-cabecera"
                  :class="{ hoy: dia.fecha === fechaDeHoy, futuro: dia.fecha > fechaDeHoy }"
                >
                  <strong>{{ formatearDiaSemana(dia.fecha) }}</strong>
                  <span>{{ formatearFecha(dia.fecha) }}</span>
                  <div v-if="dia.turno && !dia.turno.libre" class="usuario-semana-turno-programado">
                    <span class="usuario-semana-turno-hora">
                      <small>Hora inicio</small>
                      <strong>{{ dia.turno.horaInicio }}</strong>
                    </span>
                    <span
                      v-if="dia.turno.horaAlmuerzoInicio && dia.turno.horaAlmuerzoFin"
                      class="usuario-semana-turno-almuerzo"
                    >
                      <small>Almuerzo</small>
                      <strong>{{ dia.turno.horaAlmuerzoInicio }}–{{ dia.turno.horaAlmuerzoFin }}</strong>
                    </span>
                    <span class="usuario-semana-turno-hora">
                      <small>Hora salida</small>
                      <strong>{{ dia.turno.horaFin }}</strong>
                    </span>
                  </div>
                  <div v-else class="usuario-semana-turno-programado sin-horario">
                    {{ dia.turno?.libre ? 'Libre' : 'Sin turno' }}
                  </div>
                </div>
              </div>
              <div
                class="usuario-semana-cuerpo"
                :style="{ height: `${rangoHorarioAdminPersona.duracion * 56}px` }"
              >
                <div class="usuario-semana-eje">
                  <span
                    v-for="hora in rangoHorarioAdminPersona.marcas"
                    :key="hora"
                    :style="{ top: `${((hora - rangoHorarioAdminPersona.inicio) / rangoHorarioAdminPersona.duracion) * 100}%` }"
                  >
                    {{ formatearHoraCalendario(hora) }}
                  </span>
                </div>
                <div
                  v-for="dia in calendarioAdminPersonaSemana"
                  :key="dia.fecha"
                  class="usuario-semana-columna"
                  :class="{ hoy: dia.fecha === fechaDeHoy }"
                >
                  <span
                    v-for="hora in rangoHorarioAdminPersona.marcas"
                    :key="hora"
                    class="usuario-semana-linea"
                    :style="{ top: `${((hora - rangoHorarioAdminPersona.inicio) / rangoHorarioAdminPersona.duracion) * 100}%` }"
                  ></span>
                  <article
                    v-if="dia.turno && !dia.turno.libre && dia.progreso && dia.posicion"
                    class="usuario-semana-turno"
                    :style="{ top: `${dia.posicion.top}%`, height: `${dia.posicion.alto}%` }"
                    :title="`${dia.turno.horaInicio} - ${dia.turno.horaFin} · ${dia.progreso.estado}`"
                  >
                    <div
                      class="usuario-semana-progreso"
                      :class="{ 'sin-control-asistencia': dia.progreso.sinControlAsistencia }"
                      :aria-label="dia.progreso.estado"
                      @click="abrirAgregarAlmuerzoEnCalabrio($event, dia.fecha, dia.turno)"
                    >
                      <span class="usuario-semana-segmento retraso" :style="{ height: `${dia.progreso.retraso}%` }" aria-hidden="true"></span>
                      <span class="usuario-semana-segmento pasado" :style="{ height: `${dia.progreso.pasado}%` }" aria-hidden="true"></span>
                      <span
                        class="usuario-semana-segmento restante"
                        :style="{ height: `${dia.progreso.restante}%` }"
                        aria-hidden="true"
                        @click.stop="abrirAgregarEventoEnZonaRestante($event, dia.fecha, dia.turno)"
                      ></span>
                      <button
                        v-if="dia.almuerzo"
                        type="button"
                        class="usuario-semana-almuerzo usuario-semana-almuerzo-button"
                        :style="{ top: `${dia.almuerzo.top}%`, height: `${dia.almuerzo.alto}%` }"
                        :title="`Almuerzo ${dia.almuerzo.horaInicio}–${dia.almuerzo.horaFin}`"
                        :aria-label="`Editar almuerzo de ${dia.almuerzo.horaInicio} a ${dia.almuerzo.horaFin}`"
                        @click.stop="abrirAlmuerzoDesdeCalabrio(empleadoCalendarioAdminId, dia.fecha)"
                      >
                        <span>Almuerzo · {{ dia.almuerzo.horaInicio }}–{{ dia.almuerzo.horaFin }}</span>
                      </button>
                      <button
                        v-for="tramo in dia.tramosConectados"
                        :key="tramo.id"
                        type="button"
                        class="usuario-semana-agregar-evento"
                        :style="{ top: `${tramo.top}%`, height: `${tramo.alto}%` }"
                        :aria-label="`Agregar evento a la conexión de ${formatearHoraIncidencia(tramo.inicio)} a ${formatearHoraIncidencia(tramo.fin)}`"
                        title="Agregar evento en este tramo conectado"
                        @click.stop="abrirAgregarEventoEnTramoCalendario($event, dia.fecha, tramo)"
                      ></button>
                      <button
                        v-for="incidencia in dia.progreso.incidencias"
                        :key="`${incidencia.tipo}-${incidencia.inicio}`"
                        type="button"
                        class="usuario-semana-incidencia"
                        :class="incidencia.tipo"
                        :style="{ top: `${incidencia.top}%`, height: `${incidencia.alto}%` }"
                        :aria-label="`Ver detalle: ${incidencia.etiqueta}`"
                        :title="incidencia.etiqueta"
                        @click.stop="abrirEventoDesdeCalabrio(incidencia, dia.progreso.incidencias, empleadoCalendarioAdminId, dia.fecha)"
                      >
                        <span>
                          {{ incidencia.tipo === 'falto' ? 'Faltó · ' : '' }}{{ formatearHoraIncidencia(incidencia.inicio) }}–{{ formatearHoraIncidencia(incidencia.fin) }}
                        </span>
                      </button>
                    </div>
                  </article>
                  <div
                    v-if="dia.fecha === fechaDeHoy && posicionHoraActualAdminPersona !== null"
                    class="usuario-semana-ahora"
                    :style="{ top: `${posicionHoraActualAdminPersona}%` }"
                    aria-hidden="true"
                  ></div>
                </div>
              </div>
            </div>
            <div class="usuario-semana-leyenda" aria-label="Leyenda del progreso del turno">
              <span><i class="restante"></i>Restante / futuro</span>
              <span><i class="pasado"></i>Transcurrido</span>
              <span><i class="retraso"></i>Tarde / salida temprana / falta</span>
              <span><i class="pausado"></i>Pausado</span>
              <span><i class="almuerzo"></i>Almuerzo · no pagado</span>
              <span><i class="administracion"></i>Administrador: sin seguimiento</span>
              <button class="usuario-semana-ayuda" type="button" aria-label="Ayuda sobre los colores del calendario" @click="abrirAyudaSemana">?</button>
            </div>
          </div>
        </template>
        <div v-else class="calendario-admin-persona-vacio">
          {{ empleados.length ? 'Selecciona un empleado para ver su horario.' : 'No hay empleados disponibles.' }}
        </div>
      </div>
    </ion-modal>
    <ion-modal
      :is-open="detalleCalendarioSemana !== null"
      class="modal-horario-individual calendario-ayuda-modal"
      @didDismiss="cerrarDetalleCalendarioSemana"
    >
      <div class="horario-individual-contenido calendario-ayuda-contenido">
        <div class="modal-header horario-modal-header">
          <div class="modal-header-left">
            <div class="modal-header-icon calendario-ayuda-icono">?</div>
            <div>
              <p class="modal-titulo">{{ detalleCalendarioSemana?.titulo }}</p>
              <p v-if="detalleCalendarioSemana?.tipo === 'ayuda' && detalleCalendarioSemana.subtitulo" class="modal-subtitulo">
                {{ detalleCalendarioSemana.subtitulo }}
              </p>
            </div>
          </div>
          <button class="modal-cerrar" type="button" aria-label="Cerrar información" @click="cerrarDetalleCalendarioSemana">
            <ion-icon :icon="closeOutline" />
          </button>
        </div>

        <div v-if="detalleCalendarioSemana?.tipo === 'ayuda'" class="calendario-ayuda-lista">
          <div class="calendario-ayuda-item">
            <i class="restante"></i>
            <div><strong>Verde claro: restante o futuro</strong><p>Tiempo que falta del turno de hoy o un turno programado para los próximos días.</p></div>
          </div>
          <div class="calendario-ayuda-item">
            <i class="pasado"></i>
            <div><strong>Gris: tiempo transcurrido</strong><p>Parte del turno que ya pasó. Los días anteriores se conservan en gris, salvo las incidencias marcadas.</p></div>
          </div>
          <div class="calendario-ayuda-item">
            <i class="retraso"></i>
            <div><strong>Rojo: tardanza, salida temprana o falta</strong><p>La tardanza va desde la hora programada hasta la primera entrada registrada. La salida temprana va desde la última salida hasta el fin del turno cuando no hubo reconexión. Si el turno terminó y no hubo ninguna entrada, se marca toda la jornada como “Faltó”.</p></div>
          </div>
          <div class="calendario-ayuda-item">
            <i class="pausado"></i>
            <div><strong>Naranja: pausa</strong><p>Tiempo entre una desconexión y la siguiente reconexión. Si sigue pausado, se muestra desde la salida hasta la hora actual.</p></div>
          </div>
          <div class="calendario-ayuda-item">
            <i class="hora-actual"></i>
            <div><strong>Línea roja: hora actual</strong><p>Indica la hora de este momento dentro del calendario.</p></div>
          </div>
          <div class="calendario-ayuda-item">
            <i class="administracion"></i>
            <div><strong>Ocre: administrador sin seguimiento</strong><p>Los administradores no usan el registro de asistencia; el color no indica conexión ni falta.</p></div>
          </div>
        </div>
        <div v-else-if="detalleCalendarioSemana" class="calendario-incidencia-detalle" :class="detalleCalendarioSemana.tipo">
          <i></i>
          <div>
            <p>{{ detalleCalendarioSemana.subtitulo }}</p>
          </div>
        </div>
        <div class="modal-botones">
          <ion-button class="btn-primario" @click="cerrarDetalleCalendarioSemana">Entendido</ion-button>
        </div>
      </div>
    </ion-modal>
  </AppShell>
</template>
<script setup lang="ts">
import { IonButton, IonIcon, IonModal, onIonViewWillEnter } from '@ionic/vue'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import AppShell from '@/components/AppShell.vue'
import { useRouter } from 'vue-router'
import { jsPDF } from 'jspdf'
import { useHorarios, type NotificacionHorario, type RegistroJornada, type TurnoProgramado } from '@/composables/Usehorarios'
import { combinarFechaHoraCentroamerica, fechaHoyCentroamerica } from '@/composables/useFechas'
import { useSesion } from '@/composables/useSesion'
import {
  addOutline,
  alertCircleOutline,
  calendarClearOutline,
  cashOutline,
  closeOutline,
  createOutline,
  downloadOutline,
  peopleOutline,
  refreshOutline,
  searchOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons'

const {
  cargando,
  error,
  cargarHorarios,
  empleados,
  periodoPago,
  refrescarPersonal,
  actualizarPagoPorHora,
  encontrarEmpleadoPara,
  turnos,
  registros,
  pagos,
  registroDeHoy,
  registrosPendientesDe,
  entradaMarcada,
  salidaMarcada,
  registrarEntrada,
  registrarSalida,
  registrarConexionCompletaDeTurno,
  ventanaEntrada,
  turnoSigueVigente,
  horasConectadasDeRegistro,
  horasDeRegistro,
  montoDeRegistro,
  registrosDe,
  horasPendientesDe,
  montoPendienteDe,
  marcarComoPagado,
  ultimoPagoDe,
  estadoPuntualidad,
  programarTurno,
  programarTurnosSemana,
  guardarTurnosAhora,
  guardarRegistrosAhora,
  guardarNotificacionesAhora,
  agregarNotificacion,
  eliminarTurnoGuardado,
  turnoDeHoyDe,
  proximoTurnoDe,
  turnosDeFecha,
  todosLosTurnosFuturos,
  notificaciones,
  formatearHora,
  formatearMonto,
  formatearHoras,
  formatearFecha,
  formatearDiaSemana,
  formatearRol,
  verificarAutoSalida,
  cerrarSegmentosVencidos,
} = useHorarios()

const { usuarioActual, esAdministrador } = useSesion()
const router = useRouter()
const navegando = ref(false)
const irA = async (ruta: string) => {
  if (navegando.value) return
  navegando.value = true
  await router.replace(ruta).catch(() => {})
  navegando.value = false
}
const empleadoActivo = computed(() => encontrarEmpleadoPara(usuarioActual.value))

onMounted(async () => {
  await cargarHorarios()
  await refrescarPersonal()
  void centrarDiaActual()
})

onIonViewWillEnter(async () => {
  await cargarHorarios(true)
  cerrarSegmentosVencidos()
  await refrescarPersonal()
  void centrarDiaActual()
})
const ahora = ref(new Date())
let relojId: any = null
onMounted(() => {
   cerrarSegmentosVencidos()
  relojId = setInterval(() => {
    ahora.value = new Date()
    empleados.value.forEach((emp) => verificarAutoSalida(emp.id, ahora.value))
  }, 1000)
})
onUnmounted(() => {
  if (relojId) clearInterval(relojId)
})

const inicial = (nombre: string) => nombre.trim().charAt(0).toUpperCase()
const nombreDe = (empleadoId: string) => empleados.value.find((e) => e.id === empleadoId)?.nombre ?? '—'
const formatearFechaLocal = (fecha: Date) => {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}
const abrirHorarioPersonalAdmin = () => {
  empleadoCalendarioAdminId.value = ''
  semanaAdminPersonaOffset.value = 0
  mostrarModalHorarioPersonalAdmin.value = true
}
const cerrarHorarioPersonalAdmin = () => {
  mostrarModalHorarioPersonalAdmin.value = false
}
const fechaDeHoy = fechaHoyCentroamerica()
const fechaCalendarioAdmin = ref(fechaDeHoy)
const vistaCalendario = ref<'semana' | 'mes'>('semana')
const semanaAdminOffset = ref(0)
const semanaUsuarioOffset = ref(0)
const mostrarModalHorarioPersonalAdmin = ref(false)
const empleadoCalendarioAdminId = ref('')
const semanaAdminPersonaOffset = ref(0)
const mesCalendarioOffset = ref(0)
const nombresDiasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const fechaDesdeMes = (offset: number, dia: number) => {
  const hoy = new Date()
  const fecha = new Date(hoy.getFullYear(), hoy.getMonth() + offset, dia)
  return formatearFechaLocal(fecha)
}

const nombreMesCalendario = computed(() => {
  const fecha = new Date()
  fecha.setMonth(fecha.getMonth() + mesCalendarioOffset.value)
  return fecha.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
})

/* ───────────── Admin: programar turno ───────────── */
interface DiaHorarioModal {
  fecha: string
  libre: boolean
  horaInicio: string
  horaFin: string
  horaAlmuerzoInicio: string
  horaAlmuerzoFin: string
}

const mostrarModalHorario = ref(false)
const mostrarModalHorarioIndividual = ref(false)
const mostrarModalReportes = ref(false)
const mostrarModalCiclosPagados = ref(false)
const mesCicloPagoSeleccionado = ref('')
const fechaReporteSeleccionada = ref(fechaDeHoy)
const fechaReporteInput = ref<HTMLInputElement | null>(null)
const fechaReporteEtiqueta = computed(() =>
  fechaReporteSeleccionada.value.split('-').reverse().join('/')
)
const abrirSelectorFechaReporte = () => {
  const selector = fechaReporteInput.value
  if (!selector) return
  try {
    if (typeof selector.showPicker === 'function') {
      selector.showPicker()
      return
    }
    selector.click()
  } catch (error) {
    console.warn('No se pudo abrir el selector de fecha nativo:', error)
    selector.focus()
    selector.click()
  }
}
const busquedaConexion = ref('')
const estadoConexionActivo = ref<boolean | null>(null)
const busquedaEventos = ref('')
const tipoEventoActivo = ref<'entrada_tarde' | 'reanudacion' | 'salida' | 'salida_temprana' | 'pausa' | 'almuerzo' | 'falto' | null>(null)
const filtrosEstadoConexion = [
  { estado: true, etiqueta: 'Tarde', clase: 'tarde' },
  { estado: false, etiqueta: 'A tiempo', clase: 'reanudacion' },
] as const
const filtrosTipoEvento = [
  { tipo: 'entrada_tarde', etiqueta: 'Tarde', clase: 'tarde' },
  { tipo: 'reanudacion', etiqueta: 'Reanudación', clase: 'reanudacion' },
  { tipo: 'salida', etiqueta: 'Salida', clase: 'salida' },
  { tipo: 'salida_temprana', etiqueta: 'Salida temprana', clase: 'salida' },
  { tipo: 'pausa', etiqueta: 'Pausa', clase: 'pausa' },
  { tipo: 'almuerzo', etiqueta: 'Almuerzo', clase: 'almuerzo' },
  { tipo: 'falto', etiqueta: 'Faltó', clase: 'tarde' },
] as const
const empleadoHorarioId = ref('')
const semanaInicioHorario = ref(fechaDeHoy)
const pagosPorHoraEditando = reactive<Record<string, string>>({})
const guardandoHorarioIndividual = ref(false)
const errorHorarioIndividual = ref('')
const horarioIndividual = reactive({
  empleadoId: '',
  fecha: fechaDeHoy,
  horaInicio: '',
  horaFin: '',
  horaAlmuerzoInicio: '',
  horaAlmuerzoFin: '',
})

const mostrarModalEditarConexion = ref(false)
const empleadoConexionEditandoId = ref('')
const horasConexionBorrador = reactive<Record<string, { horas: string; minutos: string }>>({})
const guardandoEdicionConexion = ref(false)
const errorEdicionConexion = ref('')

const registrosConexionEditando = computed(() =>
  empleadoConexionEditandoId.value ? registrosPendientesDe(empleadoConexionEditandoId.value) : []
)

const empleadoConexionEditandoNombre = computed(() =>
  empleados.value.find((empleado) => empleado.id === empleadoConexionEditandoId.value)?.nombre ?? 'Empleado'
)

const abrirEditorConexion = (empleadoId: string) => {
  empleadoConexionEditandoId.value = empleadoId
  errorEdicionConexion.value = ''
  Object.keys(horasConexionBorrador).forEach((id) => delete horasConexionBorrador[id])
  registrosPendientesDe(empleadoId).forEach((registro) => {
    const minutosTotales = Math.max(0, Math.floor(horasDeRegistro(registro, ahora.value) * 60))
    horasConexionBorrador[registro.id] = {
      horas: String(Math.floor(minutosTotales / 60)),
      minutos: String(minutosTotales % 60),
    }
  })
  mostrarModalEditarConexion.value = true
}

const cerrarEditorConexion = () => {
  mostrarModalEditarConexion.value = false
  empleadoConexionEditandoId.value = ''
  errorEdicionConexion.value = ''
}

const guardarEdicionConexion = async () => {
  if (guardandoEdicionConexion.value || registrosConexionEditando.value.length === 0) return
  const ajustes = registrosConexionEditando.value.map((registro) => ({
    registro,
    horas: Number(horasConexionBorrador[registro.id]?.horas),
    minutos: Number(horasConexionBorrador[registro.id]?.minutos)
  }))
  if (ajustes.some(({ horas, minutos }) =>
    !Number.isInteger(horas) || horas < 0 ||
    !Number.isInteger(minutos) || minutos < 0 || minutos > 59
  )) {
    errorEdicionConexion.value = 'Ingresa horas enteras y minutos entre 0 y 59.'
    return
  }
  if (ajustes.some(({ registro, horas, minutos }) => {
    const minutosConectados = Math.floor(horasConectadasDeRegistro(registro, ahora.value) * 60)
    return horas * 60 + minutos > minutosConectados
  })) {
    errorEdicionConexion.value = 'El ajuste no puede superar el tiempo realmente conectado.'
    return
  }

  guardandoEdicionConexion.value = true
  errorEdicionConexion.value = ''
  try {
    // Buscar y actualizar los registros por ID en el array principal
    // Esto asegura que Vue detecte correctamente los cambios
    ajustes.forEach(({ registro, horas, minutos }) => {
      const indice = registros.value.findIndex(r => r.id === registro.id)
      if (indice !== -1) {
        const horasAjustadas = Number((horas + minutos / 60).toFixed(2))
        console.log(`Actualizando registro ${registro.id} con ${horasAjustadas} horas ajustadas`)
        // Usar Object.assign para crear una nueva referencia del objeto
        // Esto garantiza que Vue detecte el cambio correctamente
        registros.value[indice] = Object.assign({}, registros.value[indice], {
          horasAjustadas
        })
      }
    })
    console.log('Registros actualizados, guardando...', registros.value.filter(r => ajustes.some(a => a.registro.id === r.id)))
    await guardarRegistrosAhora()
    cerrarEditorConexion()
  } catch (error) {
    console.error('Error al guardar edición de conexión:', error)
    errorEdicionConexion.value = error instanceof Error ? error.message : 'No se pudieron guardar los ajustes.'
  } finally {
    guardandoEdicionConexion.value = false
  }
}

const actualizarPagoPorHoraEnEdicion = (empleadoId: string, valor: string) => {
  pagosPorHoraEditando[empleadoId] = valor
}

const guardarPagoPorHora = (empleadoId: string) => {
  const valor = pagosPorHoraEditando[empleadoId]
  if (valor === undefined || valor.trim() === '') {
    delete pagosPorHoraEditando[empleadoId]
    return
  }
  actualizarPagoPorHora(empleadoId, Number(valor))
  delete pagosPorHoraEditando[empleadoId]
}

const obtenerLunesDeFecha = (fecha: string) => {
  const base = new Date(`${fecha}T00:00:00`)
  const diaSemana = base.getDay()
  const offset = diaSemana === 0 ? -6 : 1 - diaSemana
  base.setDate(base.getDate() + offset)
  return formatearFechaLocal(base)
}

interface DiaHorarioModal {
  fecha: string
  libre: boolean
  horaInicio: string
  horaFin: string
  horaAlmuerzoInicio: string
  horaAlmuerzoFin: string
  pasado: boolean   // 👈 nuevo: true si la fecha ya pasó
}

const esFechaPasada = (fecha: string) => fecha < fechaDeHoy

const crearPlanSemana = (fechaBase: string, empleadoId: string): DiaHorarioModal[] => {
  const lunes = new Date(`${obtenerLunesDeFecha(fechaBase)}T00:00:00`)
  return Array.from({ length: 7 }, (_, i) => {
    const dia = new Date(lunes)
    dia.setDate(lunes.getDate() + i)
    const fecha = formatearFechaLocal(dia)
    const existente = empleadoId
      ? turnos.value.find((t) => t.empleadoId === empleadoId && t.fecha === fecha)
      : null

    if (existente) {
      return {
        fecha,
        libre: !!existente.libre,
        horaInicio: existente.libre ? '' : existente.horaInicio,
        horaFin: existente.libre ? '' : existente.horaFin,
        horaAlmuerzoInicio: existente.horaAlmuerzoInicio ?? '',
        horaAlmuerzoFin: existente.horaAlmuerzoFin ?? '',
        pasado: esFechaPasada(fecha),
      }
    }

    // 👇 Sin horario predeterminado: el admin debe llenarlo
    return {
      fecha,
      libre: false,
      horaInicio: '',
      horaFin: '',
      horaAlmuerzoInicio: '',
      horaAlmuerzoFin: '',
      pasado: esFechaPasada(fecha),
    }
  })
}


const planSemanaHorario = ref<DiaHorarioModal[]>(
  crearPlanSemana(semanaInicioHorario.value, empleadoHorarioId.value)
)

/* ───────────── Plantilla rápida: copiar horario a varios días ───────────── */
const plantillaRapida = reactive({
  horaInicio: '',
  horaFin: '',
  horaAlmuerzoInicio: '',
  horaAlmuerzoFin: '',
  libre: false,
})

const diasSeleccionados = ref<string[]>([])

watch(
  [semanaInicioHorario, empleadoHorarioId],
  ([fecha, empleadoId]) => {
    planSemanaHorario.value = crearPlanSemana(fecha, empleadoId)
    diasSeleccionados.value = [] // las fechas cambiaron, la selección ya no aplica
  },
  { immediate: true }
)


const alternarDiaSeleccionado = (fecha: string) => {
  const idx = diasSeleccionados.value.indexOf(fecha)
  if (idx === -1) {
    diasSeleccionados.value = [...diasSeleccionados.value, fecha]
  } else {
    diasSeleccionados.value = diasSeleccionados.value.filter((f) => f !== fecha)
  }
}

const seleccionarTodosLosDias = () => {
  diasSeleccionados.value = planSemanaHorario.value
    .filter((dia) => !dia.pasado)
    .map((dia) => dia.fecha)
}

const seleccionarDiasLaborales = () => {
  // El plan siempre empieza en lunes (índices 0-4 = lunes a viernes)
  diasSeleccionados.value = planSemanaHorario.value
    .filter((dia, index) => !dia.pasado && index < 5)
    .map((dia) => dia.fecha)
}

const limpiarSeleccionDias = () => {
  diasSeleccionados.value = []
}

const puedeAplicarPlantilla = computed(() => {
  if (diasSeleccionados.value.length === 0) return false
  if (plantillaRapida.libre) return true
  return !!plantillaRapida.horaInicio &&
    !!plantillaRapida.horaFin &&
    plantillaRapida.horaFin > plantillaRapida.horaInicio &&
    esAlmuerzoValido(
      plantillaRapida.horaInicio,
      plantillaRapida.horaFin,
      plantillaRapida.horaAlmuerzoInicio,
      plantillaRapida.horaAlmuerzoFin
    )
})

const aplicarPlantillaADias = () => {
  if (!puedeAplicarPlantilla.value) return
  planSemanaHorario.value = planSemanaHorario.value.map((dia) => {
    if (dia.pasado || !diasSeleccionados.value.includes(dia.fecha)) return dia
    return {
      ...dia,
      libre: plantillaRapida.libre,
      horaInicio: plantillaRapida.libre ? '' : plantillaRapida.horaInicio,
      horaFin: plantillaRapida.libre ? '' : plantillaRapida.horaFin,
      horaAlmuerzoInicio: plantillaRapida.libre ? '' : plantillaRapida.horaAlmuerzoInicio,
      horaAlmuerzoFin: plantillaRapida.libre ? '' : plantillaRapida.horaAlmuerzoFin,
    }
  })
}

const reiniciarPlantillaRapida = () => {
  plantillaRapida.horaInicio = ''
  plantillaRapida.horaFin = ''
  plantillaRapida.horaAlmuerzoInicio = ''
  plantillaRapida.horaAlmuerzoFin = ''
  plantillaRapida.libre = false
  diasSeleccionados.value = []
}

const formatearHora12 = (horaTexto: string | null | undefined) => {
  if (!horaTexto) return '--:--'
  const [h, m] = horaTexto.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return horaTexto
  const periodo = h >= 12 ? 'PM' : 'AM'
  const hora12 = h % 12 === 0 ? 12 : h % 12
  return `${hora12}:${String(m).padStart(2, '0')} ${periodo}`
}

const esAlmuerzoValido = (
  horaInicio: string,
  horaFin: string,
  horaAlmuerzoInicio: string,
  horaAlmuerzoFin: string
) =>
  (!horaAlmuerzoInicio && !horaAlmuerzoFin) ||
  (!!horaAlmuerzoInicio &&
    !!horaAlmuerzoFin &&
    horaAlmuerzoInicio >= horaInicio &&
    horaAlmuerzoFin <= horaFin &&
    horaAlmuerzoFin > horaAlmuerzoInicio)

const abrirModalHorario = async () => {
  empleadoHorarioId.value = ''
  semanaInicioHorario.value = fechaDeHoy
  reiniciarPlantillaRapida()

  try {
    await cargarHorarios(true)
  } catch (err) {
    window.alert(err instanceof Error ? err.message : 'No se pudieron cargar los horarios guardados.')
  }

  planSemanaHorario.value = crearPlanSemana(semanaInicioHorario.value, empleadoHorarioId.value)
  mostrarModalHorario.value = true
}

const cerrarModalHorario = () => {
  mostrarModalHorario.value = false
}

const puedeGuardarHorario = computed(() => {
  if (!empleadoHorarioId.value || planSemanaHorario.value.length !== 7) return false
  return planSemanaHorario.value.every((dia) => {
    if (dia.pasado) return true // los pasados no bloquean el guardado, se ignoran
    if (dia.libre) return true
    return !!dia.horaInicio &&
      !!dia.horaFin &&
      dia.horaFin > dia.horaInicio &&
      esAlmuerzoValido(dia.horaInicio, dia.horaFin, dia.horaAlmuerzoInicio, dia.horaAlmuerzoFin)
  })
})

const guardarHorarioSemanal = () => {
  if (!puedeGuardarHorario.value) return
  const empleadoId = empleadoHorarioId.value

  const turnosSemana = planSemanaHorario.value
    .filter((dia) => !dia.pasado) // 👈 no tocar días que ya pasaron
    .map((dia) => ({
      empleadoId,
      fecha: dia.fecha,
      horaInicio: dia.libre ? '00:00' : dia.horaInicio,
      horaFin: dia.libre ? '00:00' : dia.horaFin,
      horaAlmuerzoInicio: dia.libre ? null : (dia.horaAlmuerzoInicio || null),
      horaAlmuerzoFin: dia.libre ? null : (dia.horaAlmuerzoFin || null),
      libre: dia.libre,
      horasExtra: false,
      nota: dia.libre ? 'Libre' : 'Horario semanal',
    }))

  if (turnosSemana.length > 0) {
    programarTurnosSemana(turnosSemana)
  }
  mostrarModalHorario.value = false
}

const abrirModalHorarioIndividual = (fecha = fechaDeHoy) => {
  horarioIndividual.empleadoId = ''
  horarioIndividual.fecha = fecha
  horarioIndividual.horaInicio = ''
  horarioIndividual.horaFin = ''
  horarioIndividual.horaAlmuerzoInicio = ''
  horarioIndividual.horaAlmuerzoFin = ''
  errorHorarioIndividual.value = ''
  mostrarModalHorarioIndividual.value = true
}

const cargarHorarioIndividualExistente = () => {
  if (!horarioIndividual.empleadoId || !horarioIndividual.fecha) return
  const existente = turnos.value.find(
    (turno) => turno.empleadoId === horarioIndividual.empleadoId && turno.fecha === horarioIndividual.fecha
  )
  horarioIndividual.horaInicio = existente && !existente.libre ? existente.horaInicio : ''
  horarioIndividual.horaFin = existente && !existente.libre ? existente.horaFin : ''
  horarioIndividual.horaAlmuerzoInicio = existente?.horaAlmuerzoInicio ?? ''
  horarioIndividual.horaAlmuerzoFin = existente?.horaAlmuerzoFin ?? ''
}

watch(
  [() => horarioIndividual.empleadoId, () => horarioIndividual.fecha],
  cargarHorarioIndividualExistente
)

const cerrarModalHorarioIndividual = () => {
  mostrarModalHorarioIndividual.value = false
}

const puedeGuardarHorarioIndividual = computed(() => {
  const horario = horarioIndividual
  return !!horario.empleadoId &&
    !!horario.fecha &&
    !!horario.horaInicio &&
    !!horario.horaFin &&
    horario.horaFin > horario.horaInicio &&
    esAlmuerzoValido(
      horario.horaInicio,
      horario.horaFin,
      horario.horaAlmuerzoInicio,
      horario.horaAlmuerzoFin
    )
})

const guardarHorarioIndividual = async () => {
  if (!puedeGuardarHorarioIndividual.value || guardandoHorarioIndividual.value) return
  guardandoHorarioIndividual.value = true
  errorHorarioIndividual.value = ''
  const horario = horarioIndividual

  programarTurnosSemana([{
    empleadoId: horario.empleadoId,
    fecha: horario.fecha,
    horaInicio: horario.horaInicio,
    horaFin: horario.horaFin,
    horaAlmuerzoInicio: horario.horaAlmuerzoInicio || null,
    horaAlmuerzoFin: horario.horaAlmuerzoFin || null,
    libre: false,
    horasExtra: false,
    nota: 'Horario individual',
  }])

  try {
    await guardarTurnosAhora()
    cerrarModalHorarioIndividual()
  } catch (err) {
    errorHorarioIndividual.value = err instanceof Error ? err.message : 'No se pudo guardar el horario.'
  } finally {
    guardandoHorarioIndividual.value = false
  }
}

/* ───────────── Editar/eliminar un turno individual desde el calendario ───────────── */
interface TurnoEditando {
  id: string
  empleadoId: string
  fecha: string
  libre: boolean
  horaInicio: string
  horaFin: string
  horaAlmuerzoInicio: string
  horaAlmuerzoFin: string
}

const mostrarModalEditarTurno = ref(false)
const guardandoEdicionTurno = ref(false)
const turnoEditando = ref<TurnoEditando | null>(null)

const abrirModalEditarTurno = (turnoId: string) => {
  const turno = turnos.value.find((t) => t.id === turnoId)
  if (!turno) return
  turnoEditando.value = {
    id: turno.id,
    empleadoId: turno.empleadoId,
    fecha: turno.fecha,
    libre: !!turno.libre,
    horaInicio: turno.libre ? '' : turno.horaInicio,
    horaFin: turno.libre ? '' : turno.horaFin,
    horaAlmuerzoInicio: turno.horaAlmuerzoInicio ?? '',
    horaAlmuerzoFin: turno.horaAlmuerzoFin ?? '',
  }
  mostrarModalEditarTurno.value = true
}

const cerrarModalEditarTurno = () => {
  mostrarModalEditarTurno.value = false
  turnoEditando.value = null
}

const puedeGuardarEdicionTurno = computed(() => {
  if (!turnoEditando.value) return false
  if (turnoEditando.value.libre) return true
  return !!turnoEditando.value.horaInicio &&
    !!turnoEditando.value.horaFin &&
    turnoEditando.value.horaFin > turnoEditando.value.horaInicio &&
    esAlmuerzoValido(
      turnoEditando.value.horaInicio,
      turnoEditando.value.horaFin,
      turnoEditando.value.horaAlmuerzoInicio,
      turnoEditando.value.horaAlmuerzoFin
    )
})

const guardarEdicionTurno = async () => {
  if (!turnoEditando.value || !puedeGuardarEdicionTurno.value || guardandoEdicionTurno.value) return
  guardandoEdicionTurno.value = true
  const t = turnoEditando.value

  programarTurnosSemana([
    {
      empleadoId: t.empleadoId,
      fecha: t.fecha,
      horaInicio: t.libre ? '00:00' : t.horaInicio,
      horaFin: t.libre ? '00:00' : t.horaFin,
      horaAlmuerzoInicio: t.libre ? null : (t.horaAlmuerzoInicio || null),
      horaAlmuerzoFin: t.libre ? null : (t.horaAlmuerzoFin || null),
      libre: t.libre,
      horasExtra: false,
      nota: t.libre ? 'Libre' : 'Horario editado',
    },
  ])

  try {
    await guardarTurnosAhora()
    cerrarModalEditarTurno()
  } catch (err) {
    window.alert(err instanceof Error ? err.message : 'No se pudo guardar la edición del horario.')
  } finally {
    guardandoEdicionTurno.value = false
  }
}

const eliminarTurnoDesdeModal = async () => {
  if (!turnoEditando.value) return
  try {
    await eliminarTurnoGuardado(turnoEditando.value.id)
    cerrarModalEditarTurno()
  } catch (err) {
    window.alert(err instanceof Error ? err.message : 'No se pudo eliminar el horario.')
  }
}

/* ───────────── Personal: marcaje del empleado vinculado a la sesión ───────────── */
const turnoDeHoy = computed(() =>
  empleadoActivo.value ? turnoDeHoyDe(empleadoActivo.value.id).value : null
)

const progresoTurnoHoy = computed(() => {
  const turno = turnoDeHoy.value
  if (!turno || turno.libre) return null

  const inicio = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
  const fin = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
  const duracion = fin - inicio
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || duracion <= 0) return null

  const ahoraMs = ahora.value.getTime()
  const transcurrido = Math.max(0, Math.min(100, ((ahoraMs - inicio) / duracion) * 100))
  const registro = empleadoActivo.value
    ? registroDeHoy(empleadoActivo.value.id)
    : undefined
  const puntualidad = estadoPuntualidad(registro, turno)
  const entradaMs = registro?.horaEntrada ? new Date(registro.horaEntrada).getTime() : null
  const llegadaTarde = !!puntualidad?.tarde && entradaMs !== null && Number.isFinite(entradaMs)
  const retrasoActivo = entradaMs === null && ahoraMs > inicio + 60_000
  const tarde = llegadaTarde || retrasoActivo
  const finRetraso = llegadaTarde && entradaMs !== null
    ? Math.min(entradaMs, ahoraMs, fin)
    : retrasoActivo
      ? Math.min(ahoraMs, fin)
      : inicio
  const retraso = tarde
    ? Math.max(0, Math.min(transcurrido, ((finRetraso - inicio) / duracion) * 100))
    : 0
  const minutosTarde = llegadaTarde
    ? puntualidad?.minutos ?? 0
    : Math.max(1, Math.floor((ahoraMs - inicio) / 60_000))
  const estado = llegadaTarde
    ? `Tarde · ${minutosTarde} min`
    : retrasoActivo && ahoraMs >= fin
      ? 'Sin entrada'
      : retrasoActivo
        ? `Retraso · ${minutosTarde} min`
        : ahoraMs < inicio
          ? 'Próximo turno'
          : ahoraMs >= fin
            ? 'Finalizado'
            : 'En curso'

  return {
    transcurrido,
    retraso,
    pasado: Math.max(0, transcurrido - retraso),
    restante: Math.max(0, 100 - transcurrido),
    estado,
    tarde,
  }
})

const ventana = computed(() => ventanaEntrada(turnoDeHoy.value, ahora.value))

const asistenciaActiva = computed(() =>
  empleadoActivo.value ? entradaMarcada(empleadoActivo.value.id) : false
)

const asistenciaBloqueada = computed(() => {
  if (!empleadoActivo.value) return true
  if (entradaMarcada(empleadoActivo.value.id)) return false
  if (salidaMarcada(empleadoActivo.value.id) && turnoSigueVigente(turnoDeHoy.value, ahora.value)) return false
  return !ventana.value.puedeActivar
})

const etiquetaAsistencia = computed(() => {
  if (!empleadoActivo.value) return 'Asistencia'
  if (entradaMarcada(empleadoActivo.value.id)) return 'Marcar salida'
  if (salidaMarcada(empleadoActivo.value.id)) {
    return turnoSigueVigente(turnoDeHoy.value, ahora.value) ? 'Reanudar turno' : 'Salida registrada'
  }
  return 'Registrar entrada'
})

const detalleAsistencia = computed(() => {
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

  if (entradaMarcada(empleadoActivo.value.id)) {
    registrarSalida(empleadoActivo.value.id)
  }
}

const proximoTurno = computed(() =>
  empleadoActivo.value ? proximoTurnoDe(empleadoActivo.value.id).value : null
)

const semanaUsuario = computed(() => {
  if (!empleadoActivo.value) return []
  const lunes = new Date(`${fechaDeHoy}T00:00:00`)
  const diaSemana = lunes.getDay()
  lunes.setDate(lunes.getDate() + (diaSemana === 0 ? -6 : 1 - diaSemana) + semanaUsuarioOffset.value * 7)
  return Array.from({ length: 7 }, (_, indice) => {
    const fechaDia = new Date(lunes)
    fechaDia.setDate(lunes.getDate() + indice)
    const fecha = formatearFechaLocal(fechaDia)
    return {
      fecha,
      turno: turnos.value.find((turno) =>
        turno.empleadoId === empleadoActivo.value?.id && turno.fecha === fecha
      ) ?? null,
    }
  })
})
const rangoSemanaUsuario = computed(() => {
  if (semanaUsuario.value.length !== 7) return ''
  return `${formatearFecha(semanaUsuario.value[0].fecha)} – ${formatearFecha(semanaUsuario.value[6].fecha)}`
})

const horaEnDecimal = (hora: string) => {
  const [horas, minutos] = hora.split(':').map(Number)
  return horas + minutos / 60
}

const formatearHoraCalendario = (hora: number) => {
  const minutosTotales = Math.round(hora * 60)
  const horas = Math.floor(minutosTotales / 60)
  const minutos = minutosTotales % 60
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`
}

const formatearHoraIncidencia = (marca: number) =>
  new Intl.DateTimeFormat('es-SV', {
    timeZone: 'America/El_Salvador',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(marca))

type TipoIncidenciaSemana = 'tarde' | 'pausado' | 'salida-temprana' | 'falto'
const UMBRAL_PAUSA_MS = 60_000
type TramoCalendarioMs = { inicio: number; fin: number | null }
type IncidenciaSemana = {
  tipo: TipoIncidenciaSemana
  inicio: number
  fin: number
  top: number
  alto: number
  etiqueta: string
}
const combinarTramosConReconexionRapida = (tramos: TramoCalendarioMs[]) => {
  const combinados: TramoCalendarioMs[] = []
  for (const tramo of tramos) {
    const anterior = combinados[combinados.length - 1]
    if (anterior?.fin !== null && anterior?.fin !== undefined) {
      const pausaMs = tramo.inicio - anterior.fin
      if (pausaMs >= 0 && pausaMs < UMBRAL_PAUSA_MS) {
        anterior.fin = tramo.fin
        continue
      }
    }
    combinados.push({ ...tramo })
  }
  return combinados
}
type DetalleCalendarioSemana = {
  tipo: 'ayuda' | TipoIncidenciaSemana
  titulo: string
  subtitulo: string
}
type TramoConectadoCalabrio = {
  id: string
  inicio: number
  fin: number
  top: number
  alto: number
}

const detalleCalendarioSemana = ref<DetalleCalendarioSemana | null>(null)
const abrirAyudaSemana = () => {
  detalleCalendarioSemana.value = {
    tipo: 'ayuda',
    titulo: 'Cómo leer los colores',
    subtitulo: 'Progreso e incidencias de cada turno',
  }
}

const abrirDetalleIncidenciaSemana = (incidencia: IncidenciaSemana, incidencias: IncidenciaSemana[]) => {
  const titulos: Record<TipoIncidenciaSemana, string> = {
    tarde: 'Tardanza',
    pausado: 'Pausa',
    'salida-temprana': 'Salida temprana',
    falto: 'Faltó',
  }
  const inicio = formatearHoraIncidencia(incidencia.inicio)
  const fin = formatearHoraIncidencia(incidencia.fin)
  const formatearDuracion = (duracionMs: number) => {
    const minutosTotales = Math.max(0, Math.round(duracionMs / 60_000))
    const horas = Math.floor(minutosTotales / 60)
    const minutos = minutosTotales % 60
    return horas > 0 ? `${horas} h ${minutos} min` : `${minutos} min`
  }
  const total = formatearDuracion(incidencia.fin - incidencia.inicio)
  const sumaPausas = formatearDuracion(
    incidencias
      .filter((item) => item.tipo === 'pausado')
      .reduce((suma, item) => suma + item.fin - item.inicio, 0)
  )
  const detalle = incidencia.tipo === 'pausado'
    ? `Desconexión: ${inicio} · Suma de pausas: ${sumaPausas}`
    : incidencia.tipo === 'salida-temprana'
      ? `Desconexión: ${inicio} · Total: ${total}`
    : incidencia.tipo === 'tarde'
      ? `Entrada: ${fin} · Total: ${total}`
      : `Horario: ${inicio}–${fin} · Total: ${total}`

  detalleCalendarioSemana.value = {
    tipo: incidencia.tipo,
    titulo: titulos[incidencia.tipo],
    subtitulo: detalle,
  }
}

const cerrarDetalleCalendarioSemana = () => {
  detalleCalendarioSemana.value = null
}

const progresoTurnoFecha = (
  fecha: string,
  turno: TurnoProgramado,
  empleadoId = empleadoActivo.value?.id ?? ''
) => {
  if (turno.libre) return null

  const inicio = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const fin = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const duracion = fin - inicio
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || duracion <= 0) return null

  const ahoraMs = ahora.value.getTime()
  const empleado = empleados.value.find((item) => item.id === empleadoId)
  if (empleado?.rol === 'administrador') {
    const transcurrido = fecha < fechaDeHoy
      ? 100
      : fecha > fechaDeHoy
        ? 0
        : Math.max(0, Math.min(100, ((ahoraMs - inicio) / duracion) * 100))
    return {
      transcurrido,
      retraso: 0,
      pasado: transcurrido,
      restante: 100 - transcurrido,
      estado: 'Sin control de asistencia',
      tarde: false,
      falto: false,
      incidencias: [],
      sinControlAsistencia: true,
    }
  }

  const registro = empleadoId
    ? registros.value.find((item) => item.empleadoId === empleadoId && item.fecha === fecha)
    : undefined
  const puntualidad = estadoPuntualidad(registro, turno)
  const tramos = registro?.segmentos?.length
    ? registro.segmentos
    : registro?.horaEntrada
      ? [{ inicio: registro.horaEntrada, fin: registro.horaSalida }]
      : []
  const tramosValidos = combinarTramosConReconexionRapida(tramos
    .map((tramo) => ({
      inicio: new Date(tramo.inicio).getTime(),
      fin: tramo.fin ? new Date(tramo.fin).getTime() : null,
    }))
    .filter((tramo) => Number.isFinite(tramo.inicio))
    .sort((a, b) => a.inicio - b.inicio))
  const primeraEntrada = tramosValidos[0]?.inicio ?? null
  const faltaManual = notificaciones.value.some((notificacion) =>
    notificacion.tipo === 'falto' &&
    notificacion.destinatario === 'administrador' &&
    notificacion.empleadoId === empleadoId &&
    notificacion.fecha === fecha
  )
  const falto = tramosValidos.length === 0 && (
    faltaManual ||
    (fecha < fechaDeHoy || (fecha === fechaDeHoy && ahoraMs >= fin))
  )
  const llegadaTarde = fecha <= fechaDeHoy &&
    primeraEntrada !== null &&
    (puntualidad?.tarde ?? primeraEntrada > inicio + 60_000)
  const retrasoActivo = fecha === fechaDeHoy &&
    primeraEntrada === null &&
    !falto &&
    ahoraMs > inicio + 60_000
  const tarde = llegadaTarde || retrasoActivo
  const transcurrido = fecha < fechaDeHoy
    ? 100
    : fecha > fechaDeHoy
      ? 0
      : Math.max(0, Math.min(100, ((ahoraMs - inicio) / duracion) * 100))
  const finRetraso = llegadaTarde && primeraEntrada !== null
    ? Math.min(primeraEntrada, fin)
    : retrasoActivo
      ? Math.min(ahoraMs, fin)
      : inicio
  const retraso = tarde
    ? Math.max(0, Math.min(transcurrido, ((finRetraso - inicio) / duracion) * 100))
    : 0
  const incidencias: IncidenciaSemana[] = []
  const agregarIncidencia = (
    tipo: TipoIncidenciaSemana,
    inicioIncidencia: number,
    finIncidencia: number,
    texto: string
  ) => {
    const inicioVisible = Math.max(inicio, inicioIncidencia)
    const finVisible = Math.min(fin, finIncidencia)
    if (finVisible <= inicioVisible) return
    incidencias.push({
      tipo,
      inicio: inicioVisible,
      fin: finVisible,
      top: ((inicioVisible - inicio) / duracion) * 100,
      alto: ((finVisible - inicioVisible) / duracion) * 100,
      etiqueta: `${texto} ${formatearHoraIncidencia(inicioVisible)}–${formatearHoraIncidencia(finVisible)}`,
    })
  }

  if (falto) {
    agregarIncidencia('falto', inicio, fin, 'Faltó')
  } else if (llegadaTarde && primeraEntrada !== null) {
    agregarIncidencia('tarde', inicio, primeraEntrada, 'Tarde')
  } else if (retrasoActivo) {
    agregarIncidencia('tarde', inicio, Math.min(ahoraMs, fin), 'Tarde')
  }

  for (let index = 0; index < tramosValidos.length - 1; index += 1) {
    const salida = tramosValidos[index].fin
    const reconexion = tramosValidos[index + 1].inicio
    if (salida !== null && reconexion - salida >= UMBRAL_PAUSA_MS) {
      agregarIncidencia('pausado', salida, reconexion, 'Pausado')
    }
  }

  const ultimoTramo = tramosValidos[tramosValidos.length - 1]
  if (ultimoTramo?.fin !== null && ultimoTramo?.fin !== undefined && !registro?.salidaAutomatica) {
    const salida = ultimoTramo.fin
    if (fecha === fechaDeHoy && ahoraMs < fin && ahoraMs - salida >= UMBRAL_PAUSA_MS) {
      agregarIncidencia('pausado', salida, Math.min(ahoraMs, fin), 'Pausado')
    } else if (fecha <= fechaDeHoy && salida < fin - 60_000) {
      agregarIncidencia('salida-temprana', salida, fin, 'Salida temprana')
    }
  }

  if (!falto) {
    notificacionesAdmin.value
      .filter((notificacion) =>
        notificacion.empleadoId === empleadoId &&
        notificacion.fecha === fecha &&
        notificacion.programada &&
        (notificacion.tipo === 'pausa' || notificacion.tipo === 'salida') &&
        (notificacion.minutos ?? 0) > 0
      )
      .forEach((notificacion) => {
        const inicioEvento = new Date(notificacion.hora).getTime()
        const finEvento = notificacion.tipo === 'pausa'
          ? inicioEvento + (notificacion.minutos ?? 0) * 60_000
          : fin
        const tipoIncidencia = notificacion.tipo === 'pausa' ? 'pausado' : 'salida-temprana'
        const existente = incidencias.find((incidencia) =>
          incidencia.tipo === tipoIncidencia &&
          Math.abs(incidencia.inicio - inicioEvento) < UMBRAL_PAUSA_MS
        )
        if (existente) {
          if (finEvento > existente.fin) {
            existente.fin = Math.min(fin, finEvento)
            existente.alto = ((existente.fin - existente.inicio) / duracion) * 100
          }
          return
        }
        agregarIncidencia(
          tipoIncidencia,
          inicioEvento,
          finEvento,
          notificacion.tipo === 'pausa' ? 'Pausa programada' : 'Salida temprana'
        )
      })
  }

  const estado = falto
    ? 'Faltó'
    : incidencias.some((incidencia) => incidencia.tipo === 'salida-temprana')
    ? 'Salida temprana'
    : incidencias.some((incidencia) => incidencia.tipo === 'pausado')
      ? 'Pausado'
      : tarde
        ? 'Tarde'
        : fecha > fechaDeHoy
          ? 'Programado'
          : fecha < fechaDeHoy || ahoraMs >= fin
            ? 'Finalizado'
            : ahoraMs < inicio
              ? 'Próximo'
              : 'En curso'

  return {
    transcurrido,
    retraso,
    pasado: Math.max(0, transcurrido - retraso),
    restante: Math.max(0, 100 - transcurrido),
    estado,
    tarde,
    falto,
    incidencias,
    sinControlAsistencia: false,
  }
}

const tramosConectadosCalendario = (
  fecha: string,
  turno: TurnoProgramado | null,
  empleadoId: string
): TramoConectadoCalabrio[] => {
  if (!turno || turno.libre || !empleadoId || fecha > fechaDeHoy) return []
  const registro = registros.value.find((item) =>
    item.empleadoId === empleadoId && item.fecha === fecha
  )
  if (!registro || registro.pagado) return []

  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const duracionTurno = finTurno - inicioTurno
  if (!Number.isFinite(duracionTurno) || duracionTurno <= 0) return []

  const segmentos = registro.segmentos?.length
    ? registro.segmentos
    : registro.horaEntrada
      ? [{ inicio: registro.horaEntrada, fin: registro.horaSalida }]
      : []

  const segmentosCombinados = combinarTramosConReconexionRapida(
    segmentos.map((segmento) => ({
      inicio: new Date(segmento.inicio).getTime(),
      fin: segmento.fin ? new Date(segmento.fin).getTime() : ahora.value.getTime(),
    }))
      .filter((segmento) => Number.isFinite(segmento.inicio) && Number.isFinite(segmento.fin))
      .sort((a, b) => a.inicio - b.inicio)
  )

  return segmentosCombinados.flatMap((segmento, index) => {
    const inicioReal = segmento.inicio
    const finReal = segmento.fin ?? ahora.value.getTime()
    const inicio = Math.max(inicioTurno, inicioReal)
    const fin = Math.min(finTurno, finReal, ahora.value.getTime())
    if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin <= inicio) return []
    return [{
      id: `${fecha}-${index}-${inicio}`,
      inicio,
      fin,
      top: ((inicio - inicioTurno) / duracionTurno) * 100,
      alto: ((fin - inicio) / duracionTurno) * 100,
    }]
  })
}

const posicionAlmuerzoCalendario = (turno: TurnoProgramado | null) => {
  if (!turno || turno.libre || !turno.horaAlmuerzoInicio || !turno.horaAlmuerzoFin) return null
  const inicioTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
  const inicioAlmuerzo = Math.max(
    inicioTurno,
    combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoInicio).getTime()
  )
  const finAlmuerzo = Math.min(
    finTurno,
    combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoFin).getTime()
  )
  const duracionTurno = finTurno - inicioTurno
  if (duracionTurno <= 0 || finAlmuerzo <= inicioAlmuerzo) return null
  return {
    top: ((inicioAlmuerzo - inicioTurno) / duracionTurno) * 100,
    alto: ((finAlmuerzo - inicioAlmuerzo) / duracionTurno) * 100,
    horaInicio: turno.horaAlmuerzoInicio,
    horaFin: turno.horaAlmuerzoFin,
  }
}

const calcularRangoHorarioSemana = (dias: Array<{ turno: TurnoProgramado | null }>) => {
  const horarios = dias.flatMap(({ turno }) =>
    turno && !turno.libre
      ? [horaEnDecimal(turno.horaInicio), horaEnDecimal(turno.horaFin)]
      : []
  )

  if (horarios.length === 0) {
    return {
      inicio: 6,
      duracion: 16,
      marcas: Array.from({ length: 32 }, (_, index) => 6 + index / 2),
    }
  }

  let inicio = Math.max(0, Math.floor(Math.min(...horarios)) - 1)
  let fin = Math.min(24, Math.ceil(Math.max(...horarios)) + 1)
  if (fin - inicio < 10) {
    const faltante = 10 - (fin - inicio)
    inicio = Math.max(0, inicio - Math.ceil(faltante / 2))
    fin = Math.min(24, fin + Math.floor(faltante / 2))
    if (fin - inicio < 10) inicio = Math.max(0, fin - 10)
  }

  const duracion = fin - inicio
  return {
    inicio,
    duracion,
    marcas: Array.from({ length: duracion * 2 }, (_, index) => inicio + index / 2),
  }
}

const rangoHorarioSemana = computed(() => calcularRangoHorarioSemana(semanaUsuario.value))

const posicionTurnoSemana = (
  turno: TurnoProgramado,
  rango = rangoHorarioSemana.value
) => {
  const inicio = Math.max(rango.inicio, horaEnDecimal(turno.horaInicio))
  const fin = Math.min(rango.inicio + rango.duracion, horaEnDecimal(turno.horaFin))
  return {
    top: ((inicio - rango.inicio) / rango.duracion) * 100,
    alto: ((fin - inicio) / rango.duracion) * 100,
  }
}

const calendarioSemanaUsuario = computed(() =>
  semanaUsuario.value.map((dia) => ({
    ...dia,
    progreso: dia.turno ? progresoTurnoFecha(dia.fecha, dia.turno) : null,
    posicion: dia.turno && !dia.turno.libre ? posicionTurnoSemana(dia.turno) : null,
    almuerzo: posicionAlmuerzoCalendario(dia.turno),
  }))
)

const semanaAdminPersona = computed(() => {
  const lunes = new Date(`${fechaDeHoy}T00:00:00`)
  const diaSemana = lunes.getDay()
  lunes.setDate(lunes.getDate() + (diaSemana === 0 ? -6 : 1 - diaSemana) + semanaAdminPersonaOffset.value * 7)
  return Array.from({ length: 7 }, (_, index) => {
    const fechaDia = new Date(lunes)
    fechaDia.setDate(lunes.getDate() + index)
    const fecha = formatearFechaLocal(fechaDia)
    const turno = turnos.value.find((item) =>
      item.empleadoId === empleadoCalendarioAdminId.value && item.fecha === fecha
    ) ?? null
    return { fecha, turno }
  })
})

const rangoHorarioAdminPersona = computed(() =>
  calcularRangoHorarioSemana(semanaAdminPersona.value)
)

const rangoSemanaAdminPersona = computed(() => {
  const dias = semanaAdminPersona.value
  if (dias.length === 0) return ''
  return `${formatearFecha(dias[0].fecha)} - ${formatearFecha(dias[dias.length - 1].fecha)}`
})

const calendarioAdminPersonaSemana = computed(() =>
  semanaAdminPersona.value.map((dia) => ({
    ...dia,
    progreso: dia.turno
      ? progresoTurnoFecha(dia.fecha, dia.turno, empleadoCalendarioAdminId.value)
      : null,
    posicion: dia.turno && !dia.turno.libre
      ? posicionTurnoSemana(dia.turno, rangoHorarioAdminPersona.value)
      : null,
    almuerzo: posicionAlmuerzoCalendario(dia.turno),
    tramosConectados: tramosConectadosCalendario(dia.fecha, dia.turno, empleadoCalendarioAdminId.value),
  }))
)

const posicionHoraActual = computed(() => {
  const rango = rangoHorarioSemana.value
  const inicioDia = combinarFechaHoraCentroamerica(fechaDeHoy, '00:00').getTime()
  const horaActual = (ahora.value.getTime() - inicioDia) / 3_600_000
  if (horaActual < rango.inicio || horaActual > rango.inicio + rango.duracion) return null
  return ((horaActual - rango.inicio) / rango.duracion) * 100
})

const posicionHoraActualAdminPersona = computed(() => {
  const rango = rangoHorarioAdminPersona.value
  const inicioDia = combinarFechaHoraCentroamerica(fechaDeHoy, '00:00').getTime()
  const horaActual = (ahora.value.getTime() - inicioDia) / 3_600_000
  if (horaActual < rango.inicio || horaActual > rango.inicio + rango.duracion) return null
  return ((horaActual - rango.inicio) / rango.duracion) * 100
})

const diasSemanaRefs = ref<HTMLElement[]>([])
const diasAdminPersonaRefs = ref<HTMLElement[]>([])
const centrarDiaActual = async () => {
  if (typeof window === 'undefined' || window.innerWidth > 900 || vistaCalendario.value !== 'semana') return
  await nextTick()
  const indiceHoy = semanaUsuario.value.findIndex((dia) => dia.fecha === fechaDeHoy)
  diasSemanaRefs.value[indiceHoy]?.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' })
}

const centrarDiaAdminPersona = async () => {
  if (
    typeof window === 'undefined' ||
    window.innerWidth > 900 ||
    !mostrarModalHorarioPersonalAdmin.value ||
    semanaAdminPersonaOffset.value !== 0
  ) return
  await nextTick()
  const indiceHoy = semanaAdminPersona.value.findIndex((dia) => dia.fecha === fechaDeHoy)
  diasAdminPersonaRefs.value[indiceHoy]?.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' })
}

watch([vistaCalendario, semanaUsuario], () => {
  void centrarDiaActual()
}, { flush: 'post' })
watch(
  [mostrarModalHorarioPersonalAdmin, empleadoCalendarioAdminId, semanaAdminPersonaOffset],
  () => void centrarDiaAdminPersona(),
  { flush: 'post' }
)

const turnosAdminFecha = computed(() => turnosDeFecha(fechaCalendarioAdmin.value).value)
const notificacionesAdmin = computed(() =>
  notificaciones.value.filter((n) => n.destinatario === 'administrador')
)
const pausaNotificadaEsVisible = (notificacion: NotificacionHorario) => {
  const registro = registros.value.find((item) =>
    item.empleadoId === notificacion.empleadoId && item.fecha === notificacion.fecha
  )
  const segmentos = registro?.segmentos ?? []
  const indice = segmentos.findIndex((segmento) =>
    !!segmento.fin &&
    Math.abs(new Date(segmento.fin).getTime() - new Date(notificacion.hora).getTime()) < 1000
  )
  if (!registro || indice < 0) return false

  const inicioPausa = new Date(segmentos[indice].fin as string).getTime()
  const siguiente = segmentos[indice + 1]
  if (siguiente) {
    return new Date(siguiente.inicio).getTime() - inicioPausa >= UMBRAL_PAUSA_MS
  }
  const turno = turnoParaEvento(notificacion.empleadoId, notificacion.fecha)
  const finTurno = turno
    ? combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
    : Number.POSITIVE_INFINITY
  return registro.fecha === fechaDeHoy &&
    !registro.salidaAutomatica &&
    ahora.value.getTime() - inicioPausa >= UMBRAL_PAUSA_MS &&
    ahora.value.getTime() < finTurno
}
const notificacionesUsuario = computed(() => {
  const empleadoId = empleadoActivo.value?.id
  if (!empleadoId) return []
  return notificaciones.value
    .filter((n) => n.destinatario === 'usuario' && n.empleadoId === empleadoId)
    .slice(0, 5)
})
const tardanzasHoy = computed(() =>
  notificacionesAdmin.value.filter((n) => n.tipo === 'entrada_tarde')
)
const reportesEntradaParaFecha = (fecha: string) =>
  registros.value
    .filter((registro) => registro.fecha === fecha)
    .map((registro) => {
      const empleado = empleados.value.find((e) => e.id === registro.empleadoId) ?? null
      const turno = turnos.value.find((turno) =>
        turno.empleadoId === registro.empleadoId && turno.fecha === fecha
      ) ?? null
      const puntualidad = estadoPuntualidad(registro, turno)
      const segmentos = (registro.segmentos ?? []).map((segmento, index) => {
        const inicio = new Date(segmento.inicio)
        const fin = segmento.fin ? new Date(segmento.fin) : null
        const horas = Math.max(((fin ?? ahora.value).getTime() - inicio.getTime()) / 1000 / 60 / 60, 0)
        return {
          index,
          inicio: segmento.inicio,
          fin: segmento.fin,
          horas,
          activo: !segmento.fin,
        }
      })
      return {
        registro,
        empleado,
        turno,
        puntualidad,
        segmentos,
        totalHoras: horasDeRegistro(registro, ahora.value),
        totalMonto: montoDeRegistro(registro, ahora.value),
      }
    })
    .filter((item) => !!item.empleado)
    .sort((a, b) => (a.registro.horaEntrada ?? '').localeCompare(b.registro.horaEntrada ?? ''))
const reportesEntradaHoy = computed(() => reportesEntradaParaFecha(fechaDeHoy))
const normalizarNombreEvento = (nombre: string) =>
  nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
const reportesEntradaFiltrados = computed(() => {
  const busqueda = normalizarNombreEvento(busquedaConexion.value.trim())
  return reportesEntradaHoy.value.filter((item) =>
    (!busqueda || normalizarNombreEvento(item.empleado?.nombre ?? '').includes(busqueda)) &&
    (estadoConexionActivo.value === null || !!item.puntualidad?.tarde === estadoConexionActivo.value)
  )
})
const limpiarFiltrosConexion = () => {
  busquedaConexion.value = ''
  estadoConexionActivo.value = null
}

type EventoJornadaModal = Pick<
  NotificacionHorario,
  'id' | 'empleadoId' | 'empleadoNombre' | 'fecha' | 'hora' | 'mensaje' | 'minutos' | 'creadaAt'
> & {
  tipo: NotificacionHorario['tipo'] | 'falto' | 'almuerzo' | 'salida_temprana'
  programada?: boolean
}
type TipoEventoEditable = 'entrada_tarde' | 'salida' | 'reanudacion' | 'pausa' | 'falto' | 'almuerzo' | 'salida_temprana'

const mostrarEditorEvento = ref(false)
const modoEditorEvento = ref<'agregar' | 'editar'>('agregar')
const eventoSeleccionado = ref<EventoJornadaModal | null>(null)
const eventoEmpleadoId = ref('')
const eventoFecha = ref(fechaDeHoy)
const tipoEditorEvento = ref<TipoEventoEditable>('entrada_tarde')
const horaEditorEvento = ref('')
const duracionEditorEvento = ref(0)
const unidadDuracionEditor = ref<'minutos' | 'horas'>('minutos')
const duracionEditorValor = computed({
  get: () => unidadDuracionEditor.value === 'horas'
    ? duracionEditorEvento.value / 60
    : duracionEditorEvento.value,
  set: (valor: number) => {
    duracionEditorEvento.value = Number.isFinite(valor)
      ? Math.max(0, Math.round(valor * (unidadDuracionEditor.value === 'horas' ? 60 : 1)))
      : 0
  },
})
const duracionEditorMinutos = computed(() => duracionEditorEvento.value)
const guardandoEvento = ref(false)
const errorEditorEvento = ref('')

const eventosJornadaHoy = computed<EventoJornadaModal[]>(() => {
  const registrosConConexion = new Set(
    registros.value
      .filter((registro) =>
        !!registro.horaEntrada ||
        !!registro.horaSalida ||
        !!registro.segmentos?.some((segmento) => !!segmento.inicio)
      )
      .map((registro) => `${registro.empleadoId}-${registro.fecha}`)
  )
  const faltasManuales = new Set(
    notificacionesAdmin.value
      .filter((notificacion) => notificacion.tipo === 'falto')
      .map((notificacion) => `${notificacion.empleadoId}-${notificacion.fecha}`)
  )
  const eventosNotificados: EventoJornadaModal[] = notificacionesAdmin.value
    .filter((notificacion) =>
      ['entrada_tarde', 'salida', 'pausa', 'reanudacion', 'falto'].includes(notificacion.tipo) &&
      (notificacion.tipo !== 'falto' || !registrosConConexion.has(`${notificacion.empleadoId}-${notificacion.fecha}`)) &&
      (notificacion.tipo !== 'pausa' || notificacion.programada || pausaNotificadaEsVisible(notificacion))
    )
    .map((notificacion) => ({
      id: notificacion.id,
      empleadoId: notificacion.empleadoId,
      empleadoNombre: notificacion.empleadoNombre,
      fecha: notificacion.fecha,
      hora: notificacion.hora,
      mensaje: notificacion.mensaje,
      minutos: notificacion.minutos,
      creadaAt: notificacion.creadaAt,
      tipo: notificacion.tipo === 'salida' && notificacion.programada
        ? 'salida_temprana'
        : notificacion.tipo,
      programada: notificacion.programada,
    }))

  const ausenciasPorFecha = new Map<string, { turno: TurnoProgramado; fin: Date }>()

  turnos.value.forEach((turno) => {
    if (
      turno.libre ||
      turno.fecha > fechaDeHoy ||
      !empleados.value.some((empleado) =>
        empleado.id === turno.empleadoId && empleado.rol !== 'administrador'
      ) ||
      registrosConConexion.has(`${turno.empleadoId}-${turno.fecha}`) ||
      faltasManuales.has(`${turno.empleadoId}-${turno.fecha}`)
    ) return

    const fin = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin)
    if (!Number.isFinite(fin.getTime()) || fin.getTime() > ahora.value.getTime()) return

    const finUltimoTurnoDelDia = turnos.value
      .filter((programado) =>
        programado.empleadoId === turno.empleadoId &&
        programado.fecha === turno.fecha &&
        !programado.libre
      )
      .reduce(
        (ultimoFin, programado) => Math.max(
          ultimoFin,
          combinarFechaHoraCentroamerica(programado.fecha, programado.horaFin).getTime()
        ),
        0
      )
    if (finUltimoTurnoDelDia > ahora.value.getTime()) return

    const clave = `${turno.empleadoId}-${turno.fecha}`
    const ausenciaExistente = ausenciasPorFecha.get(clave)
    if (!ausenciaExistente || fin > ausenciaExistente.fin) {
      ausenciasPorFecha.set(clave, { turno, fin })
    }
  })

  const eventosFalta: EventoJornadaModal[] = Array.from(ausenciasPorFecha.values()).map(({ turno, fin }) => ({
    id: `falto-${turno.empleadoId}-${turno.fecha}`,
    empleadoId: turno.empleadoId,
    empleadoNombre: nombreDe(turno.empleadoId),
    fecha: turno.fecha,
    hora: fin.toISOString(),
    mensaje: `No registró entrada durante el turno programado (${turno.horaInicio}–${turno.horaFin}).`,
    creadaAt: fin.toISOString(),
    tipo: 'falto',
  }))

  const eventosAlmuerzo: EventoJornadaModal[] = turnos.value
    .filter((turno) =>
      !turno.libre &&
      turno.horaAlmuerzoInicio &&
      turno.horaAlmuerzoFin
    )
    .map((turno) => {
      const horaInicio = combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoInicio as string).toISOString()
      const horaFin = combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoFin as string).getTime()
      return {
        id: `almuerzo-${turno.empleadoId}-${turno.fecha}`,
        empleadoId: turno.empleadoId,
        empleadoNombre: nombreDe(turno.empleadoId),
        fecha: turno.fecha,
        hora: horaInicio,
        mensaje: `Almuerzo programado (${turno.horaAlmuerzoInicio}–${turno.horaAlmuerzoFin}); no suma tiempo de conexión.`,
        creadaAt: horaInicio,
        tipo: 'almuerzo',
        minutos: Math.max(0, Math.floor((horaFin - new Date(horaInicio).getTime()) / 60_000)),
      }
    })

  return [...eventosNotificados, ...eventosFalta, ...eventosAlmuerzo]
    .sort((a, b) => b.creadaAt.localeCompare(a.creadaAt))
})
const eventosJornadaSeleccionada = computed(() =>
  eventosJornadaHoy.value.filter((evento) => evento.fecha === fechaReporteSeleccionada.value)
)
const limpiarFiltrosEventos = () => {
  busquedaEventos.value = ''
  tipoEventoActivo.value = null
}
const eventosJornadaFiltrados = computed(() => {
  const busqueda = normalizarNombreEvento(busquedaEventos.value.trim())
  return eventosJornadaSeleccionada.value.filter((evento) =>
    (!busqueda || normalizarNombreEvento(evento.empleadoNombre).includes(busqueda)) &&
    (!tipoEventoActivo.value || evento.tipo === tipoEventoActivo.value)
  )
})
const empleadoEventoNombre = computed(() =>
  empleados.value.find((empleado) => empleado.id === eventoEmpleadoId.value)?.nombre ?? 'Empleado'
)
const empleadosConJornadaEvento = computed(() =>
  empleados.value
    .filter((empleado) =>
      empleado.rol !== 'administrador' && (
        tipoEditorEvento.value === 'almuerzo'
          ? turnos.value.some((turno) =>
              turno.empleadoId === empleado.id &&
              turno.fecha === eventoFecha.value &&
              !turno.libre &&
              !registros.value.some((registro) =>
                registro.empleadoId === empleado.id &&
                registro.fecha === eventoFecha.value &&
                registro.pagado
              )
            )
          : tipoEditorEvento.value === 'falto'
          ? turnos.value.some((turno) =>
              turno.empleadoId === empleado.id &&
              turno.fecha === eventoFecha.value &&
              !turno.libre
            ) &&
            !registros.value.some((registro) =>
              registro.empleadoId === empleado.id &&
              registro.fecha === eventoFecha.value &&
              (registro.pagado ||
                !!registro.horaEntrada ||
                !!registro.horaSalida ||
                !!registro.segmentos?.some((segmento) => !!segmento.inicio))
            ) &&
            !eventosJornadaHoy.value.some((evento) =>
              evento.empleadoId === empleado.id &&
              evento.fecha === eventoFecha.value &&
              evento.tipo === 'falto'
            )
          : registros.value.some((registro) =>
              registro.empleadoId === empleado.id &&
              registro.fecha === eventoFecha.value &&
              !registro.pagado &&
              !!registro.segmentos?.length
            )
      )
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
)
const registroParaEvento = (empleadoId: string, fecha: string) =>
  registros.value.find((registro) =>
    registro.empleadoId === empleadoId && registro.fecha === fecha
  ) ?? null
const turnoParaEvento = (empleadoId: string, fecha: string) =>
  turnos.value.find((turno) =>
    turno.empleadoId === empleadoId && turno.fecha === fecha && !turno.libre
  ) ?? null
const turnoEditorEvento = computed(() =>
  turnoParaEvento(eventoEmpleadoId.value, eventoFecha.value)
)
const buscarPausaEnRegistro = (registro: RegistroJornada, horaPausa: string) => {
  const segmentos = registro.segmentos ?? []
  const horaPausaMs = new Date(horaPausa).getTime()
  const indice = segmentos.findIndex((segmento, index) => {
    if (!segmento.fin || Math.abs(new Date(segmento.fin).getTime() - horaPausaMs) >= 1000) return false
    const siguiente = segmentos[index + 1]
    if (siguiente) {
      return new Date(siguiente.inicio).getTime() - horaPausaMs >= UMBRAL_PAUSA_MS
    }
    const turno = turnoParaEvento(registro.empleadoId, registro.fecha)
    const finTurno = turno
      ? combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
      : Number.POSITIVE_INFINITY
    return registro.fecha === fechaDeHoy &&
      !registro.salidaAutomatica &&
      ahora.value.getTime() - horaPausaMs >= UMBRAL_PAUSA_MS &&
      ahora.value.getTime() < finTurno
  })
  if (indice < 0) return null
  const inicioPausa = new Date(segmentos[indice].fin as string).getTime()
  const siguiente = segmentos[indice + 1]
  const finPausa = siguiente ? new Date(siguiente.inicio).getTime() : ahora.value.getTime()
  if (!Number.isFinite(inicioPausa) || !Number.isFinite(finPausa) || finPausa < inicioPausa) return null
  return {
    indiceAnterior: indice,
    indiceSiguiente: siguiente ? indice + 1 : null,
    inicioMs: inicioPausa,
    finMs: finPausa,
  }
}
const buscarPausaProgramadaEnRegistro = (registro: RegistroJornada, horaPausa: string) => {
  const horaPausaMs = new Date(horaPausa).getTime()
  const segmentos = registro.segmentos ?? []
  const indiceAnterior = segmentos.findIndex((segmento) =>
    !!segmento.fin &&
    Math.abs(new Date(segmento.fin).getTime() - horaPausaMs) < 1000
  )
  if (indiceAnterior < 0) return null
  const indiceSiguiente = indiceAnterior + 1 < segmentos.length ? indiceAnterior + 1 : null
  const finMs = indiceSiguiente === null
    ? ahora.value.getTime()
    : new Date(segmentos[indiceSiguiente].inicio).getTime()
  if (!Number.isFinite(horaPausaMs) || !Number.isFinite(finMs) || finMs < horaPausaMs) return null
  return {
    indiceAnterior,
    indiceSiguiente,
    inicioMs: horaPausaMs,
    finMs,
  }
}
const buscarPausaEnIncidencia = (registro: RegistroJornada, incidencia: IncidenciaSemana) => {
  const pausaDirecta = buscarPausaEnRegistro(registro, new Date(incidencia.inicio).toISOString())
  if (pausaDirecta) return pausaDirecta
  for (const segmento of registro.segmentos ?? []) {
    if (!segmento.fin) continue
    const pausa = buscarPausaEnRegistro(registro, segmento.fin)
    if (pausa && pausa.inicioMs < incidencia.fin && pausa.finMs > incidencia.inicio) return pausa
  }
  return null
}
const tramosConectadosDeRegistro = (segmentos: NonNullable<RegistroJornada['segmentos']>) => {
  const tramos: Array<{
    indiceInicio: number
    indiceFin: number
    inicioMs: number
    finMs: number | null
  }> = []

  segmentos.forEach((segmento, indice) => {
    const inicioMs = new Date(segmento.inicio).getTime()
    const finMs = segmento.fin ? new Date(segmento.fin).getTime() : null
    if (!Number.isFinite(inicioMs) || (finMs !== null && !Number.isFinite(finMs))) return

    const anterior = tramos[tramos.length - 1]
    if (
      anterior?.finMs !== null &&
      anterior?.finMs !== undefined &&
      inicioMs >= anterior.finMs &&
      inicioMs - anterior.finMs < UMBRAL_PAUSA_MS
    ) {
      anterior.indiceFin = indice
      anterior.finMs = finMs
      return
    }

    tramos.push({
      indiceInicio: indice,
      indiceFin: indice,
      inicioMs,
      finMs,
    })
  })

  return tramos
}
const eventoEditable = (evento: EventoJornadaModal) => {
  if (evento.tipo === 'falto') {
    const notificacion = notificaciones.value.find((item) =>
      item.id === evento.id &&
      item.destinatario === 'administrador' &&
      item.tipo === 'falto'
    )
    const registro = registroParaEvento(evento.empleadoId, evento.fecha)
    const ausenciaAutomatica = evento.id === `falto-${evento.empleadoId}-${evento.fecha}`
    const sinConexion = !registro?.horaEntrada &&
      !registro?.horaSalida &&
      !registro?.segmentos?.some((segmento) => !!segmento.inicio)
    return (!!notificacion || ausenciaAutomatica) &&
      sinConexion &&
      !registro?.pagado &&
      !!turnoParaEvento(evento.empleadoId, evento.fecha)
  }
  if (evento.tipo === 'almuerzo') {
    const registro = registroParaEvento(evento.empleadoId, evento.fecha)
    return !registro?.pagado && !!turnoParaEvento(evento.empleadoId, evento.fecha)
  }
  if (evento.tipo === 'salida' || evento.tipo === 'reanudacion') {
    const registro = registroParaEvento(evento.empleadoId, evento.fecha)
    if (!registro || registro.pagado) return false
    return (registro.segmentos ?? []).some((segmento) =>
      evento.tipo === 'salida'
        ? !!segmento.fin && segmento.fin === evento.hora
        : segmento.inicio === evento.hora
    )
  }
  if (evento.programada && (evento.tipo === 'pausa' || evento.tipo === 'salida_temprana')) {
    const registro = registroParaEvento(evento.empleadoId, evento.fecha)
    if (registro?.pagado || !turnoParaEvento(evento.empleadoId, evento.fecha)) return false
    if (new Date(evento.hora).getTime() <= ahora.value.getTime()) {
      return true
    }
    return new Date(evento.hora).getTime() > ahora.value.getTime()
  }
  if (evento.tipo !== 'entrada_tarde' && evento.tipo !== 'pausa') return false
  const registro = registroParaEvento(evento.empleadoId, evento.fecha)
  if (!registro || registro.pagado || !registro.segmentos?.length) return false
  if (evento.tipo === 'entrada_tarde') {
    return !!turnoParaEvento(evento.empleadoId, evento.fecha)
  }
  return !!buscarPausaEnRegistro(registro, evento.hora)
}
const minutosPausaEvento = (evento: EventoJornadaModal) => {
  const registro = registroParaEvento(evento.empleadoId, evento.fecha)
  if (registro) {
    const pausa = buscarPausaEnRegistro(registro, evento.hora)
    if (pausa) return Math.floor((pausa.finMs - pausa.inicioMs) / 60000)
  }
  return evento.minutos ?? null
}
const horaCentroamericaParaInput = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Guatemala',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso))
const horaInicioTurnoEditor = computed(() => {
  const turno = turnoParaEvento(eventoEmpleadoId.value, eventoFecha.value)
  return turno?.horaInicio ?? ''
})
const horaSalidaTempranaEditor = computed(() => {
  const turno = turnoParaEvento(eventoEmpleadoId.value, eventoFecha.value)
  if (!turno) return ''
  const finTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
  return horaCentroamericaParaInput(new Date(finTurno - duracionEditorMinutos.value * 60_000).toISOString())
})
const abrirAgregarEvento = () => {
  modoEditorEvento.value = 'agregar'
  eventoSeleccionado.value = null
  eventoEmpleadoId.value = ''
  eventoFecha.value = fechaReporteSeleccionada.value
  tipoEditorEvento.value = 'entrada_tarde'
  horaEditorEvento.value = ''
  duracionEditorEvento.value = 0
  unidadDuracionEditor.value = 'minutos'
  errorEditorEvento.value = ''
  mostrarEditorEvento.value = true
}
const abrirAgregarEventoEnTramoCalendario = (
  event: MouseEvent,
  fecha: string,
  tramo: TramoConectadoCalabrio
) => {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement)) return
  const rect = target.getBoundingClientRect()
  if (rect.height <= 0) return

  const primerMinuto = Math.floor(tramo.inicio / 60_000) * 60_000 + 60_000
  const ultimoMinuto = Math.floor(tramo.fin / 60_000) * 60_000 - 120_000
  if (ultimoMinuto < primerMinuto) return

  const fraccion = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  const minutoElegido = Math.floor(
    (tramo.inicio + fraccion * (tramo.fin - tramo.inicio)) / 60_000
  ) * 60_000
  const horaSeleccionada = Math.max(primerMinuto, Math.min(ultimoMinuto, minutoElegido))
  const empleadoId = empleadoCalendarioAdminId.value
  if (!empleadoId) return

  modoEditorEvento.value = 'agregar'
  eventoSeleccionado.value = null
  eventoEmpleadoId.value = empleadoId
  eventoFecha.value = fecha
  tipoEditorEvento.value = 'pausa'
  horaEditorEvento.value = horaCentroamericaParaInput(new Date(horaSeleccionada).toISOString())
  duracionEditorEvento.value = 0
  unidadDuracionEditor.value = 'minutos'
  errorEditorEvento.value = ''
  mostrarEditorEvento.value = true
}
const alCambiarTipoEditorEvento = () => {
  errorEditorEvento.value = ''
  unidadDuracionEditor.value = 'minutos'
  if (tipoEditorEvento.value === 'almuerzo') {
    const turno = turnoParaEvento(eventoEmpleadoId.value, eventoFecha.value)
    const duracionTurno = turno
      ? Math.floor((
          combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime() -
          combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
        ) / 60_000)
      : 60
    duracionEditorEvento.value = Math.max(1, Math.min(60, duracionTurno || 60))
    return
  }
  duracionEditorEvento.value = 0
}
const alCambiarEmpleadoEditorEvento = () => {
  errorEditorEvento.value = ''
  if (tipoEditorEvento.value !== 'almuerzo' || duracionEditorEvento.value !== 60) return
  const turno = turnoParaEvento(eventoEmpleadoId.value, eventoFecha.value)
  if (!turno) return
  const duracionTurno = Math.floor((
    combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime() -
    combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
  ) / 60_000)
  if (duracionTurno > 0 && duracionTurno < 60) {
    duracionEditorEvento.value = duracionTurno
  }
}
const abrirAgregarEventoEnZonaRestante = (
  event: MouseEvent,
  fecha: string,
  turno: TurnoProgramado | null
) => {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement) || !turno || turno.libre) return
  if (registroParaEvento(turno.empleadoId, fecha)?.pagado) return
  const rect = target.parentElement?.getBoundingClientRect()
  if (!rect || rect.height <= 0) return

  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const primerInicio = Math.max(
    Math.ceil((ahora.value.getTime() + 60_000) / 60_000) * 60_000,
    inicioTurno
  )
  const ultimoInicio = finTurno - 60_000
  if (ultimoInicio < primerInicio) return

  const fraccion = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  const minutoElegido = Math.floor(
    (inicioTurno + fraccion * (finTurno - inicioTurno)) / 60_000
  ) * 60_000
  const inicioPausa = Math.max(primerInicio, Math.min(ultimoInicio, minutoElegido))

  modoEditorEvento.value = 'agregar'
  eventoSeleccionado.value = null
  eventoEmpleadoId.value = turno.empleadoId
  eventoFecha.value = fecha
  tipoEditorEvento.value = 'pausa'
  horaEditorEvento.value = horaCentroamericaParaInput(new Date(inicioPausa).toISOString())
  duracionEditorEvento.value = 0
  unidadDuracionEditor.value = 'minutos'
  errorEditorEvento.value = ''
  mostrarEditorEvento.value = true
}
const abrirAgregarAlmuerzoEnCalabrio = (
  event: MouseEvent,
  fecha: string,
  turno: TurnoProgramado | null
) => {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement) || !turno || turno.libre) return
  const registro = registroParaEvento(turno.empleadoId, fecha)
  if (registro?.pagado) return
  const rect = target.getBoundingClientRect()
  if (rect.height <= 0) return

  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const duracionTurno = Math.floor((finTurno - inicioTurno) / 60_000)
  if (duracionTurno < 1) return
  const duracionExistente = turno.horaAlmuerzoInicio && turno.horaAlmuerzoFin
    ? Math.floor((
        combinarFechaHoraCentroamerica(fecha, turno.horaAlmuerzoFin).getTime() -
        combinarFechaHoraCentroamerica(fecha, turno.horaAlmuerzoInicio).getTime()
      ) / 60_000)
    : 60
  const duracion = Math.max(1, Math.min(duracionExistente || 60, duracionTurno))
  const fraccion = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  const minutoElegido = Math.floor(
    (inicioTurno + fraccion * (finTurno - inicioTurno)) / 60_000
  ) * 60_000
  const ultimoInicio = finTurno - duracion * 60_000
  const inicioAlmuerzo = Math.max(inicioTurno, Math.min(ultimoInicio, minutoElegido))

  modoEditorEvento.value = 'agregar'
  eventoSeleccionado.value = null
  eventoEmpleadoId.value = turno.empleadoId
  eventoFecha.value = fecha
  tipoEditorEvento.value = 'almuerzo'
  horaEditorEvento.value = horaCentroamericaParaInput(new Date(inicioAlmuerzo).toISOString())
  duracionEditorEvento.value = duracion
  unidadDuracionEditor.value = 'minutos'
  errorEditorEvento.value = ''
  mostrarEditorEvento.value = true
}
const abrirEditorEvento = (evento: EventoJornadaModal) => {
  if (!eventoEditable(evento)) return
  modoEditorEvento.value = 'editar'
  eventoSeleccionado.value = evento
  eventoEmpleadoId.value = evento.empleadoId
  eventoFecha.value = evento.fecha
  tipoEditorEvento.value = evento.tipo as TipoEventoEditable
  unidadDuracionEditor.value = 'minutos'
  errorEditorEvento.value = ''
  if (evento.tipo === 'falto') {
    horaEditorEvento.value = ''
    duracionEditorEvento.value = 0
    mostrarEditorEvento.value = true
    return
  }
  if (evento.tipo === 'almuerzo') {
    const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
    if (!turno?.horaAlmuerzoInicio || !turno.horaAlmuerzoFin) return
    horaEditorEvento.value = turno.horaAlmuerzoInicio
    duracionEditorEvento.value = Math.max(
      0,
      Math.floor((
        combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoFin).getTime() -
        combinarFechaHoraCentroamerica(turno.fecha, turno.horaAlmuerzoInicio).getTime()
      ) / 60_000)
    )
    mostrarEditorEvento.value = true
    return
  }
  if (evento.programada && (evento.tipo === 'pausa' || evento.tipo === 'salida_temprana')) {
    horaEditorEvento.value = evento.tipo === 'pausa'
      ? horaCentroamericaParaInput(evento.hora)
      : ''
    duracionEditorEvento.value = evento.minutos ?? 0
    mostrarEditorEvento.value = true
    return
  }
  if (evento.tipo === 'salida' || evento.tipo === 'reanudacion') {
    horaEditorEvento.value = horaCentroamericaParaInput(evento.hora)
    duracionEditorEvento.value = 0
    mostrarEditorEvento.value = true
    return
  }
  const registro = registroParaEvento(evento.empleadoId, evento.fecha)
  if (!registro) return
  if (evento.tipo === 'entrada_tarde') {
    horaEditorEvento.value = horaCentroamericaParaInput(registro.segmentos?.[0]?.inicio ?? evento.hora)
    duracionEditorEvento.value = evento.minutos ?? 0
  } else {
    const pausa = buscarPausaEnRegistro(registro, evento.hora)
    if (!pausa) return
    horaEditorEvento.value = horaCentroamericaParaInput(evento.hora)
    duracionEditorEvento.value = Math.max(0, Math.floor((pausa.finMs - pausa.inicioMs) / 60000))
  }
  mostrarEditorEvento.value = true
}
const abrirAlmuerzoDesdeCalabrio = (empleadoId: string, fecha: string) => {
  const evento = eventosJornadaHoy.value.find((item) =>
    item.empleadoId === empleadoId &&
    item.fecha === fecha &&
    item.tipo === 'almuerzo'
  )
  if (evento) abrirEditorEvento(evento)
}
const abrirEventoDesdeCalabrio = (
  incidencia: IncidenciaSemana,
  incidencias: IncidenciaSemana[],
  empleadoId: string,
  fecha: string
) => {
  const registro = registroParaEvento(empleadoId, fecha)
  let evento: EventoJornadaModal | null = null
  if (incidencia.tipo === 'falto') {
    evento = eventosJornadaHoy.value.find((item) =>
      item.empleadoId === empleadoId &&
      item.fecha === fecha &&
      item.tipo === 'falto'
    ) ?? null
  } else if (incidencia.tipo === 'salida-temprana') {
    evento = eventosJornadaHoy.value.find((item) =>
      item.empleadoId === empleadoId &&
      item.fecha === fecha &&
      item.tipo === 'salida_temprana' &&
      item.programada &&
      Math.abs(new Date(item.hora).getTime() - incidencia.inicio) < UMBRAL_PAUSA_MS
    ) ?? null
  } else if (registro && !registro.pagado && incidencia.tipo === 'tarde') {
    const turno = turnoParaEvento(empleadoId, fecha)
    const primeraEntrada = registro.segmentos?.[0]?.inicio ?? registro.horaEntrada
    if (turno && primeraEntrada) {
      const eventoNotificado = eventosJornadaHoy.value.find((item) =>
        item.empleadoId === empleadoId &&
        item.fecha === fecha &&
        item.tipo === 'entrada_tarde' &&
        eventoEditable(item)
      )
      const minutos = Math.max(0, Math.floor(
        (new Date(primeraEntrada).getTime() -
          combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()) / 60_000
      ))
      evento = eventoNotificado ?? {
        id: `calabrio-tarde-${empleadoId}-${fecha}`,
        empleadoId,
        empleadoNombre: nombreDe(empleadoId),
        fecha,
        hora: primeraEntrada,
        mensaje: `Llegada tarde de ${formatearMinutosComoHoras(minutos)}.`,
        creadaAt: primeraEntrada,
        tipo: 'entrada_tarde',
        minutos,
      }
    }
  } else if (incidencia.tipo === 'pausado') {
    const pausaProgramada = eventosJornadaHoy.value.find((item) =>
      item.empleadoId === empleadoId &&
      item.fecha === fecha &&
      item.tipo === 'pausa' &&
      item.programada &&
      Math.abs(new Date(item.hora).getTime() - incidencia.inicio) < UMBRAL_PAUSA_MS
    )
    if (pausaProgramada) {
      evento = pausaProgramada
    } else if (registro && !registro.pagado) {
      const pausa = buscarPausaEnIncidencia(registro, incidencia)
      if (pausa) {
        const horaPausa = new Date(pausa.inicioMs).toISOString()
        const eventoNotificado = eventosJornadaHoy.value.find((item) =>
          item.empleadoId === empleadoId &&
          item.fecha === fecha &&
          item.tipo === 'pausa' &&
          Math.abs(new Date(item.hora).getTime() - pausa.inicioMs) < 1000 &&
          (item.programada || eventoEditable(item))
        )
        evento = eventoNotificado ?? {
          id: `calabrio-pausa-${empleadoId}-${fecha}-${pausa.inicioMs}`,
          empleadoId,
          empleadoNombre: nombreDe(empleadoId),
          fecha,
          hora: horaPausa,
          mensaje: 'Pausa registrada en la conexión.',
          creadaAt: horaPausa,
          tipo: 'pausa',
          minutos: Math.floor((pausa.finMs - pausa.inicioMs) / 60_000),
        }
      }
    }
  }
  if (evento && eventoEditable(evento)) {
    abrirEditorEvento(evento)
    return
  }
  abrirDetalleIncidenciaSemana(incidencia, incidencias)
}
const cerrarEditorEvento = () => {
  mostrarEditorEvento.value = false
  eventoSeleccionado.value = null
  errorEditorEvento.value = ''
}
const notificacionesRelacionadas = (evento: EventoJornadaModal) => {
  const tipoNotificacion = evento.tipo === 'salida_temprana' ? 'salida' : evento.tipo
  return notificaciones.value.filter((notificacion) =>
    notificacion.empleadoId === evento.empleadoId &&
    notificacion.fecha === evento.fecha &&
    notificacion.tipo === tipoNotificacion &&
    (evento.tipo === 'entrada_tarde' || notificacion.hora === evento.hora) &&
    (evento.tipo !== 'salida_temprana' || notificacion.programada)
  )
}
const mensajeTardanzaEvento = (destinatario: 'administrador' | 'usuario', empleadoNombre: string, minutos: number, turno: TurnoProgramado) =>
  destinatario === 'administrador'
    ? `${empleadoNombre} llegó tarde ${formatearMinutosComoHoras(minutos)} al turno de ${turno.horaInicio} - ${turno.horaFin}.`
    : `Tu llegada quedó registrada con ${formatearMinutosComoHoras(minutos)} de retraso.`
const actualizarTardanzaNotificada = (evento: EventoJornadaModal, hora: string, minutos: number, turno: TurnoProgramado) => {
  const relacionadas = notificacionesRelacionadas(evento)
  if (minutos === 0) {
    const ids = new Set(relacionadas.map((notificacion) => notificacion.id))
    notificaciones.value = notificaciones.value.filter((notificacion) => !ids.has(notificacion.id))
    return
  }
  relacionadas.forEach((notificacion) => {
    notificacion.hora = hora
    notificacion.minutos = minutos
    notificacion.mensaje = mensajeTardanzaEvento(
      notificacion.destinatario,
      notificacion.empleadoNombre,
      minutos,
      turno
    )
  })
}
const actualizarPausaNotificada = (
  evento: EventoJornadaModal,
  horaReanudacionAnterior: string,
  horaReanudacionNueva: string,
  minutos: number
) => {
  const relacionadas = notificacionesRelacionadas(evento)
  const reconexiones = notificaciones.value.filter((notificacion) =>
    notificacion.empleadoId === evento.empleadoId &&
    notificacion.fecha === evento.fecha &&
    notificacion.tipo === 'reanudacion' &&
    notificacion.hora === horaReanudacionAnterior
  )
  if (minutos === 0) {
    const ids = new Set([...relacionadas, ...reconexiones].map((notificacion) => notificacion.id))
    notificaciones.value = notificaciones.value.filter((notificacion) => !ids.has(notificacion.id))
    return
  }
  relacionadas.forEach((notificacion) => {
    notificacion.minutos = minutos
    notificacion.mensaje = notificacion.destinatario === 'administrador'
      ? `${notificacion.empleadoNombre} se desconectó temporalmente por ${formatearMinutosComoHoras(minutos)}.`
      : `Tu jornada quedó en pausa por ${formatearMinutosComoHoras(minutos)}.`
  })
  reconexiones.forEach((notificacion) => {
    notificacion.hora = horaReanudacionNueva
    notificacion.mensaje = notificacion.destinatario === 'administrador'
      ? `${notificacion.empleadoNombre} volvió a conectarse a las ${formatearHora(horaReanudacionNueva)}.`
      : `Volviste a conectarte a las ${formatearHora(horaReanudacionNueva)}.`
  })
}
const guardarEventoConexion = async (
  evento: EventoJornadaModal,
  registro: RegistroJornada,
  hora: string
) => {
  const relacionadas = notificacionesRelacionadas(evento)
  if (relacionadas.length === 0) {
    errorEditorEvento.value = 'No se encontró la notificación asociada a este evento.'
    return
  }
  const segmentos = registro.segmentos ?? []
  const horaMs = new Date(hora).getTime()
  const indice = segmentos.findIndex((segmento) =>
    evento.tipo === 'salida'
      ? segmento.fin === evento.hora
      : segmento.inicio === evento.hora
  )
  const segmento = segmentos[indice]
  if (!segmento || !Number.isFinite(horaMs) || horaMs > ahora.value.getTime()) {
    errorEditorEvento.value = 'Selecciona una hora transcurrida válida para el evento.'
    return
  }
  if (evento.tipo === 'salida') {
    const inicioSegmento = new Date(segmento.inicio).getTime()
    const siguiente = segmentos[indice + 1]
    if (
      horaMs <= inicioSegmento ||
      (siguiente && horaMs >= new Date(siguiente.inicio).getTime())
    ) {
      errorEditorEvento.value = 'La salida debe quedar después del inicio de conexión y antes del siguiente tramo.'
      return
    }
  } else {
    const anterior = segmentos[indice - 1]
    const finSegmento = segmento.fin ? new Date(segmento.fin).getTime() : ahora.value.getTime()
    if (!anterior || !anterior.fin || horaMs <= new Date(anterior.fin).getTime() || horaMs >= finSegmento) {
      errorEditorEvento.value = 'La reanudación debe quedar después de la pausa y antes del fin del tramo conectado.'
      return
    }
  }

  const registroAnterior = {
    ...registro,
    segmentos: registro.segmentos?.map((item) => ({ ...item })),
  }
  const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))
  if (evento.tipo === 'salida') {
    segmento.fin = hora
    if (indice === segmentos.length - 1) registro.horaSalida = hora
  } else {
    segmento.inicio = hora
  }
  relacionadas.forEach((notificacion) => {
    notificacion.hora = hora
    notificacion.mensaje = notificacion.destinatario === 'administrador'
      ? evento.tipo === 'salida'
        ? `${notificacion.empleadoNombre} salió a las ${formatearHora(hora)}.`
        : `${notificacion.empleadoNombre} volvió a conectarse a las ${formatearHora(hora)}.`
      : evento.tipo === 'salida'
        ? `Registraste tu salida a las ${formatearHora(hora)}.`
        : `Volviste a conectarte a las ${formatearHora(hora)}.`
  })

  guardandoEvento.value = true
  try {
    await Promise.all([guardarRegistrosAhora(), guardarNotificacionesAhora()])
    cerrarEditorEvento()
  } catch (error) {
    Object.assign(registro, registroAnterior)
    notificaciones.value = notificacionesAnteriores
    console.error('No se pudo actualizar el evento de conexión:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo actualizar el evento.'
  } finally {
    guardandoEvento.value = false
  }
}
const agregarNotificacionEvento = (
  empleadoId: string,
  empleadoNombre: string,
  fecha: string,
  tipo: 'entrada_tarde' | 'salida' | 'pausa' | 'reanudacion' | 'falto',
  hora: string,
  mensajeAdministrador: string,
  mensajeUsuario: string,
  minutos?: number,
  programada = false
) => {
  agregarNotificacion({
    destinatario: 'administrador',
    empleadoId,
    empleadoNombre,
    tipo,
    fecha,
    hora,
    mensaje: mensajeAdministrador,
    minutos,
    programada,
  })
  agregarNotificacion({
    destinatario: 'usuario',
    empleadoId,
    empleadoNombre,
    tipo,
    fecha,
    hora,
    mensaje: mensajeUsuario,
    minutos,
    programada,
  })
}
const guardarFaltaEvento = async () => {
  const empleadoId = eventoEmpleadoId.value
  const fecha = eventoFecha.value
  const turno = turnoParaEvento(empleadoId, fecha)
  if (!empleadoId || !turno || fecha > fechaDeHoy) {
    errorEditorEvento.value = 'Selecciona un empleado con turno programado en una fecha válida.'
    return
  }
  const inicioTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio)
  if (ahora.value < inicioTurno) {
    errorEditorEvento.value = 'No se puede marcar una falta antes de que inicie el turno.'
    return
  }
  const registro = registroParaEvento(empleadoId, fecha)
  if (registro?.pagado) {
    errorEditorEvento.value = 'No se puede marcar una falta en una jornada pagada.'
    return
  }
  if (
    registro?.horaEntrada ||
    registro?.horaSalida ||
    registro?.segmentos?.some((segmento) => !!segmento.inicio)
  ) {
    errorEditorEvento.value = 'No se puede marcar falta porque ya hay conexión registrada en esta jornada.'
    return
  }
  if (eventosJornadaHoy.value.some((evento) =>
    evento.empleadoId === empleadoId &&
    evento.fecha === fecha &&
    evento.tipo === 'falto'
  )) {
    errorEditorEvento.value = 'Esta jornada ya está marcada como falta.'
    return
  }
  const empleadoNombre = empleados.value.find((empleado) => empleado.id === empleadoId)?.nombre
  if (!empleadoNombre) {
    errorEditorEvento.value = 'No se encontró el empleado seleccionado.'
    return
  }

  agregarNotificacionEvento(
    empleadoId,
    empleadoNombre,
    fecha,
    'falto',
    inicioTurno.toISOString(),
    `${empleadoNombre} faltó al turno programado (${turno.horaInicio}–${turno.horaFin}).`,
    `Se registró tu falta al turno programado (${turno.horaInicio}–${turno.horaFin}).`
  )

  guardandoEvento.value = true
  try {
    await guardarNotificacionesAhora()
    cerrarEditorEvento()
  } catch (error) {
    console.error('No se pudo guardar la falta de la jornada:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo guardar la falta.'
  } finally {
    guardandoEvento.value = false
  }
}
const horaISOdeEvento = (fecha: string, hora: string) => {
  if (!/^\d{2}:\d{2}$/.test(hora)) return null
  const fechaHora = combinarFechaHoraCentroamerica(fecha, hora)
  return Number.isFinite(fechaHora.getTime()) ? fechaHora.toISOString() : null
}
const guardarSalidaTempranaTranscurrida = async (
  evento: EventoJornadaModal,
  empleadoId: string,
  fecha: string,
  empleadoNombre: string
) => {
  const registro = registroParaEvento(empleadoId, fecha)
  const turno = turnoParaEvento(empleadoId, fecha)
  if (registro?.pagado || !turno) {
    errorEditorEvento.value = 'No se encontró una jornada pendiente y un turno válido para esta salida.'
    return
  }
  const relacionadas = notificacionesRelacionadas(evento)
  const indice = registro?.segmentos?.findIndex((segmento) => segmento.fin === evento.hora) ?? -1
  const segmento = indice < 0 ? null : registro?.segmentos?.[indice] ?? null
  if (relacionadas.length === 0) {
    errorEditorEvento.value = 'No se encontró la programación asociada a esta salida.'
    return
  }
  const minutos = duracionEditorMinutos.value
  if (!Number.isInteger(minutos) || minutos < 1) {
    errorEditorEvento.value = 'La salida temprana debe durar al menos 1 minuto.'
    return
  }
  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const horaSalidaMs = finTurno - minutos * 60_000
  if (
    horaSalidaMs < inicioTurno ||
    horaSalidaMs > ahora.value.getTime() ||
    (segmento && (registro?.segmentos ?? []).some((otro, otroIndice) =>
      otroIndice !== indice &&
      new Date(otro.inicio).getTime() >= horaSalidaMs
    ))
  ) {
    errorEditorEvento.value = 'La salida debe quedar entre el inicio del turno y la hora actual, sin otro tramo posterior.'
    return
  }

  const registroAnterior = registro && segmento
    ? { ...registro, segmentos: registro.segmentos?.map((item) => ({ ...item })) }
    : null
  const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))
  const hora = new Date(horaSalidaMs).toISOString()
  if (segmento) {
    segmento.fin = hora
    if (registro) {
      registro.horaSalida = hora
      registro.salidaAutomatica = false
    }
  }
  const mensajeAdmin = `${empleadoNombre} tiene una salida temprana programada a las ${formatearHora(hora)} (${formatearMinutosComoHoras(minutos)} antes del fin del turno).`
  const mensajeUsuario = `Tu salida temprana está programada a las ${formatearHora(hora)}; ese tiempo no será pagado.`
  relacionadas.forEach((notificacion) => {
    notificacion.hora = hora
    notificacion.minutos = minutos
    notificacion.programada = true
    notificacion.mensaje = notificacion.destinatario === 'administrador' ? mensajeAdmin : mensajeUsuario
  })

  guardandoEvento.value = true
  try {
    await Promise.all([
      segmento && registro ? guardarRegistrosAhora() : Promise.resolve(),
      guardarNotificacionesAhora(),
    ])
    cerrarEditorEvento()
  } catch (error) {
    if (registroAnterior && registro) Object.assign(registro, registroAnterior)
    notificaciones.value = notificacionesAnteriores
    console.error('No se pudo actualizar la salida temprana transcurrida:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo actualizar la salida.'
  } finally {
    guardandoEvento.value = false
  }
}
const guardarPausaProgramadaTranscurrida = async (
  evento: EventoJornadaModal,
  empleadoId: string,
  fecha: string,
  empleadoNombre: string
) => {
  const registro = registroParaEvento(empleadoId, fecha)
  const turno = turnoParaEvento(empleadoId, fecha)
  const inicioISO = horaISOdeEvento(fecha, horaEditorEvento.value)
  if (registro?.pagado || !turno || !inicioISO) {
    errorEditorEvento.value = 'No se encontró una jornada pendiente y un turno válido para esta pausa.'
    return
  }
  const pausa = registro ? buscarPausaProgramadaEnRegistro(registro, evento.hora) : null
  const minutos = duracionEditorMinutos.value
  if (!Number.isInteger(minutos) || minutos < 1) {
    errorEditorEvento.value = 'La pausa debe durar al menos 1 minuto.'
    return
  }

  const inicio = new Date(inicioISO).getTime()
  const fin = inicio + minutos * 60_000
  const ahoraMs = ahora.value.getTime()
  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const segmentoAnterior = pausa ? registro?.segmentos?.[pausa.indiceAnterior] : null
  const segmentoSiguiente = !pausa || pausa.indiceSiguiente === null
    ? null
    : registro?.segmentos?.[pausa.indiceSiguiente]
  const inicioSegmentoAnterior = segmentoAnterior
    ? new Date(segmentoAnterior.inicio).getTime()
    : Number.NaN
  const finConexionSiguiente = segmentoSiguiente
    ? segmentoSiguiente.fin
      ? new Date(segmentoSiguiente.fin).getTime()
      : ahoraMs
    : finTurno

  if (
    inicio >= ahoraMs ||
    inicio < inicioTurno ||
    fin > finTurno ||
    (pausa && (!segmentoAnterior || inicio <= inicioSegmentoAnterior || fin >= finConexionSiguiente))
  ) {
    errorEditorEvento.value = 'La pausa debe quedar en un tramo desconectado válido dentro del turno y en una hora ya transcurrida.'
    return
  }

  const relacionadas = notificacionesRelacionadas(evento)
  if (relacionadas.length === 0) {
    errorEditorEvento.value = 'No se encontró la programación que se debe actualizar.'
    return
  }
  const reconexionEsperada = pausa && pausa.indiceSiguiente !== null
    ? pausa.finMs
    : new Date(evento.hora).getTime() + (evento.minutos ?? 0) * 60_000
  const reconexiones = notificaciones.value.filter((notificacion) =>
    notificacion.empleadoId === evento.empleadoId &&
    notificacion.fecha === evento.fecha &&
    notificacion.tipo === 'reanudacion' &&
    Math.abs(new Date(notificacion.hora).getTime() - reconexionEsperada) < 1000
  )
  const registroAnterior = registro && pausa
    ? { ...registro, segmentos: registro.segmentos?.map((segmento) => ({ ...segmento })) }
    : null
  const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))
  const finISO = new Date(fin).toISOString()
  if (pausa && registro && segmentoAnterior) {
    segmentoAnterior.fin = inicioISO
    if (segmentoSiguiente) {
      segmentoSiguiente.inicio = finISO
    } else if (fin <= ahoraMs) {
      const sigueDentroDelTurno = fecha === fechaDeHoy && ahoraMs < finTurno
      registro.segmentos?.splice(pausa.indiceAnterior + 1, 0, {
        inicio: finISO,
        fin: sigueDentroDelTurno ? null : new Date(finTurno).toISOString(),
      })
    }
    registro.horaSalida = registro.segmentos?.[registro.segmentos.length - 1]?.fin ?? null
    registro.salidaAutomatica = false
  }

  const mensajeAdmin = `${empleadoNombre} tiene una pausa programada de ${formatearMinutosComoHoras(minutos)} a las ${formatearHora(inicioISO)}.`
  const mensajeUsuario = `Tu pausa está programada a las ${formatearHora(inicioISO)} por ${formatearMinutosComoHoras(minutos)}.`
  relacionadas.forEach((notificacion) => {
    notificacion.hora = inicioISO
    notificacion.minutos = minutos
    notificacion.programada = true
    notificacion.mensaje = notificacion.destinatario === 'administrador' ? mensajeAdmin : mensajeUsuario
  })
  reconexiones.forEach((notificacion) => {
    notificacion.hora = finISO
    notificacion.mensaje = notificacion.destinatario === 'administrador'
      ? `${notificacion.empleadoNombre} volvió a conectarse a las ${formatearHora(finISO)}.`
      : `Volviste a conectarte a las ${formatearHora(finISO)}.`
  })

  guardandoEvento.value = true
  try {
    await Promise.all([
      pausa && registro ? guardarRegistrosAhora() : Promise.resolve(),
      guardarNotificacionesAhora(),
    ])
    cerrarEditorEvento()
  } catch (error) {
    if (registroAnterior && registro) Object.assign(registro, registroAnterior)
    notificaciones.value = notificacionesAnteriores
    console.error('No se pudo actualizar la pausa programada transcurrida:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo actualizar la pausa.'
  } finally {
    guardandoEvento.value = false
  }
}
const guardarEventoProgramado = async (
  tipo: 'pausa' | 'salida_temprana',
  empleadoId: string,
  fecha: string,
  empleadoNombre: string
) => {
  const turno = turnoParaEvento(empleadoId, fecha)
  if (!turno || turno.libre || fecha < fechaDeHoy) {
    errorEditorEvento.value = 'Selecciona una fecha futura o de hoy con un turno programado.'
    return
  }
  if (registroParaEvento(empleadoId, fecha)?.pagado) {
    errorEditorEvento.value = 'No se pueden programar eventos en una jornada pagada.'
    return
  }
  const minutos = duracionEditorMinutos.value
  if (!Number.isInteger(minutos) || minutos < 1) {
    errorEditorEvento.value = 'La duración debe ser de al menos 1 minuto.'
    return
  }

  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio).getTime()
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin).getTime()
  const inicio = tipo === 'pausa'
    ? new Date(horaISOdeEvento(fecha, horaEditorEvento.value) ?? '').getTime()
    : finTurno - minutos * 60_000
  const fin = tipo === 'pausa' ? inicio + minutos * 60_000 : finTurno
  if (!Number.isFinite(inicio) || inicio <= ahora.value.getTime()) {
    errorEditorEvento.value = 'El evento debe comenzar en una hora futura.'
    return
  }
  if (inicio < inicioTurno || fin > finTurno) {
    errorEditorEvento.value = tipo === 'pausa'
      ? 'La pausa debe quedar completamente dentro del turno.'
      : 'La salida temprana no puede comenzar antes del inicio del turno.'
    return
  }

  const evento = eventoSeleccionado.value
  const relacionadas = evento ? notificacionesRelacionadas(evento) : []
  if (modoEditorEvento.value === 'editar' && relacionadas.length === 0) {
    errorEditorEvento.value = 'No se encontró la programación que se debe actualizar.'
    return
  }
  const idsRelacionados = new Set(relacionadas.map((notificacion) => notificacion.id))
  const conflicto = notificaciones.value.some((notificacion) => {
    if (
      notificacion.empleadoId !== empleadoId ||
      notificacion.fecha !== fecha ||
      notificacion.destinatario !== 'administrador' ||
      !notificacion.programada ||
      (notificacion.tipo !== 'pausa' && notificacion.tipo !== 'salida') ||
      idsRelacionados.has(notificacion.id)
    ) return false
    const inicioExistente = new Date(notificacion.hora).getTime()
    const finExistente = notificacion.tipo === 'pausa'
      ? inicioExistente + (notificacion.minutos ?? 0) * 60_000
      : finTurno
    return inicio < finExistente && fin > inicioExistente
  })
  if (conflicto) {
    errorEditorEvento.value = 'Este evento se cruza con otra pausa o salida temprana programada.'
    return
  }

  const hora = new Date(inicio).toISOString()
  const mensajeAdmin = tipo === 'pausa'
    ? `${empleadoNombre} tiene una pausa programada de ${formatearMinutosComoHoras(minutos)} a las ${formatearHora(hora)}.`
    : `${empleadoNombre} tiene una salida temprana programada a las ${formatearHora(hora)} (${formatearMinutosComoHoras(minutos)} antes del fin del turno).`
  const mensajeUsuario = tipo === 'pausa'
    ? `Tu pausa está programada a las ${formatearHora(hora)} por ${formatearMinutosComoHoras(minutos)}.`
    : `Tu salida temprana está programada a las ${formatearHora(hora)}; ese tiempo no será pagado.`
  const tipoNotificacion = tipo === 'salida_temprana' ? 'salida' : 'pausa'
  const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))

  if (relacionadas.length > 0) {
    relacionadas.forEach((notificacion) => {
      notificacion.hora = hora
      notificacion.minutos = minutos
      notificacion.programada = true
      notificacion.mensaje = notificacion.destinatario === 'administrador'
        ? mensajeAdmin
        : mensajeUsuario
    })
  } else {
    agregarNotificacionEvento(
      empleadoId,
      empleadoNombre,
      fecha,
      tipoNotificacion,
      hora,
      mensajeAdmin,
      mensajeUsuario,
      minutos,
      true
    )
  }

  guardandoEvento.value = true
  try {
    await guardarNotificacionesAhora()
    cerrarEditorEvento()
  } catch (error) {
    notificaciones.value = notificacionesAnteriores
    console.error('No se pudo guardar el evento programado de jornada:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo guardar la programación.'
  } finally {
    guardandoEvento.value = false
  }
}
const guardarAlmuerzoEvento = async () => {
  const empleadoId = eventoEmpleadoId.value
  const fecha = eventoFecha.value
  const turno = turnoParaEvento(empleadoId, fecha)
  if (!empleadoId || !turno || turno.libre) {
    errorEditorEvento.value = 'Selecciona un empleado con turno en una fecha válida.'
    return
  }
  if (registroParaEvento(empleadoId, fecha)?.pagado) {
    errorEditorEvento.value = 'No se puede modificar el almuerzo de una jornada pagada.'
    return
  }
  if (!Number.isInteger(duracionEditorEvento.value) || duracionEditorEvento.value < 1) {
    errorEditorEvento.value = 'El almuerzo debe durar al menos 1 minuto.'
    return
  }
  const inicioISO = horaISOdeEvento(fecha, horaEditorEvento.value)
  if (!inicioISO) {
    errorEditorEvento.value = 'Selecciona una hora de inicio válida.'
    return
  }

  const inicioAlmuerzo = new Date(inicioISO)
  const finAlmuerzo = new Date(inicioAlmuerzo.getTime() + duracionEditorEvento.value * 60_000)
  const inicioTurno = combinarFechaHoraCentroamerica(fecha, turno.horaInicio)
  const finTurno = combinarFechaHoraCentroamerica(fecha, turno.horaFin)
  if (inicioAlmuerzo < inicioTurno || finAlmuerzo > finTurno) {
    errorEditorEvento.value = 'El almuerzo debe quedar dentro del horario del turno.'
    return
  }

  const horarioAnterior = {
    inicio: turno.horaAlmuerzoInicio,
    fin: turno.horaAlmuerzoFin,
  }
  turno.horaAlmuerzoInicio = horaEditorEvento.value
  turno.horaAlmuerzoFin = horaCentroamericaParaInput(finAlmuerzo.toISOString())
  guardandoEvento.value = true
  try {
    await guardarTurnosAhora()
    cerrarEditorEvento()
  } catch (error) {
    turno.horaAlmuerzoInicio = horarioAnterior.inicio
    turno.horaAlmuerzoFin = horarioAnterior.fin
    console.error('No se pudo guardar el almuerzo de la jornada:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo guardar el almuerzo.'
  } finally {
    guardandoEvento.value = false
  }
}
const guardarEvento = async () => {
  if (guardandoEvento.value) return
  errorEditorEvento.value = ''
  if (tipoEditorEvento.value === 'almuerzo') {
    await guardarAlmuerzoEvento()
    return
  }
  if (tipoEditorEvento.value === 'falto') {
    await guardarFaltaEvento()
    return
  }
  const empleadoId = eventoEmpleadoId.value
  const fecha = eventoFecha.value
  const empleadoNombre = empleados.value.find((empleado) => empleado.id === empleadoId)?.nombre
  if (!empleadoId || !empleadoNombre) {
    errorEditorEvento.value = 'No se encontró el empleado seleccionado.'
    return
  }
  const evento = eventoSeleccionado.value
  if (evento && (evento.tipo === 'salida' || evento.tipo === 'reanudacion')) {
    const registro = registroParaEvento(empleadoId, fecha)
    const horaISO = horaISOdeEvento(fecha, horaEditorEvento.value)
    if (!registro || registro.pagado || !horaISO) {
      errorEditorEvento.value = 'Selecciona una jornada pendiente y una hora válida.'
      return
    }
    await guardarEventoConexion(evento, registro, horaISO)
    return
  }
  if (
    tipoEditorEvento.value === 'salida_temprana' &&
    evento?.programada &&
    new Date(evento.hora).getTime() <= ahora.value.getTime()
  ) {
    await guardarSalidaTempranaTranscurrida(evento, empleadoId, fecha, empleadoNombre)
    return
  }
  if (
    tipoEditorEvento.value === 'pausa' &&
    evento?.programada &&
    new Date(evento.hora).getTime() <= ahora.value.getTime()
  ) {
    await guardarPausaProgramadaTranscurrida(evento, empleadoId, fecha, empleadoNombre)
    return
  }
  if (tipoEditorEvento.value === 'salida_temprana') {
    await guardarEventoProgramado('salida_temprana', empleadoId, fecha, empleadoNombre)
    return
  }
  const horaSeleccionadaISO = horaISOdeEvento(
    fecha,
    tipoEditorEvento.value === 'entrada_tarde' ? horaInicioTurnoEditor.value : horaEditorEvento.value
  )
  if (
    tipoEditorEvento.value === 'pausa' &&
    !!horaSeleccionadaISO &&
    new Date(horaSeleccionadaISO).getTime() > ahora.value.getTime()
  ) {
    await guardarEventoProgramado('pausa', empleadoId, fecha, empleadoNombre)
    return
  }
  if (!horaSeleccionadaISO) {
    errorEditorEvento.value = 'Selecciona una hora válida.'
    return
  }
  const registro = registroParaEvento(empleadoId, fecha)
  if (!registro || registro.pagado || !registro.segmentos?.length) {
    errorEditorEvento.value = 'Selecciona una jornada pendiente con conexión registrada.'
    return
  }
  let horaISO = horaSeleccionadaISO
  if (tipoEditorEvento.value === 'entrada_tarde') {
    const turno = turnoParaEvento(empleadoId, fecha)
    if (!turno || !Number.isInteger(duracionEditorMinutos.value) || duracionEditorMinutos.value < 1) {
      errorEditorEvento.value = 'La tardanza debe durar al menos 1 minuto y requiere un turno programado.'
      return
    }
    const inicioTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
    horaISO = new Date(inicioTurno + duracionEditorMinutos.value * 60_000).toISOString()
  }

  if (tipoEditorEvento.value === 'entrada_tarde') {
    const turno = turnoParaEvento(empleadoId, fecha)
    const primerTramo = registro.segmentos[0]
    if (!turno || !primerTramo) {
      errorEditorEvento.value = 'La tardanza requiere un turno y un primer tramo conectado.'
      return
    }
    const inicioTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio)
    const finTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin)
    const nuevaEntrada = new Date(horaISO)
    const entradaActual = new Date(primerTramo.inicio)
    const finPrimerTramo = primerTramo.fin ? new Date(primerTramo.fin) : ahora.value
    if (nuevaEntrada < inicioTurno || nuevaEntrada > finTurno) {
      errorEditorEvento.value = 'La hora de entrada debe estar entre el inicio y fin del turno.'
      return
    }
    if (nuevaEntrada >= finPrimerTramo) {
      errorEditorEvento.value = 'La entrada debe ser anterior a la salida o pausa.'
      return
    }
    const evento = eventoSeleccionado.value
    if (modoEditorEvento.value === 'agregar') {
      const yaExiste = notificaciones.value.some((notificacion) =>
        notificacion.empleadoId === empleadoId &&
        notificacion.fecha === fecha &&
        notificacion.tipo === 'entrada_tarde' &&
        notificacion.destinatario === 'administrador'
      )
      if (yaExiste || nuevaEntrada < entradaActual) {
        errorEditorEvento.value = yaExiste
          ? 'Ya existe un evento de tardanza para esta jornada; edítalo desde la lista.'
          : 'La tardanza agregada no puede adelantar la conexión registrada.'
        return
      }
    }

    const minutos = Math.max(0, Math.floor((nuevaEntrada.getTime() - inicioTurno.getTime()) / 60000))
    if (minutos < 1) {
      errorEditorEvento.value = 'La tardanza debe durar al menos 1 minuto; usa «Eliminar evento» para quitarla.'
      return
    }
    primerTramo.inicio = horaISO
    registro.horaEntrada = horaISO
    if (modoEditorEvento.value === 'editar' && evento) {
      actualizarTardanzaNotificada(evento, horaISO, minutos, turno)
    } else if (minutos > 0) {
      agregarNotificacionEvento(
        empleadoId,
        empleadoNombre,
        fecha,
        'entrada_tarde',
        horaISO,
        mensajeTardanzaEvento('administrador', empleadoNombre, minutos, turno),
        mensajeTardanzaEvento('usuario', empleadoNombre, minutos, turno),
        minutos
      )
    }
  } else {
    if (!Number.isInteger(duracionEditorEvento.value) || duracionEditorEvento.value < 1) {
      errorEditorEvento.value = 'La pausa debe durar al menos 1 minuto.'
      return
    }
    const inicioPausa = new Date(horaISO).getTime()
    const finPausa = inicioPausa + duracionEditorEvento.value * 60000
    const evento = eventoSeleccionado.value
    if (modoEditorEvento.value === 'agregar') {
      if (finPausa > ahora.value.getTime()) {
        errorEditorEvento.value = 'La pausa debe tener duración y finalizar en una hora ya transcurrida.'
        return
      }
      const turno = turnoParaEvento(empleadoId, fecha)
      const finTurno = turno && !turno.horasExtra
        ? combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
        : Number.POSITIVE_INFINITY
      const segmentos = registro.segmentos
      const tramo = tramosConectadosDeRegistro(segmentos).find((item) => {
        const finTramo = item.finMs ?? ahora.value.getTime()
        const finEfectivo = Math.min(finTramo, finTurno)
        return inicioPausa > item.inicioMs && finPausa < finEfectivo
      })
      if (!tramo) {
        errorEditorEvento.value = 'La pausa debe quedar dentro de un tramo conectado, con al menos 1 minuto de conexión antes y después.'
        return
      }
      const segmentoInicial = segmentos[tramo.indiceInicio]
      const segmentoFinal = segmentos[tramo.indiceFin]
      const segmentoPosteriorFin = segmentoFinal.fin
      segmentos.splice(
        tramo.indiceInicio,
        tramo.indiceFin - tramo.indiceInicio + 1,
        { inicio: segmentoInicial.inicio, fin: horaISO },
        { inicio: new Date(finPausa).toISOString(), fin: segmentoPosteriorFin }
      )
      registro.horaSalida = segmentos[segmentos.length - 1]?.fin ?? null
      const horaFinISO = new Date(finPausa).toISOString()
      agregarNotificacionEvento(
        empleadoId,
        empleadoNombre,
        fecha,
        'pausa',
        horaISO,
        `${empleadoNombre} inició una pausa de ${formatearMinutosComoHoras(duracionEditorEvento.value)}.`,
        `Tu jornada quedó en pausa por ${formatearMinutosComoHoras(duracionEditorEvento.value)}.`,
        duracionEditorEvento.value
      )
      agregarNotificacionEvento(
        empleadoId,
        empleadoNombre,
        fecha,
        'reanudacion',
        horaFinISO,
        `${empleadoNombre} volvió a conectarse a las ${formatearHora(horaFinISO)}.`,
        `Volviste a conectarte a las ${formatearHora(horaFinISO)}.`
      )
    } else if (evento) {
      const pausa = buscarPausaEnRegistro(registro, evento.hora)
      if (!pausa) {
        errorEditorEvento.value = 'No se encontró el tramo de pausa asociado a este evento.'
        return
      }
      const duracionAnteriorMs = pausa.finMs - pausa.inicioMs
      if (finPausa - pausa.inicioMs > duracionAnteriorMs) {
        errorEditorEvento.value = 'Solo puedes reducir la duración de la pausa.'
        return
      }
      const finPausaISO = duracionEditorEvento.value === Math.floor(duracionAnteriorMs / 60000)
        ? new Date(pausa.finMs).toISOString()
        : new Date(finPausa).toISOString()
      const pausaActiva = pausa.indiceSiguiente === null
      const notificacionPausaExistente = notificacionesRelacionadas(evento).length > 0
      const noCambioDuracionActiva = pausaActiva &&
        duracionEditorEvento.value === Math.floor(duracionAnteriorMs / 60_000)

      if (!noCambioDuracionActiva) {
        if (duracionEditorEvento.value === 0) {
          if (pausaActiva) {
            const ahoraISO = ahora.value.toISOString()
            registro.segmentos[pausa.indiceAnterior].fin = ahoraISO
            registro.horaSalida = ahoraISO
          } else {
            const indiceSiguiente = pausa.indiceSiguiente
            if (indiceSiguiente === null) return
            registro.segmentos[pausa.indiceAnterior].fin = registro.segmentos[indiceSiguiente].fin
            registro.segmentos.splice(indiceSiguiente, 1)
          }
        } else if (pausaActiva) {
          const ahoraISO = ahora.value.toISOString()
          registro.segmentos.splice(pausa.indiceAnterior + 1, 0, {
            inicio: finPausaISO,
            fin: ahoraISO,
          })
          registro.horaSalida = ahoraISO
          registro.salidaAutomatica = false
        } else {
          const indiceSiguiente = pausa.indiceSiguiente
          if (indiceSiguiente === null) return
          registro.segmentos[indiceSiguiente].inicio = finPausaISO
        }
        registro.horaSalida = registro.segmentos[registro.segmentos.length - 1]?.fin ?? null
        actualizarPausaNotificada(
          evento,
          new Date(pausa.finMs).toISOString(),
          finPausaISO,
          duracionEditorEvento.value
        )
      }

      if (pausaActiva && duracionEditorEvento.value > 0 && !noCambioDuracionActiva) {
        if (!notificacionPausaExistente) {
          agregarNotificacionEvento(
            empleadoId,
            empleadoNombre,
            fecha,
            'pausa',
            evento.hora,
            `${empleadoNombre} inició una pausa de ${formatearMinutosComoHoras(duracionEditorEvento.value)}.`,
            `Tu jornada quedó en pausa por ${formatearMinutosComoHoras(duracionEditorEvento.value)}.`,
            duracionEditorEvento.value
          )
        }
        const existeReanudacion = notificaciones.value.some((notificacion) =>
          notificacion.empleadoId === empleadoId &&
          notificacion.fecha === fecha &&
          notificacion.tipo === 'reanudacion' &&
          notificacion.hora === finPausaISO
        )
        if (!existeReanudacion) {
          agregarNotificacionEvento(
            empleadoId,
            empleadoNombre,
            fecha,
            'reanudacion',
            finPausaISO,
            `${empleadoNombre} volvió a conectarse a las ${formatearHora(finPausaISO)}.`,
            `Volviste a conectarte a las ${formatearHora(finPausaISO)}.`
          )
        }
      }
    }
  }

  guardandoEvento.value = true
  try {
    await Promise.all([guardarRegistrosAhora(), guardarNotificacionesAhora()])
    cerrarEditorEvento()
  } catch (error) {
    console.error('No se pudo guardar el ajuste del evento de jornada:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo guardar el evento.'
  } finally {
    guardandoEvento.value = false
  }
}
const eliminarEvento = async () => {
  if (guardandoEvento.value) return
  const evento = eventoSeleccionado.value
  const registro = evento ? registroParaEvento(evento.empleadoId, evento.fecha) : null
  if (
    evento?.programada &&
    (evento.tipo === 'pausa' || evento.tipo === 'salida_temprana') &&
    eventoEditable(evento)
  ) {
    const relacionadas = notificacionesRelacionadas(evento)
    if (relacionadas.length === 0) {
      errorEditorEvento.value = 'No se encontró la programación que se debe eliminar.'
      return
    }
    const pausaAplicada = evento.tipo === 'pausa' &&
      new Date(evento.hora).getTime() <= ahora.value.getTime() &&
      registro
      ? buscarPausaProgramadaEnRegistro(registro, evento.hora)
      : null
    const indiceSalidaAplicada = evento.tipo === 'salida_temprana' &&
      new Date(evento.hora).getTime() <= ahora.value.getTime()
      ? registro?.segmentos?.findIndex((segmento) => segmento.fin === evento.hora) ?? -1
      : -1
    const reconexionEsperada = pausaAplicada && pausaAplicada.indiceSiguiente !== null
      ? pausaAplicada.finMs
      : new Date(evento.hora).getTime() + (evento.minutos ?? 0) * 60_000
    const reconexiones = pausaAplicada
      ? notificaciones.value.filter((notificacion) =>
          notificacion.empleadoId === evento.empleadoId &&
          notificacion.fecha === evento.fecha &&
          notificacion.tipo === 'reanudacion' &&
          Math.abs(new Date(notificacion.hora).getTime() - reconexionEsperada) < 1000
        )
      : []
    const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))
    const registroAnterior = (pausaAplicada || indiceSalidaAplicada >= 0) && registro
      ? { ...registro, segmentos: registro.segmentos?.map((segmento) => ({ ...segmento })) }
      : null
    if (pausaAplicada && registro) {
      const segmentoAnterior = registro.segmentos?.[pausaAplicada.indiceAnterior]
      const segmentoSiguiente = pausaAplicada.indiceSiguiente === null
        ? null
        : registro.segmentos?.[pausaAplicada.indiceSiguiente]
      if (!segmentoAnterior) {
        errorEditorEvento.value = 'No se encontró el tramo de conexión anterior a la pausa.'
        return
      }
      if (segmentoSiguiente) {
        segmentoAnterior.fin = segmentoSiguiente.fin
        const indiceSiguiente = pausaAplicada.indiceSiguiente
        if (indiceSiguiente !== null) registro.segmentos?.splice(indiceSiguiente, 1)
      } else {
        const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
        const finTurno = turno
          ? combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
          : ahora.value.getTime()
        const sigueEnTurno = evento.fecha === fechaDeHoy && ahora.value.getTime() < finTurno
        segmentoAnterior.fin = sigueEnTurno
          ? null
          : new Date(Math.min(ahora.value.getTime(), finTurno)).toISOString()
      }
      registro.horaSalida = registro.segmentos?.[registro.segmentos.length - 1]?.fin ?? null
      registro.salidaAutomatica = false
    }
    if (indiceSalidaAplicada >= 0 && registro) {
      const segmentoSalida = registro.segmentos?.[indiceSalidaAplicada]
      const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
      if (!segmentoSalida || !turno) {
        errorEditorEvento.value = 'No se encontró el turno asociado a la salida programada.'
        return
      }
      const finTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
      const sigueEnTurno = evento.fecha === fechaDeHoy && ahora.value.getTime() < finTurno
      segmentoSalida.fin = sigueEnTurno
        ? null
        : new Date(Math.min(ahora.value.getTime(), finTurno)).toISOString()
      registro.horaSalida = registro.segmentos?.[registro.segmentos.length - 1]?.fin ?? null
      registro.salidaAutomatica = false
    }
    const ids = new Set([...relacionadas, ...reconexiones].map((notificacion) => notificacion.id))
    notificaciones.value = notificaciones.value.filter((notificacion) => !ids.has(notificacion.id))
    guardandoEvento.value = true
    try {
      await Promise.all([
        guardarNotificacionesAhora(),
        pausaAplicada || indiceSalidaAplicada >= 0 ? guardarRegistrosAhora() : Promise.resolve(),
      ])
      cerrarEditorEvento()
    } catch (error) {
      if (registroAnterior && registro) Object.assign(registro, registroAnterior)
      notificaciones.value = notificacionesAnteriores
      console.error('No se pudo eliminar el evento programado de jornada:', error)
      errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo eliminar la programación.'
    } finally {
      guardandoEvento.value = false
    }
    return
  }
  if (evento?.tipo === 'falto' && eventoEditable(evento)) {
    const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
    if (!turno) {
      errorEditorEvento.value = 'No se encontró el turno que se debe registrar como conexión.'
      return
    }
    const relacionadas = notificacionesRelacionadas(evento)
    const registroAnterior = registro
      ? { ...registro, segmentos: registro.segmentos?.map((segmento) => ({ ...segmento })) }
      : null
    const notificacionesAnteriores = [...notificaciones.value]
    const registroConectado = registrarConexionCompletaDeTurno(turno)
    if (!registroConectado) {
      errorEditorEvento.value = 'No se pudo registrar el turno como conexión. Comprueba que no exista una jornada pagada o una conexión previa.'
      return
    }
    const ids = new Set(relacionadas.map((notificacion) => notificacion.id))
    notificaciones.value = notificaciones.value.filter((notificacion) => !ids.has(notificacion.id))
    guardandoEvento.value = true
    errorEditorEvento.value = ''
    try {
      await Promise.all([guardarRegistrosAhora(), guardarNotificacionesAhora()])
      cerrarEditorEvento()
    } catch (error) {
      const registroActual = registroParaEvento(evento.empleadoId, evento.fecha)
      if (registroAnterior && registroActual) {
        Object.assign(registroActual, registroAnterior)
      } else {
        registros.value = registros.value.filter((item) => item !== registroConectado)
      }
      notificaciones.value = notificacionesAnteriores
      console.error('No se pudo eliminar la falta de la jornada:', error)
      errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo eliminar la falta.'
    } finally {
      guardandoEvento.value = false
    }
    return
  }
  if (evento?.tipo === 'almuerzo' && eventoEditable(evento)) {
    const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
    if (!turno) {
      errorEditorEvento.value = 'No se encontró el turno asociado al almuerzo.'
      return
    }
    const horarioAnterior = {
      inicio: turno.horaAlmuerzoInicio,
      fin: turno.horaAlmuerzoFin,
    }
    turno.horaAlmuerzoInicio = null
    turno.horaAlmuerzoFin = null
    guardandoEvento.value = true
    errorEditorEvento.value = ''
    try {
      await guardarTurnosAhora()
      cerrarEditorEvento()
    } catch (error) {
      turno.horaAlmuerzoInicio = horarioAnterior.inicio
      turno.horaAlmuerzoFin = horarioAnterior.fin
      console.error('No se pudo eliminar el almuerzo de la jornada:', error)
      errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo eliminar el almuerzo.'
    } finally {
      guardandoEvento.value = false
    }
    return
  }
  if (
    evento &&
    (evento.tipo === 'salida' || evento.tipo === 'reanudacion') &&
    eventoEditable(evento)
  ) {
    const relacionadas = notificacionesRelacionadas(evento)
    if (relacionadas.length === 0) {
      errorEditorEvento.value = 'No se encontró la notificación asociada a este evento.'
      return
    }
    const notificacionesAnteriores = notificaciones.value.map((notificacion) => ({ ...notificacion }))
    const ids = new Set(relacionadas.map((notificacion) => notificacion.id))
    notificaciones.value = notificaciones.value.filter((notificacion) => !ids.has(notificacion.id))
    guardandoEvento.value = true
    try {
      await guardarNotificacionesAhora()
      cerrarEditorEvento()
    } catch (error) {
      notificaciones.value = notificacionesAnteriores
      console.error('No se pudo eliminar la notificación del evento de conexión:', error)
      errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo eliminar el evento.'
    } finally {
      guardandoEvento.value = false
    }
    return
  }
  if (!evento || !registro || !eventoEditable(evento)) {
    errorEditorEvento.value = 'Este evento ya no se puede eliminar.'
    return
  }
  const segmentos = registro.segmentos
  if (!segmentos?.length) {
    errorEditorEvento.value = 'No se encontraron segmentos de conexión para este evento.'
    return
  }

  if (evento.tipo === 'entrada_tarde') {
    const turno = turnoParaEvento(evento.empleadoId, evento.fecha)
    const primerTramo = segmentos[0]
    if (!turno || !primerTramo) {
      errorEditorEvento.value = 'No se encontró el turno o el tramo de conexión.'
      return
    }
    const inicioTurno = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio)
    const finPrimerTramo = primerTramo.fin ? new Date(primerTramo.fin) : ahora.value
    if (inicioTurno >= finPrimerTramo) {
      errorEditorEvento.value = 'No se puede eliminar la tardanza porque el turno ya terminó antes de la conexión.'
      return
    }
    const horaEntrada = inicioTurno.toISOString()
    primerTramo.inicio = horaEntrada
    registro.horaEntrada = horaEntrada
    actualizarTardanzaNotificada(evento, horaEntrada, 0, turno)
  } else if (evento.tipo === 'pausa') {
    const pausa = buscarPausaEnRegistro(registro, evento.hora)
    if (!pausa) {
      errorEditorEvento.value = 'No se encontró el tramo de pausa asociado al evento.'
      return
    }
    const horaReanudacionAnterior = new Date(pausa.finMs).toISOString()
    const horaReanudacionNueva = new Date(pausa.inicioMs).toISOString()
    if (pausa.indiceSiguiente === null) {
      const ahoraISO = ahora.value.toISOString()
      segmentos[pausa.indiceAnterior].fin = ahoraISO
      registro.horaSalida = ahoraISO
    } else {
      const indiceSiguiente = pausa.indiceSiguiente
      segmentos[pausa.indiceAnterior].fin = segmentos[indiceSiguiente].fin
      segmentos.splice(indiceSiguiente, 1)
      registro.horaSalida = segmentos[segmentos.length - 1]?.fin ?? null
    }
    actualizarPausaNotificada(evento, horaReanudacionAnterior, horaReanudacionNueva, 0)
  } else {
    errorEditorEvento.value = 'Este tipo de evento no se puede eliminar desde aquí.'
    return
  }

  guardandoEvento.value = true
  errorEditorEvento.value = ''
  try {
    await Promise.all([guardarRegistrosAhora(), guardarNotificacionesAhora()])
    cerrarEditorEvento()
  } catch (error) {
    console.error('No se pudo eliminar el evento de jornada:', error)
    errorEditorEvento.value = error instanceof Error ? error.message : 'No se pudo eliminar el evento.'
  } finally {
    guardandoEvento.value = false
  }
}
const claseTipoEvento = (tipo: string) => {
  if (tipo === 'entrada_tarde') return 'tardanza'
  if (tipo === 'falto') return 'tardanza'
  if (tipo === 'salida_temprana') return 'tardanza'
  if (tipo === 'pausa') return 'pausa'
  if (tipo === 'almuerzo') return 'almuerzo'
  if (tipo === 'reanudacion') return 'reanudacion'
  return ''
}
const claseFilaEvento = (tipo: EventoJornadaModal['tipo']) => {
  if (tipo === 'entrada_tarde' || tipo === 'falto' || tipo === 'salida_temprana') return 'fila-evento-tarde'
  if (tipo === 'pausa') return 'fila-evento-pausa'
  if (tipo === 'almuerzo') return 'fila-evento-almuerzo'
  if (tipo === 'reanudacion') return 'fila-evento-reanudacion'
  return 'fila-evento-salida'
}
const formatearMinutosComoHoras = (minutos: number) => {
  const total = Math.max(0, Math.floor(minutos))
  const horas = Math.floor(total / 60)
  const minutosRestantes = total % 60
  if (horas === 0) return `${minutosRestantes} min`
  if (minutosRestantes === 0) return `${horas} h`
  return `${horas} h ${minutosRestantes} min`
}
const textoEventoJornada = (evento: EventoJornadaModal) =>
  evento.mensaje.replace(/(\d+)\s*min\b/gi, (_coincidencia, minutos: string) =>
    formatearMinutosComoHoras(Number(minutos))
  )

const calendarioAdminSemana = computed(() => {
  const lunes = new Date(`${fechaDeHoy}T00:00:00`)
  const diaSemana = lunes.getDay()
  lunes.setDate(lunes.getDate() + (diaSemana === 0 ? -6 : 1 - diaSemana) + semanaAdminOffset.value * 7)

  const dias: Array<{
    fecha: string
    turnos: Array<{
      id: string
      empleadoId: string
      nombre: string
      horaInicio: string
      horaFin: string
      libre?: boolean
      horasExtra?: boolean
    }>
  }> = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(lunes)
    d.setDate(lunes.getDate() + i)
    const fecha = formatearFechaLocal(d)
    const turnosDia = turnos.value
      .filter((t) => t.fecha === fecha)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio))
      .map((t) => ({
        id: t.id,
        empleadoId: t.empleadoId,
        nombre: nombreDe(t.empleadoId),
        horaInicio: t.horaInicio,
        horaFin: t.horaFin,
        libre: t.libre,
        horasExtra: t.horasExtra,
      }))
    dias.push({ fecha, turnos: turnosDia })
  }

  return dias
})
const rangoSemanaAdmin = computed(() => {
  const fechas = calendarioAdminSemana.value
  if (fechas.length === 0) return ''
  return `${formatearFecha(fechas[0].fecha)} - ${formatearFecha(fechas[fechas.length - 1].fecha)}`
})

type DiaCalendarioAdmin = {
  clave: string
  fecha: string
  numero: number
  esRelleno: boolean
  turnos: Array<{
    id: string
    nombre: string
    horaInicio: string
    horaFin: string
    horaAlmuerzoInicio?: string | null
    horaAlmuerzoFin?: string | null
    horasExtra?: boolean
    rol?: string
    libre?: boolean
  }>
}

type DiaCalendarioUsuario = {
  clave: string
  fecha: string
  numero: number
  esRelleno: boolean
  turno: TurnoProgramado | null
}

const calendarioAdminMes = computed<DiaCalendarioAdmin[]>(() => {
  const hoy = new Date()
  const anio = hoy.getFullYear()
  const mes = hoy.getMonth() + mesCalendarioOffset.value
  const primerDia = new Date(anio, mes, 1)
  const diasDelMes = new Date(anio, mes + 1, 0).getDate()
  const espaciosIniciales = (primerDia.getDay() + 6) % 7
  const dias: DiaCalendarioAdmin[] = []

  for (let i = 0; i < espaciosIniciales; i++) {
    dias.push({ clave: `relleno-inicio-${i}`, fecha: '', numero: 0, esRelleno: true, turnos: [] })
  }

  for (let numero = 1; numero <= diasDelMes; numero++) {
    const fecha = fechaDesdeMes(mesCalendarioOffset.value, numero)
    const turnosDia = turnos.value
      .filter((turno) => turno.fecha === fecha)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio))
      .map((turno) => ({
        id: turno.id,
        nombre: nombreDe(turno.empleadoId),
        rol: empleados.value.find((empleado) => empleado.id === turno.empleadoId)?.rol,
        horaInicio: turno.horaInicio,
        horaFin: turno.horaFin,
        horaAlmuerzoInicio: turno.horaAlmuerzoInicio,
        horaAlmuerzoFin: turno.horaAlmuerzoFin,
        horasExtra: turno.horasExtra,
        libre: turno.libre
      }))
    dias.push({ clave: fecha, fecha, numero, esRelleno: false, turnos: turnosDia })
  }

  return dias
})

const generandoHorarioPdf = ref(false)

const descargarHorarioMensualPdf = () => {
  if (generandoHorarioPdf.value) return
  generandoHorarioPdf.value = true

  try {
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' })
    const ancho = pdf.internal.pageSize.getWidth()
    const alto = pdf.internal.pageSize.getHeight()
    const margen = 9
    const anchoContenido = ancho - margen * 2
    const tituloMes = nombreMesCalendario.value.replace(/^./, (letra) => letra.toLocaleUpperCase('es-SV'))
    const turnosMes = calendarioAdminMes.value
      .filter((dia) => !dia.esRelleno)
      .flatMap((dia) => dia.turnos.map((turno) => ({ ...turno, fecha: dia.fecha, numeroDia: dia.numero })))
    const personasMes = new Set(turnosMes.map((turno) => turno.nombre)).size

    const dibujarEncabezado = (subtitulo: string) => {
      pdf.setFillColor(18, 45, 67)
      pdf.rect(0, 0, ancho, 30, 'F')
      pdf.setFillColor(220, 170, 72)
      pdf.rect(0, 30, ancho, 1.5, 'F')
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(211, 225, 236)
      pdf.text('LAVANDERÍA SALINAS  /  EQUIPO', margen, 9)
      pdf.setFontSize(19)
      pdf.setTextColor(255, 255, 255)
      pdf.text('Horario mensual', margen, 19)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(9)
      pdf.setTextColor(226, 234, 240)
      pdf.text(subtitulo, margen, 25)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(15)
      pdf.setTextColor(255, 255, 255)
      pdf.text(tituloMes, ancho - margen, 18, { align: 'right' })
    }

    dibujarEncabezado(`${personasMes} personas · ${turnosMes.length} turnos asignados`)

    const nombresDiasPdf = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
    const anchoColumna = anchoContenido / 7
    const yDias = 36
    const altoDias = 8
    nombresDiasPdf.forEach((nombre, indice) => {
      const x = margen + indice * anchoColumna
      pdf.setFillColor(231, 237, 241)
      pdf.roundedRect(x + 0.4, yDias, anchoColumna - 0.8, altoDias, 1.3, 1.3, 'F')
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(7.5)
      pdf.setTextColor(43, 65, 82)
      pdf.text(nombre, x + anchoColumna / 2, yDias + 5.2, { align: 'center' })
    })

    const diasCalendario = [...calendarioAdminMes.value]
    while (diasCalendario.length % 7 !== 0) {
      diasCalendario.push({ clave: `relleno-final-${diasCalendario.length}`, fecha: '', numero: 0, esRelleno: true, turnos: [] })
    }
    const filas = diasCalendario.length / 7
    const inicioGrid = yDias + altoDias + 1
    const altoCelda = Math.min(25, (alto - inicioGrid - 15) / filas)
    const anchoTexto = anchoColumna - 3.4

    diasCalendario.forEach((dia, indice) => {
      const fila = Math.floor(indice / 7)
      const columna = indice % 7
      const x = margen + columna * anchoColumna
      const y = inicioGrid + fila * altoCelda

      if (dia.esRelleno) pdf.setFillColor(245, 247, 249)
      else pdf.setFillColor(255, 255, 255)
      pdf.setDrawColor(214, 223, 229)
      pdf.setLineWidth(0.25)
      pdf.roundedRect(x + 0.4, y, anchoColumna - 0.8, altoCelda - 0.6, 1.4, 1.4, 'FD')
      if (dia.esRelleno) return

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8)
      pdf.setTextColor(31, 52, 69)
      pdf.text(String(dia.numero), x + 2, y + 4.3)

      let yTexto = y + 7.5
      const maxTurnosVisibles = Math.max(1, Math.floor((altoCelda - 10) / 5.6))
      if (dia.turnos.length === 0) {
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(6.5)
        pdf.setTextColor(144, 155, 165)
        pdf.text('Sin turnos', x + 2, yTexto)
        return
      }

      dia.turnos.slice(0, maxTurnosVisibles).forEach((turno) => {
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(6.2)
        pdf.setTextColor(37, 59, 75)
        const nombreLineas = pdf.splitTextToSize(turno.nombre, anchoTexto)
        pdf.text(nombreLineas.slice(0, 1), x + 2, yTexto)
        yTexto += 2.8
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(5.8)
        pdf.setTextColor(79, 100, 115)
        const horario = turno.libre ? 'Día libre' : `${turno.horaInicio || '--:--'} - ${turno.horaFin || '--:--'}`
        pdf.text(horario, x + 2, yTexto)
        yTexto += 2.8
      })

      if (dia.turnos.length > maxTurnosVisibles) {
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(5.8)
        pdf.setTextColor(41, 104, 133)
        pdf.text(`+${dia.turnos.length - maxTurnosVisibles} más`, x + 2, y + altoCelda - 2.3)
      }
    })

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7)
    pdf.setTextColor(105, 120, 132)
    pdf.text('El detalle completo de turnos y almuerzos continúa en las páginas siguientes.', margen, alto - 7)
    pdf.setFontSize(6.5)
    pdf.text('Lavandería Salinas', ancho - margen, alto - 7, { align: 'right' })

    let yDetalle = 44
    const anchosColumnas = [30, 67, 43, 48, anchoContenido - 188]
    const encabezados = ['Fecha', 'Persona / rol', 'Turno', 'Almuerzo', 'Notas']
    const dibujarTablaEncabezados = () => {
      let x = margen
      encabezados.forEach((encabezado, indice) => {
        pdf.setFillColor(18, 45, 67)
        pdf.rect(x, yDetalle, anchosColumnas[indice], 9, 'F')
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(7.5)
        pdf.setTextColor(255, 255, 255)
        pdf.text(encabezado, x + 2, yDetalle + 5.8)
        x += anchosColumnas[indice]
      })
      yDetalle += 9
    }

    const generarPaginaDetalle = () => {
      pdf.addPage('letter', 'landscape')
      dibujarEncabezado(`Detalle completo de turnos · ${tituloMes}`)
      yDetalle = 40
      dibujarTablaEncabezados()
    }

    const imprimirTextoCelda = (texto: string, x: number, y: number, anchoCelda: number) => {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(43, 61, 76)
      const lineas = pdf.splitTextToSize(texto || '—', anchoCelda - 4)
      pdf.text(lineas.slice(0, 2), x + 2, y + 4)
    }

    const turnosOrdenados = [...turnosMes].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre))
    if (turnosOrdenados.length) {
      generarPaginaDetalle()
      turnosOrdenados.forEach((turno, indice) => {
        const altoFila = 10
        if (yDetalle + altoFila > alto - 10) generarPaginaDetalle()
        const fecha = new Date(`${turno.fecha}T00:00:00`).toLocaleDateString('es-SV', { day: '2-digit', month: 'short', year: 'numeric' })
        const nombreRol = turno.rol ? `${turno.nombre}\n${formatearRol(turno.rol)}` : turno.nombre
        const horario = turno.libre ? 'Día libre' : `${turno.horaInicio} - ${turno.horaFin}`
        const almuerzo = turno.libre
          ? '—'
          : turno.horaAlmuerzoInicio && turno.horaAlmuerzoFin
            ? `${turno.horaAlmuerzoInicio} - ${turno.horaAlmuerzoFin}`
            : 'No asignado'
        const nota = turno.horasExtra ? 'Horas extra autorizadas' : turno.libre ? 'Descanso' : 'Turno regular'
        if (indice % 2 === 0) pdf.setFillColor(248, 250, 251)
        else pdf.setFillColor(255, 255, 255)
        pdf.rect(margen, yDetalle, anchoContenido, altoFila, 'F')
        pdf.setDrawColor(222, 229, 234)
        pdf.setLineWidth(0.2)
        pdf.line(margen, yDetalle + altoFila, margen + anchoContenido, yDetalle + altoFila)

        let x = margen
        imprimirTextoCelda(fecha, x, yDetalle, anchosColumnas[0]); x += anchosColumnas[0]
        imprimirTextoCelda(nombreRol, x, yDetalle, anchosColumnas[1]); x += anchosColumnas[1]
        imprimirTextoCelda(horario, x, yDetalle, anchosColumnas[2]); x += anchosColumnas[2]
        imprimirTextoCelda(almuerzo, x, yDetalle, anchosColumnas[3]); x += anchosColumnas[3]
        imprimirTextoCelda(nota, x, yDetalle, anchosColumnas[4])
        yDetalle += altoFila
      })
    } else {
      pdf.addPage('letter', 'landscape')
      dibujarEncabezado(`Detalle completo de turnos · ${tituloMes}`)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(12)
      pdf.setTextColor(110, 126, 138)
      pdf.text('No hay turnos asignados en este mes.', ancho / 2, 70, { align: 'center' })
    }

    const nombreArchivo = tituloMes.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-').toLowerCase()
    pdf.save(`horario-mensual-${nombreArchivo}.pdf`)
  } catch (error) {
    console.error('No se pudo generar el horario mensual en PDF:', error)
    window.alert('No se pudo generar el horario mensual en PDF.')
  } finally {
    generandoHorarioPdf.value = false
  }
}

const calendarioUsuarioMes = computed<DiaCalendarioUsuario[]>(() => {
  const hoy = new Date()
  const anio = hoy.getFullYear()
  const mes = hoy.getMonth() + mesCalendarioOffset.value
  const primerDia = new Date(anio, mes, 1)
  const diasDelMes = new Date(anio, mes + 1, 0).getDate()
  const espaciosIniciales = (primerDia.getDay() + 6) % 7
  const dias: DiaCalendarioUsuario[] = []
  const empleadoId = empleadoActivo.value?.id

  for (let i = 0; i < espaciosIniciales; i++) {
    dias.push({ clave: `relleno-inicio-${i}`, fecha: '', numero: 0, esRelleno: true, turno: null })
  }

  for (let numero = 1; numero <= diasDelMes; numero++) {
    const fecha = fechaDesdeMes(mesCalendarioOffset.value, numero)
    const turno = empleadoId
      ? turnos.value.find((turno) => turno.empleadoId === empleadoId && turno.fecha === fecha) ?? null
      : null
    dias.push({ clave: fecha, fecha, numero, esRelleno: false, turno })
  }

  return dias
})

const estadoJornadaAdmin = (empleadoId: string) => {
  const turno = turnoDeHoyDe(empleadoId).value
  if (!turno || turno.libre) {
    return { texto: 'Fuera de horario', clase: 'gris', accion: 'Fuera de horario', modo: 'bloqueado' }
  }

  const registro = registroDeHoy(empleadoId)
  const inicio = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime()
  const fin = combinarFechaHoraCentroamerica(turno.fecha, turno.horaFin).getTime()
  const ahoraMs = ahora.value.getTime()
  const fueraDeHorario = ahoraMs < inicio - 60 * 1000 || ahoraMs > fin + 60 * 1000

  // ⬇️ Esto va primero: si sigue conectado, mándalo así aunque ya pasó el horario
  if (entradaMarcada(empleadoId)) {
    return { texto: 'Conectado', clase: 'verde', accion: 'Desconectar', modo: 'desconectar' }
  }

  if (fueraDeHorario) {
    if (registro && salidaMarcada(empleadoId)) {
      return { texto: 'Finalizado', clase: 'gris', accion: 'Cerrado', modo: 'bloqueado' }
    }
    return { texto: 'Fuera de horario', clase: 'gris', accion: 'Fuera de horario', modo: 'bloqueado' }
  }

  if (registro && salidaMarcada(empleadoId) && turnoSigueVigente(turno, ahora.value)) {
    return { texto: 'Pausado', clase: 'naranja', accion: 'Reanudar', modo: 'reconectar' }
  }

  const tarde = ahoraMs > inicio + 60 * 1000
  return {
    texto: tarde ? 'Tarde' : 'Pendiente',
    clase: tarde ? 'rojo' : 'gris',
    accion: 'Conectar',
    modo: 'conectar',
  }
}

const textoEstadoJornadaAdmin = (empleadoId: string) => {
  const estado = estadoJornadaAdmin(empleadoId)
  const registro = registroDeHoy(empleadoId)
  let inicioEstadoMs: number | null = null

  if (estado.modo === 'desconectar') {
    const segmentoAbierto = [...(registro?.segmentos ?? [])].reverse().find((segmento) => !segmento.fin)
    const inicio = segmentoAbierto?.inicio ?? registro?.horaEntrada
    if (inicio) inicioEstadoMs = new Date(inicio).getTime()
  } else if (estado.modo === 'reconectar') {
    const ultimoSegmentoCerrado = [...(registro?.segmentos ?? [])].reverse().find((segmento) => !!segmento.fin)
    const salida = ultimoSegmentoCerrado?.fin ?? registro?.horaSalida
    if (salida) inicioEstadoMs = new Date(salida).getTime()
  } else if (estado.texto === 'Tarde') {
    const turno = turnoDeHoyDe(empleadoId).value
    if (turno) {
      inicioEstadoMs = combinarFechaHoraCentroamerica(turno.fecha, turno.horaInicio).getTime() + 60_000
    }
  }

  if (inicioEstadoMs === null || !Number.isFinite(inicioEstadoMs)) return estado.texto

  const segundos = Math.max(0, Math.floor((ahora.value.getTime() - inicioEstadoMs) / 1000))
  const horas = String(Math.floor(segundos / 3600)).padStart(2, '0')
  const minutos = String(Math.floor((segundos % 3600) / 60)).padStart(2, '0')
  const segundosRestantes = String(segundos % 60).padStart(2, '0')
  return `${estado.texto} · ${horas}:${minutos}:${segundosRestantes}`
}

const empleadosOrdenadosConexion = computed(() =>
  [...empleados.value].sort((a, b) => {
    const prioridad = (empleadoId: string) => {
      const estado = estadoJornadaAdmin(empleadoId)
      if (estado.texto === 'Conectado') return 0
      return estado.modo === 'bloqueado' ? 2 : 1
    }

    return (
      prioridad(a.id) - prioridad(b.id) ||
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) ||
      a.id.localeCompare(b.id)
    )
  })
)

const empleadosOrdenadosCalabrio = computed(() =>
  [...empleados.value].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) ||
    a.id.localeCompare(b.id)
  )
)

const empleadosOrdenadosNomina = computed(() => {
  const ahoraActual = ahora.value
  return [...empleados.value].sort((a, b) => {
    const minutosA = Math.round(horasPendientesDe(a.id, ahoraActual) * 60)
    const minutosB = Math.round(horasPendientesDe(b.id, ahoraActual) * 60)
    return (
      minutosB - minutosA ||
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) ||
      a.id.localeCompare(b.id)
    )
  })
})

const pagosCiclosOrdenados = computed(() =>
  [...pagos.value]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((pago) => ({
      ...pago,
      mes: mesDeFechaPago(pago.fecha),
      empleadoNombre: empleados.value.find((empleado) => empleado.id === pago.empleadoId)?.nombre
        ?? 'Personal eliminado',
    }))
)

const mesDeFechaPago = (fecha: string) => {
  const partes = new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'America/El_Salvador',
  }).formatToParts(new Date(fecha))
  const anio = partes.find((parte) => parte.type === 'year')?.value
  const mes = partes.find((parte) => parte.type === 'month')?.value
  return anio && mes ? `${anio}-${mes}` : ''
}

const pagosMesSeleccionado = computed(() =>
  pagosCiclosOrdenados.value.filter((pago) => pago.mes === mesCicloPagoSeleccionado.value)
)
const totalNominaMesSeleccionado = computed(() =>
  pagosMesSeleccionado.value.reduce((total, pago) => total + pago.monto, 0)
)
const nombreMesCicloPago = computed(() => {
  if (!mesCicloPagoSeleccionado.value) return 'Selecciona un mes'
  return new Intl.DateTimeFormat('es-SV', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/El_Salvador',
  }).format(new Date(`${mesCicloPagoSeleccionado.value}-01T12:00:00`))
})
const abrirModalCiclosPagados = () => {
  if (!mesCicloPagoSeleccionado.value) {
    mesCicloPagoSeleccionado.value =
      pagosCiclosOrdenados.value[0]?.mes ?? fechaDeHoy.slice(0, 7)
  }
  mostrarModalCiclosPagados.value = true
}

const formatearFechaHoraPago = (fecha: string) =>
  new Intl.DateTimeFormat('es-SV', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/El_Salvador',
  }).format(new Date(fecha))

const alternarConexionAdmin = (empleadoId: string) => {
  const estado = estadoJornadaAdmin(empleadoId)
  if (estado.accion === 'Desconectar') {
    registrarSalida(empleadoId)
    return
  }
  if (estado.accion === 'Conectar' || estado.accion === 'Reanudar') {
    registrarEntrada(empleadoId)
  }
}

const formatearDuracion = (horas: number) => {
  const totalMinutos = Math.max(Math.round(horas * 60), 0)
  const horasEnteras = Math.floor(totalMinutos / 60)
  const minutos = totalMinutos % 60
  if (horasEnteras === 0) return `${minutos} min`
  if (minutos === 0) return `${horasEnteras} h`
  return `${horasEnteras} h ${String(minutos).padStart(2, '0')} min`
}

const resumenJornadaAdmin = (empleadoId: string) => {
  const turno = turnoDeHoyDe(empleadoId).value
  const registro = registroDeHoy(empleadoId)
  const ultimoRegistro = registrosDe(empleadoId).value[0] ?? null
  const estado = estadoJornadaAdmin(empleadoId)
  const horas = registro ? horasDeRegistro(registro, ahora.value) : 0
  const salario = registro ? montoDeRegistro(registro, ahora.value) : 0
  const horasUltimo = ultimoRegistro ? horasDeRegistro(ultimoRegistro, ahora.value) : 0
  const salarioUltimo = ultimoRegistro ? montoDeRegistro(ultimoRegistro, ahora.value) : 0
  const usaUltimo = !registro && !!ultimoRegistro

  if (!turno || turno.libre) {
    return {
      texto: 'Sin turno hoy',
      detalle: 'No tiene horario asignado.',
      clase: 'gris',
    }
  }

  if (entradaMarcada(empleadoId)) {
    return {
      texto: `Conectado desde ${formatearHora(registro?.horaEntrada ?? null)}`,
      detalle: `Lleva ${formatearDuracion(horas)} · Salario ${formatearMonto(salario)}`,
      clase: 'verde',
    }
  }

  if (salidaMarcada(empleadoId) && turnoSigueVigente(turno, ahora.value)) {
    return {
      texto: `Pausado desde ${formatearHora(registro?.horaSalida ?? null)}`,
      detalle: `Tiempo acumulado ${formatearDuracion(horas)} · Salario ${formatearMonto(salario)}`,
      clase: 'amarillo',
    }
  }

  if (salidaMarcada(empleadoId)) {
    return {
      texto: `Cerrado a las ${formatearHora(registro?.horaSalida ?? null)}`,
      detalle: `Tiempo total ${formatearDuracion(horas)} · Salario ${formatearMonto(salario)}`,
      clase: 'gris',
    }
  }

  if (usaUltimo) {
    const tarifa = empleados.value.find((e) => e.id === empleadoId)?.pagoPorHora ?? 0
    return {
      texto: `Último turno ${formatearFecha(ultimoRegistro?.fecha ?? '')}`,
      detalle:
        tarifa > 0
          ? `Trabajó ${formatearDuracion(horasUltimo)} · Ganó ${formatearMonto(salarioUltimo)}`
          : `Trabajó ${formatearDuracion(horasUltimo)} · Sin tarifa por hora asignada`,
      clase: 'gris',
    }
  }

  return {
    texto: estado.texto === 'Pendiente tardío' ? 'Aún no entra' : 'Pendiente de conexión',
    detalle: `Inicio ${turno.horaInicio} · Salario estimado ${formatearMonto(salario)}`,
    clase: estado.clase,
  }
}

const horasHoyEnVivo = computed(() => {
  if (!empleadoActivo.value) return 0
  const r = registroDeHoy(empleadoActivo.value.id)
  if (!r || !r.horaEntrada) return 0
  return horasDeRegistro(r, ahora.value)
})

const montoHoyEnVivo = computed(() => {
  if (!empleadoActivo.value) return 0
  const r = registroDeHoy(empleadoActivo.value.id)
  if (!r || !r.horaEntrada) return 0
  return montoDeRegistro(r, ahora.value)
})
</script>

<style scoped>
.horarios-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  color-scheme: light;
}

/* ── Tarjeta base ── */
.config-card {
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.07);
  border-radius: 18px;
  padding: 20px 22px;
  box-shadow: 0 6px 20px rgba(10, 31, 56, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: box-shadow 0.2s ease;
}

.usuario-card {
  background: linear-gradient(135deg, #ffffff 0%, #f6faff 100%);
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
  letter-spacing: 0.07em;
}

.panel-reportes {
  background: linear-gradient(180deg, #ffffff 0%, #f8fbfe 100%);
}

.btn-reportes {
  border: none;
  background: rgba(18, 58, 102, 0.08);
  color: #123a66;
  font-weight: 800;
  font-size: 0.8rem;
  padding: 9px 14px;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.btn-reportes:hover {
  background: rgba(18, 58, 102, 0.16);
}

.reportes-resumen,
.reportes-modal-resumen {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.calendario-admin-card,
.config-card:has(.calendario-semana-grid) {
  overflow: hidden;
}

.reporte-resumen-card {
  background: #f5f9fc;
  border: 1px solid rgba(10, 31, 56, 0.06);
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.reporte-resumen-card strong {
  font-size: 1.35rem;
  color: #0a1f38;
}

.reporte-resumen-card span {
  font-size: 0.78rem;
  color: #6d829c;
  font-weight: 700;
}

.reporte-resumen-card.warning {
  background: rgba(217, 119, 6, 0.08);
}

.reporte-resumen-card.warning strong,
.badge-minutos.warning {
  color: #b45309;
}

.reporte-resumen-card.calm {
  background: rgba(18, 58, 102, 0.08);
}

.reporte-resumen-card.calm strong,
.badge-minutos.calm {
  color: #123a66;
}

.config-add-btn {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: none;
  background: rgba(18, 58, 102, 0.08);
  color: #123a66;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s ease;
}

.config-add-btn:hover {
  background: rgba(18, 58, 102, 0.16);
}

/* ── Usuario actual ── */
.usuario-actual {
  display: flex;
  align-items: center;
  gap: 12px;
}

.usuario-nombre {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
  font-size: 0.98rem;
}

.usuario-actual small {
  color: #6d829c;
  font-size: 0.78rem;
}

/* ── Grid de dos columnas (Pagos y Conexión / Nómina) ── */
.home-grid-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}

.home-grid-row > * {
  min-width: 0;
}

.accesos-card,
.tareas-card {
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.07);
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 6px 20px rgba(10, 31, 56, 0.05);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-ciclos-pagados {
  border: 1px solid rgba(18, 58, 102, 0.18);
  border-radius: 10px;
  padding: 8px 12px;
  background: #edf4fa;
  color: #123a66;
  font: inherit;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-ciclos-pagados:hover {
  background: #dceaf6;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 9px;
  font-weight: 800;
  color: #0a1f38;
  font-size: 1.02rem;
}

.card-title ion-icon {
  color: #123a66;
  font-size: 19px;
}

/* ── Estados vacíos ── */
.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 4px;
  padding: 30px 12px;
  color: #6d829c;
}

.estado-vacio-icon {
  font-size: 34px;
  color: #a9c3d8;
  margin-bottom: 4px;
}

.estado-vacio-titulo {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
}

.estado-vacio-texto {
  margin: 0;
  font-size: 0.86rem;
  max-width: 360px;
}

.estado-vacio-mini {
  color: #9fb4c9;
  font-size: 0.85rem;
  text-align: center;
  padding: 14px 0;
}

/* ── Lista de empleados ── */
.lista-empleados {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 520px;
  overflow-y: auto;
}

.empleado-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f5f9fc;
  flex-wrap: wrap;
  transition: background 0.15s ease;
}

.empleado-item:hover {
  background: #eef4fa;
}

.empleado-item.estado-verde {
  background: rgba(22, 163, 74, 0.24);
  box-shadow: inset 5px 0 #15803d;
}

.empleado-item.estado-naranja {
  background: rgba(249, 115, 22, 0.24);
  box-shadow: inset 5px 0 #ea580c;
}

.empleado-item.estado-gris {
  background: rgba(148, 163, 184, 0.28);
  box-shadow: inset 5px 0 #64748b;
}

.empleado-item.estado-rojo {
  background: rgba(220, 38, 38, 0.22);
  box-shadow: inset 5px 0 #b91c1c;
}

.empleado-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.empleado-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--app-shell-header-color, #072346);
  color: #f5f9fc;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.empleado-avatar.chico {
  width: 28px;
  height: 28px;
  font-size: 0.75rem;
}

.empleado-texto {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.empleado-nombre {
  font-weight: 700;
  color: #0a1f38;
  font-size: 0.92rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empleado-pago {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.1);
  border-radius: 10px;
  padding: 5px 9px;
  font-weight: 700;
  color: #0a1f38;
  flex-shrink: 0;
}

.empleado-pago input {
  width: 56px;
  border: none;
  outline: none;
  font-weight: 700;
  color: #0a1f38;
  background: transparent;
}

.empleado-pago-sufijo {
  color: #6d829c;
  font-size: 0.78rem;
}

.empleado-estado-admin {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-left: auto;
}

.badge-jornada {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 5px 10px;
  border-radius: 999px;
  white-space: nowrap;
}

.badge-jornada.verde {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}

.badge-jornada.rojo {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}

.badge-jornada.gris {
  background: rgba(148, 163, 184, 0.18);
  color: #64748b;
}

.badge-jornada.naranja {
  background: rgba(249, 115, 22, 0.16);
  color: #c2410c;
}

.btn-estado-admin {
  border: none;
  border-radius: 10px;
  padding: 8px 12px;
  font-weight: 800;
  font-size: 0.78rem;
  cursor: pointer;
  color: #0a1f38;
  background: #e2e8f0;
  transition: filter 0.15s ease;
}

.btn-estado-admin:hover:not(:disabled) {
  filter: brightness(0.96);
}

.btn-estado-admin.modo-conectar {
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
}

.btn-estado-admin.modo-reconectar {
  background: rgba(245, 158, 11, 0.16);
  color: #b45309;
}

.btn-estado-admin.modo-desconectar {
  background: #dc2626;
  color: #ffffff;
}

.btn-estado-admin.modo-bloqueado {
  background: rgba(148, 163, 184, 0.18);
  color: #64748b;
  cursor: not-allowed;
}

.btn-estado-admin:disabled {
  opacity: 0.65;
}

/* ── Formulario / inputs comunes ── */
.input-select {
  width: 100%;
  border: 1px solid rgba(10, 31, 56, 0.14);
  background: #f5f9fc;
  border-radius: 11px;
  padding: 11px 12px;
  font-size: 0.9rem;
  font-weight: 600;
  color: #0a1f38;
  outline: none;
  transition: border-color 0.15s ease;
}

.input-select:focus {
  border-color: rgba(18, 58, 102, 0.4);
}

.subtitulo-lista {
  margin: 4px 0 0;
  font-size: 0.78rem;
  font-weight: 800;
  color: #6d829c;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.badge-minutos {
  flex-shrink: 0;
  border-radius: 999px;
  padding: 4px 10px;
  background: rgba(217, 119, 6, 0.14);
  color: #b45309;
  font-size: 0.72rem;
  font-weight: 800;
}

/* ── Nómina (lista de pagos) ── */
.lista-pagos {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 520px;
  overflow-y: auto;
}

.pago-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border-radius: 14px;
  background: #f5f9fc;
  flex-wrap: wrap;
}

.pago-info {
  flex: 1;
  min-width: 160px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.pago-nombre {
  margin: 0;
  font-weight: 700;
  color: #0a1f38;
  font-size: 0.9rem;
}

.pago-info small {
  color: #6d829c;
  font-size: 0.78rem;
}

.pago-monto {
  text-align: right;
  min-width: 100px;
}

.pago-monto-cifra {
  display: block;
  font-weight: 800;
  color: #0a1f38;
  font-size: 1.08rem;
}

.pago-monto small {
  color: #9fb4c9;
  font-size: 0.72rem;
}

.btn-pagar {
  border: none;
  border-radius: 11px;
  padding: 10px 15px;
  background: var(--app-shell-header-color, #072346);
  color: #f5f9fc;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  transition: filter 0.15s ease;
}

.btn-editar-conexion {
  border: 1px solid rgba(18, 58, 102, 0.2);
  border-radius: 10px;
  padding: 9px 12px;
  background: #f5f9fc;
  color: #123a66;
  font-weight: 800;
  font-size: 0.76rem;
  cursor: pointer;
}

.btn-editar-conexion:hover {
  background: #e7f0f8;
}

.conexion-edicion-lista {
  display: flex;
  flex-direction: column;
  gap: 9px;
  max-height: 360px;
  overflow-y: auto;
  margin: 14px 0;
}

.conexion-edicion-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 12px;
  border: 1px solid rgba(10, 31, 56, 0.1);
  border-radius: 11px;
  background: #f8fbfd;
}

.conexion-edicion-item > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.conexion-edicion-item small {
  color: #6f8399;
}

.conexion-edicion-item label {
  width: 112px;
  flex-shrink: 0;
}

.conexion-edicion-item label span {
  display: block;
  margin-bottom: 4px;
  color: #526b82;
  font-size: 0.72rem;
  font-weight: 800;
}

.btn-pagar:hover:not(:disabled) {
  filter: brightness(1.08);
}

.btn-pagar:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* ── Toggles de entrada / salida ── */
.toggle-fila {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-radius: 12px;
  background: #f5f9fc;
}

.toggle-texto {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.toggle-texto span {
  font-weight: 700;
  color: #0a1f38;
  font-size: 0.92rem;
}

.toggle-texto small {
  color: #6d829c;
  font-size: 0.78rem;
}

.asistencia-unica {
  border: 1px solid rgba(18, 58, 102, 0.08);
  background: linear-gradient(180deg, #f7fbff 0%, #eef5fb 100%);
}

.switch {
  position: relative;
  width: 50px;
  height: 28px;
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
  background: #d6e2ec;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.switch-riel::before {
  content: '';
  position: absolute;
  width: 22px;
  height: 22px;
  left: 3px;
  top: 3px;
  background: #ffffff;
  border-radius: 50%;
  transition: transform 0.2s ease;
  box-shadow: 0 1px 3px rgba(10, 31, 56, 0.25);
}

.switch input:checked + .switch-riel {
  background: #123a66;
}

.switch input:checked + .switch-riel::before {
  transform: translateX(22px);
}

.switch input:disabled + .switch-riel {
  opacity: 0.45;
  cursor: not-allowed;
}

/* ── Resumen de jornada / pago ── */
.jornada-resumen {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  text-align: center;
  padding-top: 4px;
}

.jornada-resumen.tres {
  grid-template-columns: 1fr 1fr 1fr;
}

.jornada-cifra {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
  font-size: 1.15rem;
}

.jornada-cifra.destacada {
  color: #123a66;
}

.jornada-resumen small {
  color: #6d829c;
  font-size: 0.76rem;
}

.ultimo-pago-texto {
  margin: 4px 0 0;
  font-size: 0.82rem;
  color: #6d829c;
}

/* ── Próximo turno (personal, oculto pero conservado) ── */
.proximo-turno {
  background: #f5f9fc;
  border-radius: 12px;
  padding: 14px;
  text-align: center;
}

.proximo-turno-fecha {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
  text-transform: capitalize;
}

.proximo-turno-horas {
  margin: 4px 0 0;
  color: #123a66;
  font-weight: 700;
  font-size: 1.1rem;
}

.proximo-turno-nota {
  margin: 6px 0 0;
  color: #6d829c;
  font-size: 0.82rem;
}

/* ── Vista semanal personal ── */
.calendario-semana-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(120px, 1fr));
  gap: 12px;
}

.dia-semana-card {
  position: relative;
  padding: 14px;
  border-radius: 16px;
  background: #f5f9fc;
  border: 2px solid transparent;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.dia-semana-card.hoy {
  border-color: #16a34a;
  background: linear-gradient(180deg, #f3fbf6 0%, #eafaf0 100%);
  box-shadow: 0 8px 20px rgba(22, 163, 74, 0.14);
}

.dia-semana-titulo,
.dia-semana-fecha {
  margin: 0;
  text-transform: capitalize;
}

.dia-semana-titulo {
  font-size: 0.82rem;
  font-weight: 800;
  color: #0a1f38;
}

.dia-semana-fecha {
  font-size: 0.74rem;
  color: #6d829c;
}

.dia-semana-turno {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #123a66;
  font-size: 0.82rem;
}

.dia-semana-turno.libre {
  color: #6d829c;
}

.dia-semana-turno strong {
  font-size: 0.88rem;
}

.usuario-semana-scroll {
  overflow-x: auto;
  padding-bottom: 6px;
}

.usuario-semana-calendario {
  min-width: 760px;
}

.usuario-semana-cabecera,
.usuario-semana-cuerpo {
  display: grid;
  grid-template-columns: 58px repeat(7, minmax(0, 1fr));
}

.usuario-semana-eje-cabecera {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 8px;
  color: #64748b;
  font-size: 0.68rem;
  font-weight: 700;
}

.usuario-semana-dia-cabecera {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin: 4px 3px 6px;
  padding: 9px 5px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 2px 5px rgba(15, 23, 42, 0.08);
  color: #475569;
  text-align: center;
}

.usuario-semana-dia-cabecera > strong {
  color: #334155;
  font-size: 0.75rem;
  text-transform: uppercase;
}

.usuario-semana-dia-cabecera.hoy {
  border-color: #16a34a;
  background: #f0fdf4;
  box-shadow: 0 0 0 1px rgba(22, 163, 74, 0.16), 0 3px 8px rgba(22, 101, 52, 0.12);
}

.usuario-semana-dia-cabecera.futuro {
  border-color: #bbf7d0;
  background: #f7fef9;
}

.usuario-semana-turno-programado {
  display: grid;
  width: 100%;
  gap: 3px;
  margin-top: 2px;
  padding: 5px 5px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #e2e8f0;
  color: #334155;
}

.usuario-semana-turno-hora {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  white-space: nowrap;
}

.usuario-semana-turno-hora small {
  color: #475569;
  font-size: 0.53rem;
  font-weight: 700;
}

.usuario-semana-turno-hora strong {
  color: #0f172a;
  font-size: 0.62rem;
  font-variant-numeric: tabular-nums;
}

.usuario-semana-turno-almuerzo {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  white-space: nowrap;
}

.usuario-semana-turno-almuerzo small {
  color: #475569;
  font-size: 0.53rem;
  font-weight: 700;
}

.usuario-semana-turno-almuerzo strong {
  color: #6d28d9;
  font-size: 0.6rem;
  font-variant-numeric: tabular-nums;
}

.usuario-semana-turno-programado.sin-horario {
  display: block;
  padding: 6px 3px;
  border-style: dashed;
  background: #f8fafc;
  color: #64748b;
  font-size: 0.62rem;
  font-weight: 700;
}

.usuario-semana-dia-cabecera.futuro .usuario-semana-turno-programado:not(.sin-horario) {
  border-color: #86efac;
  background: #dcfce7;
  color: #166534;
}

.usuario-semana-dia-cabecera > span {
  font-size: 0.68rem;
  color: #64748b;
}

.usuario-semana-dia-cabecera.hoy > strong,
.usuario-semana-dia-cabecera.hoy > span {
  color: #15803d;
}

.usuario-semana-cuerpo {
  position: relative;
}

.usuario-semana-eje {
  position: relative;
  height: 100%;
  color: #64748b;
  font-size: 0.66rem;
  font-variant-numeric: tabular-nums;
}

.usuario-semana-eje span {
  position: absolute;
  right: 8px;
  transform: translateY(-50%);
  white-space: nowrap;
}

.usuario-semana-columna {
  position: relative;
  min-width: 0;
  border-left: 1px solid #e2e8f0;
  background: #fff;
}

.usuario-semana-columna.hoy {
  background: #f8fff9;
}

.usuario-semana-linea {
  position: absolute;
  right: 0;
  left: 0;
  border-top: 1px solid #edf1f5;
  pointer-events: none;
}

.usuario-semana-turno {
  position: absolute;
  right: 4px;
  left: 4px;
  min-height: 38px;
  overflow: visible;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 8px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);
}

.usuario-semana-progreso {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
}

.calendario-admin-persona-modal .usuario-semana-progreso {
  cursor: crosshair;
}

.usuario-semana-segmento {
  display: block;
  flex: 0 0 auto;
  width: 100%;
  transition: height 0.35s ease;
}

.usuario-semana-segmento.retraso {
  background: #dc2626;
}

.usuario-semana-segmento.pasado {
  background: repeating-linear-gradient(135deg, #aeb8c6 0 4px, #d2d9e2 4px 8px);
}

.usuario-semana-segmento.restante {
  background: #86efac;
}

.usuario-semana-agregar-evento {
  position: absolute;
  z-index: 1;
  right: 0;
  left: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: crosshair;
  appearance: none;
}

.usuario-semana-almuerzo {
  position: absolute;
  z-index: 4;
  right: 0;
  left: 0;
  overflow: visible;
  background: #8b5cf6;
  color: #fff;
  pointer-events: none;
}

.usuario-semana-almuerzo-button {
  padding: 0;
  border: 0;
  color: inherit;
  cursor: pointer;
  appearance: none;
  pointer-events: auto;
}

.usuario-semana-almuerzo-button:hover {
  filter: brightness(0.9);
}

.usuario-semana-almuerzo span {
  position: absolute;
  top: 0;
  left: 50%;
  width: max-content;
  max-width: calc(100% + 24px);
  padding: 2px 4px;
  transform: translate(-50%, calc(-100% - 2px));
  border-radius: 4px;
  background: #7c3aed;
  color: #fff;
  font-size: 0.58rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
}

.usuario-semana-agregar-evento:hover {
  background: rgba(22, 163, 74, 0.12);
}

.usuario-semana-agregar-evento:focus-visible {
  z-index: 3;
  outline: 2px solid #0f172a;
  outline-offset: -2px;
}

.usuario-semana-progreso.sin-control-asistencia .usuario-semana-segmento {
  background: #a16207;
}

.usuario-semana-incidencia {
  position: absolute;
  z-index: 2;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  padding: 0;
  border: 0;
  border-radius: 0;
  color: #fff;
  font-size: 0.54rem;
  font-weight: 900;
  line-height: 1;
  white-space: nowrap;
  cursor: crosshair;
  appearance: none;
  transition: filter 0.15s ease;
}

.usuario-semana-incidencia span {
  position: absolute;
  top: 0;
  left: 50%;
  width: max-content;
  max-width: calc(100% + 20px);
  padding: 1px 3px;
  transform: translate(-50%, calc(-100% - 2px));
  border-radius: 3px;
  background: inherit;
  color: #fff;
  font-size: inherit;
  font-weight: inherit;
  line-height: 1;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
}

.usuario-semana-incidencia:hover {
  filter: brightness(0.82);
}

.usuario-semana-incidencia:focus-visible {
  z-index: 3;
  outline: 2px solid #0f172a;
  outline-offset: -2px;
}

.usuario-semana-incidencia.tarde,
.usuario-semana-incidencia.salida-temprana,
.usuario-semana-incidencia.falto {
  background: #dc2626;
}

.usuario-semana-incidencia.pausado {
  background: #f97316;
}

.usuario-semana-ahora {
  position: absolute;
  z-index: 10;
  right: 0;
  left: 0;
  border-top: 2px solid #ef4444;
  pointer-events: none;
}

.usuario-semana-ahora::before {
  position: absolute;
  top: -5px;
  left: -4px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  content: '';
}

.usuario-semana-leyenda {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 10px 0 0 58px;
  color: #64748b;
  font-size: 0.7rem;
}

.usuario-semana-leyenda span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.usuario-semana-leyenda i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.usuario-semana-leyenda i.restante {
  background: #22c55e;
}

.usuario-semana-leyenda i.pasado {
  background: #a7b0be;
}

.usuario-semana-leyenda i.retraso {
  background: #ef4444;
}

.usuario-semana-leyenda i.pausado {
  background: #f97316;
}

.usuario-semana-leyenda i.almuerzo {
  background: #8b5cf6;
}

.usuario-semana-leyenda i.administracion {
  background: #a16207;
}

.usuario-semana-ayuda {
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 1px solid #94a3b8;
  border-radius: 50%;
  background: #fff;
  color: #334155;
  font-size: 0.8rem;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
}

.usuario-semana-ayuda:hover {
  border-color: #2563eb;
  color: #1d4ed8;
}

.calendario-ayuda-contenido {
  width: min(520px, calc(100vw - 24px));
}

.calendario-ayuda-icono {
  font-weight: 900;
}

.calendario-ayuda-lista {
  display: grid;
  gap: 12px;
}

.calendario-ayuda-item,
.calendario-incidencia-detalle {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: #334155;
}

.calendario-ayuda-item > i,
.calendario-incidencia-detalle > i {
  display: block;
  flex: 0 0 12px;
  width: 12px;
  height: 12px;
  margin-top: 4px;
  border-radius: 4px;
}

.calendario-ayuda-item > i.restante {
  background: #86efac;
}

.calendario-ayuda-item > i.pasado {
  background: #a7b0be;
}

.calendario-ayuda-item > i.retraso,
.calendario-incidencia-detalle.tarde > i,
.calendario-incidencia-detalle.salida-temprana > i,
.calendario-incidencia-detalle.falto > i {
  background: #dc2626;
}

.calendario-ayuda-item > i.pausado,
.calendario-incidencia-detalle.pausado > i {
  background: #f97316;
}

.calendario-ayuda-item > i.hora-actual {
  height: 3px;
  margin-top: 9px;
  border-radius: 0;
  background: #ef4444;
}

.calendario-ayuda-item > i.administracion {
  background: #a16207;
}

.calendario-ayuda-item strong {
  font-size: 0.84rem;
}

.calendario-ayuda-item p,
.calendario-incidencia-detalle p {
  display: block;
  margin: 3px 0 0;
  color: #64748b;
  font-size: 0.78rem;
  line-height: 1.45;
}

.calendario-incidencia-detalle {
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
}

.calendario-incidencia-detalle > div {
  min-width: 0;
}

.usuario-turno-progreso {
  display: grid;
  gap: 5px;
  width: 100%;
  margin-top: 3px;
}

.usuario-turno-progreso-estado {
  color: #15803d;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2;
}

.usuario-turno-progreso-estado.tarde {
  color: #b91c1c;
}

.usuario-turno-progreso-barra {
  display: flex;
  width: 100%;
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: #e2e8f0;
}

.usuario-turno-progreso-segmento {
  display: block;
  flex: 0 0 auto;
  height: 100%;
  transition: width 0.35s ease;
}

.usuario-turno-progreso-segmento.retraso {
  background: #ef4444;
}

.usuario-turno-progreso-segmento.pasado {
  background: #a7b0be;
}

.usuario-turno-progreso-segmento.restante {
  background: #22c55e;
}

/* ── Chip "Hoy" reutilizable ── */
.chip-hoy {
  align-self: flex-start;
  font-size: 0.66rem;
  font-weight: 800;
  color: #15803d;
  background: rgba(22, 163, 74, 0.14);
  padding: 3px 9px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* ── Modales generales ── */
.modal-horario {
  --width: min(920px, calc(100vw - 24px));
  --height: fit-content;
  --min-height: 0;
  --max-height: 92vh;
  --border-radius: 24px;
  --backdrop-opacity: 0.5;
}

.modal-horario-individual {
  --width: min(520px, calc(100vw - 24px));
  --height: fit-content;
  --max-height: 92vh;
  --background: #ffffff;
  --ion-background-color: #ffffff;
  --ion-text-color: #0a1f38;
  color-scheme: light;
}

.modal-horario-individual::part(content) {
  background: #ffffff !important;
  color: #0a1f38;
}

.modal-editor-evento {
  --width: min(560px, calc(100vw - 24px));
  --border-radius: 24px;
  --backdrop-opacity: 0.52;
}

.modal-editor-evento::part(content) {
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 24px;
  box-shadow: 0 24px 70px rgba(10, 31, 56, 0.24);
}

.horario-individual-contenido {
  width: min(520px, calc(100vw - 24px));
  max-height: 92vh;
  overflow: auto;
  box-sizing: border-box;
  background: #ffffff !important;
  color: #0a1f38 !important;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.calendario-admin-persona-modal {
  --width: min(1120px, calc(100vw - 24px));
}

.calendario-admin-persona-contenido {
  width: min(1120px, calc(100vw - 24px));
  max-height: 92vh;
}

.calendario-admin-persona-selector {
  display: grid;
  grid-template-columns: minmax(90px, 160px) minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  color: #334155;
  font-size: 0.84rem;
  font-weight: 700;
}

.calendario-admin-persona-selector .input-select {
  width: 100%;
}

.calendario-admin-persona-vacio {
  padding: 18px 12px;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  color: #64748b;
  text-align: center;
}

.calendario-admin-persona-scroll {
  max-height: 68vh;
}

.horario-individual-contenido .input-select {
  background: #f5f9fc !important;
  color: #0a1f38 !important;
  color-scheme: light;
}

.evento-editor-contenido {
  width: min(560px, calc(100vw - 24px));
  padding: 24px;
  gap: 18px;
  background: linear-gradient(155deg, #ffffff 0%, #fbfdff 58%, #f3f7fb 100%) !important;
}

.evento-editor-header {
  padding: 16px;
  margin: -4px -4px 0;
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 16%, #ffffff);
  border-radius: 18px;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 10%, #ffffff),
    #ffffff 74%
  );
}

.evento-editor-header .modal-header-icon {
  color: #ffffff;
  background: var(--app-shell-header-color, #072346);
  border-color: transparent;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--app-shell-header-color, #072346) 24%, transparent);
}

.evento-editor-contenido > .horario-individual-ayuda {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid #e1e9f0;
  border-left: 3px solid var(--app-shell-header-color, #072346);
  border-radius: 12px;
  background: color-mix(in srgb, var(--app-shell-header-color, #072346) 5%, #ffffff);
  color: #50657a;
  line-height: 1.5;
}

.evento-editor-contenido .evento-edicion-campos > label {
  gap: 7px;
  color: #334155;
  font-size: 0.8rem;
  font-weight: 750;
}

.evento-editor-contenido .input-select {
  min-height: 44px;
  border-color: #dbe5ed;
  border-radius: 12px;
  background: #ffffff !important;
}

.evento-editor-contenido .input-select:focus {
  border-color: var(--app-shell-header-color, #072346);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--app-shell-header-color, #072346) 15%, transparent);
}

.horario-modal-contenido {
  max-width: 920px;
  width: min(920px, calc(100vw - 24px));
  max-height: 92vh;
  height: fit-content;
  overflow: auto;
  background: linear-gradient(180deg, #ffffff 0%, #f4f8fc 100%);
  padding: 28px 30px;
  display: flex;
  flex-direction: column;
  color: #0a1f38;
  gap: 18px;
}

.horario-modal-header {
  position: sticky;
  top: 0;
  z-index: 12;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px;
  margin: -4px -4px 2px;
  border-radius: 16px;
  border: 1px solid rgba(18, 58, 102, 0.11);
  background: linear-gradient(135deg, #eef5ff 0%, #f8fbff 55%, #f4f8fc 100%);
}

.modal-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.modal-header-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #123a66;
  background: #ffffff;
  border: 1px solid rgba(18, 58, 102, 0.16);
  box-shadow: 0 6px 14px rgba(18, 58, 102, 0.1);
  flex-shrink: 0;
}

.modal-header-icon ion-icon {
  font-size: 18px;
}

.modal-titulo {
  margin: 0;
  font-weight: 800;
  font-size: 1.02rem;
  color: #0a1f38;
}

.modal-subtitulo {
  margin: 2px 0 0;
  font-size: 0.78rem;
  color: #4a627e;
}

.modal-cerrar {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 10px;
  background: rgba(10, 31, 56, 0.08);
  color: #123a66;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.modal-cerrar ion-icon {
  font-size: 18px;
}

.modal-cerrar:hover {
  background: rgba(18, 58, 102, 0.18);
  transform: translateY(-1px);
}

.modal-cerrar:focus-visible {
  outline: 2px solid rgba(18, 58, 102, 0.55);
  outline-offset: 2px;
}

.dias-modal-lista {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  max-height: 62vh;
  overflow: auto;
  padding: 4px 2px;
}

.dia-modal-card {
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 18px;
  padding: 16px;
  background: #ffffff;
  box-shadow: 0 6px 16px rgba(10, 31, 56, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dia-modal-card:hover {
  border-color: rgba(18, 58, 102, 0.18);
}

.dia-modal-card.libre {
  background: linear-gradient(180deg, #f0f9ff 0%, #e0f2fe 100%);
  border-color: rgba(14, 165, 233, 0.3);
}

.dia-modal-card.pasado {
  background: #f1f4f7;
  border-color: rgba(10, 31, 56, 0.06);
  opacity: 0.75;
}

.dia-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.dia-modal-header-texto {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dia-modal-titulo {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
  font-size: 0.95rem;
  text-transform: capitalize;
}

.dia-modal-header small {
  color: #6d829c;
  font-size: 0.76rem;
}

.dia-modal-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 4px 9px;
  border-radius: 999px;
  white-space: nowrap;
}

.dia-modal-chip.pasado {
  background: rgba(148, 163, 184, 0.22);
  color: #64748b;
}

.dia-modal-chip ion-icon {
  font-size: 12px;
}

.dia-modal-libre {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
  color: #4a627e;
  font-weight: 700;
}

.dia-modal-libre input[type='checkbox'],
.plantilla-rapida-libre input[type='checkbox'] {
  accent-color: #0ea5e9;
}

.dia-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.dia-modal-grid label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #4a627e;
  font-size: 0.75rem;
  font-weight: 700;
}

.dia-modal-resumen {
  border-top: 1px dashed rgba(10, 31, 56, 0.1);
  padding-top: 10px;
  font-size: 0.82rem;
  font-weight: 800;
  color: #123a66;
  text-align: center;
}

.dia-modal-bloqueado-texto {
  font-size: 0.78rem;
  color: #94a3b8;
  text-align: center;
  padding: 10px 0 2px;
}

.modal-horario::part(content) {
  height: fit-content;
  min-height: 0;
  max-height: 92vh;
  display: flex;
}

.modal-horario .modal-contenido {
  width: 100%;
}

.reportes-modal-contenido {
  width: min(1280px, calc(100vw - 24px));
  height: min(880px, 90vh);
  overflow: hidden;
  background: linear-gradient(180deg, #ffffff 0%, #f7fafc 100%);
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-reportes {
  --width: min(1280px, calc(100vw - 24px));
  --height: min(880px, 90vh);
  --min-height: 0;
  --border-radius: 22px;
  --backdrop-opacity: 0.42;
}

.modal-reportes::part(content) {
  height: min(880px, 90vh);
  min-height: 0;
  display: flex;
}

.modal-reportes .modal-contenido {
  width: 100%;
}

.modal-ciclos-pagados {
  --width: min(900px, calc(100vw - 24px));
  --height: auto;
  --min-height: 0;
  --max-height: 90vh;
  --border-radius: 22px;
  --backdrop-opacity: 0.42;
}

.modal-ciclos-pagados::part(content) {
  height: auto;
  min-height: 0;
  max-height: 90vh;
  display: flex;
}

.ciclos-pagados-contenido {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-height: 88vh;
  padding: 22px;
  overflow: hidden;
  background: linear-gradient(180deg, #ffffff 0%, #f7fafc 100%);
}

.ciclos-pagados-resumen {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) minmax(220px, 1.4fr);
  gap: 12px;
}

.ciclos-pagados-resumen label,
.ciclos-pagados-resumen article {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 58px;
  padding: 10px 14px;
  border: 1px solid rgba(18, 58, 102, 0.1);
  border-radius: 12px;
  background: #f5f9fc;
  color: #45627e;
  font-size: 0.82rem;
  font-weight: 750;
}

.ciclos-pagados-resumen label {
  flex-wrap: wrap;
}

.ciclos-pagados-resumen input {
  min-height: 36px;
  max-width: 180px;
  padding: 5px 8px;
  border: 1px solid #d9e3ec;
  border-radius: 9px;
  background: #ffffff;
  color: #173b5f;
  font: inherit;
}

.ciclos-pagados-resumen article strong {
  color: #15803d;
  font-size: 1.15rem;
  white-space: nowrap;
}

.ciclos-pagados-tabla-contenedor {
  width: 100%;
  max-height: 65vh;
}

.ciclos-pagados-tabla th:first-child {
  width: auto;
}

.ciclos-pagados-tabla th,
.ciclos-pagados-tabla td {
  vertical-align: middle;
}

.ciclos-pagados-tabla {
  min-width: 620px;
}

.ciclo-pago-monto {
  color: #15803d;
  font-weight: 800;
  white-space: nowrap;
}

.reportes-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  gap: 12px;
}

.reporte-fecha-boton {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid #d9e3ec;
  border-radius: 10px;
  background: #ffffff;
  color: #315f8d;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.reporte-fecha-control {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
}

.reporte-fecha-control .reporte-fecha-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.reporte-fecha-boton ion-icon,
.reporte-fecha-boton span {
  pointer-events: none;
}

.reporte-fecha-boton ion-icon {
  font-size: 1rem;
}

.reporte-fecha-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  overflow: hidden;
  border: 0;
  opacity: 0;
  pointer-events: none;
  white-space: nowrap;
  pointer-events: none;
}

.reporte-panel {
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 16px;
  background: #ffffff;
  padding: 14px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  gap: 10px;
}

.reporte-panel-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.reporte-panel-header strong {
  color: #0a1f38;
}

.eventos-filtro-nombre {
  display: flex;
  align-items: center;
  gap: 7px;
  width: min(100%, 250px);
  min-height: 34px;
  margin-top: 8px;
  padding: 0 9px;
  border: 1px solid #d9e3ec;
  border-radius: 9px;
  background: #ffffff;
  color: #71859a;
}

.eventos-filtro-nombre ion-icon {
  flex: 0 0 auto;
  font-size: 0.9rem;
}

.eventos-filtro-nombre input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: #173b5f;
  font: inherit;
  font-size: 0.72rem;
}

.eventos-filtro-nombre button {
  display: grid;
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: #edf3f9;
  color: #315f8d;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
}

.eventos-filtros-tipo {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.eventos-filtros-tipo button {
  min-height: 28px;
  padding: 4px 9px;
  border: 1px solid transparent;
  border-radius: 999px;
  font: inherit;
  font-size: 0.67rem;
  font-weight: 800;
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.eventos-filtros-tipo button:hover {
  opacity: 1;
}

.eventos-filtros-tipo button.activo {
  opacity: 1;
  box-shadow: 0 0 0 2px #ffffff, 0 0 0 3px currentColor;
}

.reporte-evento-agregar,
.reporte-evento-editar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 8px 13px;
  border: 1px solid transparent;
  border-radius: 11px;
  font: inherit;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}

.reporte-evento-agregar {
  margin-top: 12px;
  background: linear-gradient(135deg, #123a66, #1d5688);
  color: #ffffff;
  box-shadow: 0 5px 13px rgba(18, 58, 102, 0.2);
}

.reporte-evento-agregar ion-icon {
  font-size: 17px;
}

.reporte-evento-editar {
  min-height: 34px;
  padding: 6px 10px;
  border-color: #d7e3ed;
  background: #f5f9fc;
  color: #18476f;
  font-size: 0.73rem;
  white-space: nowrap;
}

.reporte-evento-editar ion-icon {
  font-size: 15px;
}

.reporte-evento-agregar:hover,
.reporte-evento-editar:hover {
  transform: translateY(-1px);
}

.reporte-evento-agregar:hover {
  box-shadow: 0 7px 16px rgba(18, 58, 102, 0.25);
}

.reporte-evento-editar:hover {
  border-color: #a9bfd2;
  background: #eaf2f8;
}

.reporte-evento-agregar:focus-visible,
.reporte-evento-editar:focus-visible {
  outline: 3px solid rgba(59, 130, 196, 0.32);
  outline-offset: 2px;
}

.evento-edicion-campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: end;
  gap: 12px;
}

.evento-edicion-campos > label {
  display: grid;
  gap: 6px;
  color: #334155;
  font-size: 0.82rem;
  font-weight: 750;
}

.evento-turno-programado {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 20%, #ffffff);
  border-radius: 14px;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--app-shell-header-color, #072346) 8%, #ffffff),
    #ffffff
  );
  color: var(--app-shell-header-color, #072346);
}

.evento-turno-programado > ion-icon {
  flex: 0 0 auto;
  box-sizing: content-box;
  padding: 9px;
  border-radius: 11px;
  background: #ffffff;
  color: var(--app-shell-header-color, #072346);
  font-size: 18px;
  box-shadow: 0 2px 6px rgba(18, 58, 102, 0.1);
}

.evento-turno-programado > div {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.evento-turno-programado span {
  color: #61778c;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.045em;
  text-transform: uppercase;
}

.evento-turno-programado strong {
  color: var(--app-shell-header-color, #072346);
  font-size: 0.98rem;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}

.evento-edicion-resumen {
  grid-column: 1 / -1;
  margin: 0;
}

.evento-editor-error {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid #fecaca;
  border-radius: 14px;
  background: linear-gradient(135deg, #fff5f5, #fffafa);
  color: #a92828;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.evento-editor-error ion-icon {
  flex: 0 0 auto;
  margin-top: 1px;
  font-size: 18px;
}

.evento-editor-acciones {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 0.9fr) minmax(0, 1.2fr);
  gap: 9px;
  margin-top: 2px;
}

.evento-editor-acciones:not(.modo-edicion) {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
}

.evento-editor-acciones ion-button {
  min-width: 0;
  min-height: 44px;
  margin: 0;
  --border-radius: 12px;
  --padding-start: 12px;
  --padding-end: 12px;
  font-size: 0.78rem;
  font-weight: 800;
}

.evento-editor-cancelar {
  --background: #ffffff;
  --background-hover: #f1f5f9;
  --color: #475569;
  --border-color: #d7e0e8;
  --border-width: 1px;
  --border-style: solid;
}

.evento-editor-eliminar {
  --background: #fff5f5;
  --background-hover: #fee2e2;
  --color: #b42318;
  --border-color: #fecaca;
  --border-width: 1px;
  --border-style: solid;
}

.evento-editor-guardar {
  --background: var(--app-shell-header-color, #072346);
  --background-hover: color-mix(in srgb, var(--app-shell-header-color, #072346) 82%, black);
  --color: #ffffff;
  --box-shadow: 0 6px 16px color-mix(in srgb, var(--app-shell-header-color, #072346) 24%, transparent);
}

.evento-editor-acciones ion-button::part(native) {
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.evento-editor-acciones ion-button:hover:not([disabled])::part(native) {
  transform: translateY(-1px);
}

.evento-editor-acciones ion-button:focus-visible::part(native) {
  box-shadow: 0 0 0 3px rgba(59, 130, 196, 0.28);
}

.evento-editor-acciones ion-button[disabled] {
  opacity: 0.65;
}

.filtro-evento-tarde {
  background: #fee2e2;
  color: #b91c1c;
}

.filtro-evento-reanudacion {
  background: #dcfce7;
  color: #15803d;
}

.filtro-evento-salida {
  background: #edf3f9;
  color: #315f8d;
}

.filtro-evento-pausa {
  background: #fef3c7;
  color: #a16207;
}

.filtro-evento-almuerzo {
  background: #ede9fe;
  color: #6d28d9;
}

.reporte-tabla-contenedor {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid rgba(10, 31, 56, 0.08);
  border-radius: 12px;
  background: #ffffff;
}

.reporte-tabla {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0 8px;
  text-align: left;
}

.reporte-tabla th,
.reporte-tabla td {
  padding: 9px 10px;
  vertical-align: top;
  border-bottom: 1px solid #e8eef4;
}

.reporte-tabla thead th {
  position: sticky;
  z-index: 1;
  top: 0;
  background: #f3f7fb;
  color: #60768d;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.055em;
  text-transform: uppercase;
}

.reporte-tabla th:first-child {
  width: 36%;
}

.reporte-tabla tbody th {
  color: #173b5f;
  font-size: 0.76rem;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.reporte-tabla tbody tr:last-child > * {
  border-bottom: 0;
}

.reporte-tabla tbody tr:nth-child(even) {
  background: #fbfcfe;
}

.reporte-tabla tbody tr.fila-evento-tarde {
  color: #ffffff;
}

.reporte-tabla tbody tr.fila-evento-tarde > * {
  border: 0;
  background: #dc2626;
  color: #ffffff;
}

.reporte-tabla tbody tr.fila-evento-tarde > :first-child {
  border-radius: 10px 0 0 10px;
}

.reporte-tabla tbody tr.fila-evento-tarde > :last-child {
  border-radius: 0 10px 10px 0;
}

.reporte-tabla tbody tr.fila-evento-tarde .reporte-evento-tipo {
  background: #991b1b;
  color: #ffffff;
}

.reporte-tabla tbody tr.fila-evento-tarde .reporte-tabla-mensaje,
.reporte-tabla tbody tr.fila-evento-tarde .reporte-tabla-horas,
.reporte-tabla tbody tr.fila-evento-tarde .reporte-empleado {
  color: #ffffff;
}

.reporte-tabla tbody tr.fila-evento-pausa {
  background: rgba(249, 115, 22, 0.22);
}

.reporte-tabla tbody tr.fila-evento-almuerzo {
  background: #f5f3ff;
}

.reporte-tabla tbody tr.fila-evento-reanudacion {
  background: rgba(22, 163, 74, 0.2);
}

.reporte-tabla tbody tr.fila-evento-salida {
  background: rgba(148, 163, 184, 0.24);
}

.reporte-empleado {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.reporte-empleado .empleado-avatar {
  flex: 0 0 auto;
}

.reporte-tabla-detalle {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  color: #526b83;
  font-size: 0.72rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.reporte-tabla-metricas {
  color: #173b5f;
  font-weight: 750;
}

.reporte-tabla .badge-minutos {
  padding: 3px 7px;
  font-size: 0.65rem;
}

.reporte-tabla .badge-minutos.calm {
  background: rgba(18, 58, 102, 0.08);
}

.reporte-tabla-horas {
  color: #60768d;
  white-space: nowrap;
}

.reporte-tabla-tramos {
  flex: 0 0 100%;
  color: #78899b;
  font-size: 0.67rem;
}

.reporte-tabla-tramos > span + span::before {
  content: ' · ';
  color: #a4b1be;
}

.reporte-evento-tipo {
  flex: 0 0 auto;
  padding: 3px 7px;
  border-radius: 999px;
  background: #edf3f9;
  color: #315f8d;
  font-size: 0.65rem;
  font-weight: 800;
}

.reporte-evento-tipo.tardanza {
  background: #fee2e2;
  color: #b91c1c;
}

.reporte-evento-tipo.pausa {
  background: #fef3c7;
  color: #a16207;
}

.reporte-evento-tipo.almuerzo {
  background: #ede9fe;
  color: #6d28d9;
}

.reporte-evento-tipo.reanudacion {
  background: #dcfce7;
  color: #15803d;
}

.reporte-tabla-mensaje {
  flex: 1 1 100%;
  color: #173b5f;
}

@media (max-width: 520px) {
  .reporte-panel {
    padding: 10px;
  }

  .evento-edicion-campos {
    grid-template-columns: minmax(0, 1fr);
  }

  .evento-editor-acciones.modo-edicion {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .evento-editor-acciones.modo-edicion .evento-editor-eliminar {
    grid-column: 1 / -1;
  }

  .reporte-tabla th,
  .reporte-tabla td {
    padding: 8px 7px;
  }

  .reporte-tabla th:first-child {
    width: 34%;
  }

  .reporte-tabla tbody th {
    font-size: 0.72rem;
  }

  .reporte-tabla-detalle {
    font-size: 0.68rem;
  }
}

/* ── Calendario admin (encabezado con botón en esquina) ── */
.calendario-admin-card {
  background: linear-gradient(180deg, #ffffff 0%, #f8fbfe 100%);
}

.calendario-admin-header {
  align-items: flex-start;
}

.calendario-admin-acciones {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.calendario-controles {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 11px;
  background: #eef4f8;
}

.calendario-controles button {
  border: none;
  border-radius: 8px;
  padding: 8px 12px;
  background: transparent;
  color: #6d829c;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.calendario-controles button.active {
  background: var(--app-shell-header-color, #072346);
  color: #ffffff;
}

.btn-programar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: none;
  border-radius: 12px;
  padding: 10px 16px;
  background: var(--app-shell-header-color, #072346);
  color: #f5f9fc;
  font-weight: 800;
  font-size: 0.84rem;
  cursor: pointer;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--app-shell-header-color, #072346) 28%, transparent);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  white-space: nowrap;
}

.btn-ver-horario {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 8px 16px;
  border: 1px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 80%, #ffffff);
  border-radius: 10px;
  background: var(--app-shell-header-color, #072346);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 5px 14px color-mix(in srgb, var(--app-shell-header-color, #072346) 24%, transparent);
  transition: filter 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.btn-ver-horario ion-icon {
  font-size: 1rem;
}

.btn-ver-horario:hover {
  filter: brightness(0.9);
  transform: translateY(-1px);
  box-shadow: 0 8px 18px color-mix(in srgb, var(--app-shell-header-color, #072346) 32%, transparent);
}

.btn-ver-horario:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--app-shell-header-color, #072346) 32%, transparent);
  outline-offset: 3px;
}

.btn-programar:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px color-mix(in srgb, var(--app-shell-header-color, #072346) 36%, transparent);
}

.btn-descargar-horario-pdf {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 8px 13px;
  border: 1px solid rgba(22, 139, 131, 0.28);
  border-radius: 10px;
  background: #e8f6f3;
  color: #126b65;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}

.btn-descargar-horario-pdf:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(22, 139, 131, 0.5);
  background: #d9efeb;
}

.btn-descargar-horario-pdf:disabled {
  opacity: 0.55;
  cursor: progress;
}

/* ── Vista mensual ── */
.calendario-mensual {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.calendario-mes-navegacion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #0a1f38;
  text-transform: capitalize;
}

.calendario-semana-navegacion {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
}

.calendario-semana-centro {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.semana-anterior {
  justify-self: start;
}

.semana-siguiente {
  justify-self: end;
}

.calendario-mes-navegacion strong {
  color: #123a66;
  font-size: 1.08rem;
  text-align: center;
}

.calendario-flecha {
  border: 1px solid rgba(18, 58, 102, 0.14);
  border-radius: 10px;
  padding: 8px 12px;
  background: #ffffff;
  color: #123a66;
  font-size: 0.76rem;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease;
}

.calendario-flecha:hover:not(:disabled) {
  background: rgba(18, 58, 102, 0.08);
}

.calendario-flecha:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.calendario-mes-cabecera,
.calendario-mes-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 7px;
}

.calendario-mes-grid {
  grid-auto-rows: minmax(100px, auto);
}

.calendario-mes-cabecera {
  color: #6d829c;
  font-size: 0.72rem;
  font-weight: 800;
  text-align: center;
  text-transform: uppercase;
}

.calendario-mes-dia {
  min-height: 100px;
  padding: 9px;
  border: 2px solid rgba(10, 31, 56, 0.06);
  border-radius: 12px;
  background: #f8fbfd;
  color: #0a1f38;
  overflow: hidden;
  min-width: 0;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.calendario-mes-dia.hoy {
  border-color: #16a34a;
  background: linear-gradient(180deg, #f3fbf6 0%, #eafaf0 100%);
  box-shadow: 0 6px 16px rgba(22, 163, 74, 0.14);
}

.calendario-mes-dia.vacio {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.calendario-mes-dia-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.calendario-mes-dia-cabecera > strong {
  font-size: 0.78rem;
}

.calendario-mes-no-definido {
  color: #94a3b8;
  font-size: 0.72rem;
}

.calendario-mes-turno {
  display: grid;
  gap: 2px;
  margin-top: 4px;
  padding: 6px;
  border-radius: 8px;
  background: rgba(18, 58, 102, 0.1);
  color: #123a66;
  font-size: 0.68rem;
  font-weight: 800;
}

.calendario-mes-turno small {
  font-size: 0.65rem;
  font-weight: 600;
}

.calendario-mes-turno.libre {
  background: rgba(217, 119, 6, 0.12);
  color: #a16207;
}

/* ── Calendario admin (vista semana) ── */
.calendario-admin-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(140px, 1fr));
  gap: 12px;
  min-width: 0;
}

.calendario-admin-dia {
  position: relative;
  border: 2px solid rgba(10, 31, 56, 0.06);
  border-radius: 16px;
  padding: 14px;
  background: #f5f9fc;
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.calendario-admin-dia.hoy {
  border-color: #16a34a;
  background: linear-gradient(180deg, #f3fbf6 0%, #eafaf0 100%);
  box-shadow: 0 8px 22px rgba(22, 163, 74, 0.16);
}

.calendario-admin-dia-cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.btn-agregar-dia {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #1976d2;
  color: #ffffff;
  font-size: 1.15rem;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(25, 118, 210, 0.24);
  transition: background 0.15s ease, transform 0.15s ease;
}

.btn-agregar-dia:hover {
  background: #125eaa;
  transform: translateY(-1px);
}

.btn-agregar-dia.mini {
  width: 23px;
  height: 23px;
  font-size: 0.9rem;
}

.calendario-admin-nombre,
.calendario-admin-fecha {
  margin: 0;
  text-transform: capitalize;
}

.calendario-admin-nombre {
  font-weight: 800;
  color: #0a1f38;
  font-size: 0.82rem;
}

.calendario-admin-fecha {
  font-size: 0.74rem;
  color: #6d829c;
}

.calendario-admin-vacio {
  color: #94a3b8;
  font-size: 0.8rem;
  min-height: 42px;
  display: grid;
  place-items: center;
}

.calendario-admin-turnos {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.calendario-admin-turno {
  border-radius: 12px;
  padding: 10px;
  background: #ffffff;
  border: 1px solid rgba(10, 31, 56, 0.08);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.calendario-admin-turno strong {
  font-size: 0.8rem;
  color: #0a1f38;
}

.calendario-admin-turno small {
  font-size: 0.74rem;
  color: #123a66;
}

.calendario-admin-turno.libre {
  background: rgba(148, 163, 184, 0.09);
}

.calendario-admin-turno.horasExtra {
  border-color: rgba(217, 119, 6, 0.18);
}

.calendario-admin-turno-header,
.calendario-mes-turno-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.btn-editar-turno {
  border: none;
  background: rgba(18, 58, 102, 0.1);
  color: #123a66;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s ease;
}

.btn-editar-turno:hover:not(:disabled) {
  background: rgba(18, 58, 102, 0.2);
}

.btn-editar-turno ion-icon {
  font-size: 13px;
}

.btn-editar-turno.mini {
  width: 18px;
  height: 18px;
}

.btn-editar-turno.mini ion-icon {
  font-size: 11px;
}

.btn-editar-turno:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* ── Plantilla rápida ── */
.plantilla-rapida {
  border: 1px dashed rgba(18, 58, 102, 0.22);
  border-radius: 16px;
  padding: 16px;
  background: linear-gradient(180deg, #f7fbff 0%, #eef5fb 100%);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.plantilla-rapida-titulo {
  margin: 0;
  font-weight: 800;
  color: #0a1f38;
  font-size: 0.92rem;
}

.plantilla-rapida-subtitulo {
  margin: 2px 0 0;
  font-size: 0.78rem;
  color: #4a627e;
}

.plantilla-rapida-libre {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 700;
  color: #4a627e;
}

.plantilla-rapida-dias {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.plantilla-rapida-dias-label {
  font-size: 0.76rem;
  font-weight: 800;
  color: #6d829c;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.plantilla-rapida-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip-dia {
  border: 1px solid rgba(18, 58, 102, 0.18);
  background: #ffffff;
  color: #123a66;
  font-weight: 800;
  font-size: 0.78rem;
  padding: 7px 12px;
  border-radius: 999px;
  cursor: pointer;
  text-transform: capitalize;
  transition: background 0.15s ease, color 0.15s ease;
}

.chip-dia.activo {
  background: #123a66;
  color: #ffffff;
  border-color: #123a66;
}

.chip-dia:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.plantilla-rapida-atajos {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-atajo {
  border: none;
  background: rgba(18, 58, 102, 0.08);
  color: #123a66;
  font-weight: 700;
  font-size: 0.74rem;
  padding: 6px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.btn-atajo:hover {
  background: rgba(18, 58, 102, 0.16);
}

.btn-aplicar-plantilla {
  --background: #123a66;
  --color: #f5f9fc;
  --border-radius: 12px;
  font-weight: 800;
}

/* ── Modal editar turno ── */
.modal-editar-turno {
  --width: min(460px, calc(100vw - 24px));
  --height: fit-content;
  --min-height: 0;
  --max-height: 92vh;
  --border-radius: 22px;
  --backdrop-opacity: 0.5;
}

.modal-editar-turno::part(content) {
  height: fit-content;
  min-height: 0;
  max-height: 92vh;
  display: flex;
}

.modal-editar-turno .modal-contenido {
  width: 100%;
}

.editar-turno-modal-contenido {
  max-width: 460px;
  width: min(460px, calc(100vw - 24px));
  background: linear-gradient(180deg, #ffffff 0%, #f4f8fc 100%);
  padding: 22px;
  display: flex;
  flex-direction: column;
  color: #0a1f38;
  gap: 16px;
}

.editar-turno-libre {
  align-self: flex-start;
}

.editar-turno-botones {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.editar-turno-botones-derecha {
  display: flex;
  gap: 8px;
}

.btn-eliminar-turno {
  --background: rgba(220, 38, 38, 0.1);
  --color: #b91c1c;
  --border-radius: 12px;
  font-weight: 800;
}

/* ══════════════════════ RESPONSIVE: TABLETS ══════════════════════ */
@media (max-width: 1024px) {
  .home-grid-row {
    grid-template-columns: 1fr;
  }

  .calendario-admin-grid {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }

  .calendario-semana-grid {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }

  .calendario-admin-dia,
  .dia-semana-card {
    padding: 10px 8px;
    border-radius: 12px;
  }

  .calendario-admin-turno {
    padding: 7px;
  }

  .calendario-admin-turno strong,
  .dia-semana-turno strong {
    font-size: 0.72rem;
  }

  .calendario-admin-turno small,
  .dia-semana-turno {
    font-size: 0.68rem;
  }

  .dias-modal-lista {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .horario-modal-contenido {
    padding: 20px;
  }

  .horario-modal-header {
    padding: 12px;
  }

  .jornada-resumen.tres {
    grid-template-columns: 1fr;
  }

  .reportes-resumen,
  .reportes-modal-resumen,
  .reportes-modal-grid {
    grid-template-columns: 1fr;
  }

  .reportes-modal-contenido {
    width: calc(100vw - 16px);
    height: calc(100vh - 16px);
    padding: 14px;
    overflow: auto;
  }

  .modal-reportes {
    --width: calc(100vw - 16px);
    --height: calc(100vh - 16px);
  }

  .modal-reportes::part(content) {
    height: calc(100vh - 16px);
  }

  .reportes-modal-grid {
    grid-template-rows: repeat(2, minmax(240px, 1fr));
  }

  .ciclos-pagados-contenido {
    padding: 14px;
  }

  .ciclos-pagados-resumen {
    grid-template-columns: 1fr;
  }

  .ciclos-pagados-tabla-contenedor {
    overflow: auto;
  }

  .calendario-mes-dia {
    min-height: 84px;
  }

  .calendario-admin-header {
    flex-direction: column;
    align-items: stretch;
  }

  .calendario-admin-acciones {
    justify-content: space-between;
  }
}

/* ══════════════════════ RESPONSIVE: TELÉFONOS ══════════════════════ */
@media (max-width: 768px) {
  .horarios-page {
    gap: 16px;
  }

  .config-card,
  .accesos-card,
  .tareas-card {
    padding: 16px;
    border-radius: 16px;
  }

  .card-title {
    font-size: 0.95rem;
  }

  .calendario-admin-acciones {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }

  .calendario-controles {
    justify-content: center;
  }

  .btn-programar {
    width: 100%;
  }

  .empleado-estado-admin {
    margin-left: 0;
    width: 100%;
    justify-content: space-between;
  }

  .empleado-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
  }

  .empleado-info {
    min-width: 0;
  }

  .empleado-estado-admin {
    grid-column: 1 / -1;
  }

  .pago-item {
    flex-direction: column;
    align-items: stretch;
  }

  .pago-monto {
    text-align: left;
  }

  .btn-pagar {
    width: 100%;
  }
}

@media (max-width: 560px) {
  .evento-editor-contenido {
    width: calc(100vw - 16px);
    padding: 16px;
    gap: 14px;
  }

  .evento-editor-header {
    padding: 12px;
  }

  .horario-modal-contenido {
    width: calc(100vw - 14px);
    padding: 14px;
    gap: 14px;
  }

  .horario-modal-header {
    align-items: flex-start;
  }

  .modal-header-left {
    align-items: flex-start;
  }

  .modal-subtitulo {
    font-size: 0.74rem;
  }

  .dias-modal-lista {
    grid-template-columns: 1fr;
  }

  .calendario-mes-cabecera,
  .calendario-mes-grid {
    gap: 4px;
  }

  .calendario-mes-navegacion {
    gap: 6px;
  }

  .calendario-flecha {
    padding: 8px 9px;
    font-size: 0.68rem;
  }

  .calendario-mes-navegacion strong {
    font-size: 0.92rem;
  }

  .calendario-mes-grid {
    grid-auto-rows: minmax(72px, auto);
  }

  .calendario-mes-dia {
    min-height: 68px;
    padding: 6px;
    border-width: 1px;
    border-radius: 9px;
  }

  .calendario-mes-dia > strong {
    margin-bottom: 3px;
    font-size: 0.7rem;
  }

  .calendario-mes-no-definido {
    display: none;
  }

  .calendario-mes-turno span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .reportes-resumen,
  .reportes-modal-resumen {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .reporte-resumen-card {
    padding: 10px 8px;
    border-radius: 12px;
    min-width: 0;
  }

  .reporte-resumen-card strong {
    font-size: 1rem;
    line-height: 1;
  }

  .reporte-resumen-card span {
    font-size: 0.62rem;
    line-height: 1.15;
  }

  .calendario-admin-grid,
  .calendario-semana-grid {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 2px 2px 8px;
    margin: 0 -2px;
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;
  }

  .calendario-admin-grid::-webkit-scrollbar,
  .calendario-semana-grid::-webkit-scrollbar {
    display: none;
  }

  .calendario-admin-dia,
  .dia-semana-card {
    flex: 0 0 128px;
    padding: 8px 6px;
    border-width: 1px;
    border-radius: 10px;
    gap: 5px;
    scroll-snap-align: center;
  }

  .calendario-admin-nombre,
  .dia-semana-titulo {
    font-size: 0.62rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .calendario-admin-fecha,
  .dia-semana-fecha {
    font-size: 0.6rem;
  }

  .calendario-admin-turnos {
    gap: 4px;
  }

  .calendario-admin-turno {
    padding: 5px 4px;
    border-radius: 7px;
  }

  .calendario-admin-turno strong,
  .dia-semana-turno strong {
    font-size: 0.6rem;
    line-height: 1.15;
  }

  .calendario-admin-turno small,
  .dia-semana-turno,
  .calendario-admin-vacio {
    font-size: 0.56rem;
    line-height: 1.15;
  }

  .calendario-admin-turno-header .btn-editar-turno {
    display: inline-grid;
    width: 20px;
    height: 20px;
    border-radius: 6px;
  }

  .chip-hoy {
    font-size: 0.52rem;
    padding: 2px 5px;
  }

  .calendario-mes-turno {
    font-size: 0.6rem;
    padding: 4px;
  }

  .calendario-mes-turno small {
    font-size: 0.55rem;
  }

  .plantilla-rapida-atajos {
    width: 100%;
  }

  .plantilla-rapida-atajos .btn-atajo {
    flex: 1;
    text-align: center;
  }

  .home-grid-row {
    gap: 14px;
  }

  .accesos-card,
  .tareas-card {
    padding: 14px;
  }

  .empleado-item {
    grid-template-columns: 1fr;
  }

  .empleado-pago,
  .empleado-estado-admin {
    width: 100%;
  }

  .empleado-pago {
    justify-content: flex-start;
  }

  .empleado-estado-admin {
    grid-column: auto;
    align-items: stretch;
  }

  .empleado-estado-admin .badge-jornada,
  .empleado-estado-admin .btn-estado-admin {
    flex: 1;
    text-align: center;
  }

  .editar-turno-botones {
    flex-direction: column;
    align-items: stretch;
  }

  .editar-turno-botones-derecha {
    justify-content: stretch;
  }

  .editar-turno-botones-derecha ion-button {
    flex: 1;
  }
}
</style>
