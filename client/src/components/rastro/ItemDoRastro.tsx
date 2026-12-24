import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import { rastroDaFicha, type RastroDaFicha } from '../../regras/rastros'
import { useMapStore } from '../../stores/mapStore'
import { NOME_DO_RASTRO, RASTROS_DA_FICHA } from './rotulosDoRastro'
import '../MenuDaSelecao.css'
import './rastro.css'

/** Folga entre o submenu e a borda do canvas. */
const FOLGA_DA_BORDA = 8

export interface ItemDoRastroProps {
  /** As fichas do menu: a clicada, ou todas as selecionadas. */
  tokenIds: readonly string[]
  /** Aberto; `focar` = abriu pelo teclado ou pelo clique, e o foco entra na escolha de agora. */
  aberto: { focar: boolean } | null
  onAbrir: (aberto: { focar: boolean } | null) => void
  itemRef: RefObject<HTMLButtonElement | null>
  /** O menu inteiro fecha (escolheu, ou Tab). */
  onClose: () => void
}

/** O rastro das fichas juntas; `null` = cada uma com o seu. */
function rastroEmComum(rastros: readonly RastroDaFicha[]): RastroDaFicha | null {
  return rastros.every((r) => r === rastros[0]) ? (rastros[0] ?? null) : null
}

function focarOpcao(itens: readonly HTMLButtonElement[], indice: number): void {
  itens[((indice % itens.length) + itens.length) % itens.length]?.focus()
}

/**
 * "Rastro ›" do botão direito da ficha (23/12/2026), o mesmo no menu da ficha do jogador e no da seleção: as três
 * escolhas da ficha e "Só esta deixa rastro". Aparece com os rastros da cena desligados também: "Sempre deixa" os liga
 * só para ela (`mudarRastroDasFichas`), senão quem quer o rastro de um NPC só não acharia por onde começar.
 */
export function ItemDoRastro({ tokenIds, aberto, onAbrir, itemRef, onClose }: ItemDoRastroProps) {
  const tokens = useMapStore((s) => s.map.tokens)
  const rastro = rastroEmComum(tokens.filter((t) => tokenIds.includes(t.id)).map(rastroDaFicha))

  const fechar = () => {
    onAbrir(null)
    itemRef.current?.focus()
  }

  return (
    <>
      <button
        ref={itemRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        data-menu-rastro=""
        className="lb-portamenu__item lb-menusel__pai"
        aria-haspopup="menu"
        aria-expanded={aberto !== null}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          onAbrir({ focar: false })
        }}
        onClick={() => onAbrir({ focar: true })}
      >
        <span className="lb-menusel__rotulo">
          <span>Rastro</span>
          {rastro !== null && rastro !== 'cena' && <span className="lb-menusel__estado">{NOME_DO_RASTRO[rastro].toLowerCase()}</span>}
        </span>
        <span className="lb-menusel__seta" aria-hidden="true">
          ›
        </span>
      </button>
      {aberto !== null && <SubmenuDoRastro tokenIds={tokenIds} rastro={rastro} focar={aberto.focar} ancora={itemRef} onFechar={fechar} onClose={onClose} />}
    </>
  )
}

interface SubmenuDoRastroProps {
  tokenIds: readonly string[]
  rastro: RastroDaFicha | null
  focar: boolean
  ancora: RefObject<HTMLButtonElement | null>
  onFechar: () => void
  onClose: () => void
}

function SubmenuDoRastro({ tokenIds, rastro, focar, ancora, onFechar, onClose }: SubmenuDoRastroProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const botoes = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])

  useEffect(() => {
    if (!focar) return
    const itens = botoes()
    focarOpcao(itens, Math.max(0, itens.findIndex((item) => item.getAttribute('aria-checked') === 'true')))
  }, [focar])

  // Na altura do item pai; à direita do menu, ou à esquerda sem espaço, sem sair do canvas (como `SubmenuDeCenas`).
  useLayoutEffect(() => {
    const submenu = ref.current
    const menu = submenu?.offsetParent
    const caixa = menu instanceof HTMLElement ? menu.offsetParent : null
    if (!submenu || !(menu instanceof HTMLElement) || !(caixa instanceof HTMLElement)) return
    const cabeADireita = menu.offsetLeft + menu.offsetWidth + submenu.offsetWidth + FOLGA_DA_BORDA <= caixa.clientWidth
    submenu.dataset.lado = cabeADireita ? 'direita' : 'esquerda'
    const base = ancora.current?.offsetTop ?? 0
    submenu.style.top = `${base + Math.min(0, caixa.clientHeight - FOLGA_DA_BORDA - (menu.offsetTop + base + submenu.offsetHeight))}px`
  }, [ancora])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // As teclas daqui não chegam ao menu pai nem ao editor.
    event.stopPropagation()
    if (event.key === 'Tab') {
      onClose()
      return
    }
    const itens = botoes()
    const agora = itens.findIndex((item) => item === document.activeElement)
    const alvo = event.key === 'ArrowDown' ? agora + 1 : event.key === 'ArrowUp' ? agora - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? itens.length - 1 : null
    if (alvo === null && event.key !== 'ArrowLeft' && event.key !== 'Escape') return
    event.preventDefault()
    if (alvo === null) onFechar()
    else focarOpcao(itens, alvo)
  }

  return (
    <div ref={ref} className="lb-panel lb-portamenu lb-menusel__sub" role="menu" aria-label="Rastro" onKeyDown={onKeyDown}>
      {RASTROS_DA_FICHA.map((opcao) => (
        <button
          key={opcao}
          type="button"
          role="menuitemradio"
          tabIndex={-1}
          aria-checked={opcao === rastro}
          className="lb-portamenu__item lb-menusel__camada"
          onPointerEnter={(event) => event.currentTarget.focus()}
          onClick={() => {
            useMapStore.getState().mudarRastroDasFichas(tokenIds, opcao)
            onClose()
          }}
        >
          <span className="lb-menusel__marca" aria-hidden="true">
            {opcao === rastro ? '✓' : ''}
          </span>
          <span className="lb-menusel__nome">{NOME_DO_RASTRO[opcao]}</span>
        </button>
      ))}
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__camada lb-rastro__so-esta"
        onPointerEnter={(event) => event.currentTarget.focus()}
        onClick={() => {
          useMapStore.getState().soEstasDeixamRastro(tokenIds)
          onClose()
        }}
      >
        <span className="lb-menusel__marca" aria-hidden="true" />
        <span className="lb-menusel__nome">{tokenIds.length === 1 ? 'Só esta deixa rastro' : 'Só estas deixam rastro'}</span>
      </button>
    </div>
  )
}
