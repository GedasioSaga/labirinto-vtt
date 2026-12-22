/**
 * A DATA NO CALENDÁRIO DO MESTRE (22/12/2026, item 44): o "Dia N" da agenda vira dia, mês, ano, dia da semana e estação, e a
 * volta. Pura: o mestre desenha o mês com ela, e a jogadora só recebe o texto já pronto.
 */
import { DIA_MAXIMO } from './limitesDaAgenda'
import { ANO_DO_CALENDARIO, NASCER_DO_SOL, POR_DO_SOL } from './leitor'
import type { CalendarioDaCampanha, EstacaoDoCalendario } from './tipos'

export interface DataDoCalendario {
  ano: number
  /** Posição do mês, a partir de 0. */
  mes: number
  /** A partir de 1. */
  dia: number
  /** Posição do dia na lista `semana`; `null` = calendário sem semana. */
  semana: number | null
  /** Quantos dias do ano já passaram antes deste. */
  diaDoAno: number
}

type Meses = Pick<CalendarioDaCampanha, 'meses'>

export function diasDoAno({ meses }: Meses): number {
  return meses.reduce((soma, mes) => soma + mes.dias, 0)
}

/** Quantos dias do ano vêm antes deste dia do mês. */
function diaNoAno({ meses }: Meses, mes: number, dia: number): number {
  return meses.slice(0, mes).reduce((soma, anterior) => soma + anterior.dias, 0) + dia - 1
}

function semVolta(valor: number, volta: number): number {
  return ((valor % volta) + volta) % volta
}

/** A data do dia `dia` da agenda (1 = o começo da campanha, `calendario.inicio`). */
export function dataDoDia(calendario: CalendarioDaCampanha, dia: number): DataDoCalendario {
  const { inicio, meses, semana } = calendario
  const noAno = diasDoAno(calendario)
  const corridos = diaNoAno(calendario, inicio.mes, inicio.dia) + dia - 1
  const diaDoAno = semVolta(corridos, noAno)
  let mes = 0
  let resto = diaDoAno
  while (mes < meses.length - 1 && resto >= meses[mes].dias) {
    resto -= meses[mes].dias
    mes += 1
  }
  return {
    ano: inicio.ano + Math.floor(corridos / noAno),
    mes,
    dia: resto + 1,
    semana: semana.length === 0 ? null : semVolta(inicio.semana + dia - 1, semana.length),
    diaDoAno,
  }
}

/** O caminho de volta de `dataDoDia`, sem limite: antes do começo da campanha dá zero ou menos. A grade do mês mostra esses dias também. */
export function diaCorrido(calendario: CalendarioDaCampanha, data: Pick<DataDoCalendario, 'ano' | 'mes' | 'dia'>): number {
  const { inicio } = calendario
  return (data.ano - inicio.ano) * diasDoAno(calendario) + diaNoAno(calendario, data.mes, data.dia) - diaNoAno(calendario, inicio.mes, inicio.dia) + 1
}

/** O dia da agenda desta data; `null` = antes do começo da campanha, ou além do último dia que a agenda aceita. */
export function diaDaData(calendario: CalendarioDaCampanha, data: Pick<DataDoCalendario, 'ano' | 'mes' | 'dia'>): number | null {
  const dia = diaCorrido(calendario, data)
  return dia >= 1 && dia <= DIA_MAXIMO ? dia : null
}

/**
 * O calendário em que o dia `dia` da agenda cai nesta data. É como o mestre acerta "hoje é 14 de Brasamora": o começo da
 * campanha anda para trás até bater. O ano nunca passa do zero: antes dele, o começo fica no primeiro dia do ano zero.
 */
export function comHojeNaData(calendario: CalendarioDaCampanha, dia: number, hoje: { ano: number; mes: number; dia: number; semana: number }): CalendarioDaCampanha {
  const noAno = diasDoAno(calendario)
  const comeco = Math.max(0, hoje.ano * noAno + diaNoAno(calendario, hoje.mes, hoje.dia) - (dia - 1))
  const noPrimeiroAno = dataDoDia({ ...calendario, inicio: { ano: 0, mes: 0, dia: 1, semana: 0 } }, comeco + 1)
  const semana = calendario.semana.length === 0 ? 0 : semVolta(hoje.semana - (dia - 1), calendario.semana.length)
  return { ...calendario, inicio: { ano: Math.min(ANO_DO_CALENDARIO.maximo, noPrimeiroAno.ano), mes: noPrimeiroAno.mes, dia: noPrimeiroAno.dia, semana } }
}

/** A estação de um dia: a última que começou, e no começo do ano a última do ano passado. `null` = sem estações. */
export function estacaoDoDia(calendario: CalendarioDaCampanha, dia: number): EstacaoDoCalendario | null {
  const { diaDoAno } = dataDoDia(calendario, dia)
  const noAno = calendario.estacoes.map((estacao) => ({ estacao, comeca: diaNoAno(calendario, estacao.mes, estacao.dia) })).sort((a, b) => a.comeca - b.comeca)
  const daqui = noAno.filter(({ comeca }) => comeca <= diaDoAno)
  return (daqui[daqui.length - 1] ?? noAno[noAno.length - 1])?.estacao ?? null
}

/** Os minutos em que o sol nasce e se põe neste dia: os da estação, ou 6h e 18h sem estação. */
export function solDoDia(calendario: CalendarioDaCampanha, dia: number): { nascer: number; por: number } {
  const estacao = estacaoDoDia(calendario, dia)
  return { nascer: estacao?.nascer ?? NASCER_DO_SOL.padrao, por: estacao?.por ?? POR_DO_SOL.padrao }
}

/** "14 de Brasamora": sem o ano nem o dia da semana, para onde cabe pouco. */
export function textoCurtoDaData(calendario: CalendarioDaCampanha, dia: number): string {
  const data = dataDoDia(calendario, dia)
  return `${data.dia} de ${calendario.meses[data.mes].nome}`
}

/** "Quinta, 14 de Brasamora de 812 da Queda". */
export function textoDaData(calendario: CalendarioDaCampanha, dia: number): string {
  const data = dataDoDia(calendario, dia)
  const semana = data.semana === null ? '' : `${calendario.semana[data.semana]}, `
  return `${semana}${data.dia} de ${textoDoMes(calendario, data)}`
}

/** "Brasamora de 812 da Queda". */
export function textoDoMes(calendario: CalendarioDaCampanha, { ano, mes }: Pick<DataDoCalendario, 'ano' | 'mes'>): string {
  return `${calendario.meses[mes].nome} de ${ano}${calendario.sufixoDoAno ?? ''}`
}

/** "18h30". */
export function textoDaHora(minuto: number): string {
  return `${Math.floor(minuto / 60)}h${String(minuto % 60).padStart(2, '0')}`
}
