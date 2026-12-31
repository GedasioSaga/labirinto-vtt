import { describe, expect, it } from 'vitest'
import { conteudoVazio } from '../../lib/conteudoDoObjeto'
import { novoDesafio } from '../../lib/desafios'
import { criarMovel, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { padraoDoJogo } from '../../minigames/registro'
import { estatuasPadrao } from '../../puzzles/estatuas/estatuas'
import { linhaDoCitado } from '../../components/interior/rotulosDoInterior'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, Pin, Prop, Region, TipoDeEfeito, Token, TipoMobilia } from '../../types/map'
import type { Desafio } from '../../types/mapa/desafios'
import type { LinhaDoDia } from '../../types/mapa/diaDaFicha'
import { mobiliarSala, type PedidoDoInterior } from './aplicar'
import { trocarOsMoveis } from './citados'

// TROCAR SEGURO (PARTE-4, I3, teste 1): uma sala com 6 móveis soltos, 4 citados (o dia de uma ficha, um desafio, uma mesa
// com partida aberta e uma estátua de puzzle). Trocar tira os 2 e deixa os 4 no mesmo x, y e giro, e o aviso lista os 4
// com quem cita.

const GRADE = 64
const SALA: Region = {
  id: 'r-casa',
  tag: 'sala',
  fillColor: '#8a6a44',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa' },
  points: [{ x: 0, y: 0 }, { x: 8 * GRADE, y: 0 }, { x: 8 * GRADE, y: 6 * GRADE }, { x: 0, y: 6 * GRADE }],
}

function movel(id: string, tipo: TipoMobilia, coluna: number, linha: number, rotation?: number): Prop {
  const posto = criarMovel(tipo, { x: (coluna + 0.5) * GRADE, y: (linha + 0.5) * GRADE }, GRADE, id)
  return rotation === undefined ? posto : { ...posto, rotation }
}

const linha = (id: string): LinhaDoDia => ({ faz: 'fica', onde: { t: 'movel', id, x: 0, y: 0 } })

function mapaDaCasa(): MapData {
  const bruna: Token = {
    id: 'tok-bruna',
    characterId: null,
    name: 'Bruna',
    x: 7 * GRADE,
    y: 5 * GRADE,
    size: 1,
    image: null,
    color: '#ffaa00',
    vida: { dia: { dia: linha('cadeira'), tarde: { faz: 'passeia', onde: { t: 'sala', id: 'r-casa' } }, noite: { faz: 'dorme', onde: { t: 'ponto', x: 1, y: 1 } } } },
  }
  const cofre: Desafio = { ...novoDesafio('d-cofre', 'alavanca', { tipo: 'objeto', propId: 'alavanca' }), nome: 'Cofre' }
  const puzzle = padraoDoJogo('puzzle')
  const galeria: Desafio = {
    ...novoDesafio('d-galeria', 'puzzle'),
    nome: 'Galeria',
    minigame: { ...puzzle, puzzle: { ...puzzle.puzzle, futuro: { ...estatuasPadrao(7), noMapa: { estatuas: [{ propId: 'estatua', x: 0, y: 0 }], marcas: [] } } } },
  }
  return {
    ...createEmptyMap('m-casa', 'Casa', 10, 8, GRADE),
    regions: [SALA],
    tokens: [bruna],
    desafios: [cofre, galeria],
    props: [
      movel('cadeira', 'cadeira', 1, 1, 90),
      movel('alavanca', 'barril', 3, 1),
      movel('mesa', 'mesa', 5, 3, 180),
      movel('estatua', 'estatua', 6, 1),
      movel('solto-1', 'caixa', 1, 4),
      movel('solto-2', 'bau', 3, 4, 270),
    ],
  }
}

