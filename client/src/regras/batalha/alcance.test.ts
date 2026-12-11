/**
 * FASE 2, ITEM 6 DA ARRUMAÇÃO (docs/planos/arrumacao-2026-12/FASE-2-MAPA.md §6, "Selos de alcance"): a mira do jogador
 * acende a MESMA forma que o host confere. O host lê todos os selos de quem age (`selosDoAlcance`); a tela lê os selos da
 * carta que o recorte mandou pelo fio, que tem teto de 8 por ficha e recusa nome torto. O selo que muda o alcance não
 * pode ficar fora desse corte. Fichas, nomes e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { mudancasDoAlcanceNaTela } from '../../components/batalha/BatalhaDoJogador'
import type { MudancaDoAlcance } from '../../lib/batalha/alcance/condicoes'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from '../../lib/batalha/alcance/doGolpe'
import type { SeloDaBatalha } from '../../lib/batalha/combate'
import { turnosVazios } from '../../lib/batalha/turnos'
import { vistaParaJogador, type ContextoDoJogador } from '../../lib/batalha/vistaDoJogador'
import { novoCartao, novoPersonagem, type CartaoDaFicha } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'

const OP = SISTEMA_ONE_PIECE
const TOKEN = 'tok_ruan'
const DISPARO: CartaoDaFicha = { ...novoCartao('Disparo de Teste'), id: 'tec_disparo', alcance: { tipo: 'alvo', ate: 3 } }
const RUAN = { ...novoPersonagem(OP, 'jogador', 'Ruan'), id: 'p_ruan' }
/** Um selo inventado que encurta 1 casa: a técnica de 3 vai a 2. */
const NEBLINA: MudancaDoAlcance = { mexe: 'soma', n: -1, vale: 'tudo' }

/** 8 selos que não mexem no alcance (o teto do fio), na frente do que mexe. */
const OITO_SEM_ALCANCE: SeloDaBatalha[] = Array.from({ length: 8 }, (_, i) => ({ id: `selo_pista_${i}`, tokenId: TOKEN, nome: `Pista ${i + 1}`, turnos: 2, total: 2 }))

const DO_RUAN: ContextoDoJogador = {
  playerId: 'jog_ruan',
  meusTokens: new Set([TOKEN]),
  tokensNoRecorte: new Map([[TOKEN, 'Ruan']]),
  meusPersonagens: new Set([RUAN.id]),
  aliados: new Set(),
  equipes: undefined,
  personagens: [RUAN],
  sistema: OP,
}

/** A forma do Disparo no host (todos os selos) e na tela do Ruan (a carta que chegou pelo fio). */
function formasDoDisparo(selos: SeloDaBatalha[]) {
  const cena = { turnos: { ...turnosVazios(), cartas: [{ id: 'carta_ruan', tokenId: TOKEN, personagemId: RUAN.id }], vez: 'carta_ruan', selos }, registro: [], regras: null }
  const lido = lerEstadoParaJogador(JSON.parse(JSON.stringify(vistaParaJogador(cena, DO_RUAN))))
  const carta = lido?.cartas.find((candidata) => candidata.tokenId === TOKEN)
  const noHost = mudancasDoAlcanceDeQuemAge(selos, TOKEN, RUAN, OP)
  const naTela = mudancasDoAlcanceNaTela(carta?.selos, TOKEN, RUAN, OP)
  return {
    quemMudaNoHost: noHost.map((selo) => selo.alcance),
    host: alcanceDoGolpe(DISPARO, 'habilidades', noHost)?.forma,
    tela: alcanceDoGolpe(DISPARO, 'habilidades', naTela)?.forma,
  }
}

describe('a mira do jogador e o host leem os mesmos selos de alcance', () => {
  it('com 9 selos e só o 9º mudando o alcance, a tela acende a forma que o host confere (3 → 2)', () => {
    const nono: SeloDaBatalha = { id: 'selo_neblina', tokenId: TOKEN, nome: 'Neblina', turnos: 2, total: 2, alcance: NEBLINA }
    expect(formasDoDisparo([...OITO_SEM_ALCANCE, nono])).toEqual({ quemMudaNoHost: [NEBLINA], host: { tipo: 'alvo', ate: 2 }, tela: { tipo: 'alvo', ate: 2 } })
  })

  it('com o nome do selo torto (quebra de linha), a tela ainda conta o alcance dele como o host', () => {
    const torto: SeloDaBatalha = { id: 'selo_torto', tokenId: TOKEN, nome: 'Neb\nlina', turnos: 2, total: 2, alcance: NEBLINA }
    expect(formasDoDisparo([torto])).toEqual({ quemMudaNoHost: [NEBLINA], host: { tipo: 'alvo', ate: 2 }, tela: { tipo: 'alvo', ate: 2 } })
  })
})
