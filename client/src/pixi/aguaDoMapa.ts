import { BufferImageSource, Container, Geometry, GlProgram, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import type { Agua, Periodo, Prop } from '../types/map'
import type { MargemDaAgua } from '../types/mapa/bordas'
import type { Caixa } from '../lib/texturas'
import { CASA_U, VAGAS_DO_CAMPO, buracoDoCampo, campoDoCorpo, comporCampo, porOBuraco, unirCaixas, uPorPx, type CaixaEmTexels, type CampoComposto, type CampoDoCorpo, type CorpoDoCampo, type FormaDoBuraco } from '../lib/agua/campo'
import { chaveDoCorpo, chaveDoDesenho, comVaga, corpoDaAgua, formasDoBuraco, texelDasAguas } from '../lib/agua/corpos'
import { ehCaminhoSobreAAgua } from '../lib/agua/regra'
import { criarNiveisDasAguas } from '../lib/agua/trocaDeNivel'
import { criarSecasDosRios, faixaSeca, SEM_FIM } from '../lib/agua/secaDoRio'
import type { SecoParaODesenho } from '../lib/agua/comporta'
import { rotationTrig } from '../lib/roomRotation'
import type { EntornoDaAgua } from '../lib/agua/entorno'
import { aquecerPrograma, programaPronto } from './aquecerPrograma'
import { PIXEL_DA_AGUA, PONTES_NA_AGUA, VERTICE_DA_AGUA } from './agua/shaderDaAgua'
import { criarEnchentesNoDesenho, SEM_ENCHENTE } from './agua/enchenteNoDesenho'
import { fonteDaViva } from './agua/aguaViva'
import { criarTracoNoDesenho, type TracoNoDesenho, type TracoNoMar } from './agua/tracoNoDesenho'

/**
 * ÁGUA no palco (pedido de 12/11/2026, protótipo aprovado
 * `docs/design/agua/prototipo-agua.html`): rios, lagos e mares num SHADER SÓ,
 * no molde da neblina (`drawNeblina.ts`): um retângulo com o campo das águas
 * (`lib/agua/campo.ts`, refeito só quando uma água muda), um ruído que se
 * repete, e por quadro só o tempo muda.
 *
 * Fica numa faixa própria ACIMA das Texturas e do terreno do Chão
 * (`lib/camadas/ordem.ts`): a grama pintada não cobre mais a água. A margem
 * (praia do mar, barro do rio e do lago, beira molhada) é pintada por cima do
 * chão que já está ali, em transparência.
 *
 * RITMO (decisão do mestre, a recomendada): a água NÃO entra no `relogio` do
 * desenho sob pedido (que desenha todo quadro, a 60). Ela escuta o ticker cru,
 * troca o tempo do shader todo tique e pede um desenho a cada `MS_POR_QUADRO`
 * (30 por segundo) com `pedir()`. Se outra coisa já desenha todo quadro (fogo,
 * chafariz), o tempo novo vai em todo desenho: a água anda a 60 de graça. Sem
 * água na tela, com "menos movimento" ou com os efeitos do mapa desligados, a
 * água fica parada e não pede quadro nenhum.
 *
 * A linha tracejada creme da beira do mar no protótipo é a marca de "Barra a
 * passagem" da visão do mestre (`desenharPorCima`), não espuma: não vem para
 * o app.
 *
 * LAVA (pedido de 15/11/2026): o mesmo programa (um aquecimento só), pelo
 * peso da lava em cada texel (`f3.a`): placas de crosta que racham com fio de
 * brasa, o fundido laranja com miolo amarelo, bolhas que estouram, e a beira
 * de rocha queimada. Sem luz própria: de noite ela segue à vista, mas não
 * acende o chão em volta.
 */

/** 30 quadros por segundo quando só a água mexe. */
export const MS_POR_QUADRO = 1000 / 30
/** Espera depois da última mudança antes de refazer o campo (a mão ainda mexendo). */
export const ESPERA_DO_CAMPO_MS = 120
/**
 * Prazo da espera (20/12/2026, "a agua ta desaparecendo"): com a mão mexendo sem parar (o arrasto muda a água a cada
 * movimento), o campo é refeito pelo menos a cada isto. Sem ele a espera recomeçava sempre e a água ficava no lugar
 * antigo, longe da seleção, até a mão parar.
 */
export const PRAZO_DO_CAMPO_MS = 250
/** Quantas pontes a água cobre na Alta de uma vez: mora com o shader, que a usa (`agua/shaderDaAgua.ts`). */
export { PONTES_NA_AGUA }

let programa: GlProgram | null = null
function programaDaAgua(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE_DA_AGUA, fragment: PIXEL_DA_AGUA, name: 'agua-do-mapa' })
  return programa
}

/**
 * O shader da água compila nesta placa? Uma vez por renderer, EM SEGUNDO PLANO
 * (`aquecerPrograma.ts`): a conferência na hora travava a primeira água
 * (517 ms no Goa). Não compilou = sem água animada (com aviso).
 */
function aquecerAgua(renderer: Renderer): Promise<boolean> {
  return aquecerPrograma(renderer, programaDaAgua(), '[agua] o shader não compilou nesta placa; a água não aparece')
}

/** O float com filtro linear existe? Sem ele o campo vai sem filtro (a beira fica um pouco mais dura). */
function floatLinear(renderer: Renderer): boolean {
  return 'gl' in renderer && renderer.gl.getExtension('OES_texture_float_linear') !== null
}

// ---------- o ruído (o mesmo do protótipo: 4 canais de fbm de valor, 256 x 256, que se repete) ----------

const LADO_DO_RUIDO = 256
let ruidoPronto: Uint8Array | null = null

