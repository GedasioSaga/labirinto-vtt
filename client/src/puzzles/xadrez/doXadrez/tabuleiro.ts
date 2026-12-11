/**
 * O TABULEIRO EM NÚMEROS do xadrez com regras: montar e desmontar, os destinos
 * de cada peça, o xeque, o lance aplicado e os lances legais (das brancas, das
 * pretas e das sentinelas).
 * Tirado de `xadrez/xadrez.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`);
 * o `xadrez.ts` reexporta o que exportava: quem chama não muda.
 */
import type { MarcaDoXadrez, PecaDoXadrez, RegrasDoXadrez, TipoDaPeca } from '../../tipos'
import { LADO_DO_PASSO_DUPLO, PROMOCOES } from './constantes'

// ------------------------------------------------------------------ o tabuleiro em números (rápido para a busca)

/**
 * As `lado * lado` casas (0 = vazia; > 0 = branca; < 0 = preta; o valor é o
 * código da peça) e, depois delas, três números: os direitos de roque, a casa
 * do en passant mais 1 (0 = nenhuma) e as regras ligadas. Assim a chave da
 * memória da busca (`join`) já separa as posições que diferem só nisso.
 */
export type Tab = number[]
export const CODIGO: Readonly<Record<TipoDaPeca, number>> = { rei: 1, dama: 2, torre: 3, bispo: 4, cavalo: 5, peao: 6 }
export const DO_CODIGO: readonly TipoDaPeca[] = ['rei', 'rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
const RETAS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const DIAGONAIS: readonly (readonly [number, number])[] = [[1, -1], [1, 1], [-1, 1], [-1, -1]]
const TODAS: readonly (readonly [number, number])[] = [...RETAS, ...DIAGONAIS]
const SALTOS: readonly (readonly [number, number])[] = [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]]

/** As regras em bits, no fim do tabuleiro. */
export const R_DUPLO = 1
export const R_EP = 2
export const R_ROQUE = 4
export const R_ESCOLHA = 8
export const R_SENTINELAS = 16
/** Os direitos de roque: as brancas para o lado h (1) e para o lado a (2); as pretas, 4 e 8. */
export const ROQUE_BRANCAS = 3
export const ROQUE_PRETAS = 12

export interface Lance {
  de: number
  para: number
  /** A peça em que o peão vira, quando a promoção é à escolha; ausente = a dama. */
  promove?: TipoDaPeca
}

export function bitsDasRegras(regras: RegrasDoXadrez | undefined): number {
  if (regras === undefined) return 0
  return (regras.passoDuplo === true ? R_DUPLO : 0) | (regras.passoDuplo === true && regras.enPassant === true ? R_EP : 0) | (regras.roque === true ? R_ROQUE : 0) | (regras.promocao === 'escolha' ? R_ESCOLHA : 0) | (regras.sentinelasAndam === true ? R_SENTINELAS : 0)
}

interface Extras {
  regras?: number
  direitos?: number
  /** A casa do en passant; -1 ou ausente = nenhuma. */
  ep?: number
}

export function montar(pecas: readonly PecaDoXadrez[], lado: number, extras: Extras = {}): Tab {
  const n = lado * lado
  const tab: Tab = new Array<number>(n + 3).fill(0)
  for (const peca of pecas) if (peca.casa >= 0 && peca.casa < n) tab[peca.casa] = peca.cor === 'branca' ? CODIGO[peca.tipo] : -CODIGO[peca.tipo]
  tab[n] = extras.direitos ?? 0
  tab[n + 1] = (extras.ep ?? -1) + 1
  tab[n + 2] = extras.regras ?? 0
  return tab
}

export function desmontar(tab: Tab, lado: number): PecaDoXadrez[] {
  const pecas: PecaDoXadrez[] = []
  for (let casa = 0; casa < lado * lado; casa++) {
    const v = tab[casa] ?? 0
    if (v !== 0) pecas.push({ casa, cor: v > 0 ? 'branca' : 'preta', tipo: DO_CODIGO[Math.abs(v)] ?? 'peao' })
  }
  return pecas
}

export const regrasDo = (tab: Tab, lado: number): number => tab[lado * lado + 2] ?? 0
export const direitosDo = (tab: Tab, lado: number): number => tab[lado * lado] ?? 0
export const epDo = (tab: Tab, lado: number): number => (tab[lado * lado + 1] ?? 0) - 1

/** A primeira casa com este código (só nas casas, nunca nos números do fim). */
export function achar(tab: Tab, lado: number, codigo: number): number {
  for (let casa = 0; casa < lado * lado; casa++) if (tab[casa] === codigo) return casa
  return -1
}

