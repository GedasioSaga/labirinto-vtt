/**
 * O ESCURO DE DENTRO na cena (28/12/2026): com "Fundo no lugar do escuro" ligado, a névoa apaga o nunca visto e o fundo da cena
 * aparece no buraco. Esta camada mora logo acima e volta a escurecer o que está dentro (a regra é de `escuroDeDentro.ts`): a sala
 * fechada no meio do convés fica escura, e o céu fica do lado de fora.
 *
 * Só no nunca visto: a máscara é a mesma da névoa. No que ela conhece entra só o alfa, sem cor: a beira que a penumbra desfez no
 * fundo volta a dar no preto quando do outro lado há escuro (`beira`). Com a opção desligada a camada some e não faz conta nenhuma.
 *
 * SEM PISCAR: quando a conta muda, o escuro de antes e o novo se cruzam no tempo e na curva da troca do passo da penumbra. A foto
 * dela também leva este escuro (`naFoto`): a porta que abre surge do escuro, e não do fundo.
 */
import { BufferImageSource, Container, Graphics, Sprite, Texture, type GraphicsContext } from 'pixi.js'
import type { Exploration } from '../../lib/exploration'
import { chaoDesenhado } from '../../lib/offFloor'
import { AJUSTE_DA_PENUMBRA, mistura, type ParedeDaPenumbra } from '../../pixi/mapaDePenumbra'
import type { Drawing, FloorPiece, MapData, Region, RegionPoint } from '../../types/map'
import type { Scene } from './cena'
import { contentChanged, emptyContentKey, sameRefs, type ContentKey } from './chaoDoMapa'
import { escuroDeDentro, type EscuroDeDentro } from './escuroDeDentro'
import { naCamada } from './naCamada'
import { paredesDaPenumbra } from './nevoaNaCena'

export interface EscuroDeDentroNaCena {
  /** Logo acima do nunca visto apagado (`fogUnknown`). */
  readonly camada: Container
  /** O mesmo escuro, em preto, para a foto do passo da penumbra. */
  readonly naFoto: Container
  readonly medidas: { contas: number; ultimaMs: number; maiorMs: number }
  /** `naHora`: sem a mistura. */
  mostrar(escuro: EscuroDeDentro | null, naHora: boolean): void
  /** A conta que o próximo quadro faz; a mais nova vale. `null` = nenhuma. */
  adiar(conta: (() => void) | null): void
  /** Todo quadro: faz a conta adiada e anda a mistura. Verdadeiro = a tela tem de desenhar. */
  quadro(agora: number): boolean
  /** O que foi mostrado por último, e as referências do pacote de onde saiu (`redrawEscuroDeDentro`). */
  readonly memo: { escuro: EscuroDeDentro | null; cena: string; refs: readonly unknown[] | null; readonly chaoKey: ContentKey; chao: readonly FloorPiece[] }
  destruir(): void
}

/** A textura do escuro: branco com o alfa da conta, tingido pelo sprite. */
function texturaVazia(colunas: number, linhas: number): Texture {
  const source = new BufferImageSource({
    resource: new Uint8Array(colunas * linhas * 4), width: colunas, height: linhas, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge',
  })
  return new Texture({ source })
}

/** Um dos dois lados da mistura: a mesma textura na tela e na foto. */
interface Lado {
  readonly naTela: Sprite
  /** Por cima do conhecido, em preto: somado, não muda cor nenhuma, só devolve o alfa. */
  readonly beira: Sprite
  readonly naFoto: Sprite
}

function criarLado(cor: number): Lado {
  const [naTela, beira, naFoto] = [cor, 0x000000, 0x000000].map((tint) => {
    const sprite = new Sprite(Texture.EMPTY)
    sprite.tint = tint
    // Somados, os dois lados dão a mistura exata: um com 1 - t, o outro com t, sobre o canvas que a névoa apagou.
    sprite.blendMode = 'add'
    return sprite
  })
  return { naTela, beira, naFoto }
}

