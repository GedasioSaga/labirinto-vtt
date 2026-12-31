/**
 * AS RUAS DO FORMATO enquanto nascem: cada uma é cortada pela água e pelas praças, larga o pedaço que correria colado noutra
 * e encosta as pontas nas que já estão no lugar.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import { RUA_PADRAO } from '../cidade.js'
import { Blocos, amostrar, caixaDosPontos, comprimento, distanciaAoTrecho, enxugar, medirLinha, pontoMaisPerto } from '../contas.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'
import { cortarLinha } from './contorno.js'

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
/** A emenda entre duas ruas tem pelo menos este tamanho, e a cidade recebe no máximo tantas. */
const [EMENDA, LIGACOES, LONGE_DO_QUE_FALHOU] = [8, 24, 5]
/** O pedaço sozinho até este tamanho é um toco e sai; maior que isto é um bairro, e bairro não some calado. */
const TOCO = 60

/** As ruas já postas, com o que se pergunta delas ao pôr a próxima. As cidades de hoje, de rua larga, dizem as medidas e a água delas; `livre` diz por onde a emenda da ponta pode passar, e `trocar(rua, pedacos)` põe os pedaços, sem curva, no lugar de uma rua. */
export function criarVias(estado, gesto, { colada = COLADA, liga = LIGA_ATE, naAgua, livre = () => true, trocar } = {}) {
  const trechos = new Blocos(16)
  const postas = []
  const guardar = (rua) => {
    const linha = amostrar(linhaDaRua(rua), 4)
    const via = { id: rua.id, linha, r: rua.largura / 2 }
    postas.push(via)
    for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], via.r + Math.max(liga, colada)), { a: linha[i - 1], b: linha[i], via })
  }
  for (const r of estado().ruas) guardar(r)
  const vizinhos = (x, y) => trechos.perto([x, y, x, y])
  const pontoNaRua = (x, y, ate) => {
    let melhor = null
    for (const t of vizinhos(x, y)) {
      const p = pontoMaisPerto([t.a, t.b], x, y)
      if (p.d < ate && (!melhor || p.d < melhor.d)) melhor = { ...p, via: t.via }
    }
    return melhor
  }
  /** Este pedaço de rua corre ao lado de outra? */
  const colado = (a, b) => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    return vizinhos(x, y).some((t) => {
      if (distanciaAoTrecho(x, y, ...t.a, ...t.b) > colada + t.via.r) return false
      const m = comprimento(t.b[0] - t.a[0], t.b[1] - t.a[1]) || 1
      // Só ao lado: a rua que chega de frente na ponta de outra é a continuação dela.
      const s = ((x - t.a[0]) * (t.b[0] - t.a[0]) + (y - t.a[1]) * (t.b[1] - t.a[1])) / m
      if (s < -1 || s > m + 1) return false
      return Math.abs((b[0] - a[0]) * (t.b[0] - t.a[0]) + (b[1] - a[1]) * (t.b[1] - t.a[1])) / l / m > 0.9
    })
  }
  const semColadas = (linha) => {
    const pontos = amostrar(linha, 3)
    const ruim = pontos.map((p, i) => i > 0 && colado(pontos[i - 1], p))
    const pedacos = [[pontos[0]]]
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
  const quantoDentro = naAgua || ((p) => {
    const e = estado()
    return e.agua ? aguaEm(campoDoEstado(e), ...p) : -99
  })
  /** Da avenida sobra o que atravessa a água; o que corre dentro dela, ou acaba nela, não. */
  const soTravessias = (linha) => {
    const pontos = amostrar(linha, 2)
    const pedacos = [[]]
    for (let i = 0; i < pontos.length; i += 1) {
      if (quantoDentro(pontos[i]) <= -1) {
        pedacos[pedacos.length - 1].push(pontos[i])
        continue
      }
      let [ate, fundo] = [i, 0]
      while (ate < pontos.length && quantoDentro(pontos[ate]) > -1) {
        fundo = Math.max(fundo, quantoDentro(pontos[ate]))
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
   * A curva da rua já posta pode fazer um laço por cima do canal, e a emenda da ponta pode parar no meio do lago. Devolve
   * os pedaços que sobram sem isso; `null` se a rua só entra na água para atravessá-la.
   */
  const semPasseios = (rua) => {
    const { largura, altura } = estado()
    const pontos = amostrar(linhaDaRua(rua), 1)
    const noMapa = ([x, y]) => Math.min(x, y, largura - x, altura - y) > 0
    const fora = pontos.map(() => false)
    for (let i = 0; i < pontos.length; i += 1) {
      if (quantoDentro(pontos[i]) <= 0) continue
      let ate = i
      while (ate < pontos.length && quantoDentro(pontos[ate]) > 0) ate += 1
      const vao = comprimento(pontos[ate - 1][0] - pontos[i][0], pontos[ate - 1][1] - pontos[i][1])
      const naPonta = (i === 0 && noMapa(pontos[0])) || (ate === pontos.length && noMapa(pontos[ate - 1]))
      const fundo = pontos.slice(i, ate).reduce((m, p) => Math.max(m, quantoDentro(p)), 0)
      // A linha da rua já vem em pontos miúdos: o comprimento se mede, não se conta por eles.
      const anda = pontos.slice(i + 1, ate).reduce((s, p, k) => s + comprimento(p[0] - pontos[i + k][0], p[1] - pontos[i + k][1]), 0)
      const cabe = anda < vao * 1.02 + 0.5 ? fundo * ENVIESADA_POR_FUNDO + SOBRA_DA_ENVIESADA : fundo * ANDA_POR_FUNDO + SOBRA_DO_FUNDO
      if (naPonta || anda > vao * PONTE_RETA + SOBRA_DA_PONTE || anda > cabe) fora.fill(true, i, ate)
      i = ate
    }
    if (!fora.includes(true)) return null
    const pedacos = [[]]
    // Perto de um trecho cortado a rua recua até a margem; perto de uma ponte boa ela segue.
    pontos.forEach((p, i) => {
      if (fora[i]) return pedacos.push([])
      const recua = quantoDentro(p) > -ANTES_DA_AGUA && (fora.slice(i, i + 9).includes(true) || fora.slice(Math.max(0, i - 8), i).includes(true))
      if (!recua) pedacos.at(-1).push(p)
    })
    return pedacos.filter((p) => p.length > 1 && medirLinha(p).total >= 9)
  }
  function grupos() {
    const dono = new Map(postas.map((v) => [v, v]))
    const raiz = (v) => {
      while (dono.get(v) !== v) v = dono.get(v)
      return v
    }
    for (const via of postas) for (const [x, y] of amostrar(via.linha, 2)) for (const t of vizinhos(x, y)) if (raiz(t.via) !== raiz(via) && distanciaAoTrecho(x, y, ...t.a, ...t.b) < t.via.r + via.r + 0.2) dono.set(raiz(t.via), raiz(via))
    const juntas = new Map()
    for (const via of postas) juntas.set(raiz(via), [...(juntas.get(raiz(via)) || []), via])
    const pontos = (g) => g.reduce((n, via) => n + via.linha.length, 0)
    return [...juntas.values()].sort((a, b) => pontos(b) - pontos(a))
  }
  return {
    /** Põe uma rua, recortada e sem o que corre colado noutra. `inteira`: como veio. `ouNada`: se a água cortar um pedaço dela, ela não nasce. Devolve se algo nasceu. */
    por(linha, rua, { corte = null, inteira = false, nasAguas = false, ponte, ouNada = false } = {}) {
      let pedacos = corte ? cortarLinha(linha, corte).map((v) => v.p) : [linha]
      if (nasAguas) pedacos = pedacos.flatMap(soTravessias)
      if (!inteira) pedacos = pedacos.flatMap(semColadas)
      let nasceu = false
      for (const p of pedacos) {
        const pontos = enxugar(p, 0.5)
        if (!inteira) {
          for (const ponta of [0, -1]) {
            const [x, y] = pontos.at(ponta)
            const perto = pontoNaRua(x, y, liga)
            if (!perto || perto.d < 0.4 || !amostrar([[x, y], [perto.x, perto.y]], 1).every((p) => livre(...p))) continue
            if (ponta) pontos.push([perto.x, perto.y])
            else pontos.unshift([perto.x, perto.y])
          }
          if (medirLinha(pontos).total < 9 || !amostrar(pontos, 2).some((v) => pontoNaRua(...v, 3))) continue
        }
        const antes = estado().ruas.length
        gesto({ ...rua, chao: rua.chao || RUA_PADRAO.chao }, pontos)
        const e = estado()
        if (e.ruas.length === antes) continue
        const semLaco = trocar && semPasseios(e.ruas[e.ruas.length - 1])
        if (semLaco) trocar(e.ruas[e.ruas.length - 1], ouNada ? [] : semLaco)
        for (const posta of estado().ruas.slice(antes)) {
          if (ponte) posta.travessia = ponte
          guardar(posta)
          nasceu = true
        }
      }
      return nasceu
    },
    /** Esta rua chega em alguma das que já estão no lugar? */
    encosta: (rua) => amostrar(linhaDaRua(rua), 1).some(([x, y]) => vizinhos(x, y).some((t) => distanciaAoTrecho(x, y, ...t.a, ...t.b) < t.via.r + rua.largura / 2)),
    /** Os pontos das ruas, separados por quem está ligado a quem: o grupo maior primeiro. */
    grupos: () => grupos().map((g) => g.flatMap((via) => via.linha)),
    /** Os números das ruas dos tocos que não chegam às do grupo maior. */
    soltas: () => new Set(grupos().slice(1).filter((g) => g.reduce((n, via) => n + medirLinha(via.linha).total, 0) < TOCO).flatMap((g) => g.map((via) => via.id))),
  }
}

/**
 * Junta com pontes e ruas curtas os pedaços da cidade que nenhuma avenida ligou. `serve`: de que ponto pode sair uma rua;
 * `livre`: por onde ela pode passar; `rua(a, b)`: como ela é.
 */
export function ligarGrupos(vias, { serve, livre, rua }) {
  /** De onde já se tentou e a ponte não coube. */
  const semPonte = []
  const podeSair = ([x, y]) => semPonte.every(([px, py]) => comprimento(px - x, py - y) > LONGE_DO_QUE_FALHOU)
  for (let volta = 0; volta < LIGACOES; volta += 1) {
    const grupos = vias.grupos().map((g) => g.filter((p) => serve(...p) && podeSair(p))).filter((g) => g.length)
    if (grupos.length < 2) return
    const [maior, ...outros] = grupos
    let melhor = null
    for (const g of outros) for (const a of g) for (const b of maior) {
      const d = comprimento(a[0] - b[0], a[1] - b[1])
      if ((!melhor || d < melhor.d) && amostrar([a, b], 3).every((p) => livre(...p))) melhor = { d, a, b }
    }
    if (!melhor) return
    // Rua muito curta não nasce: a emenda pequena entra um pouco em cada uma das duas.
    const { a, b, d } = melhor
    const f = Math.max(0, EMENDA - d) / 2 / (d || 1)
    const [dx, dy] = d ? [(b[0] - a[0]) * f, (b[1] - a[1]) * f] : [EMENDA / 2, 0]
    if (!vias.por([[a[0] - dx, a[1] - dy], [b[0] + dx, b[1] + dy]], rua(a, b), { inteira: true, ouNada: true })) semPonte.push(a)
  }
}

/** As pontes da cidade, cada uma do tipo pedido: chamado quando todas as ruas já estão no lugar. */
export function vestirPontes(estado, qual, h) {
  if (!estado.agua) return estado
  let mudou = false
  const ruas = estado.ruas.map((rua, k) => {
    const { travessias } = partesDaRua(estado, rua)
    if (!travessias.length) return rua
    const maior = Math.max(...travessias.map((t) => t.comprida))
    const sorteada = h(900 + k)
    const mista = rua.travessia || (maior < 12 && rua.largura <= 3 ? 'madeira' : maior > 16 && maior < 46 && sorteada < 0.24 ? 'casas' : maior > 16 && sorteada > 0.82 ? 'castelo' : 'pedra')
    const travessia = qual && qual !== 'mistas' ? qual : mista
    if (rua.travessia === travessia) return rua
    mudou = true
    return { ...rua, travessia }
  })
  return mudou ? { ...estado, ruas } : estado
}
