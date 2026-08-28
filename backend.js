// The browser talks to the server so Supabase credentials never ship to clients.
const API_URL = "/api"

if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js").catch(error => {
    console.warn("PWA service worker registration failed:", error)
  })
}

let deferredInstallPrompt = null
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault()
  deferredInstallPrompt = event
  if (document.getElementById("installAppButton")) return

  const button = document.createElement("button")
  button.id = "installAppButton"
  button.type = "button"
  button.textContent = "Install App"
  button.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:500;background:#16a34a;color:white;border:0;border-radius:10px;padding:11px 14px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px #0006"
  button.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return
    deferredInstallPrompt.prompt()
    await deferredInstallPrompt.userChoice
    deferredInstallPrompt = null
    button.remove()
  })
  document.body.appendChild(button)
})

window.addEventListener("appinstalled", () => {
  document.getElementById("installAppButton")?.remove()
  deferredInstallPrompt = null
})

async function supabaseRequest(table, options = {}) {
  const { method = "GET", query = "", body } = options
  const response = await fetch(`${API_URL}/${table}${query}`, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`Request ${method} ${table} failed (${response.status}): ${message}`)
  }

  const text = await response.text()
  return text ? JSON.parse(text) : []
}

async function getMembers() {
  const rows = await supabaseRequest("members", { query: "?select=*&order=id.asc" })
  return rows.map(({ mem_no, ...member }) => ({ ...member, memNo: mem_no }))
}

async function createMember(member) {
  const { memNo, ...memberFields } = member
  return supabaseRequest("members", {
    method: "POST",
    body: { ...memberFields, mem_no: memNo }
  })
}

async function updateMember(id, changes) {
  const { memNo, ...memberFields } = changes
  return supabaseRequest("members", {
    method: "PATCH",
    query: `?id=eq.${encodeURIComponent(id)}`,
    body: { ...memberFields, ...(memNo === undefined ? {} : { mem_no: memNo }) }
  })
}

async function deleteMemberFromDatabase(id) {
  return supabaseRequest("members", {
    method: "DELETE",
    query: `?id=eq.${encodeURIComponent(id)}`
  })
}

async function deleteAllMembersFromDatabase() {
  return supabaseRequest("members", { method: "DELETE", query: "?id=not.is.null" })
}

async function getPayments() {
  return supabaseRequest("payments", { query: "?select=*&order=id.desc" })
}

async function loadSupabaseData() {
  const [members, payments] = await Promise.all([getMembers(), getPayments()])
  const membersByPhone = new Map(members.map(member => [member.phone, member]))
  const normalizedPayments = payments.map(payment => {
    const member = membersByPhone.get(payment.phone)
    const status = String(payment.status || "Pending").toLowerCase()
    return {
      ...payment,
      status: status.charAt(0).toUpperCase() + status.slice(1),
      member_name: payment.member_name || member?.name || "Unknown member",
      color: payment.color || member?.color || "#2563eb",
      init: payment.init || member?.init || "??"
    }
  })
  return {
    members,
    payments: normalizedPayments.filter(payment => payment.status !== "Confirmed" && payment.status !== "Rejected"),
    confirmed: normalizedPayments.filter(payment => payment.status === "Confirmed"),
    rejected: normalizedPayments.filter(payment => payment.status === "Rejected")
  }
}

async function createPayment(payment) {
  const { color, init, ...paymentFields } = payment
  return supabaseRequest("payments", { method: "POST", body: paymentFields })
}

async function updatePaymentStatus(id, status) {
  return supabaseRequest("payments", {
    method: "PATCH",
    query: `?id=eq.${encodeURIComponent(id)}`,
    body: { status }
  })
}

async function updatePayment(id, changes) {
  const { color, init, ...paymentFields } = changes
  return supabaseRequest("payments", {
    method: "PATCH",
    query: `?id=eq.${encodeURIComponent(id)}`,
    body: paymentFields
  })
}

async function deletePaymentFromDatabase(id) {
  return supabaseRequest("payments", {
    method: "DELETE",
    query: `?id=eq.${encodeURIComponent(id)}`
  })
}

async function deleteAllPaymentsFromDatabase() {
  return supabaseRequest("payments", { method: "DELETE", query: "?id=not.is.null" })
}

function reportSupabaseError(error) {
  console.error("Supabase sync failed:", error)
  const message = error?.message || "Unable to save to Supabase."
  const status = document.getElementById("supabaseStatus")
  if (status) {
    status.textContent = message
    status.style.display = "block"
  }
}
