<template>
  <div
    v-if="tematicaActiva"
    class="tematica-ambiente"
    :class="`tema-${tematicaActiva}`"
    aria-hidden="true"
  >
    <template v-if="tematicaActiva === 'halloween'">
      <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-a">{{ iconoTematica }}</span>
      <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-b">{{ iconoTematica }}</span>
      <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-c">{{ iconoTematica }}</span>
      <svg
        v-for="esquina in esquinas"
        :key="esquina"
        class="telarana-esquina"
        :class="`telarana-${esquina}`"
        viewBox="0 0 320 280"
        role="presentation"
        focusable="false"
      >
        <g class="telarana-sombra">
          <path d="M0 0 L320 0 M0 0 L311 44 M0 0 L283 92 M0 0 L245 139 M0 0 L198 184 M0 0 L144 226 M0 0 L82 260 M0 0 L0 280" />
          <path d="M36 0 C34 17 20 33 0 36 M72 0 C68 33 42 61 0 72 M108 0 C102 49 62 91 0 108 M144 0 C136 64 79 120 0 144 M180 0 C170 80 96 148 0 180 M216 0 C204 96 113 176 0 216 M252 0 C238 112 130 204 0 252" />
          <path d="M52 0 C50 26 30 48 0 52 M92 0 C87 41 52 78 0 92 M132 0 C125 57 70 105 0 132 M172 0 C163 73 88 136 0 172 M212 0 C201 89 106 164 0 212" />
        </g>
        <g class="telarana-hilos">
          <path class="telarana-radios" d="M0 0 L320 0 M0 0 L311 44 M0 0 L283 92 M0 0 L245 139 M0 0 L198 184 M0 0 L144 226 M0 0 L82 260 M0 0 L0 280" />
          <path d="M36 0 C34 17 20 33 0 36 M72 0 C68 33 42 61 0 72 M108 0 C102 49 62 91 0 108 M144 0 C136 64 79 120 0 144 M180 0 C170 80 96 148 0 180 M216 0 C204 96 113 176 0 216 M252 0 C238 112 130 204 0 252" />
          <path class="telarana-fina" d="M52 0 C50 26 30 48 0 52 M92 0 C87 41 52 78 0 92 M132 0 C125 57 70 105 0 132 M172 0 C163 73 88 136 0 172 M212 0 C201 89 106 164 0 212" />
          <path class="telarana-fina" d="M25 0 C23 11 13 22 0 25 M126 0 C119 53 66 98 0 126 M196 0 C186 87 100 159 0 196 M276 0 C260 119 144 218 0 276" />
        </g>
        <g class="telarana-gotas">
          <circle cx="72" cy="0" r="1.5" />
          <circle cx="0" cy="108" r="1.5" />
          <circle cx="144" cy="0" r="1.25" />
          <circle cx="0" cy="180" r="1.25" />
          <circle cx="212" cy="0" r="1.5" />
        </g>
      </svg>
      <span
        v-for="murcielago in murcielagos"
        :key="murcielago.id"
        class="murcielago-vuelo"
        :style="{
          left: murcielago.inicioX,
          top: murcielago.altura,
          width: murcielago.tamano,
          animationDuration: murcielago.duracion,
          animationDelay: murcielago.retraso,
          '--murcielago-deriva-a': murcielago.derivaA,
          '--murcielago-deriva-b': murcielago.derivaB,
          '--murcielago-deriva-c': murcielago.derivaC,
          '--murcielago-deriva-d': murcielago.derivaD,
          '--murcielago-deriva-e': murcielago.derivaE,
          '--murcielago-opacidad': murcielago.opacidad,
        }"
      >
        <span
          class="murcielago-orbita"
          :class="{ orbita: murcielago.orbita }"
          :style="{ '--murcielago-radio': murcielago.radioOrbita, animationDuration: murcielago.duracionOrbita }"
        >
          <svg
            class="murcielago-silueta"
            :class="{ 'mirando-izquierda': murcielago.sentido === 'izquierda' }"
            viewBox="0 0 100 52"
            focusable="false"
          >
            <g class="murcielago-ala murcielago-ala-izquierda">
              <path d="M48 26 C42 22 38 9 30 6 C33 16 29 19 22 14 C26 25 20 28 14 23 C18 34 11 35 5 31 C12 43 26 45 46 37 Z" />
            </g>
            <g class="murcielago-ala murcielago-ala-derecha">
              <path d="M52 26 C58 22 62 9 70 6 C67 16 71 19 78 14 C74 25 80 28 86 23 C82 34 89 35 95 31 C88 43 74 45 54 37 Z" />
            </g>
            <path class="murcielago-cuerpo" d="M45 20 L42 10 L49 16 L50 13 L51 16 L58 10 L55 21 C59 26 58 34 53 40 L50 47 L47 40 C42 34 41 26 45 20 Z" />
          </svg>
        </span>
      </span>
    </template>
    <template v-else>
      <template v-if="tematicaActiva === 'farolitos'">
        <span
          v-for="posicion in posicionesSimbolo"
          :key="posicion"
          class="tematica-ambiente-simbolo farolito-ambiente-simbolo"
          :class="`tematica-ambiente-simbolo-${posicion}`"
        >
          <FarolitoIcono :id-prefix="`farolito-${posicion}`" />
        </span>
      </template>
      <template v-else>
        <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-a">{{ iconoTematica }}</span>
        <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-b">{{ iconoTematica }}</span>
        <span class="tematica-ambiente-simbolo tematica-ambiente-simbolo-c">{{ iconoTematica }}</span>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import FarolitoIcono from '@/components/FarolitoIcono.vue'