describe('Trocar seguro: o citado fica', () => {
  it('tira os 2 soltos, deixa os 4 citados no mesmo lugar e diz quem cita cada um', () => {
    const antes = mapaDaCasa()
    const troca = trocarOsMoveis(antes, 'r-casa', { mesasComJogo: [{ propId: 'mesa', jogo: 'Xadrez' }] })

    expect([...troca.tirados].sort()).toEqual(['solto-1', 'solto-2'])
    for (const id of ['cadeira', 'alavanca', 'mesa', 'estatua']) {
      const de = antes.props.find((p) => p.id === id)
      const depois = troca.map.props.find((p) => p.id === id)
      expect(depois, id).toBeDefined()
      expect({ x: depois?.x, y: depois?.y, giro: depois?.rotation }).toEqual({ x: de?.x, y: de?.y, giro: de?.rotation })
    }
    const porId = Object.fromEntries(troca.ficaram.map((f) => [f.propId, f.citacoes]))
    expect(porId).toEqual({
      cadeira: [{ tipo: 'dia', ficha: 'Bruna', periodo: 'dia' }],
      alavanca: [{ tipo: 'desafio', desafio: 'Cofre' }],
      mesa: [{ tipo: 'jogoDeMesa', jogo: 'Xadrez' }],
      estatua: [{ tipo: 'estatua', desafio: 'Galeria', papel: 'estatua' }],
    })
  })
})

// A CONFERÊNCIA DE 24/12: o Trocar apagava sem aviso o objeto secreto (450 de 450), a alavanca com automação, o ralo, o de
// vídeo e o que levava a outro mapa, porque a regra citava o que segurava. Um baú por campo, e um campo que ainda não existe.
describe('Trocar seguro: o que o mestre deu ao objeto o segura', () => {
  it('cada campo que o mestre deu fica na sala e diz qual foi; o móvel como o Mobiliar o pôs sai', () => {
    const dados: Partial<Prop>[] = [
      { secret: true },
      { hidden: true },
      { locked: true },
      { playerLabel: 'Baú do capitão' },
      { conteudo: { ...conteudoVazio(), moedas: 10 } },
      { automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [] } },
      { linkedMapPath: 'porao/map.json' },
      { ralo: { ligado: true, alcance: 3, gas: 'fumaca', paraNaParede: true } },
      { video: { midia: 'cena.webm' } },
      { som: { fonte: 'fogo', volume: 0.5, alcance: 4 } },
      { brilho: { cor: '#ffd080', alcance: 3, forca: 0.6 } },
      { camada: 'decoracao' },
      { mobiliaCor: '#aa3322' },
    ]
    const comCampo = dados.map((dado, n) => ({ campo: Object.keys(dado)[0], bau: { ...movel(`bau-${n}`, 'bau', n % 7, 1 + (n % 4)), ...dado } }))
    const doFuturo = { campo: 'campoQueAindaVaiNascer', bau: Object.assign(movel('bau-futuro', 'bau', 6, 4), { campoQueAindaVaiNascer: { ligado: true } }) }
    const lisos = [movel('liso', 'bau', 2, 2, 90), { ...movel('desligado', 'bau', 4, 2), secret: false, locked: false, hidden: false, playerLabel: '' }]
    const casos = [...comCampo, doFuturo]
    const casa: MapData = { ...mapaDaCasa(), tokens: [], desafios: [], props: [...casos.map((c) => c.bau), ...lisos] }

    const troca = trocarOsMoveis(casa, 'r-casa')

    expect(troca.tirados).toEqual(['liso', 'desligado'])
    expect(troca.ficaram.map((f) => [f.propId, f.motivos])).toEqual(casos.map((c) => [c.bau.id, [c.campo]]))
    for (const c of casos) expect(troca.map.props.find((p) => p.id === c.bau.id), c.campo).toEqual(c.bau)
  })
})

