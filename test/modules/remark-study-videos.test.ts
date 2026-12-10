import { describe, expect, it } from 'vitest'
import { unified } from 'unified'
import type { Root } from 'mdast'
import remarkStudyVideos from '../../modules/remark-study-videos/plugin'

function embed(hName: string, src: string, alias?: string) {
  return {
    type: 'embed',
    data: { alias, hName, hProperties: { src }, hChildren: [] },
  }
}

function transform(children: unknown[]) {
  const tree = { type: 'root', children } as Root
  return unified().use(remarkStudyVideos).runSync(tree) as unknown as {
    children: Array<{
      data?: { hName?: string }
      children: Array<{ data: Record<string, unknown> }>
    }>
  }
}

describe('Obsidian video embeds', () => {
  it('creates a standalone player with the resolved source, caption and label', () => {
    const tree = transform([
      {
        type: 'paragraph',
        children: [embed('video', '/wiki-assets/example.mp4', 'Výukové video · 5 min')],
      },
    ])
    const paragraph = tree.children[0]!
    expect(paragraph.data?.hName).toBe('div')
    expect(paragraph.children[0]?.data.hName).toBe('study-video')
    expect(paragraph.children[0]?.data.hProperties).toEqual({
      src: '/wiki-assets/example.mp4',
      captions: '/wiki-assets/example.cs.vtt',
      label: 'Výukové video',
      duration: '5 min',
    })
  })

  it('preserves image and inline embeds', () => {
    const image = embed('img', '/wiki-assets/example.png')
    const inline = embed('video', '/wiki-assets/example.mp4')
    const tree = transform([
      { type: 'paragraph', children: [image] },
      { type: 'paragraph', children: [{ type: 'text', value: 'Text' }, inline] },
    ])
    expect(tree.children[0]?.children[0]?.data.hName).toBe('img')
    expect(tree.children[1]?.children[1]?.data.hName).toBe('video')
  })
})
