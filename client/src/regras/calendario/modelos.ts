/**
 * OS TRÊS CALENDÁRIOS PRONTOS (22/12/2026, item 44): o ponto de partida do mestre, que troca cada nome, cada mês, cada lua e
 * cada estação depois. Puro. Os nomes do "Fantasia" são inventados aqui.
 */
import { CICLO_DA_LUA, NASCER_DO_SOL, POR_DO_SOL } from './leitor'
import type { CalendarioDaCampanha, EstacaoDoCalendario, LuaDoCalendario, MesDoCalendario } from './tipos'

/** O que um modelo diz. As chaves de ligar e desligar ("muda a luz", "mostrar a data") são da campanha, e trocar de modelo não mexe nelas. */
export type FormaDoCalendario = Pick<CalendarioDaCampanha, 'meses' | 'semana' | 'luas' | 'estacoes' | 'inicio' | 'sufixoDoAno'>

export interface ModeloDeCalendario {
  id: 'comum' | 'fantasia' | 'branco'
  nome: string
  /** O que ele traz, em uma linha. */
  resumo: string
  forma: FormaDoCalendario
}

const mes = (nome: string, dias: number): MesDoCalendario => ({ nome, dias })
const estacao = (nome: string, noMes: number, dia: number, cor: string, nascer: number, por: number): EstacaoDoCalendario => ({ nome, mes: noMes, dia, cor, nascer, por })
const PRATA = '#e8e4d8'

/** As estações do sul (o ano começa no verão), com o sol de cada uma. */
const COMUM: FormaDoCalendario = {
  meses: [
    mes('Janeiro', 31), mes('Fevereiro', 28), mes('Março', 31), mes('Abril', 30), mes('Maio', 31), mes('Junho', 30),
    mes('Julho', 31), mes('Agosto', 31), mes('Setembro', 30), mes('Outubro', 31), mes('Novembro', 30), mes('Dezembro', 31),
  ],
  semana: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'],
  luas: [{ id: 'lua', nome: 'Lua', ciclo: 29, deslocamento: 0, cor: PRATA }],
  estacoes: [
    estacao('Outono', 2, 21, '#c98a4b', 375, 1080),
    estacao('Inverno', 5, 21, '#8fb4d6', 405, 1050),
    estacao('Primavera', 8, 22, '#a9c46c', 345, 1095),
    estacao('Verão', 11, 21, '#e3b94f', 330, 1140),
  ],
  inicio: { ano: 1, mes: 0, dia: 1, semana: 0 },
}

const FANTASIA: FormaDoCalendario = {
  meses: [
    mes('Degelo', 30), mes('Semeadura', 30), mes('Floradas', 30), mes('Chuva Mansa', 30), mes('Sol Alto', 30), mes('Festa do Meio', 5),
    mes('Colheita', 30), mes('Vindima', 30), mes('Folhas Secas', 30), mes('Névoas', 30), mes('Caçada', 30), mes('Longa Noite', 30), mes('Dias das Velas', 5),
  ],
  semana: ['Dia do Sino', 'Dia do Ferro', 'Dia da Feira', 'Dia da Água', 'Dia da Estrada', 'Dia do Lume'],
  luas: [
    { id: 'alva', nome: 'Alva', ciclo: 28, deslocamento: 0, cor: PRATA },
    { id: 'rubra', nome: 'Rubra', ciclo: 45, deslocamento: 0, cor: '#d98a72' },
  ],
  estacoes: [
    estacao('Primavera', 0, 1, '#a9c46c', 345, 1095),
    estacao('Verão', 3, 16, '#e3b94f', 300, 1170),
    estacao('Outono', 7, 1, '#c98a4b', 375, 1065),
    estacao('Inverno', 10, 1, '#8fb4d6', 450, 990),
  ],
  inicio: { ano: 812, mes: 0, dia: 1, semana: 0 },
  sufixoDoAno: ' da Coroa',
}

const EM_BRANCO: FormaDoCalendario = { meses: [mes('Primeiro mês', 30)], semana: [], luas: [], estacoes: [], inicio: { ano: 1, mes: 0, dia: 1, semana: 0 } }

export const MODELOS_DE_CALENDARIO: readonly ModeloDeCalendario[] = [
  { id: 'comum', nome: 'Comum', resumo: '12 meses, 7 dias na semana, 1 lua e 4 estações', forma: COMUM },
  { id: 'fantasia', nome: 'Fantasia', resumo: '13 meses inventados, semana de 6 dias, 2 luas e 4 estações', forma: FANTASIA },
  { id: 'branco', nome: 'Em branco', resumo: 'Um mês de 30 dias, para escrever do zero', forma: EM_BRANCO },
]

/** O calendário com a forma de um modelo: as chaves da campanha ficam como estão. */
export function comModelo(calendario: CalendarioDaCampanha, modelo: ModeloDeCalendario): CalendarioDaCampanha {
  const { sufixoDoAno: _antes, ...resto } = calendario
  return { ...resto, ...structuredClone(modelo.forma) }
}

/** O calendário em que uma campanha nasce: o Comum, já mandando na luz. */
export function calendarioDeFabrica(): CalendarioDaCampanha {
  return { ...structuredClone(COMUM), mudaALuz: true }
}

/** O nome seguinte livre ("Mês 3"): linha nova nunca nasce sem nome, que o leitor jogaria fora. */
function nomeLivre(base: string, usados: readonly string[]): string {
  let n = usados.length + 1
  while (usados.includes(`${base} ${n}`)) n += 1
  return `${base} ${n}`
}

export function novoMes({ meses }: Pick<CalendarioDaCampanha, 'meses'>): MesDoCalendario {
  return mes(nomeLivre('Mês', meses.map(({ nome }) => nome)), meses[meses.length - 1]?.dias ?? 30)
}

export function novoDiaDaSemana({ semana }: Pick<CalendarioDaCampanha, 'semana'>): string {
  return nomeLivre('Dia', semana)
}

export function novaLua({ luas }: Pick<CalendarioDaCampanha, 'luas'>): LuaDoCalendario {
  return { id: `lua_${crypto.randomUUID()}`, nome: nomeLivre('Lua', luas.map(({ nome }) => nome)), ciclo: CICLO_DA_LUA.padrao, deslocamento: 0, cor: PRATA }
}

export function novaEstacao({ estacoes }: Pick<CalendarioDaCampanha, 'estacoes'>): EstacaoDoCalendario {
  return estacao(nomeLivre('Estação', estacoes.map(({ nome }) => nome)), 0, 1, '#a9c46c', NASCER_DO_SOL.padrao, POR_DO_SOL.padrao)
}
