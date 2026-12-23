/**
 * O QUE SE ARRASTA PARA A BARRA (22/12/2026, item 45). Som, alavanca e rolagem usam o arrasto do navegador
 * (`levarNoArrasto`); cenas e personagens já se arrastam com o ponteiro, e aqui a barra só entra como mais um lugar de
 * soltar (`useSoltarNaBarra`).
 */
import { useEffect, useRef, type DragEvent } from 'react'
import { escreverArrastoDaBarra, type ItemDaBarra } from '../../lib/barraDoMestre/arrasto'
import { useBarraDoMestreStore, type AlvoDoGesto } from '../../stores/barraDoMestreStore'
import { alvoNoElemento, chegouPerto } from './lugarNaTela'
import { porNaCasa, teclaDaCasa } from './porNaCasa'
import './barraDoMestre.css'

/** Sem isto o navegador arrasta a foto da linha inteira, que cobre três casas. */
function etiquetaDoArrasto(dados: DataTransfer, nome: string): void {
  const etiqueta = document.createElement('span')
  etiqueta.className = 'bm-etiqueta'
  etiqueta.textContent = nome
  document.body.append(etiqueta)
  dados.setDragImage(etiqueta, -10, -10)
  // O navegador fotografa a etiqueta ao fim deste evento; depois ela não serve para nada.
  window.setTimeout(() => etiqueta.remove(), 0)
}

export function levarNoArrasto(evento: DragEvent, item: ItemDaBarra): void {
  escreverArrastoDaBarra(evento.dataTransfer, item)
  etiquetaDoArrasto(evento.dataTransfer, item.nome)
}

function dicaDoAlvo(alvo: AlvoDoGesto, travada: boolean): string {
  if (travada) return 'A barra está travada'
  if (alvo.tipo === 'casa') return `Na barra, casa ${teclaDaCasa(alvo.casa)}`
  return alvo.tipo === 'livre' ? 'Na primeira casa vazia' : 'Outra página da barra'
}

/** `item` = o que o ponteiro carrega (`null` = nada). Devolve a dica do fantasma enquanto o ponteiro está na barra. */
export function useSoltarNaBarra(item: ItemDaBarra | null): string | null {
  const levado = useRef(item)
  levado.current = item
  const levando = item !== null
  const alvo = useBarraDoMestreStore((s) => (levando ? (s.gesto?.sobre ?? null) : null))
  const travada = useBarraDoMestreStore((s) => s.travada)
  useEffect(() => {
    if (!levando) return
    const { setGesto } = useBarraDoMestreStore.getState()
    let perto = false
    setGesto({ perto, sobre: null })
    // O jsdom dos testes das listas não tem `elementFromPoint`: ali a barra nunca é o alvo.
    const alvoEm = (x: number, y: number) => (typeof document.elementFromPoint === 'function' ? alvoNoElemento(document.elementFromPoint(x, y)) : null)
    const andar = (evento: PointerEvent) => {
      perto = perto || chegouPerto(evento.clientX, evento.clientY)
      setGesto({ perto, sobre: alvoEm(evento.clientX, evento.clientY) })
    }
    const soltar = (evento: PointerEvent) => {
      const onde = alvoEm(evento.clientX, evento.clientY)
      if (onde !== null && levado.current !== null) porNaCasa(levado.current, onde)
    }
    // Na captura: o arrasto da lista ouve a mesma soltura e desmonta este ouvinte antes de ele falar.
    window.addEventListener('pointermove', andar, true)
    window.addEventListener('pointerup', soltar, true)
    return () => {
      window.removeEventListener('pointermove', andar, true)
      window.removeEventListener('pointerup', soltar, true)
      setGesto(null)
    }
  }, [levando])
  return alvo === null ? null : dicaDoAlvo(alvo, travada)
}
