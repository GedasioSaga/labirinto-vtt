/**
 * O ALTO DA COLUNA DE DESCARGA (14/12/2026): o isolador de louça com as quatro saias, o colar de cobre e a esfera de vidro
 * liso por cima. Ativa, a esfera guarda um brilho frio por dentro, em volta da ponta do eletrodo; apagada, o vidro escurece
 * e está trincado a partir de uma pancada.
 */
import { hash, type Rgb } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, degrau, faixaClara, pintarTom, puxar } from '../doTubulao/chapa'
import { iluminar, LUZ_EM_PE, noOlhar, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, silhuetaDoCorpo } from '../doCorpoEmPe/corpo'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { escalado } from '../doTanqueDeVidro/obra'
import { COLAR, comoTanque, ESFERA, noLugar, perfilDoIsolador, type Coluna } from './obra'

const SUJEIRA: Rgb = [0x5c, 0x52, 0x58]
const QUEIMADO: Rgb = [0x3e, 0x36, 0x40]
/** Para onde está virada a pele que brilha no vidrado: o meio-caminho entre a luz e o olho, em cada vista. */
const BRILHO_DO_VIDRADO: readonly (readonly [number, number, number])[] = [
  [-0.45, -0.38, 0.81],
  [-0.43, 0.1, 0.9],
]

const VIDRO: MaterialDaPeca = { classe: 'liso', rgb: [0x3a, 0x40, 0x56] }
const VIDRO_FUNDO: Rgb = [0x2e, 0x32, 0x46]
const VIDRO_MEIO: Rgb = [0x4c, 0x54, 0x6e]
const REFLEXO: Rgb = [0x9c, 0xa6, 0xbc]
const CLARAO: Rgb = [0xe4, 0xe8, 0xee]
const BRILHO_FRIO: Rgb = [0xb9, 0xc9, 0xe6]
const CERNE: Rgb = [0xdc, 0xe4, 0xf0]
const ELETRODO: Rgb = [0x4a, 0x44, 0x4c]
const TRINCA: Rgb = [0x22, 0x24, 0x30]
const BEIRA_DA_TRINCA: Rgb = [0xa8, 0xb0, 0xc4]

/** As trincas do vidro, em coordenadas da esfera (raio 1): raios tortos saindo da pancada e dois arcos em volta dela. */
const TRINCAS: readonly (readonly [Ponto, Ponto])[] = (() => {
  const pancada: Ponto = [-0.2, -0.28]
  const trechos: [Ponto, Ponto][] = []
  const raios = 5
  for (let i = 0; i < raios; i += 1) {
    let a = (i / raios) * Math.PI * 2 + (hash(i, 1, 91) - 0.5) * 0.7
    let p = pancada
    for (let n = 0; n < 4; n += 1) {
      a += (hash(i, n, 92) - 0.5) * 0.7
      const passo = 0.13 + hash(i, n, 93) * 0.14
      const prox: Ponto = [p[0] + Math.cos(a) * passo, p[1] + Math.sin(a) * passo]
      if (Math.hypot(prox[0], prox[1]) > 0.97) break
      trechos.push([p, prox])
      p = prox
    }
  }
  for (const [raio, de, ate] of [[0.3, 2.4, 5.2]] as const) {
    for (let a = de; a < ate; a += 0.55) {
      const b = Math.min(ate, a + 0.55)
      const r0 = raio * (1 + (hash(Math.round(a * 10), 3, 94) - 0.5) * 0.3)
      const r1 = raio * (1 + (hash(Math.round(b * 10), 3, 94) - 0.5) * 0.3)
      trechos.push([
        [pancada[0] + Math.cos(a) * r0, pancada[1] + Math.sin(a) * r0],
        [pancada[0] + Math.cos(b) * r1, pancada[1] + Math.sin(b) * r1],
      ])
    }
  }
  return trechos
})()

function aoTrecho(x: number, y: number, a: Ponto, b: Ponto): number {
  const [vx, vy] = [b[0] - a[0], b[1] - a[1]]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy)))
  return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t)
}

