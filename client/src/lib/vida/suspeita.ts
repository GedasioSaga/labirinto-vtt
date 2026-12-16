import type { EstranhaQuem } from '../../types/mapa/vida'
import { ABERTURA_DO_CONE_GRAUS, ALCANCE_DO_CONE_CASAS } from './cones'
import { virar } from './tipos'

/**
 * A SUSPEITA (R3.2 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §3, "Olhos"): cada guarda tem uma
 * suspeita de 0 a 100 para cada jogador. O cone é o do R0.3: 80 graus e 9 casas, parando em parede e porta fechada.
 *
 * | Onde está o jogador | Parado, enche em | Cada casa andada soma |
 * |---|---|---|
 * | Até metade do alcance | 3 s | 9 |
 * | Da metade até a borda | 10 s | 2 |
 * | Fora do cone, atrás de parede ou de porta fechada | não enche | 0 |
 *
 * - Conta o caminho, não só a chegada: cada casa andada à vista soma. Parado conta no máximo 4 s (a conversa na mesa
 *   não pune ninguém), salvo colado no guarda (até 2,5 casas).
 * - Multiplicam: devagar 0,5 (até 4 casas em 3 s; parado também, como no protótipo); escuro sem luz própria 0,3; no
 *   meio de gente 0,4; Atenção 0,6, 1 ou 1,5. Arisco e cena em alerta não somam: vale o maior.
 * - Quem ele estranha é escolha do mestre: qualquer jogador, ou só quem está em área proibida.
 * - Só flagra quem podia vê-lo: com o guarda fora da tela do jogador, a suspeita para em 99.
 * - Sem ver por 2 s, cai 12 por segundo.
 *
 * Os números são os do protótipo aprovado (`vida.js`, `cfg.susp`). Puro: o estado entra e sai; quem roda o relógio é
 * `stores/vidaStore.ts` (por `olhosNaCena.ts`). A suspeita nunca vai ao jogador.
 */

export const SUSPEITA = {
  /** Parado até a metade do alcance, enche em tantos segundos. */
  pertoS: 3,
  /** Parado da metade à borda, enche em tantos segundos. */
  longeS: 10,
  /** Cada casa andada até a metade do alcance soma isto. */
  passoPerto: 9,
  /** Cada casa andada da metade à borda soma isto. */
  passoLonge: 2,
  /** Parado conta no máximo tantos segundos. */
  tetoParadoS: 4,
  /** Colado no guarda (casas): o teto do parado não vale. */
  coladoCasas: 2.5,
  /** Tão perto (casas) que ele percebe de costas: o cone não importa. */
  encostadoCasas: 1.1,
  /** Devagar: até tantas casas em 3 s (com a folga do protótipo, 0,2). */
  devagarAteCasas: 4.2,
  devagar: 0.5,
  escuro: 0.3,
  gente: 0.4,
  /** O guarda arisco (`OuvidosDoGuarda.ariscoAte`). */
  arisco: 1.5,
  /** O multiplicador do que esconde o jogador fica entre estes dois (antes da Atenção e do alerta). */
  menorMultiplicador: 0.1,
  maiorMultiplicador: 2,
  /** Sem ver por tantos segundos, a suspeita começa a cair... */
  esperaS: 2,
  /** ...tanto por segundo. */
  caiPorS: 12,
  /** Com o guarda fora da tela do jogador, a suspeita para aqui: só flagra quem podia vê-lo. */
  foraDaTela: 99,
  cheia: 100,
  /** Chegou aqui: ele estranha ("?", para e vira). Abaixo de `rearma`, pode estranhar de novo. */
  estranha: 30,
  rearma: 12,
} as const

export const ATENCAO = { distraido: 0.6, normal: 1, esperto: 1.5 } as const
export type AtencaoDoGuarda = keyof typeof ATENCAO

