/**
 * XADREZ COM REGRAS (29/11, 4ª leva; regras novas em 30/11): um problema de
 * xadrez num tabuleiro pequeno, de 4 a 8 casas de lado, montado pelo mestre.
 * Dois objetivos:
 *
 *   mate    as brancas (o jogador) dão xeque-mate no rei preto; as pretas
 *           respondem sozinhas, com a defesa que mais adia o mate. A ficha diz
 *           o mínimo de lances (até 3, ou 4 e 5 se o mestre pedir) e recusa
 *           posição sem mate forçado.
 *   marcas  as peças brancas vão às casas marcadas (cada marca pede um tipo de
 *           peça); as pretas são sentinelas: não se capturam e guardam as casas
 *           que atacam (a branca não para numa casa guardada). Paradas, ou
 *           andando uma por lance, se o mestre ligar.
 *
 * As regras de cada peça são as do xadrez. As que o mestre liga e desliga
 * (`RegrasDoXadrez`; ausentes = como era antes): o passo duplo do peão (a
 * partir de 5 x 5), o en passant, o roque e a promoção à escolha (sem ela, o
 * peão vira dama). As brancas sobem (a fileira 0 é a de cima). A grade é
 * contada por linhas: a casa `linha * lado + coluna`.
 *
 * Os tipos moram em `tipos.ts` (o contrato). Puro: sem React, sem rede.
 */
import type { AcabamentoDoXadrez, AcaoNoPuzzle, EstadoDoXadrez, LanceDoSelo, MarcaDoXadrez, ObjetivoDoXadrez, PecaDoXadrez, ProgressoDoPuzzle, Puzzle, QuemMexe, RegrasDoXadrez, SeloDoXadrez, TipoDaPeca, XadrezDoPuzzle, XadrezNaVista, XadrezNoProgresso } from '../tipos'
import { POSICOES_PRONTAS, type PosicaoPronta } from './prontas'

