import { useRef, useState, createContext, useContext } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useStore, useClock } from './context'
import { Field, Modal, option, Badge, useFormat, matches } from './ui'
import { methods, categories, localInput, dayKey, saveMember, addMembership, addPayment, reversePayment, suggestedStart, current, balance, possibleDuplicate, checkIn, membershipStatus, eligible, saveExpense, id, iso, expiry, timestamp, money, memberName, cents, adjustMembership } from './domain'

const Actions=createContext()
export const useActions=()=>useContext(Actions)
export function ActionProvider({children}) {
  const [action,setAction]=useState()
  return <Actions.Provider value={setAction}>{children}{action&&<Workflow key={action.kind+action.id} action={action} close={()=>setAction(null)}/>}</Actions.Provider>
}
const required=z.string().trim().min(1,'This field is required.')
const optional=z.string().optional()
const email=z.union([z.email('Enter a valid email address.'),z.literal('')]).optional()
const schemas={
  register:z.object({fullName:required,phone:required.regex(/^[+\d() .-]{7,24}$/,'Enter a valid contact number.'),email,address:optional,notes:optional,registeredAt:required,planId:optional,startAt:optional,fee:optional,discount:optional,amount:optional,paymentMethod:optional,referenceNumber:optional}),
  renew:z.object({memberId:required,planId:required,startAt:required,fee:required,discount:optional,amount:optional,paymentMethod:required,referenceNumber:optional}),
  pay:z.object({memberId:required,membershipId:required,amount:required,paymentMethod:required,paidAt:required,referenceNumber:optional,notes:optional}),
  attendance:z.object({memberId:required,reason:optional}),
  expense:z.object({title:required,category:z.enum(categories),amount:required,expenseDate:required,paymentMethod:z.enum(methods),notes:optional}),
  plan:z.object({name:required,description:optional,price:required,duration:z.coerce.number().int().min(1).max(120),durationUnit:z.enum(['week','month','quarter','year']),isActive:z.boolean()}),
  reschedule:z.object({startAt:required}),
  reason:z.object({reason:required})
}
const names={register:'Register member',edit:'Edit member',renew:'Renew membership',pay:'Record payment',attendance:'Check in member',expense:'Add expense',plan:'Create membership plan',reverse:'Reverse payment',correct:'Correct payment',void:'Void expense',cancel:'Cancel membership',reschedule:'Adjust membership dates',archive:'Archive member',restore:'Restore member'}
function Workflow({action,close}) {
  const {state,change}=useStore()
  const now=useClock()
  const open=useActions()
  const fmt=useFormat()
  const {kind,id:target}=action
  const zone=state.settings.timezone
  const member=state.members.find(m=>m.id===target)
  const plan=state.plans.find(p=>p.id===target)
  const expense=state.expenses.find(e=>e.id===target)
  const original=state.payments.find(p=>p.id===target)
  const available=state.plans.filter(p=>p.isActive)
  const defaultPlan=available.find(p=>p.id===state.settings.defaultPlanId)??available[0]
  const planFee=p=>p.id===state.settings.defaultPlanId&&state.settings.defaultFee!==''?state.settings.defaultFee:String(p.priceCentavos/100)
  const initialMembership=state.memberships.find(m=>m.id===target)
  const defaults={
    fullName:member?.fullName??'',phone:member?.phone??'',email:member?.email??'',address:member?.address??'',notes:member?.notes??expense?.notes??'',
    registeredAt:dayKey(member?.registeredAt??now,zone),memberId:member?.id??original?.memberId??'',membershipId:action.membershipId??original?.membershipId??(kind==='pay'&&state.memberships.filter(m=>m.memberId===member?.id&&!m.cancelledAt&&balance(state,m).remaining>0).length===1?state.memberships.find(m=>m.memberId===member.id&&!m.cancelledAt&&balance(state,m).remaining>0).id:''),
    planId:kind==='renew'?defaultPlan?.id??'':'',startAt:localInput(initialMembership?.startAt??suggestedStart(state,member?.id,now),zone),fee:defaultPlan?planFee(defaultPlan):'',
    discount:'',amount:expense?String(expense.amountCentavos/100):original&&kind==='correct'?String(original.amountCentavos/100):'',
    paymentMethod:expense?.paymentMethod??original?.paymentMethod??'Cash',paidAt:localInput(now,zone),referenceNumber:kind==='correct'?original?.referenceNumber??'':'',
    reason:['archive','restore'].includes(kind)?kind:'',title:expense?.title??'',category:expense?.category??categories[0],expenseDate:dayKey(expense?.expenseDate??now,zone),
    name:plan?.name??'',description:plan?.description??'',price:plan?String(plan.priceCentavos/100):'',
    duration:plan?.duration??state.settings.duration,durationUnit:plan?.durationUnit??state.settings.durationUnit,isActive:plan?.isActive??true,
  }
  const key=kind==='edit'?'register':['reverse','void','cancel','archive','restore'].includes(kind)?'reason':kind==='correct'?'pay':kind
  const {register,watch,setValue,handleSubmit,formState:{errors,isSubmitting}}=useForm({defaultValues:defaults,resolver:zodResolver(schemas[key])})
  const [failure,setFailure]=useState('')
  const [duplicate,setDuplicate]=useState(false)
  const [memberQuery,setMemberQuery]=useState('')
  const locked=useRef(false)
  const selected=watch('memberId')
  const selectedPlan=available.find(p=>p.id===watch('planId'))
  const start=watch('startAt')
  const amountDue=watch('membershipId')
  const active=current(state,selected,now)
  const status=membershipStatus(state,active,now)
  const payments=state.memberships.filter(m=>m.memberId===selected&&!m.cancelledAt&&(balance(state,m).remaining>0||m.id===original?.membershipId))
  let end
  try { if(selectedPlan&&start) end=expiry(timestamp(start,zone),selectedPlan,zone) } catch { /* The input is incomplete. */ }
  const field=(name,label,props={})=><Field label={label} error={errors[name]?.message}><input {...register(name)} {...props}/></Field>
  const select=(name,label,children,onChange)=><Field label={label} error={errors[name]?.message}><select {...register(name,{onChange})}>{children}</select></Field>
  const person=select('memberId','Member',[option('','Select a member'),...state.members.filter(m=>(!m.isArchived||m.id===original?.memberId||m.id===selected)&&(m.id===selected||matches(memberQuery,m.fullName,m.memberCode))).map(m=>option(m.id,`${m.fullName} · ${m.memberCode}`))],event=>{
    const mid=event.target.value
    setValue('startAt',localInput(suggestedStart(state,mid,Date.now()),zone))
    const due=state.memberships.filter(m=>m.memberId===mid&&!m.cancelledAt&&balance(state,m).remaining>0)
    setValue('membershipId',due.length===1?due[0].id:'')
  })
  const paymentFields=<>{field('amount',kind==='pay'||kind==='correct'?'Amount (PHP)':'Initial payment (PHP)',{inputMode:'decimal',placeholder:'0.00'})}{select('paymentMethod','Payment method',methods.map(m=>option(m)))}{field('referenceNumber','Payment reference (optional)')}</>
  const memberFields=<>{field('fullName','Full name',{autoComplete:'name'})}{field('phone','Contact number',{type:'tel',autoComplete:'tel'})}{field('email','Email (optional)',{type:'email'})}{field('address','Address (optional)')}{field('registeredAt','Registration date',{type:'date'})}</>
  const membershipFields=<>{select('planId','Membership plan',[option('',kind==='register'?'Register without a membership':'Select a plan'),...available.map(p=>option(p.id,p.name))],event=>{const next=available.find(p=>p.id===event.target.value);if(next)setValue('fee',planFee(next))})}{selectedPlan&&<>{field('startAt','Membership start',{type:'datetime-local',step:1})}{field('fee','Membership fee (PHP)',{inputMode:'decimal'})}{field('discount','Discount (optional)',{inputMode:'decimal',placeholder:'0.00'})}{end&&<div className="info wide">Expires {fmt(end,true)} · {zone}</div>}{paymentFields}</>}</>
  function submit(v) {
    if(locked.current)return
    setFailure('')
    if((kind==='register'||kind==='edit')&&!duplicate&&possibleDuplicate(state,{...v,id:target})) {setDuplicate(true);return}
    locked.current=true
    const at=Date.now()
    try {
      change(s=>{
        switch(kind) {
          case 'register':
          case 'edit': {
            const row=saveMember(s,{...v,id:target},at)
            if(kind==='register'&&v.planId) addMembership(s,row.id,v,at)
            break
          }
          case 'renew': addMembership(s,v.memberId,v,at);break
          case 'pay': {
            if(s.memberships.find(m=>m.id===v.membershipId)?.memberId!==v.memberId) throw Error('Select a membership for this member.')
            addPayment(s,v.membershipId,v,at);break
          }
          case 'correct': {
            if(s.memberships.find(m=>m.id===v.membershipId)?.memberId!==v.memberId) throw Error('Select a membership for this member.')
            if(!v.notes?.trim()) throw Error('Enter a correction reason in Notes.')
            reversePayment(s,target,v.notes,at)
            addPayment(s,v.membershipId,v,at)
            break
          }
          case 'reschedule': adjustMembership(s,target,v.startAt,at);break
          case 'reverse': reversePayment(s,target,v.reason,at);break
          case 'attendance': checkIn(s,v.memberId,v.reason??'',at);break
          case 'expense': saveExpense(s,{...v,id:target},at);break
          case 'plan': {
            const item={name:v.name,description:v.description,priceCentavos:cents(v.price),duration:v.duration,durationUnit:v.durationUnit,isActive:v.isActive}
            if(target) {const existing=s.plans.find(p=>p.id===target);if(!existing)throw Error('The plan no longer exists.');Object.assign(existing,item)}
            else {const created={...item,id:id(),createdAt:iso(at)};s.plans.push(created);if(!s.settings.defaultPlanId&&created.isActive)s.settings.defaultPlanId=created.id}
            break
          }
          case 'void': {
            const item=s.expenses.find(e=>e.id===target&&!e.voidedAt)
            if(!item)throw Error('This expense is already voided.')
            item.voidedAt=iso(at);item.voidReason=v.reason;break
          }
          case 'cancel': {
            const item=s.memberships.find(m=>m.id===target&&!m.cancelledAt)
            if(!item)throw Error('This membership is already cancelled.')
            item.cancelledAt=iso(at);item.cancelReason=v.reason;item.updatedAt=iso(at);break
          }
          case 'archive':
          case 'restore': {
            const item=s.members.find(m=>m.id===target)
            if(!item)throw Error('Member not found.')
            item.isArchived=kind==='archive';item.archivedAt=item.isArchived?iso(at):null;item.updatedAt=iso(at);break
          }
        }
      })
      toast.success('Changes saved')
      close()
    } catch(error) {setFailure(error.message);toast.error(error.message)}
    finally {locked.current=false}
  }
  const title=kind==='expense'&&target?'Edit expense':kind==='plan'&&target?'Edit membership plan':names[kind]
  return <Modal title={title} description={member?member.fullName+' · '+member.memberCode:undefined} onClose={close}>
    <form onSubmit={handleSubmit(submit)} noValidate>
      <div className="form-grid">
        {['register','edit'].includes(kind)&&memberFields}
        {kind==='renew'&&<>{person}{active&&<div className="info wide">Current plan · {active.planNameSnapshot} · Ends {fmt(active.expiresAt,true)}</div>}</>}
        {['register','renew'].includes(kind)&&membershipFields}
        {['pay','correct'].includes(kind)&&<>{person}{select('membershipId','Membership period',[option('','Select a period'),...payments.map(m=>option(m.id,`${m.planNameSnapshot} · ${fmt(m.startAt)} · ${money(balance(state,m).remaining)} due`))])}{amountDue&&<div className="info wide">{money(balance(state,state.memberships.find(m=>m.id===amountDue)).remaining)} outstanding</div>}{paymentFields}{field('paidAt','Payment date and time',{type:'datetime-local',step:1})}</>}
        {kind==='attendance'&&<><Field label="Find member by name or ID"><input value={memberQuery} onChange={e=>setMemberQuery(e.target.value)}/></Field>{person}{selected&&<div className="info wide"><Badge>{status}</Badge></div>}{selected&&!eligible(status)&&field('reason','Admin override reason')}</>}
        {kind==='reschedule'&&<>{field('startAt','New membership start',{type:'datetime-local',step:1})}<div className="info wide">The new period keeps the same calendar duration. Payment history is retained.</div></>}
        {kind==='expense'&&<>{field('title','Expense title')}{select('category','Category',categories.map(c=>option(c)))}{field('amount','Amount (PHP)',{inputMode:'decimal'})}{field('expenseDate','Expense date',{type:'date'})}{select('paymentMethod','Payment method',methods.map(m=>option(m)))}</>}
        {kind==='plan'&&<>{field('name','Plan name')}{field('price','Price (PHP)',{inputMode:'decimal'})}{field('duration','Duration',{type:'number',min:1,max:120})}{select('durationUnit','Duration unit',['week','month','quarter','year'].map(m=>option(m)))}<Field label="Description" wide><textarea {...register('description')}/></Field><label className="check"><input type="checkbox" {...register('isActive')}/> Active plan</label></>}
        {['register','edit','pay','correct','expense'].includes(kind)&&<Field label={kind==='correct'?'Notes · correction reason':'Notes (optional)'} wide><textarea {...register('notes')}/></Field>}
        {['archive','restore'].includes(kind)&&<div className="info wide">{kind==='archive'?'This member will move to the archive. Membership, payment and attendance history will be retained.':'This member will return to the member directory.'}<input type="hidden" {...register('reason')}/></div>}
        {['reverse','void','cancel'].includes(kind)&&<>{original&&<div className="info wide">{original.transactionCode} · {memberName(state,original.memberId)} · {money(original.amountCentavos)}</div>}{field('reason','Reason')}</>}
        {duplicate&&<div className="notice wide">A member with this name or phone already exists. Confirm to save anyway.</div>}
        {failure&&<div role="alert" className="notice wide">{failure}</div>}
      </div>
      <div className="dialog-footer"><button type="button" className="btn" onClick={close}>Cancel</button>{kind==='renew'&&!available.length&&<button type="button" className="btn" onClick={()=>open({kind:'plan'})}>Create a plan</button>}<button className="btn primary" disabled={isSubmitting}>{duplicate?'Confirm and save':title}</button></div>
    </form>
  </Modal>
}
