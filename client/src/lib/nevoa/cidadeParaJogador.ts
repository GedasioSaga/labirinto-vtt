/**
 * A CIDADE PARA A JOGADORA (P30). Vai a casa inteira quando ela vê um pedaço do contorno, e fica lembrada como a parede: o que o
 * mestre muda longe dela só muda na tela quando ela vê o lugar de novo. Nada diz quantas casas há, de que bairro são nem em que
 * ordem nasceram: o id é o lugar, e a que chega entra no fim da lista. O que mora na zona oculta, na sala secreta fechada ou na
 * camada escondida já saiu do mapa antes da visão (`cidadeEscondida.ts`); aqui só se corta a lembrança. Pura.
 *
 * A MURALHA (P32) vai na mesma lista, peça por peça e só as que ela conhece: a forma, e nada da linha inteira. O prédio de um monumento
 * é um só: as partes dele chegam e saem juntas (`predioInteiro.ts`).
 */
import { blocoCom, lerBlocoDoQuintal, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import type { PilhaDeCorpos } from '../../regras/cidade/imperio/corpos'
import { pilhasDaCidade, type PilhaNoMapa } from '../../regras/cidade/imperio/pilhasDaCidade'
import { Blocos, dentroDoContorno, retangulosSeTocam } from '../../regras/cidade/contas'
import { tintaQueSeVe } from '../../regras/cidade/estilo'
import { cantosDoLugar, contornoVisto, lugarDaVista } from '../../regras/cidade/modelos'
import { nomeDaPeca, nomeDoLugar } from '../../regras/cidade/paredes'
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDoQuintal, CasaLeve, CasaVista, CidadeDoMapa, PecaDoMuro } from '../../types/mapa/cidade'
import { amostrasNosAneis, boxOf, type Box, type BoxedRing } from './caixas'
import { lembradaNaGrade, nomeDaObra } from './cidadeNaGrade'
import { blocoSemOEscondido, caixaDoBloco, casaMora, lotesSemPredio, moraPelaMaioria, pontoDaPeca, type Escondido } from './cidadeEscondida'
import { gradeDaCidade, gradeLembrada } from './estiloParaJogador'
import { noCampo } from './noCampo'
import type { OndeConhece } from './ondeConhece'
import { partesDoPredio } from './predioInteiro'
import type { PlanMemory } from './tiposDaVista'

/** Quanto dois pedaços de muro podem ficar longe e ainda ser o mesmo muro, em casas: as pontas deles só se encostam. */
const JUNTO = 0.1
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
const pilhasVistas = new WeakMap<PilhaDeCorpos, CasaVista>()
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
  const [tipo, x, y, giro, comprimento, largura, altura] = peca
  const nova: CasaVista = { id: nomeDaPeca(x, y), c: [x, y, giro, 0, 0, 0], m: altura === undefined ? [tipo, comprimento, largura] : [tipo, comprimento, largura, altura] }
  pecasVistas.set(peca, nova)
  return nova
}

function vistaDaPilha({ pilha, nome }: PilhaNoMapa): CasaVista {
  const antes = pilhasVistas.get(pilha)
  if (antes !== undefined && antes.nome === nome) return antes
  const [[, x, y, giro]] = pilha
  const nova: CasaVista = { id: nomeDaObra(pilha), c: [x, y, giro, 0, 0, 0], o: pilha, ...(nome === undefined ? {} : { nome }) }
  pilhasVistas.set(pilha, nova)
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
  const tinta = tintaQueSeVe(cidade)
  const pecas = (cidade.muralhas ?? []).flatMap((m) => m.pecas.map(vistaDaPeca))
  const obras = pilhasDaCidade(cidade).map(vistaDaPilha)
  const casas = [...cidade.casas.map((c) => vistaDaCasa(c, tinta(c))), ...pecas, ...obras].sort(porLugar)
  const nova = { casas: new Map(casas.map((c) => [c.id, c])), quintal: new Map([...cidade.quintal].sort(porLugar).map((b) => [b.id, b])) }
  deCadaCidade.set(cidade, nova)
  return nova
}

