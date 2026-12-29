/**
 * A MALHA DAS RUAS: os cruzamentos, os pedaços de rua entre um e outro e a volta que se dá virando sempre à direita. Sai
 * só das ruas, nunca do contorno do bairro: vale na cidade pronta, na cheia e na que o mestre desenhou à mão. Daqui sai
 * também a faixa por onde o carro anda em cada volta.
 */
import { Blocos, comprimento, curto, medirLinha } from '../contas.js'
import { CLASSES, cruzamentos } from './vias.js'

/** Cruzamentos a menos disto são o mesmo lugar. */
const MESMO_LUGAR = 1.6
/** A direção em que uma rua sai do cruzamento se mede a esta distância dele: o primeiro pedaço da curva engana. */
const RUMO_MEDIDO_A = 3
const RAIO_DA_CURVA = 3.4
/** O retorno no fim de uma rua acaba antes da ponta dela. */
const RECUO_DO_RETORNO = 1.2
/** Trocar de faixa numa rua reta leva isto para cada lado da emenda. */
const TROCA_DE_FAIXA = 4
/** Seno do ângulo abaixo do qual dois pedaços seguidos contam como a mesma reta. */
const RETO = 0.2
/** Curva para fora mais fechada que isto (cosseno) não leva a faixa até a quina dela: a quina cairia fora do asfalto. */
const BICO = -0.17

/**
 * As voltas: `{ meias, aberta }`. Cada `meia` é um pedaço de rua num sentido (`pontos`, `rua`, `juntos` com o traço dela).
 * A volta que passa por uma rua que sai do mapa vira um caminho aberto, da entrada até a saída seguinte.
 */
export function voltasDasRuas(ruas, naBeira) {
  const meias = meiasRuas(ruas)
  const feitas = new Set()
  const voltas = []
  for (const comeco of meias) {
    if (feitas.has(comeco)) continue
    const volta = []
    for (let m = comeco; !feitas.has(m); m = m.depois) {
      feitas.add(m)
      volta.push(m)
    }
    const saidas = volta.flatMap((m, i) => (m.depois === m.gemea && naBeira(...m.pontos[m.pontos.length - 1]) ? [i] : []))
    if (!saidas.length) voltas.push({ meias: doPrimeiroLugar(volta), aberta: false })
    else saidas.forEach((fim, k) => {
      const de = saidas[(k + saidas.length - 1) % saidas.length] + 1
      voltas.push({ meias: de <= fim ? volta.slice(de, fim + 1) : [...volta.slice(de), ...volta.slice(0, fim + 1)], aberta: true })
    })
  }
  return voltas
}

/** A volta contada do ponto mais à esquerda dela: a rua que o mestre fez longe dali não muda por onde ela começa. */
function doPrimeiroLugar(volta) {
  let melhor = 0
  volta.forEach(({ pontos: [[x, y]] }, i) => {
    const [mx, my] = volta[melhor].pontos[0]
    if (x < mx || (x === mx && y < my)) melhor = i
  })
  return [...volta.slice(melhor), ...volta.slice(0, melhor)]
}

function meiasRuas(ruas) {
  const [nos, perto] = [[], new Blocos(6)]
  const noDe = ([x, y]) => {
    let no = perto.perto([x - MESMO_LUGAR, y - MESMO_LUGAR, x + MESMO_LUGAR, y + MESMO_LUGAR]).find((n) => comprimento(n.x - x, n.y - y) < MESMO_LUGAR)
    if (!no) {
      no = { x, y, saem: [] }
      nos.push(no)
      perto.por([x, y, x, y], no)
    }
    return no
  }
  const meias = []
  const ligar = (rua, pontos) => {
    const [a, b] = [noDe(pontos[0]), noDe(pontos[pontos.length - 1])]
    if (a === b && rua.classe !== 'rotatoria') return
    const [ida, volta] = [{ rua, juntos: true, pontos }, { rua, juntos: false, pontos: [...pontos].reverse() }]
    Object.assign(ida, { gemea: volta, ate: b, rumo: rumoDaSaida(ida.pontos) })
    Object.assign(volta, { gemea: ida, ate: a, rumo: rumoDaSaida(volta.pontos) })
    a.saem.push(ida)
    b.saem.push(volta)
    meias.push(ida, volta)
  }
  for (const { rua, linha, total, nos: cruzes } of cruzamentos(ruas)) {
    if (total < MESMO_LUGAR) continue
    const { em } = medirLinha(linha)
    let anda = 0
    const quinas = linha.map((p, i) => ({ p, s: i ? (anda += comprimento(p[0] - linha[i - 1][0], p[1] - linha[i - 1][1])) : 0 }))
    const pedaco = (de, ate) => [em(de), ...quinas.filter(({ s }) => s > de + 0.05 && s < ate - 0.05).map(({ p }) => p), em(ate)]
    const paradas = cruzes.map(({ s }) => s)
    if (rua.classe === 'rotatoria') {
      const volta = paradas.length ? paradas : [0]
      volta.forEach((s, i) => {
        const proxima = volta[i + 1]
        if (proxima !== undefined) ligar(rua, pedaco(s, proxima))
        else if (total - s + volta[0] > MESMO_LUGAR) ligar(rua, [...pedaco(s, total), ...pedaco(0, volta[0]).slice(1)])
      })
      continue
    }
    // Dois cruzamentos no mesmo lugar, ou um colado na ponta, valem um corte só.
    const cortes = [0]
    for (const s of paradas) if (s - cortes[cortes.length - 1] > MESMO_LUGAR) cortes.push(s)
    if (cortes.length > 1 && total - cortes[cortes.length - 1] < MESMO_LUGAR) cortes.pop()
    cortes.push(total)
    for (let i = 1; i < cortes.length; i += 1) ligar(rua, pedaco(cortes[i - 1], cortes[i]))
  }
  // Quem chega por um pedaço sai pelo primeiro à direita: na ordem dos rumos, o que vem logo antes do de volta.
  for (const { saem } of nos) saem.sort((a, b) => a.rumo - b.rumo)
  for (const m of meias) {
    const { saem } = m.ate
    m.depois = saem[(saem.indexOf(m.gemea) + saem.length - 1) % saem.length]
  }
  return meias
}

