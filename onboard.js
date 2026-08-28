// ==========================================
// THE WEALTH BLUEPRINT - ONBOARD MEMBERS & DIRECTORY JS
// ==========================================

let payments = []
let members = []
let confirmed = []
let rejected = []

// Default member seeds if first visit
let selectedObMethod = "MTN Mobile Money"
let selectedQpMethod = "MTN Mobile Money"
let selectedMemberIdForDetail = null
let newlyOnboardedMember = null
let currentActiveTab = "onboard"
let isAdminUser = false

function refreshStorage(){
  return { payments, members, confirmed, rejected }
}

async function loadData(){
  try {
    const data = await loadSupabaseData()
    members = data.members
    payments = data.payments
    confirmed = data.confirmed
    rejected = data.rejected
    updateOverallStats()
  } catch(error) {
    reportSupabaseError(error)
  }
}

setInterval(async () => {
  await loadData()
  if(document.querySelector('.modal.show')) return
  if(currentActiveTab === 'directory') renderGroupDirectory()
  if(currentActiveTab === 'ledger') renderGroupLedger()
}, 3000)

function setText(id, val){
  const el = document.getElementById(id)
  if(el) el.innerText = val
}

function generateTxnId(){
  return 'TXN-' + Math.floor(100000 + Math.random() * 900000) + '-UG'
}

function getRandomColor(){
  const palette = ["#2563eb", "#8b5cf6", "#10b981", "#ec4899", "#f59e0b", "#06b6d4", "#6366f1", "#14b8a6", "#e11d48"]
  return palette[Math.floor(Math.random() * palette.length)]
}

function getInitials(name){
  if(!name) return "??"
  return name.trim().split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase() || "??"
}

function nextMemNo(){
  refreshStorage()
  const max = members.reduce((mx, m) => {
    const n = parseInt((m.memNo || "MEM-0000").split("-")[1] || "0", 10)
    return Math.max(mx, isNaN(n) ? 0 : n)
  }, 0)
  return "MEM-" + String(max + 1).padStart(4, "0")
}

// ==========================================
// TAB SWITCHING & STATS
// ==========================================
function switchOnboardTab(tab){
  currentActiveTab = tab
  const vOnboard = document.getElementById('viewOnboardTab')
  const vDir = document.getElementById('viewDirectoryTab')
  const vLed = document.getElementById('viewLedgerTab')

  const bOnboard = document.getElementById('tabBtnOnboard')
  const bDir = document.getElementById('tabBtnDirectory')
  const bLed = document.getElementById('tabBtnLedger')

  if(vOnboard) vOnboard.style.display = tab === 'onboard' ? 'block' : 'none'
  if(vDir) vDir.style.display = tab === 'directory' ? 'block' : 'none'
  if(vLed) vLed.style.display = tab === 'ledger' ? 'block' : 'none'

  if(bOnboard) bOnboard.classList.toggle('active', tab === 'onboard')
  if(bDir) bDir.classList.toggle('active', tab === 'directory')
  if(bLed) bLed.classList.toggle('active', tab === 'ledger')

  updateOverallStats()

  if(tab === 'directory'){
    renderGroupDirectory()
  } else if(tab === 'ledger'){
    populateLedgerMemberFilter()
    renderGroupLedger()
  }
}

function updateOverallStats(){
  refreshStorage()
  setText('statTotalMembers', members.length)
  setText('tabBadgeMemCount', members.length)
  const activeCount = members.filter(m => (m.status || 'Active') === 'Active').length
  setText('statActiveMembers', `${activeCount} Active Member${activeCount===1?'':'s'}`)

  const totalConfirmed = confirmed.reduce((sum, p) => sum + (p.amount || 0), 0)
  setText('statConfirmedFund', totalConfirmed.toLocaleString() + " UGX")
  setText('statConfirmedCount', `${confirmed.length} Confirmed payment${confirmed.length===1?'':'s'}`)

  const totalPending = payments.reduce((sum, p) => sum + (p.amount || 0), 0)
  setText('statPendingCount', payments.length)
  setText('statPendingTotal', totalPending.toLocaleString() + " UGX")
}

// ==========================================
// ONBOARD FORM LOGIC
// ==========================================
function selectObMethod(n, method){
  selectedObMethod = method
  for(let i = 1; i <= 4; i++){
    const el = document.getElementById('obMth' + i)
    if(el) el.classList.toggle('active', i === n)
  }
  updateLivePreview()
}

function setObQuickAmount(val){
  const el = document.getElementById('obPayAmount')
  if(el){
    el.value = val > 0 ? val : ''
    updateLivePreview()
  }
}

