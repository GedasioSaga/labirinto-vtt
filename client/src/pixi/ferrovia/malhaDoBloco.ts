/**
 * DO BLOCO DE TRILHOS AOS TRIÂNGULOS (28/12/2026): onde cada pintura cai, por andar, de baixo para cima. Variante, giro e tom saem da
 * POSIÇÃO: a mesma peça é a mesma no mestre, na jogadora e na imagem, e a linha não parece carimbo repetido. Pura.
 */
import { BITOLA_DE_FABRICA, comprimentoDoDormente, LARGURA_DO_ACO, LARGURA_DO_DORMENTE, larguraDoLeito } from '../../regras/ferrovia/tabelas'
import type { DormenteDoTrilho, PecasDoBloco, PortalDoTrilho, TiraDeTrilho } from '../../regras/ferrovia/blocoDeTrilhos'
import type { TipoDoTrilho } from '../../types/mapa/ferrovia'
import { CASAS_DO_LADRILHO, CELULAS, DORMENTES_DE_CONCRETO, DORMENTES_DE_MADEIRA, LADO_DA_FOLHA, PEDRAS_SOLTAS, TUFOS, type Celula } from './atlasDosTrilhos'

/** De baixo para cima. A ponte inteira fica acima do chão: ela passa por cima de outra linha. */
export const ANDARES = ['beira', 'leito', 'laje', 'soltas', 'dormentes', 'aco', 'vao', 'dormentesDaPonte', 'acoDaPonte', 'portais', 'tunel'] as const
export type AndarDosTrilhos = (typeof ANDARES)[number]
/** Os andares que leem um ladrilho colado no mundo, e não a folha das peças. */
export const LADRILHO_DO_ANDAR: Partial<Record<AndarDosTrilhos, 'brita' | 'laje'>> = { beira: 'brita', leito: 'brita', laje: 'laje' }

export interface Triangulos {
  readonly posicoes: number[]
  readonly uvs: number[]
  readonly indices: number[]
}

export type MalhaDoBloco = Partial<Record<AndarDosTrilhos, Triangulos>>

/** O quanto a brita clara para antes da beira do leito, dos dois lados juntos, em casas. */
const BEIRA_DO_LEITO = 0.42
const LARGURA_DA_VIGA = 0.24
const UMA_EM = { tala: 9, tufo: 26 } as const

