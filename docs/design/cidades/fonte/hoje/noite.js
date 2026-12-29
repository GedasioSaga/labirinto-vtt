/**
 * A NOITE por cima do dia: a pintura escurece para um azul e a folha da luz soma por cima. É a mesma conta na página
 * (o canvas multiplica e soma) e na folha de provas do node, então trocar dia por noite nunca repinta azulejo.
 */
/** Por quanto cada cor do dia se multiplica. */
export const TINTA_DA_NOITE = [58, 70, 112]
export const FORCA_PADRAO = 0.7
/** A força da luz é de 0 a 1; no máximo a janela estoura um pouco. */
export const quantoDeLuz = (forca) => 0.15 + forca * 0.85

/** Escurece um azulejo pronto, no lugar. `luz` tem metade do lado. */
export function escurecerDeNoite(pixels, luz, forca = FORCA_PADRAO, tinta = TINTA_DA_NOITE) {
  const lado = Math.sqrt(pixels.length / 4)
  const meio = lado / 2
  const quanto = quantoDeLuz(forca)
  for (let q = 0; q < lado * lado; q += 1) {
    const o = (((q / lado) | 0) >> 1) * meio * 4 + ((q % lado) >> 1) * 4
    for (let k = 0; k < 3; k += 1) pixels[q * 4 + k] = (pixels[q * 4 + k] * tinta[k]) / 255 + luz[o + k] * quanto
  }
}
