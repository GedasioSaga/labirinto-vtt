import { Container, Graphics, type Ticker } from 'pixi.js'
import { rotationToRadians } from '../../lib/itemTransform'
import { aberturaEm, acompanharPassagens, criarRastroDasPassagens, type JeitoDaFolha } from '../../lib/abreEFecha/movimento'
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import { saiComTextura } from '../../lib/mobilia/desenhoDoMovel'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { tocarPassagem } from '../../puzzles/passagem/somDaPassagem'
import { parDaPassagem, somDaPassagem } from '../../regras/abreEFecha/estado'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import { ehPlaca, feitioDaPlaca, placaApertada, versaoDaPlaca } from '../../regras/placa/estado'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { moduloDosMoveisCarregado } from '../drawPropSilhouettes'
import { tintaDoDesgaste } from '../moveis/tintaDoDesgaste'
import { comoNoPasso } from './comoNoPasso'

/**
 * A FOLHA QUE ANDA (ideia 8, 26/12/2026): enquanto a grade sobe, a porta gira ou a grade corre de lado, o objeto sai no desenho de todos sem a folha
 * (`comoNoPasso`), e a folha sai aqui, num nó por cima, com a imagem do mesmo raster. Por quadro só mudam posição e giro. Parou, o
 * nó some e a peça volta a ser a imagem inteira da versão dela. O mesmo módulo serve o editor e a página da jogadora.
 */

/**
 * Px de protótipo por casa, e as medidas dos desenhos (`texturas/meioTermo/moveis/`), para o nó casar com a imagem. Copiadas de lá, e não
 * importadas: aquela pasta só carrega quando o mapa tem móvel com textura.
 */
const PROTO = 56
/** O tanto que o desenho cresce com o menor lado da pegada: `casas` é a pegada de partida; preso entre 0,8 e 1,5 onde o desenho prende. */
const escalaDoDesenho = (w: number, h: number, casas = 1): number => Math.min(w, h) / (PROTO * casas)
const escalaPresa = (w: number, h: number): number => Math.min(1.5, Math.max(0.8, escalaDoDesenho(w, h)))
/** A meia largura da linha de barras da grade de corredor e a beira de dentro do batente dela. */
const linhaDaGrade = (w: number): { readonly xb: number; readonly beira: number } => ({ xb: w / 2 - 3.2, beira: w / 2 - 6 })
type DesenhoDaFolha =
  | { readonly jeito: 'sobe'; /** A beira de onde a folha sai e até onde vai, em casas do meio da peça. */ readonly beira: number; readonly fim: number; readonly meiaLargura: number; /** A fenda onde a cabeça da grade aparece quando ela está em cima. */ readonly fenda: { readonly y: number; readonly h: number } }
  | { readonly jeito: 'gira'; /** Onde está a dobradiça, a partir do meio da peça, na pegada de `w` por `h` px de protótipo. */ readonly eixo: (w: number, h: number) => readonly [number, number]; readonly giro: number }
  | {
      readonly jeito: 'ponte' | 'cancela'
      /** Onde ela dobra, a partir do meio da peça e ao comprido, em px de protótipo. */
      readonly dobra: (comprido: number) => number
      /** Quanto sobra do comprimento dela em pé, vista do alto: o do desenho em pé, para a troca não pular. */
      readonly emPe: number
      /** Em pé é aberta (a cancela) ou fechada (a ponte)? */
      readonly aberta: boolean
    }
  | { readonly jeito: 'afunda' }
  | { readonly jeito: 'corre'; /** Quanto a folha anda para a esquerda, e o vão em que ela aparece, em px de protótipo. */ readonly percurso: (w: number) => number; readonly beira: (w: number) => number }

const GRAUS = Math.PI / 180

