import { dataEm, empilhar, maisPertoDe, marcasDaRegua, meioComVizinhos, nivelDaVista, xDaData, type DataNaFaixa, type DetalheDaData, type LugarNaFaixa, type Regua, type Trilha } from '../../lib/preparo/faixaDoTempo'
import type { NivelDaData } from '../../lib/preparo/linhaDoTempo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { Quando } from '../../lib/preparo/tipos'
import { ControleDaVista, type Tamanho, type Vista } from '../parede/controleDaVista'

/**
 * A FAIXA DO TEMPO EM MOVIMENTO, sobre a mesma base da Teia e do Fluxo. Aqui o
 * zoom só estica de lado: a peça tem sempre o mesmo tamanho, e o que muda é a
 * distância entre elas. O React desenha uma peça por evento; onde ela fica,
 * quais se juntam num "+N" e o que a régua escreve mudam aqui, direto no DOM.
 *
 * - Mudar o zoom refaz lugares, pilhas e eras; andar só muda o deslocamento, as
 *   marcas e quem está à vista.
 * - A vista não sai da linha: sempre sobra um pedaço dela na tela.
 */

export const PECA_LARGURA = 168
const PECA_ALTURA = 44
const LINHA = PECA_ALTURA + 6
const ENTRE_PECAS = 8
/** A régua ocupa o alto da parede. */
const REGUA_ALTURA = 66
const RESPIRO = 8
const PE = 12
/** Linhas de cada trilha separada, e da trilha única (a que couber na altura). */
const LINHAS_DA_TRILHA = 3
const LINHAS_DA_UNICA = { menos: 3, mais: 8 }
/** Fora da tela, com esta folga, a peça nem é desenhada. */
const FOLGA_FORA = 300
/** Com a peça na mão, a faixa vai um pouco além da beirada: dos lados, é para lá que a mão passa ao andar no tempo. */
const FOLGA_DA_MAO = { lados: 48, alto: 8 }
/** Quanto da tela pode ficar vazio de cada lado da linha (a gaveta aberta tapa um lado). */
const VAZIO_DO_LADO = 0.6
/** "Eras" enquadra tudo, sem chegar perto demais de uma linha curta. */
const INTEIRA_ATE = 1.6
/** Até aqui (um fio acima do que enquadra tudo) ainda se está vendo a linha inteira. */
const AINDA_INTEIRA = 1.02
/** Numa linha curta a vista inteira já chega perto: os outros botões chegam pelo menos este tanto mais. */
const MAIS_PERTO_QUE_INTEIRA = 1.25
/** De cada lado do grupo a que um botão de zoom leva. */
const AR_DO_GRUPO = 14

interface Pista {
  readonly id: string
  readonly pecas: readonly { readonly chave: string; readonly eventoId: string; readonly x: number; readonly quando: Quando }[]
  readonly linhas: number
  readonly y0: number
  readonly altura: number
}

/** A peça que está desenhada (as que ficaram atrás dela contam no "+N"). */
interface PecaPosta {
  readonly eventoId: string
  readonly trilha: string
  /** Px de mundo. */
  readonly x: number
  /** Px da tela, antes de andar. */
  readonly xNoZoom: number
  readonly topo: number
  readonly atras: readonly string[]
}

export interface PartesDaFaixa {
  readonly marcas: HTMLElement
  /** O fundo de cada trilha: só sobe e desce. */
  readonly pistas: HTMLElement
  readonly nomes: HTMLElement
  readonly hoje: HTMLElement
  readonly guia: HTMLElement
}

export const chaveDaPeca = (trilhaId: string, eventoId: string): string => `${trilhaId}|${eventoId}`

type Caixa = Readonly<Record<'left' | 'top' | 'right' | 'bottom', number>>

export const dentroDe = ({ x, y }: Ponto, { left, top, right, bottom }: Caixa): boolean => x >= left && x <= right && y >= top && y <= bottom

const entre = (valor: number, minimo: number, maximo: number): number => Math.max(minimo, Math.min(maximo, valor))

