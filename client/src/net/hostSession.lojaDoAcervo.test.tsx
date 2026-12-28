/**
 * B17 (28/12/2026): A LOJA SEGUE O ACERVO. A mercadoria era a cópia do dia em que o mestre a escolheu: trocar a foto ou a
 * descrição no Acervo não mudava a banca, e a venda punha a cópia velha na mochila (e a poção, sem o efeito). O nome e o
 * preço que o mestre escreveu na banca continuam os dele, e o item de um verbete oculto continua sem dizer nada. Vai até o
 * cartão da jogadora.
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it } from 'vitest'
import { ImagemDaMesa } from '../components/ImagemDaMesa'
import type { ItemDoCatalogo } from '../lib/acervoDeItens'
import { applyItemChange } from '../lib/items'
import { rosa } from '../lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../lib/mapFactory'
import { comprarNaBanca } from '../lib/mochila/banca'
import { sala } from '../lib/perigoPlanta.fixture'
import { PlayerPinCard } from '../player/PlayerPinCard'
import type { OQueElaLe, PreludioDaMesa } from '../regras/reveladoNoPino'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import type { CarriedItem, EfeitoDoItem, LojaItem, MapData, Pin, Prop, TipoMobilia } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const G = 40
const foto = (letra: string) => `midia:${letra.repeat(64)}.webp`
const [FOTO_VELHA, FOTO_NOVA, FOTO_DA_COROA] = ['a', 'b', 'c'].map(foto)
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, width = G, height = 2 * G): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })
const doAcervo = (id: string, nome: string, resto: Partial<ItemDoCatalogo>): ItemDoCatalogo => ({ id, nome, imagem: null, descricao: '', categoria: '', preco: null, empilhavel: false, ...resto })

const POCAO_VELHA = { itemId: 'pocao', imagem: FOTO_VELHA, descricao: 'Cheira a velho.', preco: 40, empilhavel: true as const }
const COROA = { itemId: 'item_verbete_vb-coroa', imagem: FOTO_DA_COROA, descricao: 'ISCA-DESCRICAO', preco: 5 }
// O nome e o preço são da banca; a foto e a descrição, a cópia de quando foi escolhida.
const MERCADORIA_DA_POCAO: LojaItem = { id: 'pocao', nome: 'Poção da casa', preco: '35', estoque: 5, acervo: POCAO_VELHA }
const BANCA: Pin = {
  id: 'banca',
  x: 200,
  y: 200,
  kind: 'exclamacao',
  description: 'Armazém',
  image: null,
  loja: [
    MERCADORIA_DA_POCAO,
    { id: 'coroa', nome: 'ISCA-COROA', preco: '', acervo: COROA },
    { id: 'corda', nome: 'Corda', preco: '3' },
  ],
}

/** A Ana encostada no balcão, com uma poção igual na mochila. `pergunta` = o mestre responde a cada compra. */
function mesa(pergunta: boolean, daCoroa: OQueElaLe) {
  const naMochila: CarriedItem = { id: 'v-pocao', nome: 'Poção', ...POCAO_VELHA, efeito: { mecanica: { v: 1, pecas: [] }, gasta: 'um', onde: 'sempre' } }
  let map: MapData = {
    ...createEmptyMap('mapa', 'Armazém', 1000, 1000, G),
    externa: true,
    regions: [sala('l', 'Armazém', 40, 40, 600, 600)],
    props: [movel('balcao', 'balcao', 200, 170, 80, 40), movel('cama', 'catre', 500, 120)],
    pins: [BANCA],
    tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 200, y: 230, size: 1, image: null, moedas: 100, mochila: [naMochila] }],
    moradia: { casas: [{ id: 'casa', lugar: { sala: 'l' }, moradores: 1 }], lojas: [{ id: 'loja', lugar: { sala: 'l' }, banca: 'banca', ...(pergunta ? { pergunta: true } : {}) }] },
  }
  let n = 0
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Armazém', map }, background: [] })
  const preludio: PreludioDaMesa = { campanhaId: 'c', leitorDe: () => () => daCoroa, quemLe: () => 'ninguem', reveladosPara: () => [] }
  const s = createHostSession({ code: 'LOJA17', visionRadius: 700, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPeriodo: () => 'dia', getPreludio: () => preludio })
  const entrou = s.handleMessage('c1', { type: 'join', code: 'LOJA17', name: 'Ana' }, mundo()).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'ana')
  return {
    /** A banca como chega à tela dela. */
    bancaDela(): Pin {
      const msg = s.broadcast(mundo()).outbound.find((o) => o.clientId === 'c1')?.msg
      const pin = msg?.type === 'snapshot' ? msg.map.pins.find((p) => p.id === 'banca') : undefined
      if (pin === undefined) throw new Error('a banca não chegou à tela dela')
      return pin
    },
    /** Compra a poção e devolve a vaga dela na mochila. */
    comprar(): CarriedItem | undefined {
      const pedido = s.handleMessage('c1', { type: 'pin.buy', pinId: 'banca', itemId: 'pocao', pedido: 'p1' }, mundo())
      const { applyItems } = pergunta ? s.approvePurchase(pedido.purchaseRequest?.requestId ?? '', mundo()) : pedido
      if (applyItems === undefined) throw new Error('a venda não saiu')
      map = applyItemChange(map, applyItems)
      expect(map.tokens[0]?.moedas, 'o preço da banca').toBe(65)
      return map.tokens[0]?.mochila?.find((vaga) => vaga.itemId === 'pocao')
    },
  }
}
const OCULTA: OQueElaLe = { nome: false, texto: false, imagem: false }
const SO_O_RETRATO: OQueElaLe = { nome: true, texto: false, imagem: true, guarda: 'texto' }

