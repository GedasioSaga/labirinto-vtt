import { describe, expect, it } from 'vitest'
import { BLOCOS_VISTOS_DE_CIMA, acharNosBlocos } from '../../components/carimbos/biblioteca'
import { claroDoPingo } from '../../pixi/luzesQueAndam'
import { andarAPeca, vezesDaPeca, type TempoDaPeca } from '../../pixi/pecasQueMexem'
import { findPropAt } from '../../pixi/propInteraction'
import { temPeNoChao } from '../../regras/sombra/peDoMovel'
import { MATERIAIS_DA_PAREDE, materiaisParaEscolher } from '../../texturas/paredes/catalogo'
import { urlDaAmostra, urlDoMaterial } from '../../texturas/paredes/materiais'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { comAparenciaDoMovel } from '../doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../fogFilter'
import { fogoAcendeLuz, luzDoObjeto } from '../luzDoFogo'
import { createEmptyMap } from '../mapFactory'
import { criarMovel, ROTULO_MOBILIA } from '../mobilia'
import { IDS_DA_CAVERNA, IDS_DA_MINA } from './doMovelDaArteNova/ids'
import { acharObjetos, grupoDoObjeto, tituloDoGrupo } from './gruposDoObjeto'
import { TIPOS_DO_OBJETO } from './pecasNovas'
import { versoesDoMovel } from './versoes'
import { naOrdemDeDesenho } from './vistaTresQuartos'

/**
 * O SUBSOLO, A CAVERNA E A MINA (29/12/2026): cada nome do pedido acha a peça ou o carimbo, a goteira e as máquinas param e seguem de
 * onde estavam, e a jogadora só recebe a luz que está acesa e a peça que pode ver.
 */

const GRADE = 40
/** As seis cores da rocha enrugada e a escorada; depois delas, as três da casa de máquinas (`steampunk.test.ts`) as seis com a pedra da caverna, as três da Marinha e as cinco do frostpunk no fim. */
const PAREDES_DO_SUBSOLO = 7
const PAREDES_DEPOIS = 27

/** Os nomes do pedido que são peça do menu Objeto. Vários são nomes do dia a dia de uma versão, não o rótulo da peça. */
const NA_BUSCA_DO_OBJETO: readonly (readonly [string, TipoMobilia])[] = [
  ['veio de minério', 'veioDeMinerio'], ['pilha de minério', 'pilhaDeMinerio'], ['vagonete', 'carrinhoDeMina'], ['carvão', 'carrinhoDeMina'],
  ['escora', 'escoraDeMina'], ['guincho', 'guinchoDeMina'], ['roldana', 'guinchoDeMina'], ['elevador de mina', 'elevadorDeMina'],
  ['britador', 'britador'], ['bigorna de campo', 'bigorna'], ['barril de pólvora', 'barrilDePolvora'], ['dinamite', 'dinamite'],
  ['detonador', 'detonador'], ['lampião de mineiro', 'lampiaoDeMineiro'], ['capacete', 'capaceteDeMineiro'], ['picareta', 'picaretaEPa'],
  ['caixote de ferramentas', 'caixoteDeFerramentas'], ['placa de perigo', 'placaDePerigo'], ['escada de mão', 'escadaDeMao'], ['tábuas tortas', 'tabuasTortas'],
  ['desmoronamento', 'pedraDesabada'], ['passarela', 'andaimeDeMadeira'], ['plataforma', 'plataformaDeMadeira'], ['boca de mina', 'bocaDeCaverna'],
  ['boca de caverna', 'bocaDeCaverna'], ['coluna de pedra', 'colunaDeCaverna'], ['rachadura', 'rachaduraNoChao'], ['buraco com luz', 'buracoComLuz'],
  ['goteira', 'pocaQuePinga'], ['cristais', 'cristaisQueBrilham'], ['cogumelo gigante', 'cogumeloGigante'], ['cogumelos', 'cogumelosQueBrilham'],
  ['ninho', 'ninhoDeGalhos'], ['osso gigante', 'ossoGigante'], ['ossada', 'ossadaGigante'], ['pintura rupestre', 'pinturaRupestre'],
  ['altar', 'altar'], ['fogueira apagada', 'fogueiraApagada'], ['saco de dormir', 'sacoDeDormir'], ['arco natural', 'arcoNatural'],
  ['portão de rocha', 'portaoDeRocha'], ['ponte de rochas', 'ponteDeRochas'], ['mochila', 'mochilaDeCouro'], ['trilho', 'trilhoDeMina'],
]
/** Os que são carimbo: o que o mestre espalha às dezenas. */
const NOS_CARIMBOS: readonly (readonly [string, string])[] = [
  ['rocha de caverna', 'pedra-da-caverna'], ['rocha vulcânica', 'pedra-da-caverna-vulcanica'], ['estalactite', 'estalactite-caida'], ['estalactite partida', 'estalactite-caida-partida'],
  ['monte de pedra', 'pedra-da-caverna'], ['cascalho', 'pedrisco-ralo'], ['estalagmite', 'estalagmite-de-cima-aneis'], ['raiz', 'raiz-comprida'], ['teia', 'teia-de-canto'],
]

