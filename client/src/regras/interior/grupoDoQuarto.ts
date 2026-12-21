import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { pegadaGirada, type Colocada } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { ArrumacaoDoQuarto, VarianteDoInterior } from './modelos'
import { casaLocal, emGrupo, pegadaLocal, type PontoLocal, type Salao } from './salao'
import { aoLongoNorteSul, FOLGA_DO_CANTO, ladoDoMenos, medidaNaParede, naFaceDa, ocupado, porExato, type Ret, type Sala, sobrepoe, temParede } from './baseDaSala'
import { ladoDaPorta } from './zonas'

/*
 * O GRUPO DO QUARTO (20/12/2026, a arrumação do quarto; `docs/design/referencias-casas/quarto.md` §4): a cama com a
 * cabeceira na parede (Q-1), centrada (Q-11) ou no canto (Q-3), os criados-mudos colados na cabeceira (Q-5), o baú no
 * pé (Q-6), a passagem de um lado comprido (Q-2) e a do pé (Q-4), longe da porta (Q-8); a segunda cama do quarto pobre
 * grande, as gêmeas do médio e o tapete sob o pé da cama (Q-10). O grupo é tudo ou nada (`emGrupo`), em DEGRAUS: com os
 * criados e o baú, depois sem um deles, por fim a cama só. Tudo no quadro local de `salao.ts` (o norte é a parede da
 * cabeceira da primeira cama). Quem chama: `arrumacaoQuarto.ts`.
 */

/** Q-5: o criado-mudo e o baú do pé colados a esta folga da cama. */
const COLA = 0.02
/** Q-2: a faixa do criado-mudo na cabeceira fica fora da passagem do lado (o fundo do `criadoMudo`). */
export const FAIXA_DO_CRIADO = 0.6
/** Q-8: o meio do pé da cama a pelo menos isto da linha da porta (a regra diz 1; a margem é do arredondamento). */
const PE_DA_PORTA = 1.05
/** Q-10: o tapete a esta distância das paredes; o quanto dele fica debaixo da cama, do pé para a cabeceira. */
const TAPETE_DA_PAREDE = 0.55
const TAPETE_COBRE: readonly number[] = [1, 0.75, 1.25, 0.5]
/** A cama de largura acima disto é de casal (vai centrada antes do canto). */
const LARGURA_DE_CASAL = 1.5

/** A porta no quadro local: o arco e a casa depois dele (Q-8), e a linha dela. */
export interface PortaDoQuarto {
  readonly frente: Ret
  readonly de: PontoLocal
  readonly ate: PontoLocal
}

/** Uma cama posta: a peça, a parede da cabeceira, o meio dela ao longo da parede, a largura e o comprimento. */
export interface CamaPosta {
  readonly col: Colocada
  readonly lado: Lado
  readonly ao: number
  readonly largura: number
  readonly comprido: number
  /** Os lados (-1 = o do `ladoDoMenos`, 1 = o outro) com a passagem livre. */
  readonly livres: readonly (-1 | 1)[]
}

/** O estado de uma tentativa no quarto: o da sala de estar (`Sala`), mais o que é só do quarto. */
export interface Quarto extends Sala {
  readonly arrumacao: ArrumacaoDoQuarto
  readonly variante: VarianteDoInterior
  readonly portas: readonly PortaDoQuarto[]
  readonly ladoLivre: number
  readonly peLivre: number
  /** As paredes com a cabeceira de uma cama: o móvel de guardar não encosta nelas (Q-7). */
  readonly cabeceiras: Set<Lado>
  readonly camas: CamaPosta[]
  /** A 2ª rodada (nenhum fundo serviu): a cama vai ao lugar livre da parede (`NA_PAREDE_LIVRE`). */
  readonly deslizar: boolean
  /** O assento de frente para a lareira ou ao lado dela (`peca|tipo`): sai junto se a lareira sair no mundo. */
  assentoDoFogo: string | null
  /** A lareira posta (a 2ª volta: firme na conferência a pé, enquanto houver um jeito de ela ficar). */
  fogo: Colocada | null
  /** Onde a lareira foi posta (`lado@ao`) e os lugares que já falharam no mundo nesta tentativa do fundo. */
  fogoEm: string | null
  readonly fogoFora: ReadonlySet<string>
  /** O tapete diante da lareira (`peca|tipo`): sai junto se o assento de frente sair (sem ele, fica solto). */
  tapeteDoFogo: string | null
  /** O B médio grande quer o tapete diante da lareira: sem ele, o arranjo vale menos e a lareira troca de lugar. */
  querTapeteNoFogo: boolean
}

