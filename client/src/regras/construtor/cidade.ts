/**
 * A CIDADE DO CONSTRUTOR: o que se calcula em cima da mesa. Onde uma casa cabe, os lotes que cada rua faz, o que nasce em cada um
 * e quem cede lugar quando o chão muda. Nada daqui se grava: tudo sai das tabelas, e volta igual depois de um desfazer.
 */
import { caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, medirLinha, retangulosSeTocam, sorte, varrerLinha, type Caixa, type Malha, type MedidaDaLinha, type Ponto } from '../cidade/contas'
import { CAIS, FALESIA, aguaEm, beiraEm, tracoDaForma, type CampoDoMar } from '../cidade/mar/campo'
import { caminhoAteARua, type CasaNoIndice } from './caminho'
import { CamposGuardados, campoSeco, remendarCampo } from './campo'
import { ZONAS } from './catalogo'
import { Indice, alargar, distanciaAoContorno, juntarCaixas, retanguloNoContorno } from './indice'
import { VAGO, caixasDaMudanca, caixasDaTroca, cantosDaCasa, contornoDoBairro, faixasCheias, folgaDaAgua, jeitoDoLote, ladoELugar, linhaDaRua, linhaDoMuro, naBeira, portaDaCasa, segmento, temForma, terrenoDaCasa, type JeitoDoLote, type LugarNaBeira, type ZonaComForma } from './lugares'
import { Recusa, type GestoFeito, type Mesa } from './mesa'
import { LADOS, type AguaDaCidade, type Area, type Casa, type Lado, type Lote, type Obra, type Planta, type Registros, type Rua, type Segmento, type Tabela, type Terreno, type Zona } from './tipos'
import { nomeDaCasa, vestirCasa } from './vestir'

/** Do eixo da rua para fora, até onde um lote pode ir: o que muda além disto não mexe nos lotes dela. */
const ALCANCE_DO_LOTE = 34
const FOLGA_DA_RUA = 0.12
const FOLGA_DO_MURO = 0.8
/** Quanto a casa que nasce sozinha fica longe de cada beira; à mão ele chega mais perto. */
const [NA_PRAIA, NA_PEDRA, NO_CAIS] = [-3.4, -1.2, -0.5]
/** Um quarteirão maior que isto (em casas da grade) é campo aberto. */
const MAIOR_QUARTEIRAO = 9000
/** Diferença, em parte do comprimento da rua, que ainda é o mesmo lugar nela. */
const MESMO_LUGAR = 0.002
/** O quintal mínimo: a casa e um passo atrás dela. */
const SO_A_CASA = 0.3
const LOTE_SEM_DONO: JeitoDoLote = { frentes: [[5, 6]], recuo: 0.6, vao: 0.5, fundo: 2 }
/** O que muda num bairro e faz os lotes dele nascerem diferentes. O resto da ficha não mexe no chão. */
const DO_LOTE: readonly (keyof Zona)[] = ['tipo', 'tamanho', 'aperto', 'quintal', 'torto', 'semente']
/** O que muda numa casa e mexe no chão em volta. */
const DO_LUGAR: readonly (keyof Casa)[] = ['x', 'y', 'giro', 'w', 'd', 'q', 'caminho']
/** Casa torta: quanto ela recua a mais e quanto gira, no máximo. */
const [RECUO_TORTO, GIRO_TORTO] = [1, 0.26]
/** Quanto o acaso muda a ordem em que as casas nascem, em casas da grade. */
const FORA_DE_FILA = 26
const CASAS_POR_VEZ = 200
/** Quanto se tira de cada lado da casa até ela caber de novo onde a cidade antiga a deixou. */
const APERTOS = [0.3, 0.6, 1, 1.5]
const ondeEsta = ({ id, x, y, giro, w, d }: Casa): string => [id, x, y, giro, w, d].join('|')
const semABeira = (casa: Casa, beira: number): Terreno => terrenoDaCasa({ ...casa, w: Math.max(0.2, casa.w - beira * 2), d: Math.max(0.2, casa.d - beira * 2), q: 0 })
/** Até onde a casa mexida anda para achar lugar, e de quanto em quanto. */
const [MAIOR_PASSO, PASSO, RUMOS] = [40, 0.8, 16]

/** O que impede um terreno de ficar num lugar. */
export type Motivo = 'beira' | 'rua' | 'casa' | 'lote' | 'agua' | 'muro' | 'obra' | 'praca' | 'plantacao' | 'caminho' | 'planta' | 'moinho'
/** O chão que um moinho do mapa toma, em casas. */
export interface RodaNoChao {
  readonly x: number
  readonly y: number
  readonly r: number
}

export interface PerguntaDoLugar {
  /** O número de quem pergunta. */
  readonly casa?: number
  /** As casas que nasceram sozinhas cedem. */
  readonly porCima?: boolean
  /** Também não pisa em lote já traçado. */
  readonly lotes?: boolean
  /** Nem em planta posta à mão. */
  readonly respeita?: boolean
  readonly naAreia?: boolean
}

export interface BairroNoChao {
  readonly zona: ZonaComForma
  readonly contorno: readonly Ponto[]
  readonly caixa: Caixa
}

export interface Quarteirao {
  /** A rua não fecha a volta. */
  readonly aberto: boolean
  readonly caixa: Caixa
  readonly tem: (x: number, y: number) => boolean
  /** As meias casas dele, na malha de `L` colunas do mapa inteiro. */
  readonly dentro: ReadonlySet<number>
  readonly L: number
}

type EnderecoDaCasa = Pick<Casa, 'rua' | 'lado' | 't'>
type LoteMedido = Omit<Lote, 'faixa' | 'chave' | 'zona' | 'vez' | 'h'>

