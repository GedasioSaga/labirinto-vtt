/**
 * A VISTA DO JOGADOR, regra pura (ideias 3 e 4; protótipo `docs/design/imersao/vista/retrato.js` e `fora.js`):
 * - RETRATO DO PRÉDIO: os andares na imagem, o que cada jogador conhece, a fumaça de tamanho fixo (não conta
 *   quantos andares faltam), o andar secreto que some sem deixar o nome, os nomes "Sem número" iguais para todos e
 *   o aviso do mestre quando a conta dos números entrega o secreto (nomes de até 4 letras: SUB, SOLO, N07, B2, 7F).
 * - OS ANDARES DO PRÉDIO e o retrato que vale, numa conta só para o corte da jogadora e o painel do mestre.
 * - FUNDO DA CENA: o efeito de cada altura (os fundos de 26/12/2026 têm a conta deles em `fundoDaCena.ts`) e a conferência
 *   "parece chão" das três vistas do alto.
 * Quem chama: `net/vistaDoPredioNoHost.ts` (o corte por jogador), `components/vista/VistaDoJogadorDaCena.tsx` (o
 * painel do mestre) e `lib/doMapFile/vistaDoArquivo.ts` (o teto de andares na leitura).
 */
import { sameBuilding } from '../lib/buildingFloors'
import { EFEITO_DO_FUNDO, ehFundoDaCena } from './fundoDaCena'
import type { AjusteFinoDeFora, AlturaDoPiso, DivisaDoAndar, LadoDeFora, MapData, PedacoDoRetrato, RetratoDoPredio } from '../types/map'

/** O prédio mais alto que o retrato aceita. */
export const MAX_ANDARES_DO_RETRATO = 20
/** A faixa mais fina de um andar na imagem: com 20 andares ainda sobra espaço para arrastar a linha. */
export const FAIXA_MINIMA = 0.04
/** A altura da fumaça na imagem do jogador, sempre esta: falte um andar ou faltem vários. */
export const FUMACA_DO_RETRATO = 0.24

/* ------------------------------------------------------------ os nomes */

const CHAO = new Set(['T', 'TR', 'TER', 'TERR', 'S', 'SOLO', 'G', 'RC', 'RDC'])
const SUBSOLO = new Set(['SUB', 'SUBS', 'SS'])
const DESCE_ANTES = /^(B|S|SB|SS|SUB)$/
const DESCE_DEPOIS = /^(S|SB|SS|SUB)$/
const NOME_COM_NUMERO = /^([A-Z]*)(\d+)([A-Z]*)$/

/**
 * A altura que o nome conta: SOLO e T são o chão, SUB é um para baixo, B2 e SUB2 são dois para baixo, N07 e 7F são
 * sete para cima. Nome sem altura (L, COB) não conta nada: `null`.
 */
export function nivelDoAndar(nome: string): number | null {
  const n = nome.toUpperCase()
  if (CHAO.has(n)) return 0
  if (SUBSOLO.has(n)) return -1
  const m = NOME_COM_NUMERO.exec(n)
  if (m === null) return null
  const [, antes = '', numero = '0', depois = ''] = m
  return DESCE_ANTES.test(antes) || DESCE_DEPOIS.test(depois) ? -Number(numero) : Number(numero)
}

/** O nome que TODO jogador lê: com "Sem número", nome com dígito some (SUB, SOLO e L ficam). Igual para todos. */
export function nomeNaTela(rotulo: string, nomes: RetratoDoPredio['nomes']): string {
  return nomes === 'semNumero' && /\d/.test(rotulo) ? '' : rotulo
}

/* ------------------------------------------------------------ os andares na imagem */

export interface AndarDoPredio {
  rotulo: string
  secreto: boolean
}

/** Um andar com a faixa dele na imagem do mestre (0 = topo, 1 = pé). */
export interface AndarNaImagem extends AndarDoPredio {
  y0: number
  y1: number
}

/** Um andar do prédio com o mapa da cena dele. */
export interface AndarComMapa<M> extends AndarDoPredio {
  map: M
}

