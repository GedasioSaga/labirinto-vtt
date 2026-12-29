import { useTrensStore } from '../../stores/trensStore'

/** "Som do trem na TV" (29/12/2026), no cartão Tela da mesa: a TV toca só o trem que ela mostra. Desligado de fábrica. */
export function SomDoTremNaTv() {
  const ligado = useTrensStore((s) => s.somNaTv)
  const mudar = useTrensStore((s) => s.mudarSomNaTv)
  return (
    <label className="lb-switch">
      <span>Som do trem na TV</span>
      <span className="lb-switch__track">
        <input className="lb-switch__input" type="checkbox" checked={ligado} onChange={(event) => mudar(event.target.checked)} />
      </span>
    </label>
  )
}
