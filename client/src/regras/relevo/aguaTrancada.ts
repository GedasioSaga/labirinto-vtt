/**
 * A ÁGUA DE UMA FORMA TRANCADA: o rio e o lago do relevo são também uma água do mapa, que a ferramenta Água, o arrasto do conjunto e o Apagar
 * alcançam. O cadeado da forma (ou o do vulcão dela) segura o lugar e o desenho dela por qualquer caminho; a cor, o jeito e o som seguem livres. Puro.
 */
import type { Agua, MapData, RegionPoint } from '../../types/map'
import { estaTrancada } from './partesDoVulcao'

type ComRelevo = Pick<MapData, 'alturas'>

export const aguaTrancada = ({ alturas = [] }: ComRelevo, id: string): boolean =>
  alturas.some((andar) => andar.formas.some((f) => (f.tipo === 'rio' || f.tipo === 'lago') && f.agua === id && estaTrancada(andar, f.id)))

/** O que diz onde a água está e que desenho ela tem. `enchente`: a sala que inunda tira o lago do relevo. */
const DO_LUGAR = ['tipo', 'largura', 'anel', 'reto', 'piso', 'enchente'] as const satisfies readonly (keyof Agua)[] // `as const`: são nomes de campos, e não textos
const mesmosPontos = (a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean => a === b || (a.length === b.length && a.every((p, k) => p.x === b[k].x && p.y === b[k].y))

/** A água ficaria noutro lugar ou com outro desenho? */
export const saiDoLugar = (era: Agua, agua: Agua): boolean => !mesmosPontos(era.pontos, agua.pontos) || DO_LUGAR.some((k) => era[k] !== agua[k])

/** A água com o lugar e o desenho de `era`, e com o resto como ficou. */
function noLugarDe(era: Agua, agua: Agua): Agua {
  const { largura: _l, anel: _a, reto: _r, piso: _p, enchente: _e, areia: _ar, bancos: _b, ilhas: _i, ...cara } = agua
  const { largura, anel, reto, piso, enchente, areia, bancos, ilhas } = era
  return {
    ...cara, tipo: era.tipo, pontos: era.pontos,
    ...(largura === undefined ? {} : { largura }), ...(anel === undefined ? {} : { anel }), ...(reto === undefined ? {} : { reto }), ...(piso === undefined ? {} : { piso }),
    ...(enchente === undefined ? {} : { enchente }), ...(areia === undefined ? {} : { areia }), ...(bancos === undefined ? {} : { bancos }), ...(ilhas === undefined ? {} : { ilhas }),
  }
}

/** As águas de `depois`, com as trancadas que o passo levou ou apagou de volta ao lugar. Nenhuma saiu: a mesma lista. */
export function comAsTrancadasNoLugar(antes: Pick<MapData, 'alturas' | 'aguas'>, depois: Pick<MapData, 'alturas' | 'aguas'>): Agua[] | undefined {
  const agora = new Map((depois.aguas ?? []).map((a) => [a.id, a]))
  const voltam = new Map<string, Agua>()
  for (const era of antes.aguas ?? []) {
    const agua = agora.get(era.id)
    if (agua === era || (agua !== undefined && !saiDoLugar(era, agua)) || !aguaTrancada(depois, era.id)) continue
    voltam.set(era.id, agua === undefined ? era : noLugarDe(era, agua))
  }
  if (voltam.size === 0) return depois.aguas
  return [...(depois.aguas ?? []).map((a) => voltam.get(a.id) ?? a), ...[...voltam.values()].filter((a) => !agora.has(a.id))]
}
