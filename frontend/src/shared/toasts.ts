export type ToastType = 'success' | 'error' | 'warning' | 'info'
export type Notice = { id: number; type: ToastType; message: string }
export type Notify = (type: ToastType, message: string) => void

export function enqueue(items: Notice[], next: Notice) {
  const queue = items.filter(
    (item) => item.type !== next.type || item.message !== next.message,
  )
  queue.push(next)
  if (queue.length > 3) {
    const index = queue.findIndex((item) => item.type !== 'error')
    if (index !== -1) queue.splice(index, 1)
  }
  return queue
}
