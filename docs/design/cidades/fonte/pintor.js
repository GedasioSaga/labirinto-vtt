/**
 * O PINTOR: uma cena entra, um azulejo de 256 x 256 em RGBA sai. Tudo em bytes, sem canvas: é o mesmo na página
 * (dentro do Worker) e na folha de provas do node. Telhado, chão e sombra são os do programa (`client/src`, só
 * leitura); os objetos chegam prontos em `pecas` (pintados pelo `montar.cjs`).
 *
 * Ordem: chão, água e margem, ruas, pontes e cais, coisas baixas, sombras, telhados (do mais baixo ao mais alto), copas, muralha.
 * Cada telhado é pintado já no giro final: carimbo girado leva a luz para o lado errado.
 */
import { COR_DA_SOMBRA_RGB, DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { pintarPedaco, sementeDoChao, torcaoDaTextura } from '@programa/texturas/meioTermo/chaoNoMundo'
import { comecarTelhado } from '@programa/texturas/telhado'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from './contas.js'
import { PRIMEIRA_VILA, lerPintura } from './cidade.js'
import { LADO_DO_AZULEJO as S, NIVEIS, PX, ladoEmQuadrados, mansardas } from './cena.js'
import { cadaPixel, suave } from './pincel.js'
import { criarPintorDaAgua } from './pintorDaAgua.js'
import { criarPintorDeHoje } from './hoje/pintorDeHoje.js'
import { criarPintorDoAlto } from './altas/pintorDoAlto.js'
import { acenderFolha } from './altas/folhaDaLuz.js'
import { SOMBRA_AZUL, contornoDaSombra, corDeLonge, criarEnfeitesBrancos, laje, pintarTelhadoBranco } from './branca/pintorBranco.js'
import { vesteDoAnexo } from './branca/estiloBranco.js'
import { SOMBRA_DA_TARDE, luzesDoMar } from './hora.js'
import { criarPintorDoImperio, ehDoImperio, luzesDoImperio, pintarTelhadoDoImperio } from './imperio/pintorDoImperio.js'
import { criarPintorDosDegraus } from './formatos/pintorDosDegraus.js'
import { cidadeDaCena } from './terreno/cidadeDaCena.js'
import { criarPintorDoCampo } from './terreno/pintorDoCampo.js'
import { criarPintorDoTerreno } from './terreno/pintorDoTerreno.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** O beiral que o programa põe em volta do telhado, em px do mapa: o contorno entra encolhido para ele caber no lote. */
const BEIRAL = 8
const FORCA_DA_SOMBRA = 0.4
const GUARDA_DE_TELHADOS = 56 * 1024 * 1024
const GUARDA_DE_CHAO = 150
/** Com tantos telhados a guarda não cabe em todos os níveis: fica só o pedido, e o de longe parte de uma pintura menor. */
const TELHADOS_DEMAIS = 4000
/** Deste nível para cima uma casa tem poucos pixels: o telhado é a cor média de cada água, sem telha nem sombra fina. */
const NIVEL_DE_LONGE = 5

/** Trigo, verdura, terra arada e pasto: a planta clara e o rego escuro de cada uma. */
const TINTAS_DA_LAVOURA = [[[178, 158, 104], [156, 134, 84]], [[130, 154, 92], [112, 138, 80]], [[150, 122, 90], [130, 102, 72]], [[146, 164, 100], [132, 152, 92]]]
/** Os chãos da rua; o número é o que o azulejo guarda por pixel. */
const RUAS = ['terra-batida', 'cascalho', 'paralelepipedo', 'lajotas']
/** As lajotas do programa são quase brancas: numa praça inteira elas estouram. */
const LUZ_DO_CHAO = [0.9, 0.98, 1.1, 0.82]
const PEDRA = [168, 162, 150]
/** No fim de tarde a sombra perde o azul e pega o roxo do céu. */
const SOMBRA_ROXA = [66, 56, 88]
const PLANTAS_COMUNS = 14 // depois delas vêm as plantas das vilas do império
const LAJE = [0, 0, 0]
const ARDOSIA = [92, 102, 112]

export function criarPintor({ plantas, objetos, ladrilhos }) {
  const pecas = new Map(objetos.map((o) => [o.nome, prepararPeca(o)]))
  const chaos = new Map()
  const pedacos = new Map()
  const telhadosPintados = new Map()
  const coresDeLonge = new Map()
  let bytesDosTelhados = 0
  let cena = null
  let perto = null
  let tintaDaSombra = COR_DA_SOMBRA_RGB
  /** Quanto a sombra se estica: o sol baixo da tarde. */
  let estica = 1
  let pedraDoMuro = PEDRA
  let folhaDaLuz = null

  // Os mesmos rascunhos para todos os azulejos: alocar 2 MB a cada um seria o trabalho do coletor de lixo.
  const cor = new Float32Array(S * S * 3)
  const sombra = new Float32Array(S * S)
  const dono = new Int16Array(S * S)
  const doMuro = new Float32Array(S * S)
  const aoLongo = new Float32Array(S * S)
  const dirX = new Float32Array(S * S)
  const dirY = new Float32Array(S * S)
  const daRua = new Float32Array(S * S)
  const doChao = new Uint8Array(S * S)

  const daAgua = criarPintorDaAgua({ cor, sombra, pedaco, escurecer })

  const doTerreno = criarPintorDoTerreno({ cor, desenharPeca })
  const doCampo = criarPintorDoCampo({ cor, daRua })
  const deHoje = criarPintorDeHoje({ cor, dono, pedaco, desenharPeca, carimbarTelhado, pecas, doTerreno, doCampo })
  const doAlto = criarPintorDoAlto({ cor, dono, pedaco, escurecer, desenharPeca })
  const brancos = criarEnfeitesBrancos({ cor, escurecer })
  const imperial = criarPintorDoImperio({ cor, escurecer })
  const degraus = criarPintorDosDegraus({ cor, escurecer, sol: [SX, SY] })

  /** `mascara()` é a do último azulejo pintado: onde o véu da água não passa. Nas cidades de hoje, onde o carro não aparece. */
  return { trocarCena, pintarAzulejo, mascara: () => (cena.tema ? deHoje.mascara() : daAgua.mascara()), luz: () => (cena.tema ? deHoje.luz() : cena.relevo && !cena.hora ? doAlto.luz() : folhaDaLuz) }

  function trocarCena(nova) {
    cena = nova
    doCampo.trocarCena(cena)
    if (cena.tema) {
      deHoje.trocarCena(cena)
      return
    }
    estica = cena.hora === 'tarde' ? SOMBRA_DA_TARDE : 1
    tintaDaSombra = cena.hora === 'tarde' ? SOMBRA_ROXA : cena.estilo ? SOMBRA_AZUL : COR_DA_SOMBRA_RGB
    pedraDoMuro = cena.estilo ? cena.estilo.parede.map((v) => v * 0.95) : cena.imperio ? cena.imperio.muro : PEDRA
    const daSombra = estica * (cena.estilo ? 3.8 : 1.6) + 0.9
    perto = { ruas: new Blocos(16), telhados: new Blocos(16), enfeites: new Blocos(16), muros: new Blocos(16), torres: new Blocos(16), portoes: new Blocos(16), terra: null }
    cena.ruas.forEach((rua) => {
      for (let i = 1; i < rua.linha.length; i += 1) perto.ruas.por(caixaDosPontos([rua.linha[i - 1], rua.linha[i]], rua.largura / 2 + 1), { a: rua.linha[i - 1], b: rua.linha[i], r: rua.largura / 2, rua })
    })
    cena.telhados.forEach((t, i) => {
      const area = comprimento(t.cantos[1][0] - t.cantos[0][0], t.cantos[1][1] - t.cantos[0][1]) * comprimento(t.cantos[3][0] - t.cantos[0][0], t.cantos[3][1] - t.cantos[0][1])
      const h = sorte(3, Math.round(t.cantos[0][0] * 8), Math.round(t.cantos[0][1] * 8))
      const pronto = { ...t, i, altura: t.veste ? t.veste.alto : 0.75 + area / 95 + (h < 0.22 ? 0.35 : 0) + h * 0.12, claro: 0.93 + sorte(4, Math.round(t.cantos[0][0] * 8), Math.round(t.cantos[0][1] * 8)) * 0.15, quente: (h - 0.5) * 0.07 }
      perto.telhados.por(caixaDosPontos(t.cantos, daSombra), pronto)
    })
    for (const e of cena.enfeites) {
      const caixa = caixaDosPontos(e.cantos || (e.a ? [e.a, e.b] : [[e.x, e.y]]), e.cantos || e.a ? 1.5 : e.raio ? e.raio + 0.5 : e.tipo === 'moinho' ? 19 * e.tam + 3 : e.tipo === 'campanario' ? 9 : ehComprida(e.peca) ? 7.5 : 4)
      if (e.tipo === 'puxado' && cena.estilo) {
        const veste = vesteDoAnexo(e.jeito)
        perto.telhados.por(caixaDosPontos(e.cantos, daSombra), { cantos: e.cantos, pintura: 0, veste, i: 20000 + (e.jeito % 9000), altura: veste.alto, claro: 0.94 + (e.jeito % 10) / 80, quente: 0 })
      } else if (e.tipo === 'puxado') {
        // O puxado é um telhado mais baixo, encostado no fundo da casa.
        const telha = [['tabuinhas', '#7f7062'], ['madeira', '#7b776e'], ['telhas', '#8a5a46'], ['palha', '#a39478']][e.jeito % 4]
        perto.telhados.por(caixa, { cantos: e.cantos, pintura: e.jeito % 3 === 0 ? 0 : 1 + (e.jeito % 2) * 3, telha: telha[0], cor: telha[1], i: 20000 + (e.jeito % 9000), altura: 0.45, claro: 0.92 + (e.jeito % 10) / 80, quente: 0 })
      } else perto.enfeites.por(caixa, e)
    }
    for (const m of cena.muralhas) {
      for (const linha of m.linhas) {
        for (let i = 1; i < linha.length; i += 1) {
          // As ameias contam do lugar no mapa, não do começo do traço: o muro visto aos pedaços emenda certo.
          const [a, b] = [linha[i - 1], linha[i]].sort((p, q) => p[0] - q[0] || p[1] - q[1])
          const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
          perto.muros.por(caixaDosPontos([a, b], m.largura / 2 + 2.6 * estica), { a, b, s: (a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / l, r: m.largura / 2 })
        }
      }
      for (const t of m.torres) perto.torres.por([t.x - t.raio - 3, t.y - t.raio - 3, t.x + t.raio + (t.alto || 3) * estica, t.y + t.raio + (t.alto || 3) * estica], t)
      for (const p of m.portoes) perto.portoes.por([p.x - p.vao - 2, p.y - p.vao - 2, p.x + p.vao + 2, p.y + p.vao + 2], { ...p, r: m.largura / 2 })
    }
    perto.terra = terraPisada()
    folhaDaLuz = null
    if (cena.hora) {
      perto.luzes = new Blocos(16)
      for (const l of cena.imperio ? [...luzesDoMar(cena), ...luzesDoImperio(cena)] : luzesDoMar(cena)) perto.luzes.por([l.x - l.r, l.y - l.r, l.x + l.r, l.y + l.r], l)
    }
    daAgua.trocarCena(cena)
    degraus.trocarCena(cena)
    if (cena.relevo) doAlto.trocarCena(cena)
    if (cena.imperio) imperial.trocarCena(cena, estica)
    if (cena.terreno) doTerreno.trocarCena(cena, cidadeDaCena(cena), estica)
  }

  /**
   * Quanto da grama virou terra, por quadrado: 1 junto de casa e rua, some em ~6 quadrados. Sai só do que se vê
   * (casa e rua), então a borda da cidade desbota sozinha e a jogadora vê o mesmo chão.
   */
  function terraPisada() {
    const L = cena.largura + 1
    const A = cena.altura + 1
    const d = new Float32Array(L * A).fill(20)
    const marcar = (x, y) => {
      const i = Math.round(x)
      const j = Math.round(y)
      if (i >= 0 && j >= 0 && i < L && j < A) d[j * L + i] = 0
    }
    for (const t of cena.telhados) {
      const [a, b, , e] = t.cantos
      for (let u = 0; u <= 1.01; u += 0.16) for (let v = 0; v <= 1.01; v += 0.16) marcar(a[0] + (b[0] - a[0]) * u + (e[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (e[1] - a[1]) * v)
    }
    for (const r of cena.ruas) if (r.chao === 'terra-batida') for (const [x, y] of r.linha) marcar(x, y)
    const passa = (q, v, custo) => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
    for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
    for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
    const terra = new Float32Array(L * A)
    for (let q = 0; q < d.length; q += 1) terra[q] = 1 - suave(0.4, 6.5, d[q])
    return { L, A, terra }
  }

  // -------------------------------------------------------------- chão

  function chaoDoPrograma(id) {
    let chao = chaos.get(id)
    if (chao) return chao
    const t = ladrilhos.find((l) => l.id === id)
    chao = { ladrilho: { lado: t.lado, pixels: t.pixels }, ladoNoMundo: t.casas ? t.casas * PX : 200, semente: sementeDoChao(id), torcao: torcaoDaTextura(t), manchas: false, vida: t.vida }
    chaos.set(id, chao)
    return chao
  }

  function pedaco(id, nivel, i, j) {
    const chave = `${id}|${nivel}|${i}|${j}`
    let p = pedacos.get(chave)
    if (p) {
      pedacos.delete(chave)
      pedacos.set(chave, p)
      return p
    }
    p = pintarPedaco(chaoDoPrograma(id), { i, j, nivel })
    pedacos.set(chave, p)
    if (pedacos.size > GUARDA_DE_CHAO) pedacos.delete(pedacos.keys().next().value)
    return p
  }

  /** Quanto o chão deste ponto é pisado, com a beira comida pelo ruído. */
  function pisadaEm(x, y) {
    const { L, A, terra } = perto.terra
    const [i, j] = [entre(Math.floor(x), 0, L - 2), entre(Math.floor(y), 0, A - 2)]
    const [f, g, k] = [entre(x - i, 0, 1), entre(y - j, 0, 1), j * L + i]
    const p = mistura(mistura(terra[k], terra[k + 1], f), mistura(terra[k + L], terra[k + L + 1], f), g)
    return p > 0.02 ? entre(p + (ruido(x * 0.21, y * 0.21) * 0.9 + ruido(x * 0.83 + 40, y * 0.83) * 0.5) * Math.min(1, p * 2), 0, 1) : 0
  }

  function pintarChao(T) {
    const { x0, y0, passo, nivel, i, j } = T
    const grama = pedaco('grama', nivel, i, j)
    const seca = Boolean(cena.estilo || (cena.imperio && cena.imperio.seco))
    const terra = pedaco(seca ? 'areia' : 'terra-batida', nivel, i, j)
    const [seco, tr, tg, tb, cheio] = seca ? [0.42, 1, 1, 1, 0.96] : [0, 0.94, 0.94, 0.94, 0.86]
    const [mapa, areal] = [perto.terra, seca && cena.imperio ? imperial.areal : () => 0.14]
    let q = 0
    for (let py = 0; py < S; py += 1) {
      const y = y0 + (py + 0.5) * passo
      const jy = entre(Math.floor(y), 0, mapa.A - 2)
      const fy = entre(y - jy, 0, 1)
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = x0 + (px + 0.5) * passo
        const ix = entre(Math.floor(x), 0, mapa.L - 2)
        const fx = entre(x - ix, 0, 1)
        const k = jy * mapa.L + ix
        const pisada = mistura(mistura(mapa.terra[k], mapa.terra[k + 1], fx), mistura(mapa.terra[k + mapa.L], mapa.terra[k + mapa.L + 1], fx), fy)
        const largo = ruido(x * 0.21, y * 0.21)
        const n = largo * 0.7 + ruido(x * 0.83 + 40, y * 0.83) * 0.5
        const m = entre(pisada * 0.62 + (pisada > 0.02 ? n * 0.55 * Math.min(1, pisada * 2) : 0) + (seco ? areal(x, y) + (pisada > 0.12 ? seco * 1.5 * pisada : 0) : 0), 0, cheio)
        const o = q * 4
        // O verde do programa, um tom mais calmo: aqui ele cobre o mapa inteiro e ao lado dele estão 300 telhados.
        const [r, g, b] = [grama[o], grama[o + 1], grama[o + 2]]
        const cinza = r * 0.3 + g * 0.59 + b * 0.11
        const luz = 0.9 + largo * 0.07
        const gr = mistura(r, cinza, 0.3) * luz + 9
        const gg = mistura(g, cinza, 0.27) * luz
        const gb = mistura(b, cinza, 0.3) * luz * 0.9
        const c = q * 3
        // No sul a relva é seca: puxa para o palha, em manchas.
        const palha = seco && entre(seco + n * 0.5, 0, 0.8)
        cor[c] = mistura(mistura(gr, 184 * luz, palha), seco ? terra[o] * 0.45 + 122 : terra[o] * tr, m)
        cor[c + 1] = mistura(mistura(gg, 172 * luz, palha), seco ? terra[o + 1] * 0.45 + 117 : terra[o + 1] * tg, m)
        cor[c + 2] = mistura(mistura(gb, 120 * luz, palha), seco ? terra[o + 2] * 0.45 + 108 : terra[o + 2] * tb, m)
      }
    }
  }

  /** Distância com sinal até a rua (dentro = negativa) e o chão da mais larga que cobre o pixel. */
  function pintarRuas(T) {
    const { passo } = T
    const segs = perto.ruas.perto(T.caixa)
    const pracas = cena.pracas.filter((p) => tocam(caixaDosPontos(p, 1), T.caixa))
    const patios = T.enfeites.filter((e) => e.tipo === 'patio')
    if (!segs.length && !pracas.length && !patios.length) return
    daRua.fill(9)
    doChao.fill(255)
    // A mais larga por cima; a praça (lajotas) por cima de todas: a rua chega até ela e para.
    const peso = (s) => s.r + (s.rua.chao === 'lajotas' ? 9 : 0)
    segs.sort((a, b) => peso(a) - peso(b))
    let largo = 0
    for (const s of segs) {
      const qual = RUAS.indexOf(s.rua.chao)
      if (s.r > largo) largo = s.r
      cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + 0.5), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
        if (d < daRua[q]) daRua[q] = d
        if (d < 0.02 || doChao[q] === 255) doChao[q] = qual
      })
    }
    for (const p of pracas) {
      cadaPixel(T, caixaDosPontos(p, 0.2), (q, x, y) => {
        const d = -distanciaAoContorno(p, x, y)
        if (d < daRua[q]) daRua[q] = d
        if (d < 0.1 || doChao[q] === 255) doChao[q] = 3
      })
    }
    for (const e of patios) {
      cadaPixel(T, [e.x - e.raio - 1, e.y - e.raio - 1, e.x + e.raio + 1, e.y + e.raio + 1], (q, x, y) => {
        const a = Math.atan2(y - e.y, x - e.x)
        const d = comprimento(x - e.x, y - e.y) - e.raio * (0.94 + 0.1 * Math.sin(a * 3 + e.jeito))
        if (d >= daRua[q]) return
        daRua[q] = d
        doChao[q] = e.jeito % 2 ? 3 : 1
      })
    }
    const tintas = RUAS.map(() => null)
    const nitido = Math.max(passo * 0.7, 0.05)
    for (let py = 0, q = 0; py < S; py += 1) {
      for (let px = 0; px < S; px += 1, q += 1) {
        let d = daRua[q]
        if (d > 0.6) continue
        const qual = doChao[q]
        const x = T.x0 + px * passo
        const y = T.y0 + py * passo
        // A beira come o chão aos poucos: régua na rua é cara de computador.
        d += ruido(x * 1.1, y * 1.1) * (qual === 0 ? 0.42 : 0.16) + ruido(x * 5, y * 5) * 0.1
        // O beco é chão pisado, não calçada: deixa ver um pouco do que há embaixo.
        const cobre = (1 - suave(-nitido, nitido + (qual === 0 ? 0.28 : 0), d)) * (qual === 0 && !cena.estilo ? 0.8 : 1)
        if (cobre <= 0) continue
        if (cena.estilo) {
          laje(x, y, passo, qual === 3, LAJE)
          const f = 1 - 0.13 * suave(-0.4, -0.02, d)
          for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], LAJE[k] * f, cobre)
          continue
        }
        const tinta = tintas[qual] || (tintas[qual] = pedaco(RUAS[qual], T.nivel, T.i, T.j))
        // Sarjeta escura junto da beira e o meio gasto, mais claro.
        const luz = LUZ_DO_CHAO[qual] * (1 - 0.2 * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
        const o = q * 4
        const c = q * 3
        cor[c] = mistura(cor[c], tinta[o] * luz + 3, cobre)
        cor[c + 1] = mistura(cor[c + 1], tinta[o + 1] * luz, cobre)
        cor[c + 2] = mistura(cor[c + 2], tinta[o + 2] * luz - 4, cobre)
      }
    }
  }

  function pintarLavoura(T, e) {
    const [A, B, , D] = e.cantos
    const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
    const [claro, escuro] = TINTAS_DA_LAVOURA[e.jeito]
    cadaPixel(T, caixaDosPontos(e.cantos, 0.5), (q, x, y) => {
      const u = (x - A[0]) * ux + (y - A[1]) * uy
      const v = (x - A[0]) * vx + (y - A[1]) * vy
      const dentro = Math.min(u, v, w - u, d - v) + ruido(x * 0.9, y * 0.9) * 0.5
      const a = suave(-0.1, 0.35, dentro)
      if (a <= 0) return
      // De longe as leiras viram um tom só: sem isto elas cintilam.
      const leira = (0.5 + 0.5 * Math.cos((e.ao ? u : v) * 7.4 + ruido(x, y) * 1.5)) * entre(1.4 - T.passo * 3, 0, 1) + 0.5 * entre(T.passo * 3 - 0.4, 0, 1)
      const luz = 0.97 + ruido(x * 0.4, y * 0.4) * 0.16 + ruido(x * 5, y * 5) * 0.12
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], mistura(escuro[k], claro[k], leira) * luz, a * 0.92)
    })
  }

  /** Mureta de pedra ou sebe entre os lotes. */
  function pintarMureta(T, e) {
    const [a, b] = [e.a, e.b]
    const r = e.sebe ? 0.34 : 0.2
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    cadaPixel(T, caixaDosPontos([a, b], 0.9), (q, x, y) => {
      const s = (x - a[0]) * ux + (y - a[1]) * uy
      const v = (y - a[1]) * ux - (x - a[0]) * uy
      const incha = e.sebe ? ruido(s * 2.6, l) * 0.22 : 0
      const longe = comprimento(v, Math.max(0, -s, s - l))
      const sombraDaMureta = distanciaAoTrecho(x - SX * 0.22, y - SY * 0.22, a[0], a[1], b[0], b[1])
      const f = (1 - suave(r - 0.05, r + 0.16, sombraDaMureta)) * 0.3
      const c = q * 3
      if (f > 0) escurecer(c, f)
      const cobre = 1 - suave(r + incha - T.passo * 0.7, r + incha + T.passo * 0.7, longe)
      if (cobre <= 0) return
      const luz = 1 - ((v * (ux * SY - uy * SX)) / r) * 0.16 + ruido(x * 5, y * 5) * 0.22
      const junta = e.sebe ? 1 : 1 - 0.2 * suave(0.36, 0.5, Math.abs((s / 0.62) % 1 - 0.5))
      const tinta = e.sebe ? [92, 128, 74] : pedraDoMuro
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * luz * junta, cobre)
    })
  }

  // -------------------------------------------------------------- sombras

  function escurecer(c, f) {
    cor[c] = mistura(cor[c], tintaDaSombra[0], f)
    cor[c + 1] = mistura(cor[c + 1], tintaDaSombra[1], f)
    cor[c + 2] = mistura(cor[c + 2], tintaDaSombra[2], f)
  }

  /** A sombra de um contorno convexo: o contorno varrido na direção do sol, com a beira macia. */
  function somarSombra(T, P, comprida, macia, forca) {
    const varrido = cascoConvexo([...P, ...P.map(([x, y]) => [x + SX * comprida, y + SY * comprida])])
    cadaPixel(T, caixaDosPontos(varrido, macia), (q, x, y) => {
      const d = distanciaAoConvexo(varrido, x, y)
      if (d <= -macia) return
      const f = suave(-macia, macia, d) * forca
      if (f > sombra[q]) sombra[q] = f
    })
  }

  function pintarSombras(T) {
    sombra.fill(0)
    for (const t of T.telhados) {
      if (t.planta !== undefined) continue
      const contorno = t.veste ? contornoDaSombra(t) : t.cantos
      somarSombra(T, contorno, t.altura * estica, 0.16, t.veste ? 0.5 : FORCA_DA_SOMBRA)
      // A beirada escura em volta assenta a casa no chão.
      somarSombra(T, contorno, 0, 0.55, 0.3)
    }
    for (const s of T.muros) {
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1])
      const [nx, ny] = [(-(s.b[1] - s.a[1]) / l) * s.r, ((s.b[0] - s.a[0]) / l) * s.r]
      somarSombra(T, [[s.a[0] + nx, s.a[1] + ny], [s.a[0] - nx, s.a[1] - ny], [s.b[0] - nx, s.b[1] - ny], [s.b[0] + nx, s.b[1] + ny]], 1.5 * estica, 0.2, 0.42)
    }
    for (const t of T.torres) {
      const roda = Array.from({ length: 14 }, (_, k) => [t.x + Math.cos((k / 14) * Math.PI * 2) * t.raio, t.y + Math.sin((k / 14) * Math.PI * 2) * t.raio])
      somarSombra(T, roda, (t.alto || 2.3) * estica, 0.2, 0.42)
    }
    for (const e of T.enfeites) {
      if (e.tipo !== 'objeto' || !ehCopa(e.peca)) continue
      const p = pecas.get(e.peca)
      const r = (Math.min(p.w, p.h) / 2 / PX) * e.tam * 0.86
      const [cx, cy] = [e.x + SX * r * 0.42 * estica, e.y + SY * r * 0.42 * estica]
      cadaPixel(T, [cx - r - 0.4, cy - r - 0.4, cx + r + 0.4, cy + r + 0.4], (q, x, y) => {
        const f = (1 - suave(r - 0.25, r + 0.3, comprimento(x - cx, y - cy))) * 0.34
        if (f > sombra[q]) sombra[q] = f
      })
    }
    if (cena.imperio) imperial.somarSombras(T, sombra)
    for (let q = 0; q < S * S; q += 1) if (sombra[q] > 0.004) escurecer(q * 3, sombra[q])
  }

  // -------------------------------------------------------------- telhados

  /** O telhado pronto num nível: `{ L, A, x, y, px }`, com x e y em pixels do nível e a cor já vezes a opacidade. */
  function telhadoNoNivel(t, nivel) {
    const chave = `${t.cantos}|${t.pintura}|${t.patio ? 'patio' : ''}${t.telha}|${t.cor}|${nivel}${t.veste ? `|${Object.values(t.veste)}|${cena.estilo.parede}|${cena.estilo.tinta}` : ''}`
    const guardado = telhadosPintados.get(chave)
    if (guardado) {
      telhadosPintados.delete(chave)
      telhadosPintados.set(chave, guardado)
      return guardado
    }
    const demais = cena.telhados.length > TELHADOS_DEMAIS
    const base = demais ? 3 : 2
    let img
    if (nivel <= base) img = nivel > 2 && !demais ? metadeDaImagem(telhadoNoNivel(t, nivel - 1)) : pintarTelhadoNoNivel(t, nivel)
    else if (!demais) img = metadeDaImagem(telhadoNoNivel(t, nivel - 1))
    else {
      img = pintarTelhadoNoNivel(t, base)
      for (let n = base; n < nivel; n += 1) img = metadeDaImagem(img)
    }
    telhadosPintados.set(chave, img)
    bytesDosTelhados += img.px.length * 4
    while (bytesDosTelhados > GUARDA_DE_TELHADOS) {
      const [velha, saindo] = telhadosPintados.entries().next().value
      telhadosPintados.delete(velha)
      bytesDosTelhados -= saindo.px.length * 4
    }
    return img
  }

  /**
   * Quatro águas é o telhado do programa. As outras duas formas saem dele: esticado meia largura para cada ponta da
   * cumeeira e cortado no tamanho certo, sobram só as duas águas; um quarto, a meia-tacaniça.
   */
  function pintarTelhadoNoNivel(t, nivel) {
    if (t.veste) return pintarTelhadoBranco(t, nivel, cena.estilo)
    if (ehDoImperio(t)) return pintarTelhadoDoImperio(t, nivel)
    const u = 2 ** nivel
    const { aguas, atraves } = lerPintura(t.pintura)
    const P = t.cantos.map(([x, y]) => [x * PX, y * PX])
    const [A, B, C, D] = P
    const w = comprimento(B[0] - A[0], B[1] - A[1])
    const d = comprimento(D[0] - A[0], D[1] - A[1])
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
    const estica = (aguas === 1 ? 0.5 : aguas === 2 ? 0.27 : 0) * (atraves ? w : d)
    const [eu, ev] = atraves ? [0, estica] : [estica, 0]
    const encolhe = Math.min(BEIRAL - 2, w / 4, d / 4)
    const canto = (p, su, sv) => ({ x: p[0] + ux * su * (eu - encolhe) + vx * sv * (ev - encolhe), y: p[1] + uy * su * (eu - encolhe) + vy * sv * (ev - encolhe) })
    const poligono = [canto(A, -1, -1), canto(B, 1, -1), canto(C, 1, 1), canto(D, -1, 1)]
    const comeco = comecarTelhado(poligono, t.telha, t.cor, 1 / u).imagem
    // A imagem cai na grade de pixels do nível: anda menos de um pixel da tela.
    const [ax, ay] = [Math.round(comeco.origemX / u) * u - comeco.origemX, Math.round(comeco.origemY / u) * u - comeco.origemY]
    const pintura = comecarTelhado(poligono.map((p) => ({ x: p.x + ax, y: p.y + ay })), t.telha, t.cor, 1 / u)
    pintura.pintarLinhas(Number.POSITIVE_INFINITY)
    const { largura, altura, origemX, origemY, pixels } = pintura.imagem
    const px = new Float32Array(largura * altura * 4)
    const empena = aguas !== 0
    for (let j = 0; j < altura; j += 1) {
      const y = origemY + (j + 0.5) * u - ay
      for (let i = 0; i < largura; i += 1) {
        const o = (j * largura + i) * 4
        if (!pixels[o + 3]) continue
        const x = origemX + (i + 0.5) * u - ax
        const pu = (x - A[0]) * ux + (y - A[1]) * uy
        const pv = (x - A[0]) * vx + (y - A[1]) * vy
        const borda = Math.min(pu, w - pu, pv, d - pv) + 1.5
        const a = (pixels[o + 3] / 255) * entre(borda / u + 0.5, 0, 1)
        if (a <= 0) continue
        // A ponta da empena leva a tábua escura que arremata a telha cortada.
        const ponta = atraves ? Math.min(pv, d - pv) : Math.min(pu, w - pu)
        const luz = empena ? 1 - 0.3 * (1 - suave(0.5, 3.4, ponta)) : 1
        for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * luz * a
        px[o + 3] = a
      }
    }
    return { L: largura, A: altura, x: Math.round(origemX / u), y: Math.round(origemY / u), px }
  }

  /** A cor média de cada água de um telhado deste tom virado para este lado: a luz é a da pintura de verdade. */
  function coresDoTelhado(t, atraves) {
    const [A, B] = t.cantos
    const giro = Math.round((Math.atan2(B[1] - A[1], B[0] - A[0]) / Math.PI) * 8) & 15
    const chave = `${t.telha}|${t.cor}|${giro}|${atraves}`
    let cores = coresDeLonge.get(chave)
    if (cores) return cores
    const a = (giro / 8) * Math.PI
    const [co, si] = [Math.cos(a) * 3, Math.sin(a) * 3]
    const cantos = [[-co + si, -si - co], [co + si, si - co], [co - si, si + co], [-co - si, -si + co]].map(([x, y]) => [x + 20, y + 20])
    const img = pintarTelhadoNoNivel({ ...t, cantos, pintura: atraves ? 4 : 1 }, 3)
    cores = [[0, 0, 0, 0], [0, 0, 0, 0]]
    const passo = 8 / PX
    for (let j = 0; j < img.A; j += 1) {
      for (let i = 0; i < img.L; i += 1) {
        const [x, y] = [(img.x + i + 0.5) * passo - 20, (img.y + j + 0.5) * passo - 20]
        const soma = cores[(atraves ? x * co + y * si : y * co - x * si) < 0 ? 0 : 1]
        for (let k = 0; k < 4; k += 1) soma[k] += img.px[(j * img.L + i) * 4 + k]
      }
    }
    for (const soma of cores) for (let k = 0; k < 3; k += 1) soma[k] /= soma[3] || 1
    coresDeLonge.set(chave, cores)
    return cores
  }

  /** A cidade inteira na tela: cada telhado são duas manchas de cor e uma sombra curta. */
  function pintarTelhadosDeLonge(T) {
    const telhados = T.telhados.filter((t) => t.planta === undefined)
    const cobre = (P, x, y) => entre(distanciaAoConvexo(P, x, y) / T.passo + 0.5, 0, 1)
    for (const t of telhados) {
      const P = t.cantos.map(([x, y]) => [x + SX * t.altura, y + SY * t.altura])
      cadaPixel(T, caixaDosPontos(P, T.passo), (q, x, y) => {
        const f = cobre(P, x, y) * FORCA_DA_SOMBRA
        if (f > 0) escurecer(q * 3, f)
      })
    }
    for (const t of telhados) {
      if (t.veste) {
        pintarBrancoDeLonge(T, t, cobre)
        continue
      }
      const vestir = cena.relevo ? doAlto.vestirTelhado(T, t) : null
      const { atraves } = lerPintura(t.pintura)
      const cores = coresDoTelhado(t, atraves)
      const [A, B, C, D] = t.cantos
      const [mx, my] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
      const [nx, ny] = atraves ? [B[0] - A[0], B[1] - A[1]] : [D[0] - A[0], D[1] - A[1]]
      const l = comprimento(nx, ny) * T.passo
      cadaPixel(T, caixaDosPontos(t.cantos, T.passo), (q, x, y) => {
        const a = cobre(t.cantos, x, y)
        if (a <= 0) return
        const lado = entre(((x - mx) * nx + (y - my) * ny) / l + 0.5, 0, 1)
        const luz = [t.claro * (1 + t.quente), t.claro, t.claro * (1 - t.quente)]
        for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], mistura(cores[0][k], cores[1][k], lado) * luz[k] * 0.98, a)
        if (vestir) vestir(q * 3, a, x, y)
      })
    }
  }

  function pintarBrancoDeLonge(T, t, cobre) {
    const { fora, miolo } = corDeLonge(t, cena.estilo)
    const [A, , C] = t.cantos
    const [mx, my] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
    const r = comprimento(C[0] - A[0], C[1] - A[1]) * 0.26
    cadaPixel(T, caixaDosPontos(t.cantos, T.passo), (q, x, y) => {
      const a = cobre(t.cantos, x, y)
      if (a <= 0) return
      const m = miolo ? 1 - suave(r - T.passo * 0.5, r + T.passo * 0.5, comprimento(x - mx, y - my)) : 0
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], mistura(fora[k], miolo ? miolo[k] : 0, m), a)
    })
  }

  /** O telhado branco no chão: a cal envelhece em manchas claras, sem o cinza que acalma a telha. */
  function carimbarBranco(T, t, marca) {
    const img = telhadoNoNivel(t, T.nivel)
    const [ox, oy] = [img.x - T.i * S, img.y - T.j * S]
    const claro = 1 + (t.claro - 1) * 0.35
    for (let j = Math.max(0, -oy); j < Math.min(img.A, S - oy); j += 1) {
      for (let i = Math.max(0, -ox); i < Math.min(img.L, S - ox); i += 1) {
        const o = (j * img.L + i) * 4
        const a = img.px[o + 3]
        if (a <= 0) continue
        const q = (j + oy) * S + i + ox
        const luz = claro * (1 + ruido((T.x0 + (i + ox) * T.passo) * 0.5 + 9, (T.y0 + (j + oy) * T.passo) * 0.5) * 0.07)
        for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = cor[q * 3 + k] * (1 - a) + img.px[o + k] * luz
        if (a > 0.5) dono[q] = marca
      }
    }
  }

  function carimbarTelhado(T, t, marca) {
    const vestir = cena.relevo ? doAlto.vestirTelhado(T, t) : null
    const img = telhadoNoNivel(t, T.nivel)
    const ox = img.x - T.i * S
    const oy = img.y - T.j * S
    const fr = t.claro * (1 + t.quente)
    const fb = t.claro * (1 - t.quente)
    for (let j = Math.max(0, -oy); j < Math.min(img.A, S - oy); j += 1) {
      for (let i = Math.max(0, -ox); i < Math.min(img.L, S - ox); i += 1) {
        const o = (j * img.L + i) * 4
        const a = img.px[o + 3]
        if (a <= 0) continue
        const q = (j + oy) * S + i + ox
        const x = T.x0 + (i + ox) * T.passo
        const y = T.y0 + (j + oy) * T.passo
        // Fuligem e limo em manchas largas: cada telhado envelhece no seu lugar.
        const idade = 1 + ruido(x * 0.55 + 9, y * 0.55) * 0.13 + ruido(x * 1.9, y * 1.9 + 7) * 0.1
        const c = q * 3
        // Um pouco de cinza em todos: 300 telhas na cor cheia gritam juntas.
        const cinza = (img.px[o] * 0.3 + img.px[o + 1] * 0.59 + img.px[o + 2] * 0.11) * 0.14
        cor[c] = cor[c] * (1 - a) + (img.px[o] * 0.86 + cinza) * fr * idade
        cor[c + 1] = cor[c + 1] * (1 - a) + (img.px[o + 1] * 0.86 + cinza) * t.claro * idade
        cor[c + 2] = cor[c + 2] * (1 - a) + (img.px[o + 2] * 0.86 + cinza) * fb * idade
        if (vestir) vestir(c, a, x, y)
        if (a > 0.5) dono[q] = marca
      }
    }
  }

  function pintarTelhados(T) {
    dono.fill(-1)
    const telhados = [...T.telhados].sort((a, b) => a.altura - b.altura || a.i - b.i)
    telhados.forEach((t, ordem) => {
      if (t.planta !== undefined) {
        pintarCasaAberta(T, t)
        return
      }
      if (t.veste) {
        // No branco é a sombra azul de um cubo no outro que mostra os degraus da vila.
        const contorno = contornoDaSombra(t)
        const alcance = (0.5 + t.altura * 0.42) * Math.min(estica, 1.7)
        const longa = cascoConvexo([...contorno, ...contorno.map(([x, y]) => [x + SX * alcance, y + SY * alcance])])
        cadaPixel(T, caixaDosPontos(longa, 0.2), (q, x, y) => {
          const baixo = dono[q]
          if (baixo < 0 || t.altura - telhados[baixo].altura < 0.06) return
          const f = suave(-0.08, 0.08, distanciaAoConvexo(longa, x, y)) * 0.5
          if (f > 0) escurecer(q * 3, f)
        })
        carimbarBranco(T, t, ordem)
        return
      }
      // A casa mais alta faz sombra no telhado do vizinho: é o que tira a cara de carimbo da fila.
      const varrido = cascoConvexo([...t.cantos, ...t.cantos.map(([x, y]) => [x + SX * 0.42, y + SY * 0.42])])
      cadaPixel(T, caixaDosPontos(varrido, 0.2), (q, x, y) => {
        const baixo = dono[q]
        if (baixo < 0 || t.altura - telhados[baixo].altura < 0.06) return
        const f = suave(-0.1, 0.1, distanciaAoConvexo(varrido, x, y)) * 0.34
        if (f > 0) escurecer(q * 3, f)
      })
      carimbarTelhado(T, t, ordem)
      if (lerPintura(t.pintura).chamine) pintarChamine(T, t)
      for (const m of mansardas(t)) {
        const casco = cascoConvexo([...m.cantos, ...m.cantos.map(([x, y]) => [x + SX * 0.3, y + SY * 0.3])])
        cadaPixel(T, caixaDosPontos(casco, 0.1), (q, x, y) => {
          const f = suave(-0.08, 0.08, distanciaAoConvexo(casco, x, y)) * 0.36
          if (f > 0) escurecer(q * 3, f)
        })
        carimbarTelhado(T, { ...m, claro: t.claro * 1.03, quente: t.quente }, ordem)
      }
    })
  }

  /** Chaminé de pedra junto da cumeeira. A do programa cairia fora do corte da telha de duas águas. */
  function pintarChamine(T, t) {
    const [A, B, C, D] = t.cantos
    const { atraves } = lerPintura(t.pintura)
    const h = sorte(9, Math.round(A[0] * 8), Math.round(A[1] * 8))
    const longe = (h < 0.5 ? 0.26 : 0.74) + (h - 0.5) * 0.1
    const desce = h * 7 - Math.floor(h * 7) < 0.5 ? 0.36 : 0.64
    const [u, v] = atraves ? [desce, longe] : [longe, desce]
    const x = A[0] + (B[0] - A[0]) * u + (D[0] - A[0]) * v
    const y = A[1] + (B[1] - A[1]) * u + (D[1] - A[1]) * v
    const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    void C
    cadaPixel(T, [x - 0.7, y - 0.7, x + 1.1, y + 1.3], (q, px, py) => {
      const no = (dx, dy) => Math.max(Math.abs(dx * co + dy * si), Math.abs(dy * co - dx * si))
      const c = q * 3
      const d = no(px - x, py - y)
      const daSombra = Math.min(no(px - x - SX * 0.25, py - y - SY * 0.25), no(px - x - SX * 0.5, py - y - SY * 0.5))
      if (d > 0.3) {
        const f = (1 - suave(0.22, 0.36, daSombra)) * 0.36
        if (f > 0) escurecer(c, f)
      }
      const cobre = 1 - suave(0.32 - T.passo * 0.6, 0.32 + T.passo * 0.6, d)
      if (cobre <= 0) return
      const boca = 1 - suave(0.13, 0.13 + Math.max(0.05, T.passo), d)
      const luz = 1.02 - ((px - x) * SX + (py - y) * SY) * 0.5
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(PEDRA[k] * luz, 52 - k * 2, boca), cobre)
    })
  }

  /** A casa sem telhado: tábua ou laje no chão, paredes, portas e os poucos móveis. */
  function pintarCasaAberta(T, t) {
    const planta = plantas[t.planta < PLANTAS_COMUNS ? t.planta : PLANTAS_COMUNS + t.planta - PRIMEIRA_VILA]
    const [A, B, , D] = t.cantos
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / planta.w, (B[1] - A[1]) / planta.w, (D[0] - A[0]) / planta.d, (D[1] - A[1]) / planta.d]
    const uso = new Array(planta.w * planta.d).fill('')
    for (const c of planta.comodos) for (const i of c.casas) uso[i] = c.uso
    const porta = [planta.w / 2 - 0.5 + (planta.w % 2 ? 0 : 0.5), planta.w / 2 + 0.5 + (planta.w % 2 ? 0 : 0.5)]
    const longeDosRiscos = (riscos, u, v) => riscos.reduce((m, [a, b, c, d]) => Math.min(m, distanciaAoTrecho(u, v, a, b, c, d)), 9)
    cadaPixel(T, caixaDosPontos(t.cantos, 1.2), (q, x, y) => {
      const u = (x - A[0]) * ux + (y - A[1]) * uy
      const v = (x - A[0]) * vx + (y - A[1]) * vy
      const fora = Math.max(-u, u - planta.w, -v, v - planta.d)
      const c = q * 3
      if (fora > 0.05) {
        const f = (1 - suave(0.05, 0.7, fora)) * 0.3
        if (f > 0) escurecer(c, f)
        return
      }
      const aqui = uso[entre(Math.floor(v), 0, planta.d - 1) * planta.w + entre(Math.floor(u), 0, planta.w - 1)]
      const laje = /cozinha|despensa|quintal/.test(aqui)
      const tabua = Math.floor(u / 0.42)
      const pedra = [Math.floor(u / 0.8 + (Math.floor(v / 0.6) % 2) * 0.5), Math.floor(v / 0.6)]
      const tom = laje ? 0.92 + sorte(8, pedra[0], pedra[1]) * 0.16 : 0.88 + sorte(6, tabua, Math.floor(v / 2.3 + sorte(7, tabua))) * 0.2
      const junta = laje ? Math.min(...[u / 0.8 + (pedra[1] % 2) * 0.5, v / 0.6].map((k) => Math.min(k - Math.floor(k), 1 - (k - Math.floor(k))))) : Math.min(u / 0.42 - tabua, 1 - (u / 0.42 - tabua))
      const luz = tom * (1 - 0.22 * (1 - suave(0, 0.1 + T.passo, junta))) + ruido(u * 9, v * (laje ? 9 : 1.6)) * 0.12
      const base = laje ? [158, 150, 136] : [150, 112, 76]
      const parede = Math.min(Math.abs(u), Math.abs(planta.w - u), Math.abs(v), v > planta.d - 0.5 && u > porta[0] && u < porta[1] ? 9 : Math.abs(planta.d - v)) - 0.24
      const divisa = longeDosRiscos(planta.paredes, u, v) - 0.13
      const vao = longeDosRiscos(planta.portas, u, v) - 0.08
      const daParede = Math.min(parede, divisa)
      const naSombra = Math.min(Math.abs(u - SX * 0.5), Math.abs(v - SY * 0.5), longeDosRiscos(planta.paredes, u - 0.24, v - 0.38)) - 0.2
      const escuro = (1 - suave(0, 0.35, naSombra)) * 0.32
      const f = 1 - suave(-T.passo * 0.6, T.passo * 0.6, daParede)
      const g = (1 - suave(-T.passo * 0.6, T.passo * 0.6, vao)) * (1 - f)
      for (let k = 0; k < 3; k += 1) {
        const piso = mistura(base[k] * luz, COR_DA_SOMBRA_RGB[k], escuro)
        cor[c + k] = mistura(mistura(piso, [112, 74, 44][k], g), [86, 76, 66][k] * (1 + ruido(u * 4, v * 4) * 0.2), f)
      }
    })
    const giro = Math.atan2(uy, ux)
    for (const [nome, u, v] of planta.moveis) desenharPeca(T, nome, A[0] + ux * u + vx * v, A[1] + uy * u + vy * v, giro, 0.92)
  }

  // -------------------------------------------------------------- objetos

  /** `marcar(q)`: quem chama quer saber em que pixels a peça cobriu o chão. */
  function desenharPeca(T, nome, x, y, giro, tam, marcar) {
    const peca = cena.estilo && /^navio/.test(nome) ? cascoClaro(nome) : pecas.get(nome)
    if (!peca) return
    const alcance = (Math.hypot(Math.max(-peca.x, peca.x + peca.w), Math.max(-peca.y, peca.y + peca.h)) / PX) * tam
    const co = Math.cos(giro) / tam
    const si = Math.sin(giro) / tam
    const m = entre(Math.round(Math.log2((2 ** T.nivel / tam) * 0.9)), 0, peca.mips.length - 1)
    const { L, A, px } = peca.mips[m]
    const e = 1 / 2 ** m
    cadaPixel(T, [x - alcance, y - alcance, x + alcance, y + alcance], (q, wx, wy) => {
      const dx = (wx - x) * PX
      const dy = (wy - y) * PX
      const u = (dx * co + dy * si - peca.x) * e - 0.5
      const v = (dy * co - dx * si - peca.y) * e - 0.5
      if (u < -1 || v < -1 || u >= L || v >= A) return
      const iu = Math.floor(u)
      const iv = Math.floor(v)
      const fu = u - iu
      const fv = v - iv
      let [r, g, b, a] = [0, 0, 0, 0]
      for (let k = 0; k < 4; k += 1) {
        const xx = iu + (k & 1)
        const yy = iv + (k >> 1)
        if (xx < 0 || yy < 0 || xx >= L || yy >= A) continue
        const p = (k & 1 ? fu : 1 - fu) * (k >> 1 ? fv : 1 - fv)
        const o = (yy * L + xx) * 4
        r += px[o] * p
        g += px[o + 1] * p
        b += px[o + 2] * p
        a += px[o + 3] * p
      }
      if (a <= 0.003) return
      const c = q * 3
      cor[c] = cor[c] * (1 - a) + r
      cor[c + 1] = cor[c + 1] * (1 - a) + g
      cor[c + 2] = cor[c + 2] * (1 - a) + b
      if (marcar && a > 0.5) marcar(q)
    })
  }

  /** O navio de casco caiado do porto branco: o de sempre, com a madeira puxada para o claro. */
  function cascoClaro(nome) {
    const chave = `${nome}|claro`
    if (!pecas.has(chave)) {
      const mips = pecas.get(nome).mips.map((m) => {
        const px = new Float32Array(m.px)
        for (let o = 0; o < px.length; o += 4) {
          const luz = px[o] * 0.36 + px[o + 1] * 0.5 + px[o + 2] * 0.14
          for (let k = 0; k < 3; k += 1) px[o + k] = mistura(px[o + k], Math.min(250 * px[o + 3], luz * [1.9, 1.86, 1.74][k]), 0.72)
        }
        return { ...m, px }
      })
      pecas.set(chave, { ...pecas.get(nome), mips })
    }
    return pecas.get(chave)
  }

  // -------------------------------------------------------------- muralha

  /** Passeio de laje entre duas fiadas de ameias; no portão, a passarela alta por cima da rua. */
  function pintarMuralha(T) {
    if (T.muros.length) {
      doMuro.fill(99)
      for (const s of T.muros) {
        const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1])
        const [ux, uy] = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l]
        cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + 0.2), (q, x, y) => {
          const t = entre((x - s.a[0]) * ux + (y - s.a[1]) * uy, 0, l)
          const d = comprimento(x - s.a[0] - ux * t, y - s.a[1] - uy * t) - s.r
          if (d >= doMuro[q]) return
          doMuro[q] = d
          aoLongo[q] = s.s + t
          const lado = (y - s.a[1]) * ux - (x - s.a[0]) * uy
          dirX[q] = -uy * Math.sign(lado)
          dirY[q] = ux * Math.sign(lado)
        })
      }
      for (let py = 0, q = 0; py < S; py += 1) {
        for (let px = 0; px < S; px += 1, q += 1) {
          const d = doMuro[q]
          if (d > T.passo) continue
          pintarPixelDoMuro(q, T.x0 + px * T.passo, T.y0 + py * T.passo, -d, aoLongo[q], dirX[q] * SX + dirY[q] * SY, 1 - suave(-T.passo * 0.6, T.passo * 0.6, d), T.passo)
          if (cena.terreno && d < 0) doTerreno.manchar(q, T.x0 + px * T.passo, T.y0 + py * T.passo, aoLongo[q], -d)
        }
      }
    }
    for (const p of T.portoes) pintarPortao(T, p)
    if (cena.imperio) return // as torres dele são corpos, com o telhado de cada estilo
    for (const t of T.torres) {
      // Torre com o eirado à vista ou com chapéu de ardósia, como nas muralhas de referência.
      if (cena.estilo || t.chapeu || sorte(13, Math.round(t.x * 4), Math.round(t.y * 4)) < 0.45) pintarChapeu(T, t)
      else desenharPeca(T, t.raio < 1.7 ? 'torreao' : 'torre', t.x, t.y, 0, t.raio / (t.raio < 1.7 ? 1.83 : 2.5))
    }
  }

  /** O cone de ardósia: dez águas, a luz de cada uma pela direção dela, fiadas em volta e a ponta clara. */
  function pintarChapeu(T, t) {
    const r = t.raio * 1.04
    const lados = 10
    cadaPixel(T, [t.x - r - 0.1, t.y - r - 0.1, t.x + r + 0.1, t.y + r + 0.1], (q, x, y) => {
      const a = Math.atan2(y - t.y, x - t.x)
      const fatia = Math.floor((a / (Math.PI * 2)) * lados)
      const eixo = ((fatia + 0.5) / lados) * Math.PI * 2
      const d = comprimento(x - t.x, y - t.y) * Math.cos(a - eixo) / Math.cos(Math.PI / lados)
      const cobre = 1 - suave(r - T.passo * 0.6, r + T.passo * 0.6, d)
      if (cobre <= 0) return
      const fiada = d / 0.24
      const sol = -(Math.cos(eixo) * SX + Math.sin(eixo) * SY)
      const desce = fiada - Math.floor(fiada)
      const luz = 1 + sol * 0.3 + (sorte(14, Math.floor(fiada), Math.floor((a * d) / 0.3)) - 0.5) * 0.14 - 0.2 * suave(0.75, 1, desce) * entre(1.4 - T.passo * 8, 0, 1) - 0.3 * suave(r - 0.12, r, d) + 0.3 * (1 - suave(0.02, 0.2, d))
      const c = q * 3
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], (cena.estilo ? cena.estilo.tinta : ARDOSIA)[k] * luz, cobre)
    })
  }

  /** `dentro` = quadrados da beira para o meio; `sol` > 0 na beira que dá as costas para a luz. */
  function pintarPixelDoMuro(q, x, y, dentro, s, sol, cobre, passo) {
    const fina = 0.42
    const c = q * 3
    let luz
    if (dentro < fina) {
      const f = s / 1.15 - Math.floor(s / 1.15)
      const ameia = suave(0.26, 0.26 + passo, f) * (1 - suave(0.96 - passo, 0.96, f))
      luz = mistura(0.74, 1.12 - sol * 0.14, ameia) * (1 - 0.18 * (1 - suave(0, 0.1, dentro)))
    } else {
      const fiada = Math.floor((dentro + 3) / 0.55)
      const k = s / 0.9 + (fiada % 2) * 0.5
      const junta = Math.min(k - Math.floor(k), 1 - (k - Math.floor(k)))
      // A ameia do lado da luz joga sombra no passeio.
      luz = (0.88 + sorte(12, fiada, Math.floor(k), Math.round(sol * 4)) * 0.12) * (1 - 0.14 * (1 - suave(0, 0.05 + passo, junta))) * (sol < 0 ? 1 - 0.34 * (1 - suave(fina, fina + 0.5, dentro)) : 1)
    }
    luz += ruido(x * 5, y * 5) * 0.13 + ruido(x * 0.7, y * 0.7) * 0.12
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], pedraDoMuro[k] * luz, cobre)
  }

  function pintarPortao(T, p) {
    const [ux, uy] = [Math.cos(p.giro), Math.sin(p.giro)]
    const meio = p.r + 0.55
    cadaPixel(T, [p.x - p.vao - 2, p.y - p.vao - 2, p.x + p.vao + 2, p.y + p.vao + 2], (q, x, y) => {
      const u = (x - p.x) * ux + (y - p.y) * uy
      const v = (y - p.y) * ux - (x - p.x) * uy
      if (Math.abs(u) > p.vao / 2 + 0.6) return
      const c = q * 3
      // A boca do portão: a rua escurece embaixo do arco, dos dois lados.
      const boca = (1 - suave(meio, meio + 1.1, Math.abs(v))) * 0.55
      if (Math.abs(v) >= meio && boca > 0) escurecer(c, boca)
      const cobre = 1 - suave(meio - T.passo * 0.6, meio + T.passo * 0.6, Math.abs(v))
      if (cobre > 0) pintarPixelDoMuro(q, x, y, meio - Math.abs(v), u + 50, Math.sign(v) * (-uy * SX + ux * SY), cobre, T.passo)
      // A fenda por onde desce a grade.
      const fenda = (1 - suave(0.1, 0.1 + T.passo, Math.abs(v - 0.35))) * (1 - suave(p.vao / 2 - 0.5, p.vao / 2 - 0.4, Math.abs(u)))
      if (fenda > 0) escurecer(c, fenda * 0.75)
    })
  }

  // -------------------------------------------------------------- o azulejo

  function pintarAzulejo(nivel, i, j) {
    if (cena.tema) return deHoje.pintarAzulejo(nivel, i, j)
    const lado = ladoEmQuadrados(nivel)
    const T = { nivel, i, j, passo: lado / S, x0: i * lado, y0: j * lado }
    T.caixa = [T.x0, T.y0, T.x0 + lado, T.y0 + lado]
    T.telhados = perto.telhados.perto(T.caixa)
    T.enfeites = [...perto.enfeites.perto(T.caixa)].sort((a, b) => a.y - b.y || a.x - b.x)
    T.muros = perto.muros.perto(T.caixa)
    T.torres = perto.torres.perto(T.caixa)
    T.portoes = perto.portoes.perto(T.caixa)
    if (cena.terreno) doTerreno.pintarChao(T, pisadaEm)
    else pintarChao(T)
    if (cena.relevo) {
      doAlto.pintarChao(T)
      if (cena.terreno) doTerreno.guardarChao()
    }
    for (const e of T.enfeites) if (e.tipo === 'lavoura') pintarLavoura(T, e)
    if (cena.campo) doCampo.pintarChao(T, pisadaEm)
    daAgua.pintarMargem(T)
    if (cena.imperio) imperial.pintarBeiraDoCanal(T)
    if (cena.terreno || cena.campo) daRua.fill(9)
    const temDegrau = degraus.medir(T)
    if (temDegrau) degraus.pintarTalude(T)
    pintarRuas(T)
    if (cena.campo) doCampo.pintarRuas(T)
    daAgua.pintarObras(T)
    if (cena.relevo) doAlto.pintarPassagens(T)
    if (cena.imperio) for (const pinta of [imperial.pintarAvenidas, imperial.pintarPisos]) pinta(T)
    if (cena.terreno) {
      doTerreno.invadir(T, { daRua, doChao })
      doTerreno.encostar(T)
    }
    const deLonge = nivel >= NIVEL_DE_LONGE
    for (const e of T.enfeites) {
      if (e.tipo === 'farolete') brancos.farolete(T, e, cena.estilo || SEM_ESTILO)
      if (deLonge && !ehGrande(e)) continue
      if (e.tipo === 'escada' || e.tipo === 'sol') brancos[e.tipo](T, e, cena.estilo)
      else if (e.tipo === 'mureta') pintarMureta(T, e)
      else if (cena.estilo && /^(toldo|barraca)/.test(e.peca)) brancos.toldo(T, { ...e, larga: 2.1, funda: 1.7 }, cena.estilo)
      else if (e.tipo === 'puas') doTerreno.pintarPuas(T, e)
      else if (e.tipo === 'objeto' && !ehCopa(e.peca)) {
        desenharPeca(T, e.peca, e.x, e.y, e.giro, e.tam)
        if (cena.terreno) doTerreno.soterrar(T, e)
      }
    }
    if (cena.relevo) doAlto.pintarMarcos(T)
    if (deLonge) {
      if (cena.imperio) imperial.sombrasDeLonge(T)
      pintarTelhadosDeLonge(T)
    } else {
      pintarSombras(T)
      pintarTelhados(T)
    }
    if (cena.campo) doCampo.nevarNosTelhados(T)
    for (const e of T.enfeites) if (e.tipo === 'objeto' && ehCopa(e.peca)) desenharPeca(T, cena.relevo ? doAlto.pecaVestida(e) : e.peca, e.x, e.y, e.giro, e.tam)
    if (!deLonge) for (const e of T.enfeites) if (e.tipo === 'arco') brancos.arco(T, e, cena.estilo)
    if (temDegrau) degraus.sombrear()
    pintarMuralha(T)
    if (cena.imperio) imperial.pintarCorpos(T)
    for (const e of T.enfeites) if (e.tipo === 'campanario') brancos.campanario(T, e, cena.estilo)
    for (const e of T.enfeites) if (e.tipo === 'moinho') brancos.moinho(T, e, cena.estilo, !cena.girando)
    if (cena.terreno) doTerreno.porCima(T)
    if (cena.campo) doCampo.porCima(T)
    if (cena.hora) folhaDaLuz = acenderFolha(T, { cor, campo: null, luzes: perto.luzes })
    if (cena.hora && cena.terreno) doTerreno.acender(T, folhaDaLuz)
    // Por último: a sombra do penhasco cai em cima de tudo o que há embaixo dele, telhado incluído.
    if (cena.relevo) {
      doAlto.sombrear(T)
      doAlto.acender(T)
    }
    const bytes = new Uint8ClampedArray(S * S * 4)
    for (let q = 0; q < S * S; q += 1) {
      bytes[q * 4] = cor[q * 3]
      bytes[q * 4 + 1] = cor[q * 3 + 1]
      bytes[q * 4 + 2] = cor[q * 3 + 2]
      bytes[q * 4 + 3] = 255
    }
    return bytes
  }
}