/** O bit de roque que a casa guarda (o canto de uma torre que ainda não andou); 0 = nenhum. */
function bitDoCanto(casa: number, lado: number): number {
  if (casa === lado * lado - 1) return 1
  if (casa === lado * (lado - 1)) return 2
  if (casa === lado - 1) return 4
  return casa === 0 ? 8 : 0
}

/**
 * Os direitos de roque do começo: o rei (um só daquela cor) na última fileira
 * dele e a torre no canto dela, a 3 casas ou mais (o rei anda duas e a torre
 * pula para a que ele cruzou). Rei e torre ali contam como quem nunca andou.
 */
export function direitosIniciais(tab: Tab, lado: number): number {
  if ((regrasDo(tab, lado) & R_ROQUE) === 0) return 0
  let direitos = 0
  for (const [brancas, fileira, bitH, bitA] of [[true, lado - 1, 1, 2], [false, 0, 4, 8]] as const) {
    const rei = brancas ? 1 : -1
    let reis = 0
    for (let casa = 0; casa < lado * lado; casa++) if (tab[casa] === rei) reis += 1
    const onde = achar(tab, lado, rei)
    if (reis !== 1 || Math.floor(onde / lado) !== fileira) continue
    const x = onde % lado
    const torre = brancas ? 3 : -3
    if (tab[fileira * lado + lado - 1] === torre && lado - 1 - x >= 3) direitos |= bitH
    if (tab[fileira * lado] === torre && x >= 3) direitos |= bitA
  }
  return direitos
}

/** Para onde a peça da casa anda, pelas regras dela (sem olhar o próprio rei nem o roque). `capturar` = falso nas marcas, onde ninguém captura. */
export function destinos(tab: Tab, lado: number, casa: number, capturar: boolean): number[] {
  const v = tab[casa] ?? 0
  if (v === 0) return []
  const branca = v > 0
  const tipo = Math.abs(v)
  const x0 = casa % lado
  const y0 = (casa - x0) / lado
  const saida: number[] = []
  // Devolve se a casa estava vazia (a peça que corre continua).
  const tenta = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= lado || y >= lado) return false
    const c = y * lado + x
    const w = tab[c] ?? 0
    if (w === 0) {
      saida.push(c)
      return true
    }
    if (capturar && w > 0 !== branca) saida.push(c)
    return false
  }
  if (tipo === 1) for (const [dx, dy] of TODAS) tenta(x0 + dx, y0 + dy)
  else if (tipo === 5) for (const [dx, dy] of SALTOS) tenta(x0 + dx, y0 + dy)
  else if (tipo === 6) {
    const passo = branca ? -1 : 1
    const y = y0 + passo
    if (y >= 0 && y < lado) {
      const frente = y * lado + x0
      const regras = regrasDo(tab, lado)
      if ((tab[frente] ?? 0) === 0) {
        saida.push(frente)
        // O passo duplo: da segunda fileira, com as duas casas livres.
        const dois = frente + passo * lado
        if ((regras & R_DUPLO) !== 0 && lado >= LADO_DO_PASSO_DUPLO && y0 === (branca ? lado - 2 : 1) && (tab[dois] ?? 0) === 0) saida.push(dois)
      }
      if (capturar) {
        const ep = (regras & R_EP) !== 0 ? epDo(tab, lado) : -1
        for (const x of [x0 - 1, x0 + 1]) {
          if (x < 0 || x >= lado) continue
          const c = y * lado + x
          const w = tab[c] ?? 0
          // En passant: a casa que o peão do passo duplo cruzou, com ele ao lado deste.
          if ((w !== 0 && w > 0 !== branca) || (c === ep && tab[y0 * lado + x] === (branca ? -6 : 6))) saida.push(c)
        }
      }
    }
  } else {
    const direcoes = tipo === 2 ? TODAS : tipo === 3 ? RETAS : DIAGONAIS
    for (const [dx, dy] of direcoes) {
      let x = x0 + dx
      let y = y0 + dy
      while (tenta(x, y)) {
        x += dx
        y += dy
      }
    }
  }
  return saida
}

