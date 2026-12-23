import { descreverEfeito, enfraquecer, ingredientesDaEtapa, listaEscrita, PUREZA_DA_BOA, qualidadeDe, receitaDe, type QualidadeDoFrasco } from '../../../regras/alquimia/preparo'
import { ingredienteDe, receitaPeloId, type GestoDoPreparo, type ReceitaDaAlquimia } from '../../../regras/alquimia/tabela'
import { comeca, desenhar, H, limpar, mostra, PRATOS, reage, W } from '../arte'
import { agir, criarGuia, ensaiar, type FalaDoGuia, type Guia } from '../guia'
import { criarEtapa, limitar, PASSO, passo, sementeDoTexto, TIGELA, type Entrada, type Etapa } from '../sim'
import type { SomDaBancada } from '../som'
import { CALMA_DA_DEMONSTRACAO, conselhoDe, GESTOS, licaoDe, manchasDe, notaNoFio, PALAVRA, type Conselho, type Tom } from '../textos'
import type { DificuldadeAlquimia } from '../tipos'

/**
 * O MOTOR DA BANCADA: a fase de agora, a mão, o relógio e o "Ver como é". A tela (`AlquimiaOverlay.tsx`) só mostra a `vista` e
 * repassa o que a pessoa faz. Porte do protótipo aprovado pelo dono (23/12/2026); o que mudou é de quem é a última palavra: o
 * preparo só abre com o número do mestre, e o frasco só aparece quando o mestre o entrega.
 */

/** `pedindo` e `esperando`: a pergunta foi ao mestre, e a resposta ainda não voltou. */
export type FaseDaBancada = 'bancada' | 'pedindo' | 'jogo' | 'fim' | 'esperando' | 'demo' | 'resultado'

export interface PainelDaBancada {
  /** A etapa falhou, ou a demonstração acabou. */
  tipo: 'falhou' | 'assim'
  tom: Tom
  titulo: string
  texto: string
}

export interface ResultadoDaBancada {
  receita: ReceitaDaAlquimia
  qualidade: QualidadeDoFrasco
  pureza: number
  frascos: number
}

/** Tudo o que a tela mostra fora do quadro. Imutável: mudou, é outro objeto. */
export interface VistaDaBancada {
  fase: FaseDaBancada
  pratos: readonly (string | null)[]
  /** A receita do preparo ou da demonstração; na bancada, a que os pratos formam. */
  receita: ReceitaDaAlquimia | null
  /** Qual etapa está na tela; `null` = nenhuma. */
  etapa: number | null
  notas: readonly number[]
  /** O cartão que espera o primeiro aperto. */
  comeco: { gesto: GestoDoPreparo; pede: string } | null
  dica: Conselho | null
  legenda: FalaDoGuia | null
  carimbo: { palavra: string; tom: Tom } | null
  painel: PainelDaBancada | null
  aviso: { texto: string; forte: boolean }
  demo: { temMais: boolean } | null
  resultado: ResultadoDaBancada | null
}

export interface LigacoesDaBancada {
  /** Pede o preparo ao mestre. `false` = não saiu (sem conexão). */
  preparar(receita: string): boolean
  /** Manda as notas ao mestre. */
  terminar(notas: readonly number[]): boolean
  som(tipo: SomDaBancada, seguidos?: number): void
  estado(etapa: Etapa): void
  cala(): void
}

/** O que muda do lado de fora: a mochila e o que o mestre configurou nesta mesa. */
export interface MesaDaBancada {
  receitas: readonly ReceitaDaAlquimia[]
  dificuldade: DificuldadeAlquimia
  /** Quantos de cada ingrediente há na mochila. */
  tem: Readonly<Record<string, number>>
}

interface Preparo {
  id: string
  receita: ReceitaDaAlquimia
  i: number
  ids: readonly string[]
  notas: number[]
  /** Quantas etapas já abriram: "Tentar de novo" sorteia outra partida. */
  aberturas: number
  etapa: Etapa
}

interface Demonstracao {
  receita: ReceitaDaAlquimia
  /** As etapas a mostrar: todas, da bancada; só a de agora, de dentro dela. */
  lista: readonly number[]
  k: number
  daEtapa: boolean
  ids: readonly string[]
  etapa: Etapa
  guia: Guia
  rastro: { x: number; y: number }[]
  parou: boolean
  acabou: number | null
}

