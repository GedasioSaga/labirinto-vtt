import { Container, Graphics, GraphicsContext, Matrix, RenderTexture, Sprite, Texture, type StrokeInput } from 'pixi.js'
import type { Light, LuzViva, MapData, RegionPoint, RitmoDaLuz } from '../types/map'
import { fogoAcendeLuz, luzesDosCarimbos, type CarimboQueIlumina, type FogoQueIlumina } from '../lib/luzDoFogo'
import { anguloDoFacho, cunhasDoFacho, type FachoQueGira } from '../lib/fachoDoFarol'
import { forcaDaLuzViva, LUZ_VIVA_PADRAO } from '../lib/luzViva'
import { agoraDosRitmos, ehAnimacaoNova, faseDoId, forcaDoRitmo, tremorDoFogo } from '../lib/ritmoDaLuz'
import { nivelDaMusicaAgora } from '../lib/sons/nivelDaMusica'
import type { Segment } from '../lib/visibility'
import { movimentoReduzido } from '../lib/movimento'
import type { EscuroDaCaverna } from '../regras/caverna/escuro'
import type { LuzesDaCena } from './cidade/luzesDaCena'
import { criarLuzesNoPalco } from './cidade/luzesNoPalco'
import { quadroDaAnimacao } from '../regras/luz/animacoes'
import type { Arco } from './fichas/moldura/texturasDaMoldura'
import { brilhoDaLuz, brilhoDoObjeto, conteudoDoBrilho, desenharBrilho, type FogoQueBrilha, type OndeBrilha } from './luz/brilho'
import { criarClarosDosTelhados, type JanelasNoMapa } from './luz/clarosDosTelhados'
import { criarClaroVivo, criarTexturasDosDesenhos, type ClaroVivo } from './luz/claroVivo'
import { criarEscuroDaCaverna, TINTA_SO_DA_CAVERNA } from './luz/escuroDaCaverna'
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
  fachoNaVista,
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
import { TRANSPARENTE, criarPorCimaDaTinta, deitarNaVista, tamanhoDaFolha, type QuadroPorCima } from './luz/porCima'
import { criarQuedaViva, matrizRedonda, texturaDaQueda, texturaDoBrilho } from './luz/quedas'
import { criarQuedasDaForma } from './luz/quedasDaForma'
import { corViva, ganhoDoRealce, ganhoPorCima, opacidadeDoBrilho } from './luz/realce'
import { AJUSTE_DA_PENUMBRA, criarBorrao, type Borrao } from './mapaDePenumbra'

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
 * A caverna escura é a exceção: ela liga o mapa de luz de dia, só para dentro
 * dela (`luz/escuroDaCaverna.ts`).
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
export { QUEDA_DA_LUZ, TINTA_NO_EDITOR, alfaDaTintaNoEditor, corDaTinta, criarRevisao, mesmoConteudo, tintaDaCena, tintaDoAmbiente, tintaDoJogador, tintaDoPeriodo } from './luz/partePura'
export type { CacheDePoligonos, LuzDoFogo, LuzNoMapa, LuzQueTalvezTreme, Tinta, Vista }
export type { Revisao } from './luz/partePura'

// ───────────────────────────────────────────────────────────────────────────
// Pixi
// ───────────────────────────────────────────────────────────────────────────

/** O pedaço do renderer que o mapa usa (o `app.renderer`; nos testes, um falso que conta). */
export interface RenderizadorDoMapaDeLuz {
  render(opcoes: { container: Container; target: RenderTexture; clear: boolean; clearColor: number | [number, number, number, number]; transform: Matrix }): void
}

/** A ficha que ganha o contorno creme, em coordenadas de mundo. */
export interface FichaComContorno {
  x: number
  y: number
  raio: number
  /** Só estes pedaços do contorno: o resto passaria por cima da cabeça que sai do anel. Ausente = o círculo inteiro. */
  arcos?: readonly Arco[]
}

/**
 * Cada arco é um caminho próprio (`beginPath`): com um `moveTo` antes dele, o primeiro ponto entrava duas vezes, e o Pixi
 * não desenhava o começo do arco.
 */
function tracarOContorno(g: Graphics, x: number, y: number, raio: number, arcos: readonly Arco[] | undefined, traco: StrokeInput): void {
  if (arcos === undefined) g.circle(x, y, raio).stroke(traco)
  else for (const [de, ate] of arcos) g.beginPath().arc(x, y, raio, de, ate).stroke(traco)
}

