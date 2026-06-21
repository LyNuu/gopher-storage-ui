import { createContext, useCallback, useContext, useState } from "react"
import type { ReactNode } from "react"

type ToastType = "success" | "error" | "info"
interface Toast {
  id: number
  message: string
  type: ToastType
}

const ToastContext = createContext<(message: string, type?: ToastType) => void>(() => {})

let counter = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((message: string, type: ToastType = "info") => {
    const id = ++counter
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast toast-end z-50">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={
              "alert " +
              (t.type === "error" ? "alert-error" : t.type === "success" ? "alert-success" : "alert-info")
            }
          >
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
