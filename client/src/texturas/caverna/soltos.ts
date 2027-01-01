/**
 * OS SOLTOS: pedregulho, cascalho, musgo, cogumelo, trepadeira e raiz. Nunca são guardados: saem do sorteio visual, do lugar
 * e do campo naquele ponto, em blocos de 8 quadrados. Por isso cavar num canto não mexe com a pedra do outro. O que a mão do mestre tirou
 * ou pôs num lugar (`regras/caverna/enfeites.ts`) vale por cima do sorteio. Puro.
 */
import { curto, sorte, suave, type Caixa } from '../../regras/cidade/contas'
import { DO_SORTEIO, MUITOS, POUCOS, TIPOS_DE_ENFEITE, TIRADO, quantoHa, type UmaDaCaverna } from '../../regras/caverna/enfeites'
import { CELULAS, celulaEm, lerBlocos } from '../../regras/caverna/malha'
import { alargar, ruido } from '../../regras/caverna/ruido'
import type { AparenciaDaCaverna, EnfeiteDaCaverna, EnfeitesDaCaverna, RochaDaCaverna, TipoDeEnfeite, UmaTirada } from '../../types/mapa/caverna'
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
/** A régua que manda em cada espécie. */
const DE_QUEM: Readonly<Record<Especie, Exclude<TipoDeEnfeite, 'pedras'>>> = {
  musgo: 'plantas', hera: 'plantas', folha: 'plantas', heraSeca: 'plantas', folhaSeca: 'plantas', roseta: 'plantas', cogumelo: 'cogumelos', fungo: 'cogumelos', raiz: 'cogumelos', estalagmite: 'estalagmites',
}
/** Na rocha em que o tipo não nasce sozinho, é isto que a mão põe. */
const NA_FALTA: Readonly<Record<Exclude<TipoDeEnfeite, 'pedras'>, Especie>> = { plantas: 'folhaSeca', cogumelos: 'cogumelo', estalagmites: 'estalagmite' }

/** Este tipo nasce sozinho nesta rocha? Senão a régua dele não muda nada ali, e só a mão põe. */
export const nasceNaRocha = (rocha: RochaDaCaverna, que: TipoDeEnfeite): boolean => que === 'pedras' || VIDA[rocha].some(([especie]) => DE_QUEM[especie] === que)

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

/** Até onde, do meio da planta, o apagador ainda a pega, em quadrados. */
const RAIO_DA_PLANTA = 0.3
/** Quantas peças a mão põe em cada quadrado. */
const POR_QUADRADO: Readonly<Record<number, number>> = { [POUCOS]: 1, [MUITOS]: 3 }
/** Os sorteios da mão, longe dos do programa. */
const DA_MAO: Readonly<Record<TipoDeEnfeite, number>> = { plantas: 6, cogumelos: 7, pedras: 8, estalagmites: 9 }

/** De que sorteio a peça saiu, para o mestre tirar só ela. O cascalho não tem: é textura do chão. */
type Sorteada = readonly [lista: UmaTirada, bit: number] | null

