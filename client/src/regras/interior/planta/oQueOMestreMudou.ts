import type { MapData, Prop, Region, Wall } from '../../../types/map'
import { objetosDoComodo } from '../citados'
import { assinaturaDaParede } from './paredes'

/*
 * O QUE O MESTRE MUDOU NA PLANTA (24/12/2026): a parede arrastada, a porta trancada ou secreta, a porta nova numa parede
 * da planta e o móvel tirado do lugar. Trocar de planta desfaz isso, e a tela diz quanto antes; "Tirar a planta" deixa
 * tudo isso na casa. O que ele pôs por conta própria não leva a marca da planta e nunca sai.
 */

/** Quanto um móvel anda, em px, sem contar como mexido. */
const NO_LUGAR_PX = 1

/** A parede ainda é como a planta a pôs: a assinatura confere (abrir a porta e repintar não contam). */
const comoAPlantaPos = (w: Wall): boolean => w.planta !== undefined && assinaturaDaParede(w) === w.planta.assinatura

/** A parede leva uma escolha do mestre que se vê sem a assinatura: a trava, a invisível, a porta com chave ou secreta. */
const comEscolhaDoMestre = (w: Wall): boolean => w.locked === true || w.hidden === true || w.door?.locked === true || w.door?.secret === true

/**
 * As paredes da planta que o mestre mudou. A assinatura guarda o lugar da parede: na casa movida ou copiada inteira
 * nenhuma confere, e ali só conta a que leva uma escolha dele.
 */
export function paredesMudadas(walls: readonly Wall[], salaId: string): Wall[] {
  const daCasa = walls.filter((w) => w.planta?.casa === salaId)
  const andouInteira = daCasa.length > 1 && !daCasa.some(comoAPlantaPos)
  return daCasa.filter((w) => (andouInteira ? comEscolhaDoMestre(w) : !comoAPlantaPos(w)))
}

/** O passo que mais móveis deram desde a planta: a casa arrastada leva todos. `null` = sem um passo da maioria (a casa girou). */
function passoDaCasa(passos: readonly { readonly dx: number; readonly dy: number }[]): { readonly dx: number; readonly dy: number } | null {
  const contagem = new Map<string, number>()
  let melhor: { readonly dx: number; readonly dy: number } | null = null
  let n = 0
  for (const p of passos) {
    const chave = `${Math.round(p.dx)},${Math.round(p.dy)}`
    const vezes = (contagem.get(chave) ?? 0) + 1
    contagem.set(chave, vezes)
    if (vezes > n) {
      n = vezes
      melhor = p
    }
  }
  return n * 2 > passos.length ? melhor : null
}

/** Os móveis da planta que o mestre arrastou ou girou, dentro da casa. O estado da sala também os tira do lugar, e não conta. */
export function moveisMexidos(map: Pick<MapData, 'regions' | 'props'>, sala: Region): Prop[] {
  if (sala.estadoDoInterior !== undefined) return []
  const comLugar = objetosDoComodo(map, sala).flatMap((p) => (p.planta?.casa === sala.id && p.planta.posto !== undefined ? [{ p, posto: p.planta.posto }] : []))
  const casa = passoDaCasa(comLugar.map(({ p, posto }) => ({ dx: p.x - posto.x, dy: p.y - posto.y })))
  if (casa === null) return []
  return comLugar
    .filter(({ p, posto }) => Math.abs(p.x - posto.x - casa.dx) > NO_LUGAR_PX || Math.abs(p.y - posto.y - casa.dy) > NO_LUGAR_PX || (p.rotation ?? 0) !== posto.giro)
    .map(({ p }) => p)
}

/** As mudanças por tipo, para a pergunta da tela. */
export interface MudancasNaPlanta {
  readonly paredes: number
  readonly portasSecretas: number
  readonly portasTrancadas: number
  readonly portas: number
  readonly moveis: number
}

/** A parede partida por uma porta nova são três pedaços com a mesma assinatura de origem: uma mudança só. */
export function contarMudancas(paredes: readonly Wall[], moveis: number): MudancasNaPlanta {
  const porOrigem = new Map<string, Wall[]>()
  for (const w of paredes) {
    const origem = w.planta?.assinatura ?? w.id
    porOrigem.set(origem, [...(porOrigem.get(origem) ?? []), w])
  }
  const conta = { paredes: 0, portasSecretas: 0, portasTrancadas: 0, portas: 0 }
  for (const pedacos of porOrigem.values()) {
    if (pedacos.some((w) => w.door?.secret === true)) conta.portasSecretas += 1
    else if (pedacos.some((w) => w.door?.locked === true)) conta.portasTrancadas += 1
    else if (pedacos.some((w) => w.door !== null)) conta.portas += 1
    else conta.paredes += 1
  }
  return { ...conta, moveis }
}

export const quantasMudancas = (m: MudancasNaPlanta): number => m.paredes + m.portasSecretas + m.portasTrancadas + m.portas + m.moveis