function pintarLado({ naTela, beira, naFoto }: Lado, e: EscuroDeDentro, alfa: Uint8Array): void {
  let textura = naTela.texture
  if (textura === Texture.EMPTY || textura.source.width !== e.colunas || textura.source.height !== e.linhas) {
    if (textura !== Texture.EMPTY) textura.destroy(true)
    textura = texturaVazia(e.colunas, e.linhas)
    naTela.texture = textura
    beira.texture = textura
    naFoto.texture = textura
  }
  const pixels: unknown = textura.source.resource
  if (pixels instanceof Uint8Array) {
    // Os quatro canais iguais (branco pré-multiplicado pelo alfa), escritos de uma vez.
    const pontos = new Uint32Array(pixels.buffer, pixels.byteOffset, alfa.length)
    for (let i = 0; i < alfa.length; i += 1) pontos[i] = alfa[i] * 0x01010101
  }
  textura.source.update()
  for (const sprite of [naTela, beira, naFoto]) {
    sprite.position.set(e.x, e.y)
    sprite.setSize(e.colunas * e.passo, e.linhas * e.passo)
  }
}

/** O alfa de `e` na janela de `onde`: as duas grades são alinhadas à origem do mapa, então é só deslocar. */
function alfaNaJanela(e: EscuroDeDentro | null, onde: EscuroDeDentro): Uint8Array {
  const alfa = new Uint8Array(onde.alfa.length)
  if (e === null || e.passo !== onde.passo) return alfa
  const dc = Math.round((onde.x - e.x) / e.passo)
  const dl = Math.round((onde.y - e.y) / e.passo)
  const de = Math.max(0, -dc)
  const ate = Math.min(onde.colunas, e.colunas - dc)
  for (let l = Math.max(0, -dl); l < Math.min(onde.linhas, e.linhas - dl) && de < ate; l += 1) {
    alfa.set(e.alfa.subarray((l + dl) * e.colunas + de + dc, (l + dl) * e.colunas + ate + dc), l * onde.colunas + de)
  }
  return alfa
}

/** Nada escuro, na janela de `e`: para onde o escuro vai quando a conta deixa de ter o que escurecer. */
const semEscuro = (e: EscuroDeDentro): EscuroDeDentro => ({ ...e, alfa: new Uint8Array(e.alfa.length) })

/**
 * `conhecido`: o contexto de `knownMask`. `semPenumbra`: o nunca visto do modo leve é preto puro. `semMisturar`: "menos
 * movimento" do sistema, e o modo leve.
 */
export function criarEscuroDeDentroNaCena(opcoes: { conhecido: GraphicsContext; semPenumbra: boolean; semMisturar: () => boolean }): EscuroDeDentroNaCena {
  const camada = new Container()
  camada.label = 'escuroDeDentro'
  camada.eventMode = 'none'
  camada.visible = false
  const naFoto = new Container()
  naFoto.visible = false
  const cor = opcoes.semPenumbra ? 0x000000 : AJUSTE_DA_PENUMBRA.nuncaVisto
  const velho = criarLado(cor)
  const novo = criarLado(cor)
  const mascara = new Graphics(opcoes.conhecido)
  const pintura = new Container()
  pintura.addChild(velho.naTela, novo.naTela)
  pintura.setMask({ mask: mascara, inverse: true })
  const mascaraDaBeira = new Graphics(opcoes.conhecido)
  const beira = new Container()
  beira.addChild(velho.beira, novo.beira)
  beira.setMask({ mask: mascaraDaBeira })
  camada.addChild(mascara, pintura, mascaraDaBeira, beira)
  naFoto.addChild(velho.naFoto, novo.naFoto)

  const medidas = { contas: 0, ultimaMs: 0, maiorMs: 0 }
  let atual: EscuroDeDentro | null = null
  let partida: Uint8Array | null = null
  let adiada: (() => void) | null = null
  let inicio = 0
  /** 1 = parada. */
  let andou = 1

  function definir(t: number): void {
    andou = t
    for (const s of [velho.naTela, velho.beira, velho.naFoto]) {
      s.alpha = 1 - t
      s.visible = t < 1
    }
    for (const s of [novo.naTela, novo.beira, novo.naFoto]) s.alpha = t
    const aparece = atual !== null && (t < 1 || atual.alfa.some((a) => a > 0))
    camada.visible = aparece
    naFoto.visible = aparece
  }

  return {
    camada,
    naFoto,
    medidas,
    memo: { escuro: null, cena: '', refs: null, chaoKey: emptyContentKey(), chao: [] },
    mostrar(escuro, semMistura) {
      const para = escuro ?? (atual === null || !camada.visible ? null : semEscuro(atual))
      if (para === null || para === atual) return
      const naHora = semMistura || opcoes.semMisturar()
      if (!naHora) {
        // Passo no meio da mistura: a nova parte de como o escuro está na tela agora.
        const de = alfaNaJanela(atual, para)
        if (andou < 1 && atual !== null && partida !== null) {
          const antes = alfaNaJanela({ ...atual, alfa: partida }, para)
          for (let i = 0; i < de.length; i += 1) de[i] = Math.round(antes[i] + (de[i] - antes[i]) * andou)
        }
        partida = de
        pintarLado(velho, para, de)
      }
      atual = para
      pintarLado(novo, para, para.alfa)
      inicio = performance.now()
      definir(naHora ? 1 : 0)
    },
    adiar(conta) {
      adiada = conta
    },
    quadro(agora) {
      if (adiada !== null) {
        const conta = adiada
        adiada = null
        conta()
        return true
      }
      if (andou >= 1) return false
      definir(agora - inicio >= AJUSTE_DA_PENUMBRA.misturaMs ? 1 : mistura(Math.max(0, agora - inicio)))
      return true
    },
    destruir() {
      for (const { naTela } of [velho, novo]) if (naTela.texture !== Texture.EMPTY) naTela.texture.destroy(true)
      naFoto.removeFromParent()
      naFoto.destroy({ children: true })
      camada.removeFromParent()
      camada.destroy({ children: true })
    },
  }
}

