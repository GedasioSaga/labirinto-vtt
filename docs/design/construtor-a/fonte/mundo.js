/**
 * O COMEÇO: o terreno vazio (costa à esquerda, rio que desce até ela, mata em volta) e, para quem não quer começar do
 * zero, a cidade pronta. A pronta é feita com os mesmos gestos do mestre, por isso tudo nela se edita do mesmo jeito.
 */
import { comprimento, curto, sorte } from '../../cidades/fonte/contas.js'
import { aguaEm, passarDaMoldura } from '../../cidades/fonte/agua.js'
import { Mesa, Recusa } from './mesa.js'
import { Cidade } from './cidade.js'
import { fazerAosPoucos, manchaDoContorno, pintarZona, porRua } from './gestos.js'
import { porArea, porMuro, porObra, semearMata } from './terreno.js'
import { darForma } from './bairro.js'

const TAMANHO = [720, 540]
/** Onde a tela abre: a clareira entre a costa e o rio. */
export const COMECO = [196, 262]
export const TAMANHOS_DE_CIDADE = [['vila', 'Vila', 'umas 130 casas'], ['cidade', 'Cidade murada', 'umas 450 casas'], ['enorme', 'Capital', 'umas 3.000 casas']]

const NPCS = [
  { nome: 'Iria Mourão', oficio: 'taverneiro', ela: true, jeito: 'sabe de tudo que chega pelo porto' },
  { nome: 'Capitão Breno', oficio: 'guarda', ela: false, jeito: 'cobra favores antigos' },
  { nome: 'Velho Tibério', oficio: 'curandeiro', ela: false, jeito: 'troca remédio por histórias' },
  { nome: 'Nádia Ferraz', oficio: 'ferreiro', ela: true, jeito: 'marca cada peça com um pássaro' },
  { nome: 'Oto, o Mudo', oficio: 'mendigo', ela: false, jeito: 'vê tudo e não diz nada' },
]

/** Roda até o fim um trabalho feito aos pedaços e devolve o que ele devolve. */
const ateOFim = (passos) => {
  let p = passos.next()
  while (!p.done) p = passos.next()
  return p.value
}
/** A mesma semente, o mesmo terreno. */
export const terrenoVazio = (semente = 7) => ateOFim(terrenoAosPoucos(semente))

export function* terrenoAosPoucos(semente = 7) {
  const [largura, altura] = TAMANHO
  const mesa = new Mesa(largura, altura, semente)
  const c = new Cidade(mesa)
  const q = (k) => sorte(semente, 501, k)
  c.mesa.abre('Começar')
  {
    const costa = []
    for (let y = -20, k = 0; y <= altura + 20; y += 36, k += 1) costa.push([88 + Math.sin(y * 0.014 + q(1) * 6) * 24 + (q(10 + k) - 0.5) * 22, y])
    const rio = [[largura * 0.72 + q(2) * 60, -14]]
    for (const [k, [x, y]] of [[470, 70], [400, 128], [318, 158], [262, 196], [176, 330], [116, 372], [60, 392]].entries()) rio.push([x + (q(30 + k) - 0.5) * 26, y + (q(40 + k) - 0.5) * 22])
    // O rio contorna a clareira por cima e por baixo dela.
    rio.splice(5, 0, [286, 268])
    mesa.poe('aguas', { qual: 'mar', faz: 'agua', p: passarDaMoldura([[-30, -30], ...costa, [-30, altura + 30]], largura, altura).map((v) => v.map(curto)), folga: 0, beira: 'praia', ordem: 1 })
    mesa.poe('aguas', { qual: 'rio', faz: 'agua', p: rio.map((v) => v.map(curto)), raio: 6, beira: 'praia', ordem: 2 })
    yield
    c.campo()
    yield
    yield* semearMata(c, COMECO)
    for (const n of NPCS) mesa.poe('npcs', { casa: 0, ...n })
  }
  c.mesa.fecha()
  mesa.feitos = []
  c.atualizarLotes()
  c.foco = [...COMECO]
  return c
}

/** O gesto de dentro da receita que não couber é só pulado: o resto da cidade continua. */
const tentar = (f) => {
  try {
    return f()
  } catch (erro) {
    if (erro instanceof Recusa) return null
    throw erro
  }
}

