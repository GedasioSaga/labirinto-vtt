import { BufferImageSource, Container, Graphics, GraphicsContext, Matrix, RenderTexture, Sprite, Texture } from 'pixi.js'
import type { Light, LuzViva, RitmoDaLuz } from '../types/map'
import { fogoAcendeLuz, luzesDosCarimbos, type CarimboQueIlumina, type FogoQueIlumina } from '../lib/luzDoFogo'
import { anguloDoFacho, cunhasDoFacho, type FachoQueGira } from '../lib/fachoDoFarol'
import { agoraDosRitmos, faseDoId, forcaDoRitmo, tremorDoFogo } from '../lib/ritmoDaLuz'
import type { Segment } from '../lib/visibility'
import {
  ALFA_DO_FIO,
  BRANCO,
  CONTORNO_DA_FICHA_PX,
  COR_DO_CONTORNO,
  COR_DO_FIO,
  ESCALA_DO_MAPA_DE_LUZ,
  FIO_DO_CONTORNO_PX,
  alfaDoContorno,
  chaveDaVista,
  conteudoDosCarimbos,
  conteudoDosFogos,
  grampear01,
  luzesDoMapa,
  luzesDosFogos,
  luzesDosPontosDeCarimbo,
  matrizDaVista,
  quedaDaLuz,
  type CacheDePoligonos,
  type LuzDoFogo,
  type LuzNoMapa,
  type LuzQueTalvezTreme,
  type Tinta,
  type Vista,
} from './luz/partePura'
import { AJUSTE_DA_PENUMBRA, type Borrao } from './mapaDePenumbra'

/**
 * MAPA DE LUZ (Luz L4b, plano `docs/planos/luz-dia-tarde-noite-2026-10-24.md`).
 *
 * Uma textura a MEIA resolução da vista, preenchida com a tinta do período
 * (a cor do período misturada ao branco na força do período), onde cada luz
 * soma o seu claro quente (blend aditivo) recortado pela parede. O resultado
 * entra num sprite em MULTIPLY sobre o mapa: o que está sob a luz fica como de
 * dia, o resto escurece para a cor da noite ou da tarde. É a montagem do
 * protótipo aprovado (`docs/design/luz/prototipo-dia-tarde-noite.html`).
 *
 * Dia (e cena interior, e força 0) não tem tinta: o sprite fica invisível e
 * nada é desenhado — o mapa sai idêntico, pixel a pixel, ao de antes da Luz.
 *
 * A parte pura (cor, força, chave, geometria) mora em `luz/partePura.ts`, para
 * ser testada sem placa de vídeo; quem chama continua importando daqui.
 */

/** Quanto da força de cada luz entra em cada período (mora em `lib/periodo.ts`: o host também lê, para o tema). */
export { LUZ_POR_PERIODO } from '../lib/periodo'
/** As contas do passo e do tremor moram em `lib/ritmoDaLuz.ts` (a brasa dos carimbos e as estrelas também leem). */
export { faseDoId, tremorDoFogo }
export type { FogoQueIlumina }
export { CONTORNO_DA_FICHA_PX, COR_DO_CONTORNO, ESCALA_DO_MAPA_DE_LUZ, alfaDoContorno, luzesDoMapa, luzesDosFogos, luzesDosPontosDeCarimbo, matrizDaVista, quedaDaLuz }
export { QUEDA_DA_LUZ, TINTA_NO_EDITOR, corDaTinta, criarRevisao, mesmoConteudo, tintaDaCena, tintaDoAmbiente, tintaDoJogador, tintaDoPeriodo } from './luz/partePura'
export type { CacheDePoligonos, LuzDoFogo, LuzNoMapa, LuzQueTalvezTreme, Tinta, Vista }
export type { Revisao } from './luz/partePura'

// ───────────────────────────────────────────────────────────────────────────
// Pixi
// ───────────────────────────────────────────────────────────────────────────

/** O pedaço do renderer que o mapa usa (o `app.renderer`; nos testes, um falso que conta). */
export interface RenderizadorDoMapaDeLuz {
  render(opcoes: { container: Container; target: RenderTexture; clear: boolean; clearColor: number; transform: Matrix }): void
}

/** A ficha que ganha o contorno creme, em coordenadas de mundo. */
export interface FichaComContorno {
  x: number
  y: number
  raio: number
}

