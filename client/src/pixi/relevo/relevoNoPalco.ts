/**
 * O RELEVO NO PALCO, o mesmo no editor e na tela da jogadora: azulejos de três planos (a base, o chão e a pedra), pintados fora da
 * thread (`texturas/relevo/azulejosNoWorker.ts`) e mostrados do meio da vista para fora, e as pontes soltas por cima.
 *
 * - Nunca há buraco: embaixo, na hora, uma cor lisa por célula; enquanto o azulejo do nível não chega, o pedaço igual do nível
 *   vizinho. O que mudou fica como estava até o novo chegar. Vista grande e vazia pinta primeiro o esboço (`esbocosDe`).
 * - A placa guarda no máximo `TETO_NA_PLACA`; o mais antigo fora da vista sai. No máximo `POR_QUADRO` azulejos sobem por quadro.
 */
import { BufferImageSource, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Caixa as Vista } from '../../lib/texturas'
import { caixasSeTocam, type Caixa } from '../../regras/cidade/contas'
import { alargar } from '../../regras/caverna/ruido'
import { LADO_VIVO, todosVivos } from '../../regras/relevo/vivos'
import { abrirMaosDoRelevo, type MaosDoRelevo } from '../../texturas/relevo/azulejosNoWorker'
import { ALCANCE_DA_PINTURA, caixaDoRelevo, nadaMudou, oQueMudou, type MudouNoRelevo, type PonteParaPintar, type RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { corLisa } from '../../texturas/relevo/liso'
import type { AzulejoPintado, DoPintor, PedidoDeAzulejo } from '../../texturas/relevo/maoDoPintor'
import { ladoEmQuadrados, LADO_DO_AZULEJO, NIVEIS, PX } from '../../texturas/relevo/medidas'
import type { PontePintada } from '../../texturas/relevo/ponte'
import { criarManchaDeCelulas, type CelulasDaMancha, type ManchaDeCelulas, type TintaDasCelulas } from '../manchaDeCelulas'

const TETO_NA_PLACA = 96 * 1024 * 1024
const BYTES_DA_TEXTURA = LADO_DO_AZULEJO * LADO_DO_AZULEJO * 4
/** Azulejos na vista: escolhe o nível. 1920 x 1080 pede 48 no nível em que um pixel da tela é um do azulejo. */
const MAIS_NA_VISTA = 54
const POR_QUADRO = 3
const ESMAECER_MS = 150
const NIVEL_DE_LONGE = NIVEIS - 1
/** O ESBOÇO: um azulejo de dois níveis acima cobre dezesseis dos que faltam, e a cena inteira aparece antes do primeiro nítido. */
const NIVEIS_DO_ESBOCO = 2
/** Com menos lugares vazios que isto, os próprios azulejos chegam tão cedo quanto o esboço. */
const VAZIOS_PARA_O_ESBOCO = 12

type Plano = 'base' | 'chao' | 'pedra'
const PLANOS: readonly Plano[] = ['base', 'chao', 'pedra']

interface Azulejo extends PedidoDeAzulejo {
  readonly caixa: Caixa
  readonly texturas: Record<Plano, Texture | null>
  /** A cena em que foi pintado; -1 = nunca. */
  versao: number
  /** Pintado antes desta, está velho. */
  precisa: number
  usadoEm: number
}

/** Um plano de um azulejo à vista: o que está à mostra e, por cima, o que está entrando. */
interface Parte {
  readonly no: Container
  textura: Texture | null
  entrando: Sprite | null
}

interface Lugar {
  readonly azulejo: Azulejo
  readonly partes: Readonly<Record<Plano, Parte>>
  /** A versão que está à mostra. */
  versao: number
  desde: number
}

/** Um corpo embaixo de uma ponte, em quadrados: o piso dela passa por cima dele. */
export interface Embaixo {
  readonly ponte: string
  readonly x: number
  readonly y: number
  readonly raio: number
}

export interface RelevoNoPalco {
  /** Por baixo do Chão do mapa. */
  readonly base: Container
  /** O material escolhido, por cima das Texturas e do Chão com material. */
  readonly chao: Container
  /** A pedra, a sombra, o mato e a névoa. */
  readonly pedra: Container
  readonly pontes: Container
  /** O piso das pontes de novo, por cima das fichas, só onde alguém passa embaixo. */
  readonly pontesPorCima: Container
  /** `cena`: outra cena joga fora tudo o que estava pintado. `null` = sem relevo. */
  atualizar: (relevo: RelevoParaPintar | null, cena: string) => void
  /** Quem está embaixo de ponte agora. */
  quemEstaEmbaixo: (lista: readonly Embaixo[]) => void
  ajustarAVista: (vista: Vista | null) => void
  /** Azulejos na vista e quantos deles ainda faltam. */
  conta: () => { readonly naVista: number; readonly faltam: number; readonly naPlaca: number }
  destruir: () => void
}

export interface OpcoesDoRelevoNoPalco {
  /** Chamado quando o desenho muda sozinho (chegou azulejo): quem só desenha sob pedido pede um quadro. */
  readonly aoMudar?: () => void
  readonly semMovimento?: () => boolean
}

function criarFaixa(nome: string): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.visible = false
  return no
}