export class Cidade {
  readonly mesa: Mesa
  readonly ruas = new Indice<Segmento>(14)
  readonly casas = new Indice<CasaNoIndice>(14)
  readonly muros = new Indice<Segmento>(14)
  readonly areas = new Indice<Area>(20)
  readonly obras = new Indice<Segmento>(14)
  readonly plantas = new Indice<Planta>(10)
  readonly caminhos = new Indice<{ readonly a: Ponto; readonly b: Ponto; readonly casa: number }>(12)
  private readonly lotesPerto = new Indice<Pick<Lote, 'P' | 'faixa'>, string>(14)
  /** `${rua}|${lado}` -> os lotes à espera de casa. */
  private readonly lotes = new Map<string, Lote[]>()
  readonly casasDaRua = new Map<number, Set<number>>()
  /** Os bairros com contorno, pelo número. */
  readonly bairros = new Map<number, BairroNoChao>()
  /** Os bairros grandes demais para um quadro só: o número -> o gesto em que as ruas que faltam se juntam. */
  readonly porAbrir = new Map<number, GestoFeito | null>()
  private readonly semRua = new Set<number>()
  /** Em que gesto cada faixa de lotes nasceu: a casa que cresce depois se desfaz junto com ele. */
  private readonly causa = new Map<string, GestoFeito | null>()
  private faixasSujas: Set<string> = new Set()
  /** Quantos ms cada gesto gasta traçando lotes. A tela põe um limite e termina nos quadros seguintes. */
  folego = Infinity
  private sujos: Caixa[] = []
  /** A casa que anda ou muda de tamanho perde o perdão: a chave é o lugar dela. */
  private readonly apertos = new Map<string, number>()
  private formas: readonly AguaDaCidade[] | null = []
  private malha: Malha | null = null
  private readonly campos = new CamposGuardados()
  /** O último campo da água e as janelas que mudaram desde ele. */
  private ultimoCampo: CampoDoMar | null = null
  private aguaMudou: Caixa[] = []
  private quieto = false
  /** O chão dos moinhos do mapa de agora (`moinhoNoConstrutor.ts`): nenhuma casa nasce em cima. */
  rodas: readonly RodaNoChao[] = []
  /** De onde a cidade cresce: o lugar do último gesto. */
  foco: Ponto
  versao = 0
  private contagem: { readonly versao: number; readonly n: number } | null = null

  constructor(mesa: Mesa) {
    this.mesa = mesa
    this.foco = [mesa.largura / 2, mesa.altura / 2]
    const { ouvintes } = mesa
    ouvintes.casas.push((id, antes, depois) => this.mudou(() => this.ouvirCasa(id, antes, depois)))
    ouvintes.ruas.push((id, antes, depois) => this.mudou(() => this.ouvirRua(id, antes, depois)))
    ouvintes.plantas.push((id, antes, depois) => this.mudou(() => this.ouvirPlanta(id, antes, depois)))
    ouvintes.aguas.push((_id, antes, depois) => this.mudou(() => this.ouvirAgua(antes, depois)))
    ouvintes.obras.push((id, antes, depois) => this.mudou(() => {
      for (const o of [antes, depois]) if (o !== null && o.feitio === 'cais') this.aguaMudou.push(caixaDoCais(o))
      this.ouvirLinha(this.obras, id, antes, depois, linhaDaRua)
    }))
    ouvintes.muros.push((id, antes, depois) => this.mudou(() => this.ouvirLinha(this.muros, id, antes, depois, linhaDoMuro)))
    ouvintes.areas.push((id, antes, depois) => this.mudou(() => this.ouvirArea(id, antes, depois)))
    ouvintes.zonas.push((id, antes, depois) => this.mudou(() => this.ouvirZona(id, antes, depois)))
    ouvintes.npcs.push(() => { this.versao += 1 })
  }

  pega<T extends Tabela>(tabela: T, id: number): Registros[T] | null {
    return this.mesa.pega(tabela, id)
  }

  exige<T extends Tabela>(tabela: T, id: number): Registros[T] {
    return this.mesa.exige(tabela, id)
  }

  // -------------------------------------------------------------- os índices

  private mudou(ouvir: () => void): void {
    this.versao += 1
    ouvir()
  }

  private ouvirPlanta(id: number, antes: Planta | null, depois: Planta | null): void {
    this.plantas.tirar(id)
    if (depois !== null) this.plantas.por(id, caixaDaPlanta(depois), depois)
    for (const p of [antes, depois]) if (p !== null && p.mao) this.sujar(caixaDaPlanta(p))
  }

  private ouvirAgua(antes: AguaDaCidade | null, depois: AguaDaCidade | null): void {
    this.formas = null
    this.malha = null
    for (const caixa of caixasDaTroca(antes && tracoDaForma(antes), depois && tracoDaForma(depois), folgaDaAgua(antes, depois))) {
      this.sujar(caixa)
      this.aguaMudou.push(caixa)
    }
  }

  private ouvirLinha<R extends { readonly p: readonly Ponto[]; readonly largura: number }>(indice: Indice<Segmento>, id: number, antes: R | null, depois: R | null, linhaDe: (r: R) => readonly Ponto[]): void {
    const [era, e] = [antes && linhaDe(antes), depois && linhaDe(depois)]
    const [mesmaLargura, mesmaLinha] = [antes?.largura === depois?.largura, String(era) === String(e)]
    // Só o nome ou o chão mudou: nada em volta se mexe.
    if (mesmaLargura && mesmaLinha) return
    indice.tirar(id)
    this.malha = null
    if (depois !== null && e !== null) this.porLinha(indice, id, e, depois.largura)
    // Puxar um ponto só acorda o chão dali: o outro lado do muro ou do quebra-mar fica como estava.
    if (mesmaLargura && depois !== null && era !== null && e !== null) for (const caixa of caixasDaMudanca(era, e, depois.largura / 2 + 3)) this.sujar(caixa)
    else for (const o of [antes, depois]) if (o !== null) this.sujar(caixaDosPontos(o.p, o.largura / 2 + 3))
  }

