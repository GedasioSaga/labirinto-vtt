/** As versões da MARCA DE ARRASTO (28/12/2026): a 1ª, na poeira, é o desenho de `../marcaDeArrasto.ts`. */
import { montarArrasto, NA_POEIRA } from '../marcaDeArrasto'
import type { VersoesDesenhadas } from '.'

export const versoesDaMarcaDeArrasto = {
  // Terra revolvida: a faixa cheia e escura, com mais torrões na saída.
  terra: montarArrasto({ ...NA_POEIRA, fundo: [0x5e, 0x48, 0x39], beira: [0x8c, 0x70, 0x58], torrao: [0x80, 0x66, 0x50], forca: 0.86, largura: 4.1, monte: 18 }),
  // Só os dois calcanhares tocavam o chão: riscos finos, juntos e tortos.
  doisCalcanhares: montarArrasto({ ...NA_POEIRA, forca: 0.72, desvio: 4.6, largura: 1.3, serpente: 2.6, monte: 5 }),
  // Quem puxou parou para descansar duas vezes.
  interrompida: montarArrasto({ ...NA_POEIRA, paradas: [0.34, 0.68], monte: 8 }),
} as const satisfies VersoesDesenhadas