afterEach(() => useAcervoDeItensStore.setState({ itens: [] }))

it('mudar a foto, a descrição e o efeito no Acervo muda a banca, o cartão da jogadora e o que ela leva; o nome e o preço da banca ficam, e o verbete oculto não diz nada', () => {
  const coroa = doAcervo(COROA.itemId, 'ISCA-COROA', { imagem: FOTO_DA_COROA, descricao: 'ISCA-DESCRICAO', preco: 5 })
  const pocao = doAcervo('pocao', 'Poção', { imagem: FOTO_VELHA, descricao: 'Cheira a velho.', preco: 40, empilhavel: true })
  useAcervoDeItensStore.setState({ itens: [pocao, coroa] })
  const efeito: EfeitoDoItem = { mecanica: { v: 1, pecas: [], nova: true }, gasta: 'um', onde: 'sempre' }
  useAcervoDeItensStore.setState({ itens: [{ ...pocao, imagem: FOTO_NOVA, descricao: 'Brilha\nno escuro.', preco: 90, efeito }, coroa] })

  const comLojista = mesa(false, OCULTA)
  const banca = comLojista.bancaDela()
  expect(banca.loja?.map(({ nome, preco, acervo }) => [nome, preco, acervo?.imagem, acervo?.descricao])).toEqual([
    ['Poção da casa', '35', FOTO_NOVA, 'Brilha\nno escuro.'],
    ['Item desconhecido', '5', undefined, undefined],
    ['Corda', '3', undefined, undefined],
  ])
  // Só o que o cartão dela usa: as peças do efeito, a regra e o preço do Acervo ficam com o mestre.
  for (const { acervo } of banca.loja ?? []) expect(['itemId', 'imagem', 'descricao', 'efeitoResumo']).toEqual(expect.arrayContaining(Object.keys(acervo ?? {})))
  expect(JSON.stringify(banca)).not.toMatch(new RegExp(`ISCA|vb-coroa|${FOTO_DA_COROA}`))

  // Mostrada só com o nome e o retrato: a foto vai, e a descrição do Acervo não volta por fora.
  const pelaMetade = JSON.stringify(mesa(false, SO_O_RETRATO).bancaDela())
  expect(pelaMetade).toContain(FOTO_DA_COROA)
  expect(pelaMetade).not.toContain('ISCA-DESCRICAO')

  // O cartão dela: a foto nova na linha, e a descrição só ao clicar no nome.
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const tela = document.createElement('div')
  const root = createRoot(tela)
  act(() =>
    root.render(
      <ImagemDaMesa.Provider value={(imagem) => imagem ?? null}>
        <PlayerPinCard pin={banca} stairs={[]} onClose={() => {}} onBuy={() => {}} />
      </ImagemDaMesa.Provider>,
    ),
  )
  const linhas = [...tela.querySelectorAll('[aria-label="Mercadorias"] > li')]
  expect(linhas.map((li) => li.querySelector('img')?.getAttribute('src'))).toEqual([FOTO_NOVA, undefined, undefined])
  const nomes = linhas.map((li) => li.querySelector('button[aria-expanded]'))
  expect(nomes.map((botao) => botao?.textContent), 'sem descrição, o nome não se clica').toEqual(['Poção da casa', undefined, undefined])
  expect(tela.textContent).not.toContain('no escuro')
  const [pocaoNaTela] = nomes
  if (!(pocaoNaTela instanceof HTMLButtonElement)) throw new Error('o nome da poção não se clica')
  act(() => pocaoNaTela.click())
  expect([pocaoNaTela.getAttribute('aria-expanded'), tela.querySelector(`[id="${pocaoNaTela.getAttribute('aria-controls')}"]`)?.textContent]).toEqual(['true', 'Brilha\nno escuro.'])
  act(() => root.unmount())

  // A venda: a do lojista e a do "Vender" do mestre põem na pilha dela o que o Acervo diz agora, com o efeito.
  for (const compra of [comLojista, mesa(true, OCULTA)]) {
    expect(compra.comprar()).toMatchObject({ nome: 'Poção da casa', quantidade: 2, imagem: FOTO_NOVA, descricao: 'Brilha\nno escuro.', efeito })
  }
  // A compra que o mestre faz pela ficha segue a mesma conta.
  const pelaFicha = comprarNaBanca({ ...rosa.ficha, moedas: 100, mochila: [] }, MERCADORIA_DA_POCAO, 2, () => 'v-nova')
  if ('recusa' in pelaFicha) throw new Error(pelaFicha.recusa)
  expect([pelaFicha.pago, pelaFicha.personagem.mochila?.[0]]).toEqual([70, expect.objectContaining({ nome: 'Poção da casa', quantidade: 2, imagem: FOTO_NOVA, efeito })])

  // Apagada do Acervo, a poção continua à venda com a cópia de quando foi escolhida.
  useAcervoDeItensStore.setState({ itens: [coroa] })
  expect(mesa(false, OCULTA).bancaDela().loja?.[0]).toMatchObject({ nome: 'Poção da casa', preco: '35', acervo: { imagem: FOTO_VELHA, descricao: 'Cheira a velho.' } })
})
