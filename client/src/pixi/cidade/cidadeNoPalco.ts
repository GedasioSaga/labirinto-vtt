/**
 * A CIDADE NO PALCO (P30), a mesma no editor e na tela da jogadora: os azulejos dos três andares, pintados fora da thread
 * (`texturas/cidade/azulejosNoWorker.ts`) e mostrados do meio da vista para fora.
 *
 * - Nunca há buraco: embaixo, na hora, um retângulo por casa na cor dela e a rua num tom liso; enquanto o azulejo do nível não chega, o pedaço
 *   igual do nível vizinho. O que mudou de cor ou de lugar fica como estava até o novo chegar, com um esmaecer curto.
 * - A placa guarda no máximo `TETO_NA_PLACA`; o mais antigo fora da vista sai. Azulejo vazio não vira textura.
 * - No máximo `POR_QUADRO` texturas sobem por quadro.
 * - A cidade grande chega em tarefas separadas: a cor lisa, as ruas lisas, a cena de quem pinta. Durante a obra (`stores/cidade/obra.ts`) a
 *   casa nasce na cor lisa, e quem pinta só recebe a cena de `ENTRE_CENAS_MS` em `ENTRE_CENAS_MS`.
 * - As pás dos moinhos giram numa camada à parte (`moinhosNoPalco.ts`), por cima dos telhados: o azulejo leva só a torre.
 * - O gesto do mestre traz uma onda (`ondaNoPalco.ts`): o que mudou aparece em círculo, em vez do esmaecer.
 */
import { BufferImageSource, Container, Particle, ParticleContainer, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Caixa as Vista } from '../../lib/texturas'
import { caixasSeTocam, type Caixa } from '../../regras/cidade/contas'
import { ESTILO_DE_FABRICA, ehTintaBranca, tintasEmNumeros, vesteDaTinta } from '../../regras/cidade/estilo'
import { medidaDoModelo, TORRE, telhaDaTinta } from '../../regras/cidade/modelos'
import { abrirMaosDaCidade, type MaosDaCidade, type PedidoDeAzulejo } from '../../texturas/cidade/azulejosNoWorker'
import type { AzulejoPintado } from '../../texturas/cidade/azulejos.worker'
import { corDeLonge, type TintasDaCasa } from '../../texturas/cidade/branca/telhadoBranco'
import { corDeLongeDaRoupa, roupaDoConstrutor } from '../../texturas/cidade/construtor/roupaDoTelhado'
import { LADO_DO_AZULEJO, NIVEL_DE_LONGE, NIVEL_DE_PERTO, ladoEmCasas, type AndarDaCidade, type CenaDoPintor } from '../../texturas/cidade/pintor'
import { temChapeu } from '../../texturas/cidade/pintorDaMuralha'
import type { OndaDaCidade } from '../../stores/cidade/onda'
import { caixaDaCidade, caixasMudadas, type CidadeParaDesenhar } from './cenaDaCidade'
import { criarMoinhosNoPalco } from './moinhosNoPalco'
import { criarOndaNoPalco, distanciaDaCaixa } from './ondaNoPalco'
import { criarRuasLisas, type RuasLisas } from './ruasLisas'

const TETO_NA_PLACA = 80 * 1024 * 1024
const BYTES_DO_AZULEJO = LADO_DO_AZULEJO * LADO_DO_AZULEJO * 4
/** Azulejos por andar na vista: escolhe o nível. 1920 x 1080 pede 48 no nível em que um pixel da tela é um do azulejo. */
const MAIS_NA_VISTA = 54
const POR_QUADRO = 4
/** O nível em que se vê um bairro inteiro: é nele que quem pinta treina. */
const NIVEL_DO_TREINO = 1
const ESMAECER_MS = 150
/** Até tantas casas e ruas a cidade chega inteira na mesma tarefa, como sempre foi. */
const NUMA_TAREFA = 1500
const ENTRE_CENAS_MS = 1500
/** A silhueta fica um pouco para dentro do telhado: pronta a pintura, nada dela sobra na beira. */
const RECUO_DA_SILHUETA = 0.3
/** O tom do passeio de pedra e o do chapéu das torres, medidos no azulejo do pintor. */
const TINTA_DO_MURO = 0x9d978b
const TINTA_DO_CHAPEU = 0x59636d
/** O quadrado que cabe na torre redonda, em parte do diâmetro. */
const QUADRADO_DA_TORRE = 0.76
const NA_GRAMA: readonly AndarDaCidade[] = ['rua', 'quintal', 'telhado']
const NA_AREIA: readonly AndarDaCidade[] = ['terreno', ...NA_GRAMA]
const andaresDa = (cidade: Pick<CidadeParaDesenhar, 'terreno'> | null): readonly AndarDaCidade[] => (cidade?.terreno === undefined ? NA_GRAMA : NA_AREIA)
/** Quantos azulejos cada andar espera na fila: o telhado primeiro, é ele que troca a silhueta pela casa. */
const ESPERA_DO_ANDAR: Readonly<Record<AndarDaCidade, number>> = { terreno: 1.5, rua: 0.5, quintal: 1, telhado: 0 }