/** O retângulo na parede `lado`: de `de` a `ate` ao longo dela, e de `f1` a `f2` da face para dentro. */
export function naFaixaDa(a: Sala, lado: Lado, de: number, ate: number, f1: number, f2: number): Ret {
  const L = a.limite
  if (lado === 'norte') return { x1: de, y1: L.y1 + f1, x2: ate, y2: L.y1 + f2 }
  if (lado === 'sul') return { x1: de, y1: L.y2 - f2, x2: ate, y2: L.y2 - f1 }
  if (lado === 'oeste') return { x1: L.x1 + f1, y1: de, x2: L.x1 + f2, y2: ate }
  return { x1: L.x2 - f2, y1: de, x2: L.x2 - f1, y2: ate }
}

const dentroDoLimite = (a: Sala, r: Ret, folga = 0): boolean =>
  r.x1 >= a.limite.x1 + folga - 1e-6 && r.y1 >= a.limite.y1 + folga - 1e-6 && r.x2 <= a.limite.x2 - folga + 1e-6 && r.y2 <= a.limite.y2 - folga + 1e-6

/** A passagem está dentro das faces das paredes e nenhum móvel a pisa. */
export const passagemLivre = (a: Sala, r: Ret): boolean => dentroDoLimite(a, r) && !ocupado(a, r)

/** O retângulo fica fora do arco de toda porta e da casa depois dele (Q-8). */
export const foraDasPortas = (q: Quarto, r: Ret): boolean => !q.portas.some((p) => sobrepoe(r, p.frente))

function aoSegmento(p: PontoLocal, a: PontoLocal, b: PontoLocal): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/**
 * As portas do quarto no quadro local: as casas coladas a ela e mais `alem` para dentro (Q-8: o arco e a casa depois
 * dele, `alem` = 1; no quarto pequeno de 2 portas em que nada cabe assim, só o arco, `alem` = 0), e a linha dela.
 */
export function portasDoQuarto(s: Salao, alem = 1): PortaDoQuarto[] {
  return s.g.portas.map((p) => {
    const casas = (p.frente[0] ?? [p.ancora]).map((i) => casaLocal(s, i))
    const b = { x1: Math.min(...casas.map((c) => c.u)), y1: Math.min(...casas.map((c) => c.v)), x2: Math.max(...casas.map((c) => c.u)) + 1, y2: Math.max(...casas.map((c) => c.v)) + 1 }
    const naGrade = ladoDaPorta(s.g, p.ancora)
    // Sem o lado (a porta no canto), a caixa cresce para todo lado.
    if (naGrade === undefined) return { frente: { x1: b.x1 - alem, y1: b.y1 - alem, x2: b.x2 + alem, y2: b.y2 + alem }, de: { x: b.x1, y: b.y1 }, ate: { x: b.x2, y: b.y2 } }
    const lado = LADOS[(LADOS.indexOf(naGrade) - s.k + 4) % 4]
    if (lado === 'norte') return { frente: { ...b, y2: b.y2 + alem }, de: { x: b.x1, y: b.y1 }, ate: { x: b.x2, y: b.y1 } }
    if (lado === 'sul') return { frente: { ...b, y1: b.y1 - alem }, de: { x: b.x1, y: b.y2 }, ate: { x: b.x2, y: b.y2 } }
    if (lado === 'oeste') return { frente: { ...b, x2: b.x2 + alem }, de: { x: b.x1, y: b.y1 }, ate: { x: b.x1, y: b.y2 } }
    return { frente: { ...b, x1: b.x1 - alem }, de: { x: b.x2, y: b.y1 }, ate: { x: b.x2, y: b.y2 } }
  })
}

/** O `id` da peça da variante que tem o tipo entre os candidatos (os testes e o "faltou" leem por ele); senão, o tipo. */
export function idDaPeca(v: VarianteDoInterior, tipo: TipoMobilia, senao: string = tipo): string {
  return v.pecas.find((p) => p.candidatos.some((c) => c.tipo === tipo))?.id ?? senao
}

