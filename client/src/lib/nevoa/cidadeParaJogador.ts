/**
 * A CIDADE PARA A JOGADORA (P30). Vai a casa inteira quando ela vê um pedaço do contorno, e fica lembrada como a parede: o que o
 * mestre muda longe dela só muda na tela quando ela vê o lugar de novo. Nada diz quantas casas há, de que bairro são nem em que
 * ordem nasceram: o id é o lugar, e a que chega entra no fim da lista. O que mora na zona oculta, na sala secreta fechada ou na
 * camada escondida já saiu do mapa antes da visão (`cidadeEscondida.ts`); aqui só se corta a lembrança. Pura.
 *
 * A MURALHA (P32) vai na mesma lista, peça por peça e só as que ela conhece: a forma, e nada da linha inteira.
 */
import { blocoCom, lerBlocoDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { dentroDoContorno, retangulosSeTocam } from '../../regras/cidade/contas'
import { cantosDoLugar, contornoVisto, lugarDaVista, tintaDaCasa } from '../../regras/cidade/modelos'
import { nomeDaPeca, nomeDoLugar } from '../../regras/cidade/paredes'
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDoQuintal, CasaLeve, CasaVista, CidadeDoMapa, PecaDoMuro } from '../../types/mapa/cidade'
import { amostrasNosAneis, boxOf, type Box, type BoxedRing } from './caixas'
import { blocoSemOEscondido, caixaDoBloco, casaMora, moraPelaMaioria, pontoDaPeca, type Escondido } from './cidadeEscondida'
import type { PlanMemory } from './tiposDaVista'

/** Quanto uma casa entra na outra para dizer que está no lugar dela, em casas da grade: as geminadas só se encostam. */
const ENTRA = 0.4
const encolhido = (casa: CasaVista) => cantosDoLugar(lugarDaVista(casa), -ENTRA / 2)

interface CasaNoMundo {
  readonly grade: number
  readonly contorno: readonly RegionPoint[]
  readonly caixa: Box | null
}

const vistas = new WeakMap<CasaLeve, CasaVista>()
const pecasVistas = new WeakMap<PecaDoMuro, CasaVista>()
const noMundo = new WeakMap<CasaVista, CasaNoMundo>()

/** O que se vê de uma casa, sempre no mesmo objeto enquanto ela não muda. */
function vistaDaCasa(casa: CasaLeve, tinta: number): CasaVista {
  const antes = vistas.get(casa)
  if (antes !== undefined && antes.c[5] === tinta) return antes
  const nova: CasaVista = { id: nomeDoLugar(casa[1], casa[2]), c: [casa[1], casa[2], casa[3], casa[4], casa[5], tinta] }
  vistas.set(casa, nova)
  return nova
}

function vistaDaPeca(peca: PecaDoMuro): CasaVista {
  const antes = pecasVistas.get(peca)
  if (antes !== undefined) return antes
  const [tipo, x, y, giro, comprimento, largura] = peca
  const nova: CasaVista = { id: nomeDaPeca(x, y), c: [x, y, giro, 0, 0, 0], m: [tipo, comprimento, largura] }
  pecasVistas.set(peca, nova)
  return nova
}

function casaNoMundo(casa: CasaVista, grade: number): CasaNoMundo {
  const antes = noMundo.get(casa)
  if (antes !== undefined && antes.grade === grade) return antes
  const contorno = contornoVisto(lugarDaVista(casa), grade)
  const nova = { grade, contorno, caixa: boxOf(contorno) }
  noMundo.set(casa, nova)
  return nova
}

