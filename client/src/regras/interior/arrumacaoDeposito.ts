import type { TipoMobilia } from '../../types/map'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { Colocada } from './colocacao'
import type { GradeDaSala, Lado } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import { type ArLivre, cenaDoArLivre, type ContaDePecas, embaralhada, type Montado, naParede, nosFundos, quebrarOVazio } from './pecasDoArLivre'
import type { Posta } from './pecasDoBanheiro'
import { deLado, depoisDe, emendar, encher, FRENTE_DO_MONTE, fundosDoGalpao, funduraDo, galpao, type Galpao, guardarCorredor, ilha, larguraDo, m, mesaDeQuemConfere, type Monte, serveAEpoca, trecho } from './pecasDoGalpao'
import { soltoNaSala } from './pegadaNaSala'
import { pegadaLocal } from './salao'

/*
 * A ARRUMAÇÃO DO DEPÓSITO (22/12/2026, item 17), pelas regras DE-1 a DE-14 de `docs/design/referencias-casas/deposito.md`:
 *   - o ARMAZÉM (a base e a D4; §2 B e C): a pilha no canto longe da porta (DE-6), as prateleiras emendadas na parede do
 *     fundo (DE-1), um tipo de mercadoria em cada trecho das paredes do lado (DE-5), o corredor da porta ao fundo (DE-3),
 *     quem confere perto da porta (DE-8) e, na sala larga, a estante dupla, os paletes ou as pilhas no meio (DE-4, DE-12);
 *   - a GARAGEM (a D5; §2 D): o carro no eixo do portão, a bancada e as prateleiras no fundo, os pneus de um lado (DE-14).
 * As D1 a D3 são da adega e nunca chegam aqui. A sala pequena (a arrumação A, até 25 casas) segue peça a peça: o sorteio já
 * enche as três paredes dela. `null` = não vale nesta sala, e o `arranjar` segue peça a peça, como sempre.
 */

type Riqueza = 'pobre' | 'medio' | 'rico'

/** A sala menor que isto é a arrumação A, que o peça a peça já faz (medido: 100% sem falta na de 4x4). */
const CASAS_MINIMAS = 28
const LADO_MINIMO = 5
/** §6: de 22 a 32 peças por 100 casas no médio e no grande. */
const CONTA: ContaDePecas = { fixas: 2, porCasa: { pobre: 0.2, medio: 0.23, rico: 0.25 }, folga: 5 }
/** §6: o chão tomado vai até 45%; em casas tocadas (a peça de 0,7 toca 1 ou 2), metade da sala. */
const AREA_MAXIMA = 0.5

/** DE-3: meio corredor, da porta ao fundo. */
const MEIO_CORREDOR = { medieval: 0.75, moderno: 0.95 }
/** DE-2: a frente livre da prateleira. */
const FRENTE_DA_ESTANTE = 1
/** O corredor começa a isto da parede do fundo: a prateleira e um palmo. */
const DO_FUNDO = 0.75

const ESTANTE: TipoMobilia = 'prateleiraDeDeposito'
const ESCADA: TipoMobilia = 'escadaDeMao'

/** §2 B e C: o que se guarda, por época e riqueza; cada linha é um trecho de parede. O que não é da época não entra. */
const ESTOQUE: Readonly<Record<'medieval' | 'moderno', Readonly<Record<Riqueza, readonly Monte[]>>>> = {
  medieval: {
    pobre: [m('barril', 3), m('sacosDeGrao', 2), m('caixa', 3), m('cestoDeVime', 2), m('anforasDeBarro', 1)],
    medio: [m('barril', 4), m('sacosDeGrao', 2), m('sacosEmPilha', 2), m('caixa', 3), m('anforasDeBarro', 2), m('rolosDeTecido', 1)],
    rico: [m('rolosDeTecido', 2), m('anforasDeBarro', 2), m('barril', 3), m('sacosEmPilha', 2), m('bau', 2), m('caixa', 3)],
  },
  moderno: {
    pobre: [m('caixa', 3), m('paletesDeMadeira', 2), m('engradados', 2), m('tamborQuimico', 2), m('barril', 2)],
    medio: [m('paletesDeMadeira', 3), m('caixa', 3), m('engradados', 3), m('tamborQuimico', 2), m('armarioDeFerro', 2)],
    rico: [m('paletesDeMadeira', 3), m('pilhaDeCaixas', 2), m('engradados', 3), m('armarioDeFerro', 2), m('tamborQuimico', 2), m('caixa', 3)],
  },
}