interface Azulejo extends PedidoDeAzulejo {
  readonly caixa: Caixa
  textura: Texture | null
  /** A cena em que foi pintado; -1 = nunca. */
  versao: number
  /** Pintado antes desta, está velho. */
  precisa: number
  usadoEm: number
}

/** Um azulejo à vista: o que está à mostra e, por cima, o que está entrando. */
interface Lugar {
  readonly azulejo: Azulejo
  readonly no: Container
  /** A pintura do azulejo que está à mostra; -1 = nenhuma ainda, só o emprestado de outro nível. */
  versao: number
  /** A textura do azulejo que já entrou, ou `null` (vazio, ou só o emprestado). */
  textura: Texture | null
  entrando: Sprite | null
  desde: number
  /** O que a onda guarda deste lugar enquanto passa: o velho, por fora do círculo, e o novo, por dentro. */
  naOnda: { readonly velhos: readonly Container[]; readonly nova: Sprite | null } | null
}

/** O que o editor sabe da mudança. */
export interface ComoMudou {
  /** De onde o gesto do mestre abre o que mudou. */
  readonly onda?: OndaDaCidade | null
  /** Vêm outras mudanças logo atrás desta: a cidade pronta está nascendo. */
  readonly emObra?: boolean
}

export interface CidadeNoPalco {
  /** As dunas em volta da cidade: embaixo de todo o chão do mapa. */
  readonly terreno: Container
  /** As ruas que o pintor calça: no chão, junto do terreno. */
  readonly ruas: Container
  /** Embaixo de quem anda: terra pisada, pátios, fundos. */
  readonly quintal: Container
  /** Os telhados. */
  readonly telhados: Container
  /** `cena`: outra cena joga fora tudo o que estava pintado. `null` = sem cidade. */
  atualizar: (cidade: CidadeParaDesenhar | null, cena: string, como?: ComoMudou) => void
  ajustarAVista: (vista: Vista | null) => void
  /** Abre quem pinta e o treina numa cidade que não aparece. Com cidade no palco, não faz nada: ele já está quente. */
  aquecer: (deMentira: CidadeParaDesenhar) => void
  /** Sem cidade nenhuma, manda embora quem pintaria. */
  esfriar: () => void
  /** Casas desenhadas e azulejos que ainda faltam na vista. */
  conta: () => { readonly casas: number; readonly faltam: number; readonly naPlaca: number }
  destruir: () => void
}

export interface OpcoesDaCidadeNoPalco {
  /** Chamado quando o desenho muda sozinho (chegou azulejo): quem só desenha sob pedido pede um quadro. */
  readonly aoMudar?: () => void
  /** A cada quadro em que as pás de um moinho à vista andaram: só o quadro, sem nada para contar de novo. */
  readonly aoGirar?: () => void
  readonly semMovimento?: () => boolean
}

/** O que quem pinta precisa da cidade; o resto não atravessa para o worker. `aoVivo`: as pás dos moinhos ficam para a tela. */
const paraPintar = ({ casas, quintal, muro, ruas, obras, tampas, chaoDaMao, estilo, imperio, pilhas, terreno, molhado, salas, moinhos, estica }: CidadeParaDesenhar, aoVivo: boolean): CenaDoPintor => ({
  casas, quintal, ruas, tampas, ...(chaoDaMao === undefined ? {} : { chaoDaMao }), ...(muro === undefined ? {} : { muro }), ...(obras === undefined ? {} : { obras }), ...(estilo === undefined ? {} : { estilo }),
  ...(imperio === undefined ? {} : { imperio }), ...(pilhas === undefined ? {} : { pilhas }), ...(terreno === undefined ? {} : { terreno }), ...(molhado === undefined ? {} : { molhado }), ...(salas === undefined ? {} : { salas }), ...(aoVivo && moinhos !== undefined ? { girando: true } : {}), ...(estica === undefined ? {} : { estica }),
})