/** As camas que a arrumação tenta, a maior primeiro: as da principal da variante na época e na riqueza, e a reserva. */
export function tiposDaCama(v: VarianteDoInterior, arrumacao: ArrumacaoDoQuarto, epoca: Epoca, padrao: PadraoDaZona, sorte: () => number): TipoMobilia[] {
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca) && (c.padroes === undefined || c.padroes.includes(padrao))
  const principal = v.pecas.find((p) => p.id === v.principal)
  const daVariante = (principal?.candidatos ?? []).filter(serve).map((c) => ({ tipo: c.tipo, nota: area(c.tipo) + sorte() }))
  const reserva: Readonly<Record<ArrumacaoDoQuarto, readonly TipoMobilia[]>> = {
    catreNoCanto: ['camaDeTrapos', 'catre'],
    dossel: ['camaDeCasal', 'catre'],
    ferroPobre: ['camaDeCaixotes', 'catre'],
    casalComCriados: ['camaDeCasal', 'catre'],
  }
  const tipos = daVariante.sort((p, q) => q.nota - p.nota).map((x) => x.tipo)
  for (const t of reserva[arrumacao]) if (!tipos.includes(t)) tipos.push(t)
  // A 2ª volta (20/12/2026): no B rico medieval a cama de dossel vem primeiro (quarto.md §2 B), também na variante que
  // só pede a de casal (Q1); a da variante fica logo atrás. Só o catálogo de hoje (o estrado do estúdio é gancho).
  if (arrumacao === 'dossel' && epoca === 'medieval' && padrao === 'rico') return [DOSSEL, ...tipos.filter((t) => t !== DOSSEL)]
  return tipos
}

const DOSSEL: TipoMobilia = 'camaDeDossel'

const area = (tipo: TipoMobilia): number => {
  const p = pegadaGirada(tipo, 0)
  return p.largura * p.altura
}

/** A cama com a cabeceira na parede `lado`, o meio em `ao`; as passagens dos lados (pelo menos uma) já reservadas. */
function porCama(q: Quarto, peca: string, tipo: TipoMobilia, lado: Lado, ao: number): CamaPosta | null {
  const { comprido: largura, fundo: comprido } = medidaNaParede(q, tipo, lado)
  if (!temParede(q, lado, ao - largura / 2, ao + largura / 2)) return null
  if (!foraDasPortas(q, naFaixaDa(q, lado, ao - largura / 2, ao + largura / 2, 0, comprido))) return null
  const pe = naFaceDa(q, lado, ao, comprido)
  if (q.portas.some((p) => aoSegmento(pe, p.de, p.ate) < PE_DA_PORTA)) return null
  const faixas = ([-1, 1] as const).map((s) => ({
    s,
    r: s < 0 ? naFaixaDa(q, lado, ao - largura / 2 - q.ladoLivre, ao - largura / 2, FAIXA_DO_CRIADO, comprido) : naFaixaDa(q, lado, ao + largura / 2, ao + largura / 2 + q.ladoLivre, FAIXA_DO_CRIADO, comprido),
  }))
  const livres = faixas.filter((f) => passagemLivre(q, f.r))
  if (livres.length === 0) return null
  const menos = ladoDoMenos(lado)
  const chegada: Lado[] = [OPOSTO[lado], ...livres.map((f) => (f.s < 0 ? menos : OPOSTO[menos]))]
  const col = porExato(q, peca, tipo, naFaceDa(q, lado, ao, comprido / 2), lado, { encosta: true, chegada })
  if (col === null) return null
  for (const f of livres) q.livres.push(f.r)
  return { col, lado, ao, largura, comprido, livres: livres.map((f) => f.s) }
}

/** Q-5: o criado-mudo colado na cabeceira, do lado `s`, de costas na mesma parede. */
function porCriado(q: Quarto, peca: string, tipo: TipoMobilia, cama: CamaPosta, s: -1 | 1): Colocada | null {
  const { comprido, fundo } = medidaNaParede(q, tipo, cama.lado)
  const ao = cama.ao + s * (cama.largura / 2 + COLA + comprido / 2)
  if (!temParede(q, cama.lado, ao - comprido / 2, ao + comprido / 2)) return null
  const menos = ladoDoMenos(cama.lado)
  return porExato(q, peca, tipo, naFaceDa(q, cama.lado, ao, fundo / 2), cama.lado, { encosta: true, chegada: [OPOSTO[cama.lado], s < 0 ? menos : OPOSTO[menos]] })
}

/** Q-6: o baú no pé, centrado e colado na peseira, sem passar da largura da cama. */
function porBauNoPe(q: Quarto, peca: string, tipo: TipoMobilia, cama: CamaPosta): Colocada | null {
  const { comprido, fundo } = medidaNaParede(q, tipo, cama.lado)
  if (comprido > cama.largura + 1e-6) return null
  const menos = ladoDoMenos(cama.lado)
  return porExato(q, peca, tipo, naFaceDa(q, cama.lado, cama.ao, cama.comprido + COLA + fundo / 2), cama.lado, { chegada: [OPOSTO[cama.lado], menos, OPOSTO[menos]] })
}

