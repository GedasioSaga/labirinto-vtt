import type { BatalhaEmTurnos } from '../ponte'
import type { InvocadoNaBatalha } from '../combate'
import type { CartaDaOrdem } from '../turnos'
import { partesDe } from '../doRegistro/vez'
import type { NomeDeTrabalho } from '../nomesParaOJogador'
import type { ContextoDoJogador } from './tipos'

/**
 * As cartas desta luta: as da ordem e as de quem já saiu (a linha que tirou a carta a guarda, para o Desfazer). As linhas que
 * falam de quem saiu ainda vão ao jogador, e quem estava disfarçado continua disfarçado nelas.
 */
export function cartasDaLuta({ turnos, registro }: BatalhaEmTurnos): CartaDaOrdem[] {
  const cartas = [...turnos.cartas]
  for (const linha of registro) {
    for (const parte of partesDe(linha.reversao)) {
      if (parte.tipo === 'cartaRemovida') cartas.push(parte.carta)
      else if (parte.tipo === 'vez') cartas.push(...parte.antes.removidas.map(({ carta }) => carta))
    }
  }
  return cartas
}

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

  cartasDaLuta(cena).forEach(daCarta)
  cena.turnos.invocados?.forEach(doInvocado)
  for (const linha of cena.registro) {
    for (const parte of partesDe(linha.reversao)) {
      if (parte.tipo === 'invocadoSaiu' || parte.tipo === 'invocacaoColocada') doInvocado(parte.invocado)
    }
  }
  return nomes
}
