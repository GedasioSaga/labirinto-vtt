import { quedasDaCena } from '../components/batalha/dadosDaQueda'
import type { MesaDoMestre } from '../components/batalha/mesaDoMestre'
import type { RespostaDaQueda } from '../lib/batalha/combate'
import type { PendenteNoEspelho } from './tipos'

/**
 * A peça "De pé" na janela da batalha: o NPC que caiu a 0 é um pendente do mestre ("Capanga caiu"), com uma resposta por
 * técnica aberta e "Cair". A pergunta do jogador fica com ele, como o pedido de ajuda entre jogadores.
 */

/** O id do pendente que é uma queda (o resto é golpe|ficha ou "ajuda:"). */
const PREFIXO_DA_QUEDA = 'queda:'
const RESPOSTA_CAIR = 'cair'
/** A técnica leva prefixo: um cartão chamado "cair" não vira a resposta "Cair". */
const PREFIXO_DO_ATIVAR = 'ativar:'

export function quedasDoMestreNoEspelho(mesa: MesaDoMestre): PendenteNoEspelho[] {
  return quedasDaCena(mesa, 'npc').map((queda): PendenteNoEspelho => ({
    id: `${PREFIXO_DA_QUEDA}${queda.tokenId}`,
    titulo: `${queda.quem ?? 'O NPC'} caiu`,
    quem: 'Você',
    doMestre: true,
    desde: null,
    ativa: true,
    respostas: [...queda.tecnicas.map((tecnica) => ({ chave: `${PREFIXO_DO_ATIVAR}${tecnica.cartaoId}`, rotulo: `Ativar ${tecnica.nome}`, bloqueio: tecnica.motivo })), { chave: RESPOSTA_CAIR, rotulo: 'Cair', bloqueio: null }],
    nota: queda.tecnicas.map((tecnica) => `${tecnica.nome}: ${tecnica.linhas.map((linha) => `${linha.rotulo.toLocaleLowerCase('pt-BR')}, ${linha.texto}`).join('. ')}.`).join(' '),
    golpe: null,
  }))
}

/** A resposta clicada na janela; `null` = o pendente não é de queda; `'torta'` = resposta desconhecida. */
export function respostaDaQuedaNaJanela(pendente: string, resposta: string): RespostaDaQueda | 'torta' | null {
  if (!pendente.startsWith(PREFIXO_DA_QUEDA)) return null
  const tokenId = pendente.slice(PREFIXO_DA_QUEDA.length)
  if (resposta === RESPOSTA_CAIR) return { tokenId, cartaoId: null }
  return resposta.startsWith(PREFIXO_DO_ATIVAR) ? { tokenId, cartaoId: resposta.slice(PREFIXO_DO_ATIVAR.length) } : 'torta'
}
