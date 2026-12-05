// Scales a picked photo down before upload: phone photos are 4000px+ and
// several MB, which the frame would have to decode at every wake. Returns
// a JPEG at most `maxWidth` wide (smaller images are re-encoded as is).
export async function shrinkImage(file: Blob, maxWidth = 2560, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxWidth / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return await new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Couldn\'t read that image.'))), 'image/jpeg', quality)
  })
}
