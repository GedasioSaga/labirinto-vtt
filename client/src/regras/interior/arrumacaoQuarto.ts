import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { Colocada, PecaPosta } from './colocacao'
import { ALVO_DO_QUARTO, CHANCE_DO_BERCO, DENSIDADE_DO_QUARTO, type FaixaDoQuarto, LADO_LIVRE, type OpcoesDoQuarto, PE_LIVRE, QUARTO_GRANDE } from './ganchosDoQuarto'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { ArrumacaoDoQuarto, VarianteDoInterior } from './modelos'
import { alvoDaQuantidade, apoioDaQuantidade } from './quantidade'
import { chegaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'
import { AREA_PEQUENA, cabeMais, lugaresNaParede, medidaNaParede, naFaceDa, type NaParede, pecasPostas, porExato, temParede } from './baseDaSala'
import {
  type CamaPosta, foraDasPortas, gemeas, idDaPeca, naFaixaDa, nomesDoQuarto, type NomesDoQuarto, passagemLivre, porGrupoDaCama, portasDoQuarto, type Quarto,
  cabeTapeteDiante, segundaCama, tapeteDiante, tapeteSobACama, tiposDaCama,
} from './grupoDoQuarto'
import {
  cabidesDoQuarto, chaveDaPeca, comEstrados, comMiudosQueChegam, esquentadoresDoQuarto, type Extra, extrasComImagem, malaAoLado, PENICOS, penicosDoQuarto, semMalaSolta,
  tipoDoBerco, tirarPenicos,
} from './lote2DoQuarto'

/*
 * A ARRUMAÇÃO DO QUARTO (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). No quarto retangular,
 * o quarto sai por uma das 4 arrumações típicas de `docs/design/referencias-casas/quarto.md` §2, a da época e da
 * riqueza, com as regras com número da §4 (Q-1 a Q-15) e a densidade da §6:
 *   - A `catreNoCanto` (medieval pobre): o catre no canto, com 2 lados na parede, a arca no pé; sem criado-mudo nem
 *     tapete; o cesto, o banco de tronco, os potes e o barril nas paredes; no quarto grande, 2 catres (Q28, Q29);
 *   - B `dossel` (medieval médio e rico): a cama de dossel (ou a de casal, ou o catre) centrada na parede do fundo no
 *     rico (Q-11) e no canto no médio (Q1, Q2), o baú no pé, os criados-mudos, o lavatório e o guarda-roupa de costas
 *     nas paredes de lado, a lareira na parede de lado com o assento de frente para ela (Q1, Q9), o tapete sob o pé;
 *   - C `ferroPobre` (moderna pobre): a cama no canto, o baú de viagem no pé, a cômoda (o armário de hoje) encostada,
 *     a cadeira e o lavatório nas paredes; no quarto grande, 2 camas;
 *   - D `casalComCriados` (moderna média e rica): a cama de casal centrada na parede sem porta, os 2 criados-mudos
 *     colados (Q24), o guarda-roupa e a cômoda nas paredes de lado com a frente livre, o tapete sob o pé; a de solteiro
 *     no canto ou, no quarto grande, as gêmeas com o criado-mudo no meio (Q20).
 * O grupo (a cama, os criados e o baú do pé) mora em `grupoDoQuarto.ts`. Tudo no quadro LOCAL de `salao.ts` (o norte é
 * a parede da cabeceira) e em posição de verdade, pela pegada (`porExato`). O que a referência pede e o catálogo não tem
 * fica em `ganchosDoQuarto.ts`. Sem lugar em nenhuma parede, `null`: o arranjo peça a peça de sempre.
 */

/** O quarto em que a arrumação vale: lado menor, área máxima (acima, é a sala grande) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 64
const SALA_NA_CAIXA = 0.85
/** Quantos degraus do grupo (o primeiro que cabe e os seguintes) a arrumação tenta em cada fundo, até fechar a régua. */
const VEZES_DO_GRUPO = 3
/** O fundo com o grupo da cama vale mais que o piso de peças. */
const NOTA_DO_GRUPO = 8
const VOLTAS_DO_APOIO = 5
/** Uma peça a mais que o piso: a conferência no mundo e a passagem ainda podem tirar uma. */
const FOLGA_DO_PISO = 1
/** Q-7: a frente livre do móvel de guardar (a regra diz 0,75; a margem é do arredondamento). */
const FRENTE_DO_MOVEL = 0.78
/** A boca da lareira livre (regra 7 de `objetos-e-paredes.md`). */
const BOCA = 1.02
/** O assento de frente para a lareira, da boca até as costas dele (Q1, Q9: 1 a 2 casas). */
const ASSENTO_DO_FOGO = 0.35
/** O berço tem a frente livre para chegar a ele. */
const FRENTE_DO_BERCO = 0.5
/** A peça solta (o enfeite, o apoio, o assento encostado) só entra com esta passagem livre na frente (2ª volta). */
const FRENTE_SOLTA = 0.5
/** O assento ao lado da lareira, na mesma parede: a esta folga dela. */
const COLA_DO_FOGO = 0.05
/** A lareira que fica pesa mais que o piso de peças e menos que o grupo da cama. */
const NOTA_DO_FOGO = 3
/** O lugar da lareira com o tapete diante dela vence a sorte (que soma até 2). */
const NOTA_DO_TAPETE = 10
/**
 * O bloco leve (`Sala.toca`): a peça que entra menos que isto numa casa não a toma. A cama encostada na face da parede
 * de 32 px entra ~0,27 na casa do pé; o baú colado no pé mora nessa casa (Q-6), e o criado-mudo, na do lado (Q-5).
 */
const TOCA_DO_QUARTO = 0.4
/** As rodadas: a regra inteira; a cama no lugar livre da parede; e as duas com a frente da porta só no arco. */
const RODADAS: readonly { readonly deslizar: boolean; readonly alem: number }[] = [
  { deslizar: false, alem: 1 },
  { deslizar: true, alem: 1 },
  { deslizar: false, alem: 0 },
  { deslizar: true, alem: 0 },
]

/** A arrumação da época e da riqueza (quarto.md §2). */
export function arrumacaoDoQuartoDaCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDoQuarto {
  if (epoca === 'medieval') return padrao === 'pobre' ? 'catreNoCanto' : 'dossel'
  return padrao === 'pobre' ? 'ferroPobre' : 'casalComCriados'
}

interface Encosto {
  /** A frente que fica livre (casas); 0 = nenhuma. */
  readonly frente: number
  /** O móvel de guardar (Q-7): fora da parede da cabeceira e longe do arco da porta. */
  readonly guarda: boolean
  /** Os lugares que não servem (a lareira que já falhou no mundo). */
  readonly fora?: ReadonlySet<string>
}

const lugarDoFogo = (lado: Lado, ao: number): string => `${lado}@${ao.toFixed(3)}`

/** O móvel de costas numa parede; o de guardar com a frente livre. Devolve a peça e a parede. */
function encostarEm(q: Quarto, peca: string, tipo: TipoMobilia, e: Encosto, o: NaParede = {}): { col: Colocada; lado: Lado; ao: number } | null {
  for (const { lado, ao } of lugaresNaParede(q, tipo, o)) {
    if (e.guarda && q.cabeceiras.has(lado)) continue
    if (e.fora?.has(lugarDoFogo(lado, ao)) === true) continue
    const { comprido, fundo } = medidaNaParede(q, tipo, lado)
    if (e.guarda && !foraDasPortas(q, naFaixaDa(q, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) continue
    const livre = e.frente > 0 ? naFaixaDa(q, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + e.frente) : null
    if (livre !== null && !passagemLivre(q, livre)) continue
    // A chegada pela frente; a peça pequena, a de canto e o assento também pelos lados.
    const pequena = comprido * fundo <= AREA_PEQUENA || usoDoObjeto(tipo)?.papel === 'assento'
    const chegada = o.canto === true || pequena ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
    const col = porExato(q, peca, tipo, naFaceDa(q, lado, ao, fundo / 2), lado, { encosta: true, chegada })
    if (col === null) continue
    if (livre !== null) q.livres.push(livre)
    return { col, lado, ao }
  }
  return null
}

/** Um enfeite ou apoio da lista, até o alvo (o tipo `Extra` mora em `lote2DoQuarto.ts`); devolve a peça e a parede. */
function porExtra(q: Quarto, [peca, tipo, onde]: Extra): { col: Colocada; lado: Lado; ao: number } | null {
  // O id da peça da variante com o tipo, menos o assento da lareira (a cadeira solta não é a de frente para o fogo).
  const id = q.variante.pecas.find((p) => p.onde.em !== 'defronte' && p.candidatos.some((c) => c.tipo === tipo))?.id ?? peca
  if (onde === 'guarda') return encostarEm(q, id, tipo, { frente: FRENTE_DO_MOVEL, guarda: true })
  if (onde === 'canto') return encostarEm(q, id, tipo, { frente: FRENTE_SOLTA, guarda: false }, { canto: true })
  return encostarEm(q, id, tipo, { frente: FRENTE_SOLTA, guarda: false })
}

const OS_EXTRAS: Readonly<Record<ArrumacaoDoQuarto, (p: PadraoDaZona) => readonly Extra[]>> = {
  catreNoCanto: () => [
    ['cesto', 'cestoDeVime', 'canto'],
    ['banco', 'bancoDeTronco', 'assento'],
    ['potes', 'panelasEBacias', 'parede'],
    ['barril', 'barril', 'canto'],
    ['trouxa', 'trouxaDeRoupa', 'parede'],
  ],
  dossel: (p) => [
    ['lavatorio', 'lavatorioComJarro', 'parede'],
    ['guardaRoupa', 'guardaRoupa', 'guarda'],
    ['cadeira', 'cadeiraDeEspaldarAlto', 'assento'],
    ...(p === 'rico'
      ? ([['aparador', 'aparador', 'guarda'], ['candelabro', 'candelabroDeChao', 'canto'], ['vaso', 'vaso', 'canto']] as const)
      : ([['armario', 'armario', 'guarda'], ['cesto', 'cestoDeVime', 'canto']] as const)),
  ],
  ferroPobre: () => [
    ['armario', 'armario', 'guarda'],
    ['bau', 'bau', 'parede'],
    ['cadeira', 'cadeira', 'assento'],
    ['lavatorio', 'lavatorioComJarro', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
  casalComCriados: (p) => [
    ['guardaRoupa', 'guardaRoupa', 'guarda'],
    ['aparador', 'aparador', 'guarda'],
    ['cadeira', 'cadeira', 'assento'],
    ['escrivaninha', 'escrivaninha', 'guarda'],
    ['vaso', 'vaso', 'canto'],
    ...(p === 'rico' ? ([['poltrona', 'poltrona', 'assento'], ['relogio', 'relogioDePe', 'canto']] as const) : ([['estante', 'estanteDeLivros', 'guarda']] as const)),
  ],
}

/** O que completa até o piso de peças: encostado, nunca no meio. */
const APOIO: Readonly<Record<Epoca, readonly Extra[]>> = {
  medieval: [
    ['cesto', 'cestoDeVime', 'canto'],
    ['bau', 'bau', 'parede'],
    ['barril', 'barril', 'canto'],
    ['potes', 'panelasEBacias', 'parede'],
  ],
  moderno: [
    ['vaso', 'vaso', 'canto'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['armario', 'armario', 'guarda'],
    ['bau', 'bau', 'parede'],
  ],
}

/** O candidato da peça da variante na época e na riqueza (o tapete `sob`, o assento da lareira). */
function candidatoDa(q: Quarto, achar: (p: VarianteDoInterior['pecas'][number]) => boolean): { id: string; tipo: TipoMobilia } | null {
  const peca = q.variante.pecas.find(achar)
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === q.epoca) && (c.padroes === undefined || c.padroes.includes(q.padrao))
  const c = peca?.candidatos.find(serve)
  return peca === undefined || c === undefined ? null : { id: peca.id, tipo: c.tipo }
}

/** A lareira posta: a parede, o meio dela ao longo da parede e o fundo (onde a boca começa). */
interface FogoPosto {
  readonly col: Colocada
  readonly lado: Lado
  readonly ao: number
  readonly fundo: number
  /** O assento ficou de frente para a boca (o tapete diante do fogo fica debaixo da beira dele). */
  readonly assentoDeFrente: boolean
}

/**
 * A lareira da variante (Q1, Q4) numa parede sem cabeceira, com a boca livre, e o assento dela (`assentoDoFogo`). A
 * lareira é firme na conferência a pé (2ª volta: ela saía na conferência a pé por empate, a primeira peça da lista).
 */
function lareiraComAssento(q: Quarto, tapete?: TipoMobilia): FogoPosto | null {
  const fogo = q.variante.pecas.find((p) => p.papel === 'fogo')
  if (fogo === undefined) return null
  // Com o tapete diante dela, o lugar onde ele cabe vem primeiro.
  const nota = tapete === undefined ? undefined : (l: Lado, ao: number): number => (cabeTapeteDiante(q, tapete, l, ao, medidaNaParede(q, 'lareira', l).fundo) ? NOTA_DO_TAPETE : 0)
  const posta = encostarEm(q, fogo.id, 'lareira', { frente: BOCA, guarda: true, fora: q.fogoFora }, nota === undefined ? {} : { nota })
  if (posta === null) return null
  q.fogo = posta.col
  q.fogoEm = lugarDoFogo(posta.lado, posta.ao)
  const lareira = { ...posta, fundo: medidaNaParede(q, 'lareira', posta.lado).fundo }
  const assento = candidatoDa(q, (p) => p.onde.em === 'defronte' && p.onde.de === fogo.id)
  const sentado = assento === null ? null : assentoDoFogo(q, lareira, assento)
  if (assento !== null && sentado !== null) q.assentoDoFogo = `${assento.id}|${assento.tipo}`
  return { ...lareira, assentoDeFrente: sentado?.deFrente === true }
}

/**
 * O assento da lareira, pelo critério do grupo (2ª volta, 20/12/2026: no 5x4 ele ficava encostado longe do fogo): de
 * frente para a boca (Q1, Q9: o banco ou a poltrona na frente do fogo) ou de costas na mesma parede, colado ao lado
 * dela, com a frente livre. A cadeira pequena só ao lado (solta no meio, ela flutua: regra 12). Sem os dois, não entra.
 */
function assentoDoFogo(q: Quarto, fogo: Omit<FogoPosto, 'assentoDeFrente'>, assento: { id: string; tipo: TipoMobilia }): { col: Colocada; deFrente: boolean } | null {
  const { comprido: ca, fundo: fa } = medidaNaParede(q, assento.tipo, OPOSTO[fogo.lado])
  if (ca * fa > AREA_PEQUENA) {
    // Rente às casas primeiro (a poltrona fora delas tranca 2x2 casas na conferência a pé, no meio do quarto), depois
    // a folga de sempre; no eixo da lareira ou meia casa para um lado.
    const boca = fogo.fundo + BOCA
    const vaos = [...new Set([rente(q, fogo.lado, boca) - boca, ASSENTO_DO_FOGO])]
    const dxs = [-0.5, 0.5, 0, -0.75, 0.75]
    for (const vao of vaos)
      for (const dx of dxs) {
        const centro = naFaceDa(q, fogo.lado, fogo.ao + dx, boca + vao + fa / 2)
        const col = porExato(q, assento.id, assento.tipo, centro, OPOSTO[fogo.lado], { chegada: LADOS.filter((l) => l !== fogo.lado) })
        if (col === null) continue
        // O vão entre a boca e o assento fica livre (ninguém se mete entre o assento e o fogo).
        if (vao > 1e-6) q.livres.push(naFaixaDa(q, fogo.lado, fogo.ao + dx - ca / 2, fogo.ao + dx + ca / 2, boca, boca + vao))
        return { col, deFrente: true }
      }
  }
  const { comprido: cl } = medidaNaParede(q, 'lareira', fogo.lado)
  const { comprido: cw, fundo: fw } = medidaNaParede(q, assento.tipo, fogo.lado)
  const lados = q.s.sorte() < 0.5 ? [-1, 1] : [1, -1]
  for (const s of lados) {
    const ao = fogo.ao + s * (cl / 2 + COLA_DO_FOGO + cw / 2)
    if (!temParede(q, fogo.lado, ao - cw / 2, ao + cw / 2)) continue
    const frente = naFaixaDa(q, fogo.lado, ao - cw / 2, ao + cw / 2, fw, fw + FRENTE_SOLTA)
    if (!passagemLivre(q, frente)) continue
    const col = porExato(q, assento.id, assento.tipo, naFaceDa(q, fogo.lado, ao, fw / 2), fogo.lado, { encosta: true, chegada: LADOS.filter((l) => l !== fogo.lado) })
    if (col === null) continue
    q.livres.push(frente)
    return { col, deFrente: false }
  }
  return null
}

/** A menor distância da face da parede `lado`, a partir de `d`, que cai numa divisa de casas (o quadro local). */
function rente(q: Quarto, lado: Lado, d: number): number {
  const L = q.limite
  if (lado === 'norte') return Math.ceil(L.y1 + d - 1e-6) - L.y1
  if (lado === 'oeste') return Math.ceil(L.x1 + d - 1e-6) - L.x1
  if (lado === 'sul') return L.y2 - Math.floor(L.y2 - d + 1e-6)
  return L.x2 - Math.floor(L.x2 - d + 1e-6)
}

/** A lareira que saiu no mundo leva o assento de frente para ela (senão ele fica solto no meio do quarto). */
function semAssentoSemFogo(q: Quarto, pecas: readonly PecaPosta[]): PecaPosta[] {
  const chave = (p: PecaPosta): string => `${p.peca}|${p.tipo}`
  const assento = q.assentoDoFogo
  const out = assento === null || pecas.some((p) => p.tipo === 'lareira') ? [...pecas] : pecas.filter((p) => chave(p) !== assento)
  // O tapete diante do fogo sem o assento de frente em cima dele fica solto: sai também.
  if (q.tapeteDoFogo === null || out.some((p) => chave(p) === assento)) return out
  return out.filter((p) => chave(p) !== q.tapeteDoFogo)
}

/**
 * O berço (Q19, Q5): no quarto de casal médio ou rico grande, de lado na parede, com a frente livre; pela chance. Com
 * os objetos de imagem, o da B é o de vime ou o de balanço (L-7, L-8, `tipoDoBerco`).
 */
function berco(q: Quarto, chance: number, comImagem: boolean): void {
  if (q.padrao === 'pobre' || !q.camas.some((c) => c.largura > 1.5) || casasDo(q) < QUARTO_GRANDE || q.s.sorte() * 100 >= chance) return
  encostarEm(q, idDaPeca(q.variante, 'berco'), tipoDoBerco(q, comImagem), { frente: FRENTE_DO_BERCO, guarda: true })
}

const casasDo = (q: Quarto): number => (q.s.u2 - q.s.u1 + 1) * (q.s.v2 - q.s.v1 + 1)

/** A primeira cama de solteiro da lista (a das gêmeas e a segunda do pobre). */
const deSolteiro = (q: Quarto, tipos: readonly TipoMobilia[]): TipoMobilia => tipos.find((t) => medidaNaParede(q, t, 'norte').comprido <= 1.2) ?? 'catre'

/** Monta a arrumação neste fundo; `false` = a cama não cabe aqui. */
function montar(q: Quarto, nomes: NomesDoQuarto, tipos: readonly TipoMobilia[], o: OpcoesDoQuarto, imagem: { readonly com: boolean; readonly quantidade: QuantidadeDoInterior | undefined }): boolean {
  const comImagem = imagem.com
  // L-9, L-10: o penico na quina do pé antes do tapete, que divide a casa com ele (sem passar por baixo).
  const penicos = (): ReadonlySet<Colocada> => new Set(comImagem ? penicosDoQuarto(q, imagem.quantidade) : [])
  const grande = casasDo(q) >= QUARTO_GRANDE
  // D médio de solteiro no quarto grande: as gêmeas (Q20, Q24); senão o grupo da cama, em degraus.
  const gemeasPostas = q.arrumacao === 'casalComCriados' && grande && q.vez === 0 && tipos[0] === deSolteiro(q, tipos) && gemeas(q, nomes, tipos[0])
  const cama: CamaPosta | null = gemeasPostas ? (q.camas[0] ?? null) : porGrupoDaCama(q, nomes, tipos)
  if (cama === null) return false
  // O quarto pobre grande: a segunda cama (Q28, Q29).
  if (q.padrao === 'pobre' && grande && o.duasCamas !== false) segundaCama(q, nomes, deSolteiro(q, tipos))
  const comTapete = q.padrao !== 'pobre' && o.tapete !== false
  const tapete = candidatoDa(q, (p) => p.onde.em === 'sob') ?? { id: 'tapete', tipo: 'tapete' }
  // O B médio de 6x5 para cima (2ª volta): a lareira antes, e o tapete diante dela; sem lugar lá, o do pé da cama.
  if (q.arrumacao === 'dossel' && q.padrao === 'medio' && grande) {
    const fogo = lareiraComAssento(q, comTapete ? tapete.tipo : undefined)
    q.querTapeteNoFogo = comTapete && fogo !== null
    const grupoDoFogo = new Set<Colocada>(q.s.e.colocadas.filter((c) => c === fogo?.col || `${c.peca}|${c.tipo}` === q.assentoDoFogo))
    // O tapete diante do fogo só com o assento de frente: a beira dele fica em cima do tapete (sem ele, o tapete solto).
    const sobre = [...grupoDoFogo].find((c) => c !== fogo?.col)
    const doAssento = sobre === undefined ? undefined : q.pegadas.get(sobre)
    // L-7: o berço de vime antes do tapete (1ª medida, depois dele: 37 de 400 B médios grandes, 6 no 6x5).
    if (comImagem) berco(q, naFaixa(CHANCE_DO_BERCO, o.berco), comImagem)
    const diante = comTapete && fogo !== null && fogo.assentoDeFrente && doAssento !== undefined ? tapeteDiante(q, tapete.id, tapete.tipo, fogo, grupoDoFogo, doAssento) : null
    if (diante !== null) {
      q.tapeteDoFogo = `${diante.peca}|${diante.tipo}`
      penicos()
    } else tapeteDoPe(q, tapete, cama, comTapete, penicos)
    if (!comImagem) berco(q, naFaixa(CHANCE_DO_BERCO, o.berco), comImagem)
    return true
  }
  tapeteDoPe(q, tapete, cama, comTapete, penicos)
  if (q.arrumacao === 'dossel') lareiraComAssento(q)
  berco(q, naFaixa(CHANCE_DO_BERCO, o.berco), comImagem)
  return true
}

/**
 * Q-10: o tapete sob o pé da cama (nunca no pobre), dividindo a casa com o penico da quina (L-9). O tapete vem antes do
 * penico: sem lugar com ele, o penico sai, o tapete tenta sozinho e o penico volta onde couber.
 */
function tapeteDoPe(q: Quarto, tapete: { readonly id: string; readonly tipo: TipoMobilia }, cama: CamaPosta, comTapete: boolean, penicos: () => ReadonlySet<Colocada>): void {
  const emCima = penicos()
  if (!comTapete || emCima.size === 0) {
    if (comTapete) tapeteSobACama(q, tapete.id, tapete.tipo, cama)
    return
  }
  if (tapeteSobACama(q, tapete.id, tapete.tipo, cama, emCima) !== null) return
  tirarPenicos(q, emCima)
  tapeteSobACama(q, tapete.id, tapete.tipo, cama)
  penicos()
}

/** Os extras até o alvo e o apoio até o piso de peças; com os objetos de imagem, os de guardar deles e a mala (L-3). */
function completar(q: Quarto, comImagem: boolean): void {
  const postos = new Set(q.s.e.colocadas.map((c) => c.tipo))
  const extras = OS_EXTRAS[q.arrumacao](q.padrao)
  for (const extra of comImagem ? extrasComImagem(q.arrumacao, q.padrao, extras) : extras) {
    if (!cabeMais(q, q.alvo)) break
    if (postos.has(extra[1])) continue
    const posto = porExtra(q, extra)
    if (posto === null) continue
    postos.add(extra[1])
    if (comImagem && extra[1] === 'comodaComEspelho' && cabeMais(q, q.alvo)) malaAoLado(q, posto)
  }
  const apoio = APOIO[q.epoca]
  for (let k = 0; k < VOLTAS_DO_APOIO * apoio.length && pecasPostas(q) < Math.min(q.teto, q.apoioAte ?? q.piso + FOLGA_DO_PISO) && cabeMais(q, q.teto); k += 1) porExtra(q, apoio[k % apoio.length])
}

const naFaixa = (f: FaixaDoQuarto, v: number | undefined): number => Math.min(f.max, Math.max(f.min, v ?? f.padrao))

export interface OpcoesDaArrumacaoDoQuarto {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): o quarto nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly quarto?: OpcoesDoQuarto
}

/**
 * O quarto na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDoQuarto`). `null` = não vale aqui (desligada, a zona da Casa inteira, o quarto
 * pequeno, grande ou em L, nenhum fundo serve): o `arranjar` faz como sempre.
 */
export function arrumarQuarto(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDoQuarto, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const arrumacao = arrumacaoDoQuartoDaCena(o.epoca, o.padrao)
  const op = o.quarto ?? {}
  if (op.ligado === false || !(variante.arrumacaoDoQuarto ?? []).includes(arrumacao) || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  // A cabeceira nunca na parede da porta principal (Q-8, Q24); a oposta a ela primeiro, na maioria das vezes.
  const fundos = LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + sorte() }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
  const d = DENSIDADE_DO_QUARTO[o.padrao]
  const alvoPedido = op.alvo === undefined || op.alvo <= 0 ? d.alvo : naFaixa(ALVO_DO_QUARTO, op.alvo)
  const casas = t.largura * t.altura
  // O teto escolhido pelo mestre manda sobre a régua (o piso desce junto, se preciso).
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, Math.min(teto, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100))), teto }, o.quantidade)
  const comImagem = op.objetosDeImagem !== false
  const base: BaseDoQuarto = {
    grade, variante, arrumacao, reservada, sorte, epoca: o.epoca, padrao: o.padrao, alvo, piso, teto, op,
    apoioAte: apoioDaQuantidade(piso + FOLGA_DO_PISO, alvo, o.quantidade),
    nomes: nomesDoQuarto(variante, arrumacao, o.epoca, o.padrao, comImagem),
    comImagem,
    quantidade: o.quantidade,
  }
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  // A rodada seguinte só quando nenhum fundo serviu na de antes (o quarto pequeno de 2 portas): a cama no lugar livre
  // da parede, depois a frente da porta só com o arco (LIMITE CONHECIDO do 4x4 de 2 portas em paredes diferentes: a
  // frente de 2 casas de cada uma cobre toda a faixa onde a cama de 2 casas caberia).
  // Nessas, só as casas da frente das portas ficam reservadas (o caminho entre elas cortava toda parede); a chegada a pé
  // de porta a porta continua conferida no mundo (`chegaNoMundo`).
  const soAsPortas = new Uint8Array(reservada.length)
  for (const p of grade.portas) for (const i of p.frente[0] ?? [p.ancora]) soAsPortas[i] = 1
  // Basta o primeiro fundo com o grupo, o piso e, se a variante a tem, a lareira de pé.
  const bom = NOTA_DO_GRUPO + 2 + (arrumacao === 'dossel' && variante.pecas.some((p) => p.papel === 'fogo') ? NOTA_DO_FOGO : 0)
  // L-17, L-18 (polimento B): os estrados entram depois da nota, no arranjo escolhido.
  const pronto = (a: Arranjo): Arranjo => (comImagem ? { ...a, pecas: comEstrados(grade, a.pecas, arrumacao, o.padrao) } : a)
  for (const { deslizar, alem } of RODADAS) {
    if (melhor !== null) break
    const b = alem === 0 ? { ...base, reservada: soAsPortas } : base
    for (const fundo of fundos)
      for (let vez = 0; vez < (deslizar ? 1 : VEZES_DO_GRUPO); vez += 1) {
        const feito = noFundo(b, fundo, vez, deslizar, alem)
        if (feito === null) continue
        if (feito.nota >= bom) return pronto(feito.arranjo)
        if (melhor === null || feito.nota > melhor.nota) melhor = feito
      }
  }
  return melhor === null ? null : pronto(melhor.arranjo)
}