function updateLivePreview(){
  const name = (document.getElementById('obName')?.value || "").trim()
  const phone = (document.getElementById('obPhone')?.value || "").trim()
  const email = (document.getElementById('obEmail')?.value || "").trim()
  const memNo = (document.getElementById('obMemNo')?.value || "").trim() || nextMemNo()
  const status = document.getElementById('obStatus')?.value || "Active"
  const role = isAdminUser ? document.getElementById('obRole')?.value || "Member" : "Member"
  const joined = document.getElementById('obJoined')?.value || new Date().toISOString().slice(0,10)
  const amount = parseInt(document.getElementById('obPayAmount')?.value || "0", 10) || 0

  setText('prevName', name || "Member Full Name")
  setText('prevRole', role === 'Member' ? 'General Member' : role)
  setText('prevMemNo', memNo)
  setText('prevPhone', phone || "Phone +256...")
  setText('prevEmail', email || "Email address")
  setText('prevJoined', joined)
  setText('prevDeposit', amount > 0 ? `${amount.toLocaleString()} UGX (${selectedObMethod})` : "0 UGX (No deposit)")

  const initEl = document.getElementById('prevInit')
  if(initEl){
    initEl.innerText = getInitials(name || "WB")
  }

  const badgeEl = document.getElementById('prevStatusBadge')
  if(badgeEl){
    badgeEl.innerText = status
    badgeEl.style.background = status === 'Active' ? '#16a34a' : '#d97706'
  }
}

async function submitOnboardMember(){
  refreshStorage()
  const name = (document.getElementById('obName')?.value || "").trim()
  const phone = (document.getElementById('obPhone')?.value || "").trim()
  const email = (document.getElementById('obEmail')?.value || "").trim()
  let memNo = (document.getElementById('obMemNo')?.value || "").trim()
  const status = document.getElementById('obStatus')?.value || "Active"
  const role = isAdminUser ? document.getElementById('obRole')?.value || "Member" : "Member"
  const joinedRaw = document.getElementById('obJoined')?.value || new Date().toISOString().slice(0,10)
  const notes = (document.getElementById('obNotes')?.value || "").trim()

  const amount = parseInt(document.getElementById('obPayAmount')?.value || "0", 10) || 0
  const payStatus = "Pending"
  let txnId = (document.getElementById('obPayTxn')?.value || "").trim()

  if(!name){
    alert("Please enter the member's full name.")
    document.getElementById('obName')?.focus()
    return
  }
  if(!phone){
    alert("Please enter a contact phone number.")
    document.getElementById('obPhone')?.focus()
    return
  }

  if(!memNo){
    memNo = nextMemNo()
  }

  // Check if membership number already taken by another member
  const dup = members.find(m => (m.memNo || "").toUpperCase() === memNo.toUpperCase())
  if(dup){
    memNo = nextMemNo()
  }

  const formattedJoined = new Date(joinedRaw).toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'})
  const memberColor = getRandomColor()
  const memberInit = getInitials(name)

  const newMember = {
    id: Date.now(),
    name,
    phone,
    email: email || "",
    status,
    role,
    joined: formattedJoined,
    color: memberColor,
    init: memberInit,
    memNo,
    notes: notes || ""
  }

  const supabaseWrites = [createMember(newMember)]

  // Save member
  members.unshift(newMember)

  // If initial deposit was entered, record transaction
  let newTxn = null
  if(amount > 0){
    if(!txnId) txnId = generateTxnId()
    newTxn = {
      id: Date.now() + 1,
      member_name: name,
      phone,
      amount,
      method: selectedObMethod,
      transaction_id: txnId,
      color: memberColor,
      init: memberInit,
      date: joinedRaw || new Date().toISOString().slice(0,10)
    }

    payments.unshift(newTxn)
    supabaseWrites.push(createPayment({...newTxn, status: payStatus}))
  }

  try {
    await Promise.all(supabaseWrites)
    await loadData()
  } catch(error) {
    members = members.filter(member => member.id !== newMember.id)
    if(newTxn) payments = payments.filter(payment => payment.id !== newTxn.id)
    reportSupabaseError(error)
    return
  }
  updateOverallStats()

  // Store newly onboarded member for success modal
  newlyOnboardedMember = newMember
  showOnboardSuccessModal(newMember, amount, payStatus)

  // Reset form
  resetOnboardForm()
}

function resetOnboardForm(){
  const nameEl = document.getElementById('obName')
  if(nameEl) nameEl.value = ''
  const phoneEl = document.getElementById('obPhone')
  if(phoneEl) phoneEl.value = ''
  const emailEl = document.getElementById('obEmail')
  if(emailEl) emailEl.value = ''
  const memNoEl = document.getElementById('obMemNo')
  if(memNoEl) memNoEl.value = nextMemNo()
  const statusEl = document.getElementById('obStatus')
  if(statusEl) statusEl.value = 'Active'
  const roleEl = document.getElementById('obRole')
  if(roleEl) roleEl.value = 'Member'
  const joinedEl = document.getElementById('obJoined')
  if(joinedEl) joinedEl.value = new Date().toISOString().slice(0,10)
  const notesEl = document.getElementById('obNotes')
  if(notesEl) notesEl.value = ''
  const amtEl = document.getElementById('obPayAmount')
  if(amtEl) amtEl.value = ''
  const txnEl = document.getElementById('obPayTxn')
  if(txnEl) txnEl.value = generateTxnId()

  selectedObMethod = "MTN Mobile Money"
  for(let i=1;i<=4;i++){
    const el = document.getElementById('obMth'+i)
    if(el) el.classList.toggle('active', i===1)
  }

  updateLivePreview()
}

