/**
 * O NÍVEL DA ÁGUA: de seca (o leito à mostra) a inundada (só telhados e morros de fora). Uma régua só, de -1 a 1; zero é a
 * água de sempre, e não fica guardada. A costa não muda: o campo da água continua o mesmo, e daqui sai quanto ele encolhe
 * em cada ponto e quanta água há por cima do chão. A barragem usa a mesma conta para o rio baixo na frente dela.
 */
import { Blocos, entre, ruido, sorte } from '../contas.js'
import { aguaEm } from '../agua.js'
import { suave } from '../pincel.js'

/** O mar recua até aqui na seca: mais que isto seria o fundo do mundo. O rio, mais estreito, seca inteiro. */
const RECUO_DO_MAR = 16
/** Quanto o rio baixo da barragem alcança em volta da linha dele. */
const EM_VOLTA_DO_RIO = 26
const ATRAS_DO_MURO = 90
export const FEITIOS_DO_NIVEL = [[-1, 'Seca'], [0, 'Normal'], [0.45, 'Cheia'], [1, 'Inundada']]
export const nomeDoNivel = (n) => (n <= -0.66 ? 'Seca' : n < -0.05 ? 'Baixa' : n <= 0.05 ? 'Normal' : n < 0.66 ? 'Cheia' : 'Inundada')

/**
 * As contas do nível para uma cena (ou estado): `recuo(x, y)` é quanto a margem anda para dentro da água, em quadrados;
 * `fundura(x, y, d)` é a água por cima do chão, de 0 (na beira) a perto de 1, negativa no seco. `d` é o do campo.
 */
export function contasDoNivel({ n = 0, semente, baixos: doRioBaixo = [], muro = null, morros = [] }, temCampo) {
  // Na cheia não há rio baixo: a água de cima já cobriu tudo.
  const baixos = n > 0 ? [] : doRioBaixo
  const [sx, sy] = [sorte(semente, 811) * 200, sorte(semente, 812) * 200]
  const geral = n < 0 ? -n * RECUO_DO_MAR : 0
  const doRio = baixos.length ? new Blocos(16) : null
  for (const b of baixos) doRio.por([b[0] - EM_VOLTA_DO_RIO, b[1] - EM_VOLTA_DO_RIO, b[0] + EM_VOLTA_DO_RIO, b[1] + EM_VOLTA_DO_RIO], b)
  const nivel = entre(n, 0, 1) ** 0.8 * 0.92
  // Na cheia só se molha quem mora perto da água; a inundação vai até o fim do mapa.
  const ladeira = 0.55 * (1 - entre(n, 0, 1))
  return { n, recuo, fundura, seca: geral > 0 || baixos.length > 0, cheia: n > 0 }

  function recuo(x, y) {
    // Atrás do muro da barragem o lago está sempre cheio.
    if (!doRio || (muro && (x - muro[0]) * muro[2] + (y - muro[1]) * muro[3] < 0 && Math.hypot(x - muro[0], y - muro[1]) < ATRAS_DO_MURO)) return geral
    let [perto, r] = [EM_VOLTA_DO_RIO * EM_VOLTA_DO_RIO, 0]
    for (const [bx, by, br] of doRio.perto([x, y, x, y])) {
      const d = (bx - x) * (bx - x) + (by - y) * (by - y)
      if (d < perto) [perto, r] = [d, br]
    }
    return Math.max(geral, r)
  }

  /** O chão sobe para longe do rio e tem morros; o castelo e a cidadela ficam sempre num alto. */
  function fundura(px, py, d) {
    if (n <= 0) return -1
    const longe = temCampo ? entre(-d / 80, 0, 1) : 0.45
    // Torcido antes da conta: sem isto a beira da água sairia reta onde a malha do sorteio é reta.
    const [x, y] = [px * 0.8 + py * 0.6 + ruido(px / 27 + sx, py / 27) * 13, py * 0.8 - px * 0.6 + ruido(px / 27, py / 27 + sy) * 13]
    const morro = suave(0.2, 0.4, ruido(x / 44 + sx, y / 44 + sy))
    let alto = 0.05 + longe * (0.3 + ladeira) + ruido(x / 66 + sy, y / 66 + sx) * 0.5 + ruido(x / 19, y / 19 + sx) * 0.12 + ruido(x / 5, y / 5) * 0.02 + morro * 0.8
    // O morro do campo tem a beira torta; o do castelo é redondo, para a água não entrar no pátio.
    for (const [mx, my, r, torto] of morros) alto = Math.max(alto, 1.3 * (1 - suave(r * 0.8, r * 1.5, Math.hypot(px - mx, py - my) * (torto ? 1 + ruido(px / 13, py / 13) * 0.9 + ruido(px / 5, py / 5) * 0.25 : 1))))
    // O leito é fundo, e a margem desce para ele.
    if (d > -4) alto = d > 0 ? -entre(d / 9, 0.05, 0.6) : alto * entre(-d / 4, 0, 1)
    return nivel - alto
  }
}

