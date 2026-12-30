/**
 * A MONTANHA: o chão de cada andar um pouco mais claro e mais seco que o de baixo, a beira de pedra clara, a face que
 * escurece até o pé, o abismo, a serra nevada, o rio e as cachoeiras. A rocha é a do protótipo do relevo.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { blocoDaBeira, cel, claridadeDaFace, claridadeDoTopo, tingir } from '../../../relevo/fonte/pintorDaRocha.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { Blocos, entre, mistura, ruido, sorte } from '../contas.js'
import { lerPintura } from '../cidade.js'
import { suave } from '../pincel.js'
import { SERRA, larguraDaFace, lerAndar, liquidoEm } from './andares.js'
import { fiosDaQueda, pintarBocaDaMina, pintarCapa, pintarMuro } from './muroDeArrimo.js'
import { N } from './pintorDoAlto.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const NENHUM = 255
/** De longe o penhasco vira um risco: a pedra dele clareia para se ler como parede, e não como fenda. */
const CLAREIA = 0.17
export const deLonge = (passo) => suave(0.07, 0.24, passo)
/** Números da tinta em `tingir`: a rocha do vale é parda, a do alto é cinza. */
const [PARDA, CINZA] = [0, 2]
/** A altura do topo de uma cidade comum, para a vista da jogadora: a de verdade contaria quantos andares ela não viu. */
const ALTO_DE_COSTUME = 20
/** Largura da pedra clara em cima da beira. */
const FAIXA_DA_BEIRA = 1.35
/** Junto da rua o penhasco é muro de arrimo: até esta distância dela. */
const PERTO_DA_RUA = 7.2
const [NEVE_NA_LUZ, NEVE_NA_SOMBRA] = [[233, 238, 242], [168, 184, 206]]
/** Por quanto a claridade da pedra se multiplica em cada cor. */
const ROCHA_DO_TERRENO = { deserto: [1.12, 0.89, 0.66], ferro: [1, 0.95, 1.03] }
const MURO_DO_TERRENO = { deserto: [1.02, 0.88, 0.7], ferro: [0.66, 0.61, 0.62] }
const ROCHA_ENFERRUJADA = [1.7, 0.86, 0.5]
const [AGUA_RASA, AGUA_FUNDA, ESPUMA] = [[128, 164, 158], [70, 116, 128], [226, 236, 236]]

/** O ruído em malha girada: na malha reta, a mancha grande mostra os quadrados dela quando se chega perto. */
const torto = (x, y, f, k) => ruido((x * 0.8 - y * 0.6) * f + k, (x * 0.6 + y * 0.8) * f)

