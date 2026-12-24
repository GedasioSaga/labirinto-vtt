/**
 * A LUZ ANIMADA NUM INSTANTE (22/12/2026, item 12): a força, o tamanho, a cor e o desenho dela agora. Pura, com a mesma
 * hora do mundo no mestre e na jogadora: as duas telas mostram o mesmo quadro. Quem desenha é `pixi/luz/claroVivo.ts`.
 *
 * Só o CLARO muda: o que o jogador enxerga conta a luz acesa o tempo todo, no raio inteiro.
 *
 * A FORÇA (`RitmoDaLuz.forca`) puxa TUDO para a luz parada na mesma medida: brilho, tamanho, balanço, cor e desenho.
 * Animação nova com outro efeito passa por ela também.
 */
import { bateJunto, comAForca, faseDoId, forcaDaAnimacao, forcaDoRitmo, minimoDoRitmo, ondaDoRitmo, voltaDoRitmo } from '../../lib/ritmoDaLuz'
import type { RitmoDaLuz, TipoDeRitmoDaLuz } from '../../types/mapa/luzes'
import { fracao } from './compasso'
import { claroDoDesenho, desenhoDaAnimacao, type DesenhoDaAnimacao } from './desenhosDaLuz'
import { acasoMacio } from './ondas'

export interface QuadroDaAnimacao {
  /** De 0 a 1, sobre a intensidade da luz. */
  forca: number
  /** Quanto do raio o claro ocupa, de 0,9 a 1: a chama que baixa também encolhe. */
  raio: number
  /** O balanço do claro em volta do lugar da luz, em frações do raio. */
  dx: number
  dy: number
  /** `null` = a cor da luz. */
  cor: number | null
  desenho: DesenhoDaAnimacao
  /** Em que ponto da volta o desenho está, de 0 a 1. */
  volta: number
  /** Quanto da luz fica por igual, fora do desenho, de 0 a 1. Sem desenho, 1. */
  fundo: number
}

/** O raio do claro no brilho mínimo. Ausente = não muda de tamanho. */
const ENCOLHE: Readonly<Partial<Record<TipoDeRitmoDaLuz, number>>> = { vela: 0.97, tocha: 0.91, brasa: 0.9, respira: 0.93, coracao: 0.92, musica: 0.91 }
/** Até onde a chama balança, em frações do raio. */
const BALANCO: Readonly<Partial<Record<TipoDeRitmoDaLuz, number>>> = { vela: 0.02, tocha: 0.045 }

const canais = (cor: number): readonly number[] => [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
const juntar = (rgb: readonly number[]): number => rgb.reduce((cor, canal) => (cor << 8) | Math.round(Math.min(255, Math.max(0, canal))), 0)

function misturar(de: number, para: number, quanto: number): number {
  const fim = canais(para)
  return juntar(canais(de).map((canal, i) => canal + (fim[i] - canal) * quanto))
}

/** A mesma cor, funda: a brasa que quase apagou. O canal mais forte fica, os outros caem. */
function funda(cor: number): number {
  const rgb = canais(cor)
  const maior = Math.max(1, ...rgb)
  return juntar(rgb.map((canal) => maior * (canal / maior) ** 2.6))
}

/** A roda das cores: três ondas no mesmo passo, um terço de volta entre elas. Nunca some um canal inteiro. */
function doArco(volta: number): number {
  return juntar([0, 1 / 3, 2 / 3].map((terco) => 255 * (0.24 + 0.76 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (volta - terco))) ** 1.15)))
}

/** O clarão do relâmpago é mais branco que a noite que ele acende. */
const BRANCO_DO_RELAMPAGO = 0.6

function corDaAnimacao(tipo: TipoDeRitmoDaLuz, corDaLuz: number, onda: number, volta: number): number | null {
  if (tipo === 'brasa') return misturar(funda(corDaLuz), corDaLuz, onda)
  if (tipo === 'relampago') return misturar(corDaLuz, 0xffffff, BRANCO_DO_RELAMPAGO * onda)
  return tipo === 'arcoiris' ? doArco(volta) : null
}

/**
 * O quadro da animação no instante. `parado` = "menos movimento" ligado no sistema: um brilho só, no meio do caminho, o
 * desenho quieto e a cor da luz. `nivel`: o da música que esta página toca, ou `null`.
 */
export function quadroDaAnimacao(ritmo: RitmoDaLuz, tempoMs: number, id: string, corDaLuz: number, parado = false, nivel: number | null = null): QuadroDaAnimacao {
  const { tipo } = ritmo
  const desenho = desenhoDaAnimacao(tipo)
  const semente = bateJunto(ritmo) ? '' : id
  const fundo = desenho === 'nenhum' ? 1 : comAForca(ritmo, minimoDoRitmo(ritmo) / 100)
  const forca = forcaDoRitmo(ritmo, tempoMs, id, parado, nivel)
  const fase = semente === '' ? 0 : faseDoId(semente)
  if (parado) return { forca, raio: 1, dx: 0, dy: 0, cor: null, desenho, volta: fase, fundo }
  const onda = ondaDoRitmo(ritmo, tempoMs, id, nivel)
  const menor = ENCOLHE[tipo] ?? 1
  const quanto = forcaDaAnimacao(ritmo) / 100
  const balanco = 2 * (BALANCO[tipo] ?? 0) * quanto
  const passos = tempoMs / voltaDoRitmo(ritmo)
  const volta = fracao(passos + fase)
  const cor = corDaAnimacao(tipo, corDaLuz, onda, volta)
  return {
    forca,
    raio: comAForca(ritmo, menor + (1 - menor) * onda),
    dx: balanco === 0 ? 0 : balanco * (acasoMacio(passos, `${id}|x`) - 0.5),
    dy: balanco === 0 ? 0 : balanco * (acasoMacio(passos, `${id}|y`) - 0.5),
    cor: cor === null || quanto === 1 ? cor : misturar(corDaLuz, cor, quanto),
    desenho,
    volta,
    fundo,
  }
}

/** O claro do quadro num ponto do chão, de 0 a 1, sem a queda da luz com a distância. Para medir, não para desenhar. */
export function claroNoPonto(quadro: QuadroDaAnimacao, distancia: number, angulo: number): number {
  return quadro.forca * Math.min(1, quadro.fundo + (1 - quadro.fundo) * claroDoDesenho(quadro.desenho, quadro.volta, distancia, angulo))
}
