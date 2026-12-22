/**
 * A CAMPANHA NOVA no `adventure.json` (22/12/2026): calendário e hora do relógio, baralhos e mesas de cartas, barra de atalhos,
 * névoa do grupo e acabamento dos arranjos. Tudo volta igual; o torto sai sozinho; a aventura sem nada disso grava como antes.
 */
import { describe, expect, it } from 'vitest'
import { ACABAMENTO_PADRAO, AJUSTES_PADRAO } from '../regras/interior/meusArranjos'
import { parseAdventure, serializeAdventure, type Adventure } from './adventure'
import { levarAgendaA } from './agendaDaCampanha'
import { REGRAS_DE_FABRICA } from './cartas/tipos'

const ANTIGA: Adventure = { version: 1, id: 'adv_reino', name: 'Reino', startSceneId: 's_vila', scenes: [{ id: 's_vila', name: 'Vila', file: 'scenes/s_vila/map.json' }] }
const EXPLORADO = { cell: 8, cols: 2, rows: 2, bits: 'AQ==', rings: 'AA==' }

const NOVA: Adventure = {
  ...ANTIGA,
  arranjos: [{ id: 'a1', nome: 'Taverna', modeloId: 'taverna', variante: 'base', vez: 4, epoca: 'medieval', padrao: 'pobre', ajustes: { ...AJUSTES_PADRAO, acabamento: { emCima: true, emCimaQuantos: 5, encher: false, encherPorCento: 120 } } }],
  mesa: {
    explorado: {
      version: 1,
      seats: [],
      grupo: {
        cenas: [{ mapId: 'm1', piso: -1, width: 640, height: 640, grid: 64, explored: EXPLORADO, mexidaEm: 1_700_000_000_000, secretas: [{ id: 'cripta', points: [{ x: 0, y: 0 }] }] }],
        saidas: [{ name: 'Ana', em: 1_700_000_100_000 }],
      },
    },
    cartas: [{
      id: 'mesa_1', baralhoId: 'bar_presagios', nome: 'Presságios', aberta: true,
      monte: [{ n: 'n1', carta: 'dama' }], maos: [{ dono: 'p_ana', nome: 'Ana', cartas: [{ n: 'n2', carta: 'dama' }] }], maoDoMestre: [{ n: 'n3', carta: 'corvo' }],
      mesa: [{ n: 'n4', carta: 'corvo', aberta: false, de: 'p_ana' }], descarte: [{ n: 'n5', carta: 'dama' }], regras: { ...REGRAS_DE_FABRICA, jogadorPassa: false, maximoNaMao: 7 },
    }],
  },
  nevoaDoGrupo: { quemFaltouRecebe: true },
  baralhos: [{ id: 'bar_presagios', nome: 'Presságios', verso: '#7a2e2e', cartas: [{ id: 'dama', nome: 'Dama', figura: { tipo: 'naipe', naipe: 'copas', valor: 'Q' }, copias: 2 }, { id: 'corvo', nome: 'O Corvo', figura: { tipo: 'texto', texto: 'Alguém mente.' } }] }],
  barra: [{ pagina: 0, casa: 3, nome: 'Ataque', acao: { tipo: 'rolagem', formula: '2d6+3', escondida: true } }, { pagina: 4, casa: 9, nome: 'Vila', acao: { tipo: 'cena', cenaId: 's_vila' } }],
  agenda: {
    agora: { dia: 40, apito: 'brasa', minuto: 1110 },
    eventos: [{ id: 'ev_1', titulo: 'Maré', quando: { dia: 41, apito: 'aurora', minuto: 330 } }],
    calendario: {
      meses: [{ nome: 'Bruma', dias: 30 }, { nome: 'Sal', dias: 45 }, { nome: 'Âmbar', dias: 20 }], semana: ['Um', 'Dois', 'Três'],
      luas: [{ id: 'l1', nome: 'Pálida', ciclo: 28, deslocamento: 3, cor: '#e8e4d8' }],
      estacoes: [{ nome: 'Cheias', mes: 2, dia: 15, cor: '#8fae6b', nascer: 420, por: 1020 }],
      inicio: { ano: 812, mes: 1, dia: 10, semana: 2 }, sufixoDoAno: ' da Queda', mudaALuz: true, forcaDaLua: 0.3, dataParaTodos: true,
    },
  },
}