function numeroDoLugar(x: number, y: number, grid: number): number {
  let h = Math.imul(Math.round((x / grid) * 32), 374761393) ^ Math.imul(Math.round((y / grid) * 32), 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

/** Sorteios seguidos do mesmo lugar, de 0 a 1. */
function sorteiosDo(numero: number): () => number {
  let a = numero
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    return (a >>> 8) / 16777216
  }
}

export function malhaDoBloco({ tiras, dormentes, portais }: PecasDoBloco, grid: number): MalhaDoBloco {
  const malha: MalhaDoBloco = {}
  const noAndar = (andar: AndarDosTrilhos): Triangulos => (malha[andar] ??= { posicoes: [], uvs: [], indices: [] })

  /** Quatro cantos em volta, na ordem, com o canto da pintura de cada um. */
  function quadro(andar: AndarDosTrilhos, cantos: readonly number[], uvs: readonly number[]): void {
    const t = noAndar(andar)
    const n = t.posicoes.length / 2
    t.posicoes.push(...cantos)
    t.uvs.push(...uvs)
    t.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }

  const doMeio = ({ x, y, w, h }: Celula): readonly number[] => {
    const [u, v] = [(x + w / 2) / LADO_DA_FOLHA, (y + h / 2) / LADO_DA_FOLHA]
    return [u, v, u, v, u, v, u, v]
  }

  /** Uma peça deitada: `ang` é a direção do comprimento; o alto da pintura fica do lado `ang - 90 graus`. */
  function peca(andar: AndarDosTrilhos, x: number, y: number, ang: number, comp: number, larg: number, celula: Celula): void {
    const [cx, cy] = [(Math.cos(ang) * comp * grid) / 2, (Math.sin(ang) * comp * grid) / 2]
    const [lx, ly] = [(-Math.sin(ang) * larg * grid) / 2, (Math.cos(ang) * larg * grid) / 2]
    const [u0, v0, u1, v1] = [celula.x, celula.y, celula.x + celula.w, celula.y + celula.h].map((v) => v / LADO_DA_FOLHA)
    quadro(andar, [x - cx - lx, y - cy - ly, x + cx - lx, y + cy - ly, x + cx + lx, y + cy + ly, x - cx + lx, y - cy + ly], [u0, v0, u1, v0, u1, v1, u0, v1])
  }

  for (const tira of tiras) deitarTira(tira)
  for (const dormente of dormentes) deitarDormente(dormente)
  for (const portal of portais) deitarPortal(portal)
  return malha

  function deitarTira({ tipo, bitola, jeito, xy, angDe, angAte }: TiraDeTrilho): void {
    const n = xy.length / 2
    if (n < 2) return
    const normais = Array.from({ length: n }, (_, i) => {
      const ang = i === 0 ? angDe : i === n - 1 ? angAte : Math.atan2(xy[i * 2 + 3] - xy[i * 2 - 1], xy[i * 2 + 2] - xy[i * 2 - 2])
      return [-Math.sin(ang), Math.cos(ang)] as const
    })
    /** Uma faixa ao longo da linha, a `lado` casas do meio dela, com `larg` casas; `luz` empurra para o noroeste do mundo. */
    const faixa = (andar: AndarDosTrilhos, lado: number, larg: number, pintura: Celula | 'ladrilho' | 'atravessada', luz = 0, desce = luz, pular = false): void => {
      // Na viga a luz fica do lado que olha para o noroeste.
      const [nx, ny] = normais[Math.floor(n / 2)]
      const vira = pintura === 'atravessada' && nx + ny < 0
      const meio = pintura === 'ladrilho' || pintura === 'atravessada' ? null : doMeio(pintura)
      const { viga } = CELULAS
      const ladrilho = CASAS_DO_LADRILHO * grid
      const canto = (i: number, d: number): readonly [number, number] => [xy[i * 2] + (normais[i][0] * d - luz) * grid, xy[i * 2 + 1] + (normais[i][1] * d - desce) * grid]
      for (let i = 0; i + 1 < n; i += 1) {
        if (pular && Math.floor(i / 3) % 2 === 1) continue
        const [a, b, c, d] = [canto(i, lado - larg / 2), canto(i + 1, lado - larg / 2), canto(i + 1, lado + larg / 2), canto(i, lado + larg / 2)]
        const [cima, baixo] = vira ? [viga.y + viga.h - 2, viga.y + 2] : [viga.y + 2, viga.y + viga.h - 2]
        const u = (viga.x + viga.w / 2) / LADO_DA_FOLHA
        const uvs = meio ?? (pintura === 'ladrilho' ? [...a, ...b, ...c, ...d].map((v) => v / ladrilho) : [u, cima, u, cima, u, baixo, u, baixo].map((v, k) => (k % 2 === 0 ? v : v / LADO_DA_FOLHA)))
        quadro(andar, [...a, ...b, ...c, ...d], uvs)
      }
    }
    if (jeito === 'tunel') {
      // Só o mestre recebe: por onde a linha passa debaixo da terra.
      for (const lado of [-bitola / 2, bitola / 2]) {
        faixa('tunel', lado, LARGURA_DO_ACO * 1.5, CELULAS.base, 0, 0, true)
        faixa('tunel', lado, LARGURA_DO_ACO * 0.8, CELULAS.tracejado, 0, 0, true)
      }
      return
    }
    const ponte = jeito === 'ponte'
    const leito = larguraDoLeito(bitola)
    if (ponte) {
      const tabuleiro = comprimentoDoDormente(bitola)
      faixa('vao', 0, tabuleiro + 0.3, CELULAS.sombraDaPonte, -0.24, -0.34)
      faixa('vao', 0, bitola + 0.2, CELULAS.fundoDaPonte)
      for (const lado of [-1, 1]) faixa('vao', (lado * (tabuleiro - LARGURA_DA_VIGA)) / 2, LARGURA_DA_VIGA, 'atravessada')
    } else if (tipo === 'carga') {
      faixa('beira', 0, leito, 'ladrilho')
      faixa('leito', 0, leito - BEIRA_DO_LEITO, 'ladrilho')
    } else if (tipo === 'metro') {
      faixa('laje', 0, leito, 'ladrilho')
      for (const lado of [-1, 1]) faixa('soltas', (lado * (leito - 0.1)) / 2, 0.1, CELULAS.beiraDaLaje)
    }
    const andar = ponte ? 'acoDaPonte' : 'aco'
    // A mina tem o trilho fino; na bitola larga ele acompanha.
    const aco = LARGURA_DO_ACO * Math.min(1, 0.55 + 0.45 * (bitola / BITOLA_DE_FABRICA.metro))
    for (const lado of [-bitola / 2, bitola / 2]) {
      faixa(andar, lado, aco, CELULAS.sombraDoAco, -0.035, -0.05)
      faixa(andar, lado, aco, CELULAS.base)
      faixa(andar, lado, aco * 0.5, CELULAS.corpo, 0.012)
      faixa(andar, lado, aco * 0.2, CELULAS.brilho, 0.03)
      if (ponte) faixa(andar, lado * 0.72, aco * 0.45, CELULAS.contratrilho)
    }
  }

  function deitarDormente({ x, y, ang, comp, tipo, ponte }: DormenteDoTrilho): void {
    const numero = numeroDoLugar(x, y, grid)
    const r = sorteiosDo(numero)
    const solto = tipo === 'mina' ? 3 : 1
    const giro = ((r() - 0.5) * 3 * solto * Math.PI) / 180
    const anda = (r() - 0.5) * 0.05 * solto
    const [cx, cy] = [x + Math.cos(ang) * anda * grid, y + Math.sin(ang) * anda * grid]
    // O alto da pintura é o lado da luz: atravessado no trilho, ele olha para o noroeste.
    const deitado = ang + giro + (Math.cos(ang) + Math.sin(ang) >= 0 ? -Math.PI / 2 : Math.PI / 2)
    const andar = ponte ? 'dormentesDaPonte' : 'dormentes'
    const largura = LARGURA_DO_DORMENTE * (0.94 + r() * 0.16) * 1.22
    const comprido = comp * (1 + (r() - 0.5) * 0.035 * solto)
    const celula = tipo === 'metro' ? CELULAS.concreto(numero % DORMENTES_DE_CONCRETO) : CELULAS.madeira(numero % DORMENTES_DE_MADEIRA)
    peca(andar, cx + 0.035 * grid, cy + 0.05 * grid, deitado, comprido * 0.985, largura * 0.84, CELULAS.sombraDoAco)
    peca(andar, cx, cy, deitado, comprido, largura, celula)
    if (ponte || tipo !== 'carga') return
    const [nx, ny] = [-Math.sin(ang), Math.cos(ang)]
    const beira = larguraDoLeito(comp - comprimentoDoDormente(0)) / 2
    // A pedra que rolou desmancha a beira reta do leito.
    for (const lado of [-1, 1]) {
      for (let k = 0; k < 3; k += 1) {
        const [d, ao] = [lado * (beira - 0.16 + r() * 0.3), (r() - 0.5) * 0.5]
        const tamanho = 0.13 + r() * 0.13
        peca('soltas', x + (nx * d + Math.cos(ang) * ao) * grid, y + (ny * d + Math.sin(ang) * ao) * grid, r() * 0.7 - 0.35, tamanho, tamanho, CELULAS.pedra(Math.floor(r() * PEDRAS_SOLTAS)))
      }
    }
    if (numero % UMA_EM.tufo === 0) {
      const d = (r() < 0.5 ? -1 : 1) * (beira - 0.05)
      const tamanho = 0.42 + r() * 0.25
      peca('soltas', x + nx * d * grid, y + ny * d * grid, r() * 6, tamanho, tamanho, CELULAS.tufo(Math.floor(r() * TUFOS)))
    }
    // As talas da emenda do aço, de tantos em tantos dormentes.
    if (numero % UMA_EM.tala === 0) {
      const bitola = comp - comprimentoDoDormente(0)
      for (const lado of [-0.5, 0.5]) peca(andar, x + nx * lado * bitola * grid, y + ny * lado * bitola * grid, ang, 0.5, 0.25, CELULAS.chapa)
    }
  }

  function deitarPortal({ oQue, x, y, ang, bitola, tipo }: PortalDoTrilho): void {
    const [dx, dy] = [Math.cos(ang) * grid, Math.sin(ang) * grid]
    // O alto da pintura fica do lado de fora, onde a linha está à vista: a testa de pedra encosta no fim do leito.
    const atravessado = ang - Math.PI / 2
    if (oQue === 'cabeceira') {
      const largura = tipo === 'mina' ? comprimentoDoDormente(bitola) + 0.3 : larguraDoLeito(bitola) + 0.15
      peca('vao', x, y, atravessado, largura, 0.52, CELULAS.cabeceira)
      return
    }
    const largura = larguraDoLeito(bitola) + 0.9
    peca('portais', x - dx * 0.3, y - dy * 0.3, atravessado, bitola + 0.9, 0.7, CELULAS.sombraDaBoca)
    peca('portais', x + dx * 0.62, y + dy * 0.62, atravessado, largura, 1.35, CELULAS.boca)
  }
}