export class ControleDaFaixa extends ControleDaVista {
  protected readonly limites = { perto: 90, longe: 0.01 }
  private regua: Regua | null = null
  private pistas: readonly Pista[] = []
  private elementos = new Map<string, HTMLElement>()
  private eras: readonly { readonly x0: number; readonly x1: number; readonly faixa: HTMLElement; readonly nome: HTMLElement; readonly larguraDoNome: number }[] = []
  private postas = new Map<string, PecaPosta>()
  private linhaDe = new Map<string, number>()
  private spans: HTMLElement[] = []
  private zDesenhado = Number.NaN
  private alturaDeTudo = 0
  private unica = true
  private tapado = { direita: 0, baixo: 0 }
  private daVez: string | null = null
  /** A trilha da última peça clicada: o mesmo evento pode ter uma peça em cada trilha, e a que vale é a dali. */
  private trilhaDaVez: string | null = null

  constructor(
    parede: HTMLElement,
    mundo: HTMLElement,
    private readonly partes: PartesDaFaixa,
    aoMudarVista: (vista: Vista) => void,
  ) {
    super(parede, mundo, aoMudarVista)
  }

  /** O que se escreveu na régua sai com ele: no servidor de desenvolvimento a tela monta duas vezes, e as marcas do primeiro ficavam por baixo das do segundo. */
  soltar(): void {
    super.soltar()
    for (const span of this.spans) span.remove()
  }

  private tela(): Tamanho {
    return this.tamanho ?? { largura: 0, altura: 0 }
  }

  // ─── O que o React desenhou ────────────────────────────────────────────────

  /**
   * Eventos, trilhas ou régua mudaram. `seguir` = a data do evento que acabou de
   * mudar: ele fica onde a mão o soltou. Sem ela, fica parado o meio da tela.
   * Quem via a linha inteira continua vendo tudo, mesmo que ela tenha crescido.
   */
  ligar(regua: Regua, trilhas: readonly Trilha[], unica: boolean, seguir: DataNaFaixa | null): void {
    // Separar põe a coluna dos nomes no mesmo desenho, e a parede já está mais estreita.
    this.conferirTamanho()
    const antes = this.regua
    const inteiraDeAntes = this.vendoTudo() ? this.vistaInteira() : null
    const ancora = antes === null ? null : seguir === null ? this.meio() : { t: 'data' as const, ...seguir }
    this.regua = regua
    this.unica = unica
    this.elementos = new Map([...this.mundo.querySelectorAll<HTMLElement>('[data-peca]')].map((peca) => [peca.dataset.peca ?? '', peca]))
    const faixas = new Map([...this.parede.querySelectorAll<HTMLElement>('[data-era-na-faixa]')].map((faixa) => [faixa.dataset.eraNaFaixa ?? '', faixa]))
    this.eras = regua.eras.flatMap(({ era, x0, x1 }) => {
      const faixa = faixas.get(era.id)
      const nome = faixa?.firstElementChild
      if (faixa === undefined || !(nome instanceof HTMLElement)) return []
      nome.style.maxWidth = ''
      return [{ x0, x1, faixa, nome, larguraDoNome: nome.offsetWidth }]
    })
    this.dispor(trilhas.map(({ id, eventos }) => ({ id, pecas: eventos.map((evento) => ({ chave: chaveDaPeca(id, evento.id), eventoId: evento.id, quando: evento.quando, x: xDaData(regua, evento.quando) ?? 0 })) })))
    if (antes === null) return
    const andou = ancora === null ? 0 : (this.lugarDe(antes, ancora) ?? 0) - (this.lugarDe(regua, ancora) ?? this.lugarDe(antes, ancora) ?? 0)
    const parada = { ...this.vista, x: this.vista.x + andou * this.vista.z }
    const inteira = { ...this.vistaInteira(), y: this.vista.y }
    // A linha não esticou nem encolheu: quem andou um pouco para o lado não é trazido de volta.
    if (inteiraDeAntes === null || (inteira.z === inteiraDeAntes.z && inteira.x === inteiraDeAntes.x)) {
      this.levar(new Map(), parada, false)
      return
    }
    // A peça aparece onde a mão a soltou, já no zoom em que tudo cabe, e dali a linha desliza até caber.
    if (seguir !== null) this.levar(new Map(), { ...inteira, x: parada.x + (xDaData(regua, seguir) ?? 0) * (parada.z - inteira.z) }, false)
    this.levar(new Map(), inteira, seguir !== null)
  }