  private porLinha(indice: Indice<Segmento>, id: number, linha: readonly Ponto[], largura: number): void {
    for (let i = 1; i < linha.length; i += 1) indice.por(id, caixaDosPontos([linha[i - 1], linha[i]], largura / 2 + 1), segmento(linha, i, largura, id))
  }

  private ouvirArea(id: number, antes: Area | null, depois: Area | null): void {
    this.areas.tirar(id)
    if (depois !== null) this.areas.por(id, caixaDosPontos(depois.p, 0.5), depois)
    for (const a of [antes, depois]) if (a !== null) this.sujar(caixaDosPontos(a.p, 0.5))
  }

  private ouvirZona(id: number, antes: Zona | null, depois: Zona | null): void {
    if (depois !== null && temForma(depois)) {
      const contorno = contornoDoBairro(depois)
      this.bairros.set(id, { zona: depois, contorno, caixa: caixaDosPontos(contorno) })
    } else this.bairros.delete(id)
    if (antes === null || depois === null || DO_LOTE.some((k) => antes[k] !== depois[k]) || temForma(antes) !== temForma(depois)) {
      for (const [chave, lista] of this.lotes) if (lista.some((l) => l.zona === id)) this.faixasSujas.add(chave)
    } else if (temForma(antes) && temForma(depois) && (antes.p !== depois.p || antes.curva !== depois.curva)) {
      for (const caixa of caixasDaMudanca(contornoDoBairro(antes), contornoDoBairro(depois), 2)) this.sujar(caixa)
    }
  }

  /** De que bairro é este chão: onde dois se cobrem, vale o que ele desenhou por último. */
  donoDoChao(x: number, y: number): ZonaComForma | null {
    let dono: ZonaComForma | null = null
    for (const { zona, contorno, caixa } of this.bairros.values()) {
      if (x < caixa[0] || x > caixa[2] || y < caixa[1] || y > caixa[3] || (dono !== null && (dono.ordem ?? 0) > (zona.ordem ?? 0))) continue
      if (dentroDoContorno(contorno, x, y)) dono = zona
    }
    return dono
  }

  private ouvirCasa(id: number, antes: Casa | null, depois: Casa | null): void {
    this.casas.tirar(id)
    this.caminhos.tirar(id)
    if (depois?.semRua === true) this.semRua.add(id)
    else this.semRua.delete(id)
    if (antes !== null) this.casasDaRua.get(antes.rua)?.delete(id)
    if (depois !== null) {
      const P = terrenoDaCasa(depois)
      this.casas.por(id, caixaDosPontos(P), { id, P, casa: depois })
      const daRua = this.casasDaRua.get(depois.rua)
      if (daRua === undefined) this.casasDaRua.set(depois.rua, new Set([id]))
      else daRua.add(id)
      const c = depois.caminho ?? []
      for (let i = 1; i < c.length; i += 1) this.caminhos.por(id, caixaDosPontos([c[i - 1], c[i]], 1), { a: c[i - 1], b: c[i], casa: id })
    }
    if (this.quieto) return
    if (antes !== null && depois !== null && DO_LUGAR.every((k) => antes[k] === depois[k])) return
    for (const c of [antes, depois]) if (c !== null) this.sujar(caixaDosPontos([...terrenoDaCasa(c), ...(c.caminho ?? [])]))
  }

  private ouvirRua(id: number, antes: Rua | null, depois: Rua | null): void {
    if (depois !== null) this.sujarFaixas(id)
    // Só o dono da beira mudou: a linha continua a mesma.
    if (antes !== null && depois !== null && antes.p === depois.p && antes.largura === depois.largura && antes.reta === depois.reta) return
    this.ruas.tirar(id)
    this.malha = null
    if (depois !== null) this.porLinha(this.ruas, id, linhaDaRua(depois), depois.largura)
    else for (const lado of LADOS) this.tirarLotes(`${id}|${lado}`)
    for (const r of [antes, depois]) if (r !== null) this.sujarLinha(linhaDaRua(r), r.largura / 2 + 2)
  }

  private sujarFaixas(rua: number): void {
    for (const lado of LADOS) this.faixasSujas.add(`${rua}|${lado}`)
  }

  private sujar(caixa: Caixa): void {
    this.sujos.push(caixa)
  }

  /** Este lote não vai ter casa: o da outra rua que ele espremia se refaz. */
  largarOLote({ P }: Lote): void {
    this.sujar(caixaDosPontos(P))
  }

  private sujarLinha(linha: readonly Ponto[], folga: number): void {
    for (let i = 0; i < linha.length - 1; i += 8) this.sujar(caixaDosPontos(linha.slice(i, i + 9), folga))
  }

  // -------------------------------------------------------------- a água

  /** As águas na ordem em que valem: a última vence. */
  aguas(): readonly AguaDaCidade[] {
    this.formas ??= [...this.mesa.t.aguas.values()].sort((a, b) => a.ordem - b.ordem)
    return this.formas
  }

  /** Só a janela que mudou se refaz. Cada cais que ela toca entra inteiro: é ele quem muda a beira. */
  campo(): CampoDoMar {
    if (this.ultimoCampo !== null && this.aguaMudou.length === 0) return this.ultimoCampo
    const formas = this.aguas()
    const cais = [...this.mesa.t.obras.values()].filter((o) => o.feitio === 'cais')
    let campo = this.campos.pronto(formas, cais)
    if (campo === null) {
      const { largura, altura } = this.mesa
      let caixa: Caixa = this.ultimoCampo === null ? [0, 0, largura, altura] : juntarCaixas(this.aguaMudou)
      for (const o of cais) {
        const dele = caixaDoCais(o)
        if (dele[0] < caixa[2] && dele[2] > caixa[0] && dele[1] < caixa[3] && dele[3] > caixa[1]) caixa = juntarCaixas([caixa, dele])
      }
      campo = remendarCampo(this.ultimoCampo ?? campoSeco(largura, altura), { base: 'terra', formas }, caixa, cais)
      this.campos.lembrar(formas, cais, campo)
    }
    this.ultimoCampo = campo
    this.aguaMudou = []
    return campo
  }

