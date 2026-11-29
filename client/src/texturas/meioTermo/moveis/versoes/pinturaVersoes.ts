/**
 * As VERSÕES da pintura de parede (28/11/2026, `docs/design/pintura-objeto/`): as cinco pinturas de fábrica depois
 * da Paisagem (a 1ª, o desenho de `MONTADORES`) e a janela da imagem do mestre. A moldura, o tamanho, o prego e o
 * cordão são os mesmos em todas (`../pintura.ts`); só o que está na janela muda. A pegada não muda.
 */
import type { VersoesDesenhadas } from '.'
import { montarPinturaDe } from '../pintura'

export const versoesDoPintura: VersoesDesenhadas = {
  retrato: montarPinturaDe('retrato'),
  naturezaMorta: montarPinturaDe('naturezaMorta'),
  mar: montarPinturaDe('mar'),
  castelo: montarPinturaDe('castelo'),
  abstrato: montarPinturaDe('abstrato'),
  imagemSua: montarPinturaDe('imagemSua'),
}
