/**
 * As VERSÕES do GURUPÉS (22/12/2026, item 16 do goal): com a vela de proa enrolada em cima dele, quebrado na ponta e
 * velho, com limo num dos lados. A de partida é o `montarGurupes` de `../gurupes.ts`.
 *
 * O quebrado acaba antes do fim da pegada: o vão é o que falta dele. A ponta parte de viés, em bisel comprido, com a
 * madeira clara de dentro à mostra e a corda que segurava o resto caída.
 */
import { misturar } from '../../../ruido'
import type { MontarMovel } from '../contexto'
import { curvaPor, dentro, FERRUGEM, levarPonto, LIMO, pontaPor, porCorda, porLasca } from '../apoioDoBarcoENavio'
import { materiaisDoMastro, porTiraDeCorda } from '../mastroDeCima'
import { porRoloDePano } from '../apoioDoNavioDeCima'
import { NO_TERCO_DO_MEIO, novaVara, porLimo, porMeiaVolta, porVara, sombraNaAgua } from '../gurupes'
import type { VersoesDesenhadas } from '.'

// ---------- com a vela de proa enrolada ----------

/** De onde até onde a vela vai na vara, da base (0) à ponta (1), e o passo das tiras que a prendem (px). */
const VELA = { de: 0.3, ate: 0.945, passo: 34 } as const
/** O começo da vela, do lado da base, acaba redondo. */
const PONTA_DO_ROLO = 0.18

const montarVela: MontarMovel = (c, cena) => {
  const v = novaVara(c, { ate: 1, lavada: 0.1, tom: 3.15 })
  const { k } = v
  porVara(c, cena, v, { ponta: true, voltas: [] })
  const a = (v.xEm(VELA.ate) - v.xEm(VELA.de)) / 2
  const quantas = Math.max(2, Math.round((2 * a) / (VELA.passo * k)))
  const tiras = Array.from({ length: quantas }, (_, i) => -a + ((i + 0.55) * 2 * a) / quantas)
  // Mais gorda perto da base, onde o pano dela é mais largo.
  const larga = (t: number): number => {
    const daPonta = Math.min(1, (t + 1) / PONTA_DO_ROLO)
    return ((5.4 - 4.2 * t) * (0.7 + 0.3 * Math.sqrt(Math.max(0, 1 - (1 - daPonta) ** 2))) + 1.4) * k
  }
  const l = dentro(v, (v.xEm(VELA.ate) + v.xEm(VELA.de)) / 2, -0.6 * k)
  const rolo = porRoloDePano(c, cena, materiaisDoMastro(c).pano, { ...l, a, larga, tiras, sem: 61, projeta: { dist: 3.4 * k, forca: 0.42, suave: 1.4 } })
  tiras.forEach((x, i) => {
    const r = v.raioEm(VELA.de + ((VELA.ate - VELA.de) * (x + a)) / (2 * a))
    porTiraDeCorda(c, cena, l, k * 0.86, x, [-r + 0.2, r + 0.9], i % 3 === 1 ? 7 * k : 0, 71 + i * 5)
  })
  // O cabo que iça a vela volta para o navio e dá duas voltas na vara antes das cintas.
  const cabo = [levarPonto(v, v.xEm(VELA.de) + 5 * k, -2 * k), levarPonto(v, v.xEm(0.27), -4 * k), levarPonto(v, v.xEm(0.235), -v.raioEm(0.235) * 0.62)]
  porCorda(c, cena, curvaPor(cabo, 5), 1.3 * k, { sem: 91, projeta: { dist: 1.6, forca: 0.36, suave: 0.8 } })
  for (const q of [0.232, 0.246]) porMeiaVolta(c, cena, v, q, 5 * k, 1.6 * k, 93)
  sombraNaAgua(cena, [rolo])
}

// ---------- quebrado ----------

/** Quanto sobrou dele, até o bico mais comprido da quebra. */
const SOBROU = 0.72

const montarQuebrado: MontarMovel = (c, cena) => {
  // O viés corre de uma beira à outra, com três lascas presas nele.
  const ponta = pontaPor([[-1, 1], [-0.66, 0.9], [-0.52, 0.7], [-0.24, 0.66], [-0.1, 0.42], [0.2, 0.4], [0.34, 0.14], [0.62, 0], [1, 0.16]])
  const v = novaVara(c, { ate: SOBROU, lavada: 0.1, tom: 3.1, partida: { ponta, fundo: 62, cara: 40, rachas: [[-0.36, 70], [0.12, 96], [0.5, 74]] } })
  const { k } = v
  porVara(c, cena, v, { ponta: false, voltas: [0.33] })
  // Uma lasca ainda presa por um fio, virada para fora.
  porLasca(c, cena, v.madeira, dentro(v, v.xEm(SOBROU - 0.115), -4.5 * k, -0.2), 40 * k, 4 * k, 407)
  // A corda que segurava o resto: a volta frouxa e a ponta caída por cima da beira.
  const x = v.xEm(0.43)
  const r = v.raioEm(0.43)
  porMeiaVolta(c, cena, v, 0.43, 9 * k, 1.75 * k, 95)
  const solta = [levarPonto(v, x - 4 * k, -r), levarPonto(v, x + 8 * k, -r * 0.2), levarPonto(v, x + 11 * k, r * 0.7), levarPonto(v, x + 20 * k, r * 1.2), levarPonto(v, x + 32 * k, r * 1.12), levarPonto(v, x + 41 * k, r * 1.45)]
  porCorda(c, cena, curvaPor(solta, 5), 1.6 * k, { sem: 97, projeta: { dist: 2.4, forca: 0.36, suave: 1 } })
}

// ---------- velho ----------

const montarVelho: MontarMovel = (c, cena) => {
  const v = novaVara(c, { ate: 1, lavada: 0.62, tom: 3.2 })
  const ferro = { ...v.ferro, rgb: misturar(v.ferro.rgb, FERRUGEM, 0.72) }
  // Uma das três voltas de corda já caiu.
  porVara(c, cena, v, { ferro, ponta: true, voltas: NO_TERCO_DO_MEIO.slice(0, 2) })
  // O limo puxa para a cor da madeira velha: verde puro, ele lia como capim nascendo no pau.
  porLimo(c, cena, v, misturar(LIMO, v.madeira.escada[3], 0.3), 1)
}

export const versoesDoGurupes: VersoesDesenhadas = { vela: montarVela, quebrado: montarQuebrado, velho: montarVelho }
