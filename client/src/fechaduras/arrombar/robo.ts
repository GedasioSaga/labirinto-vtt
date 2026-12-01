import { criarRoboDeGente, type PartidaDoRobo, type RoboDeGente } from '../../lib/fechaduras/roboDeGente'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import type { RoboDaFechadura } from '../tipos'
import { avancar, criarPartida, empurrar, msAteOCentro, posicaoDoMarcador, terminou, zonaDaVez, type FaseDoArrombar, type PartidaDoArrombar } from './logica'

/**
 * O ROBÔ DE ARROMBAR (regra global de teste de jogos, camada 1): joga a
 * `logica.ts` como gente, sem tela. A zona e o marcador são VISÍVEIS, então
 * gente não reage ao marcador entrar (chegaria tarde): ela acompanha o vai e
 * volta e ANTECIPA o empurrão para quando o marcador passar no meio da zona.
 *
 * Como gente: antes do primeiro empurrão, olha uma ida do marcador; depois de
 * cada empurrão, só mira de novo depois do recuo E de uma reação de ~250 ms
 * (nunca abaixo de 150) mais um preparo para acompanhar a passada; o empurrão
 * sai com um erro de tempo de gente (~40 ms de desvio) e, às vezes (o erro de
 * gente), com o triplo disso: apressou ou atrasou.
 */

/** O desvio do tempo de quem antecipa um alvo que se move de forma previsível. */
const ERRO_DE_TEMPO_MS = 40
/** O erro de gente: o desvio vira o triplo (apressou, atrasou, piscou). */
const FATOR_DO_ERRO_GRANDE = 3
/** Quanto do marcador vindo ela precisa ver para mirar a passada. */
const PREPARO_MS = 160
/** Antes do primeiro empurrão ela olha o marcador ir e voltar uma vez. */
const OLHAR_ANTES_MS = 900
/** Passo do relógio no gráfico do estado: como os quadros de uma tela. */
const PASSO_MS = 5
/** Teto de segurança do laço. */
const TETO_DE_EMPURROES = 200

export interface AmostraDoArrombar {
  /** Segundos de jogo. */
  t: number
  marcador: number
  zonaIni: number
  zonaFim: number
  velocidade: number
  seguidos: number
  folegoGasto: number
  empurroes: number
  fase: FaseDoArrombar
}

/** Cada empurrão do robô, no instante em que saiu. */
export interface EmpurraoDoRobo {
  t: number
  marcador: number
  certo: boolean
}

interface Jogo {
  p: PartidaDoArrombar
  aoPasso?: (p: PartidaDoArrombar) => void
}

/** Anda `ms` no jogo. Com quem amostra, em passos de 5 ms; sem, de uma vez (a regra é exata em passo longo). */
function andar(jogo: Jogo, ms: number): void {
  if (jogo.aoPasso === undefined) {
    jogo.p = avancar(jogo.p, ms).partida
    return
  }
  let falta = ms
  while (falta > 0 && !terminou(jogo.p)) {
    const passo = Math.min(PASSO_MS, falta)
    jogo.p = avancar(jogo.p, passo).partida
    falta -= passo
    jogo.aoPasso(jogo.p)
  }
}

function jogar(fechadura: Fechadura, gente: RoboDeGente, aoPasso?: (p: PartidaDoArrombar) => void): { resultado: PartidaDoRobo; partida: PartidaDoArrombar } {
  // A semente das zonas sai do próprio robô: a mesma semente de gente dá a mesma porta.
  const jogo: Jogo = { p: criarPartida(fechadura, Math.floor(gente.sortear() * 2 ** 31)), aoPasso }
  let passos = 0
  let erros = 0
  andar(jogo, OLHAR_ANTES_MS + gente.reacao())
  for (let i = 0; i < TETO_DE_EMPURROES && !terminou(jogo.p); i++) {
    // Pronta para mirar: passou o recuo e ela reagiu ao que aconteceu (a zona nova, o marcador mais rápido).
    const prazo = Math.max(jogo.p.recuoMs, gente.reacao()) + PREPARO_MS
    const ate = msAteOCentro(jogo.p, prazo)
    const errouFeio = gente.errou()
    if (errouFeio) erros += 1
    const quando = Math.max(0, gente.comRuido(ate, ERRO_DE_TEMPO_MS * (errouFeio ? FATOR_DO_ERRO_GRANDE : 1)))
    andar(jogo, quando)
    if (terminou(jogo.p)) break
    jogo.p = empurrar(jogo.p).partida
    passos += 1
    jogo.aoPasso?.(jogo.p)
  }
  const p = jogo.p
  return { resultado: { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos, erros }, partida: p }
}

