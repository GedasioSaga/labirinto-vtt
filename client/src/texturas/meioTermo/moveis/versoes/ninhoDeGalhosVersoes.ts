/** O NINHO DE GALHOS com três ovos de pinta na cova. A casca é a de `ovoDeBicho.ts`, menor. */
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { montarNinhoDeGalhos, PEGADA_DO_NINHO } from '../ninhoDeGalhos'
import { formaDoOvo, MARFIM, pintasDe, porOvo, porSombraDoOvo, VERDE_AGUA, type Ovo } from '../ovoDeBicho'
import type { VersoesDesenhadas } from '.'

/** Do fundo para a frente. */
const OVOS: readonly Ovo[] = [
  { x: 1, y: -8, ang: 0.3, a: 12.4, b: 9.4, sem: 21 },
  { x: -8.4, y: 6, ang: 2.2, a: 11.6, b: 9, sem: 24 },
  { x: 9.4, y: 6.4, ang: -0.9, a: 12, b: 9.2, sem: 27 },
]

export const versoesDoNinhoDeGalhos = {
  comOvos: (c, cena) => {
    montarNinhoDeGalhos(c, cena)
    noTamanho(c, cena, PEGADA_DO_NINHO, (alvo) => {
      OVOS.forEach((ovo, i) => {
        const casca = i === 1 ? MARFIM : VERDE_AGUA
        porSombraDoOvo(alvo, formaDoOvo(ovo), ovo.b)
        porOvo(c, alvo, ovo, casca, pintasDe(ovo, casca), { dist: 3, forca: 0.34, suave: 2 })
      })
    })
  },
} as const satisfies VersoesDesenhadas
