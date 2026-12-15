/**
 * Versão do CANHÃO DE JATO (14/12/2026): `vazio`, o tanque sem o composto. O visor fica escuro e riscado, com a borra seca
 * no pé do vidro; o ponteiro do manômetro desce ao zero; a ponta do bico guarda só a crosta seca, sem o pingo; e a poça do
 * chão vira mancha seca. O bico, o tanque, o carrinho e a mangueira são os do desenho cheio (`canhaoDeJato.ts`).
 */
import { canhaoDeJatoNo } from '../canhaoDeJato'
import type { VersoesDesenhadas } from '.'

export const versoesDoCanhaoDeJato: VersoesDesenhadas = {
  vazio: canhaoDeJatoNo('vazio'),
}