/** Q-4: a passagem do pé (depois do baú), reservada; `false` = não há. */
function peLivre(q: Quarto, cama: CamaPosta, alem: number): boolean {
  const r = naFaixaDa(q, cama.lado, cama.ao - cama.largura / 2, cama.ao + cama.largura / 2, cama.comprido + alem, cama.comprido + alem + q.peLivre)
  if (!passagemLivre(q, r)) return false
  q.livres.push(r)
  return true
}

/** Um jeito do grupo da cama: no meio da parede ou no canto, quantos criados-mudos e se tem o baú no pé. */
export interface JeitoDaCama {
  /** `livre`: o último recurso, o lugar mais perto do meio da parede que deixa as portas livres (Q-8 vence Q-11). */
  readonly onde: OndeDaCama
  readonly criados: 0 | 1 | 2
  readonly bau: boolean
}

type OndeDaCama = 'centro' | 'canto' | 'livre'

const j = (onde: OndeDaCama, criados: 0 | 1 | 2, bau: boolean): JeitoDaCama => ({ onde, criados, bau })
/** O último recurso (o quarto pequeno de 2 portas): a cama fora do meio e do canto, com o grupo que couber. */
const NA_PAREDE_LIVRE: readonly JeitoDaCama[] = [j('livre', 1, true), j('livre', 0, true), j('livre', 1, false), j('livre', 0, false)]
/** O passo do lugar livre ao longo da parede (casas). */
const PASSO_DO_LIVRE = 0.25
/** Os degraus da cama de casal: centrada com os 2 criados (Q-11), depois no canto, depois com menos peças. */
const DE_CASAL: readonly JeitoDaCama[] = [j('centro', 2, true), j('centro', 2, false), j('canto', 1, true), j('centro', 1, true), j('canto', 1, false), j('centro', 1, false), j('centro', 0, true), j('canto', 0, true), j('centro', 0, false), j('canto', 0, false)]
/** Os da cama de solteiro: no canto com o criado no lado livre (Q-3), depois centrada. */
const DE_SOLTEIRO: readonly JeitoDaCama[] = [j('canto', 1, true), j('canto', 1, false), j('canto', 0, true), j('centro', 2, true), j('centro', 2, false), j('centro', 1, false), j('centro', 0, true), j('canto', 0, false), j('centro', 0, false)]
/** Quantos criados-mudos cada arrumação usa (A não tem; C, no máximo 1, o caixote de Q21). */
const CRIADOS_ATE: Readonly<Record<ArrumacaoDoQuarto, number>> = { catreNoCanto: 0, dossel: 2, ferroPobre: 1, casalComCriados: 2 }

/**
 * O baú no pé vale na arrumação? Na D (moderna), só no rico e só se a variante tem um baú: o que a variante não tem não
 * é do jogo da cama, e o tapete `sob` a cama não fica debaixo dele (o casal moderno Q6 não tem baú).
 */
function bauNoPe(q: Quarto): boolean {
  if (q.arrumacao !== 'casalComCriados') return true
  return q.padrao === 'rico' && q.variante.pecas.some((p) => p.papel === 'guarda' && p.candidatos.some((c) => BAUS.has(c.tipo)))
}

/** Os degraus do grupo, na ordem: o casal centrado e o solteiro no canto; o médio medieval prefere o canto (Q1, Q2). */
export function jeitosDaCama(q: Quarto, tipo: TipoMobilia): readonly JeitoDaCama[] {
  const casal = medidaNaParede(q, tipo, 'norte').comprido > LARGURA_DE_CASAL
  const lista = (casal ? DE_CASAL : DE_SOLTEIRO).filter((x) => x.criados <= CRIADOS_ATE[q.arrumacao] && (bauNoPe(q) || !x.bau))
  if (q.arrumacao !== 'dossel' || q.padrao !== 'medio') return lista
  return [...lista.filter((x) => x.onde === 'canto'), ...lista.filter((x) => x.onde === 'centro')]
}

/** Os nomes das peças do grupo, pela variante. */
export interface NomesDoQuarto {
  readonly cama: string
  readonly segunda: string
  readonly criado: string
  readonly bau: string
  readonly tipoDoBau: TipoMobilia
  /** O tipo do criado-mudo no lado `s` (-1 = o do `ladoDoMenos`) da cama com a cabeceira na parede `lado`. */
  readonly criadoNoLado: (lado: Lado, s: -1 | 1) => TipoMobilia
  /** O tipo do criado-mudo do meio das gêmeas. */
  readonly criadoDoMeio: TipoMobilia
}

