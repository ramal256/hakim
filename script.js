// --- SUPABASE STATE ---
let payments = []
let members = []
let confirmed = []
let rejected = []
let currentMember = null
let selectedAdminMemberId = null
let isAdmin = true
let activeStatDetail = null

/* Supabase is the only source of members and payments. */
if(false && members.length===0){
  members = [
    {id:1, name:"Nakato Aisha", phone:"+256 772 451 209", email:"nakato@email.com", status:"Active", role:"Chairperson", joined:"24 Aug 2024", color:"#8b5cf6", init:"NA", memNo:"MEM-0001"},
    {id:2, name:"Kato James", phone:"+256 701 884 933", email:"kato@email.com", status:"Active", role:"Treasurer", joined:"24 Aug 2024", color:"#3b82f6", init:"KJ", memNo:"MEM-0002"},
    {id:3, name:"Okello Brian", phone:"+256 757 112 668", email:"okello@email.com", status:"Pending", role:"Member", joined:"23 Aug 2024", color:"#10b981", init:"OB", memNo:"MEM-0003"},
    {id:4, name:"Namuli Sarah", phone:"+256 778 330 441", email:"namuli@email.com", status:"Active", joined:"23 Aug 2024", color:"#ec4899", init:"NS", memNo:"MEM-0004"},
  ]
}
if(false && payments.length===0){
  payments = [
    {id:101, member_name:"Nakato Aisha", phone:"+256 772 451 209", amount:150000, method:"MTN Mobile Money", transaction_id:"TXN-102938-UG", color:"#8b5cf6", init:"NA", date:"2026-08-24"},
    {id:102, member_name:"Kato James", phone:"+256 701 884 933", amount:320000, method:"Airtel Money", transaction_id:"TXN-102937-UG", color:"#3b82f6", init:"KJ", date:"2026-08-23"},
  ]
}
// Migrate old confirmed if needed
if(confirmed.length>0 && !confirmed[0].date){
  confirmed = confirmed.map(p=>({...p, date: new Date().toISOString().slice(0,10)}))
}
// Migrate old rejected count to array
if(typeof rejected === 'number'){
  rejected = []
}

function setText(id, val){
  const el = document.getElementById(id)
  if(el) el.innerText = val
}

async function loadData(){
  try {
    const data = await loadSupabaseData()
    members = data.members
    payments = data.payments
    confirmed = data.confirmed
    rejected = data.rejected
    if(!document.querySelector('.modal.show')){
      if(activeStatDetail){
        showStatDetail(activeStatDetail)
        return
      }
      render()
      renderMembers()
    }
  } catch(error) {
    reportSupabaseError(error)
  }
}

setInterval(loadData, 3000)

// --- AUTH & INIT ---
async function adminLogin(){
  const username = document.getElementById('adminUsername')?.value.trim()
  const password = document.getElementById('adminPassword')?.value
  try {
    const response = await fetch('/api/auth/admin', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ username, password })
    })
    if(!response.ok) throw new Error('Invalid username or password.')
  } catch(error) {
    const errorEl = document.getElementById('adminLoginError')
    if(errorEl) errorEl.innerText = 'Invalid username or password.'
    return
  }
  isAdmin = true
  document.getElementById('loginScreen').style.display = 'none'
  document.getElementById('app').style.display = 'block'
  showAdminUI(true)
  render(); renderMembers()
}
function showAdminUI(show){
  document.getElementById('menuBtn').style.display = show ? 'grid' : 'none'
  document.getElementById('tabsRow').style.display = show ? 'flex' : 'none'
  document.getElementById('adminName').style.display = show ? 'flex' : 'none'
  document.getElementById('viewPay').style.display = show ? 'block' : 'none'
  document.getElementById('viewRec').style.display = 'none'
  document.getElementById('viewMem').style.display = 'none'
}
async function logout(){
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
  document.getElementById('app').style.display = 'none'
  document.getElementById('loginScreen').style.display = 'grid'
}

