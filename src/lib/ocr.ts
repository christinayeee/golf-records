// 端侧 OCR：把模拟器截图/照片转成文字（懒加载 tesseract.js，不进首屏包）。
// 作为「未配置视觉模型」时的免费回退。识别出的文字再交给 parseShotsWithAI 归一。

// 预处理：放大 + 灰度 + 反相(深色背景更利于识别) + 阈值，提升深色屏截图的 OCR 精度。
async function preprocess(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(2, Math.max(1, 1600 / Math.max(bitmap.width, bitmap.height)))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  // 判断整体亮度，深色背景则反相
  let sum = 0
  for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3
  const avg = sum / (d.length / 4)
  const invert = avg < 110
  for (let i = 0; i < d.length; i += 4) {
    let g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    if (invert) g = 255 - g
    const v = g > 150 ? 255 : g < 90 ? 0 : g // 轻度阈值
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? file), 'image/png'),
  )
}

export async function imageToText(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  let input: Blob = file
  try {
    input = await preprocess(file)
  } catch {
    /* 预处理失败就用原图 */
  }
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng+chi_sim', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round(m.progress * 100))
      }
    },
  })
  try {
    const {
      data: { text },
    } = await worker.recognize(input)
    return text
  } finally {
    await worker.terminate()
  }
}
