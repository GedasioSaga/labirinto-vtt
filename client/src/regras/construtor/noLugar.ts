/**
 * O GESTO NO QUE NASCEU SOZINHO: o pincel que tira marca o lugar, o que devolve desmarca, e a árvore que o mestre pegou vira dele. As marcas
 * são do mapa (`regras/cidade/doLugar/`), a mesa é do Construtor, e daqui os dois saem no mesmo passo: um gesto, um Ctrl+Z. Puro.
 */
import type { MapData } from '../../types/map'
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import type { GrupoDoLugar, TiradoDaCidade } from '../../types/mapa/tiradoDaCidade'
import { LADO_DO_BLOCO, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../cidade/blocoDoQuintal'
import type { Ponto } from '../cidade/contas'
import { grupoDaPeca, PLANTAS_DO_LUGAR, raioDaPeca } from '../cidade/doLugar/grupos'
import { celulasDoGesto, comEmVolta, FICA, marcar, marcarAPeca, SEGUE, TIRADA, type ManchaDoLugar } from '../cidade/doLugar/marcas'
import { quintalQueSeVe } from '../cidade/doLugar/queSeVe'
import type { Cidade } from './cidade'
import { fazer, naoDa, valorDe } from './fazer'
import { fazerGesto, naMancha, type Ficou, type GestoDoConstrutor } from './gestos'
import { copiarTudo, type CopiaComBairro } from './levar'
import { Recusa } from './mesa'
import { fazerNoMoinho } from './moinhoNoConstrutor'
import { ehDoLugar, GRUPO_NO_LUGAR, plantasDoLugar } from './pegarDoLugar'
import type { Escolhido } from './tipos'

/** O gesto aconteceu na mesa, no mapa ou nos dois. `map` = o de onde ele partiu, já com o que é do lugar. */
export interface FeitoNoLugar {
  readonly feito: Ficou
  readonly map: MapData
  /** O que foi para a prancheta. */
  readonly copia?: CopiaComBairro
  /** Deu certo, com uma ressalva que ele precisa saber. */
  readonly aviso?: string
  /** As casas mudaram no mapa, e não na mesa: a cidade se relê de `map`. */
  readonly releia?: true
}

const NADA_A_DEVOLVER = 'Nada foi tirado aqui: não há o que devolver.'
const NADA_EM_VOLTA = 'Esta cidade já está assim.'
const SUMIU = 'Isto não está mais no mapa.'
const FEITO: Ficou = { ok: true, valor: [] }

// ---------------------------------------------------------------- o pincel

/** Que parte da copa o pincel precisa tocar para pegar a planta inteira. */
const DA_COPA = 0.35
const RUMOS = Array.from({ length: 8 }, (_, k): Ponto => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
const NA_TIRA = [-0.5, -0.25, 0, 0.25, 0.5]
/** A árvore pela copa; a tira de roça, que é comprida, em qualquer pedaço dela. */
function tocou(p: PecaDoQuintal, { dentro }: ManchaDoLugar): boolean {
  if (dentro(p.x, p.y)) return true
  if (p.tipo === 'objeto') {
    const r = raioDaPeca(p) * DA_COPA
    return RUMOS.some(([x, y]) => dentro(p.x + x * r, p.y + y * r))
  }
  if (!('frente' in p) || !('fundo' in p)) return false
  const [co, si] = [Math.cos(p.giro), Math.sin(p.giro)]
  return NA_TIRA.some((u) => NA_TIRA.some((v) => dentro(p.x + co * u * p.frente - si * v * p.fundo, p.y + si * u * p.frente + co * v * p.fundo)))
}
/** O meio de cada planta destes grupos que a mancha toca. */
function tocadas(quintal: CidadeDoMapa['quintal'], mancha: ManchaDoLugar, grupos: ReadonlySet<GrupoDoLugar>): readonly Ponto[] {
  const [x0, y0, x1, y1] = mancha.caixa
  return quintal.flatMap((bloco) => {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const [x, y] = [coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO]
    if (x > x1 + LADO_DO_BLOCO || y > y1 + LADO_DO_BLOCO || x + LADO_DO_BLOCO * 2 < x0 || y + LADO_DO_BLOCO * 2 < y0) return []
    return lerBlocoDoQuintal(bloco).flatMap((p): readonly Ponto[] => {
      const grupo = grupoDaPeca(p)
      return grupo !== null && grupos.has(grupo) && tocou(p, mancha) ? [[p.x, p.y]] : []
    })
  })
}

/** Marca o lugar todo da mancha, e não só as plantas de hoje: refazer o bairro não traz outra para ali. */
export function tirarNaMancha(cidade: CidadeDoMapa, mancha: ManchaDoLugar, grupos: readonly GrupoDoLugar[]): { readonly tirado: TiradoDaCidade | undefined; readonly quantas: number } {
  const pegas = tocadas(quintalQueSeVe(cidade), mancha, new Set(grupos))
  return { tirado: marcar(cidade.tirado, celulasDoGesto(mancha, pegas), grupos, TIRADA), quantas: pegas.length }
}
export function devolverNaMancha(cidade: CidadeDoMapa, mancha: ManchaDoLugar, grupos: readonly GrupoDoLugar[]): TiradoDaCidade | undefined {
  const celulas = celulasDoGesto(mancha, tocadas(cidade.quintal, mancha, new Set(grupos)))
  // Com as plantas em volta fora, devolver um pedaço é dizer que ali elas ficam.
  return marcar(cidade.tirado, celulas, grupos, cidade.tirado?.emVolta === undefined ? SEGUE : FICA)
}

// ---------------------------------------------------------------- o que ele pegou

type Troca = ReadonlyMap<number, number>
function comOsNumeros(g: GestoDoConstrutor, troca: Troca): GestoDoConstrutor {
  const novo = (id: number): number => troca.get(id) ?? id
  const nova = (selecao: readonly Escolhido[]): readonly Escolhido[] => selecao.map((s) => (s.tabela === 'plantas' ? { ...s, id: novo(s.id) } : s))
  if (g.tipo === 'mudarPlanta') return { ...g, id: novo(g.id) }
  return g.tipo === 'mover' || g.tipo === 'girar' || g.tipo === 'copiar' || g.tipo === 'apagar' ? { ...g, selecao: nova(g.selecao) } : g
}
const doLugarEm = (g: GestoDoConstrutor): readonly number[] =>
  (g.tipo === 'mudarPlanta' ? [g.id] : g.tipo === 'mover' || g.tipo === 'girar' || g.tipo === 'copiar' || g.tipo === 'apagar' ? g.selecao.flatMap(({ tabela, id }) => (tabela === 'plantas' ? [id] : [])) : []).filter(ehDoLugar)

/** Cada uma entra na mesa como dele, e o lugar de onde saiu fica marcado. Só dentro de um gesto. */
function adotar(c: Cidade, cidade: CidadeDoMapa, ids: readonly number[], naMesa: boolean): { readonly troca: Troca; readonly tirado: TiradoDaCidade | undefined } {
  const lugar = plantasDoLugar(cidade)
  const troca = new Map<number, number>()
  let { tirado } = cidade
  for (const id of new Set(ids)) {
    const planta = lugar.pega(id)
    if (planta === null) throw new Recusa(SUMIU)
    if (naMesa) troca.set(id, c.mesa.poe('plantas', { ...planta, id: 0, mao: true }).id)
    tirado = marcarAPeca(tirado, [planta.x, planta.y], GRUPO_NO_LUGAR[planta.grupo], TIRADA)
  }
  return { troca, tirado }
}

/** O gesto de sempre, com as peças do lugar já na mão dele. A que ele apaga nem entra na mesa: basta a marca. */
function comAsDoLugar(c: Cidade, map: MapData, cidade: CidadeDoMapa, g: GestoDoConstrutor, ids: readonly number[], prancheta: CopiaComBairro | null): FeitoNoLugar {
  let { tirado } = cidade
  let copia: CopiaComBairro | undefined
  const feito = fazer(c, 'Mexer no que nasceu aqui', null, (): readonly Escolhido[] => {
    const adotadas = adotar(c, cidade, ids, g.tipo !== 'apagar')
    tirado = adotadas.tirado
    if (g.tipo === 'apagar') {
      const resto = g.selecao.filter((s) => s.tabela !== 'plantas' || !ehDoLugar(s.id))
      return resto.length === 0 ? [] : valorDe(fazerGesto(c, { ...g, selecao: resto }, prancheta))
    }
    const novo = comOsNumeros(g, adotadas.troca)
    if (novo.tipo === 'copiar') copia = copiarTudo(c, novo.selecao)
    return valorDe(fazerGesto(c, novo, prancheta))
  })
  return copia === undefined ? { feito, map: feito.ok ? comTirado(map, tirado) : map } : { feito, map, copia }
}

// ---------------------------------------------------------------- a porta

function comTirado(map: MapData, tirado: TiradoDaCidade | undefined): MapData {
  if (map.cidade === undefined || map.cidade.tirado === tirado) return map
  const { tirado: _antes, ...cidade } = map.cidade
  return { ...map, cidade: tirado === undefined ? cidade : { ...cidade, tirado } }
}

/** O que sai com o pincel, em que grupos; `null` = este gesto não tira planta do lugar. */
const gruposQueSaem = (g: GestoDoConstrutor): readonly GrupoDoLugar[] | null =>
  (g.tipo === 'arrancar' ? (g.grupos ?? PLANTAS_DO_LUGAR) : g.tipo === 'limparQuarteirao' && g.plantas ? PLANTAS_DO_LUGAR : null)

/** Todo gesto do Construtor passa por aqui. `map` = o mapa de onde ele parte. */
export function fazerNoLugar(c: Cidade, map: MapData, g: GestoDoConstrutor, prancheta: CopiaComBairro | null): FeitoNoLugar {
  const doMoinho = fazerNoMoinho(map, g, prancheta)
  if (doMoinho !== null) return doMoinho
  const noMapa = map.cidade
  const tirado = noMapa?.tirado
  if (g.tipo === 'devolver') {
    let depois = tirado
    const feito = naMancha(c, g.onde, (mancha) => {
      if (noMapa !== undefined) depois = devolverNaMancha(noMapa, mancha, g.grupos ?? PLANTAS_DO_LUGAR)
      return depois === tirado ? naoDa(NADA_A_DEVOLVER) : FEITO
    })
    return { feito, map: comTirado(map, depois) }
  }
  if (g.tipo === 'plantasEmVolta') {
    const depois = comEmVolta(tirado, g.bairro ?? 'cidade', g.tira)
    const valor: readonly Escolhido[] = g.bairro === null ? [] : [{ tabela: 'zonas', id: g.bairro }]
    return noMapa === undefined || depois === tirado ? { feito: naoDa(NADA_EM_VOLTA), map } : { feito: { ok: true, valor }, map: comTirado(map, depois) }
  }
  if (noMapa === undefined) return { feito: fazerGesto(c, g, prancheta), map }
  const ids = doLugarEm(g)
  if (ids.length > 0) return comAsDoLugar(c, map, noMapa, g, ids, prancheta)
  const grupos = gruposQueSaem(g)
  if (grupos === null || !('onde' in g)) return { feito: fazerGesto(c, g, prancheta), map }
  let depois = tirado
  const feito = naMancha(c, g.onde, (mancha) => {
    const daMesa = fazerGesto(c, g, prancheta)
    const doLugar = tirarNaMancha(noMapa, mancha, grupos)
    if (!daMesa.ok && doLugar.quantas === 0) return daMesa
    depois = doLugar.tirado
    return daMesa.ok ? daMesa : FEITO
  })
  return { feito, map: comTirado(map, depois) }
}
