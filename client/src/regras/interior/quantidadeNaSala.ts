import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { RetanguloGirado } from '../posicaoValida'
import { ehMovelDeApoio } from './acabamento/superficies'
import { EPOCA_PADRAO, PADRAO_PADRAO, sorteioDaSemente, type QuantidadeDoInterior } from './arranjo'
import { sobrepoe } from './baseDaSala'
import { caixaDa, chaoDa, cobertoPor, medir, type Ret } from './chaoDaSala'
import { semChegada } from './chegadaNaMalha'
import { contextoDaGrade, type PecaPosta } from './colocacao'
import type { GradeDaSala } from './gradeDaSala'
import { type CenaDoMeio, grupoNaCena, type GrupoDoMeio } from './gruposDoMeio'
import { chaoAgora, dePe, espalhados, lugaresNaParede, lugaresSoltos } from './lugarDoGrupo'
import { RECEITAS_DA_MUITA } from './receitasDaMuita'
import { ehAssento, ehTampo } from './regua/comodos'
import { PENDURADAS, PEQUENAS } from './regua/moveis'
import type { ModeloDaRegua } from './regua/tabela'

/*
 * A QUANTIDADE NA SALA PRONTA (24/12/2026, item 17): Pouca, Média e Muita são a MESMA sala, com menos e com mais coisa.
 * A Média é a do arranjo, sem mudar nada. A Pouca é ela sem as peças que se repetem, os enfeites e as mesas a mais (cada
 * mesa sai com os assentos dela), e o meio nunca fica nu; a Muita é ela com o que a lista do cômodo manda
 * (`receitasDaMuita.ts`), nas paredes e no meio que sobraram. Nada entra nem sai se a régua do Mobiliar (`regua/faltas.ts`) passa a achar mais faltas do que
 * na Média, e o que entra não tira a chegada a pé de ninguém. Puro. Quem chama: `aplicar.ts` (`mobiliarSala`).
 */

export interface PedidoDaQuantidade {
  readonly modeloId: ModeloDaRegua
  readonly variante?: string
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly quantidade?: QuantidadeDoInterior
  readonly enfeites?: boolean
  readonly teto?: number
  readonly semente: number
  readonly fixos: readonly RetanguloGirado[]
  /** A peça principal da variante: a que diz para que serve a sala. */
  readonly principal: string
  /** As peças do modelo que não saem: a principal e as obrigatórias da variante (a primeira de cada). */
  readonly ficam: ReadonlySet<string>
  /** Quantas faltas a régua acha na sala com estas peças. */
  readonly faltas: (pecas: readonly PecaPosta[]) => number
}

/** A parte das peças da Média com que a Pouca fica, e a que a Muita busca. */
const PARTE_DA_POUCA = 0.72
const PARTE_DA_MUITA = 1.3
/** A diferença mínima, em peças, para a escolha se ver na sala pequena. */
const DIFERENCA = 1
/** Até aqui da mesa o assento é dela, em casas. */
const DA_MESA = 0.6
/** Os módulos da gôndola, e até onde dois deles contam como colados, em casas. */
const GONDOLA: ReadonlySet<TipoMobilia> = new Set(['gondola', 'gondolaB', 'pontaDeGondola'])
const COLADA = 0.1
/** O aparelho que é de um leito, e até onde ele é deste, em casas: sai com ele, e não fica de pé no meio da sala. */
const DO_LEITO: ReadonlySet<TipoMobilia> = new Set(['suporteDeSoro', 'monitorCardiaco'])
const LEITOS: ReadonlySet<TipoMobilia> = new Set(['leitoHospitalar', 'mesaDeCirurgia'])
const AO_PE_DO_LEITO = 0.6
/** Com quantos assentos a mesa fica, no mínimo, na Pouca. */
const ASSENTOS_DA_MESA = 2
/** Solta = a mais do que isto de qualquer parede, em casas. */
const SOLTA = 0.6
/** Quanto o par pode fugir do espelho, em casas. */
const TORTO = 0.3
/** Abaixo disto a mesa que sai levaria a sala junto: a Pouca não passa daqui. */
const FUNDO_DA_POUCA = 0.55
/** O igual a até isto fica com a nota de quem está no monte. */
const JUNTO = 0.3
const PESO_DO_MONTE = 0.3
/** Da sala deste tamanho para cima a régua confere de 3 em 3 peças: cada conta leva alguns milésimos. */
const SALA_GRANDE = 60
const LOTE = 3
/** Quantas vezes a Pouca pergunta à régua, no máximo. */
const CONTAS = 24
const CONTAS_NA_GRANDE = 7
/** O corredor em volta do grupo solto. */
const PASSAGEM = 0.75
/** A cada tantos móveis, uma coisa leve (de pendurar ou enfeite): a Muita enche o chão, e não só a parede. */
const MOVEIS_POR_LEVE = 2
const SEMENTE = 0x51d3