/** A torre e o farolete de quem não usa o estilo branco: cal e telha. */
const SEM_ESTILO = { parede: [214, 206, 190], tinta: [168, 82, 62] }
/** O que ainda se vê com a cidade inteira na tela. */
/** Do terreno, o que de longe ainda desenha o campo: espinho, pedra e copa. */
const DO_TERRENO = /^(acacia|ourico|lamina|ima\dx|tenda|placa|arenito|escoria|espinheiro|ossada|sucata|cacto|camelo)/
const ehGrande = (e) => (e.tipo === 'objeto' ? /^(copa|pinheiro|chafariz|palmeira|navio|farol|torreEm|guindaste|rochedo)/.test(e.peca) || DO_TERRENO.test(e.peca) : e.tipo === 'puas')
const ehComprida = (nome) => /^(navio|farol|guindaste|naufragio)/.test(nome)
const ehCopa = (nome) => nome.startsWith('copa') || nome.startsWith('moita') || nome.startsWith('palmeira') || nome.startsWith('pinheiro') || nome.startsWith('acacia')
const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Distância até a beira de um contorno convexo no sentido horário da tela: positiva dentro. */
function distanciaAoConvexo(P, x, y) {
  let menor = Infinity
  for (let i = 0; i < P.length; i += 1) {
    const a = P[i]
    const b = P[(i + 1) % P.length]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const d = (ex * (y - a[1]) - ey * (x - a[0])) / Math.sqrt(ex * ex + ey * ey)
    if (d < menor) menor = d
  }
  return menor
}