type Plano = ReadonlyMap<string, CasaVista>

/** Lado do bloco do índice, em casas da grade. */
const BLOCO_DO_INDICE = 16
interface IndiceDaCidade {
  readonly grade: number
  readonly casas: Blocos<CasaVista>
  readonly quintal: Blocos<BlocoDoQuintal>
}
const indices = new WeakMap<Plano, IndiceDaCidade>()

/** As casas e os fundos por lugar: o passo de uma ficha só pergunta pelos que estão perto do que ela vê (P35). */
function indiceDaCidade(cidade: ReturnType<typeof cidadeInteira>, grade: number): IndiceDaCidade {
  const antes = indices.get(cidade.casas)
  if (antes !== undefined && antes.grade === grade) return antes
  const novo: IndiceDaCidade = { grade, casas: new Blocos(BLOCO_DO_INDICE * grade), quintal: new Blocos(BLOCO_DO_INDICE * grade) }
  for (const casa of cidade.casas.values()) {
    const { caixa } = casaNoMundo(casa, grade)
    if (caixa !== null) novo.casas.por([caixa.minX, caixa.minY, caixa.maxX, caixa.maxY], casa)
  }
  for (const bloco of cidade.quintal.values()) {
    const caixa = caixaDoBloco(bloco.id, grade)
    if (caixa !== null) novo.quintal.por([caixa.minX, caixa.minY, caixa.maxX, caixa.maxY], bloco)
  }
  indices.set(cidade.casas, novo)
  return novo
}

/** O que está perto de alguma destas caixas, na ordem do lugar: as novas de um passo não contam a ordem em que nasceram. */
const pertoDas = <T extends { readonly id: string }>(indice: Blocos<T>, caixas: readonly Box[]): readonly T[] =>
  [...new Set(caixas.flatMap((c) => indice.perto([c.minX, c.minY, c.maxX, c.maxY])))].sort(porLugar)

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

/**
 * Do muro que ela lembra e que o mestre já mudou, os pedaços de lá (`la`) ligados a um de fora: a muralha que só passa pelo lugar fechado
 * segue inteira também na lembrança. `seSabe`: os que o mapa de agora já responde.
 */
export function muroQuePassa(lembradas: readonly CasaVista[], la: (casa: CasaVista) => boolean, seSabe: (casa: CasaVista) => boolean): ReadonlySet<CasaVista> {
  const faltam = new Set(lembradas.filter((c) => c.m !== undefined && !seSabe(c) && la(c)))
  const ligados = new Set<CasaVista>()
  if (faltam.size === 0) return ligados
  let beira = lembradas.filter((c) => c.m !== undefined && !faltam.has(c))
  while (beira.length > 0 && faltam.size > 0) {
    const cantos = beira.map((c) => cantosDoLugar(lugarDaVista(c), JUNTO))
    beira = [...faltam].filter((c) => cantos.some((P) => retangulosSeTocam(P, cantosDoLugar(lugarDaVista(c)))))
    for (const c of beira) {
      faltam.delete(c)
      ligados.add(c)
    }
  }
  return ligados
}

export interface OlharNaCidade {
  /** O mapa do recorte, já sem as casas escondidas. */
  readonly map: Pick<MapData, 'grid' | 'cidade'>
  readonly lembranca: PlanMemory | undefined
  readonly rings: readonly BoxedRing[]
  /** As zonas, quando o pincel de revelar mostrou algum pedaço: a visão dela não é só a dos anéis. */
  readonly pintadas: readonly Box[]
  readonly aVista: Escondido
  /** Idem, com a sala secreta fechada como chão aberto: a muralha que passa por ela. */
  readonly aVistaComoChao: Escondido
  readonly exploradoComoChao: (pontos: readonly RegionPoint[]) => boolean
  /** Sem memória da planta (mesa retomada), vale o que ela explorou. */
  readonly explorado: (pontos: readonly RegionPoint[]) => boolean
  readonly onde: OndeConhece | undefined
  /** Onde estão as fichas dela. */
  readonly fichas: readonly RegionPoint[]
  /** `null` = nenhuma sala secreta fechada na cena. */
  readonly naSecreta: Escondido | null
  readonly telhadosAVista: boolean
  readonly terrenoAVista: boolean
}

