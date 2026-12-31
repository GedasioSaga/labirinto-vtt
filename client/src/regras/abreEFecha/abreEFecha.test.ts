import { describe, expect, it, vi } from 'vitest'
import { acharCaminhoNaMalha } from '../../lib/caminhamento/busca'
import { entradaDaFicha } from '../../lib/caminhamento/daFicha'
import { montarMalha } from '../../lib/caminhamento/marcos'
import { moveCrossesWall } from '../../lib/collision'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { ehCaminhoSobreAAgua } from '../../lib/agua/regra'
import { planejarCaminhada } from '../../lib/cliqueParaAndar'
import { caminhoConhecido } from '../../lib/knownPath'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import { leverNoticeText } from '../../player/leverNotice'
import type { AbreEFecha, AutomacaoDoAcionavel, MapData, MovimentoDaFicha, Prop, RegionPoint, TipoMobilia, Token, Wall } from '../../types/map'
import { aplicadorDaAutomacao, novaAutomacao, novoMundo, passosDaIda, rodarPassos } from '../automacao'
import { gestoDoAcionavel } from '../automacao/nomes'
import { objetoMudaOMundo } from '../mundoQueMuda'
import { mapaParaAndarDaFicha, paredesParaAndarDaFicha } from '../movimento/paredes'
import { pecasComFichaDentro } from './quemEstaDentro'
import { passagemFechada } from './estado'
import { TIPOS_QUE_ABREM } from './tabela'
import { comEsperasDaPonte, comPassagemNoMapa } from './trocar'

// Com a peça ligada, seja qual for a chave de hoje.
vi.mock('./chave', () => ({ GRADES_QUE_ABREM: true }))

/** A GRADE, A JAULA E O PORTÃO (ideia 8 do dono, 26/12/2026). Cada teste foi visto vermelho antes, com a regra dele tirada. */

const G = 64
/** O lado do mapa, em casas. */
const LADO = 12
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const peca = (tipo: TipoMobilia, onde: RegionPoint, regras: AbreEFecha = {}): Prop => ({ ...criarMovel(tipo, onde, G, tipo), abreEFecha: regras })
const ficha = (onde: RegionPoint): Token => ({ id: 'bia', characterId: null, name: 'Bia', image: null, size: 1, ...onde })
const mapa = (prop: Prop, token: Token): MapData => ({ ...createEmptyMap('m', 'Castelo', LADO, LADO, G), props: [prop], tokens: [token] })
const passa = (map: MapData, para: RegionPoint): boolean => !paredesParaAndarDaFicha(map.walls, map, map.tokens[0]).some((parede) => moveCrossesWall(map.tokens[0], para, parede))
/** Uma parede de lado a lado do mapa em `y`, com um vão de `x0` a `x1`, onde a peça entra. */
const paredeComVao = (y: number, x0: number, x1: number): Wall[] =>
  [[0, x0], [x1, LADO]].map(([de, ate], k) => ({ id: `w${k}`, x1: de * G, y1: y * G, x2: ate * G, y2: y * G, blocksLight: true, blocksMove: true, door: null }))
/** Quem chega a `para` desviando das paredes: a jogadora que clica para andar (só pelo que a tela dela conhece) e o NPC de rotina. */
const chegam = (map: MapData, para: RegionPoint): { clique: boolean; npc: boolean } => {
  const [bia] = map.tokens
  const vista = [casa(-1, -1), casa(LADO + 1, -1), casa(LADO + 1, LADO + 1), casa(-1, LADO + 1)]
  const clique = caminhoConhecido(mapaParaAndarDaFicha(map, bia), bia, para, { explored: undefined, vision: [vista], concealed: [] })
  const npc = entradaDaFicha(map, bia.id)
  if (npc === null) throw new Error('a ficha saiu do mapa')
  return { clique: clique.tipo === 'caminho', npc: acharCaminhoNaMalha(montarMalha(npc.mapa, npc.raio), npc.mapa.walls, { de: bia, para, fichas: [] }).tipo === 'caminho' }
}

