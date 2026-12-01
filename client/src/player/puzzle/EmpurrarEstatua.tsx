import { useEffect } from 'react'
import { DESLIZE_DA_ESTATUA_MS } from '../../puzzles/estatuas/deslizeDaEstatua'
import { tocarSomDasEstatuas } from '../../puzzles/estatuas/somDasEstatuas'
import type { DirecaoDaBolinha } from '../../puzzles/tipos'
import type { Prop, Token } from '../../types/map'
import { estatuasAoAlcance, ladoOposto } from './estatuaNoMapa'
import './empurrarEstatua.css'

/**
 * ESTÁTUAS NO MAPA (pedido de 19/11, feito em 01/12): com a ficha dele
 * encostada de lado numa estátua que anda, a barra do pé mostra "Empurrar" (e
 * "Puxar", quando a galeria deixa), com a seta do lado em que a estátua vai.
 * O host confere a colisão; a recusa e a galeria resolvida chegam como aviso.
 */
const SETA: Readonly<Record<DirecaoDaBolinha, string>> = { cima: '↑', direita: '→', baixo: '↓', esquerda: '←' }
const LADO: Readonly<Record<DirecaoDaBolinha, string>> = { cima: 'acima', direita: 'à direita', baixo: 'abaixo', esquerda: 'à esquerda' }
/** Depois do clique da marca, o sino respira um pouco antes do mecanismo da porta (não embolam os dois graves). */
const ESPERA_DO_MECANISMO_MS = 450

interface Props {
  props: readonly Prop[]
  tokens: readonly Token[]
  minhas: readonly string[]
  grid: number
  /** A ficha escolhida na tela, se houver: só ela empurra. */
  fichaEscolhida?: string
  aviso?: { id: number; tipo: 'recusa' | 'castigo' | 'resolvido'; texto: string }
  empurrar: (propId: string, tokenId: string, direcao: DirecaoDaBolinha, puxar: boolean) => void
}

export function EmpurrarEstatua({ props, tokens, minhas, grid, fichaEscolhida, aviso, empurrar }: Props) {
  const aoAlcance = estatuasAoAlcance(props, tokens, minhas, grid, fichaEscolhida)
  // O som da resposta do host (o arrasto e o clique na marca tocam no deslize, `player/estatuasDeslizando.ts`):
  // não saiu do lugar = o baque seco; resolveu = o mecanismo e a porta, depois que a estátua assenta na marca.
  const avisoId = aviso?.id
  const avisoTipo = aviso?.tipo
  useEffect(() => {
    if (avisoId === undefined) return
    if (avisoTipo === 'recusa') tocarSomDasEstatuas('travou')
    if (avisoTipo !== 'resolvido') return
    const espera = window.setTimeout(() => tocarSomDasEstatuas('abriu'), DESLIZE_DA_ESTATUA_MS + ESPERA_DO_MECANISMO_MS)
    return () => window.clearTimeout(espera)
  }, [avisoId, avisoTipo])
  if (aoAlcance.length === 0 && aviso === undefined) return null
  return (
    <div className="pp-estatua" role="group" aria-label="Estátua ao lado">
      {aoAlcance.map((e) => (
        <div key={e.propId} className="pp-estatua__linha" data-estatua={e.propId}>
          <span className="pp-estatua__nome">
            {e.nome} <span className="pp-estatua__lado">{LADO[e.lado]}</span>
          </span>
          <button type="button" className="pp-estatua__botao" onClick={() => empurrar(e.propId, e.tokenId, e.lado, false)} aria-label={`Empurrar ${e.nome.toLowerCase()} ${LADO[e.lado]}`}>
            Empurrar <span aria-hidden="true">{SETA[e.lado]}</span>
          </button>
          {e.puxar && (
            <button type="button" className="pp-estatua__botao pp-estatua__botao--puxar" onClick={() => empurrar(e.propId, e.tokenId, ladoOposto(e.lado), true)} aria-label={`Puxar ${e.nome.toLowerCase()} para você`}>
              Puxar <span aria-hidden="true">{SETA[ladoOposto(e.lado)]}</span>
            </button>
          )}
        </div>
      ))}
      {aviso !== undefined && (
        <p key={aviso.id} className={`pp-estatua__aviso pp-estatua__aviso--${aviso.tipo}`} role="status" aria-live="polite">
          {aviso.texto}
        </p>
      )}
    </div>
  )
}