// ==========================================
// GROUP DIRECTORY & MEMBER DETAILS
// ==========================================
function clearDirFilters(){
  const s = document.getElementById('dirSearch')
  if(s) s.value = ''
  const st = document.getElementById('dirFilterStatus')
  if(st) st.value = ''
  const sort = document.getElementById('dirSort')
  if(sort) sort.value = 'newest'
  renderGroupDirectory()
}

function renderGroupDirectory(){
  refreshStorage()
  const q = (document.getElementById('dirSearch')?.value || "").trim().toLowerCase()
  const statusFilter = document.getElementById('dirFilterStatus')?.value || ""
  const sortOrder = document.getElementById('dirSort')?.value || "newest"

  // Compute payment stats per member
  const membersWithStats = members.map(m => {
    const myConfirmed = confirmed.filter(p => p.member_name === m.name || p.phone === m.phone)
    const myPending = payments.filter(p => p.member_name === m.name || p.phone === m.phone)
    const myRejected = rejected.filter(p => p.member_name === m.name || p.phone === m.phone)

    const totalConfirmed = myConfirmed.reduce((s, p) => s + (p.amount || 0), 0)
    const totalPending = myPending.reduce((s, p) => s + (p.amount || 0), 0)
    const txnCount = myConfirmed.length + myPending.length + myRejected.length

    return {
      ...m,
      totalConfirmed,
      totalPending,
      txnCount,
      confirmedPays: myConfirmed,
      pendingPays: myPending,
      rejectedPays: myRejected
    }
  })

  // Filter
  let filtered = membersWithStats.filter(m => {
    if(statusFilter && (m.status || 'Active') !== statusFilter) return false
    if(q){
      const matchName = (m.name || "").toLowerCase().includes(q)
      const matchPhone = (m.phone || "").toLowerCase().includes(q)
      const matchEmail = (m.email || "").toLowerCase().includes(q)
      const matchMemNo = (m.memNo || "").toLowerCase().includes(q)
      const matchRole = (m.role || "").toLowerCase().includes(q)
      if(!matchName && !matchPhone && !matchEmail && !matchMemNo && !matchRole) return false
    }
    return true
  })

  // Sort
  if(sortOrder === 'highest_paid'){
    filtered.sort((a, b) => b.totalConfirmed - a.totalConfirmed)
  } else if(sortOrder === 'name_asc'){
    filtered.sort((a, b) => (a.name || "").localeCompare(b.name || ""))
  } else if(sortOrder === 'mem_no'){
    filtered.sort((a, b) => (a.memNo || "").localeCompare(b.memNo || ""))
  } else {
    // Newest
    filtered.sort((a, b) => (b.id || 0) - (a.id || 0))
  }

  const sumEl = document.getElementById('dirFilterSummary')
  if(sumEl){
    sumEl.innerText = `Showing ${filtered.length} of ${members.length} member${members.length===1?'':'s'}` + (q ? ` matching "${q}"` : '')
  }

  const container = document.getElementById('groupMembersList')
  if(!container) return

  if(filtered.length === 0){
    container.innerHTML = `
      <div style="text-align:center;padding:30px;background:#0d182e;border-radius:14px;border:1px dashed #ffffff20;grid-column:1/-1">
        <div style="font-size:28px">🔍</div>
        <b style="font-size:14px;margin-top:6px;display:block">No Group Members Found</b>
        <p style="font-size:12px;opacity:0.6;margin-top:4px">No members matched your search criteria.</p>
        <button class="btn-green" onclick="clearDirFilters()" style="width:auto;padding:8px 16px;margin-top:12px;font-size:12px">Clear Filters</button>
      </div>`
    return
  }

  container.innerHTML = filtered.map(m => `
    <div class="member-item-card" onclick="openMemberDetailsModal(${m.id})">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="init" style="background:${m.color || '#2563eb'};width:44px;height:44px;font-size:15px">${m.init || getInitials(m.name)}</div>
            <div>
              <b style="font-size:14px;color:white;cursor:pointer" onclick="event.stopPropagation();openMemberDetailsModal(${m.id})">${m.name}</b><br>
              <span style="font-size:10px;background:#2563eb25;color:#93c5fd;padding:2px 6px;border-radius:6px;font-weight:700">${m.role || 'Member'}</span>
              <span style="font-size:10px;font-weight:700;color:#facc15;margin-left:4px">${m.memNo || '-'}</span>
            </div>
          </div>
          <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:${(m.status||'Active')==='Active'?'#16a34a22;color:#4ade80':'#f59e0b22;color:#fbbf24'};font-weight:700">${m.status || 'Active'}</span>
        </div>

        <div class="p-grid" style="margin-top:12px">
          <div><span class="p-label">📞 Phone</span><div class="p-val">${m.phone || '-'}</div></div>
          <div><span class="p-label">✉️ Email</span><div class="p-val">${m.email || 'None'}</div></div>
          <div><span class="p-label">📅 Joined</span><div class="p-val">${m.joined || '-'}</div></div>
          <div><span class="p-label">Transactions</span><div class="p-val">${m.txnCount} record${m.txnCount===1?'':'s'}</div></div>
        </div>

        <div style="background:#070e21;border:1px solid #16a34a30;border-radius:10px;padding:10px;margin-top:10px;display:flex;justify-content:space-between;align-items:center">
          <div>
            <span class="p-label" style="color:#4ade80">Approved Contributions</span>
            <div style="font-size:14px;font-weight:800;color:#4ade80">${m.totalConfirmed.toLocaleString()} UGX</div>
          </div>
          ${m.totalPending > 0 ? `
            <div style="text-align:right">
              <span class="p-label" style="color:#fbbf24">Pending</span>
              <div style="font-size:11px;font-weight:700;color:#fbbf24">${m.totalPending.toLocaleString()} UGX</div>
            </div>` : ''}
        </div>
      </div>

      <div style="display:flex;gap:6px;margin-top:12px" onclick="event.stopPropagation()">
        <button onclick="openMemberDetailsModal(${m.id})" style="flex:1;background:#1e3a8a;color:white;border:none;padding:9px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer">👁️ Details & History</button>
        <button onclick="loginAsSpecificMember(${m.id})" style="background:#0f1c35;color:#93c5fd;border:1px solid #3b82f640;padding:9px 10px;border-radius:8px;font-size:11px;cursor:pointer" title="Open Member Portal">🔑</button>
      </div>
    </div>
  `).join('')
}