/** O que não muda entre um fundo e outro. */
interface BaseDoQuarto {
  readonly grade: GradeDaSala
  readonly variante: VarianteDoInterior
  readonly arrumacao: ArrumacaoDoQuarto
  readonly reservada: Uint8Array
  readonly sorte: () => number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  /** Até onde vai o apoio (`apoioDaQuantidade`). */
  readonly apoioAte: number
  readonly op: OpcoesDoQuarto
  readonly nomes: NomesDoQuarto
  /** Os objetos de imagem (3ª volta, `lote2DoQuarto.ts`); `false` = o quarto de antes. */
  readonly comImagem: boolean
  readonly quantidade: QuantidadeDoInterior | undefined
}

/** Quantos lugares da lareira um fundo tenta quando ela não chega no mundo (2ª volta). */
const VOLTAS_DO_FOGO = 3

/**
 * O quarto com a cabeceira na parede `fundo`, a nota (o grupo de cada cama, a lareira, depois o piso da §6) e o
 * arranjo. A lareira que tapa a passagem no mundo (só tirá-la devolve a chegada) troca de lugar, até `VOLTAS_DO_FOGO`.
 */
function noFundo(b: BaseDoQuarto, fundo: Lado, vez: number, deslizar: boolean, alem: number): { nota: number; arranjo: Arranjo } | null {
  const fora = new Set<string>()
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  for (let k = 0; k < VOLTAS_DO_FOGO; k += 1) {
    const feito = tentarNoFundo(b, fundo, vez, deslizar, alem, fora)
    if (feito === null) break
    if (melhor === null || feito.nota > melhor.nota) melhor = feito
    if (feito.fogoFalhou === null) break
    fora.add(feito.fogoFalhou)
  }
  return melhor
}

function tentarNoFundo(b: BaseDoQuarto, fundo: Lado, vez: number, deslizar: boolean, alem: number, fogoFora: ReadonlySet<string>): { nota: number; arranjo: Arranjo; fogoFalhou: string | null } | null {
  const s = salaoDoFundo(b.grade, fundo, b.reservada, b.sorte)
  const q: Quarto = {
    s,
    epoca: b.epoca,
    padrao: b.padrao,
    // Os nomes da sala de estar não valem aqui (o quarto não tem foco nem grupo de assentos).
    nomes: { foco: 'lareira', assento: 'assento', poltrona: () => 'poltronas', tapete: null },
    limite: { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face },
    livres: [],
    pegadas: new Map(),
    grupo: new Set(),
    firmes: new Set(),
    foco: null,
    passagem: 0,
    meio: 0,
    alvo: b.alvo,
    piso: b.piso,
    teto: b.teto,
    apoioAte: b.apoioAte,
    lugares: [0, Number.MAX_SAFE_INTEGER],
    vez,
    toca: TOCA_DO_QUARTO,
    arrumacao: b.arrumacao,
    variante: b.variante,
    portas: portasDoQuarto(s, alem),
    ladoLivre: naFaixa(LADO_LIVRE, b.op.ladoLivre),
    peLivre: naFaixa(PE_LIVRE, b.op.peLivre),
    cabeceiras: new Set(),
    camas: [],
    deslizar,
    assentoDoFogo: null,
    fogo: null,
    fogoEm: null,
    fogoFora,
    tapeteDoFogo: null,
    querTapeteNoFogo: false,
  }
  if (!montar(q, b.nomes, tiposDaCama(b.variante, b.arrumacao, b.epoca, b.padrao, b.sorte), b.op, { com: b.comImagem, quantidade: b.quantidade })) return null
  // L-9 a L-12: o penico (posto no `montar`), o esquentador (antes do completar) e o cabide (depois); no mundo, fora da
  // conta da passagem e da nota.
  const esquentadores = b.comImagem ? esquentadoresDoQuarto(q, b.quantidade) : []
  completar(q, b.comImagem)
  const penicos = q.s.e.colocadas.filter((c) => PENICOS.has(c.tipo))
  const miudos = new Set((b.comImagem ? [...penicos, ...esquentadores, ...cabidesDoQuarto(q, b.quantidade)] : []).map(chaveDaPeca))
  const ehMiudo = (p: PecaPosta): boolean => miudos.has(chaveDaPeca(p))
  const noFim = noMundo(s)
  const final = { ...noFim, pecas: noFim.pecas.filter((p) => !ehMiudo(p)) }
  // A cama e o grupo dela não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, o próximo.
  const chaves = new Set([...q.firmes].map((c) => `${c.peca}|${c.tipo}`))
  const firme = (p: PecaPosta): boolean => chaves.has(`${p.peca}|${p.tipo}`)
  if (final.recusadas.some(firme)) return null
  // A lareira fica (2ª volta): firme na conferência a pé, e só sai quando nenhum outro jeito devolve a passagem.
  const doFogo = q.fogo === null ? null : `${q.fogo.peca}|${q.fogo.tipo}`
  const ehFogo = (p: PecaPosta): boolean => `${p.peca}|${p.tipo}` === doFogo
  // O assento do fogo também, antes (ele saía por empate, por vir cedo na lista, e levava o tapete diante do fogo).
  const ehAssentoDoFogo = (p: PecaPosta): boolean => `${p.peca}|${p.tipo}` === q.assentoDoFogo
  const comFogo = doFogo === null ? null : (chegaNoMundo(b.grade, final.pecas, (p) => firme(p) || ehFogo(p) || ehAssentoDoFogo(p)) ?? chegaNoMundo(b.grade, final.pecas, (p) => firme(p) || ehFogo(p)))
  const chegou = comFogo ?? chegaNoMundo(b.grade, final.pecas, firme)
  if (chegou === null) return null
  const pecas = semMalaSolta(semAssentoSemFogo(q, chegou))
  const comGrupo = q.grupo.size - q.camas.length >= q.camas.length
  // Sem o tapete diante do fogo (não coube, ou saiu com o assento): vale menos e a lareira troca de lugar.
  const semTapete = q.querTapeteNoFogo && (q.tapeteDoFogo === null || !pecas.some((p) => `${p.peca}|${p.tipo}` === q.tapeteDoFogo))
  const nota = (comGrupo ? NOTA_DO_GRUPO : 0) + (pecas.some(ehFogo) ? NOTA_DO_FOGO : 0) - (semTapete ? 1 : 0) + (pecas.length >= b.piso ? 2 : 0) + pecas.length / 100
  const fogoFalhou = doFogo !== null && (!pecas.some(ehFogo) || semTapete) ? q.fogoEm : null
  const comMiudos = miudos.size === 0 ? pecas : comMiudosQueChegam(b.grade, pecas, noFim.pecas.filter(ehMiudo))
  return { nota, arranjo: { pecas: comMiudos, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao }, fogoFalhou }
}
