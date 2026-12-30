import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { DENSIDADE_PADRAO, LARGURA_DO_SPRAY_PADRAO, TAMANHO_DO_CARIMBO_PADRAO } from '../lib/carimbos'
import { FAMILIAS_VISTAS_DE_CIMA, GRUPOS_VISTOS_DE_CIMA } from '../carimbos/pintados/tabela'
import { useMapStore } from '../stores/mapStore'
import { CarimbosControls } from './CarimbosControls'

/*
 * Painel da ferramenta Carimbos: o que o próximo gesto faz, a biblioteca (os
 * oito embutidos e os importados), tamanho, largura e densidade — e nenhum
 * controle sem efeito na tela: a borracha não tem objeto, tamanho nem densidade.
 */

/** Os vistos de cima que a lista mostra: a família que já tem outra no lugar só desenha o mapa antigo. */
const NA_LISTA = FAMILIAS_VISTAS_DE_CIMA.filter((familia) => familia.antiga !== true)
const IMAGEM = 'data:image/webp;base64,UklGRhIAAABXRUJQVlA4TAYAAAAvAAAAAAA='
let raiz: Root
let palco: HTMLDivElement

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, 50), continente: true })
  useMapStore.setState({
    carimboModo: 'carimbo',
    carimboEscolhido: 'pinheiro',
    carimboTamanho: TAMANHO_DO_CARIMBO_PADRAO,
    carimboLargura: LARGURA_DO_SPRAY_PADRAO,
    carimboDensidade: DENSIDADE_PADRAO,
  })
})

afterEach(() => {
  act(() => raiz.unmount())
  palco.remove()
  vi.restoreAllMocks()
})

function montar(): void {
  act(() => raiz.render(<CarimbosControls />))
}

function radios(nome: string): HTMLButtonElement[] {
  return Array.from(palco.querySelector(`[role="radiogroup"][aria-label="${nome}"]`)?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])
}

function botao(texto: string): HTMLButtonElement | undefined {
  return Array.from(palco.querySelectorAll('button')).find((b) => b.textContent === texto)
}

function botaoDeNome(nome: string): HTMLButtonElement {
  const achado = palco.querySelector<HTMLButtonElement>(`button[aria-label="${nome}"]`)
  if (achado === null) throw new Error(`sem o botão ${nome}`)
  return achado
}

