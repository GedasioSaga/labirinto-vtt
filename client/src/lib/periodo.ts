import type { AmbienteDoPeriodo, Light, MapData, Periodo, Region } from '../types/map'
import { SCENE_VISION_CELLS_MAX, readSceneVisionCells } from './sceneVision'
import { ambienteComTema, temaDoPiso, type AmbienteComTema } from './temasDoAmbiente'
import { agoraDosRitmos } from './ritmoDaLuz'
import { misturarPelaHora } from '../regras/calendario/tintaDaHora'
import { corDaHoraDaCena, corNaHora } from '../regras/luz/corDaHora'
import type { PassagemDoPeriodo } from '../regras/luz/passagem'
import type { CeuDaHora } from '../regras/calendario/tipos'

/**
 * DIA/TARDE/NOITE: o período em que cada cena está e a tinta de ambiente dele.
 * Puro, sem store: é o gancho de quem precisa saber se é dia, tarde ou noite
 * numa cena (luz, visão, rotina dos NPCs no Caminhos).
 *
 * A regra do período (decisão D1 do plano da Luz):
 *  - cena com `periodoFixo` fica nele, qualquer que seja a sessão;
 *  - cena `externa` segue o período da sessão;
 *  - cena sem nenhuma das duas marcas é INTERIOR e ignora a troca: dia.
 * Sessão sem período = dia.
 */

export const PERIODOS: readonly Periodo[] = ['dia', 'tarde', 'noite']

/** Como a frase da tela diz o período: "fica sempre à noite". */
export const PERIODO_NA_FRASE: Readonly<Record<Periodo, string>> = { dia: 'de dia', tarde: 'à tarde', noite: 'à noite' }

/** Sessão sem período, cena interior e valor que não se lê: dia. */
export const PERIODO_PADRAO: Periodo = 'dia'

/** O nome do período da manhã no relógio de campanha antigo (saiu na Luz L1): só se LÊ, nunca se grava. */
const MANHA_ANTIGA = 'manha'

/** O que pode chegar como período: o tipo novo ou o 'manha' do relógio antigo. */
export type PeriodoLido = Periodo | typeof MANHA_ANTIGA

/**
 * Lê um período de arquivo, rede ou do relógio antigo. 'manha' vira 'dia';
 * o que não é período (texto torto, número, nada) volta `undefined`.
 */
export function lerPeriodo(valor: unknown): Periodo | undefined {
  if (valor === MANHA_ANTIGA) return PERIODO_PADRAO
  return PERIODOS.find((periodo) => periodo === valor)
}

/** O período desta cena com a sessão em `sessao` (ausente = dia). */
export function periodoDaCena(map: Pick<MapData, 'externa' | 'periodoFixo'>, sessao: PeriodoLido | null | undefined): Periodo {
  // O mapa pode ter vindo cru (rede, arquivo editado à mão): o fixo torto não conta.
  const fixo = lerPeriodo(map.periodoFixo)
  if (fixo !== undefined) return fixo
  if (map.externa !== true) return PERIODO_PADRAO
  return lerPeriodo(sessao) ?? PERIODO_PADRAO
}

/**
 * A HORA DE QUEM VIVE NA CENA: a gente, os moradores, as lojas, a feira, a festa e o toque de recolher. A cena que o mestre prendeu numa
 * hora vive nela; a solta segue o Período do Grupo, também a interior (só a luz da interior é sempre a do Dia: `periodoDaCena`).
 */
export function horaDaCena(map: Pick<MapData, 'periodoFixo'>, sessao: PeriodoLido | null | undefined): Periodo {
  return lerPeriodo(map.periodoFixo) ?? lerPeriodo(sessao) ?? PERIODO_PADRAO
}

/**
 * Marca de cena externa (segue o período da sessão): desligar tira o campo, e
 * a cena volta a ser igual a mapa antigo.
 */
export function comCenaExterna(map: MapData, externa: boolean): MapData {
  if (externa) return map.externa === true ? map : { ...map, externa: true }
  if (map.externa === undefined) return map
  const { externa: _interna, ...rest } = map
  return rest
}