/** O nível da cena (R4.3): alerta e arisco não somam, vale o maior. */
export const ALERTA_DA_CENA = { calmo: 1, atento: 1.5, cacada: 2 } as const
export type NivelDaCena = keyof typeof ALERTA_DA_CENA

/** O que o guarda sabe de um jogador. */
export interface SuspeitaDeUm {
  valor: number
  /** Quanto tempo ela ficou parada à vista desde o último passo ou a última aproximação (s). */
  paradoS: number
  /** A distância (casas) de quando o relógio do parado começou; `null` = ele não a vê. */
  refD: number | null
  /** Quando ele a viu por último (ms). */
  vistoEm: number
  /** Já estranhou desde a última vez que a suspeita baixou de `rearma`. */
  estranhou: boolean
  /**
   * Já estranhou: estranha DE NOVO quando a suspeita chegar aqui (o `limiar` do protótipo, `estranhaDeNovoEm` de
   * `guarda.ts`: a de quando estranhou + 20, até 95). Ausente: só depois de baixar de `rearma`.
   */
  limiar?: number
}

export const SUSPEITA_ZERO: SuspeitaDeUm = { valor: 0, paradoS: 0, refD: null, vistoEm: Number.NEGATIVE_INFINITY, estranhou: false }

/** Um ponto em casas (o guarda olha para `ang`, radianos, 0 = leste). */
export interface NoChao {
  x: number
  y: number
}

/**
 * A distância (casas) do guarda ao jogador se ele está no cone: até 9 casas, dentro dos 80 graus (encostado, o cone
 * não importa) e com a linha livre (`linhaLivre`: sem parede nem porta fechada no meio). `null` = não vê.
 */
export function distanciaNoCone(guarda: NoChao, ang: number, jogador: NoChao, linhaLivre: boolean): number | null {
  const d = Math.hypot(jogador.x - guarda.x, jogador.y - guarda.y)
  if (d > ALCANCE_DO_CONE_CASAS) return null
  const metadeDoCone = (ABERTURA_DO_CONE_GRAUS * Math.PI) / 360
  if (d > SUSPEITA.encostadoCasas && Math.abs(virar(ang, Math.atan2(jogador.y - guarda.y, jogador.x - guarda.x))) > metadeDoCone) return null
  return linhaLivre ? d : null
}

/** O que esconde (ou entrega) o jogador agora. */
export interface ComoEleEsta {
  /** Casas andadas nos últimos 3 s (o caminho, não só a chegada). */
  casasEm3s: number
  /** No escuro, sem luz própria nem lanterna perto. */
  noEscuro: boolean
  /** No meio de gente (3 figurantes ou mais colados). */
  naGente: boolean
  /** O multiplicador do canto do olho (`cantoDoOlho` de `guarda.ts`). Ausente: 1. */
  cantoDoOlho?: number
}

export interface AjustesDoOlhar {
  atencao: AtencaoDoGuarda
  arisco: boolean
  alerta: NivelDaCena
}

/** O multiplicador da suspeita: o que esconde o jogador (entre 0,1 e 2), vezes a Atenção, vezes o maior entre arisco e alerta. */
export function multiplicadorDaSuspeita(j: ComoEleEsta, a: AjustesDoOlhar): number {
  let k = 1
  if (j.casasEm3s <= SUSPEITA.devagarAteCasas) k *= SUSPEITA.devagar
  if (j.noEscuro) k *= SUSPEITA.escuro
  if (j.naGente) k *= SUSPEITA.gente
  if (j.cantoDoOlho !== undefined) k *= j.cantoDoOlho
  k = Math.max(SUSPEITA.menorMultiplicador, Math.min(SUSPEITA.maiorMultiplicador, k))
  return k * ATENCAO[a.atencao] * Math.max(a.arisco ? SUSPEITA.arisco : 1, ALERTA_DA_CENA[a.alerta])
}