const RECEITAS = {
  vila: { raios: [19, 41, 63], saidas: 6, muro: false, longe: 92 },
  cidade: { raios: [20, 43, 66, 89, 112, 135], saidas: 9, muro: 124, longe: 196 },
  enorme: { raios: [20, 43, 66, 89, 112, 135, 158, 181], saidas: 12, muro: 124, longe: 214, leste: true },
}

/** A cidade pronta, num gesto só: um Ctrl+Z devolve o terreno vazio. Os lotes ficam à espera de casa. */
export const cidadePronta = (c, semente, tamanho, estilo) => ateOFim(cidadeAosPoucos(c, semente, tamanho, estilo))

export function* cidadeAosPoucos(c, semente, tamanho, estilo = 'medieval') {
  const receita = RECEITAS[tamanho]
  const [cx, cy] = [COMECO[0] + (tamanho === 'vila' ? -8 : 4), COMECO[1] - (tamanho === 'vila' ? 0 : 6)]
  const q = (...k) => sorte(semente, 601, ...k)
  yield* fazerAosPoucos(c, 'Começar com uma cidade pronta', [cx, cy], receber())

  function* receber() {
    const jeito = (tipo) => ({ tipo, estilo })
    const seco = ([x, y], folga = 5) => aguaEm(c.campo(), x, y) < -folga
    const rua = (p, tipo, nascem, extra) => tentar(() => porRua(c, p, { tipo, nascem: nascem && jeito(nascem), ...extra }))
    // Os anéis só em terra: cada trecho seco de uma volta é uma rua.
    const saidas = Array.from({ length: receita.saidas }, (_, k) => ((k + 0.5 + (q(1, k) - 0.5) * 0.35) / receita.saidas) * Math.PI * 2)
    const treme = receita.raios.map((_, i) => q(2, i) * 6)
    const raioEm = (i, a) => receita.raios[i] * (1 + 0.07 * Math.sin(a * 2 + treme[i]) + 0.045 * Math.sin(a * 3 + treme[i] * 2))
    const noAnel = (i, a) => [cx + Math.cos(a) * raioEm(i, a), cy + Math.sin(a) * raioEm(i, a) * 0.92]
    for (const [k, a] of saidas.entries()) {
      const p = []
      for (let r = receita.raios[0] - 2; r < receita.longe; r += 24) {
        const torto = a + (q(3, k, Math.round(r)) - 0.5) * 0.12
        const v = [cx + Math.cos(torto) * r, cy + Math.sin(torto) * r * 0.92]
        if (!seco(v, 4) && r > 40) {
          // O rio se atravessa com ponte; no mar a rua acaba.
          const alem = [cx + Math.cos(torto) * (r + 24), cy + Math.sin(torto) * (r + 24) * 0.92]
          if (!seco(alem, 4)) break
          continue
        }
        p.push(v)
      }
      if (p.length > 1) rua(p, k % 2 ? 'pedra' : 'avenida', null)
      yield
    }
    for (const [i] of receita.raios.entries()) {
      const n = 24 + i * 8
      let trecho = []
      const fechar = () => {
        if (trecho.length > 3) rua(trecho, i ? 'pedra' : 'avenida', null)
        trecho = []
      }
      yield
      const volta = Array.from({ length: n }, (_, k) => noAnel(i, (k / n) * Math.PI * 2))
      if (volta.every((v) => seco(v))) {
        rua([...volta.filter((_, k) => k % 2 === 0), volta[0]], i ? 'pedra' : 'avenida', null)
        continue
      }
      const molhado = volta.findIndex((v) => !seco(v))
      for (let k = 0; k <= n; k += 1) {
        const v = volta[(molhado + k) % n]
        if (seco(v)) trecho.push(v)
        else fechar()
      }
      fechar()
    }
    if (receita.leste) for (const p of grade(cx + GRADE[0], cy + GRADE[1], cx + GRADE[2], cy + GRADE[3])) {
      rua(p, 'pedra', null, { reta: true })
      yield
    }
    // Travessas no meio dos quarteirões grandes, para ninguém morar sem rua.
    for (let i = 2; i < receita.raios.length; i += 1) {
      for (let k = 0; k < saidas.length; k += 1) {
        const [a, b] = [saidas[k], saidas[(k + 1) % saidas.length] + (k + 1 === saidas.length ? Math.PI * 2 : 0)]
        const partes = Math.max(1, Math.round(((b - a) * receita.raios[i]) / 46))
        for (let m = 1; m < partes; m += 1) {
          const t = a + ((b - a) * m) / partes
          const p = [noAnel(i - 1, t), noAnel(i, t + (q(4, i, k, m) - 0.5) * 0.06)]
          if (p.every((v) => seco(v, 3))) rua(p, 'cascalho', null, { reta: true })
          yield
        }
      }
    }
    tentar(() => porArea(c, 'praca', { contorno: Array.from({ length: 24 }, (_, k) => noAnel(0, (k / 24) * Math.PI * 2)).map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8]) }, { barracas: true, arvores: true, meio: estilo === 'imperio' ? 'estatua' : 'chafariz' }))
    // O que nasce onde: o comércio em volta da praça, o templo de um lado, os nobres do outro, a gente simples por fora.
    const nobre = q(5) * Math.PI * 2
    const oficina = nobre + Math.PI * (0.8 + q(6) * 0.4)
    const perto = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
    const porAnel = [...receita.raios, receita.longe + 14]
    /** `[zona, contorno]`: cada bairro ganha a forma do gomo dele depois de a cidade toda estar de pé. */
    const formas = []
    for (let i = 0; i < porAnel.length; i += 1) {
      const dentro = i ? porAnel[i - 1] : 17
      const r = (dentro + porAnel[i]) / 2
      const lados = saidas.map((a, k) => [a, saidas[(k + 1) % saidas.length] + (k + 1 === saidas.length ? Math.PI * 2 : 0)])
      const tipos = lados.map(([a, b], k) => {
        const meio = (a + b) / 2
        const v = [cx + Math.cos(meio) * r, cy + Math.sin(meio) * r * 0.92]
        return i === 0 ? 'comercio' : aguaEm(c.campo(), v[0] - 26, v[1]) > 0 && i > 1 ? 'porto' : i > 0 && i < 4 && perto(meio, nobre) < 0.5 ? 'nobre' : i === 1 && k === Math.floor(q(7) * saidas.length) ? 'templo' : i > 1 && perto(meio, oficina) < 0.45 ? 'oficina' : i < (tamanho === 'enorme' ? 9 : 3) ? 'densas' : 'simples'
      })
      // Vizinhos do mesmo tipo são um bairro só: sozinho, um gomo tem meia dúzia de casas.
      for (let k = 0; k < tipos.length; k += 1) {
        const [a] = lados[k]
        const de = k
        while (k + 1 < tipos.length && k - de < 2 && tipos[k + 1] === tipos[de]) k += 1
        const [, b] = lados[k]
        const passos = 8 * (k - de + 1)
        const arco = (raio) => Array.from({ length: passos + 1 }, (_, s) => [cx + Math.cos(a + ((b - a) * s) / passos) * raio, cy + Math.sin(a + ((b - a) * s) / passos) * raio * 0.92])
        const gomo = [...arco(porAnel[i] + 1), ...arco(dentro - 1).reverse()]
        const feita = tentar(() => pintarZona(c, manchaDoContorno(gomo), jeito(tipos[de])))
        if (feita) formas.push([feita.valor, gomo])
        yield
      }
    }
    if (receita.leste) for (const { tipo, contorno, praca } of bairrosDaGrade(q)) {
      const noMapa = (p) => p.map(([x, y]) => [cx + x, cy + y])
      if (praca) tentar(() => porArea(c, 'praca', { contorno: noMapa(praca) }, { barracas: tipo === 'comercio', arvores: true, meio: tipo === 'nobre' ? 'estatua' : 'poco' }))
      const feita = tentar(() => pintarZona(c, manchaDoContorno(noMapa(contorno)), jeito(tipo)))
      if (feita) formas.push([feita.valor, noMapa(contorno)])
      yield
    }
    yield
    if (receita.muro) {
      // A muralha corre no meio do caminho entre dois anéis de rua: assim ela só cruza as saídas.
      const i = receita.raios.findIndex((r) => r > receita.muro)
      const volta = Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI * 2).map((a) => [0, 1].map((e) => (noAnel(i - 1, a)[e] + noAnel(i, a)[e]) / 2))
      tentar(() => porMuro(c, volta, { fechada: true, largura: 2.4 }))
    }
    yield
    // Todo bairro da cidade pronta já nasce com contorno: puxar, mover e refazer valem nele como num desenhado à mão.
    for (const [id, contorno] of formas) {
      tentar(() => darForma(c, id, { contorno, comAsRuas: true }))
      yield
    }
    lavouras(c, cx, cy, receita, q)
    yield
    porto(c, cy)
  }
}

