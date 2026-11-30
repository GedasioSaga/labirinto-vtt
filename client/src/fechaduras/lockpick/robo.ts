import { criarRoboDeGente, type PartidaDoRobo, type RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import { apertar, avancar, criarPartida, soltar, terminou, type FaseDoLockPick, type PartidaDoLockPick } from './logica'

/**
 * O ROBÔ DE LOCK PICK (regra global de teste de jogos, camada 1): joga a
 * `logica.ts` como gente, sem tela. Espera o pino ficar pronto, aperta depois
 * de uma reação, segura até o pino ESTALAR (o ponto é escondido: ele só sabe
 * quando ouve e vê) e solta depois de outra reação de ~250 ms. Às vezes
 * hesita (o erro de gente): a soltura atrasa de 150 a 400 ms.
 *
 * O relógio anda em passos de 5 ms, como os quadros de uma tela.
 */

const PASSO_MS = 5
/** A hesitação do erro de gente, somada à reação. */
const HESITACAO_MIN_MS = 150
const HESITACAO_VARIA_MS = 250
/** Teto de segurança do laço (nenhuma partida passa de 90 s de jogo; antes do 1º toque o relógio não anda). */
const TETO_DE_PASSOS = 60_000

export interface AmostraDoLockPick {
  /** Segundos de jogo. */
  t: number
  altura: number
  fase: FaseDoLockPick
  atual: number
  escorregoes: number
  noPonto: boolean
  toques: number
}

interface Jogo {
  p: PartidaDoLockPick
  passos: number
  aoPasso?: (p: PartidaDoLockPick) => void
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

/** Anda até a partida mudar como `pare` pede, de passo em passo. */
function andarAte(jogo: Jogo, pare: (p: PartidaDoLockPick) => boolean): void {
  for (let i = 0; i < TETO_DE_PASSOS && !terminou(jogo.p) && !pare(jogo.p); i++) andar(jogo, PASSO_MS)
}

function jogar(fechadura: Fechadura, gente: RoboDeGente, aoPasso?: (p: PartidaDoLockPick) => void): { resultado: PartidaDoRobo; partida: PartidaDoLockPick } {
  // A semente dos pinos sai do próprio robô: a mesma semente de gente dá a mesma fechadura.
  const jogo: Jogo = { p: criarPartida(fechadura, Math.floor(gente.sortear() * 2 ** 31)), passos: 0, aoPasso }
  let erros = 0
  while (!terminou(jogo.p)) {
    andarAte(jogo, (p) => p.fase === 'parado')
    if (terminou(jogo.p)) break
    andar(jogo, gente.reacao())
    if (terminou(jogo.p)) break
    jogo.p = apertar(jogo.p).partida
    jogo.passos += 1
    // Segura até ouvir o estalo (ou o pino cair).
    andarAte(jogo, (p) => p.noPonto || p.fase !== 'subindo')
    if (jogo.p.fase !== 'subindo') continue
    let atraso = gente.reacao()
    if (gente.errou()) {
      atraso += HESITACAO_MIN_MS + gente.sortear() * HESITACAO_VARIA_MS
      erros += 1
    }
    andar(jogo, atraso)
    if (jogo.p.fase === 'subindo') jogo.p = soltar(jogo.p).partida
  }
  const p = jogo.p
  return { resultado: { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos: jogo.passos, erros }, partida: p }
}

export function jogarLockPick(fechadura: Fechadura, gente: RoboDeGente): PartidaDoRobo {
  return jogar(fechadura, gente).resultado
}

export const ROBO: RoboDaFechadura | null = jogarLockPick

/** O gráfico do estado (camada 2): uma partida do robô, amostrada a cada 0,1 s do relógio do jogo, sem tela. */
export function amostrarPartida(fechadura: Fechadura, semente: number): { amostras: AmostraDoLockPick[]; partida: PartidaDoLockPick; resultado: PartidaDoRobo } {
  const amostras: AmostraDoLockPick[] = []
  let proxima = 0
  const amostrar = (p: PartidaDoLockPick): void => {
    while (p.comecou && p.tempoMs >= proxima - 1e-9) {
      amostras.push({ t: Math.round(proxima) / 1000, altura: p.altura, fase: p.fase, atual: p.atual, escorregoes: p.escorregoes, noPonto: p.noPonto, toques: p.toques })
      proxima += 100
    }
  }
  const { resultado, partida } = jogar(fechadura, criarRoboDeGente({ semente }), amostrar)
  return { amostras, partida, resultado }
}
