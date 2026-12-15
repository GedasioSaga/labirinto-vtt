/**
 * As VERSÕES do PARAPEITO COM AMEIAS (14/12/2026): o CANTO em L e o QUEBRADO. A versão de partida (o trecho reto) é o
 * `montarParapeitoComAmeias` de `../parapeitoComAmeias.ts`, e as duas daqui levantam a mesma muralha com outra planta.
 *
 * - CANTO: a quina de fora fica embaixo à esquerda (no giro 0), com uma ameia quadrada em cima dela; um braço corre
 *   para a direita e o outro para cima, com a mesma travessa do trecho reto e meio vão em cada ponta, para o reto
 *   encostar dos dois lados. Só a face de fora de baixo tem talude; a da esquerda sobe a prumo, porque a muralha só mostra
 *   a face de frente. A travessa é a metade do lado menor da pegada.
 * - QUEBRADO: duas ameias vizinhas do meio foram arrancadas (sobrou um toco baixo de cada, quebrado em diagonal), a
 *   beira da fiada de cima desmoronou junto, e os blocos ficaram tombados no vão, com o cascalho no pé. De longe, uma
 *   FALHA no muro: nada dentro dela chega perto da altura das ameias inteiras, e a pedra partida já escureceu. Clara,
 *   só a quina de cima da quebra.
 */
import { hash } from '../../../ruido'
import type { Caixa, Ponto } from '../formas'
import { ruido } from '../motor'
import type { MontarMovel } from '../contexto'
import { lascar, retanguloGirado } from '../muroEmRuina'
import { ALTO_DO_MURO, COSTAS, FRENTE, levantarMuralha, pedraSolta, plantaReta, TALUDE, TETO_DA_QUEBRA, type Corpo, type PlantaDaMuralha } from '../parapeitoComAmeias'
import { limitar, quebraEmPlanos, suave } from '../pedraDeMuralha'
import { quartosDoGiro } from '../pipaDeitada'
import type { VersoesDesenhadas } from '.'

// ---------- o canto ----------

const LONGE = 4096
const FOLGA_NA_EMENDA = 1.5
/** A margem entre o pé do talude e a beira da pegada: a mesma do trecho reto (meia travessa menos a frente e o talude). */
const MARGEM = 0.5 - FRENTE - TALUDE
/** A grossura do alto do muro. */
const GROSSURA = FRENTE - COSTAS
/** Quanto do passo de cada braço é vão antes da ameia, e o meio vão que sobra na ponta. */
const VAO = 0.4
const MEIO_VAO = 0.2
const RECUO_DO_PEITORIL = 0.03

/** As ameias de um braço de `comprimento` px (da quina até a ponta): [onde começa, onde acaba], a contar da quina. */
function ameiasDoBraco(comprimento: number, k: number): (readonly [number, number])[] {
  const util = comprimento - MEIO_VAO * k
  const n = Math.max(1, Math.round(util / k))
  const passo = util / n
  return Array.from({ length: n }, (_, i) => [(i + VAO) * passo, (i + 1) * passo] as const)
}