const FOLHAS: Readonly<Partial<Record<TipoMobilia, DesenhoDaFolha>>> = {
  portaoComGradeLevadica: { jeito: 'sobe', beira: 0.5, fim: 0.95, meiaLargura: 0.44, fenda: { y: 0.232, h: 0.034 } },
  jaulaDeChao: { jeito: 'gira', eixo: (w, h) => [2.6 - w / 2, h / 2 - 2.6], giro: 105 * GRAUS },
  gaiolaSuspensa: { jeito: 'gira', eixo: (w, h) => [0.1 * w - 6.6 * escalaPresa(w, h), 16 * escalaPresa(w, h) - 0.1 * h], giro: 165 * GRAUS },
  celaComGrade: { jeito: 'gira', eixo: (w, h) => [-20.16 * escalaDoDesenho(w, h, 2), h / 2 - 5 * escalaDoDesenho(w, h, 2)], giro: -100 * GRAUS },
  // Porta de correr: anda a largura dela, 0,92 da meia peça, e some atrás da metade parada (`celaModerna.ts`).
  celaModerna: { jeito: 'corre', percurso: (w) => 0.46 * w, beira: (w) => w / 2 },
  // A laje anda a largura dela para a esquerda, pela frente da rocha (`PERCURSO_DA_LAJE`, em `portaoDeRocha.ts`).
  portaoDeRocha: { jeito: 'corre', percurso: (w) => 0.46 * w, beira: (w) => w / 2 },
  // A folha corre no trilho da frente e some dentro do muro (`PERCURSO`, em `basePorFora/patio.ts`).
  portaoDaBase: { jeito: 'corre', percurso: (w) => 0.46 * w, beira: (w) => w / 2 },
  // A folha some dentro do maciço da esquerda (`PERCURSO`, em `frostpunk/portao.ts`).
  portaoDeEngrenagem: { jeito: 'corre', percurso: (w) => 0.44 * w, beira: (w) => w / 2 },
  portaoDeJaula: { jeito: 'gira', eixo: (w, h) => [6.7 * escalaPresa(w, h) - w / 2, 4.2 * escalaPresa(w, h) - h / 2], giro: 84 * GRAUS },
  gradeDeCorredor: {
    jeito: 'corre',
    // A última barra para no lugar da primeira: é o que o desenho da aberta mostra.
    percurso: (w) => {
      const { xb } = linhaDaGrade(w)
      const vaos = Math.max(3, Math.round((xb * 2) / 7))
      return ((vaos - 2) * xb * 2) / vaos
    },
    beira: (w) => linhaDaGrade(w).beira,
  },
  cancelaListrada: { jeito: 'cancela', dobra: (comprido) => Math.min(PROTO / 2 - comprido / 2, 0), emPe: 0.15, aberta: true },
  ponteLevadica: { jeito: 'ponte', dobra: (comprido) => 7.2 - comprido / 2, emPe: 0.13, aberta: false },
  placaDePressao: { jeito: 'afunda' },
}

/**
 * A PLACA QUE AFUNDA (29/12/2026): o desenho de todos já mostra o estado novo; aqui o de antes some por cima, encolhendo um nada dentro da
 * moldura, que fica parada. As frações do menor lado são as do desenho (`placaDePressao.ts`): a meia placa com a fresta, e o losango.
 */
const PLACA_ENCOLHE = 0.06
const MEIA_PLACA_NA_TELA = 0.336
const LOSANGO_NA_TELA = MEIA_PLACA_NA_TELA * 0.74 * Math.SQRT2

/** O ferro da cabeça da grade na fenda: a cor média do PREGO no desenho dela erguida. */
const FERRO_DA_CABECA = 0x5d5f66

interface NoDaFolha {
  readonly no: Container
  readonly mascara: Graphics
  readonly pivo: Container
  readonly corpo: Container
  readonly desenho: Graphics
  readonly cabeca: Graphics
  /** Px de protótipo por px de mundo da imagem colada, na largura e na altura do objeto: a dobradiça sai dela. */
  escalaDaImagem: { readonly x: number; readonly y: number }
  prop: Prop
}

