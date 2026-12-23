import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import { blocoTocado, naFaceDa, ocupado, porExato, type Ret, sobrepoe } from './baseDaSala'
import { type Colocada, desfazer, type PecaPosta } from './colocacao'
import { type GradeDaSala, type Lado, LADOS } from './gradeDaSala'
import { idDaPeca, portasDoQuarto } from './grupoDoQuarto'
import type { VarianteDoInterior } from './modelos'
import { marcar, voltarA } from './pecasDaAdega'
import { colarAoLado, type ComPortas, distanciaEntreRets, encostar, type EncostoDoBanheiro, naFrenteDaPorta, type Posta } from './pecasDoBanheiro'
import { alvoDaQuantidade } from './quantidade'
import { PENDURADAS } from './regua/moveis'
import { deDentro, pegadaLocal, type PontoLocal } from './salao'
import { chegaNoMundo, semChegadaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * O QUE O ESTÁBULO E O QUINTAL TÊM EM COMUM (22/12/2026, item 17): a cena (o tamanho, a porta, a conta de peças), o laço
 * que tenta a arrumação com cada parede no fundo, e as peças que não ficam na parede (o poço, a cerca, o chafariz, a
 * horta de chão). As duas valem na sala em L e na torta: a peça só entra onde há chão e parede de verdade
 * (`temParede`, `porExato`), e a conferência é sempre no MUNDO. Quem chama: `arrumacaoEstabulo.ts` e
 * `arrumacaoQuintal.ts`.
 */

/** A régua em peças por 100 casas, mais um tanto fixo: a sala pequena já nasce com as peças que dizem o que ela é. */
export interface ContaDePecas {
  readonly fixas: number
  readonly porCasa: Readonly<Record<PadraoDaZona, number>>
  /** Quantas peças abaixo e acima do alvo ainda servem. */
  readonly folga: number
}

/** O que não muda entre uma tentativa e outra. */
export interface CenaDoArLivre {
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly quantidade: NonNullable<OpcoesDaArrumacaoNova['quantidade']>
  readonly reservada: Uint8Array
  readonly sorte: () => number
  readonly casas: number
  readonly largura: number
  readonly altura: number
  /** A parede da porta principal, no quadro da grade; ausente = a porta no canto. */
  readonly daPorta: Lado | undefined
  readonly piso: number
  readonly alvo: number
  readonly teto: number
}

/** Uma tentativa: o estado das peças de parede, mais a porta principal e quanto do chão os móveis podem tomar. */
export interface ArLivre extends ComPortas {
  readonly cena: CenaDoArLivre
  /** O meio da porta principal, no quadro local. */
  readonly entrada: PontoLocal
  /** Os móveis (não o que é de chão) tocam no máximo tantas casas da grade. */
  readonly casasMaximas: number
}

/** O bloco leve: o número das outras arrumações. */
const TOCA = 0.4
/** A 1ª tentativa e as trocas de lugar do foco que não fica de pé no mundo. */
const VOLTAS_DO_FOCO = 4

/** A cena da sala; `null` = sem porta, ou zona da Casa inteira. */
export function cenaDoArLivre(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number, conta: ContaDePecas): CenaDoArLivre | null {
  const porta = portaPrincipal(grade)
  if (grade.divisa !== undefined || porta === undefined) return null
  const t = tamanhoDaSala(grade)
  const media = Math.round(conta.fixas + conta.porCasa[o.padrao] * t.casas)
  const teto = Math.min(o.teto, media + conta.folga)
  const piso = Math.min(teto, Math.max(1, media - conta.folga))
  const quantidade = o.quantidade ?? 'media'
  const alvo = alvoDaQuantidade({ piso, alvo: Math.min(teto, media), teto }, quantidade)
  return { grade, variante, epoca: o.epoca, padrao: o.padrao, quantidade, reservada, sorte, casas: t.casas, largura: t.largura, altura: t.altura, daPorta: ladoDaPorta(grade, porta.ancora), piso, alvo, teto }
}

/** A beira que ainda não toca a casa do lado, em casas (1 px). */
const BEIRA = 1 / 64

/** Quantas casas da grade os móveis tocam (a peça de chão não conta): a densidade do P4b, a mesma da planta. */
export function casasTocadas(a: ArLivre): number {
  const casas = new Set<string>()
  for (const c of a.s.e.colocadas) {
    const r = a.pegadas.get(c)
    if (r === undefined || c.chao) continue
    for (let y = Math.floor(r.y1 + BEIRA); y < r.y2 - BEIRA; y += 1) for (let x = Math.floor(r.x1 + BEIRA); x < r.x2 - BEIRA; x += 1) casas.add(`${x},${y}`)
  }
  return casas.size
}

export const quantasDe = (a: ArLivre, tipo: TipoMobilia): number => a.s.e.colocadas.filter((c) => c.tipo === tipo).length

/** As peças postas, com o chão plantado (a horta, os canteiros) valendo uma só. */
export const quantasPostas = (a: ArLivre): number => {
  const moveis = a.s.e.colocadas.filter((c) => !c.chao).length
  return moveis + (moveis < a.s.e.colocadas.length ? 1 : 0)
}

/** Cabe mais esta peça no alvo de peças. */
export const cabeNaConta = (a: ArLivre, tipo: TipoMobilia, ate = a.alvo): boolean => ehMovelDoChao(tipo) || quantasPostas(a) < Math.min(ate, a.teto)

/** Põe a peça e a tira de volta se com ela os móveis passam do chão que podem tocar; `null` = não ficou. */
export function semEncherDemais<T>(a: ArLivre, por: () => T | null): T | null {
  const marca = marcar(a)
  const posta = por()
  if (posta === null || casasTocadas(a) <= a.casasMaximas) return posta
  voltarA(a, marca)
  return null
}

/** A peça colada ao lado de outra, se ainda cabe na conta e no chão. */
export const coladaEm = (a: ArLivre, tipo: TipoMobilia, ref: Posta, folga: number): Posta | null =>
  cabeNaConta(a, tipo) ? semEncherDemais(a, () => colarAoLado(a, tipo, tipo, ref, folga)) : null

const distancia = (p: PontoLocal, q: PontoLocal): number => Math.hypot(p.x - q.x, p.y - q.y)

/** Do lugar na parede até a porta principal, em casas. */
export const ateAEntrada = (a: ArLivre, lado: Lado, ao: number): number => distancia(naFaceDa(a, lado, ao, 0.5), a.entrada)

/** Do lugar na parede até a pegada mais perto de `de` (0 = nenhuma ainda). */
export function atePegada(a: ArLivre, lado: Lado, ao: number, de: readonly Ret[]): number {
  const p = naFaceDa(a, lado, ao, 0.5)
  const ponto: Ret = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }
  return de.length === 0 ? 0 : Math.min(...de.map((r) => distanciaEntreRets(r, ponto)))
}

