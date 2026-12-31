/**
 * AS RUAS DO FORMATO enquanto nascem: cada uma é cortada pela água e pelas praças, larga o pedaço que correria colado noutra e encosta as
 * pontas nas que já estão no lugar. As medidas são as do protótipo aprovado (`docs/design/cidades/fonte/formatos/vias.js`). Puro.
 */
import type { PontesDaCidade } from '../../../types/mapa/formatoDaCidade'
import type { TravessiaDaRua } from '../../../types/mapa/cidadeDoMar'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, enxugar, medirLinha, pontoMaisPerto, type Ponto } from '../contas'
import { amostrar } from '../mar/curvas'
import { trechosNaAgua } from '../mar/margem'
import { cortarLinha, type Conta } from './contorno'
import type { JeitoDaRua, Risco, RuaDoRisco } from './risco'
import type { Sorteio } from './sorteio'

/** Rua que corre colada noutra por mais que isto é a mesma rua: o pedaço some. */
const [COLADA, CORRE_COLADA] = [9, 12]
const LIGA_ATE = 13
/** Mais comprida que isto, a ponte seguiria o rio em vez de atravessá-lo. */
const PONTE_NO_MAXIMO = 2.6
/** A ponte vai quase reta de uma margem à outra: mais comprida que isto, por quadrado de vão, ela passeia por cima da água. */
const [PONTE_RETA, SOBRA_DA_PONTE] = [1.08, 2]
/** E a que sai de uma margem e volta para a mesma não chega ao fundo: por quadrado de fundo, ela anda no máximo isto. */
const [ANDA_POR_FUNDO, SOBRA_DO_FUNDO] = [3.8, 4]
/** A reta não faz laço: mesmo enviesada ela chega à outra margem, e pode ser mais comprida. */
const [ENVIESADA_POR_FUNDO, SOBRA_DA_ENVIESADA] = [5.2, 6]
/** O pedaço cortado para a esta distância da água. */
const ANTES_DA_AGUA = 2
const MENOR_PEDACO = 9
/** A emenda entre duas ruas tem pelo menos este tamanho, e a cidade recebe no máximo tantas. */
const [EMENDA, LIGACOES, LONGE_DO_QUE_FALHOU] = [8, 24, 5]
/** O pedaço sozinho até este tamanho é um toco e sai; maior que isto é um bairro, e bairro não some calado. */
const TOCO = 60

interface Via {
  readonly id: number
  readonly linha: readonly Ponto[]
  readonly r: number
}
interface TrechoDaVia {
  readonly a: Ponto
  readonly b: Ponto
  readonly via: Via
}
export interface ComoPor {
  readonly corte?: Conta | null
  /** Como veio: nada se tira nem se emenda. */
  readonly inteira?: boolean
  /** Na água fica só o que a atravessa. */
  readonly nasAguas?: boolean
  readonly ponte?: TravessiaDaRua
  /** Se a água cortar um pedaço dela, ela não nasce. */
  readonly ouNada?: boolean
}
export interface Vias {
  /** Devolve se algo nasceu. */
  readonly por: (linha: readonly Ponto[], rua: JeitoDaRua, como?: ComoPor) => boolean
  /** Os pontos das ruas, separados por quem está ligado a quem: o grupo maior primeiro. */
  readonly grupos: () => Ponto[][]
  /** Os números das ruas dos tocos que não chegam às do grupo maior. */
  readonly soltas: () => ReadonlySet<number>
}

