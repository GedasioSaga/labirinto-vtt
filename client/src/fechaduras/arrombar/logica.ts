import { geradorDaSemente, METAS_COM_RELOGIO } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { MetasDoTipo } from '../tipos'

/**
 * ARROMBAR (docs/design/fechaduras/PLANO.md, tipo 6; qualquer porta, sem
 * ferramenta): a regra pura do jogo, determinística pela semente (sem DOM).
 *
 * Um marcador vai e volta na barra de força. Na barra há uma zona, o ponto
 * fraco da porta. Empurrar com o marcador DENTRO da zona é um golpe certo;
 * os golpes certos precisam vir SEGUIDOS (3, ou 4 no Difícil). Cada golpe
 * certo acelera o marcador e muda a zona de lugar. Empurrar fora da zona gasta
 * um fôlego, zera os golpes seguidos e o marcador volta à velocidade de antes.
 * Sem fôlego, a tentativa falha (aí o host faz o barulho e o cansaço da porta).
 * Depois de cada empurrão há um recuo curto em que empurrar não faz nada.
 *
 * O marcador anda desde o começo (dá para ler o ritmo), mas o relógio só começa
 * no primeiro empurrão. Ao contrário do Lock pick e do Cofre, aqui o alvo é
 * VISÍVEL: é jogo de mira no tempo (antecipar o marcador), não de reflexo.
 */

export const METAS: MetasDoTipo = METAS_COM_RELOGIO

export interface ConfigDoArrombar {
  /** Golpes certos seguidos para a porta ceder. */
  golpes: number
  /** Velocidade do marcador, em larguras da barra por segundo (a barra vai de 0 a 1). */
  velocidade: number
  /** A largura da zona, em fração da barra. */
  zona: number
  /** Quantos empurrões fora da zona a ficha aguenta nesta tentativa. */
  folegoMax: number
  /** O relógio da tentativa (o mesmo "em até" das metas do plano). */
  limiteMs: number
}

/** Os números de cada dificuldade, ajustados pelo robô que joga como gente (logica.test.ts). */
export const CONFIG_DO_ARROMBAR: Readonly<Record<DificuldadeDaFechadura, ConfigDoArrombar>> = {
  facil: { golpes: 3, velocidade: 0.8, zona: 0.16, folegoMax: 3, limiteMs: 45_000 },
  normal: { golpes: 3, velocidade: 1, zona: 0.115, folegoMax: 2, limiteMs: 60_000 },
  dificil: { golpes: 4, velocidade: 1.2, zona: 0.115, folegoMax: 3, limiteMs: 90_000 },
}

/** Cada golpe certo seguido multiplica a velocidade do marcador por isto. */
export const ACELERA_POR_GOLPE = 1.1
/** O recuo depois de cada empurrão: o corpo volta, e empurrar não faz nada. */
export const RECUO_MS = 380
/** O teto do alargar (a ficha forte): no máximo 25% a mais de zona. */
export const ALARGAR_MAX = 0.25
/** O centro da zona sorteia entre estes pontos: longe da ponta, onde o marcador vira e ficaria o dobro do tempo dentro. */
const CENTRO_MIN = 0.22
const CENTRO_MAX = 0.78
/** A zona nova pula pelo menos isto da anterior, para se ver que mudou. */
const PULO_MIN = 0.16

export type FaseDoArrombar = 'pronto' | 'recuo' | 'aberta' | 'falhou'

export interface PartidaDoArrombar {
  config: ConfigDoArrombar
  /** A largura da zona já com o alargar. */
  largura: number
  /** O centro da zona de cada empurrão (o índice é `empurroes`). */
  centros: readonly number[]
  /** Onde o marcador está no vai e volta: de 0 a 2 (0 a 1 indo, 1 a 2 voltando). */
  percurso: number
  /** A velocidade de agora, em larguras por segundo. */
  velocidade: number
  /** Golpes certos seguidos. */
  seguidos: number
  folegoGasto: number
  empurroes: number
  fase: FaseDoArrombar
  /** Quanto falta do recuo. */
  recuoMs: number
  tempoMs: number
  comecou: boolean
  /** O último empurrão: certo, fora, ou nenhum ainda. */
  ultimo: 'acertou' | 'errou' | null
  motivo: 'folego' | 'tempo' | null
}

