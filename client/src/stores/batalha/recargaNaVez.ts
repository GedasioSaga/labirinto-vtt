import { cartaDaVez } from '../../lib/batalha/turnos'
import { comMudanca, nomeDaCarta } from './cena'
import type { NucleoDaBatalha } from './nucleo'
import { recargaPedida } from './recargaDoPente'
import type { BatalhaState } from './tipos'

/**
 * RECARREGAR / TROCAR BALA NA VEZ (docs/design/itens-rework/PLANO.md, E6a: "trocar de bala conta como
 * recarga"; protótipo `fazerRecarga` com `balaQuer`). Pedido da sessão de 09/12/2026: com bala perfurante
 * na mochila, o jogador não tinha onde recarregar com ela na batalha (só a recarga sozinha do pente
 * zerado existia, com a mesma bala).
 *
 * Na vez da carta, quem age (o jogador pela LAN, o host já conferiu a posse; o mestre na Mesa) escolhe a
 * bala: a regra mora em `recargaPedida` (`stores/batalha/recargaDoPente.ts`), a mesma recarga da mesa.
 * Vira linha "acao" do registro com Desfazer (mochila, ação gasta e espera voltam juntas); a linha só sai
 * ao dono e aos aliados (`personagemIds`), como a das armas: a mochila do NPC é segredo.
 */
export function criarRecargaNaVez(nucleo: NucleoDaBatalha) {
  const { mesa, cenaDe, mesaDoRpg, gravarCena } = nucleo

  const acoes: Pick<BatalhaState, 'recarregar'> = {
    recarregar: (sceneKey, autor, vez, armaId, balaId) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return 'A batalha não está ligada nesta cena'
      const { turnos } = cena
      const carta = cartaDaVez(turnos)
      if (carta === null || carta.id !== vez.cartaId || turnos.rodada !== vez.rodada) return 'A vez já passou'
      const feita = recargaPedida(mesa, sceneKey, { carta, chaveDoGasto: carta.id, regras: cena.regras }, turnos, armaId, balaId)
      if ('motivo' in feita) return feita.motivo
      const nome = nomeDaCarta(carta, mesaDoRpg().personagens)
      const personagemIds = carta.personagemId === null ? [] : [carta.personagemId]
      gravarCena(sceneKey, comMudanca(cena, feita.turnos, { tipo: 'acao', texto: `${nome} ${feita.texto ?? 'recarregou'}`, autor, tokenIds: [carta.tokenId], personagemIds, reversao: { tipo: 'composta', partes: feita.partes } }))
      return null
    },
  }
  return { acoes }
}