function criarFaixa(nome: string): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.visible = false
  return no
}

const tintasDaCidade = ({ estilo }: Pick<CidadeParaDesenhar, 'estilo'>): TintasDaCasa => tintasEmNumeros(estilo ?? ESTILO_DE_FABRICA)

function corDaCasa(casa: CidadeParaDesenhar['casas'][number], tintas: TintasDaCasa): number | string {
  const [x, y, , , , tinta] = casa
  const doConstrutor = roupaDoConstrutor(casa)
  if (doConstrutor === null && !ehTintaBranca(tinta)) return telhaDaTinta(tinta)[1]
  const [r, g, b] = doConstrutor === null ? corDeLonge(vesteDaTinta(tinta, x, y), tintas) : corDeLongeDaRoupa(doConstrutor)
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)
}

/** O retângulo de uma casa, na cor e no giro dela. */
function particulaDaCasa(casa: CidadeParaDesenhar['casas'][number], tintas: TintasDaCasa): Particle {
  const [x, y, rotation, modelo] = casa
  const { width, height } = Texture.WHITE
  const [w, d] = medidaDoModelo(modelo)
  return new Particle({ texture: Texture.WHITE, x, y, anchorX: 0.5, anchorY: 0.5, rotation, scaleX: (w - RECUO_DA_SILHUETA * 2) / width, scaleY: (d - RECUO_DA_SILHUETA * 2) / height, tint: corDaCasa(casa, tintas) })
}

function juntarParticulas(no: ParticleContainer, particulas: readonly Particle[]): void {
  if (particulas.length > 0) no.addParticle(...particulas)
}

/** Um retângulo por casa e por peça de muralha, na cor e no giro deles, em casas da grade: um lote só na placa. */
export function silhuetaDasCasas({ casas, muro = [], estilo }: Pick<CidadeParaDesenhar, 'casas' | 'muro' | 'estilo'>): ParticleContainer {
  const no = new ParticleContainer({ texture: Texture.WHITE, dynamicProperties: { position: false, rotation: false, vertex: false, uvs: false, color: false } })
  const { width, height } = Texture.WHITE
  const tintas = tintasDaCidade({ estilo })
  const particulas = casas.map((c) => particulaDaCasa(c, tintas))
  for (const [tipo, x, y, rotation, comprimento, largura] of [...muro].sort((a, b) => Number(a[0] === TORRE) - Number(b[0] === TORRE))) {
    const lados = tipo === TORRE ? [comprimento * QUADRADO_DA_TORRE, comprimento * QUADRADO_DA_TORRE] : [comprimento, largura]
    particulas.push(new Particle({ texture: Texture.WHITE, x, y, anchorX: 0.5, anchorY: 0.5, rotation, scaleX: lados[0] / width, scaleY: lados[1] / height, tint: tipo === TORRE && temChapeu(x, y) ? TINTA_DO_CHAPEU : TINTA_DO_MURO }))
  }
  juntarParticulas(no, particulas)
  return no
}

