/**
 * OS LADRILHOS DA IMAGEM DE UM MÓVEL (tirados de `rasterDosMoveis.ts`, 31/12/2026): a escala em que a imagem cabe na placa e os pedaços em que a
 * peça comprida é cortada. Só contas.
 */
import { escalaDoNivel } from '../../texturas/meioTermo/moveis'
import { limitesDaCena, type Cena, type LimitesDaImagem } from '../../texturas/meioTermo/moveis/motor'

/**
 * Tipos de comprimento livre (a cerca): a imagem é cortada em LADRILHOS de até
 * `LADO_MAXIMO_DA_IMAGEM` de lado e a escala do nível só cai quando a soma dos
 * pixels passa de `PIXELS_MAXIMOS_EM_LADRILHOS`. Numa imagem só, cortada no
 * lado máximo, a cerca de 20 casas no nível 3 saía com 0,91 pixel por px em
 * vez de 2,68 (mourão e fio viravam borrão) e a de 100 no nível 1, com 0,18.
 * A sebe e o tapete longo (MT5) também têm comprimento livre e saem do mesmo jeito.
 */
// O muro de fogo (15/11/2026) também: o traço do mestre atravessa o mapa, e a caixa dele é a do traço inteiro.
// As peças grandes da leva de 14/12/2026 também: os mapas as esticam até 24 casas, e numa imagem só de 1024 px elas saíam
// borradas de perto. O prédio, a estufa, o canhão de casamata, o de muralha e a torreta cabem na imagem no tamanho de fábrica.
const TIPOS_EM_LADRILHOS: ReadonlySet<string> = new Set([
  'cerca', 'sebe', 'tapeteLongo', 'muroDeFogo',
  'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'vigaTrelicada', 'guardaCorpoDeAco', 'guindasteDeTorre',
  'canhaoColossal', 'canhaoColossalDeFrente', 'torreaoComCanhao', 'lanceDeDegraus', 'frontaoDeTemplo',
  // A leva de 15/12/2026: as que os mapas esticam além de 1024 px a 300% (o desenhista de cada uma pediu).
  'cubaDeComposto', 'cupulaBlindada', 'dinamoGigante', 'mastroDeSinais', 'relogioEmblema', 'rodaDeEmpurrar', 'tanqueDeVidro',
  // Os tapetes que viram passadeira (22/12/2026): esticados no corredor, saíam borrados de perto numa imagem só.
  'tapeteLiso', 'tapeteRasgado',
  // O campo e a pista (31/12/2026): passam de 24 casas, e numa imagem só a risca branca virava borrão.
  'campoDoEstadio', 'corridaDeAnimais',
  // As megaestruturas (31/12/2026): a sombra e a ponte esticam até o tamanho do colosso, e as outras já nascem com mais de 9 casas.
  'sombraDeColosso', 'ponteDeTrelica', 'barragemReta', 'barragemTorre', 'paramentoDaBarragem', 'rostoDoColosso', 'maoDoColosso', 'cidadeQueAnda',
])
/**
 * Lado máximo da imagem em pixels: móvel enorme ganha menos pixels por px, não
 * uma textura que a placa recusa. 1024 e não 2048: o buffer de trabalho tem 24
 * bytes por pixel (24 MB a 1024 x 1024; seriam 96 MB a 2048).
 */
export const LADO_MAXIMO_DA_IMAGEM = 1024
/**
 * Teto de pixels de um móvel em ladrilhos, todos somados: o de uma imagem do
 * lado máximo (4 MB de RGBA, 8 MB com as duas cópias), então a cerca longa
 * nunca pesa mais que um móvel enorme pesava. Medido (a escala que sobra, da
 * do nível; antes, numa imagem só): cerca reta de até 40 casas nos níveis 1 a
 * 3 e de 100 no nível 1, 1,00; de 100 casas no nível 3, 0,79 (antes 0,07).
 * LIMITE: a curva conta a caixa inteira, com o miolo vazio do arco: 40 casas
 * com 90° no nível 3 saem com 0,35 (antes 0,17); 100 casas com 180°, 0,10.
 */
export const PIXELS_MAXIMOS_EM_LADRILHOS = LADO_MAXIMO_DA_IMAGEM * LADO_MAXIMO_DA_IMAGEM

/** A escala da imagem no nível, menor se o móvel for tão grande que passaria do lado máximo. */
export function escalaELimites(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  const maior = Math.max(limites.W, limites.H)
  if (maior > LADO_MAXIMO_DA_IMAGEM) {
    // A conta dos limites arredonda para cima: um pixel de folga garante o lado máximo.
    S *= (LADO_MAXIMO_DA_IMAGEM - 1) / maior
    limites = limitesDaCena(cena, S)
  }
  return { S, limites }
}

/** Um ladrilho em pixels da imagem inteira: o canto (múltiplo do lado máximo) e o tamanho. */
export interface CorteDaImagem {
  readonly i0: number
  readonly j0: number
  readonly W: number
  readonly H: number
}

/** O ladrilho em px do protótipo: os mesmos pontos de amostra da imagem inteira, a partir do canto dele. */
export function limitesDoCorte(limites: LimitesDaImagem, corte: CorteDaImagem, S: number): LimitesDaImagem {
  if (corte.i0 === 0 && corte.j0 === 0 && corte.W === limites.W && corte.H === limites.H) return limites
  return { x0: limites.x0 + corte.i0 / S, y0: limites.y0 + corte.j0 / S, W: corte.W, H: corte.H }
}

/**
 * Corta a imagem em ladrilhos de até `LADO_MAXIMO_DA_IMAGEM`, com o canto em
 * múltiplo dele: o ruído de arredondamento (de 64 em 64 pixels) e os pontos
 * de amostra continuam os da imagem inteira, sem emenda.
 */
function cortarEmLadrilhos(limites: LimitesDaImagem): CorteDaImagem[] {
  const L = LADO_MAXIMO_DA_IMAGEM
  const cortes: CorteDaImagem[] = []
  for (let j0 = 0; j0 < limites.H; j0 += L) {
    for (let i0 = 0; i0 < limites.W; i0 += L) cortes.push({ i0, j0, W: Math.min(L, limites.W - i0), H: Math.min(L, limites.H - j0) })
  }
  return cortes
}

/** O passo extra quando o arredondamento dos limites ainda deixa a imagem acima do teto. */
const AJUSTE_DA_ESCALA = 0.99

/**
 * A escala e os ladrilhos de um tipo de comprimento livre (a cerca): a escala
 * do nível inteira enquanto a imagem couber em `PIXELS_MAXIMOS_EM_LADRILHOS`;
 * acima disso, cai o necessário.
 */
function escalaEmLadrilhos(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  if (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
    S *= Math.sqrt(PIXELS_MAXIMOS_EM_LADRILHOS / (limites.W * limites.H))
    limites = limitesDaCena(cena, S)
    while (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
      S *= AJUSTE_DA_ESCALA
      limites = limitesDaCena(cena, S)
    }
  }
  return { S, limites, cortes: cortarEmLadrilhos(limites) }
}

/** A escala, a imagem inteira e os cortes de qualquer móvel: um corte só, fora a cerca. */
export function escalaECortes(tipo: string, nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  if (TIPOS_EM_LADRILHOS.has(tipo)) return escalaEmLadrilhos(nivel, cena)
  const { S, limites } = escalaELimites(nivel, cena)
  return { S, limites, cortes: [{ i0: 0, j0: 0, W: limites.W, H: limites.H }] }
}
