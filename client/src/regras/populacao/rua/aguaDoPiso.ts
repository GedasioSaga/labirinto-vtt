import { comportaFechada, cortaAAgua, corteDoRio, noTrechoSeco } from '../../../lib/agua/comporta'
import { chaoPorCimaDaAgua, entornoDaAgua } from '../../../lib/agua/entorno'
import { caixaDaAgua, pontoNaAgua } from '../../../lib/agua/forma'
import { aguaDasRegioes } from '../../../lib/agua/regiaoDeAgua'
import { ehCaminhoSobreAAgua, naPonteDoPiso } from '../../../lib/agua/regra'
import { contextoDeCamadas, olhosDosJogadores } from '../../../lib/camadas/consulta'
import { pieceBounds } from '../../../lib/floorSdf'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { pecasLisas } from '../../../lib/terrenoDoChao'
import type { Agua, FloorPiece, MapData, Prop } from '../../../types/map'
import { obraNoPonto } from '../../cidade/mar/pisoDasObras'

/*
 * A ÁGUA QUE A GENTE NÃO PISA (Cidade viva, B5; na Sala e nos moradores desde 28/12/2026): a da ferramenta Água e a da Região com
 * "É água" (`lib/agua/regiaoDeAgua.ts`), casa por casa. A ponte, o píer e o deck passam por cima dela, menos na Alta. A água secreta
 * não conta: a gente desviando do nada contaria à jogadora que ela existe.
 *
 * Só conta a água que APARECE, como no desenho (`lib/agua/entorno.ts`): a taverna no cais tem chão por cima do lago, e a gente anda
 * nela toda. O trecho de rio que a comporta secou também não conta, nem a SALA QUE INUNDA: aquela água toma a Sala inteira, não há
 * para onde desviar, e a gente segue nela contornando os móveis.
 */

/** A casa tem água que a gente não pisa? */
export type AguaDoPiso = (coluna: number, linha: number) => boolean

/** Os pontos olhados em cada casa: o meio e o meio de cada quarto, em casas. */
const PONTOS_DA_CASA: readonly (readonly [number, number])[] = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]

/** Que pontos da casa cada água molha, um bit por ponto; o bit `VISTA` diz que a conta já foi feita. A água é imutável: vale enquanto for a mesma. */
const VISTA = 1 << PONTOS_DA_CASA.length
const molhadas = new WeakMap<Agua, { grid: number; porCasa: Map<number, number> }>()
/** O nome de uma casa não depende do tamanho do mapa: a conta da água segue valendo no mapa que cresceu. */
const COLUNAS_NA_CHAVE = 65536

function molhaPontos(agua: Agua, grid: number, coluna: number, linha: number): number {
  let guardada = molhadas.get(agua)
  if (guardada === undefined || guardada.grid !== grid) {
    guardada = { grid, porCasa: new Map() }
    molhadas.set(agua, guardada)
  }
  const chave = linha * COLUNAS_NA_CHAVE + coluna
  const antes = guardada.porCasa.get(chave)
  if (antes !== undefined) return antes
  let bits = VISTA
  PONTOS_DA_CASA.forEach(([dx, dy], k) => {
    if (pontoNaAgua(agua, grid, (coluna + dx) * grid, (linha + dy) * grid)) bits |= 1 << k
  })
  guardada.porCasa.set(chave, bits)
  return bits
}

interface AguaComCaixa {
  readonly agua: Agua
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

/** As águas da ferramenta Água neste piso que contam, com a caixa de cada uma. */
function aguasQueContam(map: MapData, piso: number): readonly AguaComCaixa[] {
  if (!contextoDeCamadas(map).jogadorVe('chao')) return []
  return (map.aguas ?? []).flatMap((agua) => (agua.secret === true || agua.enchente !== undefined || pisoDe(agua) !== piso ? [] : [{ agua, ...caixaDaAgua(agua, map.grid) }]))
}

/** O que muda a resposta e mora em listas que mudam o tempo todo: as pontes, as comportas fechadas e o Chão Liso junto da água. */
interface PecasDaAgua {
  readonly pontes: readonly Prop[]
  readonly comportas: readonly Prop[]
  readonly chao: readonly FloorPiece[]
  /** As ruas com ponte, píer ou cais: a gente anda por cima. */
  readonly obras: readonly FloorPiece[]
}

/** O Chão Liso junto da água, com as peças que o apagam. No render fiel ele não cobre água nenhuma (`renderersDoMapa.ts`). */
function chaoJuntoDaAgua(map: MapData, piso: number, aguas: readonly AguaComCaixa[]): readonly FloorPiece[] {
  if (aguas.length === 0 || map.floorStyle.renderMode === 'raster') return []
  const camadas = contextoDeCamadas(map)
  const junto = (p: FloorPiece): boolean => {
    const { minX, minY, maxX, maxY } = pieceBounds(p)
    return aguas.some((a) => a.x0 <= maxX && a.x1 >= minX && a.y0 <= maxY && a.y1 >= minY)
  }
  const pecas = pecasLisas(map.floor).filter((p) => pisoDe(p) === piso && camadas.jogadorVeItem('peca', p) && (p.op === 'subtract' || junto(p)))
  return pecas.some((p) => p.op === 'add') ? pecas : []
}

const iguais = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])
const mesmasPecas = (a: PecasDaAgua, b: PecasDaAgua): boolean => iguais(a.pontes, b.pontes) && iguais(a.comportas, b.comportas) && iguais(a.chao, b.chao) && iguais(a.obras, b.obras)