/**
 * A CENA ESTÁ NO ESCURO (levantamento de 25/11/2026, Nº 18): a regra única de
 * "escuro" que a visão do jogador (`filterMapForPlayer`, `lib/fogFilter.ts`)
 * e o requisito "no escuro" (`lib/luzNaFicha.ts`) leem. Escuro é "Cena
 * escura" ou o período Noite da cena (`periodoDaCena`); num ponto, também
 * dentro de uma Sala escura (`salaEscura`). O TEMA do ambiente (Escuro,
 * Noite) é só cor, decisão do mestre de 17/11/2026 (`lib/temasDoAmbiente.ts`):
 * não entra aqui, e o balão do tema diz isso.
 */
export function cenaNoEscuro(map: Pick<MapData, 'dark'>, periodo: Periodo): boolean {
  return map.dark === true || periodo === 'noite'
}

/** "Sala escura" que vale: marcada, não escondida pelo mestre e com polígono. */
export function salaEscura(regiao: Pick<Region, 'room' | 'hidden' | 'points'>): boolean {
  return regiao.room?.dark === true && regiao.hidden !== true && regiao.points.length >= 3
}

/**
 * Quanto sobra do raio de visão à noite na cena SEM `visaoPorPeriodo.noite`
 * (a regra do relógio antigo, "noite = metade da visão").
 */
export const VISAO_DA_NOITE = 0.5

/**
 * O raio de visão (px de mundo) no período da cena. `raio` é a visão cheia de
 * quem olha nesta cena (com o fator dele); `fator` é o fator de visão do
 * jogador, que vale também nas casas do período.
 *  - dia: a cheia, sempre;
 *  - tarde/noite com `visaoPorPeriodo` da cena: as casas do período x casa x
 *    fator, nunca acima da cheia (0 apaga a visão);
 *  - sem o campo (ou com valor torto, relido aqui porque o mapa pode vir cru):
 *    noite = metade da cheia, tarde = a cheia.
 * Sem `cena`, só a regra de antes (quem não tem o mapa à mão).
 */
export function raioNoPeriodo(raio: number, periodo: Periodo, cena?: Pick<MapData, 'visaoPorPeriodo' | 'grid'>, fator = 1): number {
  if (periodo === PERIODO_PADRAO) return raio
  const semCampo = periodo === 'noite' ? Math.round(raio * VISAO_DA_NOITE) : raio
  const campo: unknown = cena?.visaoPorPeriodo
  const casas = ehObjeto(campo) ? casasDeVisao(campo[periodo]) : undefined
  if (cena === undefined || casas === undefined) return semCampo
  const px = casas * cena.grid * fator
  return Number.isFinite(px) && px >= 0 ? Math.min(raio, px) : semCampo
}

/**
 * O CAMINHO DE VOLTA de `raioNoPeriodo`: a visão cheia do DIA de quem, nesta
 * cena e neste período, enxerga `raio` px. É o que o recorte do host tem à mão
 * (ele recebe o raio já no período) para limitar a luz dos objetos ao que o
 * jogador veria de dia (`lib/luzDoFogo.ts`, o teto).
 *  - dia: o próprio raio;
 *  - sem `visaoPorPeriodo` do período: noite = o dobro (a noite é metade), tarde = o raio;
 *  - com as casas do período E "Visão nesta cena": as casas do raio dão o fator
 *    do jogador, e a cheia é a visão da cena vezes ele (nunca abaixo do raio);
 *  - com as casas do período e SEM "Visão nesta cena": a cheia é o raio de base
 *    do jogador, que o recorte não conhece. Vale a regra de sempre do período
 *    (noite = o dobro). É a única conta aproximada: pode passar da cheia de
 *    verdade se o mestre pôs a noite acima da metade dela.
 */
export function visaoCheiaDoDia(raio: number, periodo: Periodo, cena: Pick<MapData, 'visaoPorPeriodo' | 'visionCells' | 'grid'>): number {
  if (!(raio > 0) || periodo === PERIODO_PADRAO) return raio
  const pelaRegraDeSempre = periodo === 'noite' ? raio / VISAO_DA_NOITE : raio
  const campo: unknown = cena.visaoPorPeriodo
  const casasDoPeriodo = ehObjeto(campo) ? casasDeVisao(campo[periodo]) : undefined
  const casasDaCena = readSceneVisionCells(cena.visionCells)
  if (casasDoPeriodo === undefined || casasDoPeriodo === 0 || casasDaCena === undefined) return pelaRegraDeSempre
  const fator = raio / (casasDoPeriodo * cena.grid)
  const cheia = casasDaCena * cena.grid * fator
  return Number.isFinite(cheia) ? Math.max(raio, cheia) : pelaRegraDeSempre
}

