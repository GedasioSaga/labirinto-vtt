import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { PlayerNoteDelivery } from '../tipos/rede'
import { opcoesDoEnvio } from '../lib/enviarParaCena'
import { useAdventureStore } from '../stores/adventureStore'
import { enviarParaCena } from '../stores/enviarParaCena'
import { useToastStore } from '../stores/toastStore'
import { ItemLigarFicha } from './ItemLigarFicha'
import { ItensDaAparenciaDaFicha, type AparenciaAberta } from './ItensDaAparenciaDaFicha'
import { ItensRapidosDaFicha, type RapidoAberto } from './ItensRapidosDaFicha'
import { ItemDoRastro } from './rastro/ItemDoRastro'
import { NoteForm } from './ScenesSection'
import { SubmenuDeCenas } from './SubmenuDeCenas'
import { classes } from './grimorio/comum'
import type { ComSaidaFilho } from './grimorio/ComSaida'

/** Quem joga com o token: a mensagem do menu vai só a ele. */
export interface JogadorDoToken {
  playerId: string
  name: string
}

export interface TokenContextMenuProps {
  /** O token do clique: é ele que o "Enviar para cena ›" manda. */
  tokenId: string
  /** O nome do token, como o mestre o vê: o título do menu. */
  tokenName: string
  /** Ponto do clique, em px da caixa do canvas (a âncora do menu). */
  x: number
  y: number
  congelado: boolean
  onCongelar: (congelar: boolean) => void
  /** Os jogadores que controlam o token (em geral um só). */
  jogadores: readonly JogadorDoToken[]
  /** Manda a mensagem SÓ a este jogador. Ausente = sala fechada: não há quem leia, e o item some. */
  onMensagem?: (playerId: string, text: string) => PlayerNoteDelivery
  /** R4.2 da rotina de NPC: a ficha que um guarda prendeu ganha "Soltar Cris" no lugar do Congelar. */
  soltar?: { rotulo: string; onSoltar: () => void }
  onClose: () => void
}

/** Folga entre o menu e a borda do canvas quando o clique foi rente a ela. */
const EDGE_GAP_PX = 8

/** O aviso depois do "Enviar": o que aconteceu com a mensagem. */
export function mensagemDoTokenFeedback(name: string, delivery: PlayerNoteDelivery): string {
  if (delivery === 'sent') return `Mensagem enviada a ${name}`
  if (delivery === 'queued') return `${name} recebe a mensagem ao voltar`
  return 'Não deu para enviar: a mesa online não está aberta.'
}

/**
 * Clique direito no token que um jogador controla: Congelar/Descongelar e
 * "Enviar mensagem…" ali mesmo, sem procurar a linha dele no Grupo. A
 * mensagem é o "Recado" só para ele (`playerNote`): chega como cartão "Só
 * para você" e, se ele caiu, fica guardada até voltar.
 *
 * Mesmo molde do menu da porta (`DoorContextMenu`): foco no primeiro item,
 * setas com volta, Home/End, Esc fecha e devolve o foco, clique fora fecha.
 * "Enviar mensagem…" troca os itens pelo campo do recado (`NoteForm`).
 * "Enviar para cena ›" abre ao lado as outras cenas do mapa (`SubmenuDeCenas`):
 * o token vai ao pino de chegada de lá e a tela do jogador vai junto
 * (`stores/enviarParaCena.ts`), num passo do Ctrl+Z.
 * "Ligar ficha ›" (24/12/2026), o mesmo do menu da seleção: sem ficha, a vida,
 * as condições e a ficha ficam apagadas, e o motivo aponta este item.
 * "Mudar ficha ›" e "Aura ›" (pedido de 14/11/2026), embaixo: os mesmos do
 * menu da seleção (`ItensDaAparenciaDaFicha`), porque no token de jogador o
 * botão direito abre ESTE menu.
 */
