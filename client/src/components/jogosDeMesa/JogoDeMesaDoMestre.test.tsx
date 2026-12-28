import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { xadrez } from '../../lib/jogosDeMesa/index'
import { criarMovel } from '../../lib/mobilia'
import { botaoComTexto, casa, clicar } from '../../minigames/mesa/testeDaMesa'
import type { AvisoDeMesaNoMestre, ConviteNoMestre, PartidaNoMestre } from '../../net/jogoDeMesaNoHost'
import type { JogoDeMesaMesaMessage } from '../../net/protocoloDoJogoDeMesa'
import { JOGOS_DE_MESA_VAZIOS, ligarSalaAoJogoDeMesa, useJogoDeMesaDoMestreStore, type PonteDoJogoDeMesa } from '../../stores/jogoDeMesaDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import type { Prop } from '../../types/map'
import { FichaDoObjeto, type FichaDoObjetoProps } from '../livro/FichaDoObjeto'
import { JogoDeMesaDoMestre } from './JogoDeMesaDoMestre'

/*
 * JOGOS DE MESA, a tela do mestre (fatia F7 de docs/design/jogos-de-mesa/PLANO.md): a ficha da mesa chama a escolha
 * do jogo pela ponte, e o convite e a partida que a ponte avisa viram o cartão e a janela, com o lance de volta à ponte.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  localStorage.clear()
  useJogoDeMesaDoMestreStore.setState({ jogos: JOGOS_DE_MESA_VAZIOS, daSala: JOGOS_DE_MESA_VAZIOS, doTeste: null, aberta: null, escolha: null })
  useToastStore.setState({ toasts: [] })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  ligarSalaAoJogoDeMesa(null)
})

const CENTRO = { x: 300, y: 200 }

const OFERTA: JogoDeMesaMesaMessage = {
  type: 'jogoDeMesa.mesa',
  propId: 'mesa-1',
  jogos: [{ id: 'damas', nome: 'Damas', min: 2, max: 2 }],
  convidaveis: [{ ref: 'ref-bia', nome: 'Bia' }],
  mestre: false,
}

function ligarPonte() {
  const ponte = {
    ofertaDaMesa: vi.fn<PonteDoJogoDeMesa['ofertaDaMesa']>(() => OFERTA),
    desafiarNaMesa: vi.fn<PonteDoJogoDeMesa['desafiarNaMesa']>(() => ({ ok: true, convite: 'c1' })),
    responderConviteDeMesa: vi.fn<PonteDoJogoDeMesa['responderConviteDeMesa']>(),
    chamarParaConviteDeMesa: vi.fn<PonteDoJogoDeMesa['chamarParaConviteDeMesa']>(),
    jogarNaMesa: vi.fn<PonteDoJogoDeMesa['jogarNaMesa']>(),
    desistirNaMesa: vi.fn<PonteDoJogoDeMesa['desistirNaMesa']>(),
    encerrarPartidaDeMesa: vi.fn<PonteDoJogoDeMesa['encerrarPartidaDeMesa']>(() => true),
    verAsMaosNaMesa: vi.fn<PonteDoJogoDeMesa['verAsMaosNaMesa']>(),
    tirarDaPartidaDeMesa: vi.fn<PonteDoJogoDeMesa['tirarDaPartidaDeMesa']>(),
  }
  ligarSalaAoJogoDeMesa(() => ponte)
  return ponte
}

const ligacoes = (): Omit<FichaDoObjetoProps, 'prop'> => ({
  mobilia: { onTipoChange: vi.fn(), onVistaChange: vi.fn(), onFormaChange: vi.fn(), onAparenciaChange: vi.fn() },
  transform: { onRotationChange: vi.fn(), onLockedChange: vi.fn(), onHiddenChange: vi.fn(), onSecretChange: vi.fn() },
  player: { onLabelChange: vi.fn(), onShowImageChange: vi.fn() },
})

function mostrar(prop: Prop): void {
  act(() =>
    root.render(
      <>
        <FichaDoObjeto prop={prop} {...ligacoes()} />
        <JogoDeMesaDoMestre />
      </>,
    ),
  )
}

const titulosDasFichas = (): string[] => Array.from(container.querySelectorAll('.gr-ficha__tit')).map((t) => t.textContent ?? '')

function marcar(texto: string): void {
  const rotulo = Array.from(container.querySelectorAll('label')).find((l) => l.textContent === texto)
  clicar(rotulo?.querySelector('input'))
}

describe('jogos de mesa na tela do mestre', () => {
  it('só a ficha de uma mesa tem "Jogos de mesa"; Jogar abre a escolha com os jogadores da cena e Desafiar vai à ponte', () => {
    const ponte = ligarPonte()
    mostrar(criarMovel('poco', CENTRO, 64, 'poco-1'))
    expect(titulosDasFichas()).not.toContain('Jogos de mesa')

    mostrar(criarMovel('mesa', CENTRO, 64, 'mesa-1'))
    expect(titulosDasFichas()).toContain('Jogos de mesa')
    clicar(botaoComTexto(container, 'Jogar nesta mesa'))
    expect(ponte.ofertaDaMesa).toHaveBeenCalledWith('mesa-1')
    marcar('Damas')
    marcar('Bia')
    clicar(botaoComTexto(container, 'Desafiar'))
    expect(ponte.desafiarNaMesa).toHaveBeenCalledWith('mesa-1', 'damas', ['ref-bia'], undefined, undefined)
    expect(container.textContent).not.toContain('Adversários')
  })

  it('o convite ao mestre vira o cartão (Aceitar vai à ponte); a partida dele abre a janela, que cresce sem sair da tela, e o lance volta com versão e índice', () => {
    const ponte = ligarPonte()
    act(() => root.render(<JogoDeMesaDoMestre />))
    act(() =>
      useJogoDeMesaDoMestreStore.getState().trocar({
        convites: [{ convite: 'c1', propId: 'mesa-1', jogo: 'xadrez', nomes: ['Bia', 'Mestre'], aceitos: [true, false], respostas: ['aceitou', 'espera'], podeComecar: false, decide: false, lugarDoMestre: 1 }],
        partidas: [],
        avisos: [],
      }),
    )
    expect(container.textContent).toContain('Bia te desafia para Xadrez')
    clicar(botaoComTexto(container, 'Aceitar'))
    expect(ponte.responderConviteDeMesa).toHaveBeenCalledWith('c1', true)

    const inicio = xadrez.comecar(2, 1)
    const lances = xadrez.lancesValidos(inicio, 0)
    act(() =>
      useJogoDeMesaDoMestreStore.getState().trocar({
        convites: [],
        partidas: [
          {
            partida: 'p1',
            propId: 'mesa-1',
            jogo: 'xadrez',
            nomes: ['Mestre', 'Bia'],
            conectados: [true, true],
            versao: 4,
            vez: 0,
            lugarDoMestre: 0,
            visao: JSON.parse(JSON.stringify(xadrez.visaoDoLugar(inicio, 0))),
            lances: JSON.parse(JSON.stringify(lances)),
            acabou: false,
          },
        ],
        avisos: [],
      }),
    )
    expect(container.textContent).not.toContain('te desafia')
    clicar(casa(container, 'e2'))
    clicar(casa(container, 'e4'))
    expect(ponte.jogarNaMesa).toHaveBeenCalledWith('p1', 4, lances.findIndex((l) => l.de === 'e2' && l.para === 'e4'))

    // Encostada na direita, a janela alarga (a tabela do pôquer) e volta ao tamanho: inteira na tela, e depois onde ele a pôs.
    const janela = container.querySelector<HTMLElement>('.jmm-janela')
    if (janela === null) throw new Error('janela fora da tela')
    let largura = 400
    const andou = (): number => Number(/translate\((-?\d+)px/.exec(janela.style.transform)?.[1] ?? 0)
    janela.getBoundingClientRect = () => new DOMRect((window.innerWidth - largura) / 2 + andou(), 80, largura, 300)
    janela.setPointerCapture = () => undefined
    const direita = (): number => janela.getBoundingClientRect().right
    const ponteiro = (tipo: string, clientX: number): void => act(() => void container.querySelector('.jm-janela-topo')?.dispatchEvent(new PointerEvent(tipo, { bubbles: true, pointerId: 1, clientX })))
    ponteiro('pointerdown', 500)
    ponteiro('pointermove', 5000)
    ponteiro('pointerup', 5000)
    const encostada = direita()
    expect(encostada).toBeLessThan(window.innerWidth)
    for (const nova of [700, 400]) {
      largura = nova
      act(() => void window.dispatchEvent(new Event('resize')))
      expect(direita()).toBe(encostada)
    }
  })

  it('duas partidas dele: a que não está na janela fica numa pílula com a vez, e o clique troca de janela', () => {
    ligarPonte()
    act(() => root.render(<JogoDeMesaDoMestre />))
    const inicio = xadrez.comecar(2, 1)
    const partida = (id: string, outro: string, vez: number): PartidaNoMestre => ({
      partida: id,
      propId: `mesa-${id}`,
      jogo: 'xadrez',
      nomes: ['Mestre', outro],
      conectados: [true, true],
      versao: 0,
      vez,
      lugarDoMestre: 0,
      visao: JSON.parse(JSON.stringify(xadrez.visaoDoLugar(inicio, 0))),
      acabou: false,
    })
    const mostrar = (...partidas: PartidaNoMestre[]): void => act(() => useJogoDeMesaDoMestreStore.getState().trocar({ convites: [], partidas, avisos: [] }))
    const janela = (): string => container.querySelector('section')?.getAttribute('aria-label') ?? ''
    mostrar(partida('p1', 'Bia', 1))
    expect(janela()).toContain('Bia')
    expect(container.querySelector('.jm-pilula')).toBeNull()

    mostrar(partida('p1', 'Bia', 0), partida('p2', 'Caio', 1))
    expect(janela()).toContain('Caio')
    const pilula = container.querySelector('.jm-pilula')
    expect(pilula?.textContent).toContain('Sua vez')
    clicar(pilula)
    expect(janela()).toContain('Bia')
    expect(container.querySelector('.jm-pilula')?.getAttribute('aria-label')).toContain('Caio')
  })

  it('o convite dele a três: lê quem respondeu e começa com quem aceitou', () => {
    const ponte = ligarPonte()
    act(() => root.render(<JogoDeMesaDoMestre />))
    const convite: ConviteNoMestre = { convite: 'c9', propId: 'mesa-1', jogo: 'uno', nomes: ['Mestre', 'Bia', 'Caio', 'Davi'], aceitos: [true, true, false, false], respostas: ['aceitou', 'aceitou', 'recusou', 'espera'], podeComecar: true, decide: true, lugarDoMestre: 0 }
    act(() => useJogoDeMesaDoMestreStore.getState().trocar({ convites: [convite], partidas: [], avisos: [] }))
    expect(container.textContent).toContain('Bia aceitou. Caio recusou. Falta Davi responder.')
    clicar(botaoComTexto(container, 'Começar com quem aceitou'))
    expect(ponte.responderConviteDeMesa).toHaveBeenCalledWith('c9', true)
  })

  it('com a Visão de jogador aberta, a tela mostra o convite do TESTE e não o da sala; fechar o teste volta aos da sala', () => {
    ligarPonte()
    act(() => root.render(<JogoDeMesaDoMestre />))
    const convite = (id: string, de: string): ConviteNoMestre => ({ convite: id, propId: 'mesa-1', jogo: 'damas', nomes: [de, 'Mestre'], aceitos: [true, false], respostas: ['aceitou', 'espera'], podeComecar: false, decide: false, lugarDoMestre: 1 })
    act(() => useJogoDeMesaDoMestreStore.getState().trocar({ convites: [convite('c-sala', 'Caio')], partidas: [], avisos: [] }))
    expect(container.textContent).toContain('Caio te desafia para Damas')

    act(() => useJogoDeMesaDoMestreStore.getState().trocarDoTeste({ convites: [convite('c-teste', 'Ana')], partidas: [], avisos: [] }))
    expect(container.textContent).toContain('Ana te desafia para Damas')
    expect(container.textContent).not.toContain('Caio')

    act(() => useJogoDeMesaDoMestreStore.getState().trocarDoTeste(null))
    expect(container.textContent).toContain('Caio te desafia para Damas')
    expect(container.textContent).not.toContain('Ana')
  })

  it('o aviso novo da sala (convite fechado, fim da partida) vira aviso discreto uma vez só; os do teste ficam mudos', () => {
    const fechado: AvisoDeMesaNoMestre = { id: 'a:1', tipo: 'convite', jogo: 'damas', nomes: ['Bia', 'Mestre'], lugarDoMestre: 1, motivo: 'Bia cancelou o desafio.' }
    const fim: AvisoDeMesaNoMestre = { id: 'a:2', tipo: 'partida', jogo: 'xadrez', nomes: ['Bia', 'Caio'], lugarDoMestre: null, resultado: { vencedores: [0], empate: false, motivo: 'xeque-mate' } }
    const { trocar, trocarDoTeste } = useJogoDeMesaDoMestreStore.getState()
    trocar({ convites: [], partidas: [], avisos: [fechado] })
    trocar({ convites: [], partidas: [], avisos: [fechado, fim] })
    trocarDoTeste({ convites: [], partidas: [], avisos: [{ ...fechado, id: 'b:1', motivo: 'Ana recusou.' }] })
    expect(useToastStore.getState().toasts.map((t) => t.text)).toEqual(['Desafio para Damas: Bia cancelou o desafio.', 'Xadrez: Bia venceu (xeque-mate).'])
  })
})
