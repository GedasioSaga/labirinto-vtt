import { clamp01, easeInOutCubic, easeInOutSine, onda, span } from '../../transicoes/curvas'

/*
 * CABINE (pacote de animações): a viagem da cabine de transporte (o elevador
 * entre cenas, `lib/cabine.ts`, desenhado no mapa pelo "Elevador antigo")
 * subindo ou descendo um andar. Pedido do dono em 14/12/2026 ("Elevadores e
 * plataformas, seria legal ter animação subindo e descendo"); item 3c de
 * `docs/planos/mecanicas-novas/PLANO.md`, no molde da escada enferrujada.
 *
 * Primeira pessoa, dentro da cabine, olhando a grade sanfonada da frente. Só a
 * câmera e a cabine andam; não há mão nem braço na tela (o molde do Resident
 * Evil das escadas). O roteiro, em 5 s:
 *   - a grade fecha da direita para a esquerda e trava;
 *   - o freio solta: a cabine cede um centímetro no cabo e a lâmpada pisca;
 *   - a viagem: acelera, anda constante e freia; a parede de tijolo do poço
 *     passa atrás da grade, com a sombra da grade presa nela, e a laje do
 *     andar passa com um sopro;
 *   - a chegada: o freio pega, a cabine passa um pouco do piso e assenta no
 *     cabo; o vão do andar novo enche a grade, e o preto.
 *
 * Subindo, o andar de chegada é mais claro e quente; descendo, mais escuro e
 * frio (o porão). O mostrador na parede da direita anda junto com a cabine.
 *
 * Tudo que se mexe é função pura do tempo (as exportadas abaixo): o teste, o
 * gráfico das provas e a cena leem as mesmas contas. O "_" no nome diz ao
 * script do pacote que este arquivo é auxiliar.
 *
 * Este arquivo é o ROTEIRO, sem three nem áudio: a cena está em `_cabine.ts` e o som em `_somDaCabine.ts`.
 */

export type Sentido = 1 | -1
export type Janela = readonly [number, number]

// ---------------------------------------------------------------------------
// Roteiro (segundos da cena)
// ---------------------------------------------------------------------------

export const DURACAO = 5
export const FADE_ENTRADA = 0.6
/** A grade fecha nesta janela; o trinco bate no fim dela. */
export const GRADE: Janela = [0.15, 0.95]
/** O freio solta: a cabine cede no cabo e a lâmpada pisca. */
export const PARTIDA = 1.05
/** Do primeiro movimento ao freio pegar no andar de chegada. */
export const VIAGEM: Janela = [1.15, 4.05]
/** A folga cede e volta antes de a viagem começar: na descida, a volta não pode subir a cabine já andando. */
export const DURACAO_DA_FOLGA = VIAGEM[0] - PARTIDA
/** Aceleração e frenagem, em cosseno: o meio anda com velocidade constante. */
export const RAMPA = 0.8
/** Depois do freio, a cabine assenta no cabo nesta janela. */
export const ASSENTO = 0.5
export const FADE_SAIDA: Janela = [4.35, DURACAO]
/** Movimento reduzido: a câmera fica parada e há um corte seco no meio da viagem. */
export const CORTE_REDUZIDO = (VIAGEM[0] + VIAGEM[1]) / 2
/** Meia largura (s) do mergulho ao preto em volta do corte reduzido: o poço troca de andar com a tela escura, sem saltar. */
export const MERGULHO_DO_CORTE = 0.25

// ---------------------------------------------------------------------------
// Medidas (metros e radianos)
// ---------------------------------------------------------------------------

