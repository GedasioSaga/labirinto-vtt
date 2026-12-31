import { Container, Graphics, GraphicsContext, Sprite, Texture } from 'pixi.js'
import type { NomeDoEfeito, Prop } from '../../types/mapa/objetos'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { rotationToRadians } from '../../lib/itemTransform'
import { efeitoEmVigor, parteDoEfeito } from '../../lib/mobilia/efeitosDaPeca'
import type { PontoDoEfeito } from '../../lib/mobilia/doEfeito/tabela'
import { lugarNaPeca } from '../../lib/mobilia/letreiros'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { giroDaImagem } from '../moveis/chaveDoMovel'
import { CLARAO, HALO_DA_LAMPADA, texturaRedonda } from '../luzesQueAndam'
import { criarFormasDaLabareda, criarLabareda, type FormasDaLabareda, type Labareda } from './labareda'

/**
 * O NÓ DA MÁQUINA (29/12/2026, `lib/mobilia/efeitosDaPeca.ts`): junta num nó só as peças que giram e o vapor (`pixi/pecasQueMexem.ts`) e, por
 * cima, o que acende nela: a fornalha, a luz de janela e a faísca. Um nó por objeto, no relógio e na camada das chamas
 * (`chamasDasFogueiras.ts` cuida do relógio, do "menos movimento", da névoa e da tela do jogador):
 *
 *   nó
 *     ├ as peças e o vapor, no lugar e no giro deles
 *     └ luzes (no meio do objeto, gira com ele; no holofote, com a cabeça)
 *
 * SEM PISCAR: a fornalha respira devagar, a janela fica parada, e a faísca salta no máximo 1,4 vez por segundo em cada ponta. Com "menos
 * movimento" a fornalha fica acesa por igual e a faísca não salta: sobra o brilho fraco da ponta.
 *
 * O FOGO dos destroços (30/12/2026) respira como a fornalha e põe a labareda (`labareda.ts`) por cima, em pé na tela em qualquer giro.
 */

type QueAcende = Extract<NomeDoEfeito, 'fornalha' | 'janela' | 'faisca' | 'fogo'>
const QUE_ACENDEM: readonly QueAcende[] = ['fornalha', 'janela', 'faisca', 'fogo']

const COR: Readonly<Record<QueAcende, { readonly clarao: number; readonly miolo: number }>> = {
  fornalha: { clarao: 0xff9a3c, miolo: 0xffe2a0 },
  janela: { clarao: 0xffcf7a, miolo: 0xfff0c4 },
  faisca: { clarao: 0x9fd2ff, miolo: 0xeaf7ff },
  fogo: { clarao: 0xf08a3a, miolo: 0xffd08a },
}
/** O claro do clarão e do miolo no auge, na força de fábrica. */
const ALFA: Readonly<Record<QueAcende, readonly [number, number]>> = { fornalha: [0.62, 0.8], janela: [0.5, 0.62], faisca: [0.7, 0.9], fogo: [0.55, 0.5] }
/** A labareda tem esta altura, em raios do clarão. */
const ALTURA_DA_LABAREDA = 1.6
/** O miolo tem este tanto do raio do clarão. */
const MIOLO = 0.46
/** De uma faísca à seguinte na força cheia, e quanto uma dura. */
const ENTRE_FAISCAS_MS = 720
const FAISCA_MS = 260
/** O brilho da ponta entre uma faísca e outra. */
const PONTA_ACESA = 0.16
const RAIOS_DA_FAISCA = 3

/** O claro da fornalha: duas ondas lentas somadas, nunca abaixo de 0,72. */
export function claroDaFornalha(tempoMs: number, fase: number): number {
  const volta = 2 * Math.PI
  return 0.86 + 0.09 * Math.sin(volta * (tempoMs / 1900 + fase)) + 0.05 * Math.sin(volta * (tempoMs / 830 + fase * 3))
}

/** O PULSO do gerador central: o clarão inteiro sobe e desce, da metade ao cheio, uma vez a cada tanto. Sem degrau: é uma onda só. */
const PULSO_MS = 3200
export const claroDoPulso = (tempoMs: number, fase: number): number => 0.75 - 0.25 * Math.cos(2 * Math.PI * (tempoMs / PULSO_MS + fase))

