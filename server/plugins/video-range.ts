import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { videoRange } from '../utils/video-range'

/**
 * Nitro's static handler sends a full 200 response for range requests.
 * Install a narrow media handler before it so browsers can seek in MP4s.
 */
export default defineNitroPlugin((nitro) => {
  nitro.h3App.use(
    defineEventHandler(async (event) => {
      if (event.method !== 'GET') return

      const request = event.node.req
      const range = request.headers.range
      if (!range || request.headers['if-range']) return

      const pathname = new URL(request.url || '/', 'http://localhost').pathname
      const match = /^\/wiki-assets\/([a-zA-Z0-9._-]+\.mp4)$/.exec(pathname)
      if (!match) return

      const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
      const path = join(publicDir, 'wiki-assets', match[1]!)
      let size: number
      try {
        const file = await stat(path)
        if (!file.isFile()) return
        size = file.size
      } catch {
        return
      }

      const bounds = videoRange(range, size)
      if (bounds === null) return

      const response = event.node.res
      response.setHeader('Accept-Ranges', 'bytes')
      if (bounds === false) {
        response.statusCode = 416
        response.setHeader('Content-Range', `bytes */${size}`)
        return ''
      }

      const { start, end } = bounds
      response.statusCode = 206
      response.setHeader('Content-Type', 'video/mp4')
      response.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
      response.setHeader('Content-Length', end - start + 1)
      return sendStream(event, createReadStream(path, { start, end }))
    }),
  )

  // Nitro registers its static middleware first. Put this specific handler before it.
  const mediaLayer = nitro.h3App.stack.pop()
  if (mediaLayer) nitro.h3App.stack.unshift(mediaLayer)
})
