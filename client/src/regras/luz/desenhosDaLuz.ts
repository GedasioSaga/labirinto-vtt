/**
 * OS DESENHOS DENTRO DO CLARO (22/12/2026, item 12): os dois fachos da Giratória, os anéis das Ondas, os braços da Espiral
 * e a névoa do Fantasma. Aqui, a conta de cada um num ponto do claro (`distancia` de 0, a luz, a 1, o fim do raio, e o
 * ângulo em radianos, sentido horário da tela), já com a queda de longe. Pura: o Pixi pinta a textura com ela
 * (`pixi/luz/claroVivo.ts`), e o teste mede o brilho num ponto do chão.
 *
 * Cada desenho é uma ou mais camadas que só giram e esticam em volta da luz: a textura é pintada uma vez, e quem anda é a
 * matriz dela.
 */
import type { TipoDeRitmoDaLuz } from '../../types/mapa/luzes'
import { faseDoId, fracao, suave } from './compasso'

export type DesenhoDaAnimacao = 'nenhum' | 'facho' | 'aneis' | 'espiral' | 'nevoa'

const COM_DESENHO: Readonly<Partial<Record<TipoDeRitmoDaLuz, DesenhoDaAnimacao>>> = { giratoria: 'facho', ondas: 'aneis', redemoinho: 'espiral', fantasma: 'nevoa' }

export function desenhoDaAnimacao(tipo: TipoDeRitmoDaLuz): DesenhoDaAnimacao {
  return COM_DESENHO[tipo] ?? 'nenhum'
}

/** O que cada camada mostra: a chave da textura dela. */
export type FiguraDoDesenho = 'facho' | 'miolo' | 'anel' | 'bracos' | 'fios' | 'nevoa' | 'nevoaDeVolta'

export interface CamadaDoDesenho {
  figura: FiguraDoDesenho
  /** Em radianos. */
  giro: number
  /** O tamanho da figura contra o raio da luz. */
  escala: number
  /** Quanto dela entra, de 0 a 1. */
  peso: number
}

const VOLTA = 2 * Math.PI

/** Onde fica a crista do anel na figura dele: por fora dela ainda cabe a beira larga e macia, que some antes do fim. */
const CRISTA = 0.68
const ANEIS = 3

/** Os anéis nascem na luz, correm e perdem pressa e força até sumir no fim do raio, como água. */
function aneis(volta: number): CamadaDoDesenho[] {
  const correndo = Array.from({ length: ANEIS }, (_, k): CamadaDoDesenho => {
    const p = fracao(volta + k / ANEIS)
    // Vai só até a figura encher o raio: além disso, a beira do claro cortava o anel num risco.
    return { figura: 'anel', giro: 0, escala: 0.07 + 0.93 * (1 - (1 - p) ** 1.45), peso: suave(p / 0.2) * (1 - p) ** 0.6 }
  })
  return [{ figura: 'miolo', giro: 0, escala: 1, peso: 0.8 }, ...correndo]
}

/** As camadas do desenho num ponto da volta dele (de 0 a 1, e a volta seguinte emenda). */
export function camadasDoDesenho(desenho: DesenhoDaAnimacao, volta: number): CamadaDoDesenho[] {
  switch (desenho) {
    case 'facho':
      return [{ figura: 'facho', giro: VOLTA * volta, escala: 1, peso: 1 }]
    case 'aneis':
      return aneis(volta)
    case 'espiral':
      // Os fios andam à metade da pressa dos braços: a espiral se refaz sem parar, em vez de girar como um disco.
      return [
        { figura: 'bracos', giro: 2 * VOLTA * volta, escala: 1, peso: 1 },
        { figura: 'fios', giro: VOLTA * volta, escala: 1, peso: 0.32 },
      ]
    case 'nevoa':
      return [
        { figura: 'nevoa', giro: VOLTA * volta, escala: 1, peso: 0.8 },
        { figura: 'nevoaDeVolta', giro: -VOLTA * volta, escala: 1, peso: 0.8 },
      ]
    case 'nenhum':
      return []
  }
}

/** A distância em ângulo até o mais perto de `quantos` braços iguais, de 0 a meia abertura entre eles. */
function doBracoMaisPerto(angulo: number, quantos: number): number {
  const passo = VOLTA / quantos
  const p = fracao(angulo / passo)
  return Math.min(p, 1 - p) * passo
}

/** Junto da lâmpada, os fachos e os braços se fundem num claro só. */
const nucleo = (t: number, ate: number): number => 1 - suave(t / ate)

