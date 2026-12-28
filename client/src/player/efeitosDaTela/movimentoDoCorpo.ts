/**
 * O CORPO NA TELA: o movimento da câmera, puro (tempo entra, deslocamento sai). Quem aplica é `corpoNaCamera.ts`;
 * o gráfico a cada 0,1 s das provas lê o mesmo número no `canvas.dataset.corpo`.
 *
 * Tetos (PLANO.md §2, "o balanço do bêbado pode enjoar"): o tremor do veneno vai a 6,5 px com a força inteira (3,5 a
 * 4 px na força 60), em arrepios curtos; o balanço vai a 12 px e 0,6° numa volta lenta (no máximo ~22 px/s). Com
 * movimento reduzido, nada se mexe (fica só a cor, na camada de DOM).
 */
import type { EfeitosDoCorpo } from '../../regras/corpoNaTela'

/** Quanto a câmera sai do lugar, em px de tela, e quanto gira, em radianos, em volta do centro da tela. */
export interface DeslocamentoDaCamera {
  dx: number
  dy: number
  rot: number
  /** O balanço do veículo anda menos de um ponto por quadro: encaixado no pixel, iria aos degraus. */
  semEncaixe?: true
}

export const CAMERA_PARADA: DeslocamentoDaCamera = Object.freeze({ dx: 0, dy: 0, rot: 0 })

/**
 * Conselho, volta 2 (15/12/2026): com 2 px a força 60 dava ~1 px, que ninguém via. 6,5 px leva o pico da força 60 a
 * 3,5-4 px na tela (medido por quadro no `e2e/corpo-na-tela.spec.ts`).
 */
export const TREMOR_MAX_PX = 6.5
/**
 * O arrepio do veneno: 0,9 s de tremor a cada 2 s (tremor contínuo cansa e some da atenção). Conselho, volta 2: a
 * cada 3,5 s, uma janela de 4 s via um arrepio só; a cada 2 s, qualquer janela de 4 s vê pelo menos 2.
 */
const ARREPIO_MS = 900
const ENTRE_ARREPIOS_MS = 2000
/**
 * O desenho do tremor, por eixo: um seno mais lento (peso 0,6) e um mais rápido (peso 0,4), em Hz que não são
 * múltiplos um do outro e com fases soltas (rad), para o tremor não repetir o desenho nem andar em diagonal.
 */
const PESO_DO_LENTO = 0.6
const PESO_DO_RAPIDO = 0.4
const HZ_LENTO_X = 7.3
const HZ_RAPIDO_X = 11.1
const FASE_RAPIDA_X = 1.3
const HZ_LENTO_Y = 8.7
const FASE_LENTA_Y = 0.7
const HZ_RAPIDO_Y = 12.9
const FASE_RAPIDA_Y = 2.1
const BALANCO_MAX_PX = 12
/** O oito deitado do balanço: na vertical, metade da largura e o dobro da frequência (é isso que desenha o oito), com fase solta (rad). */
const ALTURA_DO_OITO = 0.5
const VOLTAS_DO_OITO_EM_Y = 2
const FASE_DO_OITO = 0.6
const GIRO_MAX_RAD = (0.6 * Math.PI) / 180
const VOLTA_DO_BALANCO_MS = 3400
const VOLTA_DO_GIRO_MS = 4100
/** Abaixo disto (px ou rad) o deslocamento vale zero: a câmera para de verdade e o mundo volta ao pixel inteiro. */
const QUASE_NADA = 0.01
/** O giro tem a régua 100 vezes mais fina (0,0001 rad): no giro, 0,01 rad já é meio grau de mundo torto. */
const QUASE_NADA_NO_GIRO = QUASE_NADA / 100
/** A intensidade a menos disto do alvo já é o alvo: a aproximação termina em vez de andar para sempre. */
const PERTO_DO_ALVO = 0.002

const DOIS_PI = Math.PI * 2