/** De piso a piso: prédio antigo, pé-direito alto. */
export const ANDAR = 3.4
/** Quanto a cabine cede no cabo quando o freio solta. */
export const FOLGA = 0.012
/** Quanto a cabine passa do piso quando o freio pega (o cabo estica e volta). */
export const BALANCO = 0.025
export const FREQUENCIA_DO_BALANCO = 2.6
export const AMORTECIMENTO = 0.14
/** O olho: 1,55 m acima do piso da cabine, perto do fundo, olhando a grade 6° para baixo. */
export const OLHO = 1.55
export const Z_DO_OLHO = 1.35
export const INCLINACAO = -0.105
/** A cabeça acompanha o tranco do cabo (rad por metro de folga ou de balanço). */
export const ACENO = 0.5
/** O chacoalho da cabine nas guias, só durante a viagem e proporcional à velocidade. */
export const TREMOR = 0.0012
export const TREMOR_ROLAGEM = 0.0012

export const ESPESSURA_DA_LAJE = 0.36
export const LARGURA_DO_VAO = 1
export const ALTURA_DO_VAO = 2.1
/** Os vãos da grade sanfonada (8 barras) e os níveis de tesoura entre duas barras. */
export const ELOS = 7
export const NIVEIS = 5
export const ALTURA_DO_X = 0.36
export const Z_DA_GRADE = 0.26
/** A grade dobrada mora na direita; fechada, vai de +0,53 a -0,53 m. */
export const X_DA_DOBRA = 0.53
export const PASSO_DOBRADA = 0.02
export const PASSO_FECHADA = (2 * X_DA_DOBRA) / ELOS
/** O ponteiro do mostrador vai do andar de agora ao de chegada (rad). */
export const GIRO_DO_PONTEIRO = 0.8

export const ROTEIRO_DA_CABINE = {
  duracao: DURACAO,
  fadeEntrada: FADE_ENTRADA,
  grade: GRADE,
  partida: PARTIDA,
  viagem: VIAGEM,
  assento: ASSENTO,
  fadeSaida: FADE_SAIDA,
  corteReduzido: CORTE_REDUZIDO,
  andar: ANDAR,
  olho: OLHO,
} as const

export const TEMPO_DA_VIAGEM = VIAGEM[1] - VIAGEM[0]
export const AREA_DA_VIAGEM = TEMPO_DA_VIAGEM - RAMPA
/** Velocidade no meio da viagem (m/s): a cabine anda um andar inteiro. */
export const VELOCIDADE_MAXIMA = ANDAR / AREA_DA_VIAGEM

const rampa = (x: number) => (1 - Math.cos((Math.PI * x) / RAMPA)) / 2
/** A integral da rampa de 0 a x. */
const areaDaRampa = (x: number) => x / 2 - (RAMPA / (2 * Math.PI)) * Math.sin((Math.PI * x) / RAMPA)

/** A velocidade da cabine em relação à máxima (0 a 1): sobe em cosseno, anda constante, freia em cosseno. */
export function ritmoDaViagem(t: number): number {
  const tau = t - VIAGEM[0]
  if (tau <= 0 || tau >= TEMPO_DA_VIAGEM) return 0
  if (tau < RAMPA) return rampa(tau)
  const resta = TEMPO_DA_VIAGEM - tau
  return resta < RAMPA ? rampa(resta) : 1
}

/** Quanto da viagem já foi feito (0 a 1), a integral de `ritmoDaViagem`. */
export function percurso(t: number): number {
  const tau = t - VIAGEM[0]
  if (tau <= 0) return 0
  if (tau >= TEMPO_DA_VIAGEM) return 1
  if (tau < RAMPA) return areaDaRampa(tau) / AREA_DA_VIAGEM
  if (tau <= TEMPO_DA_VIAGEM - RAMPA) return (RAMPA / 2 + tau - RAMPA) / AREA_DA_VIAGEM
  return 1 - areaDaRampa(TEMPO_DA_VIAGEM - tau) / AREA_DA_VIAGEM
}

/** O freio solta e a cabine cede no cabo: chega em 60 ms e volta no resto. Sempre para baixo; 0 fora. */
export function folga(t: number): number {
  const u = span(t, PARTIDA, PARTIDA + DURACAO_DA_FOLGA)
  if (u <= 0 || u >= 1) return 0
  const ataque = 0.06 / DURACAO_DA_FOLGA
  const forma = u < ataque ? Math.sin(((u / ataque) * Math.PI) / 2) : 1 - easeInOutSine((u - ataque) / (1 - ataque))
  return -FOLGA * forma
}

