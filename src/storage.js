import { z } from 'zod'
import { websiteSchema } from './website-content.js'
import { defaults, methods, categories, DAY, iso, addMembership, localInput, id, generateNotifications, membershipStatus } from './domain.js'

export const storageKey='gymcore.state.v1'
const instant=z.iso.datetime()
const nullable=instant.nullable()
const string=z.string()
const key=string.min(1)
const amount=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const unit=z.enum(['week','month','quarter','year'])
const method=z.enum(methods)
const record=z.object({id:key,createdAt:instant})
const schema=z.object({
  revision:z.number().int().nonnegative(),
  members:z.array(record.extend({memberCode:string.regex(/^GYM-\d{4,12}$/),fullName:key,phone:key,email:string,address:string,registeredAt:instant,notes:string,isArchived:z.boolean(),archivedAt:nullable.optional(),updatedAt:instant})),
  plans:z.array(record.extend({name:key,description:string,priceCentavos:amount,duration:z.number().int().min(1).max(120),durationUnit:unit,isActive:z.boolean()})),
  memberships:z.array(record.extend({memberId:key,planId:key,planNameSnapshot:key,startAt:instant,expiresAt:instant,feeCentavos:amount,discountCentavos:amount,amountDueCentavos:amount,cancelledAt:nullable,cancelReason:string.optional(),duration:z.number().int().min(1).max(120).optional(),durationUnit:unit.optional(),updatedAt:instant})),
  payments:z.array(record.extend({transactionCode:string.regex(/^TXN-\d{6,12}$/),memberId:key,membershipId:key,amountCentavos:amount.min(1),paymentMethod:method,referenceNumber:string,paidAt:instant,recordType:z.enum(['payment','reversal']),reversedPaymentId:key.nullable(),notes:string})),
  attendance:z.array(record.extend({memberId:key,checkInAt:instant,checkOutAt:nullable,overrideReason:string})),
  expenses:z.array(record.extend({title:key,category:z.enum(categories),amountCentavos:amount.min(1),expenseDate:instant,paymentMethod:method,notes:string,voidedAt:nullable,voidReason:string.optional()})),
  notifications:z.array(record.extend({memberId:key,membershipId:key,type:key,message:key,isRead:z.boolean()})),
  settings:z.object({gymName:key.transform(name=>name==='Iron District Gym'?defaults.gymName:name),gymAddress:string,gymPhone:string,gymEmail:string,gymHours:string.default(''),gymAbout:string.default(''),website:websiteSchema,gymLogo:string.regex(/^(|data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+)$/),defaultPlanId:string,defaultFee:string.regex(/^(|\d+(\.\d{1,2})?)$/),expirationWarningDays:z.number().int().min(0).max(365),timezone:key,theme:z.enum(['light','dark','system']),duration:z.number().int().min(1).max(120),durationUnit:unit,lastBackupAt:nullable,schemaVersion:z.literal(1)})
})
export function validate(raw) {
  const s=schema.parse(raw)
  new Intl.DateTimeFormat('en',{timeZone:s.settings.timezone})
  const unique=(rows,field)=>new Set(rows.map(row=>row[field])).size===rows.length
  const fail=message=>{ throw Error(message) }
  for (const rows of Object.values(s).filter(Array.isArray)) if (!unique(rows,'id')) fail('Backup contains duplicate record IDs.')
  if (!unique(s.members,'memberCode')||!unique(s.payments,'transactionCode')) fail('Backup contains duplicate member or transaction codes.')
  const members=new Set(s.members.map(m=>m.id))
  const plans=new Set(s.plans.map(p=>p.id))
  const memberships=new Map(s.memberships.map(m=>[m.id,m]))
  const payments=new Map(s.payments.map(p=>[p.id,p]))
  if (s.settings.defaultPlanId&&!plans.has(s.settings.defaultPlanId)) fail('Backup has an invalid default plan.')
  for (const m of s.memberships) {
    if (!members.has(m.memberId)||!plans.has(m.planId)||m.startAt>=m.expiresAt||m.feeCentavos-m.discountCentavos!==m.amountDueCentavos) fail('Backup has an invalid membership.')
  }
  const latest=new Map()
  for (const m of s.memberships.filter(m=>!m.cancelledAt).sort((a,b)=>a.startAt.localeCompare(b.startAt))) {
    if (latest.get(m.memberId)>m.startAt) fail('Backup has overlapping memberships.')
    latest.set(m.memberId,m.expiresAt)
  }
  const reversed=new Set()
  const balances=new Map()
  for (const p of s.payments) {
    if (memberships.get(p.membershipId)?.memberId!==p.memberId||p.paidAt>p.createdAt) fail('Backup has an invalid payment.')
    if (p.recordType==='reversal') {
      const source=payments.get(p.reversedPaymentId)
      if (!source||source.recordType!=='payment'||source.membershipId!==p.membershipId||source.amountCentavos!==p.amountCentavos||source.paymentMethod!==p.paymentMethod||source.createdAt>p.createdAt||reversed.has(source.id)) fail('Backup has an invalid reversal.')
      reversed.add(source.id)
    } else if (p.reversedPaymentId) fail('Backup has an invalid payment reference.')
    balances.set(p.membershipId,(balances.get(p.membershipId)??0)+(p.recordType==='reversal'?-1:1)*p.amountCentavos)
  }
  for (const [membershipId,sum] of balances) if (!Number.isSafeInteger(sum)||sum<0||sum>memberships.get(membershipId).amountDueCentavos) fail('Backup has an invalid payment balance.')
  if (!unique(s.attendance.filter(a=>!a.checkOutAt),'memberId')||s.attendance.some(a=>!members.has(a.memberId)||(a.checkOutAt&&a.checkOutAt<a.checkInAt))) fail('Backup has an invalid attendance record.')
  if (s.notifications.some(n=>memberships.get(n.membershipId)?.memberId!==n.memberId)) fail('Backup has an invalid notification.')
  return s
}
export function empty() {
  return {revision:0,members:[],plans:[],memberships:[],payments:[],attendance:[],expenses:[],notifications:[],settings:{...defaults,defaultPlanId:''}}
}
export function seed(now=Date.now()) {
  const s=empty()
  s.settings={...defaults}
  const zone=s.settings.timezone
  const base=now-190*DAY
  s.plans=[['standard','Standard Monthly',80000,'Full gym floor access during regular hours.'],['student','Student Monthly',60000,'Monthly access at a discounted student rate.'],['premium','Premium Monthly',120000,'Full gym floor access with priority support.']].map(([id,name,priceCentavos,description])=>({id,name,priceCentavos,description,duration:1,durationUnit:'month',isActive:true,createdAt:iso(base)}))
  const first=['Miguel','Andrea','Paolo','Sofia','Gabriel','Bianca','Luis','Isabel','Nico','Mara']
  const last=['Reyes','Santos','Cruz','Garcia','Mendoza','Flores','Ramos','Navarro','Villanueva','Torres']
  for (let index=0;index<50;index++) {
    const memberId='member-'+index
    const registered=now-(index<36?170-index*3:index<41?60:index<45?15:index<48?15:1+(49-index)*2)*DAY
    s.members.push({id:memberId,memberCode:'GYM-'+String(index+1).padStart(4,'0'),fullName:first[index%10]+' '+last[(index+Math.floor(index/10)*3)%10],phone:'0900000'+String(index+1).padStart(4,'0'),email:'',address:'',notes:'',registeredAt:iso(registered),createdAt:iso(registered),updatedAt:iso(registered),isArchived:false})
    const plan=s.plans[index%3===0?1:index%7===0?2:0]
    const offset=index<25?-6-index%15:index<33?-26-index%5:index<41?-41-index%7:index<45?3+index%5:-5-index%7
    let end
    for (let back=5;back>=1;back--) {
      const start=now+(offset-back*32)*DAY
      if (start<registered) continue
      const row=addMembership(s,memberId,{planId:plan.id,startAt:localInput(start,zone),fee:plan.priceCentavos/100,amount:plan.priceCentavos/100,paymentMethod:methods[index%3]},start-500)
      end=row.expiresAt
    }
    if (index<48) {
      const start=Math.max(now+offset*DAY,+(new Date(end||0)))
      const paidAt=Math.min(now-3000,Math.max(registered,start-3000))
      addMembership(s,memberId,{planId:plan.id,startAt:localInput(start,zone),fee:plan.priceCentavos/100,amount:index>=45?200:plan.priceCentavos/100,paymentMethod:methods[(index+1)%4]},paidAt)
    }
    if (index<33) {
      for (let day=0;day<32;day++) {
        if ((index+day*2)%6>1) continue
        const at=now-day*DAY-(index+1)*100_000
        s.attendance.push({id:id(),memberId,checkInAt:iso(at),checkOutAt:day===0&&index<6?null:iso(Math.min(now,at+3_600_000)),overrideReason:'',createdAt:iso(at)})
      }
    }
  }
  for (let i=0;i<30;i++) {
    const at=iso(now-i*5*DAY-1000)
    const category=categories[i%categories.length]
    s.expenses.push({id:id(),title:category+' payment',category,amountCentavos:[130000,42500,850000,240000,63500,38200,450000,28000][i%8],expenseDate:at,paymentMethod:methods[i%3],notes:'',voidedAt:null,createdAt:at})
  }
  generateNotifications(s,now)
  for (const notice of s.notifications) {
    const period=s.memberships.find(m=>m.id===notice.membershipId)
    const activeNotice=membershipStatus(s,period,now)==='Expiring Soon'||notice.type==='upcoming'||notice.type==='balance'
    notice.isRead=!activeNotice||+new Date(notice.createdAt)<now-7*DAY
  }
  return s
}
export function openStorage(storage) {
  const snapshot=storage.getItem(storageKey)
  if (snapshot!==null) return {state:validate(JSON.parse(snapshot)),snapshot}
  const state=seed()
  const serialized=JSON.stringify(state)
  storage.setItem(storageKey,serialized)
  return {state,snapshot:serialized}
}
export function commit(storage,previous,update) {
  if (storage.getItem(storageKey)!==previous.snapshot) throw Error('Records changed in another tab. Wait for the update or reload before retrying.')
  const next=structuredClone(previous.state)
  const replacement=update(next)
  const state=validate({...replacement??next,revision:next.revision+1})
  const snapshot=JSON.stringify(state)
  storage.setItem(storageKey,snapshot)
  return {state,snapshot}
}
export const serialize = state => JSON.stringify(validate(state),null,2)
export const parseBackup = content => validate(JSON.parse(content))
export function download(name,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type}))
  const link=document.createElement('a')
  link.href=url
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function csv(name,headings,rows) {
  const cell=value=>{
    const raw=String(value??'')
    const safe=typeof value==='string'&&/^\s*[=+\-@\t\r]/.test(raw)?"'"+raw:raw
    return '"'+safe.replaceAll('"','""')+'"'
  }
  download(name+'.csv','\ufeff'+[headings,...rows].map(row=>row.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
