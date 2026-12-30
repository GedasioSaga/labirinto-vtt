/**
 * O BAIRRO DE HOJE: anda pela beira das ruas e põe um lote ao lado do outro, sempre de frente para a rua. Vale para o chão
 * e para as plataformas, onde a rua é o passeio do mesmo nível. Puro: a mesma entrada dá os mesmos lotes.
 */
import {
  Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, curto, dentroDoContorno, distanciaAoTrecho,
  distanciaDoRetangulo, entre, retangulosSeTocam, sorte,
} from '../contas.js'
import { ESPECIES, PRIMEIRA_ESPECIE, andaresDoLote, cantosDoLote, numeroDaEspecie, usoDoBairro } from './lotes.js'
import { CLASSES, andarNaLinha, chaoDaClasse, linhaDaVia, niveisDaVia } from './vias.js'

export const ESCOLHAS_DE_HOJE = { altura: 0.5, espaco: 0.15, verde: 0.5, idade: 0.3 }
/** Quanto a alça da cidade inteira, numa ponta, soma ou tira do que cada bairro sorteou. */
const EMPURRAO = 0.6
/** As escolhas de um bairro com as alças da cidade inteira por cima; no meio da alça nada muda. */
export function comOJeito(escolhas, jeito) {
  const r = { ...escolhas }
  for (const qual of ['altura', 'verde', 'idade']) if (jeito?.[qual] !== undefined) r[qual] = curto(entre(r[qual] + (jeito[qual] - 0.5) * 2 * EMPURRAO, 0, 1))
  return r
}
/** Os lados do mapa com a cidade maior ou menor, em `tamanho` por cento da área. */
export const ladosDoTamanho = (lados, tamanho = 100) => (tamanho === 100 ? lados : lados.map((v) => Math.round(v * Math.sqrt(tamanho / 100))))
const FOLGA_DA_RUA = 0.1
/** Lotes encostados erram por um centésimo na conta: isto não é um em cima do outro. */
export const ENCOSTADOS = -0.04
/** Quanto a frente pode ficar longe da calçada e ainda dar para ela. */
export const ACESSO = 1.2
const PASSO_DA_FILA = 0.8
/** Longe assim de toda rua não chega lote nenhum: o bairro ganha rua por dentro. */
const LONGE_DA_RUA = 19
/** O especial (mercado, escola) só entra num bairro com lugar para muito mais que ele. */
const VEZES_O_ESPECIAL = 5

export const nivelDoBairro = (estado, id) => {
  const b = estado.bairros.find((v) => v.id === id)
  return (b && b.nivel) || 0
}

export function areaDoContorno(p) {
  let soma = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) soma += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return Math.abs(soma / 2)
}

