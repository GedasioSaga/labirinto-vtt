/** As plantas e pedras que a conta põe num mapa, todas, para os testes de mexer numa só (`umaPlanta.test.ts` e os do mapa e da jogadora). */
import { createEmptyMap } from '../../lib/mapFactory'
import { APARENCIA_PADRAO } from '../../regras/caverna/aparencia'
import { cavar, encherOResto, type CenaDaCaverna, type GestoFeito } from '../../regras/caverna/gestos'
import { lerBlocos } from '../../regras/caverna/malha'
import { cenaDaCaverna, comOGesto } from '../../regras/caverna/noMapa'
import { porMontanha } from '../../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import type { SoltaNatural } from '../../regras/soltas/noMapa'
import { criarCampo } from '../../texturas/caverna/campoDaRocha'
import { BLOCO, soltosDoBloco, type Solto } from '../../texturas/caverna/soltos'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco, type Enfeite } from '../../texturas/relevo/enfeites'
import type { MapData } from '../../types/map'
import { cavernaDoMapa } from '../caverna/cavernaDoMapa'
import { relevoDoMapa } from '../relevo/relevoDoMapa'
import { criarNaturais } from './naturais'

export type Lugar = readonly [x: number, y: number]

/** Uma montanha com mata num campo aberto. */
export const comMontanha = (map: MapData, [x, y]: Lugar, piso = 0): MapData =>
  comOGestoNoRelevo(map, piso, porMontanha(cenaDoRelevo(map, piso), { x, y, raio: 9, altura: 4, andares: 1, irregular: 0.2, escadas: false, semente: 4 })).map

const cavando = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito): MapData =>
  comOGesto(map, 0, gesto(cenaDaCaverna(map, 0, { casca: 3, irregular: 0 })), { grao: 3, aparencia: { ...APARENCIA_PADRAO, plantas: 0.9 } })
/** Salões sem ligação, com a rocha no mapa todo. */
export const comSaloes = (grade: number, saloes: readonly Lugar[]): MapData =>
  saloes.reduce((m, [x, y]) => cavando(m, (c) => cavar(c, [[x - 4, y], [x + 4, y]], 9)), cavando({ ...createEmptyMap('m', 'Mapa', 70, 20, grade), offFloor: 'free' }, encherOResto))

export function plantasDoRelevo(map: MapData, piso = 0): Enfeite[] {
  const cena = relevoDoMapa(map, piso)
  if (cena === null) return []
  const o: Enfeite[] = []
  for (let j = 0; j * BLOCO_DE_ENFEITES < cena.A / 2; j += 1) for (let i = 0; i * BLOCO_DE_ENFEITES < cena.L / 2; i += 1) o.push(...enfeitesDoBloco(cena, i, j))
  return o
}

export function soltosDaCaverna(map: MapData): Solto[] {
  const pronta = cavernaDoMapa(map, 0)
  if (pronta === null) return []
  const { aparencia, grao, enfeites, L, A, degrau, salas, passagens } = pronta
  const cena = { leitura: lerBlocos(pronta.blocos, pronta.falta), salas, L, A, degrau, patamares: aparencia.patamares ?? 1, passagens }
  const campo = criarCampo()
  campo.trocar(cena, null)
  const o: Solto[] = []
  for (let j = 0; j * BLOCO < A / 2; j += 1) for (let i = 0; i * BLOCO < L / 2; i += 1) o.push(...soltosDoBloco(campo, cena, aparencia, grao, i, j, enfeites))
  return o
}

/** A da conta debaixo deste ponto, em quadrados. */
export function naturalEm(map: MapData, [x, y]: Lugar, piso = 0): SoltaNatural | null {
  const naturais = criarNaturais({ plantasPerto: ([px, py], raio) => plantasDoRelevo(map, piso).filter((e) => Math.hypot(e.x - px, e.y - py) <= Math.max(raio, e.raio)) })
  return naturais.em(map, piso, { x: x * map.grid, y: y * map.grid })
}
/** As da caverna que dá para pegar: o cascalho miúdo fica de fora. */
export const pegaveisDaCaverna = (map: MapData): Solto[] => soltosDaCaverna(map).filter((solto) => {
  const natural = naturalEm(map, [solto.x, solto.y])
  return natural !== null && natural.x === solto.x && natural.y === solto.y
})
export function esperada(map: MapData, em: Lugar, piso = 0): SoltaNatural {
  const natural = naturalEm(map, em, piso)
  if (natural === null) throw new Error(`esperava uma planta em ${em.join(', ')}`)
  return natural
}