/** O criado-mudo de sempre (Q-5). */
const CRIADO: TipoMobilia = 'criadoMudo'
/**
 * L-5 (3ª volta, 20/12/2026; `quarto.md`, "Lote 1 e 2"): na D, os criados-mudos modernos dos objetos de imagem no
 * lugar do de sempre. O abajur fica do lado de FORA da cama: o do abajur a leste vai a leste dela, o espelhado a oeste
 * (o README do lote 2 do estúdio); no meio das gêmeas, o do abajur a leste.
 */
const CRIADO_A_LESTE: TipoMobilia = 'criadoMudoModerno'
const CRIADO_A_OESTE: TipoMobilia = 'criadoMudoModernoEspelhado'
/** O lado `s`, ao longo da parede da cabeceira, que fica a leste da cama no desenho dela (o quadro local só gira). */
const ladoDoLeste = (lado: Lado): -1 | 1 => (lado === 'norte' || lado === 'leste' ? 1 : -1)

export function nomesDoQuarto(v: VarianteDoInterior, arrumacao: ArrumacaoDoQuarto, epoca: Epoca, padrao: PadraoDaZona, comImagem = false): NomesDoQuarto {
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca) && (c.padroes === undefined || c.padroes.includes(padrao))
  const pecaDoBau = v.pecas.find((p) => p.papel === 'guarda' && p.candidatos.some((c) => BAUS.has(c.tipo)))
  const tipoDoBau = pecaDoBau?.candidatos.find((c) => serve(c) && BAUS.has(c.tipo))?.tipo ?? (arrumacao === 'catreNoCanto' ? 'caixa' : 'bau')
  const modernos = comImagem && arrumacao === 'casalComCriados'
  return {
    cama: v.principal,
    segunda: v.pecas.some((p) => p.id === 'segundaCama') ? 'segundaCama' : v.principal,
    criado: idDaPeca(v, 'criadoMudo', 'criados'),
    bau: pecaDoBau?.id ?? 'bau',
    tipoDoBau,
    criadoNoLado: modernos ? (lado, s) => (s === ladoDoLeste(lado) ? CRIADO_A_LESTE : CRIADO_A_OESTE) : () => CRIADO,
    criadoDoMeio: modernos ? CRIADO_A_LESTE : CRIADO,
  }
}

/** O baú mais raso do catálogo (1 x 0,6): o do pé quando o da variante não deixa o pé livre no quarto pequeno. */
const BAU_RASO: TipoMobilia = 'bau'

/** Os baús do pé que o catálogo tem (Q-6). */
const BAUS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['bau', 'bauDeFerro', 'caixa', 'trouxaDeRoupa', 'cofre'])

/** Os lugares da cama na parede `lado`: o meio dela, ou os 2 cantos (a sorte escolhe a ordem). */
function lugaresDaCama(q: Quarto, tipo: TipoMobilia, lado: Lado, onde: OndeDaCama): number[] {
  const { comprido } = medidaNaParede(q, tipo, lado)
  const [ini, fim] = aoLongoNorteSul(lado) ? [q.limite.x1, q.limite.x2] : [q.limite.y1, q.limite.y2]
  const meio = (ini + fim) / 2
  if (onde === 'centro') return [meio]
  const [de, ate] = [ini + FOLGA_DO_CANTO + comprido / 2, fim - FOLGA_DO_CANTO - comprido / 2]
  if (onde === 'livre') {
    // Os passos ao longo da parede e as beiradas das frentes das portas (a cama colada nelas, sem tapar).
    const passos = Math.floor((ate - de) / PASSO_DO_LIVRE)
    const beiras = q.portas.flatMap((p) => (aoLongoNorteSul(lado) ? [p.frente.x1, p.frente.x2] : [p.frente.y1, p.frente.y2])).flatMap((b) => [b - comprido / 2, b + comprido / 2])
    const todos = [...Array.from({ length: passos + 1 }, (_, k) => de + k * PASSO_DO_LIVRE), ...beiras.filter((ao) => ao >= de - 1e-6 && ao <= ate + 1e-6)]
    return todos.sort((a, b) => Math.abs(a - meio) - Math.abs(b - meio))
  }
  const cantos = [de, ate]
  return q.s.sorte() < 0.5 ? cantos : cantos.reverse()
}