/** Tudo o que segura um lote num nível: vias, água, o que passa por cima, outros lotes e a plataforma. */
export function montarTerreno(estado, { casas = estado.casas, nivel = 0 } = {}) {
  const T = { estado, nivel, vias: [], segs: new Blocos(24), lotes: new Blocos(24), lagos: [], lajes: [], parques: [] }
  const trecho = (via, r, qual) => {
    const l = linhaDaVia(via)
    for (let i = 1; i < l.length; i += 1) T.segs.por(caixaDosPontos([l[i - 1], l[i]], r + 0.2), { a: l[i - 1], b: l[i], r, via: qual ? via : null })
  }
  T.vias = nivel ? estado.elevadas.filter((v) => v.nivel === nivel && v.passeio) : estado.ruas
  for (const v of T.vias) trecho(v, v.largura / 2, true)
  if (nivel) for (const v of estado.elevadas) if (!v.passeio && niveisDaVia(v).includes(nivel)) trecho(v, v.largura / 2 + 0.3, false)
  if (!nivel) {
    for (const v of estado.elevadas) if (!v.passeio) trecho(v, v.largura / 2 + 0.4, false)
    for (const v of estado.aguas) {
      if (v.lago) T.lagos.push({ p: v.p, caixa: caixaDosPontos(v.p, 1) })
      else trecho(v, v.largura / 2 + 1.6, false)
    }
    for (const m of estado.muralhas) trecho({ p: m.fechada ? [...m.p, m.p[0]] : m.p, reta: true }, m.largura / 2 + 0.6, false)
    for (const [vez, b] of estado.bairros.entries()) {
      if (b.nivel) T.lajes.push({ p: b.contorno, caixa: caixaDosPontos(b.contorno, 1) })
      else if (usoDoBairro(estado, b).semCasa) T.parques.push({ p: b.contorno, caixa: caixaDosPontos(b.contorno, 1), vez })
    }
  }
  const niveis = new Map(estado.bairros.map((b) => [b.id, b.nivel || 0]))
  for (const c of casas) if ((niveis.get(c[7]) || 0) === nivel) porLote(T, c)
  for (const b of estado.bairros) if ((b.nivel || 0) === nivel) for (const [x, y, giro, w, d] of b.vazios) {
    const P = cantosDoRetangulo(x, y, giro, w, d)
    T.lotes.por(caixaDosPontos(P), { P, casa: null })
  }
  return T
}
export function porLote(T, casa) {
  const P = cantosDoLote(casa)
  T.lotes.por(caixaDosPontos(P), { P, casa })
}

const tocaOContorno = (P, { p, caixa }) => {
  const c = caixaDosPontos(P)
  if (c[0] > caixa[2] || c[2] < caixa[0] || c[1] > caixa[3] || c[3] < caixa[1]) return false
  if (P.some(([x, y]) => dentroDoContorno(p, x, y))) return true
  return p.some((a, i) => distanciaDoRetangulo(P, a, p[(i + 1) % p.length]) < 0.4)
}

function cabe(T, contorno, daCaixa, tomado, P) {
  const { largura, altura } = T.estado
  if (P.some(([x, y]) => x < 0.4 || y < 0.4 || x > largura - 0.4 || y > altura - 0.4)) return false
  const caixa = caixaDosPontos(P)
  // A maior parte dos lugares fica do outro lado da rua, fora do bairro: isso se vê sem olhar rua nenhuma.
  if (caixa[0] < daCaixa[0] || caixa[1] < daCaixa[1] || caixa[2] > daCaixa[2] || caixa[3] > daCaixa[3]) return false
  for (const s of T.segs.perto(caixa)) if (distanciaDoRetangulo(P, s.a, s.b) < s.r + (s.via ? FOLGA_DA_RUA - 0.02 : 0)) return false
  for (const l of T.lotes.perto(caixa)) if (retangulosSeTocam(P, l.P, ENCOSTADOS)) return false
  // O contorno por último: é a pergunta mais cara, e quase sempre a rua ou o vizinho já disseram não.
  for (let i = 0; i < 4; i += 1) {
    const [[x, y], [u, v]] = [P[i], P[(i + 1) % 4]]
    if (!dentroDoContorno(contorno, x, y) || !dentroDoContorno(contorno, (x + u) / 2, (y + v) / 2)) return false
  }
  return ![T.lagos, T.lajes, tomado].some((lista) => lista.some((l) => tocaOContorno(P, l)))
}

/** O trecho de uma via que passa perto da caixa, para não andar a avenida inteira por causa de um bairro. */
function trechoPerto(linha, [x0, y0, x1, y1], folga) {
  let s = 0
  let [de, ate] = [Infinity, -Infinity]
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const n = Math.max(1, Math.ceil(l / 4))
    for (let k = 0; k <= n; k += 1) {
      const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
      if (x < x0 - folga || x > x1 + folga || y < y0 - folga || y > y1 + folga) continue
      de = Math.min(de, s + (l * k) / n - l / n)
      ate = Math.max(ate, s + (l * k) / n + l / n)
    }
    s += l
  }
  return ate > de ? [Math.max(0, de), Math.min(s, ate)] : null
}