// --- MENU & TABS ---
function toggleMenu(){document.getElementById('sidebar').classList.toggle('open');document.getElementById('overlay').classList.toggle('show')}
function switchTab(t){
  document.getElementById('viewPay').style.display = t==='pay'?'block':'none'
  document.getElementById('viewRec').style.display = t==='rec'?'block':'none'
  document.getElementById('viewMem').style.display = t==='mem'?'block':'none'
  document.getElementById('tabPay').classList.toggle('active', t==='pay')
  document.getElementById('tabRec').classList.toggle('active', t==='rec')
  document.getElementById('tabMem').classList.toggle('active', t==='mem')
  if(t==='rec'){ populateYearFilter(); applyFilter() }
  if(t==='mem') renderMembers()
}

// --- MEMBERSHIP NUMBER GENERATION ---
function nextMemNo(){
  const max = members.reduce((mx,m)=>{
    const n = parseInt((m.memNo||"MEM-0000").split("-")[1]||"0",10)
    return Math.max(mx, isNaN(n)?0:n)
  }, 0)
  return "MEM-" + String(max+1).padStart(4,"0")
}

// --- MEMBER MODAL ---
function openMemberModal(){
  setText('generatedMemNo', nextMemNo())
  document.getElementById('memberModal').classList.add('show')
}
function closeMemberModal(){document.getElementById('memberModal').classList.remove('show')}

async function saveMember(){
  const name = document.getElementById('mName').value.trim()
  const phone = document.getElementById('mPhone').value.trim()
  const email = document.getElementById('mEmail').value.trim()
  const status = document.getElementById('mStatus').value
  if(!name ||!phone){ alert("Name and Phone required"); return }
  const newMember = {
    id: Date.now(),
    name, phone, email, status,
    joined: new Date().toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'}),
    color: "#"+Math.floor(Math.random()*16777215).toString(16),
    init: name.split(" ").map(n=>n[0]).join("").slice(0,2).toUpperCase(),
    memNo: nextMemNo()
  }
  members.unshift(newMember)
  try {
    await createMember(newMember)
    members = (await getMembers())
    render(); renderMembers(); closeMemberModal()
  } catch(error) {
    members = members.filter(member => member.id !== newMember.id)
    reportSupabaseError(error)
    return
  }
  alert("Member added! Membership Number: " + newMember.memNo)
  document.getElementById('mName').value=''; document.getElementById('mPhone').value=''; document.getElementById('mEmail').value=''
}

// --- MEMBER DETAIL ---
function openMemberDetail(id){
  const m = members.find(x=>x.id===id)
  if(!m) return
  selectedAdminMemberId = id
  setText('detInit', m.init)
  setText('detName', m.name)
  setText('detSub', (currentMember && currentMember.id===m.id ? "Your Account" : "Member") + " • " + (m.status || "Active"))
  setText('detPhone', m.phone)
  setText('detEmail', m.email || "-")
  setText('detMemNo', m.memNo)
  setText('detStatus', m.status)
  setText('detJoined', m.joined)
  const roleSelect = document.getElementById('adminRoleSelect')
  if(roleSelect) roleSelect.value = m.role || 'Member'
  // Confirmed balance only for total paid
  const myConfirmed = confirmed.filter(p=>p.member_name===m.name || p.phone===m.phone)
  const myPending = payments.filter(p=>p.member_name===m.name || p.phone===m.phone)
  const myRejected = rejected.filter(p=>p.member_name===m.name || p.phone===m.phone)
  const total = myConfirmed.reduce((s,p)=>s+(p.amount||0),0)
  setText('detBalance', total.toLocaleString() + " UGX")

  const allPays = [
    ...myPending.map(p=>({...p, _status:'Pending'})),
    ...myConfirmed.map(p=>({...p, _status:'Confirmed'})),
    ...myRejected.map(p=>({...p, _status:'Rejected'}))
  ].sort((a,b)=>(b.id||0)-(a.id||0))

  const histEl = document.getElementById('detHistory')
  if(allPays.length===0){
    histEl.innerHTML = '<p style="text-align:center;opacity:0.5;padding:14px;font-size:12px">No payments yet</p>'
  } else {
    histEl.innerHTML = allPays.map(p=>{
      const st = p._status
      const bg = st==='Confirmed' ? '#16a34a22;color:#4ade80' : st==='Rejected' ? '#dc262622;color:#f87171' : '#f59e0b22;color:#fbbf24'
      return `<div class="p-card" style="margin:6px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div><b style="font-size:12px">${p.transaction_id}</b><br><span style="font-size:10px;opacity:0.5">${p.date || p.joined || "-"} • ${p.method}</span></div>
          <div style="text-align:right">
            <div style="font-size:13px;font-weight:800">${(p.amount||0).toLocaleString()} UGX</div>
            <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:${bg};font-weight:700">${st==='Confirmed'?'✅ Approved':st==='Rejected'?'❌ Rejected':'🕒 Pending'}</span>
          </div>
        </div>
      </div>`
    }).join('')
  }
  document.getElementById('detailModal').classList.add('show')
}
function closeDetail(){document.getElementById('detailModal').classList.remove('show')}

