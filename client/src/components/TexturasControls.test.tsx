import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { FORCA_PADRAO, TAMANHO_DO_PINCEL_PADRAO } from '../lib/texturas'
import { useMapStore } from '../stores/mapStore'
import { agruparPorForma, listarTexturas, texturaDoCatalogo } from '../texturas/catalogo'
import { TexturasControls } from './TexturasControls'

/*
 * Painel da ferramenta Texturas: o que o próximo gesto faz, a biblioteca (as
 * treze embutidas e as importadas), tamanho e força — e nenhum controle sem
 * efeito na tela: a borracha não tem textura, o balde não tem tamanho.
 */

const IMAGEM = 'data:image/webp;base64,UklGRhIAAABXRUJQVlA4TAYAAAAvAAAAAAA='
let raiz: Root
let palco: HTMLDivElement

beforeEach(() => {
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, 50), continente: true })
  useMapStore.getState().setTexturaModo('pincel')
  useMapStore.getState().setTexturaEscolhida('floresta')
  useMapStore.getState().setTexturaTamanho(TAMANHO_DO_PINCEL_PADRAO)
  useMapStore.getState().setTexturaForca(FORCA_PADRAO)
})

afterEach(() => {
  act(() => raiz.unmount())
  palco.remove()
})

function montar(): void {
  act(() => raiz.render(<TexturasControls />))
}

function grupo(nome: string): HTMLElement | null {
  return palco.querySelector(`[role="radiogroup"][aria-label="${nome}"]`)
}

function radios(nome: string): HTMLButtonElement[] {
  return Array.from(grupo(nome)?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])
}

/** O índice do cartão pelo nome: o lote novo da frente de arte não desloca o passo do teste. */
function indice(nome: string): number {
  return radios('Textura').findIndex((b) => b.textContent === nome)
}

/** Os cartões que o painel oferece: os do catálogo, menos as aposentadas (o Claro de sol, que virou carimbo). */
function oferecidas() {
  return agruparPorForma(listarTexturas().filter((t) => t.aposentada !== true))
}

/** A textura que o último cartão escolhe na primeira vez (a primeira forma dele). */
function ultimaDaBiblioteca(): string | undefined {
  return oferecidas().at(-1)?.formas[0]?.id
}

function botao(texto: string): HTMLButtonElement | undefined {
  return Array.from(palco.querySelectorAll('button')).find((b) => b.textContent === texto)
}

