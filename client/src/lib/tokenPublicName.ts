import type { Token } from '../types/map'

/** As três escolhas de "Nome para os jogadores" no painel da ficha. */
export type TokenPublicNameMode = 'same' | 'other' | 'none'

/**
 * Qual escolha o campo guarda. Qualquer coisa que não seja texto nem `null`
 * (ausente, ou valor torto que escapou da leitura do disco) é "O mesmo" — o
 * que a ficha sempre mostrou.
 */
export function tokenPublicNameMode(publicName: Token['publicName']): TokenPublicNameMode {
  if (publicName === null) return 'none'
  return typeof publicName === 'string' ? 'other' : 'same'
}

/**
 * A ficha como um jogador a recebe. O dono vê o nome real; os outros, o nome
 * público. Nos dois casos `publicName` sai do objeto: o dono não precisa saber
 * como a mesa o vê, e o nome de trabalho nunca é lido fora do recorte.
 * Ficha sem o campo volta pela mesma referência.
 */
export function tokenAsSeenByPlayer(token: Token, isOwner: boolean): Token {
  if (!('publicName' in token) && !('nomeDoVerbete' in token) && !('tituloCopiado' in token) && !('paginaDoPreludio' in token)) return token
  // `publicName`, `nomeDoVerbete`, `tituloCopiado` e `paginaDoPreludio` descartados de propósito: é só o rest que viaja.
  const { publicName, nomeDoVerbete: doPreludio, tituloCopiado: _doMestre, paginaDoPreludio: _soDoMestre, ...rest } = token
  // Verbete oculto do Prelúdio: nem quem joga com o token lê o nome (a ficha emprestada, o NPC atribuído), até o mestre revelar.
  if (isOwner && !(typeof doPreludio === 'string' && publicName === null)) return rest
  if (publicName === null) return { ...rest, name: '' }
  return typeof publicName === 'string' ? { ...rest, name: publicName } : rest
}

/**
 * Leitura do disco (mão única): texto e `null` ficam; qualquer outro valor
 * (arquivo editado à mão) some — a ficha volta a "O mesmo". Ficha sem o campo
 * ou com valor válido volta pela mesma referência, sem ganhar chave nova.
 */
export function tokenPublicNameFromFile(lido: Token): Token {
  const token = semPaginaTorta(semLigacaoTorta(lido))
  const value: unknown = token.publicName
  if (value === undefined || value === null || typeof value === 'string') return token
  const { publicName: _torto, ...rest } = token
  return rest
}

/** A ligação com o Prelúdio que não é texto (arquivo editado à mão) sai sozinha; o nome continua como o `publicName` manda. */
function semLigacaoTorta(token: Token): Token {
  const ligacao: unknown = token.nomeDoVerbete
  const copia: unknown = token.tituloCopiado
  const ligado = typeof ligacao === 'string' && ligacao !== ''
  if ((ligacao === undefined || ligado) && (copia === undefined || (ligado && typeof copia === 'string'))) return token
  const { nomeDoVerbete: _torta, tituloCopiado: _torto, ...rest } = token
  return ligado ? { ...rest, nomeDoVerbete: ligacao } : rest
}

/** O mesmo com a página que só diz de quem é o boneco. */
function semPaginaTorta(token: Token): Token {
  const pagina: unknown = token.paginaDoPreludio
  if (pagina === undefined || (typeof pagina === 'string' && pagina !== '')) return token
  const { paginaDoPreludio: _torta, ...rest } = token
  return rest
}
