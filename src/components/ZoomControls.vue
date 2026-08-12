<script setup lang="ts">
import { computed } from 'vue'
import { Minus, Plus, RotateCcw } from 'lucide-vue-next'
import { useZoom } from '@/composables/useZoom'

const { zoomLevel, zoomIn, zoomOut, resetZoom } = useZoom()

const percentage = computed(() => `${Math.round(zoomLevel.value * 100)}%`)
const atDefault = computed(() => zoomLevel.value === 1)
</script>

<template>
  <div class="zoom-overlay" aria-label="页面缩放">
    <button
      class="zoom-btn"
      :disabled="zoomLevel <= 0.3"
      aria-label="缩小"
      title="缩小 (Ctrl+滚轮)"
      @click="zoomOut"
    >
      <Minus :size="13" />
    </button>
    <span class="zoom-value" aria-live="polite">{{ percentage }}</span>
    <button
      class="zoom-btn"
      :disabled="zoomLevel >= 3"
      aria-label="放大"
      title="放大 (Ctrl+滚轮)"
      @click="zoomIn"
    >
      <Plus :size="13" />
    </button>
    <button
      v-if="!atDefault"
      class="zoom-btn zoom-reset"
      aria-label="重置缩放"
      title="重置缩放"
      @click="resetZoom"
    >
      <RotateCcw :size="11" />
    </button>
  </div>
</template>

<style scoped>
.zoom-overlay {
  position: absolute;
  z-index: 5;
  top: 40px;
  right: 14px;
  display: flex;
  align-items: center;
  padding: 2px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--surface-floating) 88%, transparent);
  backdrop-filter: blur(6px);
  box-shadow: var(--shadow-xs);
  pointer-events: auto;
}

.zoom-btn {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color .14s ease, background-color .14s ease;
}

.zoom-btn:hover:not(:disabled) {
  color: var(--text-primary);
  background: var(--surface-hover);
}

.zoom-btn:disabled {
  opacity: .28;
  cursor: not-allowed;
}

.zoom-value {
  min-width: 38px;
  padding: 0 2px;
  text-align: center;
  font-size: .68rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
  user-select: none;
}

.zoom-reset {
  margin-left: 1px;
  padding-left: 1px;
  border-left: 1px solid var(--border-default);
  border-radius: 0 3px 3px 0;
}
</style>
