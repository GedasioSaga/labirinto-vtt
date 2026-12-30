import { AGUA, etapasDaMistura, INGREDIENTES_MAX, misturaPronta, type FrascoNaTela, type GestoDaPlanta, type IngredienteNaMesa, type OQuePreparar } from '../../../regras/alquimia/bancadaLivre'
import { descreverEfeito, enfraquecer, ingredientesDaEtapa, listaEscrita, PUREZA_DA_BOA, qualidadeDe, receitaDe, type QualidadeDoFrasco } from '../../../regras/alquimia/preparo'
import { ingredienteDe, INGREDIENTES, receitaPeloId, type EtapaDoPreparo, type GestoDoPreparo, type ReceitaDaAlquimia } from '../../../regras/alquimia/tabela'
import { comeca, desenhar, desenharNascimento, H, limpar, LUGARES, mostra, nascer, reage, temposDe, W, type FrascoNascendo } from '../arte'
import { agir, criarGuia, ensaiar, type FalaDoGuia, type Guia } from '../guia'
import { criarEtapa, limitar, PASSO, passo, sementeDoTexto, TIGELA, type Entrada, type Etapa } from '../sim'
import type { SomDaBancada } from '../som'
import { CALMA_DA_DEMONSTRACAO, conselhoDe, GESTOS, licaoDe, manchasDe, notaNoFio, PALAVRA, type Conselho, type Tom } from '../textos'
import type { DificuldadeAlquimia } from '../tipos'

/**
 * O MOTOR DA BANCADA: a fase de agora, a mão, o relógio e o "Ver como é". A tela (`AlquimiaOverlay.tsx`) só mostra a `vista` e
 * repassa o que a pessoa faz. Porte do protótipo aprovado pelo dono (23/12/2026); o que mudou é de quem é a última palavra: o
 * preparo só abre com o número do mestre, e o frasco só aparece quando o mestre o entrega.
 *
 * NA MESA LIVRE (25/12/2026) quem está no prato escolhe o próprio gesto, e o motor não sabe o que vai sair: monta as etapas do que foi
 * posto e espera o frasco, como na outra.
 */

/** `pedindo` e `esperando`: a pergunta foi ao mestre, e a resposta ainda não voltou. `nascendo`: o frasco enche, na mesa Livre. */
export type FaseDaBancada = 'bancada' | 'pedindo' | 'jogo' | 'fim' | 'esperando' | 'demo' | 'nascendo' | 'resultado'

export interface PainelDaBancada {
  /** A etapa falhou, a demonstração acabou, ou o Lobby não guardou o frasco. */
  tipo: 'falhou' | 'assim' | 'recusado'
  tom: Tom
  titulo: string
  texto: string
}

/** O que o "Preparar" faria com o que está nos pratos. `pede` nulo = só para mostrar os gestos ("Ver como é" na mesa vazia). */
export interface PlanoDoPreparo {
  pede: OQuePreparar | null
  preparo: readonly EtapaDoPreparo[]
  ingredientes: readonly string[]
  receita: ReceitaDaAlquimia | null
}

export interface ResultadoDaBancada {
  /** Na mesa de receitas; na Livre vem `livre`, o que o mestre contou. */
  receita: ReceitaDaAlquimia | null
  livre: FrascoNaTela | null
  ingredientes: readonly string[]
  qualidade: QualidadeDoFrasco
  pureza: number
  frascos: number
}

/** Tudo o que a tela mostra fora do quadro. Imutável: mudou, é outro objeto. */
export interface VistaDaBancada {
  fase: FaseDaBancada
  pratos: readonly (string | null)[]
  /** Mesa Livre: o gesto escolhido para cada planta. Fica lembrado quando ela sai do prato e volta. */
  gestos: Readonly<Record<string, GestoDaPlanta>>
  /** O preparo ou a demonstração de agora; na bancada, o que os pratos formam. */
  plano: PlanoDoPreparo | null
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
  preparar(oQue: OQuePreparar): boolean
  /** Manda as notas ao mestre. */
  terminar(notas: readonly number[]): boolean
  som(tipo: SomDaBancada, seguidos?: number): void
  estado(etapa: Etapa): void
  cala(): void
}

