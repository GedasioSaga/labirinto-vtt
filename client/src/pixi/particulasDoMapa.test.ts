/**
 * PARTÍCULAS DO MAPA na tela do jogador (auditoria da frente B, 09/11/2026).
 * O jogador só recebe os fogos que enxerga. "Nenhum fogo no recorte" não é
 * "cena sem fogo": quem diz que a cena não tem fogo é o host, no recorte. Sem
 * isso, numa cena cheia de fogos fora da vista dele a fumaça e as brasas
 * nasciam espalhadas pela tela toda. Pacote forjado, dados inventados.
 */
import { describe, expect, it } from 'vitest'
import { Container, Graphics, Sprite, Ticker } from 'pixi.js'
import type { AmbienteDoMapa, MapData, Prop, RegionPoint, TipoMobilia, Token } from '../types/map'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { cenaTemFogo, particulasDoJogador, particulasDoMestre } from '../lib/particulasDaCena'
import { lerAmbiente } from '../lib/ambiente'
import { atualizarParticulasDoJogador, criarParticulasDoMapa, type ParticulasDoMapa } from './particulasDoMapa'
import { entradaDoAmbiente } from './neblinaNoEditor'

const GRID = 50
const HEROI = { x: 600, y: 400 }
/** A visão do jogador nesta cena: 6 casas. */
const VISAO = 6 * GRID
const QUADRO_MS = 16
/** Três segundos de tela: tempo de sobra para o teto encher. */
const QUADROS = 190

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null }
}

function movel(id: string, mobilia: TipoMobilia, x: number, y: number): Prop {
  return { id, src: '', x, y, width: GRID, height: GRID, linkedMapPath: null, mobilia }
}

function fogo(id: string, x: number, y: number): Prop {
  return movel(id, 'fogo', x, y)
}

function floresta(props: Prop[]): MapData {
  return { ...createEmptyMap('floresta', 'Floresta', 120, 40, GRID), tokens: [ficha('heroi', HEROI.x, HEROI.y)], props, particulas: { fumaca: 'muita', brasas: 'muita' } }
}

/** A cena como o arquivo a abre desde o Ambiente (12/11/2026): `particulas` de antes migradas para `ambiente`. */
function comAmbienteMigrado(map: MapData): MapData {
  return { ...map, ambiente: lerAmbiente(undefined, map.particulas) }
}

/** O recorte que o host manda ao jogador dono do herói. */
function recorteDoJogador(map: MapData): MapData {
  return filterMapForPlayer(map, 'ana', { ana: ['heroi'] }, VISAO).map
}

/** A camada numa tela de 1600 x 900 com a câmera na origem, e o relógio batido à mão. */
function tela(): { particulas: ParticulasDoMapa; bater: (quadros: number) => void } {
  const ticker = new Ticker()
  let agora = 1000
  const particulas = criarParticulasDoMapa({ ticker, reducedMotion: () => false, mundo: new Container(), tela: () => ({ width: 1600, height: 900 }) })
  return {
    particulas,
    bater: (quadros) => {
      for (let i = 0; i < quadros; i += 1) ticker.update((agora += QUADRO_MS))
    },
  }
}

function sprites(no: Container): Sprite[] {
  return no.children.flatMap((filho) => (filho instanceof Sprite ? (filho.visible ? [filho] : []) : sprites(filho)))
}

