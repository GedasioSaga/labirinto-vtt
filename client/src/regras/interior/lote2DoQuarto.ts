import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { posicaoValida, type RetanguloGirado } from '../posicaoValida'
import { conferirNoMundo } from './naFace'
import type { QuantidadeDoInterior } from './arranjo'
import { type Colocada, desfazer, type PecaPosta } from './colocacao'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { ArrumacaoDoQuarto } from './modelos'
import { semChegadaNoMundo } from './salaNoMundo'
import { medidaNaParede, naFaceDa, porExato, type Ret, temParede } from './baseDaSala'
import { foraDasPortas, naFaixaDa, passagemLivre, type Quarto } from './grupoDoQuarto'

/*
 * OS OBJETOS DE IMAGEM DO QUARTO (3ª volta, 20/12/2026; as regras L-1 a L-16, com os números, em
 * `docs/design/referencias-casas/quarto.md`, "Lote 1 e 2: onde cada objeto vai"). Tudo desliga junto pela opção
 * `OpcoesDoQuarto.objetosDeImagem` (ausente = ligado; `false` = o quarto de antes):
 *   L-1, L-2, L-4, L-6: a cômoda (D), a cômoda com espelho (C), a penteadeira (D) e o closet (D médio) entram na lista
 *     de completar no lugar do aparador, do armário e do guarda-roupa (a penteadeira antes da escrivaninha), pela
 *     mesma Q-7 dos de guardar (`extrasComImagem`);
 *   L-3: a mala colada a um lado da cômoda com espelho, de costas na mesma parede (`malaAoLado`);
 *   L-5: os criados-mudos modernos no lugar do de sempre, na D (`nomesDoQuarto` de `grupoDoQuarto.ts`);
 *   L-7, L-8: o berço de vime (B médio) e o de balanço (B rico) no lugar do de grades (`tipoDoBerco`);
 *   L-9 a L-12: o penico (antes do tapete, `penicosDoQuarto`), o esquentador (antes do completar,
 *     `esquentadoresDoQuarto`) e o cabide (depois dele, `cabidesDoQuarto`), fora da régua, e que só ficam se não tiram a
 *     chegada a pé de ninguém (`comMiudosQueChegam`).
 * Fora (L-13 a L-15): a cama-armário e os 2 estrados.
 */

/** Um enfeite ou apoio da lista de completar: de guardar, de parede, de canto ou assento encostado (Q-13). */
export type Extra = readonly [peca: string, tipo: TipoMobilia, onde: 'guarda' | 'parede' | 'canto' | 'assento']

const COMODA: Extra = ['comoda', 'comoda', 'guarda']
const COMODA_COM_ESPELHO: Extra = ['comoda', 'comodaComEspelho', 'guarda']
const PENTEADEIRA: Extra = ['penteadeira', 'penteadeiraComBanquinho', 'guarda']
const CLOSET: Extra = ['closet', 'closetEmbutido', 'guarda']

/** L-1, L-2, L-4, L-6: a lista de completar da arrumação com os de guardar dos objetos de imagem. */
export function extrasComImagem(arrumacao: ArrumacaoDoQuarto, padrao: PadraoDaZona, extras: readonly Extra[]): readonly Extra[] {
  if (arrumacao === 'ferroPobre') return extras.map((e) => (e[1] === 'armario' ? COMODA_COM_ESPELHO : e))
  if (arrumacao !== 'casalComCriados') return extras
  return extras.flatMap((e): Extra[] => {
    // A D rica fica com o guarda-roupa (Q28, o rico tem o guarda-roupa comprido); a média ganha o closet (Q24, Q25).
    if (e[1] === 'guardaRoupa' && padrao === 'medio') return [CLOSET]
    // A penteadeira antes da cômoda (1ª medida: depois da escrivaninha, 360 de 1.600 quartos da D; depois da cômoda,
    // 463, com 10 de 800 no 4x4 e no 5x4: a régua acabava na cômoda).
    if (e[1] === 'aparador') return [PENTEADEIRA, COMODA]
    return [e]
  })
}