  private lugarDe(regua: Regua, lugar: LugarNaFaixa): number | null {
    return lugar.t === 'data' ? xDaData(regua, lugar) : (regua.eras.find(({ era }) => era.id === lugar.era)?.x0 ?? null)
  }

  /** A altura de cada trilha, e as linhas de peças que ela tem. */
  private dispor(trilhas: readonly Pick<Pista, 'id' | 'pecas'>[]): void {
    const cabem = Math.floor((this.tela().altura - REGUA_ALTURA - RESPIRO - PE) / LINHA)
    let y = REGUA_ALTURA
    this.pistas = trilhas.map(({ id, pecas }) => {
      const linhas = this.unica ? entre(cabem, LINHAS_DA_UNICA.menos, LINHAS_DA_UNICA.mais) : entre(pecas.length, 1, LINHAS_DA_TRILHA)
      const pista = { id, pecas, linhas, y0: y, altura: linhas * LINHA + RESPIRO * 2 }
      y += pista.altura
      return pista
    })
    this.alturaDeTudo = y
    for (const raiz of [this.partes.nomes, this.partes.pistas]) {
      for (const elemento of raiz.querySelectorAll<HTMLElement>('[data-pista]')) {
        const pista = this.pistas.find(({ id }) => id === elemento.dataset.pista)
        if (pista === undefined) continue
        elemento.style.top = `${pista.y0}px`
        elemento.style.height = `${pista.altura}px`
      }
    }
    this.zDesenhado = Number.NaN
  }

  // ─── A vista ───────────────────────────────────────────────────────────────

  protected escalaY(): number {
    return 1
  }

  protected prender({ x, y, z }: Vista): Vista {
    const { largura, altura } = this.tela()
    if (this.regua === null || largura === 0) return { x, y, z }
    return {
      x: entre(x, largura * (1 - VAZIO_DO_LADO) - this.regua.largura * z, largura * VAZIO_DO_LADO),
      y: entre(y, Math.min(0, altura - PE - this.alturaDeTudo - this.tapado.baixo), 0),
      z,
    }
  }

  /**
   * Outra largura: quem via a linha inteira continua vendo tudo; de mais perto, o
   * mesmo meio no mesmo zoom. A trilha que se olhava fica, e só a altura mudar (uma
   * caixa que abre por cima) não mexe em nada.
   */
  protected noTamanho({ x, y, z }: Vista, de: Tamanho, para: Tamanho): Vista {
    this.dispor(this.pistas)
    if (para.largura !== de.largura && z <= this.inteiraEm(de).z * AINDA_INTEIRA) return { ...this.inteiraEm(para), y }
    return { x: x + (para.largura - de.largura) / 2, y, z }
  }

  protected aplicar({ x, y, z }: Vista): void {
    if (z !== this.zDesenhado) this.redesenhar(z)
    this.mundo.style.transform = `translate(${x}px, ${y}px)`
    this.partes.pistas.style.transform = `translateY(${y}px)`
    this.partes.nomes.style.transform = `translateY(${y}px)`
    const { largura, altura } = this.tela()
    // A roda aproxima, e não rola: sem um sinal, a trilha que ficou embaixo passaria despercebida.
    this.parede.toggleAttribute('data-ha-mais', y + this.alturaDeTudo > altura)
    for (const [chave, { xNoZoom }] of this.postas) {
      const peca = this.elementos.get(chave)
      const longe = xNoZoom + x > largura + FOLGA_FORA || xNoZoom + x + PECA_LARGURA < -FOLGA_FORA
      // Quem está em foco continua desenhado: escondido, o foco cairia fora da faixa.
      const some = longe && peca !== document.activeElement
      if (peca !== undefined && peca.hidden !== some) peca.hidden = some
    }
    this.cuidarDoTab()
    for (const { x0, x1, faixa, nome, larguraDoNome } of this.eras) {
      const [comeco, deLargura] = [x0 * z + x, (x1 - x0) * z]
      faixa.hidden = comeco > largura || comeco + deLargura < 0
      if (faixa.hidden) continue
      faixa.style.transform = `translateX(${comeco}px)`
      faixa.style.width = `${deLargura}px`
      // O nome fica preso à esquerda enquanto a era passa, e se encurta quando não cabe nela.
      nome.style.transform = `translateX(${entre(-comeco, 0, Math.max(0, deLargura - larguraDoNome))}px)`
      nome.style.maxWidth = deLargura < larguraDoNome ? `${deLargura}px` : ''
    }
    const hoje = this.regua?.hoje ?? null
    const lugarDoHoje = this.regua === null || hoje === null ? null : xDaData(this.regua, hoje)
    this.partes.hoje.hidden = lugarDoHoje === null
    if (lugarDoHoje !== null) this.partes.hoje.style.transform = `translateX(${lugarDoHoje * z + x}px)`
    this.escreverMarcas({ x, z }, largura)
  }

