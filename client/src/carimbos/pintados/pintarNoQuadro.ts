/**
 * Uma peça vista de cima nos pixels do quadro dela, sem canvas (22/12/2026, item 16): a mesma conta no trabalhador
 * (`pintados.worker.ts`), nas fatias da página (`arteDosPintados.ts`) e no teste.
 */
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { limitesDaCena, pintarCenaEmPassos, type Cena, type LimitesDaImagem } from '../../texturas/meioTermo/moveis/motor'
import { QUADRO_CENTRADO } from './definicao'
import { segurarRealce, type CarimboDePixels, type CarimboPintado } from './pintura'

/** Copia a imagem da cena para o quadrado, em texels inteiros: meio texel de sobra borraria a borda. */
function colarNoQuadro(pixels: Uint8ClampedArray, { x0, y0, W, H }: LimitesDaImagem, escala: number, lado: number): Uint8ClampedArray {
  const quadro = new Uint8ClampedArray(lado * lado * 4)
  const dx = Math.round(-QUADRO_CENTRADO.esquerda * (lado / QUADRO_CENTRADO.lado) + x0 * escala)
  const dy = Math.round(-QUADRO_CENTRADO.topo * (lado / QUADRO_CENTRADO.lado) + y0 * escala)
  const [de, ate] = [Math.max(0, -dx), Math.min(W, lado - dx)]
  if (ate <= de) return quadro
  for (let y = Math.max(0, -dy); y < Math.min(H, lado - dy); y += 1) {
    quadro.set(pixels.subarray((y * W + de) * 4, (y * W + ate) * 4), ((y + dy) * lado + dx + de) * 4)
  }
  return quadro
}

/** Uma cena num quadrado de `lado` texels, sem segurar o realce: quem pede põe a tinta dele. */
export function* pintarCenaNoQuadro(cena: Cena, casas: number, lado: number): Generator<void, Uint8ClampedArray, void> {
  const escala = lado / (QUADRO_CENTRADO.lado * casas * G)
  const limites = limitesDaCena(cena, escala)
  const pixels = new Uint8ClampedArray(limites.W * limites.H * 4)
  yield
  yield* pintarCenaEmPassos(cena, escala, limites, pixels, false)
  return colarNoQuadro(pixels, limites, escala, lado)
}

/** O desenho `variante` (0 a 7) num quadrado de `lado` texels, RGBA de cor pura. Cede a vez a cada linha. */
export function* pintarNoQuadro(peca: CarimboPintado | CarimboDePixels, variante: number, lado: number): Generator<void, Uint8ClampedArray, void> {
  if ('pixels' in peca) return yield* peca.pixels(variante, lado)
  const quadro = yield* pintarCenaNoQuadro(peca.cena((variante * Math.PI) / 4, variante), peca.casas, lado)
  segurarRealce(quadro)
  return quadro
}
