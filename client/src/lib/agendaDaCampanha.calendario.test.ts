import { describe, expect, it } from 'vitest'
import { diaDaData, dataDoDia, estacaoDoDia, textoDaData } from '../regras/calendario/data'
import { maisMinutos } from '../regras/calendario/saltos'
import type { CalendarioDaCampanha } from '../regras/calendario/tipos'
import { adicionarEvento, lerAgenda, levarAgendaA, momentoNoMinuto, proximoApito, semCalendario, type AgendaDaCampanha } from './agendaDaCampanha'

const CALENDARIO: CalendarioDaCampanha = {
  meses: [{ nome: 'Brasamora', dias: 30 }, { nome: 'Longavista', dias: 45 }, { nome: 'Cinzal', dias: 20 }],
  semana: ['Sino', 'Ferro', 'Feira', 'Água', 'Lume'],
  luas: [{ id: 'alva', nome: 'Alva', ciclo: 28, deslocamento: 3, cor: '#e8e4d8' }, { id: 'rubra', nome: 'Rubra', ciclo: 9, deslocamento: 0, cor: '#d98a72' }],
  estacoes: [
    { nome: 'Cheias', mes: 0, dia: 1, cor: '#a9c46c', nascer: 330, por: 1140 },
    { nome: 'Geadas', mes: 2, dia: 15, cor: '#8fb4d6', nascer: 420, por: 1020 },
  ],
  inicio: { ano: 812, mes: 1, dia: 10, semana: 2 },
  sufixoDoAno: ' da Queda',
  mudaALuz: true,
  dataParaTodos: true,
}

describe('a agenda com calendário', () => {
  it('andar 10 min mantém o calendário e dispara o evento das 18h30 uma vez só; reabrir devolve igual; apagar não deixa hora escondida', () => {
    expect(textoDaData(CALENDARIO, 40)).toBe('Ferro, 4 de Cinzal de 812 da Queda')
    expect(estacaoDoDia(CALENDARIO, 40)?.nome).toBe('Cheias')
    for (const dia of [1, 40, 51, 52, 400]) expect(diaDaData(CALENDARIO, dataDoDia(CALENDARIO, dia))).toBe(dia)

    const nasce: AgendaDaCampanha = { agora: momentoNoMinuto(40, 1090), eventos: [], calendario: CALENDARIO }
    let agenda = adicionarEvento(nasce, 'O sino da torre', momentoNoMinuto(40, 1110))
    if (agenda === null) throw new Error('o evento não entrou')
    const disparos: string[] = []
    for (let passo = 0; passo < 3; passo += 1) {
      const avanco = levarAgendaA(agenda, maisMinutos(agenda.agora, 10))
      disparos.push(...avanco.disparados.map((evento) => `${evento.titulo} às ${avanco.agenda.agora.minuto}`))
      agenda = avanco.agenda
    }
    expect(disparos).toEqual(['O sino da torre às 1110'])
    expect(agenda.agora).toEqual({ dia: 40, apito: 'brasa', minuto: 1120 })
    expect(agenda.calendario).toEqual(CALENDARIO)
    expect(lerAgenda(JSON.parse(JSON.stringify(agenda)))).toEqual(agenda)

    // Sem calendário a tela só diz "dia 40, Meio" e "dia 40, Brasa": o evento das 19h tem de sair nesse apito, e não no seguinte.
    const comJantar = adicionarEvento({ ...nasce, agora: momentoNoMinuto(40, 930) }, 'O jantar', momentoNoMinuto(40, 1140))
    if (comJantar === null) throw new Error('o evento não entrou')
    const apagada = semCalendario(comJantar)
    expect(JSON.stringify(apagada)).not.toMatch(/minuto|calendario/)
    expect(levarAgendaA(apagada, proximoApito(apagada.agora)).disparados.map((evento) => evento.titulo)).toEqual(['O jantar'])
    // O calendário estragado no arquivo cai na mesma regra.
    expect(lerAgenda({ ...comJantar, calendario: { meses: [] } })).toEqual(apagada)
  })
})