  protected aoAproximar(): void {
    // As peças têm o mesmo tamanho em todo zoom; os lugares se refazem em `aplicar`, a cada quadro.
  }

  protected mover(): void {
    // Aqui nada anda sozinho: o arrasto leva um fantasma, e a peça muda de lugar quando a data muda.
  }

  /** Outro zoom: as pilhas se desfazem ou se juntam. */
  private redesenhar(z: number): void {
    this.zDesenhado = z
    const postas = new Map<string, PecaPosta>()
    for (const { id, pecas, linhas, y0 } of this.pistas) {
      const daPeca = new Map(pecas.map((peca) => [peca.chave, peca]))
      for (const { id: chave, x, linha, atras } of empilhar(pecas.map((peca) => ({ id: peca.chave, x: peca.x * z })), PECA_LARGURA + ENTRE_PECAS, linhas, this.linhaDe)) {
        const peca = daPeca.get(chave)
        if (peca === undefined) continue
        this.linhaDe.set(chave, linha)
        postas.set(chave, { eventoId: peca.eventoId, trilha: id, x: peca.x, xNoZoom: x, topo: y0 + RESPIRO + linha * LINHA, atras: atras.flatMap((outra) => daPeca.get(outra)?.eventoId ?? []) })
      }
    }
    this.postas = postas
    for (const [chave, elemento] of this.elementos) {
      const posta = postas.get(chave)
      if (posta === undefined) {
        elemento.hidden = true
        continue
      }
      elemento.hidden = false
      elemento.style.transform = `translate(${posta.xNoZoom}px, ${posta.topo}px)`
      const mais = elemento.querySelector<HTMLElement>('[data-mais]')
      if (mais === null) continue
      mais.hidden = posta.atras.length === 0
      mais.textContent = posta.atras.length === 0 ? '' : `+${posta.atras.length}`
    }
  }

  private escreverMarcas(vista: Pick<Vista, 'x' | 'z'>, largura: number): void {
    const marcas = this.regua === null ? [] : marcasDaRegua(this.regua, vista, largura)
    marcas.forEach((marca, indice) => {
      let span = this.spans[indice]
      if (span === undefined) {
        span = document.createElement('span')
        this.partes.marcas.append(span)
        this.spans.push(span)
      }
      const classe = `fd-marca fd-marca--${marca.t}`
      if (span.className !== classe) span.className = classe
      if (span.textContent !== marca.texto) span.textContent = marca.texto
      span.hidden = false
      span.style.transform = `translateX(${marca.x}px)`
      span.style.width = marca.t === 'ano' ? '' : `${marca.largura}px`
    })
    for (const span of this.spans.slice(marcas.length)) span.hidden = true
  }

  // ─── Perguntas da tela ─────────────────────────────────────────────────────

  nivel(): NivelDaData {
    return nivelDaVista(this.vista.z)
  }

  /** A data (ou a era) debaixo de um ponto, em px de mundo. */
  lugarEm(x: number): LugarNaFaixa | null {
    return this.regua === null ? null : dataEm(this.regua, x, this.nivel())
  }

  /** O que está no meio da tela, no detalhe todo: é o que se guarda para reabrir certo noutra largura. */
  meio(): LugarNaFaixa | null {
    return this.regua === null ? null : dataEm(this.regua, (this.tela().largura / 2 - this.vista.x) / this.vista.z, 'dias')
  }

