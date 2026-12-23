import { ehVideoDoYoutube, type VideoDoYoutube } from '../biblioteca'

/**
 * O SOM DO YOUTUBE NUM LUGAR (pedido do dono, 23/12/2026): como o som de um objeto ou de uma sala guarda no mapa que
 * vem do YouTube (`SomDoObjeto.fonte`), e como a falha dele volta do jogador ao mestre. Só o id conferido do vídeo:
 * o link colado nunca chega ao mapa nem à rede.
 */

/** Como a fonte começa no mapa gravado: `youtube:<id do vídeo>`. Os outros são `pronto:<nome>` e `midia:<id>`. */
const PREFIXO_DO_YOUTUBE = 'youtube:'
/** A instância do `som.falhou` de um lugar: `lugar-<id do vídeo>`. O mestre de antes não a conhece e a ignora. */
const PREFIXO_DO_LUGAR = 'lugar-'

export function refDoYoutube(video: VideoDoYoutube): string {
  return `${PREFIXO_DO_YOUTUBE}${video}`
}

function videoDepoisDe(prefixo: string, texto: unknown): VideoDoYoutube | null {
  if (typeof texto !== 'string' || !texto.startsWith(prefixo)) return null
  const video = texto.slice(prefixo.length)
  return ehVideoDoYoutube(video) ? video : null
}

/** O vídeo de uma fonte de som, ou `null` (é som pronto, é arquivo, ou o id é torto). */
export function videoDaFonte(fonte: unknown): VideoDoYoutube | null {
  return videoDepoisDe(PREFIXO_DO_YOUTUBE, fonte)
}

export function instanciaDoLugar(video: VideoDoYoutube): string {
  return `${PREFIXO_DO_LUGAR}${video}`
}

/** O vídeo que não tocou num lugar, pela instância do `som.falhou`; `null` = é a falha de um som da aba Sons. */
export function videoDaInstanciaDoLugar(instancia: string): VideoDoYoutube | null {
  return videoDepoisDe(PREFIXO_DO_LUGAR, instancia)
}
