import { comodosDaCasa } from '../../regras/interior/aplicar'
import type { ListasDeFora } from '../../regras/interior/citados'
import { gradeDaSala, noPoligono, type GradeDaSala } from '../../regras/interior/gradeDaSala'
import { arestasDasPortas } from '../../regras/interior/planta/vaoDaPorta'
import { soCompletaATela } from '../../regras/interior/planta/escolhaDaTela'
import type { EntradaDaPlanta, PlantaGerada } from '../../regras/interior/planta/gerador'
import { opcoesDaPlanta } from '../../regras/interior/planta/limitesDaPlanta'
import { programaDaCasa, type TipoDeCasa, type UsoDoComodo } from '../../regras/interior/planta/programa'
import { ladoDaPorta, portaPrincipal } from '../../regras/interior/zonas'
import { casaSemAPlanta } from '../../stores/mapa/plantaNaCasa'
import type { MapData, Region, Wall } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'

/*
 * A COLA DA PLANTA DA CASA (Cidade viva, parte 5, P7a; plano `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §6): puro e
 * sem React, como `versoesDaSala.ts`. Diz se o botão "Dividir em cômodos" aparece e por que está desligado, e monta o
 * pedido do gerador na casa como a store a refaz.
 *
 * AVISO DO P6: as plantas nascem em `gradeDaSala(casaSemAPlanta(map, sala), sala)` com as opções padrão. A store
 * (`stores/mapa/plantaNaCasa.ts`, `comAPlanta`) refaz exatamente essa grade ao pôr a planta; uma grade diferente
 * desencontra os índices das casas sem aviso. Mudou o começo do `comAPlanta`: mude aqui junto.
 */

/** Por que a ficha mostra o botão desligado (a lista única do plano; o texto está em `rotulosDaPlanta.ts`). */
export type MotivoDoBotao = 'subSalas' | 'naoRetangular' | 'semEntrada' | 'pequena' | 'paredesDeDentro'

export type BotaoDaPlanta =
  /** Não é casa grande (menos de `casasParaAPlanta` casas ou o lado curto abaixo de `menorLadoDaPlanta`): só "Mobiliar". */
  | { readonly mostra: false }
  | {
      readonly mostra: true
      /** A casa já tem planta: o botão diz "Planta da casa" e abre mesmo com motivo (o "Tirar a planta" vale em qualquer dia). */
      readonly temPlanta: boolean
      readonly motivo: MotivoDoBotao | null
    }

/** A escolha da tela que muda o programa da casa. */
export interface EscolhaDaPlanta {
  readonly tipo: TipoDeCasa
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
}

/** A casa como o gerador a recebe: a grade da casa sem a planta e a porta da rua. */
export interface CasaDaPlanta {
  /** A casa sem nenhuma parede nem móvel da planta (`casaSemAPlanta`): é nela que as miniaturas mobiliam. */
  readonly base: MapData
  readonly grade: GradeDaSala
  /** Quantas casas de dentro: o tamanho que o programa recebe. */
  readonly casas: number
  /** `null` = a casa não tem porta da rua. */
  readonly entrada: EntradaDaPlanta | null
  readonly retangular: boolean
  /** A casa grande, a que mostra o botão. */
  readonly grande: boolean
}

/** A parede "de dentro": o meio dela fica a mais disto da borda da casa, em casas. */
const DENTRO_DA_BORDA_EM_CASAS = 0.25

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

const salaDe = (map: Pick<MapData, 'regions'>, salaId: string): Region | undefined => map.regions.find((r) => r.id === salaId && r.room !== undefined)

/** A casa tem planta: a marca na sala ou alguma parede da planta dela. */
export function casaTemPlanta(map: Pick<MapData, 'regions' | 'walls'>, salaId: string): boolean {
  return salaDe(map, salaId)?.planta !== undefined || map.walls.some((w) => w.planta?.casa === salaId)
}

