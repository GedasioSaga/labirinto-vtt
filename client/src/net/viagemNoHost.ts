/**
 * A VIAGEM NO HOST (27/12/2026): a mensagem `fundo.viagem` (`protocoloDaViagem.ts`) de cada jogadora. O app já põe na cena de
 * dentro o que ela sente (`HostScene.viagem`, `stores/viagemStore.ts`); aqui se escolhe o que sai e quando. Quem está fora do
 * veículo não recebe nada, nem o aviso de parada; quem está dentro só recebe depois da primeira andada.
 */
import type { HostScene } from './sessao/mundoDaSessao'
import type { FundoDaViagemHostMessage } from './protocoloDaViagem'

/** `enviadas`: por jogador, o que saiu da última vez. Registrado como `'conexao'`: a conexão nova recebe de novo. */
export function criarViagemNoHost(enviadas: Map<string, string>) {
  function viagemPara(playerId: string, scene: HostScene): FundoDaViagemHostMessage[] {
    const sente = scene.viagem
    // Campo a campo: o que a cena ganhar a mais um dia não sai por engano.
    const viagem = sente === undefined ? undefined : { ritmo: sente.ritmo, frente: sente.frente, fundo: sente.fundo, balanco: sente.balanco, som: sente.som }
    const chave = viagem === undefined ? '' : JSON.stringify(viagem)
    if ((enviadas.get(playerId) ?? '') === chave) return []
    enviadas.set(playerId, chave)
    return [{ type: 'fundo.viagem', ...(viagem === undefined ? {} : { viagem }) }]
  }
  return { viagemPara }
}