/** O que muda do lado de fora: a mochila e o que o mestre configurou nesta mesa. */
export interface MesaDaBancada {
  livre: boolean
  receitas: readonly ReceitaDaAlquimia[]
  dificuldade: DificuldadeAlquimia
  /** Quantos de cada ingrediente há na mochila. */
  tem: Readonly<Record<string, number>>
}

interface Preparo {
  id: string
  plano: PlanoDoPreparo
  i: number
  ids: readonly string[]
  notas: number[]
  /** Quantas etapas já abriram: "Tentar de novo" sorteia outra partida. */
  aberturas: number
  etapa: Etapa
}

interface Demonstracao {
  plano: PlanoDoPreparo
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

const daReceita = (receita: ReceitaDaAlquimia): PlanoDoPreparo => ({ pede: { receita: receita.id }, preparo: receita.preparo, ingredientes: receita.ingredientes, receita })
const daMistura = (mistura: IngredienteNaMesa[]): PlanoDoPreparo => ({ pede: { mistura }, preparo: etapasDaMistura(mistura), ingredientes: mistura.map(({ id }) => id), receita: null })
export const nomeDoIngrediente = (id: string): string => ingredienteDe(id)?.nome ?? id
const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)
export const efeitoDoFrasco = (receita: ReceitaDaAlquimia, fraca: boolean): string => descreverEfeito(fraca ? enfraquecer(receita.mecanica) : receita.mecanica)

