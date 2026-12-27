import React, { useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigured } from './supabase'
import {
  LayoutDashboard, BusFront, Users, Wallet, Receipt, LogOut,
  RefreshCw, Plus, Menu, X, ShieldCheck, AlertCircle, Wrench, BellRing
} from 'lucide-react'

const money = value => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2
}).format(Number(value || 0))

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError(error.message)
    else onLogin(data.session)
  }
  return <main className="login-wrap">
    <section className="login-card">
      <div className="brand-mark">TP</div>
      <p className="eyebrow">TRIPPLE P LOGISTICS</p>
      <h1>Management portal</h1>
      <p className="muted">Sign in using the account created for you by the system owner.</p>
      <form onSubmit={submit} className="form-stack">
        <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
        <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
        {error && <div className="error"><AlertCircle size={16}/>{error}</div>}
        <button className="primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="tiny muted">Your records are stored in your company's Supabase database.</p>
    </section>
  </main>
}

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [page, setPage] = useState('Dashboard')
  const [loading, setLoading] = useState(true)
  const [mobileNav, setMobileNav] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!supabaseConfigured) { setLoading(false); return }
    supabase.auth.getSession().then(({data}) => {
      setSession(data.session); setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next); setProfile(null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    supabase.from('profiles').select('full_name, role').eq('id', session.user.id).single()
      .then(({data,error}) => {
        if (error) setError(`Could not load your user profile: ${error.message}`)
        else setProfile(data)
      })
  }, [session])

  const role = profile?.role
  const nav = useMemo(() => {
    const common = [{name:'Dashboard', icon:LayoutDashboard}, {name:'Revenue',icon:Wallet}, {name:'Expenses',icon:Receipt}, {name:'Payroll',icon:Users}]
    if (role === 'owner' || role === 'manager') common.push({name:'Vehicles',icon:BusFront},{name:'Staff',icon:Users})
    common.push({name:'Vehicle Service',icon:Wrench})
    return common
  }, [role])

  if (!supabaseConfigured) return <main className="setup-wrap"><section className="setup-card">
    <div className="brand-mark">TP</div><p className="eyebrow">TRIPPLE P LOGISTICS</p>
    <h1>Website setup required</h1>
    <p>Add your Supabase Project URL and publishable key to the <code>.env</code> file before running the website.</p>
    <p className="muted">Use the publishable key only. Never use the secret or service-role key in website code.</p>
  </section></main>
  if (loading) return <div className="center">Loading Tripple P Logistics…</div>
  if (!session) return <Login onLogin={setSession}/>
  if (!profile) return <div className="center">{error || 'Loading your account permissions…'}</div>

  return <div className="app-shell">
    {mobileNav && <button className="scrim" onClick={()=>setMobileNav(false)} aria-label="Close menu"/>}
    <aside className={`sidebar ${mobileNav?'open':''}`}>
      <div className="side-brand"><div className="brand-mark small">TP</div><div><strong>Tripple P</strong><span>LOGISTICS</span></div><button className="icon-btn close-nav" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(item=><button key={item.name} className={`nav-item ${page===item.name?'active':''}`} onClick={()=>{setPage(item.name);setMobileNav(false)}}><item.icon size={18}/>{item.name}</button>)}</nav>
      <div className="sidebar-bottom"><ShieldCheck size={16}/><span>Signed in as <b>{role}</b></span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div><p className="eyebrow">TRIPPLE P LOGISTICS</p><h2>{page}</h2></div><div className="top-actions"><button className="icon-btn" title="Refresh data" onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={18}/></button><div className="user-pill"><span className="avatar">{(profile.full_name||session.user.email||'U').slice(0,1).toUpperCase()}</span><span>{profile.full_name || session.user.email}<small>{role}</small></span></div><button className="icon-btn" title="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut size={18}/></button></div></header>
      {error && <div className="error banner"><AlertCircle size={16}/>{error}</div>}
      {page==='Dashboard' && <Dashboard refresh={refresh}/>}
      {page==='Revenue' && <Revenue refresh={refresh}/>}
      {page==='Expenses' && <Expenses refresh={refresh}/>}
      {page==='Payroll' && <Payroll refresh={refresh}/>}
      {page==='Vehicles' && <Vehicles refresh={refresh}/>}
      {page==='Staff' && <Staff refresh={refresh}/>}
      {page==='Vehicle Service' && <VehicleService refresh={refresh} role={role}/>} 
    </main>
  </div>
}

