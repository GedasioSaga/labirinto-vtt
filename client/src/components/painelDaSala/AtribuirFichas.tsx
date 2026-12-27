import { useEffect, useId, useRef, useState } from 'react'
import { useUltimo, type AberturaDaEscolha } from '../EscolherFichaDeTeste'
import { AvisoDeCliqueNoMapa, EscolherTokenParaAtribuir, gruposDeAtribuir, nomesDeAtribuir } from '../AtribuirToken'
import { usePaginaAVista } from '../livro/paginaAVista'
import { abrirDestaqueNoMapa, esperarTokenNoMapa, type DestaqueNoMapa } from '../../stores/destaqueNoMapa'
import { ChevronDownIcon, CursorIcon } from '../icons'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { NO_TOKENS_HINT } from './textos'
import { quickAssignTokens, tokenDotColor, quickAssignLabel } from './fichas'
import type { AssignControlsProps } from '../RoomPanel'

/** A linha ativa só acende no mapa depois deste tempo parada: varrer a lista com o ponteiro não troca a seleção do mapa a cada linha. */
const ATRASO_DO_DESTAQUE_MS = 70

/** O "clicar no token no mapa" pegou um token agrupado (Ctrl+G): o editor seleciona o grupo inteiro, e não dá para saber qual foi clicado. */
const AVISO_DE_TOKEN_NO_GRUPO = 'Esse token está num grupo. Desagrupe ou escolha pela lista.'

/** O balão "Luz da cena" aberto (`LuzDaCenaRapida.tsx`); o que está saindo leva `.gr-sai` e já não conta. */
const BALAO_POR_CIMA = '.lb-luz-da-cena:not(.gr-sai)'

/**
 * Dar ficha a um jogador: botões de um clique (só fichas livres, de qualquer
 * cena) para quem espera e o campo "Atribuir token", que abre a lista com
 * busca, grupos por cena e o token aceso no mapa (`AtribuirToken.tsx`), ou
 * espera o mestre clicar no token no mapa. Escolher a ficha de OUTRO jogador
 * não atribui na hora: abre a confirmação no próprio card, com o foco em
 * Cancelar — o engano não derruba quem está jogando.
 */
