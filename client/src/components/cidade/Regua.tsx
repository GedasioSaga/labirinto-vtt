import { useEffect, useRef, useState } from 'react'

/** A conta de 300 casas leva mais que um quadro: o arrasto pede uma a cada pausa da mão, e não a cada pixel. */
const ENSAIO_MS = 70
/** Setas seguidas do teclado contam como um arrasto até esta pausa. */
const PAUSA_DO_TECLADO_MS = 800

interface ReguaDaEscolha {
  readonly id: string
  readonly rotulo: string
  readonly menos: string
  readonly mais: string
  readonly valor: number
  readonly aoMudar: (valor: number, juntar: string) => void
}

let arrastos = 0

export function Regua({ id, rotulo, menos, mais, valor, aoMudar }: ReguaDaEscolha) {
  /** O valor da mão, enquanto o bairro refeito não chega. */
  const [daMao, setDaMao] = useState<number | null>(null)
  const segurando = useRef(false)
  const ultima = useRef(0)
  const espera = useRef<{ readonly relogio: ReturnType<typeof setTimeout>; readonly mandar: () => void } | null>(null)
  useEffect(() => {
    if (!segurando.current) setDaMao(null)
  }, [valor])
  useEffect(() => () => {
    if (espera.current !== null) clearTimeout(espera.current.relogio)
  }, [])

  function mudar(novo: number): void {
    const agora = performance.now()
    if (!segurando.current && agora - ultima.current > PAUSA_DO_TECLADO_MS) arrastos += 1
    ultima.current = agora
    setDaMao(novo)
    if (espera.current !== null) clearTimeout(espera.current.relogio)
    const juntar = `${id}-${arrastos}`
    const mandar = (): void => {
      espera.current = null
      aoMudar(novo, juntar)
    }
    espera.current = { relogio: setTimeout(mandar, ENSAIO_MS), mandar }
  }

  /** Soltou: o último valor vale já, sem a espera. */
  function soltar(): void {
    segurando.current = false
    if (espera.current === null) return
    clearTimeout(espera.current.relogio)
    espera.current.mandar()
  }

  const mostra = daMao ?? valor
  return (
    <div className="lb-field">
      <input
        id={id}
        className="lb-range"
        type="range"
        aria-label={rotulo}
        min={0}
        max={1}
        step={0.05}
        value={mostra}
        aria-valuetext={`${Math.round(mostra * 100)}% ${mais.toLowerCase()}`}
        onPointerDown={() => {
          segurando.current = true
          arrastos += 1
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onChange={(evento) => mudar(evento.target.valueAsNumber)}
      />
      <div className="lb-cidade-pontas" aria-hidden="true">
        <span>{menos}</span>
        <span>{mais}</span>
      </div>
    </div>
  )
}