/** A envoltória do arrepio: sobe e desce suave dentro dos 0,9 s, zero no resto da volta. */
export function envoltoriaDoArrepio(tMs: number): number {
  const fase = ((tMs % ENTRE_ARREPIOS_MS) + ENTRE_ARREPIOS_MS) % ENTRE_ARREPIOS_MS
  if (fase >= ARREPIO_MS) return 0
  const s = Math.sin((Math.PI * fase) / ARREPIO_MS)
  return s * s
}

/** O tremor do veneno: dois senos de frequência quebrada por eixo (não repete o desenho), até `TREMOR_MAX_PX`. */
export function tremorDoVeneno(verde: number, tMs: number): { dx: number; dy: number } {
  const amplitude = TREMOR_MAX_PX * verde * envoltoriaDoArrepio(tMs)
  if (amplitude === 0) return { dx: 0, dy: 0 }
  const t = tMs / 1000
  return {
    dx: amplitude * (PESO_DO_LENTO * Math.sin(DOIS_PI * HZ_LENTO_X * t) + PESO_DO_RAPIDO * Math.sin(DOIS_PI * HZ_RAPIDO_X * t + FASE_RAPIDA_X)),
    dy: amplitude * (PESO_DO_LENTO * Math.sin(DOIS_PI * HZ_LENTO_Y * t + FASE_LENTA_Y) + PESO_DO_RAPIDO * Math.sin(DOIS_PI * HZ_RAPIDO_Y * t + FASE_RAPIDA_Y)),
  }
}

/** O balanço do bêbado: um oito deitado lento, com um giro pequeno fora de fase. */
export function balancoDoBebado(balanco: number, tMs: number): DeslocamentoDaCamera {
  if (balanco === 0) return CAMERA_PARADA
  const volta = (DOIS_PI * tMs) / VOLTA_DO_BALANCO_MS
  return {
    dx: BALANCO_MAX_PX * balanco * Math.sin(volta),
    dy: ALTURA_DO_OITO * BALANCO_MAX_PX * balanco * Math.sin(VOLTAS_DO_OITO_EM_Y * volta + FASE_DO_OITO),
    rot: GIRO_MAX_RAD * balanco * Math.sin((DOIS_PI * tMs) / VOLTA_DO_GIRO_MS),
  }
}

function quaseZero(valor: number): number {
  return Math.abs(valor) < QUASE_NADA ? 0 : valor
}

/** A câmera agora: o tremor e o balanço somados. Movimento reduzido: parada. */
export function deslocamentoDoCorpo(efeitos: Pick<EfeitosDoCorpo, 'verde' | 'balanco'>, tMs: number, reduzido: boolean): DeslocamentoDaCamera {
  if (reduzido || (efeitos.verde === 0 && efeitos.balanco === 0)) return CAMERA_PARADA
  const tremor = tremorDoVeneno(efeitos.verde, tMs)
  const balanco = balancoDoBebado(efeitos.balanco, tMs)
  const dx = quaseZero(tremor.dx + balanco.dx)
  const dy = quaseZero(tremor.dy + balanco.dy)
  const rot = Math.abs(balanco.rot) < QUASE_NADA_NO_GIRO ? 0 : balanco.rot
  return dx === 0 && dy === 0 && rot === 0 ? CAMERA_PARADA : { dx, dy, rot }
}

/**
 * A intensidade anda até o alvo sem saltar (constante de tempo `tauMs`): o efeito que liga entra em ~0,6 s e o
 * que desliga sai igual, em vez de a câmera pular para o meio do balanço.
 */
export function aproximar(atual: number, alvo: number, dtMs: number, tauMs: number): number {
  const proximo = alvo + (atual - alvo) * Math.exp(-Math.max(0, dtMs) / tauMs)
  return Math.abs(proximo - alvo) < PERTO_DO_ALVO ? alvo : proximo
}
