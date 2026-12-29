// @vitest-environment node
/**
 * A PERGUNTA DA QUEDA PELA REDE (a peça "De pé", 28/12/2026), com o mapa, a aventura e a store de verdade: a jogadora não
 * reage ao golpe, cai a 0, recebe a pergunta no recorte dela e responde. Quem não é dono da ficha não responde por ela. O
 * companion pergunta à dona dele, com a ficha junto; com ela fora da mesa, quem responde é o mestre.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { entradaDoMapaDoMestre, MARUJO, SISTEMA, type EntradaDoContrato } from '../components/batalha/contratoDoCombate.testkit'
import { quedasDoRecorte } from '../components/batalha/dadosDaQueda'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { comOsRequisitosDoModelo } from '../components/batalha/editor/requisitosDoCartao'
import { abaDoCartaoNovo } from '../components/habilidades/listaDaFicha'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import { mecanicaDoModeloDaQueda, MODELOS_DA_QUEDA } from '../lib/batalha/mecanica/modelosDaQueda'
import { PECA_DE_PARTIDA } from '../lib/batalha/mecanica/pecas'
import { NOME_DO_DE_PE } from '../lib/batalha/queda'
import type { TurnosDaCena } from '../lib/batalha/turnos'
import { novoCartao, type Personagem } from '../lib/personagem'
import { ponteDaBatalha, useBatalhaStore } from '../stores/batalhaStore'
import { criarBatalhaNoHost } from './batalhaNoHost'
import type { ConexaoNaBatalha, SaidaDaBatalha } from './batalha/tiposDaBatalhaNoHost'

const HEROINA = 'Heroína de Teste'
const BICHO = 'Bicho de Teste'

function comATecnicaDaQueda(nome: string, tipo: Personagem['tipo']): Personagem {
  const dona = ficha(nome, { forca: 40, resistencia: 0, agilidade: 10 }, { hp: 30, sp: 200, escudo: 0 }, {})
  const doModelo = mecanicaDoModeloDaQueda('segurarAQueda', SISTEMA)
  const mecanica = { ...doModelo, pecas: [...(doModelo.pecas ?? []), PECA_DE_PARTIDA.transformacao] }
  const montado = cartaoComAMecanica(novoCartao('Última Força'), mecanica, 'mestre', { personagem: dona, sistema: SISTEMA })
  if (montado === null) throw new Error('o editor recusou o modelo da queda')
  const cartao = comOsRequisitosDoModelo(montado, MODELOS_DA_QUEDA[0]?.requisitos ?? [])
  return { ...dona, tipo, abas: { ...dona.abas, [abaDoCartaoNovo(cartao, ABA_DAS_TECNICAS)]: [cartao] } }
}

let entrada: EntradaDoContrato | null = null
afterEach(() => entrada?.fechar())

/** A luta no mapa com o host de verdade; Ana é a dona da Heroína (e do que estiver em `companions`), Bia não é dona de ninguém. */
function mesaNaRede(fichas: readonly Personagem[]) {
  entrada = entradaDoMapaDoMestre({ a: fichas.map((dela, i) => ({ ficha: dela, casa: { col: 3, row: 4 + i } })), b: [{ ficha: MARUJO, casa: { col: 4, row: 4 } }] }, { comAsCasas: true })
  const mesa = entrada
  const [sceneKey] = Object.keys(useBatalhaStore.getState().cenas)
  if (sceneKey === undefined) throw new Error('sem batalha')
  const turnos = (): TurnosDaCena => {
    const cena = useBatalhaStore.getState().cenas[sceneKey]
    if (cena === undefined) throw new Error('sem batalha')
    return cena.turnos
  }
  const tokenId = mesa.token(HEROINA)
  const personagemId = mesa.copia(HEROINA).id
  const nomes = [...fichas.map((dela) => dela.nome), MARUJO.nome]
  const conexao = (nome: string, meusTokens: readonly string[]): ConexaoNaBatalha => ({
    clientId: `c_${nome}`,
    playerId: `p_${nome}`,
    nome,
    lugar: { sceneKey, meusTokens: new Set(meusTokens), fichasNaTela: nomes.map((qual) => ({ id: mesa.token(qual), name: qual })), meusPersonagens: new Set(meusTokens.length > 0 ? [personagemId] : []), personagemDaFicha: new Map(meusTokens.length > 0 ? [[tokenId, personagemId]] : []) },
  })
  const host = criarBatalhaNoHost({ ponte: ponteDaBatalha, agora: () => 1_000, paraOFio: (personagem) => personagem })
  const daMesa = () => ({ sistema: SISTEMA, personagens: nomes.map((qual) => mesa.copia(qual)), equipes: [] })
  const perguntaPara = (quem: ConexaoNaBatalha, saidas: readonly SaidaDaBatalha[]) => saidas.flatMap(({ clientId, msg }) => (clientId === quem.clientId && msg.type === 'batalha.estado' ? (msg.estado?.meus ?? []) : [])).filter((meu) => meu.queda !== undefined)
  return { mesa, sceneKey, turnos, tokenId, personagemId, conexao, host, daMesa, perguntaPara }
}

