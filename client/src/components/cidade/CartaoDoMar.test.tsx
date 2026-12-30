/**
 * O CARTÃO DA CIDADE COM MAR (P46), só pelos botões: o tipo troca e volta com as escolhas de antes, refazer usa a mesma semente, a
 * ligação entre as ilhas muda na hora sem mexer em casa, e cada mudança no mapa é um Ctrl+Z. O botão da cidade branca e azul põe as
 * escolhas dela nos controles, e o que se muda neles muda a cidade.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { ESTILO_DE_FABRICA } from '../../regras/cidade/estilo'
import { COSTA_DE_FABRICA, ILHAS_DE_FABRICA } from '../../regras/cidade/mar/escolhas'
import { travessiasDa } from '../../regras/cidade/mar/travessias'
import { brancaEAzul } from '../../regras/cidade/pronta/brancaEAzul'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { aindaEComoNasceu } from '../../regras/cidade/pronta/lugar'
import { MAR_DO_SUL } from '../../regras/cidade/pronta/marDaObra'
import { ruaDaCidade } from '../../regras/cidade/ruas'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { TipoDaObra } from '../../types/mapa/cidadeDoMar'
import { CartaoDaCidade } from './CartaoDaCidade'
import { CartaoDaRua } from './CartaoDaRua'

const G = 64
/** As contas correm na própria página, sem worker: num PC ocupado passam dos 5 s de sempre. */
const TETO_DA_PROVA_MS = 180_000
let caixa: HTMLDivElement
let raiz: Root