export const LADO_DO_XADREZ_MIN = 4
export const LADO_DO_XADREZ_MAX = 8
export const TIPOS_DA_PECA: readonly TipoDaPeca[] = ['rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
/** As peças em que o peão vira, na ordem da escolha (a dama primeiro). */
export const PROMOCOES: readonly TipoDaPeca[] = ['dama', 'torre', 'bispo', 'cavalo']
export const OBJETIVOS_DO_XADREZ: readonly ObjetivoDoXadrez[] = ['mate', 'marcas']
export const ACABAMENTOS_DO_XADREZ: readonly AcabamentoDoXadrez[] = ['nogueira', 'pedra']
export const ESTADOS_DO_XADREZ: readonly EstadoDoXadrez[] = ['jogando', 'resolvido', 'escapou', 'afogado', 'perdeu']
/** O mate mais longo que a busca confere por padrão, em lances das brancas. */
export const MATE_MAX = 3
/** O mate mais longo que a ficha deixa pedir (a busca funda tem teto próprio, medido; ver `tetoDaConferencia`). */
export const MATE_ATE_MAX = 5
/** O passo duplo só vale daqui para cima: no 4 x 4 o peão da segunda fileira chegaria direto ao fim. */
export const LADO_DO_PASSO_DUPLO = 5
/** As regras de um puzzle novo (o padrão recomendado): as do xadrez de verdade; as sentinelas ficam paradas. */
export const REGRAS_RECOMENDADAS: Readonly<RegrasDoXadrez> = { passoDuplo: true, enPassant: true, roque: true, promocao: 'escolha' }
/** Quantas peças brancas andam nas marcas (a busca em largura cresce rápido com elas). */
export const BRANCAS_NAS_MARCAS_MAX = 3
export const MARCAS_DO_XADREZ_MAX = 3
export const PECAS_DO_XADREZ_MAX = 12
/** O teto dos lances contados (o leitor corta o que passar). */
export const LANCES_MAX = 99_999
const CASTIGO_A_CADA_MAX = 99
/**
 * Os tetos da busca em trabalho (cada lance gerado e conferido conta 1), para
 * nenhuma conta passar de uma tarefa longa (200 ms). Medido em 30/11 nesta
 * máquina, numa posição cheia de 8 x 8 que bate no teto: a busca do mate faz
 * ~800 por milissegundo (120 mil em 137 a 165 ms, no mate em 3, 4 e 5) e a
 * das marcas ~360 (36 mil em 61 ms paradas e 99 ms andando). Antes era um
 * teto de nós (40 mil), que nessa posição levava 2,6 s. Passou do teto, é
 * "complexa". É trabalho, não relógio: a mesma posição dá a mesma resposta em
 * qualquer máquina (o host e o editor nunca discordam).
 */
const TRABALHO_POR_MS = 800
const TRABALHO_DAS_MARCAS_POR_MS = 360
/** A conferência da posição (editor e host, uma vez por posição). */
const TETO_DA_CONFERENCIA = 120 * TRABALHO_POR_MS
/** A resposta das pretas, repartida entre os lances delas. */
const TETO_DA_RESPOSTA = 50 * TRABALHO_POR_MS
/** "Ainda dá mate daqui?", a cada lance. */
const TETO_DO_AINDA = 30 * TRABALHO_POR_MS
const TETO_DAS_MARCAS = 120 * TRABALHO_DAS_MARCAS_POR_MS
/**
 * A conferência longa (30/11, 2ª leva): só a do editor, num Web Worker
 * (`conferencia.worker.ts`), quando a de sempre bate no teto. O mínimo e a
 * linha que resolve saem de uma busca só, com este teto para as duas juntas.
 */
export const SEGUNDOS_DA_CONFERENCIA_LONGA = 8
const TETO_DA_CONFERENCIA_LONGA = SEGUNDOS_DA_CONFERENCIA_LONGA * 1000 * TRABALHO_POR_MS
/**
 * A versão do selo: a busca e os tetos que o host usa. Mudou a busca (a ordem
 * dos lances, a conta do trabalho) ou um teto, o selo velho deixa de valer e o
 * editor confere de novo (sobe o número à mão quando a busca mudar).
 */
const VERSAO_DA_BUSCA = 1
const VERSAO_DO_SELO = `v${VERSAO_DA_BUSCA}.${TETO_DA_CONFERENCIA}.${TETO_DA_RESPOSTA}.${TETO_DO_AINDA}`

export const NOME_DO_XADREZ = 'Xadrez com regras'
export const NOME_DO_OBJETIVO: Readonly<Record<ObjetivoDoXadrez, string>> = { mate: 'Xeque-mate', marcas: 'Levar às marcas' }
export const NOME_DO_ACABAMENTO: Readonly<Record<AcabamentoDoXadrez, string>> = { nogueira: 'Nogueira e buxo', pedra: 'Ônix e alabastro' }
export const NOME_DA_PECA: Readonly<Record<TipoDaPeca, string>> = { rei: 'rei', dama: 'dama', torre: 'torre', bispo: 'bispo', cavalo: 'cavalo', peao: 'peão' }
const FEMININAS: ReadonlySet<TipoDaPeca> = new Set(['dama', 'torre'])

/** "o cavalo", "a torre". */
export function comArtigo(tipo: TipoDaPeca): string {
  return `${FEMININAS.has(tipo) ? 'a' : 'o'} ${NOME_DA_PECA[tipo]}`
}

/** "cavalo branco", "torre preta". */
export function nomeDaPeca(peca: Pick<PecaDoXadrez, 'tipo' | 'cor'>): string {
  const feminina = FEMININAS.has(peca.tipo)
  return `${NOME_DA_PECA[peca.tipo]} ${peca.cor === 'branca' ? (feminina ? 'branca' : 'branco') : feminina ? 'preta' : 'preto'}`
}

/** A casa no jeito do xadrez: a coluna em letra e a fileira contada de baixo ("b3"). */
export function nomeDaCasa(casa: number, lado: number): string {
  return `${'abcdefgh'[casa % lado] ?? '?'}${lado - Math.floor(casa / lado)}`
}

type AcaoDeLance = Extract<AcaoNoPuzzle, { tipo: 'lance' }>

// ------------------------------------------------------------------ o tabuleiro em números (rápido para a busca)

/**
 * As `lado * lado` casas (0 = vazia; > 0 = branca; < 0 = preta; o valor é o
 * código da peça) e, depois delas, três números: os direitos de roque, a casa
 * do en passant mais 1 (0 = nenhuma) e as regras ligadas. Assim a chave da
 * memória da busca (`join`) já separa as posições que diferem só nisso.
 */
type Tab = number[]
const CODIGO: Readonly<Record<TipoDaPeca, number>> = { rei: 1, dama: 2, torre: 3, bispo: 4, cavalo: 5, peao: 6 }
const DO_CODIGO: readonly TipoDaPeca[] = ['rei', 'rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
const RETAS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const DIAGONAIS: readonly (readonly [number, number])[] = [[1, -1], [1, 1], [-1, 1], [-1, -1]]
const TODAS: readonly (readonly [number, number])[] = [...RETAS, ...DIAGONAIS]
const SALTOS: readonly (readonly [number, number])[] = [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]]

/** As regras em bits, no fim do tabuleiro. */
const R_DUPLO = 1
const R_EP = 2
const R_ROQUE = 4
const R_ESCOLHA = 8
const R_SENTINELAS = 16
/** Os direitos de roque: as brancas para o lado h (1) e para o lado a (2); as pretas, 4 e 8. */
const ROQUE_BRANCAS = 3
const ROQUE_PRETAS = 12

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

function montar(pecas: readonly PecaDoXadrez[], lado: number, extras: Extras = {}): Tab {
  const n = lado * lado
  const tab: Tab = new Array<number>(n + 3).fill(0)
  for (const peca of pecas) if (peca.casa >= 0 && peca.casa < n) tab[peca.casa] = peca.cor === 'branca' ? CODIGO[peca.tipo] : -CODIGO[peca.tipo]
  tab[n] = extras.direitos ?? 0
  tab[n + 1] = (extras.ep ?? -1) + 1
  tab[n + 2] = extras.regras ?? 0
  return tab
}

function desmontar(tab: Tab, lado: number): PecaDoXadrez[] {
  const pecas: PecaDoXadrez[] = []
  for (let casa = 0; casa < lado * lado; casa++) {
    const v = tab[casa] ?? 0
    if (v !== 0) pecas.push({ casa, cor: v > 0 ? 'branca' : 'preta', tipo: DO_CODIGO[Math.abs(v)] ?? 'peao' })
  }
  return pecas
}

const regrasDo = (tab: Tab, lado: number): number => tab[lado * lado + 2] ?? 0
const direitosDo = (tab: Tab, lado: number): number => tab[lado * lado] ?? 0
const epDo = (tab: Tab, lado: number): number => (tab[lado * lado + 1] ?? 0) - 1

/** A primeira casa com este código (só nas casas, nunca nos números do fim). */
function achar(tab: Tab, lado: number, codigo: number): number {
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
function direitosIniciais(tab: Tab, lado: number): number {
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
function destinos(tab: Tab, lado: number, casa: number, capturar: boolean): number[] {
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
function atacada(tab: Tab, lado: number, casa: number, porBrancas: boolean): boolean {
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

function emXeque(tab: Tab, lado: number, brancas: boolean): boolean {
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
function aplicar(tab: Tab, lado: number, de: number, para: number, promove?: TipoDaPeca): Tab {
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
function lancesLegais(tab: Tab, lado: number, brancas: boolean): Lance[] {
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
function lancesNasMarcas(tab: Tab, lado: number): Lance[] {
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
function passoDasSentinelas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[], alvo: number): Lance | null {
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

// ------------------------------------------------------------------ a busca do mate

class BuscaEstourou extends Error {}

interface Busca {
  nos: number
  teto: number
  memo: Map<string, boolean>
}

/** Os lances que mais costumam dar certo primeiro: o xeque e a captura. */
function emOrdemDeTentar(tab: Tab, lado: number, lances: Lance[]): { lance: Lance; depois: Tab; xeque: boolean }[] {
  return lances
    .map((lance) => {
      const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
      const xeque = emXeque(depois, lado, false)
      return { lance, depois, xeque, peso: (xeque ? 2 : 0) + ((tab[lance.para] ?? 0) !== 0 ? 1 : 0) }
    })
    .sort((a, b) => b.peso - a.peso)
}

/** As brancas jogam: há mate forçado em até `n` lances delas? */
function forcaMate(tab: Tab, lado: number, n: number, busca: Busca): boolean {
  const chave = `${n}|${tab.join(',')}`
  const pronto = busca.memo.get(chave)
  if (pronto !== undefined) return pronto
  const lances = lancesLegais(tab, lado, true)
  busca.nos += 1 + lances.length
  if (busca.nos > busca.teto) throw new BuscaEstourou()
  let achou = false
  for (const { depois, xeque } of emOrdemDeTentar(tab, lado, lances)) {
    if (n === 1 && !xeque) continue
    const respostas = lancesLegais(depois, lado, false)
    busca.nos += respostas.length
    if (busca.nos > busca.teto) throw new BuscaEstourou()
    if (respostas.length === 0) {
      if (xeque) achou = true
      if (achou) break
      continue
    }
    if (n === 1) continue
    if (respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))) {
      achou = true
      break
    }
  }
  busca.memo.set(chave, achou)
  return achou
}

const mates = new Map<string, number | null | 'complexa'>()
const MATES_MAX = 512

/** O mínimo de lances das brancas para o mate forçado (1 a `ate`); `null` = não há; `'complexa'` = a busca passou do teto. */
function mateMinimoDoTab(tab: Tab, lado: number, ate: number, teto: number): number | null | 'complexa' {
  const chave = `${lado}|${ate}|${teto}|${tab.join(',')}`
  const pronto = mates.get(chave)
  if (pronto !== undefined) return pronto
  const busca: Busca = { nos: 0, teto, memo: new Map() }
  let resultado: number | null | 'complexa' = null
  try {
    for (let n = 1; n <= ate && resultado === null; n++) if (forcaMate(tab, lado, n, busca)) resultado = n
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
    resultado = 'complexa'
  }
  trabalhoDaUltima = busca.nos
  if (mates.size >= MATES_MAX) mates.clear()
  mates.set(chave, resultado)
  return resultado
}

/** O teto da conferência: o mesmo tempo para qualquer mate pedido (o 4 e o 5 só cabem em posição de poucas peças). */
function tetoDaConferencia(_ate: number): number {
  return TETO_DA_CONFERENCIA
}

/** O trabalho da última busca (a medida do teto nos testes). */
let trabalhoDaUltima = 0
export function trabalhoDaUltimaBusca(): number {
  return trabalhoDaUltima
}

/** O que a busca precisa além das peças: as regras e o estado de agora (o roque e o en passant). */
export interface ExtrasDaMesa {
  regras?: RegrasDoXadrez
  /** Os direitos de roque de agora; ausente = os do começo (o rei e a torre nas casas de origem). */
  direitos?: number
  /** A casa do en passant de agora; ausente ou `null` = nenhuma. */
  enPassant?: number | null
}

function tabDasExtras(pecas: readonly PecaDoXadrez[], lado: number, extras: ExtrasDaMesa | undefined): Tab {
  const tab = montar(pecas, lado, { regras: bitsDasRegras(extras?.regras), ep: extras?.enPassant ?? -1 })
  tab[lado * lado] = extras?.direitos ?? direitosIniciais(tab, lado)
  return tab
}

export function mateMinimo(pecas: readonly PecaDoXadrez[], lado: number, ate: number = MATE_MAX, extras?: ExtrasDaMesa): number | null | 'complexa' {
  return mateMinimoDoTab(tabDasExtras(pecas, lado, extras), lado, ate, tetoDaConferencia(ate))
}

/** Os primeiros lances das brancas que forçam o mate em `n` (o teste confere que a pronta tem um só). */
export function lancesQueForcamMate(pecas: readonly PecaDoXadrez[], lado: number, n: number, extras?: ExtrasDaMesa): Lance[] {
  const tab = tabDasExtras(pecas, lado, extras)
  const busca: Busca = { nos: 0, teto: Number.POSITIVE_INFINITY, memo: new Map() }
  return lancesLegais(tab, lado, true).filter((lance) => {
    const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    const respostas = lancesLegais(depois, lado, false)
    if (respostas.length === 0) return emXeque(depois, lado, false)
    return n > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))
  })
}

/** Os lances legais das pretas nestas peças (o teste e a busca das prontas). */
export function lancesDasPretas(pecas: readonly PecaDoXadrez[], lado: number, extras?: ExtrasDaMesa): Lance[] {
  return lancesLegais(tabDasExtras(pecas, lado, extras), lado, false)
}

/** A defesa das pretas: o lance que mais adia o mate (ou foge dele) na busca até `ate`; na dúvida, a captura. `null` = as pretas não têm lance. */
function respostaDasPretas(tab: Tab, lado: number, ate: number): Lance | null {
  const respostas = lancesLegais(tab, lado, false).sort((a, b) => Number((tab[b.para] ?? 0) !== 0) - Number((tab[a.para] ?? 0) !== 0))
  if (respostas.length <= 1) return respostas[0] ?? null
  let melhor: Lance | null = null
  let maisLonge = -1
  // O teto repartido: a resposta inteira cabe no tempo de uma, qualquer que seja o número de lances.
  const teto = Math.floor(TETO_DA_RESPOSTA / respostas.length)
  for (const r of respostas) {
    const d = mateMinimoDoTab(aplicar(tab, lado, r.de, r.para, r.promove), lado, ate, teto)
    const distancia = typeof d === 'number' ? d : Number.POSITIVE_INFINITY
    if (distancia > maisLonge) {
      maisLonge = distancia
      melhor = r
      if (distancia === Number.POSITIVE_INFINITY) break
    }
  }
  return melhor
}

/** O lance das brancas que dá o mate no mínimo daqui (a busca, com uma memória só); `null` = nenhum (ou a busca passou do teto). */
function melhorLanceDoMate(tab: Tab, lado: number, ate: number): Lance | null {
  const d = mateMinimoDoTab(tab, lado, ate, tetoDaConferencia(ate))
  if (typeof d !== 'number') return null
  const busca: Busca = { nos: 0, teto: tetoDaConferencia(ate), memo: new Map() }
  try {
    for (const { lance, depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
      const respostas = lancesLegais(depois, lado, false)
      if (respostas.length === 0) {
        if (xeque) return lance
        continue
      }
      if (d > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, d - 1, busca))) return lance
    }
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
  }
  return null
}

/** O mínimo e o lance que o dá, numa busca só (a memória vale para os dois). `null` = não há mate em até `ate`; o teto estourado sai como `BuscaEstourou`. */
function mateNaBusca(tab: Tab, lado: number, ate: number, busca: Busca): { minimo: number; lance: Lance } | null {
  for (let n = 1; n <= ate; n++) {
    if (!forcaMate(tab, lado, n, busca)) continue
    for (const { lance, depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
      const respostas = lancesLegais(depois, lado, false)
      if (respostas.length === 0) {
        if (xeque) return { minimo: n, lance }
        continue
      }
      if (n > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))) return { minimo: n, lance }
    }
    return null
  }
  return null
}

// ------------------------------------------------------------------ a busca das marcas

function marcasCheias(tab: Tab, marcas: readonly MarcaDoXadrez[]): boolean {
  return marcas.every((marca) => tab[marca.casa] === CODIGO[marca.tipo])
}

/** O lance branco nas marcas e, se elas andam e o lance não resolveu, o passo das sentinelas: o tabuleiro de depois e esse passo. */
function lanceNasMarcas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[], lance: Lance): { depois: Tab; final: Tab; passo: Lance | null } {
  const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
  if ((regrasDo(tab, lado) & R_SENTINELAS) === 0 || marcasCheias(depois, marcas)) return { depois, final: depois, passo: null }
  const passo = passoDasSentinelas(depois, lado, marcas, lance.para)
  return { depois, final: passo === null ? depois : aplicar(depois, lado, passo.de, passo.para), passo }
}

/** O caminho mais curto das marcas: os lances brancos, em ordem; `null` = não chega; `'complexa'` = passou do teto. */
const caminhos = new Map<string, Lance[] | null | 'complexa'>()

function caminhoNasMarcas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): Lance[] | null | 'complexa' {
  const inicio = tab.join(',')
  const chave = `${lado}|${marcas.map((m) => `${m.casa}${m.tipo}`).join(',')}|${inicio}`
  const pronto = caminhos.get(chave)
  if (pronto !== undefined) return pronto
  // A busca em largura, guardando de onde cada arranjo veio, para refazer o caminho; o teto é de trabalho (os lances conferidos).
  const vindo = new Map<string, { pai: string; lance: Lance } | null>([[inicio, null]])
  let achou: string | null = marcasCheias(tab, marcas) ? inicio : null
  let estourou = false
  let trabalho = 0
  let fronteira: Tab[] = [tab]
  while (achou === null && !estourou && fronteira.length > 0) {
    const proxima: Tab[] = []
    for (const estado of fronteira) {
      const k0 = estado.join(',')
      const lances = lancesNasMarcas(estado, lado)
      trabalho += 1 + lances.length
      for (const lance of lances) {
        const { depois, final } = lanceNasMarcas(estado, lado, marcas, lance)
        const k = final.join(',')
        if (vindo.has(k)) continue
        vindo.set(k, { pai: k0, lance })
        if (marcasCheias(depois, marcas)) {
          achou = k
          break
        }
        proxima.push(final)
      }
      if (achou !== null) break
      if (trabalho > TETO_DAS_MARCAS) {
        estourou = true
        break
      }
    }
    fronteira = proxima
  }
  trabalhoDaUltima = trabalho
  let resultado: Lance[] | null | 'complexa' = estourou ? 'complexa' : null
  if (achou !== null) {
    const lances: Lance[] = []
    for (let passo = vindo.get(achou); passo !== null && passo !== undefined; passo = vindo.get(passo.pai)) lances.unshift(passo.lance)
    resultado = lances
  }
  if (caminhos.size >= MATES_MAX) caminhos.clear()
  caminhos.set(chave, resultado)
  return resultado
}

function minimoNasMarcasDoTab(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): number | null | 'complexa' {
  const caminho = caminhoNasMarcas(tab, lado, marcas)
  return Array.isArray(caminho) ? caminho.length : caminho
}

/** A busca em largura das marcas: os lances mínimos até toda marca ter a sua peça; `null` = não chega; `'complexa'` = passou do teto. */
export function minimoNasMarcas(pecas: readonly PecaDoXadrez[], lado: number, marcas: readonly MarcaDoXadrez[], extras?: ExtrasDaMesa): number | null | 'complexa' {
  return minimoNasMarcasDoTab(tabDasExtras(pecas, lado, extras), lado, marcas)
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : padrao
}

/** As peças guardadas, uma por casa (a primeira fica), dentro do tabuleiro. */
export function lerPecas(valor: unknown, lado: number): PecaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const pecas: PecaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || pecas.length >= PECAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    const cor = bruta.cor === 'branca' || bruta.cor === 'preta' ? bruta.cor : undefined
    if (casa < 0 || tipo === undefined || cor === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    pecas.push({ casa, cor, tipo })
  }
  return pecas.sort((a, b) => a.casa - b.casa)
}