// O ALVO DA AUTOMAÇÃO (24/12/2026, segunda conferência): a manivela, o baú e o ralo que outra alavanca move não têm campo
// nenhum do mestre, e o Trocar os apagava sem aviso. A tabela tem os 24 tipos: efeito novo não compila sem entrar aqui.
describe('Trocar seguro: o que outro acionável move fica', () => {
  it('o alvo de cada tipo de efeito, de objeto e de pino, ligado ou não, fica e o aviso diz quem usa', () => {
    const base = { ligado: false, alvo: 'alvo' }
    const efeitos: Readonly<Record<TipoDeEfeito, EfeitoDaAutomacao>> = {
      estado: { ...base, tipo: 'estado', valor: 'Aberta' },
      nivel: { ...base, tipo: 'nivel', valor: 'alta' },
      enchente: { ...base, tipo: 'enchente', valor: 'comecar' },
      comporta: { ...base, tipo: 'comporta', valor: 'abrir' },
      porta: { ...base, tipo: 'porta', valor: 'abrir' },
      luz: { ...base, tipo: 'luz', valor: 'acender' },
      perigo: { ...base, tipo: 'perigo', valor: 'por', perigo: 'vapor' },
      gas: { ...base, tipo: 'gas', valor: 'ligar' },
      esteira: { ...base, tipo: 'esteira', valor: 'avancar', rodadas: 1, cadaS: 1 },
      relogio: { ...base, tipo: 'relogio', valor: 'comecar' },
      avisar: { ...base, tipo: 'avisar', valor: 'sala', frase: 'Um estalo.' },
      versao: { ...base, tipo: 'versao', valor: 'aberto' },
      ralo: { ...base, tipo: 'ralo', valor: 'sugar' },
      passagem: { ...base, tipo: 'passagem', valor: 'abrir' },
      mostrar: { ...base, tipo: 'mostrar', valor: 'cartao' },
      som: { ...base, tipo: 'som', valor: 'sino' },
      darItem: { ...base, tipo: 'darItem', valor: 'Chave' },
      guardar: { ...base, tipo: 'guardar', valor: 'diario' },
      aparecer: { ...base, tipo: 'aparecer', valor: 'aparecer' },
      batalha: { ...base, tipo: 'batalha', valor: 'comecar' },
      avisarMestre: { ...base, tipo: 'avisarMestre', valor: 'avisar' },
      revelar: { ...base, tipo: 'revelar', valor: 'revelar' },
      levar: { ...base, tipo: 'levar', valor: 'levar' },
      vulcao: { ...base, tipo: 'vulcao', valor: 'soltar' },
    }
    const doFuturo = Object.assign({ ...base, tipo: 'versao' as const, valor: 'aberto' }, { alvo: 'outro', tipoQueAindaVaiNascer: { alvos: ['alvo'] } })
    const lista = (efeito: EfeitoDaAutomacao): AutomacaoDoAcionavel => ({ quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [efeito] })
    const casa = (props: readonly Prop[], pins: readonly Pin[] = []): MapData => ({ ...mapaDaCasa(), tokens: [], desafios: [], props: [...props], pins: [...pins] })
    const alvo = movel('alvo', 'bau', 1, 1)
    const solto = movel('solto', 'bau', 3, 3)
    // A alavanca mora no corredor, fora da sala trocada.
    const alavanca = (efeito: EfeitoDaAutomacao): Prop => ({ ...movel('fora', 'manivelaDeValvula', 9, 1), playerLabel: 'Válvula do porão', automacao: lista(efeito) })

    for (const [tipo, efeito] of [...Object.entries(efeitos), ['do futuro', doFuturo] as const]) {
      const troca = trocarOsMoveis(casa([alvo, solto, alavanca(efeito)]), 'r-casa')
      expect(troca.tirados, tipo).toEqual(['solto'])
      expect(troca.ficaram.map(linhaDoCitado), tipo).toEqual(['a Válvula do porão usa ele (Baú)'])
    }

    const pino = { id: 'pino', kind: 'alavanca', x: 9 * GRADE, y: GRADE, description: '', nome: 'Grade do pátio', automacao: lista(efeitos.versao) } as Pin // o resto do pino não entra na conta
    expect(trocarOsMoveis(casa([alvo, solto], [pino]), 'r-casa').ficaram.map(linhaDoCitado)).toEqual(['a alavanca Grade do pátio usa ele (Baú)'])
    // O que o mestre deu ao móvel vem antes, e a alavanca que muda a si mesma não se cita.
    const dela = { ...alavanca({ ...efeitos.versao, alvo: 'fora' }), x: 2 * GRADE, playerLabel: undefined }
    const secreto = { ...alvo, secret: true }
    expect(trocarOsMoveis(casa([secreto, dela], [{ ...pino, nome: undefined }]), 'r-casa').ficaram.map(linhaDoCitado)).toEqual(['estar oculto para os jogadores e a alavanca usa ele (Baú)', 'a automação (Manivela de válvula)'])
  })
})