  xDaPeca(chave: string): number | null {
    return this.postas.get(chave)?.x ?? null
  }

  /** Os eventos que esta peça junta: o dela e os que ficaram atrás. */
  eventosDe(chave: string): readonly string[] {
    const posta = this.postas.get(chave)
    return posta === undefined ? [] : [posta.eventoId, ...posta.atras]
  }

  /** A peça em que o evento aparece agora: a dele, ou a que o junta; na trilha da última peça clicada, se ele está nela. */
  pecaDoEvento(eventoId: string): string | null {
    const mostram = [...this.postas].filter(([, posta]) => posta.eventoId === eventoId || posta.atras.includes(eventoId))
    const daTrilha = mostram.filter(([, { trilha }]) => trilha === this.trilhaDaVez)
    const candidatas = daTrilha.length > 0 ? daTrilha : mostram
    return (candidatas.find(([, posta]) => posta.eventoId === eventoId) ?? candidatas[0])?.[0] ?? null
  }

  elementoDe(chave: string): HTMLElement | null {
    return this.elementos.get(chave) ?? null
  }

  // ─── Para onde a vista vai ─────────────────────────────────────────────────

  vistaInteira(): Vista {
    return this.inteiraEm(this.tela())
  }

  private inteiraEm({ largura }: Tamanho): Vista {
    const inteira = this.regua?.largura ?? 0
    if (inteira === 0 || largura === 0) return { x: 0, y: 0, z: 1 }
    const livre = largura - RESPIRO * 2
    // A última peça começa na data dela e segue para a direita: ela também tem de caber.
    const ultima = Math.max(1, ...this.pistas.flatMap(({ pecas }) => pecas.map(({ x }) => x)))
    const z = Math.min(livre / inteira, Math.max(0.1, livre - PECA_LARGURA) / ultima, INTEIRA_ATE)
    return { x: (largura - Math.max(inteira * z, ultima * z + PECA_LARGURA)) / 2, y: 0, z }
  }

  /** Está enquadrando tudo (ou mais de longe): o botão "Eras" fica aceso. */
  vendoTudo(): boolean {
    return this.vista.z <= this.vistaInteira().z * AINDA_INTEIRA
  }

  /** Há alguma peça inteira na tela, fora da gaveta? Escondida (largura zero), a parede não tem como responder que não. */
  temEventoAVista(): boolean {
    const { largura, altura } = this.tela()
    const { x, y } = this.vista
    const [direita, embaixo] = [largura - this.tapado.direita, altura - this.tapado.baixo]
    return largura === 0 || [...this.postas.values()].some(({ xNoZoom, topo }) => xNoZoom + x >= 0 && xNoZoom + x + PECA_LARGURA <= direita && topo + y >= REGUA_ALTURA && topo + y + PECA_ALTURA <= embaixo)
  }

  /** Esta data no meio da tela; `null` = a régua não a tem mais. */
  vistaNaData(data: DataNaFaixa, z: number): Vista | null {
    const x = this.regua === null ? null : xDaData(this.regua, data)
    return x === null ? null : { x: this.tela().largura / 2 - x * z, y: this.vista.y, z }
  }

  /** O evento no meio da tela, perto o bastante para ler o ano; `null` = ele não está na faixa. */
  vistaDoEvento(eventoId: string, z: number): Vista | null {
    for (const pista of this.pistas) {
      const peca = pista.pecas.find((uma) => uma.eventoId === eventoId)
      if (peca !== undefined) return this.vistaEm(peca.x, pista, z)
    }
    return null
  }

  /** Este lugar no meio do que a gaveta não tapa, contando a largura da peça; a trilha só sobe ou desce se não está à vista. */
  private vistaEm(meio: number, pista: Pista, z: number): Vista {
    return { x: (this.tela().largura - this.tapado.direita - PECA_LARGURA) / 2 - meio * z, y: this.pistaAVista(pista) ? this.vista.y : REGUA_ALTURA - pista.y0, z }
  }

