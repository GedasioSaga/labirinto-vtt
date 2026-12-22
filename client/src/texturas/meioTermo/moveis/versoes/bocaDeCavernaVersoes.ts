/**
 * As VERSÕES da boca de caverna (22/12/2026). A 1ª, a toca de bicho, é o desenho do próprio tipo (`montarBocaDeCaverna`);
 * aqui ficam a de rocha lisa, a das pedras em meia-lua no chão (o id `arco` ficou do primeiro desenho), a da mina, com a
 * viga na borda do teto e o trilho, e a da mina tapada com tábuas.
 */
import type { VersoesDesenhadas } from '.'
import { montarBocaDeCavernaComPedras, montarBocaDeCavernaLisa, montarBocaDeMina, montarBocaDeMinaTapada } from '../bocaDeCaverna'

export const versoesDaBocaDeCaverna: VersoesDesenhadas = {
  lisa: montarBocaDeCavernaLisa,
  arco: montarBocaDeCavernaComPedras,
  mina: montarBocaDeMina,
  tapada: montarBocaDeMinaTapada,
}
