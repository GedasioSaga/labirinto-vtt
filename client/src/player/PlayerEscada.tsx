import { useEffect, useMemo, useState } from 'react'
import { escadaDaFicha, nomeDoPiso, pisoDe } from '../lib/pisos'
import type { MapData, Token } from '../types/map'
import { estaCongelada } from '../regras/congelado'

/**
 * Quanto o botão espera o host depois do toque. O host recusa em silêncio
 * (`net/hostSession.ts`, `handleTokenPiso`): sem resposta nesse prazo, o botão
 * volta a valer em vez de girar para sempre.
 */
export const PISO_PENDENTE_MAX_MS = 4000

export interface PlayerEscadaProps {
  /** O mapa que o jogador RECEBEU (o recorte): só tem as escadas que ele pode ver. */
  map: MapData
  ownTokens: readonly string[]
  /** Cena pausada pelo mestre. */
  paused: boolean
  onTrocar: (tokenId: string, stairId: string) => void
}

/** O que a tela sabe das travas do passo — as mesmas que o host usa na escada (e no veículo, `PlayerVeiculo`). */
export type TravasDaTela = Pick<PlayerEscadaProps, 'paused'>

/** O que o botão oferece: qual ficha, por qual escada, de que piso para qual. */
interface Alvo {
  tokenId: string
  stairId: string
  piso: number
  destino: number
}

/**
 * O host recusa a escada em silêncio com as travas do passo
 * (`travaDaFichaDoJogador` em `handleTokenPiso`) e com a cena pausada: o botão
 * não oferece o que vai ser recusado.
 */
export function fichaTravada(token: Token, { paused }: TravasDaTela): boolean {
  if (paused) return true
  // Cadeado do mestre, e a ficha que ele congelou (CONGELAR FICHA).
  return token.locked === true || estaCongelada(token)
}

/** A primeira ficha do jogador, sem trava, encostada numa escada que liga pisos. */
function alvoDoMapa(map: MapData, ownTokens: readonly string[], travas: TravasDaTela): Alvo | null {
  const own = new Set(ownTokens)
  for (const token of map.tokens) {
    if (!own.has(token.id)) continue
    if (fichaTravada(token, travas)) continue
    const escada = escadaDaFicha(map, token)
    if (escada !== null) return { tokenId: token.id, stairId: escada.stairId, piso: pisoDe(token), destino: escada.destino }
  }
  return null
}

/**
 * PISOS NA MESMA CENA — "Subir ao 1º piso" / "Descer ao térreo", na coluna das
 * ações do lugar (`.pp-lugar`, com o "Espiar" e o ferrolho da porta), só
 * enquanto a ficha do jogador está encostada numa escada que liga pisos. Tocar manda o pedido e o botão mostra
 * "Subindo…" até o piso novo chegar no snapshot (o botão vira o de voltar) ou
 * até `PISO_PENDENTE_MAX_MS`. Escada que não liga nada não ganha botão.
 */
export function PlayerEscada({ map, ownTokens, paused, onTrocar }: PlayerEscadaProps) {
  const alvo = useMemo(() => alvoDoMapa(map, ownTokens, { paused }), [map, ownTokens, paused])
  /** O pedido que espera o host: de qual ficha e de que piso ela saiu. */
  const [pedido, setPedido] = useState<{ tokenId: string; deOnde: number } | null>(null)
  const alvoTokenId = alvo?.tokenId ?? null
  const alvoPiso = alvo?.piso ?? null

  // A ficha trocou de piso (ou saiu da escada): o pedido acabou, respondido ou não.
  useEffect(() => {
    setPedido(null)
  }, [alvoTokenId, alvoPiso])

  useEffect(() => {
    if (pedido === null) return
    const timer = setTimeout(() => setPedido(null), PISO_PENDENTE_MAX_MS)
    return () => clearTimeout(timer)
  }, [pedido])

  if (alvo === null) return null
  const pendente = pedido !== null && pedido.tokenId === alvo.tokenId && pedido.deOnde === alvo.piso
  const sobe = alvo.destino > alvo.piso
  const verbo = sobe ? 'Subir' : 'Descer'
  // Em tela estreita fica só o verbo (player.css, `.pp-rotulo-resto`): a coluna
  // das ações do lugar divide a largura com o "Chamar o mestre".
  const resto = ` ao ${nomeDoPiso(alvo.destino)}`

  return (
    <div className="pp-escada">
      <button
        type="button"
        className="pp-escada__button"
        aria-disabled={pendente}
        // O nome inteiro também quando a tela estreita mostra só o verbo.
        aria-label={pendente ? undefined : `${verbo}${resto}`}
        onClick={() => {
          if (pendente) return
          setPedido({ tokenId: alvo.tokenId, deOnde: alvo.piso })
          onTrocar(alvo.tokenId, alvo.stairId)
        }}
      >
        {pendente ? (
          sobe ? 'Subindo…' : 'Descendo…'
        ) : (
          <>
            {verbo}
            <span className="pp-rotulo-resto">{resto}</span>
          </>
        )}
      </button>
    </div>
  )
}