function saveAdminMemberRole(){
  const member = members.find(m => m.id === selectedAdminMemberId)
  const role = document.getElementById('adminRoleSelect')?.value
  if(!member || !role) return
  member.role = role
  updateMember(member.id, { role }).catch(reportSupabaseError)
  setText('detSub', 'Member • ' + (member.status || 'Active'))
  render(); renderMembers()
  alert(`${member.name}'s role was updated to ${role}.`)
}

function deleteMemberFromDetail(){
  if(selectedAdminMemberId !== null) deleteMember(selectedAdminMemberId)
}

// --- RENDER MAIN DASHBOARD ---
function render(){
  activeStatDetail = null
  const q = (document.getElementById('search')?.value || "").toLowerCase()
  const filtered = payments.filter(p=> p.member_name.toLowerCase().includes(q) || p.phone.includes(q))
  const total = payments.reduce((s,p)=>s+p.amount,0)

  setText('pendingCount', payments.length)
  setText('badgePending', payments.length + " Pending")
  setText('pendingSub', payments.length + " awaiting")
  setText('totalUGX', total.toLocaleString() + " UGX")
  setText('usdSub', "~$" + Math.round(total/3800).toLocaleString())
  setText('confirmedCount', confirmed.length)
  const confirmedTotal = confirmed.reduce((s,p)=>s+p.amount,0)
  setText('confirmedTotal', confirmedTotal.toLocaleString() + " UGX")
  setText('confirmedTotalSub', confirmed.length + " confirmed payment(s)")
  setText('rejectedCount', rejected.length)
  setText('rejectedSub', rejected.length + " rejected payment(s)")
  setText('totalMembers', members.length)
  setText('tabMemCount', members.length)
  setText('memberBadge', members.length + " Members")
  setText('membersSub', members.filter(m=>m.status==="Active").length + " active")

  const listEl = document.getElementById('list')
  if(listEl){
    listEl.innerHTML = filtered.map(p=>`
      <div class="p-card">
        <div class="p-top"><div class="init" style="background:${p.color}">${p.init}</div><b style="font-size:13px">${p.member_name}</b><span style="margin-left:auto;background:#f59e0b22;color:#fbbf24;padding:4px 8px;border-radius:10px;font-size:10px">Pending</span></div>
        <div class="p-grid"><div><span class="p-label">Phone</span><div class="p-val">${p.phone}</div></div><div><span class="p-label">Amount</span><div class="p-val">${p.amount.toLocaleString()} UGX</div></div><div><span class="p-label">Method</span><div class="p-val">${p.method}</div></div><div><span class="p-label">Txn ID</span><div class="p-val">${p.transaction_id}</div></div></div>
        <div class="p-actions"><button class="btn-c" onclick="confirmPay(${p.id})">✔ Confirm</button><button class="btn-r" onclick="rejectPay(${p.id})">✕ Reject</button><button class="btn-r" onclick="editPayment(${p.id})">✎ Edit</button><button class="btn-r" onclick="deletePayment(${p.id})">🗑 Delete</button></div>
      </div>
    `).join('') || '<p style="text-align:center;opacity:0.5;padding:20px">No payments</p>'
  }
}