function lerMarcas(valor: unknown, lado: number): MarcaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const marcas: MarcaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || marcas.length >= MARCAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    if (casa < 0 || tipo === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    marcas.push({ casa, tipo })
  }
  return marcas.sort((a, b) => a.casa - b.casa)
}

/** As regras guardadas: só o `true` (e o `'escolha'`) conta; nenhuma = ausente. O en passant fica guardado mesmo sem o passo duplo (só não vale até ele voltar). */
export function lerRegras(valor: unknown): RegrasDoXadrez | undefined {
  if (!isRecord(valor)) return undefined
  const regras: RegrasDoXadrez = {
    ...(valor.passoDuplo === true ? { passoDuplo: true as const } : {}),
    ...(valor.enPassant === true ? { enPassant: true as const } : {}),
    ...(valor.roque === true ? { roque: true as const } : {}),
    ...(valor.promocao === 'escolha' ? { promocao: 'escolha' as const } : {}),
    ...(valor.sentinelasAndam === true ? { sentinelasAndam: true as const } : {}),
  }
  return Object.keys(regras).length > 0 ? regras : undefined
}

/** Um lance guardado no selo (casas dentro do tabuleiro, a promoção da lista); `null` = torto. */
function lerLanceDoSelo(valor: unknown, lado: number): Lance | null {
  if (!isRecord(valor)) return null
  const de = inteiroEntre(valor.de, 0, lado * lado - 1, -1)
  const para = inteiroEntre(valor.para, 0, lado * lado - 1, -1)
  if (de < 0 || para < 0 || de === para) return null
  const promove = umDaLista(PROMOCOES, valor.promove)
  return { de, para, ...(promove !== undefined ? { promove } : {}) }
}