/**
 * Os andares do prédio do mapa `aqui`, entre os `mapas` carregados, como a jogadora os recebe: o prédio comparado
 * sem maiúscula nem espaço (`sameBuilding`), o andar de `aqui` primeiro, e de cada nome vale o primeiro.
 */
export function andaresDoPredio<M extends Pick<MapData, 'id' | 'andar'>>(aqui: M, mapas: readonly M[]): AndarComMapa<M>[] {
  const andar = aqui.andar
  if (andar === undefined) return []
  const lista: AndarComMapa<M>[] = [{ rotulo: andar.rotulo, secreto: andar.secreto === true, map: aqui }]
  for (const outro of mapas) {
    const dele = outro.andar
    if (dele === undefined || outro.id === aqui.id || !sameBuilding(andar, dele) || lista.some((a) => a.rotulo === dele.rotulo)) continue
    lista.push({ rotulo: dele.rotulo, secreto: dele.secreto === true, map: outro })
  }
  return lista
}

/** O retrato que vale no prédio: o mais novo (`em`) entre os andares; nenhum = `undefined`. */
export function retratoQueVale(andares: readonly { map: Pick<MapData, 'retrato'> }[]): RetratoDoPredio | undefined {
  return andares.map((a) => a.map.retrato).reduce<RetratoDoPredio | undefined>((mais, r) => (r !== undefined && (mais === undefined || r.em > mais.em) ? r : mais), undefined)
}

/**
 * Os andares de cima para baixo: primeiro os que já têm divisa, na ordem delas; depois os outros, do mais alto ao
 * mais baixo (nome sem altura em cima). No máximo `MAX_ANDARES_DO_RETRATO`.
 */
export function ordemDosAndares<T extends AndarDoPredio>(andares: readonly T[], divisas: readonly DivisaDoAndar[]): T[] {
  const naDivisa = (r: string) => divisas.findIndex((d) => d.rotulo === r)
  const altura = (a: T) => nivelDoAndar(a.rotulo) ?? Number.MAX_SAFE_INTEGER
  return [...andares]
    .sort((a, b) => {
      const da = naDivisa(a.rotulo)
      const db = naDivisa(b.rotulo)
      if (da >= 0 && db >= 0) return da - db
      if (da >= 0 || db >= 0) return da >= 0 ? -1 : 1
      return altura(b) - altura(a) || a.rotulo.localeCompare(b.rotulo)
    })
    .slice(0, MAX_ANDARES_DO_RETRATO)
}

/** Divisas iguais para `n` andares: o prédio dividido por igual. */
export function divisasIguais(rotulos: readonly string[]): DivisaDoAndar[] {
  return rotulos.map((rotulo, i) => ({ rotulo, fim: (i + 1) / rotulos.length }))
}

/**
 * A faixa de cada andar (já em ordem). A divisa que o mestre pôs vale se cabe (sobe sempre, com a faixa mínima);
 * andar sem divisa reparte por igual o que sobra entre as vizinhas. O último vai até o pé que o mestre marcou.
 */
export function andaresNaImagem(andares: readonly AndarDoPredio[], divisas: readonly DivisaDoAndar[]): AndarNaImagem[] {
  const n = andares.length
  const fins: (number | null)[] = andares.map((a) => divisas.find((d) => d.rotulo === a.rotulo)?.fim ?? null)
  let anterior = 0
  fins.forEach((fim, i) => {
    const resto = (n - i - 1) * FAIXA_MINIMA
    if (fim === null || !Number.isFinite(fim) || fim < anterior + FAIXA_MINIMA || fim > 1 - resto) fins[i] = null
    else anterior = fim
  })
  if (n > 0 && fins[n - 1] === null) fins[n - 1] = 1
  for (let i = 0; i < n; i += 1) {
    if (fins[i] !== null) continue
    let j = i
    while (fins[j] === null) j += 1
    const de = i === 0 ? 0 : (fins[i - 1] ?? 0)
    const ate = fins[j] ?? 1
    for (let k = i; k < j; k += 1) fins[k] = de + ((ate - de) * (k - i + 1)) / (j - i + 1)
  }
  return andares.map((a, i) => ({ ...a, y0: i === 0 ? 0 : (fins[i - 1] ?? 0), y1: fins[i] ?? 1 }))
}

