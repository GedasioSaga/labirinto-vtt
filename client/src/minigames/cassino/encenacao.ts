/**
 * A PUXADA EM CENA: do gesto ao último rolo parado, sem DOM nem relógio próprio (quem chama diz que horas são). O resultado já
 * veio decidido e pago; aqui só se mostra. Os rolos arrancam no gesto, antes de a resposta chegar: numa rede lenta eles correm
 * mais, e param no lugar certo quando ela chega.
 */
import { FRENTE_DA_MAQUINA, NOME_DO_SIMBOLO, type Giro, type MaquinaDoCassino, type Rodada, type SimboloDoCassino } from '../../regras/cassino/maquinas'
import { ASSENTAR_MS, ENTRE_GIROS_MS, GRATIS_LIGEIRO, paradasDosRolos, quaseOGrande, TESOURO_MS } from '../../regras/cassino/ritmo'
import { casaDoAlto, planejarParada, posicaoDoRolo, VOLTA, type PlanoDoRolo } from './movimento'

/** Depois de a resposta chegar atrasada, o mínimo que o primeiro rolo ainda corre: a freada precisa caber. */
const FOLGA_DA_RESPOSTA_MS = 420
/** Quando o rolo vira rastro depois do arranque, e quando volta a ser desenho: só o que vai parar aparece nítido. */
const VIRA_RASTRO_MS = 110
const NITIDO_ANTES_MS = 130
/** Quanto o rolo pode estar longe da parada quando a janela sorteada entra na fita, fora da vista. */
const CASAS_ESCONDIDAS = VOLTA - 5

export type EventoDaPuxada =
  | { tipo: 'parou'; rolo: number }
  /** Falta só o último rolo, e ele ainda pode dar o prêmio grande. `emMs` = quanto falta. */
  | { tipo: 'suspense'; emMs: number }
  | { tipo: 'rodada'; indice: number; rodada: Rodada }
  | { tipo: 'proxima'; indice: number }
  | { tipo: 'tesouro' }
  /** O prêmio grande está no vidro, e tudo para um instante antes da festa. */
  | { tipo: 'segura'; ms: number }
  | { tipo: 'fim' }

/** Tudo o que pode aparecer no vidro: o que paga, o curinga, o mapa e o baú. */
export function simbolosDaMaquina(maquina: MaquinaDoCassino): SimboloDoCassino[] {
  const { paga, curinga } = FRENTE_DA_MAQUINA[maquina]
  const pagam = Object.keys(paga).filter((nome): nome is SimboloDoCassino => Object.hasOwn(NOME_DO_SIMBOLO, nome))
  const outros: SimboloDoCassino[] = maquina === 'pirata' ? ['mapa', 'bau'] : []
  return [...pagam, ...(curinga === undefined ? [] : [curinga]), ...outros]
}

type Fase = 'parada' | 'correndo' | 'mostrando' | 'tesouro' | 'segurando'

export class PuxadaEmCena {
  fase: Fase = 'parada'
  /** A fita de cada rolo, como a tela a pinta. O que passa correndo é enfeite; o que para é do mestre. */
  readonly fitas: SimboloDoCassino[][]
  private rolos: PlanoDoRolo[]
  private comeco = 0
  private giro: Giro | null = null
  private pausaMs = 0
  private indice = 0
  private pararam = 0
  private postas = 0
  private avisouSuspense = false
  private ate = 0
  /** Apertou antes de a resposta chegar: os rolos param assim que ela vier. */
  private comPressa = false
  /** Apertou nos giros grátis: os que faltam correm no passo curto. */
  private ligeiro = false

  constructor(
    private readonly maquina: MaquinaDoCassino,
    janela: Rodada['janela'] | null,
    private readonly avisar: (evento: EventoDaPuxada) => void,
    enfeite: () => number = Math.random,
  ) {
    const { rolos } = FRENTE_DA_MAQUINA[maquina]
    const simbolos = simbolosDaMaquina(maquina)
    this.fitas = Array.from({ length: rolos }, () => Array.from({ length: VOLTA }, () => simbolos[Math.floor(enfeite() * simbolos.length)]))
    this.rolos = Array.from({ length: rolos }, () => ({ de: 0 }))
    if (janela !== null) janela.forEach((coluna, i) => coluna.forEach((simbolo, linha) => (this.fitas[i][linha] = simbolo)))
  }

  /** O gesto: os rolos arrancam já. */
  puxar(agora: number): void {
    if (this.fase !== 'parada') return
    this.giro = null
    this.indice = 0
    this.comPressa = false
    this.ligeiro = false
    this.arrancar(agora)
  }

  /** O mestre respondeu. `pausaMs` = o momento parado antes da festa, zero em quase toda puxada. */
  chegou(giro: Giro, agora: number, pausaMs = 0): void {
    if (this.fase !== 'correndo' || this.giro !== null) return
    this.giro = giro
    this.pausaMs = pausaMs
    this.planejar(agora)
    if (this.comPressa) this.apressar(agora)
  }

  /** Ela já mandou parar, e o mestre ainda não disse no quê. */
  get vaiPararAoChegar(): boolean {
    return this.fase === 'correndo' && this.giro === null && this.comPressa
  }

  /** O mestre recusou, não respondeu, ou a conexão caiu: os rolos param onde estavam. `false` = já sabem onde parar, e seguem. */
  desistir(): boolean {
    if (this.fase === 'parada') return true
    if (this.fase !== 'correndo' || this.giro !== null) return false
    this.rolos = this.rolos.map(({ de }) => ({ de }))
    this.fase = 'parada'
    return true
  }