/** O selo guardado: só o que ainda é desta posição (a chave igual) e tem a forma certa; senão, ausente. */
function lerSelo(valor: unknown, posicao: PosicaoMontada, lado: number): SeloDoXadrez | undefined {
  if (!isRecord(valor) || posicao.objetivo !== 'mate' || valor.chave !== chaveDoSelo(posicao) || !Array.isArray(valor.linha)) return undefined
  const minimo = inteiroEntre(valor.minimo, 1, mateAteDa(posicao), 0)
  if (minimo === 0 || valor.linha.length < 1 || valor.linha.length > minimo) return undefined
  const linha: LanceDoSelo[] = []
  for (const bruto of valor.linha) {
    const lance = lerLanceDoSelo(bruto, lado)
    if (lance === null) return undefined
    const resposta = isRecord(bruto) && bruto.resposta !== undefined ? lerLanceDoSelo(bruto.resposta, lado) : undefined
    if (resposta === null) return undefined
    linha.push({ ...lance, ...(resposta !== undefined ? { resposta } : {}) })
  }
  return { chave: valor.chave, minimo, linha }
}

/** O tabuleiro guardado, campo a campo (campo torto vira o padrão). `null` = não é xadrez. */
export function lerXadrez(valor: unknown): XadrezDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'xadrez') return null
  const lado = inteiroEntre(valor.lado, LADO_DO_XADREZ_MIN, LADO_DO_XADREZ_MAX, 6)
  const castigoACada = inteiroEntre(valor.castigoACada, 1, CASTIGO_A_CADA_MAX, 0)
  const pronta = typeof valor.pronta === 'string' && POSICOES_PRONTAS.some((p) => p.id === valor.pronta) ? valor.pronta : undefined
  const regras = lerRegras(valor.regras)
  const mateAte = inteiroEntre(valor.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
  const xadrez: XadrezDoPuzzle = {
    tipo: 'xadrez',
    lado,
    objetivo: umDaLista(OBJETIVOS_DO_XADREZ, valor.objetivo) ?? 'mate',
    pecas: lerPecas(valor.pecas, lado),
    marcas: lerMarcas(valor.marcas, lado),
    acabamento: umDaLista(ACABAMENTOS_DO_XADREZ, valor.acabamento) ?? 'nogueira',
    ...(pronta !== undefined ? { pronta } : {}),
    ...(castigoACada > 0 ? { castigoACada } : {}),
    ...(regras !== undefined ? { regras } : {}),
    ...(mateAte !== MATE_MAX ? { mateAte } : {}),
  }
  // Mexeu na posição, o selo de antes sai (a chave não bate mais).
  const selo = lerSelo(valor.selo, xadrez, lado)
  return selo !== undefined ? { ...xadrez, selo } : xadrez
}

/** O xadrez do puzzle; `null` = é outra mecânica. */
export function xadrezDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): XadrezDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'xadrez') return null
  return lerXadrez(futuro)
}

/** As regras com que a pronta foi conferida (as recomendadas, se ela não diz outras). */
export function regrasDaPronta(pronta: PosicaoPronta): RegrasDoXadrez {
  return { ...(pronta.regras ?? REGRAS_RECOMENDADAS) }
}

/** O xadrez de uma posição pronta (o padrão do editor: o mate em 2 da Escada), com as regras dela. */
export function xadrezDaPronta(pronta: PosicaoPronta, acabamento: AcabamentoDoXadrez = 'nogueira'): XadrezDoPuzzle {
  const regras = lerRegras(regrasDaPronta(pronta))
  return {
    tipo: 'xadrez',
    lado: pronta.lado,
    objetivo: pronta.objetivo,
    pecas: pronta.pecas.map((p) => ({ ...p })),
    marcas: pronta.marcas.map((m) => ({ ...m })),
    acabamento,
    pronta: pronta.id,
    ...(regras !== undefined ? { regras } : {}),
    ...(pronta.mateAte !== undefined && pronta.mateAte !== MATE_MAX ? { mateAte: pronta.mateAte } : {}),
  }
}

export function prontaPorId(id: string | undefined): PosicaoPronta | undefined {
  return POSICOES_PRONTAS.find((p) => p.id === id)
}

export function xadrezPadrao(): XadrezDoPuzzle {
  return xadrezDaPronta(POSICOES_PRONTAS[0] as PosicaoPronta)
}

// ------------------------------------------------------------------ a conferência da posição

/** `longa` = valeu pelo selo da conferência longa; `complexa` = a busca bateu no teto (a longa do editor ainda pode fechar). */
export type Conferencia = { valida: true; minimo: number; longa?: true } | { valida: false; motivo: string; complexa?: true }

/** Uma posição montada (a do mestre ou uma pronta): o tamanho, o objetivo, as peças, as marcas, as regras, o mate mais longo e o selo da conferência longa. */
export interface PosicaoMontada {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: readonly PecaDoXadrez[]
  marcas: readonly MarcaDoXadrez[]
  regras?: RegrasDoXadrez
  mateAte?: number
  selo?: SeloDoXadrez
}

/** A chave do selo: a forma da posição (as peças em ordem de casa, como o leitor as guarda) com a versão da busca e dos tetos. */
export function chaveDoSelo(posicao: PosicaoMontada): string {
  return `${VERSAO_DO_SELO}|${chaveDaPosicao({ ...posicao, pecas: [...posicao.pecas].sort((a, b) => a.casa - b.casa) })}`
}

/** O selo que vale para esta posição (a chave igual); `null` = nenhum. */
function seloQueVale(posicao: PosicaoMontada): SeloDoXadrez | null {
  const selo = posicao.selo
  return selo !== undefined && posicao.objetivo === 'mate' && selo.chave === chaveDoSelo(posicao) && selo.minimo <= mateAteDa(posicao) ? selo : null
}