/** DE-6: a pilha do canto longe da porta. */
const PILHA: Readonly<Record<Riqueza, Monte>> = { pobre: m('caixa', 3), medio: m('pilhaDeCaixas', 1), rico: m('pilhaDeCaixas', 2) }
/** Quantas prateleiras emendadas no fundo: o pobre tem poucas (§4, notas). */
const ESTANTES: Readonly<Record<Riqueza, number>> = { pobre: 2, medio: 3, rico: 4 }

/** A sala que comporta a ilha, em casas. */
const CASAS_DA_ILHA = 56
/** DE-4: a largura da estante dupla no meio, e o corredor em volta de qualquer ilha. */
const LARGURA_DA_DUPLA = 8.5
const CORREDOR_DA_ILHA = 1.25
/** DE-9: a frente da porta de carga. */
const DA_PORTA_A_ILHA = 1.9

/** DE-4 e DE-12: o que fica solto no meio da sala larga: a estante dupla, os paletes em fila ou as pilhas. */
function noMeio(g: Galpao): Colocada[] {
  const { a } = g
  if (a.cena.casas < CASAS_DA_ILHA) return []
  const base = { corredor: CORREDOR_DA_ILHA, daPorta: DA_PORTA_A_ILHA }
  const dupla = (): Colocada[] => (larguraDo(g) < LARGURA_DA_DUPLA ? [] : ilha(g, { ...base, tipo: ESTANTE, costas: ['leste', 'oeste'], linhas: [Math.max(1, Math.floor(funduraDo(g) / 4.5)), 1] }))
  const paletes = (): Colocada[] => ilha(g, { ...base, tipo: 'paletesDeMadeira', costas: ['norte', 'norte'], linhas: [3, 2] })
  const pilhas = (): Colocada[] => ilha(g, { ...base, tipo: 'pilhaDeCaixas', costas: ['norte'], linhas: [2, 2] })
  for (const por of embaralhada([dupla, a.cena.epoca === 'moderno' ? paletes : pilhas], g.sorte)) {
    const postas = por()
    if (postas.length > 0) return postas
  }
  return []
}

/** O que é de cada riqueza perto da porta: a mesa de quem confere e a balança (DE-8). */
function conferente(g: Galpao): void {
  const { epoca, padrao } = g.a.cena
  if (padrao === 'pobre') return
  if (epoca === 'moderno') mesaDeQuemConfere(g, 'mesaComComputador', 'cadeiraGiratoria')
  else if (padrao === 'rico' && mesaDeQuemConfere(g, 'escrivaninha', 'cadeira')) {
    const daPorta = (_: Lado, ao: number): number => -Math.abs(ao - g.a.entrada.x)
    naParede(g.a, 'balancaDeMercador', { frente: 0.4, lados: ['sul'], nota: daPorta })
  }
}

/** O armazém (§2 B e C). */
function armazem(a: ArLivre): Montado | null {
  const g = galpao(a)
  const { epoca, padrao, variante } = a.cena
  const doMercador = variante.id === 'armazemDoMercador'
  guardarCorredor(g, MEIO_CORREDOR[epoca], DO_FUNDO)
  const noLonge = trecho(g, g.longe, 'norte')
  const noPerto = trecho(g, g.perto, 'norte')
  const noFundo = trecho(g, 'norte', g.longe)
  const pilha = doMercador ? m('pilhaDeCaixas', 2) : PILHA[padrao]
  const montes = embaralhada(ESTOQUE[epoca][padrao].filter((x) => x.tipo !== pilha.tipo && serveAEpoca(g, x.tipo)), g.sorte)

  const pilhas = emendar(g, noLonge, { ...pilha, frente: FRENTE_DO_MONTE })
  if (pilhas.length > 0) depoisDe(noFundo, pilhas[0].ret)
  // Às vezes a quina do outro lado é da mercadoria, e a prateleira para antes dela.
  const primeiro = g.sorte() < 0.5 ? montes.shift() : undefined
  if (primeiro !== undefined) {
    const postas = emendar(g, noPerto, { ...primeiro, frente: FRENTE_DO_MONTE })
    if (postas.length === 0) montes.push(primeiro)
  }
  const estantes = emendar(g, noFundo, { tipo: ESTANTE, quantas: ESTANTES[padrao], frente: FRENTE_DA_ESTANTE })
  const foco: Posta | undefined = doMercador ? pilhas[0] : estantes[0]
  if (foco === undefined) return null
  conferente(g)
  // DE-10: o que tem valor, do lado longe da porta.
  if (padrao === 'rico') emendar(g, noLonge, { tipo: 'cofre', quantas: 1, frente: 0.55 })
  noMeio(g)
  const daPorta = trecho(g, 'sul', g.longe)
  encher(g, [noPerto, noLonge], montes)
  // DE-13: a escada deitada ao longo da parede da porta, no canto.
  emendar(g, daPorta, { tipo: ESCADA, quantas: 1, frente: 0.4, costas: deLado('sul'), ate: a.alvo + 1 })
  encher(g, [noPerto, noLonge, daPorta, trecho(g, 'sul', g.perto), noFundo], montes)
  quebrarOVazio(a, montes.map((x) => x.tipo))
  return { foco: [foco.col], inteiro: Math.min(1, (estantes.length + pilhas.length) / 3) }
}