// ==========================================
// MEMBER DETAILS & PAYMENT HISTORY MODAL
// ==========================================
let currentModalMemberTransactions = []

function openMemberDetailsModal(id){
  refreshStorage()
  const m = members.find(x => x.id === id)
  if(!m) return
  selectedMemberIdForDetail = id

  setText('mdName', m.name)
  setText('mdRoleBadge', m.role || 'General Member')
  const roleSelect = document.getElementById('mdRoleSelect')
  if(roleSelect) roleSelect.value = m.role || 'Member'
  setText('mdMemNo', m.memNo || '-')
  setText('mdPhone', m.phone || '-')
  setText('mdEmail', m.email || 'None provided')
  setText('mdJoined', m.joined || '-')
  setText('mdNotes', m.notes || 'None')

  const phoneLink = document.getElementById('mdPhoneLink')
  if(phoneLink) phoneLink.href = m.phone ? `tel:${m.phone.replace(/\s+/g,'')}` : '#'
  const emailLink = document.getElementById('mdEmailLink')
  if(emailLink) emailLink.href = m.email ? `mailto:${m.email}` : '#'

  const initEl = document.getElementById('mdInit')
  if(initEl){
    initEl.innerText = m.init || getInitials(m.name)
    initEl.style.background = m.color || '#2563eb'
  }

  const badgeEl = document.getElementById('mdStatusBadge')
  if(badgeEl){
    badgeEl.innerText = m.status || 'Active'
    badgeEl.style.background = (m.status || 'Active') === 'Active' ? '#16a34a' : '#d97706'
  }

  // Get all payments for this member
  const myConfirmed = confirmed.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Confirmed'}))
  const myPending = payments.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Pending'}))
  const myRejected = rejected.filter(p => p.member_name === m.name || p.phone === m.phone).map(p => ({...p, _status: 'Rejected'}))

  const totalPaid = myConfirmed.reduce((s, p) => s + (p.amount || 0), 0)
  const pendingPaid = myPending.reduce((s, p) => s + (p.amount || 0), 0)
  const totalCount = myConfirmed.length + myPending.length + myRejected.length

  setText('mdTotalPaid', totalPaid.toLocaleString() + " UGX")
  setText('mdPendingPaid', `🕒 Pending: ${pendingPaid.toLocaleString()} UGX (${myPending.length})`)
  setText('mdTxnCount', `${totalCount} total transaction${totalCount===1?'':'s'}`)

  // Combine and sort newest first
  currentModalMemberTransactions = [...myPending, ...myConfirmed, ...myRejected].sort((a, b) => (b.id || 0) - (a.id || 0))

  const searchInput = document.getElementById('mdSearchHistory')
  if(searchInput) searchInput.value = ''

  renderMemberHistoryList(currentModalMemberTransactions)

  const modal = document.getElementById('memberDetailsModal')
  if(modal) modal.classList.add('show')
}

function renderMemberHistoryList(list){
  const container = document.getElementById('mdHistoryList')
  if(!container) return

  if(list.length === 0){
    container.innerHTML = '<div style="text-align:center;padding:18px;opacity:0.5;font-size:12px">No payment transactions recorded for this member yet.</div>'
    return
  }

  container.innerHTML = list.map(p => {
    const isConf = p._status === 'Confirmed'
    const isRej = p._status === 'Rejected'
    const badgeStyle = isConf ? 'background:#16a34a22;color:#4ade80' : isRej ? 'background:#dc262622;color:#f87171' : 'background:#f59e0b22;color:#fbbf24'
    const statusLabel = isConf ? '✅ Approved' : isRej ? '❌ Rejected' : '🕒 Pending'
    const methodIcon = (p.method||'').includes('MTN') ? '📱' : (p.method||'').includes('Airtel') ? '📱' : (p.method||'').includes('Bank') ? '🏦' : '💵'

    return `
      <div class="p-card" style="margin:6px 0;background:#070e21;border:1px solid #ffffff10">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div>
            <b style="font-size:12px;color:white">${p.transaction_id || 'TXN-REF'}</b><br>
            <span style="font-size:10px;opacity:0.6">${p.date || '-'} • ${methodIcon} ${p.method || 'Cash'}</span>
          </div>
          <div style="text-align:right">
            <div style="font-size:13px;font-weight:800;color:${isConf?'#4ade80':isRej?'#f87171':'#fbbf24'}">${(p.amount||0).toLocaleString()} UGX</div>
            <span style="font-size:10px;padding:2px 6px;border-radius:6px;font-weight:700;${badgeStyle}">${statusLabel}</span>
          </div>
        </div>
      </div>`
  }).join('')
}