export interface TelaDasPassagens {
  readonly escala: number
  readonly resolucao: number
  readonly vistaDosMoveis: MapData['vistaDosMoveis']
  readonly alfa?: (prop: Prop) => number
}

export interface PassagensAndando {
  /** Compara a vista nova com a de antes, toca o som de quem mudou e devolve quem anda agora. */
  acompanhar(props: readonly Prop[], mapaId: string, animar: boolean, vistaDosMoveis: MapData['vistaDosMoveis']): ReadonlySet<string>
  /** Põe a folha de cada peça que anda no nó de `pai`, já na pose deste instante. */
  desenhar(props: readonly Prop[], pai: (prop: Prop) => Container, tela: TelaDasPassagens): void
  /** A folha desta peça está andando agora? */
  anda(id: string): boolean
  destruir(): void
}

const NINGUEM: ReadonlySet<string> = new Set()

export function criarPassagensAndando(opcoes: { ticker: Pick<Ticker, 'add' | 'remove'>; aoParar: () => void; agora?: () => number }): PassagensAndando {
  const agora = opcoes.agora ?? (() => performance.now())
  const rastro = criarRastroDasPassagens()
  const nos = new Map<string, NoDaFolha>()
  let noRelogio = false

  function soltarNo(id: string): void {
    const no = nos.get(id)
    if (no === undefined) return
    nos.delete(id)
    if (!no.no.destroyed) no.no.destroy({ children: true })
  }

  function posar({ prop, pivo, cabeca, escalaDaImagem }: NoDaFolha): void {
    const m = rastro.andando.get(prop.id)
    const folha = prop.mobilia === undefined ? undefined : FOLHAS[prop.mobilia]
    const peca = pecaQueAbre(prop.mobilia)
    if (m === undefined || folha === undefined) return
    const abertura = aberturaEm(m, agora())
    if (folha.jeito === 'afunda') {
      pivo.scale.set(1 - PLACA_ENCOLHE * abertura)
      pivo.alpha = m.abrir ? 1 - abertura : abertura
      return
    }
    if (peca === undefined) return
    if (folha.jeito === 'corre') {
      pivo.position.set(-folha.percurso(prop.width / escalaDaImagem.x) * escalaDaImagem.x * abertura, 0)
      return
    }
    // Pelo campo, e não pelo `jeito`: a ponte e a cancela dividem a mesma linha do tipo, e comparar um jeito de cada vez não a descarta.
    if ('dobra' in folha) {
      // De pé, só o comprimento encolhe: é a sombra do giro no plano de quem olha do alto.
      const deitada = prop.width >= prop.height
      const escala = deitada ? escalaDaImagem.x : escalaDaImagem.y
      const onde = folha.dobra(Math.max(prop.width, prop.height) / escala) * escala
      const encolhe = Math.cos((folha.aberta ? abertura : 1 - abertura) * Math.acos(folha.emPe))
      pivo.pivot.set(deitada ? onde : 0, deitada ? 0 : onde)
      pivo.position.copyFrom(pivo.pivot)
      pivo.scale.set(deitada ? encolhe : 1, deitada ? 1 : encolhe)
      return
    }
    if (folha.jeito === 'gira') {
      const [x, y] = folha.eixo(prop.width / escalaDaImagem.x, prop.height / escalaDaImagem.y)
      pivo.pivot.set(x * escalaDaImagem.x, y * escalaDaImagem.y)
      pivo.position.copyFrom(pivo.pivot)
      pivo.rotation = folha.giro * abertura
      return
    }
    pivo.position.set(0, (-(folha.fim - folha.beira) * abertura * prop.height) / peca.altura)
    // A cabeça da grade aponta na fenda do alto quando a folha acaba de subir.
    cabeca.alpha = Math.min(1, Math.max(0, (abertura - 0.72) / 0.2))
  }

  const quadro = (): void => {
    const t = agora()
    const pararam = [...rastro.andando].filter(([, m]) => t - m.inicio >= m.ms).map(([id]) => id)
    for (const id of pararam) rastro.andando.delete(id)
    for (const no of nos.values()) posar(no)
    if (rastro.andando.size === 0 && noRelogio) {
      opcoes.ticker.remove(quadro)
      noRelogio = false
    }
    // O desenho de todos põe a peça inteira de volta antes de o nó sair: sem isso, um quadro sem folha.
    if (pararam.length > 0) {
      opcoes.aoParar()
      for (const id of pararam) soltarNo(id)
    }
  }

  function criarNo(prop: Prop): NoDaFolha {
    const no = new Container()
    no.label = `passagem:${prop.id}`
    no.eventMode = 'none'
    const mascara = new Graphics()
    const pivo = new Container()
    const corpo = new Container()
    const desenho = new Graphics()
    const cabeca = new Graphics()
    cabeca.alpha = 0
    desenho.once('destroyed', () => moduloDosMoveisCarregado()?.rasterDosMoveis().soltarDono(desenho))
    corpo.addChild(desenho)
    pivo.addChild(corpo)
    no.addChild(cabeca, pivo, mascara)
    return { no, mascara, pivo, corpo, desenho, cabeca, escalaDaImagem: { x: 1, y: 1 }, prop }
  }

  /** A beira do vão esconde o que da grade já subiu, e o batente, o que já correu para dentro dele; a porta que gira não tem máscara. */
  function recortar({ prop, mascara, pivo, cabeca, escalaDaImagem }: NoDaFolha): void {
    const folha = prop.mobilia === undefined ? undefined : FOLHAS[prop.mobilia]
    const peca = pecaQueAbre(prop.mobilia)
    mascara.clear()
    cabeca.clear()
    if (folha?.jeito === 'afunda') {
      const lado = Math.min(prop.width, prop.height)
      const [r, l] = [MEIA_PLACA_NA_TELA * lado, LOSANGO_NA_TELA * lado]
      mascara.visible = true
      if (feitioDaPlaca(prop).id === 'losango') mascara.poly([0, -l, l, 0, 0, l, -l, 0]).fill(0xffffff)
      else mascara.rect(-r, -r, r * 2, r * 2).fill(0xffffff)
      pivo.mask = mascara
      return
    }
    if (folha?.jeito === 'corre') {
      const beira = folha.beira(prop.width / escalaDaImagem.x) * escalaDaImagem.x
      mascara.visible = true
      mascara.rect(-beira, -prop.height, beira * 2, prop.height * 2).fill(0xffffff)
      pivo.mask = mascara
      return
    }
    if (folha?.jeito !== 'sobe' || peca === undefined) {
      pivo.mask = null
      mascara.visible = false
      return
    }
    const [cx, cy] = [prop.width / peca.largura, prop.height / peca.altura]
    mascara.visible = true
    mascara.rect(-(folha.meiaLargura + 0.2) * cx, folha.beira * cy, (folha.meiaLargura + 0.2) * 2 * cx, (folha.fim - folha.beira + 0.3) * cy).fill(0xffffff)
    pivo.mask = mascara
    cabeca.rect(-(folha.meiaLargura - 0.04) * cx, (folha.fenda.y - folha.fenda.h / 2) * cy, (folha.meiaLargura - 0.04) * 2 * cx, folha.fenda.h * cy).fill(FERRO_DA_CABECA)
  }

  function pintar(no: NoDaFolha, tela: TelaDasPassagens): void {
    const modulo = moduloDosMoveisCarregado()
    if (modulo === null || no.desenho.destroyed) return
    const raster = modulo.rasterDosMoveis()
    const { prop, desenho, corpo } = no
    raster.abrirPassada(desenho, () => {
      if (desenho.destroyed || nos.get(prop.id) !== no) return
      pintar(no, tela)
      recortar(no)
      posar(no)
    })
    try {
      const mostrar = (ehPlaca(prop)
        ? raster.imagemParaDesenhar({ ...prop, mobiliaVersao: versaoDaPlaca(prop, !placaApertada(prop)) }, tela.escala, tela.resolucao)
        : raster.imagemParaDesenhar(comoNoPasso(prop), tela.escala, tela.resolucao, undefined, undefined, 'peca:0')
      )?.mostrar ?? null
      desenho.clear()
      if (mostrar === null) return
      raster.marcarColada(mostrar)
      no.escalaDaImagem = { x: prop.width / (mostrar.casasW * PROTO), y: prop.height / (mostrar.casasH * PROTO) }
      const tinta = tintaDoDesgaste(prop)
      for (const ladrilho of mostrar.ladrilhos) {
        const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
        desenho.texture(ladrilho.textura, tinta, r.x, r.y, r.w, r.h)
      }
      // O quarto de volta que a imagem já traz pintado: o nó gira o objeto inteiro.
      corpo.rotation = -rotationToRadians(mostrar.giroPintado)
    } finally {
      raster.fecharPassada()
    }
  }

  const jeitoDe = (prop: Prop): JeitoDaFolha | null => {
    const jeito = prop.mobilia === undefined ? undefined : FOLHAS[prop.mobilia]?.jeito
    if (jeito === 'afunda') return feitioDaPlaca(prop).id === 'metal' ? 'afundaDeMetal' : 'afunda'
    return jeito === 'cancela' && parDaPassagem(prop)?.fechada === 'deTrem' ? 'cancelaDeTrem' : (jeito ?? null)
  }

  /** A força do som da placa quando desceu: a da jogadora só vem com a placa afundada (`marcaDaPlaca`), e a volta soa igual. */
  const somDaPlaca = new Map<string, number>()
  const forcaDe = (prop: Prop, abrir: boolean): number => {
    if (!ehPlaca(prop)) return somDaPassagem(prop)
    const som = prop.placa?.som ?? prop.passagemNaTela?.som
    if (abrir) somDaPlaca.set(prop.id, som ?? 1)
    return som ?? somDaPlaca.get(prop.id) ?? 1
  }

  return {
    acompanhar(props, mapaId, animar, vistaDosMoveis) {
      const mudaram = acompanharPassagens(rastro, props, {
        mapaId,
        agora: agora(),
        // Na 3/4 e nas linhas a folha não tem desenho à parte: a peça troca de uma vez, com o som.
        jeito: (prop) => (animar && saiComTextura(prop, meioTermoLigado()) && !tresQuartosAtivo(prop, vistaDosMoveis) ? jeitoDe(prop) : null),
      })
      for (const { prop, abrir, movimento } of mudaram) tocarPassagem(jeitoDe(prop) ?? 'gira', abrir, movimento === null ? 0.4 : movimento.ms / 1000, forcaDe(prop, abrir))
      for (const id of [...nos.keys()]) if (!rastro.andando.has(id)) soltarNo(id)
      if (rastro.andando.size > 0 && !noRelogio) {
        opcoes.ticker.add(quadro)
        noRelogio = true
      }
      return rastro.andando.size === 0 ? NINGUEM : new Set(rastro.andando.keys())
    },
    desenhar(props, pai, tela) {
      for (const prop of props) {
        if (!rastro.andando.has(prop.id)) continue
        let no = nos.get(prop.id)
        if (no === undefined) {
          no = criarNo(prop)
          nos.set(prop.id, no)
        }
        no.prop = prop
        const alvo = pai(prop)
        if (no.no.parent !== alvo) alvo.addChild(no.no)
        no.no.position.set(prop.x, prop.y)
        no.no.rotation = rotationToRadians(prop.rotation)
        no.no.alpha = tela.alfa?.(prop) ?? 1
        // A imagem primeiro: é dela que saem as medidas do recorte e da pose.
        pintar(no, tela)
        recortar(no)
        posar(no)
      }
    },
    anda: (id) => rastro.andando.has(id),
    destruir() {
      if (noRelogio) opcoes.ticker.remove(quadro)
      noRelogio = false
      for (const id of [...nos.keys()]) soltarNo(id)
      rastro.andando.clear()
    },
  }
}
