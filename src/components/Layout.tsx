import { Link, NavLink, Outlet, useNavigate } from "react-router-dom"
import { useAuth } from "../auth"

export function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  return (
    <div className="min-h-screen bg-base-200">
      <div className="navbar bg-base-100 shadow px-4">
        <div className="flex-1">
          <Link to="/" className="btn btn-ghost text-xl">
            📦 Storage UI
          </Link>
        </div>
        <div className="flex-none gap-1">
          <NavLink to="/" end className={({ isActive }) => "btn btn-ghost btn-sm" + (isActive ? " btn-active" : "")}>
            Хранилища
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) => "btn btn-ghost btn-sm" + (isActive ? " btn-active" : "")}
          >
            Профиль
          </NavLink>
          <span className="text-sm opacity-70 px-2 hidden sm:inline">{user?.email}</span>
          <button className="btn btn-outline btn-sm" onClick={handleLogout}>
            Выйти
          </button>
        </div>
      </div>
      <main className="max-w-5xl mx-auto p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  )
}
