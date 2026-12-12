/**
 * A corrente do modo girar (tirada de `fios.ts` na Fase 3 da arrumação): as
 * redes, as fontes de cada uma, o curto entre cores e as lâmpadas acesas. A tela
 * calcula a mesma que o host.
 *
 * Puro: sem React, sem rede.
 */
import type { PecaDeFio } from '../../tipos'
import { saidasDaPeca, SEM_COR, vizinho } from './grade'

export interface LigacaoComCorrente {
  de: number
  para: number
  /** A cor da corrente (o índice da cor; `SEM_COR` com as cores desligadas). */
  cor: number
  curto: boolean
}

export interface EnergiaDaPlaca {
  /** As ligações com corrente, da fonte para fora (a corrente corre assim). */
  ligacoes: LigacaoComCorrente[]
  /** As saídas com corrente que não chegam a nada: a casa e o lado. */
  soltas: { casa: number; lado: number; cor: number; curto: boolean }[]
  /** As casas com corrente e a cor dela. */
  corrente: Map<number, { cor: number; curto: boolean }>
  /** As lâmpadas (índice da peça) e as acesas. */
  lampadas: number[]
  acesas: number[]
  /** As fontes (índice da peça) numa rede em curto. */
  emCurto: number[]
}

type PecaNaRegra = Pick<PecaDeFio, 'forma' | 'casa' | 'giro' | 'cor'>

/**
 * A corrente da placa: as redes (casas ligadas pelas saídas das duas), as que
 * têm fonte e, com as cores, as que têm fontes de duas cores (curto). A lâmpada
 * acende na rede com fonte, sem curto e, com as cores, da cor dela.
 */
export function energiaDaPlaca(lado: number, pecas: readonly PecaNaRegra[], cores: boolean): EnergiaDaPlaca {
  const total = lado * lado
  const saidas = new Array<number>(total).fill(0)
  const naCasa = new Array<number>(total).fill(-1)
  pecas.forEach((peca, i) => {
    if (peca.casa < 0 || peca.casa >= total) return
    saidas[peca.casa] = saidasDaPeca(peca)
    naCasa[peca.casa] = i
  })
  const liga = (casa: number, direcao: number): number | null => {
    if (((saidas[casa] ?? 0) & (1 << direcao)) === 0) return null
    const outra = vizinho(casa, lado, direcao)
    return outra !== null && ((saidas[outra] ?? 0) & (1 << ((direcao + 2) % 4))) !== 0 ? outra : null
  }
  // As redes: o que se liga, a partir de cada casa com saída ainda não vista.
  const rede = new Array<number>(total).fill(-1)
  const fontesDaRede: number[][] = []
  for (let inicio = 0; inicio < total; inicio++) {
    if (rede[inicio] !== -1 || (saidas[inicio] ?? 0) === 0) continue
    const r = fontesDaRede.length
    fontesDaRede.push([])
    const fila = [inicio]
    rede[inicio] = r
    for (let casa = fila.shift(); casa !== undefined; casa = fila.shift()) {
      if (pecas[naCasa[casa] ?? -1]?.forma === 'fonte') fontesDaRede[r]?.push(casa)
      for (let direcao = 0; direcao < 4; direcao++) {
        const outra = liga(casa, direcao)
        if (outra !== null && rede[outra] === -1) {
          rede[outra] = r
          fila.push(outra)
        }
      }
    }
  }
  const energia: EnergiaDaPlaca = { ligacoes: [], soltas: [], corrente: new Map(), lampadas: [], acesas: [], emCurto: [] }
  const corDaRede = fontesDaRede.map((fontes) => {
    const cs = new Set(fontes.map((casa) => (cores ? (pecas[naCasa[casa] ?? -1]?.cor ?? 0) : SEM_COR)))
    return { tem: fontes.length > 0, curto: cs.size > 1, cor: cs.size === 1 ? ([...cs][0] ?? SEM_COR) : SEM_COR }
  })
  // A corrente sai de todas as fontes da rede ao mesmo tempo: cada ligação, orientada da fonte para fora.
  const vistas = new Set<number>()
  fontesDaRede.forEach((fontes, r) => {
    const info = corDaRede[r]
    if (info === undefined || !info.tem) return
    const visitadas = new Set<number>(fontes)
    const fila = [...fontes]
    for (let casa = fila.shift(); casa !== undefined; casa = fila.shift()) {
      energia.corrente.set(casa, { cor: info.cor, curto: info.curto })
      for (let direcao = 0; direcao < 4; direcao++) {
        if (((saidas[casa] ?? 0) & (1 << direcao)) === 0) continue
        const outra = liga(casa, direcao)
        if (outra === null) {
          energia.soltas.push({ casa, lado: direcao, cor: info.cor, curto: info.curto })
          continue
        }
        const chave = Math.min(casa, outra) * total + Math.max(casa, outra)
        if (!vistas.has(chave)) {
          vistas.add(chave)
          energia.ligacoes.push({ de: casa, para: outra, cor: info.cor, curto: info.curto })
        }
        if (!visitadas.has(outra)) {
          visitadas.add(outra)
          fila.push(outra)
        }
      }
    }
    if (info.curto) for (const casa of fontes) energia.emCurto.push(naCasa[casa] ?? -1)
  })
  pecas.forEach((peca, i) => {
    if (peca.forma !== 'destino') return
    energia.lampadas.push(i)
    const info = corDaRede[rede[peca.casa] ?? -1]
    if (info !== undefined && info.tem && !info.curto && (!cores || info.cor === peca.cor)) energia.acesas.push(i)
  })
  return energia
}

/** Todas as lâmpadas acesas (e há pelo menos uma). */
export function todasAcesas(energia: Pick<EnergiaDaPlaca, 'lampadas' | 'acesas'>): boolean {
  return energia.lampadas.length > 0 && energia.acesas.length === energia.lampadas.length
}