function mateAteDa(posicao: Pick<PosicaoMontada, 'mateAte'>): number {
  return inteiroEntre(posicao.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
}

/** O tabuleiro do começo: as peças, as regras e os direitos de roque de quem ainda não andou. */
function tabDoComeco(posicao: PosicaoMontada): Tab {
  return tabDasExtras(posicao.pecas, posicao.lado, { ...(posicao.regras !== undefined ? { regras: posicao.regras } : {}) })
}

/** A posição presta? O mínimo de lances, ou por que não (o texto da ficha). */
export function conferirPosicao(posicao: PosicaoMontada): Conferencia {
  const { lado, pecas } = posicao
  const conta = (cor: PecaDoXadrez['cor'], tipo?: TipoDaPeca) => pecas.filter((p) => p.cor === cor && (tipo === undefined || p.tipo === tipo)).length
  if (pecas.some((p) => p.tipo === 'peao' && ((p.cor === 'branca' && p.casa < lado) || (p.cor === 'preta' && p.casa >= lado * (lado - 1))))) return { valida: false, motivo: 'Há um peão na última fileira: ali ele já teria virado outra peça.' }
  const tab = tabDoComeco(posicao)
  if (posicao.objetivo === 'mate') {
    const ate = mateAteDa(posicao)
    if (conta('preta', 'rei') !== 1) return { valida: false, motivo: conta('preta', 'rei') === 0 ? 'Falta o rei preto: é nele que se dá o mate.' : 'Só cabe um rei preto.' }
    if (conta('branca', 'rei') > 1) return { valida: false, motivo: 'Só cabe um rei branco.' }
    if (conta('branca') === 0) return { valida: false, motivo: 'Ponha as peças brancas, as do jogador.' }
    if (emXeque(tab, lado, false)) return { valida: false, motivo: 'O rei preto já começa em xeque: as brancas o capturariam.' }
    if (lancesLegais(tab, lado, true).length === 0) return { valida: false, motivo: 'As brancas não têm lance nesta posição.' }
    // O selo só nasce quando a busca de sempre bate no teto nesta mesma chave (a versão da busca e dos tetos entra nela): com ele, a
    // busca de sempre daria 'complexa' de novo, então pular a busca dá a mesma decisão, sem os ~150 ms dela.
    const selo = seloQueVale(posicao)
    if (selo !== null) return { valida: true, minimo: selo.minimo, longa: true }
    const minimo = mateMinimoDoTab(tab, lado, ate, tetoDaConferencia(ate))
    if (minimo === 'complexa') return { valida: false, complexa: true, motivo: ate > MATE_MAX ? `Posição complexa demais para a busca conferir o mate em até ${ate}: tire algumas peças ou baixe o mate para ${MATE_MAX}.` : 'Posição complexa demais para a busca conferir: tire algumas peças.' }
    if (minimo === null) return { valida: false, motivo: `Não há mate forçado em até ${ate} lances.` }
    return { valida: true, minimo }
  }
  const brancas = conta('branca')
  if (brancas === 0) return { valida: false, motivo: 'Ponha uma peça branca para levar às marcas.' }
  if (brancas > BRANCAS_NAS_MARCAS_MAX) return { valida: false, motivo: `No máximo ${BRANCAS_NAS_MARCAS_MAX} peças brancas andam nas marcas.` }
  if (posicao.marcas.length === 0) return { valida: false, motivo: 'Ponha ao menos uma marca no tabuleiro.' }
  if (posicao.marcas.some((m) => (tab[m.casa] ?? 0) < 0)) return { valida: false, motivo: 'Há uma marca debaixo de uma sentinela preta.' }
  if (TIPOS_DA_PECA.some((tipo) => posicao.marcas.filter((m) => m.tipo === tipo).length > conta('branca', tipo))) return { valida: false, motivo: 'Cada marca pede uma peça branca do tipo dela, e falta peça.' }
  const minimo = minimoNasMarcasDoTab(tab, lado, posicao.marcas)
  if (minimo === 0) return { valida: false, motivo: 'As peças já começam nas marcas.' }
  if (minimo === 'complexa') return { valida: false, motivo: 'Posição complexa demais para a busca conferir: tire algumas peças.' }
  if (minimo === null) return { valida: false, motivo: 'Por essas regras as peças não chegam às marcas.' }
  return { valida: true, minimo }
}

/** A resposta da conferência longa: a conferência, o selo (quando ela fechou onde a de sempre bateu no teto) e o trabalho gasto. */
export interface ConferenciaLonga {
  conferencia: Conferencia
  selo: SeloDoXadrez | null
  trabalho: number
}

/** Quem "joga" a linha na conferência longa (só para o `aplicarLance` devolver a resposta das pretas no `ultima`). */
const QUEM_DA_CONFERENCIA: QuemMexe = { personagemId: null, tokenId: '', nome: '' }

/**
 * A CONFERÊNCIA DO EDITOR (30/11, 2ª leva), no worker: primeiro a de sempre,
 * a mesma do host; só quando ela bate no teto (no mate), a busca longa acha o
 * mínimo e a linha que resolve, numa busca só e com o teto dela. A linha é
 * jogada pelo `aplicarLance`, o caminho do host, com o selo provisório: as
 * pretas respondem como o host vai responder e a linha só vira selo se termina
 * em mate. O host nunca discorda: ele aceita o selo pela chave e, sem selo, faz
 * a conferência de sempre, que é a primeira daqui.
 */
export function conferirPosicaoLonga(xadrez: XadrezDoPuzzle, teto: number = TETO_DA_CONFERENCIA_LONGA): ConferenciaLonga {
  const { selo: _velho, ...semSelo } = xadrez
  const curta = conferirPosicao(semSelo)
  if (curta.valida || curta.complexa !== true || xadrez.objetivo !== 'mate') return { conferencia: curta, selo: null, trabalho: trabalhoDaUltima }
  const { lado } = xadrez
  const ate = mateAteDa(xadrez)
  const busca: Busca = { nos: 0, teto, memo: new Map() }
  const naoFechou = (motivo: string): ConferenciaLonga => ({ conferencia: { valida: false, motivo }, selo: null, trabalho: busca.nos })
  try {
    const comeco = mateNaBusca(tabDoComeco(semSelo), lado, ate, busca)
    if (comeco === null) return naoFechou(`Não há mate forçado em até ${ate} lances.`)
    const chave = chaveDoSelo(semSelo)
    const provisorio: XadrezDoPuzzle = { ...semSelo, selo: { chave, minimo: comeco.minimo, linha: [{ de: comeco.lance.de, para: comeco.lance.para }] } }
    const linha: LanceDoSelo[] = []
    let progresso: XadrezNoProgresso | undefined
    let lance: Lance | null = comeco.lance
    for (let i = 0; i < comeco.minimo && lance !== null; i++) {
      const feito = aplicarLance(progresso, provisorio, { tipo: 'lance', ...lance }, QUEM_DA_CONFERENCIA)
      if (typeof feito === 'string') break
      progresso = feito
      const resposta = feito.ultima?.resposta ?? null
      linha.push({ de: lance.de, para: lance.para, ...(lance.promove !== undefined ? { promove: lance.promove } : {}), ...(resposta !== null ? { resposta } : {}) })
      if (xadrezResolvido(progresso, provisorio)) {
        return { conferencia: { valida: true, minimo: comeco.minimo, longa: true }, selo: { chave, minimo: comeco.minimo, linha }, trabalho: busca.nos }
      }
      lance = mateNaBusca(tabNoProgresso(progresso, provisorio), lado, ate, busca)?.lance ?? null
    }
    return naoFechou('A busca longa achou o mate, mas a linha não fechou no jogo: tire algumas peças ou baixe o mate.')
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
    return { conferencia: { valida: false, complexa: true, motivo: `Complexa demais até para a conferência longa (${SEGUNDOS_DA_CONFERENCIA_LONGA} s de busca): tire algumas peças ou baixe o mate.` }, selo: null, trabalho: busca.nos }
  }
}

/** A posição que o jogo usa: a do mestre, se presta; senão, a primeira pronta do mesmo objetivo. */
export interface PosicaoDoJogo {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  minimo: number
  /** As regras que valem (ausente = nenhuma) e o mate mais longo da busca. */
  regras?: RegrasDoXadrez
  ate: number
  /** Ausente = a do mestre; presente = a dele não presta e o jogo usa esta pronta. */
  trocadaPor?: PosicaoPronta
}

const posicoes = new Map<string, PosicaoDoJogo>()

/** A forma da posição. As regras e o mate mais longo só entram quando ligados: a chave de um puzzle salvo antes não muda. */
function chaveDaPosicao(posicao: PosicaoMontada): string {
  const pecas = posicao.pecas.map((p) => `${p.casa}${p.cor[0]}${p.tipo}`).join(',')
  const marcas = posicao.objetivo === 'marcas' ? posicao.marcas.map((m) => `${m.casa}${m.tipo}`).join(',') : ''
  const regras = bitsDasRegras(posicao.regras)
  const ate = posicao.objetivo === 'mate' ? mateAteDa(posicao) : MATE_MAX
  return `${posicao.lado}|${posicao.objetivo}|${pecas}|${marcas}${regras !== 0 ? `|r${regras}` : ''}${ate !== MATE_MAX ? `|a${ate}` : ''}`
}

export function posicaoDoJogo(xadrez: XadrezDoPuzzle): PosicaoDoJogo {
  // O selo entra na chave da memória (não na forma do tabuleiro): selada, a mesma posição deixa de usar a reserva.
  const selo = seloQueVale(xadrez)
  const chave = `${chaveDaPosicao(xadrez)}${selo !== null ? `|s${selo.minimo}` : ''}`
  const pronta = posicoes.get(chave)
  if (pronta !== undefined) return pronta
  const conferida = conferirPosicao(xadrez)
  let posicao: PosicaoDoJogo
  if (conferida.valida) {
    posicao = { lado: xadrez.lado, objetivo: xadrez.objetivo, pecas: xadrez.pecas.map((p) => ({ ...p })), marcas: xadrez.objetivo === 'marcas' ? xadrez.marcas.map((m) => ({ ...m })) : [], minimo: conferida.minimo, ate: mateAteDa(xadrez), ...(xadrez.regras !== undefined ? { regras: { ...xadrez.regras } } : {}) }
  } else {
    // A reserva joga com as regras do mestre; se nelas ela não vale, com as dela de antes (sem regras novas).
    const reserva = POSICOES_PRONTAS.find((p) => p.objetivo === xadrez.objetivo) ?? (POSICOES_PRONTAS[0] as PosicaoPronta)
    const comAsDele = conferirPosicao({ ...reserva, ...(xadrez.regras !== undefined ? { regras: xadrez.regras } : {}) })
    const regras = comAsDele.valida ? xadrez.regras : undefined
    const daReserva = comAsDele.valida ? comAsDele : conferirPosicao(reserva)
    posicao = { lado: reserva.lado, objetivo: reserva.objetivo, pecas: reserva.pecas.map((p) => ({ ...p })), marcas: reserva.marcas.map((m) => ({ ...m })), minimo: daReserva.valida ? daReserva.minimo : 1, ate: MATE_MAX, trocadaPor: reserva, ...(regras !== undefined ? { regras: { ...regras } } : {}) }
  }
  if (posicoes.size >= MATES_MAX) posicoes.clear()
  posicoes.set(chave, posicao)
  return posicao
}

/** O que muda o tabuleiro: quando o mestre troca a posição (ou as regras), a partida volta ao começo. */
export function formaDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  return chaveDaPosicao(posicaoDoJogo(xadrez))
}

