import { criarRoboDeGente, REACAO_MINIMA_MS, type PartidaDoRobo, type RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import {
  avancar,
  criarPartida,
  EMBALO,
  msAteOClique,
  msAteONumero,
  NUMEROS_NO_DISCO,
  segurar,
  sentidoDaVez,
  soltar,
  terminou,
  type FaseDoCofre,
  type ModoDeGirar,
  type PartidaDoCofre,
  type Sentido,
} from './logica'

/**
 * O ROBÔ DO COFRE DE DISCO (regra global de teste de jogos, camada 1): joga a
 * `logica.ts` como gente, sem tela, com as setas (o motor).
 *
 * - Antes de cada giro, uma reação de ~250 ms; às vezes (erro de gente) aperta
 *   primeiro a seta do lado errado e perde mais uma reação.
 * - O número é escondido: na 1ª passada ele só sabe pelo clique, e solta
 *   depois de outra reação de ~250 ms. Às vezes hesita: +150 a 400 ms.
 * - Quem deixou o número escapar VIU onde o disco clicou (os números estão no
 *   disco). Na passada seguinte do mesmo número ele antecipa, como gente: mira
 *   soltar um pouco depois do número, com erro de ~60 ms para cada lado. Soltar
 *   cedo demais faz a roda soltar (perde meia volta, não a folga).
 * - Sem o clique (21/12/2026): ele SABE a combinação (faz o papel de quem leu
 *   a dica), espera a roda pegar e mira soltar quando a marca passar pelo
 *   número, com o mesmo erro de ~60 ms; às vezes hesita e passa. Às cegas
 *   (`semDica`), para em números ao acaso.
 *
 * O relógio anda em passos de 5 ms, como os quadros de uma tela.
 */

const PASSO_MS = 5
/** A hesitação do erro de gente, somada à reação. */
const HESITACAO_MIN_MS = 150
const HESITACAO_VARIA_MS = 250
/** Chance de apertar a seta do lado errado (fator sobre a chance base de erro). */
const FATOR_DA_CONTRAMAO = 0.5
/** Antecipando: mira soltar nesta fração da janela depois do clique, com este erro (desvio, ms). */
const MIRA_DA_ANTECIPACAO = 0.45
const ERRO_DA_ANTECIPACAO_MS = 60
/** Teto de segurança do laço (nenhuma partida passa de 90 s de jogo; antes do 1º giro o relógio não anda). */
const TETO_DE_PASSOS = 60_000

export interface AmostraDoCofre {
  /** Segundos de jogo. */
  t: number
  posicao: number
  giroTotal: number
  embalo: number
  janelaMs: number | null
  atual: number
  sentido: Sentido
  escapadas: number
  segurando: ModoDeGirar | null
  fase: FaseDoCofre
  toques: number
}

interface Jogo {
  p: PartidaDoCofre
  passos: number
  aoPasso?: (p: PartidaDoCofre) => void
}

function andar(jogo: Jogo, ms: number): void {
  let falta = ms
  while (falta > 0 && !terminou(jogo.p)) {
    const passo = Math.min(PASSO_MS, falta)
    jogo.p = avancar(jogo.p, passo).partida
    falta -= passo
    jogo.aoPasso?.(jogo.p)
  }
}

/** Anda de passo em passo até `pare` (ou o fim). */
function andarAte(jogo: Jogo, pare: (p: PartidaDoCofre) => boolean): void {
  for (let i = 0; i < TETO_DE_PASSOS && !terminou(jogo.p) && !pare(jogo.p); i++) andar(jogo, PASSO_MS)
}

/** Antes do 1º giro o relógio não anda: a reação de abertura só conta depois (como na tela, que liga o relógio no toque). */
function esperar(jogo: Jogo, ms: number): void {
  if (jogo.p.comecou) andar(jogo, ms)
}

export interface OpcoesDoRoboDoCofre {
  /** Sem o clique: às cegas, sem ter lido a dica. Para em números ao acaso (a prova de que só a dica abre). */
  semDica?: boolean
}

function jogar(fechadura: Fechadura, gente: RoboDeGente, aoPasso?: (p: PartidaDoCofre) => void, opcoes: OpcoesDoRoboDoCofre = {}): { resultado: PartidaDoRobo; partida: PartidaDoCofre } {
  // A combinação sai do próprio robô: a mesma semente de gente dá o mesmo cofre.
  const jogo: Jogo = { p: criarPartida(fechadura, Math.floor(gente.sortear() * 2 ** 31)), passos: 0, aoPasso }
  const erros = jogo.p.clica ? jogarComClique(jogo, gente) : jogarSemClique(jogo, gente, opcoes.semDica === true)
  const p = jogo.p
  return { resultado: { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos: jogo.passos, erros }, partida: p }
}

/** Antes de cada giro, a reação; às vezes aperta primeiro a seta do lado errado e perde mais uma reação. Devolve se errou o lado. */
function segurarOLadoDaVez(jogo: Jogo, gente: RoboDeGente): boolean {
  esperar(jogo, gente.reacao())
  if (terminou(jogo.p)) return false
  const sentido = sentidoDaVez(jogo.p)
  let errou = false
  if (gente.errou(FATOR_DA_CONTRAMAO)) {
    jogo.p = segurar(jogo.p, sentido === 'horario' ? 'anti' : 'horario').partida
    jogo.passos += 1
    errou = true
    esperar(jogo, gente.reacao())
    if (terminou(jogo.p)) return errou
  }
  jogo.p = segurar(jogo.p, sentido).partida
  jogo.passos += 1
  return errou
}

/**
 * Sem o clique: segura o lado da vez, espera a roda pegar (o anel enche) e mira soltar quando a marca passar
 * pelo número: o da dica, ou um ao acaso às cegas. Mira com o erro de gente; o número que chega antes de uma
 * reação ele deixa passar e pega na volta seguinte. Às vezes hesita e passa do número.
 */
function jogarSemClique(jogo: Jogo, gente: RoboDeGente, semDica: boolean): number {
  let erros = 0
  while (!terminou(jogo.p)) {
    if (segurarOLadoDaVez(jogo, gente)) erros += 1
    if (terminou(jogo.p)) break
    andarAte(jogo, (p) => p.embalo >= EMBALO || p.segurando === null)
    if (jogo.p.segurando === null) continue
    const numero = semDica ? Math.floor(gente.sortear() * NUMEROS_NO_DISCO) : jogo.p.combinacao[jogo.p.atual]
    const ate = msAteONumero(jogo.p, numero) ?? 0
    const voltaMs = (NUMEROS_NO_DISCO / jogo.p.config.velocidadeSemClique) * 1000
    let mira = gente.comRuido(ate < REACAO_MINIMA_MS ? ate + voltaMs : ate, ERRO_DA_ANTECIPACAO_MS)
    if (gente.errou()) {
      mira += HESITACAO_MIN_MS + gente.sortear() * HESITACAO_VARIA_MS
      erros += 1
    }
    andar(jogo, Math.max(0, mira))
    if (jogo.p.segurando !== null) jogo.p = soltar(jogo.p).partida
  }
  return erros
}

/** Com o clique (o jogo de sempre): na 1ª passada solta pelo clique; depois de ver o número escapar, antecipa. Devolve os erros. */
function jogarComClique(jogo: Jogo, gente: RoboDeGente): number {
  let erros = 0
  /** O número cujo clique ele já viu (escapou): na próxima passada, antecipa. */
  let viuOClique = -1
  while (!terminou(jogo.p)) {
    if (segurarOLadoDaVez(jogo, gente)) erros += 1
    if (terminou(jogo.p)) break
    const numero = jogo.p.atual
    if (viuOClique === numero) {
      // Antecipa: solta perto do número que viu, com erro de mira.
      const alvo = gente.comRuido(MIRA_DA_ANTECIPACAO * jogo.p.config.janelaMs, ERRO_DA_ANTECIPACAO_MS)
      if (alvo < 0) {
        andarAte(jogo, (p) => (msAteOClique(p) ?? 0) <= -alvo)
        erros += 1
      } else {
        andarAte(jogo, (p) => p.janelaMs !== null || p.segurando === null)
        andar(jogo, alvo)
      }
    } else {
      // Segura até ouvir o clique e solta depois de uma reação (às vezes hesita).
      andarAte(jogo, (p) => p.janelaMs !== null || p.segurando === null)
      if (jogo.p.segurando === null) continue
      let atraso = gente.reacao()
      if (gente.errou()) {
        atraso += HESITACAO_MIN_MS + gente.sortear() * HESITACAO_VARIA_MS
        erros += 1
      }
      const escapadasAntes = jogo.p.escapadas
      andar(jogo, atraso)
      if (jogo.p.escapadas > escapadasAntes) viuOClique = numero
    }
    if (jogo.p.segurando !== null) jogo.p = soltar(jogo.p).partida
  }
  return erros
}

export function jogarCofre(fechadura: Fechadura, gente: RoboDeGente, opcoes: OpcoesDoRoboDoCofre = {}): PartidaDoRobo {
  return jogar(fechadura, gente, undefined, opcoes).resultado
}

export const ROBO: RoboDaFechadura | null = jogarCofre

/** O gráfico do estado (camada 2): uma partida do robô, amostrada a cada 0,1 s do relógio do jogo, sem tela. */
export function amostrarPartida(fechadura: Fechadura, semente: number): { amostras: AmostraDoCofre[]; partida: PartidaDoCofre; resultado: PartidaDoRobo } {
  const amostras: AmostraDoCofre[] = []
  let proxima = 0
  const amostrar = (p: PartidaDoCofre): void => {
    while (p.comecou && p.tempoMs >= proxima - 1e-9) {
      amostras.push({
        t: Math.round(proxima) / 1000,
        posicao: p.posicao,
        giroTotal: p.giroTotal,
        embalo: p.embalo,
        janelaMs: p.janelaMs,
        atual: p.atual,
        sentido: sentidoDaVez(p),
        escapadas: p.escapadas,
        segurando: p.segurando,
        fase: p.fase,
        toques: p.toques,
      })
      proxima += 100
    }
  }
  const { resultado, partida } = jogar(fechadura, criarRoboDeGente({ semente }), amostrar)
  return { amostras, partida, resultado }
}
