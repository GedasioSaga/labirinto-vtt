import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FichaDoPino, type FichaDoPinoProps } from '../components/livro/FichaDoPino'
import { abrirFicha } from '../components/grupoTeste'
import { RoomPanel, roomPanelTokensOf } from '../components/RoomPanel'
import { createEmptyMap, buildPin } from '../lib/mapFactory'
import { partyMembers } from '../lib/party'
import type { HostWorld, PlayerInfo } from '../net/hostSession'
import type { Pin } from '../types/map'
import { PlayerBackpack } from './PlayerBackpack'
import { PlayerPinCard } from './PlayerPinCard'

/**
 * ITEM PEGÁVEL nas telas: o cartão do pino oferece "Pegar"; o painel do
 * jogador mostra o que está "Comigo" e deixa dar a um colega encostado; o
 * Grupo do mestre mostra a mochila de cada um; o painel do pino liga o item.
 */

const CHAVE: Pin = { ...buildPin('chave', { x: 100, y: 100 }, 'exclamacao'), description: 'Uma chave pesada.', item: { nome: 'Chave do Escudo' } }

describe('telas do item pegável', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const botao = (texto: string): HTMLButtonElement => {
    const achado = [...container.querySelectorAll('button')].find((b) => b.textContent === texto || b.getAttribute('aria-label') === texto)
    if (achado === undefined) throw new Error(`sem botão "${texto}" em: ${container.textContent ?? ''}`)
    return achado
  }

  it('cartão: o pino pegável diz o nome do item e "Pegar" manda o pedido', () => {
    const onTake = vi.fn()
    act(() => root.render(<PlayerPinCard pin={CHAVE} stairs={[]} onClose={vi.fn()} onTakeItem={onTake} />))
    expect(container.textContent).toContain('Chave do Escudo')
    act(() => botao('Pegar').click())
    expect(onTake).toHaveBeenCalledTimes(1)
  })

  it('cartão: pino que só se lê não tem "Pegar"', () => {
    const { item: _item, ...soLeitura } = CHAVE
    act(() => root.render(<PlayerPinCard pin={soLeitura} stairs={[]} onClose={vi.fn()} onTakeItem={vi.fn()} />))
    expect([...container.querySelectorAll('button')].map((b) => b.textContent)).not.toContain('Pegar')
  })

  // Item inteiro num pino sem texto: a descrição chegava, e o cartão dizia que o mestre não escreveu nada.
  it('cartão: pino sem texto mostra a descrição que veio com o item, sem dizer que o mestre não escreveu nada', () => {
    const textos = (pino: Partial<Pin>) => {
      act(() => root.render(<PlayerPinCard pin={{ ...CHAVE, description: '', ...pino }} stairs={[]} onClose={vi.fn()} onTakeItem={vi.fn()} />))
      expect(container.querySelector('.pp-pincard__question')?.textContent).toBe('Chave do Escudo')
      return [...container.querySelectorAll('.pp-pincard__text')].map((um) => um.textContent)
    }
    expect(textos({ item: { nome: 'Chave do Escudo', descricao: 'Abre a porta do porão.' } })).toEqual(['Abre a porta do porão.'])
    // Sem descrição, ou com o verbete ainda oculto, o cartão só diz o nome.
    expect(textos({})).toEqual([])
    expect(textos({ longe: true })).toEqual(['Chegue mais perto para ler.'])
  })

  // 04/12/2026: o "Comigo" virou o "Inventário" do painel (pedido do dono).
  it('Inventário do painel: lista o que o jogador carrega; vazio diz que não há nada', () => {
    act(() => root.render(<PlayerBackpack items={[]} colleagues={[]} onGive={vi.fn()} />))
    expect(container.textContent).toContain('Inventário')
    expect(container.textContent).toContain('Nada com você.')
    act(() => root.render(<PlayerBackpack items={[{ id: 'chave', nome: 'Chave do Escudo' }]} colleagues={[]} onGive={vi.fn()} />))
    expect(container.textContent).toContain('Chave do Escudo')
  })

  /**
   * O Comigo virou GRADE DE ÍCONES (pedido do dono, 01/12/2026): o "Dar item"
   * de cada linha saiu; tocar o quadrado do item abre o "Dar a…" embaixo da
   * grade. O gesto mudou, o que se prova não: os colegas encostados abrem e
   * tocar um passa o item a ele.
   */
  const quadrado = (nome: string): HTMLButtonElement => {
    const achado = [...container.querySelectorAll<HTMLButtonElement>('[role="gridcell"] button')].find((b) => b.title === nome)
    if (achado === undefined) throw new Error(`sem o quadrado "${nome}" no Comigo`)
    return achado
  }

  it('Dar a… (tocar o item na grade): abre os colegas encostados e passa o item para quem foi escolhido', () => {
    const onGive = vi.fn()
    act(() =>
      root.render(
        <PlayerBackpack
          items={[{ id: 'chave', nome: 'Chave do Escudo' }]}
          colleagues={[
            { tokenId: 'carla', name: 'Carla' },
            { tokenId: 'bruno', name: 'Bruno' },
          ]}
          onGive={onGive}
        />,
      ),
    )
    act(() => quadrado('Chave do Escudo').click())
    act(() => botao('Dar a…').click())
    act(() => botao('Carla').click())
    expect(onGive).toHaveBeenCalledWith('chave', 'carla')
  })

  // 04/12: a faixa usa as ações da tela grande, onde o "Dar" sem ninguém encostado fica desligado com o motivo ao lado.
  it('Dar a… sem ninguém encostado fica desligado e explica em vez de abrir lista vazia', () => {
    act(() => root.render(<PlayerBackpack items={[{ id: 'chave', nome: 'Chave do Escudo' }]} colleagues={[]} onGive={vi.fn()} />))
    act(() => quadrado('Chave do Escudo').click())
    expect(botao('Dar a…').disabled).toBe(true)
    expect(container.textContent).toContain('Para dar, encoste a sua ficha na de um colega ou de um NPC.')
  })

  it('ITEM QUE ILUMINA no Comigo: "Acender"/"Apagar" só no item que ilumina da ficha dele, pela ficha dona da vaga', () => {
    const luz = { cor: '#ffe2b0', alcanceEmCasas: 3, forca: 0.8 }
    const onAcender = vi.fn()
    // A vela é da ficha emprestada (fora de `acendiveis`): o host recusaria, então não há botão.
    const desenhar = (acesa: boolean) =>
      act(() =>
        root.render(
          <PlayerBackpack
            items={[{ id: 'lampiao', nome: 'Lampião', luz, ...(acesa ? { acesa: true } : {}) }, { id: 'vela', nome: 'Vela', luz }, { id: 'chave', nome: 'Chave do Escudo' }]}
            colleagues={[]}
            onGive={vi.fn()}
            acendiveis={new Map([['lampiao', 'jill']])}
            onAcender={onAcender}
          />,
        ),
      )
    desenhar(false)
    // Na grade, as ações são do item escolhido: o interruptor só aparece no Lampião (a Vela é da emprestada, a chave não ilumina).
    const interruptoresDe = (nome: string) => {
      if (quadrado(nome).closest('[role="gridcell"]')?.getAttribute('aria-selected') !== 'true') act(() => quadrado(nome).click())
      // 04/12: o botão da faixa é o da tela grande ("Acender", com `aria-pressed`), sem o nome do item no rótulo.
      const nomes = [...container.querySelectorAll('button')].map((b) => b.textContent)
      return nomes.filter((n) => n === 'Acender' || n === 'Apagar')
    }
    expect(interruptoresDe('Vela')).toEqual([])
    expect(interruptoresDe('Chave do Escudo')).toEqual([])
    expect(interruptoresDe('Lampião')).toEqual(['Acender'])
    act(() => botao('Acender').click())
    expect(onAcender).toHaveBeenLastCalledWith('jill', 'lampiao', true)
    // Aceso, o mesmo quadrado continua escolhido (o detalhe não fecha) e ganha o ponto de chama.
    desenhar(true)
    expect(quadrado('Lampião').querySelector('.pp-comigo__chama')).not.toBeNull()
    const apagar = botao('Apagar')
    expect(apagar.textContent).toBe('Apagar')
    expect(apagar.getAttribute('aria-pressed')).toBe('true')
    act(() => apagar.click())
    expect(onAcender).toHaveBeenLastCalledWith('jill', 'lampiao', false)
  })

  it('ficha do pino: "+ Adicionar ao pino" põe o "Item pegável", com nome e "Pega sem pedir"; "Tirar do pino" tira', () => {
    const onItemChange = vi.fn()
    const base: FichaDoPinoProps = {
      pinId: 'chave',
      kind: 'exclamacao',
      onKindChange: vi.fn(),
      description: '',
      onDescriptionChange: vi.fn(),
      locked: false,
      onLockedChange: vi.fn(),
      marco: false,
      onMarcoChange: vi.fn(),
      lerDePerto: null,
      onLerDePertoChange: vi.fn(),
      image: null,
      onChooseImage: vi.fn(),
      onClearImage: vi.fn(),
      iconChoice: null,
      quemVe: null,
    }
    // O interruptor é o `Toggle` da casa: checkbox nativo dentro do rótulo.
    const interruptor = (texto: string): HTMLInputElement => {
      const rotulo = [...container.querySelectorAll('label')].find((l) => l.querySelector('span')?.textContent === texto)
      const input = rotulo?.querySelector('input')
      if (!(input instanceof HTMLInputElement)) throw new Error(`sem interruptor "${texto}"`)
      return input
    }
    const botaoDaFicha = (texto: string): HTMLButtonElement => {
      const achado = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === texto)
      if (achado === undefined) throw new Error(`sem botão "${texto}" na ficha do pino`)
      return achado
    }
    act(() => root.render(<FichaDoPino {...base} item={{ value: null, onChange: onItemChange }} />))
    // Desligado, o item mora no menu "+ Adicionar ao pino", não na ficha.
    expect(container.querySelector('input[aria-label="Nome do item"]')).toBeNull()
    act(() => botaoDaFicha('Adicionar ao pino').click())
    const porItem = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Item pegável'))
    if (porItem === undefined) throw new Error('sem "Item pegável" no menu')
    act(() => porItem.click())
    expect(onItemChange).toHaveBeenLastCalledWith({ nome: 'Item' })
    act(() => root.render(<FichaDoPino {...base} item={{ value: { nome: 'Chave do Escudo' }, onChange: onItemChange }} />))
    const campo = container.querySelector('input[aria-label="Nome do item"]')
    expect(campo instanceof HTMLInputElement ? campo.value : null).toBe('Chave do Escudo')
    act(() => interruptor('Pega sem pedir ao mestre').click())
    expect(onItemChange).toHaveBeenLastCalledWith({ nome: 'Chave do Escudo', livre: true })
    act(() => botaoDaFicha('Tirar do pino').click())
    expect(onItemChange).toHaveBeenLastCalledWith(null)
  })
})