/** Põe um jeito do grupo; tudo ou nada (as passagens reservadas voltam junto). */
function porJeito(q: Quarto, nomes: NomesDoQuarto, peca: string, tipo: TipoMobilia, lado: Lado, ao: number, jeito: JeitoDaCama): CamaPosta | null {
  const livres = q.livres.length
  let posta: CamaPosta | null = null
  const entrou = emGrupo(q.s, () => {
    const cama = porCama(q, peca, tipo, lado, ao)
    if (cama === null) return false
    const pecas: Colocada[] = [cama.col]
    // Os criados: os 2 lados, ou o lado livre (o do meio do quarto, no canto).
    const lados: (-1 | 1)[] = jeito.criados === 2 ? [-1, 1] : jeito.criados === 1 ? [cama.livres.length === 2 && q.s.sorte() < 0.5 ? 1 : cama.livres[0]] : []
    for (const s of lados) {
      const criado = porCriado(q, nomes.criado, nomes.criadoNoLado(lado, s), cama, s)
      if (criado === null) return false
      pecas.push(criado)
    }
    if (jeito.bau) {
      // O baú da variante; sem lugar para ele e o pé livre, o baú raso (a arca de 0,6 casa de fundo), menos na esteira
      // de chão: ao pé dela, a arca pequena fica solta no meio do piso (regra 12), e o catre a leva melhor.
      const raso = nomes.tipoDoBau === BAU_RASO || ehMovelDoChao(tipo) ? [] : [BAU_RASO]
      const posto = [nomes.tipoDoBau, ...raso].some((tipoDoBau) =>
        emGrupo(q.s, () => {
          const bau = porBauNoPe(q, nomes.bau, tipoDoBau, cama)
          if (bau === null || !peLivre(q, cama, COLA + medidaNaParede(q, tipoDoBau, lado).fundo)) return false
          pecas.push(bau)
          return true
        }),
      )
      if (!posto) return false
    } else if (!peLivre(q, cama, 0)) return false
    for (const c of pecas) {
      q.grupo.add(c)
      q.firmes.add(c)
    }
    posta = cama
    return true
  })
  if (!entrou) {
    q.livres.length = livres
    return null
  }
  return posta
}

/**
 * A primeira cama e o grupo dela na parede do fundo (o norte local), pelo primeiro degrau que cabe a partir de `vez`:
 * todos os tipos de cama com grupo (o criado-mudo ou o baú) antes de qualquer um sem (a cama de dossel sozinha perde
 * para a de casal com os criados).
 */
export function porGrupoDaCama(q: Quarto, nomes: NomesDoQuarto, tipos: readonly TipoMobilia[]): CamaPosta | null {
  const livres = NA_PAREDE_LIVRE.filter((x) => x.criados <= CRIADOS_ATE[q.arrumacao] && (!x.bau || bauNoPe(q)))
  const passes = q.deslizar
    ? tipos.map((tipo) => ({ tipo, jeitos: livres }))
    : [true, false].flatMap((comGrupo) => tipos.map((tipo) => ({ tipo, jeitos: jeitosDaCama(q, tipo).slice(q.vez).filter((x) => (x.criados > 0 || x.bau) === comGrupo) })))
  for (const { tipo, jeitos } of passes)
    for (const jeito of jeitos)
      for (const ao of lugaresDaCama(q, tipo, 'norte', jeito.onde)) {
        const cama = porJeito(q, nomes, nomes.cama, tipo, 'norte', ao, jeito)
        if (cama === null) continue
        q.camas.push(cama)
        q.cabeceiras.add('norte')
        return cama
      }
  return null
}

/** A segunda cama de solteiro (o quarto pobre grande, Q28 e Q29): noutro canto, com o baú no pé se couber. */
export function segundaCama(q: Quarto, nomes: NomesDoQuarto, tipo: TipoMobilia): CamaPosta | null {
  for (const [onde, bau] of [['canto', true], ['canto', false], ['centro', true], ['centro', false]] as const)
    for (const lado of ['norte', 'oeste', 'leste', 'sul'] as const) {
      for (const ao of lugaresDaCama(q, tipo, lado, onde)) {
        const cama = porJeito(q, nomes, nomes.segunda, tipo, lado, ao, j(onde, 0, bau))
        if (cama === null) continue
        q.camas.push(cama)
        q.cabeceiras.add(lado)
        return cama
      }
    }
  return null
}

/**
 * As GÊMEAS (Q20, Q24): 2 camas de solteiro paralelas na parede do fundo, as cabeceiras na mesma parede, o criado-mudo
 * colado entre elas e o par centrado (Q-11); cada uma com a passagem do lado de fora e a do pé. Tudo ou nada.
 */
