/**
 * Lacuna 1 do auditor da fila 0.6.27 (item 35 das transformações, docs/design/transformacoes/PLANO.md): a mira do
 * jogador conta o Alcance da forma ligada pela MESMA função do host e do mestre (`mudancasDoAlcanceDeQuemAge`), depois
 * dos selos que o host já leu e mandou na carta. Fichas, nomes e números inventados.
 */
import { describe, expect, it } from 'vitest'
import type { MudancaDoAlcance } from '../../lib/batalha/alcance/condicoes'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from '../../lib/batalha/alcance/doGolpe'
import type { SeloDaBatalha } from '../../lib/batalha/combate'
import type { SeloParaJogador } from '../../lib/batalha/vistaDoJogador'
import { novoCartao, novoPersonagem, type CartaoDaFicha } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { mudancasDoAlcanceNaTela } from './BatalhaDoJogador'

const OP = SISTEMA_ONE_PIECE
const TOKEN = 'tok_ruan'
const FURIA: CartaoDaFicha = { ...novoCartao('Fúria'), id: 'furia', modificadores: [{ atributo: 'alcance', delta: 2 }] }
const DISPARO: CartaoDaFicha = { ...novoCartao('Disparo de Teste'), id: 'tec_disparo', alcance: { tipo: 'alvo', ate: 3 } }
/** Um selo inventado que encurta 1 casa: o host o lê (`mudancaDoSelo`) e manda o resultado na carta do jogador. */
const NEBLINA: MudancaDoAlcance = { mexe: 'soma', n: -1, vale: 'tudo' }
const NEBLINA_NO_HOST: SeloDaBatalha = { id: 'selo_neblina', tokenId: TOKEN, nome: 'Neblina', turnos: 2, total: 2, alcance: NEBLINA }
const NEBLINA_NA_CARTA: SeloParaJogador = { nome: 'Neblina', turnos: 2, alcance: NEBLINA }

function ruan(ligados: string[]) {
  const base = novoPersonagem(OP, 'jogador', 'Ruan')
  return { ...base, abas: { ...base.abas, transformacoes: [FURIA], habilidades: [DISPARO] }, cartoesAtivos: ligados }
}

describe('a mira do jogador com a forma ligada', () => {
  it('conta o Alcance +2 da forma como o host: a técnica de 3 chega a 5; desligada, fica nos 3; com um selo, a mesma lista do host', () => {
    const comAForma = mudancasDoAlcanceNaTela([], TOKEN, ruan(['furia']), OP)
    const desligada = mudancasDoAlcanceNaTela([], TOKEN, ruan([]), OP)
    const naTela = mudancasDoAlcanceNaTela([NEBLINA_NA_CARTA], TOKEN, ruan(['furia']), OP)
    const noHost = mudancasDoAlcanceDeQuemAge([NEBLINA_NO_HOST], TOKEN, ruan(['furia']), OP)
    expect([alcanceDoGolpe(DISPARO, 'habilidades', comAForma)?.forma, alcanceDoGolpe(DISPARO, 'habilidades', desligada)?.forma, naTela]).toEqual([
      { tipo: 'alvo', ate: 5 },
      { tipo: 'alvo', ate: 3 },
      noHost,
    ])
  })
})