export function comAQuantidade(g: GradeDaSala, pecas: readonly PecaPosta[], o: PedidoDaQuantidade): PecaPosta[] {
  if (pecas.length === 0) return []
  if (o.quantidade === 'pouca') return comMenos(g, pecas, o)
  if (o.quantidade === 'cheia') return comMais(g, pecas, o)
  return [...pecas]
}

const casasDa = (g: GradeDaSala): number => g.dentro.reduce((n, d) => n + d, 0)
const embaralhada = <T>(lista: readonly T[], sorte: () => number): T[] => lista.map((v) => ({ v, n: sorte() })).sort((a, b) => a.n - b.n).map((q) => q.v)

const entre = (a: Ret, b: Ret): number => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))
const dentro = (r: Ret, x: number, y: number): boolean => x > r.x1 && x < r.x2 && y > r.y1 && y < r.y2

/** O que sai junto: um móvel e o que é dele (os assentos, o tapete e as coisas da mesa). `vez` conta as iguais antes dela. */
interface Conjunto { readonly pecas: readonly PecaPosta[]; readonly vez: number }

function conjuntosDa(g: GradeDaSala, pecas: readonly PecaPosta[], sorte: () => number): Conjunto[] {
  const caixas = new Map(pecas.map((p) => [p, caixaDa(g, p)]))
  const caixa = (p: PecaPosta): Ret => caixas.get(p) ?? caixaDa(g, p)
  const donos = pecas.filter((p) => ehTampo(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo))
  /** A gôndola inteira (os módulos em linha e as pontas) sai junta: sem uma ponta ela lê como cortada. */
  const daGondola = pecas.filter((p) => GONDOLA.has(p.tipo))
  const cabecaDaGondola = (p: PecaPosta): PecaPosta | undefined => {
    const linha = [p]
    for (const q of linha) linha.push(...daGondola.filter((d) => !linha.includes(d) && entre(caixa(q), caixa(d)) <= COLADA))
    const cabeca = daGondola.find((d) => linha.includes(d))
    return cabeca === p ? undefined : cabeca
  }
  const leitos = pecas.filter((p) => LEITOS.has(p.tipo))
  const maisPerto = (r: Ret, deles: readonly PecaPosta[], ate: number): PecaPosta | undefined => {
    const perto = deles.map((q) => ({ q, d: entre(r, caixa(q)) })).sort((a, b) => a.d - b.d)[0]
    return perto !== undefined && perto.d <= ate ? perto.q : undefined
  }
  const donoDe = (p: PecaPosta): PecaPosta | undefined => {
    if (GONDOLA.has(p.tipo)) return cabecaDaGondola(p)
    const r = caixa(p)
    if (DO_LEITO.has(p.tipo)) return maisPerto(r, leitos, AO_PE_DO_LEITO)
    const [x, y] = [(r.x1 + r.x2) / 2, (r.y1 + r.y2) / 2]
    if (ehMovelDeCimaDaMesa(p.tipo) || p.emCima === true) return pecas.find((q) => q !== p && !ehMovelDeCimaDaMesa(q.tipo) && !ehMovelDoChao(q.tipo) && dentro(caixa(q), x, y))
    if (ehMovelDoChao(p.tipo)) return donos.find((q) => dentro(r, (caixa(q).x1 + caixa(q).x2) / 2, (caixa(q).y1 + caixa(q).y2) / 2))
    return ehAssento(p.tipo) ? maisPerto(r, donos, DA_MESA) : undefined
  }
  const deQuem = new Map(pecas.map((p) => [p, donoDe(p)]))
  const vezes = new Map<string, number>()
  const inteiros = pecas.filter((p) => deQuem.get(p) === undefined).map((p): Conjunto => {
    const vez = vezes.get(p.tipo) ?? 0
    vezes.set(p.tipo, vez + 1)
    return { pecas: [p, ...pecas.filter((q) => deQuem.get(q) === p)], vez }
  })
  // O assento que passa dos que a mesa precisa também pode sair sozinho; o único do tipo dele (a cadeira do dono) fica.
  const aMais = inteiros.flatMap((c) => {
    const assentos = embaralhada(c.pecas.slice(1).filter((p) => ehAssento(p.tipo)), sorte)
    const primeiros = assentos.filter((p, n) => assentos.findIndex((q) => q.tipo === p.tipo) === n)
    return [...primeiros, ...assentos.filter((p) => !primeiros.includes(p))].slice(Math.max(ASSENTOS_DA_MESA, primeiros.length)).map((p): Conjunto => ({ pecas: [p], vez: 0 }))
  })
  return [...inteiros, ...aMais]
}