/** A faísca da ponta `i` no instante: qual ela é (o sorteio do desenho) e o claro dela, de 0 a 1. `forca` de 0 a 1 = de quanto em quanto ela salta. */
export function faiscaDaPonta(i: number, quantas: number, tempoMs: number, fase: number, forca: number): { qual: number; claro: number } {
  const periodo = ENTRE_FAISCAS_MS / Math.max(0.1, forca)
  const conta = tempoMs / periodo + fase + i / quantas
  const qual = Math.floor(conta)
  const passou = (conta - qual) * periodo
  return { qual, claro: passou >= FAISCA_MS ? 0 : (1 - passou / FAISCA_MS) ** 1.4 }
}

/** Um número fixo de 0 a 1 para o sorteio `n`. */
const sorteio = (n: number): number => ((Math.imul(n + 7, 0x9e3779b1) >>> 10) & 1023) / 1024

interface Aceso {
  readonly efeito: QueAcende
  readonly ponto: PontoDoEfeito
  readonly clarao: Sprite
  readonly miolo: Sprite
  readonly raio: Graphics | null
  readonly labareda: Labareda | null
  /** A altura da labareda, em px do mapa. */
  altura: number
}

/** A peça que leva a lente: o giro dela, lido a cada quadro, e se ela anda agora. `null` = as luzes não giram com nada. */
export interface GiroDaCabeca {
  readonly deAgora: () => number
  readonly anda: boolean
}

interface LuzDaMaquina {
  readonly no: Container
  readonly luzes: Container
  /** As labaredas, no meio do objeto e sem o giro dele. */
  readonly chamas: Container
  readonly acesos: Aceso[]
  chave: string
  partes: Readonly<Record<QueAcende, number>>
  forcaDaFaisca: number
  /** A fornalha desta versão pulsa, em vez de respirar. */
  pulsa: boolean
  readonly fase: number
  giro: GiroDaCabeca | null
  rotacao: number
}

type PropDaMaquina = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVersao' | 'efeitos' | 'mobiliaTresQuartos' | 'mobiliaVista'>

export interface LuzesDasMaquinas {
  /** O nó com as peças (`null` = nenhuma) e as luzes do objeto; `null` = nada a mostrar. */
  juntar: (prop: PropDaMaquina, pecas: Container | null, giro: GiroDaCabeca | null, tempoMs: number, parada: boolean, sobe: boolean) => Container | null
  remover: (id: string) => void
  podar: (presentes: ReadonlySet<string>) => void
  /** Um quadro. `false` = nada aqui anda. */
  passo: (tempoMs: number) => boolean
  parar: () => void
  anda: () => boolean
  destruir: () => void
}

/** Três raios quebrados de comprimento 1, cada um com um galho: a faísca escolhe um e gira. */
function formasDoRaio(): GraphicsContext[] {
  return Array.from({ length: RAIOS_DA_FAISCA }, (_, k) => {
    const contexto = new GraphicsContext()
    const linha = (x0: number, y0: number, ang: number, longe: number, n: number): [number, number] => {
      contexto.moveTo(x0, y0)
      let [x, y] = [x0, y0]
      for (let i = 1; i <= 5; i += 1) {
        const torto = (sorteio(n * 13 + i) - 0.5) * 0.34 * (i === 5 ? 0.3 : 1)
        x = x0 + Math.cos(ang) * longe * (i / 5) - Math.sin(ang) * torto
        y = y0 + Math.sin(ang) * longe * (i / 5) + Math.cos(ang) * torto
        contexto.lineTo(x, y)
      }
      return [x, y]
    }
    for (const [largura, cor, alpha] of [[0.2, COR.faisca.clarao, 0.4], [0.07, COR.faisca.miolo, 1]] as const) {
      linha(0, 0, 0, 1, k)
      linha(0.4, 0, 0.8 * (k % 2 === 0 ? 1 : -1), 0.5, k + 20)
      contexto.stroke({ width: largura, color: cor, alpha, cap: 'round', join: 'round' })
    }
    return contexto
  })
}

const PARTES_APAGADAS: Readonly<Record<QueAcende, number>> = { fornalha: 0, janela: 0, faisca: 0, fogo: 0 }