/** Tudo o que está solto num bloco, do fundo da tela para a frente. `anotar` diz de onde saiu cada peça que se pode pegar. */
export function soltosDoBloco(campo: CampoDaRocha, cena: CenaDoCampo, aparencia: AparenciaDaCaverna, grao: number, bi: number, bj: number, enfeites: EnfeitesDaCaverna = {}, anotar?: (solto: Solto, uma: UmaDaCaverna) => void): Solto[] {
  const { rocha, umidade } = aparencia
  const ha = quantoHa(aparencia)
  const { pedras } = ha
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
  const marcaEm = (que: EnfeiteDaCaverna, x: number, y: number): number => {
    const marcas = enfeites[que]
    return marcas === undefined ? DO_SORTEIO : celulaEm(lerBlocos(marcas, DO_SORTEIO), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
  }
  /** A mão tirou daqui: basta o apagador pegar o meio da peça ou um lado dela. */
  const tirada = (que: EnfeiteDaCaverna, x: number, y: number, r: number): boolean => enfeites[que] !== undefined && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([u, v]) => marcaEm(que, x + u, y + v) === TIRADO)
  /** Entra, se o mestre não a tirou de uma em uma. Lê a marca no meio já arredondado, o mesmo que ele vê e pega. */
  const entra = (solto: Solto, sorteada: Sorteada): void => {
    if (sorteada !== null) {
      const [qual, bit] = sorteada
      if (enfeites[qual] !== undefined && (marcaEm(qual, solto.x, solto.y) & bit) !== 0) return
      anotar?.(solto, { lista: qual, bit, i: Math.floor(solto.x * CELULAS), j: Math.floor(solto.y * CELULAS) })
    }
    lista.push(solto)
  }
  const pedra = (x: number, y: number, r: number, jeito: number, sorteada: Sorteada): void => {
    if (!tirada('pedras', x, y, r * 0.6)) entra({ tipo: 'pedra', x: curto(x), y: curto(y), r: curto(r), jeito: Math.floor(jeito * 65536) }, sorteada)
  }

  /** O que a mão pôs: uma ou três peças por quadrado, no meio do chão também e com a régua em zero. */
  function porAsDaMao(): void {
    for (const que of TIPOS_DE_ENFEITE) {
      if (enfeites[que] === undefined) continue
      for (let cj = bj * BLOCO; cj < (bj + 1) * BLOCO; cj += 1) {
        for (let ci = bi * BLOCO; ci < (bi + 1) * BLOCO; ci += 1) {
          const quantas = POR_QUADRADO[marcaEm(que, ci + 0.5, cj + 0.5)] ?? 0
          for (let k = 0; k < quantas; k += 1) {
            const s = (n: number): number => sorte(grao, ci, cj, DA_MAO[que] * 64 + k * 8 + n)
            // Várias se espalham em roda; uma só fica no meio do quadrado, onde a mão clicou.
            const [giro, longe] = [((k + s(0)) / quantas) * Math.PI * 2, quantas === 1 ? 0.12 : 0.34]
            const [x, y] = [ci + 0.5 + Math.cos(giro) * longe, cj + 0.5 + Math.sin(giro) * longe]
            const d = beiraDe(x, y)
            if (que === 'pedras') {
              const r = quantas === 1 ? 0.26 + s(1) * 0.2 : 0.14 + s(1) * 0.2
              if (chao(x, y, d, r * 0.6)) pedra(x, y, r, s(2), ['umaDaMao', 1 << k])
            } else if (d < 0 && campo.ler(x, y, TEM) >= 0.3 && campo.ler(x, y, ALT) >= NA_BOCA_DO_ABISMO) {
              const desta = vida.filter(([especie]) => DE_QUEM[especie] === que)
              planta(desta.length === 0 ? NA_FALTA[que] : sortear(desta, s(1)), x, y, s(2), s(3), ['umaDaMao', 1 << k])
            }
          }
        }
      }
    }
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
        if (chao(px, py, beiraDe(px, py), r * 0.8)) pedra(px, py, r, s(50 + k), k === 0 ? ['umaPedra', 1] : ['umaDoMonte', 1 << ((k - 1) % 3)])
      }
    })
    vagas(2, 1, (x, y, s) => {
      const r = 0.36 + s(3) ** 2.2 * 0.72
      if (s(2) < pedras * moita(x, y) * 0.8 && chao(x, y, beiraDe(x, y), r * 0.8)) pedra(x, y, r, s(5), ['umaPedra', 2])
    })
    vagas(1, 2, (x, y, s) => {
      const r = 0.13 + s(3) ** 1.6 * 0.22
      const d = beiraDe(x, y)
      if (s(2) < pedras * (moita(x, y) * 0.9 + suave(-1.4, -0.3, d) * 0.36) && chao(x, y, d, r)) pedra(x, y, r, s(5), ['umaPedra', 4])
    })
    vagas(0.5, 3, (x, y, s) => {
      const d = beiraDe(x, y)
      if (s(2) < pedras * (moita(x, y) * 0.75 + suave(-1, -0.2, d) * 0.4 + 0.015) && chao(x, y, d, 0.08)) pedra(x, y, 0.045 + s(3) ** 2 * 0.09, s(5), null)
    })
  }
  const vida = VIDA[rocha].map(([especie, peso]): readonly [Especie, number] => [especie, especie === 'cogumelo' || especie === 'fungo' ? peso * (0.3 + umidade * 2) : peso])
  const sortear = (quais: readonly (readonly [Especie, number])[], sorteado: number): Especie => {
    let quanto = sorteado * quais.reduce((t, [, p]) => t + p, 0)
    return (quais.find(([, p]) => (quanto -= p) < 0) ?? quais[0])[0]
  }
  const planta = (especie: Especie, x: number, y: number, qual: number, tamanho: number, sorteada: Sorteada): void => {
    const [nomes, menor, maior] = PINTURAS[especie]
    const tam = curto(menor + tamanho * (maior - menor))
    entra({ tipo: 'peca', peca: nomes[Math.floor(qual * nomes.length)], x: curto(x), y: curto(y), tam, pedra: especie === 'estalagmite' }, sorteada)
  }
  if (ha.plantas > 0 || ha.cogumelos > 0 || ha.estalagmites > 0) {
    vagas(1, 4, (x, y, s) => {
      const d = beiraDe(x, y)
      const pe = campo.ler(x, y, DEGRAU)
      // A vida gosta da beira: do pé da parede e da quina do degrau.
      const beira = Math.max(suave(-1.1, -0.35, d) * suave(0.35, 0.05, d), suave(0.05, 0.3, pe) * suave(0.6, 0.3, pe) * 0.8)
      const viva = suave(-0.2, 0.25, ruido(x * 0.21 + 40, y * 0.21 + grao))
      // A espécie sai do mesmo sorteio de sempre, e só depois a régua dela diz se nasce: baixar uma não troca as outras de lugar.
      const especie = sortear(vida, s(3))
      const quem = DE_QUEM[especie]
      if (s(2) >= ha[quem] * beira * viva * (0.55 + umidade * 0.5) || campo.ler(x, y, TEM) < 0.3 || campo.ler(x, y, ALT) < NA_BOCA_DO_ABISMO || tirada(quem, x, y, RAIO_DA_PLANTA)) return
      planta(especie, x, y, s(4), s(5), ['umaPlanta', 1])
    })
  }
  porAsDaMao()
  return (cena.passagens.length === 0 ? lista : lista.filter((c) => !noCaminho(cena, c, c.tipo === 'pedra' ? c.r : 0.3))).sort((a, b) => a.y - b.y || a.x - b.x)
}
