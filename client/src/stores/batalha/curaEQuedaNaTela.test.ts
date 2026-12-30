/**
 * A CURA E A QUEDA NA TELA (B44, 29/12/2026). A cura mostrava "0" sobre a ficha curada (o efeito da cura era um dano de
 * zero), e a página recarregada com a luta em curso punha de pé quem estava no chão. Da ação na store ao que chega à
 * jogadora e ao desenho da ficha.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Container, Ticker } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { faixaDoJogador } from '../../components/batalha/dadosDaFaixa'
import { quemEstaNoChao } from '../../components/batalha/dadosDaQueda'
import { lugarDaQueda } from '../../components/batalha/lugarDaQueda'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { EfeitosDaBatalha } from '../../components/batalha/EfeitosDaBatalha'
import type { EfeitoDaBatalha } from '../../lib/batalha/combate'
import { mecanicaDoModelo } from '../../lib/batalha/mecanica/modelos'
import { efeitosParaJogador, type CartaParaJogador, type EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { novoCartao } from '../../lib/personagem'
import { SISTEMA_DO_TESTE } from '../../lib/treino/fichasDeTreino.testkit'
import { parseBatalhaEfeitos } from '../../net/protocoloDaBatalha'
import { aVezTrocou, registrarCameraDaBatalha, trazerQuemCaiu } from '../../pixi/cameraDaBatalha'
import { acertarCaidas, levantarTodas, registrarFichasDoImpacto } from '../../pixi/impactoNasFichas'
import { batalha, cena, CENA, comMais, HEROI, MESTRE, naVezDe, pirata, recurso, semTecnica, token, vidaNaFicha } from '../batalhaFabrica.queda.testkit'

it('a cura de 40 sai como +40 sobre a ficha, sem nenhum 0, e chega assim à jogadora', () => {
  const dona = semTecnica()
  const modelo = mecanicaDoModelo('cura', SISTEMA_DO_TESTE)
  const cartao = cartaoComAMecanica(novoCartao('Curar'), { ...modelo, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 40 }, emQuem: 'alvo' }] }, 'mestre', { personagem: dona, sistema: SISTEMA_DO_TESTE })
  if (cartao === null) throw new Error('o editor recusou a cura')
  const amiga = 'Amiga'
  const prova = batalha([{ ficha: comMais(dona, [cartao]), lado: 'a' }, { ficha: pirata(amiga), lado: 'a' }, { ficha: pirata(), lado: 'b' }])
  vidaNaFicha(prova, 100, amiga)
  const curar = () => prova.loja.getState().agir(CENA, MESTRE, naVezDe(prova, HEROI), { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: [{ tokenId: token(prova, amiga), dano: 0 }], surpresa: false, perfurante: false, custo: null, acao: null })
  expect([curar(), recurso(prova, 'hp', amiga)]).toEqual([true, 140])
  const efeitos = parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos: efeitosParaJogador(cena(prova).efeitos ?? [], -1, new Set([token(prova), token(prova, amiga)])) })?.efeitos ?? []
  expect(efeitos.flatMap((efeito) => (efeito.tipo === 'cura' || efeito.tipo === 'dano' ? [[efeito.tipo, efeito.tokenId, efeito.valor]] : []))).toEqual([['cura', token(prova, amiga), 40]])
})

it('a tela que abre com a luta em curso deita quem está com 0 de vida, e deixa de pé quem tem a vez', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // Do desenho da ficha, a queda só mexe no giro e na tinta.
  const desenho = () => ({ rotation: 0, tint: 0xffffff, destroyed: false }) as Container // só o que `impactoNasFichas` lê e escreve
  const fichas = new Map([['tok_caida', desenho()], ['tok_da_vez', desenho()], ['tok_inteira', desenho()]])
  const vidas = new Map([['tok_caida', 0], ['tok_da_vez', 0], ['tok_inteira', 30]])
  const desligar = registrarFichasDoImpacto((tokenId) => fichas.get(tokenId) ?? null, { add: vi.fn(), remove: vi.fn() })
  const vidaDe = (tokenId: string) => ({ atual: vidas.get(tokenId) ?? 0, maximo: 100 })
  const noChao = quemEstaNoChao([...fichas.keys()].map((tokenId) => ({ tokenId })), 'tok_da_vez', vidaDe, () => false)
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(EfeitosDaBatalha, { efeitos: [], consulta: null, nomeDe: (tokenId: string) => tokenId, imagemDe: () => null, vidaDe, noChao })))
  expect([...fichas].filter(([, { rotation }]) => rotation !== 0).map(([tokenId]) => tokenId)).toEqual(['tok_caida'])
  act(() => root.unmount())
  desligar()
})

it('quem cai na própria vez fica no chão até a vez voltar para ele, e o Desfazer do golpe o levanta', async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  // O jsdom não anima: cada animação da camada acaba na hora. O tombo da ficha anda no relógio do mapa.
  Reflect.set(Element.prototype, 'animate', () => ({ finished: Promise.resolve(), finish: () => undefined, cancel: () => undefined }))
  const [daLia, relogio] = [new Container(), new Ticker()]
  const andar = window.setInterval(() => relogio.update(performance.now()), 16)
  const desligar = registrarFichasDoImpacto((tokenId) => (tokenId === 'tok_lia' ? daLia : null), relogio)
  const golpe = (seq: number): EfeitoDaBatalha => ({ seq, tipo: 'dano', tokenId: 'tok_lia', valor: 30, saida: 'direto' })
  const root = createRoot(document.createElement('div'))
  const deitada = async (vida: number, daVez: string, efeitos: EfeitoDaBatalha[]) => {
    const vidaDe = (tokenId: string) => ({ atual: tokenId === 'tok_lia' ? vida : 100, maximo: 100 })
    const noChao = quemEstaNoChao([{ tokenId: 'tok_lia' }, { tokenId: 'tok_orc' }], daVez, vidaDe, () => false)
    act(() => root.render(createElement(EfeitosDaBatalha, { efeitos, consulta: () => ({ x: 0, y: 0, raio: 20 }), nomeDe: (tokenId: string) => tokenId, imagemDe: () => null, vez: { chave: daVez, nome: daVez, minha: false, tokenId: daVez }, vidaDe, noChao, cameraSegue: false })))
    // Mais que a fila inteira: o número do dano, a faixa da vez e a conferência de quem está no chão.
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)))
    return daLia.rotation !== 0
  }
  const visto = [await deitada(30, 'tok_lia', []), await deitada(0, 'tok_lia', [golpe(1)]), await deitada(0, 'tok_orc', [golpe(1)]), await deitada(0, 'tok_lia', [golpe(1)]), await deitada(0, 'tok_lia', [golpe(1), golpe(2)]), await deitada(30, 'tok_lia', [golpe(1), golpe(2)])]
  act(() => root.unmount())
  desligar()
  window.clearInterval(andar)
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.useRealTimers()
  expect(visto).toEqual([false, true, true, false, true, false])
})

it('o NPC que deixou a luta caído continua no chão, e levanta quando volta a ter vida ou quando a luta acaba', () => {
  const desenho = () => ({ rotation: 0, tint: 0xffffff, destroyed: false }) as Container // só o que `impactoNasFichas` lê e escreve
  const fichas = new Map([['tok_npc', desenho()], ['tok_heroi', desenho()]])
  const vidas = new Map([['tok_npc', 0], ['tok_heroi', 30]])
  const desligar = registrarFichasDoImpacto((tokenId) => fichas.get(tokenId) ?? null, { add: vi.fn(), remove: vi.fn() })
  const deitados = (naLuta: string[]) => {
    const vidaDe = (tokenId: string) => ({ atual: vidas.get(tokenId) ?? 0, maximo: 100 })
    acertarCaidas(quemEstaNoChao(naLuta.map((tokenId) => ({ tokenId })), null, vidaDe, () => false, [...fichas.keys()]), false)
    return [...fichas].filter(([, { rotation }]) => rotation !== 0).map(([tokenId]) => tokenId)
  }
  const [naLuta, deFora] = [deitados(['tok_npc', 'tok_heroi']), deitados(['tok_heroi'])]
  vidas.set('tok_npc', 20)
  const curado = deitados(['tok_heroi'])
  vidas.set('tok_npc', 0)
  const deNovo = [deitados(['tok_npc', 'tok_heroi']), deitados(['tok_heroi'])]
  levantarTodas()
  const noFim = fichas.get('tok_npc')?.rotation
  desligar()
  expect({ naLuta, deFora, curado, deNovo, noFim }).toEqual({ naLuta: ['tok_npc'], deFora: ['tok_npc'], curado: [], deNovo: [['tok_npc'], ['tok_npc']], noFim: 0 })
})

it('a carta do companion fora da vez dele não diz que ele não tem vida: a tela da dona só não recebeu a ficha', () => {
  const vidaNaCarta = (personagemId?: string) => {
    const carta: CartaParaJogador = { id: 'carta_raposa', tokenId: 'tok_raposa', nome: 'Raposa', lado: 'eu', companionDe: HEROI, ...(personagemId === undefined ? {} : { personagemId }) }
    const estado: EstadoParaJogador = { rodada: 1, turno: { n: 1, m: 1 }, vez: null, proxima: null, minhaVez: false, vezForaDaVista: false, cartas: [carta], registro: [], regras: null }
    return faixaDoJogador({ estado, fichas: [], personagens: [], sistema: SISTEMA_DO_TESTE }).cartas.map(({ vida }) => vida)
  }
  expect([vidaNaCarta('p_raposa'), vidaNaCarta()]).toEqual([['oculta'], ['sem']])
})

it('a vida que veio na carta do companion aparece em números para a dona; a de outra pessoa continua oculta', () => {
  const daCarta = (lado: CartaParaJogador['lado']) => {
    const carta: CartaParaJogador = { id: 'carta_raposa', tokenId: 'tok_raposa', nome: 'Raposa', lado, companionDe: HEROI, personagemId: 'p_raposa', vida: { atual: 12, maximo: 40 } }
    const estado: EstadoParaJogador = { rodada: 1, turno: { n: 1, m: 1 }, vez: null, proxima: null, minhaVez: false, vezForaDaVista: false, cartas: [carta], registro: [], regras: null }
    return faixaDoJogador({ estado, fichas: [], personagens: [], sistema: SISTEMA_DO_TESTE }).cartas.map(({ vida, recursos }) => ({ vida, barras: recursos.map(({ id, atual, maximo }) => [id, atual, maximo]) }))
  }
  expect([daCarta('eu'), daCarta('outro')]).toEqual([[{ vida: 'numeros', barras: [['hp', 12, 40]] }], [{ vida: 'oculta', barras: [] }]])
})

it('com duas técnicas numa tela de 768, a ficha que a caixa cobriria nos dois lugares vem para onde o mapa aparece', () => {
  // Os números da tela: o painel aberto à esquerda, a faixa da ordem no alto e a caixa de 896 x 384.
  const caixa = { esquerda: 376, direita: 1272, altura: 384, alto: 198, pe: 672 }
  const caida = { tokenId: 'tok_caida', x: 575, y: 420, raio: 40 }
  expect(lugarDaQueda(caixa, [caida])).toEqual({ onde: 'pe', coberta: { tokenId: 'tok_caida', raio: 40 } })
  expect(lugarDaQueda(caixa, [{ ...caida, y: 640 }])).toEqual({ onde: 'alto', coberta: null })

  const [canvas, tapa] = [document.createElement('canvas'), document.createElement('div')]
  const naCaixa = (x: number, y: number) => x > caixa.esquerda && x < caixa.direita && y > caixa.pe - caixa.altura && y < caixa.pe
  Reflect.set(document, 'elementFromPoint', (x: number, y: number) => (x < 286 || y < 186 || naCaixa(x, y) ? tapa : canvas))
  const irPara = vi.fn<(alvo: { scale: number; x: number; y: number }) => void>()
  const desligar = registrarCameraDaBatalha({ pontoDaFicha: () => caida, camera: () => ({ scale: 1, x: 0, y: 0 }), tela: () => ({ width: 1366, height: 768 }), irPara, elemento: () => canvas })
  aVezTrocou('tok_da_vez')
  trazerQuemCaiu(caida.tokenId)
  desligar()
  Reflect.deleteProperty(document, 'elementFromPoint')
  const destino = irPara.mock.calls.map(([alvo]) => ({ x: caida.x + alvo.x, y: caida.y + alvo.y }))
  expect(destino.map(({ x, y }) => [x > 286 && y > 186, naCaixa(x, y)])).toEqual([[true, false]])
})

it('a caixa que cobre só a beira da ficha caída também a traz, inteira, para onde o mapa aparece', () => {
  const caixa = { esquerda: 376, direita: 1272, altura: 384, alto: 198, pe: 672 }
  const naBeira = { tokenId: 'tok_na_beira', x: 350, y: 420, raio: 40 }
  const { coberta } = lugarDaQueda(caixa, [naBeira])
  expect(coberta).toEqual({ tokenId: 'tok_na_beira', raio: 40 })

  const [canvas, tapa] = [document.createElement('canvas'), document.createElement('div')]
  const tapado = (x: number, y: number) => x < 286 || y < 186 || (x > caixa.esquerda && x < caixa.direita && y > caixa.pe - caixa.altura && y < caixa.pe)
  Reflect.set(document, 'elementFromPoint', (x: number, y: number) => (tapado(x, y) ? tapa : canvas))
  const irPara = vi.fn<(alvo: { scale: number; x: number; y: number }) => void>()
  const desligar = registrarCameraDaBatalha({ pontoDaFicha: () => naBeira, camera: () => ({ scale: 1, x: 0, y: 0 }), tela: () => ({ width: 1366, height: 768 }), irPara, elemento: () => canvas })
  trazerQuemCaiu(naBeira.tokenId, coberta?.raio)
  desligar()
  Reflect.deleteProperty(document, 'elementFromPoint')
  const destino = irPara.mock.calls.map(([alvo]) => ({ x: naBeira.x + alvo.x, y: naBeira.y + alvo.y }))
  expect(destino.map(({ x, y }) => [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].filter(([dx = 0, dy = 0]) => tapado(x + dx, y + dy)))).toEqual([[]])
})
