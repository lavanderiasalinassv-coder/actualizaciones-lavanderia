<template>
  <svg
    class="farolito-icono"
    viewBox="0 0 100 120"
    aria-hidden="true"
    focusable="false"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient :id="`${idPrefix}-papel`" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f76bd2" />
        <stop offset="0.52" stop-color="#d94ab8" />
        <stop offset="1" stop-color="#922a88" />
      </linearGradient>
      <linearGradient :id="`${idPrefix}-luz`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff47a" />
        <stop offset="0.7" stop-color="#ffad32" />
        <stop offset="1" stop-color="#f05a24" />
      </linearGradient>
      <radialGradient :id="`${idPrefix}-brillo`">
        <stop stop-color="#ffe76a" stop-opacity=".85" />
        <stop offset="1" stop-color="#ffb632" stop-opacity="0" />
      </radialGradient>
    </defs>
    <path d="M59 2v8" stroke="#51234d" stroke-width="2" stroke-linecap="round" />
    <path d="m18 27 16-18 55 8-8 20z" fill="#e754c5" stroke="#642458" stroke-width="2" stroke-linejoin="round" />
    <path d="m18 27 63 10-11 60-31-5z" :fill="`url(#${idPrefix}-papel)`" stroke="#642458" stroke-width="2" stroke-linejoin="round" />
    <path d="m18 27 31 5-10 60z" fill="#f57bda" fill-opacity=".72" />
    <path d="m49 32 32 5-11 60z" fill="#a82d99" fill-opacity=".38" />
    <path d="m39 92 31 5 5 7-39-5z" fill="#b63aa3" stroke="#642458" stroke-width="2" stroke-linejoin="round" />
    <ellipse cx="57" cy="58" rx="17" ry="25" :fill="`url(#${idPrefix}-brillo)`" />
    <path d="M53 69c-7-5-3-12 1-17 3-4 3-8 3-12 8 7 11 15 7 21 5 4 3 10-3 12-3 1-6 0-8-4Z" :fill="`url(#${idPrefix}-luz)`" stroke="#ef9a2c" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M57 64c-2-3-1-6 1-9 3 4 4 7 2 10" fill="#fff9bd" fill-opacity=".9" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ idPrefix: string }>()
</script>

<style scoped>
.farolito-icono {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
</style>
