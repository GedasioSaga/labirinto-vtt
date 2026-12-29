// @vitest-environment node
/**
 * A PERGUNTA DA QUEDA PELA REDE (a peça "De pé", 28/12/2026), com o mapa, a aventura e a store de verdade: a jogadora não
 * reage ao golpe, cai a 0, recebe a pergunta no recorte dela e responde. Quem não é dono da ficha não responde por ela.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { entradaDoMapaDoMestre, MARUJO, SISTEMA, type EntradaDoContrato } from '../components/batalha/contratoDoCombate.testkit'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { comOsRequisitosDoModelo } from '../components/batalha/editor/requisitosDoCartao'
import { abaDoCartaoNovo } from '../components/habilidades/listaDaFicha'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA } from '../lib/batalha/mecanica/modelosDaQueda'
import { PECA_DE_PARTIDA } from '../lib/batalha/mecanica/pecas'
import { NOME_DO_DE_PE } from '../lib/batalha/queda'
import { novoCartao, type Personagem } from '../lib/personagem'
import { ponteDaBatalha, useBatalhaStore } from '../stores/batalhaStore'
import { criarBatalhaNoHost } from './batalhaNoHost'
import type { ConexaoNaBatalha, SaidaDaBatalha } from './batalha/tiposDaBatalhaNoHost'

const HEROINA = 'Heroína de Teste'

function heroina(): Personagem {
  const dona = ficha(HEROINA, { forca: 40, resistencia: 0, agilidade: 10 }, { hp: 30, sp: 200, escudo: 0 }, {})
  const doModelo = mecanicaDoModeloDaQueda('segurarAQueda', SISTEMA)
  const mecanica = { ...doModelo, pecas: [...(doModelo.pecas ?? []), PECA_DE_PARTIDA.transformacao] }
  const montado = cartaoComAMecanica(novoCartao('Última Força'), mecanica, 'mestre', { personagem: dona, sistema: SISTEMA })
  if (montado === null) throw new Error('o editor recusou o modelo da queda')
  const cartao = comOsRequisitosDoModelo(montado, MODELOS_DA_QUEDA[0]?.requisitos ?? [])
  return { ...dona, tipo: 'jogador', abas: { ...dona.abas, [abaDoCartaoNovo(cartao, ABA_DAS_TECNICAS)]: [cartao] } }
}

let entrada: EntradaDoContrato | null = null
afterEach(() => entrada?.fechar())

describe('a pergunta da queda pela rede', () => {
  it('a dona não reage, cai, recebe a pergunta e ativa; outra jogadora não responde por ela', () => {
    const dela = heroina()
    entrada = entradaDoMapaDoMestre({ a: [{ ficha: dela, casa: { col: 3, row: 4 } }], b: [{ ficha: MARUJO, casa: { col: 4, row: 4 } }] }, { comAsCasas: true })
    const mesa = entrada
    const [sceneKey] = Object.keys(useBatalhaStore.getState().cenas)
    if (sceneKey === undefined) throw new Error('sem batalha')
    const tokenId = mesa.token(HEROINA)
    const personagemId = mesa.copia(HEROINA).id
    const conexao = (nome: string, dona: boolean): ConexaoNaBatalha => ({
      clientId: `c_${nome}`,
      playerId: `p_${nome}`,
      nome,
      lugar: { sceneKey, meusTokens: new Set(dona ? [tokenId] : []), fichasNaTela: [{ id: tokenId, name: HEROINA }, { id: mesa.token(MARUJO.nome), name: MARUJO.nome }], meusPersonagens: new Set(dona ? [personagemId] : []), personagemDaFicha: new Map(dona ? [[tokenId, personagemId]] : []) },
    })
    const ana = conexao('Ana', true)
    const bia = conexao('Bia', false)
    const host = criarBatalhaNoHost({ ponte: ponteDaBatalha, agora: () => 1_000, paraOFio: (personagem) => personagem })
    const daMesa = () => ({ sistema: SISTEMA, personagens: [mesa.copia(HEROINA), mesa.copia(MARUJO.nome)], equipes: [] })
    const aceitou = (saidas: readonly SaidaDaBatalha[]): boolean => saidas.some(({ msg }) => msg.type === 'batalha.resultado' && msg.ok)
    const perguntaDaAna = (saidas: readonly SaidaDaBatalha[]) => saidas.flatMap(({ clientId, msg }) => (clientId === ana.clientId && msg.type === 'batalha.estado' ? (msg.estado?.meus ?? []) : [])).find((meu) => meu.queda !== undefined)?.queda
    host.entrou(ana, daMesa())

    mesa.vezDe(MARUJO.nome)
    expect(mesa.agir(MARUJO.nome, { tipo: 'atacar', armaId: null, alvos: [{ tokenId, dano: 70 }], surpresa: false, perfurante: false }).ok).toBe(true)
    const golpeId = useBatalhaStore.getState().cenas[sceneKey]?.turnos.golpes?.[0]?.id ?? ''
    expect(aceitou(host.reagir(ana, { type: 'batalha.reagir', reqId: 'r1', pedido: { tipo: 'naoReagir', golpeId, tokenId } }).saidas)).toBe(true)
    const pergunta = perguntaDaAna(host.sync([ana, bia], daMesa()))
    expect([mesa.recurso(HEROINA, 'hp'), pergunta?.tokenId, pergunta?.tecnicas.length]).toEqual([0, tokenId, 1])

    const pedido = { tokenId, cartaoId: pergunta?.tecnicas[0] ?? '' }
    expect(aceitou(host.queda(bia, { type: 'batalha.queda', reqId: 'q0', pedido }).saidas)).toBe(false)
    expect(aceitou(host.queda(ana, { type: 'batalha.queda', reqId: 'q1', pedido }).saidas)).toBe(true)
    expect([mesa.recurso(HEROINA, 'hp'), mesa.recurso(HEROINA, 'sp'), useBatalhaStore.getState().cenas[sceneKey]?.turnos.selos?.some((selo) => selo.tokenId === tokenId && selo.nome === NOME_DO_DE_PE)]).toEqual([1, 180, true])
  })
})