export class MotorDaBancada {
  private vistaDeAgora: VistaDaBancada
  private readonly ouvintes = new Set<() => void>()
  private preparo: Preparo | null = null
  private demo: Demonstracao | null = null
  /** O frasco que está enchendo ou que acabou de encher; some ao voltar à bancada. */
  private nascendo: FrascoNascendo | null = null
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
    const primeira = mesa.livre ? undefined : mesa.receitas.find((receita) => this.faltaDe(receita.ingredientes).length === 0)
    this.vistaDeAgora = {
      fase: 'bancada', pratos: this.cheios(primeira?.ingredientes ?? []), gestos: {}, plano: primeira === undefined ? null : daReceita(primeira), etapa: null, notas: [], comeco: null, dica: null, legenda: null,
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
  comecar(id: string, { receita: receitaId, mistura }: { receita?: string; mistura?: IngredienteNaMesa[] }): void {
    const receita = receitaId === undefined ? null : receitaPeloId(receitaId)
    const plano = mistura !== undefined ? daMistura(mistura) : receita === null ? null : daReceita(receita)
    if (this.vista.fase !== 'pedindo' || plano === null) return
    this.abreEtapa({ id, plano, i: 0, notas: [], aberturas: 0 })
  }

  /** O frasco (ou a borra) chegou, com a mochila já mudada. */
  saiu({ receita: receitaId, livre = null, qualidade, pureza, frascos }: { receita?: string; livre?: FrascoNaTela | null; qualidade: QualidadeDoFrasco; pureza: number; frascos: number }): void {
    const receita = receitaId === undefined ? null : receitaPeloId(receitaId)
    if (receita === null && livre === null) return
    const { pratos } = this.vista
    const ingredientes = receita?.ingredientes ?? pratos.filter((id) => id !== null)
    const resultado: ResultadoDaBancada = { receita, livre, ingredientes, qualidade, pureza, frascos }
    if (livre === null) {
      this.fecha({ fase: 'resultado', pratos: this.cheios(ingredientes), resultado })
      return this.liga.som(qualidade)
    }
    this.fecha({ fase: 'nascendo', pratos, resultado })
    this.nascendo = nascer(livre, ingredientes, frascos)
    // O nome tem hora marcada no relógio da página, e não no do desenho: a aba escondida não pinta, e a tela não pode ficar presa.
    const { enche, pronto } = temposDe(livre.nova === true, this.calmo)
    if (!this.calmo) this.liga.som(livre.nova === true ? 'encheNovo' : 'enche', pronto - enche)
    this.relogio = window.setTimeout(() => this.mostraONome(), pronto * 1000)
  }

  /** O frasco encheu (ou ela não quis esperar): o nome e o efeito aparecem. */
  mostraONome(): void {
    const { fase, resultado } = this.vista
    if (fase !== 'nascendo' || this.nascendo === null || resultado?.livre == null) return
    if (this.relogio !== null) window.clearTimeout(this.relogio)
    const { livre, qualidade } = resultado
    this.nascendo.t = Math.max(this.nascendo.t, temposDe(livre.nova === true, this.calmo).pronto)
    this.muda({ fase: 'resultado' })
    this.liga.som(livre.tipo === 'ruim' ? 'borra' : livre.tipo === 'estranho' ? 'estranho' : qualidade)
    if (livre.nova === true && livre.tipo !== 'ruim') this.liga.som('achou')
  }

  /** O mestre recusou, ou a conexão caiu no meio: volta à bancada, e nada foi gasto. */
  volteiSemNada(motivo: string): void {
    if (this.vista.resultado !== null || (this.vista.fase === 'demo' && this.demo?.daEtapa !== true)) return
    this.fecha({ aviso: { texto: motivo, forte: true } })
  }

  /** O Lobby não aceitou a ficha com o frasco: o preparo jogado fica à espera, e `segue` manda as mesmas notas. `false` = não havia preparo jogado. */
  naoGuardou(motivo: string): boolean {
    if (this.preparo === null || this.vista.fase !== 'esperando') return false
    this.muda({ fase: 'fim', aviso: SEM_AVISO, painel: { tipo: 'recusado', tom: 'ruim', titulo: 'O frasco não foi guardado', texto: motivo } })
    return true
  }

  // ─── A bancada ────────────────────────────────────────────────────────────

  private tem(id: string): boolean {
    return (this.mesa.tem[id] ?? 0) > 0
  }
  private faltaDe(ingredientes: readonly string[]): string[] {
    return ingredientes.filter((id) => !this.tem(id))
  }
  /** Os pratos desta mesa, com isto posto. */
  private cheios(ids: readonly string[]): (string | null)[] {
    return LUGARES[this.modo].pires.map((_, i) => ids[i] ?? null)
  }
  private get modo(): 'livre' | 'receitas' {
    return this.mesa.livre ? 'livre' : 'receitas'
  }
  /** O que os pratos formam: a receita deles ou, na Livre, a mistura com todo gesto escolhido. */
  private planoDe(pratos: readonly (string | null)[], gestos: VistaDaBancada['gestos'] = this.vistaDeAgora.gestos): PlanoDoPreparo | null {
    const ids = pratos.filter((id) => id !== null)
    if (!this.mesa.livre) {
      const receita = receitaDe(ids)
      return receita === null ? null : daReceita(receita)
    }
    const mistura = ids.map((id): IngredienteNaMesa => ({ id, gesto: id === AGUA ? null : (gestos[id] ?? null) }))
    return misturaPronta(mistura) ? daMistura(mistura) : null
  }
  private avisaQueFalta(ids: readonly string[]): void {
    this.muda({ aviso: { texto: `Falta ${listaEscrita(ids.map(nomeDoIngrediente))} na mochila.`, forte: false } })
  }

  private poePratos(pratos: readonly (string | null)[], barulho: SomDaBancada): void {
    this.muda({ pratos, plano: this.planoDe(pratos), aviso: SEM_AVISO })
    this.liga.som(barulho)
  }

  /** `onde` = o prato em que ela soltou; sem ele, o primeiro vazio. */
  poe(id: string, onde: number | null = null): void {
    const { fase, pratos } = this.vista
    if (fase !== 'bancada') return
    if (!this.tem(id)) return this.avisaQueFalta([id])
    let i = onde ?? pratos.indexOf(null)
    if (i < 0 && this.mesa.livre) return this.muda({ aviso: { texto: `A mesa leva ${INGREDIENTES_MAX} coisas. Tire uma, ou arraste por cima dela.`, forte: false } })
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

  /** Mesa Livre: como esta planta vai ser trabalhada. */
  escolheGesto(id: string, gesto: GestoDaPlanta): void {
    const { fase, pratos, gestos: antes } = this.vista
    if (fase !== 'bancada') return
    const gestos = { ...antes, [id]: gesto }
    this.muda({ gestos, plano: this.planoDe(pratos, gestos), aviso: SEM_AVISO })
    this.liga.som('pega')
  }

  /** Do livro ou do caderno para os pratos, com os gestos da página. */
  poeNaMesa(ingredientes: readonly string[], receita: readonly IngredienteNaMesa[] = []): void {
    if (this.vista.resultado !== null) this.volta()
    if (this.vista.fase !== 'bancada') return this.muda({ aviso: { texto: 'Termine ou largue o preparo antes.', forte: false } })
    const falta = this.faltaDe(ingredientes)
    if (falta.length > 0) return this.avisaQueFalta(falta)
    this.muda({ gestos: { ...this.vista.gestos, ...Object.fromEntries(receita.flatMap(({ id, gesto }) => (gesto === null ? [] : [[id, gesto]]))) } })
    this.poePratos(this.cheios(ingredientes), 'poe')
  }

  // ─── O preparo ────────────────────────────────────────────────────────────

  prepara(): void {
    const { fase, plano } = this.vista
    if (fase !== 'bancada' || plano === null || plano.pede === null) return
    const falta = this.faltaDe(plano.ingredientes)
    if (falta.length > 0) return this.avisaQueFalta(falta)
    this.muda({ fase: 'pedindo', aviso: SEM_AVISO })
    if (!this.liga.preparar(plano.pede)) this.volteiSemNada(SEM_CONEXAO)
  }

  /** Toda etapa abre parada: a mão mexe à vontade, e nada corre até ela apertar. */
  private abreEtapa(de: Omit<Preparo, 'ids' | 'etapa'>): void {
    const [gesto] = de.plano.preparo[de.i]
    const aberturas = de.aberturas + 1
    const ids = ingredientesDaEtapa(de.plano, de.i)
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
      fase: 'jogo', plano: de.plano, etapa: de.i, notas: this.preparo.notas, comeco: { gesto, pede: GESTOS[gesto].comeca }, dica: null, legenda: null, carimbo: null,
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
    if (p.i + 1 < p.plano.preparo.length) return this.abreEtapa({ ...p, i: p.i + 1 })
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
    this.nascendo = null
    if (this.relogio !== null) window.clearTimeout(this.relogio)
    this.mao.aperta = false
    limpar()
    this.muda({
      fase: 'bancada', etapa: null, notas: [], comeco: null, dica: null, legenda: null, carimbo: null, painel: null, aviso: SEM_AVISO, demo: null, resultado: null,
      plano: this.planoDe(this.vista.pratos), ...parte,
    })
  }

  /** Do resultado à bancada: o que acabou sai do prato. */
  volta(): void {
    const pratos = this.vista.pratos.map((id) => (id !== null && this.tem(id) ? id : null))
    this.fecha({ pratos, plano: this.planoDe(pratos) })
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
    const plano = p?.plano ?? this.vista.plano ?? this.planoDeExemplo()
    if (plano !== null) this.abreDemo({ plano, lista: p === null ? plano.preparo.map((_, i) => i) : [p.i], k: 0, daEtapa: p !== null })
  }

  /** Sem nada pronto nos pratos: a primeira receita ou, na Livre, os quatro gestos com o que está na mochila. */
  private planoDeExemplo(): PlanoDoPreparo | null {
    if (!this.mesa.livre) {
      const receita = this.mesa.receitas.at(0)
      return receita === undefined ? null : daReceita(receita)
    }
    const plantas = INGREDIENTES.filter(({ id }) => id !== AGUA).sort((a, b) => Number(this.tem(b.id)) - Number(this.tem(a.id))).slice(0, INGREDIENTES_MAX).map(({ id }) => id)
    const [a, b, c] = plantas
    return { pede: null, preparo: [['moer', a], ['extrair', b], ['ferver', c, AGUA], ['misturar']], ingredientes: plantas, receita: null }
  }

  private abreDemo(de: Pick<Demonstracao, 'plano' | 'lista' | 'k' | 'daEtapa'>): void {
    const i = de.lista[de.k]
    const [gesto] = de.plano.preparo[i]
    const ids = ingredientesDaEtapa(de.plano, i)
    const { dificuldade } = this.mesa
    const etapa = criarEtapa(gesto, dificuldade, ensaiar(gesto, dificuldade))
    etapa.parada = true
    this.demo = { ...de, ids, etapa, guia: criarGuia(), rastro: [], parou: false, acabou: null }
    this.liga.cala()
    this.mao.aperta = false
    this.sobra = 0
    comeca(gesto, this.escala)
    this.muda({
      fase: 'demo', plano: de.plano, etapa: i, comeco: null, carimbo: null, legenda: null, painel: null, aviso: SEM_AVISO, resultado: null,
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
    if (d.plano.pede === null) return this.fecha()
    this.fecha({ pratos: this.cheios(d.plano.ingredientes), plano: d.plano })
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
    else if (fase === 'nascendo') this.mostraONome()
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
    if (this.vista.fase === 'nascendo' && (tecla === 'Enter' || tecla === ' ')) {
      this.mostraONome()
      return true
    }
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

  get livre(): boolean {
    return this.mesa.livre
  }

  get escalaDoFundo(): number {
    return this.escala
  }

  quadro(agora: number, c: CanvasRenderingContext2D): void {
    const dt = Math.min(0.1, Math.max(0, (agora - this.antes) / 1000))
    this.antes = agora
    if (this.nascendo !== null) return this.andaNascimento(this.nascendo, dt, c)
    if (this.vista.fase === 'jogo' && this.preparo !== null) this.andaJogo(this.preparo, dt)
    else if (this.demo !== null && !this.demo.parou) this.andaDemo(this.demo, dt)
    else if (!this.pede && this.vista.fase !== 'fim') return
    this.pede = false
    c.setTransform(this.k, 0, 0, this.k, 0, 0)
    const cena = this.demo ?? this.preparo
    desenhar(c, cena, { bancada: this.modo, calmo: this.calmo, dt, escala: this.escala })
    if (this.demo !== null) mostra(c, this.demo.guia.mao, this.demo.rastro, this.demo.guia.alvo, this.demo.guia.t, this.calmo)
  }

  /** O frasco enche e solta a última fumaça; daí em diante a tela para de pintar. */
  private andaNascimento(nascendo: FrascoNascendo, dt: number, c: CanvasRenderingContext2D): void {
    const { pronto, fim } = temposDe(nascendo.frasco.nova === true, this.calmo)
    const parado = nascendo.t >= fim
    if (parado && !this.pede) return
    if (nascendo.formas !== null && !parado) {
      // Espera o nome no fim do enchimento: o desenho não passa na frente do relógio que o mostra.
      const teto = this.vista.fase === 'nascendo' ? pronto : fim
      nascendo.t = Math.min(teto, nascendo.t + dt)
      this.pede = false
    }
    c.setTransform(this.k, 0, 0, this.k, 0, 0)
    desenharNascimento(c, nascendo, { calmo: this.calmo, escala: this.escala })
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
