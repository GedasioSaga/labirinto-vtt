import { ehDesenhoNovoDeCondicao, ehSimboloDeCondicao, limparNomeDeCondicao, limparSimboloDigitado } from '../condicoesProprias'
import { parseHexColor } from '../tokenColor'
import { lerPecasDaCondicao, lerPrazoDaCondicao, lerSaidasDaCondicao, lerTipoDaCondicao } from './leitura'
import type { AjusteDaCondicao, AjusteDoPrazo, CondicaoMontada, CondicaoNaHabilidade, PrazoDaCondicao } from './modelo'

/**
 * A VARIAÇÃO E A CONDIÇÃO PRÓPRIA DA HABILIDADE (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md
 * D4 e §3, E1). "Ajustar só nesta habilidade" guarda na técnica só as seções mexidas (`AjusteDaCondicao`): o tipo, as
 * peças e as saídas inteiras quando mexidas, e o prazo campo a campo (`null` = o campo opcional volta ao padrão). A
 * variação herda da base de AGORA o que não mexeu: a base que muda numa seção não mexida muda a variação junto.
 *
 * Para Contra, "Tira condições", imune e "se ganhar de novo", a variação é a base: ela guarda o id e o nome da base
 * (`aplicarAjuste`); só a pílula diz "Envenenado (Punho Tóxico)" (`nomeDaVariacao`).
 *
 * A condição própria da habilidade (`CondicaoNaHabilidade`, "+ Criar condição nova") mora inteira na técnica: lida pelo
 * mesmo juiz estrito das peças, do prazo e das saídas (`lib/condicoes/leitura.ts`), torta = recusada inteira.
 *
 * Puro: sem store, sem Tauri, sem `lib/batalha/condicoes.ts`. O Worker do Lobby o embute pelo motor da batalha.
 *
 * API pública (estável para E2 a E7): `aplicarAjuste`, `ajusteEntre`, `nomeDaVariacao`, `lerCondicaoNaHabilidade`,
 * `montadaDaHabilidade`.
 */

type Registro = Record<string, unknown>

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Igualdade de dado de JSON: a ordem das chaves não conta, a das listas conta; chave com `undefined` = ausente. */
function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, indice) => iguais(item, b[indice]))
  if (!ehRegistro(a) || !ehRegistro(b)) return false
  const chavesDe = (registro: Registro): string[] => Object.keys(registro).filter((chave) => registro[chave] !== undefined)
  const chavesDeA = chavesDe(a)
  return chavesDeA.length === chavesDe(b).length && chavesDeA.every((chave) => iguais(a[chave], b[chave]))
}

// ─── O prazo campo a campo ──────────────────────────────────────────────────

/** O valor do campo opcional depois do ajuste: ausente no ajuste = o da base; `null` = some (o padrão). */
function campoAjustado<T>(daBase: T | undefined, doAjuste: T | null | undefined): T | undefined {
  if (doAjuste === undefined) return daBase
  return doAjuste === null ? undefined : doAjuste
}

function prazoAjustado(base: PrazoDaCondicao, ajuste: AjusteDoPrazo): PrazoDaCondicao {
  const n = campoAjustado(base.n, ajuste.n)
  const teto = campoAjustado(base.teto, ajuste.teto)
  const contaNaVez = campoAjustado(base.contaNaVez, ajuste.contaNaVez)
  const umAlvo = campoAjustado(base.umAlvo, ajuste.umAlvo)
  const pilhasMultiplicam = campoAjustado(base.pilhasMultiplicam, ajuste.pilhasMultiplicam)
  const tiraComAjuda = campoAjustado(base.tiraComAjuda, ajuste.tiraComAjuda)
  return {
    modo: ajuste.modo ?? base.modo,
    ...(n === undefined ? {} : { n }),
    deNovo: ajuste.deNovo ?? base.deNovo,
    ...(teto === undefined ? {} : { teto }),
    ...(contaNaVez === undefined ? {} : { contaNaVez }),
    ...(umAlvo === undefined ? {} : { umAlvo }),
    ...(pilhasMultiplicam === undefined ? {} : { pilhasMultiplicam }),
    ...(tiraComAjuda === undefined ? {} : { tiraComAjuda }),
  }
}

/** O campo opcional mexido: o valor novo, ou `null` quando a editada o tirou; `undefined` = igual. */
function campoMexido<T>(daBase: T | undefined, daEditada: T | undefined): T | null | undefined {
  if (iguais(daBase, daEditada)) return undefined
  return daEditada === undefined ? null : daEditada
}

/** Só os campos do prazo que mudaram; `null` = nenhum. */
function prazoEntre(base: PrazoDaCondicao, editado: PrazoDaCondicao): AjusteDoPrazo | null {
  const n = campoMexido(base.n, editado.n)
  const teto = campoMexido(base.teto, editado.teto)
  const contaNaVez = campoMexido(base.contaNaVez, editado.contaNaVez)
  const umAlvo = campoMexido(base.umAlvo, editado.umAlvo)
  const pilhasMultiplicam = campoMexido(base.pilhasMultiplicam, editado.pilhasMultiplicam)
  const tiraComAjuda = campoMexido(base.tiraComAjuda, editado.tiraComAjuda)
  const ajuste: AjusteDoPrazo = {
    ...(editado.modo === base.modo ? {} : { modo: editado.modo }),
    ...(n === undefined ? {} : { n }),
    ...(editado.deNovo === base.deNovo ? {} : { deNovo: editado.deNovo }),
    ...(teto === undefined ? {} : { teto }),
    ...(contaNaVez === undefined ? {} : { contaNaVez }),
    ...(umAlvo === undefined ? {} : { umAlvo }),
    ...(pilhasMultiplicam === undefined ? {} : { pilhasMultiplicam }),
    ...(tiraComAjuda === undefined ? {} : { tiraComAjuda }),
  }
  return Object.keys(ajuste).length === 0 ? null : ajuste
}

