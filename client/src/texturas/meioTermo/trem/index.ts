/**
 * AS PINTURAS DO TREM (28/12/2026): cada carro numa folha, com a frente para a direita, e a sombra dele à parte. Por código, sempre iguais.
 *
 * Fotos olhadas só para as formas e proporções, nada copiado delas (Wikimedia Commons, commons.wikimedia.org/wiki/File:<nome>):
 * - Freight_train_at_NRMX.jpg, CC BY 3.0: a locomotiva do alto, a cabine atravessada, o capô mais estreito que o passadiço, o corrimão;
 * - BNMC_DF7G_Baiyin.jpg, CC BY-SA 4.0: o monte de minério dentro da caixa do vagão;
 * - 201805_DF7G-0056_hauls_freight_train_at_Nanxiang.jpg, CC BY-SA 4.0: o teto do vagão fechado;
 * - 2ES10-003_with_freight_train_from_above.webm, CC BY 3.0: o vagão-tanque, a passarela e a boca no meio.
 * O carro de metrô não teve foto: as medidas são as da tabela, e o teto, as portas e a sanfona são os de qualquer metrô.
 */
import { MEDIDAS } from '../../../regras/ferrovia/composicao'
import type { CargaDoMinerio, TipoDeVagao } from '../../../types/mapa/trens'
import { MEIO_ENGATE, type Pincel, SOBRA_DO_LADO, sorteio } from './comum'
import { pintarMetro } from './carroDeMetro'
import { pintarDiesel } from './dieselDeCarga'
import { pintarMinerio } from './vagaoDeMinerio'
import { pintarFechado } from './vagaoFechado'
import { pintarTanque } from './vagaoTanque'

export { PORTAS_DO_CARRO } from './carroDeMetro'
export { ESCAPE_DO_DIESEL } from './dieselDeCarga'
export { MEIO_ENGATE, SOBRA_DO_LADO } from './comum'

/** A cor de fábrica de cada tipo. */
export const COR_DE_FABRICA: Readonly<Record<TipoDeVagao, string>> = { diesel: '#3f6f78', fechado: '#a65f45', minerio: '#6b6c74', tanque: '#8fa9ac', metroPonta: '#4f6f9a', metro: '#4f6f9a', metroCauda: '#4f6f9a' }
/** As cores do menu, todas da paleta do mapa. */
export const CORES_DO_TREM = ['#3f6f78', '#4f6f9a', '#7a8f52', '#c08a3e', '#a65f45', '#8d4552', '#6b6c74', '#8fa9ac'] as const

const PX_POR_CASA = 56
/** A sombra é borrada: um quarto do tamanho basta. */
const PX_DA_SOMBRA = 14
/** O tanto que o borrão da sombra passa do carro, em casas. */
export const SOBRA_DA_SOMBRA = 0.8

function folha(l: number, a: number, px: number): { tela: HTMLCanvasElement; g: Pincel } | null {
  const tela = document.createElement('canvas')
  tela.width = Math.round(l * px)
  tela.height = Math.round(a * px)
  const g = tela.getContext('2d')
  if (g === null) return null
  g.scale(px, px)
  g.translate(l / 2, a / 2)
  g.lineJoin = 'round'
  return { tela, g }
}

/** O carro, com meio engate em cada ponta e a sobra dos lados. `null` = sem canvas (teste). */
export function pintarCarro(tipo: TipoDeVagao, cor: string, carga: CargaDoMinerio): HTMLCanvasElement | null {
  const { comprimento: l, largura: a } = MEDIDAS[tipo]
  const f = folha(l + 2 * MEIO_ENGATE, a + 2 * SOBRA_DO_LADO, PX_POR_CASA)
  if (f === null) return null
  if (tipo === 'diesel') pintarDiesel(f.g, l, a, cor)
  else if (tipo === 'fechado') pintarFechado(f.g, l, a, cor)
  else if (tipo === 'minerio') pintarMinerio(f.g, l, a, cor, carga)
  else if (tipo === 'tanque') pintarTanque(f.g, l, a, cor)
  else pintarMetro(f.g, l, a, cor, tipo)
  return f.tela
}

export function pintarSombra(tipo: TipoDeVagao): HTMLCanvasElement | null {
  const { comprimento: l, largura: a } = MEDIDAS[tipo]
  const f = folha(l + 2 * SOBRA_DA_SOMBRA, a + 2 * SOBRA_DA_SOMBRA, PX_DA_SOMBRA)
  if (f === null) return null
  f.g.shadowColor = '#2a1c2a'
  f.g.shadowBlur = 0.55 * PX_DA_SOMBRA
  f.g.fillStyle = '#2a1c2a'
  f.g.beginPath()
  f.g.roundRect(-l / 2 + 0.05, -a / 2 + 0.05, l - 0.1, a - 0.1, 0.2)
  f.g.fill()
  return f.tela
}

/** O tufo de fumaça, macio, com um lado mais claro. */
export function pintarFumaca(): HTMLCanvasElement | null {
  const f = folha(2, 2, 48)
  if (f === null) return null
  const r = sorteio(4501)
  for (let i = 0; i < 22; i += 1) {
    const [ang, longe] = [r() * 6.3, r() * 0.5]
    const [x, y, raio] = [Math.cos(ang) * longe, Math.sin(ang) * longe, 0.26 + r() * 0.24]
    const d = f.g.createRadialGradient(x, y, 0, x, y, raio)
    const tom = i > 13 ? '222,214,206' : '168,158,156'
    d.addColorStop(0, `rgba(${tom},.3)`)
    d.addColorStop(1, `rgba(${tom},0)`)
    f.g.fillStyle = d
    f.g.fillRect(-1, -1, 2, 2)
  }
  return f.tela
}