// O "OUTRO" SEGURO (volta 2 do conselho, 18/12): a escolha fica aberta sem modal, então entre dois cliques o mestre pode
// ligar um móvel recém-posto ao dia de uma ficha ou pôr algo dentro dele. O "Outro" seguinte tira os do clique anterior
// pelo mesmo filtro do Trocar: só sai o solto que ninguém cita; o resto fica no mesmo lugar e entra no aviso.
describe('Outro seguro: o móvel do clique anterior que ganhou uso fica', () => {
  it('dois "Outro" seguidos, com um móvel citado no meio: ele sobrevive, no mesmo lugar, e entra no aviso', () => {
    let n = 0
    const novoId = (): string => `posto-${(n += 1)}`
    const pedido: PedidoDoInterior = { salaId: 'r-casa', modeloId: 'quarto', modo: 'trocar', vez: 1 }
    const vazia: MapData = { ...mapaDaCasa(), props: [], tokens: [], desafios: [] }
    const primeiro = mobiliarSala(vazia, pedido, novoId)
    const outro = mobiliarSala(primeiro.map, { ...pedido, vez: primeiro.vez, outro: true, tirarAntes: primeiro.postos }, novoId)
    expect(outro.postos.length, 'o Quarto põe ao menos 3 móveis na casa de 8x6').toBeGreaterThanOrEqual(3)

    // No meio: o 1º posto vira o lugar do dia de Bruna, e o 2º ganha moedas dentro.
    const [citado, comConteudo, ...soltos] = outro.postos
    const bruna: Token = { id: 'tok-bruna', characterId: null, name: 'Bruna', x: 0, y: 0, size: 1, image: null, color: '#ffaa00', vida: { dia: { dia: linha(citado), tarde: linha(citado), noite: linha(citado) } } }
    const noMeio: MapData = {
      ...outro.map,
      tokens: [bruna],
      props: outro.map.props.map((p) => (p.id === comConteudo ? { ...p, conteudo: { ...conteudoVazio(), moedas: 10 } } : p)),
    }
    const segundo = mobiliarSala(noMeio, { ...pedido, vez: outro.vez, outro: true, tirarAntes: outro.postos }, novoId)

    for (const id of [citado, comConteudo]) {
      const antes = noMeio.props.find((p) => p.id === id)
      const depois = segundo.map.props.find((p) => p.id === id)
      expect(depois, id).toBeDefined()
      expect({ x: depois?.x, y: depois?.y, giro: depois?.rotation }).toEqual({ x: antes?.x, y: antes?.y, giro: antes?.rotation })
    }
    expect(segundo.map.props.filter((p) => soltos.includes(p.id)), 'os soltos do clique anterior saem').toEqual([])
    expect(segundo.ficaram.map((f) => f.propId).sort(), 'cada um uma vez só no aviso').toEqual([citado, comConteudo].sort())
    const porId = Object.fromEntries(segundo.ficaram.map((f) => [f.propId, f.citacoes]))
    expect(porId[citado]).toEqual([
      { tipo: 'dia', ficha: 'Bruna', periodo: 'dia' },
      { tipo: 'dia', ficha: 'Bruna', periodo: 'tarde' },
      { tipo: 'dia', ficha: 'Bruna', periodo: 'noite' },
    ])
    expect(porId[comConteudo], 'o que guarda algo também fica e entra no aviso').toEqual([])
  })
})

describe('Trocar com um objeto de chão que fica', () => {
  it('o ralo que o mestre escondeu continua descoberto: nenhum móvel novo cai em cima dele', () => {
    const ralo: Prop = { ...criarMovel('raloDeMasmorra', { x: 4 * GRADE, y: 3 * GRADE }, GRADE, 'ralo'), secret: true }
    const comRalo: MapData = { ...mapaDaCasa(), props: [ralo], tokens: [], desafios: [] }
    const meio = (p: Prop, eixo: 'x' | 'y'): number => ((Math.round((p.rotation ?? 0) / 90) % 2 === 0) === (eixo === 'x') ? p.width : p.height) / 2
    const emCima: string[] = []
    for (const modeloId of ['jantar', 'cozinha', 'quarto']) {
      for (let vez = 1; vez <= 8; vez += 1) {
        let n = 0
        const { map } = mobiliarSala(comRalo, { salaId: 'r-casa', modeloId, modo: 'trocar', vez }, () => `posto-${(n += 1)}`)
        expect(map.props.some((p) => p.id === 'ralo'), `${modeloId} ${vez}`).toBe(true)
        for (const p of map.props) {
          if (p.id === 'ralo' || ehMovelDoChao(p.mobilia)) continue
          const cobre = (['x', 'y'] as const).every((e) => Math.abs(p[e] - ralo[e]) < meio(p, e) + meio(ralo, e) - 1)
          if (cobre) emCima.push(`${modeloId} ${vez}: ${p.mobilia}`)
        }
      }
    }
    expect(emCima).toEqual([])
  })
})