  private pistaAVista({ y0, altura }: Pista): boolean {
    return y0 + altura + this.vista.y <= this.tela().altura - PE && y0 + this.vista.y >= REGUA_ALTURA
  }

  /**
   * Outro nível de zoom, em volta do evento aberto. Sem ele, vai ao evento mais
   * perto de onde se olha que tenha a data até esse detalhe (em Meses, o que tem
   * mês), com os vizinhos que couberem: o meio da tela pode ser um vazio, e
   * chegar perto dele mostraria só espaço. Quem vê a linha inteira não olha para
   * ponto nenhum: aí vale o Hoje, se há.
   */
  vistaNoNivel(nivel: DetalheDaData, zDoNivel: number, abertoId: string | null): Vista {
    const { largura } = this.tela()
    const z = Math.max(zDoNivel, this.vistaInteira().z * MAIS_PERTO_QUE_INTEIRA)
    const livre = largura - this.tapado.direita
    const aberta = abertoId === null ? null : this.pecaDoEvento(abertoId)
    const posta = aberta === null ? undefined : this.postas.get(aberta)
    if (posta !== undefined) {
      const naTela = entre(posta.xNoZoom + this.vista.x, largura * 0.2, Math.max(largura * 0.2, livre - PECA_LARGURA - 24))
      return { x: naTela - posta.x * z, y: this.vista.y, z }
    }
    // Já está aqui e há o que ver: outro clique não escorrega a vista.
    if (Math.abs(this.vista.z - z) < 0.01 && this.temEventoAVista()) return this.vista
    const hoje = this.vendoTudo() && this.regua !== null && this.regua.hoje !== null ? xDaData(this.regua, this.regua.hoje) : null
    const deOnde = hoje ?? ((livre - PECA_LARGURA) / 2 - this.vista.x) / this.vista.z
    const aVista = this.pistas.filter((pista) => this.pistaAVista(pista))
    const detalhes: readonly DetalheDaData[] = nivel === 'dias' ? ['dias', 'meses', 'anos'] : [nivel, 'anos']
    for (const detalhe of detalhes) {
      for (const pistas of [aVista, this.pistas]) {
        const alvo = maisPertoDe(pistas.flatMap((pista) => pista.pecas.map((peca) => ({ ...peca, pista }))), detalhe, deOnde)
        if (alvo === null) continue
        const vizinhos = (pistas === aVista ? aVista : [alvo.pista]).flatMap(({ pecas }) => pecas.map(({ x }) => x))
        return this.vistaEm(meioComVizinhos(vizinhos, alvo.x, Math.max(0, livre - PECA_LARGURA - AR_DO_GRUPO * 2) / z), alvo.pista, z)
      }
    }
    return { ...this.vista, z }
  }

  /** De perto o bastante para separar estes eventos; `null` = estão todos na mesma data. */
  vistaQueSepara(eventoIds: readonly string[]): Vista | null {
    const xs = this.pistas.flatMap(({ pecas }) => pecas.filter(({ eventoId }) => eventoIds.includes(eventoId)).map(({ x }) => x)).sort((a, b) => a - b)
    const [primeiro, ultimo] = [xs[0], xs.at(-1)]
    if (primeiro === undefined || ultimo === undefined || primeiro === ultimo) return null
    const livre = this.tela().largura - this.tapado.direita - PECA_LARGURA
    const z = entre((livre * 0.8) / (ultimo - primeiro), this.vista.z * 1.5, this.limites.perto)
    return { x: livre / 2 - ((primeiro + ultimo) / 2) * z, y: this.vista.y, z }
  }

  // ─── A gaveta, o foco e a guia ─────────────────────────────────────────────

  /** A gaveta abriu por cima da faixa e tapa este tanto dela (zeros = fechou). */
  tapar(tapado: { readonly direita: number; readonly baixo: number }): void {
    this.tapado = tapado
  }

  /** A faixa sem o que a gaveta tapa: é na beirada dela que o arrasto faz a vista andar, e não atrás da gaveta. */
  molduraLivre(): Caixa {
    const { left, top, right, bottom } = this.parede.getBoundingClientRect()
    return { left, top, right: right - this.tapado.direita, bottom: bottom - this.tapado.baixo }
  }

