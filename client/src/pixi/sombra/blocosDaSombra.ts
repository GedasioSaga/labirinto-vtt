/**
 * A SOMBRA EM BLOCOS (22/12/2026, itens 1 e 2): o mapa em blocos de 8 casas presos ao MUNDO, cada um uma imagem pronta
 * (`pinturaDoBloco.ts`). Andar com a câmera e dar zoom não custam nada; mexer num móvel refaz só os blocos que a sombra
 * dele toca. Há um conjunto de blocos para a sombra do pé e outro para a do sol (`sombraDoChao.ts` os junta).
 *
 * São três saídas: `no` fica no chão, embaixo de carimbo, móvel e parede; `noTapete` mora por cima dos tapetes, que são
 * objetos e cobririam a primeira, e só pinta dentro deles; `deBaixo` só tem o que pintar quando o mestre põe a parede (ou
 * o móvel) numa camada desenhada abaixo da sombra (`lugarDaPeca.ts`), e vai para baixo dela. Em toda saída a sombra
 * contorna o corpo de quem não a cobre: o topo da parede nunca escurece.
 */
import { BufferImageSource, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { COR_DA_SOMBRA } from '../../lib/sombra'
import { mesmoSol } from '../../regras/sombra/sol'
import type { Vista } from '../mapaDeLuz'
import type { MedidasDasSombras } from './medidas'
import { assinarSilhuetas, type PecaComPe, type PecasDaCena } from './pecasDaSombra'
import {
  alcanceDaSombra, BEIRADA, ladoEmPx, pinturaVazia, pintarPedaco,
  type CaixaDoPe, type Contornos, type PedidoDoBloco, type Pedaco, type PeNoChao, type TracoDaSombra,
} from './pinturaDoBloco'

/** Um bloco, em casas. */
const LADO = 8
/** A nitidez de perto e a de longe, em px por casa: a sombra é macia, e a placa de vídeo completa o resto. */
const NITIDEZ_DE_PERTO = 24
const NITIDEZ_DE_LONGE = 12
/** O mapa grande inteiro na tela são centenas de blocos: cada um com um quarto dos px, a sombra chega bem antes. */
const NITIDEZ_DO_MAPA_INTEIRO = 6
/** Abaixo disto na tela (px por casa), a de longe basta. */
const CASA_PEQUENA_NA_TELA = 16
/** E abaixo disto, a do mapa inteiro. */
const CASA_MINUSCULA_NA_TELA = 8
/** Arrastando um móvel, o bloco dele se refaz no máximo a cada tanto. */
const DESCANSO_DO_BLOCO_MS = 60
/** O bloco inteiro sai em 2 x 2 pedaços, para caber no quadro; o que muda perto de um móvel sai num só, do tamanho dele. */
const PEDACOS_POR_LADO = 2
/** Os contornos dos móveis saem um a um: passou disto além da hora, os que faltam ficam para o próximo quadro. */
const TOLERANCIA_DOS_CONTORNOS_MS = 2
/** Saíram ao menos estas peças do lugar de uma vez: foi um lugar inteiro que mudou de canto ou girou, e não um móvel na mão. */
const MUDANCA_GRANDE = 12
/** O tanto de blocos guardados; passou, solta os que estão fora da tela. */
const TETO_DE_BLOCOS = 260

export interface CenaDosBlocos {
  /** Mudou = outro mapa, outro piso ou outro jeito de desenhar: nada se aproveita. */
  readonly chave: string
  /** A mesma peça enquanto nada nela muda: é por ela que se sabe o que refazer. */
  readonly pecas: PecasDaCena
  readonly grid: number
  /** Em casas. */
  readonly larguraDoMapa: number
  readonly alturaDoMapa: number
  readonly traco: TracoDaSombra
  /** De 0 a 1. */
  readonly forca: number
}

export interface BlocosDaSombra {
  readonly no: Container
  readonly noTapete: Container
  readonly deBaixo: Container
  /** Troca a cena; barato quando nada mudou. `null` = sem sombra. */
  definir(cena: CenaDosBlocos | null): void
  /** Pinta o que falta à vista até gastar `orcamentoMs`. `true` = ficou coisa para o próximo quadro. */
  pintar(vista: Vista, orcamentoMs: number): boolean
  /** Quanto da força aparece, de 0 a 1: a sombra que chega e a que sai se cruzam. */
  esmaecer(quanto: number): void
  /** Algum tapete à vista recebe sombra? Sem ele, `noTapete` não precisa estar em cena. */
  temTapete(): boolean
  destruir(): void
}

/** Uma das imagens do bloco: os px dela e, se escurece algo, o que está na tela. */
interface Saida {
  pixels: Uint8Array | null
  sprite: Sprite | null
}

interface Bloco {
  readonly coluna: number
  readonly linha: number
  readonly chao: Saida
  readonly tapete: Saida
  readonly deBaixo: Saida
  /** A nitidez da imagem; 0 = nunca pintado. */
  nitidez: number
  /** Falta pintar, em px da imagem. A tela só troca quando a lista esvazia: nunca se vê meio bloco. */
  pendentes: Pedaco[]
  pintadoEm: number
}

interface DaVista {
  readonly c0: number
  readonly l0: number
  readonly c1: number
  readonly l1: number
}

interface PeDaPeca {
  readonly peca: PecaComPe
  readonly pe: PeNoChao
}

/** A nitidez que o zoom pede, em px por casa. */
function nitidezNaTela(casaNaTela: number): number {
  if (casaNaTela < CASA_MINUSCULA_NA_TELA) return NITIDEZ_DO_MAPA_INTEIRO
  return casaNaTela < CASA_PEQUENA_NA_TELA ? NITIDEZ_DE_LONGE : NITIDEZ_DE_PERTO
}

const cruza = (a: CaixaDoPe, x0: number, y0: number, x1: number, y1: number): boolean => a.x1 > x0 && a.x0 < x1 && a.y1 > y0 && a.y0 < y1

/** Cada bloco que a caixa toca. `lado` = o do bloco, em px do mundo. */
function porBloco(caixa: CaixaDoPe, lado: number, fazer: (coluna: number, linha: number) => void): void {
  for (let l = Math.floor(caixa.y0 / lado); l <= Math.floor(caixa.y1 / lado); l += 1) for (let c = Math.floor(caixa.x0 / lado); c <= Math.floor(caixa.x1 / lado); c += 1) fazer(c, l)
}

/** O traço que não escurece nada: a faixa sem largura, o sol sem comprimento. */
const tracoVazio = (traco: TracoDaSombra): boolean => (traco.tipo === 'pe' ? traco.largura : traco.sol.comprimento) <= 0

function mesmoTraco(a: TracoDaSombra, b: TracoDaSombra): boolean {
  if (a.tipo === 'pe') return b.tipo === 'pe' && a.largura === b.largura
  // A força do sol é só a opacidade da camada: não refaz bloco.
  return b.tipo === 'sol' && mesmoSol(a.sol, { ...b.sol, forca: a.sol.forca })
}

interface GrupoDeTapetes {
  readonly soEm: Contornos[]
  readonly sobEles: ReadonlySet<PecaComPe>
}

/** Os tapetes juntos pelas paredes que passam por baixo deles, e que por isso não os escurecem: quase sempre um grupo só. */
function porQuemNaoOEscurece(tapetes: readonly PecaComPe[], pes: readonly PeDaPeca[], grid: number): GrupoDeTapetes[] {
  const grupos = new Map<string, GrupoDeTapetes>()
  for (const tapete of tapetes) {
    const { contornos } = tapete.pe()
    const sobEle = pes.map(({ peca }, i) => ({ peca, i })).filter(({ peca }) => peca.passaSob(contornos, grid))
    const chave = sobEle.map(({ i }) => i).join(',')
    const grupo = grupos.get(chave)
    if (grupo === undefined) grupos.set(chave, { soEm: [contornos], sobEles: new Set(sobEle.map(({ peca }) => peca)) })
    else grupo.soEm.push(contornos)
  }
  return [...grupos.values()]
}

function saida(nome: string): Container {
  const no = new Container()
  no.label = nome
  no.eventMode = 'none'
  no.interactiveChildren = false
  return no
}

export function criarBlocosDaSombra(nome: string, ctx: { readonly pedir: () => void; readonly medidas: MedidasDasSombras; readonly aoMedir?: () => void }): BlocosDaSombra {
  const no = saida(nome)
  const noTapete = saida(`${nome}NoTapete`)
  const deBaixo = saida(`${nome}DeBaixo`)
  const blocos = new Map<string, Bloco>()
  let cena: CenaDosBlocos | null = null
  /** Os blocos com imagem que esta camada já contou nas medidas. */
  let contados = 0
  let aparece = 1

  function soltarSprite(saida: Saida): void {
    if (saida.sprite === null) return
    const { texture } = saida.sprite
    ctx.medidas.bytes -= texture.source.width * texture.source.height * 4
    saida.sprite.destroy()
    texture.destroy(true)
    saida.sprite = null
  }

  function soltarBloco(chave: string, bloco: Bloco): void {
    soltarSprite(bloco.chao)
    soltarSprite(bloco.tapete)
    soltarSprite(bloco.deBaixo)
    blocos.delete(chave)
  }

  function esvaziar(): void {
    for (const [chave, bloco] of blocos) soltarBloco(chave, bloco)
    contar()
  }

  /** O bloco inteiro além da borda nova não se pinta mais (`blocosDaVista`): guardado, ficaria na tela com a sombra de antes. */
  function soltarAlemDaBorda({ larguraDoMapa, alturaDoMapa }: CenaDosBlocos): void {
    for (const [chave, bloco] of blocos) if (bloco.coluna * LADO >= larguraDoMapa || bloco.linha * LADO >= alturaDoMapa) soltarBloco(chave, bloco)
    contar()
  }

  function contar(): void {
    let comImagem = 0
    for (const bloco of blocos.values()) if (bloco.chao.sprite !== null || bloco.deBaixo.sprite !== null) comImagem += 1
    ctx.medidas.blocos += comImagem - contados
    contados = comImagem
    ctx.aoMedir?.()
  }

  function aplicarForca(): void {
    const alfa = cena === null ? 0 : cena.forca * aparece
    for (const dono of [no, noTapete, deBaixo]) {
      dono.alpha = alfa
      dono.visible = alfa > 0
    }
  }

  function sujarInteiro(bloco: Bloco): void {
    const n = ladoEmPx(LADO, bloco.nitidez)
    const meio = Math.ceil(n / PEDACOS_POR_LADO)
    bloco.pendentes = []
    for (let y = 0; y < n; y += meio) for (let x = 0; x < n; x += meio) bloco.pendentes.push({ x, y, w: Math.min(meio, n - x), h: Math.min(meio, n - y) })
  }

  /** Chegou desenho de móvel: o que tinha saído pela caixa se refaz pela silhueta. */
  const pararDeOuvir = assinarSilhuetas(() => {
    if (cena === null) return
    const daCena = cena
    const provisorias = [...daCena.pecas.comPe, ...daCena.pecas.tapetes].filter((p) => p.provisoria)
    if (provisorias.length === 0) return
    for (const peca of provisorias) sujar(peca, daCena)
    ctx.pedir()
  })

  /** Os blocos que alguma peça toca, contados uma vez por cena. O resto do mapa não tem o que pintar: num mapa de mil casas de lado, pôr os 14 mil na fila a cada quadro segurava a tela. */
  let comPeca: { readonly da: CenaDosBlocos; readonly blocos: ReadonlyMap<string, readonly [coluna: number, linha: number]> } | null = null
  function blocosComPeca(daCena: CenaDosBlocos): ReadonlyMap<string, readonly [coluna: number, linha: number]> {
    if (comPeca !== null && comPeca.da.pecas === daCena.pecas && comPeca.da.grid === daCena.grid && mesmoTraco(comPeca.da.traco, daCena.traco)) return comPeca.blocos
    const achados = new Map<string, readonly [number, number]>()
    const lado = LADO * daCena.grid
    const { comPe, tapetes, corpos, telhados } = daCena.pecas
    for (const lista of [comPe, tapetes, corpos, telhados]) for (const peca of lista) porBloco(alcanceDaSombra(peca.caixa, peca.altura, daCena.traco, daCena.grid), lado, (c, l) => achados.set(`${c}|${l}`, [c, l]))
    comPeca = { da: daCena, blocos: achados }
    return achados
  }

  /** Marca para refazer o que a sombra desta peça toca, bloco a bloco. */
  function sujar(peca: PecaComPe, daCena: CenaDosBlocos): void {
    const caixa = alcanceDaSombra(peca.caixa, peca.altura, daCena.traco, daCena.grid)
    porBloco(caixa, LADO * daCena.grid, (c, l) => {
      const bloco = blocos.get(`${c}|${l}`)
      if (bloco === undefined || bloco.nitidez === 0) return
      const escala = bloco.nitidez / daCena.grid
      const n = ladoEmPx(LADO, bloco.nitidez)
      const px = (mundo: number, casa: number): number => mundo * escala - casa * LADO * bloco.nitidez + BEIRADA
      const x = Math.max(0, Math.floor(px(caixa.x0, c)))
      const y = Math.max(0, Math.floor(px(caixa.y0, l)))
      const w = Math.min(n, Math.ceil(px(caixa.x1, c))) - x
      const h = Math.min(n, Math.ceil(px(caixa.y1, l))) - y
      if (w > 0 && h > 0) somarPedaco(bloco, { x, y, w, h }, n)
    })
  }

  /** Junta o pedaço novo aos que ele encosta (o móvel que andou um pouco: o lugar velho e o novo são um só). */
  function somarPedaco(bloco: Bloco, novo: Pedaco, n: number): void {
    let junto = novo
    const soltos: Pedaco[] = []
    for (const p of bloco.pendentes) {
      if (p.x > junto.x + junto.w || junto.x > p.x + p.w || p.y > junto.y + junto.h || junto.y > p.y + p.h) soltos.push(p)
      else {
        const x = Math.min(p.x, junto.x)
        const y = Math.min(p.y, junto.y)
        junto = { x, y, w: Math.max(p.x + p.w, junto.x + junto.w) - x, h: Math.max(p.y + p.h, junto.y + junto.h) - y }
      }
    }
    bloco.pendentes = [...soltos, junto]
    if (bloco.pendentes.reduce((soma, p) => soma + p.w * p.h, 0) > (n * n) / 2) sujarInteiro(bloco)
  }

  function sujarADiferenca(antes: ReadonlySet<PecaComPe>, depois: ReadonlySet<PecaComPe>, daCena: CenaDosBlocos): void {
    if (antes === depois) return
    for (const peca of antes) if (!depois.has(peca)) sujar(peca, daCena)
    for (const peca of depois) if (!antes.has(peca)) sujar(peca, daCena)
  }

  /**
   * O lugar inteiro que saiu dali leva a sombra junto com as peças: o bloco sem peça nenhuma se apaga já, e o que ainda tem alguma espera sem imagem
   * em vez de mostrar a de antes. Com um móvel só na mão nada pisca: a imagem de antes fica até a nova chegar.
   */
  function apagarOndeSaiu(antes: PecasDaCena, daCena: CenaDosBlocos): void {
    const comAlguma = blocosComPeca(daCena)
    for (const [chave, bloco] of blocos) if (!comAlguma.has(chave)) soltarBloco(chave, bloco)
    const lugarDe = ({ caixa: { x0, y0, x1, y1 } }: PecaComPe): string => `${x0}|${y0}|${x1}|${y1}`
    const sairam = [...antes.comPe].filter((p) => !daCena.pecas.comPe.has(p))
    if (sairam.length >= MUDANCA_GRANDE) {
      const ocupados = new Set([...daCena.pecas.comPe].map(lugarDe))
      if (sairam.filter((p) => !ocupados.has(lugarDe(p))).length >= MUDANCA_GRANDE) for (const bloco of blocos.values()) if (bloco.pendentes.length > 0) for (const s of [bloco.chao, bloco.tapete, bloco.deBaixo]) soltarSprite(s)
    }
    contar()
  }

  function definir(nova: CenaDosBlocos | null): void {
    const antes = cena
    cena = nova === null || nova.forca <= 0 || tracoVazio(nova.traco) ? null : nova
    aplicarForca()
    if (cena === null) {
      if (antes !== null) esvaziar()
      return
    }
    if (antes === null || antes.chave !== cena.chave || antes.grid !== cena.grid) {
      esvaziar()
      return
    }
    const mudouOTamanho = antes.larguraDoMapa !== cena.larguraDoMapa || antes.alturaDoMapa !== cena.alturaDoMapa
    if (mudouOTamanho) soltarAlemDaBorda(cena)
    if (mudouOTamanho || !mesmoTraco(antes.traco, cena.traco)) for (const bloco of blocos.values()) if (bloco.nitidez > 0) sujarInteiro(bloco)
    if (antes.pecas === cena.pecas) return
    sujarADiferenca(antes.pecas.comPe, cena.pecas.comPe, cena)
    sujarADiferenca(antes.pecas.tapetes, cena.pecas.tapetes, cena)
    sujarADiferenca(antes.pecas.corpos, cena.pecas.corpos, cena)
    if (cena.traco.tipo === 'sol') sujarADiferenca(antes.pecas.telhados, cena.pecas.telhados, cena)
    apagarOndeSaiu(antes.pecas, cena)
  }

  /** Põe na tela a imagem que acabou de ser pintada; a que não escurece nada não ocupa a placa de vídeo. */
  function mostrar(bloco: Bloco, saida: Saida, dono: Container, grid: number): void {
    const { pixels } = saida
    if (pixels === null || pinturaVazia(pixels)) {
      soltarSprite(saida)
      return
    }
    const n = ladoEmPx(LADO, bloco.nitidez)
    if (saida.sprite !== null && saida.sprite.texture.source.resource === pixels) {
      saida.sprite.texture.source.update()
      return
    }
    soltarSprite(saida)
    const source = new BufferImageSource({ resource: pixels, width: n, height: n, alphaMode: 'premultiplied-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge' })
    ctx.medidas.bytes += n * n * 4
    // A beirada fica fora do recorte: quem a lê é só o filtro da placa de vídeo, na emenda com o bloco vizinho.
    const sprite = new Sprite(new Texture({ source, frame: new Rectangle(BEIRADA, BEIRADA, n - 2 * BEIRADA, n - 2 * BEIRADA) }))
    sprite.tint = COR_DA_SOMBRA
    // Multiplica em vez de cobrir: a madeira escurece como madeira, e não vira cinza azulado.
    sprite.blendMode = 'multiply'
    sprite.position.set(bloco.coluna * LADO * grid, bloco.linha * LADO * grid)
    sprite.setSize(LADO * grid, LADO * grid)
    dono.addChild(sprite)
    saida.sprite = sprite
  }

  function pixelsDe(saida: Saida, n: number): Uint8Array {
    if (saida.pixels === null || saida.pixels.length !== n * n * 4) saida.pixels = new Uint8Array(n * n * 4)
    return saida.pixels
  }

  /**
   * Pinta os pedaços que faltam de um bloco, até a hora marcada (ao menos um passo). `false` = ficou para depois; o que
   * já foi feito (os contornos dos móveis, os pedaços prontos) não se perde.
   */
  function pintarUm(bloco: Bloco, daCena: CenaDosBlocos, ate: number): boolean {
    const { pecas, grid, traco, larguraDoMapa, alturaDoMapa } = daCena
    const { nitidez } = bloco
    const n = ladoEmPx(LADO, nitidez)
    const pedido = { coluna: bloco.coluna * LADO, linha: bloco.linha * LADO, lado: LADO, pxPorCasa: nitidez, grid, larguraDoMapa, alturaDoMapa, traco }
    const { medidas } = ctx
    for (let feitos = 0; bloco.pendentes.length > 0; feitos += 1) {
      const inicio = performance.now()
      if (feitos > 0 && inicio > ate) return false
      const pedaco = bloco.pendentes[0]
      const x0 = (pedido.coluna + (pedaco.x - BEIRADA) / nitidez) * grid
      const y0 = (pedido.linha + (pedaco.y - BEIRADA) / nitidez) * grid
      const x1 = x0 + (pedaco.w / nitidez) * grid
      const y1 = y0 + (pedaco.h / nitidez) * grid
      const pes: PeDaPeca[] = []
      for (const peca of pecas.comPe) {
        if (!cruza(alcanceDaSombra(peca.caixa, peca.altura, traco, grid), x0, y0, x1, y1)) continue
        pes.push({ peca, pe: peca.pe() })
        if (performance.now() > ate + TOLERANCIA_DOS_CONTORNOS_MS) return false
      }
      const telhados = traco.tipo === 'pe' ? [] : [...pecas.telhados].filter((p) => cruza(alcanceDaSombra(p.caixa, p.altura, traco, grid), x0, y0, x1, y1)).map((p) => p.pe())
      const aqui = (lista: ReadonlySet<PecaComPe>): PecaComPe[] => [...lista].filter((p) => cruza(p.caixa, x0, y0, x1, y1))
      const corpos = aqui(pecas.corpos)
      const osQueDeixamVer = corpos.filter((p) => p.translucida).flatMap((p) => p.corpo())
      // Pedaço sem sombra nenhuma (quase o mapa todo): só apaga a que havia, sem criar a imagem do bloco.
      if (pes.length === 0 && telhados.length === 0) limpar(bloco.chao, pedido, pedaco, n)
      else pintar(bloco.chao, { ...pedido, pes: pes.filter((p) => !p.peca.deBaixo).map((p) => p.pe), telhados, fora: corpos.flatMap((p) => p.corpo()) }, pedaco, n)
      if (corpos.some((p) => p.deBaixo) || pes.some((p) => p.peca.deBaixo)) {
        // Todos os pés, e só o que passa do que a do chão já pintou: no canto das duas, a tela junta as duas saídas.
        pintar(bloco.deBaixo, { ...pedido, pes: pes.map((p) => p.pe), fora: osQueDeixamVer, menos: pixelsDe(bloco.chao, n) }, pedaco, n)
      } else limpar(bloco.deBaixo, pedido, pedaco, n)
      const tapetes = porQuemNaoOEscurece(aqui(pecas.tapetes), pes, grid)
      // O tapete que saiu daqui leva a sombra que caía nele.
      if (tapetes.length === 0) limpar(bloco.tapete, pedido, pedaco, n)
      tapetes.forEach(({ soEm, sobEles }, i) => {
        const quemEscurece = pes.filter((p) => !p.peca.doChao && !sobEles.has(p.peca))
        pintar(bloco.tapete, { ...pedido, pes: quemEscurece.map((p) => p.pe), telhados, soEm, fora: osQueDeixamVer, junta: i > 0 }, pedaco, n)
      })
      bloco.pendentes.shift()
      medidas.refeitos += 1
      medidas.ultimoMs = performance.now() - inicio
      medidas.maiorMs = Math.max(medidas.maiorMs, medidas.ultimoMs)
    }
    mostrar(bloco, bloco.chao, no, grid)
    mostrar(bloco, bloco.tapete, noTapete, grid)
    mostrar(bloco, bloco.deBaixo, deBaixo, grid)
    bloco.pintadoEm = performance.now()
    return true
  }

  function pintar(saida: Saida, pedido: PedidoDoBloco, pedaco: Pedaco, n: number): void {
    pintarPedaco(pedido, pedaco, pixelsDe(saida, n))
  }

  function limpar(saida: Saida, pedido: Omit<PedidoDoBloco, 'pes'>, pedaco: Pedaco, n: number): void {
    if (saida.pixels !== null) pintar(saida, { ...pedido, pes: [] }, pedaco, n)
  }

  function blocosDaVista(vista: Vista, daCena: CenaDosBlocos): DaVista {
    const lado = LADO * daCena.grid
    const escala = vista.escala > 0 && Number.isFinite(vista.escala) ? vista.escala : 1
    const x0 = -vista.x / escala
    const y0 = -vista.y / escala
    const ultimaColuna = Math.ceil(daCena.larguraDoMapa / LADO) - 1
    const ultimaLinha = Math.ceil(daCena.alturaDoMapa / LADO) - 1
    return {
      c0: Math.max(0, Math.floor(x0 / lado)),
      l0: Math.max(0, Math.floor(y0 / lado)),
      c1: Math.min(ultimaColuna, Math.floor((x0 + vista.largura / escala) / lado)),
      l1: Math.min(ultimaLinha, Math.floor((y0 + vista.altura / escala) / lado)),
    }
  }

  function podar({ c0, l0, c1, l1 }: DaVista): void {
    if (blocos.size <= TETO_DE_BLOCOS) return
    for (const [chave, bloco] of blocos) {
      if (bloco.coluna >= c0 && bloco.coluna <= c1 && bloco.linha >= l0 && bloco.linha <= l1) continue
      soltarBloco(chave, bloco)
      if (blocos.size <= TETO_DE_BLOCOS) return
    }
  }

  return {
    no,
    noTapete,
    deBaixo,
    definir,
    pintar(vista, orcamentoMs) {
      if (cena === null) return false
      const daVista = blocosDaVista(vista, cena)
      const nitidez = nitidezNaTela(vista.escala * cena.grid)
      const inicio = performance.now()
      const aVista = (c: number, l: number): boolean => c >= daVista.c0 && c <= daVista.c1 && l >= daVista.l0 && l <= daVista.l1
      for (const [chave, [coluna, linha]] of blocosComPeca(cena)) {
        if (aVista(coluna, linha) && !blocos.has(chave)) blocos.set(chave, { coluna, linha, chao: { pixels: null, sprite: null }, tapete: { pixels: null, sprite: null }, deBaixo: { pixels: null, sprite: null }, nitidez: 0, pendentes: [], pintadoEm: -Infinity })
      }
      const fila: Bloco[] = []
      for (const bloco of blocos.values()) {
        if (!aVista(bloco.coluna, bloco.linha)) continue
        if (bloco.nitidez < nitidez) {
          bloco.nitidez = nitidez
          sujarInteiro(bloco)
        }
        if (bloco.pendentes.length > 0) fila.push(bloco)
      }
      if (fila.length === 0) return false
      // Primeiro o que ainda não tem nada, do meio da tela para fora; depois o que está velho há mais tempo.
      const meioC = (daVista.c0 + daVista.c1) / 2
      const meioL = (daVista.l0 + daVista.l1) / 2
      const doMeio = (b: Bloco): number => Math.hypot(b.coluna - meioC, b.linha - meioL)
      fila.sort((a, b) => (a.pintadoEm === b.pintadoEm ? doMeio(a) - doMeio(b) : a.pintadoEm - b.pintadoEm))
      let faltou = false
      let pintou = false
      let comecou = false
      for (const bloco of fila) {
        const agora = performance.now()
        // Acabou a hora: para aqui. Um passo em cada um dos blocos que faltam custava 100 ms no mapa grande inteiro na tela.
        if (comecou && agora - inicio > orcamentoMs) {
          faltou = true
          break
        }
        if (Number.isFinite(orcamentoMs) && agora - bloco.pintadoEm < DESCANSO_DO_BLOCO_MS) {
          faltou = true
          continue
        }
        comecou = true
        if (pintarUm(bloco, cena, inicio + orcamentoMs)) pintou = true
        else faltou = true
      }
      podar(daVista)
      if (pintou) contar()
      return faltou
    },
    esmaecer(quanto) {
      if (quanto === aparece) return
      aparece = quanto
      aplicarForca()
    },
    temTapete: () => noTapete.children.length > 0,
    destruir() {
      pararDeOuvir()
      esvaziar()
      for (const dono of [no, noTapete, deBaixo]) if (!dono.destroyed) dono.destroy({ children: true })
    },
  }
}
