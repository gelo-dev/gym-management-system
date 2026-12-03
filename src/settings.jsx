import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { websiteFields, websiteSchema } from './website-content'
import { Download, Upload, HardDrive, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from './context'
import { Heading, Panel, Field, Modal, option, useFormat } from './ui'
import { empty, seed, download, parseBackup, serialize, csv } from './storage'
import { iso, cents, memberName } from './domain'

const schema=z.object({gymName:z.string().trim().min(1,'Enter a gym name.'),gymAddress:z.string(),gymHours:z.string().trim(),gymAbout:z.string().trim().max(1200),website:websiteSchema,gymPhone:z.string(),gymEmail:z.union([z.email(),z.literal('')]),defaultPlanId:z.string(),defaultFee:z.string(),expirationWarningDays:z.coerce.number().int().min(0).max(365),timezone:z.string().min(1),theme:z.enum(['light','dark','system']),duration:z.coerce.number().int().min(1).max(120),durationUnit:z.enum(['week','month','quarter','year'])})
const exports={
  members:[['Member ID','Full name','Phone','Email','Address','Registered','Archived','Notes'],(_,m)=>[m.memberCode,m.fullName,m.phone,m.email,m.address,m.registeredAt,m.isArchived,m.notes]],
  payments:[['Transaction ID','Member','Member ID','Membership ID','Date','Method','Reference','Amount PHP','Type','Notes'],(s,p)=>[p.transactionCode,memberName(s,p.memberId),s.members.find(m=>m.id===p.memberId)?.memberCode,p.membershipId,p.paidAt,p.paymentMethod,p.referenceNumber,(p.recordType==='reversal'?-1:1)*p.amountCentavos/100,p.recordType,p.notes]],
  attendance:[['Member','Member ID','Check-in','Check-out','Override reason'],(s,a)=>[memberName(s,a.memberId),s.members.find(m=>m.id===a.memberId)?.memberCode,a.checkInAt,a.checkOutAt,a.overrideReason]],
  expenses:[['Title','Category','Amount PHP','Date','Method','Notes','Voided at','Void reason'],(_,e)=>[e.title,e.category,e.amountCentavos/100,e.expenseDate,e.paymentMethod,e.notes,e.voidedAt,e.voidReason]],
}
export function Settings() {
  const {state,error,raw,change}=useStore()
  const fmt=useFormat()
  const [pending,setPending]=useState(null)
  const [logo,setLogo]=useState(state.settings.gymLogo)
  const importInput=useRef()
  const {register,handleSubmit,reset,formState:{errors,isSubmitting}}=useForm({defaultValues:state.settings,resolver:zodResolver(schema)})
  const input=(name,label,props={})=><Field label={label} error={errors[name]?.message}><input {...register(name)} {...props}/></Field>
  const select=(name,label,children)=><Field label={label} error={errors[name]?.message}><select {...register(name)}>{children}</select></Field>
  function save(v) {try {
    new Intl.DateTimeFormat('en',{timeZone:v.timezone})
    if(v.defaultFee!=='')cents(v.defaultFee)
    change(s=>{s.settings={...s.settings,...v,gymLogo:logo}})
    toast.success('Settings saved')
  } catch(e){toast.error(e.message)}}
  function backup() {
    if(error&&raw) {download('gymcore-recovery.json',raw,'application/json');return null}
    const at=iso()
    const snapshot={...state,settings:{...state.settings,lastBackupAt:at}}
    download('gymcore-backup-'+at.slice(0,10)+'.json',serialize(snapshot),'application/json')
    return at
  }
  function exportAll() {try{const at=backup();if(at)change(s=>{s.settings.lastBackupAt=at});toast.success('Backup download started')}catch(e){toast.error(e.message)}}
  async function importFile(event) {
    const file=event.target.files[0]
    event.target.value=''
    if(!file)return
    try {setPending({type:'import',state:parseBackup(await file.text())})}
    catch(e){toast.error('Invalid backup: '+e.message)}
  }
  async function logoFile(event) {
    const file=event.target.files[0]
    if(!file)return
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>500000) {toast.error('Choose a PNG, JPEG, WebP, or GIF under 500 KB.');return}
    const reader=new FileReader()
    reader.onload=()=>setLogo(reader.result)
    reader.onerror=()=>toast.error('The logo could not be read.')
    reader.readAsDataURL(file)
  }
  function replace() {
    try {
      const at=backup()
      const next=pending.type==='import'?pending.state:pending.type==='reset'?seed():empty()
      next.settings.lastBackupAt=at??next.settings.lastBackupAt
      change(()=>next,true)
      reset(next.settings)
      setLogo(next.settings.gymLogo)
      setPending(null)
      toast.success('Application data updated')
    } catch(e){toast.error(e.message)}
  }
  const zoneOptions=[...new Set(['Asia/Manila','UTC',...(Intl.supportedValuesOf?.('timeZone')??[]),state.settings.timezone])]
  return <><Heading title="Settings" description="Configure your gym, membership defaults, appearance, and local data."/>{error&&<div className="notice">Saved data could not be loaded. Import a valid backup or reset the application. {error}</div>}
    <form className="settings-form" onSubmit={handleSubmit(save)} noValidate>
      <Panel title="Gym information" description="Shown on the gym website, in the workspace, and on payment acknowledgments."><div className="form-grid">{input('gymName','Gym name')}{input('gymAddress','Gym address')}{input('gymPhone','Contact number',{type:'tel'})}{input('gymEmail','Email',{type:'email'})}{input('gymHours','Opening hours',{placeholder:'e.g. Monday–Saturday, 6 AM–9 PM'})}<Field label="About the gym" wide error={errors.gymAbout?.message}><textarea {...register('gymAbout')} maxLength={1200}/></Field><Field label="Gym logo (optional)" wide><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={logoFile}/></Field>{logo&&<div className="actions wide"><img className="logo-preview" src={logo} alt="Gym logo"/><button type="button" className="btn" onClick={()=>setLogo('')}>Remove logo</button></div>}</div></Panel>
      <Panel title="Website content" description="Add verified gym details and feedback you have permission to share. Edits are stored in this browser.">
        <div className="form-grid">{websiteFields.map(([name,label,limit])=>{
          const field=`website.${name}`
          return <Field key={name} label={label} error={errors.website?.[name]?.message} wide={limit>200}>
            {limit>200?<textarea {...register(field)} maxLength={limit}/>:<input {...register(field)} type={limit===null?'date':'text'} maxLength={limit??undefined}/>}
          </Field>
        })}</div>
      </Panel>
      <Panel title="Membership defaults" description="Plan durations use the configured timezone and clamp dates to the last valid day of the target month."><div className="form-grid">{select('defaultPlanId','Default plan',[option('','No default plan'),...state.plans.map(p=>option(p.id,p.name+(p.isActive?'':' (inactive)')))])}{input('defaultFee','Default fee override (PHP)',{inputMode:'decimal',placeholder:'Use plan price'})}{input('expirationWarningDays','Expiration warning (days)',{type:'number',min:0,max:365})}{select('timezone','Default timezone',zoneOptions.map(zone=>option(zone)))}{input('duration','Default duration for new plans',{type:'number',min:1,max:120})}{select('durationUnit','Default duration unit',['week','month','quarter','year'].map(v=>option(v)))}</div></Panel>
      <Panel title="Appearance"><div className="form-grid">{select('theme','Color theme',[option('light','Light mode'),option('dark','Dark mode'),option('system','System preference')])}</div></Panel>
      <div className="actions"><button className="btn primary" disabled={Boolean(error)||isSubmitting}>Save settings</button></div>
    </form>
    <Panel title="Data management" description="Back up your records or restore a versioned JSON backup."><div className="settings-data"><div className="info"><HardDrive size={17}/> Records are stored in this browser. Last successful export: {state.settings.lastBackupAt?fmt(state.settings.lastBackupAt,true):'None yet'}.</div><div className="actions"><button className="btn" onClick={exportAll}><Download size={16}/> {error&&raw?'Download recovery file':'Export all data as JSON'}</button><button className="btn" onClick={()=>importInput.current.click()}><Upload size={16}/> Import data from JSON</button><input ref={importInput} type="file" accept=".json,application/json" hidden onChange={importFile}/></div><div className="actions">{Object.entries(exports).map(([name,[headings,row]])=><button key={name} className="btn" onClick={()=>csv('gymcore-'+name,headings,state[name].map(item=>row(state,item)))}>Export {name} CSV</button>)}</div></div></Panel>
    <Panel title="Reset application data" description="A backup download starts before your current records are replaced."><div className="settings-data actions"><button className="btn" onClick={()=>setPending({type:'reset'})}><RotateCcw size={16}/> Reset demonstration data</button><button className="btn danger" onClick={()=>setPending({type:'clear'})}><Trash2 size={16}/> Clear all application data</button></div></Panel>
    {pending&&<Modal title={pending.type==='import'?'Restore backup?':pending.type==='reset'?'Reset demonstration data?':'Clear all application data?'} description="Confirm to download the current records and replace the data in this browser." onClose={()=>setPending(null)}><div className="dialog-footer"><button className="btn" onClick={()=>setPending(null)}>Cancel</button><button className="btn danger" onClick={replace}>Confirm replacement</button></div></Modal>}
  </>
}
