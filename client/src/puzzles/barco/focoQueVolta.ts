/**
 * O FOCO NÃO SE PERDE (25/12/2026): com o teclado, a parte que recebeu tudo, o gesto que terminou e o lugar já examinado
 * somem da tela com o foco em cima, e ele cairia no corpo da página. Aqui ele passa ao que vem depois.
 */
import { useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react'

const TIPOS = { gesto: '.qpz-bc__gesto', parte: '.qpz-bc__alvo', lugar: '.qpz-bc__lupa' } as const // as const: as chaves viram os tipos

interface OndeEstava {
  el: HTMLElement
  /** A obra (ou o lugar) do que tinha o foco. */
  id: string | undefined
  veio: 'folha' | 'lugar' | 'barco'
}

/** De onde o foco sumiu até o próximo que serve: a parte seguinte da lista, dando a volta. */
function proximo(painel: HTMLElement, { id, veio }: OndeEstava): HTMLElement | null {
  const daFolha = [...painel.querySelectorAll<HTMLElement>('.qpz-bc__obra')]
  const nome = daFolha.find((obra) => obra.dataset.obra === id)?.querySelector<HTMLElement>('.qpz-bc__nome') ?? null
  if (veio === 'folha' && nome !== null) return nome
  const ordem = daFolha.map((obra) => obra.dataset.obra)
  const daqui = ordem.indexOf(id)
  const partes = [...ordem.slice(daqui + 1), ...ordem.slice(0, daqui + 1)].flatMap((obra) => painel.querySelector<HTMLElement>(`${TIPOS.parte}[data-obra="${obra}"]`) ?? [])
  const lugar = painel.querySelector<HTMLElement>(TIPOS.lugar)
  // Achou um estrago: a parte dele. Nada ali: o próximo lugar.
  if (veio === 'lugar') return partes.find((parte) => parte.dataset.obra === id) ?? lugar ?? partes[0] ?? null
  return painel.querySelector<HTMLElement>(TIPOS.gesto) ?? partes[0] ?? lugar ?? nome
}

/** Ligue `aoFocar` e `aoDesfocar` na raiz do painel. O React não avisa o blur de quem saiu da tela: é assim que se sabe. */
export function useFocoQueVolta(painel: RefObject<HTMLElement | null>) {
  const estava = useRef<OndeEstava | null>(null)
  useLayoutEffect(() => {
    const antes = estava.current
    if (antes === null || antes.el.isConnected || painel.current === null) return
    estava.current = null
    proximo(painel.current, antes)?.focus({ preventScroll: true })
  })
  return {
    onFocus: ({ target }: FocusEvent<HTMLElement>) => {
      const dono = target.closest<HTMLElement>('[data-obra], [data-lugar], [data-gesto]')
      const { obra, lugar, gesto } = dono?.dataset ?? {}
      estava.current = { el: target, id: obra ?? gesto ?? lugar, veio: target.closest('.qpz-bc__folha') !== null ? 'folha' : lugar !== undefined ? 'lugar' : 'barco' }
    },
    onBlur: () => {
      estava.current = null
    },
  }
}