/** A peça de costas numa parede, se ainda cabe na conta. O `id` é o da variante, quando ela tem o tipo. */
export function naParede(a: ArLivre, tipo: TipoMobilia, o: EncostoDoBanheiro, ate = a.alvo): Posta | null {
  return cabeNaConta(a, tipo, ate) ? semEncherDemais(a, () => encostar(a, idDaPeca(a.cena.variante, tipo), tipo, o)) : null
}

const retDe = (c: PontoLocal, w: number, h: number): Ret => ({ x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 })

/** O retângulo crescido de `folga` para todo lado, sem passar das faces das paredes. */
function crescido(a: ArLivre, r: Ret, folga: number): Ret {
  const L = a.limite
  return { x1: Math.max(L.x1, r.x1 - folga), y1: Math.max(L.y1, r.y1 - folga), x2: Math.min(L.x2, r.x2 + folga), y2: Math.min(L.y2, r.y2 + folga) }
}

export interface PedidoSolto {
  readonly peca: string
  readonly tipo: TipoMobilia
  readonly centro: PontoLocal
  readonly costas: Lado
  /** Quanto fica livre em volta dela (0 = nada); o lado da parede não conta. */
  readonly volta: number
  /** O foco: o lugar que falhou no mundo não volta, e a conferência fica para o fim da tentativa. */
  readonly firme?: boolean
}

