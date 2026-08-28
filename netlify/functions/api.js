import crypto from "node:crypto"

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const sessionSecret = process.env.SESSION_SECRET

function response(statusCode, body, headers = {}) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
    body: body === undefined ? "" : JSON.stringify(body)
  }
}

function cookies(event) {
  return Object.fromEntries((event.headers?.cookie || "").split(";").filter(Boolean).map(cookie => {
    const [name, ...value] = cookie.trim().split("=")
    return [name, decodeURIComponent(value.join("="))]
  }))
}

function sessionToken(username) {
  const payload = `${username}.${Date.now()}`
  const signature = crypto.createHmac("sha256", sessionSecret).update(payload).digest("hex")
  return Buffer.from(`${payload}.${signature}`).toString("base64url")
}

function isAdmin(event) {
  const token = cookies(event).admin_session
  if (!token) return false
  try {
    const decoded = Buffer.from(token, "base64url").toString()
    const [username, issuedAt, signature] = decoded.split(".")
    const payload = `${username}.${issuedAt}`
    const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest("hex")
    return Boolean(username && Number(issuedAt) > Date.now() - 8 * 60 * 60 * 1000 && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)))
  } catch {
    return false
  }
}

function verifyPassword(password, storedHash) {
  const [, salt, expected] = String(storedHash || "").split("$")
  if (!salt || !expected || !password) return false
  const actual = crypto.scryptSync(password, salt, 64).toString("hex")
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}

async function supabase(table, method, query, body) {
  const target = new URL(`/rest/v1/${table}${query || ""}`, supabaseUrl)
  const result = await fetch(target, {
    method,
    headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await result.text()
  return { status: result.status, text }
}

export async function handler(event) {
  if (!supabaseUrl || !serviceRoleKey || !sessionSecret) return response(500, { error: "Server environment is not configured" })

  try {
    const route = event.path.replace(/^\/\.netlify\/functions\/api\/?/, "").replace(/^api\/?/, "")
    const method = event.httpMethod

    if (method === "POST" && route === "auth/admin") {
      const { username, password } = JSON.parse(event.body || "{}")
      const admin = await supabase("admin_users", "GET", `?select=username,password_hash&username=eq.${encodeURIComponent(username)}&limit=1`)
      const rows = admin.status === 200 ? JSON.parse(admin.text || "[]") : []
      if (!rows[0] || !verifyPassword(password, rows[0].password_hash)) return response(401, { error: "Invalid credentials" })
      return response(200, { ok: true }, { "Set-Cookie": `admin_session=${sessionToken(username)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800` })
    }

    if (method === "POST" && route === "auth/logout") {
      return response(200, { ok: true }, { "Set-Cookie": "admin_session=; Max-Age=0; HttpOnly; Secure; SameSite=Strict; Path=/" })
    }

    const table = route.split("/")[0]
    if (!["members", "payments"].includes(table)) return response(404, { error: "Not found" })
    if (["POST", "PATCH", "DELETE"].includes(method) && !isAdmin(event) && !(table === "payments" && method === "POST")) {
      return response(401, { error: "Admin authentication required" })
    }

    const query = event.rawQuery ? `?${event.rawQuery}` : ""
    const body = ["GET", "HEAD"].includes(method) ? undefined : JSON.parse(event.body || "{}")
    const result = await supabase(table, method, query, body)
    return { statusCode: result.status, headers: { "Content-Type": "application/json; charset=utf-8" }, body: result.text }
  } catch (error) {
    console.error("API error:", error.message)
    return response(500, { error: "Internal server error" })
  }
}