import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AreaChart, Area, BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell, Legend } from 'recharts'
import { addDays, addMonths, format, startOfMonth, startOfWeek, startOfYear } from 'date-fns'
import { Users, Activity, CalendarClock, CircleDollarSign, UserPlus, CalendarPlus, CreditCard, ScanLine, Receipt, TrendingDown, CalendarDays, Wallet, Download, Printer, CircleAlert, CalendarX, Building2, ChevronRight } from 'lucide-react'
import { useStore, useClock } from './context'
import { useActions } from './forms'
import { Avatar, Badge, Empty, Heading, Metric, Panel, useFormat, option } from './ui'
import { DAY, zoned, dayKey, money, statistics, cash, balance, eligible, membershipStatus, memberName, methods, categories, timestamp } from './domain'
import { csv } from './storage'

const colors=['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--chart-6)','var(--chart-7)']
const tooltip={background:'var(--surface)',border:'1px solid var(--border)',borderRadius:7,color:'var(--text)',fontSize:13}
const count=n=>n.toLocaleString('en-PH')
const pesos=n=>money(n*100)
const signed=p=>(p.recordType==='reversal'?-1:1)*p.amountCentavos
const chartValue=(data,key)=>data.reduce((sum,row)=>sum+row[key],0)
const hasData=rows=>rows.some(row=>row.value!==0)
function Plot({data,series=[['value','Total']],kind='area',currency=false,height=220}) {
  const Chart=kind==='area'?AreaChart:BarChart
  const valueFormatter=currency?pesos:count
  const axisFormatter=n=>currency?'₱'+(Math.abs(n)>=1000?(n/1000)+'k':n):n
  return <div className="plot" style={{height}}><ResponsiveContainer width="100%" height="100%"><Chart data={data} margin={{top:12,right:14,bottom:2,left:5}}>
    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4"/>
    <XAxis dataKey="name" tick={{fill:'var(--muted)',fontSize:12}} axisLine={false} tickLine={false} tickMargin={10} minTickGap={10}/>
    <YAxis tickFormatter={axisFormatter} allowDecimals={currency} tick={{fill:'var(--muted)',fontSize:11}} tickLine={false} axisLine={false} width={49}/>
    <Tooltip contentStyle={tooltip} formatter={valueFormatter} labelStyle={{color:'var(--text)'}} cursor={{fill:'var(--wash)'}}/>
    {series.length>1&&<Legend iconType="circle" iconSize={7} wrapperStyle={{fontSize:12}}/>}
    {series.map(([key,label],i)=>kind==='area'?<Area key={key} dataKey={key} name={label} stroke={colors[i]} strokeWidth={2} fill={colors[i]} fillOpacity={0.09} dot={false} isAnimationActive={false} type="monotone"/>:<Bar key={key} dataKey={key} name={label} fill={colors[i]} maxBarSize={28} radius={[4,4,0,0]} isAnimationActive={false}/>)}
  </Chart></ResponsiveContainer></div>
}
function Donut({data,total,currency=false}) {
  const filtered=data.map((row,i)=>({...row,color:colors[i%colors.length]})).filter(row=>row.value>0)
  const aggregate=total??chartValue(data,'value')
  return <div className="distribution">
    <div className="donut" role="img" aria-label={`Total ${currency?pesos(aggregate):aggregate}`}>
      <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={filtered.length?filtered:[{name:'No records',value:1,color:'var(--border)'}]} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="95%" startAngle={90} endAngle={-270} paddingAngle={filtered.length>1?2:0} isAnimationActive={false}>{(filtered.length?filtered:[{name:'Empty',color:'var(--border)'}]).map(row=><Cell key={row.name} fill={row.color} stroke="none"/>)}</Pie></PieChart></ResponsiveContainer>
      <div className="donut-center"><strong>{currency?pesos(aggregate):count(aggregate)}</strong><small>{currency?'Collected':'Total members'}</small></div>
    </div>
    <div className="plot-legend">{data.map((row,i)=><div key={row.name}><i style={{background:colors[i%colors.length]}}/><span>{row.name}</span><b>{currency?pesos(row.value):count(row.value)}</b></div>)}</div>
  </div>
}
const iconActions=[['Register member','register',UserPlus],['Renew membership','renew',CalendarPlus],['Record payment','pay',CreditCard],['Check in member','attendance',ScanLine],['Add expense','expense',Receipt]]
const monthOptions=[['6','Last 6 months'],['3','Last 3 months'],['12','Last 12 months']]
function months(s,now,span) {
  const anchor=startOfMonth(zoned(now,s.settings.timezone))
  return Array.from({length:span},(_,i)=>{
    const start=addMonths(anchor,i-span+1)
    const end=addMonths(start,1)
    const results=cash(s,+start,Math.min(+end,now+1))
    return {name:format(start,'MMM'),revenue:results.collections/100,expenses:results.spending/100,growth:s.members.filter(m=>+new Date(m.registeredAt)>=+start&&+new Date(m.registeredAt)<+end&&+new Date(m.registeredAt)<=now).length}
  })
}
function days(s,now,length) {
  const zone=s.settings.timezone
  return Array.from({length},(_,i)=>{
    const date=addDays(zoned(now,zone),i-length+1)
    const key=dayKey(date,zone)
    return {name:format(date,length<=7?'EEE':'MMM d'),value:s.attendance.filter(a=>dayKey(a.checkInAt,zone)===key).length}
  })
}
function List({rows,render,fallback}) {
  return rows.length?<div className="dashboard-list">{rows.map(row=><div key={row.id}>{render(row)}</div>)}</div>:<Empty>{fallback}</Empty>
}
function MemberLine({state,id,sub}) {
  const name=memberName(state,id)
  return <Link className="person" to={'/members/'+id}><Avatar name={name}/><span><b>{name}</b><small>{sub}</small></span></Link>
}
export function Dashboard() {
  const {state:s}=useStore()
  const now=useClock()
  const open=useActions()
  const fmt=useFormat()
  const [span,setSpan]=useState('6')
  const zone=s.settings.timezone
  const today=dayKey(now,zone)
  const month=+startOfMonth(zoned(now,zone))
  const byMonth=cash(s,month,now+1)
  const byDay=cash(s,+new Date(timestamp(today,zone)),now+1)
  const stats=statistics(s,now)
  const history=months(s,now,Number(span))
  const distribution=Object.entries(stats.counts).map(([name,value])=>({name,value}))
  const methodsChart=methods.map(name=>({name,value:byMonth.payments.filter(p=>p.paymentMethod===name).reduce((sum,p)=>sum+signed(p),0)/100}))
  const expiring=s.memberships.filter(m=>membershipStatus(s,m,now)==='Expiring Soon'&&!s.members.find(member=>member.id===m.memberId)?.isArchived).sort((a,b)=>a.expiresAt.localeCompare(b.expiresAt))
  const latestMembers=[...stats.members].sort((a,b)=>b.registeredAt.localeCompare(a.registeredAt)).slice(0,4)
  const latestPayments=[...s.payments].sort((a,b)=>b.paidAt.localeCompare(a.paidAt)).slice(0,4)
  const visits=[...s.attendance].sort((a,b)=>b.checkInAt.localeCompare(a.checkInAt))
  const unpaid=s.memberships.filter(m=>!m.cancelledAt&&balance(s,m,now).remaining>0).sort((a,b)=>balance(s,b).remaining-balance(s,a).remaining)
  const metrics=[
    ['Total registered members',count(stats.members.length),Users,'Current member directory'],
    ['Active members',count(stats.active),Activity,'Includes expiring soon'],
    ['Expiring soon',count(stats.counts['Expiring Soon']),CalendarClock,`Within ${s.settings.expirationWarningDays} days`],
    ['Monthly collections',money(byMonth.collections),CircleDollarSign,format(zoned(now,zone),'MMMM yyyy')],
  ]
  const secondary=[
    ['Expired members',stats.counts.Expired,CalendarX],['Upcoming memberships',s.memberships.filter(m=>membershipStatus(s,m,now)==='Upcoming'&&stats.members.some(member=>member.id===m.memberId)).length,CalendarDays],
    ['Today’s attendance',visits.filter(a=>dayKey(a.checkInAt,zone)===today).length,ScanLine],
    ['Today’s collections',money(byDay.collections),Wallet],['Monthly expenses',money(byMonth.spending),TrendingDown],
    ['Net cash collections',money(byMonth.net),Building2],['Outstanding balances',money(stats.outstanding),CircleAlert],
  ]
  return <>
    <section className="home-hero" aria-labelledby="home-title"><div><p>{s.settings.gymName}</p><h1 id="home-title">Gym overview</h1>
      <div className="actions"><button className="btn primary" onClick={()=>open({kind:'attendance'})}><ScanLine size={16}/> Check in member</button><button className="btn ghost" onClick={()=>open({kind:'register'})}><UserPlus size={16}/> Register member</button></div>
    </div></section>
    <div className="home-section"><h2>At a glance</h2><Link className="sub-link" to="/reports">View reports</Link></div>
    <div className="metric-grid">{metrics.map(([label,value,icon,detail])=><Metric key={label} {...{label,value,icon,detail}}/>)}</div>
    <div className="dashboard-main">
      <Panel title="Monthly revenue" description="Net membership payment collections over time." action={<select aria-label="Revenue time range" value={span} onChange={e=>setSpan(e.target.value)}>{monthOptions.map(([value,label])=>option(value,label))}</select>}>
        <div className="chart-summary"><strong>{money(Math.round(chartValue(history,'revenue')*100))}</strong><span>Total collected</span></div>
        <Plot data={history} series={[[ 'revenue','Collections' ]]} currency height={202}/>
      </Panel>
      <Panel title="Membership status" description="Current status across registered members."><Donut data={distribution} total={stats.members.length}/></Panel>
    </div>
    <Panel title="Quick actions"><div className="quick-actions">{iconActions.map(([label,kind,Icon])=><button key={kind} className="btn" onClick={()=>open({kind})}><Icon size={16}/>{label}</button>)}</div></Panel>
    <div className="dashboard-lower">
      <Panel title="Upcoming expirations" description="Members nearing the end of their current period." action={<Link className="sub-link" to="/memberships">View memberships <ChevronRight size={14}/></Link>}><List rows={expiring.slice(0,5)} fallback="No memberships are expiring soon." render={m=><><MemberLine state={s} id={m.memberId} sub={m.planNameSnapshot}/><span>{fmt(m.expiresAt)}</span><Badge>Expiring Soon</Badge></>}/></Panel>
      <Panel title="Recent payments" description="Latest membership transactions." action={<Link className="sub-link" to="/payments">View payments <ChevronRight size={14}/></Link>}><List rows={latestPayments} fallback="No payments recorded." render={p=><><MemberLine state={s} id={p.memberId} sub={p.paymentMethod+' · '+p.transactionCode}/><strong>{money(signed(p))}</strong></>}/></Panel>
    </div>
    <div className="metric-grid compact">{secondary.map(([label,value,icon])=><Metric key={label} {...{label,value,icon}}/>)}</div>
    <div className="split">
      <Panel title="Membership growth" description="New registrations by month."><Plot kind="bar" data={history} series={[[ 'growth','New members' ]]}/></Panel>
      <Panel title="Daily attendance" description="Check-ins over the last seven days."><Plot kind="bar" data={days(s,now,7)} series={[[ 'value','Check-ins' ]]}/></Panel>
      <Panel title="Income vs. expenses" description="Recorded collections and operating expenses."><Plot kind="bar" data={history} series={[[ 'revenue','Collections' ],['expenses','Expenses']]} currency/></Panel>
      <Panel title="Payment method distribution" description="This month’s collections by method.">{hasData(methodsChart)?<Plot kind="bar" data={methodsChart} series={[[ 'value','Collections' ]]} currency/>:<Empty>No collections this month.</Empty>}</Panel>
      <Panel title="Recent registrations" action={<Link className="sub-link" to="/members">View members</Link>}><List rows={latestMembers} fallback="No members registered." render={m=><><MemberLine state={s} id={m.id} sub={m.memberCode}/><span>{fmt(m.registeredAt)}</span></>}/></Panel>
      <Panel title="Recent check-ins" action={<Link className="sub-link" to="/attendance">View attendance</Link>}><List rows={visits.slice(0,4)} fallback="No attendance recorded." render={a=><><MemberLine state={s} id={a.memberId} sub={a.checkOutAt?'Completed':'Currently inside'}/><span>{fmt(a.checkInAt,true)}</span></>}/></Panel>
      <Panel title="Outstanding balances" action={<Link className="sub-link" to="/payments">View payments</Link>}><List rows={unpaid.slice(0,5)} fallback="No outstanding balances." render={m=><><MemberLine state={s} id={m.memberId} sub={m.planNameSnapshot}/><strong>{money(balance(s,m,now).remaining)}</strong><button className="btn" onClick={()=>open({kind:'pay',id:m.memberId,membershipId:m.id})}>Record payment</button></>}/></Panel>
    </div>
  </>
}
export function Reports() {
  const {state:s}=useStore()
  const now=useClock()
  const zone=s.settings.timezone
  const currentDate=zoned(now,zone)
  const today=dayKey(now,zone)
  const [from,setFrom]=useState(()=>dayKey(startOfMonth(currentDate),zone))
  const [to,setTo]=useState(today)
  const valid=Boolean(from&&to&&from<=to)
  const start=valid?+new Date(timestamp(from,zone)):now
  const end=valid?+addDays(zoned(timestamp(to,zone),zone),1):now
  const asOf=Math.min(end-1,now)
  const totals=cash(s,start,Math.min(end,now+1))
  const stat=statistics(s,asOf)
  const isIn=value=>+new Date(value)>=start&&+new Date(value)<end&&+new Date(value)<=now
  const renewals=s.memberships.filter(m=>isIn(m.createdAt)&&s.memberships.some(prev=>prev.id!==m.id&&prev.memberId===m.memberId&&prev.startAt<m.startAt&&prev.createdAt<=m.createdAt)).length
  const dates=zoned(asOf,zone)
  const collection=(date)=>money(cash(s,+date,asOf+1).collections)
  const visits=s.attendance.filter(a=>isIn(a.checkInAt))
  const byDay=new Map()
  for(const a of visits) {const d=dayKey(a.checkInAt,zone);byDay.set(d,(byDay.get(d)??0)+1)}
  const visitChart=Array.from({length:Math.min(366,Math.max(0,Math.round((end-start)/DAY)))},(_,i)=>{
    const date=addDays(zoned(Math.max(start,+addDays(zoned(end,zone),-366)),zone),i)
    return {id:dayKey(date,zone),name:format(date,'MMM d'),value:byDay.get(dayKey(date,zone))??0}
  })
  const payments=methods.map(name=>({name,value:totals.payments.filter(p=>p.paymentMethod===name).reduce((sum,p)=>sum+signed(p),0)/100}))
  const expenses=categories.map(name=>({name,value:totals.expenses.filter(e=>e.category===name).reduce((sum,e)=>sum+e.amountCentavos,0)/100}))
  const metrics=[
    ['Range collections',money(totals.collections)],['Range expenses',money(totals.spending)],['Net cash collections',money(totals.net)],['Outstanding balances',money(stat.outstanding)],
    ['Daily collections',collection(zoned(timestamp(dayKey(asOf,zone),zone),zone))],['Weekly collections',collection(startOfWeek(dates,{weekStartsOn:1}))],
    ['Monthly collections',collection(startOfMonth(dates))],['Yearly collections',collection(startOfYear(dates))],
    ['Membership renewals',renewals],['New member registrations',s.members.filter(m=>isIn(m.registeredAt)).length],
    ['Active memberships',s.memberships.filter(m=>eligible(membershipStatus(s,m,asOf))).length],['Expired memberships',s.memberships.filter(m=>membershipStatus(s,m,asOf)==='Expired').length],['Attendance visits',visits.length],
  ]
  function exportReport() {csv('gymcore-report',['Section','Metric','Value'],[
    ['Range','Start',from],['Range','End',to],...metrics.map(([label,value])=>['Summary',label,value]),
    ...payments.map(row=>['Payment methods',row.name,row.value]),...expenses.map(row=>['Expenses',row.name,row.value]),
    ...[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([day,value])=>['Attendance',day,value]),
  ])}
  return <div className="print-sheet"><Heading title="Reports" description="Review collections, membership activity, attendance, and expenses."><button className="btn" disabled={!valid} onClick={exportReport}><Download size={16}/> Export CSV</button><button className="btn primary" disabled={!valid} onClick={()=>window.print()}><Printer size={16}/> Print report</button></Heading>
  <Panel><div className="report-range"><label className="field"><span>From</span><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="field"><span>To</span><input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><p>{valid?'Status and period-to-date figures use the report end date, up to the current time.':'Select an end date on or after the start date.'}</p></div></Panel>
  {valid&&<><div className="metric-grid">{metrics.map(([label,value])=><Metric key={label} label={label} value={value}/>)}</div><Panel title="Attendance trends" description={visitChart.length>=366?'Chart displays up to the most recent 366 days of the range.':undefined}><Plot kind="bar" data={visitChart}/></Panel><div className="split">{[['Payment method breakdown',payments],['Expense breakdown',expenses]].map(([title,data])=><Panel key={title} title={title}><div className="plot-legend padded">{data.map(row=><div key={row.name}><span>{row.name}</span><b>{pesos(row.value)}</b></div>)}</div></Panel>)}</div></>}</div>
}
