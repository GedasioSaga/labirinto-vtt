import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo } from './arranjo'
import { noMundo, salaoDoFundo } from './arrumacaoSala'
import type { Colocada, PecaPosta } from './colocacao'
import { ALVO_DO_QUARTO, CHANCE_DO_BERCO, DENSIDADE_DO_QUARTO, type FaixaDoQuarto, LADO_LIVRE, type OpcoesDoQuarto, PE_LIVRE, QUARTO_GRANDE } from './ganchosDoQuarto'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { ArrumacaoDoQuarto, VarianteDoInterior } from './modelos'
import { chegaNoMundo } from './salaNoMundo'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'
import { AREA_PEQUENA, cabeMais, lugaresNaParede, medidaNaParede, naFaceDa, type NaParede, pecasPostas, porExato } from './baseDaSala'
import {
  type CamaPosta, foraDasPortas, gemeas, idDaPeca, naFaixaDa, nomesDoQuarto, type NomesDoQuarto, passagemLivre, porGrupoDaCama, portasDoQuarto, type Quarto,
  segundaCama, tapeteSobACama, tiposDaCama,
} from './grupoDoQuarto'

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
}

/** O móvel de costas numa parede; o de guardar com a frente livre. Devolve a peça e a parede. */
function encostarEm(q: Quarto, peca: string, tipo: TipoMobilia, e: Encosto, o: NaParede = {}): { col: Colocada; lado: Lado; ao: number } | null {
  for (const { lado, ao } of lugaresNaParede(q, tipo, o)) {
    if (e.guarda && q.cabeceiras.has(lado)) continue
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

/** Um enfeite ou apoio da lista, até o alvo: de guardar, de parede, de canto ou assento encostado (Q-13). */
type Extra = readonly [peca: string, tipo: TipoMobilia, onde: 'guarda' | 'parede' | 'canto' | 'assento']

function porExtra(q: Quarto, [peca, tipo, onde]: Extra): Colocada | null {
  const id = idDaPeca(q.variante, tipo, peca)
  if (onde === 'guarda') return encostarEm(q, id, tipo, { frente: FRENTE_DO_MOVEL, guarda: true })?.col ?? null
  if (onde === 'canto') return encostarEm(q, id, tipo, { frente: 0, guarda: false }, { canto: true })?.col ?? null
  return encostarEm(q, id, tipo, { frente: 0, guarda: false })?.col ?? null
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

/**
 * A lareira da variante (Q1, Q4) numa parede sem cabeceira, com a boca livre, e o assento de frente para ela (Q1, Q9:
 * o banco ou as cadeiras na frente do fogo). Sem lugar para o assento, ele vai encostado.
 */
function lareiraComAssento(q: Quarto): void {
  const fogo = q.variante.pecas.find((p) => p.papel === 'fogo')
  if (fogo === undefined) return
  const posta = encostarEm(q, fogo.id, 'lareira', { frente: BOCA, guarda: true })
  if (posta === null) return
  const assento = candidatoDa(q, (p) => p.onde.em === 'defronte' && p.onde.de === fogo.id)
  if (assento === null) return
  const { comprido: ca, fundo: fa } = medidaNaParede(q, assento.tipo, OPOSTO[posta.lado])
  // A cadeira pequena não fica solta no meio (regra 12): vai encostada, perto da lareira.
  if (ca * fa <= AREA_PEQUENA) {
    encostarEm(q, assento.id, assento.tipo, { frente: 0, guarda: false }, { nota: (l, ao) => (l === posta.lado ? 4 - Math.abs(ao - posta.ao) : 0) })
    return
  }
  const { fundo } = medidaNaParede(q, 'lareira', posta.lado)
  for (const dx of [0, -0.75, 0.75]) {
    const centro = naFaceDa(q, posta.lado, posta.ao + dx, fundo + BOCA + ASSENTO_DO_FOGO + fa / 2)
    if (porExato(q, assento.id, assento.tipo, centro, OPOSTO[posta.lado], { chegada: LADOS.filter((l) => l !== posta.lado) }) !== null) {
      q.assentoDoFogo = `${assento.id}|${assento.tipo}`
      return
    }
  }
  encostarEm(q, assento.id, assento.tipo, { frente: 0, guarda: false })
}

/** A lareira que saiu no mundo leva o assento de frente para ela (senão ele fica solto no meio do quarto). */
function semAssentoSemFogo(q: Quarto, pecas: readonly PecaPosta[]): PecaPosta[] {
  const assento = q.assentoDoFogo
  if (assento === null || pecas.some((p) => p.tipo === 'lareira')) return [...pecas]
  return pecas.filter((p) => `${p.peca}|${p.tipo}` !== assento)
}

/** O berço (Q19, Q5): no quarto de casal médio ou rico grande, de lado na parede, com a frente livre; pela chance. */
function berco(q: Quarto, chance: number): void {
  if (q.padrao === 'pobre' || !q.camas.some((c) => c.largura > 1.5) || casasDo(q) < QUARTO_GRANDE || q.s.sorte() * 100 >= chance) return
  encostarEm(q, idDaPeca(q.variante, 'berco'), 'berco', { frente: FRENTE_DO_BERCO, guarda: true })
}

const casasDo = (q: Quarto): number => (q.s.u2 - q.s.u1 + 1) * (q.s.v2 - q.s.v1 + 1)

/** A primeira cama de solteiro da lista (a das gêmeas e a segunda do pobre). */
const deSolteiro = (q: Quarto, tipos: readonly TipoMobilia[]): TipoMobilia => tipos.find((t) => medidaNaParede(q, t, 'norte').comprido <= 1.2) ?? 'catre'

/** Monta a arrumação neste fundo; `false` = a cama não cabe aqui. */
function montar(q: Quarto, nomes: NomesDoQuarto, tipos: readonly TipoMobilia[], o: OpcoesDoQuarto): boolean {
  const grande = casasDo(q) >= QUARTO_GRANDE
  // D médio de solteiro no quarto grande: as gêmeas (Q20, Q24); senão o grupo da cama, em degraus.
  const gemeasPostas = q.arrumacao === 'casalComCriados' && grande && q.vez === 0 && tipos[0] === deSolteiro(q, tipos) && gemeas(q, nomes, tipos[0])
  const cama: CamaPosta | null = gemeasPostas ? (q.camas[0] ?? null) : porGrupoDaCama(q, nomes, tipos)
  if (cama === null) return false
  // O quarto pobre grande: a segunda cama (Q28, Q29).
  if (q.padrao === 'pobre' && grande && o.duasCamas !== false) segundaCama(q, nomes, deSolteiro(q, tipos))
  // Q-10: o tapete sob o pé da cama (nunca no pobre).
  if (q.padrao !== 'pobre' && o.tapete !== false) {
    const tapete = candidatoDa(q, (p) => p.onde.em === 'sob') ?? { id: 'tapete', tipo: 'tapete' }
    tapeteSobACama(q, tapete.id, tapete.tipo, cama)
  }
  if (q.arrumacao === 'dossel') lareiraComAssento(q)
  berco(q, naFaixa(CHANCE_DO_BERCO, o.berco))
  return true
}

/** Os extras até o alvo e o apoio até o piso de peças. */
function completar(q: Quarto): void {
  const postos = new Set(q.s.e.colocadas.map((c) => c.tipo))
  for (const extra of OS_EXTRAS[q.arrumacao](q.padrao)) {
    if (!cabeMais(q, q.alvo)) break
    if (postos.has(extra[1])) continue
    if (porExtra(q, extra) !== null) postos.add(extra[1])
  }
  const apoio = APOIO[q.epoca]
  for (let k = 0; k < VOLTAS_DO_APOIO * apoio.length && pecasPostas(q) < Math.min(q.teto, q.piso + FOLGA_DO_PISO) && cabeMais(q, q.teto); k += 1) porExtra(q, apoio[k % apoio.length])
}

const naFaixa = (f: FaixaDoQuarto, v: number | undefined): number => Math.min(f.max, Math.max(f.min, v ?? f.padrao))

export interface OpcoesDaArrumacaoDoQuarto {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): o quarto nunca passa dele. */
  readonly teto: number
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
  const alvo = Math.max(piso, Math.min(teto, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100)))
  const base: BaseDoQuarto = {
    grade, variante, arrumacao, reservada, sorte, epoca: o.epoca, padrao: o.padrao, alvo, piso, teto, op,
    nomes: nomesDoQuarto(variante, arrumacao, o.epoca, o.padrao),
  }
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  // A rodada seguinte só quando nenhum fundo serviu na de antes (o quarto pequeno de 2 portas): a cama no lugar livre
  // da parede, depois a frente da porta só com o arco (LIMITE CONHECIDO do 4x4 de 2 portas em paredes diferentes: a
  // frente de 2 casas de cada uma cobre toda a faixa onde a cama de 2 casas caberia).
  // Nessas, só as casas da frente das portas ficam reservadas (o caminho entre elas cortava toda parede); a chegada a pé
  // de porta a porta continua conferida no mundo (`chegaNoMundo`).
  const soAsPortas = new Uint8Array(reservada.length)
  for (const p of grade.portas) for (const i of p.frente[0] ?? [p.ancora]) soAsPortas[i] = 1
  for (const { deslizar, alem } of RODADAS) {
    if (melhor !== null) break
    const b = alem === 0 ? { ...base, reservada: soAsPortas } : base
    for (const fundo of fundos)
      for (let vez = 0; vez < (deslizar ? 1 : VEZES_DO_GRUPO); vez += 1) {
        const feito = noFundo(b, fundo, vez, deslizar, alem)
        if (feito === null) continue
        if (feito.nota >= NOTA_DO_GRUPO + 2) return feito.arranjo
        if (melhor === null || feito.nota > melhor.nota) melhor = feito
      }
  }
  return melhor?.arranjo ?? null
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
  readonly op: OpcoesDoQuarto
  readonly nomes: NomesDoQuarto
}

/** O quarto com a cabeceira na parede `fundo`, a nota (o grupo de cada cama, depois o piso da §6) e o arranjo. */
function noFundo(b: BaseDoQuarto, fundo: Lado, vez: number, deslizar: boolean, alem: number): { nota: number; arranjo: Arranjo } | null {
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
  }
  if (!montar(q, b.nomes, tiposDaCama(b.variante, b.arrumacao, b.epoca, b.padrao, b.sorte), b.op)) return null
  completar(q)
  const final = noMundo(s)
  // A cama e o grupo dela não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, o próximo.
  const chaves = new Set([...q.firmes].map((c) => `${c.peca}|${c.tipo}`))
  const firme = (p: PecaPosta): boolean => chaves.has(`${p.peca}|${p.tipo}`)
  if (final.recusadas.some(firme)) return null
  const chegou = chegaNoMundo(b.grade, final.pecas, firme)
  if (chegou === null) return null
  const pecas = semAssentoSemFogo(q, chegou)
  const comGrupo = q.grupo.size - q.camas.length >= q.camas.length
  const nota = (comGrupo ? NOTA_DO_GRUPO : 0) + (pecas.length >= b.piso ? 2 : 0) + pecas.length / 100
  return { nota, arranjo: { pecas, faltou: [], variante: b.variante.id, arrumacao: b.arrumacao } }
}
