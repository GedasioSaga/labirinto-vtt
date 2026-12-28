import { useEffect, useState, type CSSProperties } from 'react'
import { iniciais } from '../../components/FichaPecas'
import type { RecursoNoEspelho } from '../tipos'

/**
 * AS PEÇAS PEQUENAS DA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): o relógio de quem espera, o retrato, as barras
 * de recurso e a setinha do "abre um menu". Só desenham; a ordem, a vez e as trocas as usam.
 */

/** "0:08", "3:12": o tempo desde `desde`. */
export function relogio(desde: number, agora: number): string {
  const segundos = Math.max(0, Math.floor((agora - desde) / 1000))
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

/** O relógio da tela, de segundo em segundo, só enquanto alguém espera. */
export function useAgora(ligado: boolean): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ligado) return
    setAgora(Date.now())
    const id = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ligado])
  return agora
}

export function Relogio({ desde, agora, rotulo }: { desde: number; agora: number; rotulo: string }) {
  return (
    <span className="mb-relogio" role="timer" aria-label={`${rotulo}: ${relogio(desde, agora)}`}>
      {relogio(desde, agora)}
    </span>
  )
}

const parteDe = (recurso: RecursoNoEspelho) => (recurso.maximo <= 0 ? 0 : Math.max(0, Math.min(1, recurso.atual / recurso.maximo)))

export function Avatar({ nome, cor, grande = false }: { nome: string; cor: string | null; grande?: boolean }) {
  const estilo = cor === null ? undefined : ({ '--mb-lado': cor } as CSSProperties)
  return (
    <span className={grande ? 'mb-av mb-av--g' : 'mb-av'} style={estilo} aria-hidden="true">
      {iniciais(nome)}
    </span>
  )
}

/** A barra grande do cartão da vez: rótulo, trilho e "300/300". */
export function Barra({ recurso }: { recurso: RecursoNoEspelho }) {
  return (
    <div className="mb-barra" data-tom={recurso.tom}>
      <span className="mb-barra__rot">{recurso.rotulo}</span>
      <span className="mb-barra__trilho" aria-hidden="true">
        <span className="mb-barra__cheio" style={{ transform: `scaleX(${parteDe(recurso)})` }} />
      </span>
      <span className="mb-barra__num">
        {recurso.atual}
        <small>/{recurso.maximo}</small>
      </span>
    </div>
  )
}

/** Quantas barrinhas cabem na linha da ordem: HP, SP e Escudo; PV e Ki. */
const BARRAS_NA_LINHA = 3

/** As barrinhas da linha da ordem. */
export function Mini({ recursos }: { recursos: readonly RecursoNoEspelho[] }) {
  const barras = recursos.slice(0, BARRAS_NA_LINHA)
  if (barras.length === 0) return <span className="mb-mini" />
  return (
    <span className="mb-mini">
      {barras.map((recurso) => (
        <span key={recurso.rotulo} className="mb-mini__par" data-tom={recurso.tom} aria-hidden="true">
          <i>
            <span style={{ transform: `scaleX(${parteDe(recurso)})` }} />
          </i>
          <em>{recurso.atual}</em>
        </span>
      ))}
      <span className="mb-sr">{barras.map((recurso) => `${recurso.rotulo} ${recurso.atual} de ${recurso.maximo}`).join(', ')}</span>
    </span>
  )
}

/** A setinha do "abre um menu" (a mesma do Mais). */
export function Seta() {
  return (
    <svg className="mb-seta" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M2 3.5l3 3 3-3" />
    </svg>
  )
}
