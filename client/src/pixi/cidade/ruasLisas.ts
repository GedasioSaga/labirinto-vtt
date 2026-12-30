import { Container, Graphics } from 'pixi.js'
import { pieceDistance } from '../../lib/floorSdf'
import type { Ponto } from '../../regras/cidade/contas'
import type { ChaoDaRua } from '../../regras/cidade/ruas'
import type { CenaDoPintor, RuaNoPintor } from '../../texturas/cidade/pintor'
import type { FloorPiece } from '../../types/map'

/** O tom de cada chão de rua já calçado, medido no azulejo do pintor: a pedra entra por cima e a cor não pula. */
const TINTA_DA_RUA: Readonly<Record<ChaoDaRua, number>> = { paralelepipedo: 0x938b7f, cascalho: 0xa99879, 'terra-batida': 0xab9e6f, lajotas: 0xaaa395 }
/** Ruas por desenho: a rua nova refaz só o lote dela, e nenhum desenho é grande demais para um quadro. */
const NO_LOTE = 200
/** De quanto em quanto a rua pergunta se há chão por cima dela, em casas. */
const PASSO_DO_CORTE = 0.5

interface Lote {
  readonly ruas: readonly RuaNoPintor[]
  /** O que tapa as ruas dele: a tampa que andou também refaz o lote. */
  readonly tampas: readonly FloorPiece[]
  readonly no: Graphics
}

export interface RuasLisas {
  readonly no: Container
  acertar: (cena: Pick<CenaDoPintor, 'ruas' | 'tampas'>) => void
}

/** Os pedaços da linha que nenhuma destas peças tapa. */
function foraDasTampas(linha: readonly Ponto[], tampas: readonly FloorPiece[], grade: number): Ponto[][] {
  const pedacos: Ponto[][] = []
  let agora: Ponto[] = []
  const por = (x: number, y: number): void => {
    if (tampas.every((t) => pieceDistance(t, x * grade, y * grade) >= 0)) agora.push([x, y])
    else if (agora.length > 0) {
      pedacos.push(agora)
      agora = []
    }
  }
  linha.forEach(([x, y], i) => {
    if (i > 0) {
      const [ax, ay] = linha[i - 1]
      const n = Math.ceil(Math.hypot(x - ax, y - ay) / PASSO_DO_CORTE)
      for (let k = 1; k < n; k += 1) por(ax + ((x - ax) * k) / n, ay + ((y - ay) * k) / n)
    }
    por(x, y)
  })
  return [...pedacos, agora].filter((p) => p.length > 1)
}

function desenharLote(ruas: readonly RuaNoPintor[], tampas: ReadonlyMap<string, FloorPiece>, grade: number): Graphics {
  const g = new Graphics()
  for (const { linha, largura, pintada, tampas: porCima = [], mapa } of ruas) {
    if (pintada === undefined) continue
    const dela = porCima.flatMap((id) => tampas.get(id) ?? [])
    for (const pedaco of dela.length === 0 ? [linha] : foraDasTampas(linha, dela, grade)) {
      g.poly(pedaco.map(([x, y]) => ({ x, y })), false)
      // Cortada, a ponta é reta: a redonda voltaria a entrar no chão que está por cima, ou passaria da borda do mapa.
      g.stroke({ width: largura, color: TINTA_DA_RUA[pintada], join: 'round', cap: dela.length === 0 && mapa === undefined ? 'round' : 'butt' })
    }
  }
  return g
}

const iguais = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/** As ruas do pintor num tom liso, em casas da grade: o que se vê na hora, até a pedra chegar por cima. As lajotas são praça: por cima de todas, como lá. */
export function criarRuasLisas(): RuasLisas {
  const no = new Container()
  const andares = [false, true].map((praca) => ({ praca, no: no.addChild(new Container()), lotes: [] as Lote[] })) // vazia, a lista não diz o que guarda
  return {
    no,
    acertar({ ruas, tampas }) {
      const porId = new Map((tampas?.pecas ?? []).map((p) => [p.id, p]))
      for (const andar of andares) {
        const dele = ruas.filter((r) => r.pintada !== undefined && (r.pintada === 'lajotas') === andar.praca)
        const antes = andar.lotes
        andar.lotes = []
        for (let i = 0; i * NO_LOTE < dele.length; i += 1) {
          const doLote = dele.slice(i * NO_LOTE, (i + 1) * NO_LOTE)
          const tapam = doLote.flatMap((r) => (r.tampas ?? []).flatMap((id) => porId.get(id) ?? []))
          const guardado = antes[i]
          if (guardado !== undefined && iguais(guardado.ruas, doLote) && iguais(guardado.tampas, tapam)) andar.lotes.push(guardado)
          else {
            guardado?.no.destroy()
            const novo = desenharLote(doLote, porId, tampas?.grade ?? 1)
            andar.no.addChildAt(novo, i)
            andar.lotes.push({ ruas: doLote, tampas: tapam, no: novo })
          }
        }
        for (const sobra of antes.slice(andar.lotes.length)) sobra.no.destroy()
      }
    },
  }
}