function rumoDaSaida(pontos) {
  const { em, total } = medirLinha(pontos)
  const [x, y] = em(Math.min(total, RUMO_MEDIDO_A))
  return Math.atan2(y - pontos[0][1], x - pontos[0][0])
}

// ---------------------------------------------------------------- a faixa

/**
 * Por onde o carro anda numa volta: a linha rente ao lado direito, com as esquinas arredondadas. `faixa(classe, juntos)`
 * diz a quantos quadrados do eixo ele vai, para a direita. Devolve `null` se não sobra volta nenhuma.
 */
export function faixaDaVolta({ meias, aberta }, faixa) {
  const lados = []
  for (const { rua, juntos, pontos } of meias) {
    const d = faixa(rua.classe, juntos)
    for (let i = 1; i < pontos.length; i += 1) {
      const [a, b] = [pontos[i - 1], pontos[i]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      if (l < 0.05) continue
      const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      const lado = { a: [a[0] - uy * d, a[1] + ux * d], b: [b[0] - uy * d, b[1] + ux * d], ux, uy, l, d }
      const antes = lados[lados.length - 1]
      // O mesmo rumo na mesma faixa é um lado só, por mais ruas que ele cruze.
      if (antes && Math.abs(antes.d - d) < 0.01 && Math.abs(antes.ux * uy - antes.uy * ux) < 0.004 && antes.ux * ux + antes.uy * uy > 0) Object.assign(antes, { b: lado.b, l: antes.l + l })
      else lados.push(lado)
    }
  }
  // O lado curto demais para a faixa dá meia-volta nele mesmo: some, e os vizinhos se encontram.
  for (;;) {
    if (lados.length < (aberta ? 1 : 2)) return null
    const quinas = lados.map((s, i) => (i || !aberta ? quina(lados[(i + lados.length - 1) % lados.length], s) : [s.a]))
    let virado = -1
    lados.forEach((s, i) => {
      const comeco = quinas[i][quinas[i].length - 1]
      const [fim] = i + 1 < lados.length ? quinas[i + 1] : aberta ? [s.b] : quinas[0]
      if ((fim[0] - comeco[0]) * s.ux + (fim[1] - comeco[1]) * s.uy < 0 && (virado < 0 || s.l < lados[virado].l)) virado = i
    })
    if (virado < 0) return arredondar([...quinas.flat(), ...(aberta ? [lados[lados.length - 1].b] : [])], aberta)
    lados.splice(virado, 1)
  }
}

/** Onde a faixa de um lado encontra a do seguinte: um ponto na esquina, dois onde não há esquina que sirva. */
function quina(q, s) {
  const seno = q.ux * s.uy - q.uy * s.ux
  const cosseno = q.ux * s.ux + q.uy * s.uy
  const recuado = (r) => [[q.b[0] - q.ux * r, q.b[1] - q.uy * r], [s.a[0] + s.ux * r, s.a[1] + s.uy * r]]
  if (Math.abs(seno) < RETO) return cosseno < 0 ? recuado(RECUO_DO_RETORNO) : Math.abs(q.d - s.d) < 0.3 ? [[(q.b[0] + s.a[0]) / 2, (q.b[1] + s.a[1]) / 2]] : recuado(Math.min(TROCA_DE_FAIXA, q.l * 0.4, s.l * 0.4))
  if (seno < 0 && cosseno < BICO) return recuado(0)
  const t = ((s.a[0] - q.b[0]) * s.uy - (s.a[1] - q.b[1]) * s.ux) / seno
  return [[q.b[0] + q.ux * t, q.b[1] + q.uy * t]]
}

function arredondar(p, aberta) {
  const linha = []
  p.forEach((c, i) => {
    if (aberta && (!i || i === p.length - 1)) {
      linha.push(c)
      return
    }
    const [a, b] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]]
    const [la, lb] = [comprimento(a[0] - c[0], a[1] - c[1]) || 1, comprimento(b[0] - c[0], b[1] - c[1]) || 1]
    const r = Math.min(RAIO_DA_CURVA, la / 2, lb / 2)
    const [de, ate] = [c.map((v, e) => v + ((a[e] - v) / la) * r), c.map((v, e) => v + ((b[e] - v) / lb) * r)]
    const reto = Math.abs(((c[0] - a[0]) / la) * ((b[1] - c[1]) / lb) - ((c[1] - a[1]) / la) * ((b[0] - c[0]) / lb)) < 0.05
    for (const t of reto ? [0.5] : [0, 0.25, 0.5, 0.75, 1]) linha.push([0, 1].map((e) => (1 - t) ** 2 * de[e] + 2 * t * (1 - t) * c[e] + t * t * ate[e]))
  })
  if (!aberta) linha.push(linha[0])
  return linha.map((c) => c.map(curto))
}

/** A faixa de fora de cada classe: a de quem dá a volta no quarteirão. */
export const faixaDeFora = (classe, juntos) => (juntos ? CLASSES[classe].mao : -CLASSES[classe].contramao)
