import { motivoDaAcao } from '../../lib/batalha/acoes'
import { travaDoToken } from '../../lib/batalha/condicoes'
import { acoesDaCarta } from '../../lib/batalha/doGolpe/contexto'
import type { TiroNaVez } from '../../lib/batalha/ponte'
import { novoIdDeLinha } from '../../lib/batalha/registro'
import { cartaDaVez, contrasQueSeguramAVez } from '../../lib/batalha/turnos'
import { comMudanca, nomeDaCarta } from './cena'
import type { NucleoDaBatalha } from './nucleo'
import { gastarNaVez } from './recargaDoPente'
import type { BatalhaState } from './tipos'

const FORA_DA_BATALHA: TiroNaVez = { linha: null }

/**
 * O TIRO DE CANHÃO NA BATALHA (25/12/2026): só na vez de quem está no canhão, e gasta a ação Simples dela, como o Atacar.
 * Aqui só a vez e a ação: a mira e onde a bala cai são de `regras/canhao.ts`, e o dano é da carta do mestre.
 *
 * A linha é do mestre, e não de quem atirou: a bala já caiu, então a jogadora não a desfaz para atirar de novo. Quem devolve
 * a ação é o mestre, no registro ou no "Desfazer o tiro" da carta. A linha não diz em que nem em quem ela atirou.
 */
export function criarCanhaoNaVez({ cenaDe, mesaDoRpg, gravarCena }: Pick<NucleoDaBatalha, 'cenaDe' | 'mesaDoRpg' | 'gravarCena'>) {
  const acoes: Pick<BatalhaState, 'tiroDeCanhao'> = {
    tiroDeCanhao: (sceneKey, tokenId, gastar) => {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return FORA_DA_BATALHA
      const { turnos, regras } = cena
      const carta = cartaDaVez(turnos)
      if (!turnos.cartas.some((c) => c.tokenId === tokenId)) return { recusa: 'foraDaBatalha' }
      if (carta === null || carta.tokenId !== tokenId || contrasQueSeguramAVez(turnos).length > 0) return { recusa: 'naoESuaVez' }
      if (travaDoToken(turnos.selos, tokenId) !== null) return { recusa: 'semAgir' }
      const { personagens, sistema } = mesaDoRpg()
      const personagem = personagens.find((p) => p.id === carta.personagemId) ?? null
      if (motivoDaAcao(acoesDaCarta({ turnos, carta, personagem, sistema, regras }), 'simples') !== null) return { recusa: 'semAcao' }
      if (!gastar) return { linha: null }
      const gasto = gastarNaVez(turnos, carta.id, 'simples')
      const linha = novoIdDeLinha()
      gravarCena(sceneKey, comMudanca(cena, gasto.turnos, { id: linha, tipo: 'acao', texto: `${nomeDaCarta(carta, personagens)} atirou do canhão`, tokenIds: [tokenId], reversao: { tipo: 'composta', partes: gasto.partes } }))
      return { linha }
    },
  }
  return { acoes }
}
