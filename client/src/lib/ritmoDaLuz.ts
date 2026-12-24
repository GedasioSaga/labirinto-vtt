/**
 * O RITMO DA LUZ (0.6.41): a luz que crepita, pulsa, gira como sirene ou falha.
 * Mora aqui a conta da força em cada instante, igual no mestre e no jogador, e
 * a leitura tolerante do arquivo. Puro: sem DOM, sem store, sem Pixi.
 *
 * O ritmo só muda o CLARO desenhado. O que o jogador enxerga continua contando
 * a luz acesa: a visão não pisca junto com a lâmpada.
 *
 * SEGURANÇA DOS OLHOS: nenhum ritmo passa de `BATIDAS_POR_SEGUNDO_MAX` claros
 * por segundo (o limite usual para quem tem epilepsia fotossensível é 3).
 * Várias luzes soltas no mesmo lugar somariam os claros. Por isso todo ritmo que
 * escurece forte nasce batendo junto, e o que bate junto só escurece nas batidas
 * de um relógio comum (`BATIDA_COMUM_MS`): de qualquer ritmo e velocidade, as
 * luzes que batem junto escurecem nos mesmos instantes.
 */

import { BATIDA_COMUM_MS, BATIDAS_POR_SEGUNDO_MAX, faseDoId, fracao, suave } from '../regras/luz/compasso'
import { ondaDaAnimacao, type AnimacaoNova } from '../regras/luz/ondas'
import type { Light, RitmoDaLuz, TipoDeRitmoDaLuz, VelocidadeDoRitmo } from '../types/mapa/luzes'

export { BATIDA_COMUM_MS, BATIDAS_POR_SEGUNDO_MAX, faseDoId }

/** Abaixo deste brilho mínimo (em %) a luz escurece forte e conta para a segurança dos olhos. */
export const MINIMO_QUE_PISCA_FORTE = 50

/** A força da animação, em %. 100 = inteira, e o campo fica ausente; a luz sem animação nenhuma é a "Parada". */
export const FORCA_DA_ANIMACAO = { minimo: 10, maximo: 100, passo: 5 } as const

/** Os jeitos de bater, juntos pelo assunto: é a ordem do painel. */
export const GRUPOS_DE_RITMO: readonly { nome: string; tipos: readonly { tipo: TipoDeRitmoDaLuz; nome: string }[] }[] = [
  {
    nome: 'Fogo',
    tipos: [
      { tipo: 'crepita', nome: 'Crepita' },
      { tipo: 'vela', nome: 'Vela' },
      { tipo: 'tocha', nome: 'Tocha' },
      { tipo: 'brasa', nome: 'Brasa' },
    ],
  },
  {
    nome: 'Magia',
    tipos: [
      { tipo: 'pulsa', nome: 'Pulsa' },
      { tipo: 'respira', nome: 'Respira' },
      { tipo: 'coracao', nome: 'Coração' },
      { tipo: 'ondas', nome: 'Ondas' },
      { tipo: 'redemoinho', nome: 'Espiral' },
      { tipo: 'fantasma', nome: 'Fantasma' },
      { tipo: 'arcoiris', nome: 'Arco-íris' },
    ],
  },
  {
    nome: 'Máquina',
    tipos: [
      { tipo: 'sirene', nome: 'Sirene' },
      { tipo: 'giratoria', nome: 'Giratória' },
      { tipo: 'falha', nome: 'Falha' },
      { tipo: 'neon', nome: 'Neon' },
    ],
  },
  {
    nome: 'Tempestade e som',
    tipos: [
      { tipo: 'relampago', nome: 'Relâmpago' },
      { tipo: 'musica', nome: 'Música' },
    ],
  },
]

export const TIPOS_DE_RITMO: readonly { tipo: TipoDeRitmoDaLuz; nome: string }[] = GRUPOS_DE_RITMO.flatMap(({ tipos }) => tipos)

