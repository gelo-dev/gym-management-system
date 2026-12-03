import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Plus, Search, CreditCard, CalendarPlus, UserCheck, Pencil, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { useStore, useClock } from './context'
import { useActions } from './forms'
import { Badge, Avatar, DataTable, Heading, Panel, Metric, Modal, Field, option, matches, useFormat, Empty } from './ui'
import { current, membershipStatus, balance, countdown, memberName, money, methods, categories, dayKey, checkOut, statuses } from './domain'

const col=(label,value,render)=>({label,value,render})
const actions=render=>({label:'Actions',render})
const button=(label,onClick,Icon,primary=false)=><button type="button" className={'btn'+(primary?' primary':'')} onClick={onClick}>{Icon&&<Icon size={15}/>} {label}</button>
const who=(member,avatar=false)=>member?<Link className="person" to={'/members/'+member.id}>{avatar&&<Avatar name={member.fullName}/>}<span><b>{member.fullName}</b><small className="mono">{member.memberCode}</small></span></Link>:'—'
const lookup=(s,id)=>s.members.find(m=>m.id===id)
const search=(value,set,placeholder='Search records…')=><label className="search"><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={event=>set(event.target.value)}/></label>
const filter=(value,set,label,values)=><select aria-label={label} value={value} onChange={event=>set(event.target.value)}>{option('',label)}{values.map(v=>option(v))}</select>
const date=(value,set,label)=><label className="compact-date"><span>{label}</span><input aria-label={label} type="date" value={value} onChange={e=>set(e.target.value)}/></label>
const range=(value,from,to,zone)=>{const day=dayKey(value,zone);return (!from||day>=from)&&(!to||day<=to)}
function Menu({items}) {
  return <details className="row-menu"><summary aria-label="Record actions">•••</summary><div>{items.filter(Boolean).map(([label,callback])=><button type="button" key={label} onClick={e=>{e.currentTarget.closest('details').open=false;callback()}}>{label}</button>)}</div></details>
}
export function Members() {
  const {state}=useStore()
  const now=useClock()
  const open=useActions()
  const fmt=useFormat()
  const [query,setQuery]=useState('')
  const [status,setStatus]=useState('')
  const [archived,setArchived]=useState(false)
  const rows=state.members.filter(m=>m.isArchived===archived&&matches(query,m.fullName,m.memberCode,m.phone)).map(m=>{
    const membership=current(state,m.id,now)
    return {...m,membership,status:membershipStatus(state,membership,now),payment:balance(state,membership)}
  }).filter(m=>!status||m.status===status)
  return <><Heading title="Members" description="Manage member records, membership access, and account history.">{button('Register member',()=>open({kind:'register'}),Plus,true)}</Heading>
    <Panel>
      <div className="tabs"><button className={!archived?'selected':''} onClick={()=>setArchived(false)}>Member directory</button><button className={archived?'selected':''} onClick={()=>setArchived(true)}>Archived</button></div>
      <DataTable rows={rows} exportName="gymcore-members" toolbar={<>{search(query,setQuery,'Search members…')}{filter(status,setStatus,'All statuses',statuses)}</>} columns={[
        col('Member',m=>m.fullName,m=>who(m,true)),col('Member ID',m=>m.memberCode,m=><span className="mono">{m.memberCode}</span>),col('Contact',m=>m.phone),col('Registered',m=>m.registeredAt,m=>fmt(m.registeredAt)),col('Plan',m=>m.membership?.planNameSnapshot??'—'),col('Start',m=>m.membership?.startAt,m=>fmt(m.membership?.startAt,true)),col('Expiration',m=>m.membership?.expiresAt,m=>fmt(m.membership?.expiresAt,true)),col('Remaining',m=>m.membership?Math.max(0,+new Date(m.membership.expiresAt)-now):0,m=>m.membership?countdown(m.membership.expiresAt,now):'—'),col('Membership',m=>m.status,m=><Badge>{m.status}</Badge>),col('Payment',m=>m.membership?m.payment.status:'—',m=>m.membership?<Badge>{m.payment.status}</Badge>:'—'),
        actions(m=><Menu items={m.isArchived?[['Restore member',()=>open({kind:'restore',id:m.id})]]:[['Edit member',()=>open({kind:'edit',id:m.id})],['Renew membership',()=>open({kind:'renew',id:m.id})],['Record payment',()=>open({kind:'pay',id:m.id,membershipId:m.membership?.id})],['Archive member',()=>open({kind:'archive',id:m.id})]]}/>)
      ]}/>
    </Panel></>
}
function membershipColumns(state,now,fmt,open,memberColumn=true) {
  return [
    ...(memberColumn?[col('Member',m=>memberName(state,m.memberId),m=>who(lookup(state,m.memberId),true))]:[]),
    col('Plan',m=>m.planNameSnapshot),col('Starts',m=>m.startAt,m=>fmt(m.startAt,true)),col('Expires',m=>m.expiresAt,m=>fmt(m.expiresAt,true)),
    col('Remaining',m=>Math.max(0,+new Date(m.expiresAt)-now),m=>countdown(m.expiresAt,now,true)),
    col('Membership status',m=>membershipStatus(state,m,now),m=><Badge>{membershipStatus(state,m,now)}</Badge>),
    col('Payment status',m=>balance(state,m).status,m=><Badge>{balance(state,m).status}</Badge>),
    col('Balance',m=>balance(state,m).remaining/100,m=>money(balance(state,m).remaining)),
    actions(m=><Menu items={[
      !m.cancelledAt&&balance(state,m).remaining>0&&['Record payment',()=>open({kind:'pay',id:m.memberId,membershipId:m.id})],
      !lookup(state,m.memberId)?.isArchived&&['Renew member',()=>open({kind:'renew',id:m.memberId})],
      !m.cancelledAt&&balance(state,m).remaining>0&&['Adjust membership dates',()=>open({kind:'reschedule',id:m.id})],
      !m.cancelledAt&&['Cancel period',()=>open({kind:'cancel',id:m.id})],
    ]}/>)
  ]
}
export function Memberships() {
  const {state}=useStore()
  const now=useClock()
  const fmt=useFormat()
  const open=useActions()
  const [query,setQuery]=useState('')
  const [status,setStatus]=useState('')
  const rows=[...state.memberships].reverse().filter(m=>(!status||membershipStatus(state,m,now)===status)&&matches(query,memberName(state,m.memberId),lookup(state,m.memberId)?.memberCode,m.planNameSnapshot))
  return <><Heading title="Memberships" description="Track membership periods, renewals, and upcoming expirations.">{button('Renew membership',()=>open({kind:'renew'}),CalendarPlus,true)}</Heading><Panel><DataTable rows={rows} columns={membershipColumns(state,now,fmt,open)} toolbar={<>{search(query,setQuery,'Search memberships…')}{filter(status,setStatus,'All statuses',statuses.filter(s=>s!=='No Membership'))}</>}/></Panel></>
}
function paymentColumns(state,fmt,open,detail,memberColumn=true) {
  const reversed=p=>p.recordType==='reversal'||state.payments.some(r=>r.reversedPaymentId===p.id)
  return [col('Transaction ID',p=>p.transactionCode,p=><button className="text-btn mono" onClick={()=>detail(p)}>{p.transactionCode}</button>),
    ...(memberColumn?[col('Member',p=>memberName(state,p.memberId),p=>who(lookup(state,p.memberId)))]:[]),
    ...(memberColumn?[col('Member ID',p=>lookup(state,p.memberId)?.memberCode)]:[]),
    col('Period',p=>state.memberships.find(m=>m.id===p.membershipId)?.startAt,p=>{const m=state.memberships.find(m=>m.id===p.membershipId);return m?fmt(m.startAt)+' – '+fmt(m.expiresAt):'—'}),
    col('Payment date',p=>p.paidAt,p=>fmt(p.paidAt,true)),col('Method',p=>p.paymentMethod),col('Reference',p=>p.referenceNumber,p=>p.referenceNumber||'—'),col('Amount',p=>(p.recordType==='reversal'?-1:1)*p.amountCentavos/100,p=>money((p.recordType==='reversal'?-1:1)*p.amountCentavos)),col('Status',p=>reversed(p)?'Reversed':'Recorded',p=><Badge>{reversed(p)?'Reversed':'Recorded'}</Badge>),
    actions(p=><Menu items={[[ 'View details',()=>detail(p)],!reversed(p)&&['Correct payment',()=>open({kind:'correct',id:p.id})],!reversed(p)&&['Reverse payment',()=>open({kind:'reverse',id:p.id})]]}/>)
  ]
}
function PaymentDetail({payment:p,close}) {
  const {state}=useStore()
  const fmt=useFormat()
  const member=lookup(state,p.memberId)
  const period=state.memberships.find(m=>m.id===p.membershipId)
  return <Modal title="Payment details" onClose={close}><article className="print-sheet receipt">
    <strong>{state.settings.gymName}</strong><h2>{p.recordType==='reversal'?'Payment reversal':'Payment acknowledgment'}</h2>
    <p>{state.settings.gymAddress}</p><dl><dt>Transaction</dt><dd className="mono">{p.transactionCode}</dd><dt>Member</dt><dd>{member?.fullName} · {member?.memberCode}</dd><dt>Membership period</dt><dd>{fmt(period?.startAt)} – {fmt(period?.expiresAt)}</dd><dt>Recorded date</dt><dd>{fmt(p.paidAt,true)}</dd><dt>Payment method</dt><dd>{p.paymentMethod}</dd><dt>Reference</dt><dd>{p.referenceNumber||'—'}</dd><dt>Status</dt><dd>{p.recordType==='reversal'||state.payments.some(r=>r.reversedPaymentId===p.id)?'Reversed':'Recorded'}</dd><dt>Amount</dt><dd><strong>{money(p.amountCentavos*(p.recordType==='reversal'?-1:1))}</strong></dd>{p.notes&&<><dt>Notes</dt><dd>{p.notes}</dd></>}</dl>
  </article><div className="dialog-footer">{button('Print acknowledgment',()=>window.print(),Printer,true)}</div></Modal>
}
export function Payments() {
  const {state}=useStore()
  const fmt=useFormat()
  const open=useActions()
  const [query,setQuery]=useState('')
  const [method,setMethod]=useState('')
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [detail,setDetail]=useState(null)
  const rows=state.payments.filter(p=>(!method||p.paymentMethod===method)&&range(p.paidAt,from,to,state.settings.timezone)&&matches(query,p.transactionCode,p.referenceNumber,memberName(state,p.memberId),lookup(state,p.memberId)?.memberCode)).sort((a,b)=>b.paidAt.localeCompare(a.paidAt))
  return <><Heading title="Payments" description="Record collections, settle balances, and review transactions.">{button('Record payment',()=>open({kind:'pay'}),Plus,true)}</Heading><Panel><DataTable rows={rows} columns={paymentColumns(state,fmt,open,setDetail)} exportName="gymcore-payments" toolbar={<>{search(query,setQuery,'Search transactions…')}{filter(method,setMethod,'All methods',methods)}{date(from,setFrom,'From')}{date(to,setTo,'To')}</>}/></Panel>{detail&&<PaymentDetail payment={detail} close={()=>setDetail(null)}/>}</>
}
function attendanceColumns(state,now,fmt,checkout,memberColumn=true) {
  return [
    ...(memberColumn?[col('Member',a=>memberName(state,a.memberId),a=>who(lookup(state,a.memberId),true))]:[]),
    col('Membership',a=>membershipStatus(state,current(state,a.memberId,now),now),a=><Badge>{membershipStatus(state,current(state,a.memberId,now),now)}</Badge>),
    col('Check in',a=>a.checkInAt,a=>fmt(a.checkInAt,true)),col('Check out',a=>a.checkOutAt,a=>fmt(a.checkOutAt,true)),col('Duration',a=>(a.checkOutAt?+new Date(a.checkOutAt):now)-+new Date(a.checkInAt),a=>countdown(a.checkOutAt??now,+new Date(a.checkInAt),true)),col('Status',a=>a.checkOutAt?'Completed':'Inside',a=><Badge>{a.checkOutAt?'Completed':'Inside'}</Badge>),col('Override',a=>a.overrideReason,a=>a.overrideReason||'—'),
    actions(a=>a.checkOutAt?'—':button('Check out',()=>checkout(a.id)))
  ]
}
export function Attendance() {
  const {state,change}=useStore()
  const now=useClock()
  const fmt=useFormat()
  const open=useActions()
  const [query,setQuery]=useState('')
  const [mode,setMode]=useState('today')
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [person,setPerson]=useState('')
  const zone=state.settings.timezone
  const today=dayKey(now,zone)
  const rows=state.attendance.filter(a=>matches(query,memberName(state,a.memberId),lookup(state,a.memberId)?.memberCode)&&(!person||a.memberId===person)&&(mode!=='inside'||!a.checkOutAt)&&(mode!=='today'||dayKey(a.checkInAt,zone)===today)&&range(a.checkInAt,from,to,zone)).sort((a,b)=>b.checkInAt.localeCompare(a.checkInAt))
  const checkout=id=>{try{change(s=>{checkOut(s,id,Date.now())});toast.success('Member checked out')}catch(e){toast.error(e.message)}}
  return <><Heading title="Attendance" description="Check members in and out, and review visit history.">{button('Check in member',()=>open({kind:'attendance'}),UserCheck,true)}</Heading><div className="metric-grid three"><Metric label="Currently inside" value={state.attendance.filter(a=>!a.checkOutAt).length}/><Metric label="Today’s check-ins" value={state.attendance.filter(a=>dayKey(a.checkInAt,zone)===today).length}/><Metric label="Total visits" value={state.attendance.length}/></div><Panel>
    <div className="tabs">{[['today','Today'],['inside','Currently inside'],['history','Visit history']].map(([id,label])=><button key={id} className={mode===id?'selected':''} onClick={()=>{setMode(id);setFrom('');setTo('')}}>{label}</button>)}</div>
    <DataTable rows={rows} columns={attendanceColumns(state,now,fmt,checkout)} exportName="gymcore-attendance" toolbar={<>{search(query,setQuery,'Search by name or member ID…')}<select aria-label="Member filter" value={person} onChange={e=>setPerson(e.target.value)}>{option('','All members')}{state.members.map(m=>option(m.id,m.fullName))}</select>{mode==='history'&&<>{date(from,setFrom,'From')}{date(to,setTo,'To')}</>}</>}/>
  </Panel></>
}
export function Expenses() {
  const {state}=useStore()
  const now=useClock()
  const fmt=useFormat()
  const open=useActions()
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('')
  const [status,setStatus]=useState('')
  const zone=state.settings.timezone
  const month=dayKey(now,zone).slice(0,7)
  const total=state.expenses.filter(e=>!e.voidedAt&&dayKey(e.expenseDate,zone).startsWith(month)).reduce((sum,e)=>sum+e.amountCentavos,0)
  const rows=state.expenses.filter(e=>(!category||e.category===category)&&(!status||(status==='Voided')===Boolean(e.voidedAt))&&matches(query,e.title,e.notes,e.paymentMethod)).sort((a,b)=>b.expenseDate.localeCompare(a.expenseDate))
  return <><Heading title="Expenses" description="Monitor operating expenses and maintain spending records.">{button('Add expense',()=>open({kind:'expense'}),Plus,true)}</Heading><div className="metric-grid three"><Metric label="This month’s expenses" value={money(total)}/><Metric label="Recorded expenses" value={state.expenses.filter(e=>!e.voidedAt).length}/><Metric label="Voided expenses" value={state.expenses.filter(e=>e.voidedAt).length}/></div><Panel><DataTable rows={rows} exportName="gymcore-expenses" toolbar={<>{search(query,setQuery,'Search expenses…')}{filter(category,setCategory,'All categories',categories)}{filter(status,setStatus,'All statuses',['Recorded','Voided'])}</>} columns={[
    col('Expense',e=>e.title),col('Category',e=>e.category),col('Date',e=>e.expenseDate,e=>fmt(e.expenseDate)),col('Method',e=>e.paymentMethod),col('Amount',e=>e.amountCentavos/100,e=>money(e.amountCentavos)),col('Status',e=>e.voidedAt?'Voided':'Recorded',e=><Badge>{e.voidedAt?'Voided':'Recorded'}</Badge>),col('Notes',e=>[e.notes,e.voidReason].filter(Boolean).join(' · ')||'—'),actions(e=>e.voidedAt?'—':<Menu items={[[ 'Edit expense',()=>open({kind:'expense',id:e.id})],['Void expense',()=>open({kind:'void',id:e.id})]]}/>)
  ]}/></Panel></>
}
export function Plans() {
  const {state}=useStore()
  const open=useActions()
  return <><Heading title="Membership Plans" description="Manage the plans, pricing, and durations available to members.">{button('Create plan',()=>open({kind:'plan'}),Plus,true)}</Heading>
  {state.plans.length?<div className="plan-grid">{state.plans.map(p=><Panel key={p.id} title={p.name} action={<Badge>{p.isActive?'Enabled':'Disabled'}</Badge>}><div className="plan-body"><strong>{money(p.priceCentavos)}</strong><span> / {p.duration===1?'':p.duration+' '}{p.durationUnit}{p.duration>1?'s':''}</span><p>{p.description||'No description provided.'}</p>{button('Edit plan',()=>open({kind:'plan',id:p.id}),Pencil)}</div></Panel>)}</div>:<Panel><Empty>Create a plan to start assigning memberships.</Empty></Panel>}</>
}
export function MemberProfile() {
  const {id}=useParams()
  const {state,change}=useStore()
  const now=useClock()
  const open=useActions()
  const fmt=useFormat()
  const [tab,setTab]=useState('Membership history')
  const [detail,setDetail]=useState(null)
  const m=lookup(state,id)
  if(!m)return <Empty>Member not found.</Empty>
  const period=current(state,id,now)
  const memberships=state.memberships.filter(row=>row.memberId===id).reverse()
  const payments=state.payments.filter(row=>row.memberId===id).reverse()
  const attendance=state.attendance.filter(row=>row.memberId===id).reverse()
  const owed=memberships.filter(m=>!m.cancelledAt).reduce((sum,m)=>sum+balance(state,m).remaining,0)
  const paid=payments.reduce((sum,p)=>sum+(p.recordType==='reversal'?-1:1)*p.amountCentavos,0)
  const action=(label,kind,Icon,primary)=>button(label,()=>open({kind,id,membershipId:kind==='pay'&&!period?.cancelledAt&&balance(state,period).remaining>0?period?.id:undefined}),Icon,primary)
  return <><Heading title={m.fullName} description={m.memberCode+(m.isArchived?' · Archived':'')}>{action('Edit member','edit',Pencil)}{!m.isArchived&&<>{action('Check in','attendance',UserCheck)}{action('Record payment','pay',CreditCard)}{action('Renew membership','renew',CalendarPlus,true)}</>}</Heading>
    <div className="metric-grid three"><Metric label="Outstanding balance" value={money(owed)}/><Metric label="Total amount paid" value={money(paid)}/><Metric label="Total visits" value={attendance.length}/></div>
    <div className="split"><Panel title="Personal information"><dl className="info-list"><dt>Contact</dt><dd>{m.phone}</dd><dt>Email</dt><dd>{m.email||'—'}</dd><dt>Address</dt><dd>{m.address||'—'}</dd><dt>Registered</dt><dd>{fmt(m.registeredAt)}</dd><dt>Notes</dt><dd>{m.notes||'—'}</dd></dl></Panel>
    <Panel title="Current membership" action={<Badge>{membershipStatus(state,period,now)}</Badge>}>{period?<dl className="info-list"><dt>Plan</dt><dd>{period.planNameSnapshot}</dd><dt>Starts</dt><dd>{fmt(period.startAt,true)}</dd><dt>Expires</dt><dd>{fmt(period.expiresAt,true)}</dd><dt>Time remaining</dt><dd className="mono">{countdown(period.expiresAt,now,true)}</dd><dt>Payment status</dt><dd><Badge>{balance(state,period).status}</Badge></dd></dl>:<Empty>No membership on record.</Empty>}</Panel></div>
    <Panel><div className="tabs">{['Membership history','Payment history','Attendance history'].map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Membership history'&&<DataTable key={tab} rows={memberships} columns={membershipColumns(state,now,fmt,open,false)}/>}
    {tab==='Payment history'&&<DataTable key={tab} rows={payments} columns={paymentColumns(state,fmt,open,setDetail,false)}/>}
    {tab==='Attendance history'&&<DataTable key={tab} rows={attendance} columns={attendanceColumns(state,now,fmt,visitId=>{try{change(s=>{checkOut(s,visitId,Date.now())});toast.success('Member checked out')}catch(e){toast.error(e.message)}},false)}/>}
    </Panel>{detail&&<PaymentDetail payment={detail} close={()=>setDetail(null)}/>}
  </>
}
export function Notifications() {
  const {state,change}=useStore()
  const fmt=useFormat()
  const [mode,setMode]=useState('')
  const [type,setType]=useState('')
  function mark(id) {
    try {change(s=>{for(const row of s.notifications)if(!id||row.id===id)row.isRead=true})}
    catch(error){toast.error(error.message)}
  }
  const rows=state.notifications.filter(n=>(!mode||(mode==='Read')===n.isRead)&&(!type||n.type===type)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))
  return <><Heading title="Notifications" description="Review upcoming expirations, membership changes, and balances.">{button('Mark all as read',()=>mark())}</Heading><Panel><DataTable rows={rows} toolbar={<>{filter(mode,setMode,'All notifications',['Unread','Read'])}<Field label="Notification type"><select value={type} onChange={e=>setType(e.target.value)}>{option('','All types')}{[['seven-days','Within seven days'],['three-days','Within three days'],['tomorrow','Expires tomorrow'],['today','Expires today'],['expired','Expired'],['balance','Outstanding balance'],['upcoming','Upcoming']].map(([value,label])=>option(value,label))}</select></Field></>} columns={[
    col('Notification',n=>n.message,n=><Link to={'/members/'+n.memberId} onClick={()=>{if(!n.isRead)mark(n.id)}}>{n.message}</Link>),col('Date',n=>n.createdAt,n=>fmt(n.createdAt,true)),col('Status',n=>n.isRead?'Read':'Unread',n=><Badge>{n.isRead?'Read':'Unread'}</Badge>),actions(n=>n.isRead?'—':button('Mark as read',()=>mark(n.id)))
  ]}/></Panel></>
}