/** A peça solta, fora da frente das portas e com a volta livre; `null` = não cabe ali. */
export function soltoEm(a: ArLivre, p: PedidoSolto): { col: Colocada; ret: Ret } | null {
  const { w, h } = pegadaLocal(a.s, p.tipo, p.costas)
  const ret = retDe(p.centro, w, h)
  const lugar = `${p.tipo}@${p.centro.x.toFixed(2)}@${p.centro.y.toFixed(2)}`
  if (p.firme === true && a.fora.has(lugar)) return null
  if (naFrenteDaPorta(a, ret)) return null
  const volta = crescido(a, ret, p.volta)
  if (p.volta > 0 && ocupado(a, volta)) return null
  const col = porExato(a, p.peca, p.tipo, p.centro, p.costas, { chegada: p.volta > 0 ? LADOS : [] })
  if (col === null) return null
  if (p.firme !== true && (casasTocadas(a) > a.casasMaximas || !a.deEmPe())) {
    desfazer(a.s.e, col)
    a.pegadas.delete(col)
    return null
  }
  if (p.firme === true) a.lugaresFirmes.push(lugar)
  if (p.volta > 0) a.livres.push(...faixasEmVolta(volta, ret))
  return { col, ret }
}

/** As 4 faixas entre a volta e a peça (o que fica reservado para se andar). */
function faixasEmVolta(volta: Ret, r: Ret): Ret[] {
  return [
    { ...volta, y2: r.y1 },
    { ...volta, y1: r.y2 },
    { x1: volta.x1, y1: r.y1, x2: r.x1, y2: r.y2 },
    { x1: r.x2, y1: r.y1, x2: volta.x2, y2: r.y2 },
  ].filter((f) => f.x2 - f.x1 > 1e-6 && f.y2 - f.y1 > 1e-6)
}

/**
 * A pegada, com a meia parede em volta, só toca chão livre da sala. O `limite` é a caixa da sala e não vê a quina de
 * dentro do L; o móvel que passa dela cai na conferência do mundo (`tentar`), que a peça de chão não tem, e o bloco leve
 * aceitava o canteiro com até 1,4 casa para fora.
 */
function soNoChaoDaSala(a: ArLivre, r: Ret): boolean {
  const b = blocoTocado(crescido(a, r, a.s.face))
  for (let u = b.u; u < b.u + b.w; u += 1) for (let v = b.v; v < b.v + b.h; v += 1) if (!deDentro(a.s, u, v)) return false
  return true
}

/** A peça de chão (a horta, o canteiro): nunca fora da sala, na frente de uma porta nem por baixo ou por cima de outra. */
export function noChaoEm(a: ArLivre, peca: string, tipo: TipoMobilia, centro: PontoLocal, costas: Lado): { col: Colocada; ret: Ret } | null {
  const { w, h } = pegadaLocal(a.s, tipo, costas)
  const ret = retDe(centro, w, h)
  if (naFrenteDaPorta(a, ret) || ocupado(a, ret) || !soNoChaoDaSala(a, ret)) return null
  for (const [c, r] of a.pegadas) if (c.chao && a.s.e.colocadas.includes(c) && sobrepoe(r, ret)) return null
  const col = porExato(a, peca, tipo, centro, costas, { sob: () => false })
  if (col === null) return null
  // O móvel que vem depois não fica em cima dela: a conta das casas deixa a beira de fora.
  a.livres.push(ret)
  return { col, ret }
}

