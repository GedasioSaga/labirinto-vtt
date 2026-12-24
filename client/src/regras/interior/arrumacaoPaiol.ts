import type { TipoMobilia } from '../../types/map'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import { naFaceDa } from './baseDaSala'
import type { VarianteDoInterior } from './modelos'
import { marcar, voltarA } from './pecasDaAdega'
import { type ArLivre, cabeNaConta, cenaDoArLivre, type ContaDePecas, embaralhada, type Montado, nosFundos, quebrarOVazio } from './pecasDoArLivre'
import type { Posta } from './pecasDoBanheiro'
import { deLado, depoisDe, emendar, encher, FRENTE_DO_MONTE, fundosDoGalpao, funduraDo, galpao, type Galpao, guardarCorredor, larguraDo, m, type Monte, serveAEpoca, type Trecho, trecho } from './pecasDoGalpao'
import { soltoNaSala } from './pegadaNaSala'
import { pegadaLocal } from './salao'

/*
 * A ARRUMAÇÃO DO PAIOL (22/12/2026, item 17), pelas regras PA-1 a PA-12 de `docs/design/referencias-casas/paiol.md`: a EIRA
 * livre da porta ao fundo (PA-1), o FENO emendado nas paredes, em no máximo dois montes (PA-2; de 30 casas para cima, um
 * de cada lado da eira, PA-4), a escada encostada nele (PA-8), o GRÃO junto num canto da frente (PA-6), as caixas e os
 * barris em fila (PA-7), a ferramenta perto da porta (PA-9), os postes em par na beira da eira (PA-10) e, no paiol grande
 * de quem tem, a carroça no eixo dela (PA-11). `null` = não vale nesta sala, e o `arranjar` segue peça a peça.
 */

const LADO_MINIMO = 4
/** §6: de 24 a 36 peças por 100 casas. */
const CONTA: ContaDePecas = { fixas: 3, porCasa: { pobre: 0.17, medio: 0.19, rico: 0.2 }, folga: 5 }
/**
 * Os móveis tocam no máximo esta parte das casas da sala (o aceite dos anexos vai até 45%). A parede com corpo empurra o
 * fardo de 1 casa para cima da segunda fileira: ali a mesma mobília toca mais casas.
 */
const AREA_MAXIMA = 0.43
const AREA_COM_A_ULTIMA = 0.45
const AREA_COM_PAREDE_GROSSA = 0.62
const PAREDE_FINA = 0.06
/** Daqui para cima não é mais paiol de casa, e o peça a peça de sempre dá conta. */
const CASAS_MAXIMAS = 130

const FENO: TipoMobilia = 'feno'
/** PA-3: a parte do chão que é feno, em peças por casa (o fardo tem 1,5). */
const FENO_POR_CASA = { pouca: 0.12, media: 0.155, cheia: 0.18 }
/** PA-4: o paiol com feno dos dois lados da eira. */
const CASAS_DOS_DOIS_LADOS = 30
/** PA-1: a eira, metade da largura dela, na sala estreita e na larga. */
const MEIA_EIRA = [0.75, 1] as const
const LARGURA_DA_EIRA_LARGA = 6
/** PA-10 e PA-11: o paiol com postes e o com a carroça no meio. */
const CASAS_DOS_POSTES = 40
const CASAS_DA_CARROCA = 48
const ENTRE_POSTES = 3
/** Uma pessoa em pé diante da estante. */
const FRENTE_DA_ESTANTE = 0.75

/** PA-6 e PA-7: o que se guarda além do feno, por riqueza. */
const GUARDADO: Readonly<Record<'pobre' | 'medio' | 'rico', readonly Monte[]>> = {
  pobre: [m('barril', 2), m('caixa', 2), m('cestoDeVime', 2)],
  medio: [m('barril', 3), m('caixa', 3), m('balde', 1)],
  rico: [m('caixa', 3), m('barril', 3), m('sacosEmPilha', 1)],
}
const GRAO: Readonly<Record<'pobre' | 'medio' | 'rico', readonly Monte[]>> = {
  pobre: [m('sacosDeGrao', 1)],
  medio: [m('sacosDeGrao', 2)],
  rico: [m('sacosEmPilha', 1), m('sacosDeGrao', 1)],
}

