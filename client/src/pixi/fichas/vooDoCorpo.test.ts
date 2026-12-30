/**
 * O VEÍCULO NO AR, NA TELA (30/12/2026): o gráfico do movimento, amostrado a cada 0,1 s sem pintar nada. A hélice gira, para e volta ao
 * contrário pela chave dela; a sombra se afasta e fica mais rala com a altura; parado no ar só o desenho balança; e com menos movimento tudo
 * vai para o lugar de uma vez e o relógio fica livre.
 */
import { Container, Graphics, Sprite, Texture, TextureSource } from 'pixi.js'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { criarMovel } from '../../lib/mobilia'
import { TIPOS_QUE_VOAM, comMudancaNaForma, type TipoQueVoa } from '../../lib/mobilia/dirigivel'
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { createTokenTurns } from '../../player/tokenTurn'
import { movelQueMexe, vaporDoMovel } from '../../texturas/meioTermo/moveis/pecasQueMexem'
import type { EfeitoDaPeca, NomeDoEfeito } from '../../types/mapa/objetos'
import type { Token } from '../../types/map'
import { carregarMoveisDoMeioTermo, trocarCarregadorDoRasterNoTeste, type ModuloDoRaster } from '../drawPropSilhouettes'
import { sincronizarCorpo, type CorpoNaTela } from './corpoDoVeiculo'

const G = 50
const PASSO_MS = 100

/** O módulo dos móveis sem as imagens: o que anda não depende delas. */
const SEM_IMAGENS = {
  movelQueMexe,
  vaporDoMovel,
  desvioDaSombraDaPeca: () => null,
  subidaDoVaporNaTresQuartos: () => 0,
  parteParadaDoMovel: () => 'parada',
  manchaDoMovel: () => null,
  rasterDosMoveis: () => ({ abrirPassada: () => {}, fecharPassada: () => {}, imagemParaDesenhar: () => null, soltarDono: () => {}, marcarColada: () => {} }),
} as unknown as ModuloDoRaster // as: só o que a tela pede dele

type Efeitos = Partial<Record<NomeDoEfeito, EfeitoDaPeca>>

const dirigivel = (altura: number, efeitos?: Efeitos): Token => ({
  id: 'v', characterId: null, name: 'Aurora', x: 300, y: 300, size: 7, image: null, rotation: 90,
  ...(altura === 0 ? {} : { movimento: { altura } }),
  corpo: { objeto: { id: 'o', src: '', x: 0, y: 0, width: 7 * G, height: 3.5 * G, linkedMapPath: null, mobilia: 'dirigivelPequeno', ...(efeitos === undefined ? {} : { efeitos }) } },
})

interface Quadro { readonly t: number; readonly helice: number; readonly sombra: { x: number; y: number; alfa: number }; readonly desenho: { x: number; y: number } }

function naMesa(imagem?: () => Promise<Texture>) {
  const passos = new Set<() => void>()
  let menosMovimento = false
  let agora = 0
  const movimento = { ticker: { add: (f: () => void) => passos.add(f), remove: (f: () => void) => passos.delete(f) }, reducedMotion: () => menosMovimento, now: () => agora }
  const involucro = new Container({ x: 300, y: 300 })
  const anel = new Graphics()
  involucro.addChild(anel)
  let vista: CorpoNaTela | null = null
  const acha = (nome: string, em: Container = involucro): Container | null => em.getChildByLabel(nome, true)
  const quadro = (): Quadro => {
    const sombra = acha('sombra-do-voo')
    return {
      t: agora,
      // A primeira peça é a bandeira; as hélices vêm depois.
      helice: involucro.getChildrenByLabel('pivo:peca', true).at(-1)?.rotation ?? Number.NaN,
      sombra: { x: sombra?.x ?? 0, y: sombra?.y ?? 0, alfa: sombra?.visible === true ? (sombra.children[0]?.alpha ?? 0) : 0 },
      desenho: { x: vista?.desenho.x ?? 0, y: vista?.desenho.y ?? 0 },
    }
  }
  return {
    passos, involucro, quadro,
    por(token: Token): void {
      vista = sincronizarCorpo(vista, token, G, anel, { escala: 1, resolucao: 1, movimento: movimento as never, imagem }, { giros: createTokenTurns(), now: 0, animar: false }) // as: só o add e o remove
    },
    /** Deixa o tempo correr, um quadro a cada 0,1 s. */
    correr(ms: number): Quadro[] {
      return Array.from({ length: ms / PASSO_MS }, () => {
        agora += PASSO_MS
        for (const passo of [...passos]) passo()
        return quadro()
      })
    },
    pedirMenosMovimento(): void { menosMovimento = true },
  }
}