/** `aviso` e `quase`: a madeira range duas vezes, a zona vem aí (G3b; ver `PASSO_DO_RANGIDO_MS`). */
export type EventoDoArrombar = 'empurrou' | 'acertou' | 'errou' | 'abriu' | 'falhou' | 'aviso' | 'quase'

/**
 * O RANGIDO DA ZONA (G3b das fechaduras: quem não vê também joga). Reagir a um som só chega tarde (a zona dura 100 a
 * 200 ms e a reação de gente, ~250 ms com desvio de 50), então a madeira conta o tempo: range ('aviso') dois passos
 * antes de o marcador passar no meio da zona e range de novo, mais agudo ('quase'), um passo antes. Quem ouve empurra
 * no terceiro tempo, que não soa: "um, dois, JÁ". Range em toda passada, também antes do primeiro empurrão (é por ela
 * que quem não vê pega o ritmo), e não range quando o recuo ainda não terá acabado no meio da zona (não contaria).
 */
export const PASSO_DO_RANGIDO_MS = 250

export interface PassoDoArrombar {
  partida: PartidaDoArrombar
  eventos: EventoDoArrombar[]
}

export interface OpcoesDaPartida {
  /** A ficha forte: fração a mais de zona (0 a ALARGAR_MAX). A tela passa o `alargarDoAtributo` da ficha (`lib/fechaduras/atributo.ts`). */
  alargar?: number
}

/** Os centros das zonas: um por empurrão possível, cada um longe do anterior. */
function sortearCentros(config: ConfigDoArrombar, semente: number): number[] {
  const sortear = geradorDaSemente(semente)
  // O máximo de empurrões: antes de cada erro cabem golpes - 1 certos, e a porta cede no último.
  const total = (config.folegoMax + 1) * config.golpes + 1
  const centros: number[] = []
  for (let i = 0; i < total; i++) {
    let centro = CENTRO_MIN + sortear() * (CENTRO_MAX - CENTRO_MIN)
    const anterior = centros[i - 1]
    // Sorteia de novo (poucas vezes) se ficou perto demais da anterior; senão empurra para longe.
    for (let k = 0; k < 8 && anterior !== undefined && Math.abs(centro - anterior) < PULO_MIN; k++) centro = CENTRO_MIN + sortear() * (CENTRO_MAX - CENTRO_MIN)
    if (anterior !== undefined && Math.abs(centro - anterior) < PULO_MIN) centro = anterior < 0.5 ? Math.min(CENTRO_MAX, anterior + PULO_MIN) : Math.max(CENTRO_MIN, anterior - PULO_MIN)
    centros.push(centro)
  }
  return centros
}

export function criarPartida(fechadura: Fechadura, semente: number, opcoes: OpcoesDaPartida = {}): PartidaDoArrombar {
  const config = CONFIG_DO_ARROMBAR[fechadura.dificuldade]
  const alargar = 1 + Math.min(ALARGAR_MAX, Math.max(0, opcoes.alargar ?? 0))
  return {
    config,
    largura: config.zona * alargar,
    centros: sortearCentros(config, semente),
    percurso: 0,
    velocidade: config.velocidade,
    seguidos: 0,
    folegoGasto: 0,
    empurroes: 0,
    fase: 'pronto',
    recuoMs: 0,
    tempoMs: 0,
    comecou: false,
    ultimo: null,
    motivo: null,
  }
}

export function terminou(partida: PartidaDoArrombar): boolean {
  return partida.fase === 'aberta' || partida.fase === 'falhou'
}

/** Onde o marcador está na barra, de 0 (esquerda) a 1 (direita). */
export function posicaoDoMarcador(partida: PartidaDoArrombar): number {
  return partida.percurso <= 1 ? partida.percurso : 2 - partida.percurso
}

/** A zona da vez: o ponto fraco onde o empurrão conta. */
export function zonaDaVez(partida: PartidaDoArrombar): { centro: number; ini: number; fim: number } {
  const centro = partida.centros[Math.min(partida.empurroes, partida.centros.length - 1)]
  return { centro, ini: centro - partida.largura / 2, fim: centro + partida.largura / 2 }
}

export function dentroDaZona(partida: PartidaDoArrombar): boolean {
  const { ini, fim } = zonaDaVez(partida)
  const x = posicaoDoMarcador(partida)
  return x >= ini && x <= fim
}