/** A planta do canto: a quina de fora embaixo à esquerda da pegada. */
function plantaDoCanto(w: number, h: number): PlantaDaMuralha {
  const k = Math.min(w, h) / 2
  const [hw, hh] = [w / 2, h / 2]
  const talude = TALUDE * k
  const grosso = GROSSURA * k
  const recuo = RECUO_DO_PEITORIL * k
  // A quina de fora no alto do muro; o pé sai dela para a esquerda e para baixo.
  const qx = -hw + MARGEM * k + talude
  const qy = hh - MARGEM * k - talude
  // A face de fora da esquerda sobe a prumo (sem talude): com ele a 3/4 mostrava, na beira esquerda do braço em pé,
  // uma tira de face de lado com juntas, e o resto da muralha só mostra a face de frente. A frente do braço em pé é a
  // quina, que já é a face do braço deitado.
  const deitado: Corpo = { x0: qx, x1: hw, y0: qy - grosso + recuo, y1: qy, taludeX: 0, taludeY: talude, sal: 200 }
  const dePe: Corpo = { x0: qx, x1: qx + grosso - recuo, y0: -hh, y1: qy, taludeX: 0, taludeY: talude, sal: 201 }
  const ameias: Corpo[] = [{ x0: qx, x1: qx + grosso, y0: qy - grosso, y1: qy, taludeX: 0, taludeY: talude, sal: 436 }]
  ameiasDoBraco(hw - qx - grosso, k).forEach(([de, ate], i) => {
    ameias.push({ x0: qx + grosso + de, x1: qx + grosso + ate, y0: qy - grosso, y1: qy, taludeX: 0, taludeY: talude, sal: 440 + i * 7 })
  })
  ameiasDoBraco(qy - grosso + hh, k).forEach(([de, ate], i) => {
    ameias.push({ x0: qx, x1: qx + grosso, y0: qy - grosso - ate, y1: qy - grosso - de, taludeX: 0, taludeY: 0, sal: 480 + i * 7 })
  })
  const ate = (a: Corpo, x: number, y: number): number => {
    const dx = Math.max(a.x0 - a.taludeX - x, x - a.x1, 0)
    const dy = Math.max(a.y0 - y, y - a.y1 - a.taludeY, 0)
    return dx * dx + dy * dy
  }
  return {
    k,
    muro: [deitado, dePe],
    ameias,
    qualAmeia(x, y) {
      let perto = ameias[0]
      let menor = ate(perto, x, y)
      for (let i = 1; i < ameias.length && menor > 0; i += 1) {
        const d = ate(ameias[i], x, y)
        if (d < menor) {
          menor = d
          perto = ameias[i]
        }
      }
      return perto
    },
    // De frente aparece o braço deitado; de lado e de costas, o que estiver mais para baixo na tela naquele ponto.
    qualMuro(x, y, q) {
      if (q === 0) return y < qy - grosso ? dePe : deitado
      if (q === 1) return y < deitado.y0 ? dePe : deitado
      if (q === 2) return x < dePe.x1 ? dePe : deitado
      return dePe
    },
    ateAEmenda: (x, y) => Math.min(hw - x, y + hh),
    corteDaSombra: [-LONGE, -hh - FOLGA_NA_EMENDA, hw + FOLGA_NA_EMENDA, LONGE],
    dePe: (_x, y) => y < qy - grosso,
    pontas: [qx - talude, hw],
  }
}

const montarCanto: MontarMovel = (c, cena) => {
  levantarMuralha(c, cena, plantaDoCanto(c.w, c.h))
}

// ---------- o quebrado ----------

/**
 * O que sobrou de cada ameia: um toco que desce em diagonal, do lado de fora da falha para o de dentro. A altura dele
 * acima do peitoril no lado alto (travessas; a ameia inteira tem 0,4, e o toco nunca passa de um terço dela) e onde ele
 * acaba (fração da meia largura, a contar do meio da ameia para dentro da falha).
 */
const TOCOS: readonly { readonly alto: number; readonly acaba: number }[] = [
  { alto: 0.105, acaba: 0.35 },
  { alto: 0.08, acaba: -0.05 },
]
/** Quanto a frente do toco é mais baixa que as costas, e abaixo de que altura não sobrou pedra (travessas). */
const FRENTE_MAIS_BAIXA = 0.4
const SEM_PEDRA = 0.016
/** A beira da fiada de cima que desmoronou: de onde até onde a contar do meio da falha, até que fundo na travessa e a altura que sobrou (travessas). */
const CAIRAM: readonly { readonly de: number; readonly ate: number; readonly fundo: number; readonly alto: number }[] = [
  { de: -0.56, ate: -0.22, fundo: 0.19, alto: 0.37 },
  { de: -0.22, ate: 0.36, fundo: 0.08, alto: 0.27 },
  { de: 0.36, ate: 0.7, fundo: 0.15, alto: 0.33 },
]
/**
 * O perfil da beira que desmoronou, do alto para a frente (travessas): a ABA, quase deitada e clara, porque é a pedra
 * que acabou de partir (a largura dela foge de `largura` até `foge`, para um lado e para o outro, e na 3/4 nunca passa
 * de 0,15 casa); um corte em pé; e a rampa áspera até a pedra de baixo, as duas já no tom da face.
 */
const ABA_CLARA = { largura: 0.08, foge: 0.05, desce: 0.2 } as const
const CORTE_DA_QUEBRA = 0.1
const RAMPA_DA_QUEBRA = 0.6
/** O tamanho de uma lasca da quebra (travessas) e quanto o relevo dela sobe. */
const LASCA_DA_QUEBRA = 0.13
const RELEVO_DA_QUEBRA = 0.4

