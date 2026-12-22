import type { TipoMobilia } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { MapaDaGrade } from '../gradeDaSala'
import { ehAssento, ehTampo, ESSENCIAIS, foraDoLugarDela } from './comodos'
import { andarDaPorta, maiorRetanguloVazio } from './espaco'
import {
  ateAPeca, ateAParede, daPeca, entrePecas, medirSala, PASSO, pontoEm, sobrepoe, type PecaMedida, type Ponto, type PortaMedida, type SalaMedida,
} from './medida'
import { ALVOS_DO_OLHAR, ESTOFADOS, FAMILIA_DO_MOVEL, FRENTE_DO_MOVEL, MESAS_DE_ESCREVER, PEQUENAS, UMA_POR_SALA } from './moveis'
import { ORDEM_DAS_REGRAS, REGRAS_DA_REGUA, valorDaRegra, type IdDaRegra, type ModeloDaRegua, type RegraDaRegua, type TabelaDaRegua } from './tabela'

/*
 * AS FALTAS DE UMA SALA MOBILIADA (22/12/2026): a régua do Mobiliar. Recebe a sala como `mobiliarSala` a devolve (o mapa e
 * o id da sala) e o modelo que o mestre escolheu, e devolve a lista do que não faz sentido: a regra, a peça e o número
 * medido. Lista vazia = a sala faz sentido para a régua. Ela só mede: não muda arrumação nenhuma. Quem chama hoje: a medida
 * de antes e depois (fora do repositório) e o teste.
 */

export interface Falta {
  readonly regra: IdDaRegra
  /** O id e o tipo da peça; `null` quando a falta é da sala inteira. */
  readonly peca: string | null
  readonly tipo: TipoMobilia | null
  /** O que se mediu e o valor da regra, na unidade dela (`REGRAS_DA_REGUA`). */
  readonly numero: number
  readonly limite: number
  /** O que falta ou onde, quando a peça não diz: o nome do grupo essencial, o id da porta. */
  readonly detalhe?: string
}

export interface SalaParaConferir {
  readonly mapa: MapaDaGrade
  readonly salaId: string
  readonly modelo: ModeloDaRegua
  readonly epoca: Epoca
}

/** O que se troca numa medida: ligar, desligar ou mudar o valor de uma regra. */
export type AjusteDaRegua = Readonly<Partial<Record<IdDaRegra, Partial<Pick<RegraDaRegua, 'ligada' | 'valor' | 'aPartirDe' | 'porModelo'>>>>>

export function comAjuste(ajuste: AjusteDaRegua, tabela: TabelaDaRegua = REGRAS_DA_REGUA): TabelaDaRegua {
  const nova: Record<IdDaRegra, RegraDaRegua> = { ...tabela }
  for (const id of ORDEM_DAS_REGRAS) nova[id] = { ...tabela[id], ...ajuste[id] }
  return nova
}

interface Cena {
  readonly s: SalaMedida
  readonly modelo: ModeloDaRegua
  readonly epoca: Epoca
  readonly firmes: readonly PecaMedida[]
  readonly assentos: readonly PecaMedida[]
  readonly tampos: readonly PecaMedida[]
}

/** O valor da regra neste modelo e o piso abaixo do qual ela se cala. */
type Regra = (c: Cena, valor: number, aPartirDe: number) => readonly Achado[]
type Achado = Pick<Falta, 'numero' | 'detalhe'> & { readonly de: PecaMedida | null }

/** Até aqui a peça está encostada na parede (o corpo da parede mais a folga do desenho). */
const ENCOSTADA = 0.35

const area = (p: PecaMedida): number => p.w * p.h
const perto = (p: PecaMedida, outras: readonly PecaMedida[]): number => Math.min(Number.POSITIVE_INFINITY, ...outras.filter((o) => o !== p).map((o) => entrePecas(p, o)))
const costas = (p: PecaMedida): Ponto => daPeca(p, 0, -p.h / 2)

/** Os rumos em que o assento serve: a frente e, no que não tem encosto, os outros lados. */
function rumos(p: PecaMedida): Ponto[] {
  const uso = usoDoObjeto(p.tipo)
  const lados = uso?.papel === 'assento' ? uso.frente : ['sul']
  const out: Ponto[] = []
  if (lados.includes('sul')) out.push(p.frente)
  if (lados.includes('norte')) out.push({ x: -p.frente.x, y: -p.frente.y })
  if (lados.includes('leste')) out.push(p.eixo)
  if (lados.includes('oeste')) out.push({ x: -p.eixo.x, y: -p.eixo.y })
  return out
}

