/**
 * A LISTA QUE ROLA (25/12/2026): da quinta obra em diante o papel não mostra tudo. Uma linha no pé dele diz quantas ficaram
 * de fora, para que lado, e tocar nela rola até lá. A obra aberta fica sempre à vista, inteira, com o pedido do gesto.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Menos que isto escondido é só a folga entre uma linha e outra. */
const FOLGA_PX = 6

interface PropsDaLista {
  /** A obra aberta, que tem de ficar à vista. */
  aberta: string | null
  /** Muda quando a obra aberta cresce (chegou material, apareceu o pedido do gesto). */
  tamanho: string
  children: ReactNode
}

interface DeFora {
  acima: number
  abaixo: number
}

export function ListaQueRola({ aberta, tamanho, children }: PropsDaLista) {
  const caixa = useRef<HTMLDivElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  /** `null` = cabe tudo. */
  const [deFora, setDeFora] = useState<DeFora | null>(null)

  const medir = () => {
    const [de, el] = [caixa.current, lista.current]
    if (de === null || el === null) return
    // A caixa inteira, e não a lista: a linha do pé não pode ser o motivo de não caber.
    const cabe = el.scrollHeight <= de.clientHeight + 1
    const quadro = el.getBoundingClientRect()
    const obras = [...el.children].map((obra) => obra.getBoundingClientRect())
    const agora = cabe ? null : { acima: obras.filter(({ top }) => top < quadro.top - FOLGA_PX).length, abaixo: obras.filter(({ bottom }) => bottom > quadro.bottom + FOLGA_PX).length }
    setDeFora((antes) => (antes?.acima === agora?.acima && antes?.abaixo === agora?.abaixo ? antes : agora))
  }
  // Cada obra que abre, fecha ou fica pronta muda a altura: mede-se a cada desenho, e ao mudar o tamanho da tela.
  useLayoutEffect(medir)
  useEffect(() => {
    const de = caixa.current
    if (de === null || typeof ResizeObserver === 'undefined') return
    const olheiro = new ResizeObserver(medir)
    olheiro.observe(de)
    return () => olheiro.disconnect()
  }, [])

  useEffect(() => {
    const quadro = lista.current
    const item = aberta === null ? null : quadro?.querySelector(`[data-obra="${aberta}"]`)
    if (quadro === null || !item) return
    const [fora, dentro] = [quadro.getBoundingClientRect(), item.getBoundingClientRect()]
    if (dentro.top < fora.top) quadro.scrollTop -= fora.top - dentro.top
    else if (dentro.bottom > fora.bottom) quadro.scrollTop += dentro.bottom - fora.bottom
  }, [aberta, tamanho, deFora === null])

  const paraBaixo = deFora !== null && deFora.abaixo > 0
  const quantas = deFora === null ? 0 : paraBaixo ? deFora.abaixo : deFora.acima
  return (
    <div ref={caixa} className="qpz-bc__rolo">
      <ul ref={lista} className="qpz-bc__obras" onScroll={medir}>
        {children}
      </ul>
      {deFora !== null && (
        // Fora do Tab: pelo teclado, cada obra que recebe o foco já rola até aparecer.
        <button type="button" tabIndex={-1} className="qpz-bc__mais" data-para={paraBaixo ? 'baixo' : 'cima'} onClick={() => lista.current?.scrollBy({ top: (paraBaixo ? 1 : -1) * lista.current.clientHeight * 0.8 })}>
          Mais {quantas} {paraBaixo ? 'abaixo' : 'acima'}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      )}
    </div>
  )
}