/** A casa está atacada pelas peças de uma cor (as peças no caminho tapam). */
export function atacada(tab: Tab, lado: number, casa: number, porBrancas: boolean): boolean {
  const x0 = casa % lado
  const y0 = (casa - x0) / lado
  const em = (x: number, y: number): number => (x >= 0 && y >= 0 && x < lado && y < lado ? (tab[y * lado + x] ?? 0) : 0)
  const eDela = (v: number, codigo: number) => v !== 0 && v > 0 === porBrancas && Math.abs(v) === codigo
  for (const [dx, dy] of SALTOS) if (eDela(em(x0 + dx, y0 + dy), 5)) return true
  for (const [dx, dy] of TODAS) if (eDela(em(x0 + dx, y0 + dy), 1)) return true
  // O peão branco ataca para cima: quem ataca esta casa está na fileira de baixo dela.
  const yDoPeao = porBrancas ? y0 + 1 : y0 - 1
  if (eDela(em(x0 - 1, yDoPeao), 6) || eDela(em(x0 + 1, yDoPeao), 6)) return true
  for (const [direcoes, outra] of [[RETAS, 3], [DIAGONAIS, 4]] as const) {
    for (const [dx, dy] of direcoes) {
      let x = x0 + dx
      let y = y0 + dy
      while (x >= 0 && y >= 0 && x < lado && y < lado) {
        const v = tab[y * lado + x] ?? 0
        if (v !== 0) {
          if (eDela(v, 2) || eDela(v, outra)) return true
          break
        }
        x += dx
        y += dy
      }
    }
  }
  return false
}

export function emXeque(tab: Tab, lado: number, brancas: boolean): boolean {
  const rei = achar(tab, lado, brancas ? 1 : -1)
  return rei >= 0 && atacada(tab, lado, rei, !brancas)
}

/**
 * O lance feito: a peça sai de `de` e fica em `para`. O peão que chega ao fim
 * vira a peça pedida (se a promoção é à escolha) ou a dama; o peão que anda na
 * diagonal para a casa vazia captura en passant; o rei que anda duas casas
 * roca (a torre do canto pula para a casa que ele cruzou). Os direitos de roque
 * e a casa do en passant ficam em dia.
 */
export function aplicar(tab: Tab, lado: number, de: number, para: number, promove?: TipoDaPeca): Tab {
  const n = lado * lado
  const t = tab.slice()
  let v = t[de] ?? 0
  const tipo = Math.abs(v)
  const branca = v > 0
  const regras = t[n + 2] ?? 0
  const dx = (para % lado) - (de % lado)
  const destino = t[para] ?? 0
  t[de] = 0
  if (tipo === 6 && dx !== 0 && destino === 0) t[de - (de % lado) + (para % lado)] = 0
  if (tipo === 1 && Math.abs(dx) === 2) {
    const canto = de - (de % lado) + (dx > 0 ? lado - 1 : 0)
    t[de + Math.sign(dx)] = t[canto] ?? 0
    t[canto] = 0
  }
  if (tipo === 6 && Math.floor(para / lado) === (branca ? 0 : lado - 1)) {
    const codigo = (regras & R_ESCOLHA) !== 0 && promove !== undefined && PROMOCOES.includes(promove) ? CODIGO[promove] : 2
    v = branca ? codigo : -codigo
  }
  t[para] = v
  let direitos = t[n] ?? 0
  if (direitos !== 0) {
    if (tipo === 1) direitos &= branca ? ~ROQUE_BRANCAS : ~ROQUE_PRETAS
    direitos &= ~(bitDoCanto(de, lado) | bitDoCanto(para, lado))
  }
  t[n] = direitos
  // O passo duplo deixa a casa cruzada para o en passant, só se há um peão do outro lado ao lado para usá-la.
  let ep = 0
  if (tipo === 6 && (regras & R_EP) !== 0 && Math.abs(para - de) === 2 * lado) {
    const x = para % lado
    const inimigo = branca ? -6 : 6
    if ((x > 0 && t[para - 1] === inimigo) || (x < lado - 1 && t[para + 1] === inimigo)) ep = (de + para) / 2 + 1
  }
  t[n + 1] = ep
  return t
}

const SO_A_DAMA: readonly (TipoDaPeca | undefined)[] = [undefined]

/** As peças em que este lance pode virar: as quatro, se é a promoção à escolha; senão, nenhuma escolha (`undefined` = a dama). */
function promocoesDoLance(tab: Tab, lado: number, de: number, para: number): readonly (TipoDaPeca | undefined)[] {
  const v = tab[de] ?? 0
  if (Math.abs(v) !== 6 || (regrasDo(tab, lado) & R_ESCOLHA) === 0) return SO_A_DAMA
  return Math.floor(para / lado) === (v > 0 ? 0 : lado - 1) ? PROMOCOES : SO_A_DAMA
}