/** A cidade nova da capital, a leste: onde ela fica (contado do meio da cidade) e o tamanho do quarteirão. */
const GRADE = [214, -236, 508, 268]
const [QUARTEIRAO_X, QUARTEIRAO_Y] = [42, 21]
function* grade(x0, y0, x1, y1) {
  for (let x = x0; x <= x1; x += QUARTEIRAO_X) yield [[x, y0], [x, y1]]
  for (let y = y0; y <= y1; y += QUARTEIRAO_Y) yield [[x0, y], [x1, y]]
}
/** Bairros de dois quarteirões por quatro. O limite passa no meio do quarteirão: os dois lados da rua são do mesmo. */
function* bairrosDaGrade(q) {
  const [colunas, linhas] = [4, 6]
  const corte = (k, n, de, ate, passo, meio) => (k === 0 ? de - 10 : k === n ? ate + 14 : de + passo * k - meio)
  for (let i = 0; i < colunas; i += 1) {
    for (let j = 0; j < linhas; j += 1) {
      const [x0, x1] = [i, i + 1].map((k) => corte(k, colunas, GRADE[0], GRADE[2], QUARTEIRAO_X * 2, QUARTEIRAO_X / 2))
      const [y0, y1] = [j, j + 1].map((k) => corte(k, linhas, GRADE[1], GRADE[3], QUARTEIRAO_Y * 4, QUARTEIRAO_Y / 2))
      const v = q(13, i, j)
      const tipo = i === 1 && j === 2 ? 'comercio' : v < 0.84 ? 'densas' : v < 0.9 ? 'simples' : v < 0.95 ? 'nobre' : 'oficina'
      const [px, py] = [GRADE[0] + QUARTEIRAO_X * 2 * i + 4, GRADE[1] + QUARTEIRAO_Y * (4 * j + 1) + 3.5]
      const temPraca = tipo === 'comercio' || tipo === 'nobre' || q(14, i, j) < 0.12
      yield { tipo, contorno: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], praca: temPraca ? [[px, py], [px + QUARTEIRAO_X - 8, py], [px + QUARTEIRAO_X - 8, py + QUARTEIRAO_Y - 7], [px, py + QUARTEIRAO_Y - 7]] : null }
    }
  }
}