/** A faixa que o assento vê: da beira dele até `fundo` casas, com meia casa a mais de cada lado. */
function vistaDoAssento(p: PecaMedida, rumo: Ponto, fundo: number): Ponto[] {
  const lado = { x: -rumo.y, y: rumo.x }
  const aoLongo = Math.abs(rumo.x * p.frente.x + rumo.y * p.frente.y) > 0.5
  const [meia, beira] = aoLongo ? [p.w / 2 + 0.5, p.h / 2] : [p.h / 2 + 0.5, p.w / 2]
  const em = (ao: number, fora: number): Ponto => ({ x: p.centro.x + lado.x * ao + rumo.x * fora, y: p.centro.y + lado.y * ao + rumo.y * fora })
  return [em(-meia, beira), em(meia, beira), em(meia, beira + fundo), em(-meia, beira + fundo)]
}

/** Até onde a frente da porta está livre, em casas a partir da face da parede. */
function livreNaPorta(porta: PortaMedida, pecas: readonly PecaMedida[], fundo: number): { livre: number; peca: PecaMedida | null } {
  const meia = (porta.largura / 2) * 0.8
  let livre = fundo
  let peca: PecaMedida | null = null
  for (const p of pecas)
    for (let ao = -meia; ao <= meia; ao += PASSO)
      for (let f = PASSO / 2; f < livre; f += PASSO) {
        const n = porta.face + f
        const q = { x: porta.meio.x + porta.eixo.x * ao + porta.normal.x * n, y: porta.meio.y + porta.eixo.y * ao + porta.normal.y * n }
        if (ateAPeca(q, p) > 0) continue
        livre = f - PASSO / 2
        peca = p
      }
  return { livre, peca }
}

/** A parte tapada da faixa da frente do móvel (0 a 1): outro móvel firme ou a parede; a cadeira não tapa, sai do lugar. */
function tapadoNaFrente(c: Cena, p: PecaMedida, fundo: number): number {
  const meia = (p.w / 2) * 0.8
  let total = 0
  let tapado = 0
  for (let ao = -meia; ao <= meia; ao += PASSO)
    for (let f = PASSO / 2; f < fundo; f += PASSO) {
      total += 1
      const i = pontoEm(c.s, daPeca(p, ao, p.h / 2 + f))
      if (i < 0 || c.s.chao[i] === 0) tapado += 1
      else if (c.s.dono[i] > 0 && !ehAssento(c.s.pecas[c.s.dono[i] - 1].tipo)) tapado += 1
    }
  return total === 0 ? 0 : tapado / total
}

/** A mesa está solta no meio, não encostada. */
const solta = (c: Cena, p: PecaMedida): boolean => p.cantos.every((q) => ateAParede(q, c.s.paredes) > 0.5)

/** Quantas mesas iguais e soltas estão em grade: três em linha com o mesmo passo, ou três num canto de tabuleiro. */
function emGrade(iguais: readonly PecaMedida[], folga: number): readonly PecaMedida[] {
  const junto = (a: number, b: number): boolean => Math.abs(a - b) < folga
  for (const a of iguais)
    for (const b of iguais)
      for (const d of iguais) {
        if (a === b || a === d || b === d) continue
        const [p, q, r] = [a.centro, b.centro, d.centro]
        const linha = junto(p.y, q.y) && junto(q.y, r.y) && junto(q.x - p.x, r.x - q.x)
        const coluna = junto(p.x, q.x) && junto(q.x, r.x) && junto(q.y - p.y, r.y - q.y)
        if (linha || coluna || (junto(p.y, q.y) && junto(p.x, r.x))) return [a, b, d]
      }
  return []
}

function porTipo(pecas: readonly PecaMedida[]): ReadonlyMap<TipoMobilia, readonly PecaMedida[]> {
  const out = new Map<TipoMobilia, PecaMedida[]>()
  for (const p of pecas) out.set(p.tipo, [...(out.get(p.tipo) ?? []), p])
  return out
}

/** A parte dos móveis com um par igual do outro lado do eixo `lado` da sala. */
function espelhados(c: Cena, lado: 'x' | 'y'): number {
  const meio = ((lado === 'x' ? c.s.colunas : c.s.linhas) * PASSO) / 2
  const com = c.firmes.filter((p) => {
    const alvo = lado === 'x' ? { x: 2 * meio - p.centro.x, y: p.centro.y } : { x: p.centro.x, y: 2 * meio - p.centro.y }
    return c.firmes.some((q) => q.tipo === p.tipo && Math.hypot(q.centro.x - alvo.x, q.centro.y - alvo.y) < 0.15)
  })
  return com.length / c.firmes.length
}

/** Em qual cômodo a mesa sem assento é falta: nos outros ela é de apoio, de preparo ou de mostrar. */
const MESA_PEDE_ASSENTO: ReadonlySet<ModeloDaRegua> = new Set<ModeloDaRegua>(['taverna', 'salaDeEstar'])
/** A mesa baixa, que não tem cadeira. */
const MESAS_BAIXAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['mesaDeCentro', 'barrilMesa', 'mesinhaComAbajur'])

