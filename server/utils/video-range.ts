/** Parse one byte range. null means ignore the header, false means unsatisfiable. */
export function videoRange(
  header: string,
  size: number,
): { start: number; end: number } | null | false {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || (!match[1] && !match[2])) return null

  let start: number
  let end: number
  if (match[1]) {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  } else {
    start = Math.max(size - Number(match[2]), 0)
    end = size - 1
  }

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) {
    return false
  }
  return { start, end }
}
