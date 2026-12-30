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
/** A emenda entre duas ruas tem pelo menos este tamanho, e a cidade recebe no máximo tantas. */
const [EMENDA, LIGACOES] = [8, 24]

/** As ruas já postas, com o que se pergunta delas ao pôr a próxima. As cidades de hoje, de rua larga, dizem as medidas e a água delas; `livre` diz por onde a emenda da ponta pode passar. */
export function criarVias(estado, gesto, { colada = COLADA, liga = LIGA_ATE, naAgua, livre = () => true } = {}) {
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
    /** Põe uma rua, recortada e sem o que corre colado noutra. `inteira`: como veio. Devolve se algo nasceu. */
    por(linha, rua, { corte = null, inteira = false, nasAguas = false, ponte } = {}) {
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
        const posta = e.ruas[e.ruas.length - 1]
        if (ponte) posta.travessia = ponte
        guardar(posta)
        nasceu = true
      }
      return nasceu
    },
    /** Esta rua chega em alguma das que já estão no lugar? */
    encosta: (rua) => amostrar(linhaDaRua(rua), 1).some(([x, y]) => vizinhos(x, y).some((t) => distanciaAoTrecho(x, y, ...t.a, ...t.b) < t.via.r + rua.largura / 2)),
    /** Os pontos das ruas, separados por quem está ligado a quem: o grupo maior primeiro. */
    grupos: () => grupos().map((g) => g.flatMap((via) => via.linha)),
    /** Os números das ruas que não chegam às do grupo maior. */
    soltas: () => new Set(grupos().slice(1).flatMap((g) => g.map((via) => via.id))),
  }
}

/**
 * Junta com pontes e ruas curtas os pedaços da cidade que nenhuma avenida ligou. `serve`: de que ponto pode sair uma rua;
 * `livre`: por onde ela pode passar; `rua(a, b)`: como ela é.
 */
export function ligarGrupos(vias, { serve, livre, rua }) {
  for (let volta = 0; volta < LIGACOES; volta += 1) {
    const grupos = vias.grupos().map((g) => g.filter((p) => serve(...p))).filter((g) => g.length)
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
    if (!vias.por([[a[0] - dx, a[1] - dy], [b[0] + dx, b[1] + dy]], rua(a, b), { inteira: true })) return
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
