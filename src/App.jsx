import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Users, CalendarDays, ScanLine, CreditCard, ReceiptText, ChartNoAxesCombined, Layers3, Bell, Settings as SettingsIcon, PanelLeftClose, PanelLeftOpen, Dumbbell, ChevronDown, ChevronRight, Search, Menu, X, LogOut, Eye, EyeOff, LockKeyhole, Clock3, CircleHelp } from 'lucide-react'
import { useClock, useStore, useSession } from './context'
import { ActionProvider } from './forms'
import { Avatar, Field, matches } from './ui'
import { Dashboard, Reports } from './analytics'
import { Attendance, Expenses, MemberProfile, Members, Memberships, Notifications, Payments, Plans } from './records'
import { Settings } from './settings'

const groups=[
  ['Workspace',[[ '/', 'Overview',LayoutDashboard,Dashboard],['/members','Members',Users,Members],['/memberships','Memberships',CalendarDays,Memberships],['/attendance','Attendance',ScanLine,Attendance]]],
  ['Finance',[['/payments','Payments',CreditCard,Payments],['/expenses','Expenses',ReceiptText,Expenses],['/reports','Reports',ChartNoAxesCombined,Reports]]],
  ['Management',[['/plans','Membership Plans',Layers3,Plans],['/notifications','Notifications',Bell,Notifications],['/settings','Settings',SettingsIcon,Settings]]],
]
const pages=groups.flatMap(([,items])=>items)
function Brand({logo,subtitle}) {
  return <div className="brand"><div className="brand-mark">{logo?<img src={logo} alt=""/>:<Dumbbell size={21} strokeWidth={2.5}/>}</div><div><strong>GYMCORE</strong>{subtitle&&<small>{subtitle}</small>}</div></div>
}
function Login() {
  const {session}=useSession()
  const [show,setShow]=useState(false)
  const [error,setError]=useState('')
  function submit(e) {
    e.preventDefault()
    const values=new FormData(e.currentTarget)
    if(values.get('username')==='admin'&&values.get('password')==='admin123') {
      try {session(true)}catch{setError('This browser has blocked demo session storage.')}
    } else setError('Incorrect username or password.')
  }
  return <div className="login"><div className="login-card"><Brand subtitle="Gym management"/><div className="login-heading"><div className="login-icon"><LockKeyhole size={21}/></div><h1>Sign in to GYMCORE</h1><p>Access your gym management workspace.</p></div>
  <form onSubmit={submit}><Field label="Username"><input name="username" autoComplete="username" placeholder="Enter username" required/></Field><Field label="Password"><div className="password"><input name="password" aria-label="Password" type={show?'text':'password'} autoComplete="current-password" placeholder="Enter password" required/><button type="button" className="icon-btn" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></Field>{error&&<div className="notice" role="alert">{error}</div>}<button className="btn primary">Sign in</button></form>
  <div className="login-demo"><CircleHelp size={17}/><div><strong>Demonstration access</strong><p><code>admin</code> / <code>admin123</code></p><small>Demo sign-in provides no security for browser storage.</small></div></div></div></div>
}
function LiveClock() {
  const now=useClock()
  const {state}=useStore()
  const timeZone=state.settings.timezone
  const date=new Intl.DateTimeFormat('en-US',{timeZone,month:'long',day:'numeric',year:'numeric'}).format(now)
  const time=new Intl.DateTimeFormat('en-US',{timeZone,hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true}).format(now)
  return <time className="live-clock" dateTime={new Date(now).toISOString()} title={timeZone}><Clock3 size={15}/><span>{date}</span><i/><span className="mono">{time}</span></time>
}
function GlobalSearch() {
  const {state}=useStore()
  const navigate=useNavigate()
  const [query,setQuery]=useState('')
  const [active,setActive]=useState(false)
  const input=useRef()
  useEffect(()=>{
    const focus=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.current.focus()}}
    window.addEventListener('keydown',focus)
    return ()=>window.removeEventListener('keydown',focus)
  },[])
  const results=query.trim()?state.members.filter(m=>!m.isArchived&&matches(query,m.fullName,m.memberCode,m.phone)).slice(0,6):[]
  function pick(id) {navigate('/members/'+id);setQuery('');setActive(false);input.current.blur()}
  return <div className="global-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setActive(false)}}>
    <label className="search"><Search size={16}/><input ref={input} aria-label="Global member search" placeholder="Search members…" value={query} onFocus={()=>setActive(true)} onChange={e=>{setQuery(e.target.value);setActive(true)}} onKeyDown={e=>{if(e.key==='Escape')setActive(false);if(e.key==='Enter'&&results.length)pick(results[0].id)}}/><kbd>Ctrl K</kbd></label>
    {active&&query.trim()&&<div className="search-results">{results.length?results.map(m=><button key={m.id} onClick={()=>pick(m.id)}><Avatar name={m.fullName}/><span>{m.fullName}<small>{m.memberCode}</small></span></button>):<p>No matching members.</p>}</div>}
  </div>
}
function Shell() {
  const {state,error}=useStore()
  const {session}=useSession()
  const location=useLocation()
  const [collapsed,setCollapsed]=useState(false)
  const [drawer,setDrawer]=useState(false)
  const [menu,setMenu]=useState(false)
  const profile=useRef()
  useEffect(()=>{
    if(!menu&&!drawer)return
    const escape=e=>{if(e.key==='Escape'){setDrawer(false);setMenu(false)}}
    const click=e=>{if(profile.current&&!profile.current.contains(e.target))setMenu(false)}
    document.addEventListener('keydown',escape)
    document.addEventListener('pointerdown',click)
    return ()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',click)}
  },[menu,drawer])
  const unread=state.notifications.filter(n=>!n.isRead).length
  const base='/'+location.pathname.split('/')[1]
  const label=pages.find(([path])=>path===base)?.[1]??'Overview'
  const member=location.pathname.startsWith('/members/')?state.members.find(m=>m.id===location.pathname.split('/')[2]):null
  return <ActionProvider><div className={'shell'+(collapsed?' collapsed':'')}>
    {drawer&&<button className="drawer-overlay" aria-label="Close navigation" onClick={()=>setDrawer(false)}/>}
    <aside className={'sidebar'+(drawer?' is-open':'')} aria-label="Main navigation">
      <div className="sidebar-top"><Brand logo={state.settings.gymLogo} subtitle={state.settings.gymName}/><button className="icon-btn collapse-control" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'}>{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button><button className="icon-btn drawer-close" onClick={()=>setDrawer(false)} aria-label="Close navigation"><X size={18}/></button></div>
      <nav>{groups.map(([title,items])=><div className="nav-group" key={title}><h2>{title}</h2>{items.map(([path,name,Icon])=><NavLink key={path} title={name} to={path} end={path==='/'} onClick={()=>setDrawer(false)}><Icon size={17}/><span>{name}</span>{path==='/notifications'&&unread>0&&<small>{unread>99?'99+':unread}</small>}</NavLink>)}</div>)}</nav>
      <div className="sidebar-profile"><Avatar name="Gym Admin"/><span><b>Gym Admin</b><small>Administrator</small></span><button className="icon-btn" title="Log out" aria-label="Log out" onClick={()=>session(false)}><LogOut size={16}/></button></div>
    </aside>
    <div className="workspace"><header className="topbar">
      <button className="icon-btn drawer-open" aria-label="Open navigation" onClick={()=>setDrawer(true)}><Menu size={21}/></button>
      <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14}/>{member?<><Link to="/members">Members</Link><ChevronRight size={14}/><strong>{member.fullName}</strong></>:<strong>{label}</strong>}</div>
      <div className="topbar-end"><GlobalSearch/><LiveClock/><Link className="icon-btn bell" aria-label={`Notifications, ${unread} unread`} to="/notifications"><Bell size={18}/>{unread>0&&<i/>}</Link>
      <div className="header-profile" ref={profile}><button className="profile-trigger" aria-label="Admin menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Avatar name="Gym Admin"/><ChevronDown size={14}/></button>{menu&&<div className="profile-menu"><strong>Gym Admin</strong><small>Administrator</small><Link to="/settings" onClick={()=>setMenu(false)}><SettingsIcon size={15}/> Settings</Link><button onClick={()=>session(false)}><LogOut size={15}/> Log out</button></div>}</div></div>
    </header><main>
      {error&&location.pathname!=='/settings'&&<div className="notice">Local records need attention. <Link to="/settings">Open data settings</Link></div>}
      <Routes>{pages.map(([path,,,Component])=><Route key={path} path={path} element={<Component/>}/>)}<Route path="/members/:id" element={<MemberProfile/>}/><Route path="*" element={<Navigate replace to="/"/>}/></Routes>
    </main></div>
  </div></ActionProvider>
}
export function App() {
  const {signedIn}=useSession()
  return signedIn?<Shell/>:<Login/>
}
