import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DAY, addMembership, addPayment, adjustMembership, balance, cash, checkIn, checkOut, current, expiry, generateNotifications, iso, localInput, membershipStatus, reversePayment, saveExpense, saveMember, statistics, suggestedStart, timestamp } from '../src/domain.js'
import { commit, empty, openStorage, parseBackup, seed, serialize, storageKey, validate } from '../src/storage.js'
const zone='Asia/Manila'
const NOW=+new Date('2024-01-31T02:00:00Z')
const monthly={duration:1,durationUnit:'month'}
const mockStorage=()=>{
  const data=new Map()
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}
let s, member
const person={fullName:'Test Member',phone:'09000000000',email:'',address:'',notes:'',registeredAt:'2024-01-31'}
const term=(overrides={})=>({planId:'standard',fee:'800.00',discount:'',amount:'',paymentMethod:'Cash',startAt:localInput(NOW,zone),...overrides})
beforeEach(()=>{
  s=empty()
  s.plans.push({id:'standard',name:'Standard',description:'',isActive:true,priceCentavos:80000,createdAt:iso(NOW),...monthly})
  s.settings.defaultPlanId='standard'
  member=saveMember(s,person,NOW)
})
describe('members',()=>{
  it('registers without requiring a membership and allocates sequential distinct codes',()=>{
    const second=saveMember(s,{...person,fullName:'Another Member'},NOW)
    expect([member.memberCode,second.memberCode]).toEqual(['GYM-0001','GYM-0002'])
    expect(member.id).not.toBe(second.id)
    expect(membershipStatus(s,current(s,member.id,NOW),NOW)).toBe('No Membership')
  })
  it('edits profile fields while preserving identity and creation date',()=>{
    saveMember(s,{...person,id:member.id,fullName:'Updated Name'},NOW+1000)
    expect(s.members).toHaveLength(1)
    expect(s.members[0]).toMatchObject({fullName:'Updated Name',memberCode:'GYM-0001',createdAt:iso(NOW),updatedAt:iso(NOW+1000)})
  })
})
describe('membership periods',()=>{
  it.each([
    ['2024-01-31T10:00:00','2024-02-29T10:00:00'],
    ['2025-01-31T10:00:00','2025-02-28T10:00:00'],
    ['2024-12-04T10:00:00','2025-01-04T10:00:00'],
    ['2024-03-31T10:00:00','2024-04-30T10:00:00'],
  ])('clamps %s to %s', (start,end)=>{
    expect(expiry(timestamp(start,zone),monthly,zone)).toBe(timestamp(end,zone))
  })
  it('transitions through upcoming, active, warning, and expired using the injected clock',()=>{
    vi.useFakeTimers()
    try {
      vi.setSystemTime(NOW)
      const start=NOW+DAY
      const m=addMembership(s,member.id,term({startAt:localInput(start,zone),amount:'800'}),Date.now())
      expect(membershipStatus(s,m,Date.now())).toBe('Upcoming')
      vi.setSystemTime(start)
      expect(membershipStatus(s,m,Date.now())).toBe('Active')
      const end=+new Date(m.expiresAt)
      vi.setSystemTime(end-7*DAY)
      expect(membershipStatus(s,m,Date.now())).toBe('Expiring Soon')
      vi.setSystemTime(end)
      expect(membershipStatus(s,m,Date.now())).toBe('Expired')
    } finally {vi.useRealTimers()}
  })
  it('suggests the latest expiration for early renewals and now for late renewals',()=>{
    const first=addMembership(s,member.id,term({amount:'800'}),NOW)
    const end=+new Date(first.expiresAt)
    expect(suggestedStart(s,member.id,NOW+DAY)).toBe(end)
    expect(suggestedStart(s,member.id,end+DAY)).toBe(end+DAY)
    const renewal=addMembership(s,member.id,term({startAt:localInput(end,zone),amount:'800'}),NOW+DAY)
    expect(s.memberships).toHaveLength(2)
    expect(s.payments).toHaveLength(2)
    expect(current(s,member.id,end-1).id).toBe(first.id)
    expect(current(s,member.id,end).id).toBe(renewal.id)
  })
  it('rejects overlaps, allows exact adjacency, and excludes cancelled periods',()=>{
    const first=addMembership(s,member.id,term(),NOW)
    expect(()=>addMembership(s,member.id,term({startAt:localInput(+new Date(first.expiresAt)-1000,zone)}),NOW)).toThrow('overlap')
    first.cancelledAt=iso(NOW)
    expect(addMembership(s,member.id,term(),NOW)).toBeDefined()
  })
  it('preserves original fees and requires deliberate date adjustment before settlement',()=>{
    const m=addMembership(s,member.id,term({amount:'200'}),NOW)
    s.plans[0].priceCentavos=120000
    adjustMembership(s,m.id,localInput(NOW+DAY,zone),NOW+1000)
    addPayment(s,m.id,{amount:'600',paymentMethod:'Cash'},NOW+2000)
    expect(m.feeCentavos).toBe(80000)
    expect(m.startAt).toBe(iso(NOW+DAY))
    expect(()=>adjustMembership(s,m.id,localInput(NOW,zone),NOW+3000)).toThrow('Only unpaid')
  })
})
describe('payments and visits',()=>{
  it('derives discounts, partial balances and activation without moving recorded dates',()=>{
    const m=addMembership(s,member.id,term({discount:'25.10',amount:'300.15'}),NOW)
    expect(balance(s,m)).toEqual({paid:30015,due:77490,remaining:47475,status:'Partially Paid'})
    expect(membershipStatus(s,m,NOW)).toBe('Pending Payment')
    addPayment(s,m.id,{amount:'474.75',paymentMethod:'GCash',referenceNumber:'DEMO-001'},NOW+1000)
    expect(balance(s,m).remaining).toBe(0)
    expect(membershipStatus(s,m,NOW+1000)).toBe('Active')
    expect(m.startAt).toBe(iso(NOW))
  })
  it('blocks duplicate payment references, excessive payments and repeated reversals',()=>{
    const m=addMembership(s,member.id,term(),NOW)
    const payment=addPayment(s,m.id,{amount:'200',paymentMethod:'GCash',referenceNumber:'Ref'},NOW)
    expect(()=>addPayment(s,m.id,{amount:'200',paymentMethod:'GCash',referenceNumber:'ref'},NOW)).toThrow('reference')
    expect(()=>addPayment(s,m.id,{amount:'600.01',paymentMethod:'Cash'},NOW)).toThrow('exceed')
    reversePayment(s,payment.id,'Wrong amount',NOW+1000)
    expect(balance(s,m).status).toBe('Reversed')
    expect(balance(s,m).remaining).toBe(80000)
    expect(()=>reversePayment(s,payment.id,'Again',NOW+2000)).toThrow('reversed again')
  })
  it('recalculates full-payment activation after a reversal and retains past status',()=>{
    const m=addMembership(s,member.id,term({amount:'800'}),NOW)
    reversePayment(s,s.payments[0].id,'Voided',NOW+DAY)
    expect(membershipStatus(s,m,NOW)).toBe('Active')
    expect(membershipStatus(s,m,NOW+DAY)).toBe('Pending Payment')
  })
  it('checks members in and out with real timestamps and rejects duplicate open visits',()=>{
    addMembership(s,member.id,term({amount:'800'}),NOW)
    checkIn(s,member.id,'',NOW+1000)
    expect(()=>checkIn(s,member.id,'',NOW+2000)).toThrow('already checked in')
    checkOut(s,s.attendance[0].id,NOW+3601000)
    expect(s.attendance[0].checkOutAt).toBe(iso(NOW+3601000))
    expect(()=>checkOut(s,s.attendance[0].id,NOW+3602000)).toThrow('already closed')
  })
  it('requires and records an override for expired check-ins',()=>{
    const m=addMembership(s,member.id,term({amount:'800'}),NOW)
    const end=+new Date(m.expiresAt)
    expect(()=>checkIn(s,member.id,'',end)).toThrow('override reason')
    checkIn(s,member.id,'Approved visit',end)
    expect(s.attendance[0].overrideReason).toBe('Approved visit')
  })
})
describe('analytics and persistence',()=>{
  it('calculates cash net of reversals and excludes voided expenses as of report end',()=>{
    const m=addMembership(s,member.id,term({amount:'800'}),NOW)
    saveExpense(s,{title:'Electricity',amount:'199.95',category:'Electricity',expenseDate:'2024-01-31',paymentMethod:'Cash',notes:''},NOW)
    const start=NOW-DAY
    expect(cash(s,start,NOW+1).net).toBe(60005)
    reversePayment(s,s.payments.find(p=>p.membershipId===m.id).id,'Refunded',NOW+1000)
    s.expenses[0].voidedAt=iso(NOW+2000)
    expect(cash(s,start,NOW+3000).net).toBe(0)
    expect(cash(s,start,NOW+1).net).toBe(60005)
  })
  it('counts expiring members within active with mutually exclusive chart buckets',()=>{
    const m=addMembership(s,member.id,term({amount:'800'}),NOW)
    const at=+new Date(m.expiresAt)-DAY
    const result=statistics(s,at)
    expect(result.active).toBe(1)
    expect(result.counts.Active).toBe(0)
    expect(result.counts['Expiring Soon']).toBe(1)
    expect(result.outstanding).toBe(0)
  })
  it('generates missed milestone notices once',()=>{
    const m=addMembership(s,member.id,term({amount:'800'}),NOW)
    generateNotifications(s,+new Date(m.expiresAt)+DAY)
    const original=s.notifications.length
    expect(s.notifications.map(n=>n.type)).toEqual(['seven-days','three-days','tomorrow','today','expired'])
    generateNotifications(s,+new Date(m.expiresAt)+2*DAY)
    expect(s.notifications).toHaveLength(original)
  })
  it('validates relative demonstration data and preserves it across launches',()=>{
    const storage=mockStorage()
    const original=openStorage(storage)
    expect(validate(seed(NOW)).members).toHaveLength(50)
    expect(original.state.members).toHaveLength(50)
    expect(openStorage(storage).snapshot).toBe(original.snapshot)
  })
  it('stores member, period and payment in one revision and rejects stale saves',()=>{
    const storage=mockStorage()
    const snapshot=JSON.stringify(s)
    storage.setItem(storageKey,snapshot)
    const before=openStorage(storage)
    const after=commit(storage,before,draft=>{addMembership(draft,member.id,term({amount:'200'}),NOW)})
    expect(openStorage(storage).state).toEqual(after.state)
    expect(after.state.payments).toHaveLength(1)
    expect(()=>commit(storage,before,()=>{})).toThrow('another tab')
    expect(()=>commit(storage,after,draft=>{addMembership(draft,member.id,term(),NOW)})).toThrow('overlap')
    expect(openStorage(storage).snapshot).toBe(after.snapshot)
  })
  it('renames the old default gym while preserving custom names and records',()=>{
    const storage=mockStorage()
    storage.setItem(storageKey,JSON.stringify({...s,settings:{...s.settings,gymName:'Iron District Gym'}}))
    expect(openStorage(storage).state.settings.gymName).toBe('AG Fitness GYM')
    expect(openStorage(storage).state.members).toEqual(s.members)
    storage.setItem(storageKey,JSON.stringify({...s,settings:{...s.settings,gymName:'My Gym'}}))
    expect(openStorage(storage).state.settings.gymName).toBe('My Gym')
  })
  it('opens older backups without public-site fields and preserves their records',()=>{
    const membership=addMembership(s,member.id,term({amount:'800'}),NOW)
    const old=structuredClone(s)
    delete old.settings.gymHours
    delete old.settings.gymAbout
    delete old.settings.website
    const restored=parseBackup(JSON.stringify(old))
    expect(restored.settings).toMatchObject({gymHours:'',gymAbout:'',website:{equipment:'',eventTitle:'',feedback:'',results:'',management:''}})
    expect(restored.memberships).toEqual([membership])
    expect(restored.payments).toEqual(s.payments)
  })
  it('round-trips a backup and rejects corrupted, incompatible or orphaned data',()=>{
    addMembership(s,member.id,term({amount:'800'}),NOW)
    expect(parseBackup(serialize(s))).toEqual(s)
    expect(()=>parseBackup('{"broken":')).toThrow()
    expect(()=>parseBackup(JSON.stringify({...s,members:[]}))).toThrow('invalid membership')
    expect(()=>parseBackup(JSON.stringify({...s,settings:{...s.settings,schemaVersion:2}}))).toThrow()
    const storage=mockStorage()
    storage.setItem(storageKey,'bad JSON')
    expect(()=>openStorage(storage)).toThrow()
    expect(storage.getItem(storageKey)).toBe('bad JSON')
  })
})
