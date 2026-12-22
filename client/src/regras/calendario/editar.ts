/** A EDIÇÃO DO CALENDÁRIO (22/12/2026, item 44): o que mexer num mês faz com as estações e com a data de hoje. Pura. */
import type { CalendarioDaCampanha, MesDoCalendario } from './tipos'

/** A data de hoje enquanto o mestre edita: ela fica parada, e é o começo da campanha que anda (`comHojeNaData`). */
export interface HojeNoCalendario {
  ano: number
  mes: number
  dia: number
  semana: number
}

export interface RascunhoDoCalendario {
  calendario: CalendarioDaCampanha
  hoje: HojeNoCalendario
}

/** O dia dentro do mês que ficou: mês mais curto puxa o dia para o último dele. */
const noMes = (meses: readonly MesDoCalendario[], mes: number, dia: number) => ({ mes, dia: Math.min(dia, meses[mes].dias) })

/** Troca a lista de meses. `para(mes)` diz onde foi parar o mês que estava naquela posição; `null` = saiu, e quem apontava vai ao dia 1 do que ficou no lugar. */
function comMeses({ calendario, hoje }: RascunhoDoCalendario, meses: MesDoCalendario[], para: (mes: number) => number | null): RascunhoDoCalendario {
  const levar = (mes: number, dia: number) => {
    const novo = para(mes)
    return novo === null ? { mes: Math.min(mes, meses.length - 1), dia: 1 } : noMes(meses, novo, dia)
  }
  return {
    calendario: { ...calendario, meses, estacoes: calendario.estacoes.map((estacao) => ({ ...estacao, ...levar(estacao.mes, estacao.dia) })) },
    hoje: { ...hoje, ...levar(hoje.mes, hoje.dia) },
  }
}

export function comMesTrocado(rascunho: RascunhoDoCalendario, qual: number, mes: MesDoCalendario): RascunhoDoCalendario {
  return comMeses(rascunho, rascunho.calendario.meses.map((antes, i) => (i === qual ? mes : antes)), (m) => m)
}

export function comMesNoFim(rascunho: RascunhoDoCalendario, mes: MesDoCalendario): RascunhoDoCalendario {
  return comMeses(rascunho, [...rascunho.calendario.meses, mes], (m) => m)
}

/** O último mês não sai: sem mês não há calendário. */
export function semMes(rascunho: RascunhoDoCalendario, qual: number): RascunhoDoCalendario {
  const meses = rascunho.calendario.meses.filter((_mes, i) => i !== qual)
  if (meses.length === 0) return rascunho
  return comMeses(rascunho, meses, (m) => (m === qual ? null : m > qual ? m - 1 : m))
}

/** O mês sobe um lugar; as estações e o dia de hoje vão com os meses deles. */
export function comMesAntes(rascunho: RascunhoDoCalendario, qual: number): RascunhoDoCalendario {
  if (qual <= 0) return rascunho
  const meses = [...rascunho.calendario.meses]
  ;[meses[qual - 1], meses[qual]] = [meses[qual], meses[qual - 1]]
  return comMeses(rascunho, meses, (m) => (m === qual ? qual - 1 : m === qual - 1 ? qual : m))
}