  /**
   * A mão que leva uma peça ainda está na faixa? A coluna dos nomes e um pouco
   * além dos lados contam como a beirada dela. A bandeja, os botões, a gaveta e
   * o que fica embaixo, não: soltar ali não muda a data.
   */
  naFaixa(ponto: Ponto): boolean {
    const { left } = (this.parede.parentElement ?? this.parede).getBoundingClientRect()
    const { top, right, bottom } = this.molduraLivre()
    const { direita, baixo } = this.tapado
    return dentroDe(ponto, { left: left - FOLGA_DA_MAO.lados, top: top - FOLGA_DA_MAO.alto, right: right + (direita > 0 ? 0 : FOLGA_DA_MAO.lados), bottom: bottom + (baixo > 0 ? 0 : FOLGA_DA_MAO.alto) })
  }

  /** A peça aparece inteira, fora da gaveta, andando o mínimo. */
  mostrar(chave: string): void {
    this.conferirTamanho()
    const posta = this.postas.get(chave)
    if (posta === undefined) return
    const { largura, altura } = this.tela()
    const andar = (onde: number, tamanho: number, de: number, ate: number) => (ate - de < tamanho ? 0 : entre(onde, de, ate - tamanho) - onde)
    const dx = andar(posta.xNoZoom + this.vista.x, PECA_LARGURA, 14, largura - this.tapado.direita - 14)
    const dy = andar(posta.topo + this.vista.y, PECA_ALTURA, REGUA_ALTURA + RESPIRO, altura - this.tapado.baixo - PE)
    if (dx !== 0 || dy !== 0) this.levar(new Map(), { ...this.vista, x: this.vista.x + dx, y: this.vista.y + dy }, false)
  }

  /** O Tab entra na faixa por uma peça só: a última em foco, ou a primeira à vista. */
  focar(chave: string): void {
    this.daVez = chave
    this.trilhaDaVez = this.postas.get(chave)?.trilha ?? null
    this.mostrar(chave)
    this.cuidarDoTab()
  }

  private cuidarDoTab(): void {
    const vale = (chave: string | null) => chave !== null && this.postas.has(chave) && this.elementos.get(chave)?.hidden === false
    if (!vale(this.daVez)) this.daVez = [...this.postas.keys()].find(vale) ?? null
    for (const [chave, elemento] of this.elementos) {
      const noTab = chave === this.daVez ? 0 : -1
      if (elemento.tabIndex !== noTab) elemento.tabIndex = noTab
    }
  }

  /** As setas: para os lados, a peça anterior e a seguinte da mesma trilha; para cima e para baixo, a mais perto. */
  vizinho(chave: string, dx: number, dy: number): string | null {
    const daqui = this.postas.get(chave)
    if (daqui === undefined) return null
    const outras = [...this.postas].filter(([outra]) => outra !== chave)
    if (dy === 0) {
      const daTrilha = [...this.postas].filter(([, { trilha }]) => trilha === daqui.trilha).sort(([, a], [, b]) => a.xNoZoom - b.xNoZoom)
      return daTrilha[daTrilha.findIndex(([outra]) => outra === chave) + dx]?.[0] ?? null
    }
    const custo = (outra: PecaPosta) => Math.abs(outra.topo - daqui.topo) * 2 + Math.abs(outra.xNoZoom - daqui.xNoZoom)
    return outras.filter(([, outra]) => (outra.topo - daqui.topo) * dy > 0).sort(([, a], [, b]) => custo(a) - custo(b))[0]?.[0] ?? null
  }

  /** A linha que mostra em que data o que está na mão vai cair; `null` = nenhuma. */
  guiar(lugar: LugarNaFaixa | null): void {
    const x = this.regua === null || lugar === null ? null : this.lugarDe(this.regua, lugar)
    this.partes.guia.hidden = x === null
    if (x !== null) this.partes.guia.style.transform = `translateX(${x * this.vista.z + this.vista.x}px)`
  }

  /** Px da tela para px de mundo, na horizontal. */
  xEm(clientX: number, moldura: { readonly left: number; readonly top: number }): number {
    const { x }: Ponto = this.naParede(clientX, moldura.top, moldura)
    return x
  }
}
