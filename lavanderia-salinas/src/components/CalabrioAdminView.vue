<template>
  <ion-modal
    :is-open="isOpen"
    class="modal-horario-individual calendario-admin-persona-modal"
    @didDismiss="emit('close')"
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
        <button class="modal-cerrar" type="button" aria-label="Cerrar horario del personal" @click="emit('close')">
          <ion-icon :icon="closeOutline" />
        </button>
      </div>

      <label class="calendario-admin-persona-selector">
        <span>Filtro</span>
        <select
          :value="employeeId"
          class="input-select"
          @change="emit('update:employeeId', ($event.target as HTMLSelectElement).value)"
        >
          <option value="todos">Todos</option>
          <option v-for="employee in employees" :key="employee.id" :value="employee.id">
            {{ employee.nombre }}
          </option>
        </select>
      </label>

      <template v-if="employeeId">
        <div class="calendario-mes-navegacion calendario-semana-navegacion">
          <button class="calendario-flecha semana-anterior" type="button" aria-label="Semana anterior" @click="emit('previous-week')">Anterior</button>
          <div class="calendario-semana-centro">
            <strong>{{ weekRange }}</strong>
            <button class="calendario-flecha" type="button" :disabled="weekOffset === 0" @click="emit('today')">Hoy</button>
          </div>
          <button class="calendario-flecha semana-siguiente" type="button" aria-label="Semana siguiente" @click="emit('next-week')">Siguiente</button>
        </div>

        <div v-if="employeeId === 'todos'" class="usuario-semana-scroll calendario-admin-persona-scroll">
          <p v-if="!allDays.some((day) => day.empleados.length)" class="calendario-admin-persona-vacio">
            No hay horarios programados esta semana.
          </p>
          <div class="usuario-semana-calendario calabrio-todos-calendario">
            <div class="usuario-semana-cabecera">
              <div class="usuario-semana-eje-cabecera">Hora</div>
              <div
                v-for="day in allDays"
                :key="day.fecha"
                ref="dayHeaders"
                class="usuario-semana-dia-cabecera"
                :class="{ hoy: day.fecha === today, futuro: day.fecha > today }"
              >
                <strong>{{ formatWeekday(day.fecha) }}</strong>
                <span>{{ formatDate(day.fecha) }}</span>
                <div
                  v-if="day.empleados.length"
                  class="calabrio-todos-empleados-cabecera"
                  :style="{ gridTemplateColumns: `repeat(${day.empleados.length}, minmax(0, 1fr))` }"
                >
                  <div
                    v-for="employeeDay in day.empleados"
                    :key="employeeDay.empleadoId"
                    class="calabrio-todos-empleado-cabecera"
                    :title="`${employeeDay.empleadoNombre}: ${employeeDay.turno.horaInicio}–${employeeDay.turno.horaFin}`"
                  >
                    <strong>{{ employeeDay.empleadoNombre }}</strong>
                    <span>{{ employeeDay.turno.horaInicio }}–{{ employeeDay.turno.horaFin }}</span>
                  </div>
                </div>
                <div v-else class="usuario-semana-turno-programado sin-horario">Sin turno</div>
              </div>
            </div>
            <div
              class="usuario-semana-cuerpo"
              :style="{ height: `${allTimeRange.duracion * 56}px` }"
            >
              <div class="usuario-semana-eje">
                <span
                  v-for="hour in allTimeRange.marcas"
                  :key="hour"
                  :style="{ top: `${((hour - allTimeRange.inicio) / allTimeRange.duracion) * 100}%` }"
                >
                  {{ formatCalendarHour(hour) }}
                </span>
              </div>
              <div
                v-for="day in allDays"
                :key="day.fecha"
                class="usuario-semana-columna"
                :class="{ hoy: day.fecha === today, 'calabrio-todos-columna': true }"
              >
                <span
                  v-for="hour in allTimeRange.marcas"
                  :key="hour"
                  class="usuario-semana-linea"
                  :style="{ top: `${((hour - allTimeRange.inicio) / allTimeRange.duracion) * 100}%` }"
                ></span>
                <div
                  v-for="(employeeDay, index) in day.empleados"
                  :key="employeeDay.empleadoId"
                  class="calabrio-todos-carril"
                  :style="{
                    left: `${(index / day.empleados.length) * 100}%`,
                    width: `${100 / day.empleados.length}%`
                  }"
                >
                  <article
                    v-if="employeeDay.progreso && employeeDay.posicion"
                    class="usuario-semana-turno calabrio-todos-turno"
                    :style="{ top: `${employeeDay.posicion.top}%`, height: `${employeeDay.posicion.alto}%` }"
                    :title="`${employeeDay.empleadoNombre} · ${employeeDay.turno.horaInicio}–${employeeDay.turno.horaFin} · ${employeeDay.progreso.estado}`"
                  >
                    <div
                      class="usuario-semana-progreso"
                      :class="{ 'sin-control-asistencia': employeeDay.progreso.sinControlAsistencia }"
                      :aria-label="`${employeeDay.empleadoNombre}: ${employeeDay.progreso.estado}`"
                      @click="emit('add-lunch', $event, day.fecha, employeeDay.turno)"
                    >
                      <span class="usuario-semana-segmento retraso" :style="{ height: `${employeeDay.progreso.retraso}%` }" aria-hidden="true"></span>
                      <span class="usuario-semana-segmento pasado" :style="{ height: `${employeeDay.progreso.pasado}%` }" aria-hidden="true"></span>
                      <span
                        class="usuario-semana-segmento restante"
                        :style="{ height: `${employeeDay.progreso.restante}%` }"
                        aria-hidden="true"
                        @click.stop="emit('add-event-in-remainder', $event, day.fecha, employeeDay.turno)"
                      ></span>
                      <button
                        v-if="employeeDay.almuerzo"
                        type="button"
                        class="usuario-semana-almuerzo usuario-semana-almuerzo-button"
                        :style="{ top: `${employeeDay.almuerzo.top}%`, height: `${employeeDay.almuerzo.alto}%` }"
                        :title="`Almuerzo ${employeeDay.almuerzo.horaInicio}–${employeeDay.almuerzo.horaFin}`"
                        :aria-label="`Editar almuerzo de ${employeeDay.empleadoNombre}`"
                        @click.stop="emit('edit-lunch', employeeDay.empleadoId, day.fecha)"
                      >
                        <span>Almuerzo</span>
                      </button>
                      <button
                        v-for="segment in employeeDay.tramosConectados"
                        :key="segment.id"
                        type="button"
                        class="usuario-semana-agregar-evento"
                        :style="{ top: `${segment.top}%`, height: `${segment.alto}%` }"
                        :aria-label="`Agregar evento a la conexión de ${formatIncidentHour(segment.inicio)} a ${formatIncidentHour(segment.fin)} de ${employeeDay.empleadoNombre}`"
                        title="Agregar evento en este tramo conectado"
                        @click.stop="emit('add-event-to-connection', $event, day.fecha, segment, employeeDay.empleadoId)"
                      ></button>
                      <button
                        v-for="incident in employeeDay.progreso.incidencias"
                        :key="`${incident.tipo}-${incident.inicio}`"
                        type="button"
                        class="usuario-semana-incidencia"
                        :class="incident.tipo"
                        :style="{ top: `${incident.top}%`, height: `${incident.alto}%` }"
                        :aria-label="`Ver detalle de ${employeeDay.empleadoNombre}: ${incident.etiqueta}`"
                        :title="`${employeeDay.empleadoNombre}: ${incident.etiqueta}`"
                        @click.stop="emit('open-incident', incident, employeeDay.progreso.incidencias, employeeDay.empleadoId, day.fecha)"
                      >
                        <span>{{ incident.tipo === 'falto' ? 'Faltó · ' : '' }}{{ formatIncidentHour(incident.inicio) }}–{{ formatIncidentHour(incident.fin) }}</span>
                      </button>
                    </div>
                    <span v-if="employeeDay.pagado" class="usuario-semana-pagado">Pagado</span>
                    <span v-else-if="employeeDay.parcial" class="usuario-semana-parcial">Pago parcial</span>
                  </article>
                </div>
                <div
                  v-if="day.fecha === today && allCurrentTimePosition !== null"
                  class="usuario-semana-ahora"
                  :style="{ top: `${allCurrentTimePosition}%` }"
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
            <button class="usuario-semana-ayuda" type="button" aria-label="Ayuda sobre los colores del calendario" @click="emit('help')">?</button>
          </div>
        </div>

        <div v-else class="usuario-semana-scroll calendario-admin-persona-scroll">
          <div class="usuario-semana-calendario">
            <div class="usuario-semana-cabecera">
              <div class="usuario-semana-eje-cabecera">Hora</div>
              <div
                v-for="day in days"
                :key="day.fecha"
                ref="dayHeaders"
                class="usuario-semana-dia-cabecera"
                :class="{ hoy: day.fecha === today, futuro: day.fecha > today }"
              >
                <strong>{{ formatWeekday(day.fecha) }}</strong>
                <span>{{ formatDate(day.fecha) }}</span>
                <div v-if="day.turno && !day.turno.libre" class="usuario-semana-turno-programado">
                  <span class="usuario-semana-turno-hora">
                    <small>Hora inicio</small>
                    <strong>{{ day.turno.horaInicio }}</strong>
                  </span>
                  <span
                    v-if="day.turno.horaAlmuerzoInicio && day.turno.horaAlmuerzoFin"
                    class="usuario-semana-turno-almuerzo"
                  >
                    <small>Almuerzo</small>
                    <strong>{{ day.turno.horaAlmuerzoInicio }}–{{ day.turno.horaAlmuerzoFin }}</strong>
                  </span>
                  <span class="usuario-semana-turno-hora">
                    <small>Hora salida</small>
                    <strong>{{ day.turno.horaFin }}</strong>
                  </span>
                </div>
                <div v-else class="usuario-semana-turno-programado sin-horario">
                  {{ day.turno?.libre ? 'Libre' : 'Sin turno' }}
                </div>
              </div>
            </div>
            <div
              class="usuario-semana-cuerpo"
              :style="{ height: `${timeRange.duracion * 56}px` }"
            >
              <div class="usuario-semana-eje">
                <span
                  v-for="hour in timeRange.marcas"
                  :key="hour"
                  :style="{ top: `${((hour - timeRange.inicio) / timeRange.duracion) * 100}%` }"
                >
                  {{ formatCalendarHour(hour) }}
                </span>
              </div>
              <div
                v-for="day in days"
                :key="day.fecha"
                class="usuario-semana-columna"
                :class="{ hoy: day.fecha === today }"
              >
                <span
                  v-for="hour in timeRange.marcas"
                  :key="hour"
                  class="usuario-semana-linea"
                  :style="{ top: `${((hour - timeRange.inicio) / timeRange.duracion) * 100}%` }"
                ></span>
                <article
                  v-if="day.turno && !day.turno.libre && day.progreso && day.posicion"
                  class="usuario-semana-turno"
                  :style="{ top: `${day.posicion.top}%`, height: `${day.posicion.alto}%` }"
                  :title="`${day.turno.horaInicio} - ${day.turno.horaFin} · ${day.progreso.estado}`"
                >
                  <div
                    class="usuario-semana-progreso"
                    :class="{ 'sin-control-asistencia': day.progreso.sinControlAsistencia }"
                    :aria-label="day.progreso.estado"
                    @click="emit('add-lunch', $event, day.fecha, day.turno)"
                  >
                    <span class="usuario-semana-segmento retraso" :style="{ height: `${day.progreso.retraso}%` }" aria-hidden="true"></span>
                    <span class="usuario-semana-segmento pasado" :style="{ height: `${day.progreso.pasado}%` }" aria-hidden="true"></span>
                    <span
                      class="usuario-semana-segmento restante"
                      :style="{ height: `${day.progreso.restante}%` }"
                      aria-hidden="true"
                      @click.stop="emit('add-event-in-remainder', $event, day.fecha, day.turno)"
                    ></span>
                    <button
                      v-if="day.almuerzo"
                      type="button"
                      class="usuario-semana-almuerzo usuario-semana-almuerzo-button"
                      :style="{ top: `${day.almuerzo.top}%`, height: `${day.almuerzo.alto}%` }"
                      :title="`Almuerzo ${day.almuerzo.horaInicio}–${day.almuerzo.horaFin}`"
                      :aria-label="`Editar almuerzo de ${day.almuerzo.horaInicio} a ${day.almuerzo.horaFin}`"
                      @click.stop="emit('edit-lunch', employeeId, day.fecha)"
                    >
                      <span>Almuerzo · {{ day.almuerzo.horaInicio }}–{{ day.almuerzo.horaFin }}</span>
                    </button>
                    <button
                      v-for="segment in day.tramosConectados"
                      :key="segment.id"
                      type="button"
                      class="usuario-semana-agregar-evento"
                      :style="{ top: `${segment.top}%`, height: `${segment.alto}%` }"
                      :aria-label="`Agregar evento a la conexión de ${formatIncidentHour(segment.inicio)} a ${formatIncidentHour(segment.fin)}`"
                      title="Agregar evento en este tramo conectado"
                      @click.stop="emit('add-event-to-connection', $event, day.fecha, segment, employeeId)"
                    ></button>
                    <button
                      v-for="incident in day.progreso.incidencias"
                      :key="`${incident.tipo}-${incident.inicio}`"
                      type="button"
                      class="usuario-semana-incidencia"
                      :class="incident.tipo"
                      :style="{ top: `${incident.top}%`, height: `${incident.alto}%` }"
                      :aria-label="`Ver detalle: ${incident.etiqueta}`"
                      :title="incident.etiqueta"
                      @click.stop="emit('open-incident', incident, day.progreso.incidencias, employeeId, day.fecha)"
                    >
                      <span>
                        {{ incident.tipo === 'falto' ? 'Faltó · ' : '' }}{{ formatIncidentHour(incident.inicio) }}–{{ formatIncidentHour(incident.fin) }}
                      </span>
                    </button>
                  </div>
                  <span v-if="day.pagado" class="usuario-semana-pagado">Pagado</span>
                  <span v-else-if="day.parcial" class="usuario-semana-parcial">Pago parcial</span>
                </article>
                <div
                  v-if="day.fecha === today && currentTimePosition !== null"
                  class="usuario-semana-ahora"
                  :style="{ top: `${currentTimePosition}%` }"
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
            <button class="usuario-semana-ayuda" type="button" aria-label="Ayuda sobre los colores del calendario" @click="emit('help')">?</button>
          </div>
        </div>
      </template>
      <div v-else class="calendario-admin-persona-vacio">
        {{ employees.length ? 'Selecciona un filtro para ver los horarios.' : 'No hay empleados disponibles.' }}
      </div>
    </div>
  </ion-modal>

  <ion-modal
    :is-open="detail !== null"
    class="modal-horario-individual calendario-ayuda-modal"
    @didDismiss="emit('close-detail')"
  >
    <div class="horario-individual-contenido calendario-ayuda-contenido">
      <div class="modal-header horario-modal-header">
        <div class="modal-header-left">
          <div class="modal-header-icon calendario-ayuda-icono">?</div>
          <div>
            <p class="modal-titulo">{{ detail?.titulo }}</p>
            <p v-if="detail?.tipo === 'ayuda' && detail.subtitulo" class="modal-subtitulo">
              {{ detail.subtitulo }}
            </p>
          </div>
        </div>
        <button class="modal-cerrar" type="button" aria-label="Cerrar información" @click="emit('close-detail')">
          <ion-icon :icon="closeOutline" />
        </button>
      </div>

      <div v-if="detail?.tipo === 'ayuda'" class="calendario-ayuda-lista">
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
      <div v-else-if="detail" class="calendario-incidencia-detalle" :class="detail.tipo">
        <i></i>
        <div><p>{{ detail.subtitulo }}</p></div>
      </div>
      <div class="modal-botones">
        <ion-button class="btn-primario" @click="emit('close-detail')">Entendido</ion-button>
      </div>
    </div>
  </ion-modal>
