/** As outras PLATAFORMAS DE MADEIRA: a sem escada, que emenda numa passarela, e a quebrada. */
import { montarPlataformaQuebrada, montarPlataformaSemEscada } from '../plataformaDeMadeira'
import type { VersoesDesenhadas } from '.'

export const versoesDaPlataformaDeMadeira = { semEscada: montarPlataformaSemEscada, quebrada: montarPlataformaQuebrada } as const satisfies VersoesDesenhadas
