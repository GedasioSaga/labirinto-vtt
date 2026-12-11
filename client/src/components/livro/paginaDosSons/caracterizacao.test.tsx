import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bibliotecaDeSonsVazia, ehVideoDoYoutube, type BibliotecaDeSons } from '../../../lib/sons/biblioteca'
import { useBibliotecaDeSonsStore } from '../../../stores/bibliotecaDeSonsStore'
import { useSomStore } from '../../../stores/somStore'
import { contagemDasPartes, gruposDaParte, PaginaSons, type SonsNaJanela } from '../PaginaSons'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `PaginaSons.tsx`): o HTML da página Sons
 * (abas, busca, categorias, linhas, volume, Nova categoria, organizar a
 * categoria e o lápis), gravado no código de antes do corte. Mover as peças
 * para `paginaDosSons/` não pode mudar um caractere.
 */

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../../../lib/sons/discoFalso.fixture')).fsFalso)
vi.mock('@tauri-apps/api/path', async () => (await import('../../../lib/sons/discoFalso.fixture')).pathFalso)

const VIDEO = 'dQw4w9WgXcQ'

/** O id de `useId` muda com a ordem dos testes; o resto do HTML é o que importa. */
function semIds(html: string): string {
  return html.replace(/(:|«|_)r_?[0-9a-z]+(:|»|_)/g, 'ID')
}

function bibliotecaDeTeste(): BibliotecaDeSons {
  if (!ehVideoDoYoutube(VIDEO)) throw new Error('o id do vídeo de teste não serve')
  const base = bibliotecaDeSonsVazia()
  return {
    ...base,
    pastas: [
      { id: 'p_chuva', nome: 'Chuva', ordem: 0, parte: 'musicas' },
      { id: 'p_vazia', nome: 'Vazia', ordem: 1, parte: 'musicas' },
      { id: 'p_portas', nome: 'Portas', ordem: 0 },
    ],
    efeitos: [
      { id: 'm1', nome: 'Tema do navio', fonte: { tipo: 'youtube', video: VIDEO, inicioS: 4 }, volume: 0.8, loop: true, pastaId: 'p_chuva', parte: 'musicas', favorito: true, atalho: 1, ordem: 0 },
      { id: 'm2', nome: 'Chuva fina', fonte: { tipo: 'arquivo', ref: 'midia:aaaa.wav', bytes: 2048 }, volume: 1, loop: true, pastaId: 'p_chuva', parte: 'musicas', ordem: 1 },
      { id: 'm3', nome: 'Taverna', fonte: { tipo: 'arquivo', ref: 'midia:bbbb.mp3', bytes: 4096, inicioS: 1, fimS: 3 }, volume: 0.5, loop: false, pastaId: null, parte: 'musicas', ordem: 2 },
      { id: 'm4', nome: 'Vento', fonte: { tipo: 'arquivo', ref: 'midia:cccc.ogg', bytes: 1 }, volume: 1, loop: false, pastaId: null, parte: 'musicas', atalho: 4, ordem: 3 },
      { id: 'm5', nome: 'Batalha', fonte: { tipo: 'arquivo', ref: 'midia:dddd.wav', bytes: 1 }, volume: 1, loop: false, pastaId: 'p_chuva', parte: 'musicas', ordem: 4 },
      { id: 'm6', nome: 'Tavérna velha', fonte: { tipo: 'arquivo', ref: 'midia:eeee.wav', bytes: 1 }, volume: 1, loop: false, pastaId: null, parte: 'musicas', favorito: true, ordem: 5 },
      { id: 'm7', nome: 'Floresta', fonte: { tipo: 'arquivo', ref: 'midia:ffff.wav', bytes: 1 }, volume: 1, loop: false, pastaId: null, parte: 'musicas', ordem: 6 },
      { id: 'e1', nome: 'Porta rangendo', fonte: { tipo: 'arquivo', ref: 'midia:gggg.wav', bytes: 1 }, volume: 1, loop: false, pastaId: 'p_portas', atalho: 2, ordem: 0 },
      { id: 'e2', nome: 'Trovão', fonte: { tipo: 'arquivo', ref: 'midia:hhhh.wav', bytes: 1 }, volume: 1, loop: false, pastaId: null, ordem: 1 },
    ],
  }
}

