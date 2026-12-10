function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validateDestinationImageInput(body) {
  if (!isObject(body) || typeof body.image !== 'string') return null

  const image = body.image.trim()
  if (!image || image.length > 2048) return null

  try {
    const url = new URL(image)
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null
    return { image: url.href }
  } catch {
    return null
  }
}
