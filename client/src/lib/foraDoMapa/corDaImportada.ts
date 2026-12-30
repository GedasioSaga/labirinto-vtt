/**
 * A COR DA TEXTURA IMPORTADA na prévia do tamanho (29/12/2026): a média da imagem que o mestre trouxe. O catálogo tem a cor de cada
 * textura dele por conta (`chaoDaPrevia.ts`); a de fora só existe como imagem, e ler imagem demora: por isso é uma promessa.
 */
import type { TexturaImportada } from '../../types/map'
import { loadImagePixels } from '../imagePixels'

/** A média dos pixels RGBA, cada um com o peso da opacidade dele. `null` = nenhum pixel pintado. */
export function corMediaDosPixels(data: ArrayLike<number>): string | null {
  const soma = [0, 0, 0]
  let peso = 0
  for (let i = 0; i + 3 < data.length; i += 4) {
    const alfa = data[i + 3]
    for (let canal = 0; canal < 3; canal += 1) soma[canal] += data[i + canal] * alfa
    peso += alfa
  }
  if (peso === 0) return null
  return `#${soma.map((canal) => Math.round(canal / peso).toString(16).padStart(2, '0')).join('')}`
}

/** Guardada pela textura: abrir a janela de novo não relê a imagem. */
const lidas = new WeakMap<TexturaImportada, Promise<string | null>>()

/** `null` = a imagem não abriu, ou é toda transparente. */
export function corDaImportada(textura: TexturaImportada): Promise<string | null> {
  const guardada = lidas.get(textura)
  if (guardada !== undefined) return guardada
  const cor = loadImagePixels(textura.imagem).then(
    ({ data }) => corMediaDosPixels(data),
    () => null,
  )
  lidas.set(textura, cor)
  return cor
}