</template>

<script setup lang="ts">
import { IonButton, IonIcon, IonModal } from '@ionic/vue'
import { nextTick, ref, watch } from 'vue'
import { calendarClearOutline, closeOutline } from 'ionicons/icons'
import type { TurnoProgramado } from '@/composables/Usehorarios'

type IncidenceType = 'tarde' | 'pausado' | 'salida-temprana' | 'falto'

interface Incidence {
  tipo: IncidenceType
  inicio: number
  fin: number
  top: number
  alto: number
  etiqueta: string
}

interface ConnectedSegment {
  id: string
  inicio: number
  fin: number
  top: number
  alto: number
}

interface CalendarDay {
  fecha: string
  turno: TurnoProgramado | null
  pagado: boolean
  parcial: boolean
  progreso: {
    estado: string
    sinControlAsistencia: boolean
    retraso: number
    pasado: number
    restante: number
    incidencias: Incidence[]
  } | null
  posicion: { top: number; alto: number } | null
  almuerzo: { top: number; alto: number; horaInicio: string; horaFin: string } | null
  tramosConectados: ConnectedSegment[]
}

interface ScheduledEmployeeDay {
  empleadoId: string
  empleadoNombre: string
  turno: TurnoProgramado
  pagado: boolean
  parcial: boolean
  progreso: CalendarDay['progreso']
  posicion: NonNullable<CalendarDay['posicion']>
  almuerzo: CalendarDay['almuerzo']
  tramosConectados: ConnectedSegment[]
}