/* ------------------------------------------------------------ a imagem de cada jogador */

/**
 * Que pedaço de cada andar entra na imagem de UM jogador, e onde. O andar secreto que ele não conhece some sem
 * deixar nada; o que ele não conhece vira fumaça de altura fixa, e o que conhece preenche o resto: nada aqui
 * depende de quantos andares faltam.
 */
export function comporRetrato(andares: readonly AndarNaImagem[], conhece: (rotulo: string) => boolean, aqui: string | null, nomes: RetratoDoPredio['nomes']): PedacoDoRetrato[] {
  const pedacos: PedacoDoRetrato[] = []
  for (const a of andares) {
    const sabe = conhece(a.rotulo) || a.rotulo === aqui
    if (a.secreto && !sabe) continue
    const ant = pedacos[pedacos.length - 1]
    if (!sabe && ant !== undefined && ant.tipo === 'fumaca') {
      ant.y1 = a.y1
      continue
    }
    pedacos.push({ tipo: sabe ? 'aceso' : 'fumaca', nome: sabe ? nomeNaTela(a.rotulo, nomes) : '', rotulo: sabe ? a.rotulo : '', y0: a.y0, y1: a.y1, d0: 0, d1: 0, zoom: 1, aqui: a.rotulo === aqui })
  }
  if (pedacos.length === 0) return pedacos
  const fumacas = pedacos.filter((p) => p.tipo === 'fumaca').length
  const claro = Math.max(0.001, pedacos.filter((p) => p.tipo === 'aceso').reduce((s, p) => s + p.y1 - p.y0, 0))
  let y = 0
  // Na escala do mestre (volta 2 do conselho): o andar aceso nunca amplia; só encolhe se não couber com a fumaça.
  let zoom = Math.min(1, 1 / pedacos.reduce((s, p) => s + p.y1 - p.y0, 0))
  if (fumacas > 0) {
    zoom = Math.min(1, Math.max(0.1, (1 - fumacas * FUMACA_DO_RETRATO) / claro))
    const total = claro * zoom + fumacas * FUMACA_DO_RETRATO
    const emCima = pedacos[0]?.tipo === 'fumaca'
    const embaixo = pedacos[pedacos.length - 1]?.tipo === 'fumaca'
    y = emCima && !embaixo ? 1 - total : embaixo && !emCima ? 0 : (1 - total) / 2
  } else {
    // Sem fumaça (só o secreto saiu): o chão do prédio fica no pé do quadro.
    y = Math.max(0, 1 - claro * zoom)
  }
  for (const p of pedacos) {
    const alto = p.tipo === 'fumaca' && fumacas > 0 ? FUMACA_DO_RETRATO : (p.y1 - p.y0) * zoom
    p.d0 = y
    y += alto
    p.d1 = y
    p.zoom = zoom
  }
  return pedacos
}

/**
 * Onde a conta dos andares acesos pula na imagem: `[de, para]`, de baixo para cima ("pula de N06 para N08"). A
 * fumaça zera a conta (ela não tem medida). Sem pulo: `null`.
 */
export function puloNaConta(pedacos: readonly PedacoDoRetrato[]): [string, string] | null {
  let acima: { nivel: number; nome: string } | null = null
  let entre = 0
  for (const p of pedacos) {
    const nivel = p.tipo === 'aceso' ? nivelDoAndar(p.nome) : null
    if (p.tipo === 'fumaca') acima = null
    else if (nivel === null) entre += 1
    else {
      if (acima !== null && acima.nivel - nivel - 1 > entre) return [p.nome, acima.nome]
      acima = { nivel, nome: p.nome }
      entre = 0
    }
  }
  return null
}

export type AvisoDoSecreto = { tipo: 'semSecreto' } | { tipo: 'entrega'; de: string; para: string } | { tipo: 'naoEntrega' }