const porLugar = (a: { readonly id: string }, b: { readonly id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

const deCadaCidade = new WeakMap<CidadeDoMapa, { readonly casas: ReadonlyMap<string, CasaVista>; readonly quintal: ReadonlyMap<string, BlocoDoQuintal> }>()

/** A cidade inteira como ela a veria, por lugar. É também a planta que o mestre revela. */
export function cidadeInteira(cidade: CidadeDoMapa): { readonly casas: ReadonlyMap<string, CasaVista>; readonly quintal: ReadonlyMap<string, BlocoDoQuintal> } {
  const antes = deCadaCidade.get(cidade)
  if (antes !== undefined) return antes
  const paletas = new Map(cidade.bairros.map((b) => [b.id, b.paleta]))
  const pecas = (cidade.muralhas ?? []).flatMap((m) => m.pecas.map(vistaDaPeca))
  const casas = [...cidade.casas.map((c) => vistaDaCasa(c, tintaDaCasa(paletas.get(c[7]) ?? 'barro', c[6]))), ...pecas].sort(porLugar)
  const nova = { casas: new Map(casas.map((c) => [c.id, c])), quintal: new Map([...cidade.quintal].sort(porLugar).map((b) => [b.id, b])) }
  deCadaCidade.set(cidade, nova)
  return nova
}

type Plano = ReadonlyMap<string, CasaVista>

/**
 * A lembrança depois que o muro foi refeito sem um portão escondido (`cidadeEscondida.ts`). As peças refeitas são outras, em
 * outros lugares: a que sumiu dá a vez às que estão agora no lugar dela, senão o buraco no muro lembrado mostraria o portão.
 */
export function lembrancaDoMuroRefeito(lembradas: readonly CasaVista[], antes: Plano | undefined, depois: Plano | undefined): CasaVista[] {
  const sumidas: ReturnType<typeof encolhido>[] = []
  const ficam = lembradas.flatMap((c): CasaVista[] => {
    const [inteira, refeita] = [antes?.get(c.id), depois?.get(c.id)]
    if (c.m === undefined || inteira === undefined || inteira === refeita) return [c]
    if (refeita !== undefined) return [refeita]
    sumidas.push(encolhido(c))
    return []
  })
  if (sumidas.length === 0 || depois === undefined) return ficam
  const ids = new Set(ficam.map((c) => c.id))
  const noLugar = [...depois.values()].filter((c) => c.m !== undefined && antes?.get(c.id) !== c && !ids.has(c.id) && sumidas.some((P) => retangulosSeTocam(P, encolhido(c))))
  return [...ficam, ...noLugar]
}

/** O portão que virou secreto longe dela sai também da lembrança: a memória nunca devolve o que o mestre esconde. Nada saiu: a mesma. */
export function lembrancaSemPortoesSecretos(plan: PlanMemory, doMestre: MapData, semEles: MapData): PlanMemory {
  if (doMestre === semEles) return plan
  const ficaram = new Set(semEles.walls.map((w) => w.id))
  const sairam = doMestre.walls.filter((w) => !ficaram.has(w.id) && plan.walls.has(w.id)).map((w) => w.id)
  const [antes, depois] = [doMestre.cidade, semEles.cidade].map((c) => (c === undefined ? undefined : cidadeInteira(c).casas))
  const lembradas = [...(plan.casas?.values() ?? [])]
  const casas = lembrancaDoMuroRefeito(lembradas, antes, depois)
  const mesmas = casas.length === lembradas.length && casas.every((c, i) => c === lembradas[i])
  if (sairam.length === 0 && mesmas) return plan
  return {
    ...plan,
    walls: new Map([...plan.walls].filter(([id]) => !sairam.includes(id))),
    ...(mesmas ? {} : { casas: new Map(casas.map((c) => [c.id, c])) }),
  }
}

export interface OlharNaCidade {
  /** O mapa do recorte, já sem as casas escondidas. */
  readonly map: Pick<MapData, 'grid' | 'cidade'>
  readonly lembranca: PlanMemory | undefined
  readonly rings: readonly BoxedRing[]
  /** O pincel de revelar mostrou algum pedaço: a visão dela não é só a dos anéis. */
  readonly pintado: boolean
  readonly aVista: Escondido
  /** Sem memória da planta (mesa retomada), vale o que ela explorou. */
  readonly explorado: (pontos: readonly RegionPoint[]) => boolean
  /** Onde estão as fichas dela. */
  readonly fichas: readonly RegionPoint[]
  readonly naSecreta: Escondido
  readonly telhadosAVista: boolean
  readonly terrenoAVista: boolean
}

export interface CidadeDela {
  readonly noRecorte: Pick<MapData, 'casasVistas' | 'quintalVisto' | 'gradeDasCasas'>
  readonly plano: Pick<PlanMemory, 'casas' | 'quintal'>
}

const NENHUMA_CIDADE = { casas: new Map<string, CasaVista>(), quintal: new Map<string, BlocoDoQuintal>() }
const opcional = <T>(plano: ReadonlyMap<string, T>): ReadonlyMap<string, T> | undefined => (plano.size === 0 ? undefined : plano)

export function cidadeParaJogador(olhar: OlharNaCidade): CidadeDela {
  const { map, lembranca, telhadosAVista, terrenoAVista } = olhar
  // A camada dos telhados escondida leva a cidade toda, e a lembrança espera por ela.
  if (!telhadosAVista) return { noRecorte: { casasVistas: undefined, quintalVisto: undefined, gradeDasCasas: undefined }, plano: { casas: lembranca?.casas, quintal: lembranca?.quintal } }
  const grade = map.cidade?.grade ?? map.grid
  const agora = map.cidade === undefined ? NENHUMA_CIDADE : cidadeInteira(map.cidade)
  const casas = casasDela(olhar, agora.casas, grade)
  const quintal = quintalDela(olhar, agora.quintal, grade)
  const moraNaSecreta = moraPelaMaioria(olhar.naSecreta)
  const casasVistas = [...casas.values()].filter((c) => !casaMora(lugarDaVista(c), grade, moraNaSecreta))
  const quintalVisto = terrenoAVista ? [...quintal.values()].flatMap((b) => blocoSemOEscondido(b, grade, olhar.naSecreta) ?? []) : []
  const temAlgo = casasVistas.length > 0 || quintalVisto.length > 0
  return {
    noRecorte: {
      casasVistas: casasVistas.length === 0 ? undefined : casasVistas,
      quintalVisto: quintalVisto.length === 0 ? undefined : quintalVisto,
      gradeDasCasas: temAlgo && grade !== map.grid ? grade : undefined,
    },
    plano: { casas: opcional(casas), quintal: opcional(quintal) },
  }
}

const perto = (caixa: Box | null, rings: readonly BoxedRing[]): boolean =>
  caixa !== null && rings.some((r) => caixa.maxX >= r.minX && caixa.minX <= r.maxX && caixa.maxY >= r.minY && caixa.minY <= r.maxY)

function casasDela({ lembranca, rings, pintado, aVista, explorado, fichas }: OlharNaCidade, agora: ReadonlyMap<string, CasaVista>, grade: number): ReadonlyMap<string, CasaVista> {
  const vejo = (casa: CasaVista): boolean => {
    const { contorno, caixa } = casaNoMundo(casa, grade)
    if (pintado) return contorno.some(aVista)
    return perto(caixa, rings) && amostrasNosAneis(contorno, rings).some(aVista)
  }
  const estouDentro = (casa: CasaVista): boolean => {
    const cantos = cantosDoLugar(lugarDaVista(casa))
    return fichas.some((f) => dentroDoContorno(cantos, f.x / grade, f.y / grade))
  }
  if (lembranca === undefined) return new Map([...agora].filter(([, casa]) => vejo(casa) || explorado(casaNoMundo(casa, grade).contorno)))
  const dela = new Map<string, CasaVista>()
  for (const [id, antiga] of lembranca.casas ?? []) {
    const atual = agora.get(id)
    // De dentro, com a porta fechada, ela não vê o contorno: o telhado lembrado taparia os cômodos em que ela está.
    if (atual === undefined && estouDentro(antiga)) continue
    if (atual === antiga || !vejo(antiga)) dela.set(id, antiga)
    // O lugar está à vista e mudou: fica a de agora, ou o lote vazio.
    else if (atual !== undefined) dela.set(id, atual)
  }
  // `agora` já vem na ordem do lugar: as novas de um passo não contam a ordem em que nasceram.
  for (const [id, casa] of agora) if (!dela.has(id) && vejo(casa)) dela.set(id, casa)
  tirarAsDeBaixo(dela, agora, vejo)
  return dela
}

/**
 * A casa que ela vê agora está de pé no lugar de uma que não existe mais (o Sorteio novo): a lembrança daquela sai. A que ela não
 * viu nada muda. Entre duas peças de muralha isto não vale: a torre está sempre em cima do trecho vizinho.
 */
function tirarAsDeBaixo(dela: Map<string, CasaVista>, agora: ReadonlyMap<string, CasaVista>, vejo: (casa: CasaVista) => boolean): void {
  const sumidas = [...dela].filter(([id]) => !agora.has(id))
  if (sumidas.length === 0) return
  const dePe = [...agora].filter(([id, casa]) => dela.get(id) === casa && vejo(casa)).map(([, casa]) => ({ muro: casa.m !== undefined, P: encolhido(casa) }))
  for (const [id, antiga] of sumidas) {
    const cantos = encolhido(antiga)
    if (dePe.some(({ muro, P }) => !(muro && antiga.m !== undefined) && retangulosSeTocam(P, cantos))) dela.delete(id)
  }
}

function quintalDela({ lembranca, rings, pintado, aVista, explorado }: OlharNaCidade, agora: ReadonlyMap<string, BlocoDoQuintal>, grade: number): ReadonlyMap<string, BlocoDoQuintal> {
  const lembrado = lembranca?.quintal
  const dela = new Map<string, BlocoDoQuintal>()
  for (const id of new Set([...(lembrado?.keys() ?? []), ...agora.keys()])) {
    const [antes, atual] = [lembrado?.get(id), agora.get(id)]
    if (lembranca !== undefined && !pintado && !perto(caixaDoBloco(id, grade), rings)) {
      if (antes !== undefined) dela.set(id, antes)
      continue
    }
    const conheco = (p: RegionPoint): boolean => aVista(p) || (lembranca === undefined && explorado([p]))
    const pecas = [
      ...(antes === undefined ? [] : lerBlocoDoQuintal(antes).filter((p) => !aVista(pontoDaPeca(p, grade)))),
      ...(atual === undefined ? [] : lerBlocoDoQuintal(atual).filter((p) => conheco(pontoDaPeca(p, grade)))),
    ]
    if (pecas.length === 0) continue
    const novo = blocoCom(id, pecas)
    dela.set(id, [antes, atual].find((b) => b?.p === novo.p) ?? novo)
  }
  return dela
}