/** Põe um lote com o começo da frente em `s`; devolve os quatro cantos, ou `null`. */
function lugarNaFila(anda, via, lado, s, w, d) {
  if (s + w > anda.total) return null
  const [a, b, meio] = [anda.em(s), anda.em(s + w), anda.em(s + w / 2)]
  const l = comprimento(b.x - a.x, b.y - a.y)
  if (l < w * 0.94) return null
  const [ux, uy] = [(b.x - a.x) / l, (b.y - a.y) / l]
  const [nx, ny] = [-uy * lado, ux * lado]
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
  // Na curva para fora a rua avança além da corda: o lote recua o tanto da barriga.
  const barriga = Math.max(0, (meio.x - mx) * nx + (meio.y - my) * ny)
  const longe = via.largura / 2 + FOLGA_DA_RUA + barriga + d / 2
  const [x, y] = [curto(mx + nx * longe), curto(my + ny * longe)]
  // Quatro casas: com duas, a quina de um lote de 30 de frente erraria mais que a folga da calçada.
  const giro = Math.round((lado > 0 ? Math.atan2(-uy, -ux) : Math.atan2(uy, ux)) * 10000) / 10000
  return { x, y, giro, P: cantosDoRetangulo(x, y, giro, w, d) }
}

const medidas = (n) => {
  const { w, d } = ESPECIES[n - PRIMEIRA_ESPECIE]
  return [w, d]
}

/**
 * Enche um bairro. `vias` são as que recebem lote (todas as do nível, se não vier); `caixa` limita até onde; `so`
 * põe um lote só, da espécie pedida. Devolve `{ casas, proximo }` e deixa os lotes novos no terreno.
 */