const passosDaHelice = (quadros: readonly Quadro[]): number[] => quadros.slice(1).map(({ helice }, i) => Math.atan2(Math.sin(helice - quadros[i].helice), Math.cos(helice - quadros[i].helice)))
const longe = ({ sombra }: Quadro): number => Math.hypot(sombra.x, sombra.y) / G

beforeEach(async () => {
  trocarCarregadorDoRasterNoTeste(() => Promise.resolve(SEM_IMAGENS))
  await carregarMoveisDoMeioTermo()
})
afterEach(() => trocarCarregadorDoRasterNoTeste(null))

it('a sombra se afasta e fica mais rala subindo, e volta para baixo dele no pouso; parado no ar só o desenho balança, e a ficha fica no lugar', () => {
  const mesa = naMesa()
  mesa.por(dirigivel(0))
  expect(mesa.quadro().sombra.alfa, 'pousado não há sombra solta').toBe(0)
  mesa.por(dirigivel(8))
  const subindo = mesa.correr(2000)
  expect(longe(subindo[0]), 'ela sai de baixo dele').toBeLessThan(0.3)
  for (const [i, q] of subindo.entries()) if (i > 0) expect(longe(q), `aos ${q.t} ms`).toBeGreaterThanOrEqual(longe(subindo[i - 1]))
  const noAlto = subindo.at(-1) ?? mesa.quadro()
  expect(longe(noAlto)).toBeGreaterThan(3)
  // Para o lado de toda sombra do mapa.
  expect(noAlto.sombra.x / noAlto.sombra.y).toBeCloseTo(DIRECAO_DA_SOMBRA.x / DIRECAO_DA_SOMBRA.y, 6)
  const aoLongoDe20s = mesa.correr(20_000)
  const balanco = aoLongoDe20s.map(({ desenho }) => Math.hypot(desenho.x, desenho.y) / G)
  expect([Math.max(...balanco) > 0.02, Math.max(...balanco) < 0.1]).toEqual([true, true])
  expect([mesa.involucro.x, mesa.involucro.y]).toEqual([300, 300])
  mesa.por(dirigivel(3))
  const noBaixo = mesa.correr(2000).at(-1) ?? mesa.quadro()
  expect(longe(noBaixo)).toBeLessThan(longe(noAlto) / 2)
  expect(noBaixo.sombra.alfa).toBeGreaterThan(noAlto.sombra.alfa)
  mesa.por(dirigivel(0))
  const pousado = mesa.correr(2000).at(-1) ?? mesa.quadro()
  expect([longe(pousado), pousado.sombra.alfa, pousado.desenho.x, pousado.desenho.y].map(Math.abs)).toEqual([0, 0, 0, 0])
})