/**
 * Os roques de uma cor, pelas condições de verdade: o direito (rei e torre sem
 * ter andado), as casas entre eles livres e o rei fora de casa `guardada` agora,
 * na casa que cruza e na de chegada. No mate, guardada = atacada pelo outro
 * lado; nas marcas, guardada por uma sentinela.
 */
function roques(tab: Tab, lado: number, brancas: boolean, guardada: (casa: number) => boolean): Lance[] {
  if ((regrasDo(tab, lado) & R_ROQUE) === 0) return []
  const direitos = direitosDo(tab, lado) & (brancas ? ROQUE_BRANCAS : ROQUE_PRETAS)
  if (direitos === 0) return []
  const rei = achar(tab, lado, brancas ? 1 : -1)
  if (rei < 0) return []
  const saida: Lance[] = []
  for (const [bit, dir] of brancas ? ([[1, 1], [2, -1]] as const) : ([[4, 1], [8, -1]] as const)) {
    if ((direitos & bit) === 0) continue
    const canto = rei - (rei % lado) + (dir > 0 ? lado - 1 : 0)
    if (tab[canto] !== (brancas ? 3 : -3)) continue
    let livre = true
    for (let c = rei + dir; c !== canto; c += dir) if ((tab[c] ?? 0) !== 0) livre = false
    if (!livre || guardada(rei) || guardada(rei + dir) || guardada(rei + 2 * dir)) continue
    saida.push({ de: rei, para: rei + 2 * dir })
  }
  return saida
}

/** Os lances de uma cor que não deixam o próprio rei em xeque (e nunca capturam um rei), com cada promoção à escolha e os roques. */
export function lancesLegais(tab: Tab, lado: number, brancas: boolean): Lance[] {
  const saida: Lance[] = []
  for (let de = 0; de < lado * lado; de++) {
    const v = tab[de] ?? 0
    if (v === 0 || v > 0 !== brancas) continue
    for (const para of destinos(tab, lado, de, true)) {
      if (Math.abs(tab[para] ?? 0) === 1) continue
      if (emXeque(aplicar(tab, lado, de, para), lado, brancas)) continue
      for (const promove of promocoesDoLance(tab, lado, de, para)) saida.push(promove === undefined ? { de, para } : { de, para, promove })
    }
  }
  for (const roque of roques(tab, lado, brancas, (casa) => atacada(tab, lado, casa, !brancas))) if (!emXeque(aplicar(tab, lado, roque.de, roque.para), lado, brancas)) saida.push(roque)
  return saida
}

/** Nas marcas: a peça branca anda sem capturar e não para numa casa que uma sentinela ataca (o roque também não cruza uma). */
export function lancesNasMarcas(tab: Tab, lado: number): Lance[] {
  const saida: Lance[] = []
  for (let de = 0; de < lado * lado; de++) {
    if ((tab[de] ?? 0) <= 0) continue
    for (const para of destinos(tab, lado, de, false)) {
      if (atacada(aplicar(tab, lado, de, para), lado, para, false)) continue
      for (const promove of promocoesDoLance(tab, lado, de, para)) saida.push(promove === undefined ? { de, para } : { de, para, promove })
    }
  }
  for (const roque of roques(tab, lado, true, (casa) => atacada(tab, lado, casa, false))) saida.push(roque)
  return saida
}

/**
 * As sentinelas andando (nas marcas, se o mestre ligou): depois do lance
 * branco, anda a sentinela que pode chegar mais perto da peça que andou (a
 * distância do rei, em casas), pela regra dela, sem capturar e sem parar numa
 * marca. Só anda quem fica mais perto do que já está; se nenhuma fica, todas
 * param. Empate: a da casa de número menor, para a casa de número menor.
 */
export function passoDasSentinelas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[], alvo: number): Lance | null {
  const ax = alvo % lado
  const ay = (alvo - ax) / lado
  const distancia = (casa: number) => Math.max(Math.abs((casa % lado) - ax), Math.abs(Math.floor(casa / lado) - ay))
  let melhor: Lance | null = null
  let menor = Number.POSITIVE_INFINITY
  for (let de = 0; de < lado * lado; de++) {
    if ((tab[de] ?? 0) >= 0) continue
    const agora = distancia(de)
    for (const para of destinos(tab, lado, de, false)) {
      const d = distancia(para)
      if (d >= agora || d >= menor || marcas.some((m) => m.casa === para)) continue
      menor = d
      melhor = { de, para }
    }
  }
  return melhor
}