const gruta = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Gruta', 800, 800, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 400, y: 480, size: 1, image: null }], props })
const dela = (props: Prop[]): Prop[] => filterMapForPlayer(gruta(props), 'p1', { p1: ['ana'] }, 700).map.props
const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)

describe('o subsolo, a caverna e a mina (29/12/2026)', () => {
  it('cada nome do pedido acha a peça ou o carimbo, as 28 novas têm duas versões ou mais no grupo delas, e as paredes têm imagem', () => {
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: tituloDoGrupo(grupoDoObjeto(tipo)) }))
    for (const [nome, tipo] of NA_BUSCA_DO_OBJETO) expect.soft(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
    for (const [nome, id] of NOS_CARIMBOS) {
      const versoes = acharNosBlocos(BLOCOS_VISTOS_DE_CIMA, nome).flatMap((bloco) => bloco.azulejos.flatMap((azulejo) => azulejo.versoes.map((versao) => versao.id)))
      expect.soft(versoes, nome).toContain(id)
    }
    expect(IDS_DA_MINA.length + IDS_DA_CAVERNA.length).toBe(28)
    for (const tipo of [...IDS_DA_MINA, ...IDS_DA_CAVERNA]) {
      expect(grupoDoObjeto(tipo), tipo).toBe(tipo === 'mochilaDeCouro' ? 'ruaEJardim' : IDS_DA_MINA.some((id) => id === tipo) ? 'mina' : 'caverna')
      expect(versoesDoMovel(tipo)?.opcoes.length ?? 0, tipo).toBeGreaterThanOrEqual(2)
    }
    // No fim da lista: a posição do material entra na semente das juntas, e um no meio mudaria a parede já desenhada.
    const paredes = MATERIAIS_DA_PAREDE.slice(-PAREDES_DO_SUBSOLO - PAREDES_DEPOIS, -PAREDES_DEPOIS).map((material) => material.id)
    expect(MATERIAIS_DA_PAREDE.at(-PAREDES_DO_SUBSOLO - PAREDES_DEPOIS - 1)?.id).toBe('sebe')
    for (const id of paredes) {
      expect(id).toMatch(/^rocha-(enrugada-|escorada$)/)
      expect([urlDoMaterial(id), urlDaAmostra(id)], id).not.toContain(null)
    }
    // A pedra da caverna tomou o lugar das seis enrugadas: a lista mostra as novas, e a parede que já tem uma antiga ainda a vê.
    const novas = MATERIAIS_DA_PAREDE.slice(-24, -18).map(({ id }) => id)
    for (const id of novas) expect([/^pedra-da-caverna-/.test(id), urlDoMaterial(id) !== null, urlDaAmostra(id) !== null], id).toEqual([true, true, true])
    const naLista = materiaisParaEscolher(null).map(({ id }) => id)
    expect(naLista).toEqual(expect.arrayContaining(novas))
    expect(naLista.filter((id) => id.startsWith('rocha-enrugada-'))).toEqual([])
    expect(materiaisParaEscolher('rocha-enrugada-gelo').map(({ id }) => id)).toContain('rocha-enrugada-gelo')
  })

  it('o anel do pingo abre, some e recomeça sem pulo; britador e guincho desligados param, e religados seguem de onde estavam', () => {
    for (const i of [0, 1, 2]) {
      const volta = Array.from({ length: 101 }, (_, passo) => claroDoPingo(i, passo / 100))
      const vistos = volta.filter(({ claro }) => claro > 0)
      expect(vistos.length, 'cada anel aparece').toBeGreaterThan(20)
      for (let k = 1; k < vistos.length; k += 1) expect(vistos[k].abre).toBeGreaterThan(vistos[k - 1].abre)
      expect([volta[0].claro, volta[100].claro], 'apagado na emenda da volta').toEqual([0, 0])
    }
    for (const tipo of ['britador', 'guinchoDeMina'] as const) {
      const ligada = vezesDaPeca(peca(tipo)) ?? NaN
      const parada = vezesDaPeca(comAparenciaDoMovel(peca(tipo), { luminoso: { desligado: true } })) ?? NaN
      expect([ligada, parada], tipo).toEqual([1, 0])
      const tempo: TempoDaPeca = { andadoMs: 0, ateMs: null }
      const lidas = [[1000, ligada], [2000, ligada], [2100, parada], [9000, parada], [9100, ligada]].map(([agora, vezes]) => andarAPeca(tempo, agora, vezes))
      expect(lidas, tipo).toEqual([1000, 2000, 2000, 2000, 2100])
    }
  })

  it('a jogadora recebe o cristal aceso com a luz da cor dele; apagado não ilumina, e a peça secreta não chega', () => {
    const cristal = peca('cristaisQueBrilham')
    const [aceso] = dela([cristal])
    expect(luzDoObjeto(aceso)).toEqual(luzDoObjeto(cristal))
    expect(fogoAcendeLuz(aceso)).toBe(true)
    const [apagado] = dela([comAparenciaDoMovel(cristal, { luminoso: { desligado: true } })])
    expect(fogoAcendeLuz(apagado), 'desligado na chave').toBe(false)
    expect(luzDoObjeto(peca('pocaQuePinga')), 'a goteira só tem o anel').toBeNull()
    expect(dela([{ ...cristal, secret: true }, { ...peca('detonador'), secret: true }])).toEqual([])
    // Inteira, a dinamite sai por cima da mesa. Estourada, é a marca queimada no chão: por baixo de tudo, no mapa dela também, nas duas
    // vistas, e o clique pega o que está em cima.
    const pilha = (mobiliaVersao?: string): Prop[] => [peca('carrinhoDeMina'), { ...peca('dinamite'), mobiliaVersao }, peca('escoraDeMina')]
    for (const vista of [undefined, 'tres-quartos'] as const) {
      const emOrdem = (mobiliaVersao?: string) => naOrdemDeDesenho(dela(pilha(mobiliaVersao)), vista).map((p) => p.mobilia)
      expect(emOrdem().at(-1), vista).toBe('dinamite')
      expect(emOrdem('estourada')[0], vista).toBe('dinamite')
    }
    expect([undefined, 'estourada'].map((versao) => findPropAt(pilha(versao), { x: 400, y: 400 })?.mobilia)).toEqual(['dinamite', 'escoraDeMina'])
    expect(temPeNoChao({ ...peca('barrilDePolvora'), mobiliaVersao: 'estourado' }), 'a marca não faz sombra de pé').toBe(false)
  })
})
