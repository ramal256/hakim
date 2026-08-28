// --- STANDALONE MEMBER PORTAL ---
let payments = []
let members = []
let confirmed = []
let rejected = []

// Ensure default members exist if empty
function ensureMembers(){ return members }

let currentMember = null
let selectedMemberMethod = "MTN Mobile Money"
let approvedOpen = false
let rejectedOpen = false

function setText(id, val){
  const el = document.getElementById(id)
  if(el) el.innerText = val
}

function generateMemTxn(){
  return 'TXN-' + Math.floor(100000 + Math.random() * 900000) + '-UG'
}

function refreshTxnId(){
  const el = document.getElementById('memPayTxn')
  if(el) el.value = generateMemTxn()
  updateMemberPayPreview()
}

function setQuickAmount(val){
  const el = document.getElementById('memPayAmount')
  if(el){
    el.value = val
    updateMemberPayPreview()
  }
}

function selectMemberMethod(n, method){
  selectedMemberMethod = method
  for(let i=1; i<=4; i++){
    const el = document.getElementById('memMth'+i)
    if(el) el.classList.toggle('active', i===n)
  }
  updateMemberPayPreview()
}

function updateMemberPayPreview(){
  if(!currentMember) return
  const amtInput = document.getElementById('memPayAmount')
  const amt = parseInt(amtInput?.value || "0", 10) || 0
  const txnInput = document.getElementById('memPayTxn')
  const txn = txnInput?.value || generateMemTxn()
  const prevEl = document.getElementById('memPayPreview')
  if(!prevEl) return

  if(amt <= 0){
    prevEl.innerHTML = `<b>${currentMember.name}</b> • ${currentMember.memNo}<br><span style="opacity:0.6">Enter amount above to preview payment</span>`
    return
  }
  prevEl.innerHTML = `<b>${currentMember.name}</b> (${currentMember.memNo})<br>Amount: <b style="color:#4ade80">${amt.toLocaleString()} UGX</b><br>Method: <b>${selectedMemberMethod}</b><br>Txn ID: <b>${txn}</b><br><span style="color:#fbbf24;font-size:11px">⚠️ Will be submitted as Pending for Admin Approval</span>`
}

async function submitMemberPayment(){
  if(!currentMember){
    alert("Please log in first")
    return
  }
  const amtInput = document.getElementById('memPayAmount')
  const amt = parseInt(amtInput?.value || "0", 10) || 0
  const txnInput = document.getElementById('memPayTxn')
  let txn = (txnInput?.value || "").trim()

  if(amt <= 0){
    alert("Please enter a valid payment amount (e.g. 150000)")
    if(amtInput) amtInput.focus()
    return
  }
  if(!txn){
    txn = generateMemTxn()
    if(txnInput) txnInput.value = txn
  }

  const newPay = {
    id: Date.now(),
    member_name: currentMember.name,
    phone: currentMember.phone,
    amount: amt,
    method: selectedMemberMethod,
    transaction_id: txn,
    color: currentMember.color || "#2563eb",
    init: currentMember.init || "ME",
    date: new Date().toISOString().slice(0, 10)
  }

  payments.unshift(newPay)
  try {
    await createPayment({...newPay, status: "Pending"})
  } catch(error) {
    payments = payments.filter(payment => payment.id !== newPay.id)
    reportSupabaseError(error)
    return
  }

  // Feedback to user
  const statusEl = document.getElementById('memPayStatus')
  if(statusEl){
    statusEl.innerHTML = `<span style="color:#4ade80">✅ Payment of ${amt.toLocaleString()} UGX submitted! Marked as <b>🕒 Pending</b> awaiting Admin confirmation.</span>`
    setTimeout(() => { if(statusEl) statusEl.innerHTML = '' }, 8000)
  }

  // Reset amount and refresh txn ID
  if(amtInput) amtInput.value = ''
  if(txnInput) txnInput.value = generateMemTxn()
  updateMemberPayPreview()

  // Re-render account details and history
  renderAccountDetail()

  alert(`Payment Submitted!\n\nMember: ${currentMember.name}\nAmount: ${amt.toLocaleString()} UGX\nMethod: ${selectedMemberMethod}\nTxn ID: ${txn}\n\nStatus: 🕒 Pending Admin Approval\n\nOpen h.html as Admin to confirm or reject.`)
}

