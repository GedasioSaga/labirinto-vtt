/** Os outros RADARES DE PAREDE: o grande, que é o mesmo desenho uma vez e meia, e o quebrado, de vidro trincado. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { porRadar, porTrincos } from '../radarDeParede'
import type { VersoesDesenhadas } from '.'

export const versoesDoRadarDeParede = {
  grande: naPegada(2, 1.6, (o) => porRadar(o)),
  quebrado: naPegada(2, 1.6, (o) => porRadar(o, porTrincos)),
} as const satisfies VersoesDesenhadas