export function AssignControls({ player, tokens, owners, onAssign }: AssignControlsProps) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [escolha, setEscolha] = useState<{ ancora: HTMLElement; abertura: AberturaDaEscolha } | null>(null)
  const [esperaNoMapa, setEsperaNoMapa] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const campoRef = useRef<HTMLButtonElement>(null)
  const destaqueRef = useRef<DestaqueNoMapa | null>(null)
  const acenderRef = useRef<number | null>(null)
  /** Desistir do clique no mapa devolve o foco ao campo, que volta a existir no render seguinte. */
  const focoNoCampoRef = useRef(false)
  const campoId = `lb-room-assign-${player.playerId}`
  const rotuloId = `lb-room-assign-rot-${player.playerId}`
  const confirmTextId = `lb-room-confirm-${player.playerId}`
  const escolhaId = useId()
  const waiting = player.status === 'waiting'
  const quick = waiting ? quickAssignTokens(tokens, owners) : []
  const grupos = gruposDeAtribuir(tokens, player, owners)
  const list = grupos.flatMap((grupo) => grupo.linhas)
  const pending = pendingId === null ? undefined : list.find((linha) => linha.token.id === pendingId)
  // A ficha pode ter mudado de mãos enquanto o mestre lia: sem dono agora, não há o que confirmar.
  const pendingOwner = pending === undefined ? undefined : owners.get(pending.token.id)

  const closeConfirm = () => {
    setPendingId(null)
    campoRef.current?.focus()
  }
  const pick = (tokenId: string) => {
    if (owners.has(tokenId)) setPendingId(tokenId)
    else onAssign(player.playerId, tokenId)
  }

  const fecharLista = () => {
    if (acenderRef.current !== null) window.clearTimeout(acenderRef.current)
    acenderRef.current = null
    destaqueRef.current?.soltar()
    destaqueRef.current = null
    setEscolha(null)
  }
  const acender = (tokenId: string | null) => {
    if (acenderRef.current !== null) window.clearTimeout(acenderRef.current)
    acenderRef.current = window.setTimeout(() => {
      acenderRef.current = null
      destaqueRef.current?.destacar(tokenId)
    }, ATRASO_DO_DESTAQUE_MS)
  }
  // O card saiu da tela com a lista aberta (o jogador saiu, a página trocou): o mapa volta ao que era.
  useEffect(
    () => () => {
      if (acenderRef.current !== null) window.clearTimeout(acenderRef.current)
      destaqueRef.current?.soltar()
    },
    [],
  )

  const aoClicarNoMapaRef = useUltimo((tokenId: string) => {
    setEsperaNoMapa(false)
    if (list.some((linha) => linha.token.id === tokenId)) {
      pick(tokenId)
      return
    }
    // Só fica fora da lista o token que o jogador já tem.
    if (player.tokenIds.includes(tokenId)) setAviso(`${nomesDeAtribuir(tokens).get(tokenId) ?? 'Esse token'} já é de ${player.name}.`)
  })
  useEffect(() => {
    if (!esperaNoMapa) {
      if (focoNoCampoRef.current) {
        focoNoCampoRef.current = false
        campoRef.current?.focus()
      }
      return
    }
    const desarmar = esperarTokenNoMapa(
      (tokenId) => aoClicarNoMapaRef.current(tokenId),
      (motivo) => {
        setEsperaNoMapa(false)
        if (motivo === 'grupo') setAviso(AVISO_DE_TOKEN_NO_GRUPO)
      },
    )
    // Esc desiste de qualquer lugar (o foco costuma estar no mapa) e não chega aos atalhos do editor.
    const aoTeclar = (evento: globalThis.KeyboardEvent): void => {
      if (evento.key !== 'Escape') return
      // Um Esc fecha uma coisa só, a de cima: com o balão "Luz da cena" aberto o Esc é dele
      // (ele o segura na captura do documento, depois desta janela), e só o seguinte cancela a espera.
      if (document.querySelector(BALAO_POR_CIMA) !== null) return
      evento.stopPropagation()
      evento.preventDefault()
      setEsperaNoMapa(false)
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => {
      desarmar()
      window.removeEventListener('keydown', aoTeclar, true)
    }
  }, [esperaNoMapa, aoClicarNoMapaRef])

  // O card deixou de poder escolher (a página do Grupo saiu da vista, o livro
  // recolheu, ou não sobrou ficha para dar): a lista fecha, o mapa volta ao que
  // era e a espera do clique desarma. Escondida, ela daria a este jogador o
  // próximo token que o mestre clicasse.
  const aVista = usePaginaAVista()
  const podeEscolher = aVista && list.length > 0
  useEffect(() => {
    if (podeEscolher) return
    fecharLista()
    setEsperaNoMapa(false)
    // `fecharLista` só mexe em refs e no estado da lista: a do render em que o card deixou de poder escolher serve.
  }, [podeEscolher])

  // Sem ficha nenhuma para dar, a lista seria um controle que não faz nada: quem espera lê o porquê.
  if (list.length === 0) {
    if (!waiting) return null
    return (
      <p className="lb-player__note">
        {NO_TOKENS_HINT}{' '}
        <button type="button" className="gr-link" onClick={() => useLivroDoMestreStore.getState().abrirNovoToken()}>
          Adicionar token
        </button>
      </p>
    )
  }

  return (
    <>
      {quick.length > 0 && (
        // Quem aguarda está numa tela parada: dar personagem é UM clique, sem abrir lista.
        <div className="lb-player__quick">
          {quick.map((token) => (
            <button key={token.id} type="button" className="lb-btn lb-btn--primary lb-btn--compact" onClick={() => onAssign(player.playerId, token.id)}>
              <span aria-hidden="true" style={{ color: tokenDotColor(token.id) }}>
                ●{' '}
              </span>
              {quickAssignLabel(token)}
            </button>
          ))}
        </div>
      )}
      {waiting && quick.length === 0 && <span className="lb-player__note">Nenhuma ficha livre — escolha na lista abaixo.</span>}
      {esperaNoMapa ? (
        <div className="lb-atribuir__espera" role="status">
          <span className="lb-atribuir__espera-texto">
            <CursorIcon size={14} />
            Clique no token no mapa.
          </span>
          <button
            type="button"
            className="lb-btn lb-btn--ghost lb-btn--compact"
            autoFocus
            onClick={() => {
              focoNoCampoRef.current = true
              setEsperaNoMapa(false)
            }}
          >
            Cancelar
          </button>
        </div>
      ) : (
        <div className="lb-player__pick">
          <label className="lb-label" id={rotuloId} htmlFor={campoId}>
            Atribuir token
          </label>
          <button
            ref={campoRef}
            id={campoId}
            type="button"
            className="lb-input lb-atribuir__campo"
            aria-labelledby={rotuloId}
            aria-haspopup="dialog"
            aria-expanded={escolha !== null}
            aria-controls={escolha !== null ? escolhaId : undefined}
            onClick={(evento) => {
              if (escolha !== null) {
                fecharLista()
                return
              }
              setAviso(null)
              destaqueRef.current = abrirDestaqueNoMapa()
              // `detail` 0 é Enter ou Espaço: pelo teclado a lista aparece parada.
              setEscolha({ ancora: evento.currentTarget, abertura: evento.detail === 0 ? 'teclado' : 'ponteiro' })
            }}
          >
            <span className="lb-atribuir__campo-texto">Escolher…</span>
            <span className="lb-atribuir__campo-seta" aria-hidden="true">
              <ChevronDownIcon size={14} />
            </span>
          </button>
        </div>
      )}
      {aviso !== null && (
        <p className="lb-player__note" role="status">
          {aviso}
        </p>
      )}
      {/* Fora do card, sobre o mapa: o mestre vê de quem é o próximo token clicado mesmo com o card longe. */}
      {esperaNoMapa && <AvisoDeCliqueNoMapa jogador={player.name} />}
      {escolha !== null && !esperaNoMapa && (
        <EscolherTokenParaAtribuir
          id={escolhaId}
          grupos={grupos}
          jogador={player.name}
          ancora={escolha.ancora}
          abertura={escolha.abertura}
          onEscolher={pick}
          onFechar={fecharLista}
          onAtiva={acender}
          onClicarNoMapa={() => {
            fecharLista()
            setEsperaNoMapa(true)
          }}
        />
      )}
      {pending !== undefined && pendingOwner !== undefined && (
        <div
          role="alertdialog"
          aria-modal="false"
          aria-labelledby={confirmTextId}
          className="lb-room__confirm"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            // Esc é desta confirmação: não chega aos atalhos do editor.
            event.stopPropagation()
            closeConfirm()
          }}
        >
          <p id={confirmTextId}>
            {pending.nome} é de {pendingOwner}. Dar a {player.name} tira a ficha de {pendingOwner}.
          </p>
          <button
            type="button"
            className="lb-btn lb-btn--danger"
            onClick={() => {
              onAssign(player.playerId, pending.token.id)
              closeConfirm()
            }}
          >
            Dar a {player.name}
          </button>
          {/* Foco começa no botão seguro (convenção de confirmação destrutiva). */}
          <button type="button" className="lb-btn lb-btn--ghost" autoFocus onClick={closeConfirm}>
            Cancelar
          </button>
        </div>
      )}
    </>
  )
}