  private molhado(P: Terreno, naAreia: boolean): boolean {
    const campo = this.campo()
    for (let e = 0; e < 4; e += 1) {
      const [a, b] = [P[e], P[(e + 1) % 4]]
      for (const k of [0, 0.5]) {
        const [x, y] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
        const beira = beiraEm(campo, x, y)
        if (aguaEm(campo, x, y) > (naAreia ? -0.5 : beira === CAIS ? NO_CAIS : beira === FALESIA ? NA_PEDRA : NA_PRAIA)) return true
      }
    }
    return aguaEm(campo, (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2) > -0.5
  }

  // -------------------------------------------------------------- onde uma casa cabe

  /** O que impede um terreno (4 cantos) de ficar aqui, ou `null`. */
  oQueSegura(P: Terreno, { casa = 0, porCima = false, lotes = false, respeita = false, naAreia = false }: PerguntaDoLugar = {}): Motivo | null {
    const caixa = caixaDosPontos(P)
    // A roda em volta do terreno responde a maioria das perguntas sem a conta dos quatro lados.
    const [mx, my, raio] = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, comprimento(P[2][0] - P[0][0], P[2][1] - P[0][1]) / 2]
    const encosta = (s: Segmento, folga: number): boolean => distanciaAoTrecho(mx, my, s.a[0], s.a[1], s.b[0], s.b[1]) < raio + s.r + folga && distanciaDoRetangulo(P, s.a, s.b) < s.r + folga
    const { largura, altura } = this.mesa
    if (caixa[0] < 1 || caixa[1] < 1 || caixa[2] > largura - 1 || caixa[3] > altura - 1) return 'beira'
    if (this.ruas.perto(caixa).some((s) => encosta(s, FOLGA_DA_RUA))) return 'rua'
    if (this.casas.perto(caixa).some((o) => o.id !== casa && !(porCima && !o.casa.mao && !o.casa.trancada) && retangulosSeTocam(P, o.P, -0.02))) return 'casa'
    if (lotes && this.lotesPerto.perto(caixa).some((l) => retangulosSeTocam(P, l.P, -0.02))) return 'lote'
    if (this.molhado(P, naAreia)) return 'agua'
    if (this.muros.perto(caixa).some((s) => encosta(s, FOLGA_DO_MURO))) return 'muro'
    if (this.obras.perto(caixa).some((s) => encosta(s, 0.3))) return 'obra'
    if (this.rodas.some(({ x, y, r }) => comprimento(mx - x, my - y) < raio + r && distanciaDoRetangulo(P, [x, y], [x, y]) < r)) return 'moinho'
    const area = this.areas.perto(caixa).find((a) => retanguloNoContorno(P, a.p, 0.1))
    if (area !== undefined) return area.tipo
    if (this.caminhos.perto(caixa).some((s) => s.casa !== casa && distanciaDoRetangulo(P, s.a, s.b) < 0.55)) return 'caminho'
    if (respeita && this.plantas.perto(caixa).some((p) => p.mao && distanciaDoRetangulo(P, [p.x, p.y], [p.x, p.y]) < p.r * 0.6)) return 'planta'
    return null
  }

  // -------------------------------------------------------------- os lotes

  private tirarLotes(chave: string): void {
    this.lotes.delete(chave)
    this.lotesPerto.tirar(chave)
  }

  /** Refaz os lotes das ruas em volta do que mudou, até a hora `ate` do relógio. Chamar no fim de cada gesto. */
  atualizarLotes(ate = performance.now() + this.folego): void {
    const passos = this.lotesAosPoucos()
    for (let passo = passos.next(); passo.done !== true && performance.now() <= ate; passo = passos.next());
  }

  lotesEmDia(): boolean {
    return this.sujos.length === 0 && this.faixasSujas.size === 0
  }

  /** O mesmo, parando entre uma rua e outra: a cidade pronta tem centenas delas. */
  *lotesAosPoucos(): Generator<undefined, void, undefined> {
    if (this.lotesEmDia()) return
    for (const caixa of this.sujos) for (const s of this.ruas.perto(alargar(caixa, 2))) this.sujarFaixas(s.id)
    // O lote pode estar longe do eixo da rua: quem encostava no que mudou também se refaz.
    for (const caixa of this.sujos) {
      for (const l of this.lotesPerto.perto(caixa)) this.faixasSujas.add(l.faixa)
      for (const s of this.ruas.perto(alargar(caixa, ALCANCE_DO_LOTE / 2))) if (distanciaDaCaixa(caixa, s) < ALCANCE_DO_LOTE / 2) this.sujarFaixas(s.id)
    }
    this.sujos = []
    const chaves = [...this.faixasSujas].sort((a, b) => ruaDaFaixa(a) - ruaDaFaixa(b) || (a < b ? -1 : 1))
    this.faixasSujas = new Set(chaves)
    for (const chave of chaves) this.tirarLotes(chave)
    for (const chave of chaves) {
      this.faixasSujas.delete(chave)
      const rua = this.pega('ruas', ruaDaFaixa(chave))
      if (rua === null) continue
      const lista = this.tracarLotes(rua, chave.endsWith('e') ? 'e' : 'd', chave)
      this.lotes.set(chave, lista)
      this.causa.set(chave, this.mesa.ultimoFeito)
      this.lotesNoIndice(chave, lista)
      yield
    }
    this.versao += 1
  }

  private lotesNoIndice(chave: string, lista: readonly Lote[]): void {
    for (const l of lista) this.lotesPerto.por(chave, caixaDosPontos(l.P), l)
  }

