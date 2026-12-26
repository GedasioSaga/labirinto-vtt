import { useRef, useState, type KeyboardEvent } from 'react'
import { Icone } from './DesenhosDoConteudo'

/** O clique na lixeira logo depois de ela aparecer é o mesmo gesto do "−": ignora. */
const LIXEIRA_ACABOU_DE_APARECER_MS = 450

interface PassoProps {
  rotulo: string
  valor: number
  min: number
  max: number
  passo?: number
  rotuloMenos: string
  rotuloMais: string
  aoMudar: (valor: number) => void
  /** Com isto, no mínimo o − vira a lixeira e digitar 0 também tira. */
  tirar?: { rotulo: string; aoTirar: () => void }
}

/**
 * O PASSO: − número +, numa pílula só (decisão 2). O número é digitável e vale
 * no Enter ou ao sair; ↑ ↓ mudam de um passo, PageUp/PageDown de dez, Shift
 * multiplica por dez. Vazio volta ao de antes.
 */
export function Passo({ rotulo, valor, min, max, passo = 1, rotuloMenos, rotuloMais, aoMudar, tirar }: PassoProps) {
  const [texto, setTexto] = useState<string | null>(null)
  const lixeiraDesde = useRef(0)
  const limitar = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
  const ehLixeira = tirar !== undefined && valor <= min

  const confirmar = (campo: HTMLInputElement) => {
    const digitado = texto
    setTexto(null)
    if (digitado === null || digitado.trim() === '') return
    const lido = Number(digitado)
    if (!Number.isFinite(lido) || lido === valor) return
    if (tirar !== undefined && lido <= 0) {
      tirar.aoTirar()
      return
    }
    aoMudar(limitar(lido))
    campo.select()
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>) => {
    const passos: Partial<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
    const vezes = passos[evento.key]
    if (vezes !== undefined) {
      evento.preventDefault()
      setTexto(null)
      const novo = limitar(valor + vezes * passo * (evento.shiftKey ? 10 : 1))
      if (novo !== valor) aoMudar(novo)
      const campo = evento.currentTarget
      requestAnimationFrame(() => campo.select())
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      confirmar(evento.currentTarget)
    }
  }

  const menos = () => {
    if (ehLixeira) {
      if (performance.now() - lixeiraDesde.current < LIXEIRA_ACABOU_DE_APARECER_MS) return
      tirar.aoTirar()
      return
    }
    const novo = limitar(valor - passo)
    if (tirar !== undefined && novo <= min) lixeiraDesde.current = performance.now()
    aoMudar(novo)
  }

  const rotuloDoMenos = ehLixeira ? tirar.rotulo : rotuloMenos
  return (
    <span className="lb-conteudo__passo" role="group" aria-label={rotulo}>
      <button
        type="button"
        className={`lb-conteudo__passo-bt${ehLixeira ? ' lb-conteudo__passo-bt--tirar' : ''}`}
        aria-label={rotuloDoMenos}
        title={rotuloDoMenos}
        disabled={!ehLixeira && valor <= min}
        onClick={menos}
      >
        <Icone nome={ehLixeira ? 'lixo' : 'menos'} />
      </button>
      <input
        className="lb-conteudo__passo-num"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={rotulo}
        value={texto ?? String(valor)}
        onFocus={(evento) => evento.currentTarget.select()}
        onChange={(evento) => setTexto(evento.target.value.replace(/\D/g, '').slice(0, 7))}
        onBlur={(evento) => confirmar(evento.currentTarget)}
        onKeyDown={aoTeclar}
      />
      <button type="button" className="lb-conteudo__passo-bt" aria-label={rotuloMais} title={rotuloMais} disabled={valor >= max} onClick={() => aoMudar(limitar(valor + passo))}>
        <Icone nome="mais" />
      </button>
    </span>
  )
}
