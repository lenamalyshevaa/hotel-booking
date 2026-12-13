// Скачивание файла, полученного с сервера как Blob.
// window.location.href = blobUrl не работает, поэтому создаём временную
// ссылку, нажимаем на неё и сразу освобождаем память через revokeObjectURL
export function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}
