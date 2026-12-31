/**
 * O QUARTEIRÃO QUE ABRE (P61): dentro da muralha não sobra vão do tamanho de um jardim ou de um teatro. As casas comuns do quarteirão saem, os
 * becos que o bairro fez param na beira do lugar, e rua, praça, muro e casa em que o mestre mexeu ficam. O lugar guarda o que abriu
 * (`LugarNoMapa.abriu`): quando ele sai, as casas e os becos voltam. Puro.
 */
import type { FloorPiece, MapData } from '../../types/map'
import type { BairroDoMapa, CasaLeve, RuaDoBairro } from '../../types/mapa/cidade'
import type { BecoCortado, LugarNoMapa, QuarteiraoAberto } from '../../types/mapa/lugares'
import { gravarQuintal } from '../cidade/blocoDoQuintal'
import { loteDaCasa } from '../cidade/casasSeguidas'
import { comprimento, enxugar, mistura, type Caixa, type Ponto } from '../cidade/contas'
import { BAIRRO, GIRO, MODELO, N, X, Y } from '../cidade/modelos'
import { aparenciaDe, cenaDoMapa, comACidade } from '../cidade/noMapa'
import { aindaEComoNasceu, marcaDaCidade } from '../cidade/pronta/lugar'
import { quintalDaCidade } from '../cidade/quintal'
import { MATERIAL_DO_BECO, assinaturaDaRua, pecaDaRua, ruaDoBairro } from '../cidade/ruas'
import { cabe, guardarCasa, terrenoDoBairro, type CenaDaCidade, type RuaDaCena } from '../cidade/terreno'
import { semOsLugares } from './tirar'

/** O pedaço de beco menor que isto, em casas, não fica: seria um toco de terra. */
const MENOR_PEDACO = 3
/** A ponta do beco é redonda: ele para antes da beira do lugar, em casas. */
export const ATE_O_LUGAR = 0.6
const PASSO_DO_CORTE = 0.25
/** Quanto a curva do pedaço pode fugir da que estava ali, em casas. */
const TOLERANCIA_DO_PEDACO = 0.12

/** O que um lugar tira para caber, em casas da grade da cidade. */
export interface PedidoDeAbrir {
  readonly lugar: string
  readonly caixa: Caixa
  readonly casas: readonly CasaLeve[]
  /** Só becos inteiros, que nenhum outro lugar cortou. */
  readonly becos: readonly RuaDaCena[]
}

type ChaoDaCidade = Partial<Record<'ruasNovas' | 'ruasTrocadas', readonly FloorPiece[]>> & { readonly ruasQueSaem?: readonly string[] }

/** O mapa com a cidade desta cena e os quintais refeitos em volta do que mudou. */
function comACena(map: MapData, cena: CenaDaCidade, { ruasNovas = [], ruasTrocadas = [], ruasQueSaem = [] }: ChaoDaCidade): MapData {
  const { grade, proximo, bairros, casas, muralhas = [] } = cena
  const cidade = { grade, proximo, bairros, casas, quintal: gravarQuintal(quintalDaCidade(cena).pecas), ...(muralhas.length === 0 ? {} : { muralhas }), ...aparenciaDe(cena) }
  return comACidade(map, { cidade, ruasNovas, ruasTrocadas, ruasQueSaem, nasceram: 0, sairam: 0, avisos: [], patios: 0, igual: false })
}

/** A cidade que nasceu do botão continua sendo a do botão: foi a chave dele que abriu espaço, e não a mão do mestre. */
export function comMarca(map: MapData, eraComoNasceu: boolean): MapData {
  const { cidade } = map
  if (!eraComoNasceu || cidade?.pronta === undefined) return map
  const marca = marcaDaCidade(map)
  return marca === cidade.pronta.marca ? map : { ...map, cidade: { ...cidade, pronta: { ...cidade.pronta, marca } } }
}