export function lotear(T, bairro, { proximo, vias = T.vias, caixa = null, especiais = true, so = null }) {
  const uso = usoDoBairro(T.estado, bairro)
  const casas = []
  if (uso.semCasa) return { casas, proximo }
  const daCaixa = caixaDosPontos(bairro.contorno)
  const limite = caixa ? [Math.max(caixa[0], daCaixa[0]), Math.max(caixa[1], daCaixa[1]), Math.min(caixa[2], daCaixa[2]), Math.min(caixa[3], daCaixa[3])] : daCaixa
  if (limite[2] <= limite[0] || limite[3] <= limite[1]) return { casas, proximo }
  const { semente, escolhas } = bairro
  // O parque contornado depois por cima deste bairro é dele: ali não nasce mais construção daqui.
  const vez = T.estado.bairros.indexOf(bairro)
  const tomado = T.parques.filter((p) => p.vez > vez && p.caixa[0] < daCaixa[2] && p.caixa[2] > daCaixa[0] && p.caixa[1] < daCaixa[3] && p.caixa[3] > daCaixa[1])
  const filas = vias.map((via) => ({ via, linha: linhaDaVia(via) }))
    .map((f) => ({ ...f, trecho: trechoPerto(f.linha, limite, 5) })).filter((f) => f.trecho)
    .map((f) => ({ ...f, anda: andarNaLinha(f.linha) }))
    .sort((a, b) => b.via.largura - a.via.largura || a.via.id - b.via.id)
  const total = uso.sorteio.reduce((s, [, peso]) => s + peso, 0)
  const sortear = (h) => {
    let v = h * total
    for (const [id, peso] of uso.sorteio) if ((v -= peso) <= 0) return numeroDaEspecie(id)
    return numeroDaEspecie(uso.sorteio[0][0])
  }
  const resto = uso.resto.map(numeroDaEspecie)

  const guardar = (n, lugar) => {
    // Vizinho de parede nunca tem a mesma cor de telhado nem o mesmo recheio.
    const perto = T.lotes.perto(caixaDosPontos(lugar.P, 3)).filter((l) => l.casa).map((l) => l.casa[5])
    let jeito = 0
    for (let k = 0; k < 9; k += 1) {
      jeito = Math.floor(sorte(semente, Math.round(lugar.x * 8), Math.round(lugar.y * 8), n, k) * 60000)
      if (!perto.some((j) => j % 8 === jeito % 8)) break
    }
    const casa = [proximo, lugar.x, lugar.y, lugar.giro, n, jeito, andaresDoLote(n, jeito, escolhas.altura), bairro.id, 0]
    proximo += 1
    casas.push(casa)
    porLote(T, casa)
  }

  if (so) {
    procurar(numeroDaEspecie(so), ...medidas(numeroDaEspecie(so)), 0)
    return { casas, proximo }
  }
  if (especiais) {
    const area = areaDoContorno(bairro.contorno)
    for (const [i, id] of uso.sempre.entries()) {
      const n = numeroDaEspecie(id)
      const [w, d] = medidas(n)
      if (area < w * d * VEZES_O_ESPECIAL || T.estado.casas.some((c) => c[7] === bairro.id && c[4] === n)) continue
      procurar(n, w, d, i)
    }
  }
  function procurar(n, w, d, i) {
    for (const [k, f] of filas.entries()) {
      for (const lado of sorte(semente, i, k) < 0.5 ? [1, -1] : [-1, 1]) {
        const [de, ate] = f.trecho
        const comeco = sorte(semente, i, k, lado) * (ate - de) * 0.6
        for (let s = 0; s < ate - de; s += 2) {
          const onde = de + ((s + comeco) % (ate - de))
          const lugar = lugarNaFila(f.anda, f.via, lado, onde, w, d)
          if (!lugar || !cabe(T, bairro.contorno, daCaixa, tomado, lugar.P)) continue
          guardar(n, lugar)
          return
        }
      }
    }
  }

  for (const { via, anda, trecho } of filas) {
    for (const lado of [1, -1]) {
      let s = trecho[0]
      while (s < trecho[1]) {
        const h = sorte(semente, via.id, lado, Math.round(s * 4))
        let andou = 0
        for (const n of [sortear(h), ...resto]) {
          const [w, d] = medidas(n)
          const lugar = lugarNaFila(anda, via, lado, s, w, d)
          if (!lugar || !cabe(T, bairro.contorno, daCaixa, tomado, lugar.P)) continue
          guardar(n, lugar)
          andou = w + escolhas.espaco * (escolhas.espaco > 0.05 ? 1 + sorte(semente, via.id, lado, Math.round(s * 4), 1) * 7 : 0)
          break
        }
        s += andou || PASSO_DA_FILA
      }
    }
  }
  return { casas, proximo }
}

/**
 * As ruas de dentro de um bairro que não tem nenhuma por perto: uma grade no rumo da rua mais próxima (ou do lado mais
 * comprido dele), grudada no que já existe. No quarteirão pequeno, uma rua só pelo meio.
 */
