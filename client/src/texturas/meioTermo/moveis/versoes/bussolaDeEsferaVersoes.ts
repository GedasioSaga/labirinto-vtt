/** As versões desenhadas da bússola de esfera (14/12/2026): a de uma agulha é o desenho do arquivo principal. */
import type { VersoesDesenhadas } from '.'
import { montarBussolaDeEsferaQuebrada, montarBussolaDeEsferaTresAgulhas } from '../bussolaDeEsfera'

export const versoesDaBussolaDeEsfera: VersoesDesenhadas = {
  tresAgulhas: montarBussolaDeEsferaTresAgulhas,
  quebrada: montarBussolaDeEsferaQuebrada,
}
