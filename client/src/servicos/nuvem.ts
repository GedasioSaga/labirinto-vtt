/**
 * FACHADA DA NUVEM PARA AS TELAS (Fase 3 da arrumação, muro tela-sem-rede da
 * guarda): publicar a pasta no Lobby, ligar e retomar a sala do site, decidir
 * as mudanças que esperam o mestre e salvar a ficha pela base. Só reexporta; a
 * regra continua em `net/nuvem/`. Os tipos ficam em `tipos/rede.ts`.
 *
 * A ponte do Lobby também entra na janela do Prelúdio: tudo o que sai daqui já
 * era carregado por ela. A lista de jogadores, que a página do jogador também
 * usa, fica em `membrosDoLobby.ts`.
 */

export { comandosDaR1 } from '../net/nuvem/comandosDaR1'
export { pastaDaNuvemNoApp, pastaNoDisco, primitivasDoTauri } from '../net/nuvem/discoDaNuvem'
export { comBase, marcaDaBase, salvarPelaBase, vaiAoLobby } from '../net/nuvem/emissor'
export { estadoNovo, gravarEstado, lerCampanhas, lerEstado } from '../net/nuvem/estadoNoDisco'
export { enviarImagens, imagensDasFichas } from '../net/nuvem/midiaNaNuvem'
export { decidirNoLobby, membrosPendentesDoApp, registrarELigar, retomarLobby } from '../net/nuvem/nuvemNoApp'
export { comInimigoLiberado, copiasDeTreino, estaLiberado, inimigosLiberadosDe, semImagemEmbutida } from '../net/nuvem/publicar'