/** DE-14: o carro no eixo do portão, com 1 casa livre dos 2 lados compridos, a partir de `doFundo`. */
const LADO_DO_CARRO = 1
const PASSO_DO_CARRO = 0.25

function carroNoEixo(g: Galpao, doFundo: number): Colocada | null {
  const { a } = g
  const L = a.limite
  const costas: Lado = 'leste'
  const { w, h } = pegadaLocal(a.s, 'carroModerno', costas)
  const meio = g.entraDeFrente ? a.entrada.x : (L.x1 + L.x2) / 2
  const xs: number[] = []
  for (let x = L.x1 + LADO_DO_CARRO + w / 2; x + w / 2 + LADO_DO_CARRO <= L.x2 + 1e-6; x += PASSO_DO_CARRO) xs.push(x)
  xs.push(...[meio].filter((x) => x - w / 2 - LADO_DO_CARRO >= L.x1 && x + w / 2 + LADO_DO_CARRO <= L.x2))
  xs.sort((p, q) => Math.abs(p - meio) - Math.abs(q - meio))
  for (const x of xs) for (let y = L.y1 + doFundo + h / 2; y + h / 2 <= L.y2 - 0.6; y += PASSO_DO_CARRO) {
    const lados = [-1, 1].map((s) => ({ x1: x + (s * w) / 2 + Math.min(0, s * LADO_DO_CARRO), y1: y - h / 2, x2: x + (s * w) / 2 + Math.max(0, s * LADO_DO_CARRO), y2: y + h / 2 }))
    const posto = soltoNaSala(a, { peca: 'carro', tipo: 'carroModerno', centro: { x, y }, costas, volta: 0 })
    if (posto === null) continue
    a.livres.push(...lados)
    return posto.col
  }
  return null
}

/** A garagem de casa (§2 D): sem lugar para o carro, `null` (a oficina de quintal segue peça a peça). */
function garagem(a: ArLivre): Montado | null {
  const g = galpao(a)
  const noFundo = trecho(g, 'norte', g.longe)
  const bancada = emendar(g, noFundo, { tipo: 'bancadaDeFerramentas', quantas: 1, frente: 0.5 })
  const estantes = emendar(g, noFundo, { tipo: ESTANTE, quantas: 2, frente: 0.5 })
  if (estantes.length === 0) return null
  emendar(g, noFundo, { tipo: 'armarioDeFerro', quantas: 1, frente: 0.5 })
  const carro = carroNoEixo(g, bancada.length > 0 ? 1.55 : 1.15)
  if (carro === null) return null
  const [noLonge, noPerto] = [trecho(g, g.longe, 'norte'), trecho(g, g.perto, 'norte')]
  for (const t of [noLonge, noPerto]) for (const p of [...bancada, ...estantes]) if (p.lado === 'norte' && Math.abs((t.lado === 'oeste' ? p.ret.x1 - a.limite.x1 : a.limite.x2 - p.ret.x2)) < 0.8) depoisDe(t, { ...p.ret, y2: p.ret.y2 + 0.5 })
  emendar(g, noPerto, { tipo: 'estanteDePneus', quantas: 1, frente: 0.5 })
  const canto = trecho(g, g.longe, 'sul')
  encher(g, [canto, noPerto, noLonge, trecho(g, 'sul', g.perto), trecho(g, 'sul', g.longe)], [m('caixa', 2), ...embaralhada([m('maquinaDeLavar', 1), m('carrinhoDeMao', 1), m('pilhaDeCaixas', 1), m('paletesDeMadeira', 1), m('lixeiraDePedal', 1), m('tamborQuimico', 1)], g.sorte)])
  return { foco: [estantes[0].col, carro], inteiro: 1 }
}

export function arrumarDeposito(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const cena = cenaDoArLivre(grade, variante, o, reservada, sorte, CONTA)
  if (cena === null || cena.casas < CASAS_MINIMAS || Math.min(cena.largura, cena.altura) < LADO_MINIMO) return null
  return nosFundos(cena, fundosDoGalpao(cena), AREA_MAXIMA * cena.casas, variante.id === 'garagem' ? garagem : armazem)
}
