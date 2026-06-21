import { Navigate, Route, Routes } from "react-router-dom"
import type { ReactNode } from "react"
import { useAuth } from "./auth"
import { Layout } from "./components/Layout"
import { LoginPage } from "./pages/Login"
import { RegisterPage } from "./pages/Register"
import { DashboardPage } from "./pages/Dashboard"
import { StoragePage } from "./pages/Storage"
import { ProfilePage } from "./pages/Profile"

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/storages/:id" element={<StoragePage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
