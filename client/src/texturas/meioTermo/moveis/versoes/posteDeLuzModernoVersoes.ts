/**
 * As versões do POSTE DE LUZ MODERNO (L11 do plano de arte por tema, 28/11/2026). A 1ª, o SIMPLES (o poste na ponta
 * e um braço só), é o desenho do próprio tipo (`montarPosteDeLuzModerno`); aqui fica o DUPLO, o poste de canteiro com
 * um braço para cada lado, desenhado no mesmo arquivo do tipo para o poste, o braço e a luminária serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarPosteDeLuzModernoDuplo } from '../posteDeLuzModerno'

export const versoesDoPosteDeLuzModerno: VersoesDesenhadas = {
  duplo: montarPosteDeLuzModernoDuplo,
}
