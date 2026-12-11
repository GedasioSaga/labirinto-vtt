/**
 * ROTA PROTEGIDA (Fase 2 da arrumação, item 2): cada mensagem recebida roda isolada.
 *
 * Uma rota que lança vira um aviso no console e quem chama recebe `seFalhar()`: a sessão segue e a
 * próxima mensagem é tratada. O aviso leva o lado, a rota e o erro; nunca o conteúdo da mensagem.
 *
 * SEM ROLLBACK, de propósito. O que a rota já mudou antes de lançar FICA mudado: os mapas e listas
 * do closure do mestre (`net/hostSession.ts`) e o `state` do jogador (`player/playerConnection.ts`).
 * Desfazer pediria saber tudo o que cada rota toca. A proteção só garante que um erro não derruba
 * a sessão inteira nem as mensagens seguintes.
 */

/** Teto do texto do erro no aviso: o bastante para achar a causa, sem despejar nada grande. */
const ERRO_NO_AVISO_MAX = 200
/** Teto do nome da rota no aviso: os `type` do protocolo cabem com folga. */
const ROTA_NO_AVISO_MAX = 60

export function rodarRotaProtegida<R>(lado: 'mestre' | 'jogador', rota: string, tratar: () => R, seFalhar: () => R): R {
  try {
    return tratar()
  } catch (erro) {
    console.warn(`[rede] ${lado}: a rota "${rota}" falhou e foi ignorada (${descreverErro(erro)}); a sessão segue.`)
    return seFalhar()
  }
}

/** O nome da rota a partir do `type` do fio: só texto curto; o resto vira `?`. */
export function nomeDaRota(type: unknown): string {
  return typeof type === 'string' && type.length > 0 && type.length <= ROTA_NO_AVISO_MAX ? type : '?'
}

function descreverErro(erro: unknown): string {
  const texto = erro instanceof Error ? `${erro.name}: ${erro.message}` : 'erro sem Error'
  return texto.length > ERRO_NO_AVISO_MAX ? `${texto.slice(0, ERRO_NO_AVISO_MAX)}...` : texto
}