/** No templo o que se espelha no altar (as colunas, os bancos, os braseiros) sai aos pares: a metade de um par lê como erro. */
function aosPares(g: GradeDaSala, conjuntos: readonly Conjunto[], altar: PecaPosta | undefined): Conjunto[] {
  if (altar === undefined) return [...conjuntos]
  const centro = (p: PecaPosta): readonly [number, number] => {
    const r = caixaDa(g, p)
    return [(r.x1 + r.x2) / 2, (r.y1 + r.y2) / 2]
  }
  const [ax, ay] = centro(altar)
  const espelha = (a: PecaPosta, b: PecaPosta): boolean => {
    const [[x, y], [u, v]] = [centro(a), centro(b)]
    return a.tipo === b.tipo && ((Math.abs(y - v) < TORTO && Math.abs((x + u) / 2 - ax) < TORTO) || (Math.abs(x - u) < TORTO && Math.abs((y + v) / 2 - ay) < TORTO))
  }
  const out: Conjunto[] = []
  const postas = new Set<Conjunto>()
  for (const c of conjuntos) {
    if (postas.has(c)) continue
    const par = conjuntos.find((d) => d !== c && !postas.has(d) && espelha(c.pecas[0], d.pecas[0]))
    postas.add(c)
    if (par !== undefined) postas.add(par)
    out.push(par === undefined ? c : { pecas: [...c.pecas, ...par.pecas], vez: Math.min(c.vez, par.vez) })
  }
  return out
}

/** A ordem de sair: as repetidas, da última para a primeira; os enfeites; as pequenas; as mesas a mais; o assento que sobra; o resto. */
function ordemDeSair(c: Conjunto, mesas: number): number {
  const p = c.pecas[0]
  if (c.vez > 0) return 1 / (1 + c.vez)
  if (PENDURADAS.has(p.tipo) || ehMovelDoChao(p.tipo) || p.tipo === 'vaso') return 1
  if (PEQUENAS.has(p.tipo)) return 2
  if (ehAssento(p.tipo)) return 2.7
  return ehTampo(p.tipo) && mesas > 1 ? 2.5 : 3
}