/**
 * Depois de `redrawFog`, que já tirou a foto do passo e trocou as máscaras: refaz a conta só quando mudou o que ela conhece, o
 * chão ou as paredes do pacote. `regions` e `drawings`: os das camadas visíveis, os mesmos do desenho.
 */
export function redrawEscuroDeDentro(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, planta: { regions: Region[]; drawings: Drawing[] }, fundoNoEscuro: boolean): void {
  const { memo } = scene.escuroDeDentro
  const cena = `${map.id}|${map.grid}`
  if (!fundoNoEscuro) {
    memo.refs = null
    memo.escuro = null
    scene.escuroDeDentro.adiar(null)
    scene.escuroDeDentro.mostrar(null, true)
    return
  }
  const paredes = paredesDaPenumbra(scene, map, vision, explored)
  const refs = [vision, explored, paredes, map.id, map.regions, map.drawings, map.texturas, map.floor, map.hiddenLayers, map.width, map.height, map.grid]
  if (sameRefs(memo.refs, refs)) return
  const primeira = memo.refs === null || memo.cena !== cena
  memo.refs = refs
  memo.cena = cena
  const contar = () => contarEMostrar(scene.escuroDeDentro, map, vision, explored, planta, paredes, primeira)
  // Descobrir uma sala já é a tarefa mais pesada desta tela: a conta sai dela e vai no quadro seguinte. Só a primeira da cena
  // não espera: por um quadro, o fundo apareceria dentro das salas.
  if (primeira) contar()
  else scene.escuroDeDentro.adiar(() => naCamada('escuroDeDentro', contar))
}

function contarEMostrar({ memo, medidas, mostrar }: EscuroDeDentroNaCena, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, planta: { regions: Region[]; drawings: Drawing[] }, paredes: readonly ParedeDaPenumbra[], naHora: boolean): void {
  const inicio = performance.now()
  // A tinta é a parte cara do chão: só se refaz quando muda de verdade, e não a cada passo dela.
  if (contentChanged(memo.chaoKey, [map.regions, map.drawings, map.texturas, map.floor, map.hiddenLayers, map.width, map.height, map.grid], () => JSON.stringify([planta, map.texturas, map.floor, map.width, map.height, map.grid]))) {
    memo.chao = chaoDesenhado({ ...planta, texturas: map.texturas, floor: map.floor, width: map.width, height: map.height, grid: map.grid })
  }
  const escuro = escuroDeDentro({
    largura: map.width * map.grid,
    altura: map.height * map.grid,
    grid: map.grid,
    contornos: explored === undefined ? vision : [...vision, ...explored.rings.map((anel) => anel.points)],
    explorado: explored,
    chao: memo.chao,
    paredes,
  }, memo.escuro)
  memo.escuro = escuro
  mostrar(escuro, naHora)
  medidas.contas += 1
  medidas.ultimaMs = performance.now() - inicio
  medidas.maiorMs = Math.max(medidas.maiorMs, medidas.ultimaMs)
}