// --- RENDER MEMBERS (CLICKABLE) ---
function renderMembers(){
  const q = (document.getElementById('searchMember')?.value || "").toLowerCase()
  const filtered = members.filter(m=> m.name.toLowerCase().includes(q) || m.phone.includes(q))
  const el = document.getElementById('membersList')
  if(!el) return
  el.innerHTML = filtered.map(m=>`
    <div class="p-card" style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="openMemberDetail(${m.id})">
      <div class="init" style="background:${m.color};width:44px;height:44px">${m.init}</div>
      <div style="flex:1"><b style="font-size:13px">${m.name}</b><br><span style="font-size:11px;opacity:0.6">${m.memNo} • ${m.phone}</span><br><span style="font-size:10px;padding:2px 6px;border-radius:8px;background:${m.status==='Active'?'#16a34a22;color:#4ade80':'#f59e0b22;color:#fbbf24'}">${m.status}</span></div>
      <button onclick="event.stopPropagation();deleteMember(${m.id})" style="background:#dc262620;color:#f87171;border:1px solid #f8717140;padding:8px 10px;border-radius:10px">✕</button>
    </div>
  `).join('') || '<p style="text-align:center;opacity:0.5;padding:20px">No members - Add one</p>'
}

// --- RECORDS FILTER ---
function populateYearFilter(){
  const sel = document.getElementById('fYear')
  const years = new Set()
  ;[...payments, ...confirmed].forEach(p=>{
    if(p.date) years.add(parseInt(p.date.slice(0,4),10))
  })
  const cur = new Date().getFullYear()
  years.add(cur); years.add(cur-1); years.add(cur-2)
  const sorted = [...years].sort((a,b)=>b-a)
  sel.innerHTML = '<option value="">All Years</option>' + sorted.map(y=>`<option value="${y}">${y}</option>`).join('')
}

function getFilteredRecords(){
  const d = document.getElementById('fDate').value
  const mo = document.getElementById('fMonth').value
  const y = document.getElementById('fYear').value
  return [...confirmed, ...payments, ...rejected].filter(p=>{
    const pd = p.date || ""
    if(d && pd.slice(0,10) !== d) return false
    if(mo && pd.slice(0,7) !== mo) return false
    if(y && pd.slice(0,4) !== y) return false
    return true
  })
}

function recStatus(p){
  if(rejected.includes(p)) return 'Rejected'
  if(confirmed.includes(p)) return 'Confirmed'
  return 'Pending'
}

