import { useLayoutEffect, useRef, type RefObject } from 'react'
import { LARGURA_PADRAO } from '../../lib/larguraDaPagina'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { usePainelAoLado } from './estado'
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
 *
 * Tudo se mede e se decide ANTES de o React desenhar, e o painel e os livros
 * mudam num desenho só (27/12/2026, R03). Medir com a tela já mexida, ou mexer
 * nos livros um desenho depois, obrigava o navegador a refazer duas vezes no
 * mesmo clique o estilo do quadro inteiro, que passa de 7 mil elementos.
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

  /** O estado do painel (`aberto`) que já foi tratado: o aviso da loja chega antes, e o efeito só cuida do que ele não viu. */
  const tratado = useRef<boolean | null>(null)
  const trocar = (abriu: boolean) => {
    const no = painel.current
    if (no === null || tratado.current === abriu) return
    tratado.current = abriu
    if (abriu) {
      // Vale a largura de agora, e não a que ele guardou ao fechar.
      no.style.width = ''
      const antes: LivrosAbertos = { esquerdo: agora.current.esquerdo, direito: agora.current.direito }
      const postos = livrosAoAbrir(medirVao(no), antes)
      visita.current = { antes, postos, emBatalha: agora.current.emBatalha }
      por(postos)
      return
    }
    // Fechado, o painel guarda a largura que tinha: os livros voltam, e com outra largura o texto quebraria diferente e a rolagem se perderia.
    no.style.width = `${no.offsetWidth}px`
    const ultima = visita.current
    visita.current = null
    if (ultima === null || ultima.emBatalha !== agora.current.emBatalha) return
    por({
      esquerdo: agora.current.esquerdo === ultima.postos.esquerdo ? ultima.antes.esquerdo : agora.current.esquerdo,
      direito: agora.current.direito === ultima.postos.direito ? ultima.antes.direito : agora.current.direito,
    })
  }
  useLayoutEffect(() => usePainelAoLado.subscribe((loja) => trocar(loja.aberto)), [painel])
  // Na primeira abertura o painel ainda não existia quando a loja avisou.
  useLayoutEffect(() => trocar(aberto), [aberto, painel])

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
