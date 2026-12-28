import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import type { CartaNoEspelho, VezNoEspelho } from '../tipos'
import { Avatar, Barra, Mini, Seta } from './pecas'
import { movimentoReduzido } from '../../lib/movimento'

/**
 * A ORDEM NA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): a linha de cada carta (retrato, recursos, etiqueta e o Dar
 * a vez), o cartão de quem tem a vez aberto no lugar dela e o FLIP que faz a ordem deslizar quando a vez anda.
 */

/** A ordem andando (a vez passou, a carta abriu em outro lugar): cada linha desliza de onde estava, sem pular. */
const FLIP_MS = 220
const FLIP_CURVA = 'cubic-bezier(0.77, 0, 0.175, 1)'

/**
 * FLIP das linhas da ordem: mede onde cada `[data-flip]` estava antes da
 * mudança (`assinatura`), põe de volta lá com `transform` e solta até o lugar
 * novo. Só `transform`; com movimento reduzido, a ordem troca na hora.
 */
export function useOrdemQueDesliza(lista: RefObject<HTMLOListElement | null>, assinatura: string): void {
  const antes = useRef<Map<string, { x: number; y: number }> | null>(null)
  useLayoutEffect(() => {
    const ol = lista.current
    if (ol === null) return
    const base = ol.getBoundingClientRect()
    const agora = new Map<string, { x: number; y: number }>()
    const itens = [...ol.querySelectorAll<HTMLElement>(':scope > [data-flip]')]
    for (const item of itens) {
      item.style.transition = ''
      item.style.transform = ''
    }
    for (const item of itens) {
      const caixa = item.getBoundingClientRect()
      agora.set(item.dataset.flip ?? '', { x: caixa.left - base.left, y: caixa.top - base.top })
    }
    const anteriores = antes.current
    antes.current = agora
    if (anteriores === null || movimentoReduzido()) return
    const movidos: HTMLElement[] = []
    for (const item of itens) {
      const de = anteriores.get(item.dataset.flip ?? '')
      const para = agora.get(item.dataset.flip ?? '')
      if (de === undefined || para === undefined) continue
      const dx = de.x - para.x
      const dy = de.y - para.y
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      item.style.transition = 'none'
      item.style.transform = `translate(${dx}px, ${dy}px)`
      movidos.push(item)
    }
    if (movidos.length === 0) return
    const quadro = requestAnimationFrame(() => {
      for (const item of movidos) {
        item.style.transition = `transform ${FLIP_MS}ms ${FLIP_CURVA}`
        item.style.transform = ''
      }
    })
    return () => cancelAnimationFrame(quadro)
  }, [lista, assinatura])
}

function subDaCarta(carta: CartaNoEspelho): string {
  return [carta.npc ? 'NPC' : 'Jogador', carta.lado, carta.iniciativa === null ? null : `iniciativa ${carta.iniciativa}`, carta.caiu ? 'caiu' : carta.agiu ? 'já agiu' : null].filter(Boolean).join(' · ')
}

/** O que abre o menu da carta: o nome dela, na linha da ordem e no cartão da vez. `null` = carta sem menu. */
export interface MenuDaLinha {
  aberto: boolean
  onAbrir: (ancora: HTMLElement) => void
}

