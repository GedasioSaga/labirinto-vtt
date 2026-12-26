import { Component, lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { Balao } from '../../components/grimorio/Balao'
import { isPreludioShortcut, PRELUDIO_SHORTCUT } from '../../lib/keymap'
import type { AbrirNaMesa } from '../mesa/ponte'
import { BordaDoPainel } from './BordaDoPainel'
import type { ConteudoDoPainel as Conteudo } from './ConteudoDoPainel'
import { abrirAoLado, definirElementoDoPainel, fecharAoLado, usePainelAoLado } from './estado'
import { useTeclasDoPainel } from './teclas'
import { useLivrosDoPainel } from './useLivrosDoPainel'
import { useMapaNoMeio } from './useMapaNoMeio'
import './aoLado.css'

/**
 * O PRELÚDIO AO LADO DO MAPA (P7 do plano de 24/12, feito em 26/12/2026): no
 * meio da sessão o mestre consulta e mexe no que preparou (roteiro, quadro,
 * fluxo, teia, linha do tempo, verbetes) sem perder o mapa de vista. O botão
 * "Prelúdio", no alto do mapa, abre; o X no mesmo canto fecha; e o painel volta
 * onde estava. É o Prelúdio de sempre, com a mesma loja e as mesmas páginas.
 *
 * No pacote principal ficam só esta casca, o botão e a borda. O conteúdo baixa
 * na primeira abertura, e o tldraw só quando um quadro aparece nele.
 */

const importar = () => import('./ConteudoDoPainel')

type PropsDoConteudo = Parameters<typeof Conteudo>[0]

function NaoAbriu() {
  return (
    <p className="pr-ao-lado__recado" role="alert">
      O Prelúdio não abriu. Feche e abra o Labirinto de novo.
    </p>
  )
}

const ConteudoDoPainel = lazy<ComponentType<PropsDoConteudo>>(() =>
  importar().then(
    (modulo) => ({ default: modulo.ConteudoDoPainel }),
    () => ({ default: NaoAbriu }),
  ),
)

/** Um erro dentro do painel não pode derrubar o mapa no meio da sessão. */
class SeguraOErro extends Component<{ readonly children: ReactNode }, { readonly quebrou: boolean }> {
  override state = { quebrou: false }
  static getDerivedStateFromError() {
    return { quebrou: true }
  }
  override render() {
    if (!this.state.quebrou) return this.props.children
    return (
      <div className="pr-ao-lado__recado" role="alert">
        <p>O Prelúdio parou por um erro. O mapa continua, e o que já estava salvo está no disco.</p>
        <button type="button" className="gr-bt gr-bt--latao" onClick={() => this.setState({ quebrou: false })}>
          Abrir de novo
        </button>
      </div>
    )
  }
}

/** O livro aberto, no traço dos ícones do livro. */
function IconeDoPreludio() {
  return (
    <svg className="pr-ao-lado__icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 7c-2.4-1.7-5.4-2.1-8.5-1.7v12.6c3.1-.4 6.1 0 8.5 1.7 2.4-1.7 5.4-2.1 8.5-1.7V5.3C17.4 4.9 14.4 5.3 12 7zM12 7v12.6" />
    </svg>
  )
}

/** O botão do alto do mapa, no canto em que o painel nasce. Some com o painel aberto: ali fica o X dele. */
export function BotaoDoPreludioAoLado() {
  const aberto = usePainelAoLado((painel) => painel.aberto)
  if (aberto) return null
  return (
    <Balao texto="Prelúdio ao lado do mapa" atalho={PRELUDIO_SHORTCUT}>
      {(gatilho) => (
        <button
          type="button"
          id="lb-preludio-ao-lado-bt"
          className="lb-btn pr-ao-lado__abrir"
          aria-keyshortcuts={PRELUDIO_SHORTCUT}
          {...gatilho}
          onPointerEnter={(evento) => {
            // A página já vem baixando enquanto o ponteiro chega (sem o tldraw, que só vem com um quadro na tela).
            void importar().catch(() => undefined)
            gatilho.onPointerEnter(evento)
          }}
          onClick={(evento) => abrirAoLado({ peloTeclado: evento.detail === 0 })}
        >
          <IconeDoPreludio />
          Prelúdio
        </button>
      )}
    </Balao>
  )
}

/** Shift+R vale no mapa e dentro do painel, menos escrevendo: num campo, no quadro em edição ou numa caixa do Fluxo (ali a letra é começo de nome). */
function ehOAtalho(evento: KeyboardEvent): boolean {
  if (evento.defaultPrevented || evento.repeat) return false
  const alvo = evento.target instanceof HTMLElement ? evento.target : null
  if (alvo?.closest('.fx-caixa, [aria-modal="true"]') != null) return false
  return isPreludioShortcut({
    key: evento.key,
    ctrlKey: evento.ctrlKey,
    metaKey: evento.metaKey,
    shiftKey: evento.shiftKey,
    altKey: evento.altKey,
    targetTagName: alvo?.tagName ?? '',
    targetInputType: alvo instanceof HTMLInputElement ? alvo.type : undefined,
    targetContentEditable: alvo?.isContentEditable ?? false,
  })
}

interface PreludioAoLadoProps {
  readonly aoAbrirNaMesa: AbrirNaMesa
  /** O livro da mesa (o da direita): sai da frente quando o mapa ficaria espremido, e volta. */
  readonly livroDaMesaAberto: boolean
  readonly abrirLivroDaMesa: (aberto: boolean) => void
  readonly emBatalha: boolean
}

export const PreludioAoLado = memo(function PreludioAoLado({ aoAbrirNaMesa, livroDaMesaAberto, abrirLivroDaMesa, emBatalha }: PreludioAoLadoProps) {
  const { aberto, montado, peloTeclado } = usePainelAoLado()
  const painel = useRef<HTMLElement | null>(null)
  const vao = useRef<HTMLDivElement>(null)
  // O App desenha a cada mudança do mapa: o conteúdo recebe uma função fixa e não redesenha junto.
  const ultima = useRef(aoAbrirNaMesa)
  useLayoutEffect(() => {
    ultima.current = aoAbrirNaMesa
  })
  const abrirNaMesa = useCallback<AbrirNaMesa>((alvo, naoSalvo) => ultima.current(alvo, naoSalvo), [])

  useTeclasDoPainel(painel, ehOAtalho)
  useMapaNoMeio(vao)
  // Fechado, o painel guarda a largura que tinha: os livros voltam, e com outra largura o texto quebraria diferente e a rolagem se perderia.
  useLayoutEffect(() => {
    const no = painel.current
    if (no !== null) no.style.width = aberto ? '' : `${no.offsetWidth}px`
  }, [aberto])
  useLivrosDoPainel(painel, aberto, { aberto: livroDaMesaAberto, abrir: abrirLivroDaMesa }, emBatalha)

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (!ehOAtalho(evento)) return
      evento.preventDefault()
      if (usePainelAoLado.getState().aberto) fecharAoLado(true)
      else abrirAoLado({ peloTeclado: true })
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  // Abriu: o foco entra no painel (Ctrl+K e Alt+← já são dele). Fechou: as teclas voltam ao mapa.
  useEffect(() => {
    const no = painel.current
    if (no === null) return
    if (aberto) {
      if (!no.contains(document.activeElement)) no.focus({ preventScroll: true })
    } else if (no.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }, [aberto])

  const guardarElemento = useCallback((no: HTMLElement | null) => {
    painel.current = no
    definirElementoDoPainel(no)
  }, [])

  return (
    <>
      <div ref={vao} className="pr-ao-lado-vao" aria-hidden="true" />
      {montado && (
        <aside
          ref={guardarElemento}
          className="pr-ao-lado"
          aria-label="Prelúdio ao lado do mapa"
          tabIndex={-1}
          inert={!aberto}
          data-preludio-ao-lado=""
          data-aberto={aberto ? '' : undefined}
          data-troca={peloTeclado ? 'teclado' : undefined}
        >
          <BordaDoPainel />
          <div className="pr-ao-lado__folha">
            <SeguraOErro>
              <Suspense fallback={<p className="pr-ao-lado__recado" role="status">Abrindo o Prelúdio…</p>}>
                <ConteudoDoPainel aberto={aberto} painel={painel} aoAbrirNaMesa={abrirNaMesa} />
              </Suspense>
            </SeguraOErro>
            {/* Na casca, e não no conteúdo: fechar vale mesmo se ele não abriu. */}
            <button
              type="button"
              className="pr-topo__voltar pr-ao-lado__fechar"
              aria-label="Fechar o Prelúdio ao lado do mapa"
              title={`Fechar (${PRELUDIO_SHORTCUT}). O painel volta onde estava.`}
              onClick={(evento) => {
                const peloTecladoAgora = evento.detail === 0
                fecharAoLado(peloTecladoAgora)
                // Pelo teclado, o foco vai ao botão que abre, que volta ao lugar no próximo quadro.
                if (peloTecladoAgora) requestAnimationFrame(() => document.getElementById('lb-preludio-ao-lado-bt')?.focus())
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />
              </svg>
            </button>
          </div>
        </aside>
      )}
    </>
  )
})