const SEM_AVISO = { texto: '', forte: false }
const SEM_CONEXAO = 'Sem conexão com o mestre. Nada foi gasto.'
const PONTOS_DO_RASTRO = 26
/** Quanto a demonstração espera no fim de cada etapa. */
const RESPIRO_DA_DEMO_S = 0.9
/** Quanto o carimbo da etapa que passou fica na tela; com mancha, dá tempo de ler. */
const CARIMBO_MS = 1100
const CARIMBO_COM_MANCHA_MS = 1900
/** Velocidade da mão pelo teclado: em linha reta, e em voltas na tigela. */
const MAO_DO_TECLADO = 560
const VOLTA_DO_TECLADO = 8
const RAIO_DA_VOLTA = 110
const TECLAS_DA_MAO: readonly string[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ']

const cheios = (ids: readonly string[]): (string | null)[] => Array.from({ length: PRATOS }, (_, i) => ids[i] ?? null)
export const nomeDoIngrediente = (id: string): string => ingredienteDe(id)?.nome ?? id
const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)
export const efeitoDoFrasco = (receita: ReceitaDaAlquimia, fraca: boolean): string => descreverEfeito(fraca ? enfraquecer(receita.mecanica) : receita.mecanica)

export class MotorDaBancada {
  private vistaDeAgora: VistaDaBancada
  private readonly ouvintes = new Set<() => void>()
  private preparo: Preparo | null = null
  private demo: Demonstracao | null = null
  private readonly mao: Entrada = { x: 480, y: 300, aperta: false }
  /** Onde o ponteiro foi visto por último: a etapa abre com a mão ali. */
  private ponteiro: { x: number; y: number } | null = null
  private readonly teclas = new Set<string>()
  private angulo = 0
  private antes = 0
  private sobra = 0
  /** Há quantos segundos cada engano se repete (`conselhoDe`). */
  private readonly dura = new Map<string, number>()
  private dicaAte = 0
  private relogio: number | null = null
  private pede = true
  private escala = 1
  private k = 1
  calmo = false

  constructor(
    private mesa: MesaDaBancada,
    private readonly liga: LigacoesDaBancada,
  ) {
    // A primeira receita que dá para fazer já começa posta: abrir e preparar é um clique.
    const primeira = mesa.receitas.find((receita) => this.faltaDe(receita).length === 0)
    this.vistaDeAgora = {
      fase: 'bancada', pratos: cheios(primeira?.ingredientes ?? []), receita: primeira ?? null, etapa: null, notas: [], comeco: null, dica: null, legenda: null,
      carimbo: null, painel: null, aviso: SEM_AVISO, demo: null, resultado: null,
    }
  }

  readonly assinar = (ouvinte: () => void): (() => void) => {
    this.ouvintes.add(ouvinte)
    return () => this.ouvintes.delete(ouvinte)
  }
  readonly ler = (): VistaDaBancada => this.vistaDeAgora

  private get vista(): VistaDaBancada {
    return this.vistaDeAgora
  }

  private muda(parte: Partial<VistaDaBancada>): void {
    this.vistaDeAgora = { ...this.vistaDeAgora, ...parte }
    this.pede = true
    this.ouvintes.forEach((ouvinte) => ouvinte())
  }

  destruir(): void {
    if (this.relogio !== null) window.clearTimeout(this.relogio)
    this.liga.cala()
    limpar()
  }

  // ─── O que vem de fora ────────────────────────────────────────────────────

  mudarMesa(mesa: MesaDaBancada): void {
    this.mesa = mesa
  }

  /** O mestre deu o número: o preparo abre. A semente é o próprio número. */
  comecar(id: string, receitaId: string): void {
    const receita = receitaPeloId(receitaId)
    if (this.vista.fase !== 'pedindo' || receita === null) return
    this.abreEtapa({ id, receita, i: 0, notas: [], aberturas: 0 })
  }

  /** O frasco (ou a borra) chegou, com a mochila já mudada. */
  saiu(desfecho: { receita: string; qualidade: QualidadeDoFrasco; pureza: number; frascos: number }): void {
    const receita = receitaPeloId(desfecho.receita)
    if (receita === null) return
    this.fecha({ fase: 'resultado', receita, pratos: cheios(receita.ingredientes), resultado: { ...desfecho, receita } })
    this.liga.som(desfecho.qualidade)
  }