import { type ConfiguracionesTematicas, useTematicas } from '@/composables/useTematicas'

const { tematicaActiva } = useTematicas()
const esquinas = ['izquierda', 'derecha'] as const
const posicionesSimbolo = ['a', 'b', 'c'] as const
const aleatorio = (minimo: number, maximo: number) => minimo + Math.random() * (maximo - minimo)
const murcielagos = Array.from({ length: 5 }, (_, id) => {
  return {
    id,
    sentido: Math.random() < 0.5 ? 'izquierda' : 'derecha',
    inicioX: `${Math.round(aleatorio(4, 90))}vw`,
    altura: '-12vh',
    tamano: `${Math.round(aleatorio(26, 48))}px`,
    duracion: `${Math.round(aleatorio(18, 30))}s`,
    retraso: `${Math.round(aleatorio(0, 9))}s`,
    derivaA: `${Math.round(aleatorio(-18, 18))}vw`,
    derivaB: `${Math.round(aleatorio(-24, 24))}vw`,
    derivaC: `${Math.round(aleatorio(-20, 20))}vw`,
    derivaD: `${Math.round(aleatorio(-26, 26))}vw`,
    derivaE: `${Math.round(aleatorio(-18, 18))}vw`,
    orbita: Math.random() < 0.45,
    radioOrbita: `${Math.round(aleatorio(8, 20))}px`,
    duracionOrbita: `${Math.round(aleatorio(2, 5))}s`,
    opacidad: aleatorio(0.76, 0.96).toFixed(2),
  }
})
const iconosTematicas: Record<keyof ConfiguracionesTematicas, string> = {
  halloween: '🎃',
  navidad: '🎄',
  independencia: '🇸🇻',
  santa: '✝️',
  cruz: '🌺',
  madre: '💐',
  padre: '👔',
  agosto: '🎉',
  farolitos: '',
  chico: '🧸',
  difuntos: '🕯️',
}
const iconoTematica = computed(() => tematicaActiva.value ? iconosTematicas[tematicaActiva.value] : '')
</script>

<style scoped>
.tematica-ambiente {
  --tematica-acento: #3b8f90;
  position: fixed;
  z-index: 4;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.tematica-ambiente::before {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse at 100% 0, color-mix(in srgb, var(--tematica-acento) 14%, transparent), transparent 38%),
    radial-gradient(ellipse at 0 100%, color-mix(in srgb, var(--tematica-acento) 9%, transparent), transparent 34%);
  content: '';
}

.tematica-ambiente-simbolo {
  position: absolute;
  color: var(--tematica-acento);
  font-size: clamp(52px, 8vw, 112px);
  line-height: 1;
  opacity: .14;
  filter: drop-shadow(0 8px 18px color-mix(in srgb, var(--tematica-acento) 22%, transparent));
  animation: tematica-flotar 8s ease-in-out infinite alternate;
}

.tematica-ambiente-simbolo-a { top: 11%; right: 3%; transform: rotate(12deg); }
.tematica-ambiente-simbolo-b { bottom: 8%; left: 3%; font-size: clamp(42px, 6vw, 84px); animation-delay: -3s; }
.tematica-ambiente-simbolo-c { top: 48%; right: 1%; font-size: clamp(28px, 4vw, 56px); opacity: .09; animation-delay: -5s; }
.farolito-ambiente-simbolo { width: clamp(34px, 5vw, 64px); height: clamp(42px, 6vw, 77px); opacity: .4; }

