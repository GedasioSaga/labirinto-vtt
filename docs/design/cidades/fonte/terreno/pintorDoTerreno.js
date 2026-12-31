/**
 * O PINTOR DO TERRENO: o que o deserto e a areia de ferro acrescentam ao azulejo, na ordem em que o pintor da cidade
 * chama. Só roda quando a cena tem `terreno`; na grama nada daqui é chamado.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { aguaEm } from '../agua.js'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { FERRUGEM, FERRUGEM_FUNDA, criarPintorDaAreia } from './pintorDaAreia.js'
import { bordaDoTerreno } from './escolhasDoTerreno.js'
import { ALCANCE_DO_IMA } from './magnetismo.js'
import { criarCampoDaCidade, lerCampo } from './relevoDaAreia.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** A areia solta que entra na cidade: a do sol e a do pé do monte. */
const SOLTA = { deserto: [[226, 192, 143], [176, 136, 98]], ferro: [[74, 73, 79], [36, 35, 42]] }
const AGUA = { deserto: [[74, 132, 128], [38, 86, 92]], ferro: [[150, 78, 44], [74, 38, 30]] }
/** Por quanto o cinza da terra batida se multiplica na areia de ferro. */
const TERRA_DE_FERRO = [0.9, 0.76, 0.7]
/** Até onde o rio conta, em quadrados. */
const MARGEM_VERDE = 14
const HORTAS = [[[132, 158, 92], [104, 112, 70]], [[112, 146, 86], [96, 96, 64]], [[158, 162, 96], [122, 108, 70]]]
const SOMBRA_NO_FERRO = [15, 14, 19]
/** O que o tempo já cobriu pela metade. */
const MEIO_ENTERRADO = /^(ossada|sucata|placa|chapa|engrenagem|torreEmRuina|muroEmRuina)/

/** Quanto do pixel é da cidade que tem chão próprio: sem ele, nada. */
const SEM_CIDADE = () => 0