describe('a grade, a jaula e o portão', () => {
  it('a jaula fechada prende quem está dentro, e aberta solta pela porta e só por ela', () => {
    const fechada = mapa(peca('jaulaDeChao', casa(5.5, 5.5)), ficha(casa(5.5, 5.5)))
    const [norte, sul] = [casa(5.5, 4.5), casa(5.5, 6.5)]
    expect([passa(fechada, norte), passa(fechada, sul)]).toEqual([false, false])
    const aberta = comPassagemNoMapa(fechada, 'jaulaDeChao', true)
    expect([passa(aberta, norte), passa(aberta, sul)]).toEqual([false, true])
  })

  it('a grade que desce tira a ficha do vão, e o mestre pode desligar o empurrão', () => {
    const noVao = casa(6, 5.8)
    const aberto = (regras?: AbreEFecha) => mapa(peca('portaoComGradeLevadica', casa(6, 6), regras), ficha(noVao))
    const depois = comPassagemNoMapa(aberto(), 'portaoComGradeLevadica', false).tokens[0]
    expect(Math.abs(depois.y - 6 * G)).toBeGreaterThan(0.6 * G)
    expect(Math.abs(depois.y - noVao.y)).toBeLessThan(2 * G)
    expect(comPassagemNoMapa(aberto({ naoEmpurra: true }), 'portaoComGradeLevadica', false).tokens[0]).toMatchObject(noVao)
  })

  it('a chave, a tranca e o dano ficam com o mestre, e voltam inteiros do arquivo', () => {
    const regras: AbreEFecha = { trancado: true, chave: 'Chave do carcereiro', jogador: true, dano: 7, segundos: 3 }
    const antes = mapa(peca('jaulaDeChao', casa(5.5, 5.5), regras), ficha(casa(5.5, 7.5)))
    const dela = filterMapForPlayer(antes, 'p1', { p1: ['bia'] }, 6 * G).map.props[0]
    expect(dela.passagemNaTela).toEqual({ toca: true, segundos: 3 })
    expect(JSON.stringify(dela)).not.toMatch(/carcereiro|trancado|dano|abreEFecha/)
    expect(deserializeMap(serializeMap(antes)).props[0].abreEFecha).toEqual(regras)
  })

  it('a cela, o portão de jaula, a gaiola e a grade de corredor: fechadas barram, abertas deixam passar pelo vão e só por ele', () => {
    // De onde a ficha sai, para onde passa pelo vão e um passo que a parte fixa barra sempre.
    const casos: readonly { tipo: TipoMobilia; onde: RegionPoint; de: RegionPoint; peloVao: RegionPoint; barrado: readonly [RegionPoint, RegionPoint] }[] = [
      { tipo: 'celaComGrade', onde: casa(6, 6), de: casa(5.5, 6.5), peloVao: casa(5.5, 7.5), barrado: [casa(5.5, 6.5), casa(4.5, 6.5)] },
      // A porta da cela moderna corre para a esquerda: o vão é o lado direito da frente.
      { tipo: 'celaModerna', onde: casa(6, 6), de: casa(6.5, 6.5), peloVao: casa(6.5, 7.5), barrado: [casa(5.5, 6.5), casa(5.5, 7.5)] },
      // A rocha do portão é a metade esquerda; o vão da laje, a direita.
      { tipo: 'portaoDeRocha', onde: casa(6, 6), de: casa(6.5, 5.5), peloVao: casa(6.5, 6.7), barrado: [casa(5.5, 5.5), casa(5.5, 6.7)] },
      { tipo: 'portaoDeJaula', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), peloVao: casa(5.5, 4.5), barrado: [casa(5.98, 5.5), casa(5.98, 4.5)] },
      { tipo: 'gaiolaSuspensa', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), peloVao: casa(5.5, 6.5), barrado: [casa(5.5, 5.5), casa(5.5, 4.5)] },
      { tipo: 'gradeDeCorredor', onde: casa(6, 6), de: casa(5.5, 5.5), peloVao: casa(5.5, 6.5), barrado: [casa(6.96, 5.5), casa(6.96, 6.5)] },
    ]
    for (const { tipo, onde, de, peloVao, barrado } of casos) {
      const comFicha = (map: MapData, lugar: RegionPoint): MapData => ({ ...map, tokens: [ficha(lugar)] })
      const fechada = mapa(peca(tipo, onde), ficha(de))
      const aberta = comPassagemNoMapa(fechada, tipo, true)
      const olhar = (map: MapData) => [passa(comFicha(map, de), peloVao), passa(comFicha(map, barrado[0]), barrado[1])]
      expect([olhar(fechada), olhar(aberta)], tipo).toEqual([[false, false], [true, false]])
    }
    // Quem vem de lado também acha o vão, e não só quem anda em linha reta por ele: as duas malhas guardam distância da parede. Fechada,
    // nem quem escala ou voa a 1 casa passa por cima: as barras vão acima da cabeça. Só a cancela, da altura da cintura, se pula. Peça
    // nova na tabela entra aqui também.
    const voltas: readonly { tipo: TipoMobilia; onde: RegionPoint; de: RegionPoint; para: RegionPoint; walls?: Wall[]; giro?: number; pula?: true }[] = [
      { tipo: 'jaulaDeChao', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), para: casa(8.5, 2.5) },
      { tipo: 'gaiolaSuspensa', onde: casa(5.5, 5.5), de: casa(5.5, 5.5), para: casa(8.5, 2.5) },
      { tipo: 'celaComGrade', onde: casa(6, 6), de: casa(5.5, 5.5), para: casa(8.5, 3.5) },
      { tipo: 'celaModerna', onde: casa(6, 6), de: casa(6.5, 5.5), para: casa(3.5, 3.5) },
      { tipo: 'portaoDeRocha', onde: casa(6, 6), de: casa(3.5, 8.5), para: casa(8.5, 3.5), walls: paredeComVao(6, 5, 7) },
      { tipo: 'portaoDeJaula', onde: casa(5.5, 5.5), de: casa(3.5, 8.5), para: casa(7.5, 2.5), walls: paredeComVao(5, 5, 6) },
      { tipo: 'gradeDeCorredor', onde: casa(6, 6), de: casa(3.5, 8.5), para: casa(8.5, 3.5), walls: paredeComVao(6, 5, 7) },
      { tipo: 'portaoComGradeLevadica', onde: casa(6, 6), de: casa(3.5, 8.5), para: casa(8.5, 2.5), walls: paredeComVao(6, 4.1, 7.9) },
      { tipo: 'cancelaListrada', onde: casa(5.5, 6), de: casa(3.5, 8.5), para: casa(8.5, 3.5), walls: paredeComVao(6, 4, 7), pula: true },
      { tipo: 'portaoDaBase', onde: casa(6, 6), de: casa(3.5, 8.5), para: casa(8.5, 3.5), walls: paredeComVao(6, 4, 8) },
      { tipo: 'portaoDoMar', onde: casa(6, 6), de: casa(3.5, 9), para: casa(8.5, 2.5), walls: paredeComVao(6, 3.1, 8.9) },
      { tipo: 'portaoDeEngrenagem', onde: casa(6, 6), de: casa(3.5, 9), para: casa(8.5, 2.5), walls: paredeComVao(6, 3.1, 8.9) },
      // Pela ponte se passa ao comprido: girada, ela atravessa a parede deitada.
      { tipo: 'ponteLevadica', onde: casa(6, 5.5), de: casa(3.5, 8.5), para: casa(8.5, 2.5), walls: paredeComVao(6, 5, 7), giro: 90 },
    ]
    expect(voltas.map(({ tipo }) => tipo).sort()).toEqual([...TIPOS_QUE_ABREM].sort())
    const porCima: readonly MovimentoDaFicha[] = [{ jeito: 'escalar' }, { jeito: 'voar', altura: 1 }]
    const deLado = voltas.map(({ tipo, onde, de, para, walls = [], giro = 0 }) => {
      const aberta = comPassagemNoMapa({ ...mapa({ ...peca(tipo, onde), rotation: giro }, ficha(de)), walls }, tipo, true)
      const fechada = comPassagemNoMapa(aberta, tipo, false)
      return { tipo, aberta: chegam(aberta, para), fechada: chegam(fechada, para), porCima: porCima.map((movimento) => chegam({ ...fechada, tokens: [{ ...ficha(de), movimento }] }, para).clique) }
    })
    expect(deLado).toEqual(voltas.map(({ tipo, pula = false }) => ({ tipo, aberta: { clique: true, npc: true }, fechada: { clique: false, npc: false }, porCima: [pula, pula] })))
    // Fechado na parede de um corredor de uma casa, o portão de jaula não atrapalha quem só passa ao longo dele.
    const corredor = { ...mapa(peca('portaoDeJaula', casa(5.5, 5.5)), ficha(casa(2.5, 5.5))), walls: [...paredeComVao(5, 5, 6), ...paredeComVao(6, LADO, LADO)] }
    expect(chegam(corredor, casa(8.5, 5.5))).toEqual({ clique: true, npc: true })
    // A versão nova da grade de corredor sobe o formato mesmo sem a seção ligada: o app de antes a trocaria pela inteira.
    const soVersao: Prop = { ...criarMovel('gradeDeCorredor', casa(6, 6), G, 'g'), abreEFecha: undefined, mobiliaVersao: 'aberta' }
    expect(JSON.parse(serializeMap(mapa(soVersao, ficha(casa(1, 1))))).versaoDoFormato).toBe(15)
    // Quem está preso: o meio da ficha na casa da jaula, no mesmo piso. É o que diz de que peça as barras vão por cima.
    const [jaula, gaiola] = [peca('jaulaDeChao', casa(5.5, 5.5)), peca('gaiolaSuspensa', casa(8.5, 5.5))]
    const dentro = (...tokens: readonly Token[]) => pecasComFichaDentro([jaula, gaiola, peca('celaComGrade', casa(3, 3))], tokens).map(({ mobilia }) => mobilia)
    expect(dentro(ficha(casa(5.6, 5.4)))).toEqual(['jaulaDeChao'])
    expect(dentro(ficha(casa(5.5, 6.5)))).toEqual([])
    expect(dentro({ ...ficha(casa(8.5, 5.5)), piso: 1 })).toEqual([])
    expect(dentro(ficha(casa(8.5, 5.5)), ficha(casa(2.5, 2.5)))).toEqual(['gaiolaSuspensa'])
  })

  it('o detonador abre o portão de rocha e estoura a dinamite pelo "Ao acionar", e a jogadora só recebe o resultado', () => {
    const efeitos: AutomacaoDoAcionavel['efeitos'] = [
      { ligado: true, tipo: 'passagem', alvo: 'portaoDeRocha', valor: 'abrir' },
      { ligado: true, tipo: 'versao', alvo: 'dinamite', valor: 'estourada' },
    ]
    const automacao: AutomacaoDoAcionavel = { ...novaAutomacao(), efeitos }
    const detonador: Prop = { ...criarMovel('detonador', casa(6.5, 8.5), G, 'detonador'), automacao }
    expect([objetoMudaOMundo(detonador.mobilia), gestoDoAcionavel(detonador.mobilia), leverNoticeText('pulled', detonador.mobilia)]).toEqual([true, 'acionar', 'Você apertou o detonador'])
    const antes: MapData = { ...mapa(peca('portaoDeRocha', casa(6, 6)), ficha(casa(6.5, 7.5))) }
    const armada: MapData = { ...antes, props: [...antes.props, criarMovel('dinamite', casa(5.5, 6.8), G, 'dinamite'), detonador] }
    const depois = rodarPassos(automacao, passosDaIda(automacao, []), novoMundo(armada, 0, { estados: [], cronometros: [] }), aplicadorDaAutomacao).mundo.mapa
    // O passo é barrado e liberado igual no mapa do mestre e no recorte dela.
    const dela = (map: MapData): MapData => filterMapForPlayer(map, 'p1', { p1: ['bia'] }, 12 * G).map
    const doOutroLado = casa(6.5, 5.2)
    expect([armada, depois].map((map) => [passa(map, doOutroLado), passa(dela(map), doOutroLado)])).toEqual([[false, false], [true, true]])
    expect(depois.props.map(({ mobilia, mobiliaVersao }) => [mobilia, mobiliaVersao])).toEqual([['portaoDeRocha', 'aberto'], ['dinamite', 'estourada'], ['detonador', undefined]])
    // A lista do que ele move fica com o mestre.
    expect(JSON.stringify(dela(depois))).not.toMatch(/automacao|"efeitos"|"alvo"/)
    // O portão é de pedra: fechado no vão da parede, o que está atrás nem chega a ela, de nenhum ponto dela, e ela vê o portão. Aberto,
    // só a metade de rocha tapa. O secreto não chega nem tapa, e o mestre pode desligar.
    const [pelaLaje, pelaRocha] = [{ ...ficha(casa(6.5, 3.5)), id: 'pelaLaje' }, { ...ficha(casa(3.5, 3.5)), id: 'pelaRocha' }]
    const chega = (map: MapData, bia: RegionPoint, portao: Partial<Prop> = {}): string[] => {
      const cena: MapData = { ...map, walls: paredeComVao(6, 5, 7), tokens: [ficha(bia), pelaLaje, pelaRocha], props: map.props.filter((p) => p.id === 'portaoDeRocha').map((p) => ({ ...p, ...portao })) }
      const vista = dela(cena)
      return [...vista.props.map((p) => p.id), ...vista.tokens.map((t) => t.id).filter((id) => id !== 'bia')]
    }
    for (const x of [1.5, 4.4, 5.5, 6.5, 7.6, 10.5]) expect(chega(armada, casa(x, 7.2)), `fechado, de ${x}`).toEqual(['portaoDeRocha'])
    expect(chega(depois, casa(6.5, 7.5)), 'aberto, pelo vão').toEqual(['portaoDeRocha', 'pelaLaje'])
    expect(chega(depois, casa(7.5, 8.5)), 'aberto, de través').toEqual(['portaoDeRocha', 'pelaLaje'])
    expect(chega(armada, casa(6.5, 7.5), { secret: true })).toEqual(['pelaLaje', 'pelaRocha'])
    expect(chega(armada, casa(6.5, 7.5), { tapaVisao: false })).toEqual(['portaoDeRocha', 'pelaLaje', 'pelaRocha'])
  })

  it('a ponte levadiça não sobe com gente em cima: espera, e sobe quando esvazia; erguida, não cruza a água, e o clique diz quem barra', () => {
    const noMeio = casa(6, 5.5)
    const de = casa(5.5, 8.5)
    const baixada = (regras?: AbreEFecha, bia: Token = ficha(noMeio)): MapData => mapa({ ...peca('ponteLevadica', noMeio, regras), rotation: 90 }, bia)
    const erguida = (map: MapData): boolean => passagemFechada(map.props[0])
    const espera = comPassagemNoMapa(baixada(), 'ponteLevadica', false)
    expect([erguida(espera), espera.props[0].abreEFecha, comEsperasDaPonte(espera) === espera]).toEqual([false, { espera: true }, true])
    // Quem a segura baixada agora (a alavanca, a placa) devolve a ponte erguida: é o que o mestre já tinha mandado.
    const aEspera = novoMundo(espera, 0, { estados: [], cronometros: [] })
    expect(aplicadorDaAutomacao.valorDeAgora({ ligado: true, tipo: 'passagem', alvo: 'ponteLevadica', valor: 'abrir' }, aEspera)).toBe('fechada')
    const vazia = comEsperasDaPonte({ ...espera, tokens: [ficha(de)] })
    expect([erguida(vazia), vazia.props[0].abreEFecha]).toEqual([true, {}])
    // Quem voa não está em cima. Com a chave do mestre, ela sobe e leva a ficha para a margem.
    expect(erguida(comPassagemNoMapa(baixada({}, { ...ficha(noMeio), movimento: { jeito: 'voar', altura: 1 } }), 'ponteLevadica', false))).toBe(true)
    const empurrou = comPassagemNoMapa(baixada({ sobeComGente: true }), 'ponteLevadica', false)
    expect([erguida(empurrou), Math.abs(empurrou.tokens[0].y - noMeio.y) > 1.5 * G]).toEqual([true, true])
    expect([espera, vazia].map(({ props }) => ehCaminhoSobreAAgua(props[0]))).toEqual([true, false])
    // Ela vê a ponte erguida e o outro lado: a frase fala da ponte. O outro lado no escuro: a frase de sempre, que não conta o que há lá.
    const barrada = { ...vazia, walls: paredeComVao(6, 5, 7) }
    const clique = (ateOnde: number) =>
      planejarCaminhada(barrada, barrada.tokens[0], casa(5.5, 2.5), { explored: undefined, vision: [[casa(-1, ateOnde), casa(LADO + 1, ateOnde), casa(LADO + 1, LADO + 1), casa(-1, LADO + 1)]], concealed: [] })
    expect(clique(-1)).toEqual({ tipo: 'aviso', motivo: 'passagem_fechada', texto: 'A ponte está erguida.' })
    expect(clique(4)).toEqual({ tipo: 'aviso', motivo: 'caminho_desconhecido' })
  })
})
