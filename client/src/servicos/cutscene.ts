/**
 * FACHADA DA CUTSCENE PARA AS TELAS (Fase 3 da arrumação, muro tela-sem-rede da
 * guarda): a página Cutscenes do livro toca o vídeo pela rede da sala (ou na
 * janela de teste), corta o título no teto do protocolo e tira o vídeo da
 * galeria do site. Só reexporta; a regra continua em `net/`. Os tipos ficam em
 * `tipos/rede.ts`.
 */

export { CUTSCENE_TITULO_MAX } from '../net/protocol'
export { assinarRedeDaCutscene, lugarDaRedeDaCutscene, redeDaCutscene, redeDaCutsceneEm } from '../net/redeDaCutscene'
export { GALERIA_VIDEO_MAX_BYTES, mensagemDaFalha, tirarDaGaleria } from '../net/nuvem/galeriaNaNuvem'