/** Os 4 canais do ruído do protótipo (`canalDoRuido`), feitos uma vez por página. Exportado para o teste. */
export function pixelsDoRuidoDaAgua(): Uint8Array {
  if (ruidoPronto !== null) return ruidoPronto
  const L = LADO_DO_RUIDO
  const px = new Uint8Array(L * L * 4)
  let semente = 0x51f15e
  const aleatorio = (): number => {
    semente = (semente + 0x6d2b79f5) >>> 0
    let x = semente
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  for (let c = 0; c < 4; c += 1) {
    const oitavas = [8, 16, 32, 64].map((n) => ({ n, v: Float32Array.from({ length: n * n }, aleatorio) }))
    for (let y = 0; y < L; y += 1) {
      for (let x = 0; x < L; x += 1) {
        let t = 0
        let soma = 0
        let a = 0.5
        for (const o of oitavas) {
          const fx = (x / L) * o.n
          const fy = (y / L) * o.n
          const ix = Math.floor(fx)
          const iy = Math.floor(fy)
          const ux = fx - ix
          const uy = fy - iy
          const sx = ux * ux * (3 - 2 * ux)
          const sy = uy * uy * (3 - 2 * uy)
          const x0 = ix % o.n
          const y0 = iy % o.n
          const x1 = (ix + 1) % o.n
          const y1 = (iy + 1) % o.n
          const va = o.v[y0 * o.n + x0]
          const vb = o.v[y0 * o.n + x1]
          const vc = o.v[y1 * o.n + x0]
          const vd = o.v[y1 * o.n + x1]
          t += a * (va + (vb - va) * sx + (vc - va) * sy + (va - vb - vc + vd) * sx * sy)
          soma += a
          a *= 0.5
        }
        px[(y * L + x) * 4 + c] = Math.min(255, Math.max(0, Math.round((t / soma) * 255)))
      }
    }
  }
  ruidoPronto = px
  return px
}

// ---------- o renderer ----------

export interface EntradaDaAgua {
  /** Id da cena (com o piso): cena nova refaz o campo na hora, sem esperar. */
  cena: string
  aguas: readonly Agua[]
  grid: number
  /** O mapa e o que está em volta (`lib/agua/entorno.ts`): a água não passa do mapa. Ausente = como antes. */
  entorno?: EntornoDaAgua
}

export interface AguaDoMapa {
  /** A água viva (no jogador, só onde ele vê agora). */
  readonly camada: Container
  /** No jogador: a mesma água com o tempo parado, para o que ele só lembra (`null` no editor). */
  readonly camadaParada: Container | null
  /**
   * A ÁGUA POR CIMA DAS PONTES (08/12/2026): na Alta a laje e os degraus para o canal somem debaixo da água turva;
   * na descida a laje sai molhada e seca. Mora logo acima dos objetos (`lib/camadas/ordem.ts`).
   */
  readonly camadaSobreAsPontes: Container
  atualizar: (entrada: EntradaDaAgua | null) => void
  /** Os objetos do piso: as pontes e os degraus para o canal que a água cobre na Alta. Mesma lista = nada muda. */
  setPontes: (props: readonly Prop[] | undefined) => void
  /**
   * O RIO SECO PELA COMPORTA (14/12/2026, `lib/agua/comporta.ts`): por id, de onde cada rio seca (`secosDasAguas`).
   * Mudou, a água sai ou volta no tempo da comporta (`lib/agua/secaDoRio.ts`); o mesmo conteúdo não faz nada.
   */
  setSecos: (secos: ReadonlyMap<string, SecoParaODesenho>) => void
  /** A MARGEM VIVA (22/12/2026, item 9): água rasa e clara com pedras. Ausente ou desligada = o desenho de antes. NEUTRA até a frente B encher. */
  setMargem: (margem: MargemDaAgua | undefined) => void
  /** O rio `id` está seco na medida `s` (px da curva) agora, no meio da troca? 0 ou 1 (a cachoeira para junto). */
  secoNoRio: (id: string, s: number) => number
  /** Alguma água saindo ou voltando agora. */
  secando: () => boolean
  /**
   * Quanto falta, em ms, para a água que VOLTA ao rio `id` (a comporta abriu) chegar à medida `s` (px da curva): a
   * ficha que a água empurra só desliza quando a frente chega a ela. Sem água voltando ali, ou já chegou: 0.
   */
  esperaDaFrente: (id: string, s: number) => number
  /**
   * O PINCEL DE AREIA NA MÃO (28/12/2026, `agua/tracoNoDesenho.ts`): o traço aparece como a areia pronta. `false` = a água
   * ainda não está na placa, e quem chama desenha a prévia dele.
   */
  setTraco: (traco: TracoNoMar) => boolean
  /** O pincel soltou. `mudou`: a prévia fica até o campo novo chegar à placa (sem piscar); senão some já. */
  soltarTraco: (mudou: boolean) => void
  /** O pedaço do mundo à vista: sem água nele, a água não pede quadro. */
  ajustarAVista: (vista: Caixa | null) => void
  setPeriodo: (periodo: Periodo | null) => void
  /** Os efeitos do mapa ligados (com "menos movimento" a água fica parada de qualquer jeito). */
  setAnimar: (animar: boolean) => void
  /** Medidas para o teste e a prova: quantos campos refeitos e o tempo do último. */
  readonly medidas: { campos: number; ultimoCampoMs: number; texels: number }
  destruir: () => void
}

interface Copia {
  mesh: Mesh<Geometry, Shader>
  /** Os valores dos uniforms (o UniformGroup lê estes mesmos arrays). */
  caixa: Float32Array
  agua: Float32Array
  campo: Float32Array
  modo: Float32Array
  traco: Float32Array
}

/** Uma ponte em px de mundo: o centro, a meia largura e altura, o giro. */
interface PonteNaAgua {
  x: number
  y: number
  meiaL: number
  meiaA: number
  cos: number
  sin: number
}

/** A ponte cabe na água: as que não tocam a caixa do campo ficam de fora (a lista de 16 é das que importam). */
function pontesDosObjetos(props: readonly Prop[] | undefined): PonteNaAgua[] {
  if (props === undefined) return []
  const saida: PonteNaAgua[] = []
  for (const p of props) {
    if (!ehCaminhoSobreAAgua(p) || p.hidden === true || ![p.x, p.y, p.width, p.height].every(Number.isFinite) || p.width <= 0 || p.height <= 0) continue
    const giro = rotationTrig(p.rotation ?? 0)
    saida.push({ x: p.x, y: p.y, meiaL: p.width / 2, meiaA: p.height / 2, cos: giro.cos, sin: giro.sin })
  }
  return saida
}

/** A caixa da ponte girada (px de mundo). */
function caixaDaPonte(p: PonteNaAgua): Caixa {
  const ex = Math.abs(p.meiaL * p.cos) + Math.abs(p.meiaA * p.sin)
  const ey = Math.abs(p.meiaL * p.sin) + Math.abs(p.meiaA * p.cos)
  return { minX: p.x - ex, minY: p.y - ey, maxX: p.x + ex, maxY: p.y + ey }
}

/** Uma vaga do campo na placa: a água, a volta do anel e a medida da foz (u). */
interface VagaNaPlaca {
  id: string
  volta: number
  fim: number
}

/**
 * A FOLGA DA FRENTE TORTA (u): o shader entorta a frente da água em até ~20 u para cada lado e a borda dela tem 6 u.
 * A troca anda até a ponta mais isto, e nada além: no último quadro não sobra um dente de água (nem de leito) para
 * pular. Volta 3 do conselho (14/12/2026): antes a frente ia ~160 u além da ponta (a ponta redonda e a margem do
 * encharcado), e o trecho que se vê secava no primeiro terço do tempo.
 */
const FOLGA_DA_FRENTE_U = 30

/**
 * O trecho do rio escondido embaixo da comporta, desde o meio dela (u): a peça do catálogo tem uma casa de fundo, e a
 * frente nasce na beira de baixo dela, para o primeiro décimo da troca já aparecer na tela (volta 3, 14/12/2026).
 */
const SOB_A_COMPORTA_U = CASA_U / 2

/**
 * A ponta do rio (u): a maior posição ao longo dele, em qualquer trecho, mais a folga da frente torta. A ponta redonda
 * não conta: depois da ponta solta o comprimento do campo para (`campo.ts`), então a ponta redonda inteira tem a medida
 * do último ponto.
 */
function fimDoRio(corpo: CorpoDoCampo): number {
  let fim = 0
  for (const t of corpo.trechos ?? []) if (t.s.length > 0) fim = Math.max(fim, t.s[t.s.length - 1])
  return fim + FOLGA_DA_FRENTE_U
}

const tocam = (a: Caixa, b: Caixa): boolean => a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY

export function criarAguaDoMapa(dep: {
  renderer: Renderer
  /** O ticker CRU do app (não o `relogio`, que desenha todo quadro). */
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `desenhoSobPedido.pedir`: desenha no próximo quadro. */
  pedir: () => void
  reducedMotion: () => boolean
  /** Jogador: faz também a cópia parada para o lembrado. */
  comCopiaParada?: boolean
  /**
   * Jogador: compila o shader já na montagem, em segundo plano. A primeira água dele chega no meio do jogo (a sala que
   * começa a encher), e compilar só então a deixava seca por ~2 s enquanto a do mestre já subia (volta 2 do conselho).
   */
  aquecerCedo?: boolean
  /** O MAR DO FUNDO DA CENA (28/12/2026, `lib/agua/areiaDoFundo.ts`): só a areia pintada e o raso em volta dela. */
  soABeira?: boolean
  aoMudar?: (estado: { aguas: number; animando: boolean }) => void
}): AguaDoMapa {
  // Só na placa WebGL: sem ela, o aviso de "não compilou" sairia antes de haver água (e sai na primeira, como antes).
  if (dep.aquecerCedo === true && 'gl' in dep.renderer) void aquecerAgua(dep.renderer)
  const camada = new Container()
  camada.label = 'agua'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  const camadaParada = dep.comCopiaParada === true ? new Container() : null
  if (camadaParada !== null) {
    camadaParada.label = 'agua-parada'
    camadaParada.eventMode = 'none'
    camadaParada.interactiveChildren = false
    camadaParada.visible = false
  }
  const camadaSobreAsPontes = new Container()
  camadaSobreAsPontes.label = 'agua-sobre-as-pontes'
  camadaSobreAsPontes.eventMode = 'none'
  camadaSobreAsPontes.interactiveChildren = false
  camadaSobreAsPontes.visible = false
  const medidas = { campos: 0, ultimoCampoMs: 0, texels: 0 }
  let copias: Copia[] = []
  /** A cópia que desenha por cima das pontes (`uModo.x` = 1). */
  let cobertura: Copia | null = null
  /** A cópia do lembrado (jogador), com o tempo parado. */
  let copiaParada: Copia | null = null
  let ruido: TextureSource | null = null
  let fontes: TextureSource[] = []
  /** O `uF6` da água viva: um pixel vazio da página enquanto nenhuma água é viva. */
  let daViva: TextureSource | null = null
  let campo: CampoComposto | null = null
  /** O traço do pincel de areia na mão (nasce no primeiro). */
  let traco: TracoNoDesenho | null = null
  /** O traço está na tela: na mão (`mao`) ou solto, à espera do campo pedido depois da geração `solto`. */
  let tracoNaTela: 'nao' | 'mao' | { solto: number } = 'nao'
  /** O tamanho do mapa do último campo (px): o traço também não passa dele. */
  let mapaNaPlaca: EntornoDaAgua['mapa'] = null
  /** A caixa das águas em px de mundo (para saber se há água na tela). */
  let caixaNoMundo: Caixa | null = null
  /** A caixa só das águas que mexem (o lago parado não pede quadro). */
  let caixaQueMexe: Caixa | null = null
  let vista: Caixa | null = null
  let animar = true
  let noite = 0
  let noTicker = false
  let ultimoPedido = 0
  /** O tempo da água (s): só anda quando ela corre; trocar o nível com a água parada não a faz andar. */
  let tempo = 0
  let ultimoTique = performance.now()
  let pendente: ReturnType<typeof setTimeout> | null = null
  /** O prazo da espera (`PRAZO_DO_CAMPO_MS`): armado na primeira mudança, não recomeça com as outras. */
  let prazo: ReturnType<typeof setTimeout> | null = null
  /** A última entrada pedida enquanto a espera corre: a que o campo refeito usa. */
  let entradaNaEspera: EntradaDaAgua | null = null
  let geracao = 0
  /** A última geração que terminou (subiu, ou não tinha nada a mudar): diferente de `geracao`, há um campo se fazendo. */
  let geracaoPronta = 0
  let cenaPedida: string | null = null
  /** A lista do último campo pedido: o recorte do jogador chega novo a cada passo, quase sempre igual. */
  let assinaturaPedida = ''
  let destruido = false
  /** O que foi para a placa da última vez (corpos, cores, mapa e buraco): igual, nada a juntar nem a subir. */
  let compostoAplicado = ''
  /** O buraco do último campo: a mesma caixa com as mesmas formas reaproveita a conta. */
  let buracoFeito: { chave: string; buraco: Uint8Array | null } | null = null
  /** Campo de cada água já feito: chave do corpo + texel. */
  const feitos = new Map<string, { chave: string; texel: number; campo: CampoDoCorpo }>()
  /** O NÍVEL de cada água no desenho (a troca de 1,2 s e a laje que seca), por id. */
  const niveis = criarNiveisDasAguas()
  /** Quem mora em cada vaga do campo que está na placa, a volta do anel dela e a medida da foz (u). */
  let vagasNaPlaca: VagaNaPlaca[] = []
  /** O RIO SECO de cada água no desenho (a água saindo e voltando), por id. */
  const secas = criarSecasDosRios()
  /** O último `setSecos` (o conteúdo): igual, nada a mirar. */
  let secosLidos = ''
  /** O último `setSecos`: a vaga que chega à placa depois dele é mirada com ele (o rio aberto fica conhecido e o primeiro fechar anima). */
  let secosPedidos: ReadonlyMap<string, SecoParaODesenho> = new Map()
  /** Por vaga: o corte e o pedaço seco desde ele (`faixaSeca`, em u): o `uSecos` do shader. */
  const secosNoShader = new Float32Array(4 * VAGAS_DO_CAMPO)
  /** A SALA QUE INUNDA (6a): o nível de cada água que enche, no `uEnchentes` (`agua/enchenteNoDesenho.ts`). */
  const enchentesNoShader = new Float32Array(4 * VAGAS_DO_CAMPO)
  const enchentes = criarEnchentesNoDesenho()
  /** Por vaga: nível, laje molhada, volta do anel, força do leito encharcado da comporta (o `uVagas` do shader, o mesmo nas três cópias). */
  const vagas = new Float32Array(4 * VAGAS_DO_CAMPO)
  /** Por ponte, dois vec4 (o `uPontes`). */
  const pontesNoShader = new Float32Array(8 * PONTES_NA_AGUA)
  let pontesLidas: readonly Prop[] | undefined
  let pontes: PonteNaAgua[] = []

  function montarCopia(alvo: Container, cobre: boolean): Copia | null {
    // Só depois do `aquecerAgua` (o `refazer` espera por ele): compilado ou não, já se sabe.
    if (programaPronto(dep.renderer, programaDaAgua()) !== true) return null
    ruido ??= new BufferImageSource({
      resource: pixelsDoRuidoDaAgua(),
      width: LADO_DO_RUIDO,
      height: LADO_DO_RUIDO,
      format: 'rgba8unorm',
      scaleMode: 'linear',
      addressMode: 'repeat',
      autoGenerateMipmaps: true,
      alphaMode: 'no-premultiply-alpha',
    })
    const caixa = new Float32Array(4)
    const agua = new Float32Array([1, 0, noite, 4])
    const campoU = new Float32Array([0, 0, 1, 1])
    const modo = new Float32Array([cobre ? 1 : 0, 0, dep.soABeira === true ? 1 : 0, 0])
    const doTraco = new Float32Array(4)
    const ajustes = new UniformGroup({
      uCaixa: { value: caixa, type: 'vec4<f32>' },
      uAgua: { value: agua, type: 'vec4<f32>' },
      uCampo: { value: campoU, type: 'vec4<f32>' },
      uModo: { value: modo, type: 'vec4<f32>' },
      uTraco: { value: doTraco, type: 'vec4<f32>' },
      uVagas: { value: vagas, type: 'vec4<f32>', size: VAGAS_DO_CAMPO },
      uSecos: { value: secosNoShader, type: 'vec4<f32>', size: VAGAS_DO_CAMPO },
      uEnchentes: { value: enchentesNoShader, type: 'vec4<f32>', size: VAGAS_DO_CAMPO },
      uPontes: { value: pontesNoShader, type: 'vec4<f32>', size: 2 * PONTES_NA_AGUA },
    })
    const vazio = fontes[0] ?? ruido
    const shader = new Shader({
      glProgram: programaDaAgua(),
      resources: { uRuido: ruido, uF1: fontes[0] ?? vazio, uF2: fontes[1] ?? vazio, uF3: fontes[2] ?? vazio, uF4: fontes[3] ?? vazio, uF5: fontes[4] ?? vazio, uF6: daViva ?? vazio, uPincel: traco?.fonte ?? ruido, agua: ajustes },
    })
    const geometria = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]),
    })
    const mesh = new Mesh<Geometry, Shader>({ geometry: geometria, shader })
    mesh.eventMode = 'none'
    alvo.addChild(mesh)
    return { mesh, caixa, agua, campo: campoU, modo, traco: doTraco }
  }

  function garantirCopias(): boolean {
    if (copias.length > 0) return true
    const viva = montarCopia(camada, false)
    if (viva === null) return false
    copias = [viva]
    if (camadaParada !== null) {
      copiaParada = montarCopia(camadaParada, false)
      if (copiaParada !== null) copias.push(copiaParada)
    }
    cobertura = montarCopia(camadaSobreAsPontes, true)
    if (cobertura !== null) copias.push(cobertura)
    return true
  }

  function haAguaQueMexeNaVista(): boolean {
    if (caixaQueMexe === null) return false
    return vista === null || tocam(caixaQueMexe, vista)
  }

  /** A água corre (o tempo anda): há água que mexe na tela, com os efeitos ligados e sem "menos movimento". */
  const corre = (): boolean => campo !== null && animar && !dep.reducedMotion() && haAguaQueMexeNaVista()
  /** Precisa de quadro: a água corre, ou um nível troca, ou uma laje seca (só a cor; vale com menos movimento). */
  const precisa = (): boolean => campo !== null && (corre() || niveis.ativo() || secas.ativo() || enchentes.ativo())

  function avisar(): void {
    dep.aoMudar?.({ aguas: feitos.size, animando: noTicker })
  }

  /** O pedaço seco de agora de um rio, em u (o estado do animador está em px), até a ponta dele (`fim`). */
  function faixaDaSeca(id: string, fim: number, volta: number): ReturnType<typeof faixaSeca> {
    const seca = secas.estado(id)
    const k = uPorPxDoCampo()
    return faixaSeca({ de: seca.de === null ? null : seca.de * k, para: seca.para === null ? null : seca.para * k, p: seca.p, molhado: seca.molhado }, fim, volta, SOB_A_COMPORTA_U)
  }

  /** Os níveis e as lajes de agora no `uVagas`; a cobertura das pontes só aparece com alguma água subindo ou molhada. */
  function escreverVagas(): void {
    let algumaAlta = false
    vagas.fill(0)
    // Sem seco: nenhum pedaço (o `extra` sem fim). O shader seca `lo <= d < hi` ou `d >= extra`.
    for (let i = 0; i < VAGAS_DO_CAMPO; i += 1) {
      secosNoShader.set([0, 0, 0, SEM_FIM], 4 * i)
      enchentesNoShader.set(SEM_ENCHENTE, 4 * i)
    }
    vagasNaPlaca.forEach(({ id, volta, fim }, i) => {
      const { nivel, molhada } = niveis.estado(id)
      vagas[4 * i] = nivel
      vagas[4 * i + 1] = molhada
      vagas[4 * i + 2] = volta
      if (nivel > 0.001 || molhada > 0.001) algumaAlta = true
      const seca = secas.estado(id)
      // A força do leito encharcado atrás da água que sai (some no fim do fechar, junto com ela).
      vagas[4 * i + 3] = seca.molhado
      const faixa = faixaDaSeca(id, fim, volta)
      if (faixa !== null) secosNoShader.set([faixa.corte, faixa.lo, faixa.hi, faixa.extra], 4 * i)
      if (id !== '') enchentes.escrever(id, uPorPxDoCampo(), enchentesNoShader, i)
    })
    camadaSobreAsPontes.visible = campo !== null && cobertura !== null && cobertura.modo[1] > 0 && algumaAlta
  }

  function tique(): void {
    const agora = performance.now()
    const dt = Math.min(250, agora - ultimoTique)
    ultimoTique = agora
    const trocando = niveis.andar(agora)
    const secando = secas.andar(agora)
    escreverVagas()
    if (!corre() && !trocando && !secando && !enchentes.ativo()) {
      sairDoTicker()
      return
    }
    // O tempo vai em todo tique: se outro já desenha a 60, a água anda a 60 junto.
    if (corre()) tempo += dt / 1000
    // A cópia do lembrado (jogador) fica com o tempo parado.
    for (const copia of copias) if (copia !== copiaParada) copia.agua[1] = tempo
    if (agora - ultimoPedido >= MS_POR_QUADRO - 4) {
      ultimoPedido = agora
      dep.pedir()
    }
  }

  function entrarNoTicker(): void {
    if (noTicker || !precisa()) return
    noTicker = true
    ultimoTique = performance.now()
    dep.ticker.add(tique)
    avisar()
  }

  function sairDoTicker(): void {
    if (!noTicker) return
    noTicker = false
    dep.ticker.remove(tique)
    dep.pedir()
    avisar()
  }

  function trocarFontes(c: CampoComposto): void {
    const velhas = fontes
    const linear = floatLinear(dep.renderer)
    const bytes = (dados: Uint8Array, filtro: 'linear' | 'nearest'): BufferImageSource =>
      new BufferImageSource({ resource: dados, width: c.w, height: c.h, format: 'rgba8unorm', scaleMode: filtro, addressMode: 'clamp-to-edge', alphaMode: 'no-premultiply-alpha' })
    fontes = [
      new BufferImageSource({ resource: c.f1, width: c.w, height: c.h, format: 'rgba32float', scaleMode: linear ? 'linear' : 'nearest', addressMode: 'clamp-to-edge', alphaMode: 'no-premultiply-alpha' }),
      bytes(c.f2, 'linear'),
      bytes(c.f3, 'linear'),
      bytes(c.f4, 'linear'),
      bytes(c.f5, 'linear'),
    ]
    const viva = fonteDaViva(c, (dados) => bytes(dados, 'linear'))
    if (viva.propria) fontes.push(viva.fonte)
    daViva = viva.fonte
    for (const copia of copias) {
      const recursos = copia.mesh.shader?.resources
      if (recursos === undefined) continue
      recursos.uF1 = fontes[0]
      recursos.uF2 = fontes[1]
      recursos.uF3 = fontes[2]
      recursos.uF4 = fontes[3]
      recursos.uF5 = fontes[4]
      recursos.uF6 = daViva
    }
    for (const f of velhas) f.destroy()
  }

  /** As pontes que tocam a água no `uPontes` e o retângulo da cobertura (só em volta delas). */
  function aplicarPontes(): void {
    if (cobertura === null) return
    const naAgua = caixaNoMundo === null ? [] : pontes.filter((p) => caixaNoMundo !== null && tocam(caixaDaPonte(p), caixaNoMundo)).slice(0, PONTES_NA_AGUA)
    pontesNoShader.fill(0)
    let caixa: Caixa | null = null
    naAgua.forEach((p, i) => {
      pontesNoShader.set([p.x, p.y, p.meiaL, p.meiaA, p.cos, p.sin, 0, 0], 8 * i)
      const c = caixaDaPonte(p)
      caixa = caixa === null ? c : { minX: Math.min(caixa.minX, c.minX), minY: Math.min(caixa.minY, c.minY), maxX: Math.max(caixa.maxX, c.maxX), maxY: Math.max(caixa.maxY, c.maxY) }
    })
    cobertura.modo[1] = naAgua.length
    const c = caixa as Caixa | null
    if (c !== null && caixaNoMundo !== null) {
      // A espuma da frente e a esteira saem um pouco da laje (16 u): meia casa de folga (a casa em px de mundo).
      const folga = 0.5 * (CASA_U / uPorPxDoCampo())
      const x0 = Math.max(c.minX - folga, caixaNoMundo.minX)
      const y0 = Math.max(c.minY - folga, caixaNoMundo.minY)
      const x1 = Math.min(c.maxX + folga, caixaNoMundo.maxX)
      const y1 = Math.min(c.maxY + folga, caixaNoMundo.maxY)
      cobertura.caixa.set([x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)])
    }
    escreverVagas()
    dep.pedir()
  }

  /** u por px de mundo do campo na placa (a grade de quando ele foi feito). */
  function uPorPxDoCampo(): number {
    return copias[0]?.agua[0] ?? 1
  }

  /** O retângulo desenhado: o do campo e, com o pincel de areia na mão, também o do traço (dentro do mapa). */
  function acertarRetangulo(): void {
    const viva = copias[0]
    if (viva === undefined || caixaNoMundo === null) return
    let { minX, minY, maxX, maxY } = caixaNoMundo
    const doTraco = tracoNaTela === 'nao' ? null : (traco?.caixa() ?? null)
    if (doTraco !== null) {
      const px = 1 / uPorPxDoCampo()
      // O raso em volta do que se pinta também muda.
      const folga = 4 * CASA_U * px
      const vazia = maxX <= minX || maxY <= minY
      const [lx, ly] = mapaNaPlaca === null ? [-Infinity, -Infinity] : [0, 0]
      minX = Math.max(lx, Math.min(vazia ? Infinity : minX, doTraco.x0 * px - folga))
      minY = Math.max(ly, Math.min(vazia ? Infinity : minY, doTraco.y0 * px - folga))
      maxX = Math.min(mapaNaPlaca?.largura ?? Infinity, Math.max(vazia ? -Infinity : maxX, doTraco.x1 * px + folga))
      maxY = Math.min(mapaNaPlaca?.altura ?? Infinity, Math.max(vazia ? -Infinity : maxY, doTraco.y1 * px + folga))
    }
    viva.caixa.set([minX, minY, Math.max(0, maxX - minX), Math.max(0, maxY - minY)])
  }

  function tirarTraco(): void {
    if (tracoNaTela === 'nao') return
    tracoNaTela = 'nao'
    traco?.limpar()
    if (copias[0] !== undefined) copias[0].modo[3] = 0
    acertarRetangulo()
    dep.pedir()
  }

  /** Um campo terminou (subiu, ou nada tinha mudado): o traço já solto está nele e sai da tela. */
  function terminou(minha: number): void {
    geracaoPronta = minha
    if (typeof tracoNaTela === 'object' && minha > tracoNaTela.solto) tirarTraco()
  }

  /** O campo pronto: sobe as texturas, acerta o retângulo e liga o tempo. */
  function aplicar(c: CampoComposto | null, grid: number, mapa: EntornoDaAgua['mapa'] = null, novasVagas: VagaNaPlaca[] = [], mexe: Caixa | null = null): void {
    campo = c
    const k = uPorPx(grid)
    // O retângulo do campo em px de mundo, cortado ao mapa: o que passa da borda não é desenhado.
    const x = c === null ? 0 : Math.max((c.x0 * c.texel) / k, mapa === null ? -Infinity : 0)
    const y = c === null ? 0 : Math.max((c.y0 * c.texel) / k, mapa === null ? -Infinity : 0)
    const x1 = c === null ? 0 : Math.min(((c.x0 + c.w) * c.texel) / k, mapa === null ? Infinity : mapa.largura)
    const y1 = c === null ? 0 : Math.min(((c.y0 + c.h) * c.texel) / k, mapa === null ? Infinity : mapa.altura)
    mapaNaPlaca = mapa
    // O mar do fundo ainda sem areia (o pincel acabou de ir para a mão) não tem o que desenhar, mas já espera o traço.
    if (c === null || c.w <= 0 || c.h <= 0 || (dep.soABeira !== true && (x1 <= x || y1 <= y))) {
      campo = null
      caixaNoMundo = null
      caixaQueMexe = null
      vagasNaPlaca = []
      camada.visible = false
      camadaSobreAsPontes.visible = false
      if (camadaParada !== null) camadaParada.visible = false
      sairDoTicker()
      dep.pedir()
      return
    }
    if (!garantirCopias()) return
    trocarFontes(c)
    const largura = Math.max(0, x1 - x)
    const altura = Math.max(0, y1 - y)
    caixaNoMundo = { minX: x, minY: y, maxX: x + largura, maxY: y + altura }
    caixaQueMexe = mexe
    vagasNaPlaca = novasVagas
    mirarSecas()
    medidas.texels = c.w * c.h
    for (const copia of copias) {
      copia.caixa.set([x, y, largura, altura])
      copia.agua[0] = k
      copia.agua[2] = noite
      copia.agua[3] = c.texel
      copia.campo.set([c.x0, c.y0, 1 / c.w, 1 / c.h])
    }
    acertarRetangulo()
    camada.visible = true
    if (camadaParada !== null) camadaParada.visible = true
    aplicarPontes()
    dep.pedir()
    entrarNoTicker()
    avisar()
  }

  /** Desarma a espera e o prazo (a cena nova refaz na hora; sem água não há o que refazer). */
  function cancelarEspera(): void {
    if (pendente !== null) clearTimeout(pendente)
    if (prazo !== null) clearTimeout(prazo)
    pendente = null
    prazo = null
    entradaNaEspera = null
  }

  /** A espera venceu (a mão parou): o campo com a última entrada pedida, mesmo que outro ainda se faça (ele fica velho). */
  function refazerOQueEspera(): void {
    const entrada = entradaNaEspera
    cancelarEspera()
    if (entrada !== null) refazer(entrada)
  }

  /**
   * O prazo venceu com a mão ainda mexendo. Um campo ainda se fazendo (mapa grande, placa lenta) termina primeiro: o
   * de agora o cancelaria, e no arrasto nenhum chegaria à placa. O próximo movimento arma outro prazo.
   */
  function venceuOPrazo(): void {
    prazo = null
    if (geracaoPronta !== geracao) return
    refazerOQueEspera()
  }

  /**
   * Refaz o campo sem travar a tela: um corpo por tarefa, o ruído (a primeira
   * vez) noutra, a junção noutra e a subida para a placa noutra, essa só com o
   * shader já compilado (ele compila em segundo plano enquanto os corpos se fazem).
   */
  function refazer(entrada: EntradaDaAgua): void {
    geracao += 1
    const minha = geracao
    const corpos = entrada.aguas
      .map((a, i) => {
        const corpo = corpoDaAgua(a, entrada.grid, entrada.entorno)
        return { agua: a, corpo: corpo === null ? null : comVaga(corpo, i) }
      })
      .filter((x): x is { agua: Agua; corpo: CorpoDoCampo } => x.corpo !== null)
      .map((x) => ({ ...x, chave: chaveDoCorpo(x.agua, x.corpo) }))
    const mapa = entrada.entorno?.mapa ?? null
    if (corpos.length === 0) {
      feitos.clear()
      compostoAplicado = ''
      aplicar(null, entrada.grid)
      terminou(minha)
      return
    }
    const compilou = aquecerAgua(dep.renderer)
    const texel = texelDasAguas(corpos.map((x) => x.corpo))
    const vivos = new Set(corpos.map((x) => x.agua.id))
    for (const id of [...feitos.keys()]) if (!vivos.has(id)) feitos.delete(id)
    const fila = corpos.filter(({ agua, chave }) => {
      const feito = feitos.get(agua.id)
      return feito === undefined || feito.chave !== chave || feito.texel !== texel
    })
    const t0 = performance.now()
    const vale = (): boolean => minha === geracao && !destruido
    // Quem mora em cada vaga (a posição na lista) e a volta do anel, para o `uVagas`.
    const novasVagas: VagaNaPlaca[] = []
    for (const { agua, corpo } of corpos) if (corpo.vaga !== undefined) novasVagas[corpo.vaga] = { id: agua.id, volta: corpo.anel ?? 0, fim: fimDoRio(corpo) }
    for (let i = 0; i < novasVagas.length; i += 1) novasVagas[i] ??= { id: '', volta: 0, fim: 0 }
    const k = uPorPx(entrada.grid)
    const subir = (composto: CampoComposto | null, chaveDoComposto: string): void => {
      void compilou.then(() => {
        if (!vale()) return
        compostoAplicado = chaveDoComposto
        // A caixa das águas que mexem (px de mundo): o lago parado sozinho na tela não pede quadro.
        let mexe: Caixa | null = null
        for (const { agua, corpo } of corpos) {
          const feito = feitos.get(agua.id)
          if (feito === undefined || corpo.parada === 1) continue
          const c = { minX: (feito.campo.x0 * texel) / k, minY: (feito.campo.y0 * texel) / k, maxX: ((feito.campo.x0 + feito.campo.w) * texel) / k, maxY: ((feito.campo.y0 + feito.campo.h) * texel) / k }
          mexe = mexe === null ? c : { minX: Math.min(mexe.minX, c.minX), minY: Math.min(mexe.minY, c.minY), maxX: Math.max(mexe.maxX, c.maxX), maxY: Math.max(mexe.maxY, c.maxY) }
        }
        aplicar(composto, entrada.grid, mapa, novasVagas, mexe)
        terminou(minha)
        medidas.campos += 1
        medidas.ultimoCampoMs = performance.now() - t0
      })
    }
    const juntar = (): void => {
      if (!vale()) return
      let caixa: CaixaEmTexels | null = null
      const lista: { agua: Agua; corpo: CorpoDoCampo; campo: CampoDoCorpo }[] = []
      for (const { agua, corpo } of corpos) {
        const feito = feitos.get(agua.id)
        if (feito === undefined) continue
        lista.push({ agua, corpo, campo: feito.campo })
        caixa = unirCaixas(caixa, feito.campo)
      }
      // O chão por cima (salas e o Chão Liso de cada água) que toca a caixa: o buraco só é refeito quando ele muda.
      const formas = caixa === null ? [] : formasDoBuraco({ ...caixa, texel }, entrada.entorno, entrada.grid, lista)
      // A peça de Chão Liso que só fica por cima de uma das águas que toca depende de quem manda em cada texel (as formas das águas).
      const comDono = formas.some((f) => f.soNas !== undefined)
      const chaveDoBuraco = caixa === null ? '' : `${caixa.x0},${caixa.y0},${caixa.w},${caixa.h},${texel}|${JSON.stringify(formas)}${comDono ? `|${corpos.map((c) => c.chave).join(';')}` : ''}`
      // O líquido, a parada, o canal, o esgoto e a vaga entram: trocar só eles não refaz o campo do corpo, mas refaz a junção.
      // O NÍVEL não entra: ele anda no uniform, sem refazer nada.
      const chaveDoComposto = JSON.stringify([texel, mapa, corpos.map(({ chave, corpo }) => [chave, chaveDoDesenho(corpo), corpo.anel ?? 0]), chaveDoBuraco])
      // Nada mudou no que está na placa (uma sala mexida longe da água, o mesmo recorte de novo, só o nível).
      if (campo !== null && chaveDoComposto === compostoAplicado) {
        terminou(minha)
        return
      }
      const composto = caixa === null ? null : comporCampo(lista, caixa, texel, comDono)
      setTimeout(() => furar(composto, formas, chaveDoBuraco, chaveDoComposto), 0)
    }
    const furar = (composto: CampoComposto | null, formas: FormaDoBuraco[], chaveDoBuraco: string, chaveDoComposto: string): void => {
      if (!vale()) return
      if (composto !== null && formas.length > 0) {
        if (buracoFeito === null || buracoFeito.chave !== chaveDoBuraco) buracoFeito = { chave: chaveDoBuraco, buraco: buracoDoCampo(composto, texel, formas, composto.dono, composto.dentro) }
        porOBuraco(composto.f4, buracoFeito.buraco)
      }
      setTimeout(() => subir(composto, chaveDoComposto), 0)
    }
    let ruidoFeito = ruido !== null
    const proximo = (): void => {
      if (!vale()) return
      const item = fila.shift()
      if (item === undefined) {
        // O ruído da primeira água (feito uma vez por página) numa tarefa só dele.
        if (!ruidoFeito) {
          ruidoFeito = true
          pixelsDoRuidoDaAgua()
          setTimeout(proximo, 0)
          return
        }
        juntar()
        return
      }
      feitos.set(item.agua.id, { chave: item.chave, texel, campo: campoDoCorpo(item.corpo, texel) })
      setTimeout(proximo, 0)
    }
    proximo()
  }

  /** Cada rio na placa (e cada um com corte) mira o último pedido. Rio que o animador ainda não conhecia nasce no estado. */
  function mirarSecas(): void {
    const agora = performance.now()
    const reduzido = dep.reducedMotion() || !animar
    const ids = new Set([...secosPedidos.keys(), ...vagasNaPlaca.map((v) => v.id).filter((id) => id !== '')])
    for (const id of ids) secas.mirar(id, secosPedidos.get(id) ?? null, agora, reduzido)
  }

  /** O nível pedido de cada água: a troca começa NA HORA (o campo, se mudar, vem depois). */
  function mirarNiveis(aguas: readonly Agua[], cenaNova: boolean): void {
    if (cenaNova) {
      niveis.limpar()
      secas.limpar()
      secosLidos = ''
      secosPedidos = new Map()
    }
    const agora = performance.now()
    const reduzido = dep.reducedMotion() || !animar
    niveis.manter(new Set(aguas.map((a) => a.id)))
    for (const a of aguas) niveis.mirar(a.id, a.nivel === 'alta' && a.liquido !== 'lava' ? 1 : 0, agora, reduzido)
    escreverVagas()
    if (niveis.ativo()) entrarNoTicker()
    dep.pedir()
  }

  return {
    camada,
    camadaParada,
    camadaSobreAsPontes,
    medidas,
    atualizar(entradaCrua) {
      if (destruido) return
      // A SALA QUE INUNDA: o nível anda no uniform; a lista sem ele não refaz o campo nem a assinatura.
      const separadas = entradaCrua === null ? null : enchentes.separar(entradaCrua.aguas)
      const entrada = entradaCrua === null || separadas === null ? null : { ...entradaCrua, aguas: separadas.aguas }
      if (separadas?.mudou === true) {
        escreverVagas()
        entrarNoTicker()
        dep.pedir()
      }
      const cenaNova = (entrada?.cena ?? null) !== cenaPedida
      cenaPedida = entrada?.cena ?? null
      if (entrada === null || entrada.aguas.length === 0) {
        niveis.limpar()
        secas.limpar()
        secosLidos = ''
        secosPedidos = new Map()
        // Já sem água e sem nada na espera: o jogador sem água no recorte não pede quadro a cada passo.
        if (campo === null && pendente === null && assinaturaPedida === '') return
        assinaturaPedida = ''
        cancelarEspera()
        geracao += 1
        feitos.clear()
        aplicar(null, entrada?.grid ?? 1)
        terminou(geracao)
        return
      }
      // O entorno entra pelo conteúdo (`chave`): o recorte do jogador chega novo a cada passo, quase sempre igual.
      const assinatura = `${entrada.grid}|${JSON.stringify(entrada.entorno?.mapa ?? null)}|${entrada.entorno?.chave ?? ''}|${JSON.stringify(entrada.aguas)}`
      // A mesma lista do pedido de antes (o feito ou o que está na espera): nada muda.
      if (!cenaNova && assinatura === assinaturaPedida) return
      assinaturaPedida = assinatura
      mirarNiveis(entrada.aguas, cenaNova)
      if (cenaNova) {
        cancelarEspera()
        tirarTraco()
        feitos.clear()
        refazer(entrada)
      } else {
        entradaNaEspera = entrada
        if (pendente !== null) clearTimeout(pendente)
        pendente = setTimeout(refazerOQueEspera, ESPERA_DO_CAMPO_MS)
        // O prazo não recomeça: no arrasto a água acompanha a seleção a cada `PRAZO_DO_CAMPO_MS`.
        prazo ??= setTimeout(venceuOPrazo, PRAZO_DO_CAMPO_MS)
      }
    },
    setPontes(props) {
      if (props === pontesLidas) return
      pontesLidas = props
      pontes = pontesDosObjetos(props)
      aplicarPontes()
    },
    setMargem: () => undefined,
    setSecos(novos) {
      if (destruido) return
      const assinatura = JSON.stringify([...novos.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)))
      if (assinatura === secosLidos) return
      secosLidos = assinatura
      secosPedidos = novos
      mirarSecas()
      escreverVagas()
      if (secas.ativo()) entrarNoTicker()
      dep.pedir()
    },
    secoNoRio(id, s) {
      const vaga = vagasNaPlaca.find((v) => v.id === id)
      if (vaga === undefined) return 0
      const k = uPorPxDoCampo()
      const faixa = faixaDaSeca(id, vaga.fim, vaga.volta)
      if (faixa === null) return 0
      let d = s * k - faixa.corte
      if (vaga.volta > 0) d = ((d % vaga.volta) + vaga.volta) % vaga.volta
      else if (d < 0) return 0
      return (d >= faixa.lo && d < faixa.hi) || d >= faixa.extra ? 1 : 0
    },
    secando: () => secas.ativo(),
    esperaDaFrente(id, s) {
      const vaga = vagasNaPlaca.find((v) => v.id === id)
      const seca = secas.estado(id)
      // Só a água que volta inteira (abriu: de um corte para cheio), a mesma conta da faixa de `faixaSeca`.
      if (vaga === undefined || seca.de === null || seca.para !== null) return 0
      const k = uPorPxDoCampo()
      const corte = seca.de * k
      let d = s * k - corte
      if (vaga.volta > 0) d = ((d % vaga.volta) + vaga.volta) % vaga.volta
      else if (d < 0) return 0
      const total = vaga.volta > 0 ? vaga.volta : Math.max(0, vaga.fim - corte)
      const nasce = Math.min(SOB_A_COMPORTA_U, total)
      if (total - nasce <= 0) return 0
      return secas.msAte(id, Math.min(1, Math.max(0, (d - nasce) / (total - nasce))), performance.now())
    },
    setTraco(novo) {
      const viva = copias[0]
      if (destruido || viva === undefined || campo === null) return false
      traco ??= criarTracoNoDesenho()
      const recursos = viva.mesh.shader?.resources
      if (recursos !== undefined && recursos.uPincel !== traco.fonte) recursos.uPincel = traco.fonte
      traco.somar(novo, uPorPxDoCampo(), tracoNaTela !== 'mao')
      tracoNaTela = 'mao'
      viva.traco.set(traco.uniforme)
      viva.modo[3] = novo.modo === 'por' ? 1 : 2
      acertarRetangulo()
      dep.pedir()
      return true
    },
    soltarTraco(mudou) {
      if (tracoNaTela !== 'mao') return
      if (mudou) tracoNaTela = { solto: geracao }
      else tirarTraco()
    },
    ajustarAVista(nova) {
      vista = nova
      if (precisa()) entrarNoTicker()
    },
    setPeriodo(periodo) {
      const nova = periodo === 'noite' ? 1 : 0
      if (nova === noite) return
      noite = nova
      for (const copia of copias) copia.agua[2] = noite
      dep.pedir()
    },
    setAnimar(novo) {
      if (novo === animar) return
      animar = novo
      if (precisa()) entrarNoTicker()
      else sairDoTicker()
    },
    destruir() {
      destruido = true
      cancelarEspera()
      sairDoTicker()
      camada.destroy({ children: true })
      camadaParada?.destroy({ children: true })
      camadaSobreAsPontes.destroy({ children: true })
      for (const f of fontes) f.destroy()
      fontes = []
      ruido?.destroy()
      ruido = null
      traco?.destruir()
      traco = null
      copias = []
      copiaParada = null
      cobertura = null
    },
  }
}