/** O ganho de um tique, antes do multiplicador: andando, por casa; parado, pelo tempo. */
export function ganhoDaSuspeita(dCasas: number, andouCasas: number, dtS: number): number {
  const perto = dCasas <= ALCANCE_DO_CONE_CASAS / 2
  if (andouCasas > 0) return andouCasas * (perto ? SUSPEITA.passoPerto : SUSPEITA.passoLonge)
  return (dtS * SUSPEITA.cheia) / (perto ? SUSPEITA.pertoS : SUSPEITA.longeS)
}

/** O guarda estranha este jogador? Com "só em área proibida", só quem está numa. */
export function deveEstranhar(estranha: EstranhaQuem, emAreaProibida: boolean): boolean {
  return estranha === 'todos' || emAreaProibida
}

export interface EntradaDaSuspeita {
  /** A distância no cone (`distanciaNoCone`); `null` = ele não a vê. */
  dCasas: number | null
  /** Casas que ela andou neste tique. */
  andouCasas: number
  como: ComoEleEsta
  ajustes: AjustesDoOlhar
  estranha: EstranhaQuem
  emAreaProibida: boolean
  /** Ela vê o guarda (o guarda está na tela dela). Sem isso, a suspeita para em 99. */
  veOGuarda: boolean
  dtMs: number
  agora: number
}

/** Um tique da suspeita de um guarda sobre um jogador. */
export function passoDaSuspeita(antes: SuspeitaDeUm, e: EntradaDaSuspeita): SuspeitaDeUm {
  const dtS = e.dtMs / 1000
  const ve = e.dCasas !== null && deveEstranhar(e.estranha, e.emAreaProibida)
  if (!ve || e.dCasas === null) {
    const semVer = (e.agora - antes.vistoEm) / 1000 > SUSPEITA.esperaS
    const valor = semVer ? Math.max(0, antes.valor - SUSPEITA.caiPorS * dtS) : antes.valor
    return { ...antes, valor, refD: semVer ? null : antes.refD, estranhou: antes.estranhou && valor >= SUSPEITA.rearma }
  }
  const d = e.dCasas
  // Andou, ou chegou mais de uma casa mais perto: o relógio do parado começa de novo.
  const recomeca = antes.refD === null || d < antes.refD - 1 || e.andouCasas > 0
  const paradoAntes = recomeca ? 0 : antes.paradoS
  let ganho = 0
  let paradoS = paradoAntes
  if (e.andouCasas > 0) ganho = ganhoDaSuspeita(d, e.andouCasas, dtS)
  else if (d <= SUSPEITA.coladoCasas || paradoAntes < SUSPEITA.tetoParadoS) {
    // O pedaço do tique que ainda cabe nos 4 s do parado (colado, cabe tudo).
    const cabe = d <= SUSPEITA.coladoCasas ? dtS : Math.min(dtS, SUSPEITA.tetoParadoS - paradoAntes)
    ganho = ganhoDaSuspeita(d, 0, cabe)
    paradoS = paradoAntes + cabe
  }
  const teto = e.veOGuarda ? SUSPEITA.cheia : SUSPEITA.foraDaTela
  const valor = Math.min(teto, antes.valor + ganho * multiplicadorDaSuspeita(e.como, e.ajustes))
  return { ...antes, valor: Math.max(valor, Math.min(antes.valor, teto)), paradoS, refD: recomeca ? d : (antes.refD ?? d), vistoEm: e.agora, estranhou: antes.estranhou && valor >= SUSPEITA.rearma }
}

/** A suspeita passou agora do ponto de estranhar: a primeira vez aos 30, ou de novo ao chegar ao `limiar` (o protótipo). */
export function acabouDeEstranhar(antes: SuspeitaDeUm, depois: SuspeitaDeUm): boolean {
  if (!antes.estranhou) return depois.valor >= SUSPEITA.estranha
  return antes.limiar !== undefined && depois.valor >= antes.limiar
}
