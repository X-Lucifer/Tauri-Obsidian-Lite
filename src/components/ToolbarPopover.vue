<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{
  label: string
  align?: 'start' | 'center' | 'end'
}>(), {
  align: 'center',
})

defineSlots<{
  default(): unknown
}>()

const popoverId = useId()
</script>

<template>
  <span class="popover-trigger">
    <slot />
    <span
      :id="popoverId"
      class="popover"
      :class="`popover--${align}`"
      role="tooltip"
    >
      {{ label }}
    </span>
  </span>
</template>

<style scoped>
.popover-trigger {
  position: relative;
  display: inline-flex;
}

.popover {
  position: absolute;
  z-index: 30;
  top: calc(100% + 8px);
  width: max-content;
  max-width: min(280px, calc(100vw - 24px));
  padding: .38rem .55rem;
  border: 1px solid var(--border-default);
  border-radius: 6px;
  background: var(--surface-floating);
  color: var(--text-primary);
  box-shadow: var(--shadow-md), inset 0 1px 0 var(--surface-highlight);
  backdrop-filter: var(--glass-filter);
  font-size: .72rem;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity .14s ease, transform .14s ease, visibility 0s linear .14s;
}

.popover--start {
  left: 0;
  transform: translateY(-4px);
}

.popover--center {
  left: 50%;
  transform: translate(-50%, -4px);
}

.popover--end {
  right: 0;
  transform: translateY(-4px);
}

.popover-trigger:hover .popover,
.popover-trigger:focus-within .popover {
  opacity: 1;
  visibility: visible;
  transition-delay: .28s;
}

.popover-trigger:hover .popover--start,
.popover-trigger:focus-within .popover--start,
.popover-trigger:hover .popover--end,
.popover-trigger:focus-within .popover--end {
  transform: translateY(0);
}

.popover-trigger:hover .popover--center,
.popover-trigger:focus-within .popover--center {
  transform: translate(-50%, 0);
}

@media (prefers-reduced-motion: reduce) {
  .popover {
    transition: none;
  }
}
</style>
