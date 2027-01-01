/**
 * O PORTÃO VAI COM O MURO: `comAsMuralhas` acha cada porta pelo lugar, e só até três casas dele. Quando o mestre puxa o muro para longe, aqui
 * cada portão é levado antes ao vão novo que é o dele, e continua aberto, fechado, trancado ou secreto como estava. Puro.
 */
import type { MuralhaDoMapa, PortaoDaMuralha } from '../../types/mapa/cidade'
import { comprimento, type Ponto } from '../cidade/contas'
import { partesDaMuralha } from '../cidade/muralha'
import type { CenaDaCidade } from '../cidade/terreno'
import { lugarPertoDoMuro, noLugarDoMuro } from './noMuro'

/** Até onde o vão novo pode estar de onde o portão devia cair, em casas: além disto é outra passagem. */
const MESMA_PASSAGEM = 25

const mesmoTraco = (a: MuralhaDoMapa, b: MuralhaDoMapa): boolean => a === b || JSON.stringify([a.p, a.fechada, a.portoesPostos]) === JSON.stringify([b.p, b.fechada, b.portoesPostos])

/** Onde o portão cai se ele só acompanhar o lado em que está. Com um ponto a mais ou a menos, o lugar do muro mais perto de onde estava. */
function previsto(antes: MuralhaDoMapa, depois: MuralhaDoMapa, em: Ponto): Ponto {
  const lugar = antes.p.length === depois.p.length && antes.fechada === depois.fechada ? lugarPertoDoMuro(antes, em).lugar : lugarPertoDoMuro(depois, em).lugar
  return noLugarDoMuro(depois, lugar).em
}

function levados(antes: MuralhaDoMapa, depois: MuralhaDoMapa, ruas: CenaDaCidade['ruas']): readonly PortaoDaMuralha[] {
  const vaos = partesDaMuralha(depois, ruas).vaos.map(({ pontas: [a, b] }): Ponto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
  const pares = depois.portoes.flatMap((portao) => {
    const [x, y] = previsto(antes, depois, [portao[1], portao[2]])
    return vaos.map((vao) => ({ portao, vao, d: comprimento(vao[0] - x, vao[1] - y) }))
  }).sort((a, b) => a.d - b.d)
  const [vaoDe, usados] = [new Map<PortaoDaMuralha, Ponto>(), new Set<Ponto>()]
  const casar = (limite: number): void => {
    for (const { portao, vao, d } of pares) {
      if (d > limite || vaoDe.has(portao) || usados.has(vao)) continue
      vaoDe.set(portao, vao)
      usados.add(vao)
    }
  }
  casar(MESMA_PASSAGEM)
  // Sobrou um de cada lado: é o que ele levou para longe com a mão.
  if (depois.portoes.length - vaoDe.size === 1 && vaos.length - usados.size === 1) casar(Infinity)
  return depois.portoes.map((portao): PortaoDaMuralha => {
    const vao = vaoDe.get(portao)
    return vao === undefined ? portao : [portao[0], vao[0], vao[1], portao[3], portao[4]]
  })
}

/** `eram` = as muralhas do mapa antes do gesto. */
export function comOsPortoesLevados(cena: CenaDaCidade, eram: readonly MuralhaDoMapa[]): CenaDaCidade {
  const velhas = new Map(eram.map((m) => [m.id, m]))
  const { muralhas = [] } = cena
  const novas = muralhas.map((m): MuralhaDoMapa => {
    const antes = velhas.get(m.id)
    return antes === undefined || m.portoes.length === 0 || mesmoTraco(antes, m) ? m : { ...m, portoes: levados(antes, m, cena.ruas) }
  })
  return novas.every((m, i) => m === muralhas[i]) ? cena : { ...cena, muralhas: novas }
}