/**
 * O aviso do mestre: o jogador que conhece todos os andares menos o secreto conta pelos números e acha o pulo?
 * A conta é a mesma para todos os jogadores, porque os nomes que eles leem são os mesmos.
 */
export function avisoDoSecreto(andares: readonly AndarNaImagem[], nomes: RetratoDoPredio['nomes']): AvisoDoSecreto {
  if (!andares.some((a) => a.secreto)) return { tipo: 'semSecreto' }
  const pulo = puloNaConta(comporRetrato(andares, (r) => !andares.some((a) => a.rotulo === r && a.secreto), null, nomes))
  return pulo === null ? { tipo: 'naoEntrega' } : { tipo: 'entrega', de: pulo[0], para: pulo[1] }
}

/* ------------------------------------------------------------ o fundo da cena */

export interface EfeitoDeFora {
  /** Tamanho da paisagem, em % (100 = igual). */
  tamanho: number
  /** Desfoque, em px de tela. */
  desfoque: number
  /** Escuro por cima, em %. */
  escuro: number
  /** Quanto a paisagem anda junto com o mapa, em %. */
  mexe: number
  /** A parede do prédio desce embaixo do andar. */
  beirada: boolean
}

export const EFEITO_DE_FORA: Readonly<Record<AlturaDoPiso, Readonly<EfeitoDeFora>>> = {
  baixa: { tamanho: 140, desfoque: 2, escuro: 26, mexe: 32, beirada: true },
  media: { tamanho: 100, desfoque: 4, escuro: 34, mexe: 16, beirada: true },
  alta: { tamanho: 72, desfoque: 6, escuro: 42, mexe: 7, beirada: true },
}

/** Onde a paisagem passa a parecer chão: anda com o mapa acima disto (%), desfoque abaixo (px), escuro abaixo (%). */
const PARECE_CHAO = { mexeAcima: 55, desfoqueAbaixo: 1.5, escuroAbaixo: 15 } as const

/** O efeito valendo: o da altura, com o ajuste fino do mestre por cima. "Rente" não existe nas vistas do alto: vale a baixa. */
export function efeitoDeFora(fora: Pick<LadoDeFora, 'paisagem' | 'altura' | 'fino'>): EfeitoDeFora {
  const daAltura = ehFundoDaCena(fora.paisagem) ? EFEITO_DO_FUNDO[fora.altura] : EFEITO_DE_FORA[fora.altura === 'rente' ? 'baixa' : fora.altura]
  return { ...daAltura, ...fora.fino }
}

/** O que faz a paisagem parecer chão. Uma falha só já engana; cada uma diz o porquê e o campo que arruma. */
export function enganosDeFora(efeito: EfeitoDeFora): { porque: string; campo: keyof AjusteFinoDeFora }[] {
  const lista: { porque: string; campo: keyof AjusteFinoDeFora }[] = []
  if (efeito.mexe > PARECE_CHAO.mexeAcima) lista.push({ porque: 'ela anda junto com o mapa', campo: 'mexe' })
  if (efeito.desfoque < PARECE_CHAO.desfoqueAbaixo) lista.push({ porque: 'está nítida', campo: 'desfoque' })
  if (efeito.escuro < PARECE_CHAO.escuroAbaixo) lista.push({ porque: 'está tão clara quanto o andar', campo: 'escuro' })
  if (!efeito.beirada) lista.push({ porque: 'falta a beirada', campo: 'beirada' })
  return lista
}

/** A frase da conferência: "Parece chão: …" ou "Os ajustes estão bons. Confira na tela de <quem>." */
export function frasedeFora(efeito: EfeitoDeFora, quem: string): { bom: boolean; texto: string } {
  const enganos = enganosDeFora(efeito).map((e) => e.porque)
  if (enganos.length === 0) return { bom: true, texto: `Os ajustes estão bons. Confira na tela ${quem}.` }
  const juntos = enganos.length < 2 ? enganos.join('') : `${enganos.slice(0, -1).join(', ')} e ${enganos[enganos.length - 1] ?? ''}`
  return { bom: false, texto: `Parece chão: ${juntos}.` }
}