/** O passo da malha do vazio, em casas: o mesmo da régua (com 0,25, a sala pequena perdia um décimo do vazio na beira). */
const PASSO_DO_VAZIO = 1 / 8
/** O maior vazio que a sala aguenta (parte do chão) sem parecer que falta coisa; a régua cala até a metade. */
const VAZIO_MAXIMO = 0.47
/** Quantas peças o vazio pode pedir além do alvo. */
const PECAS_DO_VAZIO = 3

/** O maior retângulo de chão sem nada em cima, no quadro local (o que pende da parede não veste o chão). */
export function maiorVazio(a: ArLivre): Ret {
  const L = a.limite
  const colunas = Math.floor((L.x2 - L.x1) / PASSO_DO_VAZIO)
  const linhas = Math.floor((L.y2 - L.y1) / PASSO_DO_VAZIO)
  // Um ponto está coberto quando o meio dele cai dentro da pegada.
  const coberto = new Uint8Array(colunas * linhas)
  const deAte = (de: number, ate: number, origem: number, quantos: number): readonly [number, number] =>
    [Math.max(0, Math.floor((de - origem) / PASSO_DO_VAZIO - 0.5) + 1), Math.min(quantos, Math.ceil((ate - origem) / PASSO_DO_VAZIO - 0.5))]
  for (const c of a.s.e.colocadas) {
    const r = PENDURADAS.has(c.tipo) ? undefined : a.pegadas.get(c)
    if (r === undefined) continue
    const [c1, c2] = deAte(r.x1, r.x2, L.x1, colunas)
    const [l1, l2] = deAte(r.y1, r.y2, L.y1, linhas)
    for (let l = l1; l < l2; l += 1) coberto.fill(1, l * colunas + c1, l * colunas + Math.max(c1, c2))
  }
  const altura = new Uint16Array(colunas + 1)
  let maior: Ret = { x1: L.x1, y1: L.y1, x2: L.x1, y2: L.y1 }
  const area = (r: Ret): number => (r.x2 - r.x1) * (r.y2 - r.y1)
  for (let l = 0; l < linhas; l += 1) {
    const y = L.y1 + (l + 0.5) * PASSO_DO_VAZIO
    // O maior retângulo que termina nesta linha: a pilha guarda as colunas de altura crescente.
    const pilha: number[] = []
    for (let c = 0; c <= colunas; c += 1) {
      const x = L.x1 + (c + 0.5) * PASSO_DO_VAZIO
      const vazia = c < colunas && coberto[l * colunas + c] === 0 && deDentro(a.s, Math.floor(x), Math.floor(y))
      const h = vazia ? altura[c] + 1 : 0
      while (pilha.length > 0 && altura[pilha[pilha.length - 1]] >= h) {
        const topo = altura[pilha[pilha.length - 1]]
        pilha.pop()
        const esquerda = pilha.length === 0 ? 0 : pilha[pilha.length - 1] + 1
        const r: Ret = { x1: L.x1 + esquerda * PASSO_DO_VAZIO, y1: L.y1 + (l + 1 - topo) * PASSO_DO_VAZIO, x2: L.x1 + c * PASSO_DO_VAZIO, y2: L.y1 + (l + 1) * PASSO_DO_VAZIO }
        if (area(r) > area(maior)) maior = r
      }
      altura[c] = h
      pilha.push(c)
    }
  }
  return maior
}

/** O chão que se pisa: as casas da sala sem o corpo das paredes. */
const chaoDe = (a: ArLivre): number => ((a.limite.x2 - a.limite.x1) * (a.limite.y2 - a.limite.y1) * a.cena.casas) / (a.cena.largura * a.cena.altura)
const vazioDemais = (a: ArLivre, r: Ret): boolean => (r.x2 - r.x1) * (r.y2 - r.y1) > VAZIO_MAXIMO * chaoDe(a)

