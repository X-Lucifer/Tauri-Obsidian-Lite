import { watch, type Ref } from 'vue'
import { readMarkdownImage } from '@/services/native'
import { localImageReference } from '@/utils/markdownImages'

export function useMarkdownImages(
  container: Ref<HTMLElement | null>,
  props: { html: string; filePath: string; folderPath: string },
) {
  let previousFile = ''
  let previousFolder = ''
  const images = new Map<string, Promise<string>>()

  watch(() => [container.value, props.html, props.filePath, props.folderPath] as const,
    ([root, _html, filePath, folderPath], _previous, onCleanup) => {
      if (filePath !== previousFile || folderPath !== previousFolder) {
        images.clear()
        previousFile = filePath
        previousFolder = folderPath
      }
      if (!root || !filePath) return

      let active = true
      onCleanup(() => { active = false })
      const usedPaths = new Set<string>()
      for (const image of root.querySelectorAll<HTMLImageElement>('img[data-local-image]')) {
        const reference = localImageReference(image.dataset.localImage ?? '')
        if (!reference) continue
        const { path, fragment } = reference
        usedPaths.add(path)
        let imageUrl = images.get(path)
        if (!imageUrl) {
          imageUrl = readMarkdownImage(filePath, path, folderPath)
          images.set(path, imageUrl)
        }
        const request = imageUrl
        void request.then((url) => {
          if (active) image.src = `${url}${fragment}`
        }).catch(() => {
          if (images.get(path) === request) images.delete(path)
          if (active) image.title ||= '无法加载本地图片'
        })
      }
      for (const path of images.keys()) {
        if (!usedPaths.has(path)) images.delete(path)
      }
    }, { immediate: true, flush: 'post' })
}
