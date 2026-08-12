import { computed, ref } from 'vue'

const MIN_ZOOM = 0.3
const MAX_ZOOM = 3.0
const ZOOM_STEP = 0.1
const DEFAULT_ZOOM = 1.0

const rawZoom = ref(DEFAULT_ZOOM)

const zoomLevel = computed({
  get: () => parseFloat(rawZoom.value.toFixed(2)),
  set: (value: number) => {
    rawZoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
  },
})

export function useZoom() {
  /**
   * Ctrl + 鼠标滚轮事件处理：仅在 Ctrl 按下时拦截并缩放，否则放行让浏览器正常滚动。
   */
  function handleZoomWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const delta = event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP
    zoomLevel.value = zoomLevel.value + delta
  }

  function zoomIn(): void {
    zoomLevel.value = zoomLevel.value + ZOOM_STEP
  }

  function zoomOut(): void {
    zoomLevel.value = zoomLevel.value - ZOOM_STEP
  }

  function resetZoom(): void {
    zoomLevel.value = DEFAULT_ZOOM
  }

  return { zoomLevel, handleZoomWheel, zoomIn, zoomOut, resetZoom }
}