export function criarLuzesDasMaquinas(faseDe: (id: string) => number): LuzesDasMaquinas {
  const nos = new Map<string, LuzDaMaquina>()
  let halo: Texture | null = null
  let clarao: Texture | null = null
  let raios: GraphicsContext[] | null = null
  let daLabareda: FormasDaLabareda | null = null

  function remover(id: string): void {
    const luz = nos.get(id)
    if (luz === undefined) return
    nos.delete(id)
    if (luz.no.destroyed) return
    // As peças são de quem as montou (`chamasDasFogueiras.ts`): saem daqui inteiras.
    for (const filho of [...luz.no.children]) if (filho !== luz.luzes && filho !== luz.chamas) luz.no.removeChild(filho)
    luz.no.destroy({ children: true })
  }

  function montar(luz: LuzDaMaquina, pontos: readonly (readonly [QueAcende, PontoDoEfeito])[]): void {
    for (const filho of [...luz.luzes.removeChildren(), ...luz.chamas.removeChildren()]) filho.destroy({ children: true })
    luz.acesos.length = 0
    halo ??= texturaRedonda(HALO_DA_LAMPADA)
    clarao ??= texturaRedonda(CLARAO)
    for (const [efeito, ponto] of pontos) {
      const cor = COR[efeito]
      const largo = new Sprite({ texture: clarao, anchor: 0.5, tint: cor.clarao })
      const miolo = new Sprite({ texture: clarao, anchor: 0.5, tint: cor.miolo })
      luz.luzes.addChild(largo, miolo)
      let raio: Graphics | null = null
      if (efeito === 'faisca') {
        raios ??= formasDoRaio()
        miolo.texture = halo
        raio = new Graphics(raios[0])
        luz.luzes.addChild(raio)
      }
      let labareda: Labareda | null = null
      if (efeito === 'fogo') {
        daLabareda ??= criarFormasDaLabareda()
        labareda = criarLabareda(daLabareda)
        luz.chamas.addChild(labareda.no)
      }
      luz.acesos.push({ efeito, ponto, clarao: largo, miolo, raio, labareda, altura: 0 })
    }
  }

  function acender(luz: LuzDaMaquina, tempoMs: number, parada: boolean): void {
    luz.luzes.rotation = luz.rotacao + (luz.giro?.deAgora() ?? 0)
    const faiscas = luz.acesos.filter(({ efeito }) => efeito === 'faisca').length
    let daFaisca = 0
    for (const [i, { efeito, clarao: largo, miolo, raio, labareda, altura }] of luz.acesos.entries()) {
      const parte = luz.partes[efeito]
      let claro = 1
      // Cada labareda no compasso dela: juntas, pareciam uma só.
      const fase = luz.fase + (labareda === null ? 0 : i * 0.29)
      if ((efeito === 'fornalha' || efeito === 'fogo') && !parada) claro = luz.pulsa && efeito === 'fornalha' ? claroDoPulso(tempoMs, fase) : claroDaFornalha(tempoMs, fase)
      labareda?.posar(altura, Math.min(1, parte), parada ? null : tempoMs, fase)
      if (efeito === 'faisca') {
        const { qual, claro: doSalto } = parada ? { qual: 0, claro: 0 } : faiscaDaPonta(daFaisca, faiscas, tempoMs, luz.fase, luz.forcaDaFaisca)
        daFaisca += 1
        claro = PONTA_ACESA + (1 - PONTA_ACESA) * doSalto
        if (raio !== null && raios !== null) {
          raio.context = raios[((qual % RAIOS_DA_FAISCA) + RAIOS_DA_FAISCA) % RAIOS_DA_FAISCA]
          raio.rotation = 2 * Math.PI * sorteio(qual * 5 + daFaisca)
          raio.alpha = Math.min(1, doSalto * 1.2 * parte)
        }
      }
      largo.alpha = Math.min(1, ALFA[efeito][0] * claro * parte)
      miolo.alpha = Math.min(1, ALFA[efeito][1] * claro * parte)
    }
  }

  const anda = (luz: LuzDaMaquina): boolean => luz.giro?.anda === true || luz.acesos.some(({ efeito }) => efeito !== 'janela')

  return {
    juntar(prop, pecas, giro, tempoMs, parada, sobe) {
      const partes = { ...PARTES_APAGADAS }
      const pontos: (readonly [QueAcende, PontoDoEfeito])[] = []
      for (const efeito of QUE_ACENDEM) {
        partes[efeito] = parteDoEfeito(prop, efeito)
        if (partes[efeito] > 0) for (const ponto of efeitoEmVigor(prop, efeito)?.doEfeito.pontos ?? []) pontos.push([efeito, ponto])
      }
      const temLugar = prop.width > 0 && prop.height > 0 && Number.isFinite(prop.x) && Number.isFinite(prop.y)
      if (prop.mobilia === undefined || !temLugar || (pecas === null && pontos.length === 0)) {
        remover(prop.id)
        return null
      }
      let luz = nos.get(prop.id)
      if (luz !== undefined && luz.no.destroyed) {
        nos.delete(prop.id)
        luz = undefined
      }
      if (luz === undefined) {
        const no = new Container({ label: 'maquina' })
        const luzes = new Container({ label: 'luzesDaMaquina' })
        no.eventMode = 'none'
        const chamas = new Container({ label: 'chamasDaMaquina' })
        no.addChild(luzes, chamas)
        luz = { no, luzes, chamas, acesos: [], chave: '', partes, forcaDaFaisca: 0, pulsa: false, fase: faseDe(prop.id), giro: null, rotacao: 0 }
        nos.set(prop.id, luz)
      }
      for (const filho of [...luz.no.children]) if (filho !== luz.luzes && filho !== luz.chamas && filho !== pecas) luz.no.removeChild(filho)
      if (pecas !== null && pecas.parent !== luz.no) luz.no.addChildAt(pecas, 0)
      const versao = normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)
      const chave = [prop.mobilia, versao, ...QUE_ACENDEM.map((efeito) => partes[efeito] > 0)].join('|')
      if (luz.chave !== chave) {
        montar(luz, pontos)
        luz.chave = chave
      }
      luz.partes = partes
      luz.forcaDaFaisca = efeitoEmVigor(prop, 'faisca')?.valor ?? 0
      luz.pulsa = efeitoEmVigor(prop, 'fornalha')?.doEfeito.pulsa === true
      const deFabrica = pegadaDeFabrica(prop.mobilia, versao, 1, 'frente', 'retangular')
      // A máquina cresce por igual dentro da pegada, e a luz vai com ela.
      const casa = Math.min(prop.width / deFabrica.width, prop.height / deFabrica.height)
      const pintado = giroDaImagem(prop)
      const doObjeto = rotationToRadians(prop.rotation)
      const [cos, sen] = [Math.cos(doObjeto), Math.sin(doObjeto)]
      for (const aceso of luz.acesos) {
        const { ponto, clarao: largo, miolo, raio } = aceso
        const { x, y, raio: r, alto, achata = 1 } = ponto
        const onde = lugarNaPeca([x, y, sobe ? alto : 0], casa, casa, pintado)
        for (const [sprite, tanto] of [[largo, 1], [miolo, MIOLO]] as const) {
          sprite.position.copyFrom(onde)
          sprite.setSize(2 * r * tanto * casa, 2 * r * tanto * achata * casa)
        }
        raio?.position.copyFrom(onde)
        raio?.scale.set(r * casa)
        aceso.altura = ALTURA_DA_LABAREDA * r * casa
        // O pé dela desce um pouco do ponto: o clarão fica no meio da labareda.
        aceso.labareda?.no.position.set(onde.x * cos - onde.y * sen, onde.x * sen + onde.y * cos + 0.3 * r * casa)
      }
      luz.luzes.position.set(prop.x, prop.y)
      luz.chamas.position.set(prop.x, prop.y)
      luz.rotacao = doObjeto
      luz.giro = luz.acesos.some(({ ponto }) => ponto.noGiro === true) ? giro : null
      acender(luz, tempoMs, parada)
      return luz.no
    },
    remover,
    podar(presentes) {
      for (const id of [...nos.keys()]) if (!presentes.has(id)) remover(id)
    },
    passo(tempoMs) {
      let andou = false
      for (const luz of nos.values()) {
        if (luz.no.destroyed || !anda(luz)) continue
        andou = true
        acender(luz, tempoMs, false)
      }
      return andou
    },
    parar() {
      for (const luz of nos.values()) if (!luz.no.destroyed) acender(luz, 0, true)
    },
    anda() {
      for (const luz of nos.values()) if (!luz.no.destroyed && anda(luz)) return true
      return false
    },
    destruir() {
      for (const id of [...nos.keys()]) remover(id)
      for (const textura of [halo, clarao]) if (textura !== null && textura !== Texture.WHITE) textura.destroy(true)
      for (const raio of raios ?? []) raio.destroy()
      daLabareda?.lingua.destroy()
      daLabareda?.fagulha.destroy()
      daLabareda = null
      halo = null
      clarao = null
      raios = null
    },
  }
}