export interface CidadeDela {
  readonly noRecorte: Pick<MapData, 'casasVistas' | 'quintalVisto' | 'gradeDasCasas'>
  readonly plano: Pick<PlanMemory, 'casas' | 'quintal'>
  /** O lado da casa em que o recorte e o plano estão; ausente = ela não conhece nenhuma. */
  readonly grade: number | undefined
  /** Ela vê agora alguma casa, ou um fundo de casa deste tipo. A conta é feita na hora da pergunta. */
  readonly veCasa: () => boolean
  readonly veFundo: (serve: (peca: PecaDoQuintal) => boolean) => boolean
}

const NENHUMA_CIDADE = { casas: new Map<string, CasaVista>(), quintal: new Map<string, BlocoDoQuintal>() }
const NENHUMA_CASA: Plano = new Map()
const opcional = <T>(plano: ReadonlyMap<string, T>): ReadonlyMap<string, T> | undefined => (plano.size === 0 ? undefined : plano)

export function cidadeParaJogador(olhar: OlharNaCidade): CidadeDela {
  const { map, lembranca, telhadosAVista, terrenoAVista } = olhar
  // A camada dos telhados escondida leva a cidade toda, e a lembrança espera por ela.
  if (!telhadosAVista) return { noRecorte: { casasVistas: undefined, quintalVisto: undefined, gradeDasCasas: undefined }, plano: { casas: lembranca?.casas, quintal: lembranca?.quintal }, grade: gradeLembrada(lembranca), veCasa: () => false, veFundo: () => false }
  const deAntes = gradeLembrada(lembranca)
  if (lembranca !== undefined && deAntes !== undefined && map.cidade !== undefined && deAntes !== map.cidade.grade) {
    const comoEra = cidadeParaJogador({ ...olhar, map: { grid: map.grid } })
    const comoE = cidadeParaJogador({ ...olhar, lembranca: { ...lembranca, ...lembradaNaGrade(comoEra.plano, deAntes / map.cidade.grade), estilo: { ...lembranca.estilo, grade: map.cidade.grade } } })
    return comoE.veCasa() || comoE.veFundo(() => true) ? comoE : comoEra
  }
  const grade = gradeDaCidade(map, lembranca)
  const agora = map.cidade === undefined ? NENHUMA_CIDADE : cidadeInteira(map.cidade)
  const indice = indiceDaCidade(agora, grade)
  // Onde ela pode estar vendo alguma coisa agora.
  const aVista: readonly Box[] = [...olhar.rings, ...olhar.pintadas]
  const casasPerto = pertoDas(indice.casas, aVista)
  const quintalPerto = pertoDas(indice.quintal, aVista)
  const casas = casasDela(olhar, agora.casas, casasPerto, grade)
  const quintal = quintalDela(olhar, agora.quintal, quintalPerto, grade)
  const { naSecreta } = olhar
  const semSecreta = (lista: CasaVista[]): CasaVista[] => {
    if (naSecreta === null) return lista
    const la = (c: CasaVista): boolean => casaMora(lugarDaVista(c), grade, moraPelaMaioria(naSecreta))
    // O pedaço de muro que segue no mapa sem o que é da sala é o de uma muralha que só passa por ela.
    const doMuro = (c: CasaVista): boolean => c.m !== undefined && agora.casas.get(c.id) === c
    const muro = muroQuePassa(lista, la, doMuro)
    return lista.filter((c) => doMuro(c) || muro.has(c) || !la(c))
  }
  const casasVistas = semSecreta([...casas.values()])
  const quintalForaDela = (fora: Escondido): BlocoDoQuintal[] => {
    const [fica, lotes] = [noCampo(map.cidade, fora), map.cidade === undefined ? [] : lotesSemPredio(map.cidade)]
    return [...quintal.values()].flatMap((b) => blocoSemOEscondido(b, grade, fora, fica, lotes) ?? [])
  }
  const quintalVisto = !terrenoAVista ? [] : naSecreta === null ? [...quintal.values()] : quintalForaDela(naSecreta)
  const temAlgo = casasVistas.length > 0 || quintalVisto.length > 0
  return {
    noRecorte: {
      casasVistas: casasVistas.length === 0 ? undefined : casasVistas,
      quintalVisto: quintalVisto.length === 0 ? undefined : quintalVisto,
      gradeDasCasas: temAlgo && grade !== map.grid ? grade : undefined,
    },
    plano: { casas: opcional(casas), quintal: opcional(quintal) },
    grade: casas.size > 0 || quintal.size > 0 ? grade : undefined,
    veCasa: () => casasPerto.some(olhoNaCasa(olhar, grade)),
    veFundo: (serve) => terrenoAVista && quintalPerto.some((bloco) => lerBlocoDoQuintal(bloco).some((p) => serve(p) && olhar.aVista(pontoDaPeca(p, grade)))),
  }
}