it('a hélice gira, anda ao contrário, corre mais e para pelas chaves; com menos movimento nada anda, a sombra já está no lugar e o relógio fica livre', () => {
  const comHelice = (giro?: EfeitoDaPeca): number[] => {
    const mesa = naMesa()
    mesa.por(dirigivel(8, giro === undefined ? undefined : { giro }))
    mesa.correr(2000)
    return passosDaHelice(mesa.correr(1000))
  }
  const [normal, aoContrario, depressa, desligada] = [comHelice(), comHelice({ aoContrario: true }), comHelice({ valor: 1.5 }), comHelice({ desligado: true })]
  const sentido = Math.sign(normal[0])
  expect(normal.every((passo) => passo * sentido > 0.05), 'gira sempre para o mesmo lado').toBe(true)
  expect(aoContrario.every((passo) => passo * sentido < -0.05)).toBe(true)
  expect(Math.abs(depressa[0])).toBeGreaterThan(Math.abs(normal[0]) * 1.2)
  expect(desligada.every((passo) => passo === 0)).toBe(true)

  // No chão e com tudo desligado, ninguém segura o relógio.
  const quieta = naMesa()
  quieta.por(dirigivel(0, { giro: { desligado: true }, vapor: { desligado: true }, bandeira: { desligado: true } }))
  quieta.correr(200)
  expect(quieta.passos.size).toBe(0)

  const calma = naMesa()
  calma.pedirMenosMovimento()
  calma.por(dirigivel(0))
  calma.por(dirigivel(8))
  const deUmaVez = calma.quadro()
  expect(longe(deUmaVez)).toBeGreaterThan(3)
  expect([deUmaVez.helice, deUmaVez.desenho.x, deUmaVez.desenho.y].map(Math.abs)).toEqual([0, 0, 0])
  expect(calma.passos.size).toBe(0)

  // A ficha saiu do mapa: quem tira destrói o invólucro inteiro.
  const saiu = naMesa()
  saiu.por(dirigivel(8))
  expect(saiu.passos.size).toBeGreaterThan(0)
  saiu.involucro.destroy({ children: true })
  expect(saiu.passos.size).toBe(0)
})

it('a imagem do mestre ocupa todo lugar do emblema: o balão, as velas, os dois balões do de carga, as asas do planador e a bandeira', async () => {
  const arquivo = new Texture({ source: new TextureSource({ width: 100, height: 80 }) })
  /** O meio de cada disco que aparece, em casas, com a peça olhando para a direita. */
  const discos = async (tipo: TipoQueVoa, emblema: 'imagem' | 'rosa'): Promise<{ x: number; y: number }[]> => {
    const parado = criarMovel(tipo, { x: 0, y: 0 }, G, 'o')
    const objeto = { ...parado, mobiliaForma: comMudancaNaForma(parado, { emblema }), mobiliaImagem: { midia: `midia:${'ef'.repeat(32)}.webp`, fx: 0.5, fy: 0.5, zoom: 1 } }
    const mesa = naMesa(() => Promise.resolve(arquivo))
    mesa.por({ ...dirigivel(8), size: Math.max(objeto.width, objeto.height) / G, corpo: { objeto } })
    await Promise.resolve()
    const postos: { x: number; y: number }[] = []
    const olhar = (no: Container): void => {
      if (no instanceof Sprite && no.visible && no.texture.frame.width > 1) postos.push({ x: no.x / G, y: no.y / G })
      no.children.forEach(olhar)
    }
    olhar(mesa.involucro)
    mesa.involucro.destroy({ children: true })
    return postos
  }
  const quantos: Partial<Record<TipoQueVoa, number>> = {}
  for (const tipo of TIPOS_QUE_VOAM) {
    quantos[tipo] = (await discos(tipo, 'imagem')).length
    expect(await discos(tipo, 'rosa'), `${tipo}: com um emblema de fábrica ela fica guardada`).toEqual([])
  }
  expect(quantos).toEqual({ dirigivelDeGomos: 4, dirigivelPequeno: 2, dirigivelDeCarga: 3, dirigivelDeGuerra: 2, balaoDeCesto: 2, planadorAVapor: 2 })
  // Uma em cada asa.
  const [umaAsa, outraAsa] = await discos('planadorAVapor', 'imagem')
  expect([umaAsa.x - outraAsa.x, umaAsa.y + outraAsa.y].map((casas) => Math.abs(casas) < 0.01)).toEqual([true, true])
  expect(Math.abs(umaAsa.y - outraAsa.y)).toBeGreaterThan(2)
})