/** Dois fachos opostos, como a lente de um farol: um miolo forte com a beira larga e macia, e claros até longe. */
function facho(t: number, angulo: number): number {
  const fora = doBracoMaisPerto(angulo, 2)
  const miolo = 0.72 * Math.exp(-((fora / 0.24) ** 2)) + 0.4 * Math.exp(-((fora / 0.52) ** 2))
  return Math.min(1, miolo + 0.8 * nucleo(t, 0.24)) * (1 - t ** 2.4) ** 1.1
}

/** Um anel: a crista fina por fora e a água que baixa atrás dela, por dentro. */
function anel(t: number): number {
  return t >= CRISTA ? (1 - suave((t - CRISTA) / (0.99 - CRISTA))) ** 1.3 : suave((t - 0.3) / (CRISTA - 0.3)) ** 2.2
}

/** Braços em espiral, mais fechados perto da luz. */
function bracos(t: number, angulo: number, quantos: number, torce: number, finura: number): number {
  const onda = 0.5 + 0.5 * Math.cos(quantos * (angulo + torce * Math.log(t + 0.12)))
  return Math.max(onda ** finura * suave(t / 0.2), 0.85 * nucleo(t, 0.26)) * (1 - t) ** 0.85
}

/** Os sorteios da névoa: um lado de `GRADE_DA_NEVOA` cantos, que se repete além dele. */
const GRADE_DA_NEVOA = 32
const sorteios = new Map<string, readonly number[]>()

function sorteiosDe(nome: string): readonly number[] {
  const guardados = sorteios.get(nome)
  if (guardados !== undefined) return guardados
  const novos = Array.from({ length: GRADE_DA_NEVOA ** 2 }, (_, i) => faseDoId(`${i}|${nome}`))
  sorteios.set(nome, novos)
  return novos
}

function acasoNoPlano(x: number, y: number, cantos: readonly number[]): number {
  const cx = Math.floor(x)
  const cy = Math.floor(y)
  const canto = (i: number, j: number): number => cantos[((cy + j) & (GRADE_DA_NEVOA - 1)) * GRADE_DA_NEVOA + ((cx + i) & (GRADE_DA_NEVOA - 1))]
  const fx = suave(x - cx)
  const cima = canto(0, 0) + (canto(1, 0) - canto(0, 0)) * fx
  const baixo = canto(0, 1) + (canto(1, 1) - canto(0, 1)) * fx
  return cima + (baixo - cima) * suave(y - cy)
}

/** Bancos de névoa rasgados: três tamanhos de acaso, e só o que passa do meio aparece. */
function nevoa(t: number, angulo: number, nome: string): number {
  const cantos = sorteiosDe(nome)
  const x = Math.cos(angulo) * t
  const y = Math.sin(angulo) * t
  const acaso = 0.55 * acasoNoPlano(x * 2.6 + 9, y * 2.6 + 9, cantos) + 0.3 * acasoNoPlano(x * 5.4 + 6, y * 5.4 + 22, cantos) + 0.15 * acasoNoPlano(x * 11 + 17, y * 11 + 13, cantos)
  return suave((acaso - 0.36) / 0.34) * (1 - t ** 1.6) ** 1.2
}

const FIGURA: Readonly<Record<FiguraDoDesenho, (t: number, angulo: number) => number>> = {
  facho,
  miolo: (t) => nucleo(t, 0.34),
  anel,
  bracos: (t, angulo) => bracos(t, angulo, 3, 1.5, 2.3),
  fios: (t, angulo) => bracos(t, angulo, 5, 2.1, 3),
  nevoa: (t, angulo) => nevoa(t, angulo, 'ida'),
  nevoaDeVolta: (t, angulo) => nevoa(t, angulo, 'volta'),
}

/** O claro da figura parada no ponto dela, de 0 a 1; zero do fim do raio em diante. */
export function claroDaFigura(figura: FiguraDoDesenho, distancia: number, angulo: number): number {
  return distancia >= 1 ? 0 : FIGURA[figura](distancia, angulo)
}

/** O claro do desenho inteiro no ponto, de 0 a 1. */
export function claroDoDesenho(desenho: DesenhoDaAnimacao, volta: number, distancia: number, angulo: number): number {
  const soma = camadasDoDesenho(desenho, volta).reduce((claro, { figura, giro, escala, peso }) => claro + peso * claroDaFigura(figura, distancia / escala, angulo - giro), 0)
  return Math.min(1, soma)
}
