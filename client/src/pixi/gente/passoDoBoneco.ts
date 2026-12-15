/**
 * O PASSO DO BONECO (R1.3 da rotina de NPC): o balanço do corpo da gente de fundo enquanto anda. Conta pura, sem
 * Pixi: a camada (`camadaDaGente.ts`) chama a cada quadro e o teste amostra a cada 0,1 s sem desenhar nada.
 *
 * A base é a do protótipo aprovado (`docs/design/imersao/rotina/arte.js`, `figurante`): o corpo gira até 0,07 rad e
 * sobe até 0,03 casa, num ritmo de 9 rad/s, com a fase de cada um. O que o programa faz a mais:
 * - o balanço ENTRA e SAI macio (cerca de 0,2 s), em vez de pular de cheio para zero quando a pessoa para;
 * - o ritmo segue a velocidade: quem foge de um susto (4 casas/s) dá passos mais curtos e rápidos, e balança um pouco
 *   mais; quem anda devagar, mais devagar. A fase é acumulada, então trocar de ritmo não dá tranco;
 * - o corpo pende um nada para o lado em que anda;
 * - a força vem da área (`AreaDeGente.balanco`, liga e desliga com valor), pela aparência no fio;
 * - com "Menos movimento" (a preferência do computador), nada balança nem pende: o corpo fica parado e só desliza.
 */

/** O protótipo: 0,07 rad de giro, 0,03 casa de subida e 9 rad/s, a 1,2 casa/s (a velocidade do figurante). */
export const GIRO_DO_BALANCO = 0.07
export const SUBIDA_DO_BALANCO_CASAS = 0.03
export const RITMO_DO_BALANCO = 9
export const VELOCIDADE_DE_REFERENCIA = 1.2
/** O ritmo fica entre estas vezes o do protótipo (raiz da velocidade: o passo também fica mais longo). */
const RITMO_MINIMO = 0.75
const RITMO_MAXIMO = 1.8
/** Correndo (até 4 casas/s), o balanço cresce até 30%. */
const VELOCIDADE_DA_CORRIDA = 4
const BALANCO_A_MAIS_NA_CORRIDA = 0.3
/** O quanto o corpo pende para o lado em que anda (rad), cheio a partir desta velocidade de lado (casas/s). */
const PENDE_MAXIMO = 0.04
const PENDE_CHEIO_A = 2.5
/** O balanço entra e sai numa curva exponencial (ease-out): 63% em `ENTRA_MS`, 95% em 3 vezes isso. */
export const ENTRA_MS = 70
export const SAI_MS = 80
/** Abaixo disto o balanço conta como parado (a camada desliga o relógio). */
export const AMPLITUDE_PARADA = 0.002

export interface PassoVivo {
  /** A fase do balanço (rad), acumulada. */
  fase: number
  /** De 0 (parado) a 1 (andando a cheio). */
  amplitude: number
}

export interface PoseDoPasso {
  /** O giro do corpo (rad). */
  readonly giro: number
  /** Quanto o corpo sobe (casas). */
  readonly subida: number
}

export interface MovimentoDoQuadro {
  /** Milissegundos desde o último quadro. */
  readonly dtMs: number
  /** Está andando agora (deslizando entre dois pontos). */
  readonly andando: boolean
  /** Velocidade (casas/s) e a parte dela para o lado (+ = direita). */
  readonly velocidade: number
  readonly velocidadeX: number
  /** A força da área (0 a 1,5; 0 = sem balanço). */
  readonly forca: number
  /** "Menos movimento". */
  readonly calmo: boolean
}

export function novoPasso(fase: number): PassoVivo {
  return { fase, amplitude: 0 }
}

/** O ritmo (rad/s) para uma velocidade (casas/s). */
export function ritmoDoPasso(velocidade: number): number {
  const v = Number.isFinite(velocidade) && velocidade > 0 ? velocidade : VELOCIDADE_DE_REFERENCIA
  return RITMO_DO_BALANCO * Math.min(RITMO_MAXIMO, Math.max(RITMO_MINIMO, Math.sqrt(v / VELOCIDADE_DE_REFERENCIA)))
}

/** Anda um quadro: muda a fase e a amplitude no lugar e devolve a pose. */
export function passoNoQuadro(p: PassoVivo, m: MovimentoDoQuadro): PoseDoPasso {
  if (m.calmo || m.forca <= 0) {
    p.amplitude = 0
    return { giro: 0, subida: 0 }
  }
  const dt = Math.max(0, Math.min(m.dtMs, 250))
  const alvo = m.andando ? 1 : 0
  const constante = alvo > p.amplitude ? ENTRA_MS : SAI_MS
  p.amplitude += (alvo - p.amplitude) * (1 - Math.exp(-dt / constante))
  if (p.amplitude < AMPLITUDE_PARADA && alvo === 0) p.amplitude = 0
  if (m.andando) p.fase = (p.fase + (ritmoDoPasso(m.velocidade) * dt) / 1000) % (Math.PI * 200)
  const corrida = Math.min(1, Math.max(0, (m.velocidade - VELOCIDADE_DE_REFERENCIA) / (VELOCIDADE_DA_CORRIDA - VELOCIDADE_DE_REFERENCIA)))
  const cheio = p.amplitude * m.forca * (1 + BALANCO_A_MAIS_NA_CORRIDA * corrida)
  const onda = Math.sin(p.fase)
  const pende = PENDE_MAXIMO * Math.max(-1, Math.min(1, m.velocidadeX / PENDE_CHEIO_A)) * p.amplitude
  return { giro: onda * GIRO_DO_BALANCO * cheio + pende, subida: Math.abs(onda) * SUBIDA_DO_BALANCO_CASAS * cheio }
}