interface Guardada {
  readonly fixa: readonly unknown[]
  readonly props: MapData['props']
  readonly floor: MapData['floor']
  readonly pecas: PecasDaAgua
  readonly agua: AguaDoPiso | null
}
let guardadas: readonly Guardada[] = []
/** Contas guardadas: uma por piso das cenas em uso. */
const GUARDADAS = 6

function montar(map: MapData, piso: number, aguas: readonly AguaComCaixa[], { pontes, comportas, chao, obras }: PecasDaAgua): AguaDoPiso | null {
  const { grid } = map
  const [largura, altura] = [Math.ceil(map.width), Math.ceil(map.height)]
  const camadas = contextoDeCamadas(map)
  // A Sala secreta cobre a água como as outras: quem anda nela só aparece à jogadora junto com o chão dela.
  const regioes = map.regions.filter((r) => pisoDe(r) === piso && r.hidden !== true && (r.secret !== true || r.room !== undefined) && camadas.jogadorVeItem('regiao', r))
  const naRegiaoDeAgua = aguaDasRegioes(regioes, piso)
  if (aguas.length === 0 && naRegiaoDeAgua === null) return null
  const entorno = entornoDaAgua({ largura: map.width * grid, altura: map.height * grid, regioes, ocultas: [], chao, passo: map.floorStyle.sampleStep, props: [] })
  const comOChao = aguas.map((a) => ({ ...a, corte: corteDoRio(a.agua, comportas, grid), coberta: chaoPorCimaDaAgua(a.agua, grid, entorno) }))
  const obraEm = obraNoPonto(obras, piso, grid)
  const naPonte = (x: number, y: number): boolean => naPonteDoPiso(pontes, piso, { x, y }) || (obraEm?.({ x, y }) ?? null) !== null
  const responder = (coluna: number, linha: number): boolean => {
    const pontos = PONTOS_DA_CASA.map(([dx, dy]) => ({ x: (coluna + dx) * grid, y: (linha + dy) * grid }))
    for (const { agua, corte, coberta, x0, y0, x1, y1 } of comOChao) {
      if (x0 > (coluna + 1) * grid || x1 < coluna * grid || y0 > (linha + 1) * grid || y1 < linha * grid) continue
      const bits = molhaPontos(agua, grid, coluna, linha)
      // O meio da casa diz se há chão por cima, como diz se ela é da Sala (`casasDaRua.ts`).
      if (bits === VISTA || coberta?.((coluna + 0.5) * grid, (linha + 0.5) * grid) === true) continue
      const seca = pontos.every(({ x, y }, k) => (bits & (1 << k)) === 0 || noTrechoSeco(agua, corte, grid, x, y) || (agua.nivel !== 'alta' && naPonte(x, y)))
      if (!seca) return true
    }
    return naRegiaoDeAgua !== null && pontos.some(({ x, y }) => naRegiaoDeAgua(x, y) && !naPonte(x, y))
  }
  /** Cada casa, guardada na primeira pergunta. 1 = seca; 2 = água. */
  const respostas = new Uint8Array(largura * altura)
  return (coluna, linha) => {
    if (coluna < 0 || linha < 0 || coluna >= largura || linha >= altura) return false
    const chave = linha * largura + coluna
    let resposta = respostas[chave] ?? 0
    if (resposta === 0) {
      resposta = responder(coluna, linha) ? 2 : 1
      respostas[chave] = resposta
    }
    return resposta === 2
  }
}

/** A água do piso; `null` = não há. A MESMA função enquanto as águas, as Regiões e as peças que contam (`PecasDaAgua`) forem as mesmas. */
export function aguaDoPiso(map: MapData, piso: number): AguaDoPiso | null {
  const { props, floor } = map
  const fixa = [piso, map.grid, map.width, map.height, map.regions, map.aguas, map.floorStyle.renderMode, map.floorStyle.sampleStep, ...olhosDosJogadores(map)]
  const pronta = guardadas.find((g) => g.props === props && g.floor === floor && iguais(g.fixa, fixa))
  if (pronta !== undefined) return pronta.agua
  const aguas = aguasQueContam(map, piso)
  const camadas = contextoDeCamadas(map)
  const deAntes = guardadas.filter((g) => iguais(g.fixa, fixa))
  const pecas: PecasDaAgua = {
    pontes: props.filter((p) => ehCaminhoSobreAAgua(p) && camadas.jogadorVeItem('objeto', p)),
    comportas: props.filter((p) => cortaAAgua(p) && comportaFechada(p) && p.hidden !== true),
    chao: deAntes.find((g) => g.floor === floor)?.pecas.chao ?? chaoJuntoDaAgua(map, piso, aguas),
    obras: floor.filter((p) => p.obra !== undefined && camadas.jogadorVeItem('peca', p)),
  }
  const igual = deAntes.find((g) => mesmasPecas(g.pecas, pecas))
  const nova: Guardada = { fixa, props, floor, pecas, agua: igual === undefined ? montar(map, piso, aguas, pecas) : igual.agua }
  guardadas = [nova, ...guardadas.filter((g) => g !== igual)].slice(0, GUARDADAS)
  return nova.agua
}
