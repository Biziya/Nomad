/** Green for completed actions, yellow for things to check, red for failures. */
export type ToastType = 'success' | 'warning' | 'error'
export type Notice = {
  id: number
  type: ToastType
  message: string
  title?: string
  /** A button in the toast, like "Clear filters". */
  action?: ToastAction
}
export type ToastAction = { label: string; run: () => void }
export type Notify = (
  type: ToastType,
  message: string,
  title?: string,
  action?: ToastAction,
) => void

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