export function LinhaDaOrdem({ carta, etiqueta, darVezDesligado, onDarVez, menu }: { carta: CartaNoEspelho; etiqueta: { texto: string; tom: 'neutro' | 'reage' | 'contra' } | null; darVezDesligado: boolean; onDarVez: () => void; menu: MenuDaLinha | null }) {
  const quem = (
    <>
      <span>
        <b>{carta.nome}</b>
        {menu !== null && <Seta />}
        {etiqueta !== null && (
          <span className="mb-tag" data-tom={etiqueta.tom}>
            {etiqueta.texto}
          </span>
        )}
      </span>
      <small>{subDaCarta(carta)}</small>
      {carta.marcas.length > 0 && <small className="mb-linha__marcas">{carta.marcas.join(', ')}</small>}
    </>
  )
  return (
    <li className="mb-linha" data-flip={carta.id} data-agiu={carta.agiu ? 'sim' : undefined} data-caiu={carta.caiu ? 'sim' : undefined}>
      <span className="mb-linha__num" aria-hidden="true">
        {carta.posicao}
      </span>
      <Avatar nome={carta.nome} cor={carta.cor} />
      {menu === null ? (
        <span className="mb-linha__quem">{quem}</span>
      ) : (
        // O nome abre o menu da carta (o mesmo da faixa do mestre): agir de novo, ajustar, selo, tirar da batalha…
        <button type="button" className="mb-linha__quem" aria-haspopup="menu" aria-expanded={menu.aberto} title={`Menu de ${carta.nome}`} onClick={(evento) => menu.onAbrir(evento.currentTarget)}>
          {quem}
          <span className="mb-sr">: menu da carta</span>
        </button>
      )}
      <Mini recursos={carta.recursos} />
      <button type="button" className="mb-bt mb-bt--p mb-linha__dar" disabled={darVezDesligado} onClick={onDarVez} aria-label={`Dar a vez a ${carta.nome}`}>
        Dar a vez
      </button>
    </li>
  )
}

/** A etiqueta da linha da ordem: quem reage, quem contra-ataca, quem vem a seguir. */
export function etiquetaDe(carta: CartaNoEspelho, reagindo: ReadonlySet<string>, contraQuem: string | null): { texto: string; tom: 'neutro' | 'reage' | 'contra' } | null {
  if (contraQuem !== null && carta.nome === contraQuem) return { texto: 'contra-ataca agora', tom: 'contra' }
  if (reagindo.has(carta.nome)) return { texto: 'reagindo', tom: 'reage' }
  if (carta.proxima) return { texto: 'a seguir', tom: 'neutro' }
  return null
}

interface CartaoProps {
  carta: CartaNoEspelho | undefined
  vez: VezNoEspelho
  emEspera: boolean
  menu: MenuDaLinha | null
  children: ReactNode
}

/** A carta de quem tem a vez, aberta no lugar dela na ordem. */
export function CartaoDaVez({ carta, vez, emEspera, menu, children }: CartaoProps) {
  return (
    <li className="mb-cartao" data-flip={carta?.id} aria-current="step" data-espera={emEspera ? 'sim' : undefined}>
      <span className="mb-fita">{emEspera ? 'Vez · em espera' : 'Vez'}</span>
      <div className="mb-cab">
        <Avatar nome={vez.quem} cor={carta?.cor ?? null} grande />
        <div>
          <h2>
            {menu === null ? (
              vez.quem
            ) : (
              <button type="button" className="mb-cab__nome" aria-haspopup="menu" aria-expanded={menu.aberto} title={`Menu de ${vez.quem}`} onClick={(evento) => menu.onAbrir(evento.currentTarget)}>
                {vez.quem}
                <Seta />
                <span className="mb-sr">: menu da carta</span>
              </button>
            )}
          </h2>
          <p>
            {vez.descricao} · {vez.posicao}º da ordem
          </p>
        </div>
        {(vez.recursos.length > 0 || vez.pips.length > 0) && (
          <div className="mb-cab__resto">
            {vez.recursos.slice(0, 4).map((recurso) => (
              <Barra key={recurso.rotulo} recurso={recurso} />
            ))}
            {!emEspera && vez.pips.length > 0 && (
              <div className="mb-pips" aria-label="O que sobrou da vez">
                {vez.pips.map((pip) => (
                  <span key={pip.texto} className="mb-pip" data-gasto={pip.gasto ? 'sim' : undefined}>
                    {pip.texto}
                    {pip.gasto && <span className="mb-sr"> (usada)</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        {carta !== undefined && carta.marcas.length > 0 && <p className="mb-cab__marcas">{carta.marcas.join(', ')}</p>}
      </div>
      <div className="mb-cartao__corpo">{children}</div>
    </li>
  )
}