/** A peça que alguém usa de perto: guardar, trabalhar, dormir, lavar. O enfeite, a luz e o monte não pedem chegada. */
const deUso = (tipo: TipoMobilia): boolean => FRENTE_DO_MOVEL[tipo] !== undefined || FAMILIA_DO_MOVEL.has(tipo) || ehTampo(tipo)

const REGRAS: Readonly<Record<IdDaRegra, Regra>> = {
  foraDoLugar: (c, valor) => c.s.pecas.filter((p) => foraDoLugarDela(p.tipo, c.modelo) && area(p) > valor).map((p) => ({ de: p, numero: area(p) })),

  semEssencial: (c, valor) =>
    ESSENCIAIS[c.modelo]
      .filter((g) => g.epoca === undefined || g.epoca === c.epoca)
      .map((g) => ({ de: null, detalhe: g.nome, numero: c.s.pecas.filter((p) => g.serve(p.tipo)).length }))
      .filter((a) => a.numero < valor),

  assentoSemAlvo: (c, valor) =>
    c.assentos.flatMap((p) => {
      const alvos = c.s.pecas.filter((o) => o !== p && (ehTampo(o.tipo) || ehAssento(o.tipo) || ALVOS_DO_OLHAR.has(o.tipo)))
      if (!(ESTOFADOS.has(p.tipo) && c.modelo === 'salaDeEstar') && ateAParede(costas(p), c.s.paredes) <= ENCOSTADA) return []
      if (rumos(p).some((r) => alvos.some((o) => sobrepoe(vistaDoAssento(p, r, valor), o.cantos)))) return []
      return [{ de: p, numero: perto(p, alvos) }]
    }),

  // A mais de uma casa e meia a cadeira já não é daquela mesa: quem fala dela é a regra do assento sem alvo.
  cadeiraLongeDaMesa: (c, valor) =>
    c.assentos.flatMap((p) => {
      if (ESTOFADOS.has(p.tipo) || p.w > 1 || ateAParede(costas(p), c.s.paredes) <= ENCOSTADA) return []
      const d = perto(p, c.tampos)
      const doFogo = perto(p, c.s.pecas.filter((o) => ALVOS_DO_OLHAR.has(o.tipo)))
      return d > valor && d <= 1.5 && doFogo > d ? [{ de: p, numero: d }] : []
    }),

  mesaSemAssento: (c, valor) =>
    c.tampos.flatMap((p) => {
      const uso = usoDoObjeto(p.tipo)
      const pede = MESAS_DE_ESCREVER.has(p.tipo) || (MESA_PEDE_ASSENTO.has(c.modelo) && uso?.papel === 'mesa' && !MESAS_BAIXAS.has(p.tipo))
      const colados = c.assentos.filter((a) => entrePecas(a, p) <= 0.5).length + (uso?.lugares ?? 0)
      return pede && colados < valor ? [{ de: p, numero: colados }] : []
    }),

  costasLonge: (c, valor) =>
    c.firmes.flatMap((p) => {
      if (FRENTE_DO_MOVEL[p.tipo] === undefined) return []
      // De costas noutro móvel também serve: a estante dupla e a bancada no meio.
      const vizinha = Math.min(Number.POSITIVE_INFINITY, ...c.firmes.filter((o) => o !== p && !PEQUENAS.has(o.tipo) && !ehAssento(o.tipo)).map((o) => ateAPeca(costas(p), o)))
      const d = Math.min(ateAParede(costas(p), c.s.paredes), vizinha)
      return d > valor ? [{ de: p, numero: d }] : []
    }),

  frenteTapada: (c, valor) =>
    c.firmes.flatMap((p) => {
      const parte = tapadoNaFrente(c, p, FRENTE_DO_MOVEL[p.tipo] ?? 0)
      return parte > valor ? [{ de: p, numero: parte }] : []
    }),

  portaTapada: (c, valor) =>
    c.s.portas.flatMap((porta) => {
      const { livre, peca } = livreNaPorta(porta, c.firmes, valor)
      return livre < valor ? [{ de: peca, numero: livre, detalhe: porta.id }] : []
    }),

  camaNaPorta: (c, valor) =>
    c.s.portas.flatMap((porta) => {
      const { livre, peca } = livreNaPorta(porta, c.firmes.filter((p) => FAMILIA_DO_MOVEL.get(p.tipo) === 'cama'), valor)
      return livre < valor ? [{ de: peca, numero: livre, detalhe: porta.id }] : []
    }),

  semCaminho: (c, valor) => {
    // A cadeira não barra: quem passa a empurra.
    const andado = andarDaPorta(c.s, valor, (p) => !(ehAssento(p.tipo) && p.w <= 1))
    if (andado === null) return []
    const alcance = valor / 2 + 0.35
    const pecas = c.firmes.flatMap((p) => {
      if (!deUso(p.tipo)) return []
      const d = (FRENTE_DO_MOVEL[p.tipo] ?? 0) > 0 ? andado.ateOPonto(daPeca(p, 0, p.h / 2)) : andado.ateAPeca(p)
      return d > alcance ? [{ de: p, numero: d }] : []
    })
    return [...pecas, ...andado.portasSemCaminho.map((d) => ({ de: null, numero: d, detalhe: 'de uma porta à outra' }))]
  },

  pequenaSolta: (c, valor) =>
    c.firmes.flatMap((p) => {
      if (!PEQUENAS.has(p.tipo)) return []
      const parede = Math.min(...p.cantos.map((q) => ateAParede(q, c.s.paredes)))
      const d = Math.min(parede, perto(p, c.firmes.filter((o) => !PEQUENAS.has(o.tipo) && !ehAssento(o.tipo))))
      return d > valor ? [{ de: p, numero: d }] : []
    }),

  ocupacaoMinima: (c, valor) => (c.s.pontosOcupados < valor * c.s.pontosDeChao ? [{ de: null, numero: c.s.pontosOcupados / c.s.pontosDeChao }] : []),
  ocupacaoMaxima: (c, valor) => (c.s.pontosOcupados > valor * c.s.pontosDeChao ? [{ de: null, numero: c.s.pontosOcupados / c.s.pontosDeChao }] : []),

  maiorVazio: (c, valor, aPartirDe) => {
    const casas = maiorRetanguloVazio(c.s)
    const parte = casas / (c.s.pontosDeChao * PASSO * PASSO)
    return casas > aPartirDe && parte > valor ? [{ de: null, numero: parte, detalhe: `${casas.toFixed(1)} casas²` }] : []
  },

  mesasEmGrade: (c, valor) => {
    const mesas = c.tampos.filter((p) => usoDoObjeto(p.tipo)?.papel === 'mesa' && solta(c, p))
    return [...porTipo(mesas).values()].flatMap((iguais) => {
      const grade = iguais.length >= 3 ? emGrade(iguais, valor) : []
      return grade.length > 0 ? [{ de: grade[0], numero: iguais.length }] : []
    })
  },

  duasIguais: (c, valor) =>
    [...porTipo(c.s.pecas.filter((p) => UMA_POR_SALA.has(p.tipo))).values()].flatMap((iguais) => (iguais.length > valor ? [{ de: iguais[1], numero: iguais.length }] : [])),

  repeticao: (c, valor, aPartirDe) => {
    // A fila de camas do alojamento e a de assentos são o que se espera.
    const moveis = c.firmes.filter((p) => !ehAssento(p.tipo) && FAMILIA_DO_MOVEL.get(p.tipo) !== 'cama')
    return [...porTipo(moveis).values()].flatMap((iguais) => {
      const parte = iguais.length / moveis.length
      return iguais.length >= aPartirDe && parte > valor ? [{ de: iguais[0], numero: parte }] : []
    })
  },

  simetria: (c, valor, aPartirDe) => {
    if (c.firmes.length < aPartirDe) return []
    const parte = Math.max(espelhados(c, 'x'), espelhados(c, 'y'))
    return parte > valor ? [{ de: null, numero: parte }] : []
  },
}

