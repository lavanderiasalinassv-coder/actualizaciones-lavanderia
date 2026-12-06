import { createApp } from 'vue'
import App from './App.vue'
import router from './router';

import { IonicVue } from '@ionic/vue';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

/* @import '@ionic/vue/css/palettes/dark.always.css'; */
/* @import '@ionic/vue/css/palettes/dark.class.css'; */
import '@ionic/vue/css/palettes/dark.system.css';

/* Theme variables */
import './theme/variables.css';

const app = createApp(App)
  .use(IonicVue)
  .use(router);

// Configuración para mejorar el manejo de focus y teclado en Ionic
app.config.globalProperties.$ionic = {
  ...app.config.globalProperties.$ionic,
  backButtonText: 'Atrás',
  mode: 'md',
}

const enfocarControlTocado = (event: PointerEvent) => {
  if (event.button !== 0) return

  const control = event.composedPath().find(
    (elemento): elemento is HTMLElement =>
      elemento instanceof HTMLElement &&
      (elemento.matches('input, textarea, select') || elemento.isContentEditable),
  )

  if (!control || control.matches(':disabled')) return
  if (control instanceof HTMLInputElement && ['button', 'submit', 'reset', 'file', 'hidden'].includes(control.type)) return
  if (document.activeElement !== control) control.focus({ preventScroll: true })
}

// Electron puede entregar el clic sin enfocar el control nativo después de recuperar el foco.
document.addEventListener('pointerdown', enfocarControlTocado, true)

router.isReady().then(() => {
  app.mount('#app');
});