function filterMemberHistoryModal(){
  const q = (document.getElementById('mdSearchHistory')?.value || "").trim().toLowerCase()
  if(!q){
    renderMemberHistoryList(currentModalMemberTransactions)
    return
  }
  const filtered = currentModalMemberTransactions.filter(p => {
    return (p.transaction_id || "").toLowerCase().includes(q) ||
           (p.method || "").toLowerCase().includes(q) ||
           (p.date || "").toLowerCase().includes(q) ||
           (p._status || "").toLowerCase().includes(q) ||
           String(p.amount || "").includes(q)
  })
  renderMemberHistoryList(filtered)
}

function closeMemberDetailsModal(){
  const modal = document.getElementById('memberDetailsModal')
  if(modal) modal.classList.remove('show')
}

function saveMemberRole(){
  if(!isAdminUser || !selectedMemberIdForDetail) return
  const member = members.find(m => m.id === selectedMemberIdForDetail)
  const role = document.getElementById('mdRoleSelect')?.value
  if(!member || !role) return
  member.role = role
  updateMember(member.id, { role }).catch(reportSupabaseError)
  setText('mdRoleBadge', role === 'Member' ? 'General Member' : role)
  renderGroupDirectory()
  alert(`${member.name}'s group role was updated to ${role}.`)
}

// ==========================================
// ADD PAYMENT MODAL FOR MEMBER
// ==========================================
function openAddPaymentForMember(memberId){
  refreshStorage()
  const sel = document.getElementById('quickPayMember')
  if(sel){
    sel.innerHTML = members.map(m => `<option value="${m.id}" ${m.id === memberId ? 'selected' : ''}>${m.name} (${m.memNo || 'ID'})</option>`).join('')
  }
  const amtInput = document.getElementById('quickPayAmount')
  if(amtInput) amtInput.value = ''
  const txnInput = document.getElementById('quickPayTxn')
  if(txnInput) txnInput.value = generateTxnId()

  selectedQpMethod = "MTN Mobile Money"
  for(let i=1;i<=4;i++){
    const el = document.getElementById('qpMth'+i)
    if(el) el.classList.toggle('active', i===1)
  }

  updateQuickPayPreview()
  const modal = document.getElementById('addPayModal')
  if(modal) modal.classList.add('show')
}

function openAddPaymentForSelected(){
  if(selectedMemberIdForDetail){
    closeMemberDetailsModal()
    openAddPaymentForMember(selectedMemberIdForDetail)
  }
}

function selectQuickPayMethod(n, method){
  selectedQpMethod = method
  for(let i=1;i<=4;i++){
    const el = document.getElementById('qpMth'+i)
    if(el) el.classList.toggle('active', i===n)
  }
  updateQuickPayPreview()
}

function setQuickPayAmount(val){
  const el = document.getElementById('quickPayAmount')
  if(el){
    el.value = val
    updateQuickPayPreview()
  }
}

function updateQuickPayPreview(){
  const sel = document.getElementById('quickPayMember')
  const mId = parseInt(sel?.value || "0", 10)
  const m = members.find(x => x.id === mId)
  const amt = parseInt(document.getElementById('quickPayAmount')?.value || "0", 10) || 0
  const status = document.getElementById('quickPayStatus')?.value || "Confirmed"
  const prev = document.getElementById('quickPayPreview')
  if(!prev) return

  if(!m){
    prev.innerHTML = 'Select a member first'
    return
  }
  if(amt <= 0){
    prev.innerHTML = `<b>${m.name}</b> (${m.memNo || 'MEM'})<br>Enter amount to preview payment`
    return
  }

  prev.innerHTML = `
    <b>${m.name}</b> • <span style="color:#facc15">${m.memNo || ''}</span><br>
    Amount: <b style="color:#4ade80">${amt.toLocaleString()} UGX</b> via <b>${selectedQpMethod}</b><br>
    Status: <b>${status === 'Confirmed' ? '✅ Confirmed' : '🕒 Pending Approval'}</b>
  `
}