  private tracarLotes(rua: Rua, lado: Lado, faixa: string): Lote[] {
    if (rua.semLotes === true) return []
    const medida = medirLinha(linhaDaRua(rua))
    const L = medida.total
    const tomados: (readonly [de: number, ate: number])[] = []
    for (const id of this.casasDaRua.get(rua.id) ?? []) {
      const c = this.exige('casas', id)
      if (c.lado === lado && c.solta !== true) tomados.push([c.t * L - c.w / 2, c.t * L + c.w / 2])
    }
    tomados.sort((a, b) => a[0] - b[0])
    const lista: Lote[] = []
    for (const [t0, t1, qual, vez] of faixasCheias(rua.faixas[lado])) {
      if (qual === VAGO) continue
      const zona = qual === 0 ? null : this.pega('zonas', qual)
      const jeito = zona === null ? LOTE_SEM_DONO : jeitoDoLote(zona)
      const [s0, s1] = [t0 * L, t1 * L]
      const menor = Math.min(...jeito.frentes.map((f) => f[0]))
      let s = Math.max(s0, 0.3)
      while (s < s1 - menor + 0.6) {
        const daqui = s
        const tomado = tomados.find(([a, b]) => a < daqui + menor && b > daqui)
        if (tomado !== undefined) {
          s = tomado[1] + jeito.vao
          continue
        }
        const q = (k: number): number => sorte(zona === null ? 7 : zona.semente, rua.id, lado === 'e' ? 1 : 2, vez, Math.round(daqui * 4), k)
        const ate = Math.min(s1 + 1, ...tomados.filter(([a]) => a >= daqui).map(([a]) => a - jeito.vao * 0.5))
        const lote = this.tentarLote(medida, rua, lado, daqui, ate, jeito, zona, q)
        if (lote === null) {
          s += 0.8
          continue
        }
        lista.push({ ...lote, faixa, chave: `${faixa}|${Math.round(lote.s * 4)}`, zona: qual, vez, h: q(9) })
        this.lotesPerto.por(faixa, caixaDosPontos(lote.P), { P: lote.P, faixa })
        s = lote.s + lote.w / 2 + jeito.vao * (0.6 + q(3) * 0.8)
      }
    }
    // Os provisórios seguravam o lugar enquanto esta faixa se traçava.
    this.lotesPerto.tirar(faixa)
    return lista
  }

  private tentarLote(medida: MedidaDaLinha, rua: Rua, lado: Lado, s: number, ate: number, { frentes, recuo, fundo }: JeitoDoLote, zona: Zona | null, sorteio: (k: number) => number): LoteMedido | null {
    // As medidas da menor à maior: o sorteio escolhe por onde começar, e a que não cabe tenta uma menor.
    const de = Math.min(frentes.length - 1, Math.floor(sorteio(1) * frentes.length))
    const [wDela, dDela] = frentes[de]
    const menores = frentes.filter((_, i) => i !== de).sort((a, b) => a[0] * a[1] - b[0] * b[1]).filter(([w, d]) => w * d < wDela * dDela).reverse()
    const torto = zona?.torto ?? 0
    const contorno = zona !== null && temForma(zona) ? contornoDoBairro(zona) : null
    for (const [w, d] of [frentes[de], ...menores]) {
      if (s + w > ate) continue
      for (const maisRecuo of [0, 0.8, 1.8]) {
        const reto = naBeira(medida, rua.largura, lado, s + w / 2, w, d, recuo + maisRecuo + torto * sorteio(6) * RECUO_TORTO)
        const lugar: LugarNaBeira = { ...reto, giro: reto.giro + (sorteio(7) - 0.5) * torto * GIRO_TORTO }
        if (contorno !== null && !dentroDoContorno(contorno, lugar.x, lugar.y)) break
        // Primeiro só a casa: se nem ela cabe, o quintal não muda nada.
        const soACasa = terrenoDaCasa({ ...lugar, w, d, q: SO_A_CASA })
        const motivo = this.oQueSegura(soACasa, { lotes: true, respeita: true })
        if (motivo === null) {
          const lote = { ...lugar, w, d, rua: rua.id, lado, s: s + w / 2, t: (s + w / 2) / medida.total }
          for (const q of [fundo, fundo * 0.5]) {
            const P = terrenoDaCasa({ ...lugar, w, d, q })
            if (this.oQueSegura(P, { lotes: true, respeita: true }) === null) return { ...lote, q, P }
          }
          return { ...lote, q: SO_A_CASA, P: soACasa }
        }
        if (motivo === 'beira' || motivo === 'agua') break
      }
    }
    return null
  }

  lotesDaCaixa(caixa: Caixa): readonly Pick<Lote, 'P' | 'faixa'>[] {
    return this.lotesPerto.perto(caixa)
  }

  // -------------------------------------------------------------- nascer

  /** Uma casa neste lote, no jeito do bairro dele. */
  nascer(lote: Lote): Casa | null {
    const zona = this.pega('zonas', lote.zona)
    if (zona === null) return null
    const semente = 1 + Math.floor(lote.h * 1e8)
    this.quieto = true
    this.limparPlantas(lote.P, false)
    const posta = this.mesa.poe('casas', {
      id: 0, rua: lote.rua, lado: lote.lado, t: lote.t, x: curto(lote.x), y: curto(lote.y), giro: giroCurto(lote.giro), w: lote.w, d: lote.d, q: lote.q,
      zona: zona.id, uso: zona.tipo, semente, mao: false, trancada: false, aberta: false, ...vestirCasa(zona, { w: lote.w, d: lote.d, semente }),
    })
    this.quieto = false
    const lista = this.lotes.get(lote.faixa)
    const k = lista === undefined ? -1 : lista.findIndex((l) => l.chave === lote.chave)
    if (lista !== undefined && k >= 0) {
      lista.splice(k, 1)
      this.lotesPerto.tirar(lote.faixa)
      this.lotesNoIndice(lote.faixa, lista)
    }
    return posta
  }