export function criarPintorDoTerreno({ cor, desenharPeca }) {
  const areia = criarPintorDaAreia({ cor })
  /** O chão como ele ficou sem a cidade: é com ele que a areia cobre a rua e enterra a placa. */
  const chao = new Float32Array(S * S * 3)
  const daBeira = new Float32Array(S * S)
  let cena = null
  let campo = null
  let imas = null
  let torres = null
  let rio = null
  return { trocarCena, pintarChao, guardarChao, invadir, encostar, pintarSoltos, pintarPuas, soterrar, manchar, porCima, acender }

  /** `cidade`: as linhas, os contornos e o resto do que está de pé (ver `criarCampoDaCidade`). */
  function trocarCena(nova, cidade, estica) {
    cena = nova
    campo = criarCampoDaCidade(cena.largura, cena.altura, cidade)
    imas = new Blocos(32)
    for (const e of cena.enfeites) if (/^ima\dx/.test(e.peca)) {
      const giro = e.giro + (e.peca.endsWith('90') ? Math.PI / 2 : 0)
      imas.por([e.x - ALCANCE_DO_IMA, e.y - ALCANCE_DO_IMA, e.x + ALCANCE_DO_IMA, e.y + ALCANCE_DO_IMA], { x: e.x, y: e.y, giro })
    }
    torres = new Blocos(16)
    for (const m of cena.muralhas || []) for (const t of m.torres) torres.por([t.x - 3, t.y - 3, t.x + 3, t.y + 3], t)
    rio = rioDaCena()
    areia.trocarCena(cena, campo, estica)
  }

  function pintar(q, tinta, a, f = 1) {
    const o = q * 3
    for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e], tinta[e] * f, a)
  }

  function pintarChao(T, pisada) {
    areia.pintarChao(T, pisada, imas.perto(T.caixa))
    if (rio) margemDoRio(T)
    for (const e of T.enfeites) {
      if (e.tipo === 'oasis' || e.tipo === 'poca') olhoDagua(T, e)
      else if (e.tipo === 'cratera') cratera(T, e)
      else if (e.tipo === 'trilha') trilha(T, e)
      else if (e.tipo === 'canteiro') canteiro(T, e)
    }
    chao.set(cor)
  }

  /** Depois que a montanha se pinta por cima da areia, é este o chão que cobre a placa enterrada. */
  function guardarChao() {
    chao.set(cor)
  }

  /** As coisas do campo, para o pintor das cidades de hoje, que não tem a volta de enfeites do outro. */
  function pintarSoltos(T) {
    for (const e of T.enfeites) {
      if (e.tipo === 'puas') pintarPuas(T, e)
      else if (e.tipo === 'objeto') {
        desenharPeca(T, e.peca, e.x, e.y, e.giro, e.tam)
        soterrar(T, e)
      }
    }
  }

  /** `(x, y)`: quanto falta para a água doce do mapa. Na cidade do mar não há faixa verde: a praia já é areia. */
  function rioDaCena() {
    if (cena.terreno.doce && cena.agua) return { longe: (x, y) => -aguaEm(cena.agua.campo, x, y) }
    const rios = (cena.aguas || []).filter((a) => !a.lago)
    if (!rios.length) return null
    // Medido uma vez por quadrado, no mapa e na paisagem: ponto a ponto, um rio de muitas voltas custava mais que o azulejo inteiro.
    const borda = bordaDoTerreno(cena)
    const malha = { L: Math.ceil(cena.largura) + borda * 2, A: Math.ceil(cena.altura) + borda * 2 }
    const { L, A } = malha
    const d = new Float32Array(L * A).fill(MARGEM_VERDE)
    for (const a of rios) for (let i = 1; i < a.linha.length; i += 1) {
      const [p, q] = [a.linha[i - 1], a.linha[i]].map(([x, y]) => [x + borda, y + borda])
      const [x0, y0, x1, y1] = caixaDosPontos([p, q], a.largura / 2 + MARGEM_VERDE)
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(A - 1, y1); y += 1) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(L - 1, x1); x += 1) {
        d[y * L + x] = Math.min(d[y * L + x], distanciaAoTrecho(x + 0.5, y + 0.5, ...p, ...q) - a.largura / 2 - 1.5)
      }
    }
    return { longe: (x, y) => lerCampo(malha, d, x + borda, y + borda) }
  }

  // ---------------------------------------------------------------- o chão do campo

  /** Água, areia molhada e o que cresce em volta: capim no deserto, crosta de ferrugem no ferro. */
  function olhoDagua(T, e) {
    const deFerro = e.tipo === 'poca'
    const [raso, fundo] = AGUA[cena.terreno.qual]
    const semente = e.jeito * 0.37
    const ate = e.raio * 1.25
    cadaPixel(T, [e.x - ate, e.y - ate, e.x + ate, e.y + ate], (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const r = comprimento(dx, dy)
      // A margem é torta e tem um braço ou dois: nunca uma moeda.
      const torto = ruido(dx * 0.22 + semente, dy * 0.22 + semente) * 0.75 + ruido(dx * 0.7 + semente, dy * 0.7) * 0.25
      const d = r / e.raio + torto * 0.55
      const fino = ruido(x * 5, y * 5) * 0.1 + ruido(x * 1.7, y * 1.7) * 0.12
      const agua = deFerro ? 0.6 : 0.4
      if (d > 1.1) return
      if (!deFerro) {
        const capim = 1 - suave(0.62, 1.02, d + ruido(x * 0.9, y * 0.9) * 0.55 + fino)
        const v = ruido(x * 0.5, y * 0.5)
        pintar(q, [mistura(110, 142, v + 0.5), mistura(134, 152, v + 0.5), mistura(74, 88, v + 0.5)], capim * 0.9, 1 + ruido(x * 9, y * 9) * 0.22 + fino * 0.5)
      } else {
        // Anéis de crosta: cada seca deixou o seu, do laranja para o escuro.
        const crosta = (1 - suave(0.8, 1.06, d + fino)) * 0.92
        const anel = entre(0.45 + Math.sin(d * 26 + torto * 16) * 0.26 + ruido(x * 0.9, y * 0.9) * 0.9, 0, 1)
        pintar(q, [mistura(FERRUGEM_FUNDA[0], FERRUGEM[0], anel), mistura(FERRUGEM_FUNDA[1], FERRUGEM[1], anel), mistura(FERRUGEM_FUNDA[2], FERRUGEM[2], anel)], crosta, 0.95 + fino * 1.6)
      }
      const molhada = 1 - suave(agua, agua + 0.13, d + fino * 0.4)
      if (molhada > 0) pintar(q, deFerro ? [70, 40, 34] : [136, 112, 78], molhada * 0.8)
      const nitido = Math.max(0.012, T.passo / e.raio)
      const cobre = 1 - suave(agua - nitido, agua + nitido, d)
      if (cobre <= 0) return
      const p = suave(0, agua * 0.8, agua - d)
      const onda = 1 + ruido(x * 1.1 + y * 0.5, y * 2.4) * 0.12
      pintar(q, [mistura(raso[0], fundo[0], p), mistura(raso[1], fundo[1], p), mistura(raso[2], fundo[2], p)], cobre, onda)
      // O barranco sombreia a margem de cima; o céu brilha na de baixo.
      const lado = -(dx * SX + dy * SY) / (r || 1)
      const beira = suave(agua - 0.14, agua, d)
      if (lado > 0) pintar(q, [18, 22, 26], beira * lado * 0.45 * cobre)
      const brilho = suave(0.24, 0.4, ruido(x * 0.8 - y * 0.6, y * 1.9 + 7)) * (1 - beira)
      pintar(q, deFerro ? [232, 164, 112] : [206, 232, 226], brilho * 0.3 * cobre)
      // Película de metal boiando na poça.
      if (deFerro) pintar(q, [150, 156, 170], suave(0.2, 0.36, ruido(x * 0.45 + 90, y * 0.45 - x * 0.2)) * 0.34 * cobre)
    })
  }

  /** A cratera: beira erguida de escória, parede clara do lado de lá da luz e fundo de vidro escuro. */
  function cratera(T, e) {
    const semente = e.jeito * 0.61
    const ate = e.raio * 1.2
    cadaPixel(T, [e.x - ate, e.y - ate, e.x + ate, e.y + ate], (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const r = comprimento(dx, dy) || 0.01
      const d = r / e.raio + ruido(dx * 0.35 + semente, dy * 0.35) * 0.26 + ruido(x * 1.6, y * 1.6) * 0.07
      if (d > 1.12) return
      const lado = (dx * SX + dy * SY) / r
      const raio = ruido(Math.atan2(dy, dx) * 5 + semente, 3) * 0.6
      const fora = suave(0.68, 0.8, d) * (1 - suave(0.86, 1.1, d + raio * 0.2))
      const parede = suave(0.3, 0.46, d) * (1 - suave(0.7, 0.78, d))
      const fundo = 1 - suave(0.34, 0.5, d)
      const grao = 1 + ruido(x * 6, y * 6) * 0.2 + ruido(x * 1.9, y * 1.9) * 0.18
      // Do lado da luz a beira brilha por fora e a parede de dentro fica na sombra; do outro, o contrário.
      if (fora > 0) pintar(q, lado < 0 ? [132, 130, 138] : [40, 38, 45], fora * Math.abs(lado) * 0.75, grao)
      if (parede > 0) pintar(q, lado > 0 ? [122, 116, 120] : [26, 25, 32], parede * (0.35 + Math.abs(lado) * 0.55), grao)
      if (fundo > 0) {
        pintar(q, [44, 40, 47], fundo * 0.9, grao)
        const rachou = 1 - suave(0.02, 0.07, Math.abs(ruido(x * 0.55 + semente, y * 0.55)))
        pintar(q, FERRUGEM, fundo * rachou * (0.35 + cena.terreno.ferrugem * 0.6), grao)
      }
    })
  }

  /** Uma tira de horta, em leiras. De longe, um verde só. */
  function canteiro(T, e) {
    const [A, B, , D] = e.cantos
    const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
    const [claro, escuro] = HORTAS[e.jeito % HORTAS.length]
    cadaPixel(T, caixaDosPontos(e.cantos, 0.3), (q, x, y) => {
      const [u, v] = [(x - A[0]) * ux + (y - A[1]) * uy, (x - A[0]) * vx + (y - A[1]) * vy]
      const a = suave(-0.1, 0.14, Math.min(u, v, w - u, d - v) + ruido(x * 1.9, y * 1.9) * 0.24)
      if (a <= 0) return
      const leira = mistura(0.5 + 0.5 * Math.cos(v * 15 + ruido(x, y)), 0.6, entre(T.passo * 7 - 0.4, 0, 1))
      const folha = 1 + ruido(x * 7, y * 7) * 0.4 * entre(1.3 - T.passo * 8, 0, 1)
      pintar(q, [mistura(escuro[0], claro[0], leira), mistura(escuro[1], claro[1], leira), mistura(escuro[2], claro[2], leira)], a * 0.95, folha)
    })
  }

  /** A trilha: a areia batida por muitas patas, clara no meio e com pegadas soltas. */
  function trilha(T, e) {
    cadaPixel(T, caixaDosPontos(e.linha, 1.6), (q, x, y) => {
      let d = Infinity
      for (let k = 1; k < e.linha.length; k += 1) d = Math.min(d, distanciaAoTrecho(x, y, ...e.linha[k - 1], ...e.linha[k]))
      d += ruido(x * 0.8, y * 0.8) * 0.7
      if (d > 1.15) return
      pintar(q, [180, 144, 106], (1 - suave(0.35, 1.15, d)) * 0.42)
      if (T.passo > 0.1) return
      const [i, j] = [Math.floor(x * 1.9), Math.floor(y * 1.9)]
      if (sorte(701, i, j) > 0.5) return
      const [u, v] = [x * 1.9 - i - 0.3 - sorte(702, i, j) * 0.4, y * 1.9 - j - 0.3 - sorte(703, i, j) * 0.4]
      const p = comprimento(u, v)
      if (p < 0.24) pintar(q, u * SX + v * SY > 0.02 ? [232, 202, 154] : [140, 104, 76], (1 - p / 0.24) * 0.6)
    })
  }

  /** O rio no deserto carrega uma faixa verde; na areia de ferro, uma de ferrugem. */
  function margemDoRio(T) {
    const deFerro = cena.terreno.qual === 'ferro'
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const d = rio.longe(x, y)
        if (d > 11 || d < 0) continue
        const v = ruido(x * 0.5, y * 0.5)
        const a = 1 - suave(4.4, 8.4, d + ruido(x * 0.16, y * 0.16) * 6 + v * 2.4 + ruido(x * 3, y * 3))
        if (a > 0) pintar(q, deFerro ? [mistura(96, 150, v + 0.5), mistura(58, 86, v + 0.5), mistura(46, 54, v + 0.5)] : [mistura(112, 140, v + 0.5), mistura(136, 150, v + 0.5), mistura(76, 88, v + 0.5)], a * (deFerro ? 0.62 : 0.88), 1 + ruido(x * 9, y * 9) * 0.2)
      }
    }
  }

  // ---------------------------------------------------------------- a areia dentro da cidade

  /**
   * Línguas de areia que o vento empurra pela rua da borda. Fina: a rua continua aparecendo. `daRua` e `doChao`: a distância
   * até a beira da rua e o calçamento dela, por pixel; na areia de ferro o beco de terra batida é da cor do ferro.
   */
  function invadir(T, { daRua = null, doChao = null, poupa = null, dentro: daCidade = SEM_CIDADE }) {
    const { invade, qual } = cena.terreno
    engolirAsPontas(T, poupa)
    if (daRua && qual === 'ferro' && !cena.estilo) for (let q = 0; q < S * S; q += 1) if (daRua[q] < 0.5 && doChao[q] < 2 && daCidade(q) < 0.5) {
      const cinza = (cor[q * 3] + cor[q * 3 + 1] + cor[q * 3 + 2]) / 3
      for (let e = 0; e < 3; e += 1) cor[q * 3 + e] = mistura(cor[q * 3 + e], cinza * TERRA_DE_FERRO[e], 0.8)
    }
    if (invade <= 0) return
    const [clara, escura] = SOLTA[qual]
    const [co, si] = areia.rumo()
    const ate = 9 + invade * 44
    const poeira = Boolean(cena.tema)
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const f = lerCampo(campo, campo.fundo, x, y)
        // Além do mapa não há cidade para invadir, e a língua morre antes de chegar lá.
        const dentro = Math.min(x, y, cena.largura - x, cena.altura - y) / 6
        if (dentro <= 0 || f <= 0 || (f > ate && !poeira) || (rio && rio.longe(x, y) < -0.4) || (poupa && poupa(x, y))) continue
        const [w, c] = [x * co + y * si, y * co - x * si]
        const lingua = ruido(w * 0.1, c * 0.42) * 1.1 + ruido(w * 0.34 + 9, c * 1.2) * 0.5 + ruido(x * 3.4, y * 3.4) * 0.16
        let a = suave(0.02, 0.42, lingua + 0.34 + invade * 0.3 - (f / ate) * 0.95) * Math.min(1, f / 3)
        // Na cidade que enche o mapa, o vento deixa areia no asfalto do meio também.
        if (poeira) a = Math.max(a, suave(0.16, 0.7, lingua * 0.62 + ruido(w * 0.035 + 5, c * 0.05) * 0.9 + invade * 0.5 - 0.06) * 0.62)
        a *= Math.min(1, dentro) * (1 - daCidade(q))
        if (a <= 0) continue
        // A beira de baixo da língua tem um fio de sombra: é o que lhe dá corpo.
        const corpo = suave(0.1, 0.5, a)
        const o = q * 3
        const onda = 1 + Math.sin(w * 11 + ruido(x, y) * 7) * 0.05 * entre(1.2 - T.passo * 9, 0, 1) + ruido(x * 8, y * 8) * 0.08
        for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e], mistura(escura[e], mistura(clara[e], chao[o + e], 0.35), corpo) * onda, a * 0.78)
      }
    }
  }

  /** Na moldura do mapa a rua acaba, e a areia passa por cima dela: vista de longe, a estrada some no deserto. */
  function engolirAsPontas(T, poupa) {
    const { largura, altura } = cena
    if (Math.min(T.x0, T.y0, largura - T.x0 - S * T.passo, altura - T.y0 - S * T.passo) > 10) return
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const fora = Math.max(-x, -y, x - largura, y - altura)
        if (fora < -10 || (rio && rio.longe(x, y) < -0.4) || (cena.agua && aguaEm(cena.agua.campo, x, y) > -1.5) || (poupa && poupa(x, y))) continue
        const some = suave(-4.5, 1, fora + ruido(x * 0.5, y * 0.5) * 6 + ruido(x * 2.6, y * 2.6) * 1.6)
        if (some > 0) for (let e = q * 3; e < q * 3 + 3; e += 1) cor[e] = mistura(cor[e], chao[e], some)
      }
    }
  }

  /** O monte de areia no pé do muro e das casas de fora: alto do lado de onde o vento vem. */
  function encostar(T, daCidade = SEM_CIDADE) {
    const { invade, qual } = cena.terreno
    if (invade <= 0 || T.passo > 0.5) return
    const [clara, escura] = SOLTA[qual]
    const [co, si] = areia.rumo()
    daBeira.fill(9)
    const alarga = 0.7 + invade * 2.6
    /** `lado`: 1 quando o vento bate de frente nesta parede, -1 quando ela está abrigada. */
    const medir = (q, d, lado) => { if (d < daBeira[q]) daBeira[q] = d / (lado > 0 ? 0.62 + 0.38 * lado : 0.62 + 0.3 * lado) }
    for (const s of T.muros) cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + alarga + 1), (q, x, y) => {
      const d = distanciaAoTrecho(x, y, ...s.a, ...s.b) - s.r
      if (d < -0.2 || d > alarga + 1) return
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1
      const [nx, ny] = [-(s.b[1] - s.a[1]) / l, (s.b[0] - s.a[0]) / l]
      const vez = Math.sign((x - s.a[0]) * nx + (y - s.a[1]) * ny)
      medir(q, d, -(nx * co + ny * si) * vez)
    })
    for (const t of T.telhados) {
      const [a, b, c, d] = t.cantos
      const [mx, my] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]
      if (lerCampo(campo, campo.fundo, mx, my) > 12 + invade * 16) continue
      const [l, p] = [comprimento(b[0] - a[0], b[1] - a[1]) || 1, comprimento(d[0] - a[0], d[1] - a[1]) || 1]
      const [ux, uy, vx, vy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (d[0] - a[0]) / p, (d[1] - a[1]) / p]
      cadaPixel(T, caixaDosPontos(t.cantos, alarga * 0.7), (q, x, y) => {
        const [u, v] = [(x - mx) * ux + (y - my) * uy, (x - mx) * vx + (y - my) * vy]
        const [du, dv] = [Math.abs(u) - l / 2, Math.abs(v) - p / 2]
        const [fu, fv] = [Math.max(du, 0), Math.max(dv, 0)]
        if (du < -0.4 && dv < -0.4) return
        const s = du > dv ? Math.sign(u) : Math.sign(v)
        medir(q, comprimento(fu, fv) * 1.5, -(du > dv ? ux * co + uy * si : vx * co + vy * si) * s)
      })
    }
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const d = daBeira[q]
        if (d >= 9) continue
        const x = T.x0 + (px + 0.5) * T.passo
        // O monte vem em barrigas, não em rodapé.
        const larga = alarga * entre(0.55 + ruido(x * 0.16, y * 0.16) * 1.3 + ruido(x * 0.7, y * 0.7) * 0.5, 0, 1.4)
        const h = 1 - d / (larga + 0.001)
        if (h <= 0) continue
        const o = q * 3
        const a = suave(0, 0.3, h) * 0.92 * (1 - daCidade(q))
        const luz = suave(0, 0.35, h) * (1 + ruido(x * 7, y * 7) * 0.1 + Math.sin(d * 15 + ruido(x, y) * 6) * 0.03)
        for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e], mistura(escura[e], mistura(clara[e], chao[o + e], 0.3) * 1.04, luz), a)
      }
    }
  }

  /** Muro e telhado de fora: na areia de ferro a ferrugem escorre; no deserto o pó assenta. `s` corre ao longo da parede. */
  function manchar(q, x, y, s, dentro) {
    const { qual, invade } = cena.terreno
    const o = q * 3
    if (qual === 'deserto') {
      const po = suave(0.05, 0.5, ruido(x * 0.6, y * 0.6) + ruido(x * 3, y * 3) * 0.3) * invade * 0.5
      if (po > 0) for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e], SOLTA.deserto[0][e], po)
      return
    }
    const { ferrugem } = cena.terreno
    if (ferrugem <= 0) return
    // Cada fio nasce na beira e desce até onde deu: uns curtos, uns longos, nenhum reto.
    const torto = s + ruido(x * 1.3, y * 1.3) * 0.5
    const desce = (ruido(torto * 1.9, 3) * 1.5 + ruido(torto * 0.4, 11) * 1.8 + ruido(torto * 6, 21) * 0.8 + ferrugem * 1.5 - 0.35) * 0.9
    const escorre = suave(-0.1, 0.7, desce - dentro + ruido(x * 5, y * 5) * 0.4) * (0.62 + ruido(x * 2.2, y * 2.2) * 0.6)
    const luz = (cor[o] + cor[o + 1] + cor[o + 2]) / 420
    for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e] * mistura(1, 0.74, ferrugem), FERRUGEM[e] * luz, escorre * Math.min(0.85, ferrugem * 1.3))
  }

  /** O pó por cima de tudo o que está na borda, e na areia de ferro as hastes dos para-raios nas torres. */
  function porCima(T) {
    const { invade, qual } = cena.terreno
    const deFerro = qual === 'ferro'
    if (invade > 0) {
      const [clara] = SOLTA[qual]
      const ate = 6 + invade * 30
      for (let py = 0, q = 0; py < S; py += 1) {
        const y = T.y0 + (py + 0.5) * T.passo
        for (let px = 0; px < S; px += 1, q += 1) {
          const x = T.x0 + (px + 0.5) * T.passo
          const f = lerCampo(campo, campo.fundo, x, y)
          if (f < 1.5 || f > ate) continue
          const a = suave(0.05, 0.6, ruido(x * 0.33, y * 0.33) + ruido(x * 1.6, y * 1.6) * 0.5 + 0.3 - (f / ate) * 0.5) * (1 - f / ate) * 0.42 * (0.4 + invade)
          if (a > 0) pintar(q, clara, a)
          if (!deFerro) continue
          const mancha = suave(0.16, 0.42, ruido(x * 0.8 + 50, y * 0.8) + ruido(x * 3.1, y * 3.1) * 0.4) * (1 - f / ate) * cena.terreno.ferrugem * 0.55
          if (mancha > 0) pintar(q, FERRUGEM, mancha)
        }
      }
    }
    if (deFerro && T.passo < 0.35) for (const t of torres.perto(T.caixa)) desenharPeca(T, 'paraRaio', t.x, t.y, 0, 1.3)
  }

  /** A areia que cobre metade do que está caído: volta o chão de antes por cima da peça. */
  function soterrar(T, e, daCidade = SEM_CIDADE) {
    if (!MEIO_ENTERRADO.test(e.peca)) return
    const r = 3.2 * e.tam
    const [k, meio] = [sorte(712, Math.round(e.x), Math.round(e.y)) * 60, sorte(713, Math.round(e.x), Math.round(e.y))]
    const a0 = Math.atan2(SY, SX) + (meio - 0.5) * 2
    const [co, si] = [Math.cos(a0) / r, Math.sin(a0) / r]
    cadaPixel(T, [e.x - r, e.y - r, e.x + r, e.y + r], (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const a = suave(0.1, 0.3, (dx * co + dy * si) * 1.1 + ruido(x * 0.6 + k, y * 0.6) * 0.9 + ruido(x * 2.6, y * 2.6) * 0.22) * (1 - daCidade(q))
      if (a > 0) {
        const o = q * 3
        for (let c = 0; c < 3; c += 1) cor[o + c] = mistura(cor[o + c], chao[o + c], a)
      }
    })
  }

  // ---------------------------------------------------------------- espinhos

  /** Um tufo de agulhas de ferro no pé de um arco: cone por cone, cada um com a sombra, a face clara e a ponta acesa. */
  function pintarPuas(T, e) {
    const q0 = (k) => sorte(721, Math.round(e.x * 8), Math.round(e.y * 8), k)
    const deLonge = T.passo > 0.12
    const n = deLonge ? 2 : 4 + Math.floor(q0(0) * 4)
    const agulhas = Array.from({ length: n }, (_, k) => {
      // A limalha aponta para os dois lados do arco; a maioria, para um só.
      const a = e.giro + (q0(k + 40) < 0.22 ? Math.PI : 0) + (q0(k + 1) - 0.5) * 0.8
      const l = mistura(0.7, 1.6, q0(k + 10) ** 1.4) * e.tam
      const [bx, by] = [e.x + (q0(k + 20) - 0.5) * 0.75 * e.tam, e.y + (q0(k + 30) - 0.5) * 0.6 * e.tam]
      return { bx, by, co: Math.cos(a), si: Math.sin(a), l, r: Math.max(T.passo * 0.6, (0.13 + q0(k + 50) * 0.09) * e.tam) }
    }).sort((a, b) => a.by - b.by)
    const comprida = cena.hora === 'tarde' ? 0.9 : 0.42
    for (const { bx, by, co, si, l, r } of agulhas) {
      const [px, py] = [bx + co * l, by + si * l]
      const [sx, sy] = [px + SX * comprida * l, py + SY * comprida * l]
      cadaPixel(T, caixaDosPontos([[bx, by], [sx, sy]], r + 0.1), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, bx, by, sx, sy)
        if (d < r * 1.6) pintar(q, SOMBRA_NO_FERRO, (1 - d / (r * 1.6)) * 0.6)
      })
    }
    // A face clara é a do lado da luz, que vem de cima e da esquerda.
    for (const { bx, by, co, si, l, r } of agulhas) {
      const lado = si * SX - co * SY > 0 ? -1 : 1
      cadaPixel(T, caixaDosPontos([[bx, by], [bx + co * l, by + si * l]], r + 0.06), (q, x, y) => {
        const [dx, dy] = [x - bx, y - by]
        const [u, v] = [dx * co + dy * si, (dy * co - dx * si) * lado]
        if (u < -r || u > l) return
        const t = Math.max(0, u / l)
        const larga = r * (1 - t) + T.passo * 0.3
        const fora = Math.abs(v) - larga
        if (fora > 0 || (u < 0 && comprimento(u, v) > r)) return
        const claro = suave(-0.2, 0.75, v / larga) * (0.6 + t * 0.4)
        const brilho = suave(0.55, 1, t) * 0.45 * cena.terreno.brilho * 1.6 * (v > -larga * 0.3 ? 1 : 0.4)
        const a = entre(-fora / (T.passo * 0.7), 0, 1)
        const gasto = (1 - suave(0, 0.42, t + ruido(x * 4, y * 4) * 0.4)) * cena.terreno.ferrugem * 0.8
        const base = [mistura(26, 128, claro), mistura(27, 134, claro), mistura(35, 150, claro)]
        pintar(q, base.map((c, k) => mistura(mistura(c, FERRUGEM[k] * (0.5 + claro * 0.6), gasto), [226, 232, 242][k], brilho)), a)
      })
    }
  }

  // ---------------------------------------------------------------- a luz

  /** De noite, o fio frio nas cristas e a brasa nos veios; no fim da tarde, o metal pega o laranja do sol. Só no ferro. */
  function acender(T, folha) {
    if (cena.terreno.qual !== 'ferro') return
    const M = S / 2
    const { brilho, ferrugem } = cena.terreno
    const tarde = cena.hora === 'tarde'
    for (let j = 0, n = 0; j < M; j += 1) {
      const y = T.y0 + (j * 2 + 1) * T.passo
      for (let i = 0; i < M; i += 1, n += 4) {
        const x = T.x0 + (i * 2 + 1) * T.passo
        const q = j * 2 * S + i * 2
        const s = areia.sol[q]
        const perto = lerCampo(campo, campo.longe, x, y)
        if (perto < 1) continue
        const some = Math.min(1, perto - 1)
        // Só onde a areia ainda está à mostra: peça por cima apaga o brilho.
        const o = q * 3
        const coberta = Math.abs(cor[o] - chao[o]) + Math.abs(cor[o + 2] - chao[o + 2]) > 14 ? 0.15 : 1
        const crista = suave(0.2, 0.5, s) * brilho * some * coberta
        const brasa = areia.veio[q] * ferrugem * some * coberta * (tarde ? 0.14 : 1.25 + ruido(x * 0.4, y * 0.4) * 1.3)
        const fria = tarde ? [92, 50, 22] : [44, 62, 92]
        folha[n] += fria[0] * crista + 150 * brasa
        folha[n + 1] += fria[1] * crista + 58 * brasa
        folha[n + 2] += fria[2] * crista + 16 * brasa
      }
    }
  }
}