function applyFilter(){
  const recs = getFilteredRecords()
  const total = recs.reduce((s,p)=>s+(p.amount||0),0)
  const confirmedCount = recs.filter(p=>confirmed.includes(p)).length
  const rejectedCount = recs.filter(p=>rejected.includes(p)).length
  const pendingCount = recs.length - confirmedCount - rejectedCount
  const d = document.getElementById('fDate').value
  const mo = document.getElementById('fMonth').value
  const y = document.getElementById('fYear').value
  let summary = "Showing all records"
  if(d || mo || y){
    summary = `Filtered by: ${d?d:""} ${mo?mo:""} ${y?y:""}`.trim()
  }
  setText('filterSummary', summary)
  setText('recTotal', total.toLocaleString() + " UGX")
  setText('recConfirmed', confirmedCount)
  setText('recPending', pendingCount)
  setText('recRejected', rejectedCount)
  const listEl = document.getElementById('recList')
  if(recs.length===0){
    listEl.innerHTML = '<p style="text-align:center;opacity:0.5;padding:20px">No records found</p>'
    return
  }
  listEl.innerHTML = recs.map(p=>{
    const st = recStatus(p)
    const bg = st==='Confirmed' ? '#16a34a22;color:#4ade80' : st==='Rejected' ? '#dc262622;color:#f87171' : '#f59e0b22;color:#fbbf24'
    return `<div class="p-card" style="margin:6px 0">
      <div class="p-top"><div class="init" style="background:${p.color}">${p.init}</div><b style="font-size:12px">${p.member_name}</b><span style="margin-left:auto;font-size:10px;padding:4px 8px;border-radius:10px;background:${bg}">${st}</span></div>
      <div class="p-grid" style="margin-top:8px"><div><span class="p-label">Date</span><div class="p-val">${p.date || "-"}</div></div><div><span class="p-label">Amount</span><div class="p-val">${(p.amount||0).toLocaleString()} UGX</div></div><div><span class="p-label">Method</span><div class="p-val">${p.method}</div></div><div><span class="p-label">Txn ID</span><div class="p-val">${p.transaction_id}</div></div></div>
      <button class="btn-c" onclick="event.stopPropagation();editPayment(${p.id})" style="margin-top:8px">✎ Edit Payment</button>
      <button class="btn-r" onclick="event.stopPropagation();deletePayment(${p.id})" style="margin-top:8px">🗑 Delete Payment</button>
    </div>`
  }).join('')
}

function clearFilter(){
  document.getElementById('fDate').value = ''
  document.getElementById('fMonth').value = ''
  document.getElementById('fYear').value = ''
  applyFilter()
}

// --- ACTIONS ---
function confirmPay(id){
  const i=payments.findIndex(p=>p.id===id)
  if(i>-1){
    const pay = {...payments[i], date: payments[i].date || new Date().toISOString().slice(0,10)}
    confirmed.push(pay)
    payments.splice(i,1)
    render()
    updatePaymentStatus(id, "Confirmed").then(loadData).catch(reportSupabaseError)
  }
}
function rejectPay(id){
  const i=payments.findIndex(p=>p.id===id)
  if(i>-1){
    rejected.push({...payments[i], date: payments[i].date || new Date().toISOString().slice(0,10)})
    payments.splice(i,1)
    render()
    updatePaymentStatus(id, "Rejected").then(loadData).catch(reportSupabaseError)
  }
}
function deleteMember(id){
  if(confirm("Delete member?")){
    deleteMemberFromDatabase(id).then(() => {
      members=members.filter(m=>m.id!==id)
      render(); renderMembers(); closeDetail()
    }).catch(reportSupabaseError)
  }
}

function deletePayment(id){
  if(!confirm("Delete this payment permanently?")) return
  deletePaymentFromDatabase(id).then(() => {
    payments = payments.filter(payment => payment.id !== id)
    confirmed = confirmed.filter(payment => payment.id !== id)
    rejected = rejected.filter(payment => payment.id !== id)
    render()
    applyFilter()
  }).catch(reportSupabaseError)
}

async function editPayment(id){
  const payment = [...payments, ...confirmed, ...rejected].find(item => item.id === id)
  if(!payment) return
  const amount = Number(prompt("Amount (UGX):", payment.amount))
  const transactionId = prompt("Transaction ID:", payment.transaction_id || "")
  if(!Number.isFinite(amount) || amount <= 0 || transactionId === null) return
  try {
    await updatePayment(id, { amount, transaction_id: transactionId })
    await loadData()
  } catch(error) {
    reportSupabaseError(error)
  }
}

// --- RESET ALL DATA ---
function resetAll(){
  if(!confirm("This will permanently delete ALL payments, confirmed, rejected and member data. Continue?")) return
  Promise.all([deleteAllMembersFromDatabase(), deleteAllPaymentsFromDatabase()]).then(() => {
    payments = []
    confirmed = []
    rejected = []
    members = []
    render(); renderMembers()
    if(document.getElementById('viewRec').style.display !== 'none'){ populateYearFilter(); applyFilter() }
    alert("All data has been reset.")
  }).catch(reportSupabaseError)
}

