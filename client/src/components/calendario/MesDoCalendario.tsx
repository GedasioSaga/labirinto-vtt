import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { minutoDoMomento, type EventoDaAgenda } from '../../lib/agendaDaCampanha'
import { dataDoDia, diaCorrido, estacaoDoDia, textoDaData, textoDaHora, textoDoMes } from '../../regras/calendario/data'
import { DIA_MAXIMO } from '../../regras/calendario/limitesDaAgenda'
import { marcoDaLua } from '../../regras/calendario/luas'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { ChevronDownIcon } from '../icons'
import { DesenhoDaLua } from './DesenhoDaLua'

/** Calendário sem semana ainda precisa de linhas: de 7 em 7. */
const COLUNAS_SEM_SEMANA = 7
const LETRAS_DA_SEMANA = 3
/** A estação embaixo do dia, mais fraca que o latão de hoje e do dia escolhido (o fim do `#rrggbbaa`). */
const FRACA = '80'

/** "Dia do Sino" = "Sin", "Segunda" = "Seg": a última palavra é a que muda de um dia para o outro. */
function abreviar(dia: string): string {
  const palavras = dia.trim().split(/\s+/)
  return palavras[palavras.length - 1].slice(0, LETRAS_DA_SEMANA)
}

export interface MesDoCalendarioProps {
  calendario: CalendarioDaCampanha
  /** O dia da agenda em que a mesa está. */
  hoje: number
  eventos: readonly EventoDaAgenda[]
  escolhido: number
  onEscolher(dia: number): void
}

/**
 * O MÊS NA AGENDA: a grade com o dia de hoje, os eventos, as luas novas e cheias e a cor da estação embaixo de cada dia. As setas
 * andam pelos dias, PageUp e PageDown pelos meses, como num calendário de computador.
 */
export function MesDoCalendario({ calendario, hoje, eventos, escolhido, onEscolher }: MesDoCalendarioProps) {
  const tituloId = useId()
  const grade = useRef<HTMLDivElement>(null)
  // O teclado andou: o foco vai com o dia escolhido. O clique já deixa o foco no dia.
  const levarOFoco = useRef(false)
  // O mês que o mestre foi espiar; `null` = o do dia escolhido.
  const [espiado, setEspiado] = useState<{ ano: number; mes: number; de: number } | null>(null)
  const dataEscolhida = dataDoDia(calendario, escolhido)
  const { ano, mes: pedido } = espiado !== null && espiado.de === escolhido ? espiado : dataEscolhida
  // O mestre pode ter tirado o mês espiado no editor.
  const mes = Math.min(pedido, calendario.meses.length - 1)
  const primeiro = diaCorrido(calendario, { ano, mes, dia: 1 })
  const dias = Array.from({ length: calendario.meses[mes].dias }, (_vazio, i) => primeiro + i)
  const colunas = calendario.semana.length === 0 ? COLUNAS_SEM_SEMANA : calendario.semana.length
  const vaos = dataDoDia(calendario, primeiro).semana ?? 0
  const doDia = new Map<number, EventoDaAgenda[]>()
  for (const evento of eventos) doDia.set(evento.quando.dia, [...(doDia.get(evento.quando.dia) ?? []), evento])
  const noMes = dias.includes(escolhido)

  useEffect(() => {
    if (!levarOFoco.current) return
    levarOFoco.current = false
    grade.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
  }, [escolhido])

  const espiar = (passo: number) => {
    const total = calendario.meses.length
    const corridos = ano * total + mes + passo
    setEspiado({ ano: Math.floor(corridos / total), mes: corridos % total, de: escolhido })
  }
  const antesDoMes = primeiro <= 1
  const depoisDoMes = primeiro + dias.length > DIA_MAXIMO

  const andar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const passos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -colunas, ArrowDown: colunas, PageUp: -dias.length, PageDown: dias.length }
    const passo = passos[evento.key] ?? (evento.key === 'Home' ? primeiro - escolhido : evento.key === 'End' ? primeiro + dias.length - 1 - escolhido : undefined)
    if (passo === undefined) return
    evento.preventDefault()
    // As setas são desta grade: fora dela mexeriam a seleção do mapa.
    evento.stopPropagation()
    const novo = Math.min(DIA_MAXIMO, Math.max(1, escolhido + passo))
    if (novo === escolhido) return
    levarOFoco.current = true
    onEscolher(novo)
  }

  return (
    <div className="lb-mes">
      <div className="lb-mes__topo">
        <button type="button" className="lb-btn lb-btn--ghost lb-mes__seta" aria-label="Mês anterior" title="Mês anterior" disabled={antesDoMes} onClick={() => espiar(-1)}>
          <ChevronDownIcon />
        </button>
        <span id={tituloId} className="lb-mes__nome" aria-live="polite">
          {textoDoMes(calendario, { ano, mes })}
        </span>
        <button type="button" className="lb-btn lb-btn--ghost lb-mes__seta lb-mes__seta--depois" aria-label="Próximo mês" title="Próximo mês" disabled={depoisDoMes} onClick={() => espiar(1)}>
          <ChevronDownIcon />
        </button>
      </div>
      <div ref={grade} className="lb-mes__grade" role="group" aria-labelledby={tituloId} data-apertado={colunas > COLUNAS_SEM_SEMANA + 1 ? '' : undefined} style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }} onKeyDown={andar}>
        {calendario.semana.map((dia, i) => (
          <span key={`${dia}-${i}`} className="lb-mes__semana" title={dia} aria-hidden="true">
            {abreviar(dia)}
          </span>
        ))}
        {dias.map((dia, i) => {
          const doMestre = doDia.get(dia) ?? []
          const luas = calendario.luas.flatMap((lua) => {
            const marco = marcoDaLua(lua, dia)
            return marco === null ? [] : [{ ...lua, fase: marco === 'nova' ? 'Nova' : 'Cheia' }]
          })
          const fala = [textoDaData(calendario, dia), dia === hoje ? 'hoje' : '', ...luas.map(({ nome, fase }) => `${nome} ${fase.toLowerCase()}`), ...doMestre.map(({ titulo, quando }) => `${titulo} às ${textoDaHora(minutoDoMomento(quando))}`)]
          const fora = dia < 1 || dia > DIA_MAXIMO
          const estacao = estacaoDoDia(calendario, dia)
          return (
            <button
              key={dia}
              type="button"
              className="lb-mes__dia"
              style={{ gridColumnStart: i === 0 ? vaos + 1 : undefined, borderBottomColor: estacao === null ? undefined : `${estacao.cor}${FRACA}` }}
              aria-pressed={dia === escolhido}
              aria-current={dia === hoje ? 'date' : undefined}
              aria-label={fala.filter((parte) => parte !== '').join(', ')}
              title={fora ? 'Antes do começo da campanha' : undefined}
              tabIndex={dia === escolhido || (!noMes && i === 0) ? 0 : -1}
              disabled={fora}
              onClick={() => onEscolher(dia)}
            >
              <span>{i + 1}</span>
              <span className="lb-mes__marcas">
                {doMestre.length > 0 && <span className="lb-mes__evento" />}
                {luas.map(({ id, fase, cor }) => (
                  <DesenhoDaLua key={id} className="lb-mes__lua" fase={fase} cor={cor} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
