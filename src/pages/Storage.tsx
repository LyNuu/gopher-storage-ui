import { useRef, useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import { Link, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "../api"
import type { AccessLevel, ShareResult } from "../api"
import { Modal } from "../components/Modal"
import { useToast } from "../components/Toasts"
import { useAuth } from "../auth"
import { formatBytes, formatDate } from "../utils"

function copyText(value: string, toast: (m: string, t?: "success" | "error" | "info") => void) {
  navigator.clipboard.writeText(value).then(() => toast("Скопировано", "success"))
}

export function StoragePage() {
  const { id = "" } = useParams()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)

  const storageQ = useQuery({ queryKey: ["storage", id], queryFn: () => api.getStorage(id) })
  const filesQ = useQuery({ queryKey: ["files", id], queryFn: () => api.listFiles(id) })

  const isOwner = !!storageQ.data && storageQ.data.owner_id === user?.userId

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["files", id] })
    qc.invalidateQueries({ queryKey: ["storage", id] })
  }

  const uploadMutation = useMutation({
    mutationFn: (file: File) => api.uploadFile(id, file),
    onSuccess: () => {
      invalidate()
      toast("Файл загружен", "success")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const deleteMutation = useMutation({
    mutationFn: (name: string) => api.deleteFile(id, name),
    onSuccess: () => {
      invalidate()
      toast("Файл удалён", "success")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) uploadMutation.mutate(file)
    e.target.value = ""
  }

  const download = async (name: string) => {
    try {
      await api.downloadFile(id, name)
    } catch (e) {
      toast((e as Error).message, "error")
    }
  }

  const [shareFor, setShareFor] = useState<string | null>(null)

  const s = storageQ.data
  const pct = s && s.max_size_bytes > 0 ? Math.min(100, (s.used_bytes / s.max_size_bytes) * 100) : 0

  return (
    <div className="space-y-6">
      <Link to="/" className="link link-hover text-sm opacity-70">
        ← к хранилищам
      </Link>

      {storageQ.isLoading && <span className="loading loading-spinner" />}
      {storageQ.error && <div className="alert alert-error">{(storageQ.error as Error).message}</div>}

      {s && (
        <div className="card bg-base-100 shadow">
          <div className="card-body">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h1 className="text-2xl font-bold">{s.name}</h1>
              <span className={"badge " + (s.type === "global" ? "badge-secondary" : "badge-primary")}>{s.type}</span>
            </div>
            <progress className="progress progress-primary" value={pct} max={100} />
            <div className="text-sm opacity-70">
              {formatBytes(s.used_bytes)} / {formatBytes(s.max_size_bytes)} · макс. файл:{" "}
              {s.max_file_size_bytes > 0 ? formatBytes(s.max_file_size_bytes) : "без лимита"}
            </div>
            {s.allowed_mime_types.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {s.allowed_mime_types.map((m) => (
                  <span key={m} className="badge badge-ghost badge-sm">
                    {m}
                  </span>
                ))}
              </div>
            )}
            <div className="card-actions mt-3">
              <input ref={fileRef} type="file" className="hidden" onChange={onPick} />
              <button
                className="btn btn-primary btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={uploadMutation.isPending}
              >
                {uploadMutation.isPending && <span className="loading loading-spinner loading-sm" />}
                Загрузить файл
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card bg-base-100 shadow">
        <div className="card-body">
          <h2 className="card-title">Файлы</h2>
          {filesQ.isLoading && <span className="loading loading-spinner" />}
          {filesQ.data && filesQ.data.length === 0 && <div className="opacity-60 py-4">Файлов пока нет.</div>}
          {filesQ.data && filesQ.data.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Имя</th>
                    <th>Размер</th>
                    <th>Тип</th>
                    <th>Загружен</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filesQ.data.map((f) => (
                    <tr key={f.id}>
                      <td className="font-medium break-all">{f.name}</td>
                      <td>{formatBytes(f.size_bytes)}</td>
                      <td className="text-xs opacity-70">{f.content_type || "—"}</td>
                      <td className="text-xs opacity-70">{formatDate(f.created_at)}</td>
                      <td className="text-right whitespace-nowrap">
                        <button className="btn btn-ghost btn-xs" onClick={() => download(f.name)}>
                          скачать
                        </button>
                        <button className="btn btn-ghost btn-xs" onClick={() => setShareFor(f.name)}>
                          поделиться
                        </button>
                        <button
                          className="btn btn-ghost btn-xs text-error"
                          onClick={() => deleteMutation.mutate(f.name)}
                        >
                          удалить
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <UploadLinkCard storageId={id} />

      {isOwner && <AccessCard storageId={id} />}

      {shareFor && <ShareModal storageId={id} name={shareFor} onClose={() => setShareFor(null)} />}
    </div>
  )
}

function ShareModal({ storageId, name, onClose }: { storageId: string; name: string; onClose: () => void }) {
  const toast = useToast()
  const [ttl, setTtl] = useState("3600")
  const [result, setResult] = useState<ShareResult | null>(null)

  const shareMutation = useMutation({
    mutationFn: () => api.shareFile(storageId, name, Number(ttl)),
    onSuccess: (r) => {
      setResult(r)
      toast("Ссылка создана", "success")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const revokeMutation = useMutation({
    mutationFn: (token: string) => api.revokeShare(token),
    onSuccess: () => {
      toast("Ссылка отозвана", "success")
      setResult(null)
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  return (
    <Modal open title={`Поделиться: ${name}`} onClose={onClose}>
      <div className="space-y-3">
        <label className="form-control">
          <div className="label">
            <span className="label-text">Срок жизни, секунд</span>
          </div>
          <input
            type="number"
            min="1"
            className="input input-bordered"
            value={ttl}
            onChange={(e) => setTtl(e.target.value)}
          />
        </label>
        <button className="btn btn-primary" onClick={() => shareMutation.mutate()} disabled={shareMutation.isPending}>
          {shareMutation.isPending && <span className="loading loading-spinner loading-sm" />}
          Создать ссылку
        </button>

        {result && (
          <div className="space-y-2">
            <div className="join w-full">
              <input className="input input-bordered input-sm join-item w-full" readOnly value={result.url} />
              <button className="btn btn-sm join-item" onClick={() => copyText(result.url, toast)}>
                копировать
              </button>
            </div>
            <div className="flex gap-2">
              <a className="btn btn-outline btn-sm" href={result.url} target="_blank" rel="noreferrer">
                открыть
              </a>
              <button className="btn btn-outline btn-error btn-sm" onClick={() => revokeMutation.mutate(result.token)}>
                отозвать
              </button>
            </div>
            <div className="text-xs opacity-60">истекает: {formatDate(result.expires_at)}</div>
          </div>
        )}
      </div>
      <div className="modal-action">
        <button className="btn" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </Modal>
  )
}

function UploadLinkCard({ storageId }: { storageId: string }) {
  const toast = useToast()
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")

  const linkMutation = useMutation({
    mutationFn: () => api.uploadLink(storageId, name),
    onSuccess: (r) => {
      setUrl(r.upload_url)
      toast("Ссылка на загрузку готова", "success")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    linkMutation.mutate()
  }

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body">
        <h2 className="card-title">Presigned ссылка на загрузку</h2>
        <p className="text-xs opacity-60">
          Прямой PUT в Cells. Из браузера может блокироваться CORS/самоподписанным TLS — надёжнее проверять через{" "}
          <code>curl -k -X PUT --upload-file ./file "URL"</code>.
        </p>
        <form className="join w-full" onSubmit={submit}>
          <input
            className="input input-bordered input-sm join-item w-full"
            placeholder="имя файла, напр. photo.jpg"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button className="btn btn-sm btn-primary join-item" disabled={linkMutation.isPending}>
            получить
          </button>
        </form>
        {url && (
          <div className="join w-full mt-2">
            <input className="input input-bordered input-sm join-item w-full" readOnly value={url} />
            <button className="btn btn-sm join-item" onClick={() => copyText(url, toast)}>
              копировать
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function AccessCard({ storageId }: { storageId: string }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [userId, setUserId] = useState("")
  const [level, setLevel] = useState<AccessLevel>("read")

  const accessQ = useQuery({ queryKey: ["access", storageId], queryFn: () => api.listAccess(storageId) })

  const grantMutation = useMutation({
    mutationFn: () => api.grantAccess(storageId, userId, level),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["access", storageId] })
      toast("Доступ выдан", "success")
      setUserId("")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const revokeMutation = useMutation({
    mutationFn: (uid: string) => api.revokeAccess(storageId, uid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["access", storageId] })
      toast("Доступ отозван", "success")
    },
    onError: (e) => toast((e as Error).message, "error"),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    grantMutation.mutate()
  }

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body">
        <h2 className="card-title">Доступы</h2>
        <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
          <input
            className="input input-bordered input-sm grow min-w-[16rem]"
            placeholder="user_id (UUID)"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            required
          />
          <select
            className="select select-bordered select-sm"
            value={level}
            onChange={(e) => setLevel(e.target.value as AccessLevel)}
          >
            <option value="read">read</option>
            <option value="write">write</option>
          </select>
          <button className="btn btn-sm btn-primary" disabled={grantMutation.isPending}>
            выдать
          </button>
        </form>

        {accessQ.data && accessQ.data.length === 0 && <div className="opacity-60 text-sm">Грантов нет.</div>}
        {accessQ.data && accessQ.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Уровень</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {accessQ.data.map((a) => (
                  <tr key={a.user_id}>
                    <td className="break-all">{a.user_id}</td>
                    <td>
                      <span className="badge badge-ghost">{a.level}</span>
                    </td>
                    <td className="text-right">
                      <button className="btn btn-ghost btn-xs text-error" onClick={() => revokeMutation.mutate(a.user_id)}>
                        отозвать
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