describe('Grupo do mestre: a mochila de cada um', () => {
  it('"Mochila: 1" com o nome do item; quem não carrega nada não ganha linha de mochila', () => {
    const mansao = {
      ...createEmptyMap('m', 'Mansão', 30, 10, 50),
      tokens: [
        { id: 'diego', characterId: null, name: 'Diego', x: 100, y: 100, size: 1, image: null, mochila: [{ id: 'chave', nome: 'Chave do Escudo' }] },
        { id: 'bruno', characterId: null, name: 'Bruno', x: 150, y: 100, size: 1, image: null },
      ],
    }
    const world: HostWorld = { open: { sceneId: 's-m', name: 'Mansão', map: mansao }, background: [] }
    const jogador = (playerId: string, tokenId: string): PlayerInfo => ({
      clientId: playerId,
      playerId,
      name: playerId === 'p-diego' ? 'Diego' : 'Bruno',
      status: 'playing',
      connected: true,
      tokenIds: [tokenId],
      visionRadius: 700,
      visionFactor: 1,
      sceneId: 's-m',
      sceneName: 'Mansão',
    })
    const players = [jogador('p-diego', 'diego'), jogador('p-bruno', 'bruno')]
    const members = partyMembers(players, world)
    expect(members.map((m) => m.mochila.map((i) => i.nome))).toEqual([['Chave do Escudo'], []])
    // O Grupo é a lista única da aba Jogo (RoomPanel): a mochila sai na aba Mochila da ficha do jogador.
    const handlers = {
      onStart: vi.fn(),
      onStop: vi.fn(),
      onStartTunnel: vi.fn(),
      onStopTunnel: vi.fn(),
      onAssign: vi.fn(),
      onUnassign: vi.fn(),
      onKick: vi.fn(),
      onVisionRadiusChange: vi.fn(),
      onVisionFactorChange: vi.fn(),
      onRevealPlan: vi.fn(),
      onHidePlan: vi.fn(),
      clues: { rows: [], onCenter: vi.fn(), onToggle: vi.fn() },
    }
    const party = { members, destinations: [], onGoTo: vi.fn(), onSend: () => true }
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      act(() =>
        root.render(<RoomPanel room={{ code: 'MOCHI2', urls: [], qrSvg: '<svg/>' }} players={players} tokens={roomPanelTokensOf(world)} party={party} tunnel={{ kind: 'idle' }} {...handlers} />),
      )
      const doDiego = abrirFicha(container, 'Diego', 'mochila').textContent ?? ''
      expect(doDiego).toContain('Mochila: 1')
      expect(doDiego).toContain('Chave do Escudo')
      expect(abrirFicha(container, 'Bruno', 'mochila').textContent).not.toContain('Mochila:')
    } finally {
      act(() => root.unmount())
      container.remove()
    }
  })
})
