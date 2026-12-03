import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CalendarDays, Clock3, Dumbbell, Mail, MapPin, Menu, Phone, Quote, Trophy, Users, X } from 'lucide-react'
import { useClock, useSession, useStore } from './context'
import { balance, current, dayKey, eligible, membershipStatus, money, timestamp } from './domain'
import { Badge, Field, useFormat } from './ui'
import strengthPhoto from './assets/strength-training.webp'

const links=[['/','Home'],['/about','About Us'],['/gym-plans','Memberships'],['/contact','Contact']]
function GymBrand({settings,onClick}) {
  return <Link className="visitor-brand" to="/" onClick={onClick} aria-label={settings.gymName+' home'}>
    <span className="brand-mark">{settings.gymLogo?<img src={settings.gymLogo} alt=""/>:<Dumbbell size={21}/>}</span><strong>{settings.gymName}</strong>
  </Link>
}
function Home({settings}) {
  const now=useClock()
  const fmt=useFormat()
  const {website,timezone}=settings
  const featureEvent=website.eventTitle&&(!website.eventDate||website.eventDate>=dayKey(now,timezone))
  return <>
    <section className="visitor-hero">
      <div className="visitor-wrap"><p className="visitor-kicker">{settings.gymName}</p><h1>Make time<br/>to train.</h1>
        <p>Find a gym membership that fits your routine and check your access before your next visit.</p>
        <div className="actions"><Link className="btn primary" to="/gym-plans">Explore memberships</Link><Link className="btn ghost" to="/my-membership">Check my membership</Link></div>
      </div>
    </section>
    <section className="visitor-wrap gym-equipment" aria-labelledby="equipment-heading">
      <figure><img src={strengthPhoto} alt="Athlete preparing to lift a loaded barbell" loading="lazy" width="880" height="587"/><figcaption>Illustrative training photo</figcaption></figure>
      <div><p className="visitor-kicker">Training floor</p><h2 id="equipment-heading">Explore the equipment</h2>
        {website.equipment?<p className="gym-copy">{website.equipment}</p>:<><p>Ask the gym what equipment is available for your training routine before you visit.</p><ul><li>Free weights, racks, and benches</li><li>Cardio and conditioning equipment</li><li>Strength machines and accessories</li></ul></>}
        <Link className="visitor-text-link" to="/contact">Ask about equipment</Link>
      </div>
    </section>
    <section className="gym-community"><div className="visitor-wrap gym-card-grid">
      <article><CalendarDays size={25}/><h2>Upcoming events</h2>
        {featureEvent?<><h3>{website.eventTitle}</h3>{website.eventDate&&<time dateTime={website.eventDate}>{fmt(timestamp(website.eventDate,timezone))}</time>}{website.eventDetails&&<p className="gym-copy">{website.eventDetails}</p>}</>:<p>There are no events listed right now. Contact the gym to ask about upcoming sessions or community activities.</p>}
        <Link className="visitor-text-link" to="/contact">{featureEvent?'Ask about this event':'Ask about upcoming events'}</Link>
      </article>
      <article><Quote size={25}/><h2>Member feedback</h2>
        {website.feedback?<figure><blockquote className="gym-copy">{website.feedback}</blockquote>{website.feedbackAttribution&&<figcaption>{website.feedbackAttribution}</figcaption>}</figure>:<p>Tell us what worked for you or what could make your next gym visit better.</p>}
        <Link className="visitor-text-link" to="/contact">Share your feedback</Link>
      </article>
    </div></section>
    <section className="visitor-wrap visitor-next">
      <div><h2>Planning your first visit?</h2><p>Contact the gym to ask about joining, opening hours, or which membership is right for you.</p><Link to="/contact" className="visitor-text-link">Contact the gym</Link></div>
      <div><h2>Already a member?</h2><p>Look up your gym access, renewal date, payment balance, and most recent check-in.</p><Link to="/my-membership" className="visitor-text-link">My membership</Link></div>
    </section>
  </>
}
function Directions({address}) {
  const query=new URLSearchParams({api:'1',query:address})
  return <a className="btn" href={`https://www.google.com/maps/search/?${query}`}>View on Google Maps</a>
}
function About({settings}) {
  return <div className="visitor-wrap visitor-page">
    <section className="visitor-about">
      <div><p className="visitor-kicker">About us</p><h1>{settings.gymName}</h1>
        <p className="visitor-lead">{settings.gymAbout||'Find a membership that fits your routine and plan your first visit.'}</p>
        <div className="actions"><Link className="btn primary" to="/gym-plans">View memberships</Link><Link className="btn" to="/contact">Contact the gym</Link></div>
      </div><figure><div className="visitor-about-photo"/><figcaption className="gym-caption">Illustrative gym photo</figcaption></figure>
    </section>
    <section className="gym-location">
      <MapPin size={29}/><div><h2>Location and opening hours</h2>
        <p className="gym-copy">{settings.gymAddress||'Contact the gym for the address and directions.'}</p>
        {settings.gymHours&&<p className="gym-copy">{settings.gymHours}</p>}
      </div>
      {settings.gymAddress?<Directions address={settings.gymAddress}/>:<Link className="btn" to="/contact">Contact the gym</Link>}
    </section>
    <div className="gym-card-grid gym-about-details">
      <section><Trophy size={24}/><h2>Member results</h2><p className="gym-copy">{settings.website.results||'Progress can mean building a consistent routine, lifting more over time, or reaching a new personal milestone. Member stories can be shared here with their permission.'}</p></section>
      <section><Users size={24}/><h2>Gym management</h2><p className="gym-copy">{settings.website.management||'Contact the gym team with questions about membership, gym access, or your experience on the training floor.'}</p><Link className="visitor-text-link" to="/contact">Contact the team</Link></section>
    </div>
  </div>
}
function Contact({settings}) {
  const phone=settings.gymPhone.replace(/[^+\d]/g,'')
  const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.gymEmail)?settings.gymEmail:''
  const details=[
    {label:'Location',Icon:MapPin,value:settings.gymAddress},
    {label:'Opening hours',Icon:Clock3,value:settings.gymHours},
    {label:'Phone',Icon:Phone,value:settings.gymPhone,href:phone?`tel:${phone}`:undefined},
    {label:'Email',Icon:Mail,value:settings.gymEmail,href:email?`mailto:${encodeURIComponent(email)}`:undefined},
  ]
  return <section className="visitor-wrap visitor-page">
    <h1>Contact</h1><p className="visitor-lead">Reach out to {settings.gymName} about joining, renewals, or your next visit.</p>
    <dl className="visitor-contact">{details.map(({label,Icon,value,href})=><div key={label}><dt><Icon size={20}/>{label}</dt><dd>{href?<a href={href}>{value}</a>:value||'Details coming soon'}</dd></div>)}</dl>
  </section>
}
function PublicPlans({state}) {
  const plans=state.plans.filter(plan=>plan.isActive)
  return <section className="visitor-wrap visitor-page">
    <h1>Gym memberships</h1><p className="visitor-lead">Compare available plans and contact the gym to join or renew.</p>
    {plans.length?<div className="visitor-plans">{plans.map(plan=><article key={plan.id}>
      <CalendarDays size={22}/><h2>{plan.name}</h2><p className="visitor-price"><strong>{money(plan.priceCentavos)}</strong><span> / {plan.duration===1?plan.durationUnit:`${plan.duration} ${plan.durationUnit}s`}</span></p>
      {plan.description&&<p>{plan.description}</p>}
    </article>)}</div>:<p>Contact the gym for current membership options.</p>}
    <Link className="btn primary" to="/contact">Contact the gym</Link>
  </section>
}
const digits=value=>value.replace(/\D/g,'')
function findMember(state,code,phone) {
  const normalized=digits(phone)
  if(!normalized)return undefined
  return state.members.find(member=>!member.isArchived&&member.memberCode.toUpperCase()===code.trim().toUpperCase()&&digits(member.phone)===normalized)
}
const statusDetails={
  Active:'Your membership is current. You can check in at the gym.',
  'Expiring Soon':'Your membership is still active. Contact the gym to renew before it ends.',
  Expired:'Your membership has ended. Contact the gym to renew before your next visit.',
  Upcoming:'Your membership will become available on the start date.',
  'Pending Payment':'Settle the balance with the gym to activate this membership.',
  Cancelled:'This membership was cancelled. Contact the gym for your options.',
  'No Membership':'There is no membership on file for this member. Contact the gym to get started.',
}
function MemberSummary({member,state,clear}) {
  const now=useClock()
  const fmt=useFormat()
  const membership=current(state,member.id,now)
  const status=membershipStatus(state,membership,now)
  const payment=balance(state,membership,now)
  const lastVisit=state.attendance.filter(visit=>visit.memberId===member.id).reduce((latest,visit)=>!latest||visit.checkInAt>latest?visit.checkInAt:latest,null)
  return <article className="visitor-summary">
    <div className="visitor-summary-head"><div><h2>{member.fullName}</h2><p className="mono">{member.memberCode}</p></div><Badge>{status}</Badge></div>
    <p>{statusDetails[status]}</p>
    <dl>
      <div><dt>Gym access</dt><dd>{eligible(status)?'Available':'See gym staff'}</dd></div>
      <div><dt>Plan</dt><dd>{membership?.planNameSnapshot??'—'}</dd></div>
      <div><dt>Starts</dt><dd>{fmt(membership?.startAt,true)}</dd></div>
      <div><dt>Membership ends</dt><dd>{fmt(membership?.expiresAt,true)}</dd></div>
      <div><dt>Payment status</dt><dd>{membership?payment.status:'—'}</dd></div>
      <div><dt>Outstanding balance</dt><dd>{membership?money(payment.remaining):'—'}</dd></div>
      <div><dt>Last check-in</dt><dd>{fmt(lastVisit,true)}</dd></div>
    </dl>
    <div className="actions"><Link className="btn" to="/contact">Contact the gym</Link><button className="btn" onClick={clear}>Clear result</button></div>
  </article>
}
function MyMembership({state}) {
  const [code,setCode]=useState('')
  const [phone,setPhone]=useState('')
  const [lookup,setLookup]=useState(null)
  const [error,setError]=useState('')
  const member=lookup&&findMember(state,lookup.code,lookup.phone)
  const demoCode='GYM-0001'
  const demoPhone='09000000001'
  const demo=findMember(state,demoCode,demoPhone)?.id==='member-0'
  function search(searchCode,searchPhone) {
    if(!findMember(state,searchCode,searchPhone)){
      setLookup(null);setError('No matching member was found in this browser. Check the code and registered phone number.');return
    }
    setError('');setLookup({code:searchCode,phone:searchPhone});setPhone('')
  }
  return <section className="visitor-wrap visitor-page">
    <h1>My membership</h1><p className="visitor-lead">Check your gym access, membership dates, and payment balance.</p>
    <div className="visitor-lookup">
      <form onSubmit={event=>{event.preventDefault();search(code,phone)}}>
        <h2>Find your membership</h2>
        <Field label="Member code"><input value={code} onChange={e=>setCode(e.target.value)} placeholder="GYM-0001" autoComplete="off" required/></Field>
        <Field label="Registered phone number"><input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="off" required/></Field>
        {error&&<p className="notice" role="alert">{error}</p>}
        <div className="actions"><button className="btn primary">Check status</button>{demo&&<button type="button" className="btn" onClick={()=>{setCode(demoCode);search(demoCode,demoPhone)}}>Try demo member</button>}</div>
        <small>Demo lookup uses records stored in this browser. Contact the gym for your official membership status.</small>
      </form>
      {member&&<MemberSummary member={member} state={state} clear={()=>{setLookup(null);setCode('')}}/>}
    </div>
  </section>
}
export function PublicSite() {
  const {state}=useStore()
  const {signedIn}=useSession()
  const {pathname}=useLocation()
  const [mobile,setMobile]=useState(false)
  useEffect(()=>{window.scrollTo(0,0)},[pathname])
  const {settings}=state
  const pages={'/':<Home settings={settings}/>,'/about':<About settings={settings}/>,'/gym-plans':<PublicPlans state={state}/>,'/contact':<Contact settings={settings}/>,'/my-membership':<MyMembership state={state}/>}
  return <div className="visitor-site">
    <header className="visitor-header" onKeyDown={event=>{if(event.key==='Escape')setMobile(false)}}><div className="visitor-wrap">
      <GymBrand settings={settings} onClick={()=>setMobile(false)}/>
      <button className="icon-btn visitor-toggle" aria-label={mobile?'Close navigation':'Open navigation'} aria-controls="visitor-nav" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>{mobile?<X size={21}/>:<Menu size={21}/>}</button>
      <nav id="visitor-nav" className={mobile?'is-open':''} aria-label="Gym website">
        {links.map(([path,label])=><NavLink key={path} to={path} end onClick={()=>setMobile(false)}>{label}</NavLink>)}
        <NavLink className="btn" to="/my-membership" onClick={()=>setMobile(false)}>My membership</NavLink>
      </nav>
    </div></header>
    <main className="visitor-main">{pages[pathname]}</main>
    <footer className="visitor-footer"><div className="visitor-wrap">
      <strong>{settings.gymName}</strong><Link to="/contact">Contact</Link><Link to={signedIn?'/admin':'/staff'}>{signedIn?'Admin workspace':'Staff sign-in'}</Link>
    </div></footer>
  </div>
}