/** Os pedaços da linha que ficam do lado de fora da caixa, na ordem dela. */
function pedacosDeFora(linha: readonly Ponto[], [x0, y0, x1, y1]: Caixa): Ponto[][] {
  const pedacos: Ponto[][] = [[]]
  linha.forEach((b, i) => {
    const a = linha[Math.max(0, i - 1)]
    const passos = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / PASSO_DO_CORTE))
    for (let k = 1; k <= passos; k += 1) {
      const p: Ponto = [mistura(a[0], b[0], k / passos), mistura(a[1], b[1], k / passos)]
      if (p[0] <= x0 || p[0] >= x1 || p[1] <= y0 || p[1] >= y1) pedacos[pedacos.length - 1].push(p)
      else if (pedacos[pedacos.length - 1].length > 0) pedacos.push([])
    }
  })
  const tamanho = (p: readonly Ponto[]): number => p.reduce((soma, [x, y], i) => (i === 0 ? 0 : soma + comprimento(x - p[i - 1][0], y - p[i - 1][1])), 0)
  return pedacos.filter((p) => tamanho(p) >= MENOR_PEDACO)
}

interface TrocaDeBeco {
  readonly beco: Pick<BecoCortado, 'bairro' | 'chave'>
  readonly saem: readonly string[]
  readonly entram: readonly FloorPiece[]
}

/** As ruas e os bairros da cena com cada beco de `trocas` no lugar do que está ali. */
function comOsBecos(cena: CenaDaCidade, trocas: readonly TrocaDeBeco[]): CenaDaCidade {
  const saem = new Set(trocas.flatMap((t) => t.saem))
  const entram = trocas.flatMap(({ beco: { bairro, chave }, entram: pecas }) => pecas.map((peca) => {
    const dele: RuaDoBairro = [peca.id, chave, assinaturaDaRua(peca)]
    return { bairro, dele, rua: ruaDoBairro(peca, chave, bairro, cena.grade) }
  }))
  return {
    ...cena,
    ruas: [...cena.ruas.filter((r) => !saem.has(r.id)), ...entram.flatMap(({ rua }) => (rua === null ? [] : [rua]))],
    bairros: cena.bairros.map((b): BairroDoMapa => {
      const novas = entram.filter((e) => e.bairro === b.id).map((e) => e.dele)
      return novas.length === 0 && !b.ruasDele.some(([id]) => saem.has(id)) ? b : { ...b, ruasDele: [...b.ruasDele.filter(([id]) => !saem.has(id)), ...novas] }
    }),
  }
}

/** Abre os quarteirões de uma vez, com os lugares já no mapa: o quintal da vizinhança se refaz em volta deles. */
export function abrirQuarteiroes(map: MapData, pedidos: readonly PedidoDeAbrir[], novoId: () => string): MapData {
  if (pedidos.length === 0) return map
  const cena = cenaDoMapa(map)
  const abriram = new Map<string, QuarteiraoAberto>()
  const pecas = new Map(map.floor.map((p) => [p.id, p]))
  const trocas = pedidos.flatMap(({ lugar, caixa: [x0, y0, x1, y1], casas, becos }) => {
    const doLugar = becos.flatMap(({ id, linha, largura, bairro, chave }) => {
      const shape = pecas.get(id)?.shape
      if (bairro === undefined || shape?.kind !== 'corridor') return []
      const entram = pedacosDeFora(linha, [x0 - ATE_O_LUGAR, y0 - ATE_O_LUGAR, x1 + ATE_O_LUGAR, y1 + ATE_O_LUGAR])
        .flatMap((pontos, i) => pecaDaRua(i === 0 ? id : novoId(), enxugar(pontos, TOLERANCIA_DO_PEDACO), largura, MATERIAL_DO_BECO, cena.grade) ?? [])
      const beco: BecoCortado = { id, bairro, chave, largura, p: shape.points.flatMap((p) => [p.x, p.y]), partes: entram.map((p) => p.id) }
      return [{ beco, saem: [id], entram }]
    })
    abriram.set(lugar, { casas, becos: doLugar.map((t) => t.beco) })
    return doLugar
  })
  const saem = new Set(pedidos.flatMap((p) => p.casas.map((c) => c[N])))
  const comBecos = comOsBecos(cena, trocas)
  const aberta: CenaDaCidade = {
    ...comBecos,
    casas: cena.casas.filter((c) => !saem.has(c[N])),
    // O lote apagado não ganha casa quando a rua do lado se refaz.
    bairros: comBecos.bairros.map((b) => {
      const dele = cena.casas.filter((c) => c[BAIRRO] === b.id && saem.has(c[N]))
      return dele.length === 0 ? b : { ...b, vazios: [...b.vazios, ...dele.map(loteDaCasa)] }
    }),
  }
  const chao = trocas.flatMap((t) => t.entram)
  const ficam = new Set(chao.map((p) => p.id))
  const depois = comACena(map, aberta, { ruasTrocadas: chao.filter((p) => pecas.has(p.id)), ruasNovas: chao.filter((p) => !pecas.has(p.id)), ruasQueSaem: trocas.flatMap((t) => t.saem).filter((id) => !ficam.has(id)) })
  const lugares = (depois.lugares ?? []).map((l): LugarNoMapa => {
    const abriu = abriram.get(l.id)
    return abriu === undefined ? l : { ...l, abriu }
  })
  return { ...depois, lugares }
}

