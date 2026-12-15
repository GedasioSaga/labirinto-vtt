/**
 * A BOBINA DA COLUNA DE DESCARGA (14/12/2026): o fio de cobre em nove voltas, numa espiral apertada em cone que sobe do
 * chão até o pé do isolador; os seis pezinhos de louça em que ela se apoia; o fio que desce da volta de fora até o anel de
 * aterramento; e o anel, com os oito parafusos no chão.
 *
 * A espiral é contada direto, sem um traço por volta: de cima, o raio e o ângulo do ponto dizem qual volta passa ali; na
 * 3/4, o raio do olhar encontra o cone numa equação do segundo grau, e vale o encontro mais perto de quem olha.
 */
import type { Rgb } from '../../../ruido'
import { anel, type Forma } from '../formas'
import { ruido } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, pintarTom, puxar } from '../doTubulao/chapa'
import { discosLigados, LUZ_EM_PE } from '../doCorpoEmPe/corpo'
import { barraNoAr } from '../doCorpoEmPe/barras'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { ALTO_DO_ANEL, ANEL, BOBINA, BOCA_DO_ANEL, comoTanque, noLugar, noObjeto, PES, type Coluna } from './obra'

/** O azinhavre do cobre que ficou parado na umidade, e o escuro entre as voltas. */
const AZINHAVRE: Rgb = [0x5e, 0x78, 0x6c]
const AZINHAVRE_CLARO: Rgb = [0x84, 0x9a, 0x8c]
const VAO: Rgb = [0x2e, 0x28, 0x30]
const DENTRO_DO_CONE: Rgb = [0x34, 0x2c, 0x34]

const PASSO = (BOBINA.fora - BOBINA.dentro) / BOBINA.voltas
/** Quanto o cone sobe por px que anda para dentro. */
const SUBIDA = (BOBINA.alto - BOBINA.pe) / (BOBINA.fora - BOBINA.dentro)
/** A normal do cone e o rumo da encosta para fora (no plano do raio e da altura). */
const NORMAL_DO_CONE = [SUBIDA / Math.hypot(1, SUBIDA), 1 / Math.hypot(1, SUBIDA)] as const
const ENCOSTA = [NORMAL_DO_CONE[1], -NORMAL_DO_CONE[0]] as const

/** A pele do fio num ponto do cone: `rho` do eixo, `ux, uy` o rumo na planta da tela, `ang` o ângulo no objeto. */
function pintarFio(s: Float32Array, q: Coluna, olhar: Olhar, rho: number, ux: number, uy: number, ang: number, ox: number, oy: number): void {
  // Qual volta passa aqui: a espiral anda PASSO para dentro a cada volta, a partir da ponta de fora (ângulo 0).
  const a = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const corrida = ((BOBINA.fora - rho) / PASSO) * Math.PI * 2
  const volta = Math.max(0, Math.min(BOBINA.voltas - 1, Math.round((corrida - a) / (Math.PI * 2))))
  const meio = BOBINA.fora - (PASSO * (a + volta * Math.PI * 2)) / (Math.PI * 2)
  const t = (rho - meio) / BOBINA.fio
  if (Math.abs(t) >= 1) {
    for (let c = 0; c < 3; c += 1) s[c] = VAO[c]
    return
  }
  // O fio é redondo: a normal gira da encosta (para fora e para baixo) à normal do cone.
  const alto = Math.sqrt(1 - t * t)
  const nr = t * ENCOSTA[0] + alto * NORMAL_DO_CONE[0]
  const nz = t * ENCOSTA[1] + alto * NORMAL_DO_CONE[1]
  const L = LUZ_EM_PE[olhar]
  const direta = nr * (ux * L[0] + uy * L[1]) + nz * L[2]
  pintarTom(q.cobre, direta, s)
  puxar(s, q.cobre.faixa, 0.42 * Math.exp(-((t + 0.42) ** 2) / 0.05) * degrau(0.1, 0.6, direta))
  // As voltas de baixo ficam na sombra das de cima e do chão.
  clarear(s, (0.84 + 0.16 * degrau(BOBINA.fora, BOBINA.dentro + 6, rho)) * (1 - 0.3 * (1 - alto) * (1 - alto)))
  const mancha = ruido(ox * 0.09 + 3, oy * 0.09)
  if (q.versao === 'apagada') {
    // O azinhavre come o cobre em manchas e se junta entre as voltas.
    const verde = Math.max(degrau(-0.25, 0.45, mancha) * 0.75, 0.55 * degrau(0.55, 0.95, Math.abs(t)))
    puxar(s, AZINHAVRE, verde)
    puxar(s, AZINHAVRE_CLARO, 0.35 * verde * degrau(0.2, 0.7, direta))
  } else {
    clarear(s, 1 + 0.1 * mancha)
  }
  assentar(s)
}