const perto = (caixa: Box | null, caixas: readonly Box[]): boolean =>
  caixa !== null && caixas.some((r) => caixa.maxX >= r.minX && caixa.minX <= r.maxX && caixa.maxY >= r.minY && caixa.minY <= r.maxY)

function semONome({ nome: _nome, ...resto }: CasaVista): CasaVista {
  return resto
}

/** Um pedaço do contorno da casa está à vista. */
const olhoNaCasa = ({ rings, pintadas, aVista, aVistaComoChao }: OlharNaCidade, grade: number) => (casa: CasaVista): boolean => {
  const { contorno, caixa } = casaNoMundo(casa, grade)
  const vista = casa.m === undefined ? aVista : aVistaComoChao
  if (pintadas.length > 0) return contorno.some(vista)
  return perto(caixa, rings) && amostrasNosAneis(contorno, rings).some(vista)
}

/** Estas e as outras partes do prédio de cada uma, em `todas`. */
function comOPredio(casas: readonly CasaVista[], todas: Plano): readonly CasaVista[] {
  if (!casas.some((c) => c.o !== undefined)) return casas
  const partes = partesDoPredio(todas)
  return [...new Set(casas.flatMap((c) => partes.get(c.id) ?? [c]))]
}

/** `candidatas`: as de agora perto do que ela vê, na ordem do lugar. */
function casasDela(olhar: OlharNaCidade, agora: Plano, candidatas: readonly CasaVista[], grade: number): Plano {
  const { lembranca, explorado, exploradoComoChao, onde, fichas } = olhar
  const vejo = olhoNaCasa(olhar, grade)
  const estouDentro = (casa: CasaVista): boolean => {
    const cantos = cantosDoLugar(lugarDaVista(casa))
    return fichas.some((f) => dentroDoContorno(cantos, f.x / grade, f.y / grade))
  }
  if (lembranca === undefined) {
    const talvez = (casa: CasaVista): boolean => {
      const { contorno, caixa } = casaNoMundo(casa, grade)
      return (caixa === null || onde === undefined || onde(caixa)) && (casa.m === undefined ? explorado : exploradoComoChao)(contorno)
    }
    const conhecidas = new Set(comOPredio([...agora.values()].filter((casa) => vejo(casa) || talvez(casa)), agora))
    return new Map([...agora].filter(([, casa]) => conhecidas.has(casa)))
  }
  const lembradas = lembranca.casas ?? NENHUMA_CASA
  const mudadas = [...lembradas].filter(([id, antiga]) => agora.get(id) !== antiga)
  const novas = comOPredio(candidatas.filter((casa) => !lembradas.has(casa.id) && vejo(casa)), agora)
  // Nada mudou no que ela lembra: a mesma lista, sem copiar milhares de casas a cada passo.
  if (mudadas.length === 0 && novas.length === 0) return lembradas
  const dela = new Map(lembradas)
  // De dentro, com a porta fechada, ela não vê o contorno: o telhado lembrado taparia os cômodos em que ela está.
  const vistas = new Set(comOPredio(mudadas.flatMap(([id, antiga]) => (vejo(antiga) || (!agora.has(id) && estouDentro(antiga)) ? [antiga] : [])), lembradas))
  for (const [id, antiga] of mudadas) {
    const atual = agora.get(id)
    if (!vistas.has(antiga)) {
      // O nome do monumento que o mestre passou a esconder sai também da lembrança; o resto dela fica como ela viu.
      if (antiga.nome !== undefined && atual !== undefined && atual.nome === undefined) dela.set(id, atual.o === antiga.o ? atual : semONome(antiga))
    }
    // O lugar está à vista e mudou: fica a de agora, ou o lote vazio.
    else if (atual !== undefined) dela.set(id, atual)
    else dela.delete(id)
  }
  for (const casa of novas) dela.set(casa.id, casa)
  tirarAsDeBaixo(dela, lembradas, agora, candidatas, vejo)
  return dela
}

