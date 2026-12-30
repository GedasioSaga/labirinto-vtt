/**
 * A FOLHA DA LUZ de um azulejo da caverna: soma cada fonte no chão que ela alcança, sem atravessar a rocha. Tem o formato
 * da folha das cidades de hoje, e a tela a usa do mesmo jeito.
 */
import { entre, mistura, ruido } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { ROCHA, lerAndar, liquidoEm } from './andares.js'
import { BRASA } from './luzDaCaverna.js'

export const LADO_DA_LUZ = S / 2
const RAIOS = 28

const alcances = new WeakMap()
/** Até onde esta luz chega em cada rumo, antes de bater na rocha. */
function alcanceDe(luz, campo) {
  let feito = alcances.get(luz)
  if (feito && feito.campo === campo) return feito.lista
  const lista = new Float32Array(RAIOS + 1)
  // Ao ar livre não há rocha que segure a luz.
  if (!campo) {
    alcances.set(luz, { campo, lista: lista.fill(luz.r + 1.2) })
    return lista
  }
  for (let k = 0; k < RAIOS; k += 1) {
    const [co, si] = [Math.cos((k / RAIOS) * Math.PI * 2), Math.sin((k / RAIOS) * Math.PI * 2)]
    let t = 0.6
    // Quem nasce na parede (a fachada, o cristal encostado) sai dela primeiro.
    let saiu = false
    for (; t < luz.r; t += 0.45) {
      const naRocha = lerAndar(campo, luz.x + co * t, luz.y + si * t).nivel === ROCHA
      if (naRocha && (saiu || t > 1.4)) break
      if (!naRocha) saiu = true
    }
    lista[k] = t + 1.2
  }
  lista[RAIOS] = lista[0]
  feito = { campo, lista }
  alcances.set(luz, feito)
  return lista
}

const cai = new Float32Array(LADO_DA_LUZ * LADO_DA_LUZ * 3)
const solta = new Float32Array(LADO_DA_LUZ * LADO_DA_LUZ * 3)

/** A folha da luz deste azulejo, no mesmo formato da das cidades de hoje: metade do lado, para somar por cima do escuro. */
export function acenderFolha(T, { cor, campo, luzes, lava }) {
  cai.fill(0)
  solta.fill(0)
  const p = T.passo * 2
  const M = LADO_DA_LUZ
  for (const l of luzes.perto(T.caixa)) {
    const alcance = alcanceDe(l, campo)
    const [i0, i1] = [Math.max(0, Math.floor((l.x - l.r - T.x0) / p)), Math.min(M - 1, Math.ceil((l.x + l.r - T.x0) / p))]
    const j1 = Math.min(M - 1, Math.ceil((l.y + l.r - T.y0) / p))
    const brilho = l.tipo === 'dia' ? 0 : l.tipo === 'fornalha' ? 0.7 : 0.42
    for (let j = Math.max(0, Math.floor((l.y - l.r - T.y0) / p)); j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const [dx, dy] = [T.x0 + (i + 0.5) * p - l.x, T.y0 + (j + 0.5) * p - l.y]
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d >= l.r) continue
        const a = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * RAIOS
        const k = Math.floor(a)
        const ate = mistura(alcance[k], alcance[k + 1], a - k)
        const passa = entre((ate - d) / 1.1, 0, 1)
        if (passa <= 0) continue
        const t = d / l.r
        const f = (1 - t * t) ** 2 * l.forca * passa
        const o = (j * M + i) * 3
        const halo = brilho * Math.max(0, 1 - d / 0.8) ** 2
        for (let e = 0; e < 3; e += 1) {
          cai[o + e] += l.cor[e] * f
          solta[o + e] += l.cor[e] * halo
        }
      }
    }
  }
  if (lava && campo.liquido) somarLava(T, campo, p)
  const luz = new Uint8ClampedArray(M * M * 4)
  for (let j = 0, o = 0; j < M; j += 1) {
    for (let i = 0; i < M; i += 1, o += 3) {
      const q = (j * 2 * S + i * 2) * 3
      const n = (o / 3) * 4
      for (let e = 0; e < 3; e += 1) {
        const media = (cor[q + e] + cor[q + 3 + e] + cor[q + S * 3 + e] + cor[q + S * 3 + 3 + e]) / 4
        // A luz satura devagar: três lampiões juntos não estouram a rua.
        const v = cai[o + e]
        luz[n + e] = (media / 255) * (v / (1 + v / 420)) * 1.05 + solta[o + e]
      }
      luz[n + 3] = 255
    }
  }
  return luz
}

/** A lava acende o que está em volta dela e a si mesma. */
function somarLava(T, campo, p) {
  const M = LADO_DA_LUZ
  for (let j = 0, o = 0; j < M; j += 1) {
    const y = T.y0 + (j + 0.5) * p
    for (let i = 0; i < M; i += 1, o += 3) {
      const x = T.x0 + (i + 0.5) * p
      const d = liquidoEm(campo, x, y)
      if (d < -18) continue
      const naRocha = lerAndar(campo, x, y).nivel === ROCHA ? 0.35 : 1
      const f = (d > 0 ? 1.25 : Math.exp(d / 6) * 1.15) * naRocha * (1 + ruido(x * 0.3, y * 0.3) * 0.3)
      for (let e = 0; e < 3; e += 1) cai[o + e] += BRASA[e] * f
    }
  }
}