/** O beco inteiro de novo, com os mesmos pontos. */
function becoDeAntes({ id, largura, p }: BecoCortado, grade: number): FloorPiece | null {
  const pontos = Array.from({ length: Math.floor(p.length / 2) }, (_, i) => ({ x: p[i * 2], y: p[i * 2 + 1], width: largura * grade }))
  const peca = pecaDaRua(id, pontos.map(({ x, y }): Ponto => [x / grade, y / grade]), largura, MATERIAL_DO_BECO, grade)
  return peca === null ? null : { ...peca, shape: { kind: 'corridor', suave: true, points: pontos } }
}

/** Os lugares já saíram do mapa: as casas e os becos que abriram espaço para eles voltam. O lote em que há outra coisa agora continua vazio. */
function devolverOsQuarteiroes(map: MapData, sairam: readonly LugarNoMapa[]): MapData {
  const abertos = sairam.flatMap((l) => (l.abriu === undefined ? [] : [l.abriu]))
  if (abertos.length === 0 || map.cidade === undefined) return map
  const cena = cenaDoMapa(map)
  const intactas = new Set(cena.ruas.flatMap((r) => (r.beco ? [r.id] : [])))
  const trocas = abertos.flatMap((a) => a.becos).flatMap((beco) => {
    // O mestre mudou ou apagou um pedaço: o beco fica como ele deixou.
    if (!cena.bairros.some((b) => b.id === beco.bairro) || !beco.partes.every((id) => intactas.has(id))) return []
    const inteiro = becoDeAntes(beco, cena.grade)
    return inteiro === null ? [] : [{ beco, saem: beco.partes, entram: [inteiro] }]
  })
  const comBecos = comOsBecos(cena, trocas)
  const deAntes = new Set(cena.casas.map((c) => c[N]))
  const voltam = abertos.flatMap((a) => a.casas).filter((c) => !deAntes.has(c[N]))
  const casas = [...comBecos.casas]
  const bairros = comBecos.bairros.map((b) => {
    const dele = new Map(voltam.filter((c) => c[BAIRRO] === b.id).map((c) => [loteDaCasa(c).join(), c]))
    if (dele.size === 0) return b
    const T = terrenoDoBairro(comBecos, { ...b, vazios: b.vazios.filter((lote) => !dele.has(lote.join())) }, casas)
    return {
      ...b,
      vazios: b.vazios.filter((lote) => {
        const casa = dele.get(lote.join())
        if (casa === undefined || !cabe(T, casa[X], casa[Y], casa[GIRO], casa[MODELO], 0)) return true
        guardarCasa(T, casa)
        casas.push(casa)
        return false
      }),
    }
  })
  const inteiros = trocas.flatMap((t) => t.entram)
  const noChao = new Set(map.floor.map((p) => p.id))
  const voltaram = new Set(inteiros.map((p) => p.id))
  return comACena(map, { ...comBecos, bairros, casas }, { ruasTrocadas: inteiros.filter((p) => noChao.has(p.id)), ruasNovas: inteiros.filter((p) => !noChao.has(p.id)), ruasQueSaem: trocas.flatMap((t) => t.saem).filter((id) => !voltaram.has(id)) })
}

/** O mapa sem estes lugares, com as casas e os becos que eles tinham aberto de volta. */
export function tirados(map: MapData, saem: readonly LugarNoMapa[]): MapData {
  const sem = semOsLugares(map, saem)
  return saem.some((l) => l.abriu !== undefined) ? comMarca(devolverOsQuarteiroes(sem, saem), aindaEComoNasceu(map)) : sem
}