export const VELOCIDADES_DO_RITMO: readonly { velocidade: VelocidadeDoRitmo; nome: string }[] = [
  { velocidade: 'lenta', nome: 'Lenta' },
  { velocidade: 'media', nome: 'Média' },
  { velocidade: 'rapida', nome: 'Rápida' },
]

/**
 * Duração de uma volta do ritmo, em ms. Na falha é a janela em que cabe no máximo uma queda; no fogo, a da onda do meio.
 * As voltas da pulsa e da sirene são múltiplos de `BATIDA_COMUM_MS`: é o que deixa a queda delas cair nas batidas.
 */
const VOLTA_MS: Record<TipoDeRitmoDaLuz, Record<VelocidadeDoRitmo, number>> = {
  crepita: { lenta: 1600, media: 1100, rapida: 800 },
  pulsa: { lenta: 4000, media: 2000, rapida: 1000 },
  sirene: { lenta: 2000, media: 1000, rapida: 500 },
  falha: { lenta: 2400, media: 1400, rapida: 800 },
  // Do item 12. No fogo, de quanto em quanto tempo o acaso troca de rumo (duas trocas = uma subida, no máximo).
  vela: { lenta: 900, media: 620, rapida: 420 },
  tocha: { lenta: 470, media: 370, rapida: 310 },
  brasa: { lenta: 4200, media: 2800, rapida: 1700 },
  respira: { lenta: 7000, media: 5000, rapida: 3500 },
  // Múltiplos de `BATIDA_COMUM_MS`: o coração, o relâmpago e o neon escurecem forte, e nas batidas comuns.
  coracao: { lenta: 2000, media: 1500, rapida: 1000 },
  relampago: { lenta: 12000, media: 7000, rapida: 4000 },
  neon: { lenta: 8000, media: 5000, rapida: 3000 },
  // Uma volta do desenho: dois fachos, três anéis, os braços da espiral e a névoa (`regras/luz/desenhosDaLuz.ts`).
  giratoria: { lenta: 8000, media: 5000, rapida: 3000 },
  ondas: { lenta: 9000, media: 6000, rapida: 3600 },
  redemoinho: { lenta: 26000, media: 17000, rapida: 11000 },
  fantasma: { lenta: 90000, media: 60000, rapida: 36000 },
  arcoiris: { lenta: 20000, media: 12000, rapida: 7000 },
  // Só vale sem música para medir, quando ela respira.
  musica: { lenta: 7000, media: 5000, rapida: 3500 },
}

/** Quanto dura uma volta deste ritmo, em ms. */
export function voltaDoRitmo(ritmo: RitmoDaLuz): number {
  return VOLTA_MS[ritmo.tipo][ritmo.velocidade ?? 'media']
}

/** O brilho mínimo de cada ritmo quando o mestre não escolhe, em %. */
const MINIMO_PADRAO: Record<TipoDeRitmoDaLuz, number> = {
  crepita: 55, pulsa: 30, sirene: 10, falha: 15,
  vela: 65, tocha: 50, brasa: 50, respira: 50, coracao: 35, relampago: 10, neon: 20,
  giratoria: 30, ondas: 30, redemoinho: 25, fantasma: 40, arcoiris: 85, musica: 50,
}

/**
 * Se o ritmo nasce batendo junto. Os que escurecem forte sim: três soltas da pulsa, da sirene ou da falha passam de 2
 * claros por segundo na velocidade rápida. A crepita nasce em 55% e não escurece forte.
 */
const JUNTAS_PADRAO: Record<TipoDeRitmoDaLuz, boolean> = {
  crepita: false, pulsa: true, sirene: true, falha: true,
  vela: false, tocha: false, brasa: false, respira: false, coracao: true, relampago: true, neon: true,
  giratoria: false, ondas: true, redemoinho: false, fantasma: false, arcoiris: false, musica: true,
}

