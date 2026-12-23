import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')

// A pasted link or browser navigation can replace only the fragment.
// Local edits use replaceState, which never fires hashchange.
window.addEventListener('hashchange', () => location.reload())
