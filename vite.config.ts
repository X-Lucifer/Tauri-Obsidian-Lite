import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
// @ts-ignore
import { fileURLToPath, URL } from 'node:url'

const editorRuntimePackages = [
  '@codemirror/state',
  '@codemirror/view',
]

const editorLanguagePackages = [
  '@codemirror/lang-markdown',
  '@codemirror/language',
  '@lezer/common',
  '@lezer/highlight',
  '@lezer/lr',
  '@lezer/markdown',
]

const editorToolPackages = [
  '@codemirror/autocomplete',
  '@codemirror/commands',
  '@codemirror/search',
  '@codemirror/theme-one-dark',
]

function manualChunks(id: string): string | undefined {
  const normalizedId = id.replaceAll('\\', '/')
  if (!normalizedId.includes('/node_modules/')) return undefined

  if (editorRuntimePackages.some((packageName) => normalizedId.includes(`/node_modules/${packageName}/`))) return 'editor-runtime'
  if (editorLanguagePackages.some((packageName) => normalizedId.includes(`/node_modules/${packageName}/`))) return 'editor-features'
  if (editorToolPackages.some((packageName) => normalizedId.includes(`/node_modules/${packageName}/`))) return 'editor-features'
  if (normalizedId.includes('/node_modules/highlight.js/') && !normalizedId.includes('/languages/')) return 'syntax-highlighting'
  if (['markdown-it', 'linkify-it', 'mdurl', 'entities', 'punycode.js'].some(
    (packageName) => normalizedId.includes(`/node_modules/${packageName}/`),
  )) {
    return 'markdown-renderer'
  }
  if (normalizedId.includes('/node_modules/dompurify/')) return 'html-sanitizer'
  if (normalizedId.includes('/node_modules/vue/') || normalizedId.includes('/node_modules/@vue/')) return 'vue-ui'
  if (normalizedId.includes('/node_modules/@tauri-apps/')) return 'tauri-api'
  return undefined
}

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  clearScreen: false,
  server: {
    port: 33224,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/target/**'],
    },
  },
  build: {
    rollupOptions: {
      output: { manualChunks },
    },
  },
})