function mudarFaixa(rotulo: string, valor: number): void {
  const campo = Array.from(palco.querySelectorAll('label')).find((l) => l.textContent === rotulo)?.htmlFor
  const input = campo === undefined ? null : palco.querySelector<HTMLInputElement>(`#${campo}`)
  if (input === null) throw new Error(`sem a faixa ${rotulo}`)
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    set?.call(input, String(valor))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('CarimbosControls', () => {
  it('mostra os objetos da biblioteca (os doze, com a árvore redonda da MT5, a árvore morta, o tronco caído e o toco seco, depois os novos de 14/11/2026, os do lote L3 de 15/11/2026 e a sebe aparada), com o escolhido marcado, e escolher outro muda a ferramenta', () => {
    montar()
    const objetos = radios('Objeto')
    expect(objetos.map((b) => b.textContent)).toEqual([
      'Pinheiro',
      'Pinheiro com neve',
      'Árvore',
      'Árvore redonda',
      'Árvore morta',
      'Arbusto',
      'Tronco caído',
      'Toco seco',
      'Palmeira',
      'Pedras',
      'Poça',
      'Juncos',
      'Cerejeira florida',
      'Bambuzal',
      'Cogumelo gigante',
      'Mangue',
      'Carvalho grande',
      'Árvore de outono',
      'Salgueiro-chorão',
      'Bétula',
      'Macieira',
      'Ipê amarelo',
      'Ipê roxo',
      'Araucária',
      'Bananeira',
      'Samambaia',
      'Capim alto',
      'Flores do campo',
      'Girassóis',
      'Girassol',
      'Arbusto com frutinhas',
      'Folhas secas',
      'Galhos caídos',
      'Seixos de rio',
      'Lama',
      'Musgo',
      'Vitória-régia',
      'Conchas e estrela-do-mar',
      'Algas na areia',
      'Coral',
      'Cacto',
      'Cacto redondo',
      'Arbusto seco que rola',
      'Crânio de boi',
      'Monte de neve',
      'Árvore congelada',
      'Bloco de gelo',
      'Cristais',
      'Estalagmite',
      'Cogumelos que brilham',
      'Rochedo com musgo',
      'Rocha vulcânica',
      'Raiz retorcida',
      'Planta carnívora',
      'Flor gigante',
      'Árvore de doces',
      'Arbusto azulado',
      'Cristais verdes',
      'Fenda em brasa',
      'Pedras de passo',
      'Sebe aparada',
      // A leva de 24/11/2026.
      'Palha espalhada',
      // O Sangue espalhado saiu da grade (aposentado em 26/11/2026); no lugar, os quatro tipos.
      'Respingos de sangue',
      'Gotas de sangue',
      'Rastro de sangue',
      'Poça de sangue',
      'Brasas espalhadas',
      'Ratos',
      'Cristais ciano',
      'Blocos de cantaria',
      'Palmeira de selva',
      'Moita tropical',
      'Cipós pendurados',
      "Espuma d'água",
      'Lixo espalhado',
      'Mato na fresta',
      'Poça de esgoto',
      'Rachadura no chão',
      // O plano de arte por tema de 28/11/2026 (L02 e L03).
      'Runas no chão',
      'Ossos espalhados',
      'Luz de vitral',
      // A onda 2 (L04 e L05).
      'Buraco na rocha',
      'Pilar de rocha',
      'Morcegos',
      'Cristais vermelhos',
      'Limo',
      // A onda 3 (L07).
      'Galinhas',
      // L08.
      'Pedras com neve',
      'Pegadas na neve',
      // L09.
      'Árvore de ossos',
      // L12.
      'Tamareira',
      // A leva de 14/12/2026.
      'Poça roxa',
      'Escorrido roxo',
      'Nuvem de gás roxo',
      'Nuvem de fumaça escura',
      'Clarão de janela no chão',
      'Mancha de ferrugem',
      // A leva de 15/12/2026.
      'Fuligem',
      'Vapor de cano',
      'Pegadas roxas',
      'Bolhas do composto',
      'Cristal de composto seco',
      'Peixes mortos',
      'Cabos no chão',
      'Faísca elétrica',
      'Cartuchos espalhados',
      'Riscos de contagem',
      'Marcas de garra',
      'Nuvem de fumaça rosa',
      'Telhados lá embaixo',
    ])
    expect(objetos[0].getAttribute('aria-checked')).toBe('true')
    // Um só ponto de parada do Tab no grupo.
    expect(objetos.filter((b) => b.tabIndex === 0)).toHaveLength(1)
    act(() => objetos[8].click())
    expect(useMapStore.getState().carimboEscolhido).toBe('palmeira')
  })

  it('as setas andam pela grade de três em três; Home e End vão às pontas', () => {
    montar()
    const grade = palco.querySelector('[role="radiogroup"][aria-label="Objeto"]')
    const tecla = (key: string) => act(() => grade?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })))
    tecla('ArrowDown')
    expect(useMapStore.getState().carimboEscolhido).toBe('arvore-redonda')
    tecla('ArrowRight')
    expect(useMapStore.getState().carimboEscolhido).toBe('arvore-morta')
    tecla('End')
    expect(useMapStore.getState().carimboEscolhido).toBe('telhados-la-embaixo')
    tecla('Home')
    expect(useMapStore.getState().carimboEscolhido).toBe('pinheiro')
  })

  it('os vistos de cima: um azulejo por família com as versões numa tira, as setas por linha de cada grupo, e a busca acha dos dois lados', () => {
    montar()
    expect(palco.textContent).not.toContain('Copas de árvore')
    act(() => radios('Vista')[0].click())
    expect(radios('Objeto')).toHaveLength(NA_LISTA.length)
    expect(Array.from(palco.querySelectorAll('h3')).map((h) => h.textContent)).toEqual(GRUPOS_VISTOS_DE_CIMA.map((g) => g.nome))

    // A copa: escolhe a primeira versão, abre a tira, e a tira diz o nome da versão da mão.
    act(() => radios('Objeto')[0].click())
    expect(useMapStore.getState().carimboEscolhido).toBe('copa-redonda')
    const versoes = radios('Versões: Copa redonda')
    expect(versoes.length).toBeGreaterThan(5)
    act(() => versoes.find((v) => v.getAttribute('aria-label') === 'Copa redonda nevada')?.click())
    expect(useMapStore.getState().carimboEscolhido).toBe('copa-redonda-nevada')
    expect(palco.querySelector('.lb-carimbos__qual')?.textContent).toContain('Copa redonda nevada')

    // A última linha das copas não está cheia: descer dali cai na primeira das moitas, não três azulejos adiante.
    const copas = NA_LISTA.filter((f) => f.grupo === 'copas').length
    act(() => palco.querySelectorAll<HTMLButtonElement>('.lb-carimbos__opcao')[copas - 1 - ((copas - 1) % 3)].click())
    act(() => palco.querySelector('[role="radiogroup"][aria-label="Objeto"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
    expect(useMapStore.getState().carimboEscolhido).toBe('moita-pontuda')

    const campo = palco.querySelector<HTMLInputElement>('[aria-label="Procurar carimbo"]')
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => {
      set?.call(campo, 'NÉVE')
      campo?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const achados = Array.from(palco.querySelectorAll('.lb-carimbos__nome')).map((n) => n.textContent)
    expect(achados).toContain('Copa redonda com pouca neve')
    expect(achados).toContain('Pinheiro com neve')
    expect(achados).not.toContain('Tufo de capim')
    act(() => botaoDeNome('Limpar busca').click())
    // Só os azulejos: com uma família escolhida, a tira de versões dela também mora na grade.
    expect(palco.querySelectorAll('.lb-carimbos__opcao')).toHaveLength(NA_LISTA.length)
  })

  it('a borracha não mostra objeto, tamanho nem densidade; a largura vira a da borracha', () => {
    montar()
    expect(radios('Ao clicar').map((b) => b.textContent)).toEqual(['Carimbo', 'Traço', 'Borracha'])
    act(() => radios('Ao clicar')[2].click())
    expect(useMapStore.getState().carimboModo).toBe('borracha')
    expect(radios('Objeto')).toHaveLength(0)
    const rotulos = Array.from(palco.querySelectorAll('label')).map((l) => l.textContent)
    expect(rotulos).toEqual(['Largura da borracha'])
  })

  it('o Traço troca a largura e a densidade pelo espaço, e a faixa muda a ferramenta na hora', () => {
    montar()
    act(() => radios('Ao clicar')[1].click())
    expect(useMapStore.getState().carimboModo).toBe('traco')
    expect(radios('Objeto').length).toBeGreaterThan(0)
    const rotulos = Array.from(palco.querySelectorAll('label')).map((l) => l.textContent)
    expect(rotulos).toEqual(['Tamanho', 'Os próximos barram a passagem', 'Espaço no traço'])
    // O pinheiro anda a um tamanho de distância.
    expect(palco.textContent).toContain('100%')
    mudarFaixa('Espaço no traço', 0.5)
    expect(useMapStore.getState().carimboEspaco).toBe(0.5)
    expect(palco.textContent).toContain('50%')
  })

  it('as faixas mudam a ferramenta na hora', () => {
    montar()
    mudarFaixa('Tamanho', 150)
    mudarFaixa('Largura do spray', 90)
    mudarFaixa('Densidade do spray', 0.8)
    const s = useMapStore.getState()
    expect([s.carimboTamanho, s.carimboLargura, s.carimboDensidade]).toEqual([150, 90, 0.8])
    expect(palco.textContent).toContain('150%')
    expect(palco.textContent).toContain('80%')
  })

  it('o importado entra na grade e pode ser removido; a contagem e o "apagar todos" só aparecem com objeto', () => {
    act(() => {
      useMapStore.getState().importarCarimbo('Farol', IMAGEM)
    })
    montar()
    expect(radios('Objeto').map((b) => b.textContent)).toContain('Farol')
    expect(botao('Apagar todos os objetos')).toBeUndefined()
    const remover = botao('Remover “Farol”')
    expect(remover).toBeDefined()
    act(() => remover?.click())
    expect(radios('Objeto').map((b) => b.textContent)).not.toContain('Farol')
    act(() => {
      useMapStore.getState().carimbar([{ id: 'a', tipo: 'pinheiro', x: 1, y: 1, tamanho: 20, giro: 0 }])
    })
    expect(palco.textContent).toContain('1 objeto nesta cena')
    act(() => botao('Apagar todos os objetos')?.click())
    expect(useMapStore.getState().map.carimbos).toBeUndefined()
  })
})
