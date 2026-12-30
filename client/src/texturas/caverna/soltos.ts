/**
 * OS SOLTOS: pedregulho, cascalho, musgo, cogumelo, trepadeira e raiz. Nunca são guardados: saem do sorteio visual, do lugar
 * e do campo naquele ponto, em blocos de 8 quadrados. Por isso cavar num canto não mexe com a pedra do outro. Puro.
 */
import { curto, sorte, suave, type Caixa } from '../../regras/cidade/contas'
import { CELULAS } from '../../regras/caverna/malha'
import { alargar, ruido } from '../../regras/caverna/ruido'
import type { AparenciaDaCaverna, RochaDaCaverna } from '../../types/mapa/caverna'
import { naFaixa } from '../../regras/relevo/medidas'
import { ALT, DEGRAU, DENTRO, TEM, type CampoDaRocha, type CenaDoCampo } from './campoDaRocha'
import type { NomeDaPeca } from './pecas'
import type { PedraSolta } from './pintorDaRocha'

export const BLOCO = 8
/** Até onde, fora do bloco dela, uma pedra rolada pode parar (em quadrados). */
export const ROLOU = 2.5
/** Mais fundo que isto, no desenho, já é o abismo: nada fica parado ali. */
const NO_ABISMO = -1.85
const NA_BOCA_DO_ABISMO = -1.7

export interface PlantaSolta {
  readonly tipo: 'peca'
  readonly peca: NomeDaPeca
  readonly x: number
  readonly y: number
  readonly tam: number
  /** A estalagmite tem a cor da rocha. */
  readonly pedra: boolean
}
export type Solto = PedraSolta | PlantaSolta

type Especie = 'musgo' | 'hera' | 'folha' | 'cogumelo' | 'fungo' | 'raiz' | 'estalagmite' | 'heraSeca' | 'folhaSeca' | 'roseta'

/** O que cresce em cada rocha: [espécie, peso]. A umidade puxa cogumelo e fungo. */
const VIDA: Readonly<Record<RochaDaCaverna, readonly (readonly [Especie, number])[]>> = {
  cinza: [['musgo', 4], ['hera', 3], ['folha', 3], ['cogumelo', 2], ['raiz', 0.7], ['estalagmite', 1]],
  parda: [['musgo', 3], ['hera', 3], ['folha', 3], ['cogumelo', 3], ['raiz', 1.6], ['estalagmite', 1]],
  vulcanica: [['estalagmite', 3], ['heraSeca', 1.2], ['folhaSeca', 1]],
  gelo: [['roseta', 3], ['estalagmite', 1.5]],
  arenito: [['folhaSeca', 3], ['heraSeca', 2.5], ['estalagmite', 1.6], ['raiz', 1]],
  cristal: [['roseta', 5], ['fungo', 3], ['estalagmite', 1], ['musgo', 0.8]],
}
/** As pinturas de cada espécie e quanto cada uma pode crescer ou encolher. */
const PINTURAS: Readonly<Record<Especie, readonly [pinturas: readonly NomeDaPeca[], menor: number, maior: number]>> = {
  musgo: [['musgo0', 'musgo1', 'musgo2', 'musgo3'], 0.6, 1.05],
  hera: [['hera0', 'hera1', 'hera3'], 0.6, 1],
  folha: [['folha0', 'folha1', 'folha2', 'folha3'], 0.55, 0.95],
  cogumelo: [['cogumelo0', 'cogumelo1', 'cogumelo2'], 0.7, 1.1],
  fungo: [['fungo0', 'fungo1', 'fungo2'], 0.7, 1.1],
  raiz: [['raiz0', 'raiz1'], 0.5, 0.85],
  estalagmite: [['estalagmite0', 'estalagmite1', 'estalagmite2'], 0.5, 0.95],
  heraSeca: [['hera2'], 0.6, 0.95],
  folhaSeca: [['folha3'], 0.55, 0.85],
  roseta: [['roseta0', 'roseta1', 'roseta2', 'cristal'], 0.6, 1.1],
}

/** O bloco e a volta onde as pedras dele podem ter rolado. */
export const caixaDosSoltos = (bi: number, bj: number): Caixa => alargar([bi * BLOCO, bj * BLOCO, (bi + 1) * BLOCO, (bj + 1) * BLOCO], ROLOU)

/** Nada solto em cima de escada ou rampa, nem na cabeceira de uma ponte. */
function noCaminho({ passagens }: CenaDoCampo, { x, y }: Solto, r: number): boolean {
  return passagens.some(({ que, a, b, largura }) => {
    const [ao, lado, total] = naFaixa(a, b, x, y)
    if (Math.abs(lado) > largura / 2 + r || ao < -0.8 || ao > total + 0.8) return false
    return que === 'rampa' || que === 'escada' || ao < 0.8 || ao > total - 0.8
  })
}