export interface QuadroDoMapaDeLuz {
  /** `null` = dia: só a caverna escura liga o mapa de luz. */
  tinta: Tinta | null
  /** Muda quando muda luz ou parede (`criarRevisao`); a geometria só é refeita então. */
  revisao: number
  /** Lidas só quando a revisão ou o período mudam. */
  luzes: () => readonly Light[]
  /** As janelas acesas dos telhados: valem no telhado inteiro, fora do recorte do `conhecido`. Entram na `revisao`. Ausente = nenhuma. */
  janelas?: JanelasNoMapa
  obstaculos: () => Segment[]
  /** Tamanho do mapa em px de mundo: fora dele a tela não escurece, salvo com `alemDaBorda`. */
  mapa: { largura: number; altura: number }
  /** Há fundo da cena em volta do mapa: a tinta segue por ele. Uma tinta só, senão a emenda risca a borda do mapa. */
  alemDaBorda?: boolean
  vista: Vista
  fichas: readonly FichaComContorno[]
  /**
   * Os objetos do mapa: o Fogo acende luz (`luzesDosFogos`). No jogador, a lista
   * já recortada pela visão: fogo que ele não vê não ilumina. A MESMA lista
   * (referência) entre quadros não refaz a geometria. Ausente = sem luz de fogo.
   */
  fogos?: readonly FogoQueBrilha[]
  /** A vista dos móveis do mapa: na 3/4 a chama sobe, e o brilho sobe com ela. */
  vistaDosMoveis?: MapData['vistaDosMoveis']
  /**
   * Os carimbos do mapa: os que estão em `LUZ_DOS_CARIMBOS` (`lib/luzDoFogo.ts`)
   * acendem luz, juntos por célula (`luzesDosCarimbos`). No jogador, os que ele
   * recebeu. Mesma regra de referência dos `fogos`. Ausente = sem luz de carimbo.
   */
  carimbos?: readonly CarimboQueIlumina[]
  /** A grade do mapa em px de mundo: o alcance da luz do fogo é em casas dele. Ausente = a grade de referência dos móveis. */
  casa?: number
  /** As janelas e as lanternas da cidade (`cidade/luzesDaCena.ts`), já com a hora. Ausente = apagadas, ou sem cidade. */
  daCidade?: LuzesDaCena | null
  /** O escuro da caverna do andar (`luz/escuroDaCaverna.ts`). Ausente = sem caverna, ou clara. */
  escuro?: EscuroDaCaverna | null
  /** De onde sai a luz da peça com o meio dentro da rocha. Ausente = do meio dela. */
  deOnde?: (peca: RegionPoint) => RegionPoint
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
  /** O que entra no mundo, em ordem (`pixi/luz/noMundo.ts`): o `sprite` e, com a luz viva ligada, o ganho e o brilho (`pixi/luz/porCima.ts`). */
  readonly nos: readonly Container[]
  /** O contorno da própria ficha: logo acima do sprite (não escurece). */
  readonly contorno: Graphics
  readonly medidas: MedidasDoMapaDeLuz
  /** `null`, ou sem tinta (dia) e sem caverna escura: esconde tudo e não desenha. */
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
/** Até onde a tinta vai além do mapa quando há fundo em volta, em px de mundo: mais longe do que a câmera chega. */
const ALEM_DA_BORDA = 200_000

/** `borrao`: o da penumbra (`criarBorrao`), para a luz macia; ausente = a beira seca de sempre. */
export function criarMapaDeLuz(renderizador: RenderizadorDoMapaDeLuz, opcoes: { borrao?: Borrao | null } = {}): MapaDeLuz {
  const borrao = opcoes.borrao ?? null
  const queda = texturaDaQueda()
  const nevoaDaChama = texturaDoBrilho()
  // O claro com realce (`luz/realce.ts`): cobre a tinta em vez de só somar. Repintado quando a força muda.
  const quedaViva = criarQuedaViva(forcaDaLuzViva(LUZ_VIVA_PADRAO, 'realce'))
  // A queda da luz com raio claro ou cone (`Light.forma`): uma textura por forma. Sem elas, nada é criado.
  const quedasDaForma = criarQuedasDaForma()
  // Os desenhos das luzes animadas (fachos, anéis, espiral, névoa): cada um só é pintado quando uma luz o usa.
  const texturasDosDesenhos = criarTexturasDosDesenhos()
  const porCima = criarPorCimaDaTinta(renderizador)
  let realce = 0
  // `dynamic`: sem ele o Sprite do Pixi não ouve o `resize` da textura e guarda o
  // tamanho antigo; a janela que cresce à noite deixava a tinta só num retângulo
  // no canto superior esquerdo, do tamanho da tela de antes.
  const textura = RenderTexture.create({ width: 1, height: 1, resolution: 1, dynamic: true })
  const sprite = new Sprite(textura)
  sprite.label = 'mapaDeLuz'
  sprite.blendMode = 'multiply'
  sprite.eventMode = 'none'
  sprite.visible = false
  const soATinta: readonly Container[] = [sprite]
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
  // Os claros juntos: no `recorte` (com a máscara do conhecido, quando há) ou, com a luz macia ou o realce, desenhados à
  // parte antes de entrar nele: a luz macia borra, e o ganho do realce lê a mesma soma.
  const luzes = new Container()
  // A caverna escura: a luz que nasce nela entra inteira a qualquer hora, e só o derrame dela lá fora segue a hora. Daí o lugar próprio dos
  // claros e dos filtros de dentro.
  const escuro = criarEscuroDaCaverna(porCima.brilhos, ALEM_DA_BORDA)
  const daCidade = criarLuzesNoPalco(porCima.brilhos, { queda, nevoa: nevoaDaChama })
  luzes.addChild(escuro.folha, daCidade.claros, claros, clarosDosFogos, clarosQueCrepitam)
  // Os parados que nascem na caverna, num desenho só, como os `claros`.
  const clarosDeDentro = new Graphics()
  clarosDeDentro.blendMode = 'add'
  escuro.claros.addChild(clarosDeDentro)
  const recorte = new Container()
  // O filtro da cor das luzes com ritmo (`FILTRO_DA_COR`): entre a tinta e os claros, e nunca no borrão da luz macia.
  const filtrosDaCor = new Container()
  recorte.addChild(escuro.no, filtrosDaCor, luzes)
  let chaveDoEscuro = ''
  const contextoVazio = new GraphicsContext()
  const mascaraDoConhecido = new Graphics(contextoVazio)
  const claroAParte = new Sprite(Texture.EMPTY)
  let borraoComOpacidade: Borrao | null = null
  const folhas = new Map<'cru' | 'temp' | 'borrada', RenderTexture>()
  let chaveDoConhecido = ''
  const clarosDosTelhados = criarClarosDosTelhados(queda)
  palco.addChild(fundo, recorte, mascaraDoConhecido, clarosDosTelhados.no, escuro.veu)
  let luzesDosFogosNoPalco: { desenho: Graphics; fase: number; forca: number; treme: boolean; brilho: Graphics | null; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  // As luzes que crepitam (refeitas com a geometria das luzes, não com a dos fogos): tremem no mesmo passo.
  let luzesQueCrepitamNoPalco: { desenho: Graphics; fase: number; forca: number; brilho: Graphics | null; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  // As luzes com ritmo (`Light.ritmo`), no mesmo palco das que crepitam, cada uma na sua conta.
  let luzesComRitmoNoPalco: { desenho: Graphics; filtro: Graphics; brilho: Graphics | null; id: string; ritmo: RitmoDaLuz; forca: number; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
  // As que além da força mudam de tamanho, de lugar, de cor ou de desenho (`regras/luz/animacoes.ts`).
  let luzesVivasNoPalco: { claro: ClaroVivo; brilho: Graphics | null; id: string; ritmo: RitmoDaLuz; cor: number; forca: number; caixa: { minX: number; minY: number; maxX: number; maxY: number } }[] = []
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
  let reduzido = movimentoReduzido()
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
  let chaveDaCidade = ''

  /** A queda desta luz com esta força de realce, já no lugar. */
  function quedaDe(luz: Pick<LuzNoMapa, 'x' | 'y' | 'raio' | 'forma'>, forca: number): { texture: Texture; matrix: Matrix } {
    if (luz.forma !== undefined) return quedasDaForma.deitar({ x: luz.x, y: luz.y, forma: luz.forma }, luz.raio, forca)
    return { texture: forca > 0 ? quedaViva.textura : queda, matrix: matrizRedonda(luz.x, luz.y, luz.raio) }
  }

  /** O claro de uma luz neste desenho: a queda e a cor de sempre, somando, ou as do realce, cobrindo a tinta. */
  function pintarClaro(desenho: Graphics, poligono: RegionPoint[], luz: LuzNoMapa, alpha: number): void {
    desenho.blendMode = realce > 0 ? 'normal' : 'add'
    desenho.poly(poligono, true).fill({ ...quedaDe(luz, realce), textureSpace: 'global', color: corViva(luz.cor, realce), alpha })
  }

  /** A névoa desta chama, já no palco do brilho; `null` = a luz não tem chama. */
  function porBrilho(luz: LuzNoMapa, onde: OndeBrilha | null): Graphics | null {
    if (onde === null) return null
    const desenho = desenharBrilho(luz, onde, nevoaDaChama)
    porCima.brilhos.addChild(desenho)
    return desenho
  }

  /** O claro de uma luz animada, na mesma queda e na mesma cor das outras. O `bater` o põe no quadro de agora. */
  function animar(luz: LuzNoMapa): ClaroVivo {
    const comQueda = (forca: number) => (x: number, y: number, raio: number) => quedaDe({ x, y, raio, ...(luz.forma !== undefined ? { forma: luz.forma } : {}) }, forca)
    return criarClaroVivo(luz, {
      queda: comQueda(realce),
      desenho: (figura) => texturasDosDesenhos.de(figura, realce),
      cor: (cor) => corViva(cor, realce),
      mistura: realce > 0 ? 'normal' : 'add',
      filtro: { queda: comQueda(0), opacidade: FILTRO_DA_COR },
    })
  }

  function refazerGeometria(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const chave = `${quadro.revisao}|${tinta.fatorDaLuz}|${realce}|${quadro.casa ?? ''}|${chaveDoEscuro}`
    if (chave === chaveDaGeometria) return
    chaveDaGeometria = chave
    medidas.geometrias += 1
    const acesas = quadro.luzes().filter(escuro.aparece)
    // Sem luz acesa ninguém pergunta o que tapa: num mapa grande com relevo, montar essa lista pesava mais que o gesto.
    const obstaculos = acesas.length === 0 ? [] : quadro.obstaculos()
    const luzes = luzesDoMapa(acesas, obstaculos, escuro.fatorDaLuz, poligonos)
    // O cache só guarda as poses de agora: luz que andou não deixa o raycast velho para trás.
    const vivas = new Set(luzes.map((l) => `${l.id}|${l.x}|${l.y}|${l.raio}`))
    for (const chaveDaLuz of poligonos.keys()) if (!vivas.has(chaveDaLuz)) poligonos.delete(chaveDaLuz)
    clarosDosTelhados.refazer(quadro.janelas, escuro.fatorDaLuz)
    claros.clear()
    clarosDeDentro.clear()
    for (const crepitante of luzesQueCrepitamNoPalco) {
      crepitante.desenho.destroy()
      crepitante.brilho?.destroy()
    }
    luzesQueCrepitamNoPalco = []
    for (const comRitmo of luzesComRitmoNoPalco) {
      // O filtro usa a geometria do claro: sai antes do dono dela.
      comRitmo.filtro.destroy()
      comRitmo.desenho.destroy()
      comRitmo.brilho?.destroy()
    }
    luzesComRitmoNoPalco = []
    for (const viva of luzesVivasNoPalco) {
      viva.claro.destruir()
      viva.brilho?.destroy()
    }
    luzesVivasNoPalco = []
    quedasDaForma.comecar()
    for (const luz of luzes) {
      const deDentro = escuro.nasceDentro(luz)
      if (luz.crepita !== true && luz.ritmo === undefined) {
        pintarClaro(deDentro ? clarosDeDentro : claros, luz.poligono, luz, luz.forca)
        continue
      }
      const ondeOClaro = deDentro ? escuro.claros : clarosQueCrepitam
      const ondeOFiltro = deDentro ? escuro.filtros : filtrosDaCor
      const caixa = { minX: luz.x - luz.raio, minY: luz.y - luz.raio, maxX: luz.x + luz.raio, maxY: luz.y + luz.raio }
      const brilho = porBrilho(luz, brilhoDaLuz(luz, luz.raio, quadro.casa))
      if (luz.ritmo !== undefined && ehAnimacaoNova(luz.ritmo)) {
        const claro = animar(luz)
        ondeOClaro.addChild(claro.no)
        if (claro.filtro !== null) ondeOFiltro.addChild(claro.filtro)
        luzesVivasNoPalco.push({ claro, brilho, id: luz.id, ritmo: luz.ritmo, cor: luz.cor, forca: luz.forca, caixa })
        continue
      }
      const desenho = new Graphics()
      pintarClaro(desenho, luz.poligono, luz, 1)
      desenho.alpha = luz.forca
      ondeOClaro.addChild(desenho)
      if (luz.ritmo === undefined) {
        luzesQueCrepitamNoPalco.push({ desenho, fase: faseDoId(luz.id), forca: luz.forca, brilho, caixa })
        continue
      }
      // O filtro multiplica pela queda de sempre: a do realce tem outra opacidade, então ele ganha um desenho só dele.
      const filtro = realce > 0 ? new Graphics() : new Graphics(desenho.context)
      if (realce > 0) filtro.poly(luz.poligono, true).fill({ ...quedaDe(luz, 0), textureSpace: 'global', color: luz.cor, alpha: 1 })
      filtro.blendMode = 'multiply'
      filtro.alpha = luz.forca * FILTRO_DA_COR
      ondeOFiltro.addChild(filtro)
      luzesComRitmoNoPalco.push({ desenho, filtro, brilho, id: luz.id, ritmo: luz.ritmo, forca: luz.forca, caixa })
    }
    quedasDaForma.varrer()
    // O tremor reescreve o alpha das novas no próximo passo.
    if (luzesQueCrepitamNoPalco.length > 0) passoDoTremor = -1
    passoDoRitmo = RITMO_POR_DESENHAR
  }

  /**
   * A luz dos fogos e dos carimbos que iluminam: refeita só quando a lista, a
   * parede ou o período mudam. As duas no mesmo palco e na mesma cache.
   */
  function refazerFogos(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const revisao = `${quadro.revisao}|${tinta.fatorDaLuz}|${quadro.casa ?? ''}|${realce}|${quadro.vistaDosMoveis ?? ''}|${chaveDoEscuro}`
    if (quadro.fogos === fogosLidos && quadro.carimbos === carimbosLidos && revisao === revisaoDosFogos) return
    fogosLidos = quadro.fogos
    carimbosLidos = quadro.carimbos
    revisaoDosFogos = revisao
    // Os carimbos que iluminam, já juntos por célula: o conteúdo deles entra na chave.
    const pontosDosCarimbos = luzesDosCarimbos(quadro.carimbos, quadro.casa).filter(escuro.aparece)
    // Lista nova com os mesmos fogos (snapshot novo do jogador, outro objeto que mudou): nada a refazer.
    const chave = `${revisao}|${conteudoDosFogos(quadro.fogos)}|${conteudoDosCarimbos(pontosDosCarimbos)}|${conteudoDoBrilho(quadro.fogos)}`
    if (chave === chaveDosFogos) return
    chaveDosFogos = chave
    versaoDosFogos += 1
    for (const luz of luzesDosFogosNoPalco) {
      luz.desenho.destroy()
      luz.brilho?.destroy()
    }
    luzesDosFogosNoPalco = []
    for (const facho of fachosNoPalco) facho.desenho.destroy()
    fachosNoPalco = []
    passoDoGiro = GIRO_POR_DESENHAR
    const lista = (quadro.fogos ?? []).filter(escuro.aparece)
    // Mapa sem objeto nem carimbo de luz não pede os obstáculos nem cria nada.
    if (!lista.some(fogoAcendeLuz) && pontosDosCarimbos.length === 0) {
      poligonosDosFogos.clear()
      return
    }
    if (obstaculosGuardados === null || obstaculosGuardados.revisao !== quadro.revisao) obstaculosGuardados = { revisao: quadro.revisao, lista: quadro.obstaculos() }
    // O fogo sempre treme, menos a lanterna do farol (o facho é o movimento dela) e a lâmpada de hoje; do carimbo, só o que a tabela manda.
    const luzes: LuzQueTalvezTreme[] = [
      ...luzesDosFogos(lista, obstaculosGuardados.lista, escuro.fatorDaLuz, poligonosDosFogos, quadro.casa, quadro.deOnde).map((luz) => ({ ...luz, treme: luz.facho === undefined && luz.semTremer !== true })),
      ...luzesDosPontosDeCarimbo(pontosDosCarimbos, obstaculosGuardados.lista, escuro.fatorDaLuz, poligonosDosFogos, quadro.casa),
    ]
    const vivas = new Set(luzes.map((l) => `${l.id}|${l.x}|${l.y}|${l.raio}`))
    for (const chaveDaLuz of poligonosDosFogos.keys()) if (!vivas.has(chaveDaLuz)) poligonosDosFogos.delete(chaveDaLuz)
    const objetos = new Map(lista.map((fogo) => [fogo.id, fogo]))
    for (const luz of luzes) {
      const ondeOClaro = escuro.nasceDentro(luz) ? escuro.claros : clarosDosFogos
      const desenho = new Graphics()
      pintarClaro(desenho, luz.poligono, luz, 1)
      desenho.alpha = luz.forca
      ondeOClaro.addChild(desenho)
      // O carimbo que ilumina não é achado aqui: ele já tem o brilho dele (`brilhoDosCarimbos.ts`).
      const objeto = objetos.get(luz.id)
      const brilho = objeto === undefined ? null : porBrilho(luz, brilhoDoObjeto(objeto, luz.raio, quadro.casa, quadro.vistaDosMoveis))
      const caixa = { minX: luz.x - luz.raio, minY: luz.y - luz.raio, maxX: luz.x + luz.raio, maxY: luz.y + luz.raio }
      luzesDosFogosNoPalco.push({ desenho, fase: luz.fase, forca: luz.forca, treme: luz.treme, brilho, caixa })
      if (luz.facho === undefined) continue
      // O facho por cima do claro redondo, no mesmo tom e na mesma queda; a força dele também segue o período.
      const desenhoDoFacho = new Graphics()
      desenhoDoFacho.alpha = luz.facho.forca * grampear01(escuro.fatorDaLuz(luz))
      ondeOClaro.addChild(desenhoDoFacho)
      fachosNoPalco.push({ desenho: desenhoDoFacho, luz, facho: objeto === undefined ? luz.facho : fachoNaVista(luz.facho, objeto, quadro.vistaDosMoveis), caixa })
    }
    passoDoTremor = -1
  }

  /** Relê o "menos movimento" do sistema a cada `CONFERIR_MOVIMENTO_MS` (o tremor e o giro leem o mesmo). */
  function conferirMovimento(agora: number): void {
    if (Math.abs(agora - movimentoConferidoEm) < CONFERIR_MOVIMENTO_MS) return
    movimentoConferidoEm = agora
    reduzido = movimentoReduzido()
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
      const angulo = anguloDoFacho(passo < 0 ? null : passo * QUADRO_DO_GIRO_MS, facho, luz.fase)
      desenho.clear()
      for (const cunha of cunhasDoFacho(luz, luz.poligono, luz.raio, facho, angulo)) {
        pintarClaro(desenho, cunha, luz, 1)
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
    for (const luz of [...luzesDosFogosNoPalco.filter((l) => l.treme), ...luzesQueCrepitamNoPalco]) {
      luz.desenho.alpha = passo < 0 ? luz.forca : luz.forca * tremorDoFogo(passo * QUADRO_DO_TREMOR_MS, luz.fase)
      if (luz.brilho !== null) luz.brilho.alpha = luz.desenho.alpha
    }
  }

  /**
   * O RITMO (`Light.ritmo`): com uma delas na vista, um passo a cada
   * `QUADRO_DO_RITMO_MS`; o mapa só é refeito quando alguma força mudou de degrau.
   * Fora da vista, nada anda; com "menos movimento", a força parada do ritmo.
   */
  function bater(quadro: QuadroDoMapaDeLuz): void {
    if (luzesComRitmoNoPalco.length === 0 && luzesVivasNoPalco.length === 0) return
    conferirMovimento(performance.now())
    if (!algumaNaVista(quadro, [...luzesComRitmoNoPalco, ...luzesVivasNoPalco].map((luz) => luz.caixa))) return
    const passo = reduzido ? -1 : Math.floor(agoraDosRitmos() / QUADRO_DO_RITMO_MS)
    if (passo === passoDoRitmo) return
    passoDoRitmo = passo
    let mudou = false
    for (const { desenho, filtro, brilho, id, ritmo, forca } of luzesComRitmoNoPalco) {
      const degrau = Math.round(forcaDoRitmo(ritmo, passo * QUADRO_DO_RITMO_MS, id, reduzido) * DEGRAUS_DO_RITMO)
      const alfa = (forca * degrau) / DEGRAUS_DO_RITMO
      if (Math.abs(desenho.alpha - alfa) < 0.5 / DEGRAUS_DO_RITMO) continue
      desenho.alpha = alfa
      filtro.alpha = alfa * FILTRO_DA_COR
      if (brilho !== null) brilho.alpha = alfa
      mudou = true
    }
    // Quem segue a música lê o som desta página; sem luz assim, ninguém mede nada.
    const nivel = !reduzido && luzesVivasNoPalco.some(({ ritmo }) => ritmo.tipo === 'musica') ? nivelDaMusicaAgora() : null
    for (const { claro, brilho, id, ritmo, cor, forca } of luzesVivasNoPalco) {
      const animado = quadroDaAnimacao(ritmo, passo * QUADRO_DO_RITMO_MS, id, cor, reduzido, nivel)
      claro.por(animado, cor, forca)
      if (brilho !== null) brilho.alpha = forca * animado.forca
      mudou = true
    }
    if (mudou) versaoDoRitmo += 1
  }

  function refazerFundo(quadro: QuadroDoMapaDeLuz, tinta: Tinta): void {
    const alem = quadro.alemDaBorda === true ? ALEM_DA_BORDA : 0
    const chave = `${tinta.rgb}|${quadro.mapa.largura}|${quadro.mapa.altura}|${alem}`
    if (chave === chaveDoFundo) return
    chaveDoFundo = chave
    fundo.clear()
    // Sem fundo em volta, só o mapa escurece: fora dele a textura fica branca (multiply por branco = nada muda).
    fundo.rect(-alem, -alem, quadro.mapa.largura + alem * 2, quadro.mapa.altura + alem * 2).fill({ color: tinta.rgb })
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

  /** Uma textura do tamanho do mapa de luz, criada na primeira vez que alguém a pede. */
  function folha(nome: 'cru' | 'temp' | 'borrada', largura: number, altura: number): RenderTexture {
    const guardada = folhas.get(nome)
    if (guardada === undefined) {
      const nova = RenderTexture.create({ width: largura, height: altura, resolution: 1, dynamic: true, scaleMode: 'linear' })
      folhas.set(nome, nova)
      return nova
    }
    if (guardada.width !== largura || guardada.height !== altura) guardada.resize(largura, altura, 1)
    return guardada
  }

  /**
   * OS CLAROS À PARTE: com a LUZ MACIA, borrados em `luzMaciaPx` de mundo; com o REALCE, para o ganho ler a soma das
   * luzes; com a CAVERNA ESCURA, para apagar o derrame lá fora sem furar a tinta. Voltam ao recorte num sprite só. A
   * máscara do conhecido vem DEPOIS: o claro macio não escorre para o nunca visto. Devolve a soma, ou `null` quando os
   * claros vão direto ao recorte, como sempre.
   */
  function separarOsClaros(quadro: QuadroDoMapaDeLuz, largura: number, altura: number, comGanho: boolean): Texture | null {
    const borrar = quadro.luzMacia === true ? borrao : null
    if (borrar === null && realce === 0 && !comGanho && !escuro.apaga()) {
      if (luzes.parent !== recorte) {
        claroAParte.removeFromParent()
        recorte.addChild(luzes)
      }
      return null
    }
    if (luzes.parent !== null) luzes.removeFromParent()
    if (claroAParte.parent !== recorte) recorte.addChild(claroAParte)
    claroAParte.blendMode = realce > 0 ? 'normal' : 'add'
    const cru = folha('cru', largura, altura)
    renderizador.render({ container: luzes, target: cru, clear: true, clearColor: TRANSPARENTE, transform: matrizDaVista(quadro.vista, transformacao) })
    const soma = borrar === null ? cru : folha('borrada', largura, altura)
    if (borrar !== null) {
      // O borrão recebido limpa a textura com opacidade cheia: somando não aparece, mas com o realce, que cobre a tinta pela
      // opacidade, tudo o que a luz não alcança ficava preto na tela da jogadora.
      if (realce > 0) borraoComOpacidade ??= criarBorrao({ render: (pedido) => renderizador.render({ ...pedido, clearColor: TRANSPARENTE }) })
      const quemBorra = realce > 0 && borraoComOpacidade !== null ? borraoComOpacidade : borrar
      const escala = quadro.vista.escala > 0 && Number.isFinite(quadro.vista.escala) ? quadro.vista.escala : 1
      quemBorra.borrar(cru, folha('temp', largura, altura), soma, AJUSTE_DA_PENUMBRA.luzMaciaPx * escala * ESCALA_DO_MAPA_DE_LUZ)
    }
    // Em px de mundo, como o sprite do mapa: o palco é desenhado pela mesma matriz da vista.
    if (claroAParte.texture !== soma) claroAParte.texture = soma
    deitarNaVista(claroAParte, quadro.vista)
    return soma
  }

  function desenhar(quadro: QuadroDoMapaDeLuz, forcas: QuadroPorCima): void {
    recortarPeloConhecido(quadro.conhecido)
    const macia = borrao !== null && quadro.luzMacia === true
    const chave = `${chaveDaGeometria}|${chaveDoFundo}|${chaveDaVista(quadro.vista)}|${versaoDosFogos}|${passoDoTremor}|${passoDoGiro}|${versaoDoRitmo}|${chaveDoConhecido}|${macia}|${porCima.quaisLigados(forcas)}|${chaveDoEscuro}|${chaveDaCidade}`
    if (chave === chaveDoDesenho) return
    chaveDoDesenho = chave
    const { largura, altura } = tamanhoDaFolha(quadro.vista)
    if (textura.width !== largura || textura.height !== altura) textura.resize(largura, altura, 1)
    const soma = separarOsClaros(quadro, largura, altura, forcas.ganho > 0)
    renderizador.render({ container: palco, target: textura, clear: true, clearColor: BRANCO, transform: matrizDaVista(quadro.vista, transformacao) })
    porCima.desenhar(forcas, soma, quadro.vista, quadro.conhecido?.contexto ?? null, matrizDaVista(quadro.vista, transformacao))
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
    // (cidade cheia, C3b: 0,5 ms no p95 do quadro da jogadora). A geometria só refaz com tinta, zoom, raio, arcos ou
    // distância entre as fichas novos.
    const primeira = quadro.fichas[0] ?? { x: 0, y: 0 }
    contorno.position.set(primeira.x, primeira.y)
    const chave = `${alfa}|${escala}|${quadro.fichas.map((f) => `${f.x - primeira.x},${f.y - primeira.y},${f.raio},${f.arcos?.join('/') ?? ''}`).join(';')}`
    if (chave === chaveDoContorno) return
    chaveDoContorno = chave
    const creme = CONTORNO_DA_FICHA_PX / escala
    const fio = FIO_DO_CONTORNO_PX / escala
    contorno.clear()
    for (const ficha of quadro.fichas) {
      const x = ficha.x - primeira.x
      const y = ficha.y - primeira.y
      tracarOContorno(contorno, x, y, ficha.raio + creme / 2, ficha.arcos, { width: creme, color: COR_DO_CONTORNO, alpha: alfa })
      tracarOContorno(contorno, x, y, ficha.raio + creme + fio / 2, ficha.arcos, { width: fio, color: COR_DO_FIO, alpha: ALFA_DO_FIO * alfa })
    }
  }

  /** A força do realce mudou: a queda é repintada, e a chave da geometria e a dos fogos (que leem `realce`) refazem os claros. */
  function acertarORealce(forca: number): void {
    if (forca === realce) return
    realce = forca
    if (realce > 0) quedaViva.pintar(realce)
  }

  function atualizar(quadro: QuadroDoMapaDeLuz | null): void {
    const tinta = quadro?.tinta ?? (quadro?.escuro ? TINTA_SO_DA_CAVERNA : null)
    if (quadro === null || tinta === null) {
      sprite.visible = false
      contorno.visible = false
      porCima.mostrar(null, sprite)
      // Sem tinta, nem no mundo: de dia a cena fica com os mesmos filhos de antes da Luz.
      if (sprite.parent !== null) sprite.removeFromParent()
      if (contorno.parent !== null) contorno.removeFromParent()
      return
    }
    const inicio = performance.now()
    const refeitosAntes = medidas.refeitos
    acertarORealce(forcaDaLuzViva(quadro.luzViva, 'realce'))
    chaveDoEscuro = escuro.atualizar(quadro.escuro ?? null, tinta)
    refazerGeometria(quadro, tinta)
    refazerFogos(quadro, tinta)
    chaveDaCidade = daCidade.atualizar(quadro.daCidade ?? null, { queda: realce > 0 ? quedaViva.textura : queda, nevoa: nevoaDaChama, realce })
    tremer(quadro)
    bater(quadro)
    girar(quadro)
    refazerFundo(quadro, tinta)
    // Pela opacidade da tinta: o mestre, que vê a noite pela metade, vê o realce pela metade. O brilho cai menos (raiz):
    // no fundo mais claro dele a névoa pela metade sumia.
    const forcas = { ...ganhoPorCima(ganhoDoRealce(realce), tinta, quadro.daCidade?.pintura ?? 0), brilho: opacidadeDoBrilho(forcaDaLuzViva(quadro.luzViva, 'brilho')) * Math.sqrt(tinta.alfa) }
    desenhar(quadro, forcas)
    deitarNaVista(sprite, quadro.vista)
    // Com a caverna escura a parte que o mestre não vê já saiu no véu (`luz/escuroDaCaverna.ts`).
    sprite.alpha = quadro.escuro ? 1 : tinta.alfa
    sprite.visible = true
    porCima.mostrar(forcas, sprite)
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
    borraoComOpacidade?.destruir()
    for (const { claro } of luzesVivasNoPalco) claro.destruir()
    escuro.destruir()
    daCidade.destruir()
    // Os claros podem estar fora do palco (luz macia): destruídos à parte.
    luzes.destroy({ children: true })
    claroAParte.destroy()
    porCima.destruir()
    palco.destroy({ children: true })
    contextoVazio.destroy()
    for (const t of folhas.values()) t.destroy(true)
    folhas.clear()
    for (const t of [textura, queda, quedaViva.textura, nevoaDaChama]) t.destroy(true)
    quedasDaForma.destruir()
    texturasDosDesenhos.destruir()
    poligonos.clear()
    poligonosDosFogos.clear()
    luzesDosFogosNoPalco = []
    luzesQueCrepitamNoPalco = []
    luzesComRitmoNoPalco = []
    luzesVivasNoPalco = []
    fachosNoPalco = []
    obstaculosGuardados = null
  }

  return {
    sprite,
    get nos() {
      return porCima.nos.length === 0 ? soATinta : [sprite, ...porCima.nos]
    },
    contorno,
    medidas,
    atualizar,
    destruir,
  }
}
