import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import type { AlvoDoAcervo } from '../../lib/party'
import { LUZ_DO_ITEM_PADRAO } from '../../lib/luzDoItem'
import { TIPOS_DO_ITEM, type AtaqueDoItem, type TipoDoItem } from '../../lib/itens/modelo'
import { comOTipo, PECAS_DE, pecaNovaDoItem, pecasDoItemGuardadas } from '../../lib/itens/editorDoItem'
import { ItemDoCatalogoDialog } from '../ItemDoCatalogoDialog'

/*
 * CARACTERIZAÇÃO DA JANELA DO ITEM (Fase 3 da arrumação, docs/planos/arrumacao-2026-12):
 * o HTML que a janela desenha hoje, gravado ANTES de partir o arquivo, para
 * cada tipo do item com tudo ligado (a luz com o crepitar, o "Confira", todas
 * as peças do bloco, as regras do ataque) e sem tipo. O `body` inteiro entra,
 * porque a janela mora num portal. Os ids do `useId` viram `id-N`.
 */

const nada = (): void => {}
const nadaAsync = async (): Promise<void> => {}

const ALVOS: AlvoDoAcervo[] = [
  { tokenId: 'luffy', sceneId: 'c1', nome: 'Luffy', cena: 'Porto' },
  { tokenId: 'zoro', sceneId: null, nome: 'Zoro', cena: 'Mapa' },
]

const BASE: ItemDoCatalogo = { id: 'item_lanca', nome: 'Lança', imagem: null, descricao: 'Uma lança velha.', categoria: '', preco: 30, empilhavel: false }

/** O item do tipo com tudo o que a janela sabe mostrar ligado. */
function itemCheio(tipo: TipoDoItem): ItemDoCatalogo {
  const doTipo = comOTipo(BASE, tipo)
  const ataque: AtaqueDoItem | undefined = doTipo.ataque === undefined ? undefined : { ...doTipo.ataque, usosPorCombate: 2, furtivo: 3, reageSemDano: true }
  const comAtaque: ItemDoCatalogo = ataque === undefined ? doTipo : { ...doTipo, ataque }
  const cheio: ItemDoCatalogo = {
    ...comAtaque,
    luz: { ...LUZ_DO_ITEM_PADRAO, crepita: true },
    confira: [{ texto: 'Dano lido do texto', antes: '2d6', depois: '7' }, { texto: 'Sem números' }],
  }
  if (tipo === 'consumivel') return { ...cheio, aoUsar: pecasDoItemGuardadas(PECAS_DE.uso.map((peca) => pecaNovaDoItem(peca, [])), 'uso') }
  if (tipo === 'equipamento' || tipo === 'outros') return cheio
  return { ...cheio, aoAcertar: pecasDoItemGuardadas(PECAS_DE.acerto.map((peca) => pecaNovaDoItem(peca, [])), 'acerto') }
}

/** Os ids do React (`«r1»`, `_r_1_`, `:r1:`) viram `id-N` na ordem em que aparecem. */
function normalizarIds(html: string): string {
  const vistos = new Map<string, string>()
  return html.replace(/«[^»]+»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, (id) => {
    const ja = vistos.get(id)
    if (ja !== undefined) return ja
    const novo = `id-${vistos.size}`
    vistos.set(id, novo)
    return novo
  })
}

describe('janela do item — caracterização (Fase 3)', () => {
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

  // O desenho dos ícones não é da janela (vem de icons.tsx e do registro das peças): só a tag abre o lugar dele.
  const html = () => normalizarIds(document.body.innerHTML).replace(/<svg[^>]*>[^]*?<\/svg>/g, '<svg/>')

  function abrir(item: ItemDoCatalogo, novo = false): void {
    act(() =>
      root.render(
        <ItemDoCatalogoDialog
          item={item}
          novo={novo}
          categorias={['Arma']}
          alvos={ALVOS}
          onSalvar={nadaAsync}
          onApagar={nadaAsync}
          onDar={() => true}
          onClose={nada}
          imagemDoBlob={async () => 'midia:x.webp'}
          escolherImagem={async () => null}
        />,
      ),
    )
  }

  it('sem tipo, item novo', () => {
    abrir(BASE, true)
    expect(html()).toMatchSnapshot()
  })

  for (const tipo of TIPOS_DO_ITEM) {
    it(`tipo ${tipo}, com tudo ligado`, () => {
      abrir(itemCheio(tipo))
      expect(html()).toMatchSnapshot()
    })
  }

  it('desligar e ligar a luz volta com a luz de antes; o Conferido tira o aviso; a seta troca o tipo', () => {
    abrir(itemCheio('corpo'))
    const luz = () => normalizarIds(document.body.querySelector('.lb-item-janela__luz')?.outerHTML ?? '')
    const antes = luz()
    const marca = document.body.querySelector<HTMLInputElement>('.lb-item-janela__luz input[type="checkbox"]')
    expect(marca).not.toBeNull()
    act(() => marca?.click())
    expect(document.body.querySelector('.lb-item-janela__cores')).toBeNull()
    act(() => marca?.click())
    expect(luz()).toBe(antes)
    const conferido = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.lb-edi-confira button'))[0]
    act(() => conferido?.click())
    expect(document.body.querySelectorAll('.lb-edi-confira li')).toHaveLength(1)
    const grupo = document.body.querySelector<HTMLElement>('[role="radiogroup"]')
    act(() => void grupo?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(document.body.querySelector('[role="radio"][aria-checked="true"]')?.getAttribute('data-tipo')).toBe('fogo')
  })
})