/** O isolador de louça: vidrado liso, com o brilho estreito, a sujeira embaixo das saias e as marcas de descarga. */
export function isolador(q: Coluna, olhar: Olhar): PecaNaVista {
  const { k } = q
  const perfil = escalado(perfilDoIsolador(), k)
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(perfil, 0, 0, olhar, visto)
  const luz = novaLuzNoCorpo()
  const brilho = BRILHO_DO_VIDRADO[olhar]
  const suja = q.versao === 'apagada' ? 0.42 : 0.26
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matLouca,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 72000,
      projeta: { dist: 1.4 * k, forca: 0.32, suave: 1.2 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        olharAqui(X, Y)
        iluminar(visto, olhar, luz)
        pintarTom(q.louca, luz.direta, s)
        const longe = 1 - (visto.nr * (visto.ux * brilho[0] + visto.uy * brilho[1]) + visto.nz * brilho[2])
        puxar(s, q.louca.faixa, Math.min(0.8, faixaClara(Math.max(0, longe), 0.8) * 1.3))
        // A poeira assenta no telhadinho de cada saia; embaixo dela, o escuro que a luz não lava.
        const z = visto.z / k
        const mancha = degrau(0.05, 0.55, ruido(visto.ux * 2.6 + z * 0.07 + peca.su, visto.uy * 2.6 + peca.sv))
        puxar(s, SUJEIRA, suja * mancha * degrau(0.3, 0.8, visto.nz) + (visto.nz < -0.2 ? 0.3 : 0))
        // As marcas das descargas: riscos escuros que descem pelas saias, do lado em que os arcos passam.
        const risco = degrau(0.5, 0.75, ruido(visto.ux * 5.5 + peca.sv, visto.uy * 5.5 + z * 0.02))
        puxar(s, QUEIMADO, 0.5 * risco)
        assentar(s)
        s[3] = 0
      },
    },
  }
}

/** O colar de cobre em que a esfera assenta. */
export function colar(q: Coluna, olhar: Olhar): PecaNaVista {
  return torneado(comoTanque(q), olhar, 72010, { perfil: COLAR, ferro: true, ferrugem: q.versao === 'apagada' ? 0.8 : 0.35, projeta: 1 })
}

/** A esfera de vidro: o reflexo da janela, a borda que espelha, o brilho frio de dentro (acesa) e as trincas (na versão apagada). */
export function esfera(q: Coluna, olhar: Olhar): PecaNaVista {
  const { k } = q
  const [x0, y0] = noOlhar(noLugar(q, 0, 0, ESFERA.z), olhar)
  const R = ESFERA.raio * k
  const { acesa } = q
  const L = LUZ_EM_PE[olhar]
  return {
    forma: elipse(x0, y0, R, R),
    mat: VIDRO,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 72020,
      projeta: { dist: 1.6 * k, forca: 0.3, suave: 1.4 * k },
      textura: (_u, _v, X, Y, _p, s) => {
        const dx = (X - x0) / R
        const dy = (Y - y0) / R
        const p2 = Math.min(1, dx * dx + dy * dy)
        const nz = Math.sqrt(1 - p2)
        const [wx, wy, wz] = olhar === 0 ? [dx, dy, nz] : [dx, (dy + nz) * Math.SQRT1_2, (nz - dy) * Math.SQRT1_2]
        const direta = wx * L[0] + wy * L[1] + wz * L[2]
        for (let c = 0; c < 3; c += 1) s[c] = VIDRO_FUNDO[c] + (VIDRO_MEIO[c] - VIDRO_FUNDO[c]) * degrau(-0.2, 0.9, direta)
        // A borda espelha a sala; embaixo à direita, o reflexo fraco do chão.
        puxar(s, REFLEXO, 0.4 * (1 - nz) ** 2.2)
        puxar(s, REFLEXO, 0.22 * Math.exp(-((dx - 0.42) ** 2 + (dy - 0.5) ** 2) / 0.035))
        if (acesa) {
          // O brilho frio de dentro, em volta da ponta do eletrodo, e o eletrodo subindo do colar.
          const brilho = Math.exp(-(dx * dx + dy * dy) / 0.2)
          puxar(s, BRILHO_FRIO, 0.7 * brilho)
          s[4] = 0.6 * brilho
        } else {
          puxar(s, VIDRO_FUNDO, 0.35)
        }
        if (olhar === 1 && dy > 0 && Math.abs(dx) < 0.07) puxar(s, ELETRODO, acesa ? 0.55 : 0.75)
        if (acesa) {
          const cerne = Math.exp(-(dx * dx + dy * dy) / 0.012)
          puxar(s, CERNE, 0.85 * cerne)
          s[4] = Math.max(s[4], cerne)
        } else if (q.versao === 'apagada') {
          let d = 1e9
          for (const [a, b] of TRINCAS) d = Math.min(d, aoTrecho(dx, dy, a, b))
          const px = 1 / R
          puxar(s, BEIRA_DA_TRINCA, 0.26 * degrau(2.2 * px, 1 * px, d) * degrau(0.4 * px, 1 * px, d))
          puxar(s, TRINCA, 0.7 * degrau(0.8 * px, 0.15 * px, d))
        }
        // O clarão da janela, em cima à esquerda: pequeno e duro, como em vidro liso.
        puxar(s, CLARAO, 0.9 * Math.exp(-((dx + 0.36) ** 2 + (dy + 0.42) ** 2) / 0.016))
        s[3] = 0
      },
    },
  }
}
