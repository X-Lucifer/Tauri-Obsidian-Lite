<script setup lang="ts">
import { ShieldCheck, X } from 'lucide-vue-next'
import { onMounted, shallowRef, useTemplateRef } from 'vue'
import obsidianLogo from '@/assets/obsidian-logo.svg'
import { getApplicationInfo, openExternalUrl } from '@/services/native'

const emit = defineEmits<{ close: [] }>()
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')
const version = shallowRef('…')
const profileUrl = 'https://github.com/X-Lucifer'

onMounted(async () => {
  closeButton.value?.focus()
  try {
    version.value = (await getApplicationInfo()).version || '—'
  } catch {
    version.value = '—'
  }
})
</script>

<template>
  <div class="about-backdrop" @click.self="emit('close')">
    <section class="about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <button ref="closeButton" class="close-button" aria-label="关闭" @click="emit('close')"><X :size="17" /></button>

      <img class="about-logo" :src="obsidianLogo" alt="" />
      <span class="eyebrow">Local Markdown workspace</span>
      <h2 id="about-title">Obsidian-Lite</h2>
      <p class="summary">一个轻量、离线, 专注于本地阅读、预览与写作的 Markdown 工具</p>

      <div class="version-row">
        <span>Version</span>
        <strong>{{ version }}</strong>
      </div>

      <div class="technology-list" aria-label="核心技术">
        <span>Tauri 2</span><span>Rust</span><span>Vue 3</span><span>CodeMirror 6</span><span>markdown-it</span>
      </div>
      <p class="summary profile-link"><a :href="profileUrl" @click.prevent="openExternalUrl(profileUrl)">{{ profileUrl }}</a></p>

      <p class="trademark-note">独立项目, 与 Obsidian 官方没有隶属关系</p>
      <footer><ShieldCheck :size="15" /><span>离线预览编辑, 无需网络支持</span></footer>
    </section>
  </div>
</template>

<style scoped>
.about-backdrop { position: fixed; z-index: 40; inset: 0; display: grid; place-items: center; padding: 1.5rem; background: #00000080; }
.about-dialog { position: relative; width: min(420px, 100%); overflow: hidden; padding: 2rem 2rem 1.25rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-floating); color: var(--text-primary); box-shadow: var(--shadow-lg); text-align: center; }
.close-button { position: absolute; top: .75rem; right: .75rem; width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-muted); }
.close-button:hover { background: var(--surface-hover); color: var(--text-primary); }
.about-logo { display: block; width: 68px; height: 68px; margin: .2rem auto 1rem; object-fit: contain; }
.eyebrow { display: block; color: var(--accent-strong); font-family: var(--font-mono); font-size: .57rem; letter-spacing: .14em; }
h2 { margin: .35rem 0 .45rem; font-size: 1.45rem; letter-spacing: -.03em; }
.summary { margin: 0 auto 1.35rem; max-width: 300px; color: var(--text-muted); font-size: .76rem; line-height: 1.65; }
.version-row { display: flex; align-items: center; justify-content: space-between; padding: .7rem .85rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: var(--surface-sunken); color: var(--text-muted); font-family: var(--font-mono); font-size: .65rem; }
.version-row strong { color: var(--text-secondary); font-weight: 600; }
.technology-list { display: flex; flex-wrap: wrap; justify-content: center; gap: .4rem; margin: .9rem 0 .65rem; }
.technology-list span { padding: .3rem .48rem; border: 1px solid var(--border-subtle); border-radius: 999px; color: var(--text-muted); font-family: var(--font-mono); font-size: .57rem; }
.profile-link { margin-bottom: 1.25rem; }
.trademark-note { margin: -.35rem 0 1rem; color: var(--text-faint); font-size: .58rem; line-height: 1.5; }
footer { display: flex; align-items: center; justify-content: center; gap: .4rem; margin: 0 -2rem -1.25rem; padding: .8rem 1rem; border-top: 1px solid var(--border-subtle); background: var(--surface-sunken); color: var(--text-faint); font-size: .63rem; }
footer svg { color: var(--accent-strong); }
@media (max-width: 520px) { .about-backdrop { padding: 1rem; } .about-dialog { padding-inline: 1.4rem; } footer { margin-inline: -1.4rem; } }
</style>
