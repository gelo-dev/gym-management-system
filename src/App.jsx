import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Users, CalendarDays, ScanLine, CreditCard, ReceiptText, ChartNoAxesCombined, Layers3, Bell, Settings as SettingsIcon, Dumbbell, ChevronDown, ChevronRight, Search, Menu, X, LogOut, Eye, EyeOff, Clock3, CircleHelp } from 'lucide-react'
import { useClock, useStore, useSession } from './context'
import { ActionProvider } from './forms'
import { Avatar, Field, matches } from './ui'
import { Dashboard, Reports } from './analytics'
import { Attendance, Expenses, MemberProfile, Members, Memberships, Notifications, Payments, Plans } from './records'
import { Settings } from './settings'
import { PublicSite } from './public-site'

const groups=[
  ['Workspace',[[ '/admin', 'Overview',LayoutDashboard,Dashboard],['/members','Members',Users,Members],['/memberships','Memberships',CalendarDays,Memberships],['/attendance','Attendance',ScanLine,Attendance]]],
  ['Finance',[['/payments','Payments',CreditCard,Payments],['/expenses','Expenses',ReceiptText,Expenses],['/reports','Reports',ChartNoAxesCombined,Reports]]],
  ['Management',[['/plans','Membership Plans',Layers3,Plans],['/notifications','Notifications',Bell,Notifications],['/settings','Settings',SettingsIcon,Settings]]],
]
const pages=groups.flatMap(([,items])=>items)
function Brand({logo,subtitle}) {
  return <div className="brand"><div className="brand-mark">{logo?<img src={logo} alt=""/>:<Dumbbell size={21} strokeWidth={2.5}/>}</div><div><strong>GYMCORE</strong>{subtitle&&<small>{subtitle}</small>}</div></div>
}
function Login() {
  const {session}=useSession()
  const navigate=useNavigate()
  const [show,setShow]=useState(false)
  const [error,setError]=useState('')
  function submit(e) {
    e.preventDefault()
    const values=new FormData(e.currentTarget)
    if(values.get('username')==='admin'&&values.get('password')==='admin123') {
      try {session(true);navigate('/admin',{replace:true})}catch{setError('This browser has blocked demo session storage.')}
    } else setError('Incorrect username or password.')
  }
  return <div className="entry"><header><Link to="/" aria-label="GYMCORE home"><Brand/></Link><Link to="/">Back to gym website</Link></header><main className="entry-main"><section className="entry-image"><h1>Run your gym.</h1><p>Manage memberships, check-ins, and payments from one place.</p></section><section className="entry-form"><div className="login-card"><div className="login-heading"><h2>Staff sign-in</h2><p>Enter your details to open the gym workspace.</p></div>
  <form onSubmit={submit}><Field label="Username"><input name="username" autoComplete="username" placeholder="Enter username" required/></Field><Field label="Password"><div className="password"><input name="password" aria-label="Password" type={show?'text':'password'} autoComplete="current-password" placeholder="Enter password" required/><button type="button" className="icon-btn" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></Field>{error&&<div className="notice" role="alert">{error}</div>}<button className="btn primary">Sign in</button></form>
  <div className="login-demo"><CircleHelp size={17}/><div><strong>Demonstration access</strong><p><code>admin</code> / <code>admin123</code></p><small>Demo sign-in provides no security for browser storage.</small></div></div></div></section></main></div>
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
  const [drawer,setDrawer]=useState(false)
  const [section,setSection]=useState('')
  const navigation=useRef()
  const [menu,setMenu]=useState(false)
  const profile=useRef()
  useEffect(()=>{
    if(!menu&&!drawer&&!section)return
    const escape=e=>{if(e.key==='Escape'){setDrawer(false);setMenu(false);setSection('')}}
    const click=e=>{if(profile.current&&!profile.current.contains(e.target))setMenu(false);if(navigation.current&&!navigation.current.contains(e.target)){setDrawer(false);setSection('')}}
    document.addEventListener('keydown',escape)
    document.addEventListener('pointerdown',click)
    return ()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',click)}
  },[menu,drawer,section])
  const unread=state.notifications.filter(n=>!n.isRead).length
  const base='/'+location.pathname.split('/')[1]
  const label=pages.find(([path])=>path===base)?.[1]??'Overview'
  const member=location.pathname.startsWith('/members/')?state.members.find(m=>m.id===location.pathname.split('/')[2]):null
  function closeNav(){setDrawer(false);setSection('')}
  return <ActionProvider><div className="shell site-shell">
    <header className="site-header"><div className="site-navbar">
      <Link to="/admin" className="site-brand" onClick={closeNav} aria-label="GYMCORE overview"><Brand logo={state.settings.gymLogo}/></Link>
      <div className="site-navigation" ref={navigation}>
        <button className="icon-btn site-toggle" aria-label={drawer?'Close navigation':'Open navigation'} aria-expanded={drawer} aria-controls="site-nav" onClick={()=>setDrawer(!drawer)}>{drawer?<X size={20}/>:<Menu size={20}/>}</button>
        <nav id="site-nav" className={drawer?'site-nav is-open':'site-nav'} aria-label="Main navigation">
          <NavLink to="/admin" end onClick={closeNav}>Overview</NavLink>
          {groups.map(([title,items])=>{
            const links=items.filter(([path])=>path!=='/admin')
            return <div className="site-group" key={title}>
              <button className={links.some(([path])=>path===base)?'selected':''} aria-expanded={section===title} onClick={()=>setSection(section===title?'':title)}>{title==='Workspace'?'Gym':title}<ChevronDown size={13}/></button>
              {section===title&&<div className="site-dropdown">{links.map(([path,name,Icon])=><NavLink key={path} to={path} onClick={closeNav}><Icon size={16}/>{name}{path==='/notifications'&&unread>0&&<small>{unread>99?'99+':unread}</small>}</NavLink>)}</div>}
            </div>
          })}
        </nav>
      </div>
      <div className="site-account"><Link className="icon-btn bell" aria-label={`Notifications, ${unread} unread`} to="/notifications" onClick={closeNav}><Bell size={18}/>{unread>0&&<i/>}</Link>
      <div className="header-profile" ref={profile}><button className="profile-trigger" aria-label="Admin menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Avatar name="Gym Admin"/><ChevronDown size={14}/></button>{menu&&<div className="profile-menu"><strong>Gym Admin</strong><small>Administrator</small><Link to="/settings" onClick={()=>setMenu(false)}><SettingsIcon size={15}/> Settings</Link><Link to="/" onClick={()=>setMenu(false)}>Gym website</Link><button onClick={()=>session(false)}><LogOut size={15}/> Log out</button></div>}</div></div>
    </div></header>
    <div className="workspace"><div className="site-utility">
      <div className="breadcrumbs">{member?<><Link to="/members">Members</Link><ChevronRight size={14}/><strong>{member.fullName}</strong></>:<strong>{label}</strong>}</div>
      <GlobalSearch/><LiveClock/>
    </div><main>
      {error&&location.pathname!=='/settings'&&<div className="notice">Local records need attention. <Link to="/settings">Open data settings</Link></div>}
      <Routes>{pages.map(([path,,,Component])=><Route key={path} path={path} element={<Component/>}/>)}<Route path="/members/:id" element={<MemberProfile/>}/><Route path="*" element={<Navigate replace to="/admin"/>}/></Routes>
    </main><footer className="site-footer"><span>{state.settings.gymName}</span><Link to="/settings">Workspace settings</Link></footer></div>
  </div></ActionProvider>
}
export function App() {
  const {signedIn}=useSession()
  return <Routes>
    {['/','/about','/contact','/gym-plans','/my-membership'].map(path=><Route key={path} path={path} element={<PublicSite/>}/>)}
    <Route path="/staff" element={signedIn?<Navigate replace to="/admin"/>:<Login/>}/>
    <Route path="*" element={signedIn?<Shell/>:<Navigate replace to="/staff"/>}/>
  </Routes>
}
