/**
 * O QUE CADA GESTO DO MOUSE FAZ NO CONSTRUTOR. O rascunho mora aqui e se desenha no mesmo quadro (`desenhoPorCima.ts`); o gesto só vai para a
 * store quando a mão solta. Medida em casas da grade, como as regras.
 */
import { comprimento, entre, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { encaixe } from '../../regras/construtor/casas'
import { PREDIOS } from '../../regras/construtor/catalogo'
import { ehTerra } from '../../regras/construtor/costa'
import type { TabelaComPontos } from '../../regras/construtor/gestos'
import type { PecaNoMuro } from '../../regras/construtor/muroNaMao'
import { alcasDe, casaPeloLado, ehMarComTerra, oQueImpede, queOCliquePega, temPontos, type Alca, type EscolhaNoMapa, type LadoDaCasa } from '../../regras/construtor/naTela'
import type { QuarteiraoVisto } from '../../regras/construtor/olhar'
import { ehDoLugar, ehMoinhoDoLugar } from '../../regras/construtor/pegarDoLugar'
import type { Casa, Escolhido } from '../../regras/construtor/tipos'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { puxarACosta } from '../../stores/construtor/costaNaMao'
import { fazerNoConstrutor, selecaoQueExiste } from '../../stores/construtor/fazerNoConstrutor'
import { moverNpc, npcDoMapa, npcEm, porNpcAqui, rodaDoNpc } from '../../stores/construtor/genteDaTela'
import { avisar, concluirTraco, girarOEscolhido, levarOEscolhido, moverOEscolhido, mudarTamanho, olharDeAgora, pecaDaAgua, porOQueEstaNaMao, tamanhosDa } from '../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor, type FormaDoTraco } from '../../stores/construtor/maoDoConstrutor'
import { levarAPeca, pecasDoMuro, porAqui, tirarAPeca, tirarAqui } from '../../stores/construtor/muroNaTela'

export interface PontoDoMouse {
  readonly x: number
  readonly y: number
  readonly shift: boolean
  readonly alt: boolean
}
/** O que a mão precisa saber da tela: quantas casas tem um pixel, e o pedaço de mapa à vista entre os painéis. */
export interface TelaDoMapa {
  readonly px: () => number
  readonly livre: () => Caixa
}
/** A casa ou a peça no ar. `motivo`: por que ela não assenta aqui. */
export type Fantasma =
  | { readonly tipo: 'casa'; readonly casa: Pick<Casa, 'x' | 'y' | 'giro' | 'w' | 'd'> & { readonly telhado?: Casa['telhado'] }; readonly solta: boolean; readonly motivo: string | null }
  | { readonly tipo: 'peca'; readonly peca: string; readonly x: number; readonly y: number; readonly giro: number }

interface Comeco {
  readonly de: PontoDoMouse
  andou: boolean
}
export type Acao =
  /** `espera`: o traço de cliques, que continua depois de soltar. */
  | (Comeco & { readonly tipo: 'traco'; readonly forma: FormaDoTraco; pontos: Ponto[]; solto: Ponto | null; readonly espera: boolean })
  | (Comeco & { readonly tipo: 'caixa' })
  /** O NPC solto na mão; `em` = o meio dele agora. */
  | (Comeco & { readonly tipo: 'npc'; readonly id: string; readonly saiuDe: Ponto; em: Ponto })
  | (Comeco & { readonly tipo: 'mover'; readonly alvo: Escolhido | null; ja: boolean })
  | (Comeco & { readonly tipo: 'lado'; readonly id: number; readonly lado: LadoDaCasa })
  /** A torre, o portão ou o canhão correndo pelo muro; `em` = onde o mouse está. */
  | (Comeco & { readonly tipo: 'noMuro'; readonly id: number; readonly peca: PecaNoMuro; em: Ponto })
  | (Comeco & { readonly tipo: 'tam'; readonly id: number; tam: number | null })
  | (Comeco & { readonly tipo: 'ponto'; readonly tabela: TabelaComPontos; readonly id: number; readonly k: number; readonly novo: boolean; readonly comecou: Ponto; para: Ponto })
  | (Comeco & { readonly tipo: 'girar'; readonly meio: Ponto; readonly rumo: number; readonly emGrupo: boolean; giro: number })

/** Andar menos que isto na tela é clique, em pixels. */
const TREMIDA = 5
/** Alcance de uma alça, em pixels, e quanto as de cima ganham das outras. */
const [DEDO, PREFERE] = [12, 3]
/** A torre da quina fica em cima do ponto de puxar: o ponto ganha. */
const DEPOIS_DO_PONTO = 5
/** Quantos pixels o clique erra. */
const FOLGA = 5
const VOLTA_INTEIRA = Math.PI * 2
/** Girar encaixa de 15 em 15 graus; com Alt, livre. O traço com Shift encaixa de 45 em 45. */
export const PASSO_DO_GIRO = Math.PI / 12
const PASSO_DO_RETO = Math.PI / 4
/** A casa que ele arrasta gruda na rua a esta distância. */
const ENCAIXA = 7
/** Entre um ponto e outro do traço à mão, em pixels. */
const ENTRE_PONTOS = 2.5
/** A linha à mão, a reta e as formas são de arrastar; um clique parado com elas só escolhe. */
const DE_ARRASTAR: ReadonlySet<FormaDoTraco> = new Set<FormaDoTraco>(['mao', 'reta', 'laco', 'retangulo', 'circulo', 'grade'])
const A_MAO: ReadonlySet<FormaDoTraco> = new Set<FormaDoTraco>(['mao', 'pincel', 'laco'])
const TABELAS_SOLTAS: ReadonlySet<Escolhido['tabela']> = new Set<Escolhido['tabela']>(['casas', 'plantas'])

/** O ponto no rumo mais perto de reto, a partir de `a`. */
function reto([ax, ay]: Ponto, { x, y }: PontoDoMouse): Ponto {
  const rumo = Math.round(Math.atan2(y - ay, x - ax) / PASSO_DO_RETO) * PASSO_DO_RETO
  const l = (x - ax) * Math.cos(rumo) + (y - ay) * Math.sin(rumo)
  return [ax + Math.cos(rumo) * l, ay + Math.sin(rumo) * l]
}
const mao = (): ReturnType<typeof useMaoDoConstrutor.getState> => useMaoDoConstrutor.getState()
const escolhaDeAgora = (): EscolhaNoMapa => ({ itens: selecaoQueExiste(), quarteirao: useConstrutorStore.getState().selecao.quarteirao })
const mesmo = (a: Escolhido, b: Escolhido): boolean => a.tabela === b.tabela && a.id === b.id

/** A forma da gaveta aberta, ou `null` quando o clique é de escolher. */
export function formaDaMao(): FormaDoTraco | null {
  const { gaveta, pedido, ruas, zonas, verde, chao, apagar, gente, agua } = mao()
  if (pedido !== null || gaveta === 'selecionar' || gaveta === 'predios' || gaveta === 'vistas') return null
  if (gaveta === 'gente') return gente.faz === 'poe' || gente.faz === 'tira' ? gente.forma : null
  if (gaveta === 'agua') return agua.forma[pecaDaAgua()]
  return { ruas, zonas, verde, chao, apagar }[gaveta].forma
}

/** Os NPCs soltos se pegam com Selecionar, com Vistas e na gaveta Gente, menos com o pincel. */
const pegaNpc = (): boolean => {
  const { gaveta, pedido } = mao()
  return pedido === null && (gaveta === 'selecionar' || gaveta === 'vistas' || (gaveta === 'gente' && formaDaMao() === null))
}
const poeNpc = (): boolean => mao().gaveta === 'gente' && mao().gente.faz === 'npc' && mao().pedido === null
/** Na gaveta Gente um clique só chega à casa: é ela que tem moradores. */
const soCasas = (): boolean => mao().gaveta === 'gente'

export class MaoNoMapa {
  acao: Acao | null = null
  /** O NPC debaixo do mouse. */
  npc: string | null = null
  onde: PontoDoMouse | null = null
  /** O que um clique aqui pegaria. */
  perto: EscolhaNoMapa | null = null
  alca: Alca | null = null
  fantasma: Fantasma | null = null
  quarteirao: QuarteiraoVisto | null = null

  constructor(private readonly tela: TelaDoMapa) {}

  private readonly emPixels = (p: { readonly x: number; readonly y: number }, q: { readonly x: number; readonly y: number }): number => comprimento(p.x - q.x, p.y - q.y) / this.tela.px()
  private readonly folga = (): number => FOLGA * this.tela.px()

  cursor(): string {
    if (this.acao !== null) return this.acao.tipo === 'traco' ? 'crosshair' : 'grabbing'
    if (this.alca !== null) return 'grab'
    if (mao().pedido !== null || formaDaMao() !== null) return 'crosshair'
    if (mao().gaveta === 'predios') return 'none'
    if (this.npc !== null) return 'grab'
    if (poeNpc()) return 'crosshair'
    return this.perto === null ? 'default' : 'pointer'
  }

  alcas(): readonly Alca[] {
    const olhar = olharDeAgora()
    if (olhar === null || mao().zonas.zona !== 0 || soCasas()) return []
    const itens = selecaoQueExiste()
    const muro = itens.length === 1 && itens[0].tabela === 'muros' ? olhar.pega('muros', itens[0].id) : null
    const noMuro = muro === null || muro.trancada === true ? [] : pecasDoMuro(muro).map((peca): Alca => ({ tipo: 'noMuro', x: peca.x, y: peca.y, peca }))
    return [...noMuro, ...alcasDe(olhar, itens, this.tela.px(), this.tela.livre())]
  }
  private alcaEm(p: PontoDoMouse): Alca | null {
    let melhor: { readonly alca: Alca; readonly d: number } | null = null
    for (const alca of this.alcas()) {
      // Com a rua na mão, a ponta serve para continuar outra rua dali; puxar a ponta é com Selecionar.
      if (alca.tipo === 'ponto' && alca.ponta && mao().gaveta === 'ruas') continue
      const d = this.emPixels(alca, p) + (alca.tipo === 'noMuro' ? DEPOIS_DO_PONTO : alca.tipo === 'novo' ? PREFERE : alca.tipo === 'girar' || alca.tipo === 'mover' ? -PREFERE : 0)
      if (d < DEDO && (melhor === null || d < melhor.d)) melhor = { alca, d }
    }
    return melhor?.alca ?? null
  }

  desce(p: PontoDoMouse): void {
    this.onde = p
    if (mao().pedido !== null) return this.atender(p)
    const { acao } = this
    const alca = acao?.tipo === 'traco' && acao.espera ? null : this.alcaEm(p)
    if (alca !== null) return this.pegarAlca(alca, p)
    const forma = formaDaMao()
    if (forma !== null) return this.comecarTraco(forma, p)
    if (mao().gaveta === 'predios') return this.porNaMao(p)
    const npc = pegaNpc() && !p.shift ? npcEm(p.x, p.y, this.folga()) : null
    if (npc !== null) {
      const { x, y } = rodaDoNpc(npc)
      this.acao = { tipo: 'npc', de: p, id: npc.id, saiuDe: [x, y], em: [x, y], andou: false }
      return undefined
    }
    if (poeNpc()) {
      useMaoDoConstrutor.setState({ clicou: [p.x, p.y] })
      return porNpcAqui([p.x, p.y])
    }
    const olhar = olharDeAgora()
    const alvo = olhar?.alvoEm(p.x, p.y, this.folga()) ?? null
    const ja = alvo !== null && selecaoQueExiste().some((s) => mesmo(s, alvo))
    // Rua, praça e água só andam depois de escolhidas: ninguém arrasta uma rua sem querer. O bairro anda pela alça dele.
    // A árvore que nasceu sozinha também: na mata cerrada, arrastar é escolher várias. O moinho é um só, e anda na hora. O mar com terra não anda.
    const leva = alvo !== null && olhar !== null && !p.shift && !ehMarComTerra(olhar, alvo) && (ja || (TABELAS_SOLTAS.has(alvo.tabela) && (!ehDoLugar(alvo.id) || ehMoinhoDoLugar(alvo.id)))) && alvo.tabela !== 'zonas' && !soCasas()
    this.acao = leva ? { tipo: 'mover', de: p, alvo, ja, andou: false } : { tipo: 'caixa', de: p, andou: false }
    return undefined
  }

  private pegarAlca(alca: Alca, p: PontoDoMouse): void {
    const [item] = selecaoQueExiste()
    const comum = { de: p, andou: false }
    if (alca.tipo === 'girar') this.acao = { ...comum, tipo: 'girar', meio: alca.meio, rumo: Math.atan2(p.y - alca.meio[1], p.x - alca.meio[0]), giro: 0, emGrupo: !alca.presa }
    else if (alca.tipo === 'mover') this.acao = { ...comum, tipo: 'mover', alvo: item, ja: true }
    else if (alca.tipo === 'lado') this.acao = { ...comum, tipo: 'lado', id: item.id, lado: alca.lado }
    else if (alca.tipo === 'tam') this.acao = { ...comum, tipo: 'tam', id: item.id, tam: null }
    else if (alca.tipo === 'noMuro') this.acao = { ...comum, tipo: 'noMuro', id: item.id, peca: alca.peca, em: [alca.x, alca.y] }
    else if ((alca.tipo === 'ponto' || alca.tipo === 'novo') && temPontos(item.tabela)) this.acao = { ...comum, tipo: 'ponto', tabela: item.tabela, id: item.id, k: alca.k, novo: alca.tipo === 'novo', comecou: [alca.x, alca.y], para: [alca.x, alca.y] }
  }

  /** `pontos`: todos os que o mouse passou desde o último quadro. */
  move(pontos: readonly PontoDoMouse[]): void {
    const p = pontos[pontos.length - 1]
    this.onde = p
    const { acao } = this
    if (acao === null) return this.passarPor(p)
    if (!acao.andou && this.emPixels(acao.de, p) > TREMIDA) acao.andou = true
    if (acao.tipo === 'traco') return this.esticar(acao, pontos)
    if (acao.tipo === 'ponto') acao.para = p.shift ? reto(acao.comecou, p) : [p.x, p.y]
    else if (acao.tipo === 'girar') {
      const livre = Math.atan2(p.y - acao.meio[1], p.x - acao.meio[0]) - acao.rumo
      acao.giro = p.alt ? livre : Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO
    } else if (!acao.andou) return undefined
    else if (acao.tipo === 'noMuro') acao.em = [p.x, p.y]
    else if (acao.tipo === 'npc') acao.em = [acao.saiuDe[0] + p.x - acao.de.x, acao.saiuDe[1] + p.y - acao.de.y]
    else if (acao.tipo === 'lado') {
      const casa = olharDeAgora()?.pega('casas', acao.id) ?? null
      this.fantasma = casa === null ? null : this.noAr({ ...casa, ...casaPeloLado(casa, acao.lado, [p.x, p.y]) }, true)
    } else if (acao.tipo === 'tam') {
      const planta = olharDeAgora()?.pega('plantas', acao.id) ?? null
      if (planta !== null) acao.tam = Math.round(entre(comprimento(p.x - planta.x, p.y - planta.y) / (planta.r / planta.tam), ...tamanhosDa(planta)) * 20) / 20
    } else if (acao.tipo === 'mover') {
      if (!acao.ja && acao.alvo !== null) useConstrutorStore.getState().escolher([acao.alvo])
      acao.ja = true
      this.fantasma = this.casaArrastada(p, acao.de)
    }
    return undefined
  }

  private passarPor(p: PontoDoMouse): void {
    this.fantasma = null
    this.perto = null
    this.npc = null
    this.alca = mao().pedido === null ? this.alcaEm(p) : null
    if (this.alca !== null) return
    this.npc = pegaNpc() ? (npcEm(p.x, p.y, this.folga())?.id ?? null) : null
    if (this.npc !== null || poeNpc()) return
    const forma = formaDaMao()
    const olhar = olharDeAgora()
    this.quarteirao = forma === 'quarteirao' ? (olhar?.quarteirao(p.x, p.y) ?? null) : null
    if (mao().gaveta === 'predios' && mao().pedido === null) this.fantasma = this.predioNaMao(p)
    else if (forma === null && olhar !== null) {
      const pega = mao().pedido === null && !soCasas() ? queOCliquePega(olhar, escolhaDeAgora(), [p.x, p.y], this.folga()) : { itens: [olhar.alvoEm(p.x, p.y, this.folga())].filter((v) => v !== null && (v.tabela === 'casas' || !soCasas())).filter((v) => v !== null), quarteirao: null }
      this.perto = pega.itens.length === 0 && pega.quarteirao === null ? null : pega
    }
  }

  sobe(p: PontoDoMouse): void {
    const { acao, fantasma } = this
    if (acao === null || (acao.tipo === 'traco' && acao.espera)) return undefined
    this.largar()
    if (acao.tipo === 'traco') return !acao.andou && DE_ARRASTAR.has(acao.forma) ? this.escolher(p) : this.concluir(acao.forma, acao.pontos)
    if (acao.tipo === 'ponto') return this.soltarPonto(acao)
    if (acao.tipo === 'girar') return acao.giro === 0 ? undefined : girarOEscolhido(acao.giro, acao.emGrupo ? acao.meio : undefined)
    if (acao.tipo === 'noMuro') {
      const muro = acao.andou ? (olharDeAgora()?.pega('muros', acao.id) ?? null) : null
      useMaoDoConstrutor.setState({ clicou: [p.x, p.y] })
      return muro === null ? undefined : levarAPeca(muro, acao.peca, [p.x, p.y])
    }
    if (acao.tipo === 'npc') return acao.andou ? moverNpc(acao.id, acao.em) : useConstrutorStore.getState().escolherNpc(acao.id)
    if (!acao.andou) return this.escolher(p)
    if (acao.tipo === 'lado') {
      if (fantasma?.tipo !== 'casa') return undefined
      const { w, d, x, y } = fantasma.casa
      return fazerNoConstrutor({ tipo: 'mudarCasa', id: acao.id, partes: { w, d, x, y } })
    }
    if (acao.tipo === 'tam') {
      const planta = olharDeAgora()?.pega('plantas', acao.id) ?? null
      return acao.tam === null || planta === null ? undefined : mudarTamanho(planta, acao.tam)
    }
    if (acao.tipo === 'caixa') return this.escolherNaCaixa(acao.de, p)
    if (fantasma?.tipo === 'casa' && selecaoQueExiste().length === 1) {
      const { casa: { x, y, giro }, motivo } = fantasma
      if (motivo === TRANCADA) return avisar('Esta casa está trancada. Destranque na ficha para mexer.')
      // O encaixe desta tela tem alcance menor que o da store: a casa vai para onde ela foi vista.
      return fazerNoConstrutor({ tipo: 'moverCasa', id: selecaoQueExiste()[0].id, em: [x, y], giro, solta: true })
    }
    return moverOEscolhido(p.x - acao.de.x, p.y - acao.de.y)
  }

  private escolherNaCaixa(de: PontoDoMouse, p: PontoDoMouse): void {
    const olhar = olharDeAgora()
    if (olhar === null) return
    const pegos = olhar.tudoNaCaixa([Math.min(de.x, p.x), Math.min(de.y, p.y), Math.max(de.x, p.x), Math.max(de.y, p.y)])
    const ja = p.shift ? selecaoQueExiste() : []
    useConstrutorStore.getState().escolher([...ja, ...pegos.filter((s) => !ja.some((v) => mesmo(s, v)))])
  }

  private escolher(p: PontoDoMouse): void {
    useMaoDoConstrutor.setState({ clicou: [p.x, p.y] })
    const olhar = olharDeAgora()
    if (olhar === null) return
    const { escolher, alternar, escolherQuarteirao } = useConstrutorStore.getState()
    if (soCasas()) {
      const alvo = olhar.alvoEm(p.x, p.y, this.folga())
      return escolher(alvo?.tabela === 'casas' ? [alvo] : [])
    }
    if (p.shift) {
      const alvo = olhar.alvoEm(p.x, p.y, this.folga())
      if (alvo !== null) alternar(alvo)
      return
    }
    const { itens, quarteirao } = queOCliquePega(olhar, escolhaDeAgora(), [p.x, p.y], this.folga())
    if (quarteirao === null) escolher(itens)
    else escolherQuarteirao(quarteirao)
  }

  // -------------------------------------------------------------- o traço

  private comecarTraco(forma: FormaDoTraco, p: PontoDoMouse): void {
    const { acao } = this
    const espera = forma === 'curva' || forma === 'poligono'
    if (espera && acao?.tipo === 'traco') acao.pontos.push(p.shift ? reto(acao.pontos[acao.pontos.length - 1], p) : [p.x, p.y])
    else this.acao = { tipo: 'traco', forma, pontos: [[p.x, p.y]], solto: null, de: p, espera, andou: false }
  }
  private esticar(acao: Extract<Acao, { tipo: 'traco' }>, pontos: readonly PontoDoMouse[]): void {
    const p = pontos[pontos.length - 1]
    const certo = (de: Ponto): Ponto => (p.shift ? reto(de, p) : [p.x, p.y])
    if (acao.espera) acao.solto = certo(acao.pontos[acao.pontos.length - 1])
    else if (acao.forma === 'mao' && p.shift) acao.pontos = [acao.pontos[0], certo(acao.pontos[0])]
    else if (A_MAO.has(acao.forma)) {
      for (const v of pontos) {
        const [ux, uy] = acao.pontos[acao.pontos.length - 1]
        if (comprimento(v.x - ux, v.y - uy) > ENTRE_PONTOS * this.tela.px()) acao.pontos.push([v.x, v.y])
      }
    } else if (acao.forma !== 'quarteirao') acao.pontos = [acao.pontos[0], acao.forma === 'circulo' ? [p.x, p.y] : certo(acao.pontos[0])]
  }
  duplo(p: PontoDoMouse): void {
    const { acao } = this
    if (acao?.tipo === 'traco' && acao.espera) {
      // O segundo clique do par já pôs um ponto igual ao primeiro.
      const { pontos } = acao
      const [a, b] = pontos.slice(-2)
      if (pontos.length > 2 && comprimento(b[0] - a[0], b[1] - a[1]) < TREMIDA * this.tela.px()) pontos.pop()
      this.terminar()
      return
    }
    if (this.tirarOPonto(p) || formaDaMao() !== null || mao().gaveta === 'predios' || mao().pedido !== null) return
    // Dois cliques rápidos chegam à casa, sem passar pelo quarteirão.
    const alvo = olharDeAgora()?.alvoEm(p.x, p.y, this.folga())
    if (alvo?.tabela === 'casas') useConstrutorStore.getState().escolher([alvo])
  }
  terminar(): boolean {
    const { acao } = this
    if (acao?.tipo !== 'traco' || !acao.espera) return false
    this.largar()
    this.concluir(acao.forma, acao.pontos)
    return true
  }
  /** Backspace no meio de um traço de cliques. Devolve se havia traço. */
  voltarUmPonto(): boolean {
    const { acao } = this
    if (acao?.tipo !== 'traco' || !acao.espera) return false
    if (acao.pontos.length > 1) acao.pontos.pop()
    else this.largar()
    return true
  }
  private concluir(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
    useMaoDoConstrutor.setState({ clicou: pontos[pontos.length - 1] })
    concluirTraco(forma, pontos)
  }

  // -------------------------------------------------------------- a casa na mão

  private noAr(casa: Extract<Fantasma, { tipo: 'casa' }>['casa'] & { readonly id?: number }, solta: boolean): Fantasma {
    const olhar = olharDeAgora()
    return { tipo: 'casa', casa, solta, motivo: olhar === null ? null : oQueImpede(olhar, casa) }
  }
  private predioNaMao(p: PontoDoMouse): Fantasma {
    const o = mao().predios
    if (o.grupo === 'solta') return { tipo: 'peca', peca: o.peca, x: p.x, y: p.y, giro: o.giro }
    const { w, d } = PREDIOS.find((v) => v.id === o.peca) ?? PREDIOS[0]
    const olhar = olharDeAgora()
    const solta = p.alt || o.girado
    const lugar = solta || olhar === null ? { x: p.x, y: p.y, giro: o.giro } : encaixe(olhar, p.x, p.y, w, d, o.giro)
    return this.noAr({ x: lugar.x, y: lugar.y, giro: lugar.giro, w, d }, solta)
  }
  /** Perto de uma rua, a casa que ele arrasta encosta nela e vira de frente; `null` quando anda um grupo. */
  private casaArrastada(p: PontoDoMouse, de: PontoDoMouse): Fantasma | null {
    const itens = selecaoQueExiste()
    const olhar = olharDeAgora()
    const casa = itens.length === 1 && itens[0].tabela === 'casas' ? (olhar?.pega('casas', itens[0].id) ?? null) : null
    if (casa === null || olhar === null) return null
    if (casa.trancada) return { tipo: 'casa', casa, solta: true, motivo: TRANCADA }
    const [x, y] = [casa.x + p.x - de.x, casa.y + p.y - de.y]
    const lugar = p.alt ? { x, y, giro: casa.giro } : encaixe(olhar, x, y, casa.w, casa.d, casa.giro, ENCAIXA)
    return this.noAr({ ...casa, x: lugar.x, y: lugar.y, giro: lugar.giro }, true)
  }
  private porNaMao(p: PontoDoMouse): void {
    const fantasma = this.predioNaMao(p)
    useMaoDoConstrutor.setState({ clicou: [p.x, p.y] })
    porOQueEstaNaMao([p.x, p.y], fantasma.tipo === 'casa' ? fantasma.casa.giro : fantasma.giro, fantasma.tipo === 'casa' && fantasma.solta)
  }
  /** R: gira o que está na mão ou o que está escolhido. */
  girar(quanto: number): void {
    const { gaveta, pedido, predios, mexer } = mao()
    if (gaveta !== 'predios' || this.onde === null || pedido !== null) return girarOEscolhido(quanto)
    const de = this.fantasma === null ? predios.giro : this.fantasma.tipo === 'casa' ? this.fantasma.casa.giro : this.fantasma.giro
    mexer('predios', { giro: (de + quanto) % VOLTA_INTEIRA, girado: true })
    this.fantasma = this.predioNaMao(this.onde)
    return undefined
  }

  // -------------------------------------------------------------- pontos e pedidos

  private soltarPonto({ tabela, id, k, novo, para, andou }: Extract<Acao, { tipo: 'ponto' }>): void {
    useMaoDoConstrutor.setState({ clicou: para })
    // Um clique parado não muda nada que se veja: gastar um Ctrl+Z com ele confunde.
    if (!andou) return
    const agua = tabela === 'aguas' ? (olharDeAgora()?.pega('aguas', id) ?? null) : null
    if (agua !== null && ehTerra(agua)) puxarACosta(agua, novo ? [...agua.p.slice(0, k), para, ...agua.p.slice(k)] : agua.p.map((v, i) => (i === k ? para : v)), k, para)
    else if (novo) fazerNoConstrutor({ tipo: 'porPonto', tabela, id, k, em: para })
    else fazerNoConstrutor({ tipo: 'puxarPonto', tabela, id, k, em: para })
  }
  /** Dois cliques num ponto, ou o botão direito nele, tiram ele. Devolve se havia ponto ali. */
  private tirarOPonto(p: PontoDoMouse): boolean {
    const alca = mao().pedido === null && this.acao === null ? this.alcaEm(p) : null
    const [item] = selecaoQueExiste()
    if (alca?.tipo === 'noMuro') {
      const muro = olharDeAgora()?.pega('muros', item.id) ?? null
      if (muro !== null) tirarAPeca(muro, alca.peca)
      return true
    }
    if (alca?.tipo !== 'ponto' || !temPontos(item.tabela)) return false
    const agua = item.tabela === 'aguas' ? (olharDeAgora()?.pega('aguas', item.id) ?? null) : null
    if (agua !== null && ehTerra(agua)) {
      puxarACosta(agua, agua.p.filter((_, i) => i !== alca.k), alca.k, agua.p[alca.k])
      return true
    }
    fazerNoConstrutor({ tipo: 'tirarPonto', tabela: item.tabela, id: item.id, k: alca.k })
    return true
  }
  /** O botão direito: tira o ponto de baixo, ou larga o que está na mão, como Esc. */
  direito(p: PontoDoMouse): void {
    if (!this.tirarOPonto(p)) this.esc()
  }
  private atender(p: PontoDoMouse): void {
    const { pedido, pedir } = mao()
    const em: Ponto = [p.x, p.y]
    useMaoDoConstrutor.setState({ clicou: em })
    if (pedido === null) return undefined
    if (pedido.tipo === 'colar') {
      if (!p.shift) pedir(null)
      return fazerNoConstrutor({ tipo: 'colar', em })
    }
    if (pedido.tipo === 'mover') {
      pedir(null)
      return levarOEscolhido(em)
    }
    if (pedido.tipo === 'noMuro') {
      const muro = olharDeAgora()?.pega('muros', pedido.id) ?? null
      if (muro === null) return pedir(null)
      return pedido.faz === 'por' ? porAqui(muro, pedido.oQue, em) : tirarAqui(muro, pedido.oQue, em)
    }
    if (pedido.tipo === 'moverNpc') {
      pedir(null)
      return moverNpc(pedido.ficha, em)
    }
    if (pedido.tipo === 'levarMorador' || pedido.tipo === 'casaDoNpc') {
      const casa = olharDeAgora()?.alvoEm(p.x, p.y, this.folga())
      if (casa?.tabela !== 'casas') return avisar('Clique em cima da outra casa.')
      pedir(null)
      if (pedido.tipo === 'levarMorador') return fazerNoConstrutor({ tipo: 'levarMorador', casa: pedido.casa, chave: pedido.chave, para: casa.id })
      const npc = npcDoMapa(pedido.ficha)
      return npc === null ? undefined : fazerNoConstrutor({ tipo: 'npcNaCasa', casa: casa.id, npc: { nome: npc.name, ficha: npc.id } })
    }
    if (pedido.tipo === 'trecho' && pedido.de === null) return pedir({ ...pedido, de: em })
    if (pedido.tipo === 'juntar') {
      const alvo = olharDeAgora()?.alvoEm(p.x, p.y, this.folga() * 2)
      if (alvo?.tabela !== 'ruas' || alvo.id === pedido.id) return avisar('Clique em cima da outra rua.')
      pedir(null)
      return fazerNoConstrutor({ tipo: 'juntarRuas', id: pedido.id, com: alvo.id })
    }
    pedir(null)
    if (pedido.tipo !== 'trecho' && pedido.tipo !== 'dividir') return undefined
    return fazerNoConstrutor(pedido.tipo === 'trecho' ? { tipo: 'apagarTrecho', id: pedido.id, de: pedido.de ?? em, ate: em } : { tipo: 'dividirRua', id: pedido.id, em })
  }

  // -------------------------------------------------------------- largar

  largar(): void {
    Object.assign(this, { acao: null, fantasma: null, quarteirao: null, perto: null, alca: null, npc: null })
  }
  saiu(): void {
    if (this.acao !== null) return
    this.onde = null
    this.largar()
  }
  /** Esc larga uma coisa de cada vez: o traço, o pedido, o pincel do bairro, o quarteirão, a escolha e a gaveta. Devolve `false` se não havia nada. */
  esc(): boolean {
    const { pedido, pedir, largarABeira, gaveta, abrir } = mao()
    const { selecao, npc, escolher } = useConstrutorStore.getState()
    if (this.acao !== null) this.largar()
    else if (pedido !== null) pedir(null)
    else if (largarABeira()) return true
    else if (selecao.quarteirao !== null) {
      const dono = olharDeAgora()?.donoDoChao(...selecao.quarteirao)
      escolher(dono === null || dono === undefined ? [] : [{ tabela: 'zonas', id: dono.id }])
    } else if (selecao.itens.length > 0 || npc !== null) escolher([])
    else if (gaveta !== 'selecionar') abrir('selecionar')
    else return false
    return true
  }
}

const TRANCADA = 'a casa está trancada'