export function TokenContextMenu({ tokenId, tokenName, x, y, congelado, onCongelar, jogadores, onMensagem, soltar, onClose, saindo = false }: TokenContextMenuProps & ComSaidaFilho) {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  // Quem tinha o foco antes de o menu abrir: o Esc devolve a ele.
  const focusBefore = useRef<Element | null>(document.activeElement)
  const [escrevendoPara, setEscrevendoPara] = useState<JogadorDoToken | null>(null)
  // "Rastro ›" (23/12/2026): segue a cena, sempre deixa, nunca deixa.
  const [rastroAberto, setRastroAberto] = useState<{ focar: boolean } | null>(null)
  const rastroRef = useRef<HTMLButtonElement | null>(null)
  // "Enviar para cena ›" aberto; `focar` = abriu pelo teclado.
  const [cenasAbertas, setCenasAbertas] = useState<{ focar: boolean } | null>(null)
  const cenaRef = useRef<HTMLButtonElement | null>(null)
  const [ligarAberto, setLigarAberto] = useState<{ focar: boolean } | null>(null)
  const ligarRef = useRef<HTMLButtonElement | null>(null)
  // "Mudar ficha ›", "Aura ›" ou "Moldura ›" aberto.
  const [aparenciaAberta, setAparenciaAberta] = useState<AparenciaAberta | null>(null)
  const formaRef = useRef<HTMLButtonElement | null>(null)
  const auraRef = useRef<HTMLButtonElement | null>(null)
  const molduraRef = useRef<HTMLButtonElement | null>(null)
  // "Vida ›" (pedido de 25/11/2026): o mesmo do menu da seleção, também na ficha de jogador.
  const [rapidoAberto, setRapidoAberto] = useState<RapidoAberto | null>(null)
  const vidaRef = useRef<HTMLButtonElement | null>(null)
  const condicoesRef = useRef<HTMLButtonElement | null>(null)
  const abrirFichaRef = useRef<HTMLButtonElement | null>(null)
  const pertoRef = useRef<HTMLButtonElement | null>(null)
  const adventure = useAdventureStore((state) => state.adventure)
  const cenaAberta = useAdventureStore((state) => state.activeSceneId)
  const situacao = useAdventureStore((state) => state.cache)
  const envio = opcoesDoEnvio(adventure, cenaAberta, situacao)

  // Só ao abrir: o foco não volta ao primeiro item a cada render.
  useEffect(() => {
    itemRefs.current[0]?.focus()
  }, [])

  // Clique rente à borda direita ou de baixo: o menu recua para caber no canvas.
  // O campo da mensagem é mais alto que a lista: refaz a conta quando ele abre.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const box = menu?.offsetParent
    if (!menu || !(box instanceof HTMLElement) || box.clientWidth === 0) return
    const left = Math.max(EDGE_GAP_PX, Math.min(x, box.clientWidth - menu.offsetWidth - EDGE_GAP_PX))
    const top = Math.max(EDGE_GAP_PX, Math.min(y, box.clientHeight - menu.offsetHeight - EDGE_GAP_PX))
    menu.style.left = `${left}px`
    menu.style.top = `${top}px`
  }, [x, y, escrevendoPara])

  useEffect(() => {
    // Saindo, o menu já fechou: o clique fora não o fecha de novo.
    if (saindo) return
    // `pointerdown`, como no menu da porta: fecha antes de o clique acertar o que está por baixo.
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [onClose, saindo])

  const enviar = (jogador: JogadorDoToken, text: string) => {
    if (onMensagem === undefined) return
    const delivery = onMensagem(jogador.playerId, text)
    useToastStore.getState().push(delivery === null ? 'error' : 'info', mensagemDoTokenFeedback(jogador.name, delivery))
    onClose()
  }

  /** O ponteiro chegou num item sem submenu: todos os submenus fecham. */
  const fecharSubmenus = () => {
    setCenasAbertas(null)
    setLigarAberto(null)
    setAparenciaAberta(null)
    setRapidoAberto(null)
    setRastroAberto(null)
  }

  /** Um submenu por vez: abrir um fecha os outros. */
  const abrirCenas = (focar: boolean) => {
    fecharSubmenus()
    if (envio.motivo === null) setCenasAbertas({ focar })
  }
  const abrirLigar = (aberto: { focar: boolean } | null) => {
    if (aberto !== null) fecharSubmenus()
    setLigarAberto(aberto)
  }
  const abrirAparencia = (aberta: AparenciaAberta | null) => {
    if (aberta !== null) fecharSubmenus()
    setAparenciaAberta(aberta)
  }
  const abrirRapido = (aberto: RapidoAberto | null) => {
    if (aberto !== null) fecharSubmenus()
    setRapidoAberto(aberto)
  }
  const abrirRastro = (aberto: { focar: boolean } | null) => {
    if (aberto !== null) fecharSubmenus()
    setRastroAberto(aberto)
  }

  const fecharCenas = () => {
    setCenasAbertas(null)
    cenaRef.current?.focus()
  }

  const items = [
    soltar === undefined
      ? {
          label: congelado ? 'Descongelar' : 'Congelar',
          onSelect: () => {
            onCongelar(!congelado)
            onClose()
          },
        }
      : {
          // Presa pelo guarda: o floco é dele, e só o "Soltar" a solta (descongelar à mão voltaria no próximo tique).
          label: soltar.rotulo,
          onSelect: () => {
            soltar.onSoltar()
            onClose()
          },
        },
    ...(onMensagem === undefined
      ? []
      : jogadores.map((jogador) => ({
          label: jogadores.length === 1 ? 'Enviar mensagem…' : `Mensagem para ${jogador.name}…`,
          onSelect: () => setEscrevendoPara(jogador),
        }))),
  ]

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Nenhuma tecla do menu vale como atalho do editor (Esc largaria a seleção, setas moveriam o token).
    event.stopPropagation()
    if (escrevendoPara !== null) return
    const list = [...itemRefs.current.slice(0, items.length), vidaRef.current, condicoesRef.current, abrirFichaRef.current, pertoRef.current, rastroRef.current, cenaRef.current, ligarRef.current, formaRef.current, auraRef.current, molduraRef.current].filter((el): el is HTMLButtonElement => el !== null)
    const current = list.findIndex((el) => el === document.activeElement)
    const focusAt = (index: number) => {
      event.preventDefault()
      list[(index + list.length) % list.length]?.focus()
    }
    switch (event.key) {
      case 'Escape': {
        event.preventDefault()
        const before = focusBefore.current
        onClose()
        if (before instanceof HTMLElement && before.isConnected) before.focus()
        return
      }
      case 'Tab':
        onClose()
        return
      case 'ArrowRight':
        if (document.activeElement === cenaRef.current) {
          event.preventDefault()
          abrirCenas(true)
        } else if (document.activeElement === rastroRef.current) {
          event.preventDefault()
          abrirRastro({ focar: true })
        } else if (document.activeElement === ligarRef.current) {
          event.preventDefault()
          abrirLigar({ focar: true })
        }
        return
      case 'ArrowDown':
        focusAt(current + 1)
        return
      case 'ArrowUp':
        focusAt(current < 0 ? list.length - 1 : current - 1)
        return
      case 'Home':
        focusAt(0)
        return
      case 'End':
        focusAt(list.length - 1)
        return
    }
  }

  return (
    <div
      ref={menuRef}
      className={classes('lb-panel lb-portamenu gr-anima', escrevendoPara !== null && 'lb-tokenmenu--escrevendo', saindo && 'gr-sai')}
      inert={saindo}
      role={escrevendoPara === null ? 'menu' : 'dialog'}
      aria-label={`Token: ${tokenName}`}
      style={{ left: x, top: y }}
      onKeyDown={onKeyDown}
      // O menu do navegador não abre por cima deste.
      onContextMenu={(event) => event.preventDefault()}
    >
      <p className="lb-tokenmenu__titulo">{tokenName}</p>
      {escrevendoPara === null ? (
        items.map((item, index) => (
          <button
            key={index}
            ref={(node) => {
              itemRefs.current[index] = node
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="lb-portamenu__item"
            // O destaque segue o ponteiro, como segue as setas.
            onPointerEnter={(event) => {
              event.currentTarget.focus()
              fecharSubmenus()
            }}
            onClick={item.onSelect}
          >
            {item.label}
          </button>
        ))
      ) : (
        <NoteForm label={`Mensagem só para ${escrevendoPara.name}`} onSend={(text) => enviar(escrevendoPara, text)} onCancel={onClose} />
      )}
      {escrevendoPara === null && (
        <>
          <ItensRapidosDaFicha tokenIds={[tokenId]} aberto={rapidoAberto} onAbrir={abrirRapido} vidaRef={vidaRef} abrirRef={abrirFichaRef} pertoRef={pertoRef} condicoesRef={condicoesRef} onPassar={fecharSubmenus} onClose={onClose} />
          <ItemDoRastro tokenIds={[tokenId]} aberto={rastroAberto} onAbrir={abrirRastro} itemRef={rastroRef} onClose={onClose} />
          <button
            ref={(node) => {
              cenaRef.current = node
              itemRefs.current[items.length] = node
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="lb-portamenu__item lb-menusel__pai"
            aria-haspopup="menu"
            aria-expanded={cenasAbertas !== null}
            aria-disabled={envio.motivo !== null}
            title={envio.motivo ?? undefined}
            onPointerEnter={(event) => {
              event.currentTarget.focus()
              abrirCenas(false)
            }}
            onClick={() => (cenasAbertas !== null ? fecharCenas() : abrirCenas(true))}
          >
            <span>Enviar para cena</span>
            <span className="lb-menusel__seta" aria-hidden="true">
              ›
            </span>
          </button>
          {envio.motivo !== null && <p className="lb-menusel__motivo">{envio.motivo}</p>}
          {cenasAbertas !== null && (
            <SubmenuDeCenas
              cenas={envio.cenas}
              ancora={cenaRef.current}
              focar={cenasAbertas.focar}
              onEscolher={(sceneId) => {
                enviarParaCena([tokenId], sceneId)
                onClose()
              }}
              onFechar={fecharCenas}
              onSair={onClose}
            />
          )}
          <ItemLigarFicha tokenIds={[tokenId]} aberto={ligarAberto} onAbrir={abrirLigar} itemRef={ligarRef} onClose={onClose} />
          <ItensDaAparenciaDaFicha tokenId={tokenId} aberta={aparenciaAberta} onAbrir={abrirAparencia} formaRef={formaRef} auraRef={auraRef} molduraRef={molduraRef} onClose={onClose} />
        </>
      )}
    </div>
  )
}
