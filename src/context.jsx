import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { openStorage, commit, storageKey, empty, validate } from './storage'
import { generateNotifications } from './domain'

const Context=createContext()
const Clock=createContext()
const Session=createContext()
export const useStore=()=>useContext(Context)
export const useClock=()=>useContext(Clock)
export const useSession=()=>useContext(Session)
function initial() {
  try { return openStorage(localStorage) }
  catch(error) {
    let snapshot=null
    try { snapshot=localStorage.getItem(storageKey) } catch { /* Storage is disabled. */ }
    return {state:empty(),snapshot,error:error.message}
  }
}
export function Providers({children}) {
  const [record,setRecord]=useState(initial)
  const ref=useRef(record)
  const [now,setNow]=useState(Date.now)
  const [signedIn,setSignedIn]=useState(()=>{try{return sessionStorage.getItem('gymcore.session')==='demo'}catch{return false}})
  function session(value) {
    if(value) sessionStorage.setItem('gymcore.session','demo')
    else sessionStorage.removeItem('gymcore.session')
    setSignedIn(value)
  }
  function publish(next) { ref.current=next; setRecord(next) }
  function change(update,replace=false) {
    if(ref.current.error&&!replace) throw Error('Restore or reset the stored data first.')
    publish(commit(localStorage,ref.current,update))
    setNow(Date.now())
  }
  useEffect(()=>{
    const tick=()=>setNow(Date.now())
    const timer=setInterval(tick,1000)
    document.addEventListener('visibilitychange',tick)
    const sync=event=>{
      if (event.key!==storageKey&&event.key!==null) return
      try {
        if (event.newValue===null) publish({state:empty(),snapshot:null,error:'The stored records were cleared in another tab.'})
        else publish({state:validate(JSON.parse(event.newValue)),snapshot:event.newValue})
      } catch (error) { publish({state:empty(),snapshot:event.newValue,error:error.message}) }
    }
    window.addEventListener('storage',sync)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',tick)
      window.removeEventListener('storage',sync)
    }
  },[])
  useEffect(()=>{
    if (!signedIn||record.error) return
    try {
      const draft={...record.state,notifications:[...record.state.notifications]}
      generateNotifications(draft,now)
      if(draft.notifications.length!==record.state.notifications.length) change(s=>{s.notifications=draft.notifications})
    } catch(error) { toast.error(error.message,{id:'notifications-storage'}) }
  },[record,now,signedIn])
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: dark)')
    const apply=()=>document.documentElement.classList.toggle('dark',record.state.settings.theme==='dark'||(record.state.settings.theme==='system'&&media.matches))
    apply()
    media.addEventListener('change',apply)
    return ()=>media.removeEventListener('change',apply)
  },[record.state.settings.theme])
  return <Session.Provider value={{signedIn,session}}><Context.Provider value={{state:record.state,error:record.error,raw:record.snapshot,change}}><Clock.Provider value={now}>{children}</Clock.Provider></Context.Provider></Session.Provider>
}
