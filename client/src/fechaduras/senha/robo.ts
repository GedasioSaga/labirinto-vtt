import { criarRoboDeGente, type PartidaDoRobo, type RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import {
  apagar,
  avancar,
  confirmar,
  criarPartida,
  limpar,
  modoDaTecla,
  responder,
  simularOHost,
  teclar,
  terminou,
  trocarModo,
  visorDe,
  type FaseDaSenha,
  type ModoDoTeclado,
  type PartidaDaSenha,
  type PassoDaSenha,
} from './logica'

/**
 * O ROBÔ DE SENHA (regra global de teste de jogos, camada 1): joga a
 * `logica.ts` como gente, sem tela. Lê a dica, acha cada tecla depois de uma
 * reação de ~250 ms (a letra, no teclado ABC, demora mais), às vezes erra a
 * tecla (a vizinha) ou aperta duas vezes, às vezes para no meio para olhar o
 * papel. Percebe o erro como o visor deixa: no Fácil vê a tecla, no Normal e
 * no Difícil só conta os pontos. O host é simulado com a mesma conferência
 * do host de verdade (`simularOHost`).
 *
 * O relógio anda em passos de 10 ms, como os quadros de uma tela.
 */

const PASSO_MS = 10
/** Ler a dica e lembrar a senha antes da primeira tecla. */
const LER_MS = 500
const LER_VARIA_MS = 700
/** Achar a tecla depois de decidir: no 123 é perto; no ABC, 26 teclas. */
const ACHAR_NUMERO_MS = 120
const ACHAR_LETRA_MS = 260
/** Multiplica a chance de erro de gente (12%) por tecla: ~3,6% num número, ~5,4% numa letra. */
const FATOR_DE_ERRO_NUMERO = 0.3
const FATOR_DE_ERRO_LETRA = 0.45
/** Do erro de digitação, quanto é apertar duas vezes (o resto é a tecla vizinha). */
const PARTE_DOBRADA = 0.35
/** O segundo toque da tecla dobrada: reflexo do dedo, não reação. */
const TOQUE_DOBRADO_MS = 70
/** Perceber o erro antes do OK: no Fácil vê a tecla; no Normal e no Difícil só conta os pontos. */
const PERCEBE_TROCADA: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 0.9, normal: 0.1, dificil: 0.1 }
const PERCEBE_DOBRADA: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 0.95, normal: 0.6, dificil: 0.6 }
/** Às vezes para no meio para olhar o papel (~3% por tecla), de 1,5 a 6 s. */
const FATOR_DE_PAUSA = 0.25
const PAUSA_MIN_MS = 1500
const PAUSA_VARIA_MS = 4500
/** Ida e volta da tentativa até o host, na LAN. */
const IDA_E_VOLTA_MS = 60
/** Quem não sabe a senha desiste depois de tantas tentativas. */
const DESISTE_APOS = 8
/** Teto de segurança das voltas do laço. */
const TETO_DE_VOLTAS = 200

/** O teclado 123 na tela: a posição (coluna, linha) de cada número, para a tecla vizinha. */
const POSICAO_DO_NUMERO: Readonly<Record<string, readonly [number, number]>> = {
  '1': [0, 0], '2': [1, 0], '3': [2, 0],
  '4': [0, 1], '5': [1, 1], '6': [2, 1],
  '7': [0, 2], '8': [1, 2], '9': [2, 2],
  '0': [1, 3],
}
/** O teclado ABC tem 7 colunas. */
const COLUNAS_DAS_LETRAS = 7

function vizinhas(tecla: string): string[] {
  const pos = POSICAO_DO_NUMERO[tecla]
  if (pos !== undefined) {
    return Object.entries(POSICAO_DO_NUMERO)
      .filter(([, [c, l]]) => Math.abs(c - pos[0]) + Math.abs(l - pos[1]) === 1)
      .map(([numero]) => numero)
  }
  const i = tecla.charCodeAt(0) - 65
  const perto = [i - 1, i + 1, i - COLUNAS_DAS_LETRAS, i + COLUNAS_DAS_LETRAS].filter((j) => j >= 0 && j < 26 && (Math.abs(j - i) !== 1 || Math.floor(j / COLUNAS_DAS_LETRAS) === Math.floor(i / COLUNAS_DAS_LETRAS)))
  return perto.map((j) => String.fromCharCode(65 + j))
}

export interface AmostraDaSenha {
  /** Segundos de jogo. */
  t: number
  fase: FaseDaSenha
  /** Caracteres no visor. */
  tamanho: number
  /** O visor mostra um caractere (não só pontos)? */
  revelado: boolean
  modo: ModoDoTeclado
  erros: number
  passos: number
  /** ms desde a última tecla. */
  ociosoMs: number
}

export interface OpcoesDoRoboDaSenha {
  /** A senha que a pessoa acha que é. Ausente = a certa (a da porta). */
  lembra?: string
}

