// @vitest-environment node
/**
 * B07 (27/12/2026): o mestre também vê a casa vermelha quando quem mira é a jogadora. A mira dela, montada pela tela e lida
 * pelo parser do host, chega ao chão do mestre com a ficha marcada; ao outro jogador chega só a área, como antes, sem dizer
 * quem ela mira. Ficha que a tela dela não tem não entra na lista. Nomes inventados.
 */
import { describe, expect, it } from 'vitest'
import { golpesDeAtaque, type AlvoNaMira } from '../components/batalha/dadosDoMenu'
import { miraParaOChao } from '../components/batalha/daMiraDoGolpe/miraNoChao'
import type { PonteDaBatalha } from '../lib/batalha/ponte'
import { novaCarta, turnosVazios, type TurnosDaCena } from '../lib/batalha/turnos'
import { pegadaDaFichaEm } from '../lib/batalha/movimentoEmBatalha'
import { createEmptyMap } from '../lib/mapFactory'
import type { MiraNoMapa } from '../stores/batalha/miraNoMapa'
import { mirasNoChao } from '../stores/batalha/miraNaMesa'
import type { MapData, Token } from '../types/map'
import { criarBatalhaNoHost, type ConexaoNaBatalha } from './batalhaNoHost'
import { mensagemDaMira } from './envioDaMira'
import { parsePlayerMessage } from './protocol'

const CENA = 'cena_do_patio'
const GRADE = 50
const FORMA = { tipo: 'linha', ate: 6 } as const

function token(id: string, x: number, size = 1): Token {
  return { id, characterId: null, name: id, x, y: 225, size, image: null }
}

/** O pátio: a Ana mira para o leste; o Vigia (2 casas) está na linha; a Sombra o mestre vê, a Ana não. */
const mapa: MapData = { ...createEmptyMap('map_patio', 'Pátio de Teste', 12, 9, GRADE), tokens: [token('tok_ana', 75), token('tok_bia', 75), token('tok_vigia', 250, 2), token('tok_sombra', 375)] }

function pegada(tokenId: string) {
  const ficha = mapa.tokens.find((candidata) => candidata.id === tokenId)
  if (ficha === undefined) throw new Error(`sem ${tokenId} no mapa`)
  return pegadaDaFichaEm(ficha, ficha.size, GRADE)
}

/** O host com uma ponte mínima: a vez é da Ana, e o golpe dela é uma linha azul. */
function patio() {
  const daAna = novaCarta('tok_ana', null, 'Ana')
  const turnos: TurnosDaCena = { ...turnosVazios('d20'), cartas: [daAna, novaCarta('tok_vigia', null, 'Vigia')], vez: daAna.id }
  const ponte: PonteDaBatalha = {
    cena: (sceneKey) => (sceneKey === CENA ? { turnos, registro: [], regras: null } : null),
    passarVez: () => false,
    desfazer: () => false,
    registrarAjuste: () => {},
    agir: () => false,
    alcanceDaMira: () => ({ forma: FORMA, cor: 'azul', acendeQuemUsa: false }),
    reagir: () => false,
    darDano: () => false,
    escolherArmas: () => false,
    zerarCarga: () => false,
  }
  const host = criarBatalhaNoHost({ ponte, agora: () => 1_000, paraOFio: (personagem) => personagem })
  const jogadora = (nome: string): ConexaoNaBatalha => ({
    clientId: `c-${nome}`,
    playerId: `p-${nome}`,
    nome,
    lugar: { sceneKey: CENA, meusTokens: new Set([`tok_${nome}`]), fichasNaTela: ['tok_ana', 'tok_bia', 'tok_vigia'].map((id) => ({ id, name: id })), meusPersonagens: new Set(), personagemDaFicha: new Map() },
  })
  return { host, ana: jogadora('ana'), bia: jogadora('bia') }
}

/** A mira da tela da Ana, como a `MiraDoGolpe` a monta, com estes marcados. */
function miraDaAna(marcados: readonly string[]): MiraNoMapa {
  const [golpe] = golpesDeAtaque(null, null, undefined, null)
  if (golpe === undefined) throw new Error('sem o golpe de Atacar')
  const alvos: AlvoNaMira[] = ['tok_vigia', 'tok_sombra'].map((tokenId) => ({ tokenId, nome: tokenId, lado: 'outro', caiu: false, naGrade: { ficha: pegada(tokenId), deQuemAge: pegada('tok_ana'), frente: null } }))
  return miraParaOChao({ golpe, alvos, marcados, quemUsaId: 'tok_ana', forma: FORMA, cor: 'azul', quemUsa: pegada('tok_ana'), acendeQuemUsa: false, mapa: { segmentos: [], colunas: 12, linhas: 9, grade: GRADE }, direcao: 'leste', ponto: null, centroId: null })
}

/** O que a tela manda, lido pelo parser do host. */
function peloFio(mira: MiraNoMapa) {
  const lida = parsePlayerMessage(JSON.parse(JSON.stringify(mensagemDaMira(mira))))
  if (lida === null || lida.type !== 'batalha.mira') throw new Error('o parser recusou a mira')
  return lida
}

describe('a mira da jogadora no mapa do mestre (B07)', () => {
  it('o mestre recebe a ficha marcada e o chão dele a pinta; a outra jogadora recebe só a área; ficha que a Ana não vê fica de fora', () => {
    const { host, ana, bia } = patio()
    const chaoDoMestre = () => mirasNoChao(host.mirasDosJogadores(), mapa)
    expect(host.mira(ana, peloFio(miraDaAna([])))).toBe(true)
    expect(chaoDoMestre()).toMatchObject([{ tokenId: 'tok_ana', cor: 'azul', alvos: [] }])
    const semMarcar = host.mirasNaMesa([ana, bia])
    expect(semMarcar.map((saida) => saida.clientId)).toEqual([bia.clientId])

    // Marcou: o mestre vê a pegada inteira do Vigia (2 casas); a da Sombra, que não está na tela dela, não.
    expect(host.mira(ana, peloFio(miraDaAna(['tok_vigia', 'tok_sombra', 'tok_ana'])))).toBe(true)
    expect(chaoDoMestre().map((mira) => mira.alvos)).toEqual([[pegada('tok_vigia')]])

    // Nada sai de novo à outra jogadora, e nada do que ela recebe diz quem está na mira.
    expect(host.mirasNaMesa([ana, bia])).toEqual([])
    const quemEntraAgora = host.entrou(bia, undefined).filter((saida) => saida.msg.type === 'batalha.miraNaMesa')
    expect(quemEntraAgora).toEqual(semMarcar)
    expect(JSON.stringify(quemEntraAgora)).not.toContain('tok_vigia')
  })
})
