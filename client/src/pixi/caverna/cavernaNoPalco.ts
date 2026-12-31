/**
 * A CAVERNA NO PALCO, a mesma no editor e na tela da jogadora: azulejos de dois andares (o chão e a massa de rocha), pintados
 * fora da thread (`texturas/caverna/azulejosNoWorker.ts`) e mostrados do meio da vista para fora.
 *
 * - Nunca há buraco: embaixo, na hora, uma cor lisa por célula; enquanto o azulejo do nível não chega, o pedaço igual do nível
 *   vizinho. O que mudou fica como estava até o novo chegar.
 * - A placa guarda no máximo `TETO_NA_PLACA`; o mais antigo fora da vista sai. No máximo `POR_QUADRO` azulejos sobem por quadro.
 * - Cavando, o azulejo troca assim que chega e os de perto da mão vêm primeiro. Salão e túnel abrem numa onda.
 */
import { BufferImageSource, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Caixa as Vista } from '../../lib/texturas'
import { caixasSeTocam, type Caixa } from '../../regras/cidade/contas'
import { CELULAS, LADO_DO_BLOCO, blocoLiso, chaveDoBloco, ehDaCaverna, lerBlocos } from '../../regras/caverna/malha'
import type { OndaDaCidade } from '../../stores/cidade/onda'
import { abrirMaosDaCaverna, type MaosDaCaverna } from '../../texturas/caverna/azulejosNoWorker'
import { caixaDaCaverna, nadaMudou, oQueMudou, type CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import { coresPorCodigo, tintaDaCaverna } from '../../texturas/caverna/cores'
import type { AzulejoPintado, PedidoDeAzulejo } from '../../texturas/caverna/maoDoPintor'
import { ALCANCE_DA_PINTURA } from '../../texturas/caverna/pintor'
import { LADO_DO_AZULEJO, NIVEIS, PX, ladoEmQuadrados } from '../../texturas/caverna/pintorDaRocha'
import { criarManchaDeCelulas, type CelulasDaMancha, type ManchaDeCelulas, type TintaDasCelulas } from '../manchaDeCelulas'
import { criarOndaNoPalco, distanciaDaCaixa } from '../cidade/ondaNoPalco'

const TETO_NA_PLACA = 64 * 1024 * 1024
const BYTES_DA_TEXTURA = LADO_DO_AZULEJO * LADO_DO_AZULEJO * 4
/** Azulejos na vista: escolhe o nível. 1920 x 1080 pede 48 no nível em que um pixel da tela é um do azulejo. */
const MAIS_NA_VISTA = 54
const POR_QUADRO = 4
const ESMAECER_MS = 150
const NIVEL_DE_LONGE = NIVEIS - 1

type Andar = 'chao' | 'rocha'
const ANDARES: readonly Andar[] = ['chao', 'rocha']

interface Azulejo extends PedidoDeAzulejo {
  readonly caixa: Caixa
  readonly texturas: Record<Andar, Texture | null>
  /** A cena em que foi pintado; -1 = nunca. */
  versao: number
  /** Pintado antes desta, está velho. */
  precisa: number
  usadoEm: number
}

/** Um andar de um azulejo à vista: o que está à mostra e, por cima, o que está entrando. */
interface Parte {
  readonly no: Container
  textura: Texture | null
  entrando: Sprite | null
  /** O que a onda guarda daqui enquanto passa: o velho, por fora do círculo, e o novo, por dentro. */
  naOnda: { readonly velhos: readonly Container[]; readonly nova: Sprite | null } | null
}

interface Lugar {
  readonly azulejo: Azulejo
  readonly partes: Readonly<Record<Andar, Parte>>
  /** A versão que está à mostra. */
  versao: number
  desde: number
}

/** Como o que mudou aparece: `onda` abre em círculo; `mao` segue o mouse, sem esmaecer; nenhum = um esmaecer curto. */
export interface JeitoDeAparecer {
  readonly onda?: OndaDaCidade | null
  readonly mao?: { readonly x: number; readonly y: number } | null
}

export interface CavernaNoPalco {
  /** O piso, as pedras e as plantas: por baixo da água e dos trilhos. */
  readonly chao: Container
  /** A massa de pedra. */
  readonly rocha: Container
  /** `cena`: outra cena joga fora tudo o que estava pintado. `null` = sem caverna. */
  atualizar: (caverna: CavernaParaPintar | null, cena: string, jeito?: JeitoDeAparecer) => void
  ajustarAVista: (vista: Vista | null) => void
  /** Azulejos na vista e quantos deles ainda faltam. */
  conta: () => { readonly naVista: number; readonly faltam: number; readonly naPlaca: number }
  destruir: () => void
}

export interface OpcoesDaCavernaNoPalco {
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

const texturaDosPixels = (pixels: Uint8Array): Texture =>
  new Texture({ source: new BufferImageSource({ resource: pixels, width: LADO_DO_AZULEJO, height: LADO_DO_AZULEJO, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })

function sprite(textura: Texture, [x0, y0, x1]: Caixa): Sprite {
  const s = new Sprite(textura)
  s.position.set(x0, y0)
  s.scale.set((x1 - x0) / textura.frame.width)
  return s
}

/** A cor lisa de cada célula da caverna; onde não há caverna, ou há uma Sala, nada. */
function tintaLisa({ L, A, blocos, falta, salas, aparencia }: CavernaParaPintar): TintaDasCelulas {
  const leitura = lerBlocos(blocos, falta)
  const porCodigo = new Uint32Array(8)
  const bytes = new Uint8Array(porCodigo.buffer)
  coresPorCodigo(tintaDaCaverna(aparencia)).forEach((cor, codigo) => {
    if (ehDaCaverna(codigo)) bytes.set([...cor, 255], codigo * 4)
  })
  const blocosDe = ([i0, j0, i1, j1]: CelulasDaMancha): readonly [number, number, number, number] => [i0 >> 5, j0 >> 5, (i1 - 1) >> 5, (j1 - 1) >> 5]
  function umaSo(celulas: CelulasDaMancha): number | null {
    const [i0, j0, i1, j1] = celulas
    const [c0, l0, c1, l1] = blocosDe(celulas)
    const codigo = leitura.blocos.get(chaveDoBloco(c0, l0))?.celulas[(j0 & 31) * LADO_DO_BLOCO + (i0 & 31)] ?? falta
    for (let linha = l0; linha <= l1; linha += 1) {
      for (let coluna = c0; coluna <= c1; coluna += 1) {
        const dele = leitura.blocos.get(chaveDoBloco(coluna, linha))?.celulas ?? blocoLiso(falta)
        if (dele === blocoLiso(codigo)) continue
        // O bloco da beira do mapa passa dela, e ali não há caverna: só conta o que está dentro.
        for (let j = Math.max(j0, linha * LADO_DO_BLOCO); j < Math.min(j1, (linha + 1) * LADO_DO_BLOCO); j += 1) {
          for (let i = Math.max(i0, coluna * LADO_DO_BLOCO); i < Math.min(i1, (coluna + 1) * LADO_DO_BLOCO); i += 1) if (dele[(j & 31) * LADO_DO_BLOCO + (i & 31)] !== codigo) return null
        }
      }
    }
    const cor = porCodigo[codigo]
    return cor !== 0 && salas.some((s) => s.i0 < i1 && s.i0 + s.w > i0 && s.j0 < j1 && s.j0 + s.h > j0) ? null : cor
  }
  function pintar(px: Uint32Array, [i0, j0, i1, j1]: CelulasDaMancha): void {
    const w = i1 - i0
    const [c0, l0, c1, l1] = blocosDe([i0, j0, i1, j1])
    for (let linha = l0; linha <= l1; linha += 1) {
      for (let coluna = c0; coluna <= c1; coluna += 1) {
        const celulas = leitura.blocos.get(chaveDoBloco(coluna, linha))?.celulas
        if (celulas === undefined) continue
        const [de, ate] = [Math.max(i0, coluna * LADO_DO_BLOCO), Math.min(i1, L, (coluna + 1) * LADO_DO_BLOCO)]
        for (let j = Math.max(j0, linha * LADO_DO_BLOCO); j < Math.min(j1, A, (linha + 1) * LADO_DO_BLOCO); j += 1) {
          for (let i = de, o = (j - j0) * w + de - i0; i < ate; i += 1, o += 1) px[o] = porCodigo[celulas[(j & 31) * LADO_DO_BLOCO + (i & 31)]]
        }
      }
    }
    for (const s of salas) {
      for (let j = Math.max(j0, s.j0); j < Math.min(j1, s.j0 + s.h); j += 1) for (let i = Math.max(i0, s.i0); i < Math.min(i1, s.i0 + s.w); i += 1) if (s.bits[(j - s.j0) * s.w + i - s.i0] === 1) px[(j - j0) * w + i - i0] = 0
    }
  }
  return { umaSo, pintar }
}

/** A caverna numa cor lisa por célula, em quadrados: o que se vê antes de o primeiro azulejo chegar, e a miniatura. */
export function cavernaLisa(caverna: CavernaParaPintar): ManchaDeCelulas {
  const mancha = criarManchaDeCelulas()
  mancha.pintar(caverna, 1 / CELULAS, null, tintaLisa(caverna))
  return mancha
}

export function criarCavernaNoPalco({ aoMudar = () => undefined, semMovimento = () => false }: OpcoesDaCavernaNoPalco = {}): CavernaNoPalco {
  const faixas: Readonly<Record<Andar, Container>> = { chao: criarFaixa('cavernaNoPalcoChao'), rocha: criarFaixa('cavernaNoPalcoRocha') }
  const onda = criarOndaNoPalco(faixas)
  /** De onde a onda sai, ou onde está a mão que cava: quem está perto é pintado primeiro. */
  let foco: { readonly x: number; readonly y: number } | null = null
  let naMao = false
  const guardados = new Map<string, Azulejo>()
  const lugares = new Map<string, Lugar>()
  const noAr = new Set<string>()
  /** Texturas trocadas que algum lugar ainda mostra. */
  let lixo: Texture[] = []
  let chegados: AzulejoPintado[] = []
  let lisa: ManchaDeCelulas | null = null
  /** Onde a mancha lisa já não é a caverna de agora; `null` = nela toda. */
  let lisaVelha: CelulasDaMancha[] | null = []
  let maos: MaosDaCaverna | null = null
  let caverna: CavernaParaPintar | null = null
  let cenaDeAgora = ''
  let caixa: Caixa | null = null
  let vista: Vista | null = null
  let versao = 0
  /** Azulejo pintado antes desta é de outra cena: vai para o lixo. */
  let valeDesde = 0
  let relogio = 0
  let quadro: number | null = null
  let naPlaca = 0

  const falta = (a: Azulejo): boolean => a.versao < a.precisa
  const partesDe = (l: Lugar): Parte[] => ANDARES.map((andar) => l.partes[andar])

  function azulejo(nivel: number, i: number, j: number): Azulejo {
    const chave = `${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a === undefined) {
      const l = ladoEmQuadrados(nivel)
      a = { chave, nivel, i, j, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], texturas: { chao: null, rocha: null }, versao: -1, precisa: valeDesde, usadoEm: 0 }
      guardados.set(chave, a)
    }
    relogio += 1
    a.usadoEm = relogio
    return a
  }

  /** O pedaço da caverna à vista, em quadrados; `null` = nada. */
  function aVista(): Caixa | null {
    if (vista === null || caverna === null || caixa === null) return null
    const { grade, L, A } = caverna
    const area: Caixa = [Math.max(0, caixa[0], vista.minX / grade), Math.max(0, caixa[1], vista.minY / grade), Math.min(L / CELULAS, caixa[2], vista.maxX / grade), Math.min(A / CELULAS, caixa[3], vista.maxY / grade)]
    return area[2] > area[0] && area[3] > area[1] ? area : null
  }

  /** O nível é o da vista inteira, e não o do pedaço com caverna: andar no mapa não troca a nitidez. */
  function nivelDaVista(): number {
    if (vista === null || caverna === null) return NIVEL_DE_LONGE
    const [w, h] = [(vista.maxX - vista.minX) / caverna.grade, (vista.maxY - vista.minY) / caverna.grade]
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
      for (const andar of ANDARES) {
        const textura = pai.texturas[andar]
        if (textura !== null) partes[andar].no.addChild(sprite(new Texture({ source: textura.source, frame: new Rectangle((a.i - pi * passo) * s, (a.j - pj * passo) * s, s, s) }), a.caixa))
      }
      return
    }
    for (let k = 0; k < 4; k += 1) {
      const filho = guardados.get(`${a.nivel - 1}|${a.i * 2 + (k & 1)}|${a.j * 2 + (k >> 1)}`)
      if (filho === undefined) continue
      for (const andar of ANDARES) {
        const textura = filho.texturas[andar]
        if (textura !== null) partes[andar].no.addChild(sprite(textura, filho.caixa))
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

  /** A onda passou: o velho sai, e o novo volta para o lugar dele. */
  function soltarDaOnda(p: Parte): void {
    if (p.naOnda === null) return
    for (const velho of p.naOnda.velhos) velho.destroy()
    if (p.naOnda.nova !== null) p.no.addChild(p.naOnda.nova)
    p.naOnda = null
  }

  function terminarOnda(): void {
    if (!onda.viva()) return
    for (const l of lugares.values()) partesDe(l).forEach(soltarDaOnda)
    onda.acabar()
    foco = null
  }

  /** O lugar passa a mostrar o que o azulejo tem agora. */
  function acertar(l: Lugar): void {
    const { azulejo: a } = l
    if (a.versao < 0 || l.versao === a.versao) return
    l.versao = a.versao
    l.desde = performance.now()
    for (const andar of ANDARES) {
      const p = l.partes[andar]
      const textura = a.texturas[andar]
      if (p.textura === textura && textura !== null) continue
      firmar(p)
      soltarDaOnda(p)
      p.textura = textura
      const nova = textura === null ? null : sprite(textura, a.caixa)
      if (onda.viva()) {
        p.naOnda = { velhos: [...p.no.children], nova }
        onda.dividir(andar, p.naOnda.velhos, nova)
        continue
      }
      if (nova !== null) p.no.addChild(nova)
      // Só esmaece quem entra por cima do velho da mesma vista: o que some, e o que a mão acabou de abrir, trocam na hora.
      if (nova === null || naMao || semMovimento()) esvaziar(p.no, nova)
      else {
        nova.alpha = 0
        p.entrando = nova
      }
    }
  }

  function tirarLugar(l: Lugar): void {
    lugares.delete(l.azulejo.chave)
    for (const p of partesDe(l)) {
      soltarDaOnda(p)
      p.no.destroy({ children: true })
    }
  }

  // ---------------------------------------------------------------- a guarda

  function usadas(): Set<unknown> {
    const fontes = new Set<unknown>()
    for (const l of lugares.values()) for (const { no, naOnda } of partesDe(l)) for (const filho of [...no.children, ...(naOnda?.velhos ?? []), naOnda?.nova]) if (filho instanceof Sprite) fontes.add(filho.texture.source)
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
      const dele = ANDARES.flatMap((andar) => a.texturas[andar] ?? [])
      if (dele.length === 0 || lugares.has(a.chave) || dele.some((t) => emUso.has(t.source))) continue
      dele.forEach(soltarTextura)
      guardados.delete(a.chave)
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
    // Cavando, o do meio do caminho já mostra o buraco andando; fora disso, trocar um velho por outro piscaria à toa.
    if (pintado.versao < a.precisa && a.versao >= 0 && !naMao) return
    a.versao = pintado.versao
    for (const andarDele of ANDARES) {
      const velha = a.texturas[andarDele]
      if (velha !== null) lixo.push(velha)
      const pixels = pintado[andarDele]
      a.texturas[andarDele] = pixels === null ? null : texturaDosPixels(pixels)
      if (pixels !== null) naPlaca += BYTES_DA_TEXTURA
    }
  }

  function andar(): void {
    for (const pintado of chegados.splice(0, POR_QUADRO)) {
      receber(pintado)
      const l = lugares.get(pintado.chave)
      if (l !== undefined) acertar(l)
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
    if (onda.viva() && onda.andar(agora, [...lugares.values()].filter((l) => falta(l.azulejo)).map((l) => l.azulejo.caixa))) terminarOnda()
    repartir()
    podar()
    aoMudar()
    if (chegados.length > 0 || entrando || onda.viva()) pedirQuadro()
  }

  function repartir(): void {
    const faltam = [...lugares.values()].map((l) => l.azulejo).filter(falta)
    if (lisa !== null) lisa.nos[0].visible = faltam.some((a) => a.versao < 0)
    if (maos === null) return
    const longe = (a: Azulejo): number => (foco === null ? a.usadoEm : distanciaDaCaixa(a.caixa, foco.x, foco.y))
    for (const p of maos.repartir(faltam.filter((a) => !noAr.has(a.chave)).sort((a, b) => longe(a) - longe(b)), naMao)) noAr.add(p.chave)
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
      const parte = (andarDele: Andar): Parte => {
        const no = new Container()
        faixas[andarDele].addChild(no)
        const textura = a.texturas[andarDele]
        // Já estava pintado: entra inteiro, sem esmaecer a cada passo da câmera.
        if (textura !== null) no.addChild(sprite(textura, a.caixa))
        return { no, textura, entrando: null, naOnda: null }
      }
      const novo: Lugar = { azulejo: a, partes: { chao: parte('chao'), rocha: parte('rocha') }, versao: a.versao, desde: 0 }
      lugares.set(a.chave, novo)
      if (a.versao < 0) emprestar(novo)
    }
    repartir()
    podar()
  }

  function refazerLisa(): void {
    const velha = lisaVelha
    lisaVelha = []
    if (caverna === null || caverna.blocos.length === 0) {
      lisa?.destruir()
      lisa = null
      return
    }
    if (lisa === null) {
      lisa = cavernaLisa(caverna)
      faixas.chao.addChildAt(lisa.nos[0], 0)
    } else if (velha === null || velha.length > 0) lisa.pintar(caverna, 1 / CELULAS, velha, tintaLisa(caverna))
  }

  /** Joga tudo fora: a cena que abre nunca mostra um azulejo da outra. */
  function limpar(): void {
    terminarOnda()
    for (const l of [...lugares.values()]) tirarLugar(l)
    for (const a of guardados.values()) for (const andarDele of ANDARES) if (a.texturas[andarDele] !== null) soltarTextura(a.texturas[andarDele])
    for (const t of lixo) soltarTextura(t)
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
    chao: faixas.chao,
    rocha: faixas.rocha,
    atualizar(nova, cena, jeito = {}) {
      const mesmaCena = cena === cenaDeAgora
      const antes = mesmaCena ? caverna : null
      cenaDeAgora = cena
      if (nova === null && caverna === null) return
      if (!mesmaCena || nova === null) limpar()
      caverna = nova
      for (const andarDele of ANDARES) {
        faixas[andarDele].visible = nova !== null
        if (nova !== null) faixas[andarDele].scale.set(nova.grade)
      }
      if (nova === null) {
        caixa = null
        refazerLisa()
        fecharMaos()
        aoMudar()
        return
      }
      const mudou = antes === null ? null : oQueMudou(antes, nova)
      naMao = jeito.mao !== undefined && jeito.mao !== null
      foco = jeito.mao ?? null
      if (mudou !== null && nadaMudou(mudou)) {
        if (!naMao) refazerLisa()
        return
      }
      if (mudou === null && antes !== null) limpar()
      versao += 1
      terminarOnda()
      foco = jeito.mao ?? null
      caixa = caixaDaCaverna(nova)
      const doGesto = jeito.onda ?? null
      // A primeira caverna da cena não tem com que comparar: a onda abre tudo o que ela tem.
      const naOnda = mudou !== null ? mudou.sujas : mesmaCena && caixa !== null ? [caixa] : []
      if (doGesto !== null && naOnda.length > 0 && !semMovimento()) {
        foco = doGesto
        onda.comecar(doGesto, naOnda)
        pedirQuadro()
      }
      if (mudou !== null) {
        for (const a of guardados.values()) {
          const [x0, y0, x1, y1] = a.caixa
          const pega: Caixa = [x0 - ALCANCE_DA_PINTURA, y0 - ALCANCE_DA_PINTURA, x1 + ALCANCE_DA_PINTURA, y1 + ALCANCE_DA_PINTURA]
          if (mudou.cara || mudou.sujas.some((c) => caixasSeTocam(c, pega))) a.precisa = versao
        }
      }
      // Cavando, a mancha de baixo espera a mão soltar: os azulejos à vista já estão pintados.
      if (mudou === null || mudou.cara) lisaVelha = null
      else lisaVelha?.push(...mudou.sujas.map(([x0, y0, x1, y1]): CelulasDaMancha => [Math.floor(x0 * CELULAS), Math.floor(y0 * CELULAS), Math.ceil(x1 * CELULAS), Math.ceil(y1 * CELULAS)]))
      if (!naMao || lisa === null) refazerLisa()
      maos ??= abrirMaosDaCaverna((pintado) => {
        if (pintado === null) noAr.clear()
        else chegados.push(pintado)
        pedirQuadro()
      })
      maos.trocarCena(versao, nova, mudou)
      arrumar()
      aoMudar()
    },
    ajustarAVista(nova) {
      vista = nova
      if (caverna !== null) arrumar()
    },
    conta: () => ({ naVista: lugares.size, faltam: [...lugares.values()].filter((l) => falta(l.azulejo)).length, naPlaca }),
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
      caverna = null
      limpar()
      refazerLisa()
      onda.destruir()
      fecharMaos()
      for (const faixa of Object.values(faixas)) if (!faixa.destroyed) faixa.destroy({ children: true })
    },
  }
}

export interface CavernaPintada {
  readonly chao: Container
  readonly rocha: Container
  destruir: () => void
}

export interface CavernaPorPartes {
  readonly chao: Container
  readonly rocha: Container
  /** Pinta o que falta da `parte` do mundo e larga o que ficou fora dela: nunca o mapa inteiro na placa. Resolve com ela pronta. */
  preparar: (parte: Vista) => Promise<void>
  soltar: () => void
}

/** A caverna pintada à parte do palco, uma parte do mundo por vez. Quem chama solta. */
export function cavernaPorPartes(caverna: CavernaParaPintar, escala: number): CavernaPorPartes {
  const { grade, L, A } = caverna
  const inteira = caixaDaCaverna(caverna)
  const nivel = Math.min(NIVEL_DE_LONGE, Math.max(0, Math.floor(Math.log2(PX / (grade * escala)))))
  const l = ladoEmQuadrados(nivel)
  const nos: Readonly<Record<Andar, Container>> = { chao: new Container(), rocha: new Container() }
  for (const no of Object.values(nos)) no.scale.set(grade)
  const prontos = new Map<string, Sprite[]>()
  const pedidos = new Map<string, PedidoDeAzulejo>()
  let fila: PedidoDeAzulejo[] = []
  let aoAcabar: () => void = () => undefined
  let maos: MaosDaCaverna | null = null
  const andar = (): void => {
    const sairam = new Set(maos?.repartir(fila, false))
    fila = fila.filter((p) => !sairam.has(p))
  }
  const chegou = (pintado: AzulejoPintado | null): void => {
    if (pintado === null) {
      fila = [...pedidos.values()]
      andar()
      return
    }
    const p = pedidos.get(pintado.chave)
    if (p === undefined) {
      andar()
      return
    }
    pedidos.delete(pintado.chave)
    const sprites: Sprite[] = []
    for (const andarDele of ANDARES) {
      const pixels = pintado[andarDele]
      if (pixels === null) continue
      const dele = sprite(texturaDosPixels(pixels), [p.i * l, p.j * l, (p.i + 1) * l, (p.j + 1) * l])
      sprites.push(dele)
      nos[andarDele].addChild(dele)
    }
    prontos.set(p.chave, sprites)
    if (pedidos.size === 0) aoAcabar()
    else andar()
  }
  const largar = (chave: string): void => {
    for (const s of prontos.get(chave) ?? []) s.destroy({ texture: true, textureSource: true })
    prontos.delete(chave)
  }
  const azulejosDa = (parte: Vista): PedidoDeAzulejo[] => {
    if (inteira === null) return []
    const [x0, y0] = [Math.max(0, inteira[0], parte.minX / grade), Math.max(0, inteira[1], parte.minY / grade)]
    const [x1, y1] = [Math.min(L / CELULAS, inteira[2], parte.maxX / grade), Math.min(A / CELULAS, inteira[3], parte.maxY / grade)]
    const dela: PedidoDeAzulejo[] = []
    if (x1 <= x0 || y1 <= y0) return dela
    for (let j = Math.floor(y0 / l); j < Math.ceil(y1 / l); j += 1) for (let i = Math.floor(x0 / l); i < Math.ceil(x1 / l); i += 1) dela.push({ chave: `${i}|${j}`, nivel, i, j })
    return dela
  }
  return {
    ...nos,
    preparar: async (parte) => {
      const querem = new Map(azulejosDa(parte).map((p) => [p.chave, p]))
      for (const chave of [...prontos.keys()]) if (!querem.has(chave)) largar(chave)
      pedidos.clear()
      for (const [chave, p] of querem) if (!prontos.has(chave)) pedidos.set(chave, p)
      if (pedidos.size === 0) return
      fila = [...pedidos.values()]
      if (maos === null) {
        maos = abrirMaosDaCaverna(chegou)
        maos.trocarCena(1, caverna, null)
      }
      await new Promise<void>((pronto) => {
        aoAcabar = pronto
        andar()
      })
    },
    soltar() {
      maos?.destruir()
      maos = null
      for (const chave of [...prontos.keys()]) largar(chave)
      for (const no of Object.values(nos)) if (!no.destroyed) no.destroy({ children: true })
      pedidos.clear()
      // Quem ainda esperava a parte não fica preso.
      aoAcabar()
    },
  }
}

/** Os azulejos de uma imagem inteira (a exportada), pintados todos antes de devolver. Quem chama destrói. */
export async function cavernaAParte(caverna: CavernaParaPintar, quadro: Vista, escala: number): Promise<CavernaPintada> {
  const { chao, rocha, preparar, soltar } = cavernaPorPartes(caverna, escala)
  await preparar(quadro)
  return { chao, rocha, destruir: soltar }
}