/**
 * A casa que ela vê agora está de pé no lugar de uma que não existe mais (o Sorteio novo): a lembrança daquela sai. A que ela não
 * viu nada muda. Entre duas peças de muralha isto não vale: a torre está sempre em cima do trecho vizinho.
 */
function tirarAsDeBaixo(dela: Map<string, CasaVista>, lembradas: Plano, agora: Plano, candidatas: readonly CasaVista[], vejo: (casa: CasaVista) => boolean): void {
  const sumidas = [...dela].filter(([id]) => !agora.has(id))
  if (sumidas.length === 0) return
  const dePe = candidatas.filter((casa) => dela.get(casa.id) === casa && vejo(casa)).map((casa) => ({ muro: casa.m !== undefined, P: encolhido(casa) }))
  const embaixo = sumidas.flatMap(([, antiga]) => {
    const cantos = encolhido(antiga)
    return dePe.some(({ muro, P }) => !(muro && antiga.m !== undefined) && retangulosSeTocam(P, cantos)) ? [antiga] : []
  })
  for (const { id } of comOPredio(embaixo, lembradas)) if (!agora.has(id)) dela.delete(id)
}

function quintalDela({ lembranca, rings, pintadas, aVista, explorado, onde }: OlharNaCidade, agora: ReadonlyMap<string, BlocoDoQuintal>, candidatos: readonly BlocoDoQuintal[], grade: number): ReadonlyMap<string, BlocoDoQuintal> {
  const lembrado = lembranca?.quintal
  const ondeVejo: readonly Box[] = [...rings, ...pintadas]
  const talvezLembre = (bloco: BlocoDoQuintal): boolean => {
    const caixa = caixaDoBloco(bloco.id, grade)
    return caixa === null || onde === undefined || onde(caixa)
  }
  const deAgora = lembranca === undefined ? [...agora.values()].filter(talvezLembre) : candidatos
  const dela = new Map<string, BlocoDoQuintal>()
  for (const id of new Set([...(lembrado?.keys() ?? []), ...deAgora.map((b) => b.id)])) {
    const [antes, atual] = [lembrado?.get(id), agora.get(id)]
    if (lembranca !== undefined && !perto(caixaDoBloco(id, grade), ondeVejo)) {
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