/** O freio pega: a cabine passa um pouco do piso no sentido da viagem e assenta. Termina em 0 exato. */
export function balanco(t: number): number {
  const u = span(t, VIAGEM[1], VIAGEM[1] + ASSENTO)
  if (u <= 0 || u >= 1) return 0
  const tau = u * ASSENTO
  return BALANCO * Math.sin(2 * Math.PI * FREQUENCIA_DO_BALANCO * tau) * Math.exp(-tau / AMORTECIMENTO) * (1 - u)
}

/** A altura do piso da cabine (m): 0 no andar de saída, `sentido * ANDAR` no de chegada. */
export function alturaDaCabine(t: number, reduzir: boolean, sentido: Sentido): number {
  if (reduzir) return t < CORTE_REDUZIDO ? 0 : sentido * ANDAR
  return sentido * (ANDAR * percurso(t) + balanco(t)) + folga(t)
}

/** A grade sanfonada: 0 = dobrada na direita, 1 = fechada e travada. Também no movimento reduzido (não mexe a câmera). */
export function gradeFechada(t: number): number {
  return easeInOutCubic(span(t, GRADE[0], GRADE[1]))
}

/** A lâmpada da cabine (1 = acesa): pisca quando o freio solta e quando pega. Sem piscar no movimento reduzido. */
export function luzDaLampada(t: number, reduzir: boolean): number {
  if (reduzir) return 1
  const piscada = (a: number, b: number, fundo: number) => fundo * onda(span(t, a, b))
  return 1 - Math.max(piscada(PARTIDA, PARTIDA + 0.12, 0.5), piscada(PARTIDA + 0.2, PARTIDA + 0.3, 0.25), piscada(VIAGEM[1], VIAGEM[1] + 0.1, 0.2))
}

/** 1 = tela preta; entra do preto e volta ao preto. No movimento reduzido, mergulha ao preto no corte (pico no instante dele). */
export function fadeDaCabine(t: number, reduzir = false): number {
  const bordas = Math.max(1 - span(t, 0, FADE_ENTRADA), span(t, FADE_SAIDA[0], FADE_SAIDA[1]))
  if (!reduzir) return bordas
  const mergulho = easeInOutSine(clamp01(1 - Math.abs(t - CORTE_REDUZIDO) / MERGULHO_DO_CORTE))
  return Math.max(bordas, mergulho)
}

/** O ponteiro do mostrador (rad): 0 no andar de saída, `sentido * GIRO` no de chegada, com o balanço do cabo. */
export function anguloDoPonteiro(t: number, reduzir: boolean, sentido: Sentido): number {
  return (GIRO_DO_PONTEIRO * alturaDaCabine(t, reduzir, sentido)) / ANDAR
}

export interface PoseDaCabine {
  y: number
  inclinacao: number
  rolagem: number
}

/** O olho: anda com a cabine, chacoalha um pouco na viagem e cede a cabeça nos trancos do cabo. */
export function poseDaCabine(t: number, reduzir: boolean, sentido: Sentido): PoseDaCabine {
  const y = alturaDaCabine(t, reduzir, sentido) + OLHO
  if (reduzir) return { y, inclinacao: INCLINACAO, rolagem: 0 }
  const g = ritmoDaViagem(t)
  const tremor = TREMOR * g * (0.6 * Math.sin(2 * Math.PI * 13.1 * t) + 0.4 * Math.sin(2 * Math.PI * 21.7 * t + 1.3))
  return {
    y: y + tremor,
    inclinacao: INCLINACAO + ACENO * (folga(t) - Math.abs(balanco(t))),
    rolagem: TREMOR_ROLAGEM * g * Math.sin(2 * Math.PI * 5.3 * t + 0.4),
  }
}