export interface QuadroDoMapaDeLuz {
  tinta: Tinta | null
  /** Muda quando muda luz ou parede (`criarRevisao`); a geometria só é refeita então. */
  revisao: number
  /** Lidas só quando a revisão ou o período mudam. */
  luzes: () => readonly Light[]
  obstaculos: () => Segment[]
  /** Tamanho do mapa em px de mundo: fora dele a tela não escurece. */
  mapa: { largura: number; altura: number }
  vista: Vista
  fichas: readonly FichaComContorno[]
  /**
   * Os objetos do mapa: o Fogo acende luz (`luzesDosFogos`). No jogador, a lista
   * já recortada pela visão: fogo que ele não vê não ilumina. A MESMA lista
   * (referência) entre quadros não refaz a geometria. Ausente = sem luz de fogo.
   */
  fogos?: readonly FogoQueIlumina[]
  /**
   * Os carimbos do mapa: os que estão em `LUZ_DOS_CARIMBOS` (`lib/luzDoFogo.ts`)
   * acendem luz, juntos por célula (`luzesDosCarimbos`). No jogador, os que ele
   * recebeu. Mesma regra de referência dos `fogos`. Ausente = sem luz de carimbo.
   */
  carimbos?: readonly CarimboQueIlumina[]
  /** A grade do mapa em px de mundo: o alcance da luz do fogo é em casas dele. Ausente = a grade de referência dos móveis. */
  casa?: number
  /**
   * Só no jogador com a penumbra (`pixi/mapaDePenumbra.ts`): o claro das luzes
   * fica só no que ele CONHECE (o contexto de `knownMask`; `revisao` muda quando
   * ele muda). No nunca visto o mapa é só a tinta, e o nunca visto, que agora não
   * é preto puro, sai numa cor só, sem a forma do claro de um lampião vazando
   * nele. Ausente = as luzes como sempre.
   */
  conhecido?: { contexto: GraphicsContext; revisao: number } | null
  /** O realce da cor e o brilho da chama (22/12/2026, item 10). Ausente = a luz de antes. */
  luzViva?: LuzViva
  /** LUZ MACIA (sombras, peça E): a beira do claro borrada em `AJUSTE_DA_PENUMBRA.luzMaciaPx` de mundo. Só com o borrão (`criarMapaDeLuz`). */
  luzMacia?: boolean
}

export interface MedidasDoMapaDeLuz {
  /** Quantas vezes a textura foi redesenhada. */
  refeitos: number
  /** Quantas vezes o raycast das luzes foi refeito. */
  geometrias: number
  /** Tempo de CPU do último refazer (geometria + desenho), em ms. */
  ultimoMs: number
  maiorMs: number
}

export interface MapaDeLuz {
  /** O mapa em multiply: entra no mundo por cima de tudo o que escurece. */
  readonly sprite: Sprite
  /** O que entra no mundo, em ordem (`pixi/luz/noMundo.ts`). Hoje só o `sprite`; o realce e o brilho (item 10) somam o deles. */
  readonly nos: readonly Container[]
  /** O contorno da própria ficha: logo acima do sprite (não escurece). */
  readonly contorno: Graphics
  readonly medidas: MedidasDoMapaDeLuz
  /** `null` = sem tinta (dia): esconde tudo e não desenha. */
  atualizar(quadro: QuadroDoMapaDeLuz | null): void
  destruir(): void
}

/** O tremor da luz do fogo é redesenhado a 10 quadros por segundo, e só com fogo aceso na vista. */
const QUADRO_DO_TREMOR_MS = 100
/**
 * O facho do farol anda a 20 quadros por segundo, e só com farol na vista: a 10, a ponta do facho de 9 casas pulava
 * quase meia casa por quadro. Com menos movimento, o facho fica parado no ângulo da fase dele.
 */
const QUADRO_DO_GIRO_MS = 50
/** As luzes com ritmo andam no mesmo passo do facho: a sirene a 10 quadros por segundo subiria em degraus. */
const QUADRO_DO_RITMO_MS = 50
/** A força de uma luz com ritmo só é trocada de 1 em 1%: pulso lento não refaz o mapa de luz à toa. */
const DEGRAUS_DO_RITMO = 100
/**
 * Quanto a luz com ritmo tira da noite o que não é da cor dela, no meio do claro. A luz só soma por cima da tinta, e
 * o azul da noite deixava o meio da lâmpada vermelha cinza-rosado; com o filtro o vermelho fica vermelho. Luz quase
 * branca não muda.
 */
const FILTRO_DA_COR = 0.75
/** O passo do giro que obriga a redesenhar (lista de fachos nova). */
const GIRO_POR_DESENHAR = -2
/** O mesmo para as luzes com ritmo (lista nova, ou a vista que chegou nelas). */
const RITMO_POR_DESENHAR = -2
/** De quanto em quanto tempo o mapa de luz relê o "menos movimento" do sistema (com ele, o tremor para). */
const CONFERIR_MOVIMENTO_MS = 1000

function prefereMenosMovimento(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
}