  /** O gesto em que a casa deste lote se junta: é o que fez o lote aparecer. */
  causaDoLote(lote: Lote): GestoFeito | null {
    return this.causa.get(lote.faixa) ?? null
  }

  /** Quantos lotes esperam casa. */
  quantasVagas(): number {
    if (this.contagem !== null && this.contagem.versao === this.versao) return this.contagem.n
    let n = 0
    for (const lotes of this.lotes.values()) for (const l of lotes) if (l.zona > 0) n += 1
    this.contagem = { versao: this.versao, n }
    return n
  }

  /** Os lotes à espera de casa, do mais perto do último gesto ao mais longe, com um pouco de acaso para não sair em fila. */
  vagas(caixa: Caixa | null = null): Lote[] {
    const [fx, fy] = this.foco
    const lista: (readonly [longe: number, lote: Lote])[] = []
    for (const lotes of this.lotes.values()) {
      for (const l of lotes) {
        if (l.zona <= 0 || (caixa !== null && (l.x < caixa[0] || l.y < caixa[1] || l.x > caixa[2] || l.y > caixa[3]))) continue
        lista.push([comprimento(l.x - fx, l.y - fy) + l.h * FORA_DE_FILA, l])
      }
    }
    return lista.sort((a, b) => a[0] - b[0]).map(([, l]) => l)
  }

  aindaVale(lote: Lote): Lote | null {
    return this.lotes.get(lote.faixa)?.find((l) => l.chave === lote.chave && l.zona === lote.zona && l.w === lote.w && l.d === lote.d) ?? null
  }

  /** Tira do chão as plantas embaixo de um terreno. As postas à mão só saem quando é ele quem põe a casa. */
  private limparPlantas(P: Terreno, tambemAsDele: boolean): void {
    for (const p of this.plantas.perto(caixaDosPontos(P, 1))) if ((tambemAsDele || !p.mao) && distanciaDoRetangulo(P, [p.x, p.y], [p.x, p.y]) < p.r * 0.55) this.mesa.tira('plantas', p.id)
  }

  // -------------------------------------------------------------- quem cede lugar

  /**
   * O chão mudou nestas caixas: as casas que ficaram em cima de algo encolhem o quintal; depois, a que nasceu sozinha sai, a
   * mexida dá um passo para o lado e a trancada recusa o gesto. Quem perdeu a rua procura outra.
   */
  acomodar(caixas: readonly Caixa[]): void {
    const vistas = new Map<number, Casa>()
    for (const caixa of caixas) for (const o of this.casas.perto(alargar(caixa, 1))) vistas.set(o.id, this.exige('casas', o.id))
    const presas: Casa[] = []
    for (const casa of vistas.values()) {
      const pergunta = { casa: casa.id, naAreia: casa.mao || casa.trancada }
      if (this.oQueSegura(terrenoDaCasa(casa), pergunta) === null) continue
      const q = [casa.q * 0.5, 0].find((v) => v < casa.q && this.oQueSegura(terrenoDaCasa({ ...casa, q: v }), pergunta) === null)
      if (q !== undefined) this.mesa.troca('casas', casa.id, { q })
      else if (!this.jaEraApertada(casa)) presas.push(casa)
    }
    const trancada = presas.find((c) => c.trancada)
    if (trancada !== undefined) throw new Recusa(`${nomeDaCasa(trancada)} está trancada e segura este lugar. Destranque a casa ou desvie dela.`, { tabela: 'casas', id: trancada.id })
    for (const casa of presas) if (!casa.mao) this.mesa.tira('casas', casa.id)
    for (const casa of presas) if (casa.mao) this.darUmPasso(casa)
    for (const caixa of caixas) this.limparOChao(caixa)
    for (const id of vistas.keys()) {
      const casa = this.pega('casas', id)
      if (casa === null || presas.some((p) => p.id === id)) continue
      if (casa.mao || casa.trancada) {
        this.acharRua(casa)
        continue
      }
      // A que nasceu sozinha acompanha a rua: longe dela, sai, e outra nasce onde a rua foi.
      const daPorta = this.ruaDaPorta(casa)
      if (daPorta !== null) this.endereco(casa, daPorta)
      else this.mesa.tira('casas', id)
    }
    for (const caixa of caixas) {
      for (const s of this.caminhos.perto(caixa)) {
        const casa = vistas.has(s.casa) ? null : this.pega('casas', s.casa)
        if (casa !== null) this.acharRua(casa)
      }
    }
    this.procurarRua()
  }

  /** A cidade antiga deixou casa encostada na rua, no cais ou na água. Chamar ao abrir: sem isto ela sumia no primeiro gesto perto dela. */
  *reconhecerAsApertadas(): Generator<undefined, void, undefined> {
    let vistas = 0
    for (const casa of this.mesa.t.casas.values()) {
      const pergunta = { casa: casa.id, naAreia: casa.mao || casa.trancada }
      if (this.oQueSegura(terrenoDaCasa(casa), pergunta) !== null) this.apertos.set(ondeEsta(casa), APERTOS.find((a) => this.oQueSegura(semABeira(casa, a), pergunta) === null) ?? Infinity)
      vistas += 1
      if (vistas % CASAS_POR_VEZ === 0) yield
    }
  }

  /** Nada entrou nela mais fundo do que já estava quando a cidade abriu. */
  private jaEraApertada(casa: Casa): boolean {
    const aperto = this.apertos.get(ondeEsta(casa))
    return aperto !== undefined && (aperto === Infinity || this.oQueSegura(semABeira(casa, aperto), { casa: casa.id, naAreia: casa.mao || casa.trancada }) === null)
  }