/** L-3: a mala e a folga dela até a cômoda com espelho (a regra pede 0 a 0,05). */
const MALA: TipoMobilia = 'mala'
const PECA_DA_MALA = 'mala'
const COLA_DA_MALA = 0.02
/** A passagem livre na frente da mala, do cabide e do esquentador (a `FRENTE_SOLTA` do quarto). */
const FRENTE_SOLTA = 0.5

/** L-3: a mala colada a um lado da cômoda com espelho posta em `lado`, com o meio em `ao`, de costas na mesma parede. */
export function malaAoLado(q: Quarto, comoda: { readonly col: Colocada; readonly lado: Lado; readonly ao: number }): Colocada | null {
  const { lado } = comoda
  const { comprido: cc } = medidaNaParede(q, comoda.col.tipo, lado)
  const { comprido: cm, fundo: fm } = medidaNaParede(q, MALA, lado)
  for (const s of q.s.sorte() < 0.5 ? ([-1, 1] as const) : ([1, -1] as const)) {
    const ao = comoda.ao + s * (cc / 2 + COLA_DA_MALA + cm / 2)
    if (!temParede(q, lado, ao - cm / 2, ao + cm / 2)) continue
    if (!foraDasPortas(q, naFaixaDa(q, lado, ao - cm / 2, ao + cm / 2, 0, fm))) continue
    const frente = naFaixaDa(q, lado, ao - cm / 2, ao + cm / 2, fm, fm + FRENTE_SOLTA)
    if (!passagemLivre(q, frente)) continue
    const col = porExato(q, PECA_DA_MALA, MALA, naFaceDa(q, lado, ao, fm / 2), lado, { encosta: true, chegada: LADOS.filter((l) => l !== lado) })
    if (col === null) continue
    q.livres.push(frente)
    return col
  }
  return null
}

/** L-7, L-8: o berço da B é o de vime no médio e o de balanço no rico; nas outras, o de grades de sempre. */
export function tipoDoBerco(q: Quarto, comImagem: boolean): TipoMobilia {
  if (!comImagem || q.arrumacao !== 'dossel') return 'berco'
  return q.padrao === 'rico' ? 'bercoDeBalanco' : 'bercoDeVime'
}

/** L-9 a L-12: quantos de cada miúdo pela quantidade (ausente = a Média). O cabide entra sempre (Q-15). */
export const PENICOS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
export const CABIDES_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 1, media: 1, cheia: 1 }
export const ESQUENTADORES_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
/** L-9, L-10: o penico na quina do pé da cama, a esta folga do pé e do lado. */
const COLA_DO_PENICO = 0.02
/** L-11: o peso da distância à porta (por casa) contra a sorte de `lugaresNaParede` (que soma até 2). */
const PESO_DA_PORTA = 4
/** L-12: o esquentador a até isto da cama (casas), e o peso da distância contra a sorte. */
const ESQUENTADOR_DA_CAMA = 1.5
const PESO_DA_CAMA = 4

const PENICO_DA_ARRUMACAO: Readonly<Partial<Record<ArrumacaoDoQuarto, TipoMobilia>>> = { dossel: 'penico', ferroPobre: 'penicoDeFerro' }
const CABIDE: TipoMobilia = 'cabideDeParede'
const ESQUENTADOR: TipoMobilia = 'esquentadorDeCama'
/** Os ids das peças miúdas (fora da régua e conferidas na chegada a pé). */
const PECA_DO_PENICO = 'penico'
const PECA_DO_CABIDE = 'cabide'
const PECA_DO_ESQUENTADOR = 'esquentador'

/** A distância do ponto ao segmento (no quadro local). */
function aoSegmento(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** A distância entre dois retângulos (0 = se tocam ou se cruzam). */
function entre(a: Ret, b: Ret): number {
  return Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))
}

/** A frente reservada de cada penico posto (para tirá-la junto com ele). */
const FRENTE_DO_PENICO = new WeakMap<Colocada, Ret>()