async function submitQuickPayment(){
  refreshStorage()
  const sel = document.getElementById('quickPayMember')
  const mId = parseInt(sel?.value || "0", 10)
  const m = members.find(x => x.id === mId)
  const amt = parseInt(document.getElementById('quickPayAmount')?.value || "0", 10) || 0
  const status = document.getElementById('quickPayStatus')?.value || "Confirmed"
  let txnId = (document.getElementById('quickPayTxn')?.value || "").trim()

  if(!m){
    alert("Please select a group member.")
    return
  }
  if(amt <= 0){
    alert("Please enter a valid contribution amount.")
    return
  }
  if(!txnId) txnId = generateTxnId()

  const newTxn = {
    id: Date.now(),
    member_name: m.name,
    phone: m.phone,
    amount: amt,
    method: selectedQpMethod,
    transaction_id: txnId,
    color: m.color || getRandomColor(),
    init: m.init || getInitials(m.name),
    date: new Date().toISOString().slice(0,10)
  }

  if(status === 'Confirmed'){
    confirmed.unshift(newTxn)
  } else {
    payments.unshift(newTxn)
  }

  createPayment({...newTxn, status}).catch(reportSupabaseError)
  closeAddPayModal()
  updateOverallStats()

  if(currentActiveTab === 'directory') renderGroupDirectory()
  if(currentActiveTab === 'ledger') renderGroupLedger()

  alert(`Payment of ${amt.toLocaleString()} UGX saved for ${m.name}!`)
}

function closeAddPayModal(){
  const modal = document.getElementById('addPayModal')
  if(modal) modal.classList.remove('show')
}

// ==========================================
// GROUP PAYMENT HISTORY LEDGER
// ==========================================
function populateLedgerMemberFilter(){
  refreshStorage()
  const sel = document.getElementById('ledMemberFilter')
  if(!sel) return
  const curVal = sel.value
  sel.innerHTML = '<option value="">All Group Members</option>' + members.map(m => `<option value="${m.name}" ${m.name === curVal ? 'selected' : ''}>${m.name} (${m.memNo || '-'})</option>`).join('')
}

function clearLedgerFilters(){
  const s = document.getElementById('ledSearch')
  if(s) s.value = ''
  const m = document.getElementById('ledMemberFilter')
  if(m) m.value = ''
  const st = document.getElementById('ledStatusFilter')
  if(st) st.value = ''
  renderGroupLedger()
}

function renderGroupLedger(){
  refreshStorage()
  const q = (document.getElementById('ledSearch')?.value || "").trim().toLowerCase()
  const memberFilter = document.getElementById('ledMemberFilter')?.value || ""
  const statusFilter = document.getElementById('ledStatusFilter')?.value || ""

  const allTxns = [
    ...payments.map(p => ({...p, _status: 'Pending'})),
    ...confirmed.map(p => ({...p, _status: 'Confirmed'})),
    ...rejected.map(p => ({...p, _status: 'Rejected'}))
  ].sort((a, b) => (b.id || 0) - (a.id || 0))

  const filtered = allTxns.filter(p => {
    if(statusFilter && p._status !== statusFilter) return false
    if(memberFilter && (p.member_name || "").toLowerCase() !== memberFilter.toLowerCase()) return false
    if(q){
      const matchName = (p.member_name || "").toLowerCase().includes(q)
      const matchTxn = (p.transaction_id || "").toLowerCase().includes(q)
      const matchPhone = (p.phone || "").toLowerCase().includes(q)
      const matchMethod = (p.method || "").toLowerCase().includes(q)
      if(!matchName && !matchTxn && !matchPhone && !matchMethod) return false
    }
    return true
  })

  const totalFilteredAmt = filtered.reduce((s, p) => s + (p.amount || 0), 0)
  const confirmedList = filtered.filter(p => p._status === 'Confirmed')
  const pendingList = filtered.filter(p => p._status === 'Pending')

  const confirmedAmt = confirmedList.reduce((s, p) => s + (p.amount || 0), 0)
  const pendingAmt = pendingList.reduce((s, p) => s + (p.amount || 0), 0)

  setText('ledTotalAmount', totalFilteredAmt.toLocaleString() + " UGX")
  setText('ledConfirmedTotal', confirmedAmt.toLocaleString() + " UGX")
  setText('ledConfirmedCount', confirmedList.length)
  setText('ledPendingTotal', pendingAmt.toLocaleString() + " UGX")
  setText('ledPendingCount', pendingList.length)

  const container = document.getElementById('groupLedgerList')
  if(!container) return

  if(filtered.length === 0){
    container.innerHTML = '<div style="text-align:center;padding:24px;opacity:0.5;font-size:12px">No transactions match the selected filters.</div>'
    return
  }

  container.innerHTML = filtered.map(p => {
    const isConf = p._status === 'Confirmed'
    const isRej = p._status === 'Rejected'
    const badgeStyle = isConf ? 'background:#16a34a22;color:#4ade80' : isRej ? 'background:#dc262622;color:#f87171' : 'background:#f59e0b22;color:#fbbf24'
    const statusLabel = isConf ? '✅ Approved' : isRej ? '❌ Rejected' : '🕒 Pending'
    const methodIcon = (p.method||'').includes('MTN') ? '📱' : (p.method||'').includes('Airtel') ? '📱' : (p.method||'').includes('Bank') ? '🏦' : '💵'

    return `
      <div class="p-card" style="margin:8px 0;background:#0d182e;border:1px solid #ffffff10">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="init" style="background:${p.color || '#2563eb'};width:38px;height:38px;font-size:13px">${p.init || getInitials(p.member_name)}</div>
            <div>
              <b style="font-size:13px;color:white">${p.member_name}</b><br>
              <span style="font-size:11px;opacity:0.6">${p.phone || '-'} • ${p.date || '-'}</span>
            </div>
          </div>
          <div style="text-align:right">
            <div style="font-size:14px;font-weight:800;color:${isConf?'#4ade80':isRej?'#f87171':'#fbbf24'}">${(p.amount||0).toLocaleString()} UGX</div>
            <div style="margin-top:2px">
              <span style="font-size:10px;padding:2px 8px;border-radius:6px;font-weight:700;${badgeStyle}">${statusLabel}</span>
            </div>
          </div>
        </div>
        <div class="p-grid" style="margin-top:8px;background:#070e21">
          <div><span class="p-label">Method</span><div class="p-val">${methodIcon} ${p.method || 'Cash'}</div></div>
          <div><span class="p-label">Txn ID</span><div class="p-val">${p.transaction_id || '-'}</div></div>
        </div>
      </div>`
  }).join('')
}

