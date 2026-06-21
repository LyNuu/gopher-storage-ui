import { triggerDownload } from "./utils"

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ""

export type StorageType = "personal" | "global"
export type AccessLevel = "read" | "write"

export interface Storage {
  id: string
  owner_id: string
  name: string
  type: StorageType
  max_size_bytes: number
  used_bytes: number
  max_file_size_bytes: number
  allowed_mime_types: string[]
  created_at: string
  updated_at: string
}

export interface FileItem {
  id: string
  storage_id: string
  name: string
  size_bytes: number
  content_type: string
  uploaded_by: string
  created_at: string
  updated_at: string
}

export interface StorageAccess {
  storage_id: string
  user_id: string
  level: AccessLevel
  granted_by: string
  created_at: string
}

export interface CreateStorageInput {
  name: string
  type: StorageType
  max_size_bytes: number
  max_file_size_bytes: number
  allowed_mime_types: string[]
}

export interface ShareResult {
  token: string
  url: string
  expires_at: string
}

const ACCESS_KEY = "accessToken"
const REFRESH_KEY = "refreshToken"
const EMAIL_KEY = "email"

export function getToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}

function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access)
  localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(EMAIL_KEY)
}

function authHeaders(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json()
    if (data && data.error) {
      return typeof data.error === "string" ? data.error : JSON.stringify(data.error)
    }
  } catch {
    /* ignore */
  }
  return `${res.status} ${res.statusText}`
}

let refreshing: Promise<boolean> | null = null

async function tryRefresh(): Promise<boolean> {
  const refresh = localStorage.getItem(REFRESH_KEY)
  if (!refresh) return false
  if (!refreshing) {
    refreshing = fetch(API_BASE + "/api/v1/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    })
      .then(async (res) => {
        if (!res.ok) return false
        const data = await res.json()
        setTokens(data.accessToken, data.refreshToken)
        return true
      })
      .catch(() => false)
  }
  const ok = await refreshing
  refreshing = null
  return ok
}

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers || {})
  const token = getToken()
  if (token) headers.set("Authorization", `Bearer ${token}`)

  const res = await fetch(API_BASE + path, { ...options, headers })

  if (res.status === 401 && retry && localStorage.getItem(REFRESH_KEY)) {
    if (await tryRefresh()) return request<T>(path, options, false)
    clearTokens()
    window.dispatchEvent(new Event("auth:logout"))
    throw new Error("Сессия истекла, войдите снова")
  }

  if (!res.ok) throw new Error(await parseError(res))

  if (res.status === 204) return undefined as T
  const ct = res.headers.get("Content-Type") || ""
  if (ct.includes("application/json")) return (await res.json()) as T
  return undefined as T
}

function jsonBody(data: unknown): RequestInit {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }
}

export const api = {
  register(email: string, password: string) {
    return request<{ status: string }>("/api/v1/auth/register", {
      method: "POST",
      ...jsonBody({ email, password }),
    })
  },

  async login(email: string, password: string) {
    const res = await request<{ accessToken: string; refreshToken: string }>("/api/v1/auth/login", {
      method: "POST",
      ...jsonBody({ email, password }),
    })
    setTokens(res.accessToken, res.refreshToken)
    localStorage.setItem(EMAIL_KEY, email)
    return res
  },

  listStorages() {
    return request<Storage[]>("/api/v1/storages")
  },

  createStorage(input: CreateStorageInput) {
    return request<Storage>("/api/v1/storages", { method: "POST", ...jsonBody(input) })
  },

  getStorage(id: string) {
    return request<Storage>(`/api/v1/storages/${id}`)
  },

  listFiles(id: string) {
    return request<FileItem[]>(`/api/v1/storages/${id}/files`)
  },

  uploadFile(id: string, file: File) {
    const fd = new FormData()
    fd.append("file", file)
    return request<FileItem>(`/api/v1/storages/${id}/files`, { method: "POST", body: fd })
  },

  deleteFile(id: string, name: string) {
    return request<{ status: string }>(`/api/v1/storages/${id}/files/${encodeURIComponent(name)}`, {
      method: "DELETE",
    })
  },

  shareFile(id: string, name: string, ttlSeconds: number) {
    return request<ShareResult>(`/api/v1/storages/${id}/files/${encodeURIComponent(name)}/share`, {
      method: "POST",
      ...jsonBody({ ttl_seconds: ttlSeconds }),
    })
  },

  uploadLink(id: string, name: string) {
    return request<{ upload_url: string }>(
      `/api/v1/storages/${id}/files/${encodeURIComponent(name)}/upload-link`,
      { method: "POST" },
    )
  },

  listAccess(id: string) {
    return request<StorageAccess[]>(`/api/v1/storages/${id}/access`)
  },

  grantAccess(id: string, userId: string, level: AccessLevel) {
    return request<{ status: string }>(`/api/v1/storages/${id}/access`, {
      method: "POST",
      ...jsonBody({ user_id: userId, level }),
    })
  },

  revokeAccess(id: string, userId: string) {
    return request<{ status: string }>(`/api/v1/storages/${id}/access/${userId}`, { method: "DELETE" })
  },

  revokeShare(token: string) {
    return request<{ status: string }>(`/api/v1/shares/${token}`, { method: "DELETE" })
  },

  async downloadFile(id: string, name: string) {
    const url = `${API_BASE}/api/v1/storages/${id}/files/${encodeURIComponent(name)}`
    let res = await fetch(url, { headers: authHeaders() })
    if (res.status === 401 && (await tryRefresh())) {
      res = await fetch(url, { headers: authHeaders() })
    }
    if (!res.ok) throw new Error(await parseError(res))
    triggerDownload(await res.blob(), name)
  },
}
