/**
 * A PLACA DO PRÉDIO (Cidade viva, A2): a tábua com o nome da sala, por cima da porta. O nome é pintado no canvas da própria
 * tábua, e não um `Text` do Pixi: destruir um `Text` derruba o Pixi 8.20 (`player/vista/redesenho.ts`).
 */
import { DEFAULT_TEXT_FONT_FAMILY } from '../../lib/drawingFactory'
import { contornoDoTom } from '../meioTermo/barranco'
import { PALETA_MEIO_TERMO } from '../meioTermo/paleta'
import { hash, luz, rgb } from '../ruido'
import { css } from './pintarFachada'

/** Em casas. A altura cabe entre a porta do térreo e a janela do andar de cima. */
export const ALTURA_DA_PLACA = 0.4
/** Pixels da tela por px do mapa: letra pequena pede mais que a parede. */
export const NITIDEZ_DA_PLACA = 3
const LETRA_EM_CASAS = 0.25
const MARGEM_EM_CASAS = 0.16
const LARGURA_MINIMA = 0.9
/** Nome mais comprido que isto termina em reticências. */
export const LARGURA_MAXIMA_DA_PLACA = 5

const TABUA = rgb(PALETA_MEIO_TERMO.nogueira.base)
const LETRA = rgb(PALETA_MEIO_TERMO.amarelo.base)

const fonteDe = (px: number): string => `600 ${px}px ${DEFAULT_TEXT_FONT_FAMILY}`

/** O nome que cabe em `maximo` px, cortado no fim. */
function caber(g: CanvasRenderingContext2D, nome: string, maximo: number): string {
  if (g.measureText(nome).width <= maximo) return nome
  let corte = nome
  while (corte.length > 1 && g.measureText(`${corte.trimEnd()}…`).width > maximo) corte = corte.slice(0, -1)
  return `${corte.trimEnd()}…`
}

/** Pinta a placa numa tela nova, com `pxPorCasa` pixels por casa; `maxima` = a largura da face, em casas. */
export function pintarPlaca(tela: HTMLCanvasElement, g: CanvasRenderingContext2D, nome: string, pxPorCasa: number, maxima: number): void {
  const px = LETRA_EM_CASAS * pxPorCasa
  g.font = fonteDe(px)
  const teto = Math.max(LARGURA_MINIMA, Math.min(LARGURA_MAXIMA_DA_PLACA, maxima)) * pxPorCasa
  const texto = caber(g, nome, teto - 2 * MARGEM_EM_CASAS * pxPorCasa)
  const largura = Math.min(teto, Math.max(LARGURA_MINIMA * pxPorCasa, g.measureText(texto).width + 2 * MARGEM_EM_CASAS * pxPorCasa))
  const altura = ALTURA_DA_PLACA * pxPorCasa
  // Mudar o tamanho da tela zera o estado dela, a fonte também.
  tela.width = Math.ceil(largura)
  tela.height = Math.ceil(altura)
  const borda = 0.045 * pxPorCasa
  g.fillStyle = css(contornoDoTom(TABUA))
  g.beginPath()
  g.roundRect(0, 0, tela.width, tela.height, 0.08 * pxPorCasa)
  g.fill()
  g.save()
  g.beginPath()
  g.roundRect(borda, borda, tela.width - 2 * borda, tela.height - 2 * borda, 0.05 * pxPorCasa)
  g.clip()
  const veio = altura / 3
  for (let i = 0; i < 3; i += 1) {
    g.fillStyle = css(luz(TABUA, (hash(i, nome.length, 7) - 0.35) * 0.16))
    g.fillRect(0, i * veio, tela.width, veio - 0.012 * pxPorCasa)
  }
  g.restore()
  g.font = fonteDe(px)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = css(luz(LETRA, 0.06))
  g.fillText(texto, tela.width / 2, tela.height / 2 + 0.01 * pxPorCasa)
}
