/**
 * O REALCE DA LUZ (22/12/2026, item 10; `LuzViva.realce`): as contas da cor. Pura, sem Pixi.
 *
 * A luz de antes SOMAVA o claro por cima da tinta e parava no branco: no tema Escuro o vermelho estourava primeiro, o azul
 * alcançava logo depois, e a madeira junto da chama saía cinza-clara, com um anel amarelado em volta. Com o realce, o claro
 * também TOMA o lugar da tinta (`tomaODaTinta`), então a cor da chama chega inteira no chão, e um ganho por cima
 * (`porCima.ts`) devolve o brilho que a cor tirou. `realce` vai de 0 (a luz de antes) a 1.
 */
import { ganhoDaLuz } from '../../regras/luz/corDaHora'
import { canais, grampear01, quedaDaLuz, type Tinta } from './partePura'

/**
 * A cor viva é a da luz com cada canal elevado a um expoente: o canal mais forte fica, os outros caem, e o creme da tabela
 * das luzes vira o laranja do fogo (e o azul claro do cristal, azul). O canal mais fraco não passa do piso: a brasa não
 * vira tinta vermelha, e a cor que o mestre já escolheu forte fica como está.
 */
const EXPOENTE_DO_CHAO = 1.95
const PISO_DO_CHAO = 0.4
const EXPOENTE_DO_BRILHO = 3.4
const PISO_DO_BRILHO = 0.22
/** A curva da queda no realce cheio: compensa a tinta que sai, para o claro alcançar tão longe quanto antes. */
const EXPOENTE_DO_ALCANCE = 1.55

const canal = (cor: number, bits: number): number => (cor >> bits) & 255

function avivar(cor: number, expoente: number, piso: number): number {
  const canais = [canal(cor, 16), canal(cor, 8), canal(cor, 0)]
  const maior = Math.max(...canais)
  const menor = Math.min(...canais)
  if (menor === maior || menor === 0) return cor
  const ate = Math.min(expoente, Math.log(piso) / Math.log(menor / maior))
  if (ate <= 1) return cor
  const [r, g, b] = canais.map((c) => Math.round(maior * (c / maior) ** ate))
  return (r << 16) | (g << 8) | b
}

/** A cor do claro no chão: a da luz, mais viva conforme o realce. Luz branca segue branca. */
export function corViva(cor: number, realce: number): number {
  return avivar(cor, 1 + (EXPOENTE_DO_CHAO - 1) * grampear01(realce), PISO_DO_CHAO)
}

/** A cor do brilho em volta da chama, bem mais quente que o claro no chão. */
export function corDoBrilho(cor: number): number {
  return avivar(cor, EXPOENTE_DO_BRILHO, PISO_DO_BRILHO)
}

/** A queda do claro em `t` (0 = centro, 1 = alcance): a de sempre sem realce; com ele, mais cheia no meio e o mesmo fim. */
export function quedaComRealce(t: number, realce: number): number {
  return comRealce(quedaDaLuz(t), realce)
}

/** O mesmo realce sobre uma queda já pronta (a da luz com raio claro ou cone). */
export function comRealce(queda: number, realce: number): number {
  const forca = grampear01(realce)
  return forca === 0 ? queda : queda + (1 - (1 - queda) ** EXPOENTE_DO_ALCANCE - queda) * forca
}

/**
 * Quanto da tinta o claro cobre num ponto de claro `queda` (0 = só soma, como antes). Cobre cedo: com metade da tinta
 * ainda ali, o vermelho e o verde paravam juntos no teto e a madeira saía amarela em vez de cor de fogo.
 */
export function tomaODaTinta(queda: number, realce: number): number {
  return queda * (1 - (1 - grampear01(realce)) ** 2.4)
}

/** A força do brilho no deslizante sobe depressa no começo: a 50% a névoa já se vê, e o cheio não apaga a chama. */
const CURVA_DO_BRILHO = 0.6

export function opacidadeDoBrilho(brilho: number): number {
  return grampear01(brilho) ** CURVA_DO_BRILHO
}

/** Quanto o chão no centro do claro fica mais aceso que a pintura dele, no realce cheio. */
const GANHO_CHEIO = 0.32

/** A força do ganho por cima da tinta. */
export function ganhoDoRealce(realce: number): number {
  return GANHO_CHEIO * grampear01(realce)
}

/**
 * O ganho de agora: o do realce e, na cidade com a cor da hora (`pintura` acima de zero), o que a luz dela passa do branco da tinta, canal por
 * canal. Sem ela, o do realce, igual nos três.
 */
export function ganhoPorCima(doRealce: number, { rgb, alfa }: Tinta, pintura: number): { readonly ganho: number; readonly corDoGanho: number } {
  const doCanal = ganhoDaLuz(canais(rgb), pintura).map((g) => Math.max(g, doRealce))
  const maior = Math.max(...doCanal)
  const [r, g, b] = doCanal.map((v) => (maior === 0 ? 255 : Math.round((v / maior) * 255)))
  return { ganho: maior * alfa, corDoGanho: (r << 16) | (g << 8) | b }
}
