import { useEffect, useRef, useState } from 'react'

/** A conta de 300 casas leva mais que um quadro: o arrasto pede uma a cada pausa da mão, e não a cada pixel. */
const ENSAIO_MS = 70
/** Setas seguidas do teclado contam como um arrasto até esta pausa. */
const PAUSA_DO_TECLADO_MS = 800

interface ReguaDaEscolha {
  readonly id: string
  readonly rotulo: string
  readonly valor: number
  readonly aoMudar: (valor: number, juntar: string) => void
  /** Conta as vezes em que o pedido não entrou: a cada uma, a régua volta ao `valor`. */
  readonly recusas?: number
}

/** A que vai de um jeito a outro (0 a 1) diz os dois nas pontas; a que mede diz o número em cima. `comTitulo`: as pontas não bastam. */
type PontasOuMedida =
  | { readonly menos: string; readonly mais: string; readonly comTitulo?: true }
  | { readonly limites: readonly [minimo: number, maximo: number]; readonly passo: number; readonly dizer: (valor: number) => string }

let arrastos = 0

export function Regua({ id, rotulo, valor, aoMudar, recusas = 0, ...escala }: ReguaDaEscolha & PontasOuMedida) {
  /** O valor da mão, enquanto o bairro refeito não chega. */
  const [daMao, setDaMao] = useState<number | null>(null)
  const segurando = useRef(false)
  const ultima = useRef(0)
  const espera = useRef<{ readonly relogio: ReturnType<typeof setTimeout>; readonly mandar: () => void } | null>(null)
  /** O último pedido não entrou, e a mão ainda segura a régua. */
  const recusado = useRef(false)
  useEffect(() => {
    if (segurando.current) recusado.current = recusas > 0
    else setDaMao(null)
  }, [valor, recusas])
  useEffect(() => () => {
    if (espera.current !== null) clearTimeout(espera.current.relogio)
  }, [])

  function mudar(novo: number): void {
    const agora = performance.now()
    if (!segurando.current && agora - ultima.current > PAUSA_DO_TECLADO_MS) arrastos += 1
    ultima.current = agora
    setDaMao(novo)
    recusado.current = false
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
    if (espera.current === null) {
      if (recusado.current) setDaMao(null)
      return
    }
    clearTimeout(espera.current.relogio)
    espera.current.mandar()
  }

  const mostra = daMao ?? valor
  const mede = 'dizer' in escala
  const [minimo, maximo] = mede ? escala.limites : [0, 1]
  return (
    <div className="lb-field">
      {(mede || escala.comTitulo === true) && (
        <label className="lb-label lb-cidade-titulo" htmlFor={id}>
          {rotulo}
          {mede && <output>{escala.dizer(mostra)}</output>}
        </label>
      )}
      <input
        id={id}
        className="lb-range"
        type="range"
        aria-label={rotulo}
        min={minimo}
        max={maximo}
        step={mede ? escala.passo : 0.05}
        value={mostra}
        aria-valuetext={mede ? escala.dizer(mostra) : `${Math.round(mostra * 100)}% ${escala.mais.toLowerCase()}`}
        onPointerDown={() => {
          segurando.current = true
          arrastos += 1
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onChange={(evento) => mudar(evento.target.valueAsNumber)}
      />
      {!mede && (
        <div className="lb-cidade-pontas" aria-hidden="true">
          <span>{escala.menos}</span>
          <span>{escala.mais}</span>
        </div>
      )}
    </div>
  )
}