function distanciaAoContorno(P, x, y) {
  let menor = Infinity
  let dentro = false
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i += 1) {
    menor = Math.min(menor, distanciaAoTrecho(x, y, P[j][0], P[j][1], P[i][0], P[i][1]))
    if (P[i][1] > y !== P[j][1] > y && x < P[j][0] + ((y - P[j][1]) * (P[i][0] - P[j][0])) / (P[i][1] - P[j][1])) dentro = !dentro
  }
  return dentro ? menor : -menor
}

function cascoConvexo(pontos) {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const vira = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const metade = (lista) => {
    const h = []
    for (const v of lista) {
      while (h.length > 1 && vira(h[h.length - 2], h[h.length - 1], v) <= 1e-9) h.pop()
      h.push(v)
    }
    h.pop()
    return h
  }
  return [...metade(p), ...metade([...p].reverse())]
}

/** Metade do tamanho pela média de 2 x 2, com a origem na grade do nível de cima. */
function metadeDaImagem(img) {
  const x = Math.floor(img.x / 2)
  const y = Math.floor(img.y / 2)
  const L = Math.ceil((img.x + img.L) / 2) - x
  const A = Math.ceil((img.y + img.A) / 2) - y
  const px = new Float32Array(L * A * 4)
  for (let j = 0; j < img.A; j += 1) {
    const jj = ((img.y + j) >> 1) - y
    for (let i = 0; i < img.L; i += 1) {
      const o = (jj * L + ((img.x + i) >> 1) - x) * 4
      const f = (j * img.L + i) * 4
      for (let k = 0; k < 4; k += 1) px[o + k] += img.px[f + k] * 0.25
    }
  }
  return { L, A, x, y, px }
}

/** A peça com a cor vezes a opacidade e as versões menores dela, para de longe não cintilar. */
function prepararPeca(o) {
  const n = o.w * o.h
  const px = new Float32Array(n * 4)
  for (let q = 0; q < n; q += 1) {
    const a = o.pixels[q * 4 + 3] / 255
    for (let k = 0; k < 3; k += 1) px[q * 4 + k] = o.pixels[q * 4 + k] * a
    px[q * 4 + 3] = a
  }
  const mips = [{ L: o.w, A: o.h, x: 0, y: 0, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  return { x: o.x, y: o.y, w: o.w, h: o.h, mips }
}
