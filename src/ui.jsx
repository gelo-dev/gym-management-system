import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, ChevronLeft, ChevronRight, Inbox, X, ArrowUpDown } from 'lucide-react'
import { csv } from './storage'
import { useStore } from './context'
export function useFormat() {
  const {state}=useStore()
  const zone=state.settings.timezone
  return (value,time=false)=>value?new Intl.DateTimeFormat('en-PH',{timeZone:zone,month:'short',day:'numeric',year:'numeric',...(time?{hour:'numeric',minute:'2-digit'}:{})}).format(new Date(value)):'—'
}
export function Badge({children}) {
  const tone=['Active','Fully Paid','Recorded','Inside','Enabled'].includes(children)?'good':['Expiring Soon','Pending Payment','Partially Paid','Upcoming','Unread'].includes(children)?'warn':['Expired','Unpaid','Reversed','Voided'].includes(children)?'bad':'neutral'
  return <span className={'badge '+tone}><i/>{children}</span>
}
export function Heading({title,description,children}) {
  return <div className="page-head"><div><h1>{title}</h1>{description&&<p>{description}</p>}</div><div className="actions">{children}</div></div>
}
export function Panel({title,description,action,children,className=''}) {
  return <section className={'panel '+className}>{title&&<div className="panel-head"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</div>}{children}</section>
}
export function Empty({children='No records match your filters.'}) { return <div className="empty"><Inbox size={23}/><p>{children}</p></div> }
export function DataTable({columns,rows,pageSize=10,exportName,empty,toolbar}) {
  const [page,setPage]=useState(1)
  const [sort,setSort]=useState({index:-1,direction:1})
  const items=sort.index<0?rows:[...rows].sort((a,b)=>{
    const get=columns[sort.index].value
    const x=get(a),y=get(b)
    return sort.direction*(typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),undefined,{numeric:true}))
  })
  const pages=Math.max(1,Math.ceil(items.length/pageSize))
  const active=Math.min(page,pages)
  const exportable=columns.filter(c=>c.value)
  return <div className="table-box">
    {(toolbar||exportName)&&<div className="table-controls">{toolbar}<span className="spacer"/>{exportName&&<button type="button" className="btn" onClick={()=>csv(exportName,exportable.map(c=>c.label),items.map(row=>exportable.map(c=>c.value(row))))}><Download size={15}/> Export CSV</button>}</div>}
    {rows.length?<div className="table-scroll"><table><thead><tr>{columns.map((column,index)=><th key={column.label} aria-sort={sort.index===index?(sort.direction===1?'ascending':'descending'):undefined}>{column.value?<button type="button" className="sort" onClick={()=>{setSort({index,direction:sort.index===index?-sort.direction:1});setPage(1)}}>{column.label}<ArrowUpDown size={12}/></button>:column.label}</th>)}</tr></thead><tbody>{items.slice((active-1)*pageSize,active*pageSize).map(row=><tr key={row.id}>{columns.map(column=><td key={column.label}>{column.render?column.render(row):column.value(row)}</td>)}</tr>)}</tbody></table></div>:<Empty>{empty}</Empty>}
    {Number.isFinite(pageSize)&&<div className="table-footer"><span>{rows.length?`${(active-1)*pageSize+1}–${Math.min(active*pageSize,rows.length)} of ${rows.length}`:'0 records'}</span><div className="actions"><button type="button" className="icon-btn" aria-label="Previous page" disabled={active===1} onClick={()=>setPage(active-1)}><ChevronLeft size={16}/></button><span>Page {active} of {pages}</span><button type="button" className="icon-btn" aria-label="Next page" disabled={active>=pages} onClick={()=>setPage(active+1)}><ChevronRight size={16}/></button></div></div>}
  </div>
}
export function Modal({title,description,onClose,children}) {
  const ref=useRef(null)
  useEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>{if(dialog.open)dialog.close()}
  },[])
  return createPortal(<dialog ref={ref} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current&&e.clientX!==0){const bounds=ref.current.getBoundingClientRect();if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)onClose()}}}>
    <div className="dialog-head"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18}/></button></div>{children}
  </dialog>,document.body)
}
export function Field({label,error,children,wide=false}) {
  return <label className={'field '+(wide?'wide':'')}><span>{label}</span>{children}{error&&<small role="alert">{error}</small>}</label>
}
export const option = (value,label=value)=><option key={value} value={value}>{label}</option>
export const initials = value=>value.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()
export const matches = (term,...values)=>values.some(value=>String(value??'').toLowerCase().includes(term.trim().toLowerCase()))
export function Avatar({name}) {return <span className="avatar">{initials(name)}</span>}
export function Metric({label,value,icon:Icon,detail}) {
  return <div className="metric"><div className="metric-top"><span>{label}</span>{Icon&&<Icon size={16}/>}</div><strong>{value}</strong>{detail&&<small>{detail}</small>}</div>
}