const DUAS_CASAS = 100
const arredonda = (n: number): number => (Number.isFinite(n) ? Math.round(n * DUAS_CASAS) / DUAS_CASAS : n)

/** As faltas de uma sala mobiliada; `null` quando a sala não existe ou não tem uma casa inteira. */
export function conferirSala(sala: SalaParaConferir, tabela: TabelaDaRegua = REGRAS_DA_REGUA): Falta[] | null {
  const s = medirSala(sala.mapa, sala.salaId)
  if (s === null || s.pontosDeChao === 0) return null
  const firmes = s.pecas.filter((p) => p.classe === 'firme')
  const cena: Cena = { s, modelo: sala.modelo, epoca: sala.epoca, firmes, assentos: firmes.filter((p) => ehAssento(p.tipo)), tampos: firmes.filter((p) => ehTampo(p.tipo)) }
  return ORDEM_DAS_REGRAS.flatMap((id) => {
    const regra = tabela[id]
    if (!regra.ligada) return []
    const limite = valorDaRegra(regra, sala.modelo)
    return REGRAS[id](cena, limite, regra.aPartirDe ?? 0).map(
      (a): Falta => ({ regra: id, peca: a.de?.id ?? null, tipo: a.de?.tipo ?? null, numero: arredonda(a.numero), limite, ...(a.detalhe === undefined ? {} : { detalhe: a.detalhe }) }),
    )
  })
}
