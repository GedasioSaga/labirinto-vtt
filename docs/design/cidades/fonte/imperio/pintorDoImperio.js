/**
 * O PINTOR DA CAPITAL: pisos, corpos dos monumentos, torres e casas de portão, aqueduto e a parede do canal, por cima da
 * mesma folha do pintor da cidade. Cada corpo é pintado ponto a ponto, do mais baixo ao mais alto; a folha de altura diz
 * onde a sombra de um cai em cima do outro.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { CAIS, aguaEm, beiraEm } from '../agua.js'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, ruido } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { riscos } from '../hoje/topos.js'
import { bordaDoRetangulo, luzDe } from './telhados.js'
import { PISOS, TOPOS, envelhecer } from './topos.js'

export { ehDoImperio, pintarTelhadoDoImperio } from './telhados.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** Cada altura de parede joga tanto de sombra no chão. */
const SOMBRA_POR_ALTURA = 0.32
const FORCA = 0.44
/** Quantos quadrados a borda da sombra leva para escurecer. */
const MACIA = 0.4
/** O que se pinta por baixo de tudo: quem está na areia da pista fica por cima dela. */
const NO_CHAO = new Set(['oval', 'pista'])
const LARGURA_NOBRE = 10
/** Até onde, em quadrados, o canal deixa o deserto verde. */
const ALCANCE_DO_CANAL = 24
/** Portão mais largo que isto é monumental: ganha casa e torres grandes. */
const VAO_MONUMENTAL = 8
/** Abaixo desta riqueza a pedra mancha e cria musgo. */
const COMECA_A_MANCHAR = 0.62

