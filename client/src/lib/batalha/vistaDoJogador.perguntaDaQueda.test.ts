// @vitest-environment node
/**
 * A PERGUNTA DA QUEDA NO RECORTE DO JOGADOR (a peça "De pé", 28/12/2026): a dona da ficha que caiu a 0 recebe a pergunta,
 * que passa pelo fio e vira a caixa com o preço, o dado e os turnos (recarregar a página pede o mesmo recorte de novo). Os
 * outros só veem o selo "De pé" com a conta de turnos: nada da técnica, da pergunta nem de quem bateu.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { comOsRequisitosDoModelo } from '../../components/batalha/editor/requisitosDoCartao'
import { quedasDoRecorte } from '../../components/batalha/dadosDaQueda'
import { rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA } from './mecanica/modelosDaQueda'
import { PECA_DE_PARTIDA } from './mecanica/pecas'
import { seloDePeNovo } from './queda'
import { turnosVazios, type TurnosDaCena } from './turnos'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'

const ROSA = 'p_rosa'
const YUME = 'p_yume'
const NOME = 'Última Força'

function aTecnica(id: string, oculta: boolean): CartaoDaFicha {
  const montado = cartaoComAMecanica({ ...novoCartao(NOME), id, ...(oculta ? { oculta: true } : {}) }, mecanicaDoModeloDaQueda('segurarAQueda', SISTEMA_DO_LABORATORIO), 'mestre', { personagem: rosa.ficha, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error('o editor recusou o modelo da queda')
  return comOsRequisitosDoModelo(montado, MODELOS_DA_QUEDA[0]?.requisitos ?? [])
}

const caida: Personagem = {
  ...rosa.ficha,
  id: ROSA,
  tipo: 'jogador',
  recursos: { ...rosa.ficha.recursos, hp: 0, sp: 50 },
  abas: { ...rosa.ficha.abas, habilidades: [aTecnica('tec_a', false), aTecnica('tec_oculta', true)] },
}
const personagens: Personagem[] = [caida, { ...yume.ficha, id: YUME, tipo: 'jogador' }]
const cartas = [ROSA, YUME].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))
const base: TurnosDaCena = { ...turnosVazios(), cartas, vez: `carta_${YUME}` }
const perguntando: TurnosDaCena = { ...base, quedas: { [ROSA]: { tokenId: `tok_${ROSA}`, fase: 'pergunta', tecnicas: ['tec_a', 'tec_oculta'], porQuem: { personagemId: YUME, tokenId: `tok_${YUME}` } } } }

function contextoDe(personagemId: string): ContextoDoJogador {
  return {
    playerId: `jog_${personagemId}`,
    meusTokens: new Set([`tok_${personagemId}`]),
    tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa'], [`tok_${YUME}`, 'Yume']]),
    meusPersonagens: new Set([personagemId]),
    aliados: new Set(),
    equipes: undefined,
    personagens,
    sistema: SISTEMA_DO_LABORATORIO,
  }
}

const peloFio = (turnos: TurnosDaCena, personagemId: string) => {
  const cru = JSON.stringify(vistaParaJogador({ turnos, registro: [], regras: null }, contextoDe(personagemId)))
  return { cru, lido: lerEstadoParaJogador(JSON.parse(cru)) }
}

describe('a pergunta da queda no recorte', () => {
  it('a dona recebe a pergunta e a caixa diz o preço, o dado e os turnos; a técnica escondida dela fica com o mestre', () => {
    const { cru, lido } = peloFio(perguntando, ROSA)
    const [pergunta, ...outras] = quedasDoRecorte({ combates: lido?.meus, meus: [caida], sistema: SISTEMA_DO_LABORATORIO, selos: [], nomeDe: () => 'Rosa', comNome: false })
    const [tecnica, ...mais] = pergunta?.tecnicas ?? []
    expect([outras.length, mais.length, pergunta?.quem, tecnica?.nome, tecnica?.motivo, cru.includes('tec_oculta')]).toEqual([0, 0, null, NOME, null, false])
    expect(tecnica?.linhas.map((linha) => `${linha.rotulo}: ${linha.texto}`)).toEqual([
      'Preço: 20 SP',
      'Ganha: 3 turnos de pé, com 1 de vida',
      'A cada turno: Pagar 10 SP e tirar 8 ou mais no d20 (sobe 2 a cada turno); se falhar, cai',
      'Depois: No fim dos turnos, cai',
      'Cansaço: Atributos pela metade até o fim da batalha, como todo Overload',
    ])
  })

  it('quem está do outro lado só vê o selo com os turnos, e a carta dela não conta como caída', () => {
    const selo = seloDePeNovo(PECA_DE_PARTIDA.dePe, { tokenId: `tok_${ROSA}`, cartaoId: 'tec_a', origem: NOME, derrubados: 0 }, base, 's1')
    const dePe: TurnosDaCena = { ...base, selos: [selo], quedas: { [ROSA]: { tokenId: `tok_${ROSA}`, fase: 'dePe' } } }
    const esperando = peloFio(perguntando, YUME)
    const vendo = peloFio(dePe, YUME)
    const carta = vendo.lido?.cartas.find((candidata) => candidata.tokenId === `tok_${ROSA}`)
    expect([carta?.selos?.map((um) => [um.nome, um.turnos]), carta?.caiu === true, vendo.cru.includes('tec_a'), vendo.cru.includes(NOME)]).toEqual([[['De pé', 3]], false, false, false])
    expect([esperando.cru.includes('tec_a'), esperando.cru.includes('pergunta'), esperando.lido?.meus?.some((meu) => meu.queda !== undefined)]).toEqual([false, false, false])
  })
})