// ─── A variação ─────────────────────────────────────────────────────────────

/** A variação: a base de agora com as seções do ajuste no lugar. Fica com o id e o nome da base (para o motor, ela é a base). */
export function aplicarAjuste(base: CondicaoMontada, ajuste: AjusteDaCondicao): CondicaoMontada {
  return {
    id: base.id,
    nome: base.nome,
    tipo: ajuste.tipo ?? base.tipo,
    pecas: ajuste.pecas ?? base.pecas,
    prazo: ajuste.prazo === undefined ? base.prazo : prazoAjustado(base.prazo, ajuste.prazo),
    saidas: ajuste.saidas ?? base.saidas,
  }
}

/**
 * O ajuste que leva a base à editada, com o rótulo (o nome da técnica): só as seções que mudaram. `null` = nada mudou
 * (salvar sem mexer não cria variação). `aplicarAjuste(base, ajusteEntre(base, editada, rotulo))` dá a editada.
 */
export function ajusteEntre(base: CondicaoMontada, editada: Pick<CondicaoMontada, 'tipo' | 'pecas' | 'prazo' | 'saidas'>, rotulo: string): AjusteDaCondicao | null {
  const prazo = prazoEntre(base.prazo, editada.prazo)
  const mexeuTipo = editada.tipo !== base.tipo
  const mexeuPecas = !iguais(editada.pecas, base.pecas)
  const mexeuSaidas = !iguais(editada.saidas, base.saidas)
  if (!mexeuTipo && !mexeuPecas && !mexeuSaidas && prazo === null) return null
  return {
    rotulo,
    ...(mexeuTipo ? { tipo: editada.tipo } : {}),
    ...(mexeuPecas ? { pecas: editada.pecas } : {}),
    ...(prazo === null ? {} : { prazo }),
    ...(mexeuSaidas ? { saidas: editada.saidas } : {}),
  }
}

/** O nome da pílula da variação: "Envenenado (Punho Tóxico)"; sem rótulo, o da base. */
export function nomeDaVariacao(nomeDaBase: string, rotulo: string): string {
  const limpo = rotulo.trim()
  return limpo === '' ? nomeDaBase : `${nomeDaBase} (${limpo})`
}

// ─── A condição própria da habilidade ───────────────────────────────────────

const CHAVES_DA_PROPRIA: readonly string[] = ['nome', 'cor', 'simbolo', 'texto', 'desenho', 'tipo', 'pecas', 'prazo', 'saidas']

/**
 * A condição própria de uma técnica (`Efeito selo.propria`), lida do disco ou do fio. Estrita como as peças: chave a
 * mais, nome vazio, cor que não é `#rrggbb`, desenho de reserva fora da biblioteca, ou peça, prazo ou saída tortos =
 * `null` (a técnica a recusa inteira, em vez de pôr meia condição). O desenho novo que este app não conhece só some
 * (a pastilha fica com o de reserva), como em `lerCondicaoPropria`.
 */
export function lerCondicaoNaHabilidade(cru: unknown): CondicaoNaHabilidade | null {
  if (!ehRegistro(cru) || !Object.keys(cru).every((chave) => CHAVES_DA_PROPRIA.includes(chave))) return null
  const nome = limparNomeDeCondicao(cru.nome)
  const cor = parseHexColor(cru.cor)
  const tipo = lerTipoDaCondicao(cru.tipo)
  const pecas = lerPecasDaCondicao(cru.pecas)
  const prazo = lerPrazoDaCondicao(cru.prazo)
  const saidas = lerSaidasDaCondicao(cru.saidas)
  if (nome === '' || cor === null || !ehSimboloDeCondicao(cru.simbolo) || tipo === null || pecas === null || prazo === null || saidas === null) return null
  // LC-2 (nº 9): o símbolo digitado, limpo como o da criada (`lerCondicaoPropria`); o que não é texto deixa a técnica torta.
  if (cru.texto !== undefined && typeof cru.texto !== 'string') return null
  const texto = limparSimboloDigitado(cru.texto)
  const propria: CondicaoNaHabilidade = { nome, cor: `#${cor.toString(16).padStart(6, '0')}`, simbolo: cru.simbolo, ...(texto === '' ? {} : { texto }), tipo, pecas, prazo, saidas }
  return ehDesenhoNovoDeCondicao(cru.desenho) ? { ...propria, desenho: cru.desenho } : propria
}

/** A condição própria montada, com o id que quem a põe escolhe (o motor a acha de novo por ele nas pilhas). */
export function montadaDaHabilidade(propria: CondicaoNaHabilidade, id: string): CondicaoMontada {
  return { id, nome: propria.nome, tipo: propria.tipo, pecas: propria.pecas, prazo: propria.prazo, saidas: propria.saidas }
}