/** O vazio grande demais ganha uma peça na parede que o fecha, até 3 além do alvo: a primeira da lista que cabe dentro dele. */
export function quebrarOVazio(a: ArLivre, tipos: readonly TipoMobilia[]): void {
  const ate = Math.min(a.teto, a.alvo + PECAS_DO_VAZIO)
  for (let k = 0; k < PECAS_DO_VAZIO; k += 1) {
    const vazio = maiorVazio(a)
    if (!vazioDemais(a, vazio)) return
    const meio: PontoLocal = { x: (vazio.x1 + vazio.x2) / 2, y: (vazio.y1 + vazio.y2) / 2 }
    const entrou = tipos.some((tipo) => {
      const marca = marcar(a)
      const posta = naParede(a, tipo, { frente: 0.3, nota: (l, ao) => -distancia(naFaceDa(a, l, ao, 0.5), meio) }, ate)
      if (posta !== null && sobrepoe(posta.ret, vazio)) return true
      voltarA(a, marca)
      return false
    })
    if (!entrou) return
  }
}

/** O que uma tentativa devolve: as peças do foco (não saem na conferência) e quanto ela vale. */
export interface Montado {
  readonly foco: readonly Colocada[]
  /** 0 a 1: quanto do que se queria do foco entrou. */
  readonly inteiro: number
}

export type Montar = (a: ArLivre) => Montado | null

/** Quanto se guarda além do arco da porta: a casa depois dele nas duas primeiras (com sortes diferentes) e nada na última. */
const RODADAS: readonly number[] = [1, 1, 0]

/** A tentativa vazia, com o norte local na parede `fundo`. */
function tentativa(cena: CenaDoArLivre, fundo: Lado, alem: number, fora: ReadonlySet<string>, casasMaximas: number): ArLivre {
  const s = salaoDoFundo(cena.grade, fundo, cena.reservada, cena.sorte)
  const portas = portasDoQuarto(s, alem)
  const principal = portaPrincipal(cena.grade)
  const p = portas[Math.max(0, cena.grade.portas.findIndex((x) => x === principal))]
  return {
    s,
    cena,
    epoca: cena.epoca,
    padrao: cena.padrao,
    nomes: { foco: cena.variante.principal, assento: 'banco', poltrona: () => 'banco', tapete: null },
    limite: { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face },
    livres: [],
    pegadas: new Map(),
    grupo: new Set(),
    firmes: new Set(),
    foco: null,
    passagem: 0,
    meio: 0,
    alvo: cena.alvo,
    piso: cena.piso,
    teto: cena.teto,
    lugares: [0, Number.MAX_SAFE_INTEGER],
    vez: 0,
    toca: TOCA,
    portas,
    entrada: { x: (p.de.x + p.ate.x) / 2, y: (p.de.y + p.ate.y) / 2 },
    casasMaximas,
    fora,
    lugaresFirmes: [],
    deEmPe: () => {
      const f = noMundo(s)
      return f.recusadas.length === 0 && semChegadaNoMundo(cena.grade, f.pecas.map(comChegada)) === 0
    },
  }
}

/**
 * Aqui a mesa também precisa de chegada: ninguém senta em volta do caixote do quintal, e a conta de `salaNoMundo.ts`
 * deixa a mesa de fora (nas outras salas quem chega é a cadeira). Só para a conta, ela passa por caixa.
 */
const comChegada = (p: PecaPosta): PecaPosta => (usoDoObjeto(p.tipo)?.papel === 'mesa' ? { ...p, tipo: 'caixa' } : p)