describe('partículas na tela do jogador', () => {
  it('cena que TEM fogo, com nenhum no recorte do jogador: nada é desenhado', () => {
    const recorte = recorteDoJogador(floresta([fogo('longe', HEROI.x + 45 * GRID, HEROI.y)]))
    expect(recorte.props).toEqual([])
    const { particulas, bater } = tela()
    particulas.atualizar(recorte.id, particulasDoJogador(recorte))
    bater(QUADROS)
    expect(sprites(particulas.camada)).toEqual([])
    particulas.destruir()
  })

  it('cena SEM fogo: o host avisa no recorte e a fumaça e as brasas vão para o Ambiente, no mapa inteiro; com fogo à vista, nascem só dele', () => {
    // AMBIENTE (12/11/2026, `75f230b6`, `119d1b82`): sem fogo na cena, a fumaça e as brasas do mapa inteiro são do
    // `drawAmbiente.ts` (cobre o mapa, não a vista); esta camada só solta dos fogos e não espalha mais nada.
    const semFogo = recorteDoJogador(comAmbienteMigrado(floresta([])))
    expect(semFogo.particulasSemFogo).toBe(true)
    expect(particulasDoJogador(semFogo)?.espalhar).toBe(false)
    const espalhadas = tela()
    espalhadas.particulas.atualizar(semFogo.id, particulasDoJogador(semFogo))
    espalhadas.bater(QUADROS)
    expect(sprites(espalhadas.particulas.camada)).toEqual([])
    espalhadas.particulas.destruir()
    // O mesmo aviso do host liga a fumaça e as brasas do Ambiente na tela dele (`ambienteDoJogador.ts`).
    const doAmbiente = entradaDoAmbiente(semFogo, semFogo.ambientePintado, semFogo.particulasSemFogo === true, true)
    expect(doAmbiente?.inteira.fumaca).toBeGreaterThan(0)
    expect(doAmbiente?.inteira.brasas).toBeGreaterThan(0)

    const comFogo = recorteDoJogador(comAmbienteMigrado(floresta([fogo('perto', HEROI.x + 2 * GRID, HEROI.y)])))
    expect(comFogo.particulasSemFogo).toBeUndefined()
    // Com fogo, o Ambiente não solta fumaça nem brasas pelo mapa: elas nascem só do fogo, aqui embaixo.
    expect(entradaDoAmbiente(comFogo, comFogo.ambientePintado, comFogo.particulasSemFogo === true, true)).toBeNull()
    const doFogo = tela()
    doFogo.particulas.atualizar(comFogo.id, particulasDoJogador(comFogo))
    doFogo.bater(QUADROS)
    const vivas = sprites(doFogo.particulas.camada)
    expect(vivas.length).toBeGreaterThan(0)
    // Nascem no fogo e sobem com o vento: nenhuma a mais de 4 casas para o lado dele.
    expect(vivas.every((s) => Math.abs(s.x - (HEROI.x + 2 * GRID)) < 4 * GRID && s.y < HEROI.y + GRID)).toBe(true)
    doFogo.particulas.destruir()
  })

  it('a cinza da erupção cai à parte: as folhas que o mestre pintou ou ligou não viram cinza', () => {
    const cena = (folhas: AmbienteDoMapa['folhas']): MapData => ({ ...floresta([]), ambiente: { folhas }, erupcaoNaTela: [{ grade: GRID, cinza: 0.6 }] })
    for (const folhas of [{ ligada: false, intensidade: 40, tipo: 'folhas' }, { ligada: true, intensidade: 40, tipo: 'folhas' }] as const) {
      const entrada = entradaDoAmbiente(cena(folhas), undefined, false, true)
      expect([entrada?.folhas, entrada?.inteira.folhas], String(folhas.ligada)).toEqual(['folhas', folhas.ligada ? 0.4 : 0])
      expect(entrada?.cinzaDaErupcao ?? 0).toBeGreaterThan(0)
    }
  })
})

/*
 * Segunda auditoria (09/11/2026): fogueira, lareira e fornalha iluminavam mas
 * não soltavam nada. A cena só com fogueira contava como "sem fogo" e a fumaça
 * nascia espalhada pela tela toda, para o mestre e para o jogador. O forno
 * de pão e o braseiro (11/11/2026), com o fogo de casa da lareira, soltam
 * como eles, e a tocha de pé (12/11/2026) também; a tocha de parede, feita
 * para ir às dezenas num corredor, não.
 */
describe('fogueira, lareira, fornalha, forno de pão, braseiro e tocha de pé soltam fumaça e brasas', () => {
  const QUE_SOLTAM: readonly TipoMobilia[] = ['fogueira', 'lareira', 'fornalha', 'fornoDePao', 'braseiro', 'tochaDePe']
  const PERTO = { x: HEROI.x + 2 * GRID, y: HEROI.y }

  it('cena só com uma delas, no mestre: as partículas nascem dela e o modo espalhado não liga; o lampião e a tocha de parede não soltam', () => {
    for (const tipo of QUE_SOLTAM) {
      const cena = floresta([movel('acesa', tipo, PERTO.x, PERTO.y)])
      const entrada = particulasDoMestre(cena)
      expect(entrada?.espalhar, tipo).toBe(false)
      const { particulas, bater } = tela()
      particulas.atualizar(cena.id, entrada)
      bater(QUADROS)
      const vivas = sprites(particulas.camada)
      expect(vivas.length, tipo).toBeGreaterThan(0)
      // Nascem no fogo e sobem com o vento: nenhuma a mais de 4 casas para o lado dele.
      expect(vivas.every((s) => Math.abs(s.x - PERTO.x) < 4 * GRID && s.y < PERTO.y + GRID), tipo).toBe(true)
      particulas.destruir()
    }
    // O lampião e a tocha de parede só iluminam: a cena só com um deles segue sem fogo. AMBIENTE (12/11/2026): nesta
    // camada nada espalha; a fumaça e as brasas da cena sem fogo saem do Ambiente (`neblinaNoEditor.ts`).
    for (const [id, tipo] of [['lampiao', 'lampiao'], ['tocha', 'tochaDeParede']] as const) {
      const cena = comAmbienteMigrado(floresta([movel(id, tipo, PERTO.x, PERTO.y)]))
      expect(particulasDoMestre(cena)?.espalhar, tipo).toBe(false)
      expect(cenaTemFogo(cena.props), tipo).toBe(false)
      expect(entradaDoAmbiente(cena, cena.ambientePintado, !cenaTemFogo(cena.props), true)?.inteira.fumaca, tipo).toBeGreaterThan(0)
    }
  })

  it('jogador sem a fogueira à vista: o host não diz "cena sem fogo" e nada é desenhado', () => {
    const recorte = recorteDoJogador(floresta([movel('longe', 'fogueira', HEROI.x + 45 * GRID, HEROI.y)]))
    expect(recorte.props).toEqual([])
    expect(recorte.particulasSemFogo).toBeUndefined()
    const { particulas, bater } = tela()
    particulas.atualizar(recorte.id, particulasDoJogador(recorte))
    bater(QUADROS)
    expect(sprites(particulas.camada)).toEqual([])
    particulas.destruir()
  })
})