export function criarPintorDaMontanha({ cor, pedaco, escurecer, P, rumo }) {
  let cena = null
  let campo = null
  /** Distância até a rua ou a casa mais perto, por quadrado: é o que troca a rocha por muro e afasta a neve. */
  let gente = null
  let altoDaCidade = ALTO_DE_COSTUME
  let quedas = null
  const H = new Float32Array(N * N)
  const tinta = new Float32Array(3)
  const fora = [0, 0]

  return { trocarCena, pintarChao, vestirTelhado, pecaVestida, pintarMarco }

  /** A pedra na cor da terra: parda ou cinza na grama, arenito no deserto, escória com ferrugem na areia de ferro. */
  function tingirRocha(qual, L, x, y) {
    const { terreno } = cena
    if (!terreno) {
      tingir(qual, L, tinta)
      return
    }
    const deFerro = terreno.qual === 'ferro'
    const luz = Math.max(6, L) * 2.4 * (deFerro ? 0.56 : 1)
    const veio = deFerro ? terreno.ferrugem * suave(0.12, 0.44, torto(x, y, 0.09, 3) + torto(y, x, 0.5, 9) * 0.34) : 0
    for (let k = 0; k < 3; k += 1) tinta[k] = luz * mistura(ROCHA_DO_TERRENO[terreno.qual][k], ROCHA_ENFERRUJADA[k], veio)
  }

  /** O muro de arrimo é da pedra daqui também. */
  function sujarOMuro(c) {
    if (cena.terreno) for (let k = 0; k < 3; k += 1) cor[c + k] *= MURO_DO_TERRENO[cena.terreno.qual][k]
  }

  function trocarCena(nova) {
    // No deserto não neva.
    cena = nova.terreno ? { ...nova, relevo: { ...nova.relevo, neve: 0 } } : nova
    campo = cena.relevo.campo
    gente = distanciaDaGente()
    altoDaCidade = campo.parcial ? ALTO_DE_COSTUME : Math.max(8, campo.alturas[SERRA] - 6)
    quedas = new Blocos(16)
    for (const v of cena.relevo.quedas) quedas.por([v.x - 6, v.y - 6, v.x + 6, v.y + 6], v)
  }

  function distanciaDaGente() {
    const [L, A] = [cena.largura + 1, cena.altura + 1]
    const d = new Float32Array(L * A).fill(30)
    const marcar = (x, y) => {
      const [i, j] = [Math.round(x), Math.round(y)]
      if (i >= 0 && j >= 0 && i < L && j < A) d[j * L + i] = 0
    }
    for (const r of cena.ruas) for (const [x, y] of r.linha) marcar(x, y)
    for (const t of cena.telhados) for (const [x, y] of t.cantos) marcar(x, y)
    const passa = (q, v, custo) => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
    for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
    for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
    return { L, A, d }
  }
  function longeDaGente(x, y) {
    const { L, A, d } = gente
    const [i, j] = [entre(Math.floor(x), 0, L - 2), entre(Math.floor(y), 0, A - 2)]
    const [f, g] = [entre(x - i, 0, 1), entre(y - j, 0, 1)]
    const q = j * L + i
    return mistura(mistura(d[q], d[q + 1], f), mistura(d[q + L], d[q + L + 1], f), g)
  }

  /** Quanto de neve há neste chão: manchas largas, mais no alto que no vale. */
  function neveEm(x, y, altura) {
    const { neve } = cena.relevo
    if (neve <= 0) return 0
    const alto = entre(altura / altoDaCidade, -0.1, 1.2)
    return suave(-0.07, 0.13, torto(x, y, 0.13, 7) * 1.1 + torto(y, x, 0.47, 30) * 0.42 + torto(x, -y, 1.7, 3) * 0.13 + neve * (0.75 + alto * 0.75) - 0.78 + alto * 0.12)
  }

  function pintarChao(T) {
    const { x0, y0, passo } = T
    const temRio = Boolean(campo.liquido)
    let temSerra = false
    for (let q = 0; q < N * N && !temSerra; q += 1) temSerra = P.nivel[q] >= SERRA
    if (temSerra) erguerSerra(T)
    for (let j = 0; j < S; j += 1) {
      const y = y0 + (j + 0.5) * passo
      for (let i = 0; i < S; i += 1) {
        const x = x0 + (i + 0.5) * passo
        const k = j * N + i
        const c = (j * S + i) * 3
        const nivel = P.nivel[k]
        const altura = campo.alturas[nivel]
        if (nivel >= SERRA) {
          pintarSerra(c, k, x, y, passo)
          continue
        }
        const acima = P.acima[k]
        const queda = acima === NENHUM ? 0 : campo.alturas[acima] - altura
        const w = queda ? larguraDaFace(queda) : 0
        const naFace = queda > 0 && P.sobe[k] < w
        const rio = temRio ? liquidoEm(campo, x, y) : -9
        if (naFace) {
          pintarFace(c, x, y, P.sobe[k], w, acima, nivel, passo)
          if (rio > 0) pintarCachoeira(c, x, y, P.sobe[k], w, rio, passo)
          continue
        }
        if (nivel === 0) pintarFundo(c, x, y, P.sobe[k] - w)
        else pintarAndar(c, x, y, altura, passo)
        if (rio > -0.7) pintarRio(c, x, y, rio, nivel === 0, queda ? P.sobe[k] - w : 9, passo)
        const abaixo = P.abaixo[k]
        if (nivel > 0 && abaixo !== NENHUM && P.desce[k] < FAIXA_DA_BEIRA + 0.5) pintarBeira(c, x, y, P.desce[k], nivel, rio, passo)
        // O pé da parede fica no escuro dela.
        if (queda && P.sobe[k] < w + 1.3) escurecer(c, 0.34 * (1 - suave(w, w + 1.3, P.sobe[k])) ** 1.4)
      }
    }
  }

  /** O andar: quanto mais alto, mais claro, mais seco e com mais pedra à mostra. */
  function pintarAndar(c, x, y, altura, passo) {
    const alto = entre(altura / altoDaCidade, 0, 1)
    if (cena.terreno) {
      for (let k = 0; k < 3; k += 1) cor[c + k] *= 0.92 + alto * 0.18
      return
    }
    // O tom do pasto seco vem por baixo do capim: a textura dele continua, só a cor muda.
    const seco = entre(0.2 + alto * 0.42 + torto(y, x, 0.17, 3) * 0.5 + torto(x, y, 0.9, 3) * 0.12, 0, 0.74)
    const luz = 0.88 + alto * 0.24
    const cinza = (cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11) / 142
    cor[c] = mistura(cor[c], 166 * cinza, seco) * luz
    cor[c + 1] = mistura(cor[c + 1], 158 * cinza, seco) * luz
    cor[c + 2] = mistura(cor[c + 2], 118 * cinza, seco) * luz
    // Lajes de pedra que afloram na grama.
    const aflora = suave(0.2, 0.32, torto(x, y, 0.28, 50) + torto(y, x, 1.2, 20) * 0.16 + alto * 0.13)
    if (aflora > 0) {
      const L = 60 + ruido(x * 1.7, y * 1.7 + 4) * 16 + ruido(x * 6, y * 6) * 9 * entre(1.3 - passo * 6, 0, 1) - 12 * suave(0.34, 0.5, Math.abs(ruido(x * 0.9 + 8, y * 0.9)) * 2)
      tingir(CINZA, L, tinta)
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k], aflora * 0.72)
    }
    porNeve(c, neveEm(x, y, altura) * suave(0.8, 4.5, longeDaGente(x, y)), x, y)
  }

  function porNeve(c, quanto, x, y, sombra = 0) {
    if (quanto <= 0) return
    const funda = entre(0.32 + ruido(x * 0.33, y * 0.33 + 90) * 0.7 + sombra, 0, 1)
    const grao = 1 + ruido(x * 7, y * 7) * 0.03
    // A beira da mancha é mais azul: é a sombra dela mesma.
    const azul = entre(funda + (1 - suave(0.3, 0.9, quanto)) * 0.45, 0, 1)
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(NEVE_NA_LUZ[k], NEVE_NA_SOMBRA[k], azul * 0.75) * grao, quanto * 0.94)
  }

  /** A face: rocha em lascas ou, junto da rua, muro de arrimo em fiadas. */
  function pintarFace(c, x, y, desceu, w, acima, nivel, passo) {
    rumo(x, y, acima, fora)
    const u = desceu / w
    const [gx, gy] = fora
    const sol = -(gx * SX + gy * SY)
    const muro = nivel > 0 && acima < SERRA && longeDaGente(x + gx * (w - desceu), y + gy * (w - desceu)) + ruido(x * 0.05, y * 0.05 + 5) * 1.6 < PERTO_DA_RUA
    if (muro) {
      pintarMuro(cor, c, x, y, desceu, w, fora, passo, 1 + CLAREIA * deLonge(passo))
      sujarOMuro(c)
      return
    }
    let L = 5 + claridadeDaFace(x, y, desceu * 1.35, u, gx, gy, passo, false)
    // No abismo a descida continua até quase o preto.
    if (nivel === 0) L = mistura(L, L * 0.5, suave(0.15, 1, u))
    else L *= 1 + CLAREIA * deLonge(passo)
    tingirRocha(campo.alturas[acima] > 13 || acima >= SERRA ? CINZA : PARDA, L, x, y)
    for (let k = 0; k < 3; k += 1) cor[c + k] = tinta[k]
    // Neve nas prateleiras da pedra, só na parte de cima.
    if (nivel > 0) porNeve(c, neveEm(x, y, campo.alturas[acima]) * suave(0.62, 0.2, u + ruido(x * 1.6, y * 1.6) * 0.7) * 0.7, x, y, sol > 0 ? 0 : 0.3)
  }

  /** A beira de cima: blocos claros na rocha, capa de laje no muro. */
  function pintarBeira(c, x, y, dentro, nivel, rio, passo) {
    if (rio > -0.2) return
    rumo(x, y, nivel, fora)
    const [gx, gy] = fora
    const longe = longeDaGente(x, y)
    if (longe + ruido(x * 0.05, y * 0.05 + 5) * 1.6 < PERTO_DA_RUA) {
      pintarCapa(cor, c, x, y, dentro, fora, passo, escurecer, deLonge(passo))
      if (dentro < FAIXA_DA_BEIRA) sujarOMuro(c)
      return
    }
    blocoDaBeira(x, y)
    const faixa = FAIXA_DA_BEIRA * (0.55 + cel.sorte * 0.75)
    const cobre = 1 - suave(faixa - 0.18 - passo, faixa + 0.12 + passo, dentro)
    if (cobre <= 0) return
    const alta = campo.alturas[nivel] > 13
    tingirRocha(alta ? CINZA : PARDA, claridadeDoTopo(x, y, dentro, faixa, gx, gy, passo, (alta ? 71 : 68) + 12 * deLonge(passo)), x, y)
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k], cobre)
    porNeve(c, neveEm(x, y, campo.alturas[nivel]) * cobre * suave(0.1, 0.5, dentro) * 0.8, x, y)
  }

  /** O fundo da garganta: longe, escuro e azulado, com pedras que mal se veem. */
  function pintarFundo(c, x, y, daParede) {
    const L = 21 + ruido(x * 0.5, y * 0.5) * 9 + ruido(x * 1.9, y * 1.9 + 3) * 8 - 9 * (1 - suave(0, 1.6, daParede))
    tingir(CINZA, L, tinta)
    cor[c] = mistura(tinta[0], 60, 0.3)
    cor[c + 1] = mistura(tinta[1], 76, 0.3)
    cor[c + 2] = mistura(tinta[2], 88, 0.36)
  }

  function pintarRio(c, x, y, d, noFundo, daParede, passo) {
    const margem = 1 - suave(0.02, 0.6, Math.abs(d + 0.25))
    if (d <= 0) {
      // Seixos e terra molhada na margem.
      if (!noFundo) for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], [126, 118, 100][k] * (0.86 + ruido(x * 4, y * 4) * 0.5), margem * 0.8)
      return
    }
    const fundo = suave(0.1, 1.5, d)
    // A corrente risca a água ao comprido: o ruído é esticado no rumo em que ela desce.
    const risco = ruido(x * 1.2 + ruido(x * 0.4, y * 0.4) * 2, y * 1.2) * 0.8 + ruido(x * 3.4, y * 3.4 + 20) * 0.5 * entre(1.3 - passo * 5, 0, 1)
    const branca = Math.max(suave(0.42, 0.62, risco), 0.75 * (1 - suave(0.05, 0.3, d)) * suave(-0.1, 0.25, ruido(x * 1.4, y * 1.4)), noFundo ? 0 : 0.95 * (1 - suave(0.3, 2.5, daParede + ruido(x * 1.6, y * 1.6) * 0.9)))
    const escuro = noFundo ? 0.66 : 1
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(mistura(AGUA_RASA[k], AGUA_FUNDA[k], fundo) * (1 + risco * 0.14), ESPUMA[k], branca * 0.72) * escuro, suave(0, 0.12, d))
  }

  /** A cachoeira: fios brancos que descem a face, mais fechados no meio, e a espuma onde ela bate. */
  function pintarCachoeira(c, x, y, desceu, w, d, passo) {
    // O rio do fundo da garganta encosta na parede e não cai dela: só há cachoeira onde ele muda de andar.
    const queda = quedas.perto([x, y, x, y]).find((v) => Math.abs(v.x - x) + Math.abs(v.y - y) < 9)
    if (!queda) return
    const u = desceu / w
    const [cobre, branca] = fiosDaQueda(queda, x, y, desceu, u, passo, d)
    if (cobre <= 0) return
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(AGUA_FUNDA[k] * 1.1, ESPUMA[k], branca) * mistura(1.02, 0.9, u), cobre * 0.96)
  }

  // -------------------------------------------------------------- a serra

  /** A altura da serra por pixel: sobe a partir da beira e se dobra em cristas. */
  function erguerSerra(T) {
    const deLascas = 1 - suave(0.05, 0.12, T.passo)
    for (let j = 0, q = 0; j < N; j += 1) {
      const y = T.y0 + (j + 0.5) * T.passo
      for (let i = 0; i < N; i += 1, q += 1) {
        const nivel = P.nivel[q]
        if (nivel < SERRA) {
          H[q] = 0
          continue
        }
        const x = T.x0 + (i + 0.5) * T.passo
        const beira = Math.min(1, P.desce[q] / 26)
        // As cristas grandes torcem as pequenas: os esporões descem delas, não correm soltos.
        // Ondas lisas, e as cristas em malha girada: em malha reta o ruído deixa dobras a prumo, uma a cada tantos quadrados.
        const onda = Math.sin(x * 0.083 + y * 0.047 + 1) * 4.5 + Math.sin(y * 0.071 - x * 0.039 + 4) * 5 + Math.sin(x * 0.19 - y * 0.16) * 1.6
        const [mx, my] = [x * 0.87 + y * 0.5 + onda, y * 0.87 - x * 0.5 - onda]
        const mae = 1 - Math.abs(ruido(mx * 0.036 + 11, my * 0.036) + ruido(my * 0.053 + 4, mx * 0.053 + 9) * 0.35) * 3.6
        const [vx, vy] = [x * 0.8 - y * 0.6 + mae * 4, x * 0.6 + y * 0.8 - mae * 4]
        const filha = 1 - Math.abs(ruido(vx * 0.085, vy * 0.085 + 7)) * 3.6
        const neta = 1 - Math.abs(ruido((mx * 0.94 - my * 0.34 + filha * 2) * 0.21 + 3, (my * 0.94 + mx * 0.34 - filha * 2) * 0.21)) * 3.4
        const bisneta = 1 - Math.abs(ruido(vx * 0.52 + neta, vy * 0.52)) * 3
        // Os maciços: onde duas ondas largas se somam, a serra fica bem mais alta.
        const macico = 8 * suave(-0.1, 1.3, Math.sin(mx * 0.061 + 1) + Math.sin(my * 0.077 + 2) * 0.8)
        H[q] = (9 + macico) * beira + (mae * 13 + filha * 6.5 + neta * 2.6 + bisneta * 0.75) * (0.3 + 0.7 * beira)
        // De perto a pedra racha: lascas miúdas que de longe virariam chiado.
        if (deLascas > 0) H[q] += deLascas * (Math.abs(torto(vx + neta, vy, 1.3, 21)) * 0.65 + Math.abs(torto(vy, vx + bisneta * 0.4, 3.1, 37)) * 0.24)
      }
    }
  }

  function pintarSerra(c, k, x, y, passo) {
    const direita = P.nivel[k + 1] >= SERRA ? H[k + 1] : H[k]
    const embaixo = P.nivel[k + N] >= SERRA ? H[k + N] : H[k]
    const [nx, ny] = [(H[k] - direita) / passo, (H[k] - embaixo) / passo]
    const l = Math.sqrt(nx * nx + ny * ny + 1.1)
    const sol = -(nx * SX + ny * SY) / l
    const ingreme = 1 - 1.05 / l
    const L = 48 + sol * 36 + torto(x, y, 2.2, 14) * 9 + torto(y, x, 6.3, 5) * 8 * entre(1.3 - passo * 6, 0, 1) + entre(H[k], 0, 26) * 0.5
    tingirRocha(CINZA, L, x, y)
    for (let e = 0; e < 3; e += 1) cor[c + e] = tinta[e]
    const { neve } = cena.relevo
    if (neve <= 0) return
    const quanto = suave(-0.1, 0.14, neve * 1.1 - 0.4 + entre(H[k], 0, 28) * 0.03 - Math.max(0, ingreme - 0.3) * 1.35 - Math.max(0, -sol) * 0.16 + torto(x, y, 0.4, 12) * 0.4 + torto(y, x, 1.5, 5) * 0.16)
    for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], mistura(NEVE_NA_SOMBRA[e], NEVE_NA_LUZ[e], entre(0.62 + sol * 1.25, 0, 1)) * (1 + torto(x, y, 4.3, 60) * 0.05), quanto * 0.95)
  }

  // -------------------------------------------------------------- telhados e marcos

  /** O telhado íngreme: uma água na luz e a outra na sombra, e a neve que ficou. `f(q, a, x, y)` recebe cada pixel dele. */
  function vestirTelhado(T, t) {
    const [A, B, , D] = t.cantos
    const { atraves, aguas } = lerPintura(t.pintura)
    if (aguas === 0) return null
    const [mx, my] = [(B[0] + D[0]) / 2, (B[1] + D[1]) / 2]
    const [ux, uy] = atraves ? [B[0] - A[0], B[1] - A[1]] : [D[0] - A[0], D[1] - A[1]]
    const l = Math.sqrt(ux * ux + uy * uy) / 2
    const [nx, ny] = [ux / l / 2, uy / l / 2]
    const sol = -(nx * SX + ny * SY)
    const altura = lerAndar(campo, mx, my).nivel
    const { neve } = cena.relevo
    const casa = sorte(185, Math.round(mx * 4), Math.round(my * 4)) * 90
    const muita = neve > 0 ? neve * 1.05 + entre(campo.alturas[altura] / altoDaCidade, 0, 1) * neve * 0.5 - 0.5 + (sorte(184, Math.round(mx * 4), Math.round(my * 4)) - 0.5) * 0.3 : -9
    return (c, a, x, y) => {
      const v = (x - mx) * nx + (y - my) * ny
      const deLado = (y - my) * nx - (x - mx) * ny + casa
      const daAgua = v > 0 ? sol : -sol
      const luz = 1 + daAgua * 0.17 * suave(0, 0.2, Math.abs(v))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], cor[c + k] * luz, a)
      if (muita < -1) return
      // A neve fica mais do lado da sombra e some junto da cumeeira.
      const quanto = suave(-0.12, 0.16, muita + ruido(deLado * 0.8 + 20, v * 0.24) * 0.62 + ruido(deLado * 3, v * 0.9) * 0.2 - daAgua * 0.14 + (Math.abs(v) / l) * 0.34 - 0.2)
      if (quanto > 0) for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(cor[c + k], mistura(NEVE_NA_SOMBRA[k], NEVE_NA_LUZ[k], entre(0.5 + daAgua * 0.7 + (1 - quanto) * -0.4, 0, 1)), 0.86), quanto * a)
    }
  }

  /** O pinheiro com neve em cima, conforme o lugar e a quantidade. */
  function pecaVestida(e) {
    if (!e.peca.startsWith('pinheiro') || cena.relevo.neve <= 0) return e.peca
    return neveEm(e.x, e.y, campo.alturas[lerAndar(campo, e.x, e.y).nivel] + 3) > 0.55 ? `${e.peca}Nevado` : e.peca
  }

  function pintarMarco(T, m) {
    if (m.tipo === 'mina') pintarBocaDaMina(cor, T, m)
  }
}
