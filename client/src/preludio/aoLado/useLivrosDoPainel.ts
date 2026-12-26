import { useLayoutEffect, useRef, type RefObject } from 'react'
import { LARGURA_PADRAO } from '../../lib/larguraDaPagina'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { livrosAoAbrir, livrosAoReabrir, type LivrosAbertos, type Vao } from './medidas'

interface LivroDaDireita {
  readonly aberto: boolean
  readonly abrir: (aberto: boolean) => void
}

function larguraDaPagina(variavel: string): number {
  const lida = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variavel))
  return Number.isFinite(lida) ? lida : LARGURA_PADRAO
}

function medirVao(painel: HTMLElement): Vao {
  return { janela: window.innerWidth, painel: painel.offsetWidth, paginaEsquerda: larguraDaPagina('--lb-livroesq-pagina'), paginaDireita: larguraDaPagina('--lb-livrodir-pagina') }
}

/**
 * OS LIVROS SAEM DA FRENTE quando o painel abre numa tela em que o mapa ficaria
 * espremido (1366 de largura), e voltam como estavam quando ele fecha, como na
 * mesa da batalha. O livro que o mestre abriu ou fechou nesse meio tempo fica
 * como ele deixou; se uma batalha começou ou acabou, quem manda nos livros é ela.
 */
export function useLivrosDoPainel(painel: RefObject<HTMLElement | null>, aberto: boolean, direita: LivroDaDireita, emBatalha: boolean): void {
  const esquerdoAberto = useLivroDoMestreStore((livro) => !livro.recolhido)
  const agora = useRef<LivrosAbertos & { readonly abrirDireito: (aberto: boolean) => void; readonly emBatalha: boolean }>(null!)
  agora.current = { esquerdo: esquerdoAberto, direito: direita.aberto, abrirDireito: direita.abrir, emBatalha }
  const visita = useRef<{ readonly antes: LivrosAbertos; postos: LivrosAbertos; readonly emBatalha: boolean } | null>(null)

  const por = (livros: LivrosAbertos) => {
    if (livros.esquerdo !== agora.current.esquerdo) useLivroDoMestreStore.getState().setRecolhido(!livros.esquerdo)
    if (livros.direito !== agora.current.direito) agora.current.abrirDireito(livros.direito)
  }

  useLayoutEffect(() => {
    if (aberto) {
      if (painel.current === null || visita.current !== null) return
      const antes: LivrosAbertos = { esquerdo: agora.current.esquerdo, direito: agora.current.direito }
      const postos = livrosAoAbrir(medirVao(painel.current), antes)
      visita.current = { antes, postos, emBatalha: agora.current.emBatalha }
      por(postos)
      return
    }
    const ultima = visita.current
    visita.current = null
    if (ultima === null || ultima.emBatalha !== agora.current.emBatalha) return
    por({
      esquerdo: agora.current.esquerdo === ultima.postos.esquerdo ? ultima.antes.esquerdo : agora.current.esquerdo,
      direito: agora.current.direito === ultima.postos.direito ? ultima.antes.direito : agora.current.direito,
    })
  }, [aberto, painel])

  // Com o painel aberto, o mestre abriu um livro: se o mapa some, é o outro que sai.
  const ultimos = useRef<LivrosAbertos>({ esquerdo: esquerdoAberto, direito: direita.aberto })
  useLayoutEffect(() => {
    const antes = ultimos.current
    const livros: LivrosAbertos = { esquerdo: esquerdoAberto, direito: direita.aberto }
    ultimos.current = livros
    if (visita.current === null || painel.current === null) return
    const qual = livros.esquerdo && !antes.esquerdo ? 'esquerdo' : livros.direito && !antes.direito ? 'direito' : null
    if (qual === null) return
    const postos = livrosAoReabrir(medirVao(painel.current), livros, qual)
    if (postos === livros) return
    por(postos)
  }, [esquerdoAberto, direita.aberto, painel])
}