export function criarPintorDoImperio({ cor, escurecer }) {
  const altura = new Float32Array(S * S)
  const jaTem = new Float32Array(S * S)
  const propria = new Float32Array(S * S)
  // Cor, quanto cobre e que parte da altura da peça este ponto tem (a areia da arena fica no chão).
  const P = new Float32Array(5)
  let cena = null
  let perto = null
  let estica = 1
  let idade = 0
  return { trocarCena, areal, pintarAvenidas, pintarPisos, pintarBeiraDoCanal, somarSombras, sombrasDeLonge, pintarCorpos }

  function trocarCena(nova, sol) {
    cena = nova
    estica = sol * SOMBRA_POR_ALTURA
    idade = entre((COMECA_A_MANCHAR - cena.imperio.riqueza) / COMECA_A_MANCHAR, 0, 1)
    perto = { corpos: new Blocos(16), pisos: new Blocos(16), avenidas: new Blocos(24) }
    for (const r of cena.ruas) if (r.largura >= LARGURA_NOBRE && r.chao === 'lajotas') r.linha.slice(1).forEach((b, i) => perto.avenidas.por(caixaDosPontos([r.linha[i], b], 3), { a: r.linha[i], b }))
    for (const c of [...cena.corpos, ...corposDosMuros(cena)]) {
      const pronto = preparar(c)
      perto.corpos.por(pronto.caixa, pronto)
    }
    for (const [n, p] of cena.pisos.entries()) {
      const pronto = preparar({ ...p, n, z0: 0, z1: 0 })
      perto.pisos.por(pronto.caixa, pronto)
    }
  }

  function preparar(c) {
    const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
    const [a, b] = [c.w / 2, c.d / 2]
    const [mx, my] = [Math.abs(co) * a + Math.abs(si) * b + 0.7, Math.abs(si) * a + Math.abs(co) * b + 0.7]
    const corpo = [c.x - mx, c.y - my, c.x + mx, c.y + my]
    const l = (c.sombra ?? c.z1) * estica
    return { ...c, a, b, ordem: NO_CHAO.has(c.topo) ? 0.5 : c.z1, co, si, ...luzDe(co, si), eu: SX * co + SY * si, ev: SY * co - SX * si, corpo, caixa: [corpo[0], corpo[1], corpo[2] + SX * l + 0.3, corpo[3] + SY * l + 0.3] }
  }

  function bordaDe(c, u, v) {
    if (c.f === 1) return (1 - Math.hypot(u / c.a, v / c.b)) * Math.min(c.a, c.b)
    if (c.f === 2) return c.a - Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.7071)
    if (c.f === 3) return u < c.b - c.a ? c.b - Math.hypot(u - (c.b - c.a), v) : Math.min(c.b - Math.abs(v), c.a - u)
    return bordaDoRetangulo(c.a, c.b, c.sobe || 0, u, v)
  }

  function pintarPisos(T) {
    // O que foi posto por último fica por cima: o canteiro no gramado, o gramado na laje.
    for (const c of [...perto.pisos.perto(T.caixa)].sort((a, b) => a.camada - b.camada || a.n - b.n)) {
      const pinta = PISOS[c.piso]
      cadaPixel(T, c.corpo, (q, x, y) => {
        const [dx, dy] = [x - c.x, y - c.y]
        const [u, v] = [dx * c.co + dy * c.si, dy * c.co - dx * c.si]
        const borda = bordaDe(c, u, v)
        // Pedaço encostado em pedaço: só a beira de fora do piso inteiro é que esmaece.
        const cobre = entre(borda / T.passo + 0.5, 0, 1)
        if (cobre <= 0) return
        P[3] = 1
        pinta(P, c, u, v, borda, x, y, T.passo)
        envelhecer(P, x, y, idade, true)
        misturar(q, cobre)
      })
    }
  }

  function misturar(q, cobre) {
    const [o, a] = [q * 3, cobre * P[3]]
    cor[o] += (P[0] - cor[o]) * a
    cor[o + 1] += (P[1] - cor[o + 1]) * a
    cor[o + 2] += (P[2] - cor[o + 2]) * a
  }

  /** Quanto o chão do deserto é areia: relva só na faixa que a água do canal alcança. */
  function areal(x, y) {
    const seco = cena.agua ? suave(-ALCANCE_DO_CANAL * 0.35, -ALCANCE_DO_CANAL, aguaEm(cena.agua.campo, x, y) + ruido(x * 0.09, y * 0.09) * 9) : 1
    return 0.12 + 0.62 * seco
  }

  /** O passeio de pedra clara no meio da avenida, com a guia dos dois lados. */
  function pintarAvenidas(T) {
    const { cais } = cena.imperio
    for (const { a, b } of perto.avenidas.perto(T.caixa)) {
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      cadaPixel(T, caixaDosPontos([a, b], 2.4), (q, x, y) => {
        const [ao, at] = [(x - a[0]) * ux + (y - a[1]) * uy, Math.abs((y - a[1]) * ux - (x - a[0]) * uy)]
        if (ao < 0 || ao > l || at > 2.3) return
        const guia = suave(1.75 - T.passo * 0.5, 1.75 + T.passo * 0.5, at)
        const laje = Math.max(riscos(ao, 1.8, 0.06, T.passo), riscos(at, 1.75, 0.05, T.passo))
        const luz = (1 + ruido(x * 0.7, y * 0.7) * 0.07 + ruido(x * 3, y * 3) * 0.04) * (1 - 0.12 * laje) * (1 - 0.14 * guia)
        for (let k = 0; k < 3; k += 1) P[k] = cais[k] * luz
        P[3] = 0.72
        envelhecer(P, x, y, idade, true)
        misturar(q, entre((2.1 - at) / T.passo + 0.5, 0, 1))
      })
    }
  }

  /** A guia de pedra do canal: clara em cima, escura onde encontra a água. */
  function pintarBeiraDoCanal(T) {
    if (!cena.agua) return
    const { campo } = cena.agua
    const lado = S * T.passo
    let temAgua = false
    for (let i = 0; i <= 8 && !temAgua; i += 1) for (let j = 0; j <= 8 && !temAgua; j += 1) temAgua = Math.abs(aguaEm(campo, T.x0 + (i / 8) * lado, T.y0 + (j / 8) * lado)) < lado / 8 + 1
    if (!temAgua) return
    const pedra = cena.imperio.cais
    const [fora, dentro] = [-1.05 - T.passo * 0.3, 0.3 + T.passo * 0.3]
    cadaPixel(T, T.caixa, (q, x, y) => {
      const d = aguaEm(campo, x, y)
      if (d < fora || d > 1.6 || beiraEm(campo, x, y) !== CAIS) return
      if (d > dentro) {
        escurecer(q * 3, 0.3 * (1 - suave(dentro, 1.6, d)))
        return
      }
      const luz = (1.12 - 0.3 * suave(-0.2, 0.3, d) + ruido(x * 3, y * 3) * 0.08) * (1 - 0.14 * (1 - suave(0, 0.12, Math.abs(d + 0.55))))
      for (let k = 0; k < 3; k += 1) P[k] = pedra[k] * luz
      P[3] = 1
      misturar(q, entre((d - fora) / T.passo, 0, 1))
    })
  }

  // -------------------------------------------------------------- sombra

  /** Quanto do ponto a parede de `c` tapa do sol, visto da altura `h`: anda do ponto para o sol e vê se bate no corpo. */
  function tapado(c, x, y, h) {
    const [t0, t1] = c.sombra === undefined ? [Math.max(0, c.z0 - h) * estica, (c.z1 - h) * estica] : [0, (c.sombra - h) * estica]
    if (t1 <= t0) return 0
    const [dx, dy] = [x - c.x, y - c.y]
    const [u, v] = [dx * c.co + dy * c.si, dy * c.co - dx * c.si]
    if (c.f === 1 || c.f === 2) return naRoda(u, v, c.a, c.b, c.eu, c.ev, t0, t1)
    if (c.f === 3) return Math.max(naCaixa(u, v, c.b - c.a, c.a, c.b, c.eu, c.ev, t0, t1), naRoda(u - (c.b - c.a), v, c.b, c.b, c.eu, c.ev, t0, t1))
    return naCaixa(u, v, -c.a, c.a, c.b, c.eu, c.ev, t0, t1)
  }

  function naCaixa(u, v, u0, u1, b, eu, ev, t0, t1) {
    let [de, ate] = [t0, t1]
    for (const [p, e, min, max] of [[u, eu, u0, u1], [v, ev, -b, b]]) {
      if (Math.abs(e) < 1e-6) {
        if (p < min || p > max) return 0
        continue
      }
      const [k0, k1] = [(p - max) / e, (p - min) / e]
      de = Math.max(de, Math.min(k0, k1))
      ate = Math.min(ate, Math.max(k0, k1))
    }
    return entre((ate - de) / MACIA, 0, 1)
  }
  function naRoda(u, v, a, b, eu, ev, t0, t1) {
    const [pu, pv, du, dv] = [u / a, v / b, eu / a, ev / b]
    const t = entre((pu * du + pv * dv) / (du * du + dv * dv), t0, t1)
    return entre(((1 - Math.hypot(pu - du * t, pv - dv * t)) * Math.min(a, b)) / (MACIA * 0.7), 0, 1)
  }

  /** A sombra dos corpos no chão, somada à das casas e dos muros: onde duas caem juntas vale a mais forte. */
  function somarSombras(T, sombra) {
    for (const c of perto.corpos.perto(T.caixa)) {
      if (c.z1 < 0.4) continue
      cadaPixel(T, c.caixa, (q, x, y) => {
        const f = tapado(c, x, y, 0) * FORCA
        if (f > sombra[q]) sombra[q] = f
      })
    }
  }
  function sombrasDeLonge(T) {
    propria.fill(0)
    somarSombras(T, propria)
    for (let q = 0; q < S * S; q += 1) if (propria[q] > 0.004) escurecer(q * 3, propria[q])
  }

  // -------------------------------------------------------------- corpos

  function pintarCorpos(T) {
    const lista = [...perto.corpos.perto(T.caixa)].sort((a, b) => a.ordem - b.ordem || a.y - b.y || a.x - b.x)
    if (!lista.length) return
    altura.fill(0)
    jaTem.fill(0)
    for (const c of lista) {
      // O que é menor que um pixel some antes de virar poeira.
      if (Math.max(c.w, c.d) < T.passo * 1.3) continue
      if (c.z1 > 1.5) sombrearOsDeBaixo(T, c)
      const pinta = TOPOS[c.topo]
      cadaPixel(T, c.corpo, (q, x, y) => {
        const [dx, dy] = [x - c.x, y - c.y]
        const [u, v] = [dx * c.co + dy * c.si, dy * c.co - dx * c.si]
        const borda = bordaDe(c, u, v)
        const cobre = entre(borda / T.passo + 0.5, 0, 1)
        if (cobre <= 0) return
        P[4] = 1
        pinta(P, c, u, v, Math.max(0, borda), x, y, T.passo)
        if (c.topo !== 'bandeira') envelhecer(P, x, y, idade, false)
        misturar(q, cobre)
        if (cobre * P[3] > 0.5) {
          altura[q] = Math.max(0.1, c.z1 * P[4])
          jaTem[q] = 0
        }
      })
    }
  }

  function sombrearOsDeBaixo(T, c) {
    cadaPixel(T, c.caixa, (q, x, y) => {
      const h = altura[q]
      if (h === 0 || h > c.z1 - 0.3) return
      const f = tapado(c, x, y, h) * FORCA
      if (f <= jaTem[q]) return
      escurecer(q * 3, (f - jaTem[q]) / (1 - jaTem[q]))
      jaTem[q] = f
    })
  }
}