interface Jogo {
  p: PartidaDaSenha
  fechadura: Fechadura
  dificuldade: DificuldadeDaFechadura
  aoPasso?: (p: PartidaDaSenha) => void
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

function fazer(jogo: Jogo, passo: PassoDaSenha): void {
  jogo.p = passo.partida
}

/** Digita a senha toda. `recomecar` = o visor esvaziou no meio (Limpar ou o Difícil esqueceu): começa de novo. */
function digitarTudo(jogo: Jogo, gente: RoboDeGente, senha: string): 'pronto' | 'recomecar' {
  const chars = [...senha.toUpperCase()]
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    if (gente.errou(FATOR_DE_PAUSA)) andar(jogo, PAUSA_MIN_MS + gente.sortear() * PAUSA_VARIA_MS)
    const modo = modoDaTecla(c)
    if (jogo.p.modo !== modo) {
      andar(jogo, gente.reacao())
      fazer(jogo, trocarModo(jogo.p, modo))
    }
    andar(jogo, gente.reacao() + (modo === 'letras' ? ACHAR_LETRA_MS : ACHAR_NUMERO_MS))
    // O visor esvaziou enquanto procurava (o Difícil esqueceu): vê e recomeça.
    if (jogo.p.entrada.length < i) {
      andar(jogo, gente.reacao())
      return 'recomecar'
    }
    if (!gente.errou(modo === 'letras' ? FATOR_DE_ERRO_LETRA : FATOR_DE_ERRO_NUMERO)) {
      fazer(jogo, teclar(jogo.p, c))
      continue
    }
    const dobrou = gente.sortear() < PARTE_DOBRADA
    if (dobrou) {
      fazer(jogo, teclar(jogo.p, c))
      andar(jogo, TOQUE_DOBRADO_MS)
      fazer(jogo, teclar(jogo.p, c))
    } else {
      const perto = vizinhas(c)
      fazer(jogo, teclar(jogo.p, perto[Math.floor(gente.sortear() * perto.length)] ?? c))
    }
    const percebe = (dobrou ? PERCEBE_DOBRADA : PERCEBE_TROCADA)[jogo.dificuldade]
    if (gente.sortear() >= percebe) continue
    andar(jogo, gente.reacao())
    if (!jogo.p.config.apagaUm) {
      // Difícil: sem apagar um, limpa tudo e recomeça.
      fazer(jogo, limpar(jogo.p))
      return 'recomecar'
    }
    fazer(jogo, apagar(jogo.p))
    if (!dobrou) {
      andar(jogo, gente.reacao() + (modo === 'letras' ? ACHAR_LETRA_MS : ACHAR_NUMERO_MS))
      fazer(jogo, teclar(jogo.p, c))
    }
  }
  return 'pronto'
}

function jogar(fechadura: Fechadura, gente: RoboDeGente, opcoes: OpcoesDoRoboDaSenha, aoPasso?: (p: PartidaDaSenha) => void): { resultado: PartidaDoRobo; partida: PartidaDaSenha } {
  const lembra = opcoes.lembra ?? fechadura.senha ?? ''
  const jogo: Jogo = { p: criarPartida(fechadura), fechadura, dificuldade: fechadura.dificuldade, aoPasso }
  andar(jogo, LER_MS + gente.sortear() * LER_VARIA_MS)
  let tentativas = 0
  for (let volta = 0; volta < TETO_DE_VOLTAS && !terminou(jogo.p) && tentativas < DESISTE_APOS && lembra !== ''; volta++) {
    // Leu o NEGADO: reage e digita de novo.
    if (jogo.p.fase === 'negado') andar(jogo, gente.reacao())
    if (digitarTudo(jogo, gente, lembra) === 'recomecar') continue
    andar(jogo, gente.reacao())
    const enviado = confirmar(jogo.p)
    fazer(jogo, enviado)
    if (enviado.tentativa === null) continue
    tentativas += 1
    andar(jogo, IDA_E_VOLTA_MS)
    const host = simularOHost(jogo.fechadura, enviado.tentativa)
    jogo.fechadura = host.fechadura
    fazer(jogo, responder(jogo.p, host.resposta))
    jogo.aoPasso?.(jogo.p)
  }
  const p = jogo.p
  return { resultado: { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos: p.passos, erros: p.erros }, partida: p }
}

export function jogarSenha(fechadura: Fechadura, gente: RoboDeGente, opcoes: OpcoesDoRoboDaSenha = {}): PartidaDoRobo {
  return jogar(fechadura, gente, opcoes).resultado
}

export const ROBO: RoboDaFechadura | null = (fechadura, gente) => jogarSenha(fechadura, gente)

/** O gráfico do estado (camada 2): uma partida do robô, amostrada a cada 0,1 s do relógio do jogo, sem tela. */
export function amostrarPartida(fechadura: Fechadura, semente: number, opcoes: OpcoesDoRoboDaSenha = {}): { amostras: AmostraDaSenha[]; partida: PartidaDaSenha; resultado: PartidaDoRobo } {
  const amostras: AmostraDaSenha[] = []
  let proxima = 0
  const anotar = (p: PartidaDaSenha): void => {
    const visor = visorDe(p)
    amostras.push({
      t: Math.round(proxima) / 1000,
      fase: p.fase,
      tamanho: p.entrada.length,
      revelado: visor.tipo === 'entrada' && visor.simbolos.some((s) => s !== '•'),
      modo: p.modo,
      erros: p.erros,
      passos: p.passos,
      ociosoMs: p.tempoMs - p.ultimaTeclaMs,
    })
    proxima += 100
  }
  const amostrar = (p: PartidaDaSenha): void => {
    while (p.tempoMs >= proxima - 1e-9) anotar(p)
  }
  const { resultado, partida } = jogar(fechadura, criarRoboDeGente({ semente }), opcoes, amostrar)
  // O fim (abriu, travou) acontece entre dois quadros e o relógio para: o quadro seguinte mostra o estado final.
  if (terminou(partida)) anotar(partida)
  return { amostras, partida, resultado }
}