/** O campo que o véu da água usa quando o nível mudou: a mesma malha, com a água de hoje. */
export function campoDoNivel(campo, nivel) {
  const contas = contasDoNivel(nivel, true)
  const { L, A, passo } = campo
  const d = new Float32Array(L * A)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) {
    const [x, y] = [(i + 0.5) * passo, (j + 0.5) * passo]
    const dentro = campo.d[q] / 256
    const v = contas.cheia ? Math.max(dentro, contas.fundura(x, y, dentro) * 14) : dentro - (dentro > 0 ? contas.recuo(x, y) : 0)
    d[q] = v
  }
  return { ...campo, d: Int16Array.from(contas.cheia ? ateAMargem(d, L, A, passo) : d, (v) => Math.round(entre(v, -120, 120) * 256)) }
}
/**
 * Quantos quadrados até a margem, com o sinal de `d`. O véu põe as ondas pela distância: num chão quase plano a água é rasa
 * até longe, e pela fundura a espuma tomaria o lugar inteiro.
 */
function ateAMargem(d, L, A, passo) {
  const longe = new Float32Array(L * A).fill(1e3)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) {
    for (const v of [i < L - 1 ? q + 1 : q, j < A - 1 ? q + L : q]) {
      if (d[q] > 0 === d[v] > 0) continue
      const parte = Math.abs(d[q]) / (Math.abs(d[q]) + Math.abs(d[v]))
      longe[q] = Math.min(longe[q], parte * passo)
      longe[v] = Math.min(longe[v], (1 - parte) * passo)
    }
  }
  const [reto, torto] = [passo, passo * Math.SQRT2]
  const olhar = (q, i, j, para) => {
    const [cima, lado] = [j + para >= 0 && j + para < A, i + para >= 0 && i + para < L]
    let m = longe[q]
    if (lado) m = Math.min(m, longe[q + para] + reto)
    if (cima) {
      m = Math.min(m, longe[q + para * L] + reto)
      if (i > 0) m = Math.min(m, longe[q + para * L - 1] + torto)
      if (i < L - 1) m = Math.min(m, longe[q + para * L + 1] + torto)
    }
    longe[q] = m
  }
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) olhar(q, i, j, -1)
  for (let j = A - 1, q = L * A - 1; j >= 0; j -= 1) for (let i = L - 1; i >= 0; i -= 1, q -= 1) olhar(q, i, j, 1)
  return longe.map((v, q) => (d[q] > 0 ? v : -v))
}

/** Lado de cada casa do mapa da onda, em quadrados. */
const LADO = 4
/**
 * A hora em que a onda da barragem rompida chega a cada lugar, de 0 a 1: corre pelo rio, espalha pelo baixo e sobe por
 * último os morros. `de`: por onde ela sai.
 */
export function chegadaDaOnda(estado, nivel, campo, de) {
  const [L, A] = [Math.ceil(estado.largura / LADO), Math.ceil(estado.altura / LADO)]
  const contas = contasDoNivel(nivel, Boolean(campo))
  const custo = new Float32Array(L * A)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) {
    const [x, y] = [(i + 0.5) * LADO, (j + 0.5) * LADO]
    const d = campo ? aguaEm(campo, x, y) : -20
    custo[q] = d > 0 ? 0.4 : 1 / (0.55 + entre(contas.fundura(x, y, d), -0.4, 1))
  }
  const hora = new Float32Array(L * A).fill(Infinity)
  const inicio = entre(Math.floor(de[1] / LADO), 0, A - 1) * L + entre(Math.floor(de[0] / LADO), 0, L - 1)
  hora[inicio] = 0
  // Poucas milhares de casas: relaxar em fila até ninguém melhorar custa menos que manter uma pilha ordenada.
  let fila = [inicio]
  while (fila.length) {
    const proxima = new Set()
    for (const q of fila) {
      const i = q % L
      for (const [v, passo] of [[i ? q - 1 : -1, 1], [i < L - 1 ? q + 1 : -1, 1], [q - L, 1], [q + L, 1], [i ? q - L - 1 : -1, 1.41], [i < L - 1 ? q + L + 1 : -1, 1.41]]) {
        if (v < 0 || v >= hora.length || hora[q] + custo[v] * passo >= hora[v]) continue
        hora[v] = hora[q] + custo[v] * passo
        proxima.add(v)
      }
    }
    fila = [...proxima]
  }
  let maior = 1
  for (const h of hora) if (h > maior) maior = h
  return { L, A, lado: LADO, horas: Uint8Array.from(hora, (h) => Math.round((h / maior) * 250)) }
}