interface AllCalendarDay {
  fecha: string
  empleados: ScheduledEmployeeDay[]
}

interface CalendarDetail {
  tipo: 'ayuda' | IncidenceType
  titulo: string
  subtitulo: string
}

const props = defineProps<{
  isOpen: boolean
  employeeId: string
  employees: Array<{ id: string; nombre: string }>
  days: CalendarDay[]
  allDays: AllCalendarDay[]
  today: string
  weekRange: string
  weekOffset: number
  timeRange: { inicio: number; duracion: number; marcas: number[] }
  allTimeRange: { inicio: number; duracion: number; marcas: number[] }
  currentTimePosition: number | null
  allCurrentTimePosition: number | null
  detail: CalendarDetail | null
  formatWeekday: (date: string) => string
  formatDate: (date: string) => string
  formatCalendarHour: (hour: number) => string
  formatIncidentHour: (timestamp: number) => string
}>()

const emit = defineEmits<{
  close: []
  'close-detail': []
  'update:employeeId': [employeeId: string]
  'previous-week': []
  today: []
  'next-week': []
  help: []
  'add-lunch': [event: MouseEvent, date: string, shift: TurnoProgramado]
  'add-event-in-remainder': [event: MouseEvent, date: string, shift: TurnoProgramado]
  'edit-lunch': [employeeId: string, date: string]
  'add-event-to-connection': [event: MouseEvent, date: string, segment: ConnectedSegment, employeeId: string]
  'open-incident': [incident: Incidence, incidents: Incidence[], employeeId: string, date: string]
}>()