export function criarCidadeNoPalco({ aoMudar = () => undefined, aoGirar = aoMudar, semMovimento = () => false }: OpcoesDaCidadeNoPalco = {}): CidadeNoPalco {
  const faixas: Readonly<Record<AndarDaCidade, Container>> = { terreno: criarFaixa('cidadeTerreno'), rua: criarFaixa('cidadeRuas'), quintal: criarFaixa('cidadeQuintal'), telhado: criarFaixa('cidadeTelhados') }
  const onda = criarOndaNoPalco(faixas)
  const moinhos = criarMoinhosNoPalco({ aoGirar, semMovimento })
  const telhados = new Container({ label: 'telhadosEMoinhos', children: [faixas.telhado, moinhos.no] })
  telhados.eventMode = 'none'
  telhados.interactiveChildren = false
  /** De onde a onda sai: quem está perto dela é pintado primeiro. */
  let origem: OndaDaCidade | null = null
  const guardados = new Map<string, Azulejo>()
  const lugares = new Map<string, Lugar>()
  const noAr = new Set<string>()
  /** Texturas trocadas que algum lugar ainda mostra. */
  let lixo: Texture[] = []
  let chegados: AzulejoPintado[] = []
  let silhueta: ParticleContainer | null = null
  /** As casas que já estão na silhueta, quando ela é só de casas: as que nascem depois delas só se somam. */
  let naSilhueta: CidadeParaDesenhar['casas'] = []
  let lisas: RuasLisas | null = null
  let maos: MaosDaCidade | null = null
  let cidade: CidadeParaDesenhar | null = null
  let cenaDeAgora = ''
  let caixa: Caixa | null = null
  let vista: Vista | null = null
  let versao = 0
  /** A última cena que quem pinta recebeu, e quando. O azulejo que mudou depois dela espera a próxima. */
  let mandada = -1
  let mandadaEm = -Infinity
  let emObra = false
  let lisasPorFazer = false
  let etapa: ReturnType<typeof setTimeout> | null = null
  /** Azulejo pintado antes desta é de outra cena: vai para o lixo. */
  let valeDesde = 0
  let relogio = 0
  let quadro: number | null = null
  let naPlaca = 0
  /** O que falta pintar do treino: nenhum destes azulejos tem lugar no palco. */
  let treino: PedidoDeAzulejo[] = []

  const falta = (a: Azulejo): boolean => a.versao < a.precisa

  function azulejo(andar: AndarDaCidade, nivel: number, i: number, j: number): Azulejo {
    const chave = `${andar}|${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a === undefined) {
      const l = ladoEmCasas(nivel)
      a = { chave, andar, nivel, i, j, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], textura: null, versao: -1, precisa: valeDesde, usadoEm: 0 }
      guardados.set(chave, a)
    }
    return a
  }

  /** O pedaço da cidade à vista, em casas; `null` = nada. */
  function aVista(): Caixa | null {
    if (vista === null || cidade === null || caixa === null) return null
    const { grade } = cidade
    const area: Caixa = [Math.max(caixa[0], vista.minX / grade), Math.max(caixa[1], vista.minY / grade), Math.min(caixa[2], vista.maxX / grade), Math.min(caixa[3], vista.maxY / grade)]
    return area[2] > area[0] && area[3] > area[1] ? area : null
  }

  /** O nível é o da vista inteira, e não o do pedaço com casas: andar no mapa não troca a nitidez. */
  function nivelDaVista(): number {
    if (vista === null || cidade === null) return NIVEL_DE_LONGE
    const [w, h] = [(vista.maxX - vista.minX) / cidade.grade, (vista.maxY - vista.minY) / cidade.grade]
    for (let nivel = NIVEL_DE_PERTO; nivel < NIVEL_DE_LONGE; nivel += 1) {
      const l = ladoEmCasas(nivel)
      if ((w / l + 1) * (h / l + 1) <= MAIS_NA_VISTA) return nivel
    }
    return NIVEL_DE_LONGE
  }

  function queridos(): Azulejo[] {
    const area = aVista()
    if (area === null) return []
    const nivel = nivelDaVista()
    const l = ladoEmCasas(nivel)
    const [cx, cy] = [(area[0] + area[2]) / 2, (area[1] + area[3]) / 2]
    const lista: { a: Azulejo; d: number }[] = []
    for (let j = Math.floor(area[1] / l); j <= Math.ceil(area[3] / l) - 1; j += 1) {
      for (let i = Math.floor(area[0] / l); i <= Math.ceil(area[2] / l) - 1; i += 1) {
        const d = Math.hypot((i + 0.5) * l - cx, (j + 0.5) * l - cy)
        for (const andar of andaresDa(cidade)) lista.push({ a: azulejo(andar, nivel, i, j), d: d + l * ESPERA_DO_ANDAR[andar] })
      }
    }
    return lista.sort((a, b) => a.d - b.d).map(({ a }) => {
      // É por esta ordem que `repartir` manda pintar: do meio da vista para fora, o telhado antes do chão dele.
      relogio += 1
      a.usadoEm = relogio
      return a
    })
  }

  // ---------------------------------------------------------------- os lugares

  function sprite(textura: Texture, [x0, y0, x1]: Caixa): Sprite {
    const s = new Sprite(textura)
    s.position.set(x0, y0)
    s.scale.set((x1 - x0) / textura.frame.width)
    return s
  }

  /** O pedaço igual do nível de cima, ou os quatro de baixo, enquanto o próprio não chega. */
  function emprestar({ azulejo: a, no }: Lugar): void {
    for (let n = a.nivel + 1; n <= NIVEL_DE_LONGE; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const [pi, pj] = [Math.floor(a.i / passo), Math.floor(a.j / passo)]
      const pai = guardados.get(`${a.andar}|${n}|${pi}|${pj}`)
      if (pai === undefined || pai.textura === null) continue
      const s = LADO_DO_AZULEJO / passo
      no.addChild(sprite(new Texture({ source: pai.textura.source, frame: new Rectangle((a.i - pi * passo) * s, (a.j - pj * passo) * s, s, s) }), a.caixa))
      return
    }
    for (let k = 0; k < 4; k += 1) {
      const filho = guardados.get(`${a.andar}|${a.nivel - 1}|${a.i * 2 + (k & 1)}|${a.j * 2 + (k >> 1)}`)
      if (filho !== undefined && filho.textura !== null) no.addChild(sprite(filho.textura, filho.caixa))
    }
  }

  function esvaziar(no: Container, menos: Sprite | null = null): void {
    for (const filho of [...no.children]) if (filho !== menos) filho.destroy()
  }

  function firmar(l: Lugar): void {
    if (l.entrando === null) return
    l.entrando.alpha = 1
    esvaziar(l.no, l.entrando)
    l.entrando = null
  }

  /** A onda passou: o velho sai, e o novo volta para o lugar dele. */
  function soltarDaOnda(l: Lugar): void {
    if (l.naOnda === null) return
    for (const velho of l.naOnda.velhos) velho.destroy()
    if (l.naOnda.nova !== null) l.no.addChild(l.naOnda.nova)
    l.naOnda = null
  }

  function terminarOnda(): void {
    if (!onda.viva()) return
    for (const l of lugares.values()) soltarDaOnda(l)
    onda.acabar()
    origem = null
  }

  /** O lugar passa a mostrar o que o azulejo tem agora. */
  function acertar(l: Lugar): void {
    const { azulejo: a } = l
    // Pela versão, e não pela textura: o azulejo que chega vazio também tira o emprestado, que pode ser de antes da mudança.
    if (a.versao < 0 || l.versao === a.versao) return
    l.versao = a.versao
    firmar(l)
    soltarDaOnda(l)
    l.textura = a.textura
    if (onda.viva()) {
      const nova = a.textura === null ? null : sprite(a.textura, a.caixa)
      l.naOnda = { velhos: [...l.no.children], nova }
      onda.dividir(a.andar, l.naOnda.velhos, nova)
      return
    }
    if (a.textura === null) {
      esvaziar(l.no)
      return
    }
    const nova = sprite(a.textura, a.caixa)
    l.no.addChild(nova)
    if (semMovimento()) {
      esvaziar(l.no, nova)
      return
    }
    nova.alpha = 0
    l.entrando = nova
    l.desde = performance.now()
  }

  function tirarLugar(l: Lugar): void {
    lugares.delete(l.azulejo.chave)
    soltarDaOnda(l)
    l.no.destroy({ children: true })
  }

  // ---------------------------------------------------------------- a guarda

  function usadas(): Set<unknown> {
    const fontes = new Set<unknown>()
    for (const { no, naOnda } of lugares.values()) for (const filho of [...no.children, ...(naOnda?.velhos ?? []), naOnda?.nova]) if (filho instanceof Sprite) fontes.add(filho.texture.source)
    return fontes
  }

  function soltarTextura(t: Texture): void {
    naPlaca -= BYTES_DO_AZULEJO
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
      if (a.textura === null || lugares.has(a.chave) || emUso.has(a.textura.source)) continue
      soltarTextura(a.textura)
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

  function receber({ chave, versao: pintada, pixels }: AzulejoPintado): void {
    noAr.delete(chave)
    const a = guardados.get(chave)
    // O velho só serve a quem ainda não tem nada: trocar um velho por outro piscaria à toa.
    if (a === undefined || pintada < valeDesde || pintada <= a.versao || (pintada < a.precisa && a.versao >= 0)) return
    if (a.textura !== null) lixo.push(a.textura)
    a.textura = null
    a.versao = pintada
    if (pixels === null) return
    naPlaca += BYTES_DO_AZULEJO
    a.textura = new Texture({
      source: new BufferImageSource({ resource: pixels, width: LADO_DO_AZULEJO, height: LADO_DO_AZULEJO, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }),
    })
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
      if (l.entrando === null) continue
      const t = (agora - l.desde) / ESMAECER_MS
      if (t >= 1) firmar(l)
      else {
        l.entrando.alpha = t
        entrando = true
      }
    }
    if (onda.viva() && onda.andar(agora, [...lugares.values()].filter((l) => falta(l.azulejo)).map((l) => l.azulejo.caixa))) terminarOnda()
    mostrarAsPas()
    repartir()
    podar()
    aoMudar()
    if (chegados.length > 0 || entrando || onda.viva()) pedirQuadro()
  }

  /** As pás aparecem com a torre delas; na onda, só quando ela acaba. */
  function mostrarAsPas(): void {
    if (cidade?.moinhos === undefined || onda.viva()) return
    const pintados = [...lugares.values()].filter((l) => l.azulejo.andar === 'telhado' && l.textura !== null).map((l) => l.azulejo.caixa)
    moinhos.mostrar((x, y) => pintados.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1))
  }

  function abrirMaos(): MaosDaCidade {
    return abrirMaosDaCidade((pintado) => {
      if (cidade === null) {
        treinar()
        return
      }
      chegados.push(pintado)
      pedirQuadro()
    })
  }

  function treinar(): void {
    if (maos === null || treino.length === 0) return
    const sairam = new Set(maos.repartir(treino))
    treino = treino.filter((p) => !sairam.has(p))
  }

  function fecharMaos(): void {
    maos?.destruir()
    maos = null
    treino = []
  }

  function repartir(): void {
    const faltam = [...lugares.values()].map((l) => l.azulejo).filter(falta)
    // Na onda o velho fica à mostra até o círculo chegar: a silhueta entregaria a casa nova antes da hora.
    if (silhueta !== null) silhueta.visible = !onda.viva() && faltam.some((a) => a.andar === 'telhado')
    if (lisas !== null) lisas.no.visible = onda.viva() || faltam.some((a) => a.andar === 'rua') || [...lugares.values()].some((l) => l.entrando !== null && l.azulejo.andar === 'rua')
    if (maos === null) return
    for (const p of maos.repartir(faltam.filter((a) => a.precisa <= mandada && !noAr.has(a.chave)).sort((a, b) => (origem === null ? a.usadoEm - b.usadoEm : distanciaDaCaixa(a.caixa, origem.x, origem.y) - distanciaDaCaixa(b.caixa, origem.x, origem.y))))) noAr.add(p.chave)
  }

  /** Põe no palco os azulejos da vista, com o que cada um tem. */
  function arrumar(): void {
    const lista = queridos()
    const agora = new Set(lista)
    for (const l of [...lugares.values()]) if (!agora.has(l.azulejo)) tirarLugar(l)
    for (const a of lista) {
      let l = lugares.get(a.chave)
      if (l === undefined) {
        l = { azulejo: a, no: new Container(), versao: a.versao, textura: null, entrando: null, desde: 0, naOnda: null }
        lugares.set(a.chave, l)
        faixas[a.andar].addChild(l.no)
        if (a.textura !== null) {
          // Já estava pintado: entra inteiro, sem esmaecer a cada passo da câmera.
          l.textura = a.textura
          l.no.addChild(sprite(a.textura, a.caixa))
        } else if (a.versao < 0) emprestar(l)
      } else acertar(l)
    }
    moinhos.ajustarAVista(aVista())
    mostrarAsPas()
    repartir()
    podar()
  }

  function refazerSilhueta(): void {
    const casas = cidade?.casas ?? []
    const tintas = tintasDaCidade(cidade ?? {})
    if (silhueta !== null && cidade?.muro === undefined && naSilhueta.length > 0 && casas.length > naSilhueta.length && naSilhueta.every((c, i) => c === casas[i])) {
      juntarParticulas(silhueta, casas.slice(naSilhueta.length).map((c) => particulaDaCasa(c, tintas)))
      naSilhueta = casas
      return
    }
    silhueta?.destroy()
    silhueta = null
    naSilhueta = cidade?.muro === undefined ? casas : []
    if (cidade === null || (cidade.casas.length === 0 && cidade.muro === undefined)) return
    silhueta = silhuetaDasCasas(cidade)
    faixas.telhado.addChildAt(silhueta, 0)
  }

  function refazerLisas(): void {
    lisasPorFazer = false
    if (cidade === null || !cidade.ruas.some((r) => r.pintada !== undefined)) {
      lisas?.no.destroy({ children: true })
      lisas = null
      return
    }
    if (lisas === null) {
      lisas = criarRuasLisas()
      faixas.rua.addChildAt(lisas.no, 0)
    }
    lisas.acertar(cidade)
  }

  function mandarACena(): void {
    if (cidade === null || mandada === versao) return
    treino = []
    maos ??= abrirMaos()
    maos.trocarCena(versao, paraPintar(cidade, true))
    mandada = versao
    mandadaEm = performance.now()
  }

  function pararAsEtapas(): void {
    if (etapa !== null) clearTimeout(etapa)
    etapa = null
  }

  /** O que falta da cidade grande, um pedaço por tarefa: junto, segurava a tela. */
  function seguirDepois(): void {
    pararAsEtapas()
    if (!lisasPorFazer && mandada === versao) return
    etapa = setTimeout(() => {
      etapa = null
      if (lisasPorFazer) refazerLisas()
      else mandarACena()
      arrumar()
      aoMudar()
      seguirDepois()
    }, lisasPorFazer || !emObra ? 0 : Math.max(0, mandadaEm + ENTRE_CENAS_MS - performance.now()))
  }

  /** Joga tudo fora: a cena que abre nunca mostra um azulejo da outra. */
  function limpar(): void {
    pararAsEtapas()
    terminarOnda()
    for (const l of [...lugares.values()]) tirarLugar(l)
    for (const a of guardados.values()) if (a.textura !== null) soltarTextura(a.textura)
    for (const t of lixo) soltarTextura(t)
    guardados.clear()
    moinhos.atualizar(null)
    lixo = []
    chegados = []
    noAr.clear()
    valeDesde = versao + 1
  }

  return {
    terreno: faixas.terreno,
    ruas: faixas.rua,
    quintal: faixas.quintal,
    telhados,
    atualizar(nova, cena, { onda: doGesto = null, emObra: nascendo = false } = {}) {
      emObra = nascendo
      const mesmaCena = cena === cenaDeAgora
      const antes = mesmaCena ? cidade : null
      cenaDeAgora = cena
      if (nova === null && cidade === null) return
      if (!mesmaCena || nova === null) limpar()
      cidade = nova
      for (const andarDaVez of NA_AREIA) {
        faixas[andarDaVez].visible = nova !== null
        if (nova !== null) faixas[andarDaVez].scale.set(nova.grade)
      }
      moinhos.no.scale.set(nova?.grade ?? 1)
      moinhos.atualizar(nova?.moinhos ?? null)
      if (nova === null) {
        caixa = null
        refazerSilhueta()
        refazerLisas()
        fecharMaos()
        aoMudar()
        return
      }
      const mudou = antes === null ? null : caixasMudadas(antes, nova)
      if (mudou !== null && NA_AREIA.every((a) => mudou[a].length === 0) && antes?.grade === nova.grade) return
      versao += 1
      terminarOnda()
      caixa = caixaDaCidade(nova)
      // O primeiro bairro da cena não tem com que comparar: a onda abre a cidade inteira.
      const naOnda = mudou !== null ? NA_GRAMA.flatMap((a) => mudou[a]) : mesmaCena && caixa !== null ? [caixa] : []
      if (doGesto !== null && naOnda.length > 0 && !semMovimento()) {
        origem = doGesto
        onda.comecar(doGesto, naOnda)
        pedirQuadro()
      }
      if (mudou !== null) {
        for (const a of guardados.values()) if (mudou[a.andar].some((c) => caixasSeTocam(c, a.caixa))) a.precisa = versao
      }
      if (mudou === null || mudou.telhado.length > 0) refazerSilhueta()
      lisasPorFazer ||= mudou === null || mudou.rua.length > 0
      if (!emObra && nova.casas.length + nova.ruas.length <= NUMA_TAREFA) {
        pararAsEtapas()
        if (lisasPorFazer) refazerLisas()
        mandarACena()
      } else seguirDepois()
      arrumar()
      aoMudar()
    },
    ajustarAVista(nova) {
      vista = nova
      if (cidade !== null) arrumar()
    },
    aquecer(deMentira) {
      const inteira = caixaDaCidade(deMentira)
      if (cidade !== null || maos !== null || inteira === null) return
      const l = ladoEmCasas(NIVEL_DO_TREINO)
      for (let j = Math.floor(inteira[1] / l); j * l < inteira[3]; j += 1) {
        for (let i = Math.floor(inteira[0] / l); i * l < inteira[2]; i += 1) for (const andarDaVez of andaresDa(deMentira)) treino.push({ chave: `treino|${andarDaVez}|${i}|${j}`, andar: andarDaVez, nivel: NIVEL_DO_TREINO, i, j })
      }
      maos = abrirMaos()
      maos.trocarCena(versao, paraPintar(deMentira, true))
      treinar()
    },
    esfriar() {
      if (cidade === null) fecharMaos()
    },
    conta: () => ({ casas: cidade?.casas.length ?? 0, faltam: [...lugares.values()].filter((l) => falta(l.azulejo)).length, naPlaca }),
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
      pararAsEtapas()
      cidade = null
      limpar()
      onda.destruir()
      moinhos.destruir()
      fecharMaos()
      for (const faixa of Object.values(faixas)) if (!faixa.destroyed) faixa.destroy({ children: true })
      if (!telhados.destroyed) telhados.destroy()
      silhueta = null
      lisas = null
    },
  }
}

/** Os azulejos de uma imagem inteira (a exportada), pintados todos antes de devolver. Quem chama destrói. */
export async function cidadeAParte(cidade: CidadeParaDesenhar, quadro: Vista, escala: number): Promise<{ readonly terreno: Container; readonly ruas: Container; readonly quintal: Container; readonly telhados: Container; destruir: () => void }> {
  const { grade } = cidade
  const inteira = caixaDaCidade(cidade)
  const nivel = Math.min(NIVEL_DE_LONGE, Math.max(NIVEL_DE_PERTO, Math.floor(Math.log2(40 / (grade * escala)))))
  const l = ladoEmCasas(nivel)
  const nos: Readonly<Record<AndarDaCidade, Container>> = { terreno: new Container(), rua: new Container(), quintal: new Container(), telhado: new Container() }
  const texturas: Texture[] = []
  const destruir = (): void => {
    for (const no of Object.values(nos)) if (!no.destroyed) no.destroy({ children: true })
    for (const t of texturas) t.destroy(true)
    texturas.length = 0
  }
  const area: Caixa | null = inteira === null ? null : [Math.max(inteira[0], quadro.minX / grade), Math.max(inteira[1], quadro.minY / grade), Math.min(inteira[2], quadro.maxX / grade), Math.min(inteira[3], quadro.maxY / grade)]
  if (area === null || area[2] <= area[0] || area[3] <= area[1]) return { terreno: nos.terreno, ruas: nos.rua, quintal: nos.quintal, telhados: nos.telhado, destruir }
  let fila: PedidoDeAzulejo[] = []
  for (let j = Math.floor(area[1] / l); j <= Math.ceil(area[3] / l) - 1; j += 1) {
    for (let i = Math.floor(area[0] / l); i <= Math.ceil(area[2] / l) - 1; i += 1) for (const andar of andaresDa(cidade)) fila.push({ chave: `${andar}|${i}|${j}`, andar, nivel, i, j })
  }
  const pedidos = new Map(fila.map((p) => [p.chave, p]))
  await new Promise<void>((pronto) => {
    const andar = (): void => {
      const sairam = new Set(maos.repartir(fila))
      fila = fila.filter((p) => !sairam.has(p))
    }
    const maos = abrirMaosDaCidade(({ chave, pixels }) => {
      const p = pedidos.get(chave)
      if (p === undefined) {
        // As mãos quebraram e voltaram na página: tudo o que estava no ar se pede de novo.
        fila = [...pedidos.values()]
        andar()
        return
      }
      pedidos.delete(chave)
      if (pixels !== null) {
        const textura = new Texture({ source: new BufferImageSource({ resource: pixels, width: LADO_DO_AZULEJO, height: LADO_DO_AZULEJO, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
        texturas.push(textura)
        const s = new Sprite(textura)
        s.position.set(p.i * l, p.j * l)
        s.scale.set(l / LADO_DO_AZULEJO)
        nos[p.andar].addChild(s)
      }
      if (pedidos.size === 0) {
        maos.destruir()
        pronto()
      } else andar()
    })
    maos.trocarCena(1, paraPintar(cidade, false))
    andar()
  })
  for (const no of Object.values(nos)) no.scale.set(grade)
  return { terreno: nos.terreno, ruas: nos.rua, quintal: nos.quintal, telhados: nos.telhado, destruir }
}