/** PA-2 a PA-4: o feno, a partir do canto do fundo; devolve o que entrou, na ordem. */
function oFeno(g: Galpao, trechos: { longe: Trecho; perto: Trecho; fundo: Trecho }): Posta[] {
  const { cena } = g.a
  const quer = Math.max(3, Math.round(FENO_POR_CASA[cena.quantidade] * cena.casas * (0.8 + 0.35 * g.sorte())))
  const fardos = (t: Trecho, quantas: number): Posta[] => (quantas <= 0 ? [] : emendar(g, t, { tipo: FENO, quantas, frente: 0.5 }))
  const marca = marcar(g.a)
  const comecos = [trechos.longe.em, trechos.perto.em]
  const dosDoisLados = cena.casas >= CASAS_DOS_DOIS_LADOS && larguraDo(g) >= LARGURA_DA_EIRA_LARGA - 0.5
  if (dosDoisLados) {
    const deLonge = fardos(trechos.longe, Math.ceil(quer * (0.45 + 0.25 * g.sorte())))
    const dePerto = fardos(trechos.perto, quer - deLonge.length)
    return [...deLonge, ...dePerto]
  }
  // A sala pequena: o fundo todo (PA-A) ou a parede longe da porta, dobrando o canto; às vezes os dois lados, um a um.
  const jeito = g.sorte()
  if (jeito < 0.25) {
    const deLonge = fardos(trechos.longe, Math.ceil(quer / 2))
    const dePerto = fardos(trechos.perto, quer - deLonge.length)
    if (deLonge.length > 1 && dePerto.length > 1) return [...deLonge, ...dePerto]
    voltarA(g.a, marca)
    for (const [k, t] of [trechos.longe, trechos.perto].entries()) t.em = comecos[k]
  }
  if (jeito < 0.6) {
    const noFundo = fardos(trechos.fundo, quer)
    if (noFundo.length > 0) depoisDe(trechos.longe, noFundo[0].ret)
    return [...noFundo, ...fardos(trechos.longe, Math.min(2, quer - noFundo.length))]
  }
  const deLonge = fardos(trechos.longe, quer)
  if (deLonge.length > 0) depoisDe(trechos.fundo, deLonge[0].ret)
  return [...deLonge, ...fardos(trechos.fundo, Math.min(2, quer - deLonge.length))]
}

/** PA-10: os postes em par, na beira do feno que olha a eira, a cada 3 casas. */
function postes(g: Galpao): void {
  const { a } = g
  if (a.cena.casas < CASAS_DOS_POSTES) return
  const L = a.limite
  const { w } = pegadaLocal(a.s, 'posteDeTora', 'norte')
  const pares = Math.max(1, Math.floor(funduraDo(g) / ENTRE_POSTES) - 1)
  const passo = funduraDo(g) / (pares + 1)
  for (let k = 1; k <= pares; k += 1) {
    if (!cabeNaConta(a, 'posteDeTora', a.alvo - 1)) return
    const marca = marcar(a)
    const postos = [g.longe, g.perto].filter((lado) => soltoNaSala(a, { peca: 'poste', tipo: 'posteDeTora', centro: naFaceDa(a, lado, L.y1 + k * passo, 1.08 + w / 2), costas: lado, volta: 0 }) !== null)
    if (postos.length < 2) voltarA(a, marca)
  }
}

/** Às vezes a carroça está na rua: com ela em toda sala, o paiol grande saía sempre o mesmo. */
const CHANCE_DA_CARROCA = 0.65

/** PA-11: a carroça parada no eixo da eira, com o comprido apontado para a porta e a passagem dos dois lados. */
function carroca(g: Galpao): boolean {
  const { a } = g
  if (a.cena.casas < CASAS_DA_CARROCA || a.cena.padrao === 'pobre' || !serveAEpoca(g, 'carroca') || !cabeNaConta(a, 'carroca') || g.sorte() >= CHANCE_DA_CARROCA) return false
  const L = a.limite
  const { h } = pegadaLocal(a.s, 'carroca', 'leste')
  const x = g.entraDeFrente ? Math.min(Math.max(a.entrada.x, L.x1 + larguraDo(g) * 0.35), L.x1 + larguraDo(g) * 0.65) : (L.x1 + L.x2) / 2
  for (const daParede of [0.9, 0.6, 0.3]) if (soltoNaSala(a, { peca: 'carroca', tipo: 'carroca', centro: { x, y: L.y1 + daParede + h / 2 }, costas: 'leste', volta: 0.6 }) !== null) return true
  return false
}