// ------------------------------------------------------------------ o jogo

/** O tabuleiro de agora: o guardado, se a posição é a mesma (com o roque e o en passant dele); senão, o começo. */
function tabNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): Tab {
  const posicao = posicaoDoJogo(xadrez)
  if (progresso === undefined || progresso.posicao !== formaDoTabuleiro(xadrez)) return tabDoComeco(posicao)
  const { lado } = posicao
  return montar(lerPecas(progresso.pecas, lado), lado, { regras: bitsDasRegras(posicao.regras), direitos: inteiroEntre(progresso.direitos, 0, ROQUE_BRANCAS | ROQUE_PRETAS, 0), ep: inteiroEntre(progresso.enPassant, 0, lado * lado - 1, -1) })
}

/** As peças de agora: as guardadas, se a posição é a mesma; senão, o começo. */
export function pecasNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): PecaDoXadrez[] {
  return desmontar(tabNoProgresso(progresso, xadrez), posicaoDoJogo(xadrez).lado)
}

function lancesNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): number {
  return progresso?.posicao === formaDoTabuleiro(xadrez) ? progresso.lances : 0
}

/** Como a partida está, com as brancas na vez: resolvida, seguindo, sem caminho daqui, afogada ou perdida. */
function estadoDoTab(tab: Tab, posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo' | 'marcas' | 'ate'>): EstadoDoXadrez {
  const { lado } = posicao
  if (posicao.objetivo === 'marcas') {
    if (marcasCheias(tab, posicao.marcas)) return 'resolvido'
    return minimoNasMarcasDoTab(tab, lado, posicao.marcas) === null ? 'escapou' : 'jogando'
  }
  if (achar(tab, lado, -1) < 0) return 'perdeu'
  const pretasNaVez = lancesLegais(tab, lado, false)
  if (emXeque(tab, lado, false)) return pretasNaVez.length === 0 ? 'resolvido' : 'jogando'
  const brancasNaVez = lancesLegais(tab, lado, true)
  if (brancasNaVez.length === 0) return emXeque(tab, lado, true) ? 'perdeu' : 'afogado'
  // Sem mate forçado em até `ate` daqui (ainda dá para ganhar com mais lances do que o mínimo, se o lance errado deixou).
  return mateMinimoDoTab(tab, lado, posicao.ate, TETO_DO_AINDA) === null ? 'escapou' : 'jogando'
}

/** A mesa como a tela a conhece (a vista do host): o tamanho, o objetivo, as regras e o estado do roque e do en passant. */
export interface ContextoDaMesa extends ExtrasDaMesa {
  lado: number
  objetivo: ObjetivoDoXadrez
  marcas?: readonly MarcaDoXadrez[]
  mateAte?: number
}

/** A mesa da vista: o que a tela passa às funções de lance (os direitos ausentes = nenhum, como o host mandou). */
export function contextoDaVista(vista: XadrezNaVista): ContextoDaMesa {
  return { lado: vista.lado, objetivo: vista.objetivo, marcas: vista.marcas, direitos: vista.direitos ?? 0, enPassant: vista.enPassant ?? null, ...(vista.regras !== undefined ? { regras: vista.regras } : {}) }
}

function lancesDaMesa(tab: Tab, mesa: Pick<ContextoDaMesa, 'lado' | 'objetivo'>): Lance[] {
  return mesa.objetivo === 'mate' ? lancesLegais(tab, mesa.lado, true) : lancesNasMarcas(tab, mesa.lado)
}

/** Os lances da peça branca da casa agora (com a peça de cada promoção à escolha). */
export function lancesDaPeca(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, casa: number): Lance[] {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if ((tab[casa] ?? 0) <= 0) return []
  return lancesDaMesa(tab, mesa).filter((l) => l.de === casa)
}

/** Para onde a peça branca da casa pode ir agora (a tela mostra os pontos; o host confere de novo). */
export function destinosDaPeca(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, casa: number): number[] {
  return [...new Set(lancesDaPeca(pecas, mesa, casa).map((l) => l.para))]
}

/** O jeito do lance, para a tela e o leitor de tela: roque (pequeno, para o lado h; grande, para o lado a), en passant, promoção, captura ou lance. */
export type JeitoDoLance = 'roque-pequeno' | 'roque-grande' | 'en-passant' | 'promocao' | 'captura' | 'lance'

export function jeitoDoLance(pecas: readonly PecaDoXadrez[], lado: number, de: number, para: number): JeitoDoLance {
  const mexe = pecas.find((p) => p.casa === de)
  const alvo = pecas.find((p) => p.casa === para)
  const dx = (para % lado) - (de % lado)
  if (mexe?.tipo === 'rei' && Math.abs(dx) === 2) return dx > 0 ? 'roque-pequeno' : 'roque-grande'
  if (mexe?.tipo === 'peao' && Math.floor(para / lado) === (mexe.cor === 'branca' ? 0 : lado - 1)) return 'promocao'
  if (mexe?.tipo === 'peao' && dx !== 0 && alvo === undefined) return 'en-passant'
  return alvo !== undefined ? 'captura' : 'lance'
}

/** O lance pede a escolha da peça (o peão chega ao fim e a promoção é à escolha). */
export function pedeEscolha(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, de: number, para: number): boolean {
  return lancesDaPeca(pecas, mesa, de).some((l) => l.para === para && l.promove !== undefined)
}

function casaGuardadaNoTab(tab: Tab, lado: number, de: number, para: number): boolean {
  return (tab[de] ?? 0) > 0 && destinos(tab, lado, de, false).includes(para) && atacada(aplicar(tab, lado, de, para), lado, para, false)
}

/** Nas marcas: o lance que a regra da peça permite, mas cai numa casa guardada (a tela explica por quê). */
export function casaGuardada(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, de: number, para: number): boolean {
  if (mesa.objetivo !== 'marcas') return false
  return casaGuardadaNoTab(tabDasExtras(pecas, mesa.lado, mesa), mesa.lado, de, para)
}