const agora = () => useMapStore.getState()
const escolhas = () => useObraDaCidade.getState().escolhas
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão ${nome}: ${caixa.textContent}`)
  return achado
}
const chave = (nome: string): HTMLInputElement => {
  const achada = [...caixa.querySelectorAll('label')].find((l) => l.textContent === nome)?.querySelector('input') ?? null
  if (achada === null) throw new Error(`sem a chave ${nome}`)
  return achada
}
const clicar = (nome: string): void => act(() => botao(nome).click())
const esperar = (pronto: () => boolean): Promise<void> => act(async () => { await vi.waitFor(() => expect(pronto()).toBe(true), { timeout: 90_000, interval: 5 }) })
const parada = (): boolean => useObraDaCidade.getState().obra === null
/** Os tipos de travessia que estão no mapa. */
const travessias = (): TipoDaObra[] => agora().map.floor.flatMap((f) => travessiasDa(f.obra).map(([tipo]) => tipo))
const quantasTerras = (): number => agora().map.aguas?.[0]?.ilhas?.length ?? 0

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: ESCOLHAS_DA_CIDADE, deOutroTipo: {}, semente: 11, obra: null, pergunta: null })
  act(() => {
    agora().loadMap(createEmptyMap('daqui', 'Daqui', 60, 60, G))
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    raiz.render(<CartaoDaCidade />)
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('o tipo troca e volta sem perder as escolhas; refazer é a mesma semente; a ligação muda na hora, sem tirar casa; cada um, um Ctrl+Z', async () => {
  clicar('Arquipélago')
  act(() => useObraDaCidade.getState().mudarEscolhas({ ilhas: { ...ILHAS_DE_FABRICA, quantas: 4 } }))
  clicar('Pontes')
  clicar('Murada')
  expect(escolhas().tipo).toBeUndefined()
  clicar('Arquipélago')
  expect([escolhas().tipo, escolhas().ilhas?.quantas, escolhas().ilhas?.ligacao]).toEqual(['arquipelago', 4, 'pontes'])

  clicar('Outra cidade pronta')
  await esperar(parada)
  const nasceu = agora().map
  expect(nasceu.cidade?.pronta?.semente).toBe(11)
  expect(nasceu.cidade?.casas.length).toBeGreaterThan(40)
  expect(agora().past.length).toBe(1)
  expect(travessias().length).toBeGreaterThan(0)
  expect(travessias()).not.toContain('barco')

  // Trocar a ligação: nenhuma casa sai do lugar, e um Ctrl+Z traz as pontes de volta.
  const [casas, eram] = [nasceu.cidade?.casas.filter((c) => c[8] !== 2), travessias()]
  clicar('Só barco')
  await esperar(() => !travessias().some((t) => t !== 'barco'))
  expect(agora().map.cidade?.casas).toEqual(casas)
  expect(agora().past.length).toBe(2)
  act(() => agora().undo())
  expect([agora().map, travessias()]).toEqual([nasceu, eram])
  act(() => useObraDaCidade.getState().mudarEscolhas({ ilhas: { ...ILHAS_DE_FABRICA, quantas: 2, ligacao: 'pontes' } }))

  // Refazer: as escolhas de agora, a mesma semente, no mesmo lugar.
  const antes = quantasTerras()
  clicar('Refazer esta cidade')
  await esperar(() => parada() && agora().map !== nasceu)
  expect(agora().map.cidade?.pronta?.semente).toBe(11)
  expect(quantasTerras()).toBeLessThan(antes)
  expect(agora().map.aguas).toHaveLength(1)
  act(() => agora().undo())
  expect(agora().map).toEqual(nasceu)

  clicar('Mais escolhas')
  clicar('Voltar ao de fábrica')
  expect(escolhas().ilhas).toEqual(ILHAS_DE_FABRICA)
}, TETO_DA_PROVA_MS)

it('no cartão da rua, uma travessia só muda, o bote nasce na água pronto para subir, e a costeira nasce com o cais', async () => {
  clicar('Costeira')
  expect(caixa.textContent).toContain('O mar fica')
  clicar('Arquipélago')
  act(() => useObraDaCidade.getState().mudarEscolhas({ ilhas: { ...ILHAS_DE_FABRICA, quantas: 4, ligacao: 'pontes' } }))
  clicar('Outra cidade pronta')
  await esperar(parada)
  const comPonte = agora().map.floor.filter((f) => travessiasDa(f.obra).length > 0)
  const [ponte] = comPonte
  const outras = () => agora().map.floor.filter((f) => f.id !== ponte.id)
  const [asOutras, casas] = [outras(), agora().map.cidade?.casas.length]
  const abrirARua = (): void => act(() => {
    const [rua, peca] = [ruaDaCidade(agora().map, ponte.id), agora().map.floor.find((f) => f.id === ponte.id)]
    if (rua === undefined || peca === undefined) throw new Error('sem a rua')
    raiz.render(<CartaoDaRua rua={rua} peca={peca} />)
  })
  abrirARua()
  clicar('Balsa')
  await esperar(() => travessiasDa(agora().map.floor.find((f) => f.id === ponte.id)?.obra).some(([t]) => t === 'balsa'))
  expect(outras()).toEqual(asOutras)
  expect(agora().map.cidade?.casas.length).toBeLessThanOrEqual(casas ?? 0)
  expect(agora().past.length).toBe(2)

  abrirARua()
  clicar('Pôr um bote aqui')
  const [bote] = agora().map.tokens
  expect(bote?.veiculo?.soNaAgua).toBe(true)
  expect(agora().past.length).toBe(3)
  act(() => agora().undo())
  expect(agora().map.tokens).toEqual([])
  expect(useFerramentaDoBairro.getState().recado).not.toBeNull()
}, TETO_DA_PROVA_MS)

it('a costeira branca e azul nasce pelo botão, com as escolhas nos controles; cada uma muda a cidade na hora, e o Ctrl+Z traz o cartão junto', async () => {
  clicar('Costeira')
  // Sem escolha o lado é sorteado; o que ele escolheu antes, a branca respeita.
  expect(brancaEAzul(escolhas(), 'costeira').costa?.lado).toBeNull()
  clicar('Embaixo')
  act(() => useObraDaCidade.getState().mudarEscolhas({ costa: { ...(escolhas().costa ?? COSTA_DE_FABRICA), beira: 'falesia' } }))
  clicar('Costeira branca e azul')
  await esperar(parada)
  const nasceu = agora().map
  const daCidade = () => agora().map.cidade
  expect([daCidade()?.estilo, daCidade()?.moinhos?.lugares.length, daCidade()?.muralhas]).toEqual([ESTILO_DE_FABRICA, 3, undefined])
  expect([escolhas().costa?.pierEmL, escolhas().costa?.navio, escolhas().costa?.armazens, escolhas().muralhas]).toEqual([true, true, 6, 0])
  expect([escolhas().costa?.lado, escolhas().costa?.beira, daCidade()?.pronta?.escolhas.costa?.lado]).toEqual([0, 'falesia', 0])
  expect([agora().map.aguas?.[0]?.cor, agora().past.length]).toEqual([MAR_DO_SUL.cor, 1])

  // A parede creme: só a cara muda, a cidade segue sendo a do botão.
  clicar('Creme')
  await esperar(() => daCidade()?.estilo?.parede === 'creme')
  expect([daCidade()?.casas, aindaEComoNasceu(agora().map), daCidade()?.pronta?.escolhas.estilo?.parede]).toEqual([nasceu.cidade?.casas, true, 'creme'])
  act(() => chave('As pás giram').click())
  await esperar(() => daCidade()?.moinhos?.vento === 0)
  expect([daCidade()?.moinhos?.lugares, agora().past.length]).toEqual([nasceu.cidade?.moinhos?.lugares, 3])

  // De volta às telhas; o desfazer traz a cidade e os controles.
  clicar('Telhas')
  await esperar(() => daCidade()?.estilo === undefined)
  expect(caixa.textContent).not.toContain('Cor da parede')
  act(() => agora().undo())
  expect([daCidade()?.estilo?.parede, escolhas().estilo?.parede, escolhas().moinhos?.vento]).toEqual(['creme', 'creme', 0])
  act(() => { agora().undo(); agora().undo() })
  expect([agora().map, escolhas().estilo]).toEqual([nasceu, ESTILO_DE_FABRICA])
}, TETO_DA_PROVA_MS)