/** Lado da textura da queda; a borda fica transparente porque o preenchimento global repete a textura. */
const LADO_DA_QUEDA = 128
const RAIO_DA_QUEDA = LADO_DA_QUEDA / 2 - 2

function criarTexturaDaQueda(): Texture {
  const pixels = new Uint8Array(LADO_DA_QUEDA * LADO_DA_QUEDA * 4)
  const centro = LADO_DA_QUEDA / 2
  for (let y = 0; y < LADO_DA_QUEDA; y += 1) {
    for (let x = 0; x < LADO_DA_QUEDA; x += 1) {
      const t = Math.hypot(x + 0.5 - centro, y + 0.5 - centro) / RAIO_DA_QUEDA
      // Branco pré-multiplicado: a cor de cada luz entra pelo `color` do preenchimento.
      const valor = Math.round(255 * quedaDaLuz(t))
      const i = (y * LADO_DA_QUEDA + x) * 4
      pixels[i] = valor
      pixels[i + 1] = valor
      pixels[i + 2] = valor
      pixels[i + 3] = valor
    }
  }
  const source = new BufferImageSource({
    resource: pixels,
    width: LADO_DA_QUEDA,
    height: LADO_DA_QUEDA,
    format: 'rgba8unorm',
    alphaMode: 'premultiplied-alpha',
    scaleMode: 'linear',
  })
  return new Texture({ source })
}

/** Textura (pixel) → mundo: o centro da textura na luz, o raio da queda no alcance. */
function matrizDaLuz(luz: LuzNoMapa): Matrix {
  const k = luz.raio / RAIO_DA_QUEDA
  const meio = (LADO_DA_QUEDA / 2) * k
  return new Matrix(k, 0, 0, k, luz.x - meio, luz.y - meio)
}