/**
 * As pedras tombadas, a contar do meio da falha, em travessas: onde, meio comprido, meio largo, giro (radianos), altura
 * em que apoiam (acima do peitoril, ou do chão se `noChao`) e a altura delas. 15/12/2026 (a crítica: os dois merlões
 * caídos liam como papéis claros colados no alto do muro): os dois merlões vão ESCUROS, com a espessura de pedra; um
 * caiu no alto do muro e o outro no chão em frente, partido em dois pedaços que ainda se encaixam.
 */
const TOMBADAS: readonly { readonly x: number; readonly y: number; readonly a: number; readonly b: number; readonly giro: number; readonly z: number; readonly alto: number; readonly noChao?: true; readonly escura?: true }[] = [
  { x: -0.12, y: -0.15, a: 0.27, b: 0.17, giro: -0.46, z: 0.02, alto: 0.2, escura: true },
  { x: 0.3, y: 0.58, a: 0.13, b: 0.1, giro: 0.35, z: 0, alto: 0.13, noChao: true, escura: true },
  { x: 0.53, y: 0.63, a: 0.095, b: 0.085, giro: -0.42, z: 0, alto: 0.11, noChao: true, escura: true },
  { x: -0.99, y: 0.1, a: 0.14, b: 0.11, giro: 0.8, z: 0, alto: 0.11, escura: true },
]
/**
 * O cascalho: onde (a contar do meio da falha), o raio e se está no peitoril ou caiu no pé do muro. O do pé (15/12/2026,
 * a crítica: três pedrinhas iguais, no mesmo espaço, meio enfiadas debaixo do muro) é um leque de 8 pedaços de 0,05 a
 * 0,17 casa na frente da falha, todos inteiros no chão, da linha do pé do talude para fora.
 */
const CASCALHO: readonly { readonly x: number; readonly y: number; readonly r: number; readonly noPe?: true }[] = [
  { x: 0.3, y: 0.02, r: 0.07 },
  { x: -0.55, y: 0.1, r: 0.06 },
  { x: -0.72, y: -0.3, r: 0.055 },
  { x: 0.97, y: -0.06, r: 0.052 },
  { x: -0.04, y: 0.56, r: 0.085, noPe: true },
  { x: -0.25, y: 0.53, r: 0.05, noPe: true },
  { x: 0.08, y: 0.515, r: 0.045, noPe: true },
  { x: -0.42, y: 0.565, r: 0.032, noPe: true },
  { x: 0.04, y: 0.68, r: 0.028, noPe: true },
  { x: -0.19, y: 0.655, r: 0.04, noPe: true },
  { x: 0.72, y: 0.51, r: 0.03, noPe: true },
  { x: -0.58, y: 0.5, r: 0.026, noPe: true },
]

function pedrinha(cx: number, cy: number, r: number, sal: number): Ponto[] {
  const lados = 6
  return Array.from({ length: lados }, (_, i): Ponto => {
    const a = (i / lados) * 2 * Math.PI + sal * 0.7
    const raio = r * (0.78 + 0.42 * hash(i, sal, 611))
    return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio * 0.82]
  })
}