/** Os que trocam de rumo depressa: soltos e abaixo de `MINIMO_QUE_PISCA_FORTE`, somam claros com os vizinhos. */
const DEPRESSA: ReadonlySet<TipoDeRitmoDaLuz> = new Set<TipoDeRitmoDaLuz>(['crepita', 'vela', 'tocha', 'coracao', 'relampago', 'neon'])

/** O painel avisa: com este ajuste a luz escurece forte fora do compasso das outras. A música tem o compasso dela. */
export function piscaForaDoCompasso(ritmo: RitmoDaLuz): boolean {
  if (100 * comAForca(ritmo, minimoDoRitmo(ritmo) / 100) >= MINIMO_QUE_PISCA_FORTE) return false
  return ritmo.tipo === 'musica' || (DEPRESSA.has(ritmo.tipo) && !bateJunto(ritmo))
}

/** Quanto da volta a sirene leva para acender e para apagar: rampa curta, sem estalo. */
const RAMPA_DA_SIRENE = 0.16

/**
 * Batendo junto, onde cai o meio da descida de cada ritmo, em frações da volta. Vira a fase, para esse ponto cair no
 * começo da volta e, portanto, numa batida comum. Na pulsa, a descida passa do meio em 3/4 da volta; na sirene, no
 * meio da rampa de apagar.
 */
const MEIO_DA_DESCIDA = { pulsa: 0.75, sirene: 0.5 + RAMPA_DA_SIRENE / 2 } as const

/** A fase da pulsa e da sirene que batem junto, em frações da volta: o som pronto que bate com elas começa nela. */
export function faseNaBatida(tipo: keyof typeof MEIO_DA_DESCIDA): number {
  return MEIO_DA_DESCIDA[tipo]
}

/** Até quantas voltas separam dois fogos soltos. */
const VOLTAS_ENTRE_FOGOS = 40

/** A queda da lâmpada que falha, em frações da janela: onde começa, quanto dura e a chance de vir. */
const FALHA = { comecoMin: 0.1, comecoMax: 0.36, duracaoMin: 0.08, duracaoMax: 0.24, chance: 0.75 } as const

function ehTipo(valor: unknown): valor is TipoDeRitmoDaLuz {
  return TIPOS_DE_RITMO.some((t) => t.tipo === valor)
}

/** O brilho mínimo em uso, em % (o escolhido ou o de sempre do tipo). */
export function minimoDoRitmo(ritmo: RitmoDaLuz): number {
  return ritmo.minimo ?? MINIMO_PADRAO[ritmo.tipo]
}

/** A força da animação em uso, em % (a escolhida ou inteira). */
export function forcaDaAnimacao(ritmo: RitmoDaLuz): number {
  return ritmo.forca ?? FORCA_DA_ANIMACAO.maximo
}

/** Um valor da animação em que 1 é o da luz parada, já com a força dela: inteira é ele mesmo; menos, mais perto de 1. */
export function comAForca(ritmo: RitmoDaLuz, valor: number): number {
  return ritmo.forca === undefined ? valor : 1 - (ritmo.forca / 100) * (1 - valor)
}

/** O mesmo ritmo com outro jeito: a velocidade e a força ficam; o mínimo e o "junto" voltam aos de sempre do jeito novo. */
export function comOutroJeito(ritmo: RitmoDaLuz | undefined, tipo: TipoDeRitmoDaLuz): RitmoDaLuz {
  return {
    tipo,
    ...(ritmo?.velocidade === undefined ? {} : { velocidade: ritmo.velocidade }),
    ...(ritmo?.forca === undefined ? {} : { forca: ritmo.forca }),
  }
}

/** Bate no mesmo instante que as outras luzes com este ritmo? (O escolhido ou o de sempre do tipo.) */
export function bateJunto(ritmo: RitmoDaLuz): boolean {
  return ritmo.juntas ?? JUNTAS_PADRAO[ritmo.tipo]
}

/**
 * O ritmo do arquivo, da rede ou do painel, só com o que vale: tipo
 * desconhecido volta ausente (luz parada), e o que é igual ao de sempre não
 * entra no mapa.
 */
