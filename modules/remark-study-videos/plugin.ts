import type { Plugin } from 'unified'
import type { Root } from 'mdast'

interface EmbedNode {
  type: string
  value?: string
  data?: {
    alias?: string
    hName?: string
    hProperties?: Record<string, unknown>
    hChildren?: unknown[]
  }
  children?: EmbedNode[]
}

/** Transform standalone Obsidian MP4 embeds after remark-wiki-link resolves them. */
const remarkStudyVideos: Plugin<[], Root> = () => (tree) => {
  function walk(node: EmbedNode) {
    for (const child of node.children ?? []) walk(child)

    if (node.type !== 'paragraph' || node.children?.length !== 1) return
    const embed = node.children[0]
    if (embed?.type !== 'embed' || embed.data?.hName !== 'video') return
    const src = embed.data.hProperties?.src
    if (typeof src !== 'string' || !src.toLowerCase().endsWith('.mp4')) return

    const labelParts = (embed.data.alias ?? 'Výukové video').split(' · ')
    embed.data.hName = 'study-video'
    embed.data.hProperties = {
      src,
      captions: src.replace(/\.mp4$/i, '.cs.vtt'),
      label: labelParts[0] || 'Výukové video',
      duration: labelParts[1],
    }
    embed.data.hChildren = []
    node.data = { ...node.data, hName: 'div' }
  }
  walk(tree as EmbedNode)
}

export default remarkStudyVideos
