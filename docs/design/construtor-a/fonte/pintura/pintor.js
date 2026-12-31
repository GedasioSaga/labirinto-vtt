/**
 * O PINTOR: as coisas da cidade entram uma a uma, e um azulejo de 256 x 256 em RGBA sai. Tudo em bytes, sem canvas: é o
 * mesmo na página (dentro do Worker) e na folha de provas do node. O traço é o das cidades aprovadas: chão, sombra e
 * telha são os do programa (`client/src`, só leitura). A diferença é que este guarda a cidade e recebe só o que mudou.
 *
 * Ordem: chão, lavoura, margem, ruas, pontes e cais, coisas baixas, sombras, telhados, copas, muralha.
 */
import { COR_DA_SOMBRA_RGB, DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { pintarPedaco, sementeDoChao, torcaoDaTextura } from '@programa/texturas/meioTermo/chaoNoMundo'
import { caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../../../cidades/fonte/contas.js'
import { cascoConvexo, distanciaAoContorno, distanciaAoConvexo } from '../../../cidades/fonte/contornos.js'
import { LADO_DO_AZULEJO as S, PX, ladoEmQuadrados } from '../../../cidades/fonte/cena.js'
import { cadaPixel, suave } from '../../../cidades/fonte/pincel.js'
import { prepararPeca } from '../../../cidades/fonte/reduzir.js'
import { criarPintorDaAgua } from '../../../cidades/fonte/pintorDaAgua.js'
import { Indice } from '../indice.js'
import { criarPintorDeTelhados } from './telhados.js'
import { criarPintorDoMuro } from './muro.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const GUARDA_DE_CHAO = 150
/** Deste nível para cima uma casa tem poucos pixels: telhado é cor média, sem telha nem sombra fina. */
const NIVEL_DE_LONGE = 5
/** Até onde o pé de quem mora ali gasta a grama. */
const PISA_ATE = 7

/** Trigo, verdura, terra arada e pasto: a planta clara e o rego escuro de cada uma. */
const TINTAS_DA_LAVOURA = { trigo: [[186, 162, 102], [158, 136, 84]], verdura: [[130, 154, 92], [112, 138, 80]], arada: [[150, 122, 90], [130, 102, 72]], pasto: [[146, 164, 100], [132, 152, 92]] }
const RUAS = ['terra-batida', 'cascalho', 'paralelepipedo', 'lajotas', 'asfalto']
const ASFALTO = 4
const LUZ_DO_CHAO = [0.9, 0.98, 1.1, 0.82, 1]
const PEDRA = [168, 162, 150]
/** Quais camadas do azulejo cada tipo de coisa ocupa. */
const CAMADAS = { rua: 'ruas', praca: 'pracas', lavoura: 'lavouras', telhado: 'telhados', objeto: 'enfeites', mureta: 'enfeites', muro: 'muros', torre: 'torres', portao: 'portoes' }

export function criarPintor({ plantas, objetos, ladrilhos }) {
  const pecas = new Map(objetos.map((o) => [o.nome, prepararPeca(o)]))
  const chaos = new Map()
  const pedacos = new Map()
  const camadas = Object.fromEntries([...new Set(Object.values(CAMADAS))].map((nome) => [nome, new Indice(16)]))
  /** Em que camadas cada dono (casa, rua, árvore…) está, para saber de onde tirar. */
  const ondeEsta = new Map()

  // Os mesmos rascunhos para todos os azulejos: alocar 2 MB a cada um seria o trabalho do coletor de lixo.
  const cor = new Float32Array(S * S * 3)
  const sombra = new Float32Array(S * S)
  const daRua = new Float32Array(S * S)
  const doMeio = new Float32Array(S * S)
  const aoLongo = new Float32Array(S * S)
  const doChao = new Uint8Array(S * S)

  const daAgua = criarPintorDaAgua({ cor, sombra, pedaco, escurecer })
  const telhados = criarPintorDeTelhados({ cor, plantas, escurecer, desenharPeca })
  const muro = criarPintorDoMuro({ cor, escurecer, desenharPeca, pedra: PEDRA })

  return { mudar, pintarAzulejo, mascara: () => daAgua.mascara() }

  /** `tirar`: donos que saem. `por`: `[{ dono, coisas }]`. `agua`: `{ campo, cor, ondas, obras }`, só quando mudou. */
  function mudar({ tirar = [], por = [], agua }) {
    for (const dono of tirar) tirarDono(dono)
    for (const { dono, coisas } of por) {
      tirarDono(dono)
      const minhas = new Set()
      for (const coisa of coisas) {
        const nome = CAMADAS[coisa.tipo]
        minhas.add(nome)
        guardar(dono, camadas[nome], coisa)
      }
      ondeEsta.set(dono, minhas)
    }
    if (agua) daAgua.trocarCena({ agua, obras: agua.obras })
  }

  function tirarDono(dono) {
    for (const nome of ondeEsta.get(dono) || []) camadas[nome].tirar(dono)
    ondeEsta.delete(dono)
  }

  function guardar(dono, camada, coisa) {
    if (coisa.tipo === 'rua') {
      let ate = 0
      for (let i = 1; i < coisa.linha.length; i += 1) {
        const [a, b] = [coisa.linha[i - 1], coisa.linha[i]]
        const l = comprimento(b[0] - a[0], b[1] - a[1])
        camada.por(dono, caixaDosPontos([a, b], coisa.largura / 2 + 1), { a, b, r: coisa.largura / 2, s: ate, l, chao: coisa.chao, qual: RUAS.indexOf(coisa.chao) })
        ate += l
      }
    } else if (coisa.tipo === 'muro') {
      for (let i = 1; i < coisa.linha.length; i += 1) {
        // As ameias contam do lugar no mapa, não do começo do traço: o muro visto aos pedaços emenda certo.
        const [a, b] = [coisa.linha[i - 1], coisa.linha[i]].sort((p, q) => p[0] - q[0] || p[1] - q[1])
        const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
        camada.por(dono, caixaDosPontos([a, b], coisa.largura / 2 + 2.6), { a, b, s: (a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / l, r: coisa.largura / 2 })
      }
    } else camada.por(dono, coisa.caixa, coisa)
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

  /**
   * Quanto da grama virou terra em volta do azulejo: 1 junto de casa e beco, some em ~6 quadrados. Sai só do que está
   * perto, por isso uma casa nova não obriga a refazer a conta do mapa.
   */
  function terraPisada(T) {
    const e = T.passo > 0.7 ? 2 : 1
    const [x0, y0] = [T.caixa[0] - PISA_ATE, T.caixa[1] - PISA_ATE]
    const L = Math.ceil((T.caixa[2] + PISA_ATE - x0) / e) + 2
    const A = Math.ceil((T.caixa[3] + PISA_ATE - y0) / e) + 2
    const d = new Float32Array(L * A).fill(20)
    const marcar = (x, y) => {
      const i = Math.round((x - x0) / e)
      const j = Math.round((y - y0) / e)
      if (i >= 0 && j >= 0 && i < L && j < A) d[j * L + i] = 0
    }
    const volta = [x0, y0, T.caixa[2] + PISA_ATE, T.caixa[3] + PISA_ATE]
    for (const t of camadas.telhados.perto(volta)) {
      const [a, b, , f] = t.cantos
      for (let u = 0; u <= 1.01; u += 0.2) for (let v = 0; v <= 1.01; v += 0.2) marcar(a[0] + (b[0] - a[0]) * u + (f[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (f[1] - a[1]) * v)
    }
    for (const s of camadas.ruas.perto(volta)) if (s.qual === 0) for (let k = 0; k <= 2; k += 1) marcar(mistura(s.a[0], s.b[0], k / 2), mistura(s.a[1], s.b[1], k / 2))
    const passa = (q, v, custo) => { if (d[v] + custo * e < d[q]) d[q] = d[v] + custo * e }
    for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
    for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
    for (let q = 0; q < d.length; q += 1) d[q] = 1 - suave(0.4, 6.5, d[q])
    return { L, A, x0, y0, e, terra: d }
  }

  function pintarChao(T) {
    const { x0, y0, passo, nivel, i, j } = T
    const grama = pedaco('grama', nivel, i, j)
    const terra = pedaco('terra-batida', nivel, i, j)
    const mapa = terraPisada(T)
    let q = 0
    for (let py = 0; py < S; py += 1) {
      const y = y0 + (py + 0.5) * passo
      const v = (y - mapa.y0) / mapa.e
      const jy = Math.floor(v)
      const fy = v - jy
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = x0 + (px + 0.5) * passo
        const u = (x - mapa.x0) / mapa.e
        const ix = Math.floor(u)
        const k = jy * mapa.L + ix
        const pisada = mistura(mistura(mapa.terra[k], mapa.terra[k + 1], u - ix), mistura(mapa.terra[k + mapa.L], mapa.terra[k + mapa.L + 1], u - ix), fy)
        const largo = ruido(x * 0.21, y * 0.21)
        const n = largo * 0.7 + ruido(x * 0.83 + 40, y * 0.83) * 0.5
        const m = entre(pisada * 0.62 + (pisada > 0.02 ? n * 0.55 * Math.min(1, pisada * 2) : 0), 0, 0.86)
        const o = q * 4
        const [r, g, b] = [grama[o], grama[o + 1], grama[o + 2]]
        const cinza = r * 0.3 + g * 0.59 + b * 0.11
        const luz = 0.9 + largo * 0.07
        const c = q * 3
        cor[c] = mistura(mistura(r, cinza, 0.3) * luz + 9, terra[o] * 0.94, m)
        cor[c + 1] = mistura(mistura(g, cinza, 0.27) * luz, terra[o + 1] * 0.94, m)
        cor[c + 2] = mistura(mistura(b, cinza, 0.3) * luz * 0.9, terra[o + 2] * 0.94, m)
      }
    }
  }

  /** Distância com sinal até a rua (dentro = negativa) e o chão da mais larga que cobre o pixel. */
  function pintarRuas(T) {
    const segs = [...T.ruas]
    if (!segs.length && !T.pracas.length) return
    daRua.fill(9)
    doChao.fill(255)
    // A mais larga por cima; a praça por cima de todas: a rua chega até ela e para.
    segs.sort((a, b) => a.r - b.r || a.qual - b.qual)
    for (const s of segs) {
      const [ux, uy] = [(s.b[0] - s.a[0]) / (s.l || 1), (s.b[1] - s.a[1]) / (s.l || 1)]
      cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + 0.5), (q, x, y) => {
        const longe = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1])
        const d = longe - s.r
        if (d < 0.02 || doChao[q] === 255) {
          if (s.qual === ASFALTO && (doChao[q] !== ASFALTO || d < daRua[q])) {
            doMeio[q] = longe
            aoLongo[q] = s.s + (x - s.a[0]) * ux + (y - s.a[1]) * uy
          }
          doChao[q] = s.qual
        }
        if (d < daRua[q]) daRua[q] = d
      })
    }
    for (const p of T.pracas) {
      cadaPixel(T, p.caixa, (q, x, y) => {
        const d = -distanciaAoContorno(p.p, x, y)
        if (d < daRua[q]) daRua[q] = d
        if (d < 0.1 || doChao[q] === 255) doChao[q] = 3
      })
    }
    const tintas = RUAS.map(() => null)
    const nitido = Math.max(T.passo * 0.7, 0.05)
    for (let py = 0, q = 0; py < S; py += 1) {
      for (let px = 0; px < S; px += 1, q += 1) {
        let d = daRua[q]
        if (d > 0.6) continue
        const qual = doChao[q]
        const x = T.x0 + px * T.passo
        const y = T.y0 + py * T.passo
        if (qual === ASFALTO) {
          pintarAsfalto(q, x, y, d, T.passo, nitido)
          continue
        }
        // A beira come o chão aos poucos: régua na rua é cara de computador.
        d += ruido(x * 1.1, y * 1.1) * (qual === 0 ? 0.42 : 0.16) + ruido(x * 5, y * 5) * 0.1
        const cobre = (1 - suave(-nitido, nitido + (qual === 0 ? 0.28 : 0), d)) * (qual === 0 ? 0.8 : 1)
        if (cobre <= 0) continue
        const tinta = tintas[qual] || (tintas[qual] = pedaco(RUAS[qual], T.nivel, T.i, T.j))
        const luz = LUZ_DO_CHAO[qual] * (1 - 0.2 * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
        const o = q * 4
        const c = q * 3
        cor[c] = mistura(cor[c], tinta[o] * luz + 3, cobre)
        cor[c + 1] = mistura(cor[c + 1], tinta[o + 1] * luz, cobre)
        cor[c + 2] = mistura(cor[c + 2], tinta[o + 2] * luz - 4, cobre)
      }
    }
  }

  /** Asfalto com a calçada clara dos lados e a faixa do meio. */
  function pintarAsfalto(q, x, y, d, passo, nitido) {
    const cobre = 1 - suave(-nitido, nitido, d)
    if (cobre <= 0) return
    const c = q * 3
    const calcada = suave(-0.86, -0.86 + Math.max(0.06, passo), d)
    const placa = Math.min(Math.abs((x / 0.8) % 1 - 0.5), Math.abs((y / 0.8) % 1 - 0.5))
    const velha = 1 + ruido(x * 0.5, y * 0.5) * 0.12 + ruido(x * 6, y * 6) * 0.1
    const faixa = (1 - suave(0.07, 0.07 + passo, doMeio[q])) * (((aoLongo[q] % 2.6) + 2.6) % 2.6 < 1.4 ? 0.8 : 0) * entre(1.3 - passo * 3, 0, 1)
    const sarjeta = 1 - 0.3 * (1 - suave(0, 0.12 + passo, Math.abs(d + 0.86)))
    for (let k = 0; k < 3; k += 1) {
      const pista = mistura([104, 105, 107][k] * velha, [226, 206, 150][k], faixa)
      cor[c + k] = mistura(cor[c + k], mistura(pista, [186, 181, 170][k] * velha * (placa > 0.46 ? 0.93 : 1), calcada) * sarjeta, cobre)
    }
  }

  /** As leiras seguem a direção da plantação; o contorno é o que ele desenhou. */
  function pintarLavoura(T, e) {
    const [claro, escuro] = TINTAS_DA_LAVOURA[e.jeito] || TINTAS_DA_LAVOURA.trigo
    const [co, si] = [Math.cos(e.giro), Math.sin(e.giro)]
    cadaPixel(T, e.caixa, (q, x, y) => {
      const dentro = distanciaAoContorno(e.p, x, y) + ruido(x * 0.9, y * 0.9) * 0.5
      const a = suave(-0.1, 0.35, dentro)
      if (a <= 0) return
      const u = x * co + y * si
      // De longe as leiras viram um tom só: sem isto elas cintilam.
      const leira = (0.5 + 0.5 * Math.cos(u * 7.4 + ruido(x, y) * 1.5)) * entre(1.4 - T.passo * 3, 0, 1) + 0.5 * entre(T.passo * 3 - 0.4, 0, 1)
      const luz = 0.97 + ruido(x * 0.4, y * 0.4) * 0.16 + ruido(x * 5, y * 5) * 0.12
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], mistura(escuro[k], claro[k], leira) * luz, a * 0.92)
    })
  }

  /** Mureta de pedra ou sebe entre os quintais e em volta da plantação. */
  function pintarMureta(T, e) {
    const { a, b } = e
    const r = e.sebe ? 0.34 : 0.2
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    cadaPixel(T, caixaDosPontos([a, b], 0.9), (q, x, y) => {
      const s = (x - a[0]) * ux + (y - a[1]) * uy
      const v = (y - a[1]) * ux - (x - a[0]) * uy
      const incha = e.sebe ? ruido(s * 2.6, l) * 0.22 : 0
      const longe = comprimento(v, Math.max(0, -s, s - l))
      const f = (1 - suave(r - 0.05, r + 0.16, distanciaAoTrecho(x - SX * 0.22, y - SY * 0.22, a[0], a[1], b[0], b[1]))) * 0.3
      const c = q * 3
      if (f > 0) escurecer(c, f)
      const cobre = 1 - suave(r + incha - T.passo * 0.7, r + incha + T.passo * 0.7, longe)
      if (cobre <= 0) return
      const luz = 1 - ((v * (ux * SY - uy * SX)) / r) * 0.16 + ruido(x * 5, y * 5) * 0.22
      const junta = e.sebe ? 1 : 1 - 0.2 * suave(0.36, 0.5, Math.abs((s / 0.62) % 1 - 0.5))
      const tinta = e.sebe ? [92, 128, 74] : PEDRA
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * luz * junta, cobre)
    })
  }

  // -------------------------------------------------------------- sombras

  function escurecer(c, f) {
    cor[c] = mistura(cor[c], COR_DA_SOMBRA_RGB[0], f)
    cor[c + 1] = mistura(cor[c + 1], COR_DA_SOMBRA_RGB[1], f)
    cor[c + 2] = mistura(cor[c + 2], COR_DA_SOMBRA_RGB[2], f)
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
      if (t.aberta) continue
      const contorno = telhados.contornoDaSombra(t)
      somarSombra(T, contorno, t.altura, 0.16, 0.42)
      // A beirada escura em volta assenta a casa no chão.
      somarSombra(T, contorno, 0, 0.55, 0.3)
    }
    for (const s of T.muros) {
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1
      const [nx, ny] = [(-(s.b[1] - s.a[1]) / l) * s.r, ((s.b[0] - s.a[0]) / l) * s.r]
      somarSombra(T, [[s.a[0] + nx, s.a[1] + ny], [s.a[0] - nx, s.a[1] - ny], [s.b[0] - nx, s.b[1] - ny], [s.b[0] + nx, s.b[1] + ny]], 1.5, 0.2, 0.42)
    }
    for (const t of T.torres) somarSombra(T, Array.from({ length: 14 }, (_, k) => [t.x + Math.cos((k / 14) * Math.PI * 2) * t.raio, t.y + Math.sin((k / 14) * Math.PI * 2) * t.raio]), 2.3, 0.2, 0.42)
    for (const e of T.enfeites) {
      if (e.tipo !== 'objeto' || !ehCopa(e.peca)) continue
      const p = pecas.get(e.peca)
      if (!p) continue
      const r = (Math.min(p.w, p.h) / 2 / PX) * e.tam * 0.86
      const [cx, cy] = [e.x + SX * r * 0.42, e.y + SY * r * 0.42]
      cadaPixel(T, [cx - r - 0.4, cy - r - 0.4, cx + r + 0.4, cy + r + 0.4], (q, x, y) => {
        const f = (1 - suave(r - 0.25, r + 0.3, comprimento(x - cx, y - cy))) * 0.34
        if (f > sombra[q]) sombra[q] = f
      })
    }
    for (let q = 0; q < S * S; q += 1) if (sombra[q] > 0.004) escurecer(q * 3, sombra[q])
  }

  // -------------------------------------------------------------- objetos

  function desenharPeca(T, nome, x, y, giro, tam) {
    const peca = pecas.get(nome)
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
      let r = 0
      let g = 0
      let b = 0
      let a = 0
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
    })
  }

  // -------------------------------------------------------------- o azulejo

  function pintarAzulejo(nivel, i, j) {
    const lado = ladoEmQuadrados(nivel)
    const T = { nivel, i, j, passo: lado / S, x0: i * lado, y0: j * lado }
    T.caixa = [T.x0, T.y0, T.x0 + lado, T.y0 + lado]
    for (const nome of Object.keys(camadas)) T[nome] = camadas[nome].perto(T.caixa)
    // A ordem não pode depender de quem chegou primeiro: o mesmo lugar sai igual depois de um desfazer.
    T.enfeites.sort((a, b) => (a.y ?? a.a[1]) - (b.y ?? b.a[1]) || (a.x ?? a.a[0]) - (b.x ?? b.a[0]))
    pintarChao(T)
    for (const e of T.lavouras) pintarLavoura(T, e)
    daAgua.pintarMargem(T, null)
    pintarRuas(T)
    daAgua.pintarObras(T)
    const deLonge = nivel >= NIVEL_DE_LONGE
    for (const e of T.enfeites) {
      if (deLonge && !(e.tipo === 'objeto' && GRANDES.test(e.peca))) continue
      if (e.tipo === 'mureta') pintarMureta(T, e)
      else if (!ehCopa(e.peca)) desenharPeca(T, e.peca, e.x, e.y, e.giro, e.tam)
    }
    if (deLonge) telhados.pintarDeLonge(T)
    else {
      pintarSombras(T)
      telhados.pintar(T)
    }
    for (const e of T.enfeites) if (e.tipo === 'objeto' && ehCopa(e.peca)) desenharPeca(T, e.peca, e.x, e.y, e.giro, e.tam)
    muro.pintar(T)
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

/** O que ainda se vê com a cidade inteira na tela. */
const GRANDES = /^(copa|pinheiro|chafariz|palmeira|navio|farol|torre|guindaste|rochedo)/
const COPAS = /^(copa|moita|palmeira|pinheiro)/
export const ehCopa = (nome) => COPAS.test(nome)
/** Um número por lugar, igual em todo azulejo. */
export const acasoDoLugar = (x, y, k) => sorte(k, Math.round(x * 8), Math.round(y * 8))
