import { useNavigate } from "react-router-dom"
import { useAuth } from "../auth"
import { useToast } from "../components/Toasts"

export function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const copy = (value: string) => {
    navigator.clipboard.writeText(value).then(() => toast("Скопировано", "success"))
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Профиль</h1>
      <div className="card bg-base-100 shadow">
        <div className="card-body gap-4">
          <div>
            <div className="text-sm opacity-60">Email</div>
            <div className="font-medium">{user?.email ?? "—"}</div>
          </div>
          <div>
            <div className="text-sm opacity-60">User ID (= id личного хранилища)</div>
            <div className="flex items-center gap-2">
              <code className="text-sm break-all">{user?.userId ?? "—"}</code>
              {user?.userId && (
                <button className="btn btn-ghost btn-xs" onClick={() => copy(user.userId!)}>
                  копировать
                </button>
              )}
            </div>
          </div>
          <div className="card-actions">
            <button
              className="btn btn-outline btn-error btn-sm"
              onClick={() => {
                logout()
                navigate("/login")
              }}
            >
              Выйти
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