// --- EXPORT CSV ---
function exportCSV(){
  const rows = [["Member Name","Phone","Amount (UGX)","Method","Transaction ID","Date","Status"]]
  const esc = v => `"${String(v==null?"":v).replace(/"/g,'""')}"`
  payments.forEach(p=> rows.push([p.member_name, p.phone, p.amount||0, p.method, p.transaction_id, p.date||"", "Pending"]))
  confirmed.forEach(p=> rows.push([p.member_name, p.phone, p.amount||0, p.method, p.transaction_id, p.date||"", "Confirmed"]))
  rejected.forEach(p=> rows.push([p.member_name, p.phone, p.amount||0, p.method, p.transaction_id, p.date||"", "Rejected"]))
  if(rows.length===1){ alert("No payment records to export yet."); return }
  const csv = rows.map(r=>r.map(esc).join(",")).join("\r\n")
  const blob = new Blob(["\uFEFF" + csv], {type:"text/csv;charset=utf-8;"})
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = "payment_records_" + new Date().toISOString().slice(0,10) + ".csv"
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
// --- ADD PAYMENT MODAL ---
let selectedMethod = "MTN Mobile Money"
function openPayModal(){
  const sel = document.getElementById('payMember')
  sel.innerHTML = members.map(m=>`<option value="${m.id}">${m.name} (${m.memNo})</option>`).join('') || '<option value="">No members - add one first</option>'
  document.getElementById('payAmount').value = ''
  document.getElementById('payTxn').value = 'TXN-' + Math.floor(100000+Math.random()*900000) + '-UG'
  selectedMethod = "MTN Mobile Money"
  document.querySelectorAll('.pay-method').forEach((el,i)=>el.classList.toggle('active', i===0))
  updatePayPreview()
  document.getElementById('payModal').classList.add('show')
}
function closePayModal(){document.getElementById('payModal').classList.remove('show')}
function selectMethod(n, method){
  selectedMethod = method
  for(let i=1;i<=4;i++) document.getElementById('mth'+i).classList.toggle('active', i===n)
}
function updatePayPreview(){
  const sel = document.getElementById('payMember')
  const amt = parseInt(document.getElementById('payAmount').value) || 0
  const m = members.find(x=>x.id===parseInt(sel.value))
  const prev = document.getElementById('payPreview')
  if(!m){ prev.innerHTML = 'Select a member first'; return }
  if(amt<=0){ prev.innerHTML = `<b>${m.name}</b><br>Enter amount to see preview`; return }
  prev.innerHTML = `<b>${m.name}</b> • ${m.memNo}<br>Amount: <b>${amt.toLocaleString()} UGX</b><br>Method: ${selectedMethod}<br>Txn: ${document.getElementById('payTxn').value}`
}
async function savePayment(){
  const sel = document.getElementById('payMember')
  const m = members.find(x=>x.id===parseInt(sel.value))
  const amt = parseInt(document.getElementById('payAmount').value) || 0
  const transactionId = document.getElementById('payTxn').value.trim()
  if(!m){ alert("Select a member"); return }
  if(amt<=0){ alert("Enter a valid amount"); return }
  if(!transactionId){ alert("Enter a transaction ID"); return }
  const newPayment = {
    id: Date.now(),
    member_name: m.name,
    phone: m.phone,
    amount: amt,
    method: selectedMethod,
    transaction_id: transactionId,
    color: m.color,
    init: m.init,
    date: new Date().toISOString().slice(0,10)
  }
  payments.unshift(newPayment)
  try {
    await createPayment({...newPayment, status: "Pending"})
    await loadData()
    closePayModal()
  } catch(error) {
    payments = payments.filter(payment => payment.id !== newPayment.id)
    reportSupabaseError(error)
    return
  }
  alert("Payment added for " + m.name + " - " + amt.toLocaleString() + " UGX")
}

// --- CLICKABLE STAT CARDS ---
function showStatDetail(type){
  activeStatDetail = type
  let title = "", items = []
  if(type==='pending'){
    title = "🕒 Pending Payments (" + payments.length + ")"
    items = payments
  } else if(type==='total'){
    title = "💰 Total UGX (Pending)"
    items = payments
  } else if(type==='confirmed'){
    title = "✅ Confirmed Payments (" + confirmed.length + ")"
    items = confirmed
  } else if(type==='confirmedTotal'){
    title = "💰 Confirmed Total"
    items = confirmed
  } else if(type==='rejected'){
    title = "✕ Rejected Payments (" + rejected.length + ")"
    items = rejected
  } else if(type==='members'){
    title = "👥 All Members (" + members.length + ")"
    items = members
  }
  const listEl = document.getElementById('list')
  if(type==='members'){
    listEl.innerHTML = items.map(m=>`
      <div class="p-card" style="display:flex;align-items:center;gap:10px;cursor:pointer" onclick="openMemberDetail(${m.id})">
        <div class="init" style="background:${m.color};width:40px;height:40px">${m.init}</div>
        <div style="flex:1"><b style="font-size:12px">${m.name}</b><br><span style="font-size:10px;opacity:0.6">${m.memNo} • ${m.phone}</span></div>
        <span style="font-size:10px;padding:3px 8px;border-radius:8px;background:${m.status==='Active'?'#16a34a22;color:#4ade80':'#f59e0b22;color:#fbbf24'}">${m.status}</span>
      </div>
    `).join('') || '<p style="text-align:center;opacity:0.5;padding:20px">No members</p>'
  } else {
    listEl.innerHTML = items.map(p=>`
      <div class="p-card">
        <div class="p-top"><div class="init" style="background:${p.color}">${p.init}</div><b style="font-size:12px">${p.member_name}</b><span style="margin-left:auto;font-size:10px;padding:4px 8px;border-radius:10px;background:${type==='rejected'?'#dc262622;color:#f87171':type==='confirmed'||type==='confirmedTotal'?'#16a34a22;color:#4ade80':'#f59e0b22;color:#fbbf24'}">${type==='rejected'?'Rejected':type==='confirmed'||type==='confirmedTotal'?'Confirmed':'Pending'}</span></div>
        <div class="p-grid" style="margin-top:8px"><div><span class="p-label">Date</span><div class="p-val">${p.date || "-"}</div></div><div><span class="p-label">Amount</span><div class="p-val">${(p.amount||0).toLocaleString()} UGX</div></div><div><span class="p-label">Method</span><div class="p-val">${p.method}</div></div><div><span class="p-label">Txn ID</span><div class="p-val">${p.transaction_id}</div></div></div>
        ${type === 'pending' || type === 'total' ? `<div class="p-actions"><button class="btn-c" onclick="confirmPay(${p.id})">✔ Accept</button><button class="btn-r" onclick="rejectPay(${p.id})">✕ Reject</button><button class="btn-r" onclick="editPayment(${p.id})">✎ Edit</button><button class="btn-r" onclick="deletePayment(${p.id})">🗑 Delete</button></div>` : `<div class="p-actions"><button class="btn-c" onclick="editPayment(${p.id})">✎ Edit</button><button class="btn-r" onclick="deletePayment(${p.id})">🗑 Delete</button></div>`}
      </div>
    `).join('') || '<p style="text-align:center;opacity:0.5;padding:20px">No records</p>'
  }
  document.getElementById('search').value = ''
  document.getElementById('search').placeholder = "🔍 " + title
  document.getElementById('search').oninput = null
}
document.getElementById('loginScreen').style.display = 'grid'
document.getElementById('app').style.display = 'none'
loadData()