export function gemeas(q: Quarto, nomes: NomesDoQuarto, tipo: TipoMobilia): boolean {
  const { comprido: largura } = medidaNaParede(q, tipo, 'norte')
  const { comprido: cw } = medidaNaParede(q, nomes.criadoDoMeio, 'norte')
  const meio = (q.limite.x1 + q.limite.x2) / 2
  const livres = q.livres.length
  const postas: CamaPosta[] = []
  const entrou = emGrupo(q.s, () => {
    for (const [k, s] of ([-1, 1] as const).entries()) {
      const cama = porCama(q, k === 0 ? nomes.cama : nomes.segunda, tipo, 'norte', meio + s * (cw / 2 + COLA + largura / 2))
      if (cama === null || !cama.livres.includes(s) || !peLivre(q, cama, 0)) return false
      postas.push(cama)
    }
    const { fundo } = medidaNaParede(q, nomes.criadoDoMeio, 'norte')
    const criado = porExato(q, nomes.criado, nomes.criadoDoMeio, naFaceDa(q, 'norte', meio, fundo / 2), 'norte', { encosta: true, chegada: ['sul'] })
    if (criado === null) return false
    for (const c of [...postas.map((p) => p.col), criado]) {
      q.grupo.add(c)
      q.firmes.add(c)
    }
    return true
  })
  if (!entrou) {
    q.livres.length = livres
    return false
  }
  q.camas.push(...postas)
  q.cabeceiras.add('norte')
  return true
}

/** O tapete na parede `lado`: o meio em `ao` mais um dos desvios, o lado de perto em um dos `de`; só o `grupo` em cima. */
interface OndeDoTapete {
  readonly lado: Lado
  readonly ao: number
  /** Os desvios ao longo da parede, pelo comprimento do tapete (o primeiro que cabe vale). */
  readonly desvios: (largo: number) => readonly number[]
  readonly de: readonly number[]
  readonly grupo: ReadonlySet<Colocada>
  /** As peças que dividem a CASA com o tapete sem ficar em cima dele (a pegada não se cruza): o penico da quina, L-9. */
  readonly dividem?: ReadonlySet<Colocada>
  /** A peça que fica em cima (a cama): fora do eixo, pelo menos `TAPETE_SOB_A_PECA` da pegada dela sobre o tapete. */
  readonly sobre?: Ret
  /** A conta do `sobre` vale também no eixo (o assento diante do fogo é a única peça em cima do tapete). */
  readonly sempre?: boolean
}

/** O P4: o móvel de cima tem pelo menos 1/4 da pegada sobre o tapete (a margem é do arredondamento). */
const TAPETE_SOB_A_PECA = 0.27
const areaDoRet = (r: Ret): number => Math.max(0, r.x2 - r.x1) * Math.max(0, r.y2 - r.y1)
const juntos = (a: Ret, b: Ret): Ret => ({ x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2) })

/** Os lugares do tapete, na ordem: a `TAPETE_DA_PAREDE` das paredes e sob nenhuma peça fora do grupo. */
function* lugaresDoTapete(q: Quarto, tipo: TipoMobilia, o: OndeDoTapete): Generator<{ r: Ret; costas: Lado }> {
  const giros = [o.lado, LADOS[(LADOS.indexOf(o.lado) + 1) % 4]]
  const medidas = giros.map((costas) => {
    const { w, h } = pegadaLocal(q.s, tipo, costas)
    return aoLongoNorteSul(o.lado) ? { costas, largo: w, fundo: h } : { costas, largo: h, fundo: w }
  })
  // O desvio de fora para dentro: o tapete no eixo (com os dois giros) antes de qualquer desvio.
  const vezes = Math.max(...medidas.map((m) => o.desvios(m.largo).length))
  for (let k = 0; k < vezes; k += 1)
    for (const { costas, largo, fundo } of medidas) {
      const d = o.desvios(largo)[k]
      if (d === undefined) continue
      for (const f1 of o.de) {
        const r = naFaixaDa(q, o.lado, o.ao + d - largo / 2, o.ao + d + largo / 2, f1, f1 + fundo)
        if (!dentroDoLimite(q, r, TAPETE_DA_PAREDE)) continue
        // Fora do eixo (a cama no canto), a cama ainda fica sobre o tapete o bastante.
        if (o.sobre !== undefined && (d !== 0 || o.sempre === true) && areaDoRet(juntos(r, o.sobre)) < TAPETE_SOB_A_PECA * areaDoRet(o.sobre)) continue
        if (q.s.e.colocadas.some((c) => !c.chao && !o.grupo.has(c) && q.pegadas.has(c) && sobrepoe(r, q.pegadas.get(c) ?? r))) continue
        yield { r, costas }
      }
    }
}

/** Põe o tapete no primeiro lugar que cabe. */
function porTapete(q: Quarto, peca: string, tipo: TipoMobilia, o: OndeDoTapete): Colocada | null {
  for (const { r, costas } of lugaresDoTapete(q, tipo, o)) {
    const col = porExato(q, peca, tipo, { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }, costas, { sob: (c) => o.grupo.has(c) || (o.dividem?.has(c) ?? false) })
    if (col === null) continue
    // O que vem depois (a lareira, o berço, os extras) não pisa o tapete: só o grupo fica em cima dele.
    q.livres.push(r)
    return col
  }
  return null
}

