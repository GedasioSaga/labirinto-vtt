/**
 * A ENTREGA de uma rodada da lista "Ao acionar" que não veio de um toque (o "Acionar agora" do mestre e a placa de pressão), no molde da do
 * toque (`automacaoNaPonte.ts`): o eco, a tela nova a todos, e cada frase e cada som do Avisar às donas das fichas na sala. O "a quem
 * tocou" vai a `quemTocou`, quem pisou na placa; foi o mestre: não tem a quem ir. Serve à sala aberta e à ponte da Visão de jogador.
 */
import { pedidoDoSomDoAviso, type RodadaDaAutomacao } from './automacaoNaPonte'
import type { HostBridge } from './tiposDaPonte'

/** O que a entrega usa da ponte: quem joga, o recado só dela, o som e a tela nova. */
export type SalaDaAutomacao = Pick<HostBridge, 'players' | 'playerNote' | 'notifyMapChanged' | 'tocarSomAoVivo' | 'soltarEco'>

export function entregarNaSala(sala: SalaDaAutomacao, rodada: RodadaDaAutomacao, quemTocou: string | undefined): void {
  if (rodada.eco !== undefined) sala.soltarEco(rodada.eco)
  sala.notifyMapChanged()
  const jogadores = sala.players()
  for (const aviso of rodada.avisos) {
    const para = aviso.para === 'quemTocou'
      ? (quemTocou === undefined ? [] : [quemTocou])
      : jogadores.filter((j) => j.tokenIds.some((id) => aviso.fichas.includes(id))).map((j) => j.playerId)
    if (aviso.frase !== '') for (const playerId of para) sala.playerNote(playerId, aviso.frase)
    if (aviso.som !== undefined && para.length > 0) sala.tocarSomAoVivo(pedidoDoSomDoAviso(aviso.som), { tipo: 'escolhidos', playerIds: para })
  }
}