/** Tudo o que está solto num bloco, do fundo da tela para a frente. */
export function soltosDoBloco(campo: CampoDaRocha, cena: CenaDoCampo, { rocha, pedras, plantas, umidade }: AparenciaDaCaverna, grao: number, bi: number, bj: number): Solto[] {
  const lista: Solto[] = []
  const [largura, altura] = [cena.L / CELULAS, cena.A / CELULAS]
  const beiraDe = (x: number, y: number): number => campo.ler(x, y, DENTRO)
  /** Chão de verdade, sem degrau nem buraco, com `r` de folga até a parede e até onde a caverna acaba. */
  const chao = (x: number, y: number, d: number, r: number): boolean => d < -r && campo.ler(x, y, DEGRAU) < 0.25 && campo.ler(x, y, TEM) > r && campo.ler(x, y, ALT) > NO_ABISMO
  const vagas = (passo: number, qual: number, f: (x: number, y: number, s: (k: number) => number) => void): void => {
    const n = BLOCO / passo
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const [ci, cj] = [bi * n + i, bj * n + j]
        const s = (k: number): number => sorte(grao, ci, cj, qual * 16 + k)
        const [x, y] = [(ci + s(0)) * passo, (cj + s(1)) * passo]
        if (x < 0.5 || y < 0.5 || x > largura - 0.5 || y > altura - 0.5) continue
        f(x, y, s)
      }
    }
  }
  /** As pedras se juntam em moitas: há lugar com muita e lugar limpo. */
  const moita = (x: number, y: number): number => suave(0.02, 0.36, ruido(x * 0.15 + grao, y * 0.15 + 7) + ruido(x * 0.45, y * 0.45 + grao) * 0.4)
  const pedra = (x: number, y: number, r: number, jeito: number): void => {
    lista.push({ tipo: 'pedra', x: curto(x), y: curto(y), r: curto(r), jeito: Math.floor(jeito * 65536) })
  }

  if (pedras > 0) {
    // O monte: uma pedra grande com as que rolaram encostadas nela. Cada uma só olha o próprio chão, nunca o da vizinha.
    vagas(4, 5, (x, y, s) => {
      if (s(2) >= pedras * moita(x, y) * 1.05) return
      const grande = 0.55 + s(3) * 0.8
      const quantas = 4 + Math.floor(s(4) * 5)
      for (let k = 0; k <= quantas; k += 1) {
        const r = k > 0 ? grande * (0.3 + 0.42 * s(20 + k)) : grande
        const longe = k > 0 ? (grande + r) * (0.72 + 0.2 * s(30 + k)) : 0
        const a = ((k + s(40 + k) * 0.7) / quantas) * Math.PI * 2
        const [px, py] = [x + Math.cos(a) * longe, y + Math.sin(a) * longe]
        if (chao(px, py, beiraDe(px, py), r * 0.8)) pedra(px, py, r, s(50 + k))
      }
    })
    vagas(2, 1, (x, y, s) => {
      const r = 0.36 + s(3) ** 2.2 * 0.72
      if (s(2) < pedras * moita(x, y) * 0.8 && chao(x, y, beiraDe(x, y), r * 0.8)) pedra(x, y, r, s(5))
    })
    vagas(1, 2, (x, y, s) => {
      const r = 0.13 + s(3) ** 1.6 * 0.22
      const d = beiraDe(x, y)
      if (s(2) < pedras * (moita(x, y) * 0.9 + suave(-1.4, -0.3, d) * 0.36) && chao(x, y, d, r)) pedra(x, y, r, s(5))
    })
    vagas(0.5, 3, (x, y, s) => {
      const d = beiraDe(x, y)
      if (s(2) < pedras * (moita(x, y) * 0.75 + suave(-1, -0.2, d) * 0.4 + 0.015) && chao(x, y, d, 0.08)) pedra(x, y, 0.045 + s(3) ** 2 * 0.09, s(5))
    })
  }
  if (plantas > 0) {
    const vida = VIDA[rocha].map(([especie, peso]): readonly [Especie, number] => [especie, especie === 'cogumelo' || especie === 'fungo' ? peso * (0.3 + umidade * 2) : peso])
    const soma = vida.reduce((t, [, p]) => t + p, 0)
    vagas(1, 4, (x, y, s) => {
      const d = beiraDe(x, y)
      const pe = campo.ler(x, y, DEGRAU)
      // A vida gosta da beira: do pé da parede e da quina do degrau.
      const beira = Math.max(suave(-1.1, -0.35, d) * suave(0.35, 0.05, d), suave(0.05, 0.3, pe) * suave(0.6, 0.3, pe) * 0.8)
      const viva = suave(-0.2, 0.25, ruido(x * 0.21 + 40, y * 0.21 + grao))
      if (s(2) >= plantas * beira * viva * (0.55 + umidade * 0.5) || campo.ler(x, y, TEM) < 0.3 || campo.ler(x, y, ALT) < NA_BOCA_DO_ABISMO) return
      let quanto = s(3) * soma
      const [especie] = vida.find(([, p]) => (quanto -= p) < 0) ?? vida[0]
      const [nomes, menor, maior] = PINTURAS[especie]
      lista.push({ tipo: 'peca', peca: nomes[Math.floor(s(4) * nomes.length)], x: curto(x), y: curto(y), tam: curto(menor + s(5) * (maior - menor)), pedra: especie === 'estalagmite' })
    })
  }
  return (cena.passagens.length === 0 ? lista : lista.filter((c) => !noCaminho(cena, c, c.tipo === 'pedra' ? c.r : 0.3))).sort((a, b) => a.y - b.y || a.x - b.x)
}