/*
 * Segunda auditoria (09/11/2026): a camada fica acima da névoa do jogador, e
 * nada conferia o recorte dela pelo que ele enxerga. A fumaça sobe e sai da
 * visão; sem o recorte, aparece por cima do preto.
 */
describe('recorte pela visão do jogador: nada por cima da névoa', () => {
  interface Caixa {
    esquerda: number
    topo: number
    direita: number
    base: number
  }

  function anelDa(caixa: Caixa): RegionPoint[] {
    return [
      { x: caixa.esquerda, y: caixa.topo },
      { x: caixa.direita, y: caixa.topo },
      { x: caixa.direita, y: caixa.base },
      { x: caixa.esquerda, y: caixa.base },
    ]
  }

  function dentroDa(caixa: Caixa, ponto: { x: number; y: number }): boolean {
    return ponto.x > caixa.esquerda && ponto.x < caixa.direita && ponto.y > caixa.topo && ponto.y < caixa.base
  }

  /** O que a tela mostra desta partícula: pai invisível some com ela; a máscara corta o que fica fora dela (a invertida, o que fica dentro). */
  function aparece(particula: Sprite): boolean {
    for (let no: Container | null = particula; no !== null; no = no.parent) {
      if (!no.visible) return false
      const mascara = no.mask
      if (!(mascara instanceof Graphics)) continue
      // O Pixi não tem leitura pública de "máscara invertida": é o campo que o `setMask` grava.
      const invertida = no._maskOptions?.inverse === true
      if (mascara.containsPoint({ x: particula.x, y: particula.y }) === invertida) return false
    }
    return true
  }

  it('a partícula só aparece dentro da visão e fora do preto das zonas ocultas; quem não enxerga nada não vê nenhuma', () => {
    const FOGO = { x: HEROI.x + 2 * GRID, y: HEROI.y }
    const recorte = recorteDoJogador(floresta([fogo('perto', FOGO.x, FOGO.y)]))
    // A visão acaba uma casa acima do fogo (a fumaça sobe e passa dela), e a zona oculta cobre o lado direito dele.
    const visao: Caixa = { esquerda: FOGO.x - 6 * GRID, topo: FOGO.y - GRID, direita: FOGO.x + 6 * GRID, base: FOGO.y + 2 * GRID }
    const oculta: Caixa = { esquerda: FOGO.x, topo: FOGO.y - 3 * GRID, direita: FOGO.x + 6 * GRID, base: FOGO.y + 2 * GRID }
    const { particulas, bater } = tela()

    atualizarParticulasDoJogador(particulas, recorte.id, particulasDoJogador(recorte), { ver: [anelDa(visao)], esconder: [anelDa(oculta)] })
    bater(QUADROS)
    const vivas = sprites(particulas.camada)
    const aVista = vivas.filter((s) => dentroDa(visao, s) && !dentroDa(oculta, s))
    const foraDaVisao = vivas.filter((s) => !dentroDa(visao, s))
    const noPreto = vivas.filter((s) => dentroDa(visao, s) && dentroDa(oculta, s))
    // As três situações acontecem nesta cena: sem elas o teste não confere nada.
    expect(aVista.length).toBeGreaterThan(0)
    expect(foraDaVisao.length).toBeGreaterThan(0)
    expect(noPreto.length).toBeGreaterThan(0)
    expect(aVista.every(aparece)).toBe(true)
    expect(foraDaVisao.some(aparece)).toBe(false)
    expect(noPreto.some(aparece)).toBe(false)

    // O jogador deixou de enxergar (a ficha saiu da cena): as partículas vivas somem da tela dele.
    atualizarParticulasDoJogador(particulas, recorte.id, particulasDoJogador(recorte), { ver: [], esconder: [] })
    expect(sprites(particulas.camada).length).toBeGreaterThan(0)
    expect(sprites(particulas.camada).some(aparece)).toBe(false)
    particulas.destruir()
  })
})

describe('troca de cena', () => {
  it('as partículas da cena anterior somem na hora, sem terminar de apagar nas coordenadas dela', () => {
    const { particulas, bater } = tela()
    const antes = recorteDoJogador(floresta([fogo('perto', HEROI.x + 2 * GRID, HEROI.y)]))
    particulas.atualizar(antes.id, particulasDoJogador(antes))
    bater(QUADROS)
    expect(sprites(particulas.camada).length).toBeGreaterThan(0)
    // A cena nova não tem partículas.
    particulas.atualizar('outra-cena', null)
    expect(sprites(particulas.camada)).toEqual([])
    particulas.destruir()
  })
})