const montarQuebrado: MontarMovel = (c, cena) => {
  const k = c.h
  const q = quartosDoGiro(c.giro)
  const zMuro = k * ALTO_DO_MURO
  const n = Math.max(1, Math.round(c.w / k))
  const passo = c.w / n
  const primeira = Math.max(0, Math.floor((n - 1) / 2))
  const quantas = n >= 3 ? 2 : 1
  const meioDaFalha = -c.w / 2 + (primeira + quantas / 2) * passo
  /** Quanto o ponto já saiu da aba clara da quebra do muro (negativo: ainda está nela), a largura dela ali e a altura que sobrou embaixo (travessas). */
  const naQuebraDoMuro = (x: number, y: number): { readonly sai: number; readonly aba: number; readonly alto: number } | null => {
    const dx = (x - meioDaFalha + ruido(y * 0.2 + 3.3, 1.1) * 3) / k
    const dy = (y + ruido(x * 0.17 + 8.3, y * 0.09 + 2.2) * 4 + ruido(x * 0.45 + 1.9, y * 0.45 + 5.1) * 1.2) / k
    const aba = Math.max(0.02, ABA_CLARA.largura + ruido(x * 0.13 + 2.7, y * 0.05 + 9.4) * 2 * ABA_CLARA.foge)
    for (const p of CAIRAM) if (dx >= p.de && dx < p.ate && dy > p.fundo) return { sai: dy - p.fundo - aba, aba, alto: p.alto + ruido(x * 0.12 + 6.1, y * 0.12 + 3.7) * 0.05 }
    return null
  }
  const alturaDoMuro = (x: number, y: number): number => {
    const p = naQuebraDoMuro(x, y)
    if (p === null) return Infinity
    if (p.sai < 0) return k * (ALTO_DO_MURO - (p.sai + p.aba) * ABA_CLARA.desce)
    return k * Math.max(p.alto, ALTO_DO_MURO - p.aba * ABA_CLARA.desce - CORTE_DA_QUEBRA - p.sai * RAMPA_DA_QUEBRA)
  }
  const frescaNoMuro = (x: number, y: number): number => {
    const p = naQuebraDoMuro(x, y)
    return p === null ? 0 : suave(0.012, -0.012, p.sai)
  }
  const lasca = k * LASCA_DA_QUEBRA
  const quebraDoMuro = quebraEmPlanos([meioDaFalha + (CAIRAM[0].de - 0.05) * k, -0.05 * k, meioDaFalha + (CAIRAM[CAIRAM.length - 1].ate + 0.05) * k, k * 0.5 + 2], alturaDoMuro, zMuro + TETO_DA_QUEBRA, q, 613, lasca, RELEVO_DA_QUEBRA)
  const arrancar = (a: Corpo, i: number): Corpo => {
    const qual = i - primeira
    if (qual < 0 || qual >= quantas) return a
    const toco = TOCOS[qual]
    const [meio, meia] = [(a.x0 + a.x1) / 2, (a.x1 - a.x0) / 2]
    const onde: Caixa = [a.x0 - 3, a.y0 - 3, a.x1 + 3, a.y1 + a.taludeY + 3]
    /** O que sobrou de pedra acima do peitoril (travessas). */
    const sobrou = (x: number, y: number): number => {
      // -1 no lado de fora da falha, 1 no de dentro.
      const t = ((x - meio) / meia) * (qual === 0 ? 1 : -1) + ruido(y * 0.16 + i * 3, 4.4) * 0.35
      const daFrente = limitar((y - a.y0) / (a.y1 - a.y0), 0, 1)
      return toco.alto * limitar((toco.acaba - t) / (toco.acaba + 1), 0, 1) * (1 - FRENTE_MAIS_BAIXA * daFrente)
    }
    const altura = (x: number, y: number): number => {
      const pedra = alturaDoMuro(x, y) < zMuro ? 0 : sobrou(x, y)
      return pedra < SEM_PEDRA ? 0 : zMuro + k * pedra
    }
    // Claro no alto da diagonal; para baixo a quebra chega ao tom do peitoril, e o toco acaba sem virar coluna.
    const fresca = (x: number, y: number): number => 0.42 + 0.48 * suave(0.25, 0.8, sobrou(x, y) / toco.alto + ruido(x * 0.16, y * 0.16 + 4.1) * 0.4)
    return { ...a, fresca, quebra: quebraEmPlanos(onde, altura, k + TETO_DA_QUEBRA, q, a.sal + 40, lasca, RELEVO_DA_QUEBRA) }
  }
  const reta = plantaReta(c.w, k, q, arrancar, quebraDoMuro)
  const muro: Corpo = { ...reta.muro[0], fresca: frescaNoMuro }
  const planta: PlantaDaMuralha = { ...reta, muro: [muro], qualMuro: () => muro }
  levantarMuralha(c, cena, planta, (o) => {
    TOMBADAS.forEach((t, i) => {
      const pontos = retanguloGirado(meioDaFalha + t.x * k, t.y * k, t.a * k, t.b * k, t.giro)
      pedraSolta(o, lascar(pontos, (i + 1) % 4, 0.09 * k), (t.noChao === true ? 0 : zMuro) + t.z * k, t.alto * k, 520 + i, t.escura === true)
    })
    CASCALHO.forEach((p, i) => {
      pedraSolta(o, pedrinha(meioDaFalha + p.x * k, p.y * k, p.r * k, i + 1), p.noPe === true ? 0 : zMuro, p.r * k * 0.95, 560 + i)
    })
  })
}

export const versoesDoParapeitoComAmeias: VersoesDesenhadas = {
  canto: montarCanto,
  quebrado: montarQuebrado,
}