export function tracarPorDentro(estado, bairro, proximo) {
  const uso = usoDoBairro(estado, bairro)
  const { contorno } = bairro
  const caixa = caixaDosPontos(contorno)
  const segs = estado.ruas.flatMap((r) => {
    const l = linhaDaVia(r)
    return l.slice(1).map((b, i) => [l[i], b])
  }).filter(([a, b]) => Math.max(a[0], b[0]) > caixa[0] - 60 && Math.min(a[0], b[0]) < caixa[2] + 60 && Math.max(a[1], b[1]) > caixa[1] - 60 && Math.min(a[1], b[1]) < caixa[3] + 60)
  const longe = (x, y) => segs.reduce((m, [a, b]) => Math.min(m, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])), Infinity)
  let [dentro, sozinho] = [0, 0]
  for (let y = caixa[1] + 1.5; y < caixa[3]; y += 3) for (let x = caixa[0] + 1.5; x < caixa[2]; x += 3) if (dentroDoContorno(contorno, x, y)) {
    dentro += 1
    if (longe(x, y) > LONGE_DA_RUA) sozinho += 1
  }
  if (uso.semCasa || !dentro || sozinho / dentro < 0.3) return { ruas: [], proximo }

  const meio = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
  const giro = rumoDoBairro(contorno, segs, meio)
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const paraCa = ([x, y]) => [(x - meio[0]) * co + (y - meio[1]) * si, (y - meio[1]) * co - (x - meio[0]) * si]
  const paraLa = ([u, v]) => [curto(meio[0] + u * co - v * si), curto(meio[1] + u * si + v * co)]
  const local = contorno.map(paraCa)
  const [u0, v0, u1, v1] = caixaDosPontos(local)
  const { largura } = CLASSES.rua
  const ruas = []
  const linhas = (de, ate, quadra) => {
    const n = Math.max(1, Math.round((ate - de) / (quadra + largura)))
    return Array.from({ length: n }, (_, k) => de + ((ate - de) * (k + 0.5)) / n)
  }
  const cortar = (fixo, deitada) => {
    // Onde a reta entra e sai do contorno.
    const xs = []
    for (let i = 0, j = local.length - 1; i < local.length; j = i, i += 1) {
      const [a, b] = deitada ? [[local[j][1], local[j][0]], [local[i][1], local[i][0]]] : [local[j], local[i]]
      if (a[0] > fixo !== b[0] > fixo) xs.push(a[1] + ((fixo - a[0]) * (b[1] - a[1])) / (b[0] - a[0]))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      if (xs[k + 1] - xs[k] < 16) continue
      const pontas = [xs[k] + 0.4, xs[k + 1] - 0.4].map((v) => paraLa(deitada ? [v, fixo] : [fixo, v]))
      const amostra = Array.from({ length: 9 }, (_, i) => pontas[0].map((v, e) => v + ((pontas[1][e] - v) * i) / 8))
      if (amostra.filter(([x, y]) => longe(x, y) < 13).length > 4) continue
      ruas.push({ id: proximo, p: pontas.map((p) => grudarNaVia(estado.ruas, p, 14)), largura, classe: 'rua', chao: chaoDaClasse(estado.tema), reta: true, bairro: bairro.id })
      proximo += 1
    }
  }
  for (const v of linhas(v0, v1, uso.quadra[1])) cortar(v, true)
  if (u1 - u0 > uso.quadra[0] * 1.15) for (const u of linhas(u0, u1, uso.quadra[0])) cortar(u, false)
  return { ruas, proximo }
}

function rumoDoBairro(contorno, segs, [x, y]) {
  let [menor, giro] = [45, null]
  for (const [a, b] of segs) {
    const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - 20
    if (d < menor) [menor, giro] = [d, Math.atan2(b[1] - a[1], b[0] - a[0])]
  }
  if (giro !== null) return giro
  let maior = 0
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    if (l > maior) [maior, giro] = [l, Math.atan2(b[1] - a[1], b[0] - a[0])]
  })
  return giro
}

/** A ponta de uma via puxada para o eixo da rua mais perto, se ela está a menos de `alcance` da beira. */
export function grudarNaVia(vias, [x, y], alcance, ignorar) {
  let melhor = { d: Infinity }
  for (const v of vias) {
    if (v.id === ignorar) continue
    const l = linhaDaVia(v)
    for (let i = 1; i < l.length; i += 1) {
      const [ax, ay] = l[i - 1]
      const [dx, dy] = [l[i][0] - ax, l[i][1] - ay]
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
      const d = comprimento(x - ax - dx * t, y - ay - dy * t)
      if (d < melhor.d) melhor = { d, p: [curto(ax + dx * t), curto(ay + dy * t)], r: v.largura / 2 }
    }
  }
  return melhor.d < alcance + melhor.r ? melhor.p : [curto(x), curto(y)]
}