/** L-9, L-10: o penico na quina do pé da primeira cama, do lado com a passagem (o lado de descer), com a frente livre. */
function porPenico(q: Quarto, tipo: TipoMobilia): Colocada | null {
  const cama = q.camas[0]
  if (cama === undefined) return null
  const { comprido: r, fundo: f } = medidaNaParede(q, tipo, cama.lado)
  for (const s of cama.livres) {
    const ao = cama.ao + s * (cama.largura / 2 + COLA_DO_PENICO + r / 2)
    const fim = cama.comprido + COLA_DO_PENICO + f
    const frente = naFaixaDa(q, cama.lado, ao - r / 2, ao + r / 2, fim, fim + FRENTE_SOLTA)
    if (!passagemLivre(q, frente)) continue
    const col = porExato(q, PECA_DO_PENICO, tipo, naFaceDa(q, cama.lado, ao, fim - f / 2), cama.lado, { chegada: LADOS })
    if (col === null) continue
    // A frente fica livre do que vem depois (a regra da peça solta: nada espremido).
    q.livres.push(frente)
    FRENTE_DO_PENICO.set(col, frente)
    return col
  }
  return null
}

/** O passo dos lugares do pendurado ao longo da parede (mais fino que a casa: a casa inteira cai na do vizinho). */
const PASSO_DO_PENDURADO = 0.25
const FOLGA_DO_CANTO = 0.03

/** Os lugares de costas nas 4 paredes, a cada `PASSO_DO_PENDURADO`, na ordem da nota (sem sorte: o último do arranjo). */
function lugaresDoPendurado(q: Quarto, tipo: TipoMobilia, nota: (lado: Lado, ao: number) => number): { lado: Lado; ao: number }[] {
  const out: { lado: Lado; ao: number; nota: number }[] = []
  for (const lado of LADOS) {
    const { comprido } = medidaNaParede(q, tipo, lado)
    const [ini, fim] = lado === 'norte' || lado === 'sul' ? [q.limite.x1, q.limite.x2] : [q.limite.y1, q.limite.y2]
    for (let ao = ini + FOLGA_DO_CANTO + comprido / 2; ao <= fim - FOLGA_DO_CANTO - comprido / 2 + 1e-9; ao += PASSO_DO_PENDURADO)
      if (temParede(q, lado, ao - comprido / 2, ao + comprido / 2)) out.push({ lado, ao, nota: nota(lado, ao) })
  }
  return out.sort((a, b) => b.nota - a.nota)
}