/** O quanto do tapete fica sobre a largura da cama, no mínimo, quando ele sai do eixo (a cama no canto). */
const TAPETE_NA_CAMA = 0.4
/** O passo do desvio do tapete ao longo da parede. */
const PASSO_DO_TAPETE = 0.25

/**
 * Q-10: o tapete sob a metade do pé da cama, centrado no eixo dela e a `TAPETE_DA_PAREDE` das paredes; debaixo só do
 * grupo (a cama, os criados, o baú do pé), nunca de outra peça. A cama no canto (2ª volta, 20/12/2026: o B médio ficava
 * sem tapete): sem lugar no eixo, o tapete anda para o meio do quarto, ainda com `TAPETE_NA_CAMA` sob a cama. Sem
 * lugar, nada. `dividem`: as peças que dividem a casa com o tapete sem ficar em cima dele (o penico da quina, L-9).
 */
export function tapeteSobACama(q: Quarto, peca: string, tipo: TipoMobilia, cama: CamaPosta, dividem: ReadonlySet<Colocada> = new Set()): Colocada | null {
  const [ini, fim] = aoLongoNorteSul(cama.lado) ? [q.limite.x1, q.limite.x2] : [q.limite.y1, q.limite.y2]
  const paraOMeio = (ini + fim) / 2 >= cama.ao ? 1 : -1
  const desvios = (largo: number): number[] => {
    const ate = largo / 2 + cama.largura / 2 - TAPETE_NA_CAMA
    // O menor desvio que tira o tapete da parede de perto (o passo de 0,25 passava por cima dele).
    const justo = paraOMeio > 0 ? ini + TAPETE_DA_PAREDE + largo / 2 - cama.ao : cama.ao + largo / 2 + TAPETE_DA_PAREDE - fim
    const passos = Array.from({ length: Math.floor(ate / PASSO_DO_TAPETE + 1e-9) }, (_, k) => (k + 1) * PASSO_DO_TAPETE)
    const doMeio = [...(justo > 1e-6 && justo <= ate ? [justo + 1e-4] : []), ...passos].sort((a, b) => a - b)
    return [0, ...doMeio.flatMap((d) => [paraOMeio * d, -paraOMeio * d])]
  }
  const sobre = q.pegadas.get(cama.col)
  return porTapete(q, peca, tipo, { lado: cama.lado, ao: cama.ao, desvios, de: TAPETE_COBRE.map((cobre) => cama.comprido - cobre), grupo: q.grupo, dividem, ...(sobre === undefined ? {} : { sobre }) })
}

/** O tapete diante da lareira: colado na frente dela, no eixo ou até meia casa ao lado. */
const DESVIOS_DIANTE_DO_FOGO: readonly number[] = [0, 0.25, -0.25, 0.5, -0.5]

/**
 * O tapete DIANTE DA LAREIRA (2ª volta, 20/12/2026: o quarto médio medieval de 6x5 para cima, com a cama no canto, fica
 * com o tapete na boca do fogo, onde se senta à noite): colado na frente dela, a `TAPETE_DA_PAREDE` das paredes, e só a
 * lareira e o assento dela em cima. Sem lugar, nada.
 */
export function tapeteDiante(q: Quarto, peca: string, tipo: TipoMobilia, fogo: { readonly lado: Lado; readonly ao: number; readonly fundo: number }, grupo: ReadonlySet<Colocada>, assento: Ret): Colocada | null {
  return porTapete(q, peca, tipo, { lado: fogo.lado, ao: fogo.ao, desvios: () => DESVIOS_DIANTE_DO_FOGO, de: DIANTE_DO_FOGO.map((f) => fogo.fundo + f), grupo, sobre: assento, sempre: true })
}

/** O tapete diante do fogo começa colado na lareira ou até meia casa dela (a beira do assento fica em cima dele). */
const DIANTE_DO_FOGO: readonly number[] = [0, 0.25, 0.5]

/** O tapete caberia diante da lareira posta aqui (a lareira escolhe o lugar por isto, antes de ser posta). */
export function cabeTapeteDiante(q: Quarto, tipo: TipoMobilia, lado: Lado, ao: number, fundo: number): boolean {
  return !lugaresDoTapete(q, tipo, { lado, ao, desvios: () => DESVIOS_DIANTE_DO_FOGO, de: [fundo], grupo: new Set() }).next().done
}