/** A grade da casa sem a planta, a porta da rua e a forma; `null` = a sala sumiu ou não vira grade. */
export function casaDaPlanta(map: MapData, salaId: string, fora?: ListasDeFora): CasaDaPlanta | null {
  if (salaDe(map, salaId) === undefined) return null
  const base = casaSemAPlanta(map, salaId, fora)
  const grade = gradeDaSala(base, salaId)
  if (grade === null) return null
  let c0 = Number.POSITIVE_INFINITY
  let l0 = Number.POSITIVE_INFINITY
  let c1 = -1
  let l1 = -1
  let casas = 0
  for (let i = 0; i < grade.dentro.length; i += 1) {
    if (grade.dentro[i] !== 1) continue
    const c = i % grade.colunas
    const l = Math.floor(i / grade.colunas)
    c0 = Math.min(c0, c)
    c1 = Math.max(c1, c)
    l0 = Math.min(l0, l)
    l1 = Math.max(l1, l)
    casas += 1
  }
  const largura = casas === 0 ? 0 : c1 - c0 + 1
  const altura = casas === 0 ? 0 : l1 - l0 + 1
  const o = opcoesDaPlanta()
  const principal = portaPrincipal(grade)
  const lado = principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
  return {
    base,
    grade,
    casas,
    entrada: principal === undefined || lado === undefined ? null : { casa: principal.ancora, lado, ...arestasDasPortas(grade) },
    retangular: casas > 0 && largura * altura === casas,
    grande: casas >= o.casasParaAPlanta && Math.min(largura, altura) >= o.menorLadoDaPlanta,
  }
}

/** Uma parede que não é do contorno nem da planta, com o meio dentro da casa: o mestre a desenhou. */
function paredeDeDentro(w: Wall, sala: Region, salaId: string, casa: number): boolean {
  if (w.planta?.casa === salaId || pisoDe(w) !== pisoDe(sala)) return false
  const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
  return noPoligono(meio, sala.points, 0) && longeDaBorda(meio, sala.points, casa * DENTRO_DA_BORDA_EM_CASAS)
}

/** O mestre pôs uma parede dele dentro da casa. */
export const temParedeDoMestre = (map: Pick<MapData, 'walls' | 'grid'>, sala: Region): boolean => map.walls.some((w) => paredeDeDentro(w, sala, sala.id, map.grid > 0 ? map.grid : 1))

/** O ponto fica a mais de `folga` de toda aresta do polígono. */
function longeDaBorda(p: { readonly x: number; readonly y: number }, pontos: readonly { readonly x: number; readonly y: number }[], folga: number): boolean {
  for (let i = 0; i < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const comprimento = dx * dx + dy * dy
    const t = comprimento === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / comprimento))
    if (Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)) <= folga) return false
  }
  return true
}

/** O programa da casa na escolha: o mesmo que a tela manda ao gerador. `null` = o tipo não serve à época e riqueza. */
export const programaDaEscolha = (casa: Pick<CasaDaPlanta, 'casas'>, escolha: EscolhaDaPlanta) => programaDaCasa(escolha.tipo, escolha.epoca, escolha.padrao, casa.casas)

/**
 * O BOTÃO DA FICHA (§6, ponto de entrada): sempre à vista na casa grande; desligado com o motivo, na ordem em que a
 * ficha confere (sub-salas, forma, porta da rua, tamanho, paredes do mestre). A casa com planta mostra sempre.
 */
export function botaoDaPlanta(map: MapData, salaId: string, escolha: EscolhaDaPlanta): BotaoDaPlanta {
  const sala = salaDe(map, salaId)
  if (sala === undefined) return { mostra: false }
  const temPlanta = casaTemPlanta(map, salaId)
  const casa = casaDaPlanta(map, salaId)
  if (casa === null || (!casa.grande && !temPlanta)) return { mostra: false }
  return { mostra: true, temPlanta, motivo: motivoDaCasa(map, sala, casa, escolha) }
}

/** Por que esta casa não divide agora; `null` = divide. */
export function motivoDaCasa(map: Pick<MapData, 'regions' | 'walls' | 'grid'>, sala: Region, casa: CasaDaPlanta, escolha: EscolhaDaPlanta): MotivoDoBotao | null {
  if (comodosDaCasa(map, sala.id).length > 1) return 'subSalas'
  if (!casa.retangular) return 'naoRetangular'
  if (casa.entrada === null) return 'semEntrada'
  const programa = programaDaEscolha(casa, escolha)
  // A casa pequena é um cômodo só de propósito.
  if (programa !== null && programa.comodos.length <= 1 && escolha.tipo !== 'umComodo') return 'pequena'
  // Na casa já dividida, a parede que o mestre pôs a mais não some com as opções: a tela diz que ela fica (o conselho, 24/12/2026).
  if (sala.planta === undefined && temParedeDoMestre(map, sala)) return 'paredesDeDentro'
  return null
}

