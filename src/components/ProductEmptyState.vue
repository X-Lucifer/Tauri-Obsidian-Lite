<script setup lang="ts">
import { FileText, ShieldCheck } from 'lucide-vue-next'
import { onMounted, shallowRef } from 'vue'
import obsidianLogo from '@/assets/obsidian-logo.svg'
import { getApplicationInfo } from '@/services/native'

const version = shallowRef('…')

onMounted(async () => {
  try {
    version.value = (await getApplicationInfo()).version || '—'
  } catch {
    version.value = '—'
  }
})
</script>

<template>
  <section class="product-empty" aria-labelledby="product-empty-title">
    <img class="product-logo" :src="obsidianLogo" alt="" />
    <p class="product-type">LOCAL MARKDOWN WORKSPACE</p>
    <h1 id="product-empty-title">Obsidian-Lite</h1>
    <p class="product-summary">一个轻量、离线，专注于本地 Markdown 阅读、预览与写作的桌面工具。</p>

    <dl class="product-meta">
      <div>
        <dt>产品版本</dt>
        <dd>{{ version }}</dd>
      </div>
      <div>
        <dt>文档支持</dt>
        <dd><FileText :size="14" aria-hidden="true" />Markdown</dd>
      </div>
      <div>
        <dt>数据模式</dt>
        <dd><ShieldCheck :size="14" aria-hidden="true" />本地离线</dd>
      </div>
    </dl>

    <p class="product-hint">可从上方工具栏新建文档、打开文件或打开文件夹。</p>
  </section>
</template>

<style scoped>
.product-empty { width: min(520px, calc(100% - 3rem)); margin: auto; padding: 2rem 0; color: var(--text-primary); text-align: center; }
.product-logo { display: block; width: 76px; height: 76px; margin: 0 auto 1rem; object-fit: contain; filter: drop-shadow(0 0 16px var(--glow-primary)) drop-shadow(0 10px 24px var(--chrome-shadow)); }
.product-type { margin: 0; color: var(--accent-strong); font-family: var(--font-mono); font-size: .58rem; font-weight: 650; letter-spacing: .14em; }
h1 { margin: .45rem 0 .55rem; font-size: 1.7rem; letter-spacing: -.035em; }
.product-summary { max-width: 390px; margin: 0 auto 1.5rem; color: var(--text-muted); font-size: .78rem; line-height: 1.75; }
.product-meta { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-sunken); box-shadow: var(--shadow-md), inset 0 1px 0 var(--surface-highlight); backdrop-filter: var(--glass-filter); overflow: hidden; }
.product-meta div { min-width: 0; padding: .8rem .7rem; }
.product-meta div + div { border-left: 1px solid var(--border-subtle); }
.product-meta dt { margin-bottom: .35rem; color: var(--text-faint); font-size: .61rem; }
.product-meta dd { display: flex; align-items: center; justify-content: center; gap: .35rem; min-height: 1rem; margin: 0; color: var(--text-secondary); font-family: var(--font-mono); font-size: .66rem; font-weight: 600; }
.product-meta svg { flex: none; color: var(--accent-strong); }
.product-hint { margin: 1.2rem 0 0; color: var(--text-faint); font-size: .67rem; line-height: 1.6; }
@media (max-width: 520px) {
  .product-empty { width: min(360px, calc(100% - 2rem)); }
  .product-meta { grid-template-columns: 1fr; }
  .product-meta div + div { border-top: 1px solid var(--border-subtle); border-left: 0; }
}
</style>
