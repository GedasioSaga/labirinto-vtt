/**
 * As versões da PLACA DE PRESSÃO (L01 do plano de arte por tema, 28/11/2026). A 1ª, a QUADRADA, é o desenho do próprio tipo
 * (`montarPlacaDePressao`); aqui ficam as outras, desenhadas nos arquivos da placa para a moldura e o sulco serem os mesmos. Desde
 * 29/12/2026 cada feitio tem o par solta e afundada (`regras/placa/estado.ts`): o losango, a de metal e a rente ao piso.
 */
import type { VersoesDesenhadas } from '.'
import { montarPlacaDePressaoAfundada, montarPlacaDePressaoLosango, montarPlacaDePressaoLosangoAfundado } from '../placaDePressao'
import { montarPlacaDeMetal, montarPlacaDeMetalAfundada, montarPlacaRente, montarPlacaRenteAfundada } from '../placaDePressaoDeMetal'

export const versoesDoPlacaDePressao: VersoesDesenhadas = {
  losango: montarPlacaDePressaoLosango,
  afundada: montarPlacaDePressaoAfundada,
  losangoAfundado: montarPlacaDePressaoLosangoAfundado,
  metal: montarPlacaDeMetal,
  metalAfundada: montarPlacaDeMetalAfundada,
  escondida: montarPlacaRente,
  escondidaAfundada: montarPlacaRenteAfundada,
}
