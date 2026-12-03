import type { HostBridge } from '../net/hostBridge'

/**
 * O NPC ENTREGA (N2, pedido do dono de 02/12: "Mestre manda pelo NPC"; docs/design/itens-rework/PLANO.md, "Troca
 * com NPC e fim do Caderno (02/12)"). O "Entregar item" do cartão do token e da ficha do NPC, e o aviso do "Dar a…"
 * da ficha do mestre a uma ficha de jogador, saem pela sala aberta: quem é dono de qual ficha só a sessão sabe. O App
 * liga a ponte uma vez (o molde do `ligarSalaAoEnvio`); sem sala aberta ela devolve `null`.
 */
export type PonteDaEntrega = Pick<HostBridge, 'alvosDaEntregaDoNpc' | 'entregarDoNpc' | 'avisarEntregaDaFicha'>

let ponteDaSala: () => PonteDaEntrega | null = () => null

/** O App liga a ponte da sala; `null` desliga (sala fechada, teste). */
export function ligarSalaAEntrega(fonte: (() => PonteDaEntrega | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** A ponte de agora: `null` = sala fechada (nenhuma ficha de jogador a quem entregar). */
export function ponteDaEntrega(): PonteDaEntrega | null {
  return ponteDaSala()
}
