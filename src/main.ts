import { createApp } from 'vue'
import App from './App.vue'
import './assets/main.css'

document.addEventListener('contextmenu', (event) => event.preventDefault(), { capture: true })

createApp(App).mount('#app')