/** O companion da Ana cai a 0 no golpe do Marujo. O recorte da sala já dá à dona o token dele (`tokensDosCompanionsDe`). */
function comOBichoCaido() {
  const naRede = mesaNaRede([comATecnicaDaQueda(HEROINA, 'jogador'), comATecnicaDaQueda(BICHO, 'npc')])
  const { mesa, tokenId, personagemId, conexao, host, daMesa } = naRede
  const doBicho = mesa.token(BICHO)
  const idDoBicho = mesa.copia(BICHO).id
  const companions = [{ tokenId: doBicho, personagemId: idDoBicho, donoPersonagemId: personagemId, donoTokenId: tokenId, grupoId: 'g1', modo: 'luta' as const, criado: false }]
  useBatalhaStore.setState(({ cenas }) => ({ cenas: Object.fromEntries(Object.entries(cenas).map(([chave, cena]) => [chave, { ...cena, turnos: { ...cena.turnos, companions } }])) }))
  const ana = conexao('Ana', [tokenId, doBicho])
  const bia = conexao('Bia', [])
  host.entrou(ana, daMesa())
  host.entrou(bia, daMesa())
  mesa.vezDe(MARUJO.nome)
  expect(mesa.agir(MARUJO.nome, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: doBicho, dano: 70 }], surpresa: false, perfurante: false }).ok).toBe(true)
  mesa.ninguemReage()
  return { ...naRede, doBicho, idDoBicho, ana, bia, saidas: host.sync([ana, bia], daMesa()) }
}

const aceitou = (saidas: readonly SaidaDaBatalha[]): boolean => saidas.some(({ msg }) => msg.type === 'batalha.resultado' && msg.ok)
const estaDePe = (turnos: TurnosDaCena, tokenId: string): boolean => turnos.selos?.some((selo) => selo.tokenId === tokenId && selo.nome === NOME_DO_DE_PE) === true

describe('a pergunta da queda pela rede', () => {
  it('a dona não reage, cai, recebe a pergunta e ativa; outra jogadora não responde por ela', () => {
    const { mesa, turnos, tokenId, conexao, host, daMesa, perguntaPara } = mesaNaRede([comATecnicaDaQueda(HEROINA, 'jogador')])
    const ana = conexao('Ana', [tokenId])
    const bia = conexao('Bia', [])
    host.entrou(ana, daMesa())

    mesa.vezDe(MARUJO.nome)
    expect(mesa.agir(MARUJO.nome, { tipo: 'atacar', armaId: null, alvos: [{ tokenId, dano: 70 }], surpresa: false, perfurante: false }).ok).toBe(true)
    const golpeId = turnos().golpes?.[0]?.id ?? ''
    expect(aceitou(host.reagir(ana, { type: 'batalha.reagir', reqId: 'r1', pedido: { tipo: 'naoReagir', golpeId, tokenId } }).saidas)).toBe(true)
    const pergunta = perguntaPara(ana, host.sync([ana, bia], daMesa()))[0]?.queda
    expect([mesa.recurso(HEROINA, 'hp'), pergunta?.tokenId, pergunta?.tecnicas.length]).toEqual([0, tokenId, 1])

    const pedido = { tokenId, cartaoId: pergunta?.tecnicas[0] ?? '' }
    expect(aceitou(host.queda(bia, { type: 'batalha.queda', reqId: 'q0', pedido }).saidas)).toBe(false)
    expect(aceitou(host.queda(ana, { type: 'batalha.queda', reqId: 'q1', pedido }).saidas)).toBe(true)
    expect([mesa.recurso(HEROINA, 'hp'), mesa.recurso(HEROINA, 'sp'), estaDePe(turnos(), tokenId)]).toEqual([1, 180, true])
  })

  it('o companion pergunta à dona, com a ficha dele junto, e ela responde; outra jogadora não', () => {
    const { turnos, doBicho, ana, bia, host, saidas, perguntaPara } = comOBichoCaido()
    const [doRecorte, ...mais] = perguntaPara(ana, saidas)
    const aliados = saidas.flatMap(({ clientId, msg }) => (clientId === ana.clientId && msg.type === 'batalha.aliados' ? msg.personagens : []))
    const [naTela] = quedasDoRecorte({ combates: doRecorte === undefined ? [] : [doRecorte], meus: [], emprestadas: aliados, sistema: SISTEMA, selos: [], nomeDe: () => BICHO, comNome: false })
    expect([mais.length, doRecorte?.queda?.tokenId, naTela?.quem, naTela?.tecnicas.length, perguntaPara(bia, saidas).length]).toEqual([0, doBicho, BICHO, 1, 0])

    const pedido = { tokenId: doBicho, cartaoId: doRecorte?.queda?.tecnicas[0] ?? '' }
    expect(aceitou(host.queda(bia, { type: 'batalha.queda', reqId: 'q0', pedido }).saidas)).toBe(false)
    expect(aceitou(host.queda(ana, { type: 'batalha.queda', reqId: 'q1', pedido }).saidas)).toBe(true)
    expect(estaDePe(turnos(), doBicho)).toBe(true)
  })

  it('a dona sai da mesa com a pergunta aberta: ela continua esperando, volta com a dona, e o mestre pode responder por ela', () => {
    const { sceneKey, turnos, doBicho, idDoBicho, ana, bia, host, daMesa, perguntaPara } = comOBichoCaido()
    host.caiu(ana.clientId)
    host.sync([bia], daMesa())
    expect(turnos().quedas?.[idDoBicho]?.fase).toBe('pergunta')
    expect(perguntaPara(ana, host.entrou(ana, daMesa())).map((meu) => meu.queda?.tokenId)).toEqual([doBicho])
    expect(useBatalhaStore.getState().responderQueda(sceneKey, { tipo: 'mestre' }, { tokenId: doBicho, cartaoId: null })).toBe(true)
    expect([turnos().quedas?.[idDoBicho]?.fase, perguntaPara(ana, host.sync([ana, bia], daMesa())).length]).toEqual(['caiu', 0])
  })
})
