/**
 * As VERSÕES da boca de caverna (22/12/2026). A 1ª, de rocha lisa, é o desenho do próprio tipo (`montarBocaDeCaverna`);
 * aqui ficam a do arco de pedras, a da mina com o pórtico e o trilho, a da mina tapada com tábuas e a toca de bicho.
 */
import type { VersoesDesenhadas } from '.'
import { montarBocaDeCavernaComArco, montarBocaDeMina, montarBocaDeMinaTapada, montarTocaDeBicho } from '../bocaDeCaverna'

export const versoesDaBocaDeCaverna: VersoesDesenhadas = {
  arco: montarBocaDeCavernaComArco,
  mina: montarBocaDeMina,
  tapada: montarBocaDeMinaTapada,
  toca: montarTocaDeBicho,
}