/** As torres e as casas de portão, no jeito de cada estilo. Saem do muro que está na cena: a jogadora só tem o que viu. */
function corposDosMuros({ muralhas, imperio }) {
  const { estilo, tintas } = imperio
  const corpos = []
  const { cumeeira } = tintas
  // No pacote da jogadora as torres vêm soltas do muro delas: cada uma olha para o trecho mais perto, seja de que muro for.
  const trechos = muralhas.flatMap((m) => m.linhas.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i], b, largura: m.largura }))))
  const todosOsGrandes = muralhas.flatMap((m) => m.portoes.filter((p) => p.vao > VAO_MONUMENTAL))
  const noTrecho = (x, y, padrao) => {
    let melhor = { giro: 0, largura: padrao, d: Infinity }
    for (const { a, b, largura } of trechos) {
      const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
      if (d < melhor.d - 0.05) melhor = { giro: Math.atan2(b[1] - a[1], b[0] - a[0]), largura, d }
    }
    return melhor
  }
  for (const m of muralhas) {
    const grandes = m.portoes.filter((p) => p.vao > VAO_MONUMENTAL)
    for (const t of m.torres) {
      const doPortao = todosOsGrandes.some((p) => comprimento(p.x - t.x, p.y - t.y) < p.vao / 2 + 2)
      const { giro, largura } = noTrecho(t.x, t.y, m.largura)
      const l = doPortao ? largura + 3.6 : t.raio * 2
      const z = doPortao ? 9 : 6.6
      const base = { f: 0, x: t.x, y: t.y, giro, z0: 0 }
      if (estilo === 'deserto') {
        corpos.push({ ...base, f: 1, w: l + 0.4, d: l + 0.4, z1: z, topo: 'terraco', tom: tintas.muro, cumeeira, ameias: true, muro: 0.5 })
        if (doPortao) corpos.push({ ...base, f: 1, w: l * 0.62, d: l * 0.62, z1: z + 2.4, topo: 'cupula', tom: tintas.detalhe, gomos: 10, cumeeira: tintas.coluna, anel: tintas.coluna })
        continue
      }
      corpos.push({ ...base, w: l, d: l, z1: z, topo: 'plano', tom: tintas.muro, ameias: true })
      if (estilo === 'oriental') {
        corpos.push({ ...base, w: l + 0.9, d: l + 0.9, z1: z + 1.6, topo: 'curva', tom: tintas.telhado, cumeeira, aguas: 4, sobe: 0.4 })
        corpos.push({ ...base, w: l * 0.68, d: l * 0.68, z1: z + 3, topo: 'curva', tom: tintas.telhado, cumeeira, aguas: 4, sobe: 0.3 })
      } else if (doPortao || t.raio > 1.7) corpos.push({ ...base, w: l * 0.74, d: l * 0.74, z1: z + 1.4, topo: 'telha', tom: tintas.telhado, cumeeira, aguas: 4 })
    }
    for (const p of grandes) {
      const [w, d] = [p.vao + 1.6, m.largura + 3]
      const base = { f: 0, x: p.x, y: p.y, giro: p.giro }
      corpos.push({ ...base, z0: 5, w, d, z1: 8, topo: 'plano', tom: tintas.muro, ameias: true })
      if (estilo === 'classico') corpos.push({ ...base, z0: 8, w: w * 0.8, d: d * 0.6, z1: 10, topo: 'telha', tom: tintas.nobre, cumeeira, aguas: 2 })
      else if (estilo === 'oriental') {
        corpos.push({ ...base, z0: 8, w: w + 1.6, d: d + 1.4, z1: 10.6, topo: 'curva', tom: tintas.telhado, cumeeira, aguas: 4, sobe: 0.6 })
        corpos.push({ ...base, z0: 8, w: w * 0.8, d: d * 0.66, z1: 13, topo: 'curva', tom: tintas.telhado, cumeeira, aguas: 4, sobe: 0.5 })
      } else {
        corpos.push({ ...base, z0: 8, w: w * 0.86, d: d * 0.8, z1: 10, topo: 'terraco', tom: tintas.parede, cumeeira, muro: 0.45 })
        corpos.push({ ...base, z0: 8, f: 1, w: d * 0.72, d: d * 0.72, z1: 13, topo: 'cupula', tom: tintas.ouro, gomos: 14, cumeeira: tintas.coluna, anel: tintas.coluna })
      }
    }
  }
  return corpos
}