export function lerRitmoDaLuz(valor: unknown): RitmoDaLuz | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const { tipo, velocidade, minimo, juntas, forca } = valor as Record<string, unknown>
  if (!ehTipo(tipo)) return undefined
  const ritmo: RitmoDaLuz = { tipo }
  if (velocidade === 'lenta' || velocidade === 'rapida') ritmo.velocidade = velocidade
  if (typeof minimo === 'number' && Number.isFinite(minimo)) {
    const preso = Math.round(Math.min(100, Math.max(0, minimo)))
    if (preso !== MINIMO_PADRAO[tipo]) ritmo.minimo = preso
  }
  if (typeof juntas === 'boolean' && juntas !== JUNTAS_PADRAO[tipo]) ritmo.juntas = juntas
  if (typeof forca === 'number' && Number.isFinite(forca)) {
    const presa = Math.round(Math.min(FORCA_DA_ANIMACAO.maximo, Math.max(FORCA_DA_ANIMACAO.minimo, forca)))
    if (presa !== FORCA_DA_ANIMACAO.maximo) ritmo.forca = presa
  }
  return ritmo
}

/** `{ ritmo }` só quando há ritmo: o campo ausente não entra no mapa. */
export function comRitmoOuNada(valor: unknown): Pick<Light, 'ritmo'> {
  const ritmo = lerRitmoDaLuz(valor)
  return ritmo === undefined ? {} : { ritmo }
}

/** O ritmo em texto: chave de cache e comparação por conteúdo. Vazio = parada. */
export function chaveDoRitmo(ritmo: RitmoDaLuz | undefined): string {
  return ritmo === undefined ? '' : `${ritmo.tipo},${ritmo.velocidade ?? ''},${ritmo.minimo ?? ''},${bateJunto(ritmo) ? 1 : 0},${ritmo.forca ?? ''}`
}

/** Animação do item 12, que o app de antes do formato 8 não conhece: o mapa que a usa grava o 8. */
export function ehAnimacaoNova(ritmo: RitmoDaLuz | undefined): ritmo is RitmoDaLuz & { tipo: AnimacaoNova } {
  return ritmo !== undefined && ritmo.tipo !== 'crepita' && ritmo.tipo !== 'pulsa' && ritmo.tipo !== 'sirene' && ritmo.tipo !== 'falha'
}

/**
 * O tremor leve dos fogos, dos carimbos e dos itens que crepitam, no instante `tempoMs`: entre 0,84 e 1 da força, sem
 * salto. O ritmo "Crepita" da luz tem a conta dele (`ondaDoFogo`), mais forte e mais lenta.
 */
export function tremorDoFogo(tempoMs: number, fase: number): number {
  const s = tempoMs / 1000
  const volta = 2 * Math.PI
  return 0.92 + 0.05 * Math.sin(volta * (1.7 * s + fase)) + 0.03 * Math.sin(volta * (4.3 * s + 2 * fase))
}

/**
 * O relógio dos ritmos: a hora do mundo, e não a da página. O mestre e os
 * jogadores abriram a tela em momentos diferentes; com a hora do mundo a sirene
 * acende junto em todas, no que o relógio de cada computador concorda.
 */
export function agoraDosRitmos(): number {
  return performance.timeOrigin + performance.now()
}

/**
 * O fogo que cresce e encolhe sem se repetir: três ondas que nunca voltam ao mesmo ponto juntas. A mais rápida fica
 * abaixo de 2 por segundo até na velocidade rápida, para o tremor forte não virar pisca-pisca.
 */
function ondaDoFogo(voltas: number): number {
  const volta = 2 * Math.PI * voltas
  return 0.5 + 0.5 * (0.5 * Math.sin(volta) + 0.3 * Math.sin(0.57 * volta + 1.3) + 0.2 * Math.sin(1.53 * volta + 2.1))
}

