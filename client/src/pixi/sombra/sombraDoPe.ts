/**
 * A CAMADA DA SOMBRA DO PÉ (22/12/2026, item 1): o mapa em blocos de 8 casas presos ao MUNDO, cada um uma imagem pronta
 * (`pinturaDoBloco.ts`). Andar com a câmera e dar zoom não custam nada; mexer num móvel refaz só os blocos que a sombra
 * dele toca. A mesma peça serve ao editor, à tela da jogadora e à imagem exportada.
 *
 * São três saídas: `no` fica no chão, embaixo de carimbo, móvel e parede; `noTapete` mora por cima dos tapetes, que são
 * objetos e cobririam a primeira, e só pinta dentro deles; `deBaixo` só tem o que pintar quando o mestre põe a parede (ou
 * o móvel) numa camada desenhada abaixo da sombra (`lugarDaPeca.ts`), e vai para baixo dela. Em toda saída a sombra
 * contorna o corpo de quem não a cobre: o topo da parede nunca escurece.
 */
import { BufferImageSource, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { COR_DA_SOMBRA } from '../../lib/sombra'
import type { Prop, Wall } from '../../types/map'
import type { Vista } from '../mapaDeLuz'
import type { LugaresDaCena } from './lugarDaPeca'
import type { MedidasDasSombras } from './medidas'
import { assinarSilhuetas, carregarSilhuetas, criarLeitorDasPecas, tracoDaCena, type PecaComPe, type PecasDaCena } from './pecasDaSombra'
import { BEIRADA, ladoEmPx, pinturaVazia, pintarPedaco, type CaixaDoPe, type Contornos, type PedidoDoBloco, type Pedaco, type PeNoChao } from './pinturaDoBloco'

/** O amaciado leva a sombra um tico além da largura, em casas. */
const FOLGA_DO_AMACIADO = 0.1
/** Um bloco, em casas. */
const LADO = 8
/** A nitidez de perto e a de longe, em px por casa: a sombra é macia, e a placa de vídeo completa o resto. */
const NITIDEZ_DE_PERTO = 24
const NITIDEZ_DE_LONGE = 12
/** Abaixo disto na tela (px por casa), a de longe basta. */
const CASA_PEQUENA_NA_TELA = 16
/** Arrastando um móvel, o bloco dele se refaz no máximo a cada tanto. */
const DESCANSO_DO_BLOCO_MS = 60
/** O bloco inteiro sai em 2 x 2 pedaços, para caber no quadro; o que muda perto de um móvel sai num só, do tamanho dele. */
const PEDACOS_POR_LADO = 2
/** Os contornos dos móveis saem um a um: passou disto além da hora, os que faltam ficam para o próximo quadro. */
const TOLERANCIA_DOS_CONTORNOS_MS = 2
/** O tanto de blocos guardados; passou, solta os que estão fora da tela. */
const TETO_DE_BLOCOS = 260

export interface CenaDoPe {
  /** Mudou = outro mapa ou outro piso: nada se aproveita. */
  readonly chave: string
  readonly paredes: readonly Wall[]
  readonly objetos: readonly Prop[]
  /** A altura de cada um na pilha de camadas; a mesma referência enquanto nada muda. */
  readonly lugares: LugaresDaCena
  readonly grid: number
  /** Em casas. */
  readonly larguraDoMapa: number
  readonly alturaDoMapa: number
  /** A largura da faixa, em casas, e a força, de 0 a 1. */
  readonly largura: number
  readonly forca: number
}

export interface SombraDoPe {
  readonly no: Container
  readonly noTapete: Container
  readonly deBaixo: Container
  /** Troca a cena; barato quando nada mudou (compara as listas pela referência). `null` = sem sombra. */
  definir(cena: CenaDoPe | null): void
  /** Pinta o que falta à vista até gastar `orcamentoMs`. `true` = ficou coisa para o próximo quadro. */
  pintar(vista: Vista, orcamentoMs: number): boolean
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

const SEM_PECAS: PecasDaCena = { comPe: new Set(), tapetes: new Set(), corpos: new Set() }

const cruza = (a: CaixaDoPe, x0: number, y0: number, x1: number, y1: number): boolean => a.x1 > x0 && a.x0 < x1 && a.y1 > y0 && a.y0 < y1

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

export function criarSombraDoPe(ctx: { readonly pedir: () => void; readonly medidas: MedidasDasSombras; readonly aoMedir?: () => void }): SombraDoPe {
  const no = new Container()
  no.label = 'sombraDoPe'
  const noTapete = new Container()
  noTapete.label = 'sombraDoPeNoTapete'
  noTapete.eventMode = 'none'
  noTapete.interactiveChildren = false
  const deBaixo = new Container()
  deBaixo.label = 'sombraDoPeDeBaixo'
  deBaixo.eventMode = 'none'
  deBaixo.interactiveChildren = false
  const blocos = new Map<string, Bloco>()
  let ler = criarLeitorDasPecas()
  let cena: CenaDoPe | null = null
  let traco = ''
  let pecas = SEM_PECAS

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
    const provisorias = [...pecas.comPe, ...pecas.tapetes].filter((p) => p.provisoria)
    if (provisorias.length === 0) return
    for (const peca of provisorias) sujar(peca.caixa, daCena)
    ctx.pedir()
  })

  /** Marca para refazer o que a sombra desta caixa (px de mundo) toca, bloco a bloco. */
  function sujar(caixa: CaixaDoPe, daCena: CenaDoPe): void {
    const folga = (daCena.largura + FOLGA_DO_AMACIADO) * daCena.grid
    const lado = LADO * daCena.grid
    for (let l = Math.floor((caixa.y0 - folga) / lado); l <= Math.floor((caixa.y1 + folga) / lado); l += 1) {
      for (let c = Math.floor((caixa.x0 - folga) / lado); c <= Math.floor((caixa.x1 + folga) / lado); c += 1) {
        const bloco = blocos.get(`${c}|${l}`)
        if (bloco === undefined || bloco.nitidez === 0) continue
        const escala = bloco.nitidez / daCena.grid
        const n = ladoEmPx(LADO, bloco.nitidez)
        const px = (mundo: number, casa: number): number => mundo * escala - casa * LADO * bloco.nitidez + BEIRADA
        const x = Math.max(0, Math.floor(px(caixa.x0 - folga, c)))
        const y = Math.max(0, Math.floor(px(caixa.y0 - folga, l)))
        const w = Math.min(n, Math.ceil(px(caixa.x1 + folga, c))) - x
        const h = Math.min(n, Math.ceil(px(caixa.y1 + folga, l))) - y
        if (w > 0 && h > 0) somarPedaco(bloco, { x, y, w, h }, n)
      }
    }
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

  function sujarADiferenca(antes: ReadonlySet<PecaComPe>, depois: ReadonlySet<PecaComPe>, daCena: CenaDoPe): void {
    for (const peca of antes) if (!depois.has(peca)) sujar(peca.caixa, daCena)
    for (const peca of depois) if (!antes.has(peca)) sujar(peca.caixa, daCena)
  }

  function definir(nova: CenaDoPe | null): void {
    if (nova === null || nova.forca <= 0 || nova.largura <= 0) {
      if (cena !== null) {
        esvaziar()
        ler = criarLeitorDasPecas()
        pecas = SEM_PECAS
        ctx.medidas.blocos = 0
        ctx.aoMedir?.()
      }
      cena = null
      no.visible = false
      noTapete.visible = false
      deBaixo.visible = false
      return
    }
    const antes = cena
    cena = nova
    no.visible = true
    noTapete.visible = true
    deBaixo.visible = true
    no.alpha = nova.forca
    noTapete.alpha = nova.forca
    deBaixo.alpha = nova.forca
    const tracoDeAntes = traco
    traco = tracoDaCena(nova.grid)
    if (antes === null || antes.chave !== nova.chave || antes.grid !== nova.grid || traco !== tracoDeAntes) {
      esvaziar()
      // O contorno guardado é do desenho de antes: o mesmo móvel sai noutro com o estilo trocado.
      if (traco !== tracoDeAntes) ler = criarLeitorDasPecas()
      pecas = ler(nova.paredes, nova.objetos, nova.grid, nova.lugares)
      return
    }
    if (antes.largura !== nova.largura || antes.larguraDoMapa !== nova.larguraDoMapa || antes.alturaDoMapa !== nova.alturaDoMapa) for (const bloco of blocos.values()) if (bloco.nitidez > 0) sujarInteiro(bloco)
    if (antes.paredes === nova.paredes && antes.objetos === nova.objetos && antes.lugares === nova.lugares) return
    const agora = ler(nova.paredes, nova.objetos, nova.grid, nova.lugares)
    sujarADiferenca(pecas.comPe, agora.comPe, nova)
    sujarADiferenca(pecas.tapetes, agora.tapetes, nova)
    sujarADiferenca(pecas.corpos, agora.corpos, nova)
    pecas = agora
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
  function pintarUm(bloco: Bloco, daCena: CenaDoPe, ate: number): boolean {
    const { grid, largura, larguraDoMapa, alturaDoMapa } = daCena
    const { nitidez } = bloco
    const n = ladoEmPx(LADO, nitidez)
    const pedido = { coluna: bloco.coluna * LADO, linha: bloco.linha * LADO, lado: LADO, pxPorCasa: nitidez, grid, larguraDoMapa, alturaDoMapa, largura }
    const { medidas } = ctx
    for (let feitos = 0; bloco.pendentes.length > 0; feitos += 1) {
      const inicio = performance.now()
      if (feitos > 0 && inicio > ate) return false
      const pedaco = bloco.pendentes[0]
      const x0 = (pedido.coluna + (pedaco.x - BEIRADA) / nitidez) * grid
      const y0 = (pedido.linha + (pedaco.y - BEIRADA) / nitidez) * grid
      const x1 = x0 + (pedaco.w / nitidez) * grid
      const y1 = y0 + (pedaco.h / nitidez) * grid
      const folga = (largura + FOLGA_DO_AMACIADO) * grid
      const pes: PeDaPeca[] = []
      for (const peca of pecas.comPe) {
        if (!cruza(peca.caixa, x0 - folga, y0 - folga, x1 + folga, y1 + folga)) continue
        pes.push({ peca, pe: peca.pe() })
        if (performance.now() > ate + TOLERANCIA_DOS_CONTORNOS_MS) return false
      }
      const aqui = (lista: ReadonlySet<PecaComPe>): PecaComPe[] => [...lista].filter((p) => cruza(p.caixa, x0, y0, x1, y1))
      const corpos = aqui(pecas.corpos)
      const osQueDeixamVer = corpos.filter((p) => p.translucida).flatMap((p) => p.corpo())
      pintar(bloco.chao, { ...pedido, pes: pes.filter((p) => !p.peca.deBaixo).map((p) => p.pe), fora: corpos.flatMap((p) => p.corpo()) }, pedaco, n)
      if (corpos.some((p) => p.deBaixo) || pes.some((p) => p.peca.deBaixo)) {
        // Todos os pés, e só o que passa do que a do chão já pintou: no canto das duas, a tela junta as duas saídas.
        pintar(bloco.deBaixo, { ...pedido, pes: pes.map((p) => p.pe), fora: osQueDeixamVer, menos: pixelsDe(bloco.chao, n) }, pedaco, n)
      } else limpar(bloco.deBaixo, pedido, pedaco, n)
      const tapetes = porQuemNaoOEscurece(aqui(pecas.tapetes), pes, grid)
      // O tapete que saiu daqui leva a sombra que caía nele.
      if (tapetes.length === 0) limpar(bloco.tapete, pedido, pedaco, n)
      tapetes.forEach(({ soEm, sobEles }, i) => {
        const quemEscurece = pes.filter((p) => !p.peca.doChao && !sobEles.has(p.peca))
        pintar(bloco.tapete, { ...pedido, pes: quemEscurece.map((p) => p.pe), soEm, fora: osQueDeixamVer, junta: i > 0 }, pedaco, n)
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

  function blocosDaVista(vista: Vista, daCena: CenaDoPe): DaVista {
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
      // Pede o pacote dos móveis só quando há móvel com pé.
      if (cena.objetos.length > 0) carregarSilhuetas()
      const daVista = blocosDaVista(vista, cena)
      const nitidez = vista.escala * cena.grid < CASA_PEQUENA_NA_TELA ? NITIDEZ_DE_LONGE : NITIDEZ_DE_PERTO
      const inicio = performance.now()
      const fila: Bloco[] = []
      for (let l = daVista.l0; l <= daVista.l1; l += 1) {
        for (let c = daVista.c0; c <= daVista.c1; c += 1) {
          const chave = `${c}|${l}`
          let bloco = blocos.get(chave)
          if (bloco === undefined) {
            bloco = { coluna: c, linha: l, chao: { pixels: null, sprite: null }, tapete: { pixels: null, sprite: null }, deBaixo: { pixels: null, sprite: null }, nitidez: 0, pendentes: [], pintadoEm: -Infinity }
            blocos.set(chave, bloco)
          }
          if (bloco.nitidez < nitidez) {
            bloco.nitidez = nitidez
            sujarInteiro(bloco)
          }
          if (bloco.pendentes.length > 0) fila.push(bloco)
        }
      }
      if (fila.length === 0) return false
      // Primeiro o que ainda não tem nada; depois o que está velho há mais tempo.
      fila.sort((a, b) => a.pintadoEm - b.pintadoEm)
      let faltou = false
      let pintou = false
      for (const bloco of fila) {
        const agora = performance.now()
        const descansando = Number.isFinite(orcamentoMs) && agora - bloco.pintadoEm < DESCANSO_DO_BLOCO_MS
        if (descansando || (pintou && agora - inicio > orcamentoMs) || !pintarUm(bloco, cena, inicio + orcamentoMs)) faltou = true
        else pintou = true
      }
      podar(daVista)
      if (pintou) {
        let comImagem = 0
        for (const bloco of blocos.values()) if (bloco.chao.sprite !== null || bloco.deBaixo.sprite !== null) comImagem += 1
        ctx.medidas.blocos = comImagem
        ctx.aoMedir?.()
      }
      return faltou
    },
    temTapete: () => noTapete.children.length > 0,
    destruir() {
      pararDeOuvir()
      esvaziar()
      if (!no.destroyed) no.destroy({ children: true })
      if (!noTapete.destroyed) noTapete.destroy({ children: true })
      if (!deBaixo.destroyed) deBaixo.destroy({ children: true })
    },
  }
}