  /** As casas à mão que estavam sem rua tentam de novo quando o chão muda. */
  private procurarRua(): void {
    for (const id of this.semRua) {
      const casa = this.pega('casas', id)
      if (casa !== null) this.acharRua(casa)
    }
  }

  /** A casa que ele mexeu nunca some: anda até o lugar livre mais perto, com tudo o que tem. */
  darUmPasso(casa: Casa): void {
    const nova = this.lugarAoLado(casa, false) ?? this.lugarAoLado(casa, true)
    if (nova === null) throw new Recusa(`Não há lugar ao lado para ${nomeDaCasa(casa)}, que você mexeu à mão.`, { tabela: 'casas', id: casa.id })
    this.porCasaAqui(nova)
  }

  private lugarAoLado(casa: Casa, porCima: boolean): Casa | null {
    for (let r = PASSO; r < MAIOR_PASSO; r += PASSO) {
      for (let k = 0; k < RUMOS; k += 1) {
        const a = (k / RUMOS) * Math.PI * 2 + r
        for (const giro of [casa.giro, casa.giro + Math.PI / 2]) {
          const nova = { ...casa, giro, x: curto(casa.x + Math.cos(a) * r), y: curto(casa.y + Math.sin(a) * r), q: 0 }
          if (this.oQueSegura(terrenoDaCasa(nova), { casa: casa.id, porCima, naAreia: true }) === null) return nova
        }
      }
    }
    return null
  }

  /** Põe (ou troca) uma casa de mão neste lugar: as que nasceram sozinhas cedem, as plantas saem e o caminho até a rua se faz. */
  porCasaAqui(casa: Casa): Casa {
    const P = terrenoDaCasa(casa)
    for (const o of this.casas.perto(caixaDosPontos(P))) if (o.id !== casa.id && !o.casa.mao && !o.casa.trancada && retangulosSeTocam(P, o.P, -0.02)) this.mesa.tira('casas', o.id)
    this.limparPlantas(P, true)
    return this.acharRua(this.mesa.poe('casas', { ...casa, solta: true, caminho: null }))
  }

  private limparOChao(caixa: Caixa): void {
    for (const p of this.plantas.perto(caixa)) if (this.pisada(p)) this.mesa.tira('plantas', p.id)
  }

  /** A planta (ou peça solta) ficou na rua, na água, no muro ou numa praça? A peça que ele pegou do lugar (o barco, o guindaste) fica onde ele puser. */
  pisada(p: Pick<Planta, 'x' | 'y' | 'r' | 'grupo' | 'qual'>): boolean {
    if (p.grupo === 'solta' && p.qual === undefined) return false
    const caixa = caixaDaPlanta(p)
    const solta = p.grupo === 'solta'
    const longeDe = (indice: Indice<Segmento>, folga: number): boolean => indice.perto(caixa).every((s) => distanciaAoTrecho(p.x, p.y, s.a[0], s.a[1], s.b[0], s.b[1]) > s.r + folga)
    if (!longeDe(this.ruas, solta ? -0.6 : p.r * 0.5) || !longeDe(this.muros, p.r * 0.5) || !longeDe(this.obras, 0)) return true
    if (p.grupo !== 'pedra' && aguaEm(this.campo(), p.x, p.y) > (solta ? 0.1 : -1)) return true
    if (!solta && this.areas.perto(caixa).some((a) => distanciaAoContorno(a.p, p.x, p.y) < p.r * 0.4)) return true
    return this.casas.perto(caixa).some((o) => distanciaDoRetangulo(cantosDaCasa(o.casa), [p.x, p.y], [p.x, p.y]) < p.r * 0.4)
  }

  // -------------------------------------------------------------- a rua de cada casa