const dayHeaders = ref<HTMLElement[]>([])

watch(
  () => [props.isOpen, props.employeeId, props.weekOffset],
  async () => {
    if (
      typeof window === 'undefined' ||
      window.innerWidth > 900 ||
      !props.isOpen ||
      props.weekOffset !== 0
    ) return
    await nextTick()
    const todayIndex = props.days.findIndex((day) => day.fecha === props.today)
    dayHeaders.value[todayIndex]?.scrollIntoView({
      behavior: 'auto',
      block: 'nearest',
      inline: 'center',
    })
  },
  { flush: 'post' }
)
</script>

<style scoped>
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

.calendario-admin-persona-selector .input-select,
.horario-individual-contenido .input-select {
  width: 100%;
  background: #f5f9fc !important;
  color: #0a1f38 !important;
  color-scheme: light;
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
  border: 1px solid rgba(18, 58, 102, 0.11);
  border-radius: 16px;
  background: linear-gradient(135deg, #eef5ff 0%, #f8fbff 55%, #f4f8fc 100%);
}

.modal-header-left {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.modal-header-icon {
  display: grid;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  place-items: center;
  border: 1px solid rgba(18, 58, 102, 0.16);
  border-radius: 12px;
  background: #ffffff;
  color: #123a66;
  box-shadow: 0 6px 14px rgba(18, 58, 102, 0.1);
}

.modal-header-icon ion-icon {
  font-size: 18px;
}

.modal-header-icon.calendario-ayuda-icono {
  font-weight: 900;
}

.modal-titulo {
  margin: 0;
  color: #0a1f38;
  font-size: 1.02rem;
  font-weight: 800;
}

.modal-subtitulo {
  margin: 2px 0 0;
  color: #4a627e;
  font-size: 0.78rem;
}

.modal-cerrar {
  display: grid;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: rgba(10, 31, 56, 0.08);
  color: #123a66;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.modal-cerrar ion-icon {
  font-size: 18px;
}

.modal-cerrar:hover {
  transform: translateY(-1px);
  background: rgba(18, 58, 102, 0.18);
}

.modal-cerrar:focus-visible {
  outline: 2px solid rgba(18, 58, 102, 0.55);
  outline-offset: 2px;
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

.calendario-semana-centro strong {
  color: #123a66;
  font-size: 1.08rem;
  text-align: center;
}

.semana-anterior {
  justify-self: start;
}

.semana-siguiente {
  justify-self: end;
}

.calendario-flecha {
  padding: 8px 12px;
  border: 1px solid rgba(18, 58, 102, 0.14);
  border-radius: 10px;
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
  background: #ffffff;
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

.usuario-semana-dia-cabecera > span {
  color: #64748b;
  font-size: 0.68rem;
}

.usuario-semana-dia-cabecera.hoy > strong,
.usuario-semana-dia-cabecera.hoy > span {
  color: #15803d;
}

.usuario-semana-turno-programado {
  display: grid;
  width: 100%;
  gap: 3px;
  margin-top: 2px;
  padding: 5px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #e2e8f0;
  color: #334155;
}

.usuario-semana-turno-hora,
.usuario-semana-turno-almuerzo {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  white-space: nowrap;
}

.usuario-semana-turno-hora small,
.usuario-semana-turno-almuerzo small {
  color: #475569;
  font-size: 0.53rem;
  font-weight: 700;
}

.usuario-semana-turno-hora strong {
  color: #0f172a;
  font-size: 0.62rem;
  font-variant-numeric: tabular-nums;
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
  background: #ffffff;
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

.calabrio-todos-empleados-cabecera {
  display: grid;
  width: 100%;
  gap: 2px;
  margin-top: 4px;
}

.calabrio-todos-empleado-cabecera {
  display: grid;
  min-width: 0;
  gap: 2px;
  overflow: hidden;
  padding: 3px 1px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #334155;
  font-size: 0.48rem;
  line-height: 1.15;
}

.calabrio-todos-empleado-cabecera strong,
.calabrio-todos-empleado-cabecera span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calabrio-todos-empleado-cabecera span {
  font-variant-numeric: tabular-nums;
}

.calabrio-todos-carril {
  position: absolute;
  top: 0;
  bottom: 0;
  border-right: 1px solid rgba(148, 163, 184, 0.22);
}

.calabrio-todos-turno {
  right: 2px;
  left: 2px;
  min-height: 20px;
  border-radius: 4px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}

.calabrio-todos-turno .usuario-semana-almuerzo span,
.calabrio-todos-turno .usuario-semana-incidencia span {
  font-size: 0.46rem;
}

.usuario-semana-pagado {
  position: absolute;
  z-index: 6;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #111827;
  font-size: 0.68rem;
  font-weight: 900;
  line-height: 1;
  text-shadow: 0 0 3px #ffffff, 0 0 5px #ffffff;
  pointer-events: none;
}

.usuario-semana-parcial {
  position: absolute;
  z-index: 4;
  top: 4px;
  right: 4px;
  padding: 2px 6px;
  border-radius: 999px;
  background: #fff3d6;
  color: #88520a;
  font-size: 0.62rem;
  font-weight: 800;
}

.usuario-semana-progreso {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  cursor: crosshair;
}

.usuario-semana-progreso.sin-control-asistencia .usuario-semana-segmento {
  background: #a16207;
}

.usuario-semana-segmento {
  display: block;
  width: 100%;
  flex: 0 0 auto;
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

.usuario-semana-agregar-evento:hover {
  background: rgba(22, 163, 74, 0.12);
}

.usuario-semana-agregar-evento:focus-visible,
.usuario-semana-incidencia:focus-visible {
  z-index: 3;
  outline: 2px solid #0f172a;
  outline-offset: -2px;
}

.usuario-semana-almuerzo {
  position: absolute;
  z-index: 4;
  right: 0;
  left: 0;
  overflow: visible;
  background: #8b5cf6;
  color: #ffffff;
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

.usuario-semana-almuerzo span,
.usuario-semana-incidencia span {
  position: absolute;
  top: 0;
  left: 50%;
  width: max-content;
  max-width: calc(100% + 24px);
  padding: 2px 4px;
  transform: translate(-50%, calc(-100% - 2px));
  border-radius: 4px;
  background: #7c3aed;
  color: #ffffff;
  font-size: 0.58rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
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
  color: #ffffff;
  font-size: 0.54rem;
  font-weight: 900;
  line-height: 1;
  white-space: nowrap;
  cursor: crosshair;
  appearance: none;
  transition: filter 0.15s ease;
}

.usuario-semana-incidencia span {
  max-width: calc(100% + 20px);
  padding: 1px 3px;
  background: inherit;
  font-size: inherit;
  font-weight: inherit;
  line-height: 1;
}

.usuario-semana-incidencia:hover {
  filter: brightness(0.82);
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

.usuario-semana-leyenda i.restante,
.calendario-ayuda-item > i.restante {
  background: #86efac;
}

.usuario-semana-leyenda i.pasado,
.calendario-ayuda-item > i.pasado {
  background: #a7b0be;
}

.usuario-semana-leyenda i.retraso,
.calendario-ayuda-item > i.retraso,
.calendario-incidencia-detalle.tarde > i,
.calendario-incidencia-detalle.salida-temprana > i,
.calendario-incidencia-detalle.falto > i {
  background: #dc2626;
}

.usuario-semana-leyenda i.pausado,
.calendario-ayuda-item > i.pausado,
.calendario-incidencia-detalle.pausado > i {
  background: #f97316;
}

.usuario-semana-leyenda i.almuerzo {
  background: #8b5cf6;
}

.usuario-semana-leyenda i.administracion,
.calendario-ayuda-item > i.administracion {
  background: #a16207;
}

.usuario-semana-ayuda {
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border: 1px solid #94a3b8;
  border-radius: 50%;
  background: #ffffff;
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
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  margin-top: 4px;
  border-radius: 4px;
}

.calendario-ayuda-item > i.hora-actual {
  height: 3px;
  margin-top: 9px;
  border-radius: 0;
  background: #ef4444;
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

@media (max-width: 600px) {
  .horario-individual-contenido {
    width: calc(100vw - 14px);
    padding: 14px;
    gap: 14px;
  }

  .modal-header-left {
    align-items: flex-start;
  }

  .modal-subtitulo {
    font-size: 0.74rem;
  }

  .calendario-mes-navegacion {
    gap: 6px;
  }

  .calendario-flecha {
    padding: 8px 9px;
    font-size: 0.68rem;
  }

  .calendario-semana-centro strong {
    font-size: 0.92rem;
  }
}
</style>