describe('TexturasControls', () => {
  it('mostra a biblioteca inteira, com a escolhida marcada, e um só ponto de Tab no grupo', () => {
    montar()
    const opcoes = radios('Textura')
    // L11 (01/12/2026): um cartão por textura sozinha ou por grupo de formas, na ordem do catálogo. A lista vem do
    // catálogo (`agruparPorForma`), não escrita aqui: cada lote de chão da frente de arte (L07 a L12) quebrava este teste.
    const cartoes = oferecidas().map((grupo) => grupo.nome)
    expect(opcoes.map((b) => b.textContent)).toEqual(cartoes)
    // Os de antes seguem na ordem: o Cascalho depois da Terra (12/11), os de 14/11 e o lote das referências (ae53649d).
    expect(cartoes.slice(0, 4)).toEqual(['Areia', 'Duna', 'Areia com ondinhas', 'Campo'])
    const ordem = ['Terra', 'Cascalho', 'Lajotas de pedra', 'Pisos de madeira', 'Pisos de pedra', 'Base militar', 'Pisos de cerâmica', 'Linóleo verde', 'Rua de tijolos']
    expect(ordem.map((nome) => cartoes.indexOf(nome)).every((indice, i, todos) => indice >= 0 && (i === 0 || indice > todos[i - 1]))).toBe(true)
    expect(opcoes.filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.textContent)).toEqual(['Floresta'])
    expect(opcoes.filter((b) => b.tabIndex === 0)).toHaveLength(1)
    // 22/12/2026: a luz do sol não se pinta mais com o pincel (lia como tinta no chão), mas o mapa pintado com ela ainda a acha.
    expect(cartoes).not.toContain('Claro de sol')
    expect(texturaDoCatalogo('claro-de-sol')?.nome).toBe('Claro de sol')
  })

  it('clique e setas escolhem a textura (seta para baixo anda uma linha de três)', () => {
    montar()
    act(() => radios('Textura')[0].click())
    expect(useMapStore.getState().texturaEscolhida).toBe('areia')
    act(() => radios('Textura')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
    expect(useMapStore.getState().texturaEscolhida).toBe('grama')
    act(() => radios('Textura')[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })))
    // O End vai ao último cartão do catálogo (o lote de chão mais novo da frente de arte).
    expect(useMapStore.getState().texturaEscolhida).toBe(ultimaDaBiblioteca())
    expect(document.activeElement).toBe(radios('Textura').at(-1))
    // Dois para trás da Rua de tijolos (lote das referências, ae53649d), os Pisos de cerâmica têm formas: a seta escolhe
    // a primeira (Azulejo verde), sem abrir o painel. A seta anda a partir do cartão escolhido: o clique o põe ali.
    act(() => radios('Textura')[indice('Rua de tijolos')].click())
    act(() => radios('Textura')[indice('Rua de tijolos')].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })))
    act(() => radios('Textura')[indice('Linóleo verde')].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })))
    expect(useMapStore.getState().texturaEscolhida).toBe('azulejo-verde')
    expect(document.activeElement?.textContent).toBe('Pisos de cerâmica')
    expect(palco.querySelector('[role="dialog"]')).toBeNull()
  })

  it('a borracha esconde a biblioteca; o balde esconde o tamanho', () => {
    montar()
    expect(palco.querySelector('#lb-textura-tamanho')).not.toBeNull()
    act(() => radios('Ao pintar')[3].click())
    expect(useMapStore.getState().texturaModo).toBe('borracha')
    expect(grupo('Textura')).toBeNull()
    expect(palco.querySelector('#lb-textura-tamanho')).not.toBeNull()
    act(() => radios('Ao pintar')[2].click())
    expect(grupo('Textura')).not.toBeNull()
    expect(palco.querySelector('#lb-textura-tamanho')).toBeNull()
    expect(palco.querySelector('#lb-textura-forca')).not.toBeNull()
  })

  it('a importada entra na biblioteca; escolhida, ganha o "Remover"', () => {
    montar()
    act(() => {
      useMapStore.getState().importarTextura('Musgo', IMAGEM)
    })
    const opcoes = radios('Textura')
    expect(opcoes.at(-1)?.textContent).toBe('Musgo')
    expect(opcoes.at(-1)?.getAttribute('aria-checked')).toBe('true')
    const remover = botao('Remover “Musgo”')
    expect(remover).toBeDefined()
    act(() => remover?.click())
    expect(useMapStore.getState().map.texturasImportadas).toBeUndefined()
    expect(radios('Textura').map((b) => b.textContent)).not.toContain('Musgo')
  })

  it('"Apagar todas as texturas" só aparece com textura na cena', () => {
    montar()
    expect(botao('Apagar todas as texturas')).toBeUndefined()
    act(() => {
      useMapStore.getState().pintarTextura({ tipo: 'pincel', textura: 'areia', forca: 1, raio: 30, pontos: [{ x: 100, y: 100 }] })
    })
    const apagar = botao('Apagar todas as texturas')
    expect(apagar).toBeDefined()
    act(() => apagar?.click())
    expect(useMapStore.getState().map.texturas).toBeUndefined()
  })

  describe('formas de uma textura (Lajotas: Clara | Escura | Masmorra)', () => {
    const cartao = () => radios('Textura').find((b) => b.textContent === 'Lajotas de pedra')
    /** O painel de formas aberto (o que está saindo, no movimento de fechar, não conta). */
    const painel = () => palco.querySelector<HTMLElement>('[role="dialog"]:not([data-movimento="fechando"])')
    const formas = () => radios('Forma')
    const tecla = (alvo: Element | null | undefined, key: string) =>
      act(() => {
        alvo?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      })

    it('o cartão com formas escolhe a Clara na primeira vez e abre o painel com o foco nela', () => {
      montar()
      act(() => cartao()?.click())
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas')
      expect(painel()?.getAttribute('aria-label')).toBe('Formas de Lajotas de pedra')
      // A Masmorra (piso-de-masmorra) entrou no grupo das Lajotas pela frente de arte.
      expect(formas().map((b) => b.textContent)).toEqual(['Clara', 'Escura', 'Masmorra'])
      expect(formas().map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false'])
      expect(document.activeElement).toBe(formas()[0])
    })

    it('"Escura" escolhe a forma escura, fecha o painel e devolve o foco ao cartão, que segue marcado', () => {
      montar()
      act(() => cartao()?.click())
      act(() => formas()[1].click())
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas-escuras')
      expect(painel()).toBeNull()
      expect(document.activeElement).toBe(cartao())
      expect(cartao()?.getAttribute('aria-checked')).toBe('true')
      expect(radios('Textura').filter((b) => b.getAttribute('aria-checked') === 'true')).toHaveLength(1)
    })

    it('Esc fecha sem trocar a forma e devolve o foco ao cartão', () => {
      montar()
      act(() => cartao()?.click())
      tecla(formas()[0], 'Escape')
      expect(painel()).toBeNull()
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas')
      expect(document.activeElement).toBe(cartao())
    })

    it('setas andam entre as formas e já escolhem; um só ponto de Tab no grupo de formas', () => {
      montar()
      act(() => cartao()?.click())
      tecla(formas()[0], 'ArrowRight')
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas-escuras')
      expect(document.activeElement).toBe(formas()[1])
      expect(formas().map((b) => b.tabIndex)).toEqual([-1, 0, -1])
      tecla(formas()[1], 'Home')
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas')
      expect(document.activeElement).toBe(formas()[0])
      // As setas não vazam para a grade de baixo (o cartão continua o mesmo).
      expect(painel()).not.toBeNull()
    })

    it('reabrir lembra a última forma usada do grupo', () => {
      montar()
      act(() => cartao()?.click())
      act(() => formas()[1].click())
      act(() => radios('Textura')[0].click())
      expect(useMapStore.getState().texturaEscolhida).toBe('areia')
      act(() => cartao()?.click())
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas-escuras')
      expect(formas().map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    })

    it('textura sem forma não abre painel', () => {
      montar()
      act(() => radios('Textura')[0].click())
      expect(palco.querySelector('[role="dialog"]')).toBeNull()
    })

    it('clique fora fecha o painel; clique de novo no cartão também', () => {
      montar()
      act(() => cartao()?.click())
      act(() => {
        document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
      })
      expect(painel()).toBeNull()
      act(() => cartao()?.click())
      expect(painel()).not.toBeNull()
      act(() => cartao()?.click())
      expect(painel()).toBeNull()
    })

    it('na grade, as setas andam por cartão e, nas Lajotas, escolhem a forma de agora sem abrir o painel', () => {
      useMapStore.getState().setTexturaEscolhida('lajotas-escuras')
      montar()
      expect(cartao()?.getAttribute('aria-checked')).toBe('true')
      tecla(cartao(), 'Home')
      expect(useMapStore.getState().texturaEscolhida).toBe('areia')
      tecla(radios('Textura')[0], 'End')
      expect(useMapStore.getState().texturaEscolhida).toBe(ultimaDaBiblioteca())
      // De volta da Rua de tijolos pelos cartões do lote das referências, pelos de 14/11/2026 e pelo Chão de metal: cada
      // um com formas escolhe a primeira. A seta anda a partir do cartão escolhido: o clique o põe na Rua de tijolos.
      act(() => radios('Textura')[indice('Rua de tijolos')].click())
      tecla(radios('Textura')[indice('Rua de tijolos')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('linoleo-verde')
      tecla(radios('Textura')[indice('Linóleo verde')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('azulejo-verde')
      tecla(radios('Textura')[indice('Pisos de cerâmica')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('concreto')
      // Os pisos da arte nova (22/12/2026) entram depois do parente de cada um: as cavernas e as lajes, entre a pedra e a base.
      // Depois das cavernas, os do subsolo (29/12/2026).
      for (const id of ['tunel-com-rodas', 'caverna-umida', 'caverna-com-cristais', 'caverna-de-lascas', 'caverna-lisa', 'blocos-misturados', 'lajeado-miudo', 'laje-de-quina-clara', 'laje-gasta']) {
        tecla(radios('Textura').find((r) => r.getAttribute('aria-checked') === 'true'), 'ArrowLeft')
        expect(useMapStore.getState().texturaEscolhida).toBe(id)
      }
      tecla(radios('Textura')[indice('Laje gasta')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('paralelepipedo')
      tecla(radios('Textura')[indice('Pisos de pedra')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('assoalho-empenado')
      tecla(radios('Textura')[indice('Assoalho torto')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('assoalho-claro')
      tecla(radios('Textura')[indice('Pisos de madeira')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('chao-de-metal')
      tecla(radios('Textura')[indice('Chão de metal')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('calcamento')
      // Um cartão para trás, as Lajotas: a forma de agora, sem abrir o painel.
      tecla(radios('Textura')[indice('Calçamento')], 'ArrowLeft')
      expect(useMapStore.getState().texturaEscolhida).toBe('lajotas-escuras')
      expect(palco.querySelector('[role="dialog"]')).toBeNull()
    })
  })

  it('tamanho e força mostram o valor e mudam a preferência', () => {
    montar()
    const forca = palco.querySelector<HTMLInputElement>('#lb-textura-forca')
    expect(forca?.labels?.[0]?.textContent).toBe('Força')
    expect(palco.textContent).toContain('80%')
  })
})