/** Um pendurado de costas na parede, fora do arco da porta e da casa depois dele, com a frente livre; pela nota. */
function pendurar(q: Quarto, peca: string, tipo: TipoMobilia, nota: (lado: Lado, ao: number) => number, serve: (lado: Lado, ao: number) => boolean): Colocada | null {
  for (const { lado, ao } of lugaresDoPendurado(q, tipo, nota)) {
    if (!serve(lado, ao)) continue
    const { comprido, fundo } = medidaNaParede(q, tipo, lado)
    if (!foraDasPortas(q, naFaixaDa(q, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) continue
    const frente = naFaixaDa(q, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + FRENTE_SOLTA)
    if (!passagemLivre(q, frente)) continue
    const col = porExato(q, peca, tipo, naFaceDa(q, lado, ao, fundo / 2), lado, { encosta: true, chegada: [OPOSTO[lado]] })
    if (col === null) continue
    q.livres.push(frente)
    return col
  }
  return null
}

/** O retângulo do pendurado de costas na parede `lado`, com o meio em `ao`. */
function pegadaNaParede(q: Quarto, tipo: TipoMobilia, lado: Lado, ao: number): Ret {
  const { comprido, fundo } = medidaNaParede(q, tipo, lado)
  return naFaixaDa(q, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
}

/** L-11: o cabide perto de uma porta (o meio dele mais perto da linha da porta primeiro). */
function porCabide(q: Quarto): Colocada | null {
  const daPorta = (lado: Lado, ao: number): number => {
    const r = pegadaNaParede(q, CABIDE, lado, ao)
    const meio = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
    return Math.min(Number.POSITIVE_INFINITY, ...q.portas.map((p) => aoSegmento(meio, p.de, p.ate)))
  }
  return pendurar(q, PECA_DO_CABIDE, CABIDE, (lado, ao) => -PESO_DA_PORTA * daPorta(lado, ao), () => true)
}

/** L-12: o esquentador na parede mais perto da primeira cama, a até `ESQUENTADOR_DA_CAMA` dela. */
function porEsquentador(q: Quarto): Colocada | null {
  const cama = q.camas[0]
  const daCama = cama === undefined ? undefined : q.pegadas.get(cama.col)
  if (daCama === undefined) return null
  const longe = (lado: Lado, ao: number): number => entre(pegadaNaParede(q, ESQUENTADOR, lado, ao), daCama)
  return pendurar(q, PECA_DO_ESQUENTADOR, ESQUENTADOR, (lado, ao) => -PESO_DA_CAMA * longe(lado, ao), (lado, ao) => longe(lado, ao) <= ESQUENTADOR_DA_CAMA)
}

/** Repete `por` até `vezes` (o que não acha lugar para na primeira falta). */
function ate(vezes: number, por: () => Colocada | null): Colocada[] {
  const out: Colocada[] = []
  for (let k = 0; k < vezes; k += 1) {
    const col = por()
    if (col === null) break
    out.push(col)
  }
  return out
}

/**
 * L-9, L-10: o penico (B e C), logo depois do grupo da cama e ANTES do tapete, que divide a casa com ele sem passar por
 * baixo (1ª medida, com o penico depois de tudo: na B, 924 dos 1.230 quartos sem penico tinham o tapete do pé da cama
 * nas casas das quinas, e o de chão e o móvel não dividiam casa). Fora da régua; quem chama o separa no mundo
 * (`comMiudosQueChegam`).
 */
export function penicosDoQuarto(q: Quarto, quantidade: QuantidadeDoInterior | undefined): Colocada[] {
  const penico = PENICO_DA_ARRUMACAO[q.arrumacao]
  return penico === undefined ? [] : ate(PENICOS_DA_QUANTIDADE[quantidade ?? 'media'], () => porPenico(q, penico))
}

/** Os tipos dos penicos (para separar os miúdos postos antes do completar). */
export const PENICOS: ReadonlySet<TipoMobilia> = new Set(Object.values(PENICO_DA_ARRUMACAO))

/** Tira os penicos postos (o tapete do pé da cama não achou lugar com eles em cima): a peça, a pegada e a frente. */
export function tirarPenicos(q: Quarto, penicos: ReadonlySet<Colocada>): void {
  for (const col of [...penicos].reverse()) {
    desfazer(q.s.e, col)
    q.pegadas.delete(col)
    const frente = FRENTE_DO_PENICO.get(col)
    if (frente !== undefined) q.livres.splice(q.livres.indexOf(frente), 1)
  }
}

/**
 * L-12: o esquentador (B), logo depois do grupo da cama e da lareira, antes do completar (1ª medida, depois dele: 130
 * de 1.600; o lavatório e o guarda-roupa tomavam a parede perto da cama). Fora da régua; quem chama o separa no mundo.
 */
export function esquentadoresDoQuarto(q: Quarto, quantidade: QuantidadeDoInterior | undefined): Colocada[] {
  return q.arrumacao === 'dossel' ? ate(ESQUENTADORES_DA_QUANTIDADE[quantidade ?? 'media'], () => porEsquentador(q)) : []
}

/** L-11: o cabide (A e C), depois do completar: fora da régua. Quem chama o separa no mundo (`comMiudosQueChegam`). */
export function cabidesDoQuarto(q: Quarto, quantidade: QuantidadeDoInterior | undefined): Colocada[] {
  const deCabide = q.arrumacao === 'catreNoCanto' || q.arrumacao === 'ferroPobre'
  return deCabide ? ate(CABIDES_DA_QUANTIDADE[quantidade ?? 'media'], () => porCabide(q)) : []
}

/** L-3: a mala sem a cômoda com espelho do lado (a cômoda saiu na conferência a pé) sai também. */
export function semMalaSolta(pecas: readonly PecaPosta[]): PecaPosta[] {
  if (pecas.some((p) => p.tipo === COMODA_COM_ESPELHO[1])) return [...pecas]
  return pecas.filter((p) => p.tipo !== MALA)
}

/** A chave de uma peça posta ou colocada (`peca|tipo`). */
export const chaveDaPeca = (p: { readonly peca: string; readonly tipo: TipoMobilia }): string => `${p.peca}|${p.tipo}`

/** Os miúdos que, no mundo, não tiram a chegada a pé de ninguém (nem ficam sem ela) entram, um a um. */
export function comMiudosQueChegam(g: GradeDaSala, pecas: readonly PecaPosta[], miudos: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  let ruins = semChegadaNoMundo(g, atuais)
  for (const m of miudos) {
    const com = [...atuais, m]
    const n = semChegadaNoMundo(g, com)
    if (n > ruins) continue
    atuais = com
    ruins = n
  }
  return atuais
}

/** L-17, L-18 (polimento B): o estrado de chão de cada cama da B rica (o grande na de dossel, o outro na de casal). */
const ESTRADO_DA_CAMA: Readonly<Partial<Record<TipoMobilia, TipoMobilia>>> = { camaDeDossel: 'estradoDeDosselGrande', camaDeCasal: 'estradoDeDossel' }
const PECA_DO_ESTRADO = 'estrado'

/** L-17: os lados para onde o estrado anda a sobra dele, na ordem: centrado, depois para o leste e para o oeste da cama. */
const LADOS_DO_ESTRADO: readonly number[] = [0, 1, -1]

/**
 * L-17: o estrado sob a cama, o mesmo giro, a beira norte rente à da cabeceira (a sobra do estúdio fica ao sul, o pé, e
 * dos lados), centrado na largura dela; na cama de canto, que a conferência recusa centrado, ele anda a sobra do lado
 * para longe da parede (a cama rente à beira dele). Só se a conferência no mundo (paredes, arco, contorno) o deixa onde
 * está.
 */
function estradoDa(g: GradeDaSala, cama: PecaPosta, tipo: TipoMobilia): PecaPosta | null {
  const t = tamanhoPadrao(tipo, 'frente', g.lado)
  const a = (cama.giro * Math.PI) / 180
  // O norte do desenho (a cabeceira) vai na parede: o meio do estrado anda para o pé a metade do que ele sobra.
  const passo = (t.height - cama.altura) / 2
  const sobra = (t.width - cama.largura) / 2
  for (const lado of LADOS_DO_ESTRADO) {
    const dx = Math.cos(a) * sobra * lado - Math.sin(a) * passo
    const dy = Math.sin(a) * sobra * lado + Math.cos(a) * passo
    const estrado: PecaPosta = { peca: PECA_DO_ESTRADO, tipo, x: cama.x + dx, y: cama.y + dy, giro: cama.giro, largura: t.width, altura: t.height }
    const conferida = conferirNoMundo(g, [estrado], [false], []).pecas[0]
    if (conferida !== undefined && conferida.x === estrado.x && conferida.y === estrado.y) return estrado
  }
  return null
}

/**
 * L-17, L-18: os estrados, logo antes da cama dona na lista, só na B rica. Quem chama põe isto depois da nota do fundo:
 * não muda o fundo escolhido. De chão: a ficha anda nele, não tira chegada a pé. O outro de chão (o tapete do pé) que
 * pisa um estrado sai: o estrado traz o tapetinho do pé pintado, e o de chão não fica em cima de outro de chão.
 */
export function comEstrados(g: GradeDaSala, pecas: readonly PecaPosta[], arrumacao: ArrumacaoDoQuarto | undefined, padrao: PadraoDaZona): PecaPosta[] {
  if (arrumacao !== 'dossel' || padrao !== 'rico') return [...pecas]
  const out: PecaPosta[] = []
  const estrados: RetanguloGirado[] = []
  for (const p of pecas) {
    const tipo = ESTRADO_DA_CAMA[p.tipo]
    const estrado = tipo === undefined ? null : estradoDa(g, p, tipo)
    if (estrado !== null) {
      out.push(estrado)
      estrados.push(retangulo(estrado))
    }
    out.push(p)
  }
  if (estrados.length === 0) return out
  const pisaUmEstrado = (p: PecaPosta): boolean => posicaoValida(retangulo(p), { paredes: [], portas: [], lado: g.lado, outras: estrados }).motivo === 'sobre'
  return out.filter((p) => p.peca === PECA_DO_ESTRADO || !ehMovelDoChao(p.tipo) || !pisaUmEstrado(p))
}

const retangulo = (p: PecaPosta): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro })
