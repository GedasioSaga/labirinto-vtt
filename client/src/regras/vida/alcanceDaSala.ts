import type { DoorState, MapData, RegionPoint, Wall } from '../../types/map'
import { distanciaAoTraco } from '../../lib/caminhamento/malha'
import { segmentsIntersect } from '../../lib/collision'
import { mapaDoPiso } from '../../lib/pisos'
import { dentroDaSala, salaDaVida, type SalaDaVida } from '../../lib/vida/sala'
import { CORPO_DO_FIGURANTE, type Ponto } from '../../lib/vida/tipos'

/*
 * O ALCANCE DA SALA (Cidade viva, parte 5, 18/12/2026; a busca veio de `assentos.ts`, onde servia só à chegada do
 * assento). Regra pura: o que se alcança a pé dentro de uma sala, com as portas como estão (fechada ou trancada é
 * barreira, como no passo da gente, `lib/vida/sala.ts`).
 * - `chega`: o ponto livre ligado a uma porta do contorno da sala (sem porta, ao maior pedaço livre). É onde o figurante
 *   NASCE e onde fica a chegada de todo assento (`assentosDaSala`).
 * - `pedacos` e `seAlcancam`: as partes ligadas da sala. Quem está num quarto de porta fechada só escolhe destino e
 *   assento no pedaço dele (`lib/vida/gente/`).
 * Na sala sem porta interna, o pedaço da porta é a sala inteira menos os cantos cercados: nada muda para ela.
 */

/** O passo da busca (casas): a rede de pontos da sala. */
export const PASSO_DA_BUSCA_CASAS = 0.5

/**
 * O teto de pontos da busca: 40 mil é a sala de 100x100 casas no passo de meia casa. Acima disso o passo cresce, e a
 * busca fica mais rígida (corredor estreito pode não contar), nunca mais frouxa.
 */
const TETO_DE_PONTOS_DA_BUSCA = 40_000

/** O que a busca da sala sabe responder. */
export interface AlcanceDaSala {
  /** Na sala e a um corpo de toda barreira (parede, porta fechada, objeto que barra). */
  livre(p: Ponto): boolean
  /** Livre e ligado a uma porta do contorno sem cruzar barreira (sala sem porta: ao maior pedaço livre). */
  chega(p: Ponto): boolean
  /**
   * Os pedaços (as partes ligadas da rede) que o ponto alcança em linha reta, sem repetir. Vazio = o ponto não fica
   * perto de nenhum ponto livre da rede (encostado na parede, fora da sala): não se sabe o que ele alcança.
   */
  pedacos(p: Ponto): readonly number[]
  /**
   * A DISTÂNCIA A PÉ (px) de `de` a cada ponto, pela rede (em degraus de 4 vizinhos: serve para comparar, não para
   * medir; a diagonal conta como dois degraus). `Infinity` = não se alcança ou não se sabe. A busca roda na 1ª pergunta e serve às seguintes.
   */
  aPe(de: Ponto): (p: Ponto) => number
}

/** Dois pontos se alcançam a pé: algum pedaço de um é pedaço do outro. Vazio de qualquer lado = não. */
export function seAlcancam(a: readonly number[], b: readonly number[]): boolean {
  return a.some((x) => b.includes(x))
}

/** A menor distância do ponto ao contorno da sala. */
function longeDoContorno(pontos: readonly RegionPoint[], p: Ponto): number {
  let menor = Number.POSITIVE_INFINITY
  pontos.forEach((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    menor = Math.min(menor, distanciaAoTraco(p.x, p.y, a.x, a.y, b.x, b.y))
  })
  return menor
}

/** Até quantas casas do contorno a porta conta como da sala, e as distâncias (casas) em que se procura o ponto de entrar. */
const PORTA_NO_CONTORNO_CASAS = 0.25
const PARA_DENTRO_DA_PORTA_CASAS: readonly number[] = [0.5, 0.75, 1]

/**
 * O ponto livre logo para dentro de cada porta no contorno da sala (a secreta também: ela também dá na sala). `serve` deixa
 * só as portas que quem pergunta quer (`gente/beira.ts`: ninguém sai de uma porta secreta à vista do jogador).
 */
export function sementesDasPortas(map: MapData, s: SalaDaVida, livre: (p: Ponto) => boolean, serve: (porta: DoorState) => boolean = () => true): Ponto[] {
  const g = s.grid
  const out: Ponto[] = []
  const portas: readonly Wall[] = mapaDoPiso(map, s.piso).walls.filter((w) => w.door !== null && serve(w.door))
  for (const w of portas) {
    const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (comprimento < 1e-9 || longeDoContorno(s.sala.points, meio) > PORTA_NO_CONTORNO_CASAS * g) continue
    const normal = { x: -(w.y2 - w.y1) / comprimento, y: (w.x2 - w.x1) / comprimento }
    const achado = PARA_DENTRO_DA_PORTA_CASAS.flatMap((d) => [1, -1].map((lado) => ({ x: meio.x + normal.x * lado * d * g, y: meio.y + normal.y * lado * d * g }))).find(livre)
    if (achado !== undefined) out.push(achado)
  }
  return out
}