/** As ruas já postas, com o que se pergunta delas ao pôr a próxima. `gesto` põe uma no risco; `livre` diz por onde a emenda da ponta pode passar. */
export function criarVias(risco: Risco, gesto: (linha: readonly Ponto[], rua: JeitoDaRua) => RuaDoRisco | null, livre: (x: number, y: number) => boolean = () => true): Vias {
  const trechos = new Blocos<TrechoDaVia>(16)
  const postas: Via[] = []
  const guardar = (rua: RuaDoRisco): void => {
    const linha = amostrar(rua.linha, 4)
    const via: Via = { id: rua.id, linha, r: rua.largura / 2 }
    postas.push(via)
    for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], via.r + LIGA_ATE), { a: linha[i - 1], b: linha[i], via })
  }
  for (const r of risco.ruas) guardar(r)
  const vizinhos = (x: number, y: number): Iterable<TrechoDaVia> => trechos.perto([x, y, x, y])
  const pontoNaRua = (x: number, y: number, ate: number): { x: number; y: number; d: number } | null => {
    let melhor: { x: number; y: number; d: number } | null = null
    for (const t of vizinhos(x, y)) {
      const p = pontoMaisPerto([t.a, t.b], x, y)
      if (p.d < ate && (melhor === null || p.d < melhor.d)) melhor = p
    }
    return melhor
  }
  /** Este pedaço de rua corre ao lado de outra? */
  const colado = (a: Ponto, b: Ponto): boolean => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    for (const t of vizinhos(x, y)) {
      if (distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) > COLADA + t.via.r) continue
      const m = comprimento(t.b[0] - t.a[0], t.b[1] - t.a[1]) || 1
      // Só ao lado: a rua que chega de frente na ponta de outra é a continuação dela.
      const s = ((x - t.a[0]) * (t.b[0] - t.a[0]) + (y - t.a[1]) * (t.b[1] - t.a[1])) / m
      if (s < -1 || s > m + 1) continue
      if (Math.abs((b[0] - a[0]) * (t.b[0] - t.a[0]) + (b[1] - a[1]) * (t.b[1] - t.a[1])) / l / m > 0.9) return true
    }
    return false
  }
  const semColadas = (linha: readonly Ponto[]): Ponto[][] => {
    const pontos = amostrar(linha, 3)
    const ruim = pontos.map((p, i) => i > 0 && colado(pontos[i - 1], p))
    const pedacos: Ponto[][] = [[pontos[0]]]
    for (let i = 1; i < pontos.length; i += 1) {
      let ate = i
      while (ate < pontos.length && ruim[ate]) ate += 1
      if (ate - i > CORRE_COLADA / 3) {
        pedacos.push([pontos[Math.min(ate, pontos.length - 1)]])
        i = ate
      } else pedacos[pedacos.length - 1].push(pontos[i])
    }
    return pedacos.filter((p) => p.length > 1)
  }
  const dentro = ([x, y]: Ponto): number => risco.naAgua(x, y)
  /** Da avenida sobra o que atravessa a água; o que corre dentro dela, ou acaba nela, não. */
  const soTravessias = (linha: readonly Ponto[]): Ponto[][] => {
    const pontos = amostrar(linha, 2)
    const pedacos: Ponto[][] = [[]]
    for (let i = 0; i < pontos.length; i += 1) {
      if (dentro(pontos[i]) <= -1) {
        pedacos[pedacos.length - 1].push(pontos[i])
        continue
      }
      let [ate, fundo] = [i, 0]
      while (ate < pontos.length && dentro(pontos[ate]) > -1) {
        fundo = Math.max(fundo, dentro(pontos[ate]))
        ate += 1
      }
      const vale = i > 0 && ate < pontos.length && (ate - i) * 2 < fundo * 2 * PONTE_NO_MAXIMO + 12
      if (vale) pedacos[pedacos.length - 1].push(...pontos.slice(i, ate))
      else pedacos.push([])
      i = ate - 1
    }
    return pedacos.filter((p) => p.length > 2)
  }
  /**
   * A curva da rua já posta pode fazer um laço por cima do canal, e a emenda da ponta pode parar no meio do lago. Devolve os pedaços que
   * sobram sem isso; `null` se a rua só entra na água para atravessá-la.
   */
  const semPasseios = (rua: RuaDoRisco): Ponto[][] | null => {
    const pontos = amostrar(rua.linha, 1)
    const naAgua = pontos.map(dentro)
    if (naAgua.every((d) => d <= 0)) return null
    const noMapa = ([x, y]: Ponto): boolean => Math.min(x, y, risco.largura - x, risco.altura - y) > 0
    const fora = pontos.map(() => false)
    for (let i = 0; i < pontos.length; i += 1) {
      if (naAgua[i] <= 0) continue
      let [ate, fundo, anda] = [i, 0, 0]
      while (ate < pontos.length && naAgua[ate] > 0) {
        fundo = Math.max(fundo, naAgua[ate])
        if (ate > i) anda += comprimento(pontos[ate][0] - pontos[ate - 1][0], pontos[ate][1] - pontos[ate - 1][1])
        ate += 1
      }
      const vao = comprimento(pontos[ate - 1][0] - pontos[i][0], pontos[ate - 1][1] - pontos[i][1])
      const naPonta = (i === 0 && noMapa(pontos[0])) || (ate === pontos.length && noMapa(pontos[ate - 1]))
      const cabe = anda < vao * 1.02 + 0.5 ? fundo * ENVIESADA_POR_FUNDO + SOBRA_DA_ENVIESADA : fundo * ANDA_POR_FUNDO + SOBRA_DO_FUNDO
      if (naPonta || anda > vao * PONTE_RETA + SOBRA_DA_PONTE || anda > cabe) fora.fill(true, i, ate)
      i = ate
    }
    if (!fora.includes(true)) return null
    const pedacos: Ponto[][] = [[]]
    // Perto de um trecho cortado a rua recua até a margem; perto de uma ponte boa ela segue.
    pontos.forEach((p, i) => {
      if (fora[i]) {
        pedacos.push([])
        return
      }
      const recua = naAgua[i] > -ANTES_DA_AGUA && (fora.slice(i, i + 9).includes(true) || fora.slice(Math.max(0, i - 8), i).includes(true))
      if (!recua) pedacos[pedacos.length - 1].push(p)
    })
    return pedacos.filter((p) => p.length > 1 && medirLinha(p).total >= MENOR_PEDACO)
  }
  function grupos(): Via[][] {
    const dono = new Map<Via, Via>(postas.map((v) => [v, v]))
    const raiz = (via: Via): Via => {
      let v = via
      for (let acima = dono.get(v); acima !== undefined && acima !== v; acima = dono.get(v)) v = acima
      return v
    }
    for (const via of postas) for (const [x, y] of amostrar(via.linha, 2)) for (const t of vizinhos(x, y)) if (raiz(t.via) !== raiz(via) && distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) < t.via.r + via.r + 0.2) dono.set(raiz(t.via), raiz(via))
    const juntas = new Map<Via, Via[]>()
    for (const via of postas) {
      const grupo = juntas.get(raiz(via))
      if (grupo === undefined) juntas.set(raiz(via), [via])
      else grupo.push(via)
    }
    const pontos = (g: readonly Via[]): number => g.reduce((n, via) => n + via.linha.length, 0)
    return [...juntas.values()].sort((a, b) => pontos(b) - pontos(a))
  }
  return {
    por(linha, rua, { corte = null, inteira = false, nasAguas = false, ponte, ouNada = false } = {}) {
      let pedacos: (readonly Ponto[])[] = corte === null ? [linha] : cortarLinha(linha, corte)
      if (nasAguas) pedacos = pedacos.flatMap(soTravessias)
      if (!inteira) pedacos = pedacos.flatMap(semColadas)
      let nasceu = false
      for (const p of pedacos) {
        const pontos = enxugar(p, 0.5)
        if (!inteira) {
          for (const noFim of [false, true]) {
            const [x, y] = pontos[noFim ? pontos.length - 1 : 0]
            const perto = pontoNaRua(x, y, LIGA_ATE)
            if (perto === null || perto.d < 0.4 || !amostrar([[x, y], [perto.x, perto.y]], 1).every((v) => livre(v[0], v[1]))) continue
            if (noFim) pontos.push([perto.x, perto.y])
            else pontos.unshift([perto.x, perto.y])
          }
          if (medirLinha(pontos).total < MENOR_PEDACO || !amostrar(pontos, 2).some(([x, y]) => pontoNaRua(x, y, 3) !== null)) continue
        }
        const quantas = risco.ruas.length
        const posta = gesto(pontos, rua)
        if (posta === null) continue
        const semLaco = semPasseios(posta)
        if (semLaco !== null) {
          risco.ruas = risco.ruas.filter((r) => r !== posta)
          if (!ouNada) for (const v of semLaco) risco.porReta(v, posta)
        }
        if (ponte !== undefined) risco.ruas = risco.ruas.map((r, k) => (k < quantas ? r : { ...r, travessia: ponte }))
        for (const nova of risco.ruas.slice(quantas)) {
          guardar(nova)
          nasceu = true
        }
      }
      return nasceu
    },
    grupos: () => grupos().map((g) => g.flatMap((via) => via.linha)),
    soltas: () => new Set(grupos().slice(1).filter((g) => g.reduce((n, via) => n + medirLinha(via.linha).total, 0) < TOCO).flatMap((g) => g.map((via) => via.id))),
  }
}

