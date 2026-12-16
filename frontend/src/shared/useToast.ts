import { useCallback, useRef, useState } from 'react'
import { enqueue, type Notice, type Notify } from './toasts'

export function useToast() {
  const [items, setItems] = useState<Notice[]>([])
  const id = useRef(0)
  const notify = useCallback<Notify>((type, message, title) => {
    const notice = { id: ++id.current, type, message, title }
    setItems((current) => enqueue(current, notice))
  }, [])
  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])
  return { items, notify, dismiss }
}
