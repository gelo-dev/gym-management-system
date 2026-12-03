import { z } from 'zod'

export const websiteFields=[
  ['equipment','Equipment and training areas',700],
  ['eventTitle','Featured event title',120],
  ['eventDate','Featured event date',null],
  ['eventDetails','Featured event details',700],
  ['feedback','Member feedback quote',500],
  ['feedbackAttribution','Approved review attribution',100],
  ['results','Member results and milestones',900],
  ['management','Management and staff',900],
]
export const emptyWebsite=Object.fromEntries(websiteFields.map(([name])=>[name,'']))
export const websiteSchema=z.object(Object.fromEntries(websiteFields.map(([name,,limit])=>[
  name, (limit===null?z.union([z.iso.date(),z.literal('')]):z.string().trim().max(limit)).default(''),
]))).default(emptyWebsite)
