/**
 * As versões da LIXEIRA DE RUA (L11 do plano de arte por tema, 28/11/2026). A 1ª, a LIXEIRA (a dupla de poste da
 * coleta), é o desenho do próprio tipo (`montarLixeiraDeRua`); aqui ficam o CONTÊINER de quatro rodas e a CAÇAMBA de
 * entulho, desenhados no mesmo arquivo do tipo para a pintura, o lixo e a sujeira serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarLixeiraDeRuaCacamba, montarLixeiraDeRuaConteiner } from '../lixeiraDeRua'

export const versoesDoLixeiraDeRua: VersoesDesenhadas = {
  conteiner: montarLixeiraDeRuaConteiner,
  cacamba: montarLixeiraDeRuaCacamba,
}