function toggleSection(type){
  if(type === 'approved'){
    approvedOpen = !approvedOpen
    const listEl = document.getElementById('approvedList')
    const arrow = document.getElementById('approvedArrow')
    const sub = document.getElementById('approvedSubText')
    if(listEl) listEl.style.display = approvedOpen ? 'block' : 'none'
    if(arrow) arrow.innerText = approvedOpen ? '▲' : '▼'
    if(sub) sub.innerText = approvedOpen ? 'Tap card to hide records' : 'Tap card to view approved history'
  } else if(type === 'rejected'){
    rejectedOpen = !rejectedOpen
    const listEl = document.getElementById('rejectedList')
    const arrow = document.getElementById('rejectedArrow')
    const sub = document.getElementById('rejectedSubText')
    if(listEl) listEl.style.display = rejectedOpen ? 'block' : 'none'
    if(arrow) arrow.innerText = rejectedOpen ? '▲' : '▼'
    if(sub) sub.innerText = rejectedOpen ? 'Tap card to hide records' : 'Tap card to view rejected payments'
  }
}

// --- DATE FILTER & SEARCH ---
function getFilteredMyPayments(){
  if(!currentMember) return { myPending: [], myConfirmed: [], myRejected: [] }

  const d = document.getElementById('recFilterDate')?.value
  const mo = document.getElementById('recFilterMonth')?.value
  const q = (document.getElementById('recFilterSearch')?.value || "").trim().toLowerCase()

  const match = p => {
    const pd = p.date || ""
    if(d && pd.slice(0,10) !== d) return false
    if(mo && pd.slice(0,7) !== mo) return false
    if(q){
      const matchTxn = (p.transaction_id||"").toLowerCase().includes(q)
      const matchMethod = (p.method||"").toLowerCase().includes(q)
      const matchAmt = String(p.amount||"").includes(q)
      if(!matchTxn && !matchMethod && !matchAmt) return false
    }
    return true
  }

  const myPending = payments.filter(p => (p.member_name === currentMember.name || p.phone === currentMember.phone) && match(p))
  const myConfirmed = confirmed.filter(p => (p.member_name === currentMember.name || p.phone === currentMember.phone) && match(p))
  const myRejected = rejected.filter(p => (p.member_name === currentMember.name || p.phone === currentMember.phone) && match(p))

  let summary = "Showing all records"
  if(d || mo || q){
    summary = `Filtered by: ${d ? 'Date ' + d : ''} ${mo ? 'Month ' + mo : ''} ${q ? 'Keyword "' + q + '"' : ''}`.trim()
  }
  setText('recFilterSummary', summary)

  return { myPending, myConfirmed, myRejected }
}

function applyMemberFilter(){
  renderAccountDetail()
}

function clearMemberFilter(){
  const d = document.getElementById('recFilterDate')
  if(d) d.value = ''
  const mo = document.getElementById('recFilterMonth')
  if(mo) mo.value = ''
  const q = document.getElementById('recFilterSearch')
  if(q) q.value = ''
  applyMemberFilter()
}