  /** O mestre recusou, ou a conexão caiu no meio: volta à bancada, e nada foi gasto. */
  volteiSemNada(motivo: string): void {
    if (this.vista.fase === 'resultado' || (this.vista.fase === 'demo' && this.demo?.daEtapa !== true)) return
    this.fecha({ aviso: { texto: motivo, forte: true } })
  }

  // ─── A bancada ────────────────────────────────────────────────────────────

  private tem(id: string): boolean {
    return (this.mesa.tem[id] ?? 0) > 0
  }
  private faltaDe(receita: ReceitaDaAlquimia): string[] {
    return receita.ingredientes.filter((id) => !this.tem(id))
  }
  private avisaQueFalta(ids: readonly string[]): void {
    this.muda({ aviso: { texto: `Falta ${listaEscrita(ids.map(nomeDoIngrediente))} na mochila.`, forte: false } })
  }

  private poePratos(pratos: readonly (string | null)[], barulho: SomDaBancada): void {
    this.muda({ pratos, receita: receitaDe(pratos.filter((id) => id !== null)), aviso: SEM_AVISO })
    this.liga.som(barulho)
  }

  /** `onde` = o prato em que ela soltou; sem ele, o primeiro vazio. */
  poe(id: string, onde: number | null = null): void {
    const { fase, pratos } = this.vista
    if (fase !== 'bancada') return
    if (!this.tem(id)) return this.avisaQueFalta([id])
    let i = onde ?? pratos.indexOf(null)
    // Bancada cheia: o que se escolhe agora entra no lugar do que não combina com ele.
    if (i < 0) i = Math.max(0, pratos.findIndex((outro) => outro !== null && !this.mesa.receitas.some((r) => r.ingredientes.includes(outro) && r.ingredientes.includes(id))))
    const novos = [...pratos]
    const veio = novos.indexOf(id)
    if (veio >= 0) novos[veio] = novos[i]
    novos[i] = id
    this.poePratos(novos, 'poe')
  }

  tira(id: string): void {
    if (this.vista.fase === 'bancada') this.poePratos(this.vista.pratos.map((posto) => (posto === id ? null : posto)), 'pega')
  }

  alterna(id: string): void {
    if (this.vista.pratos.includes(id)) this.tira(id)
    else this.poe(id)
  }

  pegou(): void {
    this.liga.som('pega')
  }

  poeReceita(receita: ReceitaDaAlquimia): void {
    if (this.vista.fase === 'resultado') this.volta()
    if (this.vista.fase !== 'bancada') return this.muda({ aviso: { texto: 'Termine ou largue o preparo antes.', forte: false } })
    const falta = this.faltaDe(receita)
    if (falta.length > 0) return this.avisaQueFalta(falta)
    this.poePratos(cheios(receita.ingredientes), 'poe')
  }

  // ─── O preparo ────────────────────────────────────────────────────────────

  prepara(): void {
    const { fase, receita } = this.vista
    if (fase !== 'bancada' || receita === null) return
    const falta = this.faltaDe(receita)
    if (falta.length > 0) return this.avisaQueFalta(falta)
    this.muda({ fase: 'pedindo', aviso: SEM_AVISO })
    if (!this.liga.preparar(receita.id)) this.volteiSemNada(SEM_CONEXAO)
  }

  /** Toda etapa abre parada: a mão mexe à vontade, e nada corre até ela apertar. */
  private abreEtapa(de: Omit<Preparo, 'ids' | 'etapa'>): void {
    const [gesto] = de.receita.preparo[de.i]
    const aberturas = de.aberturas + 1
    const ids = ingredientesDaEtapa(de.receita, de.i)
    const etapa = criarEtapa(gesto, this.mesa.dificuldade, sementeDoTexto(`${de.id}|${de.i}|${aberturas}`))
    etapa.parada = true
    this.preparo = { ...de, aberturas, ids, etapa, notas: de.notas.slice(0, de.i) }
    this.demo = null
    comeca(gesto, this.escala)
    Object.assign(this.mao, this.ponteiro ?? { x: 480, y: 300 }, { aperta: false })
    this.angulo = Math.PI / 2
    this.teclas.clear()
    this.sobra = 0
    this.dura.clear()
    this.dicaAte = 0
    this.muda({
      fase: 'jogo', receita: de.receita, etapa: de.i, notas: this.preparo.notas, comeco: { gesto, pede: GESTOS[gesto].comeca }, dica: null, legenda: null, carimbo: null,
      painel: null, aviso: SEM_AVISO, demo: null, resultado: null,
    })
  }