// ───────────────────────────────────────────────────────────────────────────
// Tinta de ambiente por período (configurável por cena)
// ───────────────────────────────────────────────────────────────────────────

/** A tinta resolvida: o que o render usa. */
export interface Ambiente {
  cor: string
  forca: number
}

/** Os períodos que a cena configura (tinta e visão): o dia é sempre o de sempre. */
const PERIODOS_CONFIGURAVEIS: readonly Exclude<Periodo, 'dia'>[] = ['tarde', 'noite']

/**
 * As cores aprovadas pelo usuário (24/10/2026): dia sem tinta; tarde âmbar a
 * 60%; noite azul-ardósia a 85%.
 */
export const AMBIENTE_PADRAO: Readonly<Record<Periodo, Readonly<Ambiente>>> = {
  dia: { cor: '#ffffff', forca: 0 },
  tarde: { cor: '#f2b071', forca: 0.6 },
  noite: { cor: '#465a92', forca: 0.85 },
}

/** O que da cena dá a tinta de cada período. */
export type CenaComTinta = Pick<MapData, 'ambientePorPeriodo' | 'cidade' | 'estiloDasCasas'>

const COR_HEX = /^#[0-9a-f]{6}$/i

function corValida(valor: unknown): string | undefined {
  return typeof valor === 'string' && COR_HEX.test(valor) ? valor : undefined
}

/** Força finita grampeada em 0..1; o que não é número (ou é NaN/infinito) volta `undefined`. */
function forcaGrampeada(valor: unknown): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  return Math.min(1, Math.max(0, valor))
}

/**
 * A tinta desta cena no período: o campo da cena por cima do padrão. Força
 * fora de 0..1 é grampeada; cor que não é `#rrggbb` cai no padrão; o dia
 * devolve sempre o padrão dele (força 0). A cor padrão é a da cidade da cena
 * (`regras/luz/corDaHora.ts`); sem cidade, ou sem o campo, a aprovada.
 */