/** As casas que as sentinelas guardam agora (a tela as hachura nas marcas). */
export function casasGuardadas(pecas: readonly PecaDoXadrez[], lado: number): number[] {
  const tab = montar(pecas, lado)
  const saida: number[] = []
  for (let casa = 0; casa < lado * lado; casa++) if ((tab[casa] ?? 0) === 0 && atacada(tab, lado, casa, false)) saida.push(casa)
  return saida
}

/** Só o lance do jogador aplicado (a previsão da tela, antes da resposta): o roque leva a torre, o en passant tira o peão, a promoção vira a peça. */
export function pecasDepoisDoLance(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, lance: Lance): PecaDoXadrez[] {
  return desmontar(aplicar(tabDasExtras(pecas, mesa.lado, mesa), mesa.lado, lance.de, lance.para, lance.promove), mesa.lado)
}

/** O rei de uma cor está em xeque nestas peças. */
export function reiEmXeque(pecas: readonly PecaDoXadrez[], lado: number, cor: PecaDoXadrez['cor']): boolean {
  return emXeque(montar(pecas, lado), lado, cor === 'branca')
}

/** A peça em que o peão virou neste lance (o leitor de tela diz); `undefined` = não houve promoção. */
function promovidaNo(antes: Tab, depois: Tab, de: number, para: number): TipoDaPeca | undefined {
  if (Math.abs(antes[de] ?? 0) !== 6 || Math.abs(depois[para] ?? 0) === 6) return undefined
  return DO_CODIGO[Math.abs(depois[para] ?? 0)]
}

/** O roque e o en passant que ficam para o próximo lance (só o que existe vai ao progresso). */
function estadoQueFica(tab: Tab, lado: number): Pick<XadrezNoProgresso, 'direitos' | 'enPassant'> {
  const direitos = direitosDo(tab, lado)
  const ep = epDo(tab, lado)
  return { ...(direitos !== 0 ? { direitos } : {}), ...(ep >= 0 ? { enPassant: ep } : {}) }
}

/**
 * O jogador fez um lance: o progresso novo (com a resposta das pretas, no mate,
 * ou o passo das sentinelas, nas marcas que andam), `'ilegal'` (a peça não anda
 * assim, ou deixaria o próprio rei em xeque), `'guardada'` (nas marcas, a casa
 * está guardada), `'parada'` (a partida acabou sem mate: só o Recomeçar) ou
 * `'mudou'` (não há peça branca ali). Na promoção à escolha sem peça pedida, a
 * dama.
 */
export function aplicarLance(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle, acao: AcaoDeLance, quem?: QuemMexe): XadrezNoProgresso | 'ilegal' | 'guardada' | 'parada' | 'mudou' {
  const posicao = posicaoDoJogo(xadrez)
  const { lado } = posicao
  const tab = tabNoProgresso(progresso, xadrez)
  if ((tab[acao.de] ?? 0) <= 0) return 'mudou'
  const estado = estadoDoTab(tab, posicao)
  if (estado === 'afogado' || estado === 'perdeu' || estado === 'resolvido') return 'parada'
  const daPeca = lancesDaMesa(tab, posicao).filter((l) => l.de === acao.de && l.para === acao.para)
  if (daPeca.length === 0) return posicao.objetivo === 'marcas' && casaGuardadaNoTab(tab, lado, acao.de, acao.para) ? 'guardada' : 'ilegal'
  const lance = daPeca.find((l) => l.promove === acao.promove) ?? daPeca.find((l) => l.promove === 'dama') ?? (daPeca[0] as Lance)
  let depois: Tab
  let final: Tab
  let resposta: Lance | null = null
  if (posicao.objetivo === 'mate') {
    depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    resposta = respostaDasPretas(depois, lado, Math.max(1, Math.min(posicao.ate, posicao.minimo)))
    final = resposta === null ? depois : aplicar(depois, lado, resposta.de, resposta.para, resposta.promove)
  } else {
    const feito = lanceNasMarcas(tab, lado, posicao.marcas, lance)
    depois = feito.depois
    final = feito.final
    resposta = feito.passo
  }
  const promove = promovidaNo(tab, depois, lance.de, lance.para)
  const promoveDela = resposta === null ? undefined : promovidaNo(depois, final, resposta.de, resposta.para)
  return {
    posicao: formaDoTabuleiro(xadrez),
    pecas: desmontar(final, lado),
    lances: Math.min(LANCES_MAX, lancesNoProgresso(progresso, xadrez) + 1),
    ...estadoQueFica(final, lado),
    ...(quem !== undefined
      ? {
          ultima: {
            de: lance.de,
            para: lance.para,
            por: quem,
            ...(promove !== undefined ? { promove } : {}),
            ...(resposta !== null ? { resposta: { de: resposta.de, para: resposta.para, ...(promoveDela !== undefined ? { promove: promoveDela } : {}) }, antes: desmontar(depois, lado) } : {}),
          },
        }
      : {}),
  }
}

/** O lance resolve o puzzle (o mate dado, ou toda marca com a sua peça). */
export function xadrezResolvido(progresso: XadrezNoProgresso, xadrez: XadrezDoPuzzle): boolean {
  return estadoDoTab(tabNoProgresso(progresso, xadrez), posicaoDoJogo(xadrez)) === 'resolvido'
}

/** O Recomeçar: as peças como estavam, com os direitos de roque do começo (os lances continuam contando). `null` = já está no começo. */
export function recomecarOTabuleiro(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const posicao = posicaoDoJogo(xadrez)
  const comeco = tabDoComeco(posicao)
  if (tabNoProgresso(progresso, xadrez).join(',') === comeco.join(',')) return null
  return { posicao: formaDoTabuleiro(xadrez), pecas: posicao.pecas.map((p) => ({ ...p })), lances: lancesNoProgresso(progresso, xadrez), ...estadoQueFica(comeco, posicao.lado) }
}

/**
 * A linha que resolve, lance a lance das brancas, com as pretas respondendo
 * pela defesa do motor (o Ver resolvido do editor, a vitrine e o robô). Vazia =
 * não achou (nunca numa posição que a conferência aceitou).
 */
export function linhaQueResolve(xadrez: XadrezDoPuzzle, progresso?: XadrezNoProgresso): Lance[] {
  const posicao = posicaoDoJogo(xadrez)
  if (posicao.objetivo === 'marcas') {
    // Nas marcas ninguém responde (ou as sentinelas andam pela regra fixa): a linha é o caminho da busca em largura, de uma vez.
    const caminho = caminhoNasMarcas(tabNoProgresso(progresso, xadrez), posicao.lado, posicao.marcas)
    return Array.isArray(caminho) ? caminho : []
  }
  const doSelo = linhaDoSelo(xadrez, tabNoProgresso(progresso, xadrez))
  if (doSelo !== null) return doSelo.map(({ de, para, promove }) => ({ de, para, ...(promove !== undefined ? { promove } : {}) }))
  const linha: Lance[] = []
  let atual = progresso
  for (let i = 0; i < posicao.minimo + posicao.ate + 8; i++) {
    const tab = tabNoProgresso(atual, xadrez)
    if (estadoDoTab(tab, posicao) === 'resolvido') return linha
    const lance = melhorLanceDoMate(tab, posicao.lado, posicao.ate)
    if (lance === null) return []
    linha.push(lance)
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return []
    atual = feito
  }
  return []
}

/** O lance das brancas que mais encurta o caminho daqui (a busca; o robô). `null` = nenhum. */
export function melhorLance(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa): Lance | null {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if (mesa.objetivo === 'marcas') {
    const caminho = caminhoNasMarcas(tab, mesa.lado, mesa.marcas ?? [])
    return Array.isArray(caminho) ? (caminho[0] ?? null) : null
  }
  return melhorLanceDoMate(tab, mesa.lado, inteiroEntre(mesa.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX))
}