const texturaDosPixels = (pixels: Uint8Array, largura = LADO_DO_AZULEJO, altura = LADO_DO_AZULEJO): Texture =>
  new Texture({ source: new BufferImageSource({ resource: pixels, width: largura, height: altura, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })

function sprite(textura: Texture, [x0, y0, x1]: Caixa): Sprite {
  const s = new Sprite(textura)
  s.position.set(x0, y0)
  s.scale.set((x1 - x0) / textura.frame.width)
  return s
}

const spriteDaPonte = (textura: Texture, { x, y, passo }: Pick<PontePintada, 'x' | 'y' | 'passo'>): Sprite => {
  const s = new Sprite(textura)
  s.position.set(x, y)
  s.scale.set(passo)
  return s
}

/** A tinta de um plano do relevo, uma cor lisa por célula. */
function tintaLisa(relevo: RelevoParaPintar, plano: Plano): TintaDasCelulas {
  const { L } = relevo
  const cor = corLisa(relevo, plano)
  const { colunas, vivo } = relevo.vivos ?? todosVivos(relevo)
  return {
    umaSo([i0, j0, i1, j1]) {
      let algum = false
      for (let l = j0 >> 5; l <= (j1 - 1) >> 5 && !algum; l += 1) for (let c = i0 >> 5; c <= (i1 - 1) >> 5; c += 1) if (vivo[l * colunas + c] === 1) algum = true
      if (!algum) return 0
      const primeira = cor(j0 * L + i0)
      for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (cor(q) !== primeira) return null
      return primeira
    },
    pintar(px, [i0, j0, i1, j1]) {
      for (let j = j0, o = 0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1, o += 1) px[o] = cor(q)
    },
  }
}

/** O relevo numa cor lisa por célula, em quadrados: o que se vê antes de o primeiro azulejo chegar, e a miniatura. */
function pintarLisos(manchas: Readonly<Record<Plano, ManchaDeCelulas>>, relevo: RelevoParaPintar, mudou: readonly CelulasDaMancha[] | null): void {
  for (const plano of PLANOS) manchas[plano].pintar(relevo, LADO_DA_CELULA, mudou, tintaLisa(relevo, plano))
}
const novasManchas = (): Record<Plano, ManchaDeCelulas> => ({ base: criarManchaDeCelulas(), chao: criarManchaDeCelulas(), pedra: criarManchaDeCelulas() })
/** Em quadrados. */
const LADO_DA_CELULA = 0.5

/** Os blocos que mudaram, em células. */
function celulasDosBlocos({ L, A }: RelevoParaPintar, blocos: readonly number[]): CelulasDaMancha[] {
  const colunas = Math.ceil(L / LADO_VIVO)
  return blocos.map((b): CelulasDaMancha => {
    const [i, j] = [(b % colunas) * LADO_VIVO, Math.floor(b / colunas) * LADO_VIVO]
    return [i, j, Math.min(L, i + LADO_VIVO), Math.min(A, j + LADO_VIVO)]
  })
}

const mesmaPonte = (a: PonteParaPintar, b: PonteParaPintar): boolean => JSON.stringify(a) === JSON.stringify(b)

interface PonteNoPalco {
  readonly ponte: PonteParaPintar
  readonly cor: string | undefined
  readonly chave: string
  feita: { readonly textura: Texture; readonly pintada: Pick<PontePintada, 'x' | 'y' | 'passo'>; readonly no: Sprite } | null
}

export function criarRelevoNoPalco({ aoMudar = () => undefined, semMovimento = () => false }: OpcoesDoRelevoNoPalco = {}): RelevoNoPalco {
  const faixas: Readonly<Record<Plano, Container>> = { base: criarFaixa('relevoBase'), chao: criarFaixa('relevoChao'), pedra: criarFaixa('relevoPedra') }
  const [pontes, pontesPorCima] = [criarFaixa('relevoPontes'), criarFaixa('relevoPontesPorCima')]
  const guardados = new Map<string, Azulejo>()
  const lugares = new Map<string, Lugar>()
  const noAr = new Set<string>()
  const asPontes = new Map<string, PonteNoPalco>()
  /** Texturas trocadas que algum lugar ainda mostra. */
  let lixo: Texture[] = []
  let chegados: AzulejoPintado[] = []
  let lisos: Record<Plano, ManchaDeCelulas> | null = null
  let maos: MaosDoRelevo | null = null
  let relevo: RelevoParaPintar | null = null
  let embaixo: readonly Embaixo[] = []
  let cenaDeAgora = ''
  let caixa: Caixa | null = null
  let vista: Vista | null = null
  let versao = 0
  /** Azulejo pintado antes desta é de outra cena: vai para o lixo. */
  let valeDesde = 0
  let relogio = 0
  let vezes = 0
  let quadro: number | null = null
  let naPlaca = 0

  const falta = (a: Azulejo): boolean => a.versao < a.precisa
  const partesDe = (l: Lugar): Parte[] => PLANOS.map((plano) => l.partes[plano])

  function azulejo(nivel: number, i: number, j: number): Azulejo {
    const chave = `${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a === undefined) {
      const l = ladoEmQuadrados(nivel)
      a = { chave, nivel, i, j, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], texturas: { base: null, chao: null, pedra: null }, versao: -1, precisa: valeDesde, usadoEm: 0 }
      guardados.set(chave, a)
    }
    relogio += 1
    a.usadoEm = relogio
    return a
  }

  /** O pedaço do relevo à vista, em quadrados; `null` = nada. */
  function aVista(): Caixa | null {
    if (vista === null || relevo === null || caixa === null) return null
    const { grade, L, A } = relevo
    const area: Caixa = [Math.max(0, caixa[0], vista.minX / grade), Math.max(0, caixa[1], vista.minY / grade), Math.min(L / 2, caixa[2], vista.maxX / grade), Math.min(A / 2, caixa[3], vista.maxY / grade)]
    return area[2] > area[0] && area[3] > area[1] ? area : null
  }

  /** O nível é o da vista inteira, e não o do pedaço com relevo: andar no mapa não troca a nitidez. */
  function nivelDaVista(): number {
    if (vista === null || relevo === null) return NIVEL_DE_LONGE
    const [w, h] = [(vista.maxX - vista.minX) / relevo.grade, (vista.maxY - vista.minY) / relevo.grade]
    for (let nivel = 0; nivel < NIVEL_DE_LONGE; nivel += 1) {
      const l = ladoEmQuadrados(nivel)
      if ((w / l + 1) * (h / l + 1) <= MAIS_NA_VISTA) return nivel
    }
    return NIVEL_DE_LONGE
  }

  function queridos(): Azulejo[] {
    const area = aVista()
    if (area === null) return []
    const nivel = nivelDaVista()
    const l = ladoEmQuadrados(nivel)
    const [cx, cy] = [(area[0] + area[2]) / 2, (area[1] + area[3]) / 2]
    const lista: { readonly a: Azulejo; readonly d: number }[] = []
    for (let j = Math.floor(area[1] / l); j <= Math.ceil(area[3] / l) - 1; j += 1) {
      for (let i = Math.floor(area[0] / l); i <= Math.ceil(area[2] / l) - 1; i += 1) lista.push({ a: azulejo(nivel, i, j), d: Math.hypot((i + 0.5) * l - cx, (j + 0.5) * l - cy) })
    }
    return lista.sort((a, b) => a.d - b.d).map(({ a }) => a)
  }

  // ---------------------------------------------------------------- os lugares

  /** O pedaço igual do nível de cima, ou os quatro de baixo, enquanto o próprio não chega. */
  function emprestar({ azulejo: a, partes }: Lugar): void {
    for (let n = a.nivel + 1; n <= NIVEL_DE_LONGE; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const [pi, pj] = [Math.floor(a.i / passo), Math.floor(a.j / passo)]
      const pai = guardados.get(`${n}|${pi}|${pj}`)
      if (pai === undefined || pai.versao < 0) continue
      const s = LADO_DO_AZULEJO / passo
      for (const plano of PLANOS) {
        const textura = pai.texturas[plano]
        if (textura !== null) partes[plano].no.addChild(sprite(new Texture({ source: textura.source, frame: new Rectangle((a.i - pi * passo) * s, (a.j - pj * passo) * s, s, s) }), a.caixa))
      }
      return
    }
    for (let k = 0; k < 4; k += 1) {
      const filho = guardados.get(`${a.nivel - 1}|${a.i * 2 + (k & 1)}|${a.j * 2 + (k >> 1)}`)
      if (filho === undefined) continue
      for (const plano of PLANOS) {
        const textura = filho.texturas[plano]
        if (textura !== null) partes[plano].no.addChild(sprite(textura, filho.caixa))
      }
    }
  }

  function esvaziar(no: Container, menos: Sprite | null = null): void {
    for (const filho of [...no.children]) if (filho !== menos) filho.destroy()
  }

  function firmar(p: Parte): void {
    if (p.entrando === null) return
    p.entrando.alpha = 1
    esvaziar(p.no, p.entrando)
    p.entrando = null
  }

  /** O lugar passa a mostrar o que o azulejo tem agora. */
  function acertar(l: Lugar): void {
    const { azulejo: a } = l
    if (a.versao < 0 || l.versao === a.versao) return
    l.versao = a.versao
    l.desde = performance.now()
    for (const plano of PLANOS) {
      const p = l.partes[plano]
      const textura = a.texturas[plano]
      if (p.textura === textura && textura !== null) continue
      firmar(p)
      p.textura = textura
      const nova = textura === null ? null : sprite(textura, a.caixa)
      if (nova !== null) p.no.addChild(nova)
      // Só esmaece o chão opaco: a pedra tem transparência, e as duas somadas escureceriam no meio do caminho.
      if (nova === null || plano === 'pedra' || semMovimento()) esvaziar(p.no, nova)
      else {
        nova.alpha = 0
        p.entrando = nova
      }
    }
  }

  function tirarLugar(l: Lugar): void {
    lugares.delete(l.azulejo.chave)
    for (const p of partesDe(l)) p.no.destroy({ children: true })
  }

  // ---------------------------------------------------------------- a guarda

  function usadas(): Set<unknown> {
    const fontes = new Set<unknown>()
    for (const l of lugares.values()) for (const { no } of partesDe(l)) for (const filho of no.children) if (filho instanceof Sprite) fontes.add(filho.texture.source)
    return fontes
  }

  function soltarTextura(t: Texture): void {
    naPlaca -= BYTES_DA_TEXTURA
    t.destroy(true)
  }

  function podar(): void {
    if (lixo.length === 0 && naPlaca <= TETO_NA_PLACA) return
    const emUso = usadas()
    const ficam: Texture[] = []
    for (const t of lixo) {
      if (emUso.has(t.source)) ficam.push(t)
      else soltarTextura(t)
    }
    lixo = ficam
    if (naPlaca <= TETO_NA_PLACA) return
    for (const a of [...guardados.values()].sort((p, q) => p.usadoEm - q.usadoEm)) {
      if (naPlaca <= TETO_NA_PLACA) return
      const dele = PLANOS.flatMap((plano) => a.texturas[plano] ?? [])
      if (dele.length === 0 || lugares.has(a.chave) || dele.some((t) => emUso.has(t.source))) continue
      dele.forEach(soltarTextura)
      guardados.delete(a.chave)
    }
  }

  // ---------------------------------------------------------------- as pontes

  function tirarPonte(p: PonteNoPalco): void {
    asPontes.delete(p.ponte.id)
    if (p.feita === null) return
    p.feita.no.destroy()
    p.feita.textura.destroy(true)
  }

  function acertarPontes(): void {
    const lista = relevo?.pontes ?? []
    const cor = relevo?.cara.corDaPedra
    for (const p of [...asPontes.values()]) if (!lista.some((nova) => nova.id === p.ponte.id && mesmaPonte(nova, p.ponte) && (nova.que === 'corda' || p.cor === cor))) tirarPonte(p)
    for (const ponte of lista) {
      if (asPontes.has(ponte.id)) continue
      vezes += 1
      const nova: PonteNoPalco = { ponte, cor, chave: `ponte|${ponte.id}|${vezes}`, feita: null }
      asPontes.set(ponte.id, nova)
      maos?.pintarPonte(nova.chave, ponte)
    }
    desenharPorCima()
  }

  function chegouPonte(chave: string, pintada: PontePintada): void {
    const p = [...asPontes.values()].find((q) => q.chave === chave)
    if (p === undefined || p.feita !== null) return
    const textura = texturaDosPixels(pintada.px, pintada.L, pintada.A)
    const no = spriteDaPonte(textura, pintada)
    pontes.addChild(no)
    p.feita = { textura, pintada: { x: pintada.x, y: pintada.y, passo: pintada.passo }, no }
    desenharPorCima()
  }

  /** Uma cópia do piso em cima de cada ficha que passa embaixo, recortada no tamanho dela. */
  function desenharPorCima(): void {
    for (const filho of [...pontesPorCima.children]) filho.destroy({ children: true })
    const porPonte = new Map<string, Embaixo[]>()
    for (const quem of embaixo) porPonte.set(quem.ponte, [...(porPonte.get(quem.ponte) ?? []), quem])
    for (const [id, quem] of porPonte) {
      const feita = asPontes.get(id)?.feita
      if (feita === undefined || feita === null) continue
      const [no, recorte] = [new Container(), new Graphics()]
      for (const { x, y, raio } of quem) recorte.circle(x, y, raio)
      recorte.fill(0xffffff)
      no.addChild(spriteDaPonte(feita.textura, feita.pintada), recorte)
      no.mask = recorte
      pontesPorCima.addChild(no)
    }
  }

  // ---------------------------------------------------------------- o quadro

  function pedirQuadro(): void {
    quadro ??= requestAnimationFrame(() => {
      quadro = null
      andar()
    })
  }

  function receber(pintado: AzulejoPintado): void {
    noAr.delete(pintado.chave)
    const a = guardados.get(pintado.chave)
    if (a === undefined || pintado.versao < valeDesde || pintado.versao <= a.versao) return
    // Trocar um velho por outro também velho piscaria à toa.
    if (pintado.versao < a.precisa && a.versao >= 0) return
    a.versao = pintado.versao
    for (const plano of PLANOS) {
      const velha = a.texturas[plano]
      if (velha !== null) lixo.push(velha)
      const pixels = pintado[plano]
      a.texturas[plano] = pixels === null ? null : texturaDosPixels(pixels)
      if (pixels !== null) naPlaca += BYTES_DA_TEXTURA
    }
  }

  function andar(): void {
    for (const pintado of chegados.splice(0, POR_QUADRO)) {
      receber(pintado)
      const l = lugares.get(pintado.chave)
      if (l !== undefined) acertar(l)
      else mostrarOEsboco(pintado.chave)
    }
    const agora = performance.now()
    let entrando = false
    for (const l of lugares.values()) {
      const t = (agora - l.desde) / ESMAECER_MS
      for (const p of partesDe(l)) {
        if (p.entrando === null) continue
        if (t >= 1) firmar(p)
        else {
          p.entrando.alpha = t
          entrando = true
        }
      }
    }
    repartir()
    podar()
    aoMudar()
    if (chegados.length > 0 || entrando) pedirQuadro()
  }

  /** Os azulejos grossos que ainda não foram pintados, em cima destes lugares vazios. */
  function esbocosDe(vazios: readonly Azulejo[]): Azulejo[] {
    if (vazios.length < VAZIOS_PARA_O_ESBOCO) return []
    const passo = 2 ** NIVEIS_DO_ESBOCO
    const pais = vazios.flatMap((a) => (a.nivel + NIVEIS_DO_ESBOCO > NIVEL_DE_LONGE ? [] : [azulejo(a.nivel + NIVEIS_DO_ESBOCO, Math.floor(a.i / passo), Math.floor(a.j / passo))]))
    return [...new Set(pais)].filter((a) => a.versao < 0)
  }

  /** O esboço chegou: os lugares ainda vazios embaixo dele o mostram até o seu próprio azulejo ficar pronto. */
  function mostrarOEsboco(chave: string): void {
    const esboco = guardados.get(chave)
    if (esboco === undefined || esboco.versao < 0) return
    for (const l of lugares.values()) {
      if (l.versao >= 0 || l.azulejo.nivel >= esboco.nivel || !caixasSeTocam(l.azulejo.caixa, esboco.caixa)) continue
      for (const { no } of partesDe(l)) esvaziar(no)
      emprestar(l)
    }
  }

  function repartir(): void {
    const faltam = [...lugares.values()].map((l) => l.azulejo).filter(falta)
    const semNada = faltam.filter((a) => a.versao < 0)
    if (lisos !== null) for (const { nos } of Object.values(lisos)) nos[0].visible = semNada.length > 0
    if (maos === null) return
    const naOrdem = [...esbocosDe(semNada), ...faltam.sort((a, b) => a.usadoEm - b.usadoEm)]
    for (const p of maos.repartir(naOrdem.filter((a) => !noAr.has(a.chave)))) noAr.add(p.chave)
  }

  /** Põe no palco os azulejos da vista, com o que cada um tem. */
  function arrumar(): void {
    const lista = queridos()
    const agora = new Set(lista)
    for (const l of [...lugares.values()]) if (!agora.has(l.azulejo)) tirarLugar(l)
    for (const a of lista) {
      const l = lugares.get(a.chave)
      if (l !== undefined) {
        acertar(l)
        continue
      }
      const parte = (plano: Plano): Parte => {
        const no = new Container()
        faixas[plano].addChild(no)
        const textura = a.texturas[plano]
        // Já estava pintado: entra inteiro, sem esmaecer a cada passo da câmera.
        if (textura !== null) no.addChild(sprite(textura, a.caixa))
        return { no, textura, entrando: null }
      }
      const novo: Lugar = { azulejo: a, partes: { base: parte('base'), chao: parte('chao'), pedra: parte('pedra') }, versao: a.versao, desde: 0 }
      lugares.set(a.chave, novo)
      if (a.versao < 0) emprestar(novo)
    }
    repartir()
    podar()
  }

  function refazerLisos(mudou: MudouNoRelevo | null): void {
    if (relevo === null || caixa === null) {
      if (lisos !== null) for (const liso of Object.values(lisos)) liso.destruir()
      lisos = null
      return
    }
    if (lisos === null) {
      lisos = novasManchas()
      for (const plano of PLANOS) faixas[plano].addChildAt(lisos[plano].nos[0], 0)
      pintarLisos(lisos, relevo, null)
    } else pintarLisos(lisos, relevo, mudou === null ? null : celulasDosBlocos(relevo, mudou.blocos))
  }

  /** Joga tudo fora: a cena que abre nunca mostra um azulejo da outra. */
  function limpar(): void {
    for (const l of [...lugares.values()]) tirarLugar(l)
    for (const a of guardados.values()) for (const plano of PLANOS) if (a.texturas[plano] !== null) soltarTextura(a.texturas[plano])
    for (const t of lixo) soltarTextura(t)
    for (const p of [...asPontes.values()]) tirarPonte(p)
    guardados.clear()
    lixo = []
    chegados = []
    noAr.clear()
    valeDesde = versao + 1
  }

  function fecharMaos(): void {
    maos?.destruir()
    maos = null
  }

  return {
    base: faixas.base,
    chao: faixas.chao,
    pedra: faixas.pedra,
    pontes,
    pontesPorCima,
    atualizar(nova, cena) {
      const mesmaCena = cena === cenaDeAgora
      const antes = mesmaCena ? relevo : null
      cenaDeAgora = cena
      if (nova === null && relevo === null) return
      if (!mesmaCena || nova === null) limpar()
      relevo = nova
      for (const faixa of [...Object.values(faixas), pontes, pontesPorCima]) {
        faixa.visible = nova !== null
        if (nova !== null) faixa.scale.set(nova.grade)
      }
      if (nova === null) {
        caixa = null
        embaixo = []
        refazerLisos(null)
        desenharPorCima()
        fecharMaos()
        aoMudar()
        return
      }
      const mudou = antes === null ? null : oQueMudou(antes, nova)
      if (mudou !== null && nadaMudou(mudou)) return
      if (mudou === null && antes !== null) limpar()
      versao += 1
      caixa = caixaDoRelevo(nova)
      if (mudou !== null) {
        for (const a of guardados.values()) if (mudou.cara || mudou.sujas.some((c) => caixasSeTocam(c, alargar(a.caixa, ALCANCE_DA_PINTURA)))) a.precisa = versao
      }
      refazerLisos(mudou)
      maos ??= abrirMaosDoRelevo((pintado) => {
        if (pintado === null) {
          noAr.clear()
          for (const p of asPontes.values()) if (p.feita === null) maos?.pintarPonte(p.chave, p.ponte)
        } else if (pintado.tipo === 'ponte') chegouPonte(pintado.chave, pintado)
        else chegados.push(pintado)
        pedirQuadro()
      })
      maos.trocarCena(versao, nova, mudou)
      acertarPontes()
      arrumar()
      aoMudar()
    },
    quemEstaEmbaixo(lista) {
      if (JSON.stringify(lista) === JSON.stringify(embaixo)) return
      embaixo = lista
      desenharPorCima()
      aoMudar()
    },
    ajustarAVista(nova) {
      vista = nova
      if (relevo !== null) arrumar()
    },
    conta: () => ({ naVista: lugares.size, faltam: [...lugares.values()].filter((l) => falta(l.azulejo)).length, naPlaca }),
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
      relevo = null
      caixa = null
      limpar()
      refazerLisos(null)
      fecharMaos()
      for (const faixa of [...Object.values(faixas), pontes, pontesPorCima]) if (!faixa.destroyed) faixa.destroy({ children: true })
    },
  }
}

export interface RelevoPintado extends Record<Plano, Container> {
  readonly pontes: Container
  destruir: () => void
}

function palcoVazio(texturas: Texture[]): RelevoPintado {
  const nos = { base: new Container(), chao: new Container(), pedra: new Container(), pontes: new Container() }
  return {
    ...nos,
    destruir: () => {
      for (const no of Object.values(nos)) if (!no.destroyed) no.destroy({ children: true })
      for (const t of texturas) t.destroy(true)
      texturas.length = 0
    },
  }
}

/** Só as cores lisas: a miniatura. */
export function relevoSoCores(relevo: RelevoParaPintar): RelevoPintado {
  const p = palcoVazio([])
  const lisos = novasManchas()
  pintarLisos(lisos, relevo, null)
  for (const plano of PLANOS) {
    p[plano].addChild(lisos[plano].nos[0])
    p[plano].scale.set(relevo.grade)
  }
  return {
    ...p,
    destruir: () => {
      for (const liso of Object.values(lisos)) liso.destruir()
      p.destruir()
    },
  }
}

/** Quem pinta o relevo fora do palco, um quadro por vez, com as mesmas mãos até o fim: abri-las de novo a cada quadro custa mais que pintar. */
export interface PintorDoRelevoAParte {
  /** Os azulejos e as pontes do quadro, pintados todos antes de devolver. Quem chama destrói. */
  pintar: (quadro: Vista, escala: number) => Promise<RelevoPintado>
  destruir: () => void
}

export function pintorDoRelevoAParte(relevo: RelevoParaPintar): PintorDoRelevoAParte {
  let maos: MaosDoRelevo | null = null
  let ouvir: (pintado: DoPintor | null) => void = () => undefined
  const asMaos = (): MaosDoRelevo => {
    if (maos === null) {
      maos = abrirMaosDoRelevo((pintado) => ouvir(pintado))
      maos.trocarCena(1, relevo, null)
    }
    return maos
  }
  return {
    pintar: (quadro, escala) => pintarAParte(relevo, quadro, escala, asMaos, (novo) => {
      ouvir = novo
    }),
    destruir: () => {
      maos?.destruir()
      maos = null
    },
  }
}

/** Um quadro só (a imagem exportada). */
export async function relevoAParte(relevo: RelevoParaPintar, quadro: Vista, escala: number): Promise<RelevoPintado> {
  const pintor = pintorDoRelevoAParte(relevo)
  try {
    return await pintor.pintar(quadro, escala)
  } finally {
    pintor.destruir()
  }
}

async function pintarAParte(relevo: RelevoParaPintar, quadro: Vista, escala: number, asMaos: () => MaosDoRelevo, aoChegar: (ouvir: (pintado: DoPintor | null) => void) => void): Promise<RelevoPintado> {
  const { grade, L, A } = relevo
  const inteira = caixaDoRelevo(relevo)
  const nivel = Math.min(NIVEL_DE_LONGE, Math.max(0, Math.floor(Math.log2(PX / (grade * escala)))))
  const l = ladoEmQuadrados(nivel)
  const texturas: Texture[] = []
  const p = palcoVazio(texturas)
  const area: Caixa | null = inteira === null ? null : [Math.max(0, inteira[0], quadro.minX / grade), Math.max(0, inteira[1], quadro.minY / grade), Math.min(L / 2, inteira[2], quadro.maxX / grade), Math.min(A / 2, inteira[3], quadro.maxY / grade)]
  if (area === null || area[2] <= area[0] || area[3] <= area[1]) return p
  let fila: PedidoDeAzulejo[] = []
  for (let j = Math.floor(area[1] / l); j <= Math.ceil(area[3] / l) - 1; j += 1) for (let i = Math.floor(area[0] / l); i <= Math.ceil(area[2] / l) - 1; i += 1) fila.push({ chave: `${i}|${j}`, nivel, i, j })
  const pedidos = new Map(fila.map((q) => [q.chave, q]))
  const faltamPontes = new Map(relevo.pontes.map((ponte) => [`ponte|${ponte.id}`, ponte]))
  const maos = asMaos()
  await new Promise<void>((pronto) => {
    const andar = (): void => {
      const sairam = new Set(maos.repartir(fila))
      fila = fila.filter((q) => !sairam.has(q))
    }
    const pedirPontes = (): void => faltamPontes.forEach((ponte, chave) => maos.pintarPonte(chave, ponte))
    aoChegar((pintado) => {
      if (pintado === null) {
        fila = [...pedidos.values()]
        pedirPontes()
        andar()
        return
      }
      if (pintado.tipo === 'ponte') {
        if (faltamPontes.delete(pintado.chave)) {
          const textura = texturaDosPixels(pintado.px, pintado.L, pintado.A)
          texturas.push(textura)
          p.pontes.addChild(spriteDaPonte(textura, pintado))
        }
      } else {
        const q = pedidos.get(pintado.chave)
        if (q === undefined) return
        pedidos.delete(pintado.chave)
        for (const plano of PLANOS) {
          const pixels = pintado[plano]
          if (pixels === null) continue
          const textura = texturaDosPixels(pixels)
          texturas.push(textura)
          p[plano].addChild(sprite(textura, [q.i * l, q.j * l, (q.i + 1) * l, (q.j + 1) * l]))
        }
      }
      if (pedidos.size === 0 && faltamPontes.size === 0) pronto()
      else andar()
    })
    pedirPontes()
    andar()
  })
  for (const no of [p.base, p.chao, p.pedra, p.pontes]) no.scale.set(grade)
  return p
}