const chave = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`

/** O que fica de pé no mundo; `null` = o foco não fica. */
function noFim(a: ArLivre, foco: readonly Colocada[]): PecaPosta[] | null {
  const firmes = new Set(foco.map(chave))
  const firme = (p: PecaPosta): boolean => firmes.has(chave(p))
  const final = noMundo(a.s)
  if (final.recusadas.some(firme)) return null
  const originais = new Map(final.pecas.map((p) => [comChegada(p), p] as const))
  const deVolta = (p: PecaPosta): PecaPosta => originais.get(p) ?? p
  const pecas = chegaNoMundo(a.cena.grade, [...originais.keys()], (p) => firme(deVolta(p)))?.map(deVolta) ?? null
  return pecas === null || !pecas.some((p) => p.peca === a.cena.variante.principal) ? null : pecas
}

/** A nota do que saiu: o foco inteiro pesa mais que uma peça a mais, e o meio vazio pesa contra. */
const PESO_DO_FOCO = 10
const INTEIRO = 0.999
const PENA_DO_VAZIO = 4
/**
 * De tantas casas para cima, o vazio grande não pede outra tentativa (as peças do teto não fecham o meio de um salão), 3/4
 * do foco e das peças já servem, e a sala tenta no máximo tantas vezes: cada tentativa ali passa de 20 ms, e o clique tem
 * de responder na hora.
 */
const SALA_GRANDE = 100
const SERVE_NA_GRANDE = 0.75
const TENTATIVAS_NA_GRANDE = 4
/** Na sala comum, depois de tantas tentativas fica a melhor. */
const TENTATIVAS = 14

/**
 * Tenta a arrumação com cada fundo da lista, na ordem: o primeiro com o foco inteiro e a conta de peças fecha; senão, o
 * melhor. `null` = o foco não fica de pé com fundo nenhum.
 */
export function nosFundos(cena: CenaDoArLivre, fundos: readonly Lado[], casasMaximas: number, montar: Montar): Arranjo | null {
  let melhor: { readonly nota: number; readonly pecas: readonly PecaPosta[] } | null = null
  const grande = cena.casas >= SALA_GRANDE
  let tentativas = 0
  for (const alem of RODADAS) {
    for (const fundo of fundos) {
      if (melhor !== null && tentativas >= (grande ? TENTATIVAS_NA_GRANDE : TENTATIVAS)) return arranjoDe(cena, melhor.pecas)
      const fora = new Set<string>()
      for (let v = 0; v < VOLTAS_DO_FOCO; v += 1) {
        tentativas += 1
        const a = tentativa(cena, fundo, alem, fora, casasMaximas)
        const feito = montar(a)
        const pecas = feito === null ? null : noFim(a, feito.foco)
        if (feito === null || pecas === null) {
          if (a.lugaresFirmes.length === 0) break
          for (const l of a.lugaresFirmes) fora.add(l)
          continue
        }
        const n = pecas.filter((p) => !ehMovelDeCimaDaMesa(p.tipo)).length
        const vazia = vazioDemais(a, maiorVazio(a))
        const nota = PESO_DO_FOCO * feito.inteiro + Math.min(n, cena.alvo) - (vazia ? PENA_DO_VAZIO : 0)
        if (melhor === null || nota > melhor.nota) melhor = { nota, pecas }
        const serve = grande ? feito.inteiro >= SERVE_NA_GRANDE && n >= SERVE_NA_GRANDE * cena.alvo : feito.inteiro >= INTEIRO && !vazia && n >= Math.min(cena.alvo, cena.piso + 1)
        if (serve) return arranjoDe(cena, pecas)
        break
      }
    }
  }
  return melhor === null ? null : arranjoDe(cena, melhor.pecas)
}

const arranjoDe = (cena: CenaDoArLivre, pecas: readonly PecaPosta[]): Arranjo => ({ pecas: [...pecas], faltou: [], variante: cena.variante.id })

/** Os lados na ordem da nota, com o sorteio da vez. */
export function ladosPelaNota(cena: CenaDoArLivre, nota: (l: Lado) => number): Lado[] {
  return LADOS.map((l) => ({ l, nota: nota(l) + cena.sorte() })).sort((p, q) => q.nota - p.nota).map((x) => x.l)
}

/** A lista embaralhada pela sorte da vez. */
export function embaralhada<T>(lista: readonly T[], sorte: () => number): T[] {
  return lista.map((x) => ({ x, n: sorte() })).sort((p, q) => p.n - q.n).map((y) => y.x)
}