function lavouras(c, cx, cy, receita, q) {
  const tipos = ['trigo', 'verdura', 'arada', 'pasto']
  for (let k = 0, postas = 0; k < 40 && postas < 9; k += 1) {
    const a = q(8, k) * Math.PI * 2
    const r = receita.longe + 22 + q(9, k) * 46
    const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85]
    const [w, h, g] = [22 + q(10, k) * 16, 14 + q(11, k) * 10, q(12, k) * 3.1]
    const p = [[-w, -h], [w, -h * 0.8], [w * 0.9, h], [-w * 0.94, h * 0.9]].map(([u, v]) => [x + (u * Math.cos(g) - v * Math.sin(g)) / 2, y + (u * Math.sin(g) + v * Math.cos(g)) / 2])
    if (!p.every(([u, v]) => u > 12 && v > 12 && u < c.mesa.largura - 12 && v < c.mesa.altura - 12 && aguaEm(c.campo(), u, v) < -5 && !c.ruas.perto([u - 4, v - 4, u + 4, v + 4]).length) || [...c.mesa.t.areas.values()].some((o) => comprimento(o.p[0][0] - x, o.p[0][1] - y) < 34)) continue
    if (tentar(() => porArea(c, 'plantacao', { contorno: p }, { lavoura: tipos[postas % 4], giro: g }))) postas += 1
  }
}

/** O quebra-mar abraça a enseada e um píer sai da praia. */
function porto(c, cy) {
  const margem = (y) => {
    let x = 10
    while (x < 200 && aguaEm(c.campo(), x, y) > 0) x += 1
    return x
  }
  const [a, b] = [cy - 40, cy + 34]
  tentar(() => porObra(c, 'quebramar', [[margem(a) + 3, a], [margem(a) - 22, a - 2], [margem(a) - 42, a + 16], [margem(a) - 46, a + 38]]))
  tentar(() => porObra(c, 'pier', [[margem(b) + 2, b], [margem(b) - 20, b + 1]]))
  tentar(() => porObra(c, 'pier', [[margem(b - 18) + 2, b - 18], [margem(b - 18) - 17, b - 18]]))
}
