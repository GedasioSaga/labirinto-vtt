import type { Ponto } from './posicoesDaTeia'
import type { Fluxo } from './tipos'

/**
 * ONDE CADA CAIXA DO FLUXO FICA, sem tela: de cima para baixo, na ordem em que
 * as coisas acontecem, com as escolhas lado a lado. Sem sorteio: o mesmo fluxo
 * dá sempre o mesmo desenho, e ninguém cobre ninguém.
 */

export const TAMANHO_DA_CAIXA = { w: 216, h: 88 } as const
/** De uma caixa à vizinha: de lado cabe o ar; para baixo cabe a seta com o que está escrito nela. */
export const PASSO_DO_FLUXO = { x: TAMANHO_DA_CAIXA.w + 44, y: TAMANHO_DA_CAIXA.h + 78 } as const
/** Ar entre duas histórias que não se ligam. */
const ENTRE_GRUPOS = 90
const VOLTAS = 6

/** As duas caixas se cobrem (ou ficam coladas)? */
export function cobreCaixa(a: Ponto, b: Ponto, folga = 14): boolean {
  return Math.abs(a.x - b.x) < TAMANHO_DA_CAIXA.w + folga && Math.abs(a.y - b.y) < TAMANHO_DA_CAIXA.h + folga
}

const media = (valores: readonly number[]): number => valores.reduce((soma, valor) => soma + valor, 0) / valores.length

/** Os lugares mais perto do que cada um quer, na mesma ordem e sem ninguém chegar a menos de `passo` do vizinho. */
function semCobrir(querem: readonly number[], passo: number): number[] {
  const blocos: { soma: number; quantos: number }[] = []
  querem.forEach((valor, indice) => {
    let bloco = { soma: valor - indice * passo, quantos: 1 }
    for (let antes = blocos.at(-1); antes !== undefined && antes.soma / antes.quantos > bloco.soma / bloco.quantos; antes = blocos.at(-1)) {
      bloco = { soma: antes.soma + bloco.soma, quantos: antes.quantos + bloco.quantos }
      blocos.pop()
    }
    blocos.push(bloco)
  })
  return blocos.flatMap(({ soma, quantos }) => Array.from({ length: quantos }, () => soma / quantos)).map((valor, indice) => valor + indice * passo)
}

/** Um grupo de caixas ligadas entre si: cada uma na sua fileira, com o meio da primeira fileira em zero. */
function arrumarGrupo(grupo: readonly string[], saidas: ReadonlyMap<string, readonly string[]>, entradas: ReadonlyMap<string, readonly string[]>): Map<string, Ponto> {
  // A volta ("voltaram à taverna") não conta para a fileira: senão o começo descia para depois do fim.
  const desce = new Map<string, string[]>(grupo.map((id) => [id, []]))
  const sobe = new Map<string, string[]>(grupo.map((id) => [id, []]))
  const estado = new Map<string, 'aberta' | 'fechada'>()
  const ordem: string[] = []
  const visitar = (inicio: string) => {
    const pilha: { id: string; vez: number }[] = [{ id: inicio, vez: 0 }]
    estado.set(inicio, 'aberta')
    for (let topo = pilha.at(-1); topo !== undefined; topo = pilha.at(-1)) {
      const para = saidas.get(topo.id)?.[topo.vez]
      topo.vez += 1
      if (para === undefined) {
        estado.set(topo.id, 'fechada')
        ordem.push(topo.id)
        pilha.pop()
      } else if (estado.get(para) !== 'aberta') {
        desce.get(topo.id)?.push(para)
        sobe.get(para)?.push(topo.id)
        if (!estado.has(para)) {
          estado.set(para, 'aberta')
          pilha.push({ id: para, vez: 0 })
        }
      }
    }
  }
  for (const id of [...grupo.filter((id) => (entradas.get(id) ?? []).length === 0), ...grupo]) if (!estado.has(id)) visitar(id)

  const fileiraDe = new Map<string, number>()
  const fileiras: string[][] = []
  for (const id of ordem.reverse()) {
    const fileira = Math.max(-1, ...(sobe.get(id) ?? []).map((de) => fileiraDe.get(de) ?? 0)) + 1
    fileiraDe.set(id, fileira)
    fileiras[fileira] = [...(fileiras[fileira] ?? []), id]
  }

  // A ordem dentro da fileira: cada uma perto do meio de quem se liga a ela, para as setas não se cruzarem.
  const x = new Map<string, number>()
  for (const fileira of fileiras) fileira.forEach((id, indice) => x.set(id, indice))
  const passar = (vizinhas: ReadonlyMap<string, readonly string[]>, daVez: readonly string[][], porOrdem: boolean) => {
    for (const fileira of daVez) {
      const quer = new Map(fileira.map((id, indice) => [id, (vizinhas.get(id) ?? []).length === 0 ? (x.get(id) ?? indice) : media((vizinhas.get(id) ?? []).map((outra) => x.get(outra) ?? 0))]))
      if (porOrdem) {
        fileira.sort((a, b) => (quer.get(a) ?? 0) - (quer.get(b) ?? 0))
        fileira.forEach((id, indice) => x.set(id, indice - (fileira.length - 1) / 2))
      } else semCobrir(fileira.map((id) => quer.get(id) ?? 0), PASSO_DO_FLUXO.x).forEach((valor, indice) => x.set(fileira[indice] ?? '', valor))
    }
  }
  const deBaixo = [...fileiras].reverse()
  for (let volta = 0; volta < VOLTAS; volta += 1) {
    passar(sobe, fileiras, true)
    passar(desce, deBaixo, true)
  }
  for (const fileira of fileiras) fileira.forEach((id, indice) => x.set(id, (indice - (fileira.length - 1) / 2) * PASSO_DO_FLUXO.x))
  for (let volta = 0; volta < VOLTAS; volta += 1) {
    passar(sobe, fileiras, false)
    passar(desce, deBaixo, false)
  }
  return new Map(grupo.map((id) => [id, { x: x.get(id) ?? 0, y: (fileiraDe.get(id) ?? 0) * PASSO_DO_FLUXO.y }]))
}