/**
 * Quantos ms até o marcador passar pelo CENTRO da zona da vez, não antes de
 * `aPartirDeMs` (a velocidade de agora vale até o próximo empurrão). É o que o
 * robô mira, e o que a jornada não usa (ela lê a tela).
 */
export function msAteOCentro(partida: PartidaDoArrombar, aPartirDeMs = 0): number {
  const { centro } = zonaDaVez(partida)
  const v = partida.velocidade
  const minimo = (v * Math.max(0, aPartirDeMs)) / 1000
  const distancia = (alvo: number): number => {
    let d = (((alvo - partida.percurso) % 2) + 2) % 2
    while (d < minimo - 1e-12) d += 2
    return d
  }
  return (Math.min(distancia(centro), distancia(2 - centro)) / v) * 1000
}

/** Empurra a porta. Só vale com a ficha pronta (fora do recuo e antes do fim). */
export function empurrar(partida: PartidaDoArrombar): PassoDoArrombar {
  if (partida.fase !== 'pronto') return { partida, eventos: [] }
  const base = { ...partida, comecou: true, empurroes: partida.empurroes + 1 }
  if (dentroDaZona(partida)) {
    const seguidos = partida.seguidos + 1
    if (seguidos >= partida.config.golpes) {
      return { partida: { ...base, seguidos, fase: 'aberta', recuoMs: 0, ultimo: 'acertou', motivo: null }, eventos: ['empurrou', 'acertou', 'abriu'] }
    }
    const velocidade = partida.config.velocidade * ACELERA_POR_GOLPE ** seguidos
    return { partida: { ...base, seguidos, velocidade, fase: 'recuo', recuoMs: RECUO_MS, ultimo: 'acertou' }, eventos: ['empurrou', 'acertou'] }
  }
  const folegoGasto = partida.folegoGasto + 1
  const semFolego = folegoGasto >= partida.config.folegoMax
  const errou = { ...base, seguidos: 0, folegoGasto, velocidade: partida.config.velocidade, ultimo: 'errou' as const }
  if (semFolego) return { partida: { ...errou, fase: 'falhou', recuoMs: 0, motivo: 'folego' }, eventos: ['empurrou', 'errou', 'falhou'] }
  return { partida: { ...errou, fase: 'recuo', recuoMs: RECUO_MS }, eventos: ['empurrou', 'errou'] }
}

/** Os rangidos que soam neste passo: o tempo até o meio da zona cruzou um passo do rangido (2 = `aviso`, 1 = `quase`). */
function rangidos(faltavaAntes: number, falta: number, recuoMs: number): EventoDoArrombar[] {
  if (recuoMs >= falta) return []
  if (faltavaAntes > 2 * PASSO_DO_RANGIDO_MS && falta <= 2 * PASSO_DO_RANGIDO_MS) return ['aviso']
  if (faltavaAntes > PASSO_DO_RANGIDO_MS && falta <= PASSO_DO_RANGIDO_MS) return ['quase']
  return []
}

/** Anda `ms` no tempo do jogo: o marcador vai e volta, o recuo passa e, depois do primeiro empurrão, o relógio corre. */
export function avancar(partida: PartidaDoArrombar, ms: number): PassoDoArrombar {
  if (terminou(partida) || ms <= 0) return { partida, eventos: [] }
  const faltavaAntes = msAteOCentro(partida)
  const p: PartidaDoArrombar = { ...partida }
  // Depois do primeiro empurrão, o relógio não passa do limite: o jogo para no instante exato.
  const passo = p.comecou ? Math.min(ms, p.config.limiteMs - p.tempoMs) : ms
  p.percurso = (((p.percurso + (p.velocidade * passo) / 1000) % 2) + 2) % 2
  if (p.fase === 'recuo') {
    p.recuoMs = Math.max(0, p.recuoMs - passo)
    if (p.recuoMs === 0) p.fase = 'pronto'
  }
  const falta = msAteOCentro(p)
  const eventos = rangidos(faltavaAntes, falta, p.recuoMs)
  if (!p.comecou) return { partida: p, eventos }
  p.tempoMs += passo
  if (p.tempoMs >= p.config.limiteMs) {
    return { partida: { ...p, fase: 'falhou', recuoMs: 0, motivo: 'tempo' }, eventos: ['falhou'] }
  }
  return { partida: p, eventos }
}
