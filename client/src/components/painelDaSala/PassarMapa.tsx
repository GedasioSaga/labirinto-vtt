import { useState } from 'react'
import { SHARE_MAP_HINT } from './textos'
import type { ShareMapControlsProps } from '../RoomPanel'

/**
 * PASSAR O MAPA pelo mestre: lista com quem joga NA MESMA cena de quem doa,
 * no card dele (`sceneId` igual; sem aventura, os dois sem cena = o mesmo
 * mapa). Quem está noutra cena não entra: o trecho não apareceria para ele
 * agora. Escolher passa na hora (não tira nada de ninguém, então não pede
 * confirmação) e a lista volta ao "Escolher…"; a linha de status diz se passou.
 */
export function ShareMapControls({ player, players, onShareMap }: ShareMapControlsProps) {
  const [status, setStatus] = useState<string | null>(null)
  const selectId = `lb-room-share-${player.playerId}`
  const others = players.filter(
    (other) => other.playerId !== player.playerId && other.status === 'playing' && other.sceneId === player.sceneId,
  )
  if (player.status !== 'playing' || others.length === 0) return null

  const share = (toPlayerId: string) => {
    const target = others.find((other) => other.playerId === toPlayerId)
    if (target === undefined) return
    setStatus(
      onShareMap(player.playerId, toPlayerId)
        ? `Mapa de ${player.name} passado a ${target.name}.`
        : `Nada passou: ${player.name} ainda não explorou a cena onde está, ou ${target.name} saiu dela.`,
    )
  }

  return (
    <>
      <label className="lb-label" htmlFor={selectId}>
        Passar o mapa de {player.name} a
      </label>
      <select
        id={selectId}
        className="lb-input"
        value=""
        onChange={(event) => {
          if (event.target.value !== '') share(event.target.value)
        }}
      >
        <option value="">Escolher…</option>
        {others.map((other) => (
          <option key={other.playerId} value={other.playerId}>
            {other.name}
          </option>
        ))}
      </select>
      {status !== null && (
        <p className="lb-label" role="status">
          {status}
        </p>
      )}
      <p className="lb-label">{SHARE_MAP_HINT}</p>
    </>
  )
}
