// 端侧 OCR：把模拟器截图/照片转成文字（懒加载 tesseract.js，不进首屏包）。
// 识别出的文字再交给 parseShotsWithAI 做结构化归一。

export async function imageToText(
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  // 动态 import：仅在用户真的上传图片时才下载这个较大的库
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
    } = await worker.recognize(file)
    return text
  } finally {
    await worker.terminate()
  }
}
