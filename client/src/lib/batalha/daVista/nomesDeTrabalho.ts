import type { BatalhaEmTurnos } from '../ponte'
import type { InvocadoNaBatalha } from '../combate'
import type { CartaDaOrdem } from '../turnos'
import { partesDe } from '../doRegistro/vez'
import type { NomeDeTrabalho } from '../nomesParaOJogador'
import type { ContextoDoJogador } from './tipos'

/**
 * Os nomes que os textos desta batalha usam para cada ficha (0.6.39, vazamento 1): o do token na inclusão (`carta.nome`),
 * o da ficha de personagem e o do invocado. É o que o `trocaDeNomes` procura no registro que vai ao jogador. As fichas
 * que já saíram da luta vêm das reversões do registro: a linha que fala delas ainda sai.
 */
export function nomesDeTrabalho(cena: BatalhaEmTurnos, ctx: ContextoDoJogador): NomeDeTrabalho[] {
  const nomes: NomeDeTrabalho[] = []

  const daCarta = ({ tokenId, nome, personagemId, bando }: CartaDaOrdem): void => {
    // A carta do bando não é ficha do mapa: o texto fala dos invocados, um a um.
    if (bando !== undefined) return
    const naTela = ctx.tokensNoRecorte.get(tokenId)
    const minha = personagemId !== null && ctx.meusPersonagens.has(personagemId)
    // A ficha dele fora do recorte (outra cena, outro piso) continua sendo a dele.
    if (minha && naTela === undefined) return
    if (nome !== undefined) nomes.push({ tokenId, nome })
    const daFicha = personagemId === null || minha ? undefined : ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome
    if (daFicha === undefined) return
    // O nome da ficha do aliado com o rosto à vista não é segredo: o texto fica como está.
    const aliadoAVista = personagemId !== null && ctx.aliados.has(personagemId) && naTela !== undefined && (naTela === nome || naTela === daFicha)
    if (!aliadoAVista) nomes.push({ tokenId, nome: daFicha })
  }
  const doInvocado = ({ tokenId, nome, donoPersonagemId, erguido }: InvocadoNaBatalha): void => {
    // O invocado dele ou de aliado tem o nome que o dono deu. O erguido é uma ficha de verdade, com nome de trabalho.
    const doLadoDele = ctx.meusPersonagens.has(donoPersonagemId) || ctx.aliados.has(donoPersonagemId)
    if (erguido !== undefined || !doLadoDele) nomes.push({ tokenId, nome })
  }

  cena.turnos.cartas.forEach(daCarta)
  cena.turnos.invocados?.forEach(doInvocado)
  for (const linha of cena.registro) {
    for (const parte of partesDe(linha.reversao)) {
      if (parte.tipo === 'cartaRemovida') daCarta(parte.carta)
      else if (parte.tipo === 'vez') parte.antes.removidas.forEach(({ carta }) => daCarta(carta))
      else if (parte.tipo === 'invocadoSaiu' || parte.tipo === 'invocacaoColocada') doInvocado(parte.invocado)
    }
  }
  return nomes
}