  tentarDeNovo(): void {
    if (this.preparo !== null) this.abreEtapa(this.preparo)
  }

  /** A próxima etapa, ou as notas ao mestre se foi a última. */
  segue(): void {
    const p = this.preparo
    if (p === null || this.vista.fase !== 'fim') return
    if (p.i + 1 < p.receita.preparo.length) return this.abreEtapa({ ...p, i: p.i + 1 })
    this.muda({ fase: 'esperando', etapa: null, carimbo: null, painel: null, aviso: { texto: 'O frasco está enchendo…', forte: false } })
    if (!this.liga.terminar(p.notas)) this.volteiSemNada(SEM_CONEXAO)
  }

  private fechaEtapa(p: Preparo): void {
    const { etapa } = p
    const nota = notaNoFio(etapa.nota)
    const [palavra, tom] = PALAVRA[qualidadeDe(nota).id]
    p.notas = [...p.notas.slice(0, p.i), nota]
    this.mao.aperta = false
    this.liga.cala()
    this.liga.som(tom === 'bom' ? 'limpo' : 'talha', 4)
    const base = { fase: 'fim', notas: p.notas, comeco: null, dica: null } as const
    // Falhou: a tela espera. Quem decide a hora de seguir é a pessoa.
    if (nota < PUREZA_DA_BOA) return this.muda({ ...base, painel: { tipo: 'falhou', tom, titulo: palavra, texto: licaoDe(etapa) } })
    const manchas = manchasDe(etapa)
    this.muda({ ...base, carimbo: { palavra, tom }, aviso: { texto: manchas.length === 0 ? '' : `${maiuscula(listaEscrita(manchas))}.`, forte: true } })
    const { aberturas } = p
    this.relogio = window.setTimeout(() => {
      if (this.preparo === p && p.aberturas === aberturas) this.segue()
    }, manchas.length === 0 ? CARIMBO_MS : CARIMBO_COM_MANCHA_MS)
  }

  larga(): void {
    this.fecha({ aviso: { texto: 'Preparo largado. Nada foi gasto.', forte: true } })
  }

  /** De volta à bancada, com os pratos como estavam. */
  private fecha(parte: Partial<VistaDaBancada> = {}): void {
    this.liga.cala()
    this.preparo = null
    this.demo = null
    this.mao.aperta = false
    limpar()
    this.muda({
      fase: 'bancada', etapa: null, notas: [], comeco: null, dica: null, legenda: null, carimbo: null, painel: null, aviso: SEM_AVISO, demo: null, resultado: null,
      receita: receitaDe(this.vista.pratos.filter((id) => id !== null)),
      ...parte,
    })
  }

  /** Do resultado à bancada: o que acabou sai do prato. */
  volta(): void {
    const pratos = this.vista.pratos.map((id) => (id !== null && this.tem(id) ? id : null))
    this.fecha({ pratos, receita: receitaDe(pratos.filter((id) => id !== null)) })
  }

  repete(): void {
    this.volta()
    this.prepara()
  }

  // ─── "Ver como é" ─────────────────────────────────────────────────────────

  /** A mão joga a etapa de verdade, sem gastar nem contar. Da bancada, o preparo inteiro; de dentro de uma etapa, só ela. */
  verComo(): void {
    const { fase } = this.vista
    if (fase !== 'bancada' && fase !== 'jogo' && fase !== 'fim') return
    const p = this.preparo
    const receita = p?.receita ?? this.vista.receita ?? this.mesa.receitas.at(0)
    if (receita === undefined) return
    this.abreDemo({ receita, lista: p === null ? receita.preparo.map((_, i) => i) : [p.i], k: 0, daEtapa: p !== null })
  }

  private abreDemo(de: Pick<Demonstracao, 'receita' | 'lista' | 'k' | 'daEtapa'>): void {
    const i = de.lista[de.k]
    const [gesto] = de.receita.preparo[i]
    const ids = ingredientesDaEtapa(de.receita, i)
    const { dificuldade } = this.mesa
    const etapa = criarEtapa(gesto, dificuldade, ensaiar(gesto, dificuldade))
    etapa.parada = true
    this.demo = { ...de, ids, etapa, guia: criarGuia(), rastro: [], parou: false, acabou: null }
    this.liga.cala()
    this.mao.aperta = false
    this.sobra = 0
    comeca(gesto, this.escala)
    this.muda({
      fase: 'demo', receita: de.receita, etapa: i, comeco: null, carimbo: null, legenda: null, painel: null, aviso: SEM_AVISO, resultado: null,
      dica: { texto: `${GESTOS[gesto].nome}, demonstração. Ver não gasta nada.`, perigo: false },
      demo: { temMais: de.k + 1 < de.lista.length },
    })
  }

