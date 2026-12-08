// JWT token хадгалалт. "Намайг сана" сонгоогүй бол зөвхөн энэ табын хугацаанд (sessionStorage).
const KEY = 'mockmate_token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null, persist = true) {
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
    if (token) (persist ? localStorage : sessionStorage).setItem(KEY, token)
  } catch {
    // хувийн цонх зэрэгт хадгалах боломжгүй байж болно: нэвтрэлт зөвхөн энэ ачааллын хугацаанд хүчинтэй
  }
}