function paiol(vazia: ArLivre): Montado | null {
  const a: ArLivre = vazia.s.face > PAREDE_FINA ? { ...vazia, casasMaximas: AREA_COM_PAREDE_GROSSA * vazia.cena.casas } : vazia
  const g = galpao(a)
  const { cena } = a
  const { padrao } = cena
  const noFundo = trecho(g, 'norte', g.longe)
  const [longe, perto] = [trecho(g, g.longe, 'norte'), trecho(g, g.perto, 'norte')]
  const larga = larguraDo(g) >= LARGURA_DA_EIRA_LARGA - 0.3
  const comCarroca = carroca(g)
  guardarCorredor(g, MEIA_EIRA[larga ? 1 : 0], comCarroca ? funduraDo(g) / 2 : 1.15)
  const feno = oFeno(g, { longe, perto, fundo: noFundo })
  if (feno.length === 0) return null
  // O resto entra numa ordem sorteada, e cada coisa começa por uma parede sorteada: duas salas iguais não ficam iguais.
  const doFeno = [longe, perto, noFundo].filter((t) => feno.some((p) => p.lado === t.lado))
  const [cantoDePerto, cantoDeLonge] = [trecho(g, g.perto, 'sul'), trecho(g, g.longe, 'sul')]
  const daPorta = embaralhada([trecho(g, 'sul', g.longe), trecho(g, 'sul', g.perto)], g.sorte)
  const outroCanto = trecho(g, 'norte', g.perto)
  const passos: readonly (() => void)[] = [
    // PA-6: o grão num canto da frente.
    () => encher(g, embaralhada([cantoDePerto, cantoDeLonge], g.sorte), embaralhada(GRAO[padrao], g.sorte), 1),
    // PA-8: a escada deitada ao longo da parede, no fim do monte de feno.
    () => void doFeno.some((t) => emendar(g, t, { tipo: 'escadaDeMao', quantas: 1, frente: FRENTE_DO_MONTE, costas: deLado(t.lado), pula: false }).length > 0),
    // PA-12 e PA-9: o bicho do pobre e a ferramenta, na parede da porta.
    () => encher(g, padrao === 'pobre' && g.sorte() < 0.6 ? [cantoDeLonge, ...daPorta] : daPorta, [m(padrao === 'pobre' && g.sorte() < 0.6 ? 'galinheiro' : 'carrinhoDeMao', 1)], 1),
    // PA-9: a estante das ferramentas e das miudezas. Sem uma daqui, o acabamento punha a dele no meio da eira.
    () => void embaralhada([...daPorta, cantoDeLonge, noFundo, cantoDePerto], g.sorte).some((t) => emendar(g, t, { tipo: 'prateleiraDeDeposito', quantas: 1, frente: FRENTE_DA_ESTANTE }).length > 0),
  ]
  postes(g)
  for (const passo of embaralhada(passos, g.sorte)) passo()
  encher(g, embaralhada([noFundo, outroCanto, cantoDeLonge, cantoDePerto, ...daPorta], g.sorte), embaralhada(GUARDADO[padrao], g.sorte), 2)
  // A última peça, a que quebra o vazio, tem uma casa de chão além das outras.
  quebrarOVazio({ ...a, casasMaximas: Math.max(a.casasMaximas, Math.min(a.casasMaximas + 1, AREA_COM_A_ULTIMA * cena.casas)) }, ['caixa', 'barril', FENO])
  return { foco: [feno[0].col], inteiro: Math.min(1, feno.length / 3) }
}

export function arrumarPaiol(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const cena = cenaDoArLivre(grade, variante, o, reservada, sorte, CONTA)
  if (cena === null || cena.casas > CASAS_MAXIMAS || Math.min(cena.largura, cena.altura) < LADO_MINIMO) return null
  return nosFundos(cena, fundosDoGalpao(cena), AREA_MAXIMA * cena.casas, paiol)
}