  private proximaDaDemo(d: Demonstracao): void {
    this.liga.cala()
    if (d.k + 1 < d.lista.length) return this.abreDemo({ ...d, k: d.k + 1 })
    d.parou = true
    this.muda({
      dica: null, legenda: null,
      painel: { tipo: 'assim', tom: 'bom', titulo: 'É assim', texto: d.daEtapa ? 'Agora é com você: a etapa começa do zero.' : 'Agora é com você. Ver não gastou nada.' },
    })
  }

  pula(): void {
    if (this.demo !== null) this.proximaDaDemo(this.demo)
  }

  verDeNovo(): void {
    if (this.demo !== null) this.abreDemo({ ...this.demo, k: 0 })
  }

  agoraEu(): void {
    const d = this.demo
    if (d === null) return
    if (d.daEtapa && this.preparo !== null) return this.abreEtapa(this.preparo)
    this.fecha({ pratos: cheios(d.receita.ingredientes), receita: d.receita })
    this.prepara()
  }

  private saiDaDemo(): void {
    if (this.demo?.daEtapa === true && this.preparo !== null) this.abreEtapa(this.preparo)
    else this.fecha()
  }

  /** Esc: um passo para trás. `false` = já está na bancada, e a tela pode fechar. */
  escapa(): boolean {
    const { fase } = this.vista
    if (fase === 'bancada') return false
    if (fase === 'demo') this.saiDaDemo()
    else if (fase === 'resultado') this.volta()
    // Com as notas no mestre não há o que largar: a resposta já vem.
    else if (fase !== 'esperando') this.larga()
    return true
  }

  // ─── A mão ────────────────────────────────────────────────────────────────

  moveMao(ponto: { x: number; y: number }): void {
    this.ponteiro = ponto
    if (this.vista.fase === 'jogo') Object.assign(this.mao, ponto)
  }

  /** Apertar liga a etapa na hora: o toque rápido do touchpad aperta e solta antes de o quadro ver. */
  aperta(ponto: { x: number; y: number } | null = null): void {
    if (this.vista.fase !== 'jogo' || this.preparo === null) return
    if (ponto !== null) this.moveMao(ponto)
    this.mao.aperta = true
    this.preparo.etapa.parada = false
  }

  solta(): void {
    this.mao.aperta = false
  }

  /** A janela perdeu o foco: a etapa que já corria espera. */
  perdeuOFoco(): void {
    this.solta()
    this.teclas.clear()
    const p = this.preparo
    if (this.vista.fase !== 'jogo' || p === null || p.etapa.t === 0) return
    p.etapa.parada = true
    this.muda({ comeco: { gesto: p.etapa.tipo, pede: 'Parado. Clique para continuar.' }, dica: null })
  }

  /** `true` = a tecla é da mão, e a página não deve usá-la. */
  teclaDesceu(tecla: string): boolean {
    if (this.vista.fase !== 'jogo' || !TECLAS_DA_MAO.includes(tecla)) return false
    this.teclas.add(tecla)
    if (tecla === ' ') this.aperta()
    return true
  }
  teclaSubiu(tecla: string): void {
    this.teclas.delete(tecla)
    if (tecla === ' ') this.solta()
  }

  private maoDoTeclado(etapa: Etapa, dt: number): void {
    const eixo = (menos: string, mais: string): number => Number(this.teclas.has(mais)) - Number(this.teclas.has(menos))
    const h = eixo('ArrowLeft', 'ArrowRight')
    const v = eixo('ArrowUp', 'ArrowDown')
    if (h === 0 && v === 0) return
    if (etapa.tipo === 'misturar') {
      this.angulo += h * VOLTA_DO_TECLADO * dt
      this.mao.x = TIGELA.x + Math.cos(this.angulo) * RAIO_DA_VOLTA
      this.mao.y = TIGELA.y + Math.sin(this.angulo) * RAIO_DA_VOLTA
      return
    }
    this.mao.x = limitar(this.mao.x + h * MAO_DO_TECLADO * dt, 0, W)
    this.mao.y = limitar(this.mao.y + v * MAO_DO_TECLADO * dt, 0, H)
  }