/** À noite: a lanterna nas praças e nos pátios, e o brasão de luz na porta dos salões altos. */
export function luzesDoImperio({ corpos, pisos }) {
  const luzes = []
  const LANTERNA = [255, 184, 102]
  for (const p of pisos) if (/^(marmore|mosaico|lajota|areia)$/.test(p.piso) && p.w > 4 && p.d > 4) luzes.push({ tipo: 'lanterna', x: p.x, y: p.y, r: 5.2, cor: LANTERNA, forca: 0.8 })
  for (const c of corpos) {
    if (c.topo === 'oval' || c.topo === 'pista') for (const t of [-0.3, 0, 0.3]) luzes.push({ tipo: 'lanterna', x: c.x + Math.cos(c.giro) * c.w * t, y: c.y + Math.sin(c.giro) * c.w * t, r: 13, cor: LANTERNA, forca: 0.9 })
    else if (c.topo === 'cupula' && c.w > 6) luzes.push({ tipo: 'farol', x: c.x, y: c.y, r: c.w * 0.9, cor: [255, 214, 150], forca: 0.7 })
    else if (c.z1 > 6 && c.w > 7 && c.d > 4) luzes.push({ tipo: 'janela', x: c.x - Math.sin(c.giro) * (c.d / 2 + 0.6), y: c.y + Math.cos(c.giro) * (c.d / 2 + 0.6), r: 4.6, cor: [255, 192, 108], forca: 0.85 })
  }
  return luzes
}
