import crypto from "node:crypto"
import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || 3000)
const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const sessions = new Map()

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required")
}

function parseCookies(request) {
  return Object.fromEntries((request.headers.cookie || "").split(";").filter(Boolean).map(cookie => {
    const [name, ...value] = cookie.trim().split("=")
    return [name, decodeURIComponent(value.join("="))]
  }))
}

function isAdmin(request) {
  const token = parseCookies(request).admin_session
  return Boolean(token && sessions.has(token))
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let data = ""
    request.on("data", chunk => { data += chunk })
    request.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}) } catch { reject(new Error("Invalid JSON")) }
    })
    request.on("error", reject)
  })
}

function verifyPassword(password, storedHash) {
  const [, salt, expected] = storedHash.split("$")
  if (!salt || !expected || !password) return false
  const actual = crypto.scryptSync(password, salt, 64).toString("hex")
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}

async function supabaseRequest(table, request) {
  const target = new URL(`/rest/v1/${table}${request.url.includes("?") ? request.url.slice(request.url.indexOf("?")) : ""}`, supabaseUrl)
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : JSON.stringify(await readJson(request))
  const response = await fetch(target, {
    method: request.method,
    headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body
  })
  const text = await response.text()
  return { status: response.status, text }
}

async function findAdmin(username) {
  const target = new URL(`/rest/v1/admin_users?select=username,password_hash&username=eq.${encodeURIComponent(username)}&limit=1`, supabaseUrl)
  const response = await fetch(target, { headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` } })
  if (!response.ok) throw new Error("Admin lookup failed")
  const rows = await response.json()
  return rows[0]
}

function send(response, status, body, headers = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers })
  response.end(body === undefined ? "" : JSON.stringify(body))
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/auth/admin") {
      const { username, password } = await readJson(request)
      const admin = await findAdmin(username)
      if (!admin || !verifyPassword(password, admin.password_hash)) return send(response, 401, { error: "Invalid credentials" })
      const token = crypto.randomBytes(32).toString("hex")
      sessions.set(token, Date.now())
      return send(response, 200, { ok: true }, { "Set-Cookie": `admin_session=${token}; HttpOnly; SameSite=Strict; Path=/` })
    }

    if (request.method === "POST" && request.url === "/api/auth/logout") {
      const token = parseCookies(request).admin_session
      if (token) sessions.delete(token)
      return send(response, 200, { ok: true }, { "Set-Cookie": "admin_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/" })
    }

    if (request.url.startsWith("/api/")) {
      const table = request.url.split("?")[0].split("/")[2]
      if (!["members", "payments"].includes(table)) return send(response, 404, { error: "Not found" })
      if (["POST", "PATCH", "DELETE"].includes(request.method) && !isAdmin(request) && !(table === "payments" && request.method === "POST")) {
        return send(response, 401, { error: "Admin authentication required" })
      }
      const result = await supabaseRequest(table, request)
      response.writeHead(result.status, { "Content-Type": "application/json; charset=utf-8" })
      return response.end(result.text)
    }

    const requested = request.url === "/" ? "/index.html" : request.url.split("?")[0]
    const filePath = path.resolve(root, `.${requested}`)
    if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return send(response, 404, { error: "Not found" })
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" }
    response.writeHead(200, { "Content-Type": types[path.extname(filePath)] || "application/octet-stream" })
    response.end(fs.readFileSync(filePath))
  } catch (error) {
    console.error("Server error:", error.message)
    send(response, 500, { error: "Internal server error" })
  }
})

server.listen(port, () => console.log(`App running at http://localhost:${port}`))