/** `borrao`: o da penumbra (`criarBorrao`), para a luz macia; ausente = a beira seca de sempre. */
export function criarMapaDeLuz(renderizador: RenderizadorDoMapaDeLuz, opcoes: { borrao?: Borrao | null } = {}): MapaDeLuz {
  const borrao = opcoes.borrao ?? null
  const queda = criarTexturaDaQueda()
  // `dynamic`: sem ele o Sprite do Pixi não ouve o `resize` da textura e guarda o
  // tamanho antigo; a janela que cresce à noite deixava a tinta só num retângulo
  // no canto superior esquerdo, do tamanho da tela de antes.
  const textura = RenderTexture.create({ width: 1, height: 1, resolution: 1, dynamic: true })
  const sprite = new Sprite(textura)
  sprite.label = 'mapaDeLuz'
  sprite.blendMode = 'multiply'
  sprite.eventMode = 'none'
  sprite.visible = false
  const contorno = new Graphics()
  contorno.label = 'contornoDaFicha'
  contorno.eventMode = 'none'
  contorno.visible = false

  // O palco do mapa (fora da cena): a tinta sobre o mapa e as luzes somando por cima.
  const palco = new Container()
  const fundo = new Graphics()
  const claros = new Graphics()
  claros.blendMode = 'add'
  // A luz de cada fogo num Graphics próprio: o tremor só troca o alpha dele, sem refazer a geometria.
  const clarosDosFogos = new Container()
  // ITEM QUE ILUMINA: a luz que "crepita como fogo" num Graphics próprio, como a do fogo (o tremor troca só o alpha).
  const clarosQueCrepitam = new Container()
  // Os claros juntos: no `recorte` (com a máscara do conhecido, quando há) ou,
  // com a luz macia, desenhados à parte e borrados antes de entrar nele.
  const luzes = new Container()
  luzes.addChild(claros, clarosDosFogos, clarosQueCrepitam)
  const recorte = new Container()
  // O filtro da cor das luzes com ritmo (`FILTRO_DA_COR`): entre a tinta e os claros, e nunca no borrão da luz macia.
  const filtrosDaCor = new Container()
  recorte.addChild(filtrosDaCor, luzes)
  const contextoVazio = new GraphicsContext()
  const mascaraDoConhecido = new Graphics(contextoVazio)
  const luzBorrada = new Sprite(Texture.EMPTY)
  luzBorrada.blendMode = 'add'
  let texturasDaLuzMacia: { cru: RenderTexture; temp: RenderTexture; borrada: RenderTexture } | null = null
  let chaveDoConhecido = ''
  palco.addChild(fundo, recorte, mascaraDoConhecido)
  let luzesDosFogosNoPalco: { desenho: Graphics; fase: number; forca: number; treme: boolean; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  // As luzes que crepitam (refeitas com a geometria das luzes, não com a dos fogos): tremem no mesmo passo.
  let luzesQueCrepitamNoPalco: { desenho: Graphics; fase: number; forca: number; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  // As luzes com ritmo (`Light.ritmo`), no mesmo palco das que crepitam, cada uma na sua conta.
  let luzesComRitmoNoPalco: { desenho: Graphics; filtro: Graphics; id: string; ritmo: RitmoDaLuz; forca: number; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  let passoDoRitmo = RITMO_POR_DESENHAR
  let versaoDoRitmo = 0
  // Os fachos do farol, um Graphics por farol (as cunhas dele), redesenhado a cada passo do giro.
  let fachosNoPalco: { desenho: Graphics; luz: LuzDoFogo; facho: FachoQueGira; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  let passoDoGiro = GIRO_POR_DESENHAR
  const poligonosDosFogos: CacheDePoligonos = new Map()
  let fogosLidos: readonly FogoQueIlumina[] | undefined
  let carimbosLidos: readonly CarimboQueIlumina[] | undefined
  let revisaoDosFogos: string | null = null
  let chaveDosFogos: string | null = null
  let versaoDosFogos = 0
  let passoDoTremor = -1
  let reduzido = prefereMenosMovimento()
  let movimentoConferidoEm = 0
  // Os obstáculos da revisão de agora: arrastar um móvel troca a lista de objetos, não as paredes.
  let obstaculosGuardados: { revisao: number; lista: Segment[] } | null = null

  const poligonos: CacheDePoligonos = new Map()
  const transformacao = new Matrix()
  const medidas: MedidasDoMapaDeLuz = { refeitos: 0, geometrias: 0, ultimoMs: 0, maiorMs: 0 }
  let chaveDaGeometria: string | null = null
  let chaveDoFundo: string | null = null
  let chaveDoDesenho: string | null = null
  let chaveDoContorno: string | null = null

  function refazerGeometria(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const chave = `${quadro.revisao}|${tinta.fatorDaLuz}`
    if (chave === chaveDaGeometria) return
    chaveDaGeometria = chave
    medidas.geometrias += 1
    const obstaculos = quadro.obstaculos()
    const luzes = luzesDoMapa(quadro.luzes(), obstaculos, tinta.fatorDaLuz, poligonos)
    // O cache só guarda as poses de agora: luz que andou não deixa o raycast velho para trás.
    const vivas = new Set(luzes.map((l) => `${l.id}|${l.x}|${l.y}|${l.raio}`))
    for (const chaveDaLuz of poligonos.keys()) if (!vivas.has(chaveDaLuz)) poligonos.delete(chaveDaLuz)
    claros.clear()
    for (const crepitante of luzesQueCrepitamNoPalco) crepitante.desenho.destroy()
    luzesQueCrepitamNoPalco = []
    for (const comRitmo of luzesComRitmoNoPalco) {
      // O filtro usa a geometria do claro: sai antes do dono dela.
      comRitmo.filtro.destroy()
      comRitmo.desenho.destroy()
    }
    luzesComRitmoNoPalco = []
    for (const luz of luzes) {
      if (luz.crepita !== true && luz.ritmo === undefined) {
        claros.poly(luz.poligono, true).fill({ texture: queda, matrix: matrizDaLuz(luz), textureSpace: 'global', color: luz.cor, alpha: luz.forca })
        continue
      }
      const desenho = new Graphics()
      desenho.blendMode = 'add'
      desenho.poly(luz.poligono, true).fill({ texture: queda, matrix: matrizDaLuz(luz), textureSpace: 'global', color: luz.cor, alpha: 1 })
      desenho.alpha = luz.forca
      clarosQueCrepitam.addChild(desenho)
      const caixa = { minX: luz.x - luz.raio, minY: luz.y - luz.raio, maxX: luz.x + luz.raio, maxY: luz.y + luz.raio }
      if (luz.ritmo === undefined) {
        luzesQueCrepitamNoPalco.push({ desenho, fase: faseDoId(luz.id), forca: luz.forca, caixa })
        continue
      }
      const filtro = new Graphics(desenho.context)
      filtro.blendMode = 'multiply'
      filtro.alpha = luz.forca * FILTRO_DA_COR
      filtrosDaCor.addChild(filtro)
      luzesComRitmoNoPalco.push({ desenho, filtro, id: luz.id, ritmo: luz.ritmo, forca: luz.forca, caixa })
    }
    // O tremor reescreve o alpha das novas no próximo passo.
    if (luzesQueCrepitamNoPalco.length > 0) passoDoTremor = -1
    passoDoRitmo = RITMO_POR_DESENHAR
  }

  /**
   * A luz dos fogos e dos carimbos que iluminam: refeita só quando a lista, a
   * parede ou o período mudam. As duas no mesmo palco e na mesma cache.
   */
  function refazerFogos(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const revisao = `${quadro.revisao}|${tinta.fatorDaLuz}|${quadro.casa ?? ''}`
    if (quadro.fogos === fogosLidos && quadro.carimbos === carimbosLidos && revisao === revisaoDosFogos) return
    fogosLidos = quadro.fogos
    carimbosLidos = quadro.carimbos
    revisaoDosFogos = revisao
    // Os carimbos que iluminam, já juntos por célula: o conteúdo deles entra na chave.
    const pontosDosCarimbos = luzesDosCarimbos(quadro.carimbos, quadro.casa)
    // Lista nova com os mesmos fogos (snapshot novo do jogador, outro objeto que mudou): nada a refazer.
    const chave = `${revisao}|${conteudoDosFogos(quadro.fogos)}|${conteudoDosCarimbos(pontosDosCarimbos)}`
    if (chave === chaveDosFogos) return
    chaveDosFogos = chave
    versaoDosFogos += 1
    for (const luz of luzesDosFogosNoPalco) luz.desenho.destroy()
    luzesDosFogosNoPalco = []
    for (const facho of fachosNoPalco) facho.desenho.destroy()
    fachosNoPalco = []
    passoDoGiro = GIRO_POR_DESENHAR
    const lista = quadro.fogos ?? []
    // Mapa sem objeto nem carimbo de luz não pede os obstáculos nem cria nada.
    if (!lista.some(fogoAcendeLuz) && pontosDosCarimbos.length === 0) {
      poligonosDosFogos.clear()
      return
    }
    if (obstaculosGuardados === null || obstaculosGuardados.revisao !== quadro.revisao) obstaculosGuardados = { revisao: quadro.revisao, lista: quadro.obstaculos() }
    // O fogo sempre treme, menos a lanterna do farol (o facho é o movimento dela); do carimbo, só o que a tabela manda.
    const luzes: LuzQueTalvezTreme[] = [
      ...luzesDosFogos(lista, obstaculosGuardados.lista, tinta.fatorDaLuz, poligonosDosFogos, quadro.casa).map((luz) => ({ ...luz, treme: luz.facho === undefined })),
      ...luzesDosPontosDeCarimbo(pontosDosCarimbos, obstaculosGuardados.lista, tinta.fatorDaLuz, poligonosDosFogos, quadro.casa),
    ]
    const vivas = new Set(luzes.map((l) => `${l.id}|${l.x}|${l.y}|${l.raio}`))
    for (const chaveDaLuz of poligonosDosFogos.keys()) if (!vivas.has(chaveDaLuz)) poligonosDosFogos.delete(chaveDaLuz)
    for (const luz of luzes) {
      const desenho = new Graphics()
      desenho.blendMode = 'add'
      desenho.poly(luz.poligono, true).fill({ texture: queda, matrix: matrizDaLuz(luz), textureSpace: 'global', color: luz.cor, alpha: 1 })
      desenho.alpha = luz.forca
      clarosDosFogos.addChild(desenho)
      const caixa = { minX: luz.x - luz.raio, minY: luz.y - luz.raio, maxX: luz.x + luz.raio, maxY: luz.y + luz.raio }
      luzesDosFogosNoPalco.push({ desenho, fase: luz.fase, forca: luz.forca, treme: luz.treme, caixa })
      if (luz.facho === undefined) continue
      // O facho por cima do claro redondo, no mesmo tom e na mesma queda; a força dele também segue o período.
      const desenhoDoFacho = new Graphics()
      desenhoDoFacho.blendMode = 'add'
      desenhoDoFacho.alpha = luz.facho.forca * grampear01(tinta.fatorDaLuz)
      clarosDosFogos.addChild(desenhoDoFacho)
      fachosNoPalco.push({ desenho: desenhoDoFacho, luz, facho: luz.facho, caixa })
    }
    passoDoTremor = -1
  }

  /** Relê o "menos movimento" do sistema a cada `CONFERIR_MOVIMENTO_MS` (o tremor e o giro leem o mesmo). */
  function conferirMovimento(agora: number): void {
    if (Math.abs(agora - movimentoConferidoEm) < CONFERIR_MOVIMENTO_MS) return
    movimentoConferidoEm = agora
    reduzido = prefereMenosMovimento()
  }

  /** Alguma caixa está na vista de agora? */
  function algumaNaVista(quadro: QuadroDoMapaDeLuz, caixas: readonly { minX: number; minY: number; maxX: number; maxY: number }[]): boolean {
    const escala = quadro.vista.escala > 0 && Number.isFinite(quadro.vista.escala) ? quadro.vista.escala : 1
    const minX = -quadro.vista.x / escala
    const minY = -quadro.vista.y / escala
    const maxX = minX + quadro.vista.largura / escala
    const maxY = minY + quadro.vista.altura / escala
    return caixas.some((caixa) => caixa.minX <= maxX && caixa.maxX >= minX && caixa.minY <= maxY && caixa.maxY >= minY)
  }

  /**
   * O giro dos fachos do farol: com farol na vista e movimento normal, um passo a cada `QUADRO_DO_GIRO_MS`; com
   * menos movimento (ou fora da vista), o facho parado no ângulo da fase dele, sem segurar quadro nenhum.
   */
  function girar(quadro: QuadroDoMapaDeLuz): void {
    if (fachosNoPalco.length === 0) return
    const agora = performance.now()
    conferirMovimento(agora)
    const naVista = algumaNaVista(quadro, fachosNoPalco.map((f) => f.caixa))
    const passo = reduzido || !naVista ? -1 : Math.floor(agora / QUADRO_DO_GIRO_MS)
    if (passo === passoDoGiro) return
    passoDoGiro = passo
    for (const { desenho, luz, facho } of fachosNoPalco) {
      const angulo = anguloDoFacho(passo < 0 ? 0 : passo * QUADRO_DO_GIRO_MS, facho, luz.fase)
      desenho.clear()
      for (const cunha of cunhasDoFacho(luz, luz.poligono, luz.raio, facho, angulo)) {
        desenho.poly(cunha, true).fill({ texture: queda, matrix: matrizDaLuz(luz), textureSpace: 'global', color: luz.cor, alpha: 1 })
      }
    }
  }

  /**
   * O tremor leve: com fogo (ou carimbo que treme) aceso na vista e movimento
   * normal, um passo a cada 100 ms; senão, a força parada. A luz parada (os
   * cogumelos) não segura o passo nem é reescrita.
   */
  function tremer(quadro: QuadroDoMapaDeLuz): void {
    const crepitam = luzesQueCrepitamNoPalco.length > 0
    if (!crepitam && !luzesDosFogosNoPalco.some((luz) => luz.treme)) return
    const agora = performance.now()
    conferirMovimento(agora)
    const naVista = algumaNaVista(quadro, [...luzesDosFogosNoPalco.filter((luz) => luz.treme).map((luz) => luz.caixa), ...luzesQueCrepitamNoPalco.map((luz) => luz.caixa)])
    const passo = reduzido || !naVista ? -1 : Math.floor(agora / QUADRO_DO_TREMOR_MS)
    if (passo === passoDoTremor) return
    passoDoTremor = passo
    for (const luz of luzesDosFogosNoPalco) {
      if (luz.treme) luz.desenho.alpha = passo < 0 ? luz.forca : luz.forca * tremorDoFogo(passo * QUADRO_DO_TREMOR_MS, luz.fase)
    }
    for (const luz of luzesQueCrepitamNoPalco) luz.desenho.alpha = passo < 0 ? luz.forca : luz.forca * tremorDoFogo(passo * QUADRO_DO_TREMOR_MS, luz.fase)
  }

  /**
   * O RITMO (`Light.ritmo`): com uma delas na vista, um passo a cada
   * `QUADRO_DO_RITMO_MS`; o mapa só é refeito quando alguma força mudou de degrau.
   * Fora da vista, nada anda; com "menos movimento", a força parada do ritmo.
   */
  function bater(quadro: QuadroDoMapaDeLuz): void {
    if (luzesComRitmoNoPalco.length === 0) return
    conferirMovimento(performance.now())
    if (!algumaNaVista(quadro, luzesComRitmoNoPalco.map((luz) => luz.caixa))) return
    const passo = reduzido ? -1 : Math.floor(agoraDosRitmos() / QUADRO_DO_RITMO_MS)
    if (passo === passoDoRitmo) return
    passoDoRitmo = passo
    let mudou = false
    for (const { desenho, filtro, id, ritmo, forca } of luzesComRitmoNoPalco) {
      const degrau = Math.round(forcaDoRitmo(ritmo, passo * QUADRO_DO_RITMO_MS, id, reduzido) * DEGRAUS_DO_RITMO)
      const alfa = (forca * degrau) / DEGRAUS_DO_RITMO
      if (Math.abs(desenho.alpha - alfa) < 0.5 / DEGRAUS_DO_RITMO) continue
      desenho.alpha = alfa
      filtro.alpha = alfa * FILTRO_DA_COR
      mudou = true
    }
    if (mudou) versaoDoRitmo += 1
  }

  function refazerFundo(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const chave = `${tinta.rgb}|${quadro.mapa.largura}|${quadro.mapa.altura}`
    if (chave === chaveDoFundo) return
    chaveDoFundo = chave
    fundo.clear()
    // Só o mapa escurece: fora dele a textura fica branca (multiply por branco = nada muda).
    fundo.rect(0, 0, quadro.mapa.largura, quadro.mapa.altura).fill({ color: tinta.rgb })
  }

  function posicionarSprite(vista: Vista): void {
    const escala = vista.escala > 0 && Number.isFinite(vista.escala) ? vista.escala : 1
    sprite.position.set(-vista.x / escala, -vista.y / escala)
    sprite.scale.set(1 / ESCALA_DO_MAPA_DE_LUZ / escala)
  }

  /** O claro só no conhecido (a máscara presa ao contexto de `knownMask`), ou em todo lugar, como sempre. */
  function recortarPeloConhecido(conhecido: QuadroDoMapaDeLuz['conhecido']): void {
    if (conhecido !== null && conhecido !== undefined) {
      if (mascaraDoConhecido.context !== conhecido.contexto) mascaraDoConhecido.context = conhecido.contexto
      if (recorte.mask !== mascaraDoConhecido) recorte.setMask({ mask: mascaraDoConhecido })
      chaveDoConhecido = String(conhecido.revisao)
      return
    }
    // O `mask` do Pixi devolve `undefined` quando não há máscara.
    if (recorte.mask !== undefined && recorte.mask !== null) recorte.mask = null
    // Solta, a máscara volta a ser um Graphics comum: com o contexto vazio ela não desenha nada.
    if (mascaraDoConhecido.context !== contextoVazio) mascaraDoConhecido.context = contextoVazio
    chaveDoConhecido = ''
  }

  /** As três texturas da luz macia, do tamanho do mapa de luz (criadas na primeira vez). */
  function texturasMacias(largura: number, altura: number): { cru: RenderTexture; temp: RenderTexture; borrada: RenderTexture } {
    const nova = (): RenderTexture => RenderTexture.create({ width: largura, height: altura, resolution: 1, dynamic: true, scaleMode: 'linear' })
    texturasDaLuzMacia ??= { cru: nova(), temp: nova(), borrada: nova() }
    for (const t of [texturasDaLuzMacia.cru, texturasDaLuzMacia.temp, texturasDaLuzMacia.borrada]) {
      if (t.width !== largura || t.height !== altura) t.resize(largura, altura, 1)
    }
    return texturasDaLuzMacia
  }

  /**
   * LUZ MACIA: os claros desenhados à parte (sobre o preto, somando), borrados
   * em `luzMaciaPx` de mundo e somados de volta no recorte. A máscara do
   * conhecido vem DEPOIS do borrão: o claro macio não escorre para o nunca visto.
   */
  function amaciar(quadro: QuadroDoMapaDeLuz, largura: number, altura: number): boolean {
    if (borrao === null || quadro.luzMacia !== true) {
      if (luzes.parent !== recorte) {
        luzBorrada.removeFromParent()
        recorte.addChild(luzes)
      }
      return false
    }
    if (luzes.parent !== null) luzes.removeFromParent()
    if (luzBorrada.parent !== recorte) recorte.addChild(luzBorrada)
    const t = texturasMacias(largura, altura)
    renderizador.render({ container: luzes, target: t.cru, clear: true, clearColor: 0x000000, transform: matrizDaVista(quadro.vista, transformacao) })
    const escala = quadro.vista.escala > 0 && Number.isFinite(quadro.vista.escala) ? quadro.vista.escala : 1
    borrao.borrar(t.cru, t.temp, t.borrada, AJUSTE_DA_PENUMBRA.luzMaciaPx * escala * ESCALA_DO_MAPA_DE_LUZ)
    // Em px de mundo, como o sprite do mapa: o palco é desenhado pela mesma matriz da vista.
    if (luzBorrada.texture !== t.borrada) luzBorrada.texture = t.borrada
    luzBorrada.position.set(-quadro.vista.x / escala, -quadro.vista.y / escala)
    luzBorrada.scale.set(1 / ESCALA_DO_MAPA_DE_LUZ / escala)
    return true
  }

  function desenhar(quadro: QuadroDoMapaDeLuz): void {
    recortarPeloConhecido(quadro.conhecido)
    const macia = borrao !== null && quadro.luzMacia === true
    const chave = `${chaveDaGeometria}|${chaveDoFundo}|${chaveDaVista(quadro.vista)}|${versaoDosFogos}|${passoDoTremor}|${passoDoGiro}|${versaoDoRitmo}|${chaveDoConhecido}|${macia}`
    if (chave === chaveDoDesenho) return
    chaveDoDesenho = chave
    const largura = Math.max(1, Math.ceil(quadro.vista.largura * ESCALA_DO_MAPA_DE_LUZ))
    const altura = Math.max(1, Math.ceil(quadro.vista.altura * ESCALA_DO_MAPA_DE_LUZ))
    if (textura.width !== largura || textura.height !== altura) textura.resize(largura, altura, 1)
    amaciar(quadro, largura, altura)
    renderizador.render({ container: palco, target: textura, clear: true, clearColor: BRANCO, transform: matrizDaVista(quadro.vista, transformacao) })
    medidas.refeitos += 1
  }

  function desenharContorno(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const alfa = alfaDoContorno(tinta)
    const escala = quadro.vista.escala > 0 && Number.isFinite(quadro.vista.escala) ? quadro.vista.escala : 1
    if (alfa <= 0.01 || quadro.fichas.length === 0) {
      contorno.visible = false
      return
    }
    contorno.visible = true
    // O desenho é relativo à primeira ficha e o Graphics anda até ela pela posição. A ficha que desliza só move o
    // Graphics; refazer a geometria a cada quadro fazia o Pixi reconstruir as instruções da cena inteira em todo quadro
    // (cidade cheia, C3b: 0,5 ms no p95 do quadro da jogadora). A geometria só refaz com tinta, zoom, raio ou distância
    // entre as fichas novos.
    const primeira = quadro.fichas[0] ?? { x: 0, y: 0 }
    contorno.position.set(primeira.x, primeira.y)
    const chave = `${alfa}|${escala}|${quadro.fichas.map((f) => `${f.x - primeira.x},${f.y - primeira.y},${f.raio}`).join(';')}`
    if (chave === chaveDoContorno) return
    chaveDoContorno = chave
    const creme = CONTORNO_DA_FICHA_PX / escala
    const fio = FIO_DO_CONTORNO_PX / escala
    contorno.clear()
    for (const ficha of quadro.fichas) {
      const x = ficha.x - primeira.x
      const y = ficha.y - primeira.y
      contorno.circle(x, y, ficha.raio + creme / 2).stroke({ width: creme, color: COR_DO_CONTORNO, alpha: alfa })
      contorno.circle(x, y, ficha.raio + creme + fio / 2).stroke({ width: fio, color: COR_DO_FIO, alpha: ALFA_DO_FIO * alfa })
    }
  }

  function atualizar(quadro: QuadroDoMapaDeLuz | null): void {
    const tinta = quadro === null ? null : quadro.tinta
    if (quadro === null || tinta === null) {
      sprite.visible = false
      contorno.visible = false
      // Sem tinta, nem no mundo: de dia a cena fica com os mesmos filhos de antes da Luz.
      if (sprite.parent !== null) sprite.removeFromParent()
      if (contorno.parent !== null) contorno.removeFromParent()
      return
    }
    const inicio = performance.now()
    const refeitosAntes = medidas.refeitos
    refazerGeometria(quadro, tinta)
    refazerFogos(quadro, tinta)
    tremer(quadro)
    bater(quadro)
    girar(quadro)
    refazerFundo(quadro, tinta)
    desenhar(quadro)
    posicionarSprite(quadro.vista)
    sprite.alpha = tinta.alfa
    sprite.visible = true
    desenharContorno(quadro, tinta)
    if (medidas.refeitos !== refeitosAntes) {
      medidas.ultimoMs = performance.now() - inicio
      medidas.maiorMs = Math.max(medidas.maiorMs, medidas.ultimoMs)
    }
  }

  function destruir(): void {
    // Fora do mundo antes: o `app.destroy` com filhos não destrói de novo o que já se foi.
    sprite.removeFromParent()
    contorno.removeFromParent()
    sprite.destroy()
    contorno.destroy()
    // O borrão recebido em `criarMapaDeLuz` é deste mapa: sai junto.
    borrao?.destruir()
    // Os claros podem estar fora do palco (luz macia): destruídos à parte.
    luzes.destroy({ children: true })
    luzBorrada.destroy()
    palco.destroy({ children: true })
    contextoVazio.destroy()
    if (texturasDaLuzMacia !== null) for (const t of [texturasDaLuzMacia.cru, texturasDaLuzMacia.temp, texturasDaLuzMacia.borrada]) t.destroy(true)
    texturasDaLuzMacia = null
    textura.destroy(true)
    queda.destroy(true)
    poligonos.clear()
    poligonosDosFogos.clear()
    luzesDosFogosNoPalco = []
    luzesQueCrepitamNoPalco = []
    luzesComRitmoNoPalco = []
    fachosNoPalco = []
    obstaculosGuardados = null
  }

  return { sprite, nos: [sprite], contorno, medidas, atualizar, destruir }
}