/**
 * O último passo do Ctrl+Z é o que pôs estas paredes: elas estão no mapa e o topo do `past` ainda não as tem. Outra
 * edição por cima, ou o Ctrl+Z que já as levou: falso. O molde é `passoDosMoveisNoTopo` (`apoioDaEscolha.ts`).
 */
export function paredesNoTopo(past: readonly Pick<MapData, 'walls'>[], map: Pick<MapData, 'walls'>, paredes: readonly string[]): boolean {
  if (paredes.length === 0 || past.length === 0) return false
  const ids = new Set(paredes)
  return map.walls.some((w) => ids.has(w.id)) && !past[past.length - 1].walls.some((w) => ids.has(w.id))
}

/** As paredes ainda estão no mapa (o Ctrl+Z do teclado não as levou). */
export function paredesNoMapa(map: Pick<MapData, 'walls'>, paredes: readonly string[]): boolean {
  if (paredes.length === 0) return false
  const ids = new Set(paredes)
  return map.walls.some((w) => ids.has(w.id))
}

let plantasPostas = 0
/** A chave de uma planta posta (`planta:<sala>:<n>`): uma por planta, e cada planta é um passo do Ctrl+Z (P6). */
export function novaChaveDaPlanta(salaId: string): string {
  plantasPostas += 1
  return `planta:${salaId}:${plantasPostas}`
}

/**
 * A assinatura da casa como o gerador a vê (a forma, a porta da rua, onde ela cai entre as casas e o tamanho): a mesma assinatura dá as mesmas
 * plantas. Pôr ou tirar a planta não a muda (a grade é a da casa sem a planta), então a escolha não gera de novo.
 */
export function assinaturaDaCasa(casa: CasaDaPlanta): string {
  const { grade, entrada } = casa
  return `${grade.colunas}x${grade.linhas}:${grade.dentro.join('')}:${entrada === null ? '-' : `${entrada.casa}${entrada.lado}:${(entrada.noVao ?? []).join(',')}`}`
}

/** O que o cartão diz que faltou: um cômodo do tipo, ou o segundo quarto da casa grande (`escolhaDaTela.ts`). */
export type FaltouNaPlanta = UsoDoComodo | 'segundoQuarto'

/** Os cômodos do tipo de casa que não couberam nesta planta: os da base dele que ela não tem nenhum. */
export function naoCoube(planta: PlantaGerada, casa: Pick<CasaDaPlanta, 'casas'>, escolha: EscolhaDaPlanta): FaltouNaPlanta[] {
  const programa = programaDaEscolha(casa, escolha)
  // A sala e a cozinha num cômodo só são o jeito da casa pequena, e não falta.
  if (programa === null || planta.programa.tipo === 'umComodo') return []
  const tem = new Set<UsoDoComodo>(planta.comodos.map((c) => c.comodo.uso))
  const pedidos = [...programa.comodos, ...programa.ficouDeFora].map((c) => c.uso)
  const faltaram: FaltouNaPlanta[] = [...new Set(pedidos)].filter((uso) => !tem.has(uso) && !ehPassagemOuQuintal(uso))
  return soCompletaATela(planta) ? [...faltaram, 'segundoQuarto'] : faltaram
}

/** O que não coube em nenhuma das plantas, para dizer uma vez acima dos cartões, e o que sobra para cada cartão. */
export function separarOQueNaoCoube(naoCouberam: readonly (readonly FaltouNaPlanta[])[]): { readonly emNenhuma: FaltouNaPlanta[]; readonly porPlanta: FaltouNaPlanta[][] } {
  // Com uma planta só, o cartão dela já diz.
  const emNenhuma = naoCouberam.length < 2 ? [] : naoCouberam[0].filter((uso) => naoCouberam.every((usos) => usos.includes(uso)))
  return { emNenhuma, porPlanta: naoCouberam.map((usos) => usos.filter((uso) => !emNenhuma.includes(uso))) }
}

const ehPassagemOuQuintal = (uso: UsoDoComodo): boolean => uso === 'hall' || uso === 'corredor' || uso === 'quintal'
