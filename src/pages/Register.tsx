import { useState } from "react"
import type { FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../auth"
import { useToast } from "../components/Toasts"

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 7) {
      toast("Пароль должен быть не короче 7 символов", "error")
      return
    }
    setLoading(true)
    try {
      await register(email, password)
      toast("Аккаунт создан", "success")
      navigate("/")
    } catch (err) {
      toast((err as Error).message, "error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-base-200 p-4">
      <div className="card w-full max-w-sm bg-base-100 shadow-xl">
        <form className="card-body" onSubmit={submit}>
          <h1 className="text-2xl font-bold text-center">Регистрация</h1>
          <label className="form-control">
            <div className="label">
              <span className="label-text">Email</span>
            </div>
            <input
              type="email"
              className="input input-bordered"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="form-control">
            <div className="label">
              <span className="label-text">Пароль</span>
              <span className="label-text-alt opacity-60">мин. 7 символов</span>
            </div>
            <input
              type="password"
              className="input input-bordered"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="btn btn-primary mt-2" disabled={loading}>
            {loading && <span className="loading loading-spinner loading-sm" />}
            Создать аккаунт
          </button>
          <p className="text-sm text-center opacity-70">
            Уже есть аккаунт?{" "}
            <Link to="/login" className="link link-primary">
              Войти
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