// --- CSV EXPORT ---
function downloadMyCSV(){
  if(!currentMember){
    alert("Please log in first")
    return
  }
  const { myPending, myConfirmed, myRejected } = getFilteredMyPayments()
  const allList = [
    ...myPending.map(p => ({ ...p, _status: 'Pending' })),
    ...myConfirmed.map(p => ({ ...p, _status: 'Approved' })),
    ...myRejected.map(p => ({ ...p, _status: 'Rejected' }))
  ].sort((a, b) => (b.id || 0) - (a.id || 0))

  if(allList.length === 0){
    alert("No payment records found to download.")
    return
  }

  const rows = [["Member Name", "Membership No", "Phone", "Transaction ID", "Date", "Amount (UGX)", "Payment Method", "Status"]]
  const esc = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`
  allList.forEach(p => {
    rows.push([
      currentMember.name,
      currentMember.memNo || "",
      currentMember.phone || "",
      p.transaction_id || "",
      p.date || "",
      p.amount || 0,
      p.method || "",
      p._status
    ])
  })

  const csv = rows.map(r => r.map(esc).join(",")).join("\r\n")
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `my_records_${(currentMember.memNo || "member").replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().slice(0,10)}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// --- ALL MEMBERS DIRECTORY & DETAILS (PRIVACY SAFE - NO MEMBERSHIP IDS SHOWN) ---
function renderDirectory(){

  const q = (document.getElementById('searchDirectory')?.value || "").trim().toLowerCase()
  const filtered = members.filter(m =>
    (m.name||"").toLowerCase().includes(q)
  )

  setText('directoryCountBadge', `${members.length} Member${members.length===1?'':'s'}`)

  const el = document.getElementById('directoryList')
  if(!el) return

  if(filtered.length === 0){
    el.innerHTML = '<div style="text-align:center;padding:16px;opacity:0.5;font-size:12px">No matching members found.</div>'
    return
  }

  el.innerHTML = filtered.map(m => {
    const isSelf = currentMember && m.id === currentMember.id
    return `
    <div class="p-card" style="display:flex;align-items:center;gap:12px;cursor:pointer;margin:8px 0;transition:0.2s;background:#0d182e" onclick="openMemberInfo(${m.id})">
      <div class="init" style="background:${m.color || '#2563eb'};width:44px;height:44px;font-size:14px">${m.init || m.name.slice(0,2).toUpperCase()}</div>
      <div style="flex:1;min-width:0">
        <b style="font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.name}</b>
        <span style="font-size:10px;color:#93c5fd;font-weight:700">${m.role || 'General Member'}</span><br>
        <span style="font-size:10px;opacity:0.5">${isSelf ? '📞 ' + m.phone + ' • This is you' : 'Tap to view (details private)'}</span>
      </div>
      <div style="text-align:right">
        ${isSelf ? `<span style="font-size:10px;padding:3px 8px;border-radius:8px;background:#2563eb22;color:#60a5fa;font-weight:700">YOU</span>` : ``}
      </div>
    </div>
  `}).join('')
}

function openMemberInfo(id){

  const m = members.find(x => x.id === id)
  if(!m) return
  // PRIVACY: members can only view their OWN details & payment history.
  const isSelf = currentMember && currentMember.id === m.id
  const pGrid = document.querySelector('#memberInfoModal .p-grid')
  const balanceBox = document.getElementById('memberInfoModal').querySelector('.balance-box')
  const histSection = document.getElementById('infoPaymentHistory')?.parentElement
  if(!isSelf){
    // Restricted view: name & avatar only — no contact, financials or history
    const initEl = document.getElementById('infoInit')
    if(initEl){
      initEl.innerText = m.init || m.name.slice(0,2).toUpperCase()
      initEl.style.background = m.color || '#2563eb'
    }
    setText('infoName', m.name)
    // Show only name, phone & joined date for other members
    setText('infoSub', (m.role || 'General Member') + ' • Group Member')
    setText('infoPhone', m.phone || '-')
    const pLink = document.getElementById('infoPhoneLink')
    if(pLink) pLink.href = m.phone ? `tel:${m.phone.replace(/\s+/g,'')}` : '#'
    setText('infoJoined', m.joined || '-')
    setText('infoEmail', '🔒 Private')
    const eLink = document.getElementById('infoEmailLink')
    if(eLink) eLink.href = '#'
    setText('infoStatus', m.status || 'Active')
    const badge = document.getElementById('infoStatusBadge')
    if(badge){ badge.innerText = m.status || 'Active'; badge.style.background = (m.status||'Active')==='Active' ? '#16a34a' : '#d97706' }
    // Hide private financials & payment history sections
    ;[balanceBox, histSection].forEach(el => { if(el) el.style.display = 'none' })
    if(pGrid) pGrid.style.display = ''
    const modal = document.getElementById('memberInfoModal')
    if(modal) modal.classList.add('show')
    return
  }

  // Self view: restore all sections
  ;[pGrid, balanceBox, histSection].forEach(el => { if(el) el.style.display = '' })
  const initEl = document.getElementById('infoInit')
  if(initEl){
    initEl.innerText = m.init || m.name.slice(0,2).toUpperCase()
    initEl.style.background = m.color || '#2563eb'
  }
  setText('infoName', m.name)
  setText('infoSub', (m.role || 'General Member') + ' • ' + (m.status || 'Active') + ' Member')
  setText('infoPhone', m.phone || '-')
  setText('infoEmail', m.email || 'None provided')
  setText('infoStatus', m.status || 'Active')
  setText('infoJoined', m.joined || '-')

  const statusBadge = document.getElementById('infoStatusBadge')
  if(statusBadge){
    statusBadge.innerText = m.status || 'Active'
    statusBadge.style.background = (m.status || 'Active') === 'Active' ? '#16a34a' : '#d97706'
  }

  const pLink = document.getElementById('infoPhoneLink')
  if(pLink) pLink.href = m.phone ? `tel:${m.phone.replace(/\s+/g,'')}` : '#'

  const eLink = document.getElementById('infoEmailLink')
  if(eLink) eLink.href = m.email ? `mailto:${m.email}` : '#'

  // Calculate payment history for this member
  const myConfirmed = confirmed.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Confirmed'}))
  const myPending = payments.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Pending'}))
  const myRejected = rejected.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Rejected'}))

  const totalConfirmed = myConfirmed.reduce((s, p) => s + (p.amount || 0), 0)
  const totalPending = myPending.reduce((s, p) => s + (p.amount || 0), 0)
  const totalCount = myConfirmed.length + myPending.length + myRejected.length

  setText('infoTotalPaid', totalConfirmed.toLocaleString() + " UGX")
  setText('infoPendingPaid', `🕒 Pending: ${totalPending.toLocaleString()} UGX`)
  setText('infoTxnCount', `${totalCount} transaction${totalCount===1?'':'s'}`)

  const allTxns = [...myPending, ...myConfirmed, ...myRejected].sort((a, b) => (b.id || 0) - (a.id || 0))
  const histEl = document.getElementById('infoPaymentHistory')
  if(histEl){
    if(allTxns.length === 0){
      histEl.innerHTML = '<div style="text-align:center;padding:12px;opacity:0.5;font-size:11px">No payment transactions found.</div>'
    } else {
      histEl.innerHTML = allTxns.map(p => {
        const isConf = p._status === 'Confirmed'
        const isRej = p._status === 'Rejected'
        const bg = isConf ? '#16a34a22;color:#4ade80' : isRej ? '#dc262622;color:#f87171' : '#f59e0b22;color:#fbbf24'
        const label = isConf ? '✅ Approved' : isRej ? '❌ Rejected' : '🕒 Pending'
        return `
          <div class="p-card" style="margin:6px 0;background:#070e21;border:1px solid #ffffff0f;padding:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">
              <div>
                <b style="font-size:12px">${p.transaction_id || 'TXN'}</b><br>
                <span style="font-size:10px;opacity:0.6">${p.date || '-'} • ${p.method}</span>
              </div>
              <div style="text-align:right">
                <div style="font-size:13px;font-weight:800;color:${isConf?'#4ade80':isRej?'#f87171':'#fbbf24'}">${(p.amount||0).toLocaleString()} UGX</div>
                <span style="font-size:9px;padding:2px 6px;border-radius:6px;font-weight:700;background:${bg}">${label}</span>
              </div>
            </div>
          </div>
        `
      }).join('')
    }
  }

  const modal = document.getElementById('memberInfoModal')
  if(modal) modal.classList.add('show')
}

function closeMemberInfoModal(){
  const modal = document.getElementById('memberInfoModal')
  if(modal) modal.classList.remove('show')
}

// --- AUTH & LOGIN ---
function memberLogin(){
  ensureMembers()
  const nameRaw = (document.getElementById('loginName')?.value || "").trim()
  const numRaw = (document.getElementById('loginNum')?.value || "").trim()
  const err = document.getElementById('loginError')

  if(!nameRaw && !numRaw){
    if(err) err.innerText = "Please enter your Full Name or Membership Number (e.g. Nakato Aisha or MEM-0001)."
    return
  }

  const nameLower = nameRaw.toLowerCase()
  const numUpper = numRaw.toUpperCase().replace(/\s+/g, '')

  // Find member matching either name, membership number, or both
  const m = members.find(x => {
    const mName = (x.name || "").toLowerCase()
    const mNum = (x.memNo || "").toUpperCase().replace(/\s+/g, '')
    const mPhone = (x.phone || "").replace(/\s+/g, '')

    // Match if both provided
    if(nameRaw && numRaw){
      return (mName.includes(nameLower) || nameLower.includes(mName)) &&
             (mNum === numUpper || mNum.endsWith(numUpper) || numUpper.endsWith(mNum))
    }
    // Match if only name provided
    if(nameRaw){
      return mName === nameLower || mName.includes(nameLower) || nameLower.includes(mName)
    }
    // Match if only membership number provided
    if(numRaw){
      return mNum === numUpper || mNum.endsWith(numUpper) || numUpper.endsWith(mNum) || mPhone.includes(numRaw)
    }
    return false
  })

  if(!m){
    if(err) {
      err.innerText = `Invalid Name or Membership Number. Try e.g. Nakato Aisha or MEM-0001.`
    }
    return
  }

  if(err) err.innerText = ""
  showMemberPortal(m)
}

function logout(){
  currentMember = null
  approvedOpen = false
  rejectedOpen = false
  document.getElementById('memberApp').style.display = 'none'
  document.getElementById('loginScreen').style.display = 'grid'
  const nameInput = document.getElementById('loginName')
  if(nameInput) nameInput.value = ''
  const numInput = document.getElementById('loginNum')
  if(numInput) numInput.value = ''
  const err = document.getElementById('loginError')
  if(err) err.innerText = ''
  const onboardLink = document.getElementById('onboardAccessLink')
  if(onboardLink) onboardLink.style.display = 'none'
}

function showMemberPortal(m){
  currentMember = m
  document.getElementById('loginScreen').style.display = 'none'
  document.getElementById('memberApp').style.display = 'block'

  const onboardLink = document.getElementById('onboardAccessLink')
  const allowedRoles = ['chairperson', 'treasurer', 'secretary', 'auditor']
  if(onboardLink) onboardLink.style.display = allowedRoles.includes((m.role || '').toLowerCase()) ? 'inline-block' : 'none'

  const avatar = document.getElementById('memberAvatar')
  if(avatar){
    avatar.innerText = m.init || m.name.slice(0,2).toUpperCase()
    avatar.style.background = m.color || '#2563eb'
  }

  setText('memberWelcomeName', m.name)
  setText('memberWelcomeSub', (m.memNo || 'MEM-0000') + ' • ' + (m.status || 'Active'))

  const badge = document.getElementById('detStatusBadge')
  if(badge){
    badge.innerText = m.status || 'Active'
    badge.style.background = m.status === 'Active' ? '#16a34a' : '#d97706'
  }

  const txnInput = document.getElementById('memPayTxn')
  if(txnInput) txnInput.value = generateMemTxn()
  updateMemberPayPreview()

  renderAccountDetail()
  renderDirectory()
}

function renderAccountDetail(){
  if(!currentMember) return
  const m = currentMember

  // Read filtered or all records from storage
  const { myPending, myConfirmed, myRejected } = getFilteredMyPayments()

  setText('detPhone', m.phone || '-')
  setText('detEmail', m.email || '-')
  setText('detMemNo', m.memNo || '-')
  setText('detJoined', m.joined || '-')

  // Confirmed total (unfiltered for overall account balance)
  const allConfirmed = confirmed.filter(p => p.member_name === m.name || p.phone === m.phone)
  const allPending = payments.filter(p => p.member_name === m.name || p.phone === m.phone)
  const confirmedTotal = allConfirmed.reduce((s, p) => s + (p.amount || 0), 0)
  const pendingTotal = allPending.reduce((s, p) => s + (p.amount || 0), 0)

  setText('detBalance', confirmedTotal.toLocaleString() + " UGX")
  setText('detPendingBalance', `🕒 Pending Approval: ${pendingTotal.toLocaleString()} UGX (${allPending.length} payment${allPending.length === 1 ? '' : 's'})`)

  setText('pendingCountBadge', `${myPending.length} Pending`)
  setText('approvedCountBadge', `${myConfirmed.length} Approved`)
  setText('rejectedCountBadge', `${myRejected.length} Rejected`)

  // 1. PENDING PAYMENTS (Displayed by default under card)
  const pendingListEl = document.getElementById('pendingList')
  if(pendingListEl){
    if(myPending.length === 0){
      pendingListEl.innerHTML = '<div style="text-align:center;padding:12px;opacity:0.5;font-size:12px">No pending payments currently. Make a payment above to submit for approval.</div>'
    } else {
      pendingListEl.innerHTML = myPending.map(p => `
        <div class="p-card" style="margin:8px 0;background:#0d182e;border:1px solid #f59e0b30">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
            <div>
              <b style="font-size:13px">${p.transaction_id || "TXN"}</b><br>
              <span style="font-size:10px;opacity:0.6">${p.date || "-"} • ${p.method}</span>
            </div>
            <div style="text-align:right">
              <div style="font-size:14px;font-weight:800;color:#fbbf24">${(p.amount || 0).toLocaleString()} UGX</div>
              <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:#f59e0b22;color:#fbbf24;font-weight:700">🕒 Pending Approval</span>
            </div>
          </div>
        </div>
      `).join('')
    }
  }

  // 2. APPROVED PAYMENTS (Hidden by default, shown when clicked)
  const approvedListEl = document.getElementById('approvedList')
  if(approvedListEl){
    if(myConfirmed.length === 0){
      approvedListEl.innerHTML = '<div style="text-align:center;padding:12px;opacity:0.5;font-size:12px">No approved payments recorded yet.</div>'
    } else {
      approvedListEl.innerHTML = myConfirmed.map(p => `
        <div class="p-card" style="margin:8px 0;background:#0d182e;border:1px solid #16a34a30">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
            <div>
              <b style="font-size:13px">${p.transaction_id || "TXN"}</b><br>
              <span style="font-size:10px;opacity:0.6">${p.date || "-"} • ${p.method}</span>
            </div>
            <div style="text-align:right">
              <div style="font-size:14px;font-weight:800;color:#4ade80">${(p.amount || 0).toLocaleString()} UGX</div>
              <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:#16a34a22;color:#4ade80;font-weight:700">✅ Approved</span>
            </div>
          </div>
        </div>
      `).join('')
    }
  }

  // 3. REJECTED PAYMENTS (Hidden by default, shown when clicked)
  const rejectedListEl = document.getElementById('rejectedList')
  if(rejectedListEl){
    if(myRejected.length === 0){
      rejectedListEl.innerHTML = '<div style="text-align:center;padding:12px;opacity:0.5;font-size:12px">No rejected payments.</div>'
    } else {
      rejectedListEl.innerHTML = myRejected.map(p => `
        <div class="p-card" style="margin:8px 0;background:#0d182e;border:1px solid #f8717130">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
            <div>
              <b style="font-size:13px">${p.transaction_id || "TXN"}</b><br>
              <span style="font-size:10px;opacity:0.6">${p.date || "-"} • ${p.method}</span>
            </div>
            <div style="text-align:right">
              <div style="font-size:14px;font-weight:800;color:#f87171">${(p.amount || 0).toLocaleString()} UGX</div>
              <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:#f8717122;color:#f87171;font-weight:700">❌ Rejected</span>
            </div>
          </div>
        </div>
      `).join('')
    }
  }
}

async function init(){
  try {
    const data = await loadSupabaseData()
    members = data.members
    payments = data.payments
    confirmed = data.confirmed
    rejected = data.rejected
  } catch(error) {
    reportSupabaseError(error)
  }
  const requestedId = Number(new URLSearchParams(window.location.search).get('id'))
  const requestedMember = members.find(member => member.id === requestedId)
  if(requestedMember){
    showMemberPortal(requestedMember)
    return
  }
  document.getElementById('loginScreen').style.display = 'grid'
  document.getElementById('memberApp').style.display = 'none'
}

setInterval(async () => {
  try {
    const data = await loadSupabaseData()
    members = data.members
    payments = data.payments
    confirmed = data.confirmed
    rejected = data.rejected
    if(currentMember && !document.querySelector('.modal.show')){
      currentMember = members.find(member => member.id === currentMember.id) || currentMember
      renderAccountDetail()
      renderDirectory()
    }
  } catch(error) {
    reportSupabaseError(error)
  }
}, 3000)

init()

// Global Window Bindings
window.downloadMyCSV = downloadMyCSV
window.applyMemberFilter = applyMemberFilter
window.clearMemberFilter = clearMemberFilter
window.openMemberInfo = openMemberInfo
window.closeMemberInfoModal = closeMemberInfoModal
window.renderDirectory = renderDirectory
window.toggleSection = toggleSection
window.setQuickAmount = setQuickAmount
window.refreshTxnId = refreshTxnId
window.selectMemberMethod = selectMemberMethod
window.submitMemberPayment = submitMemberPayment
window.memberLogin = memberLogin
window.logout = logout
