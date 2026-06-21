import { useState } from "react"
import type { FormEvent } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "../api"
import type { StorageType } from "../api"
import { Modal } from "../components/Modal"
import { useToast } from "../components/Toasts"
import { formatBytes } from "../utils"

export function DashboardPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const { data: storages, isLoading, error } = useQuery({
    queryKey: ["storages"],
    queryFn: api.listStorages,
  })

  const [name, setName] = useState("")
  const [type, setType] = useState<StorageType>("personal")
  const [maxSizeMb, setMaxSizeMb] = useState("1024")
  const [maxFileMb, setMaxFileMb] = useState("50")
  const [mimes, setMimes] = useState("")

  const createMutation = useMutation({
    mutationFn: () =>
      api.createStorage({
        name,
        type,
        max_size_bytes: Math.round(Number(maxSizeMb) * 1024 * 1024),
        max_file_size_bytes: Math.round(Number(maxFileMb) * 1024 * 1024),
        allowed_mime_types: mimes
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["storages"] })
      toast("Хранилище создано", "success")
      setOpen(false)
      setName("")
      setMimes("")
    },
    onError: (err) => toast((err as Error).message, "error"),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    createMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Хранилища</h1>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          + Создать
        </button>
      </div>

      {isLoading && <span className="loading loading-spinner" />}
      {error && <div className="alert alert-error">{(error as Error).message}</div>}

      {storages && storages.length === 0 && (
        <div className="text-center opacity-60 py-12">Пока нет хранилищ — создай первое.</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {storages?.map((s) => {
          const pct = s.max_size_bytes > 0 ? Math.min(100, (s.used_bytes / s.max_size_bytes) * 100) : 0
          return (
            <Link key={s.id} to={`/storages/${s.id}`} className="card bg-base-100 shadow hover:shadow-lg transition">
              <div className="card-body">
                <div className="flex items-center justify-between">
                  <h2 className="card-title truncate">{s.name}</h2>
                  <span className={"badge " + (s.type === "global" ? "badge-secondary" : "badge-primary")}>
                    {s.type}
                  </span>
                </div>
                <progress className="progress progress-primary" value={pct} max={100} />
                <div className="text-sm opacity-70">
                  {formatBytes(s.used_bytes)} / {formatBytes(s.max_size_bytes)}
                </div>
                <div className="text-xs opacity-50">
                  макс. файл: {s.max_file_size_bytes > 0 ? formatBytes(s.max_file_size_bytes) : "без лимита"}
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <Modal open={open} title="Новое хранилище" onClose={() => setOpen(false)}>
        <form className="space-y-3" onSubmit={submit}>
          <label className="form-control">
            <div className="label">
              <span className="label-text">Название</span>
            </div>
            <input className="input input-bordered" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="form-control">
            <div className="label">
              <span className="label-text">Тип</span>
            </div>
            <select className="select select-bordered" value={type} onChange={(e) => setType(e.target.value as StorageType)}>
              <option value="personal">personal (личное)</option>
              <option value="global">global (общее)</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="form-control">
              <div className="label">
                <span className="label-text">Квота, МБ</span>
              </div>
              <input
                type="number"
                min="1"
                className="input input-bordered"
                value={maxSizeMb}
                onChange={(e) => setMaxSizeMb(e.target.value)}
              />
            </label>
            <label className="form-control">
              <div className="label">
                <span className="label-text">Макс. файл, МБ</span>
              </div>
              <input
                type="number"
                min="0"
                className="input input-bordered"
                value={maxFileMb}
                onChange={(e) => setMaxFileMb(e.target.value)}
              />
            </label>
          </div>
          <label className="form-control">
            <div className="label">
              <span className="label-text">Разрешённые типы (через запятую)</span>
              <span className="label-text-alt opacity-60">пусто = любые</span>
            </div>
            <input
              className="input input-bordered"
              placeholder="image/png, image/jpeg"
              value={mimes}
              onChange={(e) => setMimes(e.target.value)}
            />
          </label>
          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Отмена
            </button>
            <button className="btn btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending && <span className="loading loading-spinner loading-sm" />}
              Создать
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