// ==========================================
// CSV EXPORTS
// ==========================================
function downloadCSVFile(filename, rows){
  const esc = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`
  const csv = rows.map(r => r.map(esc).join(",")).join("\r\n")
  const blob = new Blob(["\uFEFF" + csv], {type: "text/csv;charset=utf-8;"})
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function exportAllMembersCSV(){
  refreshStorage()
  if(members.length === 0){
    alert("No members to export.")
    return
  }

  const rows = [["Membership No", "Full Name", "Role", "Phone", "Email", "Status", "Joined Date", "Approved Contributions (UGX)", "Pending Approvals (UGX)", "Notes"]]
  members.forEach(m => {
    const myConfirmed = confirmed.filter(p => p.member_name === m.name || p.phone === m.phone)
    const myPending = payments.filter(p => p.member_name === m.name || p.phone === m.phone)
    const totalConfirmed = myConfirmed.reduce((s, p) => s + (p.amount || 0), 0)
    const totalPending = myPending.reduce((s, p) => s + (p.amount || 0), 0)

    rows.push([
      m.memNo || "",
      m.name || "",
      m.role || "Member",
      m.phone || "",
      m.email || "",
      m.status || "Active",
      m.joined || "",
      totalConfirmed,
      totalPending,
      m.notes || ""
    ])
  })

  downloadCSVFile(`wealth_blueprint_members_${new Date().toISOString().slice(0,10)}.csv`, rows)
}

function exportGroupLedgerCSV(){
  refreshStorage()
  const allTxns = [
    ...payments.map(p => ({...p, _status: 'Pending'})),
    ...confirmed.map(p => ({...p, _status: 'Confirmed'})),
    ...rejected.map(p => ({...p, _status: 'Rejected'}))
  ].sort((a, b) => (b.id || 0) - (a.id || 0))

  if(allTxns.length === 0){
    alert("No transaction records to export.")
    return
  }

  const rows = [["Member Name", "Phone", "Amount (UGX)", "Method", "Transaction ID", "Date", "Status"]]
  allTxns.forEach(p => {
    rows.push([
      p.member_name || "",
      p.phone || "",
      p.amount || 0,
      p.method || "",
      p.transaction_id || "",
      p.date || "",
      p._status
    ])
  })

  downloadCSVFile(`wealth_blueprint_ledger_${new Date().toISOString().slice(0,10)}.csv`, rows)
}

function exportSingleMemberCSV(){
  if(!selectedMemberIdForDetail) return
  refreshStorage()
  const m = members.find(x => x.id === selectedMemberIdForDetail)
  if(!m) return

  if(currentModalMemberTransactions.length === 0){
    alert("No payments recorded for this member.")
    return
  }

  const rows = [["Member Name", "Membership No", "Date", "Amount (UGX)", "Method", "Transaction ID", "Status"]]
  currentModalMemberTransactions.forEach(p => {
    rows.push([
      m.name,
      m.memNo || "",
      p.date || "",
      p.amount || 0,
      p.method || "",
      p.transaction_id || "",
      p._status
    ])
  })

  const cleanName = (m.name || "member").replace(/[^a-zA-Z0-9_-]/g, '_')
  downloadCSVFile(`statement_${cleanName}_${new Date().toISOString().slice(0,10)}.csv`, rows)
}

// ==========================================
// SUCCESS MODAL & MEMBER LOGIN SHORTCUTS
// ==========================================
function showOnboardSuccessModal(member, depositAmount, depositStatus){
  setText('sucName', member.name)
  setText('sucMemNo', member.memNo)
  setText('sucPhone', member.phone)
  setText('sucRole', member.role || 'General Member')
  setText('sucDeposit', depositAmount > 0 ? `${depositAmount.toLocaleString()} UGX (${depositStatus})` : "None")

  const badgeEl = document.getElementById('sucStatus')
  if(badgeEl){
    badgeEl.innerText = member.status || 'Active'
    badgeEl.style.background = (member.status || 'Active') === 'Active' ? '#16a34a' : '#d97706'
  }

  const modal = document.getElementById('onboardSuccessModal')
  if(modal) modal.classList.add('show')
}

function closeOnboardSuccessModal(){
  const modal = document.getElementById('onboardSuccessModal')
  if(modal) modal.classList.remove('show')
}

function viewOnboardedMemberDetails(){
  closeOnboardSuccessModal()
  if(newlyOnboardedMember){
    switchOnboardTab('directory')
    openMemberDetailsModal(newlyOnboardedMember.id)
  }
}

function loginAsNewlyOnboardedMember(){
  if(newlyOnboardedMember){
    loginAsSpecificMember(newlyOnboardedMember.id)
  }
}

function loginAsSelectedMember(){
  if(selectedMemberIdForDetail){
    loginAsSpecificMember(selectedMemberIdForDetail)
  }
}

function loginAsSpecificMember(id){
  refreshStorage()
  const m = members.find(x => x.id === id)
  if(!m) return
  // Store active member session
  // Redirect to member portal
  window.location.href = `member.html?id=${encodeURIComponent(m.id)}`
}

function logoutOnboard(){
  window.location.href = "member.html"
}

function canAccessOnboarding(member){
  const allowedRoles = ['chairperson', 'treasurer', 'secretary', 'auditor']
  return member && allowedRoles.includes((member.role || '').toLowerCase())
}

async function onboardMemberLogin(){
  if(!members.length) await loadData()
  const name = (document.getElementById('onboardLoginName')?.value || '').trim().toLowerCase()
  const number = (document.getElementById('onboardLoginNum')?.value || '').trim().toUpperCase().replace(/\s+/g, '')
  const error = document.getElementById('onboardLoginError')
  const member = members.find(m => {
    const memberName = (m.name || '').toLowerCase()
    const memberNumber = (m.memNo || '').toUpperCase().replace(/\s+/g, '')
    return memberName === name && memberNumber === number
  })
  if(!canAccessOnboarding(member)){
    if(error) error.innerText = 'Only the Chairperson, Treasurer, Secretary, or Auditor can sign in here.'
    return
  }
  isAdminUser = true
  initOnboardPage()
}

// ==========================================
// PAGE INITIALIZATION
// ==========================================
function initOnboardPage(){
  const hasOnboardingAccess = isAdminUser
  const loginScreen = document.getElementById('onboardLoginScreen')
  const app = document.getElementById('onboardApp')
  if(!hasOnboardingAccess){
    if(loginScreen) loginScreen.style.display = 'grid'
    if(app) app.style.display = 'none'
    return
  }
  if(loginScreen) loginScreen.style.display = 'none'
  if(app) app.style.display = 'block'
  const roleField = document.getElementById('onboardRoleField')
  const roleEditor = document.getElementById('mdRoleSelect')?.parentElement
  if(roleField) roleField.style.display = isAdminUser ? 'block' : 'none'
  if(roleEditor) roleEditor.style.display = isAdminUser ? 'block' : 'none'
  refreshStorage()

  const dateInput = document.getElementById('obJoined')
  if(dateInput) dateInput.value = new Date().toISOString().slice(0,10)

  const memNoInput = document.getElementById('obMemNo')
  if(memNoInput) memNoInput.value = nextMemNo()

  const txnInput = document.getElementById('obPayTxn')
  if(txnInput) txnInput.value = generateTxnId()

  updateLivePreview()
  updateOverallStats()
}

// Run on load
loadData().then(initOnboardPage)

// Global Window Bindings
window.switchOnboardTab = switchOnboardTab
window.selectObMethod = selectObMethod
window.setObQuickAmount = setObQuickAmount
window.updateLivePreview = updateLivePreview
window.submitOnboardMember = submitOnboardMember
window.resetOnboardForm = resetOnboardForm
window.clearDirFilters = clearDirFilters
window.renderGroupDirectory = renderGroupDirectory
window.openMemberDetailsModal = openMemberDetailsModal
window.closeMemberDetailsModal = closeMemberDetailsModal
window.saveMemberRole = saveMemberRole
window.filterMemberHistoryModal = filterMemberHistoryModal
window.openAddPaymentForMember = openAddPaymentForMember
window.openAddPaymentForSelected = openAddPaymentForSelected
window.selectQuickPayMethod = selectQuickPayMethod
window.setQuickPayAmount = setQuickPayAmount
window.updateQuickPayPreview = updateQuickPayPreview
window.submitQuickPayment = submitQuickPayment
window.closeAddPayModal = closeAddPayModal
window.clearLedgerFilters = clearLedgerFilters
window.renderGroupLedger = renderGroupLedger
window.exportAllMembersCSV = exportAllMembersCSV
window.exportGroupLedgerCSV = exportGroupLedgerCSV
window.exportSingleMemberCSV = exportSingleMemberCSV
window.showOnboardSuccessModal = showOnboardSuccessModal
window.closeOnboardSuccessModal = closeOnboardSuccessModal
window.viewOnboardedMemberDetails = viewOnboardedMemberDetails
window.loginAsNewlyOnboardedMember = loginAsNewlyOnboardedMember
window.loginAsSelectedMember = loginAsSelectedMember
window.loginAsSpecificMember = loginAsSpecificMember
window.logoutOnboard = logoutOnboard
window.onboardMemberLogin = onboardMemberLogin