  // ─── O relógio e o quadro ─────────────────────────────────────────────────

  /** O tamanho do palco mudou: `k` = pontos da tela por ponto do desenho. */
  medir(k: number): void {
    this.k = k
    this.escala = Math.min(2, Math.max(1, Math.ceil(k * 2) / 2))
    this.pede = true
  }

  get escalaDoFundo(): number {
    return this.escala
  }

  quadro(agora: number, c: CanvasRenderingContext2D): void {
    const dt = Math.min(0.1, Math.max(0, (agora - this.antes) / 1000))
    this.antes = agora
    if (this.vista.fase === 'jogo' && this.preparo !== null) this.andaJogo(this.preparo, dt)
    else if (this.demo !== null && !this.demo.parou) this.andaDemo(this.demo, dt)
    else if (!this.pede && this.vista.fase !== 'fim') return
    this.pede = false
    c.setTransform(this.k, 0, 0, this.k, 0, 0)
    const cena = this.demo ?? this.preparo
    desenhar(c, cena, { calmo: this.calmo, dt, escala: this.escala })
    if (this.demo !== null) mostra(c, this.demo.guia.mao, this.demo.rastro, this.demo.guia.alvo, this.demo.guia.t, this.calmo)
  }

  /** Um passo da simulação, com o que ele faz na tela e no som. */
  private umPasso(etapa: Etapa, mao: Entrada, ids: readonly string[]): void {
    passo(etapa, mao)
    for (const evento of etapa.eventos) {
      reage(evento, ids, this.calmo)
      if (evento.tipo !== 'soltou') this.liga.som(evento.tipo, evento.n)
    }
    etapa.eventos.length = 0
  }

  private andaJogo(p: Preparo, dt: number): void {
    const { etapa } = p
    this.maoDoTeclado(etapa, dt)
    this.sobra += dt
    while (this.sobra >= PASSO && !etapa.fim) {
      this.sobra -= PASSO
      this.umPasso(etapa, this.mao, p.ids)
    }
    this.liga.estado(etapa)
    if (!etapa.parada) this.mostraDica(etapa, dt)
    if (etapa.fim) this.fechaEtapa(p)
  }

  private mostraDica(etapa: Etapa, dt: number): void {
    const ha = (nome: string, vale: boolean): number => {
      const total = vale ? (this.dura.get(nome) ?? 0) + dt : 0
      this.dura.set(nome, total)
      return total
    }
    const conselho = this.mesa.dificuldade === 'dificil' ? null : conselhoDe(etapa, this.mao, ha)
    const dica = conselho ?? { texto: GESTOS[etapa.tipo].dica, perigo: false }
    const naTela = this.vista.dica
    // A dica calma fica pelo menos um segundo; o perigo passa na frente.
    const fica = naTela !== null && (naTela.texto === dica.texto || (etapa.t < this.dicaAte && !dica.perigo))
    if (fica && this.vista.comeco === null) return
    if (!fica) this.dicaAte = etapa.t + 1
    this.muda({ comeco: null, dica: fica ? naTela : dica })
  }

  private andaDemo(d: Demonstracao, dt: number): void {
    const { etapa, guia } = d
    guia.t += dt
    if (guia.espera > 0) {
      guia.espera -= dt
      this.sobra = 0
    } else {
      this.sobra += dt * CALMA_DA_DEMONSTRACAO[this.mesa.dificuldade]
      while (this.sobra >= PASSO && !etapa.fim && !(guia.espera > 0)) {
        this.sobra -= PASSO
        this.umPasso(etapa, agir(guia, etapa), d.ids)
      }
    }
    this.liga.estado(etapa)
    d.rastro.push({ x: guia.mao.x, y: guia.mao.y })
    if (d.rastro.length > PONTOS_DO_RASTRO) d.rastro.shift()
    if (guia.fala !== null && guia.t > guia.fala.ate) {
      guia.fala = null
      guia.alvo = null
    }
    if (guia.fala !== this.vista.legenda) this.muda({ legenda: guia.fala })
    if (!etapa.fim) return
    if (d.acabou === null) {
      d.acabou = guia.t
      this.liga.cala()
    }
    if (guia.t - d.acabou > RESPIRO_DA_DEMO_S) this.proximaDaDemo(d)
  }
}