/** Quanto falta daqui na mesa da vista (o robô e o gráfico do estado): o mínimo de lances; `null` = sem caminho. */
export function faltaNaMesa(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa): number | null | 'complexa' {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if (mesa.objetivo === 'marcas') return minimoNasMarcasDoTab(tab, mesa.lado, mesa.marcas ?? [])
  const ate = inteiroEntre(mesa.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
  return mateMinimoDoTab(tab, mesa.lado, ate, tetoDaConferencia(ate))
}

/**
 * O resto da linha do selo daqui (a posição de agora é uma das da linha, com
 * as pretas respondendo como o host responde), jogado sem busca: só o
 * `aplicar`. `null` = sem selo que valha, a reserva no lugar, ou fora da linha.
 */
function linhaDoSelo(xadrez: XadrezDoPuzzle, agora: Tab): LanceDoSelo[] | null {
  const selo = seloQueVale(xadrez)
  const posicao = posicaoDoJogo(xadrez)
  if (selo === null || posicao.trocadaPor !== undefined) return null
  const { lado } = posicao
  const alvo = agora.join(',')
  let tab = tabDoComeco(posicao)
  for (let k = 0; k < selo.linha.length; k++) {
    if (tab.join(',') === alvo) return selo.linha.slice(k)
    const lance = selo.linha[k] as LanceDoSelo
    tab = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    if (lance.resposta !== undefined) tab = aplicar(tab, lado, lance.resposta.de, lance.resposta.para, lance.resposta.promove)
  }
  return null
}

/** O fim da linha do selo, sem busca (o Ver resolvido da posição selada). `null` = sem selo que valha. */
function resolvidoPeloSelo(xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const posicao = posicaoDoJogo(xadrez)
  const linha = linhaDoSelo(xadrez, tabDoComeco(posicao))
  if (linha === null) return null
  let tab = tabDoComeco(posicao)
  for (const lance of linha) {
    tab = aplicar(tab, posicao.lado, lance.de, lance.para, lance.promove)
    if (lance.resposta !== undefined) tab = aplicar(tab, posicao.lado, lance.resposta.de, lance.resposta.para, lance.resposta.promove)
  }
  return estadoDoTab(tab, posicao) === 'resolvido' ? { posicao: formaDoTabuleiro(xadrez), pecas: desmontar(tab, posicao.lado), lances: 0, ...estadoQueFica(tab, posicao.lado) } : null
}

/** O tabuleiro resolvido (o Ver resolvido do editor e a vitrine): a linha que resolve, jogada até o fim. */
export function xadrezResolvidoNoProgresso(xadrez: XadrezDoPuzzle): XadrezNoProgresso {
  const selado = resolvidoPeloSelo(xadrez)
  if (selado !== null) return selado
  let atual: XadrezNoProgresso | undefined
  for (const lance of linhaQueResolve(xadrez)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') break
    atual = feito
  }
  const posicao = posicaoDoJogo(xadrez)
  return atual === undefined ? { posicao: formaDoTabuleiro(xadrez), pecas: posicao.pecas, lances: 0, ...estadoQueFica(tabDoComeco(posicao), posicao.lado) } : { ...atual, lances: 0 }
}

/** A um lance do fim (o `&quase=1` da vitrine e os testes): a linha que resolve, menos o último lance. */
export function umLanceDoFim(xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const linha = linhaQueResolve(xadrez)
  if (linha.length < 2) return null
  let atual: XadrezNoProgresso | undefined
  for (const lance of linha.slice(0, -1)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return null
    atual = feito
  }
  return atual === undefined ? null : { ...atual, lances: 0 }
}

// ------------------------------------------------------------------ os textos e a vista

function textoDoMinimo(posicao: PosicaoDoJogo): string {
  return posicao.objetivo === 'mate' ? `mate em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}` : `resolve em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}, no mínimo`
}

/** As regras ligadas em palavras ("passo duplo, en passant, roque, promoção à escolha"); vazio = nenhuma. */
export function textoDasRegras(regras: RegrasDoXadrez | undefined, objetivo: ObjetivoDoXadrez): string {
  const bits = bitsDasRegras(regras)
  const partes = [
    ...((bits & R_DUPLO) !== 0 ? ['passo duplo'] : []),
    ...((bits & R_EP) !== 0 ? ['en passant'] : []),
    ...((bits & R_ROQUE) !== 0 ? ['roque'] : []),
    ...((bits & R_ESCOLHA) !== 0 ? ['promoção à escolha'] : []),
    ...((bits & R_SENTINELAS) !== 0 && objetivo === 'marcas' ? ['sentinelas que andam'] : []),
  ]
  return partes.join(', ')
}

/** O tabuleiro em uma linha, para a ficha e o painel do mestre ("Tabuleiro 6 x 6, 5 peças; mate em 2 lances; com roque"). */
export function textoDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const troca = posicao.trocadaPor !== undefined ? ` (a posição montada não vale: o jogo usa a pronta "${posicao.trocadaPor.nome}")` : ''
  const regras = textoDasRegras(posicao.regras, posicao.objetivo)
  return `Tabuleiro ${posicao.lado} x ${posicao.lado}, ${posicao.pecas.length} ${posicao.pecas.length === 1 ? 'peça' : 'peças'}; ${textoDoMinimo(posicao)}${regras !== '' ? `; com ${regras}` : ''}${troca}`
}

const TEXTO_DO_ESTADO: Readonly<Record<Exclude<EstadoDoXadrez, 'jogando'>, string>> = {
  resolvido: 'resolvido',
  escapou: 'sem caminho daqui (só o Recomeçar resolve)',
  afogado: 'afogado: as pretas sem lance e sem xeque (só o Recomeçar resolve)',
  perdeu: 'as brancas levaram mate (só o Recomeçar resolve)',
}

/** O andamento para o mestre: os lances e como a partida está. */
export function textoDoXadrez(xadrez: XadrezDoPuzzle, progresso: ProgressoDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const lances = lancesNoProgresso(progresso.xadrez, xadrez)
  const estado = estadoDoTab(tabNoProgresso(progresso.xadrez, xadrez), posicao)
  return `${lances} ${lances === 1 ? 'lance' : 'lances'} (${textoDoMinimo(posicao)})${estado === 'jogando' ? '' : `; ${TEXTO_DO_ESTADO[estado]}`}`
}

/** O tabuleiro para o jogador, por lista branca: as peças, as marcas, as regras, o roque e o en passant de agora e os lances, nunca a linha que resolve. */
export function xadrezNaVista(xadrez: XadrezDoPuzzle, progresso: XadrezNoProgresso | undefined): XadrezNaVista {
  const posicao = posicaoDoJogo(xadrez)
  const { lado } = posicao
  const tab = tabNoProgresso(progresso, xadrez)
  const mesma = progresso?.posicao === formaDoTabuleiro(xadrez)
  const ultima = mesma ? progresso?.ultima : undefined
  const fica = estadoQueFica(tab, lado)
  return {
    lado,
    objetivo: posicao.objetivo,
    acabamento: xadrez.acabamento,
    pecas: desmontar(tab, lado),
    marcas: posicao.marcas.map((m) => ({ ...m })),
    lances: lancesNoProgresso(progresso, xadrez),
    minimo: posicao.minimo,
    estado: estadoDoTab(tab, posicao),
    ultima:
      ultima === undefined
        ? null
        : {
            de: ultima.de,
            para: ultima.para,
            por: ultima.por.nome,
            ...(ultima.promove !== undefined ? { promove: ultima.promove } : {}),
            resposta: ultima.resposta === undefined ? null : { de: ultima.resposta.de, para: ultima.resposta.para, ...(ultima.resposta.promove !== undefined ? { promove: ultima.resposta.promove } : {}) },
            antes: ultima.antes === undefined ? null : lerPecas(ultima.antes, lado),
          },
    ...(posicao.regras !== undefined && bitsDasRegras(posicao.regras) !== 0 ? { regras: { ...posicao.regras } } : {}),
    ...(fica.direitos !== undefined ? { direitos: fica.direitos } : {}),
    ...(fica.enPassant !== undefined ? { enPassant: fica.enPassant } : {}),
  }
}
