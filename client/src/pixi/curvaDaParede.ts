import type { Trecho } from './encontrosDaParede'

/**
 * A PAREDE CURVA COM TEXTURA (31/12/2026): os pedaços ligados em dobra suave dividem a mesma régua, e os blocos correm pela curva como correm por
 * uma reta. Sem ela cada pedaço teria os seus, com uma emenda atravessando a parede em cada dobra. Função pura, em cima dos encontros
 * (`encontrosDaParede.ts`), que fazem o corte de cada pedaço na bissetriz.
 */

/** Uma ponta de um trecho: a da origem (0) ou a do fim (1). */
export interface PontaDoTrecho {
  readonly t: Trecho
  readonly fim: 0 | 1
}

/** O lugar de um pedaço na curva: a régua é da curva inteira, com o zero no começo do pedaço que serve de âncora. */
export interface NaCurva {
  /** Onde o pedaço começa na régua. */
  readonly s0: number
  /** As pontas da curva na régua, e se cada uma acaba solta. */
  readonly de: number
  readonly ate: number
  readonly deSolta: boolean
  readonly ateSolta: boolean
  /** A curva segue antes e depois deste pedaço? */
  readonly continua: readonly [boolean, boolean]
  /** De onde sai o sorteio dos blocos. */
  readonly ancora: { readonly x: number; readonly y: number }
}

export interface PedacoNaCurva {
  /** O pedaço no sentido da curva, que pode ser o contrário do sentido dele. */
  readonly trecho: Trecho
  readonly naCurva: NaCurva
}

function virado(t: Trecho): Trecho {
  return { ...t, ax: t.ax + t.dx * t.comp, ay: t.ay + t.dy * t.comp, dx: -t.dx, dy: -t.dy, pontas: [t.pontas[1], t.pontas[0]] }
}

/**
 * O número que escolhe a âncora: sai do lugar do pedaço, então é o mesmo para o mestre e para a jogadora. Ela descobre a curva aos poucos, e com a
 * âncora no menor número os blocos que ela já viu quase nunca mudam de lugar quando aparece mais um pedaço.
 */
function numeroDoLugar(t: Trecho): number {
  const x = Math.round((t.ax + (t.dx * t.comp) / 2) * 4)
  const y = Math.round((t.ay + (t.dy * t.comp) / 2) * 4)
  return (Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b)) >>> 0
}

/** Os trechos que estão numa curva, com o lugar de cada um. Os outros ficam de fora do mapa. */
export function trechosDasCurvas(suaves: readonly (readonly [PontaDoTrecho, PontaDoTrecho])[]): Map<Trecho, PedacoNaCurva> {
  const vizinhos = new Map<Trecho, [PontaDoTrecho | null, PontaDoTrecho | null]>()
  for (const [a, b] of suaves) {
    for (const [de, para] of [[a, b], [b, a]] as const) {
      const lados = vizinhos.get(de.t) ?? [null, null]
      lados[de.fim] = para
      vizinhos.set(de.t, lados)
    }
  }
  const out = new Map<Trecho, PedacoNaCurva>()
  const vistos = new Set<Trecho>()
  for (const inicio of vizinhos.keys()) {
    if (vistos.has(inicio)) continue
    // A curva inteira, da ponta de trás à da frente, no sentido do primeiro trecho achado.
    const andar = (saida: 0 | 1): PontaDoTrecho[] => {
      const achados: PontaDoTrecho[] = []
      let atual: PontaDoTrecho | null = vizinhos.get(inicio)?.[saida] ?? null
      while (atual !== null && !vistos.has(atual.t) && atual.t !== inicio) {
        vistos.add(atual.t)
        achados.push(atual)
        atual = vizinhos.get(atual.t)?.[atual.fim === 0 ? 1 : 0] ?? null
      }
      return achados
    }
    const frente = andar(1).map(({ t, fim }) => ({ t, aFavor: fim === 0 }))
    const tras = andar(0).map(({ t, fim }) => ({ t, aFavor: fim === 1 })).reverse()
    vistos.add(inicio)
    let fila = [...tras, { t: inicio, aFavor: true }, ...frente]
    const menor = fila.reduce((melhor, item) => (numeroDoLugar(item.t) < numeroDoLugar(melhor.t) ? item : melhor))
    // O sentido da curva é o da âncora.
    if (!menor.aFavor) fila = fila.reverse().map(({ t, aFavor }) => ({ t, aFavor: !aFavor }))
    const iAncora = fila.findIndex(({ t }) => t === menor.t)
    const antes = fila.slice(0, iAncora).reduce((soma, { t }) => soma + t.comp, 0)
    const total = fila.reduce((soma, { t }) => soma + t.comp, 0)
    const trechos = fila.map(({ t, aFavor }) => (aFavor ? t : virado(t)))
    let s0 = -antes
    trechos.forEach((trecho, i) => {
      out.set(fila[i].t, {
        trecho,
        naCurva: {
          s0,
          de: -antes,
          ate: total - antes,
          deSolta: trechos[0].pontas[0].tipo === 'solta',
          ateSolta: trechos[trechos.length - 1].pontas[1].tipo === 'solta',
          continua: [i > 0, i < trechos.length - 1],
          ancora: { x: menor.t.ax, y: menor.t.ay },
        },
      })
      s0 += trecho.comp
    })
  }
  return out
}