export function jogarArrombar(fechadura: Fechadura, gente: RoboDeGente): PartidaDoRobo {
  return jogar(fechadura, gente).resultado
}

export const ROBO: RoboDaFechadura | null = jogarArrombar

/** Teto de segurança do robô de ouvido, em ms de relógio (o jogo acaba muito antes, pelo limite). */
const TETO_DE_OUVIDO_MS = 10 * 60_000

/**
 * O ROBÔ DE OUVIDO (G3b das fechaduras: quem não vê também joga). Não olha a barra nem o marcador: só ouve os dois
 * rangidos da zona ('aviso' e 'quase', da `logica.ts`; a tela toca os sons 'zona' e 'quase'). Antes do primeiro
 * empurrão ouve uma contagem inteira (pega o ritmo); depois, a cada "um, dois", empurra no terceiro tempo, um
 * intervalo depois do segundo rangido, com o erro de quem acompanha um ritmo (o mesmo desvio de 40 ms de quem
 * antecipa o marcador vendo) e, às vezes (o erro de gente), com o triplo dele. Sem o primeiro rangido, espera a
 * próxima passada.
 */
export function jogarArrombarDeOuvido(fechadura: Fechadura, gente: RoboDeGente): PartidaDoRobo {
  let p = criarPartida(fechadura, Math.floor(gente.sortear() * 2 ** 31))
  let passos = 0
  let erros = 0
  let agora = 0
  let contagens = 0
  let ouviuUm: number | null = null
  let empurrarEm: number | null = null
  while (!terminou(p) && agora < TETO_DE_OUVIDO_MS) {
    if (empurrarEm !== null && agora >= empurrarEm) {
      p = empurrar(p).partida
      passos += 1
      empurrarEm = null
      continue
    }
    const passo = avancar(p, PASSO_MS)
    p = passo.partida
    agora += PASSO_MS
    if (passo.eventos.includes('aviso')) ouviuUm = agora
    if (!passo.eventos.includes('quase') || ouviuUm === null || empurrarEm !== null) continue
    const intervalo = agora - ouviuUm
    ouviuUm = null
    contagens += 1
    if (contagens === 1) continue
    const errouFeio = gente.errou()
    if (errouFeio) erros += 1
    empurrarEm = agora + Math.max(0, gente.comRuido(intervalo, ERRO_DE_TEMPO_MS * (errouFeio ? FATOR_DO_ERRO_GRANDE : 1)))
  }
  return { venceu: p.fase === 'aberta', segundos: p.tempoMs / 1000, passos, erros }
}

/** O gráfico do estado (camada 2): uma partida do robô, amostrada a cada 0,1 s do relógio do jogo, sem tela. */
export function amostrarPartida(fechadura: Fechadura, semente: number): { amostras: AmostraDoArrombar[]; empurroes: EmpurraoDoRobo[]; partida: PartidaDoArrombar; resultado: PartidaDoRobo } {
  const amostras: AmostraDoArrombar[] = []
  const empurroes: EmpurraoDoRobo[] = []
  let proxima = 0
  const amostrar = (p: PartidaDoArrombar): void => {
    // O empurrão no instante exato (o marcador não anda no empurrar): o gráfico o marca onde aconteceu.
    if (p.empurroes > empurroes.length) empurroes.push({ t: p.tempoMs / 1000, marcador: posicaoDoMarcador(p), certo: p.ultimo === 'acertou' })
    while (p.comecou && p.tempoMs >= proxima - 1e-9) {
      const zona = zonaDaVez(p)
      amostras.push({ t: Math.round(proxima) / 1000, marcador: posicaoDoMarcador(p), zonaIni: zona.ini, zonaFim: zona.fim, velocidade: p.velocidade, seguidos: p.seguidos, folegoGasto: p.folegoGasto, empurroes: p.empurroes, fase: p.fase })
      proxima += 100
    }
  }
  const { resultado, partida } = jogar(fechadura, criarRoboDeGente({ semente }), amostrar)
  return { amostras, empurroes, partida, resultado }
}