/** O lugar de todas as caixas. As que não se ligam a nada ficam ao lado, cada história com a sua coluna. */
export function arrumarFluxo({ caixas, setas }: Pick<Fluxo, 'caixas' | 'setas'>): Map<string, Ponto> {
  const saidas = new Map<string, string[]>(caixas.map((caixa) => [caixa.id, []]))
  const entradas = new Map<string, string[]>(caixas.map((caixa) => [caixa.id, []]))
  for (const { de, para } of setas) {
    if (!saidas.has(para) || !entradas.has(de)) continue
    saidas.get(de)?.push(para)
    entradas.get(para)?.push(de)
  }
  const lugares = new Map<string, Ponto>()
  let direita = 0
  for (const { id: primeira } of caixas) {
    if (lugares.has(primeira)) continue
    const grupo = new Set([primeira])
    for (const id of grupo) for (const outra of [...(saidas.get(id) ?? []), ...(entradas.get(id) ?? [])]) grupo.add(outra)
    // Na ordem da lista, e não na da busca: é a ordem em que o mestre as criou.
    const doGrupo = arrumarGrupo(caixas.flatMap(({ id }) => (grupo.has(id) ? [id] : [])), saidas, entradas)
    const esquerda = Math.min(...[...doGrupo.values()].map((ponto) => ponto.x))
    let fim = direita
    for (const [id, { x, y }] of doGrupo) {
      const lugar = { x: Math.round(x - esquerda + direita), y }
      fim = Math.max(fim, lugar.x)
      lugares.set(id, lugar)
    }
    direita = fim + TAMANHO_DA_CAIXA.w + ENTRE_GRUPOS
  }
  return lugares
}

/** Onde nasce a caixa que vem depois de `de`: embaixo dela, na vaga livre mais perto. */
export function lugarDaSeguinte({ caixas }: Pick<Fluxo, 'caixas'>, de: Ponto): Ponto {
  for (let baixo = 1; baixo <= caixas.length + 1; baixo += 1) {
    for (let lado = 0; lado <= 4; lado += 1) {
      for (const sinal of lado === 0 ? [1] : [1, -1]) {
        const vaga = { x: de.x + sinal * lado * PASSO_DO_FLUXO.x, y: de.y + baixo * PASSO_DO_FLUXO.y }
        if (!caixas.some((outra) => cobreCaixa(outra, vaga))) return vaga
      }
    }
  }
  return { x: de.x, y: de.y + PASSO_DO_FLUXO.y }
}

/** A vaga livre mais perto do ponto (a caixa posta com um clique, sem dizer onde). */
export function vagaPerto({ caixas }: Pick<Fluxo, 'caixas'>, ponto: Ponto): Ponto {
  return caixas.some((outra) => cobreCaixa(outra, ponto)) ? lugarDaSeguinte({ caixas }, ponto) : ponto
}