function useRows(table, refresh, order='created_at') {
  const [rows,setRows]=useState([]), [busy,setBusy]=useState(true), [error,setError]=useState('')
  useEffect(()=>{let live=true; setBusy(true); supabase.from(table).select('*').order(order,{ascending:false}).limit(100)
    .then(({data,error})=>{if(!live)return;setRows(data||[]);setError(error?.message||'');setBusy(false)})
    return ()=>{live=false}
  },[table,refresh,order])
  return {rows,busy,error}
}
function Stat({label,value,sub}) { return <div className="stat-card"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div> }
function Dashboard({refresh}) {
  const r=useRows('daily_revenue',refresh,'revenue_date'), e=useRows('expenses',refresh,'expense_date')
  const gross=r.rows.reduce((s,x)=>s+Number(x.gross_amount||0),0)
  const share=r.rows.reduce((s,x)=>s+Number(x.company_share||0),0)
  const expenses=e.rows.reduce((s,x)=>s+Number(x.amount||0),0)
  return <div className="content">
    <div className="welcome"><div><h1>Business overview</h1><p className="muted">A snapshot of your recorded business activity.</p></div><span className="period-chip">USD · Live database</span></div>
    <div className="stats-grid"><Stat label="Gross revenue" value={money(gross)} sub="Recorded revenue"/><Stat label="Company share" value={money(share)} sub="74% before expenses"/><Stat label="Expenses" value={money(expenses)} sub="Recorded expenses"/><Stat label="Balance after expenses" value={money(share-expenses)} sub="Company share less expenses"/></div>
    <ServiceDashboardAlerts refresh={refresh}/>
    <section className="panel"><div className="panel-head"><div><h3>Recent revenue entries</h3><p className="muted">Latest 100 entries from the database</p></div></div><RevenueTable rows={r.rows.slice(0,8)} busy={r.busy} error={r.error}/></section>
    <p className="note">Commission allocation: driver 15%, conductor 8%, manager 3%, company 74%. Figures are calculated from gross revenue.</p>
  </div>
}
function dateOnly(date) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function addDays(dateString, days) {
  const [y,m,d] = dateString.split('-').map(Number)
  const date = new Date(Date.UTC(y,m-1,d+days))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`
}
function ServiceDashboardAlerts({refresh}) {
  const [vehicles,setVehicles] = useState([]), [services,setServices] = useState([]), [busy,setBusy] = useState(true), [error,setError] = useState('')
  useEffect(() => {
    let live = true
    setBusy(true)
    Promise.all([
      supabase.from('vehicles').select('id,registration_number').eq('status','active'),
      supabase.from('vehicle_service_records').select('id,vehicle_id,service_date').order('service_date',{ascending:false})
    ]).then(([v,s]) => {
      if (!live) return
      if (v.error || s.error) setError(v.error?.message || s.error?.message || 'Could not load service reminders.')
      setVehicles(v.data || []); setServices(s.data || []); setBusy(false)
    })
    return () => { live = false }
  },[refresh])
  const latest = new Map()
  services.forEach(record => { if (!latest.has(record.vehicle_id)) latest.set(record.vehicle_id,record) })
  const today = dateOnly(new Date())
  const due = vehicles.map(vehicle => {
    const record = latest.get(vehicle.id)
    if (!record) return {...vehicle,missingService:true}
    const dueDate = addDays(record.service_date,20)
    return dueDate <= today ? {...vehicle,dueDate,overdue:dueDate < today} : null
  }).filter(Boolean)
  return <section className="panel service-alert-panel">
    <div className="panel-head"><div><h3><BellRing size={17} style={{verticalAlign:'-3px',marginRight:7}}/>Vehicle service reminders</h3><p className="muted">Vehicles due for service or missing an initial service record.</p></div>{!busy && <span className="period-chip">{due.length} due</span>}</div>
    {busy ? <p className="muted">Checking service dates…</p> : error ? <p className="error">{error}</p> : due.length ? <div className="service-alert-list">{due.map(vehicle=><div className="service-alert-row" key={vehicle.id}><div><b>{vehicle.registration_number}</b><small>{vehicle.missingService?'No service date recorded':`Service due: ${vehicle.dueDate}`}</small></div><span className={`service-status ${vehicle.overdue||vehicle.missingService?'overdue':'due'}`}>{vehicle.missingService?'Record service date':vehicle.overdue?'Overdue':'Due today'}</span></div>)}</div> : <p className="empty">No vehicles are currently due for service.</p>}
  </section>
}
function VehicleService({refresh,role}) {
  const {rows,busy,error} = useRows('vehicle_service_records',refresh,'service_date')
  const [vehicles,setVehicles] = useState([])
  const [form,setForm] = useState({vehicle_id:'',service_date:dateOnly(new Date()),service_description:'',service_cost:'',service_provider:'',notes:''})
  const [message,setMessage] = useState('')
  useEffect(()=>{supabase.from('vehicles').select('id,registration_number').order('registration_number').then(({data})=>setVehicles(data||[]))},[refresh])
  const set=(key,value)=>setForm(current=>({...current,[key]:value}))
  async function save(e) {
    e.preventDefault(); setMessage('')
    const {data:{user}} = await supabase.auth.getUser()
    const payload = {...form,service_cost:form.service_cost===''?null:Number(form.service_cost),created_by:user?.id||null}
    const {error} = await supabase.from('vehicle_service_records').insert(payload)
    setMessage(error ? error.message : `Service record saved. Next service is due ${addDays(form.service_date,20)}.`)
    if (!error) setForm(current=>({...current,service_description:'',service_cost:'',service_provider:'',notes:''}))
  }
  const vehicleNames = new Map(vehicles.map(v=>[v.id,v.registration_number]))
  return <div className="content">
    <div className="page-intro"><div><h1>Vehicle service management</h1><p className="muted">Record each completed service. The next service is scheduled 20 days later.</p></div></div>
    {(role === 'owner' || role === 'manager') && <section className="panel"><h3>Record completed service</h3><form className="form-grid" onSubmit={save}>
      <label>Vehicle registration<select required value={form.vehicle_id} onChange={e=>set('vehicle_id',e.target.value)}><option value="">Select vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.registration_number}</option>)}</select></label>
      <label>Service date<input type="date" required value={form.service_date} onChange={e=>set('service_date',e.target.value)}/></label>
      <label className="span-2">Service details<input required value={form.service_description} onChange={e=>set('service_description',e.target.value)} placeholder="Describe the work completed"/></label>
      <label>Service cost (USD)<input type="number" min="0" step="0.01" value={form.service_cost} onChange={e=>set('service_cost',e.target.value)}/></label>
      <label>Garage / service provider<input value={form.service_provider} onChange={e=>set('service_provider',e.target.value)}/></label>
      <label className="span-2">Notes<input value={form.notes} onChange={e=>set('notes',e.target.value)}/></label>
      <button className="primary"><Plus size={16}/> Save service record</button>{message&&<p className="form-message">{message}</p>}
    </form></section>}
    <section className="panel"><h3>Service history</h3>{busy?<p className="muted">Loading service history…</p>:error?<p className="error">{error}</p>:rows.length===0?<p className="empty">No service records have been entered yet.</p>:<div className="table-wrap"><table><thead><tr><th>Vehicle</th><th>Service date</th><th>Next due date</th><th>Details</th><th>Provider</th><th>Cost</th></tr></thead><tbody>{rows.map(record=><tr key={record.id}><td><b>{vehicleNames.get(record.vehicle_id)||'Vehicle'}</b></td><td>{record.service_date}</td><td>{addDays(record.service_date,20)}</td><td>{record.service_description}</td><td>{record.service_provider||'—'}</td><td>{record.service_cost==null?'—':money(record.service_cost)}</td></tr>)}</tbody></table></div>}</section>
  </div>
}

function Revenue({refresh}) {
  const {rows,busy,error}=useRows('daily_revenue',refresh,'revenue_date')
  const [vehicles,setVehicles]=useState([]),[staff,setStaff]=useState([])
  const [form,setForm]=useState({vehicle_id:'',driver_id:'',conductor_id:'',manager_id:'',revenue_date:new Date().toISOString().slice(0,10),gross_amount:'',odometer_reading:'',notes:''})
  const [message,setMessage]=useState('')
  useEffect(()=>{Promise.all([supabase.from('vehicles').select('id,registration_number').eq('status','active'),supabase.from('staff').select('id,full_name,staff_type').eq('employment_status','active')]).then(([v,s])=>{setVehicles(v.data||[]);setStaff(s.data||[])})},[])
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  async function save(e){e.preventDefault();setMessage('');const {error}=await supabase.from('daily_revenue').insert({...form,gross_amount:Number(form.gross_amount),odometer_reading:Number(form.odometer_reading)});setMessage(error?error.message:'Revenue entry saved.');if(!error)setForm(f=>({...f,gross_amount:'',odometer_reading:'',notes:''}))}
  const amount=Number(form.gross_amount||0)
  return <div className="content"><div className="page-intro"><h1>Daily revenue</h1><p className="muted">Record gross takings for each vehicle and view the commission split.</p></div>
    <section className="panel"><h3>Add revenue entry</h3><form className="form-grid" onSubmit={save}>
      <label>Vehicle<select required value={form.vehicle_id} onChange={e=>set('vehicle_id',e.target.value)}><option value="">Select vehicle</option>{vehicles.map(x=><option key={x.id} value={x.id}>{x.registration_number}</option>)}</select></label>
      {['driver','conductor','manager'].map(t=><label key={t}>{t[0].toUpperCase()+t.slice(1)}<select required value={form[t+'_id']} onChange={e=>set(t+'_id',e.target.value)}><option value="">Select {t}</option>{staff.filter(x=>x.staff_type===t).map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>)}
      <label>Date<input type="date" required value={form.revenue_date} onChange={e=>set('revenue_date',e.target.value)}/></label>
      <label>Gross revenue (USD)<input type="number" min="0" step="0.01" required value={form.gross_amount} onChange={e=>set('gross_amount',e.target.value)}/></label>
      <label>Current odometer reading (km)<input type="number" min="0" step="1" required value={form.odometer_reading} onChange={e=>set('odometer_reading',e.target.value)} placeholder="Enter tracker reading"/></label>
      <label className="span-2">Notes<input value={form.notes} onChange={e=>set('notes',e.target.value)}/></label>
      <div className="commission-preview span-2"><b>Commission preview</b><span>Driver 15%: {money(amount*.15)}</span><span>Conductor 8%: {money(amount*.08)}</span><span>Manager 3%: {money(amount*.03)}</span><strong>Company 74%: {money(amount*.74)}</strong></div>
      <button className="primary"><Plus size={16}/> Save revenue</button>{message&&<p className="form-message">{message}</p>}
    </form></section>
    <section className="panel"><h3>Revenue history</h3><RevenueTable rows={rows} busy={busy} error={error}/></section>
  </div>
}
function RevenueTable({rows,busy,error}) {
  if(busy)return <p className="muted">Loading revenue…</p>; if(error)return <p className="error">{error}</p>; if(!rows.length)return <p className="empty">No revenue entries recorded yet.</p>
  return <div className="table-wrap"><table><thead><tr><th>Date</th><th>Odometer (km)</th><th>Gross</th><th>Driver</th><th>Conductor</th><th>Manager</th><th>Company share</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.revenue_date}</td><td>{x.odometer_reading == null ? '—' : Number(x.odometer_reading).toLocaleString()}</td><td>{money(x.gross_amount)}</td><td>{money(x.driver_commission)}</td><td>{money(x.conductor_commission)}</td><td>{money(x.manager_commission)}</td><td><b>{money(x.company_share)}</b></td></tr>)}</tbody></table></div>
}
function Expenses({refresh}) {
  const {rows,busy,error}=useRows('expenses',refresh,'expense_date')
  const [form,setForm]=useState({expense_date:new Date().toISOString().slice(0,10),category:'Fuel',description:'',amount:''}),[vehicles,setVehicles]=useState([]),[msg,setMsg]=useState('')
  useEffect(()=>{supabase.from('vehicles').select('id,registration_number').then(({data})=>setVehicles(data||[]))},[])
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  async function save(e){e.preventDefault();const {data:{user}}=await supabase.auth.getUser();const {error}=await supabase.from('expenses').insert({...form,amount:Number(form.amount),recorded_by:user.id});setMsg(error?error.message:'Expense saved.');if(!error)setForm(f=>({...f,description:'',amount:''}))}
  return <div className="content"><div className="page-intro"><h1>Expenses</h1><p className="muted">Record company and vehicle operating costs.</p></div><section className="panel"><h3>Add expense</h3><form className="form-grid" onSubmit={save}>
    <label>Date<input type="date" value={form.expense_date} onChange={e=>set('expense_date',e.target.value)} required/></label>
    <label>Category<select value={form.category} onChange={e=>set('category',e.target.value)}>{['Fuel','Maintenance','Licensing','Insurance','Salaries','Other'].map(x=><option>{x}</option>)}</select></label>
    <label>Vehicle (optional)<select value={form.vehicle_id||''} onChange={e=>set('vehicle_id',e.target.value)}><option value="">Company-wide / not applicable</option>{vehicles.map(x=><option value={x.id}>{x.registration_number}</option>)}</select></label>
    <label>Amount (USD)<input type="number" min="0" step="0.01" required value={form.amount} onChange={e=>set('amount',e.target.value)}/></label>
    <label className="span-2">Description<input value={form.description} onChange={e=>set('description',e.target.value)}/></label><button className="primary"><Plus size={16}/> Save expense</button>{msg&&<p className="form-message">{msg}</p>}
  </form></section><section className="panel"><h3>Expense history</h3>{busy?<p className="muted">Loading…</p>:error?<p className="error">{error}</p>:<div className="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.expense_date}</td><td>{x.category}</td><td>{x.description||'—'}</td><td>{money(x.amount)}</td></tr>)}</tbody></table>{!rows.length&&<p className="empty">No expenses recorded yet.</p>}</div>}</section></div>
}
function Vehicles({refresh}) {
  const {rows,busy,error}=useRows('vehicles',refresh)
  const [form,setForm]=useState({registration_number:'',vehicle_name:'',vehicle_type:'Commuter omnibus',capacity:'',status:'active'}),[msg,setMsg]=useState('')
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  async function save(e){e.preventDefault();const {error}=await supabase.from('vehicles').insert({...form,capacity:form.capacity?Number(form.capacity):null});setMsg(error?error.message:'Vehicle added.');if(!error)setForm({registration_number:'',vehicle_name:'',vehicle_type:'Commuter omnibus',capacity:'',status:'active'})}
  return <div className="content"><div className="page-intro"><h1>Fleet register</h1><p className="muted">Add vehicles as the company expands.</p></div><section className="panel"><h3>Add vehicle</h3><form className="form-grid" onSubmit={save}><label>Registration number<input required value={form.registration_number} onChange={e=>set('registration_number',e.target.value.toUpperCase())}/></label><label>Vehicle name<input value={form.vehicle_name} onChange={e=>set('vehicle_name',e.target.value)}/></label><label>Vehicle type<input value={form.vehicle_type} onChange={e=>set('vehicle_type',e.target.value)}/></label><label>Passenger capacity<input type="number" min="1" value={form.capacity} onChange={e=>set('capacity',e.target.value)}/></label><button className="primary"><Plus size={16}/> Add vehicle</button>{msg&&<p className="form-message">{msg}</p>}</form></section><section className="panel"><h3>Registered vehicles</h3>{busy?'Loading…':error?<p className="error">{error}</p>:<div className="table-wrap"><table><thead><tr><th>Registration</th><th>Name</th><th>Type</th><th>Capacity</th><th>Status</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><b>{x.registration_number}</b></td><td>{x.vehicle_name||'—'}</td><td>{x.vehicle_type||'—'}</td><td>{x.capacity||'—'}</td><td>{x.status}</td></tr>)}</tbody></table>{!rows.length&&<p className="empty">No vehicles added yet.</p>}</div>}</section></div>
}
function Staff({refresh}) {
  const {rows,busy,error}=useRows('staff',refresh)
  const [form,setForm]=useState({full_name:'',phone_number:'',staff_type:'driver'}),[msg,setMsg]=useState('')
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  async function save(e){e.preventDefault();const {error}=await supabase.from('staff').insert(form);setMsg(error?error.message:'Staff member added.');if(!error)setForm({full_name:'',phone_number:'',staff_type:'driver'})}
  return <div className="content"><div className="page-intro"><h1>Staff register</h1><p className="muted">Maintain the drivers, conductors and managers.</p></div><section className="panel"><h3>Add staff member</h3><form className="form-grid" onSubmit={save}><label>Full name<input required value={form.full_name} onChange={e=>set('full_name',e.target.value)}/></label><label>Phone number<input value={form.phone_number} onChange={e=>set('phone_number',e.target.value)}/></label><label>Staff role<select value={form.staff_type} onChange={e=>set('staff_type',e.target.value)}><option value="driver">Driver</option><option value="conductor">Conductor</option><option value="manager">Manager</option></select></label><button className="primary"><Plus size={16}/> Add staff member</button>{msg&&<p className="form-message">{msg}</p>}</form></section><section className="panel"><h3>Staff list</h3>{busy?'Loading…':error?<p className="error">{error}</p>:<div className="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Status</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.full_name}</td><td>{x.phone_number||'—'}</td><td>{x.staff_type}</td><td>{x.employment_status}</td></tr>)}</tbody></table>{!rows.length&&<p className="empty">No staff members added yet.</p>}</div>}</section></div>
}
function Payroll({refresh}) {
  const periods=useRows('payroll_periods',refresh,'start_date'), payments=useRows('payroll_payments',refresh)
  const [form,setForm]=useState({start_date:'',end_date:''}),[msg,setMsg]=useState('')
  async function save(e){e.preventDefault();const {error}=await supabase.from('payroll_periods').insert(form);setMsg(error?error.message:'Payroll period created.');if(!error)setForm({start_date:'',end_date:''})}
  return <div className="content"><div className="page-intro"><h1>Payroll</h1><p className="muted">Create ten-day payroll periods and track payments.</p></div><section className="panel"><h3>Create payroll period</h3><form className="form-grid" onSubmit={save}><label>Start date<input type="date" required value={form.start_date} onChange={e=>setForm(f=>({...f,start_date:e.target.value}))}/></label><label>End date<input type="date" required value={form.end_date} onChange={e=>setForm(f=>({...f,end_date:e.target.value}))}/></label><button className="primary"><Plus size={16}/> Create period</button>{msg&&<p className="form-message">{msg}</p>}</form></section><section className="panel"><h3>Payroll periods</h3>{periods.busy?'Loading…':periods.error?<p className="error">{periods.error}</p>:<div className="table-wrap"><table><thead><tr><th>Start</th><th>End</th><th>Status</th></tr></thead><tbody>{periods.rows.map(x=><tr key={x.id}><td>{x.start_date}</td><td>{x.end_date}</td><td>{x.status}</td></tr>)}</tbody></table>{!periods.rows.length&&<p className="empty">No payroll periods yet.</p>}</div>}</section><section className="panel"><h3>Payment records</h3>{payments.busy?'Loading…':payments.error?<p className="error">{payments.error}</p>:<p className="muted">{payments.rows.length} payment record(s). Payroll payment-entry controls will be added in the next build step.</p>}</section></div>
}
export default App