function sonsNaJanela(): SonsNaJanela {
  return {
    motor: { assinar: () => () => undefined, tocar: () => ({ aceito: true }), parar: () => undefined },
    ponte: { tocar: () => ({ local: null, rede: null }), parar: () => undefined, pararTudo: () => undefined, mudarVolume: () => undefined },
    tocarAmostra: () => undefined,
    importar: async (nome) => nome,
    medirMidia: async () => new Map(),
    carregarAudio: async () => new Uint8Array(),
    onVoltar: () => undefined,
  }
}

describe('PaginaSons: o HTML de cada peça', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    useBibliotecaDeSonsStore.setState({ biblioteca: bibliotecaDeTeste(), pasta: null, carregando: false, pendente: false, aviso: null, podeGravar: true })
    useSomStore.setState({ volume: 0.6, mudo: false })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root.render(<PaginaSons naJanela={sonsNaJanela()} />))
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    useBibliotecaDeSonsStore.setState(useBibliotecaDeSonsStore.getInitialState())
  })

  const tela = (): string => semIds(document.body.innerHTML)
  const botao = (rotulo: string): HTMLButtonElement => {
    const achado = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('aria-label') === rotulo || b.textContent?.trim() === rotulo)
    if (achado === undefined) throw new Error(`sem o botão ${rotulo}`)
    return achado
  }
  const clicar = (rotulo: string) => act(() => botao(rotulo).click())

  it('as contas e os grupos de cada parte', () => {
    const biblioteca = bibliotecaDeTeste()
    expect(contagemDasPartes(biblioteca)).toMatchSnapshot()
    expect(gruposDaParte(biblioteca, 'musicas', '', false).map((grupo) => [grupo.chave, grupo.efeitos.map((efeito) => efeito.id)])).toMatchSnapshot()
    expect(gruposDaParte(biblioteca, 'musicas', 'taverna', false).map((grupo) => [grupo.chave, grupo.efeitos.map((efeito) => efeito.id)])).toMatchSnapshot()
    expect(gruposDaParte(biblioteca, 'musicas', 'chuva', true).map((grupo) => [grupo.chave, grupo.efeitos.map((efeito) => efeito.id)])).toMatchSnapshot()
    expect(gruposDaParte(biblioteca, 'efeitos', '', false).map((grupo) => [grupo.chave, grupo.efeitos.map((efeito) => efeito.id)])).toMatchSnapshot()
  })

  it('a página na parte Músicas', () => {
    expect(tela()).toMatchSnapshot()
  })

  it('a seta troca para Efeitos sonoros', () => {
    const abas = container.querySelector<HTMLElement>('[role="tablist"]')
    if (abas === null) throw new Error('sem as abas')
    act(() => {
      abas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    })
    expect(tela()).toMatchSnapshot()
  })

  it('a busca e o filtro Favoritos', () => {
    const busca = container.querySelector<HTMLInputElement>('input[type="search"]')
    if (busca === null) throw new Error('sem a busca')
    // O React ouve o `value` do protótipo: escrever direto no campo não dispara o onChange.
    const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (definir === undefined) throw new Error('sem o setter do value')
    const escrever = (texto: string) =>
      act(() => {
        definir.call(busca, texto)
        busca.dispatchEvent(new Event('input', { bubbles: true }))
      })
    escrever('taverna')
    expect(tela()).toMatchSnapshot()
    escrever('')
    act(() => {
      const favoritos = container.querySelector<HTMLButtonElement>('button[title="Mostrar só os favoritos"]')
      if (favoritos === null) throw new Error('sem o filtro Favoritos')
      favoritos.click()
    })
    expect(tela()).toMatchSnapshot()
  })

  it('Nova categoria e organizar a categoria', () => {
    clicar('Nova categoria em Músicas')
    expect(tela()).toMatchSnapshot()
    clicar('Organizar a categoria Chuva')
    expect(tela()).toMatchSnapshot()
    clicar('Renomear categoria')
    expect(tela()).toMatchSnapshot()
    clicar('Cancelar')
    clicar('Apagar categoria…')
    expect(tela()).toMatchSnapshot()
  })

  it('o lápis de um som do YouTube e de um arquivo', () => {
    clicar('Editar Tema do navio')
    expect(tela()).toMatchSnapshot()
    clicar('Apagar som…')
    expect(tela()).toMatchSnapshot()
    clicar('Cancelar')
    clicar('Pronto')
    clicar('Editar Taverna')
    expect(tela()).toMatchSnapshot()
  })

  it('o mudo do volume deste computador', () => {
    clicar('Mudo')
    expect(semIds(container.querySelector('.lb-sons__volume')?.outerHTML ?? '')).toMatchSnapshot()
  })
})