describe('a campanha nova no adventure.json', () => {
  it('tudo volta igual, e avançar a hora mantém o calendário', () => {
    const lida = parseAdventure(serializeAdventure(NOVA))
    expect(lida).toEqual(NOVA)
    expect(serializeAdventure(lida)).toBe(serializeAdventure(NOVA))
    if (lida.agenda === undefined) throw new Error('a agenda voltou')
    const { agenda, disparados } = levarAgendaA(lida.agenda, { dia: 41, apito: 'aurora', minuto: 360 })
    expect(agenda.calendario).toEqual(NOVA.agenda?.calendario)
    expect([agenda.agora.minuto, disparados.map((e) => e.id)]).toEqual([360, ['ev_1']])
  })

  it('a aventura sem nada disso grava o mesmo texto de antes; o arranjo antigo ganha o acabamento padrão', () => {
    const texto = serializeAdventure(ANTIGA)
    expect(serializeAdventure(parseAdventure(texto))).toBe(texto)
    const { acabamento: _novo, ...antigos } = AJUSTES_PADRAO
    const comArranjo = parseAdventure(JSON.stringify({ ...ANTIGA, arranjos: [{ id: 'a1', nome: 'Taverna', modeloId: 'taverna', variante: 'base', vez: 1, epoca: 'medieval', padrao: 'medio', ajustes: antigos }] }))
    expect(comArranjo.arranjos?.[0]?.ajustes.acabamento).toEqual(ACABAMENTO_PADRAO)
  })

  it('o torto sai sozinho: carta repetida, casa da barra fora da página, cena do grupo sem tamanho, minuto e mês impossíveis', () => {
    const bruta = JSON.parse(serializeAdventure(NOVA))
    bruta.mesa.cartas[0].descarte = [{ n: 'n1', carta: 'dama' }]
    bruta.mesa.cartas[0].mesa[0].aberta = 'sim'
    bruta.mesa.explorado.grupo.cenas.push({ ...bruta.mesa.explorado.grupo.cenas[0], width: 0 })
    bruta.barra.push({ pagina: 5, casa: 0, nome: 'x', acao: { tipo: 'cena', cenaId: 's' } }, { pagina: 0, casa: 1, nome: 'y', acao: { tipo: 'explodir' } })
    bruta.baralhos[0].cartas.push({ id: 'dama', nome: 'Repetida', figura: { tipo: 'curinga' } }, { id: 'foto', nome: 'Foto', figura: { tipo: 'imagem', imagem: 'https://exemplo.com/a.png' } })
    bruta.nevoaDoGrupo = 'sim'
    bruta.agenda.agora.minuto = 1440
    bruta.agenda.calendario.inicio.dia = 99
    const lida = parseAdventure(JSON.stringify(bruta))
    const mesa = lida.mesa?.cartas?.[0]
    expect([mesa?.descarte, mesa?.mesa[0]?.aberta], 'carta em dois lugares fica no primeiro; na dúvida, fechada').toEqual([[], false])
    expect(lida.mesa?.explorado?.grupo?.cenas).toHaveLength(1)
    expect(lida.barra).toEqual(NOVA.barra)
    expect(lida.baralhos).toEqual(NOVA.baralhos)
    expect(lida.nevoaDoGrupo).toBeUndefined()
    expect(lida.agenda?.agora).toEqual({ dia: 40, apito: 'brasa' })
    expect(lida.agenda?.calendario?.inicio.dia, 'cai no último dia do mês').toBe(45)
  })
})
