import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo, FaltaDoArranjo, QuantidadeDoInterior } from './arranjo'
import { novoEstado, pecaNoMundo, puxaoAteAFace, type AjusteNaParede, type Colocada, type PecaPosta } from './colocacao'
import { BIT_DO_LADO, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'
import {
  casasNoMundo, chanceDasCanecas, CHAPEU, comCanecas, comSoleiras, ESTANTE_DE_BARRIS, mesaDeCanecas, mesaGrande, notaDaPorta, type OpcoesDaTaverna, PECA_DO_CHAPEU, penduradosDaQuantidade, porCesto,
  semPenduradoNaFrente, semPenduradoQueTapa,
} from './lote2DaTaverna'
import { encherDeMesas, filaDeCompridas, porCanto, serieDeReservados, TIPOS, type Arrumando, type NotaDoGrupo } from './mesasDaTaverna'
import type { ArrumacaoDoSalao, VarianteDoInterior } from './modelos'
import { conferirNoMundo, empurrarAFila } from './naFace'
import { alvoDaQuantidade } from './quantidade'
import { ehRenteAoPiso } from './rentesAoPiso'
import { anelLivre, assento, casa, casaLocal, deDentro, emGrupo, pecasQueContam, pegadaLocal, por, reservar, temEncosto, type BlocoLocal, type Salao } from './salao'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA TAVERNA (20/12/2026; o dono: "horrível, não parece real"; referências vistas em
 * `docs/design/referencias-casas/taverna.md` §2 e as regras com número de `objetos-e-paredes.md`). No salão retangular
 * de 7x9 casas para cima, a taverna medieval não sai mais pelo sorteio de peça a peça do `arranjo.ts`: sai por uma
 * das arrumações típicas, cada uma com a sua cara, sorteada pela semente:
 *   - `balcao` (A): o balcão no fundo, a 1 casa da parede (o corredor de quem serve), a prateleira e os barris na parede
 *     de trás, a lareira numa parede lateral com a boca livre, as mesas misturadas em xadrez irregular;
 *   - `fileiras` (B): o balcão numa parede lateral e uma fila de 2 a 3 mesas compridas com banco dos dois lados,
 *     perpendiculares à parede do fundo, com 1 casa entre elas; redondas nas sobras;
 *   - `fogoCentral` (C): o fogo no meio com 1 casa livre em volta e as mesas em volta dele (com os bancos virados para
 *     ele, quando cabem), as compridas perto das laterais, as redondas nos cantos;
 *   - `reservados` (D): o balcão no fundo, os reservados (banco, mesa, banco) em série numa lateral, a lareira na outra.
 * Regras de todas: 1 casa entre um grupo e outro e entre o grupo e a parede (regra 4); cadeira só na mesa, a 0-0,25
 * casa da beira, puxada e torta de 0 a 18° (regra 8); nunca 3 mesas iguais em grade nem 3 soltas iguais em fila
 * (regra 9); barril na parede (regra 10); a prateleira com fundo de 0,6 (regra 11); nada pequeno solto (regra 12). O
 * balcão de taverna já traz as banquetas desenhadas: nenhuma banqueta a mais na frente dele (regra 6). Na mesa, pratos,
 * vela ou centro de mesa, diferente de uma para outra; eles não contam no teto de peças (são a mesa posta).
 * Sem lugar para o balcão, a arrumação seguinte; sem nenhuma, o arranjo de sempre (`arranjo.ts`).
 *
 * 2ª VOLTA (20/12/2026; a imagem da 1ª mostrou o meio do salão grande vazio, o balcão curto e a C sem mesa). A régua
 * medida no R6 e no R12 (`taverna.md` §6) manda: o salão enche de grupos até o maior vazio ser de 3 a 4 casas
 * (`mesasDaTaverna.ts`); o teto de peças não conta assento e cresce com a área; o balcão cresce com a parede (~1/3);
 * da porta ao balcão fica a faixa livre de 2 casas (regra 3); a C sempre leva mesas em volta do fogo. Os 6 objetos do
 * lote 1 (3c4d48d19) entram onde servem: a prateleira de garrafas atrás do balcão, o barril no cavalete na ponta dele,
 * a lareira de coifa na parede, a lareira central no meio do salão de 200 casas para cima, o banco de encosto alto no
 * reservado e a redonda de seis no lugar da redonda de 4 cadeiras. O estoque (a prateleira de depósito, o barril) e os
 * bancos do fogo e das compridas continuam os de antes.
 *
 * 3ª VOLTA (20/12/2026, o lote 2 do estúdio; as regras L2-1 a L2-7 em `taverna.md` §2): a estante de barris em baias na
 * parede de trás do balcão (aqui, `porBalcaoDe`), o reservado medieval e o banco v2 na D (`mesasDaTaverna.ts`), e a
 * soleira, o chapéu no prego e o cesto do teto (`lote2DaTaverna.ts`). As canecas e o jarro ficam fora.
 */

/** O salão em que a arrumação vale: o lado menor e o maior, em casas, e quanto da caixa é sala (retângulo, não o L). */
const LADO_MENOR_DO_SALAO = 7
const LADO_MAIOR_DO_SALAO = 9
const SALA_NA_CAIXA = 0.85
/** A partir desta fundura (casas), o balcão fica 1 casa mais para dentro e a prateleira vai atrás dele. */
const FUNDURA_DO_BALCAO_LARGO = 11
/** O teto de peças pedido vale para um salão deste tamanho (casas, o 12x9) e cresce com a área do salão. */
const CASAS_DO_TETO = 108
/**
 * O teto pela área, em peças de chão por casa: o limite de cima da régua (o salão do Lame Barghest, de Dyson Logos, tem
 * 9,4 por 100 casas, o mais cheio das referências medidas, mais o erro de 1 peça da contagem). Vale o menor entre este
 * e o teto pedido, crescido com a área. Com 0,095 o teto chegava antes do meio do salão encher (o vazio de 5 casas).
 */
const PECAS_POR_CASA = 0.1
/** O piso pela área (o salão do Monster Tavern, da OGA, tem 6,3 por 100 casas, o mais vazio das referências). */
const PISO_POR_CASA = 0.06
/** Quantas vezes o completar tenta uma peça de parede antes de desistir. */
const TENTATIVAS_DO_PISO = 8
/** O id do estoque que a quantidade Muita põe na parede além do da Média (sai se tapar a chegada a pé). */
const ESTOQUE_A_MAIS = 'estoqueAMais'
/** O vão (lado do quadrado livre, em casas) que ganha um pilar, e quantos pilares no máximo (a régua: vazio de até 4). */
const VAO_DO_PILAR = 5
/** Abaixo destas casas o salão é apertado: o estoque do balcão encolhe. */
const CASAS_DO_SALAO_APERTADO = 130
const PILARES_ATE = 2
/** A lareira de parede (lote 1, 20/12/2026: a de coifa, 3 casas). */
const LAREIRA: TipoMobilia = 'lareiraDeCoifa'
/** A partir destas casas o fogo do meio é a lareira central (2x2); abaixo, a fogueira (1x1). */
const CASAS_DA_LAREIRA_CENTRAL = 200
/** O balcão mira esta fração da parede de trás dele (o dono: ~1/3) e nunca passa da outra (R6 e R12 medem 0,42). */
const BALCAO_NA_PAREDE = 1 / 3
const BALCAO_ATE = 0.45
/** O balcão mais curto que o salão apertado aceita, em fração da parede (o R12 tem o maior pedaço em 0,27). */
const BALCAO_MINIMO = 0.25
/** Da porta ao balcão, a faixa livre tem 2 casas de largura. */
const LARGURA_DA_FAIXA = 2
/** Quanto a sorte mexe na nota da posição do balcão e da lareira, em casas. */
const RUIDO = 3
/** A C precisa de pelo menos isto de mesas, e tenta o fogo em até tantas posições por forma. */
const MESAS_NO_FOGO_CENTRAL = 2
const POSICOES_DO_FOGO = 4
/**
 * L2-2 (lote 2): a estante de barris em baias (3 casas) fica com o meio a tanto da ponta do balcão, na parede de trás,
 * depois do barril no cavalete (que vai a 0,6): começa 2 casas depois da ponta. As tampas olham o salão: a casa da
 * frente fica livre.
 */
const PASSO_DA_ESTANTE = 3.5

/** Os pedaços do balcão (o de taverna, de 3 casas e banquetas desenhadas, e o comum, de 2) que somam o comprimento. */
function pedacosDoBalcao(parede: number): TipoMobilia[] {
  const alvo = parede * BALCAO_NA_PAREDE
  let melhor: TipoMobilia[] = ['balcaoDeTaverna']
  for (let deTaverna = 1; deTaverna <= 4; deTaverna += 1)
    for (const comum of [0, 1]) {
      const comprimento = 3 * deTaverna + 2 * comum
      if (comprimento > parede * BALCAO_ATE + 1e-9) continue
      const atual = 3 * melhor.filter((t) => t === 'balcaoDeTaverna').length + 2 * melhor.filter((t) => t === 'balcao').length
      // O mais perto do alvo; no empate, o mais comprido.
      const ponta: TipoMobilia[] = comum === 1 ? ['balcao'] : []
      if (Math.abs(comprimento - alvo) < Math.abs(atual - alvo) - 1e-9 || (Math.abs(comprimento - alvo) <= Math.abs(atual - alvo) + 1e-9 && comprimento > atual))
        melhor = [...Array<TipoMobilia>(deTaverna).fill('balcaoDeTaverna'), ...ponta]
    }
  return melhor
}

/** O balcão da parede e os mais curtos dele que ainda passam de 1/4 dela (o salão apertado tenta o curto antes de desistir). */
function balcoesDaParede(parede: number): TipoMobilia[][] {
  const opcoes = [pedacosDoBalcao(parede)]
  for (;;) {
    const ultimo = opcoes[opcoes.length - 1]
    const menor = ultimo.includes('balcao') ? ultimo.filter((t) => t !== 'balcao') : ultimo.slice(1)
    const comprimento = 3 * menor.filter((t) => t === 'balcaoDeTaverna').length + 2 * menor.filter((t) => t === 'balcao').length
    if (menor.length === 0 || comprimento < parede * BALCAO_MINIMO - 1e-9) return opcoes
    opcoes.push(menor)
  }
}

/**
 * O balcão de costas para o fundo (o norte local), a 1 casa da parede ou da prateleira de trás (regra 5), sem colar,
 * do comprimento de ~1/3 da parede: pedaços em linha, e o comum leva 1 banqueta por casa na frente (regra 6). No salão
 * fundo, a prateleira (fundo 0,6, regra 11) vai na parede atrás dele e o corredor de quem serve fica entre os dois; no
 * raso, a prateleira e os barris vão ao lado. Os barris encostam na parede (regra 10).
 */
function porBalcao(a: Arrumando, preferido: (x: number) => number): Colocada | null {
  const invertido = a.s.sorte() < 0.5
  for (const pedacos of balcoesDaParede(a.s.u2 - a.s.u1 + 1)) {
    const balcao = porBalcaoDe(a, preferido, invertido ? [...pedacos].reverse() : pedacos)
    if (balcao !== null) return balcao
  }
  return null
}

function porBalcaoDe(a: Arrumando, preferido: (x: number) => number, pedacos: readonly TipoMobilia[]): Colocada | null {
  const s = a.s
  const largo = s.v2 - s.v1 + 1 >= FUNDURA_DO_BALCAO_LARGO
  const costa = largo ? s.v1 + 2 : s.v1 + s.face + 1.03
  const linha = largo ? s.v1 + 2 : s.v1 + 1
  const larguras = pedacos.map((t) => Math.round(pegadaLocal(s, t, 'norte').w))
  const L = larguras.reduce((x, y) => x + y, 0)
  const opcoes: { u: number; nota: number }[] = []
  for (let u = s.u1 + 1; u + L <= s.u2; u += 1) opcoes.push({ u, nota: preferido(u + L / 2) + RUIDO * s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  for (const { u } of opcoes) {
    let balcao: Colocada | null = null
    const entrou = emGrupo(s, () => {
      let x = u
      for (const [k, tipo] of pedacos.entries()) {
        const w = larguras[k]
        const h = pegadaLocal(s, tipo, 'norte').h
        const desenhadas = tipo === 'balcaoDeTaverna'
        const col = por(s, 'balcao', tipo, { x: x + w / 2, y: costa + h / 2 }, 'norte', { bloco: { u: x, v: linha, w, h: desenhadas ? 2 : 1 }, chegada: ['sul'] })
        if (col === null) return false
        balcao ??= col
        // O balcão comum não traz banqueta: uma por casa, colada na frente.
        if (!desenhadas) for (let j = 0; j < w; j += 1) assento(s, 'balcao:banqueta', 'banqueta', costa + h, 'sul', x + j + 0.5, { u: x + j, v: linha + 1, w: 1, h: 1 }, false)
        x += w
      }
      return true
    })
    if (!entrou || balcao === null) continue
    // O corredor de quem serve e a frente dos fregueses: nada de móvel nelas.
    if (largo) reservar(s, { u: u - 1, v: s.v1 + 1, w: L + 2, h: 1 })
    reservar(s, { u: u - 1, v: linha + 2, w: L + 2, h: 1 })
    const naParede = (peca: string, tipo: TipoMobilia, x: number, chegada: readonly Lado[]): Colocada | null => {
      const { w, h } = pegadaLocal(s, tipo, 'norte')
      const u0 = Math.floor(x - w / 2 + 1e-6)
      const casas = Math.ceil(x + w / 2 - 1e-6) - u0
      for (let j = 0; j < casas; j += 1) if (!temEncosto(s, u0 + j, s.v1, 'norte')) return null
      return por(s, peca, tipo, { x, y: s.v1 + h / 2 }, 'norte', { encosta: true, chegada })
    }
    // Atrás do balcão comprido, a prateleira de garrafas do lote 1 (3 casas; duas no balcão de 6 ou mais: R8 e R12).
    if (largo && a.padrao !== 'pobre') for (const dx of L >= 6 ? [-1.5, 1.5] : [0]) naParede('prateleira', 'prateleiraDeGarrafas', u + L / 2 + dx, [])
    // Os barris: colados ao canto do balcão, de um lado ou dos dois; o primeiro de cada lado, no médio e no rico, é o
    // barril no cavalete do lote 1 (1,2 casa: o da torneira), e o seguinte fica uma casa depois dele.
    // No salão apertado (o 12x9), 1 barril e nenhuma prateleira ao lado: com o teto da régua (10 peças em 108 casas), o
    // estoque comia o lugar das mesas e o meio ficava com o vão de 5 casas.
    const apertado = (s.u2 - s.u1 + 1) * (s.v2 - s.v1 + 1) < CASAS_DO_SALAO_APERTADO
    const barris = apertado ? 1 : a.padrao === 'pobre' ? 2 : 3
    const lados = s.sorte() < 0.5 ? [-1, 1] : [1, -1]
    const cavalete = a.padrao !== 'pobre'
    // L2-2: no médio e no rico do salão que não é apertado, a estante de barris em baias no lugar do 2º barril do primeiro
    // lado em que ela cabe (o estoque não cresce), com a casa da frente livre.
    let ladoDaEstante = 0
    if (cavalete && !apertado)
      for (const lado of lados) {
        const x = lado < 0 ? u - PASSO_DA_ESTANTE : u + L + PASSO_DA_ESTANTE
        if (naParede('estante', ESTANTE_DE_BARRIS, x, ['sul']) === null) continue
        const { w, h } = pegadaLocal(s, ESTANTE_DE_BARRIS, 'norte')
        reservar(s, { u: Math.floor(x - w / 2 + 1e-6), v: s.v1 + Math.ceil(h - 1e-6), w: Math.round(w), h: 1 })
        ladoDaEstante = lado
        break
      }
    let postos = ladoDaEstante === 0 ? 0 : 1
    for (const lado of lados)
      for (let j = 0; j < 2 && postos < barris; j += 1) {
        if (lado === ladoDaEstante && j === 1) continue
        const tipo: TipoMobilia = cavalete && j === 0 ? 'barrilNoCavalete' : 'barril'
        const passo = cavalete ? [0.6, 2.5][j] : 0.5 + j
        const x = lado < 0 ? u - passo : u + L + passo
        if (naParede('barris', tipo, x, ['sul']) !== null) postos += 1
      }
    if (!largo && !apertado && a.padrao !== 'pobre') {
      for (const x of [u - 4.5, u + L + 4.5]) if (naParede('prateleira', 'prateleiraDeGarrafas', x, ['sul']) !== null) break
    }
    // Nada na parede logo atrás do balcão (a tocha caía no corredor de quem serve).
    reservar(s, { u, v: s.v1, w: L, h: linha - s.v1 })
    a.vSalao = linha + 3
    a.blocos.push({ u: u - 1, v: s.v1, w: L + 2, h: linha + 3 - s.v1 })
    return balcao
  }
  return null
}

/**
 * A faixa livre da porta da rua até o balcão (taverna.md §2: de 2 a 3 casas), quando a porta fica na parede da frente
 * (a oposta ao fundo). 2ª volta: sempre 2. Com 3, o corredor de 1 casa dos grupos dos dois lados abria um vão de 5
 * casas do salão inteiro, o maior vazio da imagem (a régua: 4).
 */
function faixaDaPortaAoBalcao(a: Arrumando, ancora: number | undefined): void {
  const s = a.s
  if (ancora === undefined || a.portaLocal !== 'sul') return
  const largura = LARGURA_DA_FAIXA
  const { u } = casaLocal(s, ancora)
  reservar(s, { u: u - Math.floor((largura - 1) / 2), v: a.vSalao, w: largura, h: s.v2 - a.vSalao + 1 })
}

/**
 * A lareira de costas na parede lateral `lado`, com a boca livre (regra 7) e a lenha ao lado. Devolve a casa da boca.
 * Desde 20/12/2026 é a lareira de coifa do lote 1 (3 casas na parede, 1,2 de fundo: o bloco tem 2 casas de fundo).
 */
function porLareira(a: Arrumando, lado: 'oeste' | 'leste'): { u: number; v: number } | null {
  const s = a.s
  const { w: fundura, h: comprimento } = pegadaLocal(s, LAREIRA, lado)
  const fundo = Math.ceil(fundura - 1e-6)
  const casas = Math.ceil(comprimento - 1e-6)
  const u = lado === 'oeste' ? s.u1 : s.u2 - fundo + 1
  const parede = lado === 'oeste' ? s.u1 : s.u2
  const frente = lado === 'oeste' ? 1 : -1
  const meio = (a.vSalao + s.v2) / 2
  const opcoes: { v: number; nota: number }[] = []
  for (let v = a.vSalao; v + casas <= s.v2; v += 1) opcoes.push({ v, nota: -Math.abs(v + casas / 2 - meio) + s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  for (const { v } of opcoes) {
    if (Array.from({ length: casas }, (_, j) => v + j).some((vj) => !temEncosto(s, parede, vj, lado))) continue
    const lareira = por(s, 'lareira', LAREIRA, { x: u + fundo / 2, y: v + casas / 2 }, lado, { encosta: true, bloco: { u, v, w: fundo, h: casas }, chegada: [OPOSTO[lado]] })
    if (lareira === null) continue
    // A boca: 2 colunas na frente (a parede grossa empurra a lareira para dentro da primeira).
    const boca = { u: frente > 0 ? u + fundo : u - 2, v, w: 2, h: casas }
    reservar(s, boca)
    a.blocos.push({ u: Math.min(u, boca.u), v, w: fundo + 2, h: casas })
    for (const dv of s.sorte() < 0.5 ? [casas, -2] : [-2, casas]) {
      if (!temEncosto(s, parede, v + dv, lado) || !temEncosto(s, parede, v + dv + 1, lado)) continue
      if (por(s, 'lenha', 'troncos', { x: parede + 0.5, y: v + dv + 1 }, lado, { encosta: true, bloco: { u: parede, v: v + dv, w: 1, h: 2 }, chegada: [OPOSTO[lado]] }) !== null) break
    }
    return { u: parede + frente * (fundo + 2), v: v + Math.floor(casas / 2) }
  }
  return null
}

interface FormaDoFogo {
  /** O bloco dos bancos em volta do fogo, relativo à casa do fogo. */
  readonly anel: BlocoLocal
  /** Os lados com banco. */
  readonly lados: readonly Lado[]
  readonly minimo: number
}

/** Do fogo com os 4 bancos (5x5) ao fogo só com a volta livre, quando as mesas fazem a roda (o salão de 12x9). */
const FORMAS_DO_FOGO: readonly FormaDoFogo[] = [
  { anel: { u: -2, v: -2, w: 5, h: 5 }, lados: LADOS, minimo: 2 },
  { anel: { u: -2, v: -1, w: 5, h: 3 }, lados: ['oeste', 'leste'], minimo: 2 },
  { anel: { u: -1, v: -2, w: 3, h: 5 }, lados: ['norte', 'sul'], minimo: 2 },
  { anel: { u: -1, v: -1, w: 3, h: 3 }, lados: [], minimo: 0 },
]

/**
 * O fogo com o canto de cima na casa (u, v), `n` casas de lado (a fogueira 1, a lareira central 2), com 1 casa livre em
 * volta e os bancos da forma virados para ele, a 1 casa (regra 7).
 */
function porFogo(a: Arrumando, u: number, v: number, forma: FormaDoFogo, fogo: TipoMobilia, n: number): boolean {
  const s = a.s
  if (por(s, 'fogo', fogo, { x: u + n / 2, y: v + n / 2 }, 'norte', { bloco: { u, v, w: n, h: n } }) === null) return false
  const bancos: Readonly<Record<Lado, BlocoLocal>> = {
    norte: { u: u - 1, v: v - 2, w: n + 2, h: 1 },
    sul: { u: u - 1, v: v + n + 1, w: n + 2, h: 1 },
    oeste: { u: u - 2, v: v - 1, w: 1, h: n + 2 },
    leste: { u: u + n + 1, v: v - 1, w: 1, h: n + 2 },
  }
  let postos = 0
  for (const lado of forma.lados) {
    if (forma.lados.length === 4 && postos >= 2 && s.sorte() < 0.3) continue
    const beira = lado === 'norte' ? v - 1.05 : lado === 'sul' ? v + n + 1.05 : lado === 'oeste' ? u - 1.05 : u + n + 1.05
    // `assento` mede da beira da mesa; aqui a "beira" já é a do anel livre, e o banco encosta nela.
    if (assento(s, 'bancos', 'bancoCorrido', beira, lado, lado === 'norte' || lado === 'sul' ? u + n / 2 : v + n / 2, bancos[lado], false) !== null) postos += 1
  }
  if (postos < forma.minimo) return false
  reservar(s, { u: u - 1, v: v - 1, w: n + 2, h: n + 2 })
  a.blocos.push({ u: u + forma.anel.u, v: v + forma.anel.v, w: forma.anel.w + n - 1, h: forma.anel.h + n - 1 })
  return true
}

/**
 * O fogo no meio do salão e as mesas em volta: forma a forma (dos 4 bancos à volta livre) e nas posições mais perto do
 * meio, o fogo entra e o salão enche de mesas; vale a primeira com pelo menos `MESAS_NO_FOGO_CENTRAL` mesas. Sem
 * nenhuma, nada muda e a C não serve aqui.
 */
function fogoCentralComMesas(a: Arrumando, nota: NotaDoGrupo): boolean {
  const s = a.s
  const uc = Math.floor((s.u1 + s.u2) / 2)
  const vc = Math.floor((a.vSalao + 2 + s.v2 - 2) / 2)
  const opcoes: { u: number; v: number; nota: number }[] = []
  // Perto do meio primeiro; o caminho entre duas portas (a faixa livre) pode tomar o meio.
  // O salão grande ganha a lareira central do lote 1 (2x2); o de 12x9 fica com a fogueira, senão não cabem as mesas.
  const [fogo, n]: [TipoMobilia, number] = (s.u2 - s.u1 + 1) * (s.v2 - s.v1 + 1) >= CASAS_DA_LAREIRA_CENTRAL ? ['lareiraCentral', 2] : ['fogueira', 1]
  for (let u = s.u1 + 2; u <= s.u2 - 1 - n; u += 1) for (let v = a.vSalao; v <= s.v2 - 1 - n; v += 1) opcoes.push({ u, v, nota: -Math.abs(u - uc) - Math.abs(v - vc) + s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  const reservadaAntes = s.e.reservada.slice()
  const [mesas, blocos, redondas] = [a.mesas.length, a.blocos.length, a.redondas]
  for (const forma of FORMAS_DO_FOGO) {
    let tentadas = 0
    for (const { u, v } of opcoes) {
      if (tentadas >= POSICOES_DO_FOGO) break
      if (!anelLivre(s, { u: u + forma.anel.u, v: v + forma.anel.v, w: forma.anel.w + n - 1, h: forma.anel.h + n - 1 })) continue
      tentadas += 1
      const entrou = emGrupo(s, () => {
        if (!porFogo(a, u, v, forma, fogo, n)) return false
        encherDeMesas(a, nota)
        return a.mesas.length - mesas >= MESAS_NO_FOGO_CENTRAL
      })
      if (entrou) return true
      s.e.reservada.set(reservadaAntes)
      a.mesas.length = mesas
      a.blocos.length = blocos
      a.redondas = redondas
    }
  }
  return false
}

/**
 * O salão que ficou abaixo do piso da régua (o 12x9 da fogueira, onde só cabem 2 mesas) ganha o estoque encostado na
 * parede: barris e, no médio e no rico, a prateleira (regra 10: o barril encosta na parede; R6 e R12 guardam assim).
 */
function completarAtePiso(a: Arrumando, piso: number, peca = 'estoque'): void {
  const estoque: TipoMobilia[] = a.padrao === 'pobre' ? ['barril'] : ['barril', 'barril', 'prateleiraDeDeposito']
  for (let k = 0; k < TENTATIVAS_DO_PISO && pecasQueContam(a.s) < piso; k += 1) porNaParede(a, peca, estoque[k % estoque.length])
}

/**
 * O vão que nenhum grupo fechou (o cruzamento do caminho entre as portas com a faixa do balcão, no salão de 2 portas)
 * ganha o pilar que segura a viga, como o do salão do R6: no meio do maior quadrado livre de `VAO_DO_PILAR` casas ou
 * mais, fora das casas reservadas, até `PILARES_ATE` pilares. A faixa e a chegada de todos continuam (o `por` confere).
 */
function pilarNoVao(a: Arrumando): void {
  const s = a.s
  for (let n = 0; n < PILARES_ATE; n += 1) {
    const vao = maiorQuadradoLivre(s)
    if (vao === null || vao.lado < VAO_DO_PILAR) return
    const meio = { u: vao.u + (vao.lado - 1) / 2, v: vao.v + (vao.lado - 1) / 2 }
    const casas: { u: number; v: number }[] = []
    for (let u = vao.u; u < vao.u + vao.lado; u += 1) for (let v = vao.v; v < vao.v + vao.lado; v += 1) casas.push({ u, v })
    casas.sort((p, q) => Math.hypot(p.u - meio.u, p.v - meio.v) - Math.hypot(q.u - meio.u, q.v - meio.v))
    const posto = casas.some(({ u, v }) => {
      const i = casa(s, u, v)
      return i >= 0 && s.e.reservada[i] === 0 && por(s, 'pilar', 'pilar', { x: u + 0.5, y: v + 0.5 }, 'norte', { bloco: { u, v, w: 1, h: 1 }, chegada: [] }) !== null
    })
    if (!posto) return
  }
}

/** O maior quadrado de casas sem móvel (a casa reservada conta como livre, como na régua), no quadro do salão. */
function maiorQuadradoLivre(s: Salao): { u: number; v: number; lado: number } | null {
  const largura = s.u2 - s.u1 + 1
  const lado = new Int32Array(largura * (s.v2 - s.v1 + 1))
  let melhor: { u: number; v: number; lado: number } | null = null
  for (let v = s.v1; v <= s.v2; v += 1)
    for (let u = s.u1; u <= s.u2; u += 1) {
      const i = casa(s, u, v)
      const k = (v - s.v1) * largura + (u - s.u1)
      if (i < 0 || s.g.dentro[i] !== 1 || s.e.bloqueada[i] === 1 || s.g.ocupada[i] === 1) continue
      lado[k] = u === s.u1 || v === s.v1 ? 1 : 1 + Math.min(lado[k - 1], lado[k - largura], lado[k - largura - 1])
      if (melhor === null || lado[k] > melhor.lado) melhor = { u: u - lado[k] + 1, v: v - lado[k] + 1, lado: lado[k] }
    }
  return melhor
}

/**
 * Uma peça de parede (a tocha, a rede de pesca, o chapéu no prego): de costas numa parede lisa, fora das casas
 * reservadas. `nota` soma à sorte de cada casa (o chapéu perto da porta, L2-5).
 */
function porNaParede(a: Arrumando, peca: string, tipo: TipoMobilia, nota: (u: number, v: number) => number = () => 0): boolean {
  const s = a.s
  const casas: { u: number; v: number; lado: Lado; nota: number }[] = []
  for (let u = s.u1; u <= s.u2; u += 1) {
    casas.push({ u, v: s.v1, lado: 'norte', nota: s.sorte() + nota(u, s.v1) })
    casas.push({ u, v: s.v2, lado: 'sul', nota: s.sorte() + nota(u, s.v2) })
  }
  for (let v = s.v1; v <= s.v2; v += 1) {
    casas.push({ u: s.u1, v, lado: 'oeste', nota: s.sorte() + nota(s.u1, v) })
    casas.push({ u: s.u2, v, lado: 'leste', nota: s.sorte() + nota(s.u2, v) })
  }
  casas.sort((p, q) => q.nota - p.nota)
  for (const c of casas) {
    if (!deDentro(s, c.u, c.v) || !temEncosto(s, c.u, c.v, c.lado)) continue
    // Fora do canto: a peça de parede no canto fica de lado colada na outra parede.
    if (LADOS.some((l) => l !== c.lado && l !== OPOSTO[c.lado] && temEncosto(s, c.u, c.v, l))) continue
    const { w, h } = pegadaLocal(s, tipo, c.lado)
    if (w > 1 + 1e-6 || h > 1 + 1e-6) {
      // A peça maior que a casa (o timão, a rede): o bloco cobre as casas da pegada, todas com parede atrás.
      const bu = c.lado === 'leste' ? c.u - Math.ceil(w - 1e-6) + 1 : c.u
      const bv = c.lado === 'sul' ? c.v - Math.ceil(h - 1e-6) + 1 : c.v
      const bloco = { u: bu, v: bv, w: Math.ceil(w - 1e-6), h: Math.ceil(h - 1e-6) }
      const centro = { x: c.lado === 'oeste' ? bu + w / 2 : c.lado === 'leste' ? bu + bloco.w - w / 2 : bu + bloco.w / 2, y: c.lado === 'norte' ? bv + h / 2 : c.lado === 'sul' ? bv + bloco.h - h / 2 : bv + bloco.h / 2 }
      if (por(s, peca, tipo, centro, c.lado, { encosta: true, bloco, chegada: [OPOSTO[c.lado]] }) !== null) return true
      continue
    }
    const centro = { x: c.lado === 'oeste' ? c.u + w / 2 : c.lado === 'leste' ? c.u + 1 - w / 2 : c.u + 0.5, y: c.lado === 'norte' ? c.v + h / 2 : c.lado === 'sul' ? c.v + 1 - h / 2 : c.v + 0.5 }
    // A peça de 1 casa de fundo, puxada até a face, passa da casa: não na frente de uma faixa reservada (a boca do fogo;
    // as cordas enroladas no canto tapavam a da lareira de coifa).
    const fundo = c.lado === 'norte' || c.lado === 'sul' ? h : w
    const frente = c.lado === 'norte' ? casa(s, c.u, c.v + 1) : c.lado === 'sul' ? casa(s, c.u, c.v - 1) : c.lado === 'oeste' ? casa(s, c.u + 1, c.v) : casa(s, c.u - 1, c.v)
    if (fundo + s.face > 1 && frente >= 0 && s.e.reservada[frente] === 1) continue
    if (por(s, peca, tipo, centro, c.lado, { encosta: true, bloco: { u: c.u, v: c.v, w: 1, h: 1 }, chegada: [OPOSTO[c.lado]] }) !== null) return true
  }
  return false
}

/** A nota de perto de uma parede lateral (a comprida de A e de C fica a 1 casa dela). */
const pertoDaLateral = (a: Arrumando, b: BlocoLocal): number => (b.u === a.s.u1 + 1 || b.u + b.w === a.s.u2 ? 4 : 0)
/** A nota de canto (as redondas de C). */
const noCanto = (a: Arrumando, b: BlocoLocal): number => (pertoDaLateral(a, b) > 0 && (b.v === a.vSalao || b.v + b.h === a.s.v2) ? 5 : 0)

/** A nota do primeiro grupo depois de `antes` mesas: perto da boca da lareira (pelo menos 1 mesa perto do fogo). */
function pertoDoFogo(a: Arrumando, boca: { u: number; v: number } | null, antes: number, b: BlocoLocal): number {
  if (boca === null || a.mesas.length !== antes) return 0
  return -2 * (Math.abs(b.u + b.w / 2 - boca.u) + Math.abs(b.v + b.h / 2 - boca.v))
}

function arrumarSalao(a: Arrumando, arrumacao: ArrumacaoDoSalao, ancoraDaPorta: number | undefined): Colocada | null {
  const s = a.s
  const meio = (s.u1 + s.u2 + 1) / 2
  const lateral: 'oeste' | 'leste' = s.sorte() < 0.5 ? 'oeste' : 'leste'
  const outra: 'oeste' | 'leste' = lateral === 'oeste' ? 'leste' : 'oeste'
  if (arrumacao === 'fileiras') {
    // B: o quadro daqui tem o balcão numa parede lateral do salão; a fila sai da parede oposta à porta (a `ponta`).
    const ponta: 'oeste' | 'leste' = a.portaLocal === 'oeste' ? 'leste' : a.portaLocal === 'leste' ? 'oeste' : lateral
    const longe = (x: number): number => -Math.abs(x - (ponta === 'oeste' ? s.u2 - 4 : s.u1 + 4))
    const balcao = porBalcao(a, longe)
    if (balcao === null) return null
    const tipo: TipoMobilia = a.padrao === 'pobre' ? 'mesa' : 'mesaDeBanquete'
    // Sem nenhuma comprida na fila, não é esta arrumação.
    if (filaDeCompridas(a, ponta, s.v1 + 1, 4, 3, tipo) === 0) return null
    porCanto(a)
    encherDeMesas(a)
    return balcao
  }
  const balcao = porBalcao(a, (x) => -Math.abs(x - meio) * 0.8)
  if (balcao === null) return null
  if (arrumacao === 'fogoCentral') {
    porCanto(a)
    // Sem lugar para o fogo e as mesas em volta dele, não é esta arrumação (o fogo é a cara dela, e a principal da T2).
    return fogoCentralComMesas(a, (g, b) => (g === 'compridaV' ? pertoDaLateral(a, b) : noCanto(a, b))) ? balcao : null
  }
  faixaDaPortaAoBalcao(a, ancoraDaPorta)
  const boca = porLareira(a, lateral)
  if (arrumacao === 'reservados' && serieDeReservados(a, outra, a.vSalao, 3, 'mesa') === 0) return null
  porCanto(a)
  // A primeira mesa perto da lareira; em A, as compridas perto das laterais.
  const antes = a.mesas.length
  encherDeMesas(a, (g, b) => (arrumacao === 'balcao' && g === 'compridaV' ? pertoDaLateral(a, b) : 0) + pertoDoFogo(a, boca, antes, b))
  return balcao
}

/** O que vai em cima de cada mesa: pratos, vela ou centro de mesa, diferente de uma para outra (casas, sem giro). */
const POSTAS: Readonly<Record<string, readonly (readonly (readonly [TipoMobilia, number, number])[])[]>> = {
  mesa: [[['centroDeMesa', 0, 0]], [['pratos', -0.48, 0], ['velaNoPires', 0.5, 0.02]], [['pratos', -0.5, 0.02], ['pratos', 0.45, -0.02]], [['velaNoPires', -0.1, 0]]],
  mesaRedonda: [[['velaNoPires', 0.12, -0.08]], [['pratos', -0.25, 0], ['velaNoPires', 0.28, 0.05]], [['pratos', 0.05, 0.1]]],
  mesaQuadrada: [[['pratos', 0, 0]], [['velaNoPires', 0.05, -0.05]]],
  mesaDeCaixote: [[['velaNoPires', 0, 0]], [['pratos', 0.02, 0]]],
}

/** As coisas de cima de cada mesa; com `canecas` (a chance, L2-8), as canecas e o jarro na mesa de mais de 2 lugares. */
function mesasPostas(s: Salao, pecas: readonly PecaPosta[], canecas: number): PecaPosta[] {
  const out: PecaPosta[] = []
  const lado = s.g.lado
  let anterior = -1
  for (const m of pecas) {
    const jeitos = POSTAS[m.tipo]
    if (jeitos === undefined && !mesaDeCanecas(m.tipo)) continue
    const daMesa: PecaPosta[] = []
    if (jeitos !== undefined) {
      // Nunca o mesmo jeito em duas mesas seguidas.
      let k = Math.floor(s.sorte() * jeitos.length)
      if (k === anterior && jeitos.length > 1) k = (k + 1) % jeitos.length
      anterior = k
      const a = (m.giro * Math.PI) / 180
      for (const [tipo, dx, dy] of jeitos[k]) {
        const t = tamanhoPadrao(tipo, 'frente', lado)
        daMesa.push({ peca: `${m.peca}:posta`, tipo, x: m.x + (dx * Math.cos(a) - dy * Math.sin(a)) * lado, y: m.y + (dx * Math.sin(a) + dy * Math.cos(a)) * lado, giro: m.giro, largura: t.width, altura: t.height })
      }
    }
    // L2-8 (polimento A): a sorte das canecas só se gasta com a chance acima de 0 (0 = a taverna de antes).
    const leva = canecas > 0 && mesaDeCanecas(m.tipo) && mesaGrande(m, pecas, lado) && s.sorte() < canecas
    out.push(...(leva ? comCanecas(m, daMesa, lado) : daMesa))
  }
  return out
}

/** As peças no mundo: a encostada até a face, a cadeira com o giro solto; tudo conferido (`conferirNoMundo`). */
function noMundo(s: Salao, enfeites: boolean, canecas: number): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cols = s.e.colocadas
  const ajustes: AjusteNaParede[] = cols.map((c) => (c.costas !== undefined ? { ...puxaoAteAFace(s.g, c), graus: 0 } : { dx: 0, dy: 0, graus: s.giros.get(c) ?? 0 }))
  const pecas = empurrarAFila(cols, ajustes, cols.map(() => false)).map((a, k) => pecaNoMundo(s.g, cols[k], a))
  const firmes = conferirNoMundo(s.g, pecas, cols.map((c) => c.chao))
  if (!enfeites) return firmes
  const postas = mesasPostas(s, firmes.pecas, canecas)
  const emCima = conferirNoMundo(s.g, postas, postas.map(() => false))
  return { pecas: [...firmes.pecas, ...emCima.pecas], recusadas: firmes.recusadas }
}

/** A peça que não precisa de chegada própria: a de chão, a de cima da mesa, a mesa (chega-se pelas cadeiras), a da parede. */
const semChegadaPropria = (p: PecaPosta): boolean => ehRenteAoPiso(p.tipo) || ehMovelDeCimaDaMesa(p.tipo) || usoDoObjeto(p.tipo)?.papel === 'mesa' || PENDURADAS.has(p.peca)
const PENDURADAS: ReadonlySet<string> = new Set(['enfeites', 'tochas'])

/** Quantas peças ficam sem casa vizinha que se alcança de uma porta, pelas pegadas de verdade (no mundo, não no bloco). */
function semChegadaNoMundo(g: GradeDaSala, pecas: readonly PecaPosta[]): number {
  const casas = pecas.map((p) => (ehRenteAoPiso(p.tipo) || ehMovelDeCimaDaMesa(p.tipo) ? [] : casasNoMundo(g, p)))
  const barrada = Uint8Array.from(g.ocupada)
  for (const lista of casas) for (const i of lista) barrada[i] = 1
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = g.portas.map((porta) => porta.ancora).filter((i) => barrada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1)
    for (const lado of LADOS) {
      const j = vizinha(g, fila[k], lado)
      if (j < 0 || (g.barra[fila[k]] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || barrada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  const chega = (lista: readonly number[]): boolean => lista.some((i) => LADOS.some((lado) => { const j = vizinha(g, i, lado); return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1 }))
  return pecas.filter((p, k) => !semChegadaPropria(p) && !chega(casas[k])).length
}

/**
 * O enfeite de parede (a rede, a âncora, o timão da taverna de porto) que, no mundo, tapa a chegada de outra peça sai,
 * do último para o primeiro. A conta por bloco não vê: o banco de chegada só pelo lado da parede ficava ilhado quando a
 * rede de 2 casas fechava a única passagem junto dela (T1 na sala ideal, 20/12/2026).
 */
function semEnfeiteQueTapa(g: GradeDaSala, pecas: readonly PecaPosta[], peca = 'enfeites'): PecaPosta[] {
  const base = semChegadaNoMundo(g, pecas.filter((p) => p.peca !== peca))
  const atuais = [...pecas]
  while (semChegadaNoMundo(g, atuais) > base) {
    const k = atuais.map((p) => p.peca).lastIndexOf(peca)
    if (k < 0) break
    atuais.splice(k, 1)
  }
  return atuais
}

/** O quadro do salão com o fundo no lado `fundo` da grade. */
function salaoDoFundo(grade: GradeDaSala, fundo: Lado, reservada: Uint8Array, sorte: () => number, teto: number): Salao {
  const k = LADOS.indexOf(fundo)
  let [u1, u2, v1, v2] = [Number.POSITIVE_INFINITY, -1, Number.POSITIVE_INFINITY, -1]
  for (let i = 0; i < grade.dentro.length; i += 1) {
    if (grade.dentro[i] !== 1) continue
    const { u, v } = casaLocal({ g: grade, k }, i)
    u1 = Math.min(u1, u)
    u2 = Math.max(u2, u)
    v1 = Math.min(v1, v)
    v2 = Math.max(v2, v)
  }
  const face = Math.max(0, ...(grade.paredes ?? []).filter((w) => !w.porta).map((w) => w.meia / grade.lado))
  return { g: grade, e: novoEstado(grade, reservada), sorte, k, u1, u2, v1, v2, face, teto, giros: new Map() }
}

export interface OpcoesDaArrumacao {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly teto: number
  readonly enfeites: boolean
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o teto e o piso de peças (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  /** Polimento A: as opções da taverna (a chance das canecas, L2-8); ausente = os padrões. */
  readonly taverna?: OpcoesDaTaverna
}

/**
 * A taverna medieval no salão retangular, por uma das arrumações da variante (`VarianteDoInterior.arrumacao`), a da
 * sorte primeiro e as outras depois. `null` = não vale aqui (sem arrumação, outra época, a zona da Casa inteira, a sala
 * pequena ou em L, sem lugar para o balcão): o `arranjar` faz como sempre. O teto pedido (`o.teto`) vale para o salão
 * de `CASAS_DO_TETO` casas e cresce com a área; o assento e o de cima da mesa não contam nele.
 */
export function arrumarTaverna(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacao, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const lista = variante.arrumacao ?? []
  if (lista.length === 0 || o.epoca !== 'medieval' || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MENOR_DO_SALAO || Math.max(t.largura, t.altura) < LADO_MAIOR_DO_SALAO || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const teto = Math.min(Math.round(o.teto * Math.max(1, t.casas / CASAS_DO_TETO)), Math.floor(t.casas * PECAS_POR_CASA))
  const piso = Math.min(teto, Math.ceil(t.casas * PISO_POR_CASA))
  if (o.quantidade !== 'pouca') return tavernaNoTeto(grade, variante, o, reservada, sorte, { teto, piso })?.arranjo ?? null
  // A Pouca (`quantidade.ts`): as mesas enchem o salão até o teto, então a taverna da Média (com a sorte gravada) diz
  // quantas peças contam, e a Pouca a refaz com a mesma sorte e o teto pela conta da quantidade: as mesas além dele saem.
  const gravada: number[] = []
  const media = tavernaNoTeto(grade, variante, o, reservada, () => {
    const x = sorte()
    gravada.push(x)
    return x
  }, { teto, piso })
  if (media === null) return null
  let lida = 0
  const repetir = (): number => (lida < gravada.length ? gravada[lida++] : sorte())
  return tavernaNoTeto(grade, variante, o, reservada, repetir, { teto: alvoDaQuantidade({ piso, alvo: media.contam, teto }, 'pouca'), piso })?.arranjo ?? null
}

/** A taverna com o teto de peças que contam (`teto`) e o piso da régua; `contam` = as peças que contam no teto. */
function tavernaNoTeto(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacao, reservada: Uint8Array, sorte: () => number, regua: { readonly teto: number; readonly piso: number }): { arranjo: Arranjo; contam: number } | null {
  const lista = variante.arrumacao ?? []
  const { teto, piso } = regua
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? 'sul' : (ladoDaPorta(grade, porta.ancora) ?? 'sul')
  // Os enfeites da variante (a rede e a âncora da taverna de porto): na parede, depois de tudo.
  const extras = o.enfeites ? variante.pecas.filter((p) => p.papel === 'enfeite' && p.onde.em === 'parede').flatMap((p) => p.candidatos.filter((c) => c.epoca !== 'moderno').map((c) => c.tipo)) : []
  const inicio = Math.floor(sorte() * lista.length)
  for (let j = 0; j < lista.length; j += 1) {
    const arrumacao = lista[(inicio + j) % lista.length]
    // B põe o balcão numa parede lateral à da porta; as outras, na parede oposta a ela.
    const fundo = arrumacao === 'fileiras' ? LADOS[(LADOS.indexOf(daPorta) + (sorte() < 0.5 ? 1 : 3)) % 4] : OPOSTO[daPorta]
    const s = salaoDoFundo(grade, fundo, reservada, sorte, teto)
    const a: Arrumando = {
      s,
      padrao: o.padrao,
      tipos: TIPOS[o.padrao],
      mesas: [],
      blocos: [],
      vSalao: s.v1 + 1,
      portaLocal: LADOS[(LADOS.indexOf(daPorta) - s.k + 4) % 4],
      redondas: 0,
      maxRedondas: s.sorte() < 0.5 ? 1 : 2,
    }
    const balcao = arrumarSalao(a, arrumacao, porta?.ancora)
    if (balcao === null) continue
    pilarNoVao(a)
    completarAtePiso(a, piso)
    // A Muita (`quantidade.ts`): mais estoque na parede, além do que a Média põe, até o alvo dela.
    completarAtePiso(a, alvoDaQuantidade({ piso, alvo: pecasQueContam(s), teto }, o.quantidade), ESTOQUE_A_MAIS)
    const contam = pecasQueContam(s)
    if (o.enfeites) {
      for (const tipo of extras.filter(() => s.sorte() < 0.6).slice(0, 3)) porNaParede(a, 'enfeites', tipo)
      // O lote 2 pendurado (L2-5 e L2-6): o chapéu no prego (o 1º perto da porta) e o cesto do teto, pela quantidade, antes
      // das tochas (na Muita, com as tochas antes, o 2º chapéu não achava parede em 1 de 9 salões).
      const { chapeus, cestos } = penduradosDaQuantidade(o.quantidade)
      for (let k = 0; k < chapeus; k += 1) porNaParede(a, PECA_DO_CHAPEU, CHAPEU, k === 0 ? notaDaPorta(s) : () => 0)
      for (let k = 0; k < cestos; k += 1) porCesto(s)
      for (let k = 0; k < 2; k += 1) porNaParede(a, 'tochas', 'tochaDeParede')
    }
    const final = noMundo(s, o.enfeites, chanceDasCanecas(o.taverna))
    const faltou: FaltaDoArranjo[] = final.recusadas.filter((p) => p.peca === variante.principal).map((p) => ({ peca: p.peca, motivo: 'nao-coube', tipo: p.tipo }))
    // A soleira diante da boca da lareira de parede (L2-1), no mundo; o pendurado que tira a chegada a pé sai.
    const comSoleira = comSoleiras(grade, final.pecas)
    const semEnfeite = o.enfeites ? semPenduradoQueTapa(grade, semPenduradoNaFrente(grade, semEnfeiteQueTapa(grade, comSoleira))) : comSoleira
    // O estoque a mais da Muita que tapa a chegada a pé de outra peça sai (o de antes da Muita nunca existia).
    const pecas = semEnfeite.some((p) => p.peca === ESTOQUE_A_MAIS) ? semEnfeiteQueTapa(grade, semEnfeite, ESTOQUE_A_MAIS) : semEnfeite
    return { arranjo: { pecas, faltou, variante: variante.id, arrumacao }, contam }
  }
  return null
}
