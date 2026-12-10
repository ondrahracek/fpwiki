import { describe, expect, it } from 'vitest'
import { videoRange } from '../../server/utils/video-range'

describe('video byte ranges', () => {
  it('handles bounded, open and suffix ranges', () => {
    expect(videoRange('bytes=10-19', 100)).toEqual({ start: 10, end: 19 })
    expect(videoRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 })
    expect(videoRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 })
    expect(videoRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 })
    expect(videoRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 })
  })

  it('distinguishes unsatisfiable ranges from unsupported headers', () => {
    expect(videoRange('bytes=100-', 100)).toBe(false)
    expect(videoRange('bytes=10-9', 100)).toBe(false)
    expect(videoRange('bytes=-0', 100)).toBe(false)
    expect(videoRange('bytes=0-1,4-5', 100)).toBeNull()
    expect(videoRange('bytes=-', 100)).toBeNull()
  })
})