/** A peça firme solta no meio da sala, a mais perto do centro: na Pouca o meio fica com ela, e não nu. */
function aDoMeio(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta | undefined {
  const dentroDaSala = (x: number, y: number): boolean => g.dentro[Math.floor(y) * g.colunas + Math.floor(x)] === 1 && x >= 0 && x < g.colunas
  const soltas = pecas.filter((p) => !PENDURADAS.has(p.tipo) && !PEQUENAS.has(p.tipo) && !ehMovelDoChao(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo) && !ehAssento(p.tipo)).flatMap((p) => {
    const r = caixaDa(g, p)
    const cantos = [r.x1 - SOLTA, r.x2 + SOLTA].flatMap((x) => [r.y1 - SOLTA, r.y2 + SOLTA].map((y) => dentroDaSala(x, y)))
    return cantos.every(Boolean) ? [{ p, longe: Math.hypot((r.x1 + r.x2 - g.colunas) / 2, (r.y1 + r.y2 - g.linhas) / 2) }] : []
  })
  return soltas.sort((a, b) => a.longe - b.longe)[0]?.p
}

function comMenos(g: GradeDaSala, pecas: readonly PecaPosta[], o: PedidoDaQuantidade): PecaPosta[] {
  const alvo = Math.min(pecas.length - DIFERENCA, Math.floor(pecas.length * PARTE_DA_POUCA))
  const fundo = Math.floor(pecas.length * FUNDO_DA_POUCA)
  if (alvo < 1) return [...pecas]
  const sorte = sorteioDaSemente(o.semente * 7919 + SEMENTE)
  const presas = new Set([...o.ficam].flatMap((id) => pecas.find((p) => p.peca === id) ?? []))
  for (const p of [pecas.find((q) => ehMovelDeApoio(q.tipo)), aDoMeio(g, pecas)]) if (p !== undefined) presas.add(p)
  const soltos = conjuntosDa(g, pecas, sorte)
  const conjuntos = embaralhada((o.modeloId === 'templo' ? aosPares(g, soltos, pecas.find((p) => p.peca === o.principal)) : soltos).filter((c) => !c.pecas.some((p) => presas.has(p))), sorte)
  const mesas = pecas.filter((p) => ehTampo(p.tipo)).length
  const fila = conjuntos.sort((a, b) => ordemDeSair(a, mesas) - ordemDeSair(b, mesas))
  let atuais = [...pecas]
  let faltas = o.faltas(atuais)
  let contas = casasDa(g) > SALA_GRANDE ? CONTAS_NA_GRANDE : CONTAS
  /** Tira os conjuntos de uma vez; se a sala ficaria pior, tenta cada metade: quem faz falta fica, e o resto sai. */
  const tira = (lote: readonly Conjunto[]): void => {
    if (lote.length === 0 || contas <= 0) return
    const saem = new Set(lote.flatMap((c) => c.pecas))
    const sobra = atuais.filter((p) => !saem.has(p))
    const f = o.faltas(sobra)
    contas -= 1
    if (f <= faltas) {
      atuais = sobra
      faltas = f
    } else if (lote.length > 1) {
      const meio = Math.ceil(lote.length / 2)
      tira(lote.slice(0, meio))
      tira(lote.slice(meio))
    }
  }
  // Os primeiros da fila que cabem no que falta tirar; o que não pôde sair dá a vez aos seguintes.
  for (let resto = fila; resto.length > 0 && atuais.length > alvo && contas > 0; ) {
    const lote: Conjunto[] = []
    const ficam = new Set(atuais)
    for (const c of resto) {
      if (ficam.size <= alvo) break
      const saem = c.pecas.filter((p) => ficam.has(p))
      if (ficam.size - saem.length < fundo) continue
      lote.push(c)
      for (const p of saem) ficam.delete(p)
    }
    if (lote.length === 0) break
    tira(lote)
    resto = resto.filter((c) => !lote.includes(c))
  }
  return atuais
}

function comMais(g: GradeDaSala, pecas: readonly PecaPosta[], o: PedidoDaQuantidade): PecaPosta[] {
  const cx = contextoDaGrade(g)
  const receitas = RECEITAS_DA_MUITA[o.modeloId]
  if (cx === null) return [...pecas]
  const alvo = Math.min(o.teto ?? Number.POSITIVE_INFINITY, Math.max(pecas.length + DIFERENCA, Math.ceil(pecas.length * PARTE_DA_MUITA)))
  const sorte = sorteioDaSemente(o.semente * 7919 + SEMENTE)
  const k = chaoDa(g)
  let atuais = [...pecas]
  const cena: CenaDoMeio = {
    epoca: o.epoca ?? EPOCA_PADRAO, padrao: o.padrao ?? PADRAO_PADRAO, variante: o.variante ?? 'base', enfeites: o.enfeites !== false, sorte,
    quantas: (tipo) => atuais.filter((p) => p.tipo === tipo).length,
  }
  const antes = semChegada(g, k, pecas, o.fixos)
  /** O que pende da parede e o canteiro não vão por cima de nada, nem nada entra embaixo deles: a conferência do mundo só vê o que barra. */
  const sobreAlguem = (p: PecaPosta): boolean => atuais.some((q) => {
    const conta = ehMovelDoChao(p.tipo) || ((PENDURADAS.has(p.tipo) || PENDURADAS.has(q.tipo)) && !ehMovelDoChao(q.tipo))
    return conta && q.emCima !== true && sobrepoe(caixaDa(g, p), caixaDa(g, q))
  })
  /** O melhor lugar do grupo que fica de pé e deixa todo mundo passar; o igual vai para junto do igual. */
  const poe = (grupo: GrupoDoMeio): PecaPosta[] | null => {
    const em = cobertoPor(g, k, atuais, o.fixos)
    const chao = chaoAgora(k, em, medir(k, em))
    const iguais = grupo.pecas.length > 1 ? [] : atuais.filter((p) => p.tipo === grupo.pecas[0].tipo && PEQUENAS.has(p.tipo)).map((p) => caixaDa(g, p))
    const noMonte = (x: number, y: number, v: Ret): boolean => iguais.some((r) => entre(r, { x1: v.x1 + x, x2: v.x2 + x, y1: v.y1 + y, y2: v.y2 + y }) <= JUNTO)
    const lugares = (grupo.naParede === true ? lugaresNaParede(g, chao, grupo, sorte) : lugaresSoltos(chao, grupo, PASSAGEM, sorte)).map((l) => (noMonte(l.x, l.y, l.v.caixa) ? { ...l, nota: l.nota - PESO_DO_MONTE } : l))
    for (const l of espalhados(lugares)) {
      const novas = dePe(g, cx, atuais, o.fixos, l, sorte)
      if (novas === null || novas.some((p) => sobreAlguem(p))) continue
      const todas = [...atuais, ...novas]
      if (semChegada(g, k, todas, o.fixos) <= antes) return todas
    }
    return null
  }
  // Dois móveis, uma coisa leve, dois móveis: o chão enche junto com a parede.
  const daCena = receitas.flatMap((r) => Array.from({ length: r.vezes }, (_, vez) => ({ r, vez }))).filter(({ r }) => grupoNaCena(r, cena) !== null)
  const leve = ({ r }: (typeof daCena)[number]): boolean => grupoNaCena(r, cena)?.pecas.every((p) => PENDURADAS.has(p.tipo) || p.tipo === 'vaso') === true
  const [leves, moveis] = [embaralhada(daCena.filter(leve), sorte), embaralhada(daCena.filter((q) => !leve(q)), sorte)]
  const fila = [...moveis.flatMap((m, n) => (n % MOVEIS_POR_LEVE === MOVEIS_POR_LEVE - 1 ? [m, ...leves.splice(0, 1)] : [m])), ...leves]

  const lote = casasDa(g) > SALA_GRANDE ? LOTE : 1
  let boas = atuais
  let faltas = o.faltas(atuais)
  let postas = 0
  const confere = (): void => {
    const f = o.faltas(atuais)
    if (f > faltas) atuais = boas
    else [boas, faltas] = [atuais, f]
    postas = 0
  }
  for (const { r } of fila) {
    if (atuais.length >= alvo) {
      if (postas > 0) confere()
      if (atuais.length >= alvo) break
    }
    const grupo = grupoNaCena(r, cena)
    if (grupo === null || atuais.length + grupo.pecas.length > (o.teto ?? Number.POSITIVE_INFINITY)) continue
    const todas = poe(grupo)
    if (todas === null) continue
    atuais = todas
    postas += 1
    if (postas >= lote) confere()
  }
  if (postas > 0) confere()
  return atuais
}