  /** Apertou de novo com os rolos correndo: param todos agora, no que já estava decidido. Nos giros grátis, os que faltam também aceleram. */
  apressar(agora: number): void {
    if (this.fase === 'tesouro' || this.fase === 'mostrando' || this.fase === 'segurando') this.ate = agora
    if (this.fase === 'parada') return
    if (this.giro === null) {
      this.comPressa = true
      return
    }
    if (this.indice > 0) this.ligeiro = true
    if (this.fase !== 'correndo') return
    const t = agora - this.comeco
    this.porJanela(true)
    this.rolos = this.rolos.map((rolo) => (rolo.parada === undefined || rolo.parada.emMs <= t ? rolo : { ...rolo, parada: { ...rolo.parada, emMs: t } }))
  }

  /** Onde cada rolo está agora, em símbolos. `quieto` = movimento reduzido: ele espera onde estava e troca de lugar uma vez, ao parar. */
  posicoes(agora: number, quieto = false): number[] {
    const t = this.fase === 'correndo' ? agora - this.comeco : Infinity
    return this.rolos.map((rolo) => {
      if (t < Infinity && !quieto) return posicaoDoRolo(rolo, t)
      return rolo.parada !== undefined && t >= rolo.parada.emMs ? rolo.parada.em : rolo.de
    })
  }

  /** O rolo passa depressa demais para ler: a tela troca os símbolos pelo rastro até pouco antes de ele bater no lugar. */
  velocidadeAlta(rolo: number, agora: number): boolean {
    if (this.fase !== 'correndo') return false
    const t = agora - this.comeco
    return t > VIRA_RASTRO_MS && t < (this.rolos[rolo].parada?.emMs ?? Infinity) - NITIDO_ANTES_MS
  }

  /** Anda a cena até `agora` e avisa o que aconteceu. `false` = nada mais se mexe. */
  quadro(agora: number): boolean {
    if (this.fase === 'correndo') this.correr(agora - this.comeco)
    else if (this.fase !== 'parada' && agora >= this.ate) this.seguir(agora)
    return this.fase !== 'parada'
  }

  private arrancar(agora: number): void {
    this.fase = 'correndo'
    this.comeco = agora
    this.pararam = 0
    this.postas = 0
    this.avisouSuspense = false
    this.rolos = this.rolos.map((rolo) => ({ de: (rolo.parada?.em ?? rolo.de) % VOLTA }))
  }

  private planejar(agora: number): void {
    const rodada = this.giro?.rodadas[this.indice]
    if (rodada === undefined) return
    const quer = this.ligeiro ? this.rolos.map((_, i) => GRATIS_LIGEIRO.primeiroRoloMs + i * GRATIS_LIGEIRO.entreRolosMs) : paradasDosRolos(this.maquina, rodada)
    const atraso = Math.max(0, agora - this.comeco + FOLGA_DA_RESPOSTA_MS - quer[0])
    this.rolos = this.rolos.map(({ de }, i) => ({ de, parada: planejarParada(de, quer[i] + atraso) }))
  }

  /** A janela sorteada entra na fita quando o lugar dela já está fora da vista. */
  private porJanela(todas = false, t = 0): void {
    const janela = this.giro?.rodadas[this.indice]?.janela
    if (janela === undefined) return
    this.rolos.forEach((rolo, i) => {
      if (rolo.parada === undefined || (this.postas & (1 << i)) !== 0) return
      if (!todas && rolo.parada.em - posicaoDoRolo(rolo, t) > CASAS_ESCONDIDAS) return
      const alto = casaDoAlto(rolo.parada.em)
      janela[i].forEach((simbolo, linha) => (this.fitas[i][(alto + linha) % VOLTA] = simbolo))
      this.postas |= 1 << i
    })
  }

  private correr(t: number): void {
    this.porJanela(false, t)
    while (this.pararam < this.rolos.length && t >= (this.rolos[this.pararam].parada?.emMs ?? Infinity)) {
      this.avisar({ tipo: 'parou', rolo: this.pararam })
      this.pararam++
    }
    const ultima = this.rolos[this.rolos.length - 1].parada?.emMs ?? Infinity
    const rodada = this.giro?.rodadas[this.indice]
    if (rodada === undefined) return
    if (!this.avisouSuspense && !this.ligeiro && this.pararam === this.rolos.length - 1 && quaseOGrande(this.maquina, rodada)) {
      this.avisouSuspense = true
      this.avisar({ tipo: 'suspense', emMs: ultima - t })
    }
    if (t < ultima + ASSENTAR_MS) return
    this.avisar({ tipo: 'rodada', indice: this.indice, rodada })
    this.fase = 'mostrando'
    const espera = this.ligeiro ? GRATIS_LIGEIRO.entreGirosMs : ENTRE_GIROS_MS
    this.ate = this.comeco + t + (this.indice < (this.giro?.rodadas.length ?? 0) - 1 ? espera : 0)
  }

  private seguir(agora: number): void {
    if (this.fase === 'mostrando' && this.giro !== null && this.indice < this.giro.rodadas.length - 1) {
      this.indice++
      this.avisar({ tipo: 'proxima', indice: this.indice })
      this.arrancar(agora)
      this.planejar(agora)
      return
    }
    if (this.fase === 'mostrando' && this.giro?.tesouro !== undefined) {
      this.fase = 'tesouro'
      this.ate = agora + TESOURO_MS
      this.avisar({ tipo: 'tesouro' })
      return
    }
    if (this.fase !== 'segurando' && this.pausaMs > 0) {
      this.fase = 'segurando'
      this.ate = agora + this.pausaMs
      this.avisar({ tipo: 'segura', ms: this.pausaMs })
      return
    }
    this.fase = 'parada'
    this.avisar({ tipo: 'fim' })
  }
}