  /** A rua na frente da porta, com o lado e a fração; `null` se a porta não dá para nenhuma. */
  ruaDaPorta(casa: Casa, folga = 0): EnderecoDaCasa | null {
    const alcance = 3.4 + ZONAS[casa.uso].recuo + folga
    const [px, py] = portaDaCasa(casa)
    let melhor: { readonly d: number; readonly id: number } | null = null
    for (const s of this.ruas.perto([px - 6, py - 6, px + 6, py + 6])) {
      const d = distanciaAoTrecho(px, py, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
      if (melhor === null || d < melhor.d) melhor = { d, id: s.id }
    }
    return melhor !== null && melhor.d <= alcance ? this.enderecoNaRua(melhor.id, casa.x, casa.y) : null
  }

  enderecoNaRua(id: number, x: number, y: number): EnderecoDaCasa {
    return { rua: id, ...ladoELugar(linhaDaRua(this.exige('ruas', id)), x, y) }
  }

  private acharRua(casa: Casa): Casa {
    const daPorta = this.ruaDaPorta(casa)
    if (daPorta !== null) return this.endereco(casa, { ...daPorta, caminho: null, semRua: undefined })
    if (casa.caminho && this.caminhoServe(casa, casa.caminho)) return casa
    const caminho = this.ruas.vazio ? null : caminhoAteARua(this, casa)
    if (caminho === null) return this.endereco(casa, { rua: 0, caminho: null, semRua: true })
    return this.endereco(casa, { ...this.enderecoNaRua(caminho.rua, casa.x, casa.y), caminho: caminho.linha, semRua: undefined })
  }

  private endereco(casa: Casa, novo: Partial<Pick<Casa, 'rua' | 'lado' | 't' | 'caminho' | 'semRua'>>): Casa {
    const v = { ...casa, ...novo }
    // O lugar na rua medido de novo difere na sexta casa: isso não é mudança, e gravar todas as casas em volta custa caro.
    if (v.rua === casa.rua && v.lado === casa.lado && v.caminho === casa.caminho && v.semRua === casa.semRua && Math.abs(casa.t - v.t) < MESMO_LUGAR) return casa
    return this.mesa.troca('casas', casa.id, novo)
  }

  /** O caminho de terra que ela já tem ainda vai da porta até uma rua? */
  caminhoServe(casa: Casa, c: readonly Ponto[]): boolean {
    const [px, py] = portaDaCasa(casa)
    const fim = c[c.length - 1]
    if (comprimento(c[0][0] - px, c[0][1] - py) > 0.3) return false
    if (!this.ruas.perto([fim[0] - 1, fim[1] - 1, fim[0] + 1, fim[1] + 1]).some((s) => distanciaAoTrecho(fim[0], fim[1], s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r + 0.1)) return false
    return c.slice(1).every((b, i) => this.trechoLivre(c[i], b, casa.id))
  }

  /** Dá para abrir um caminho de terra em linha reta entre estes dois pontos? */
  trechoLivre(a: Ponto, b: Ponto, casa: number): boolean {
    const caixa = caixaDosPontos([a, b], 1)
    if (this.casas.perto(caixa).some((o) => distanciaDoRetangulo(o.id === casa ? cantosDaCasa(o.casa) : o.P, a, b) < (o.id === casa ? 0.05 : 0.6))) return false
    if (this.muros.perto(caixa).some((s) => cruzaOTrecho(s, a, b))) return false
    const campo = this.campo()
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]))
    for (let k = 0; k <= n; k += 1) if (aguaEm(campo, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) > -0.3) return false
    return true
  }

  // -------------------------------------------------------------- o quarteirão

  /** A malha de meia casa do que separa um quarteirão do outro: rua, muro e obra. A água se pergunta na hora. */
  private malhaDosQuarteiroes(): Malha {
    if (this.malha !== null) return this.malha
    const { largura, altura, t } = this.mesa
    const M: Malha = { x0: 0, y0: 0, L: largura * 2, A: altura * 2, m: new Uint8Array(largura * altura * 4) }
    const marcar = (q: number): void => { M.m[q] = 1 }
    for (const r of t.ruas.values()) varrerLinha(M, linhaDaRua(r), r.largura / 2 + 0.25, marcar)
    for (const o of t.obras.values()) varrerLinha(M, linhaDaRua(o), o.largura / 2 + 0.25, marcar)
    for (const m of t.muros.values()) varrerLinha(M, linhaDoMuro(m), m.largura / 2 + 0.6, marcar)
    this.malha = M
    return M
  }

  /** O quarteirão deste ponto; `null` em cima da rua e na água. */
  quarteirao(x: number, y: number): Quarteirao | null {
    const M = this.malhaDosQuarteiroes()
    const { L, A, m } = M
    const campo = this.campo()
    const [i0, j0] = [Math.floor(x * 2), Math.floor(y * 2)]
    if (i0 < 0 || j0 < 0 || i0 >= L || j0 >= A || m[j0 * L + i0] !== 0 || aguaEm(campo, x, y) > -0.2) return null
    // Rua sem saída na beira do bairro não deixa o quarteirão aberto: a beira dele também fecha.
    const contorno = this.bairros.get(this.donoDoChao(x, y)?.id ?? 0)?.contorno
    const dentro = new Set([j0 * L + i0])
    const fila = [j0 * L + i0]
    let [x0, y0, x1, y1] = [i0, j0, i0, j0]
    let aberto = false
    for (let q = fila.pop(); q !== undefined; q = fila.pop()) {
      const [i, j] = [q % L, Math.floor(q / L)]
      x0 = Math.min(x0, i)
      y0 = Math.min(y0, j)
      x1 = Math.max(x1, i)
      y1 = Math.max(y1, j)
      if (i === 0 || j === 0 || i === L - 1 || j === A - 1 || dentro.size > MAIOR_QUARTEIRAO * 4) {
        aberto = true
        break
      }
      for (const v of [q - 1, q + 1, q - L, q + L]) {
        if (dentro.has(v) || m[v] !== 0) continue
        const [vx, vy] = [((v % L) + 0.5) / 2, (Math.floor(v / L) + 0.5) / 2]
        if ((contorno !== undefined && !dentroDoContorno(contorno, vx, vy)) || aguaEm(campo, vx, vy) > -0.2) continue
        dentro.add(v)
        fila.push(v)
      }
    }
    return { aberto, caixa: [x0 / 2, y0 / 2, (x1 + 1) / 2, (y1 + 1) / 2], tem: (px, py) => dentro.has(Math.floor(py * 2) * L + Math.floor(px * 2)), dentro, L }
  }
}

// ---------------------------------------------------------------- contas soltas

export const giroCurto = (giro: number): number => Math.round(giro * 10000) / 10000
export const caixaDaPlanta = (p: Pick<Planta, 'x' | 'y' | 'r'>): Caixa => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]
const caixaDoCais = (o: Obra): Caixa => caixaDosPontos(o.p, o.largura / 2 + 6)
const ruaDaFaixa = (chave: string): number => parseInt(chave, 10)

function cruzaOTrecho(s: Segmento, a: Ponto, b: Ponto): boolean {
  const lado = (p: Ponto, q: Ponto, r: Ponto): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const perto = Math.min(distanciaAoTrecho(a[0], a[1], s.a[0], s.a[1], s.b[0], s.b[1]), distanciaAoTrecho(b[0], b[1], s.a[0], s.a[1], s.b[0], s.b[1])) < s.r + 0.6
  return perto || (lado(a, b, s.a) * lado(a, b, s.b) < 0 && lado(s.a, s.b, a) * lado(s.a, s.b, b) < 0)
}

function distanciaDaCaixa([x0, y0, x1, y1]: Caixa, { a, b }: Segmento): number {
  const [mx, my] = [Math.max(x0, Math.min(x1, (a[0] + b[0]) / 2)), Math.max(y0, Math.min(y1, (a[1] + b[1]) / 2))]
  return distanciaAoTrecho(mx, my, a[0], a[1], b[0], b[1])
}
