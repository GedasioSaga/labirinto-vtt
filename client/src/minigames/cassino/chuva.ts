/**
 * A CHUVA DE FICHAS da festa, sem DOM: quem voa, quando nasce, onde cai, e o monte que enche a bandeja. Tudo sai do índice de
 * cada ficha: a mesma festa é sempre igual, e a prova mede sempre a mesma. Medidas em pixels da tela, tempo em ms desde o fim
 * do momento parado.
 */
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'

export interface Voo {
  nasce: number
  x: number
  y: number
  /** Em pixels por segundo. */
  vx: number
  vy: number
  /** Pixels por segundo ao quadrado. */
  cai: number
  raio: number
  /** Quantas viradas por segundo, e a inclinação no plano da tela (radianos por segundo). */
  vira: number
  gira: number
  cor: number
}

export interface FichaNoMonte {
  /** Quando ela encosta no monte. */
  em: number
  x: number
  y: number
  torta: number
  cor: number
}

export interface PlanoDaChuva {
  voos: Voo[]
  monte: FichaNoMonte[]
  /** O raio da ficha deitada na bandeja, e de quanto ela cai até o lugar. */
  raioNoMonte: number
  /** Quando a última ficha que voa já saiu da tela. */
  acabaEm: number
}

export interface CenaDaChuva {
  tamanho: TamanhoDaFesta
  /** De 0 a 1. */
  forca: number
  /** Quando a contagem do valor acaba: é a hora do segundo estouro. */
  contagemMs: number
  tela: { w: number; h: number }
  /** Um pixel do desenho da máquina, em pixels da tela. */
  escala: number
  /** O meio do vidro, de onde o primeiro estouro sai. */
  vidro: { x: number; y: number }
  /** O fundo da bandeja: o meio e a largura. */
  bandeja: { x: number; y: number; w: number }
}

interface Quantas {
  estouro: number
  jorro: number
  final: number
  chuva: number
  monte: number
  /** A altura do monte cheio, em unidades do desenho. */
  alto: number
}

const NADA: Quantas = { estouro: 0, jorro: 0, final: 0, chuva: 0, monte: 0, alto: 0 }
export const QUANTAS_FICHAS: Readonly<Record<TamanhoDaFesta, Quantas>> = {
  nada: NADA, devolveu: NADA, pequeno: NADA,
  bom: { estouro: 0, jorro: 14, final: 0, chuva: 0, monte: 16, alto: 16 },
  otimo: { estouro: 16, jorro: 34, final: 26, chuva: 0, monte: 52, alto: 44 },
  grande: { estouro: 46, jorro: 100, final: 38, chuva: 186, monte: 170, alto: 96 },
}

const RAIO = 17
const GRAVIDADE = 2500
const QUEDA_NO_MONTE_MS = 260
/** Depois da contagem, por quanto tempo ainda chove. */
const CHOVE_MS = 2700
/** Quanto da chuva já cai enquanto o valor sobe. Mais que isto no fim, e as fichas passariam de 3 por segundo no mesmo lugar em mais de 10% da tela. */
const CHOVE_ANTES = 0.52
/** As distâncias da chuva: longe, pequena e devagar; perto, grande e depressa. */
const DISTANCIAS = [0.62, 0.95, 1.75, 0.78] as const
/** Uma em cada seis é vermelha e uma em cada dez é verde, como as fichas do balcão; o resto, de ouro. */
const corDa = (i: number): number => (i % 6 === 4 ? 1 : i % 10 === 7 ? 2 : 0)
/** Espalha de 0 a 1 pelo índice, sem repetir vizinho. */
const espalha = (i: number, passo: number): number => (i * passo) % 1

/** Quando uma ficha lançada assim passa do pé da tela. */
const saiDaTela = ({ nasce, y, vy, cai, raio }: Voo, alto: number): number => nasce + (1000 * (-vy + Math.sqrt(vy * vy + 2 * cai * Math.max(0, alto + raio - y)))) / cai