/**
 * A BUSCA DA SALA: uma rede de pontos a cada `passo` px na caixa da sala; um ponto vale se está livre, e dois vizinhos se
 * ligam se a reta entre eles não cruza barreira. Cada parte ligada da rede é um PEDAÇO (numerado a partir de 1). Os
 * pedaços da porta são os que têm o ponto livre logo para dentro de uma porta do contorno; sala sem porta fica com o
 * maior pedaço. As barreiras ficam em baldes de uma casa, então a sala grande não paga por parede longe. É mais rígida
 * que a malha do motor (`lib/caminhamento/`): o que ela liga, o figurante alcança. Ela não usa a malha do motor porque
 * aquela cobre o mapa inteiro e mora no cache da agenda (estado do app); esta fica na caixa da sala e não guarda nada.
 */
export function alcanceDaSala(map: MapData, s: SalaDaVida, corpo: number, passoPedido: number): AlcanceDaSala {
  const g = s.grid
  const xs = s.sala.points.map((p) => p.x)
  const ys = s.sala.points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  // Os baldes: casas inteiras da caixa da sala, com uma de folga em volta (a parede da borda cai nela).
  const colunasDoBalde = Math.ceil((Math.max(...xs) - x0) / g) + 3
  const linhasDoBalde = Math.ceil((Math.max(...ys) - y0) / g) + 3
  const colunaDoBalde = (x: number): number => Math.max(0, Math.min(colunasDoBalde - 1, Math.floor((x - x0) / g) + 1))
  const linhaDoBalde = (y: number): number => Math.max(0, Math.min(linhasDoBalde - 1, Math.floor((y - y0) / g) + 1))
  const baldes = new Map<number, number[]>()
  s.barreiras.forEach((w, i) => {
    for (let l = linhaDoBalde(Math.min(w.y1, w.y2) - corpo); l <= linhaDoBalde(Math.max(w.y1, w.y2) + corpo); l += 1)
      for (let c = colunaDoBalde(Math.min(w.x1, w.x2) - corpo); c <= colunaDoBalde(Math.max(w.x1, w.x2) + corpo); c += 1) {
        const k = l * colunasDoBalde + c
        const lista = baldes.get(k)
        if (lista === undefined) baldes.set(k, [i])
        else lista.push(i)
      }
  })
  /** As barreiras dos baldes da caixa de `a` a `b` (pode repetir: só se pergunta se alguma serve). */
  const barreirasEntre = (a: Ponto, b: Ponto): Wall[] => {
    const out: Wall[] = []
    for (let l = linhaDoBalde(Math.min(a.y, b.y)); l <= linhaDoBalde(Math.max(a.y, b.y)); l += 1)
      for (let c = colunaDoBalde(Math.min(a.x, b.x)); c <= colunaDoBalde(Math.max(a.x, b.x)); c += 1)
        for (const i of baldes.get(l * colunasDoBalde + c) ?? []) out.push(s.barreiras[i])
    return out
  }
  const livre = (p: Ponto): boolean => dentroDaSala(s, p) && barreirasEntre(p, p).every((w) => distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) >= corpo)
  const cruza = (a: Ponto, b: Ponto): boolean => barreirasEntre(a, b).some((w) => segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))

  const largura = Math.max(...xs) - x0
  const altura = Math.max(...ys) - y0
  // A sala enorme (o bairro sem teto com bancos de praça) alarga o passo até caber no teto de pontos.
  const passo = Math.max(passoPedido, Math.sqrt((largura * altura) / TETO_DE_PONTOS_DA_BUSCA))
  const nx = Math.max(1, Math.ceil(largura / passo))
  const ny = Math.max(1, Math.ceil(altura / passo))
  const pontoDoNo = (i: number): Ponto => ({ x: x0 + ((i % nx) + 0.5) * passo, y: y0 + (Math.floor(i / nx) + 0.5) * passo })
  const noLivre = new Uint8Array(nx * ny)
  for (let i = 0; i < noLivre.length; i += 1) noLivre[i] = livre(pontoDoNo(i)) ? 1 : 0
  /** Os nós livres em volta de `p` (o dele e os oito vizinhos) que a reta de `p` alcança. */
  const nosEmVolta = (p: Ponto): number[] => {
    const ci = Math.floor((p.x - x0) / passo)
    const li = Math.floor((p.y - y0) / passo)
    const out: number[] = []
    for (let l = li - 1; l <= li + 1; l += 1)
      for (let c = ci - 1; c <= ci + 1; c += 1) {
        if (c < 0 || l < 0 || c >= nx || l >= ny) continue
        const i = l * nx + c
        if (noLivre[i] === 1 && !cruza(p, pontoDoNo(i))) out.push(i)
      }
    return out
  }

  // As ligações da rede, conferidas uma vez: o nó livre com o da direita (bit 1) e com o de baixo (bit 2).
  const ligacao = new Uint8Array(nx * ny)
  for (let i = 0; i < ligacao.length; i += 1) {
    if (noLivre[i] === 0) continue
    const p = pontoDoNo(i)
    if (i % nx < nx - 1 && noLivre[i + 1] === 1 && !cruza(p, pontoDoNo(i + 1))) ligacao[i] |= 1
    if (i + nx < nx * ny && noLivre[i + nx] === 1 && !cruza(p, pontoDoNo(i + nx))) ligacao[i] |= 2
  }
  /** Os vizinhos ligados a `i` (esquerda, direita, cima, baixo; -1 = sem ligação). */
  const ligados = (i: number): readonly number[] => [
    i % nx > 0 && (ligacao[i - 1] & 1) !== 0 ? i - 1 : -1,
    (ligacao[i] & 1) !== 0 ? i + 1 : -1,
    i >= nx && (ligacao[i - nx] & 2) !== 0 ? i - nx : -1,
    (ligacao[i] & 2) !== 0 ? i + nx : -1,
  ]

  // Os pedaços: cada nó livre ganha o número da parte ligada dele (0 = nó que não é livre).
  const pedacoDoNo = new Int32Array(nx * ny)
  const fila = new Int32Array(nx * ny)
  const espalhar = (inicio: number, pedaco: number): number => {
    pedacoDoNo[inicio] = pedaco
    fila[0] = inicio
    let fim = 1
    for (let k = 0; k < fim; k += 1) {
      for (const j of ligados(fila[k])) {
        if (j < 0 || pedacoDoNo[j] !== 0) continue
        pedacoDoNo[j] = pedaco
        fila[fim++] = j
      }
    }
    return fim
  }
  let maior = { pedaco: 0, tamanho: 0 }
  let proximo = 1
  for (let i = 0; i < noLivre.length; i += 1) {
    if (noLivre[i] === 0 || pedacoDoNo[i] !== 0) continue
    const tamanho = espalhar(i, proximo)
    if (tamanho > maior.tamanho) maior = { pedaco: proximo, tamanho }
    proximo += 1
  }
  const pedacos = (p: Ponto): number[] => [...new Set(nosEmVolta(p).map((i) => pedacoDoNo[i]))]

  const daPorta = new Set(sementesDasPortas(map, s, livre).flatMap(pedacos))
  // Sem porta: o maior pedaço livre da sala.
  if (daPorta.size === 0 && maior.pedaco > 0) daPorta.add(maior.pedaco)
  /** Degraus de `de` a cada nó pela rede (a busca em largura; -1 = não chega), feita só quando perguntam. */
  const aPe = (de: Ponto): ((p: Ponto) => number) => {
    let degraus: Int32Array | null = null
    const medir = (): Int32Array => {
      const d = new Int32Array(nx * ny).fill(-1)
      const busca = new Int32Array(nx * ny)
      let fim = 0
      for (const i of nosEmVolta(de)) {
        d[i] = 0
        busca[fim++] = i
      }
      for (let k = 0; k < fim; k += 1)
        for (const j of ligados(busca[k])) {
          if (j < 0 || d[j] !== -1) continue
          d[j] = d[busca[k]] + 1
          busca[fim++] = j
        }
      return d
    }
    return (p) => {
      degraus ??= medir()
      const feitos = degraus
      let menor = Number.POSITIVE_INFINITY
      for (const i of nosEmVolta(p)) if (feitos[i] >= 0) menor = Math.min(menor, feitos[i] * passo)
      return menor
    }
  }
  return { livre, chega: (p) => livre(p) && pedacos(p).some((x) => daPorta.has(x)), pedacos, aPe }
}

/**
 * O alcance da sala `salaId` para o corpo `corpoCasas` (ausente = o do figurante) no passo da busca de fábrica; `null`
 * se a sala não existe ou não é Sala.
 */
export function alcanceDaSalaPorId(map: MapData, salaId: string, corpoCasas: number = CORPO_DO_FIGURANTE): AlcanceDaSala | null {
  const s = salaDaVida(map, salaId)
  if (s === null) return null
  // A rua pintada já traz a busca dela, pelas casas (`regras/populacao/rua/ruaViva.ts`).
  if (s.rua !== undefined && corpoCasas === CORPO_DO_FIGURANTE) return s.rua.alcance
  return alcanceDaSala(map, s, corpoCasas * s.grid, Math.max(1, PASSO_DA_BUSCA_CASAS * s.grid))
}
