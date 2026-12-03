import { addDays } from 'date-fns'
import { CalendarDays, Clock3, Quote, Star } from 'lucide-react'
import { useClock } from './context'
import { dayKey, timestamp, zoned } from './domain'
import { useFormat } from './ui'
import strengthPhoto from './assets/strength-training.webp'
import cardioPhoto from './assets/equipment-cardio.webp'
import machinesPhoto from './assets/equipment-machines.webp'
import mikaPhoto from './assets/review-mika.webp'
import jayPhoto from './assets/review-jay.webp'
import anaPhoto from './assets/review-ana.webp'

const equipment=[
  {title:'Free weights',photo:strengthPhoto,alt:'Loaded barbell on a rubber gym floor',items:['Dumbbells and kettlebells','Olympic barbells and plates','Squat racks and adjustable benches'],description:'Build strength with presses, rows, squats, and deadlifts.'},
  {title:'Cardio equipment',photo:cardioPhoto,alt:'Treadmills and cardio machines beside gym windows',items:['Treadmills','Stationary bikes','Elliptical trainers'],description:'Warm up, train at a steady pace, or alternate work and recovery intervals.'},
  {title:'Strength machines',photo:machinesPhoto,alt:'Cable stations and machines on an indoor training floor',items:['Cable and pulley stations','Lat pulldown and seated row','Leg press and leg curl'],description:'Use guided or cable resistance to train specific muscle groups.'},
]
const sampleEvents=[
  {title:'Strength Foundations',time:'9:00 AM',duration:'45 min',category:'Technique clinic',description:'Practice the squat, hinge, and press with light loads. Bring training shoes and water.'},
  {title:'Saturday Circuit',time:'8:30 AM',duration:'40 min',category:'Group session',description:'Rotate through bodyweight, light dumbbell, and cardio stations at a pace you can sustain.'},
  {title:'Mobility & Recovery',time:'10:00 AM',duration:'30 min',category:'Recovery session',description:'Work through gentle movements for hips, shoulders, and ankles after a week of training.'},
]
const sampleReviews=[
  {name:'Mika R.',photo:mikaPhoto,rating:5,quote:'Having the racks and benches in one area makes my strength days easy to plan.'},
  {name:'Jay D.',photo:jayPhoto,rating:5,quote:'I started with a short treadmill warm-up and two machines. The routine felt easy to repeat.'},
  {name:'Ana L.',photo:anaPhoto,rating:4,quote:'I liked the mix of free weights and cables. I prefer coming earlier when the floor is quieter.'},
]
export function EquipmentShowcase({details}) {
  return <section className="visitor-wrap showcase-section" aria-labelledby="equipment-heading">
    <div className="showcase-heading"><div><p className="visitor-kicker">Training floor</p><h2 id="equipment-heading">Explore the equipment</h2></div>
      <p>See how free weights, cardio equipment, and strength machines fit into a workout.</p>
    </div>
    {details&&<div className="showcase-inventory"><h3>Equipment at the gym</h3><p className="gym-copy">{details}</p></div>}
    <p className="showcase-disclosure">{details?'Illustrative equipment guide':'Sample equipment lineup · Photos are illustrative'}</p>
    <div className="showcase-grid">{equipment.map(({title,photo,alt,items,description})=><article className="equipment-card" key={title}>
      <img src={photo} alt={alt} loading="lazy" width="420" height="245"/>
      <div><h3>{title}</h3><ul>{items.map(item=><li key={item}>{item}</li>)}</ul><p>{description}</p></div>
    </article>)}</div>
  </section>
}
function EventCard({title,date,time,duration,category,description,timezone}) {
  const fmt=useFormat()
  return <article className="event-card">
    <div className="event-date"><CalendarDays size={18}/>{date?<time dateTime={date}>{fmt(timestamp(date,timezone))}</time>:<span>Date to be announced</span>}</div>
    {category&&<p className="event-category">{category}</p>}
    <h3>{title}</h3>
    {time&&<p className="event-time"><Clock3 size={15}/>{time} · {duration}</p>}
    {description&&<p className="gym-copy">{description}</p>}
  </article>
}
export function EventsShowcase({settings}) {
  const now=useClock()
  const {website,timezone}=settings
  const today=dayKey(now,timezone)
  const featured=website.eventTitle&&(!website.eventDate||website.eventDate>=today)
  const saturday=(6-zoned(now,timezone).getDay()+7)%7||7
  const sampleDates=sampleEvents.map((event,index)=>({...event,date:dayKey(addDays(zoned(now,timezone),saturday+index*7),timezone)}))
  return <section className="events-showcase" aria-labelledby="events-heading"><div className="visitor-wrap showcase-section">
    <div className="showcase-heading"><h2 id="events-heading">Upcoming events</h2>{!featured&&<p className="showcase-disclosure">Sample schedule · Events are for demonstration</p>}</div>
    <div className="showcase-grid">{featured
      ? <EventCard title={website.eventTitle} date={website.eventDate} description={website.eventDetails} timezone={timezone}/>
      : sampleDates.map(event=><EventCard key={event.title} {...event} timezone={timezone}/>)}
    </div>
  </div></section>
}
function ReviewCard({name,photo,rating,quote}) {
  return <figure className="review-card">
    {rating?<div className="review-rating" role="img" aria-label={`${rating} out of 5 stars`}>{Array.from({length:5},(_,i)=><Star size={16} key={i} fill={i<rating?'currentColor':'none'} aria-hidden="true"/>)}<span aria-hidden="true">{rating}.0</span></div>:<Quote className="review-quote-icon" size={21}/>}
    <blockquote className="gym-copy">{quote}</blockquote>
    {(photo||name)&&<figcaption>{photo&&<img src={photo} alt="" loading="lazy" width="44" height="44"/>}{name&&<strong>{name}</strong>}</figcaption>}
  </figure>
}
export function ReviewShowcase({website}) {
  return <section className="visitor-wrap showcase-section" aria-labelledby="reviews-heading">
    <div className="showcase-heading"><h2 id="reviews-heading">Member feedback</h2>{!website.feedback&&<p className="showcase-disclosure">Sample reviews · Fictional feedback and illustrative portraits</p>}</div>
    <div className="showcase-grid">{website.feedback
      ? <ReviewCard name={website.feedbackAttribution} quote={website.feedback}/>
      : sampleReviews.map(review=><ReviewCard key={review.name} {...review}/>)}
    </div>
  </section>
}
