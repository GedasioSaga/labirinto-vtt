/**
 * O ESPAÇO FECHADO (28/12/2026): a coluna, o miolo de parede ou o cômodo murado de onde uma ficha não sai. Anda de casa em casa pelas
 * paredes que barram e não têm porta; a porta conta como saída, aberta ou não, e também o pino que leva a outro lugar e a escada para
 * outro piso. Quem chama: `chegadaDela.ts`, para ninguém ser posta num lugar assim que a tela dela mostra como chão e que a prenderia no
 * dia em que a zona abre.
 */
import type { MapData, RegionPoint } from '../../types/map'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import { isTokenPathClear } from '../collision'
import { isArrivalOnly, travelExitsOf } from '../pinTravel'
import { pisoDe } from '../pisos'
import { stairSamples } from './amostras'
import { semAParedeSobEla } from './escondidoDosJogadores'

/** Passou disto, é um lugar aberto. A borda da cena não fecha nada: sem isso, a cena pequena inteira seria um espaço fechado. */
const CASAS_DE_UM_LUGAR_ABERTO = 400

/** Até quantas casas do passo uma parede ainda importa: a do passo e as emendadas nela. */
const CASAS_DE_FOLGA = 2

const EM_VOLTA = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy] as const))

/** Coluna e linha de uma casa. */
type Casa = readonly [number, number]

const chave = ([coluna, linha]: Casa): string => `${coluna}|${linha}`

export interface EspacosFechados {
  /** As casas do espaço fechado em que `p` está; `null` = dali se sai. */
  em(p: RegionPoint): ReadonlySet<string> | null
  /** `p` cai numa casa desse espaço. */
  tem(espaco: ReadonlySet<string>, p: RegionPoint): boolean
}

/** `map`: já o do piso. As respostas ficam guardadas por casa: a procura de uma chegada pergunta por dezenas delas. */
export function espacosFechados(map: MapData): EspacosFechados {
  const { grid } = map
  const paredes = paredesComVaoDasPortas(map.walls).filter((w) => w.blocksMove && w.door === null)
  const casaDe = (p: RegionPoint): Casa => [Math.floor(p.x / grid), Math.floor(p.y / grid)]
  const meio = ([coluna, linha]: Casa): RegionPoint => ({ x: (coluna + 0.5) * grid, y: (linha + 0.5) * grid })
  const pinosQueSaem: RegionPoint[] = map.pins.filter((pin) => !isArrivalOnly(pin) && travelExitsOf(pin).length > 0)
  const escadasQueSaem = map.stairs.filter((escada) => escada.levaAoPiso !== undefined && escada.levaAoPiso !== pisoDe(escada))
  const saidas = new Set([...pinosQueSaem, ...escadasQueSaem.flatMap(stairSamples)].map((p) => chave(casaDe(p))))
  const folga = CASAS_DE_FOLGA * grid
  const pertoDe = (p: RegionPoint) =>
    paredes.filter((w) => Math.min(w.x1, w.x2) <= p.x + folga && Math.max(w.x1, w.x2) >= p.x - folga && Math.min(w.y1, w.y2) <= p.y + folga && Math.max(w.y1, w.y2) >= p.y - folga)
  /** A casa de `p` e as em volta a que ele chega num passo reto. */
  const passos = (p: RegionPoint, perto: typeof paredes): Casa[] => {
    const [coluna, linha] = casaDe(p)
    return EM_VOLTA.map(([dx, dy]): Casa => [coluna + dx, linha + dy]).filter((casa) => isTokenPathClear(p, meio(casa), perto, grid))
  }

  /** O que já se sabe de cada casa: o espaço fechado dela, ou `null` no lugar aberto. */
  const sabidas = new Map<string, ReadonlySet<string> | null>()
  const espacoDe = (inicio: Casa): ReadonlySet<string> | null => {
    const sabido = sabidas.get(chave(inicio))
    if (sabido !== undefined) return sabido
    const vistas = new Set([chave(inicio)])
    const fila = [inicio]
    let aberto = false
    for (const casa of fila) {
      aberto = vistas.size > CASAS_DE_UM_LUGAR_ABERTO || saidas.has(chave(casa)) || sabidas.get(chave(casa)) === null
      if (aberto) break
      const p = meio(casa)
      for (const vizinha of passos(p, pertoDe(p))) {
        if (vistas.has(chave(vizinha))) continue
        vistas.add(chave(vizinha))
        fila.push(vizinha)
      }
    }
    const espaco = aberto ? null : vistas
    for (const id of vistas) sabidas.set(id, espaco)
    return espaco
  }

  return {
    em(p) {
      const espaco = new Set([chave(casaDe(p))])
      // Em cima da linha de uma parede ela sai para os dois lados: um deles aberto basta.
      for (const saida of passos(p, semAParedeSobEla(pertoDe(p), p))) {
        const la = espacoDe(saida)
        if (la === null) return null
        for (const id of la) espaco.add(id)
      }
      return espaco
    },
    tem: (espaco, p) => espaco.has(chave(casaDe(p))),
  }
}
