import { addMonths, addDays, addYears, format } from 'date-fns'
import { TZDate } from '@date-fns/tz'
import { emptyWebsite } from './website-content.js'

export const DAY = 86_400_000
export const methods = ['Cash', 'GCash', 'Maya', 'Bank Transfer', 'Other']
export const categories = ['Electricity','Water','Rent','Equipment','Maintenance','Cleaning Supplies','Staff Salary','Other']
export const statuses = ['Active','Expiring Soon','Expired','Upcoming','Pending Payment','Cancelled','No Membership']
export const defaults = {
  gymName:'AG Fitness GYM', gymAddress:'', gymPhone:'', gymEmail:'', gymLogo:'', gymHours:'', gymAbout:'', website:{...emptyWebsite},
  defaultPlanId:'standard', defaultFee:'', expirationWarningDays:7, timezone:'Asia/Manila',
  theme:'light', duration:1, durationUnit:'month', lastBackupAt:null, schemaVersion:1,
}
export const id = () => crypto.randomUUID()
export const iso = (value = Date.now()) => new Date(value).toISOString()
export const zoned = (value, zone) => new TZDate(+new Date(value), zone)
export const localInput = (value, zone) => format(zoned(value,zone), "yyyy-MM-dd'T'HH:mm:ss")
export const dayKey = (value, zone) => format(zoned(value,zone), 'yyyy-MM-dd')
export function timestamp(input, zone) {
  const parts = input.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d))?)?$/)
  if (!parts) throw Error('Enter a valid date and time.')
  const [year,month,day,hour=0,minute=0,second=0] = parts.slice(1).map(value => value === undefined ? undefined : Number(value))
  const date = new TZDate(year,month-1,day,hour,minute,second,zone)
  if (date.getFullYear() !== year || date.getMonth() !== month-1 || date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute || date.getSeconds() !== second) throw Error('Enter a valid date and time in the configured timezone.')
  return iso(date)
}
export const money = amount => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(amount/100)
export const cents = value => {
  if (!/^\d+(\.\d{1,2})?$/.test(String(value).trim())) throw Error('Enter a valid non-negative amount with up to two decimals.')
  const [whole,fraction=''] = String(value).trim().split('.')
  const amount = Number(whole)*100+Number(fraction.padEnd(2,'0'))
  if (!Number.isSafeInteger(amount)) throw Error('Amount is too large.')
  return amount
}
export function expiry(start,plan,zone) {
  const date = zoned(start,zone)
  const amount = Number(plan.duration)
  switch (plan.durationUnit) {
    case 'week': return iso(addDays(date,amount*7))
    case 'quarter': return iso(addMonths(date,amount*3))
    case 'year': return iso(addYears(date,amount))
    default: return iso(addMonths(date,amount))
  }
}
export function balance(state,membership,at=Infinity) {
  if (!membership) return {paid:0,due:0,remaining:0,status:'Unpaid'}
  const entries = state.payments.filter(p => p.membershipId===membership.id && +new Date(p.paidAt)<=at && +new Date(p.createdAt)<=at)
  const paid = entries.reduce((sum,p)=>sum+(p.recordType==='reversal'?-1:1)*p.amountCentavos,0)
  const due = membership.amountDueCentavos
  return {paid,due,remaining:due-paid,status:paid>=due?'Fully Paid':paid>0?'Partially Paid':entries.some(p=>p.recordType==='reversal')?'Reversed':'Unpaid'}
}
export function membershipStatus(state,membership,now) {
  if (!membership || +new Date(membership.createdAt)>now) return 'No Membership'
  if (membership.cancelledAt && +new Date(membership.cancelledAt)<=now) return 'Cancelled'
  const until = +new Date(membership.expiresAt)-now
  if (until<=0) return 'Expired'
  if (balance(state,membership,now).remaining>0) return 'Pending Payment'
  if (+new Date(membership.startAt)>now) return 'Upcoming'
  return until<=DAY*state.settings.expirationWarningDays?'Expiring Soon':'Active'
}
export const eligible = status => status==='Active'||status==='Expiring Soon'
export function current(state,memberId,now) {
  const records = state.memberships.filter(m=>m.memberId===memberId && +new Date(m.createdAt)<=now)
  const live = records.filter(m=>!m.cancelledAt || +new Date(m.cancelledAt)>now)
  return live.filter(m=>+new Date(m.startAt)<=now && +new Date(m.expiresAt)>now)[0]
    ?? live.filter(m=>+new Date(m.startAt)>now).sort((a,b)=>a.startAt.localeCompare(b.startAt))[0]
    ?? live.sort((a,b)=>b.expiresAt.localeCompare(a.expiresAt))[0]
    ?? records.sort((a,b)=>b.startAt.localeCompare(a.startAt))[0]
}
export function suggestedStart(state,memberId,now) {
  return state.memberships.filter(m=>m.memberId===memberId&&!m.cancelledAt)
    .reduce((latest,m)=>Math.max(latest,+new Date(m.expiresAt)),now)
}
export function countdown(expiresAt,now,seconds=false) {
  const total = Math.max(0,Math.floor((+new Date(expiresAt)-now)/1000))
  const units = [Math.floor(total/86400)+'d',Math.floor(total/3600)%24+'h',Math.floor(total/60)%60+'m']
  if (seconds) units.push(total%60+'s')
  return units.join(' ')
}
function nextCode(records,key,prefix,width) {
  const max = records.reduce((largest,row)=>Math.max(largest,Number(row[key].slice(prefix.length))),0)
  return prefix+String(max+1).padStart(width,'0')
}
export const memberName = (s,memberId) => s.members.find(m=>m.id===memberId)?.fullName ?? 'Unknown member'
export const possibleDuplicate = (s,values) => s.members.some(m=>m.id!==values.id && (m.fullName.trim().toLowerCase()===values.fullName.trim().toLowerCase() || m.phone.replace(/\D/g,'')===values.phone.replace(/\D/g,'')))
export function saveMember(s,v,now) {
  const existing = s.members.find(m=>m.id===v.id)
  if (v.id&&!existing) throw Error('This member no longer exists.')
  const fields = {fullName:v.fullName.trim(),phone:v.phone,email:v.email,address:v.address,notes:v.notes,registeredAt:timestamp(v.registeredAt,s.settings.timezone),updatedAt:iso(now)}
  if (!fields.fullName||!fields.phone) throw Error('Name and phone are required.')
  if (existing) { Object.assign(existing,fields); return existing }
  const member = {...fields,id:id(),memberCode:nextCode(s.members,'memberCode','GYM-',4),isArchived:false,createdAt:iso(now)}
  s.members.push(member)
  return member
}
export function addMembership(s,memberId,v,now) {
  const plan = s.plans.find(p=>p.id===v.planId&&p.isActive)
  if (!plan) throw Error('Select an active plan.')
  if (!s.members.some(m=>m.id===memberId&&!m.isArchived)) throw Error('Select an available member.')
  const startAt = timestamp(v.startAt,s.settings.timezone)
  const expiresAt = expiry(startAt,plan,s.settings.timezone)
  if (s.memberships.some(m=>m.memberId===memberId&&!m.cancelledAt&&m.startAt<expiresAt&&m.expiresAt>startAt)) throw Error('Membership periods cannot overlap.')
  const feeCentavos = cents(v.fee)
  const discountCentavos = cents(v.discount||'0')
  if (discountCentavos>feeCentavos) throw Error('Discount exceeds the membership fee.')
  const record = {id:id(),memberId,planId:plan.id,planNameSnapshot:plan.name,duration:plan.duration,durationUnit:plan.durationUnit,startAt,expiresAt,feeCentavos,discountCentavos,amountDueCentavos:feeCentavos-discountCentavos,cancelledAt:null,createdAt:iso(now),updatedAt:iso(now)}
  s.memberships.push(record)
  if (cents(v.amount||'0')>0) addPayment(s,record.id,{...v,paidAt:null},now)
  return record
}
export function adjustMembership(s,membershipId,input,now) {
  const m=s.memberships.find(row=>row.id===membershipId&&!row.cancelledAt)
  if(!m||balance(s,m).remaining===0) throw Error('Only unpaid or partially paid memberships can be rescheduled.')
  const zone=s.settings.timezone
  const plan=m.duration?m:s.plans.find(p=>p.id===m.planId)
  const startAt=timestamp(input,zone)
  const expiresAt=expiry(startAt,plan,zone)
  if(s.memberships.some(row=>row.id!==m.id&&row.memberId===m.memberId&&!row.cancelledAt&&row.startAt<expiresAt&&row.expiresAt>startAt)) throw Error('Membership periods cannot overlap.')
  Object.assign(m,{startAt,expiresAt,updatedAt:iso(now)})
  s.notifications=s.notifications.filter(n=>n.membershipId!==m.id||n.type==='balance')
}
export function addPayment(s,membershipId,v,now) {
  const membership = s.memberships.find(m=>m.id===membershipId)
  if (!membership||membership.cancelledAt) throw Error('Select a non-cancelled membership.')
  const amountCentavos = cents(v.amount)
  if (amountCentavos<=0||amountCentavos>balance(s,membership).remaining) throw Error('Payment must be positive and cannot exceed the outstanding balance.')
  if (!methods.includes(v.paymentMethod)) throw Error('Select a payment method.')
  const paidAt = v.paidAt?timestamp(v.paidAt,s.settings.timezone):iso(now)
  if (+new Date(paidAt)>now) throw Error('Payment cannot be dated in the future.')
  const referenceNumber = (v.referenceNumber??'').trim()
  if (referenceNumber && s.payments.some(p=>p.membershipId===membershipId&&p.paymentMethod===v.paymentMethod&&p.referenceNumber.toLowerCase()===referenceNumber.toLowerCase()&&p.recordType==='payment'&&!s.payments.some(r=>r.reversedPaymentId===p.id))) throw Error('A payment already uses this reference for this membership.')
  const record={id:id(),transactionCode:nextCode(s.payments,'transactionCode','TXN-',6),memberId:membership.memberId,membershipId,amountCentavos,paymentMethod:v.paymentMethod,referenceNumber,paidAt,recordType:'payment',reversedPaymentId:null,notes:v.notes??'',createdAt:iso(now)}
  s.payments.push(record)
  return record
}
export function reversePayment(s,paymentId,reason,now) {
  const original=s.payments.find(p=>p.id===paymentId&&p.recordType==='payment')
  if (!original||s.payments.some(p=>p.reversedPaymentId===paymentId)) throw Error('This payment cannot be reversed again.')
  if (!reason.trim()) throw Error('Enter a reason.')
  s.payments.push({...original,id:id(),transactionCode:nextCode(s.payments,'transactionCode','TXN-',6),paidAt:iso(now),createdAt:iso(now),recordType:'reversal',reversedPaymentId:paymentId,notes:reason.trim()})
}
export function checkIn(s,memberId,reason,now) {
  if (!s.members.some(m=>m.id===memberId&&!m.isArchived)) throw Error('Select an available member.')
  if (s.attendance.some(a=>a.memberId===memberId&&!a.checkOutAt)) throw Error('This member is already checked in.')
  if (!eligible(membershipStatus(s,current(s,memberId,now),now))&&!reason.trim()) throw Error('An override reason is required for this membership status.')
  s.attendance.push({id:id(),memberId,checkInAt:iso(now),checkOutAt:null,overrideReason:reason.trim(),createdAt:iso(now)})
}
export function checkOut(s,visitId,now) {
  const visit=s.attendance.find(a=>a.id===visitId&&!a.checkOutAt)
  if (!visit) throw Error('This visit is already closed.')
  if (now<+new Date(visit.checkInAt)) throw Error('Check-out cannot precede check-in.')
  visit.checkOutAt=iso(now)
}
export function saveExpense(s,v,now) {
  const amountCentavos=cents(v.amount)
  if (!amountCentavos||!v.title.trim()) throw Error('Enter a title and positive amount.')
  const existing=s.expenses.find(e=>e.id===v.id&&!e.voidedAt)
  if (v.id&&!existing) throw Error('This expense is unavailable.')
  const fields={title:v.title.trim(),category:v.category,amountCentavos,expenseDate:timestamp(v.expenseDate,s.settings.timezone),paymentMethod:v.paymentMethod,notes:v.notes}
  if (existing) Object.assign(existing,fields)
  else s.expenses.push({...fields,id:id(),voidedAt:null,createdAt:iso(now)})
}
export function cash(s,start,end) {
  const inRange=value=>+new Date(value)>=start&&+new Date(value)<end
  const payments=s.payments.filter(p=>inRange(p.paidAt))
  const expenses=s.expenses.filter(e=>inRange(e.expenseDate)&&(!e.voidedAt||+new Date(e.voidedAt)>=end))
  const collections=payments.reduce((sum,p)=>sum+(p.recordType==='reversal'?-1:1)*p.amountCentavos,0)
  const spending=expenses.reduce((sum,e)=>sum+e.amountCentavos,0)
  return {collections,spending,net:collections-spending,payments,expenses}
}
export function statistics(s,now) {
  const members=s.members.filter(m=>(!m.isArchived||(m.archivedAt&&+new Date(m.archivedAt)>now))&&+new Date(m.registeredAt)<=now)
  const counts=Object.fromEntries(statuses.map(status=>[status,0]))
  for (const member of members) counts[membershipStatus(s,current(s,member.id,now),now)]++
  const outstanding=s.memberships.filter(m=>+new Date(m.createdAt)<=now&&(!m.cancelledAt||+new Date(m.cancelledAt)>now)).reduce((sum,m)=>sum+balance(s,m,now).remaining,0)
  return {members,counts,active:counts.Active+counts['Expiring Soon'],outstanding}
}
export function generateNotifications(s,now) {
  const known=new Set(s.notifications.map(n=>n.id))
  const zone=s.settings.timezone
  const today=+new Date(dayKey(now,zone))
  for (const m of s.memberships) {
    if (m.cancelledAt || s.members.find(member=>member.id===m.memberId)?.isArchived) continue
    const name=memberName(s,m.memberId)
    const created=+new Date(m.createdAt)
    const days=(+new Date(dayKey(m.expiresAt,zone))-today)/DAY
    const notices=[]
    for (const [threshold,type,label] of [[7,'seven-days','expires within seven days'],[3,'three-days','expires within three days'],[1,'tomorrow','expires tomorrow'],[0,'today','expires today']]) {
      const milestone=timestamp(format(addDays(zoned(m.expiresAt,zone),-threshold),'yyyy-MM-dd'),zone)
      if (days<=threshold && (now<+new Date(m.expiresAt)||created<=+new Date(milestone))) notices.push([type,`${name}’s membership ${label}.`,Math.max(created,+new Date(milestone))])
    }
    const status=membershipStatus(s,m,now)
    if (status==='Expired') notices.push(['expired',`${name}’s membership expired.`,+new Date(m.expiresAt)])
    if (balance(s,m,now).remaining>0) notices.push(['balance',`${name} has an outstanding membership balance.`,created])
    if (status==='Upcoming') notices.push(['upcoming',`${name} has an upcoming membership.`,created])
    for (const [type,message,at] of notices) {
      const key=`${m.id}:${type}`
      if (!known.has(key)) s.notifications.push({id:key,memberId:m.memberId,membershipId:m.id,type,message,isRead:false,createdAt:iso(at)})
    }
  }
}