/** A espiral de cobre: de cima um anel; na 3/4 o cone inteiro, com o escuro de dentro visto pela boca de cima. */
export function bobina(q: Coluna, olhar: Olhar): PecaNaVista {
  const { k } = q
  const fora = BOBINA.fora + BOBINA.fio
  const dentro = BOBINA.dentro - BOBINA.fio
  const forma: Forma = olhar === 0 ? anel(0, 0, fora * k, fora * k, dentro * k, dentro * k) : discosLigados(0, -BOBINA.pe * k, fora * k, 0, -BOBINA.alto * k, dentro * k)
  // O giro só muda de onde a espiral começa: a ponta de fora gira com o objeto.
  const giro = (q.quartos * Math.PI) / 2
  const A0 = BOBINA.pe + SUBIDA * BOBINA.fora
  const den = SUBIDA * SUBIDA - 1
  return {
    forma,
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 71000,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = X / k
        let y = Y / k
        let rho: number
        if (olhar === 0) {
          rho = Math.hypot(x, y)
        } else {
          // O raio do olhar passa por (x, y + z, z); no cone, z = pe + SUBIDA (fora - rho).
          const A = y + A0
          const disc = A * A - den * x * x
          if (disc < 0) {
            for (let c = 0; c < 3; c += 1) s[c] = VAO[c]
            assentar(s)
            return
          }
          const raiz = Math.sqrt(disc)
          const r1 = (A * SUBIDA - raiz) / den
          const r2 = (A * SUBIDA + raiz) / den
          // Vale o encontro mais perto de quem olha, que é o de raio menor (dentro da bobina).
          rho = r1 >= dentro - 0.5 ? r1 : r2
          y = A - SUBIDA * rho
          // De costas para quem olha: é o lado de dentro do cone, visto pela boca de cima.
          if (NORMAL_DO_CONE[0] * (y / Math.max(1e-3, rho)) + NORMAL_DO_CONE[1] < 0) {
            for (let c = 0; c < 3; c += 1) s[c] = DENTRO_DO_CONE[c]
            assentar(s)
            return
          }
        }
        const l = Math.max(1e-3, Math.hypot(x, y))
        const [ox, oy] = noObjeto(q, x, y)
        pintarFio(s, q, olhar, rho, x / l, y / l, Math.atan2(y, x) - giro, ox, oy)
      },
    },
  }
}

/** Os seis pezinhos de louça embaixo da volta de fora. */
export function pesDaBobina(q: Coluna, olhar: Olhar): PecaNaVista[] {
  return Array.from({ length: PES.quantos }, (_, i) => {
    const a = ((i + 0.5) / PES.quantos) * Math.PI * 2
    const [x, y] = [Math.cos(a) * PES.r, Math.sin(a) * PES.r]
    return barraNoAr(noLugar(q, x, y, 0), noLugar(q, x, y, PES.alto), PES.raio * q.k, olhar, q.louca, q.matLouca, { semente: 71010 + i, claro: 0.6, ferrugem: 0 })
  })
}

/** O fio que desce da ponta de fora da espiral até o anel de aterramento. */
export function fioDoAnel(q: Coluna, olhar: Olhar): PecaNaVista {
  return barraNoAr(noLugar(q, BOBINA.fora, 0, BOBINA.pe), noLugar(q, 50.4, 0, ALTO_DO_ANEL + 0.6), 1.15 * q.k, olhar, q.cobre, q.matCobre, { semente: 71020, claro: 0.7, ferrugem: 0.2 })
}

/** O anel de aterramento no chão, de cobre, com os oito parafusos. */
export function anelDoChao(q: Coluna, olhar: Olhar): PecaNaVista {
  return torneado(comoTanque(q), olhar, 71030, {
    perfil: ANEL,
    ferro: true,
    ferrugem: q.versao === 'apagada' ? 0.9 : 0.5,
    porcas: { r: 50.6, quantas: 8, raio: 1.25 },
    furo: { r: BOCA_DO_ANEL, de: 0, ate: ALTO_DO_ANEL },
  })
}