.tema-halloween { --tematica-acento: #f27b38; }
.tema-navidad { --tematica-acento: #16835d; }
.tema-independencia { --tematica-acento: #4b8fc9; }
.tema-santa { --tematica-acento: #b38a4a; }
.tema-cruz { --tematica-acento: #d76589; }
.tema-madre { --tematica-acento: #de70a1; }
.tema-padre { --tematica-acento: #3974b8; }
.tema-agosto { --tematica-acento: #d89925; }
.tema-farolitos { --tematica-acento: #e88936; }
.tema-chico { --tematica-acento: #5d9ec9; }
.tema-difuntos { --tematica-acento: #8062a6; }

.telarana-esquina {
  position: fixed;
  z-index: 0;
  top: 0;
  width: clamp(170px, 23vw, 300px);
  height: auto;
  overflow: visible;
  opacity: .44;
}

.telarana-izquierda { left: 0; }
.telarana-derecha { right: 0; transform: scaleX(-1); }
.telarana-sombra { fill: none; stroke: rgba(4, 9, 17, .3); stroke-width: 1.5px; stroke-linecap: round; stroke-linejoin: round; }
.telarana-hilos { fill: none; stroke: rgba(231, 238, 246, .48); stroke-width: .7px; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 1px rgba(0, 0, 0, .28)); }
.telarana-hilos .telarana-radios { stroke: rgba(242, 246, 250, .56); stroke-width: .9px; }
.telarana-hilos .telarana-fina { stroke: rgba(207, 220, 232, .3); stroke-width: .45px; }
.telarana-gotas { fill: rgba(244, 247, 251, .48); filter: drop-shadow(0 0 1px rgba(226, 236, 248, .28)); }
.tema-halloween::before {
  background:
    radial-gradient(ellipse at 0 0, rgba(28, 17, 35, .04), transparent 40%),
    radial-gradient(ellipse at 100% 0, rgba(28, 17, 35, .04), transparent 40%);
}

.murcielago-vuelo {
  position: absolute;
  z-index: 3;
  display: block;
  aspect-ratio: 100 / 52;
  opacity: var(--murcielago-opacidad);
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, .48));
  animation-name: murcielago-descenso;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  animation-fill-mode: both;
  will-change: transform;
}

.murcielago-orbita { display: block; width: 100%; height: 100%; }
.murcielago-orbita.orbita { animation: murcielago-orbita 3s linear infinite; }
.murcielago-silueta { display: block; width: 100%; height: 100%; overflow: visible; fill: #17141b; }
.murcielago-silueta.mirando-izquierda { transform: scaleX(-1); }
.murcielago-cuerpo { fill: #0e0c12; }
.murcielago-ala { transform-box: fill-box; }
.murcielago-ala-izquierda { transform-origin: 100% 75%; animation: aleteo-izquierdo .34s ease-in-out infinite alternate; }
.murcielago-ala-derecha { transform-origin: 0 75%; animation: aleteo-derecho .34s ease-in-out infinite alternate; }

@keyframes murcielago-descenso {
  0% { top: -12vh; transform: translateX(0) rotate(-7deg); }
  18% { top: 16vh; transform: translateX(var(--murcielago-deriva-a)) rotate(12deg); }
  42% { top: 42vh; transform: translateX(var(--murcielago-deriva-b)) rotate(-9deg); }
  66% { top: 66vh; transform: translateX(var(--murcielago-deriva-c)) rotate(11deg); }
  84% { top: 88vh; transform: translateX(var(--murcielago-deriva-d)) rotate(-13deg); }
  100% { top: 112vh; transform: translateX(var(--murcielago-deriva-e)) rotate(5deg); }
}

@keyframes murcielago-orbita {
  from { transform: rotate(0) translateX(var(--murcielago-radio)) rotate(0); }
  to { transform: rotate(360deg) translateX(var(--murcielago-radio)) rotate(-360deg); }
}

@keyframes aleteo-izquierdo {
  from { transform: rotate(5deg); }
  to { transform: rotate(-24deg); }
}

@keyframes aleteo-derecho {
  from { transform: rotate(-5deg); }
  to { transform: rotate(24deg); }
}

@keyframes tematica-flotar {
  from { translate: 0 0; }
  to { translate: 0 -12px; }
}

@media (prefers-reduced-motion: reduce) {
  .tematica-ambiente-simbolo { animation: none; }
  .murcielago-vuelo { display: none; }
  .murcielago-orbita { animation: none; }
  .murcielago-ala { animation: none; }
}
</style>
