import type { ModelDef } from './types'
import { projectile } from './models/projectile'
import { incline } from './models/incline'
import { circular } from './models/circular'
import { gas } from './models/gas'
import { pendulum } from './models/pendulum'
import { wave } from './models/wave'
import { doubleslit } from './models/doubleslit'
import { efield } from './models/efield'

export const MODELS: ModelDef[] = [projectile, incline, circular, gas, pendulum, wave, doubleslit, efield]

/** Punjab board FSc Part 1 Physics, new PECTAA edition. */
export const CHAPTERS: { n: number; title: string }[] = [
  { n: 1, title: 'Measurements' },
  { n: 2, title: 'Force and Motion' },
  { n: 3, title: 'Circular and Rotational Motion' },
  { n: 4, title: 'Work, Energy and Power' },
  { n: 5, title: 'Solids and Fluid Dynamics' },
  { n: 6, title: 'Heat and Thermodynamics' },
  { n: 7, title: 'Waves and Vibrations' },
  { n: 8, title: 'Physical Optics and Gravitational Waves' },
  { n: 9, title: 'Electrostatics and Current Electricity' },
  { n: 10, title: 'Electromagnetism' },
  { n: 11, title: 'Special Theory of Relativity' },
  { n: 12, title: 'Nuclear and Particle Physics' },
]

export const byId = (id: string) => MODELS.find((m) => m.id === id) ?? MODELS[0]