/** Junta com pontes e ruas curtas os pedaços da cidade que nenhuma avenida ligou. `serve`: de que ponto pode sair uma rua; `livre`: por onde ela pode passar. */
export function ligarGrupos(vias: Vias, serve: (x: number, y: number) => boolean, livre: (x: number, y: number) => boolean, rua: JeitoDaRua): void {
  /** De onde já se tentou e a ponte não coube. */
  const semPonte: Ponto[] = []
  const podeSair = ([x, y]: Ponto): boolean => semPonte.every(([px, py]) => comprimento(px - x, py - y) > LONGE_DO_QUE_FALHOU)
  for (let volta = 0; volta < LIGACOES; volta += 1) {
    const grupos = vias.grupos().map((g) => g.filter((p) => serve(p[0], p[1]) && podeSair(p))).filter((g) => g.length > 0)
    if (grupos.length < 2) return
    const [maior, ...outros] = grupos
    let melhor: { readonly d: number; readonly a: Ponto; readonly b: Ponto } | null = null
    for (const g of outros) for (const a of g) for (const b of maior) {
      const d = comprimento(a[0] - b[0], a[1] - b[1])
      if ((melhor === null || d < melhor.d) && amostrar([a, b], 3).every(([x, y]) => livre(x, y))) melhor = { d, a, b }
    }
    if (melhor === null) return
    // Rua muito curta não nasce: a emenda pequena entra um pouco em cada uma das duas.
    const { a, b, d } = melhor
    const f = Math.max(0, EMENDA - d) / 2 / (d || 1)
    const [dx, dy] = d > 0 ? [(b[0] - a[0]) * f, (b[1] - a[1]) * f] : [EMENDA / 2, 0]
    if (!vias.por([[a[0] - dx, a[1] - dy], [b[0] + dx, b[1] + dy]], rua, { inteira: true, ouNada: true })) semPonte.push(a)
  }
}

/** As pontes da cidade, cada uma do tipo pedido: chamado quando todas as ruas já estão no lugar. */
export function vestirPontes(risco: Risco, qual: PontesDaCidade, h: Sorteio): void {
  const { campo } = risco
  if (campo === null) return
  risco.ruas = risco.ruas.map((rua, k) => {
    if (rua.feitio !== undefined) return rua
    const vaos = trechosNaAgua(campo, rua.linha).filter((t) => !t.abre && !t.fecha).map((t) => t.s1 - t.s0)
    if (vaos.length === 0) return rua
    const maior = Math.max(...vaos)
    const sorteada = h(900 + k)
    const mista = rua.travessia ?? (maior < 12 && rua.largura <= 3 ? 'madeira' : maior > 16 && maior < 46 && sorteada < 0.24 ? 'casas' : maior > 16 && sorteada > 0.82 ? 'torres' : 'pedra')
    return { ...rua, travessia: qual === 'mistas' ? mista : qual }
  })
}