export function ambienteDoPeriodo(map: CenaComTinta, periodo: Periodo): Ambiente {
  const padrao = AMBIENTE_PADRAO[periodo]
  if (periodo === 'dia') return { ...padrao }
  // `?.`: cena sem o campo, ou sem este período, é o caso comum — usa o padrão.
  const daCena: AmbienteDoPeriodo | undefined = map.ambientePorPeriodo?.[periodo]
  return {
    cor: corValida(daCena?.cor) ?? corNaHora(periodo, padrao.cor, corDaHoraDaCena(map)),
    forca: forcaGrampeada(daCena?.forca) ?? padrao.forca,
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

// ───────────────────────────────────────────────────────────────────────────
// O que o jogador recebe (`snapshot.luz`)
// ───────────────────────────────────────────────────────────────────────────

/**
 * A PASSAGEM DA LUZ no fio (22/12/2026, item 13): o anoitecer que anda aos poucos. Vai o TOM de onde a luz vem, nunca o
 * nome do período de antes.
 */
export interface PassagemDaLuz {
  /** Dia = `{ cor: '#ffffff', forca: 0, fatorDaLuz: 0 }`. */
  de: { cor: string; forca: number; fatorDaLuz: number }
  /** Quanto já passou no mestre quando a mensagem saiu, e a duração inteira, em ms (1 a 20000). */
  andadoMs: number
  duraMs: number
  /** Só na página: quando chegou (`agoraDosRitmos`). Nunca vem da rede. */
  chegouEm?: number
}

/** O que entra na conta da luz além do período: a troca em curso (item 13) e o céu do calendário (item 44). */
export interface ExtrasDaLuz {
  passagem?: PassagemDoPeriodo | null
  ceu?: CeuDaHora | null
}

/**
 * O período como o jogador o recebe: o da cena DELE e a tinta desse período.
 * Nunca as marcas da cena (`externa`, `periodoFixo`), a tinta dos outros
 * períodos, nem o período de outra cena.
 */
export interface LuzDoJogador extends Ambiente {
  periodo: Periodo
  /**
   * TEMA DO AMBIENTE: quanto da força de cada luz do mapa entra (o do tema,
   * `ambienteComTema`). Ausente = o do período (`LUZ_POR_PERIODO`): só sai
   * quando o piso dele tem tema, e o snapshot sem tema fica igual ao de antes.
   */
  fatorDaLuz?: number
  /** A troca de período em curso nesta cena. Ausente = a luz já está no lugar. */
  passagem?: PassagemDaLuz
  /** Hora SOLAR, 0 a 24, para a sombra: 6 = nascer, 18 = pôr. Só em cena externa que segue o calendário; nunca o minuto nem a estação. */
  horaSolar?: number
}

/** Quanto da força de cada luz entra em cada período: à tarde a luz só tira o laranja (protótipo L4a). */
export const LUZ_POR_PERIODO: Readonly<Record<Periodo, number>> = { dia: 0, tarde: 0.3, noite: 1 }

/** A luz desta cena na hora do calendário (item 44): entre o dia, a tarde e a noite DELA, com o claro da lua. */
export function ambienteDaHora(map: CenaComTinta, ceu: CeuDaHora): AmbienteComTema {
  return misturarPelaHora(ceu, { tarde: ambienteDoPeriodo(map, 'tarde'), noite: ambienteDoPeriodo(map, 'noite') }, LUZ_POR_PERIODO)
}

/**
 * `snapshot.luz` desta cena com a sessão em `sessao`, no piso `piso` do
 * jogador. Sem tema: `null` (o campo nem sai, e o snapshot fica igual ao de
 * antes da Luz) quando o mestre não tem período ou quando a cena está de dia —
 * dia não tem tinta. Com tema no piso (o dele, senão o do mapa): a cor e a
 * força do tema no lugar das do período, e o fator das luzes, até de dia.
 * Com calendário (`extras.ceu`, item 44): a tinta é a da hora, e sai até de dia, com a `horaSolar`. A `passagem` (item 13)
 * é da frente A2 e ainda não muda nada.
 */
export function luzParaJogador(
  map: CenaComTinta & Pick<MapData, 'externa' | 'periodoFixo' | 'tema' | 'temasDosPisos'>,
  sessao: PeriodoLido | null,
  piso = 0,
  extras?: ExtrasDaLuz,
): LuzDoJogador | null {
  const tema = temaDoPiso(map, piso)
  const ceu = extras?.ceu ?? null
  if (ceu !== null) {
    // Sai até de dia: a sombra da jogadora anda com a hora solar o dia inteiro.
    const { cor, forca, fatorDaLuz } = ambienteComTema(ambienteDaHora(map, ceu), tema)
    return { periodo: periodoDaCena(map, sessao), cor, forca, fatorDaLuz, horaSolar: ceu.hora }
  }
  if (tema === undefined || tema.id === 'normal') {
    if (sessao === null) return null
    const periodo = periodoDaCena(map, sessao)
    if (periodo === PERIODO_PADRAO) return null
    const { cor, forca } = ambienteDoPeriodo(map, periodo)
    return { periodo, cor, forca }
  }
  const periodo = periodoDaCena(map, sessao)
  const { cor, forca, fatorDaLuz } = ambienteComTema({ ...ambienteDoPeriodo(map, periodo), fatorDaLuz: LUZ_POR_PERIODO[periodo] }, tema)
  return { periodo, cor, forca, fatorDaLuz }
}

/** O branco: a tinta de quem não tem tinta (força 0), no período da cena. */
const SEM_TINTA: Readonly<Ambiente> = { cor: '#ffffff', forca: 0 }

/**
 * TERRENO ALTO com TEMA: a tinta do piso de baixo, para a vista dele lá de
 * cima, só quando ela é OUTRA que a do piso do jogador (cada piso no seu
 * tema). Igual: `undefined`, e a vista de baixo usa a do jogador, como antes.
 * Sem tinta embaixo e com tinta em cima: o branco (força 0).
 */
export function luzDoPisoDeBaixo(
  map: CenaComTinta & Pick<MapData, 'externa' | 'periodoFixo' | 'tema' | 'temasDosPisos'>,
  sessao: PeriodoLido | null,
  piso: number,
  ceu: CeuDaHora | null = null,
): LuzDoJogador | undefined {
  const daqui = luzParaJogador(map, sessao, piso, { ceu })
  const deBaixo = luzParaJogador(map, sessao, piso - 1, { ceu })
  if (mesmaLuz(daqui, deBaixo)) return undefined
  return deBaixo ?? { periodo: periodoDaCena(map, sessao), ...SEM_TINTA }
}

function mesmaLuz(a: LuzDoJogador | null, b: LuzDoJogador | null): boolean {
  if (a === null || b === null) return a === b
  return a.periodo === b.periodo && a.cor === b.cor && a.forca === b.forca && a.fatorDaLuz === b.fatorDaLuz && a.horaSolar === b.horaSolar
}

const PASSAGEM_MAXIMA_MS = 20_000
const HORAS_DO_DIA = 24

/** A passagem que chegou; torta = sem passagem, e a luz vale parada no lugar. `agora` marca quando ela chegou. */
function lerPassagemDaLuz(valor: unknown, agora: number): PassagemDaLuz | undefined {
  if (!ehObjeto(valor) || !ehObjeto(valor.de)) return undefined
  const { andadoMs, duraMs } = valor
  const cor = corValida(valor.de.cor)
  const { forca, fatorDaLuz } = valor.de
  if (cor === undefined || !entre0e1(forca) || !entre0e1(fatorDaLuz)) return undefined
  if (typeof duraMs !== 'number' || !(duraMs >= 1 && duraMs <= PASSAGEM_MAXIMA_MS)) return undefined
  if (typeof andadoMs !== 'number' || !(andadoMs >= 0 && andadoMs <= duraMs)) return undefined
  return { de: { cor, forca, fatorDaLuz }, andadoMs, duraMs, chegouEm: agora }
}

/**
 * `snapshot.luz` como chegou da rede, só com os campos conhecidos. `null` =
 * fora da forma (período que não é tarde/noite/dia, cor fora de `#rrggbb`,
 * força ou fator das luzes fora de 0..1): quem lê recusa a mensagem inteira.
 * A `passagem` e a `horaSolar` tortas saem sozinhas: o mapa nunca some por elas.
 */
export function lerLuzDoJogador(valor: unknown, agora: number = agoraDosRitmos()): LuzDoJogador | null {
  if (!ehObjeto(valor)) return null
  const periodo = PERIODOS.find((p) => p === valor.periodo)
  const cor = corValida(valor.cor)
  const { forca, fatorDaLuz } = valor
  if (periodo === undefined || cor === undefined) return null
  if (!entre0e1(forca)) return null
  if (fatorDaLuz !== undefined && !entre0e1(fatorDaLuz)) return null
  const passagem = lerPassagemDaLuz(valor.passagem, agora)
  const { horaSolar } = valor
  return {
    periodo,
    cor,
    forca,
    ...(fatorDaLuz === undefined ? {} : { fatorDaLuz }),
    ...(passagem === undefined ? {} : { passagem }),
    ...(typeof horaSolar === 'number' && horaSolar >= 0 && horaSolar <= HORAS_DO_DIA ? { horaSolar } : {}),
  }
}

function entre0e1(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1
}

function lerAmbienteDoPeriodo(valor: unknown): AmbienteDoPeriodo | undefined {
  if (!ehObjeto(valor)) return undefined
  const cor = corValida(valor.cor)
  const forca = forcaGrampeada(valor.forca)
  if (cor === undefined && forca === undefined) return undefined
  return { ...(cor === undefined ? {} : { cor }), ...(forca === undefined ? {} : { forca }) }
}

/**
 * `ambientePorPeriodo` de arquivo: só tarde e noite, cor `#rrggbb` e força
 * grampeada em 0..1. Parte torta sai; nada que preste volta `undefined` (o
 * mapa fica sem a chave).
 */
export function lerAmbientePorPeriodo(valor: unknown): MapData['ambientePorPeriodo'] {
  if (!ehObjeto(valor)) return undefined
  const lido: NonNullable<MapData['ambientePorPeriodo']> = {}
  for (const periodo of PERIODOS_CONFIGURAVEIS) {
    const ambiente = lerAmbienteDoPeriodo(valor[periodo])
    if (ambiente !== undefined) lido[periodo] = ambiente
  }
  return Object.keys(lido).length === 0 ? undefined : lido
}

/** Raio de um período em casas: inteiro de 0 (a noite que apaga a visão) até o teto da "Visão nesta cena". */
function casasDeVisao(valor: unknown): number | undefined {
  if (typeof valor !== 'number' || !Number.isInteger(valor)) return undefined
  return valor >= 0 && valor <= SCENE_VISION_CELLS_MAX ? valor : undefined
}

/**
 * `visaoPorPeriodo` de arquivo: só tarde e noite, inteiro de 0 a
 * `SCENE_VISION_CELLS_MAX` casas. Parte torta sai; nada que preste volta
 * `undefined` (o mapa fica sem a chave).
 */
export function lerVisaoPorPeriodo(valor: unknown): MapData['visaoPorPeriodo'] {
  if (!ehObjeto(valor)) return undefined
  const lido: NonNullable<MapData['visaoPorPeriodo']> = {}
  for (const periodo of PERIODOS_CONFIGURAVEIS) {
    const casas = casasDeVisao(valor[periodo])
    if (casas !== undefined) lido[periodo] = casas
  }
  return Object.keys(lido).length === 0 ? undefined : lido
}

// ───────────────────────────────────────────────────────────────────────────
// Painel "Ambiente da cena" (Luz L4c): o que o mestre grava na cena
// ───────────────────────────────────────────────────────────────────────────

/** Os períodos que a cena ajusta (tinta e visão). */
export type PeriodoConfiguravel = Exclude<Periodo, 'dia'>
export const PERIODOS_AJUSTAVEIS: readonly PeriodoConfiguravel[] = PERIODOS_CONFIGURAVEIS

type AmbientesDaCena = NonNullable<MapData['ambientePorPeriodo']>
type VisoesDaCena = NonNullable<MapData['visaoPorPeriodo']>

/**
 * "Período fixo" da cena: ela fica sempre neste período (vence `externa`).
 * `undefined` ("Nenhum") tira o campo; o mesmo valor devolve o mesmo mapa.
 */
export function comPeriodoFixo(map: MapData, periodo: Periodo | undefined): MapData {
  if (periodo === undefined) {
    if (!('periodoFixo' in map)) return map
    const { periodoFixo: _livre, ...rest } = map
    return rest
  }
  return map.periodoFixo === periodo ? map : { ...map, periodoFixo: periodo }
}

/** `ambientePorPeriodo` na ordem do arquivo (tarde, noite); vazio tira a chave. */
function comAmbientes(map: MapData, valores: AmbientesDaCena): MapData {
  const { tarde, noite } = valores
  if (tarde !== undefined || noite !== undefined) return { ...map, ambientePorPeriodo: { ...(tarde === undefined ? {} : { tarde }), ...(noite === undefined ? {} : { noite }) } }
  if (!('ambientePorPeriodo' in map)) return map
  const { ambientePorPeriodo: _semTinta, ...rest } = map
  return rest
}

/** `visaoPorPeriodo` na ordem do arquivo (tarde, noite); vazio tira a chave. */
function comVisoes(map: MapData, valores: VisoesDaCena): MapData {
  const { tarde, noite } = valores
  if (tarde !== undefined || noite !== undefined) return { ...map, visaoPorPeriodo: { ...(tarde === undefined ? {} : { tarde }), ...(noite === undefined ? {} : { noite }) } }
  if (!('visaoPorPeriodo' in map)) return map
  const { visaoPorPeriodo: _semVisao, ...rest } = map
  return rest
}

/** O objeto por período sem a entrada de `periodo`. */
function semOPeriodo<T>(valores: { tarde?: T; noite?: T }, periodo: PeriodoConfiguravel): { tarde?: T; noite?: T } {
  if (periodo === 'tarde') {
    const { tarde: _fora, ...rest } = valores
    return rest
  }
  const { noite: _fora, ...rest } = valores
  return rest
}

/**
 * Cor e/ou força da tinta de um período da cena. Força fora de 0..1 é
 * grampeada; força que não é número e cor fora de `#rrggbb` não mudam nada.
 * O mesmo valor devolve o mesmo mapa (sem passo de desfazer à toa).
 */
export function comAmbienteDoPeriodo(map: MapData, periodo: PeriodoConfiguravel, patch: AmbienteDoPeriodo): MapData {
  const atual = lerAmbientePorPeriodo(map.ambientePorPeriodo) ?? {}
  const antes = atual[periodo]
  let cor = antes?.cor
  let forca = antes?.forca
  if (patch.cor !== undefined) {
    cor = corValida(patch.cor)
    if (cor === undefined) return map
  }
  if (patch.forca !== undefined) {
    forca = forcaGrampeada(patch.forca)
    if (forca === undefined) return map
  }
  if (cor === antes?.cor && forca === antes?.forca) return map
  return comAmbientes(map, { ...atual, [periodo]: { ...(cor === undefined ? {} : { cor }), ...(forca === undefined ? {} : { forca }) } })
}

/**
 * Visão de um período em casas (0 a `SCENE_VISION_CELLS_MAX`; 0 apaga a
 * visão). `undefined` volta à regra de sempre (noite = metade) e tira o
 * campo; fração, negativo e acima do teto não mudam nada.
 */
export function comVisaoDoPeriodo(map: MapData, periodo: PeriodoConfiguravel, casas: number | undefined): MapData {
  const atual = lerVisaoPorPeriodo(map.visaoPorPeriodo) ?? {}
  if (atual[periodo] === casas) return map
  if (casas === undefined) return comVisoes(map, semOPeriodo(atual, periodo))
  const valida = casasDeVisao(casas)
  return valida === undefined ? map : comVisoes(map, { ...atual, [periodo]: valida })
}

/** "Voltar ao padrão" de um período: tira a tinta e a visão dele (o outro período fica). */
export function semAjusteDoPeriodo(map: MapData, periodo: PeriodoConfiguravel): MapData {
  if (!periodoAjustado(map, periodo)) return map
  const semTinta = comAmbientes(map, semOPeriodo(lerAmbientePorPeriodo(map.ambientePorPeriodo) ?? {}, periodo))
  return comVisoes(semTinta, semOPeriodo(lerVisaoPorPeriodo(map.visaoPorPeriodo) ?? {}, periodo))
}

/** O período tem algo próprio da cena (tinta ou visão): "Voltar ao padrão" tem o que fazer. */
export function periodoAjustado(map: Pick<MapData, 'ambientePorPeriodo' | 'visaoPorPeriodo'>, periodo: PeriodoConfiguravel): boolean {
  return lerAmbientePorPeriodo(map.ambientePorPeriodo)?.[periodo] !== undefined || lerVisaoPorPeriodo(map.visaoPorPeriodo)?.[periodo] !== undefined
}

/** Visão de um período como a cena a guarda (`undefined` = a regra de sempre). */
export function visaoDoPeriodo(map: Pick<MapData, 'visaoPorPeriodo'>, periodo: PeriodoConfiguravel): number | undefined {
  return lerVisaoPorPeriodo(map.visaoPorPeriodo)?.[periodo]
}

export type IdDoAtalhoDaNoite = 'noite-leve' | 'noite-fechada' | 'escuridao-total'

export interface AtalhoDaNoite extends Ambiente {
  id: IdDoAtalhoDaNoite
  rotulo: string
  /** Visão da noite em casas; `undefined` = a regra de sempre (metade da visão da cena). */
  visao: number | undefined
  /** O porquê, dito ao mestre no balão do botão. */
  dica: string
}

/**
 * Os três atalhos da noite (Luz L4c), do mais claro ao mais escuro:
 *  - Noite leve: a cor aprovada a 50% e a visão de sempre (metade), para dar
 *    clima de noite sem esconder o mapa do jogo;
 *  - Noite fechada: a noite aprovada no protótipo (85%) e 3 casas de visão,
 *    menos que o alcance do lampião (3,5): longe da luz, só o vizinho;
 *  - Escuridão total: tinta cheia quase preta e visão 0 (a noite que apaga a
 *    visão, pedido D7): o jogador não vê nada, nem o claro dos lampiões (L2).
 */
export const ATALHOS_DA_NOITE: readonly AtalhoDaNoite[] = [
  { id: 'noite-leve', rotulo: 'Noite leve', cor: AMBIENTE_PADRAO.noite.cor, forca: 0.5, visao: undefined, dica: 'Tinta a 50% e a visão de sempre (metade): clima de noite sem esconder o mapa.' },
  { id: 'noite-fechada', rotulo: 'Noite fechada', cor: AMBIENTE_PADRAO.noite.cor, forca: AMBIENTE_PADRAO.noite.forca, visao: 3, dica: 'Tinta a 85% e 3 casas de visão: longe de um lampião, só o vizinho.' },
  { id: 'escuridao-total', rotulo: 'Escuridão total', cor: '#10131f', forca: 1, visao: 0, dica: 'Tinta cheia e visão 0: o jogador não vê nada, nem o claro dos lampiões.' },
]

/** Aplica um atalho na noite da cena (tinta e visão de uma vez); a tarde fica como está. */
export function comAtalhoDaNoite(map: MapData, id: IdDoAtalhoDaNoite): MapData {
  const atalho = ATALHOS_DA_NOITE.find((a) => a.id === id)
  if (atalho === undefined) return map
  return comVisaoDoPeriodo(comAmbienteDoPeriodo(map, 'noite', { cor: atalho.cor, forca: atalho.forca }), 'noite', atalho.visao)
}

/** O atalho com que a noite da cena casa agora (tinta e visão), se algum. */
export function atalhoDaNoiteAtual(map: CenaComTinta & Pick<MapData, 'visaoPorPeriodo'>): IdDoAtalhoDaNoite | undefined {
  const { cor, forca } = ambienteDoPeriodo(map, 'noite')
  const visao = visaoDoPeriodo(map, 'noite')
  return ATALHOS_DA_NOITE.find((a) => a.cor.toLowerCase() === cor.toLowerCase() && a.forca === forca && a.visao === visao)?.id
}

// ───────────────────────────────────────────────────────────────────────────
// Luz que acende sozinha (Luz L3): `Light.acesaEm`
// ───────────────────────────────────────────────────────────────────────────

/**
 * `Light.acesaEm` de arquivo ou rede: a lista de períodos, sem repetição e na
 * ordem dia, tarde, noite ('manha' do relógio antigo vira 'dia'). Lista com
 * qualquer item torto, ou o que não é lista, volta `undefined` INTEIRO: a luz
 * volta a ser a de sempre (acesa), nunca "nunca acesa" por engano.
 */
export function lerAcesaEm(valor: unknown): Periodo[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const lidos = new Set<Periodo>()
  for (const item of valor) {
    const periodo = lerPeriodo(item)
    if (periodo === undefined) return undefined
    lidos.add(periodo)
  }
  return PERIODOS.filter((periodo) => lidos.has(periodo))
}

/** Cena interior (D1): sem `periodoFixo` legível e sem a marca `externa`. Ignora a troca de período. */
export function cenaInterior(cena: Pick<MapData, 'externa' | 'periodoFixo'>): boolean {
  return cena.externa !== true && lerPeriodo(cena.periodoFixo) === undefined
}

/**
 * A luz está acesa nesta cena com a sessão em `sessao` (o período da cena sai
 * de `periodoDaCena`; sessão ausente = dia)? A ordem da regra:
 *  1. `apagada` vence (apagada na mão ou pelo estado);
 *  2. `porEstado` vence: a luz que obedece a um estado não acende nem apaga
 *     sozinha (o efeito do estado já está gravado em `apagada`);
 *  3. cena interior ignora a troca (D1): acesa, como sempre;
 *  4. `acesaEm` ausente ou torto (relido aqui: o mapa pode vir cru) = sempre
 *     acesa; senão, acesa só nos períodos da lista (`[]` = nunca).
 */
export function luzAcesaNoPeriodo(
  luz: Pick<Light, 'apagada' | 'porEstado' | 'acesaEm'>,
  cena: Pick<MapData, 'externa' | 'periodoFixo'>,
  sessao: PeriodoLido | null | undefined,
): boolean {
  if (luz.apagada === true) return false
  if (luz.porEstado !== undefined || cenaInterior(cena)) return true
  const acesaEm = lerAcesaEm(luz.acesaEm)
  return acesaEm === undefined || acesaEm.includes(periodoDaCena(cena, sessao))
}

/**
 * "Acesa em" escolhido no painel da luz. Os três períodos tiram o campo (a luz
 * volta igual à de antes, byte a byte no arquivo); nenhum grava `[]`. Luz que
 * já está assim volta o MESMO objeto (sem passo de desfazer à toa).
 */
export function comAcesaEm(luz: Light, periodos: readonly Periodo[]): Light {
  const escolhidos = PERIODOS.filter((periodo) => periodos.includes(periodo))
  const atual = lerAcesaEm(luz.acesaEm)
  if (escolhidos.length === PERIODOS.length) {
    if (!('acesaEm' in luz)) return luz
    const { acesaEm: _sempreAcesa, ...semCampo } = luz
    return semCampo
  }
  if (atual !== undefined && atual.length === escolhidos.length && atual.every((periodo, i) => periodo === escolhidos[i])) return luz
  return { ...luz, acesaEm: escolhidos }
}