/** A queda da lâmpada na janela `janela`, em frações dela, ou nada quando a janela passa sem falhar. */
function quedaDaJanela(janela: number, id: string): { comeco: number; duracao: number } | null {
  const sorte = (nome: string) => faseDoId(`${id}|${janela}|${nome}`)
  if (sorte('vem') > FALHA.chance) return null
  return {
    comeco: FALHA.comecoMin + (FALHA.comecoMax - FALHA.comecoMin) * sorte('comeco'),
    duracao: FALHA.duracaoMin + (FALHA.duracaoMax - FALHA.duracaoMin) * sorte('duracao'),
  }
}

/** Queda da lâmpada que falha sozinha: 0 no escuro, 1 fora dele. */
function ondaDaFalha(voltas: number, id: string): number {
  const queda = quedaDaJanela(Math.floor(voltas), id)
  if (queda === null) return 1
  const onde = fracao(voltas)
  return onde >= queda.comeco && onde < queda.comeco + queda.duracao ? 0 : 1
}

/**
 * A falha que bate junto: a queda de cada janela começa na batida comum logo antes do lugar dela. Como a batida só
 * adianta a queda (menos de uma batida), a da janela seguinte pode já ter começado: olha as duas.
 */
function ondaDaFalhaNaBatida(tempoMs: number, janelaMs: number): number {
  const atual = Math.floor(tempoMs / janelaMs)
  for (const janela of [atual, atual + 1]) {
    const queda = quedaDaJanela(janela, '')
    if (queda === null) continue
    const inicio = Math.floor(((janela + queda.comeco) * janelaMs) / BATIDA_COMUM_MS) * BATIDA_COMUM_MS
    if (tempoMs >= inicio && tempoMs < inicio + queda.duracao * janelaMs) return 0
  }
  return 1
}

/** A onda do ritmo no instante, de 0 (o mínimo) a 1 (a força cheia). `nivel`: o da música, só para a luz que a segue. */
export function ondaDoRitmo(ritmo: RitmoDaLuz, tempoMs: number, id: string, nivel: number | null = null): number {
  const junto = bateJunto(ritmo)
  const voltaMs = voltaDoRitmo(ritmo)
  if (ehAnimacaoNova(ritmo)) return ondaDaAnimacao(ritmo.tipo, tempoMs, voltaMs, junto ? '' : id, nivel)
  if (ritmo.tipo === 'falha' && junto) return ondaDaFalhaNaBatida(tempoMs, voltaMs)
  // O fogo não se repete a cada volta: a fase dele anda várias, para dois fogos vizinhos não parecerem o mesmo.
  const solta = faseDoId(id) * (ritmo.tipo === 'crepita' ? VOLTAS_ENTRE_FOGOS : 1)
  const fase = !junto ? solta : ritmo.tipo === 'pulsa' || ritmo.tipo === 'sirene' ? MEIO_DA_DESCIDA[ritmo.tipo] : 0
  const voltas = tempoMs / voltaMs + fase
  if (ritmo.tipo === 'crepita') return ondaDoFogo(voltas)
  if (ritmo.tipo === 'pulsa') return 0.5 - 0.5 * Math.cos(2 * Math.PI * fracao(voltas))
  if (ritmo.tipo === 'falha') return ondaDaFalha(voltas, id)
  const p = fracao(voltas)
  return p < 0.5 ? suave(p / RAMPA_DA_SIRENE) : 1 - suave((p - 0.5) / RAMPA_DA_SIRENE)
}

/**
 * Quanto da força da luz vale agora, de 0 a 1. `parado` = "menos movimento"
 * ligado no sistema: a luz fica num brilho só, no meio do caminho.
 */
export function forcaDoRitmo(ritmo: RitmoDaLuz, tempoMs: number, id: string, parado = false, nivel: number | null = null): number {
  const minimo = minimoDoRitmo(ritmo) / 100
  return comAForca(ritmo, parado ? (1 + minimo) / 2 : minimo + (1 - minimo) * ondaDoRitmo(ritmo, tempoMs, id, nivel))
}
