import { useId, useState } from 'react'
import { textoDaHora } from '../../regras/calendario/data'
import { horaSolarDe, pesosDaHora } from '../../regras/calendario/horaSolar'
import { MINUTOS_DO_DIA } from '../../regras/calendario/limitesDaAgenda'

const PASSO_MIN = 10
/** De quantos em quantos minutos a faixa ganha uma cor: 24 paradas, sem degrau à vista. */
const ENTRE_CORES_MIN = 60
/** O céu da faixa, em [r, g, b]. Só da tela do mestre; a tinta da cena é a do Ambiente dela. */
const CEU = { dia: [143, 188, 214], tarde: [232, 156, 92], noite: [27, 34, 66] } as const

function corDoCeu(minuto: number, nascer: number, por: number): string {
  const pesos = pesosDaHora(horaSolarDe({ minuto: minuto % MINUTOS_DO_DIA, nascer, por }))
  const canal = (i: 0 | 1 | 2) => Math.round(pesos.dia * CEU.dia[i] + pesos.tarde * CEU.tarde[i] + pesos.noite * CEU.noite[i])
  return `rgb(${canal(0)} ${canal(1)} ${canal(2)})`
}

function faixaDoCeu(nascer: number, por: number): string {
  const paradas: string[] = []
  for (let minuto = 0; minuto <= MINUTOS_DO_DIA; minuto += ENTRE_CORES_MIN) paradas.push(`${corDoCeu(minuto, nascer, por)} ${((100 * minuto) / MINUTOS_DO_DIA).toFixed(1)}%`)
  return `linear-gradient(90deg, ${paradas.join(', ')})`
}

export interface HoraNoCeuProps {
  minuto: number
  nascer: number
  por: number
  onHora(minuto: number): void
}

/**
 * A HORA NO CÉU: as 24 horas do dia da estação numa faixa, com o sol (ou a lua) na hora da mesa. Arrastar só mostra; a mesa muda
 * ao soltar, para a luz dos jogadores não ir e voltar com o dedo.
 */
export function HoraNoCeu({ minuto, nascer, por, onHora }: HoraNoCeuProps) {
  const rotuloId = useId()
  const [arrastando, setArrastando] = useState<number | null>(null)
  const mostrada = arrastando ?? minuto
  const soltar = () => {
    setArrastando(null)
    if (arrastando !== null && arrastando !== minuto) onHora(arrastando)
  }
  return (
    <div className="lb-ceu">
      <div className="lb-ceu__topo">
        <span id={rotuloId} className="lb-label">
          Hora da mesa
        </span>
        <output className="lb-ceu__hora">{textoDaHora(mostrada)}</output>
      </div>
      <input
        className="lb-ceu__faixa"
        type="range"
        min={0}
        max={MINUTOS_DO_DIA - PASSO_MIN}
        step={PASSO_MIN}
        value={mostrada}
        data-astro={mostrada >= nascer && mostrada < por ? 'sol' : 'lua'}
        style={{ backgroundImage: faixaDoCeu(nascer, por) }}
        aria-labelledby={rotuloId}
        aria-valuetext={textoDaHora(mostrada)}
        onChange={(evento) => setArrastando(Number(evento.target.value))}
        onPointerUp={soltar}
        onKeyUp={soltar}
        onBlur={soltar}
      />
      <div className="lb-ceu__pontas" aria-hidden="true">
        <span style={{ left: `${(100 * nascer) / MINUTOS_DO_DIA}%` }}>{textoDaHora(nascer)}</span>
        <span style={{ left: `${(100 * por) / MINUTOS_DO_DIA}%` }}>{textoDaHora(por)}</span>
      </div>
    </div>
  )
}