export function planejarChuva({ tamanho, forca, contagemMs, tela, escala, vidro, bandeja }: CenaDaChuva): PlanoDaChuva {
  const quantas = QUANTAS_FICHAS[tamanho]
  const n = (cheio: number): number => Math.round(cheio * forca)
  const voos: Voo[] = []
  const lancar = (i: number, nasce: number, x: number, y: number, vx: number, vy: number, raio: number, cai = GRAVIDADE): void => {
    voos.push({ nasce, x, y, vx: vx * escala, vy: vy * escala, cai: cai * escala, raio: raio * escala, vira: 1.2 + 1.7 * espalha(i, 0.317), gira: 7 * (espalha(i, 0.611) - 0.5), cor: corDa(i) })
  }
  // 1. Junto do clarão, o vidro estoura para fora: as que vêm para perto são maiores.
  for (let i = 0, total = n(quantas.estouro); i < total; i++) {
    const angulo = i * 2.39996
    const forte = 620 + 1250 * espalha(i, 0.618)
    lancar(i, 12 * espalha(i, 0.37), vidro.x, vidro.y, Math.cos(angulo) * forte, Math.sin(angulo) * forte * 0.8 - 420, RAIO * (1.1 + 1.5 * espalha(i, 0.471)))
  }
  // 2. Enquanto o valor sobe, a bandeja jorra, cada vez mais.
  for (let i = 0, total = n(quantas.jorro); i < total; i++) {
    const lado = 2 * espalha(i, 0.618) - 1
    lancar(i, Math.max(contagemMs, 500) * Math.pow((i + 1) / total, 0.86), bandeja.x + lado * bandeja.w * 0.3, bandeja.y - 20 * escala, lado * 560, -(820 + 900 * espalha(i, 0.377)), RAIO * (0.8 + 0.7 * espalha(i, 0.273)))
  }
  // 3. O valor chegou: tudo de uma vez.
  for (let i = 0, total = n(quantas.final); i < total; i++) {
    const lado = 2 * espalha(i, 0.618) - 1
    lancar(i, contagemMs + 220 * espalha(i, 0.29), bandeja.x + lado * bandeja.w * 0.35, bandeja.y - 60 * escala, lado * 900, -(1050 + 820 * espalha(i, 0.377)), RAIO * (1.15 + 1.35 * espalha(i, 0.471)))
  }
  // 4. E a tela inteira chove.
  for (let i = 0, total = n(quantas.chuva); i < total; i++) {
    const perto = DISTANCIAS[i % DISTANCIAS.length]
    const antes = total * CHOVE_ANTES
    const comeca = i < antes ? 700 + Math.max(0, contagemMs - 900) * (i / antes) : contagemMs + (CHOVE_MS * (i - antes)) / (total - antes)
    lancar(i, comeca, tela.w * espalha(i, 0.618), -RAIO * perto * escala, 60 * (espalha(i, 0.43) - 0.5), 240 * perto, RAIO * perto, 1150 * perto)
  }
  const noMonte = n(quantas.monte)
  const monte = Array.from({ length: noMonte }, (_, i): FichaNoMonte => {
    const cheio = (i + 1) / noMonte
    // Mais fichas no meio do que na beira, e o monte se abre conforme cresce.
    const lado = (espalha(i, 0.618) + espalha(i, 0.754) - 1) * (0.86 + 0.3 * cheio)
    return {
      em: Math.max(contagemMs, 500) * Math.pow(cheio, 0.85),
      x: bandeja.x + (lado * bandeja.w) / 2,
      y: bandeja.y - quantas.alto * forca * escala * cheio * (1 - lado * lado) + 5 * escala * espalha(i, 0.283),
      torta: 0.7 * (espalha(i, 0.549) - 0.5),
      cor: corDa(i),
    }
  })
  return { voos, monte, raioNoMonte: 13 * escala, acabaEm: Math.max(0, ...voos.map((voo) => saiDaTela(voo, tela.h)), ...monte.map(({ em }) => em)) }
}

/** Ela mandou a contagem acabar em `t`: o que viria da contagem não vem mais, o monte se completa num instante e o estouro final é agora. */
export function adiantarChuva(plano: PlanoDaChuva, contagemMs: number, t: number, altoDaTela: number): PlanoDaChuva {
  const pulo = contagemMs - t
  if (pulo <= 0) return plano
  const voos = plano.voos.flatMap((voo) => (voo.nasce <= t ? [voo] : voo.nasce < contagemMs ? [] : [{ ...voo, nasce: voo.nasce - pulo }]))
  const faltam = plano.monte.findIndex(({ em }) => em > t)
  const monte = plano.monte.map((ficha, i) => (faltam < 0 || i < faltam ? ficha : { ...ficha, em: t + 6 * (i - faltam) }))
  return { ...plano, voos, monte, acabaEm: Math.max(t, ...voos.map((voo) => saiDaTela(voo, altoDaTela)), ...monte.map(({ em }) => em)) }
}

/** Onde a ficha que voa está em `t`. `null` = ainda não nasceu, ou já saiu da tela. */
export function lugarDoVoo(voo: Voo, t: number, alto: number): { x: number; y: number; s: number } | null {
  const s = (t - voo.nasce) / 1000
  if (s < 0) return null
  const y = voo.y + voo.vy * s + (voo.cai * s * s) / 2
  return y > alto + voo.raio && voo.vy + voo.cai * s > 0 ? null : { x: voo.x + voo.vx * s, y, s }
}

/** Quanto falta para a ficha encostar no monte, em pixels acima do lugar dela. `null` = ainda não apareceu. */
export function alturaNoMonte({ em }: FichaNoMonte, t: number, raio: number): number | null {
  const falta = (em - t) / QUEDA_NO_MONTE_MS
  if (falta > 1) return null
  return falta <= 0 ? 0 : raio * 11 * (1 - (1 - falta) * (1 - falta))
}
