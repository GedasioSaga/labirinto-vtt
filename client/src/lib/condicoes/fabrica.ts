import type { CondicaoPropria, TokenCondition } from '../../types/map'
// Só o tipo vem de `condicoesProprias.ts`: a paleta e os campos do desenho vêm do módulo folha, porque esta fábrica monta
// as condições no topo e `condicoesProprias.ts` chega até aqui por um ciclo de import (`cicloDeImport.test.ts`).
import type { DesenhoDeCondicao } from '../condicoesProprias'
import { camposDoDesenho, corDaPaleta, type NomeDaCorDeCondicao } from './paletaEDesenho'
import type { GatilhoDaCondicao } from '../itens/modelo'
import { TOKEN_CONDITION_LABELS, TOKEN_CONDITION_ORDER } from '../tokenConditions'
// Folha também (só importa tipos): a fábrica usa o valor no topo do módulo sem cair no ciclo de cima.
import { EFEITO_DO_ENVENENADO } from '../../regras/corpoNaTela'
import {
  AURA_DESTA_MESMA,
  chaveDaCondicao,
  type BloqueioDaCondicao,
  type CondicaoMontada,
  type PecaDaCondicao,
  type PecaDaCondicaoDa,
  type PrazoDaCondicao,
  type SaidaDaCondicao,
  type TipoDaCondicao,
} from './modelo'

/**
 * AS 37 CONDIÇÕES DE FÁBRICA (rework das condições, PLANO.md §2 e decisão 9 do protótipo, E1; a Intangível, de 27/11/2026): todas
 * montadas com as mesmas peças das criadas (`fabrica()`, prototipo.html:616-653), 27 negativas (o Bêbado, de 15/12/2026) e 10
 * positivas. As 10 de antes (`IDS_DE_HOJE`) ficam com o MESMO id: fichas, itens e batalhas salvas não
 * mudam. Vale no app, no site, no jogador e no Worker (é código, não pasta).
 *
 * Cada uma é uma `CondicaoPropria` inteira (nome, cor, desenho e a regra), para "Usar como modelo"
 * copiar como está. A de fábrica não se edita (decisão 8): o conserto daqui chega a todas as mesas.
 *
 * Pelo nome (D5): a de antes vence a criada de mesmo nome (como era); a criada vence as 25 novas (como
 * era: antes elas não existiam). Os apelidos acham a mesma ("Atordoada", "Ferido por prata", e o
 * "Eletrizado" da peça Imbuir acha o Eletrocutado). Os prefixos são a tolerância da batalha pelo nome do
 * selo ("Atordoado 2", "Queimado"), a mesma da tabela de antes (`COMPORTAMENTOS_DOS_SELOS`).
 *
 * Puro: sem store, sem Tauri, sem `lib/batalha/condicoes.ts` e sem `catalogo.ts` (que importa daqui).
 *
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md D7, E1): as 6 "Das fichas"
 * (`LISTA_DAS_FICHAS`), que moravam escondidas na tabela pelo nome de `lib/batalha/condicoes.ts`, viram de fábrica
 * montadas com as mesmas peças, o mesmo nome e o mesmo começo de nome; o que peça não expressa vai numa Nota com o
 * texto de hoje. Ficam FORA das 37 (e de `condicaoDaFabrica`/`condicaoDaFabricaDoSelo`): quem as lê é a E3, que tira
 * a tabela; até lá a batalha segue pela tabela, igual.
 *
 * API pública: `CondicaoDeFabrica`, `LISTA_DA_FABRICA`, `IDS_DE_HOJE`, `condicaoDaFabrica`, `ehDaFabrica`,
 * `ehDeHoje`, `condicaoDaFabricaPeloNome`, `condicaoDaFabricaPeloApelido`, `condicaoDaFabricaDoSelo`,
 * `apelidosDaFabrica`, `pastilhaDaFabrica`, `pastilhaDeFabricaDoMapa`, `LISTA_DAS_FICHAS`,
 * `condicaoDasFichasDoSelo`.
 */

/** Uma condição de fábrica: a pastilha e a regra inteiras, já com o tipo, as peças, o prazo e as saídas. */
export type CondicaoDeFabrica = CondicaoPropria & CondicaoMontada

// ─── Os moldes (o `pecaNova` e o `saidaNova` do protótipo, só com o que difere do padrão) ───

type CamposDe<F extends PecaDaCondicao['tipo']> = Omit<PecaDaCondicaoDa<F>, 'tipo'>

function vez(campos: Partial<CamposDe<'vez'>> = {}): PecaDaCondicao {
  return { tipo: 'vez', quando: 'comeco', faz: 'tira', v: 10, conta: 'fixo', recurso: 'vida', ...campos }
}

function atributo(atr: string, campos: Partial<Omit<CamposDe<'atributo'>, 'atr'>> = {}): PecaDaCondicao {
  return { tipo: 'atributo', atr, faz: 'tira', v: 10, conta: 'fixo', ritmo: 'umaVez', ...campos }
}

function bloqueio(...ligados: readonly BloqueioDaCondicao[]): PecaDaCondicao {
  const itens: Partial<Record<BloqueioDaCondicao, true>> = {}
  for (const item of ligados) itens[item] = true
  return { tipo: 'bloqueio', itens }
}

function danoCura(campos: CamposDe<'danoCura'>): PecaDaCondicao {
  return { tipo: 'danoCura', ...campos }
}

function gatilho(regra: GatilhoDaCondicao): PecaDaCondicao {
  return { tipo: 'gatilho', gatilho: regra }
}

function marca(): PecaDaCondicao {
  return { tipo: 'marca', mult: 2, quem: 'todos', sai: true, desvDesv: true }
}

function aura(casas: number): PecaDaCondicao {
  return { tipo: 'aura', casas, quem: 'aliados', cond: AURA_DESTA_MESMA }
}

function contra(apaga: readonly string[], impede: boolean): PecaDaCondicao {
  return { tipo: 'contra', apaga, impede }
}

/** A Intangível (pedido de 27/11/2026): toma 0 do golpe; a de fábrica sem exceção (a "Usar como modelo" põe o Haki). */
function anula(): PecaDaCondicao {
  return { tipo: 'anula' }
}

/** Condições personalizáveis (D7): a Nota, o que a condição só lembra (o app não aplica). */
function nota(texto: string): PecaDaCondicao {
  return { tipo: 'nota', texto }
}

/** Por N turnos; "se ganhar de novo" e o teto de pilhas só quando diferem do padrão (o prazo recomeça). */
function turnos(n: number, deNovo: PrazoDaCondicao['deNovo'] = 'renova', teto?: number): PrazoDaCondicao {
  return { modo: 'turnos', n, deNovo, ...(teto === undefined ? {} : { teto }) }
}

/** Até alguém tirar, e nada muda se ganhar de novo. */
const ATE_TIRAR: PrazoDaCondicao = { modo: 'ateTirar', deNovo: 'nada' }

const SAI_COM_CURA: SaidaDaCondicao = { tipo: 'cura' }
const SAI_COM_DANO: SaidaDaCondicao = { tipo: 'dano', dano: 'qualquer' }
const SAI_PAGANDO_A_ACAO: SaidaDaCondicao = { tipo: 'pagar', como: 'pagar', paga: 'acao' }

function teste(atr: string, cd: number): SaidaDaCondicao {
  return { tipo: 'teste', atr, cd }
}

function fabricada(
  id: string,
  nome: string,
  tipo: TipoDaCondicao,
  cor: NomeDaCorDeCondicao,
  desenho: DesenhoDeCondicao,
  pecas: readonly PecaDaCondicao[],
  prazo: PrazoDaCondicao,
  saidas: readonly SaidaDaCondicao[] = [],
): CondicaoDeFabrica {
  return { id, nome, cor: corDaPaleta(cor), ...camposDoDesenho(desenho), tipo, pecas, prazo, saidas }
}

const nomeDaPastilha = (condicao: TokenCondition): string => TOKEN_CONDITION_LABELS[condicao]

// ─── As 37 ─────────────────────────────────────────────────────────────────

/** As 37, na ordem da lista (as negativas, depois as positivas), como no protótipo. */
export const LISTA_DA_FABRICA: readonly CondicaoDeFabrica[] = [
  // O CORPO NA TELA: o Envenenado já vem com o veneno na tela (verde e tremido), aceso só com o Veneno ligado. O efeito
  // vem da regra (`regras/corpoNaTela.ts`), a mesma que acende a tela da jogadora.
  { ...fabricada('envenenado', nomeDaPastilha('envenenado'), 'negativa', 'Verde', 'caveira', [vez({ v: 3 }), danoCura({ curaV: -50 })], turnos(3, 'pilha', 5), [teste('resistencia', 12)]), efeitoNaTela: EFEITO_DO_ENVENENADO },
  fabricada('sangrando', 'Sangrando', 'negativa', 'Vermelho', 'gota', [vez({ v: 10, direto: true })], turnos(3, 'pilha', 3), [SAI_COM_CURA]),
  fabricada('queimando', 'Queimando', 'negativa', 'Laranja', 'chama', [vez({ v: 10 })], turnos(3), [SAI_PAGANDO_A_ACAO]),
  fabricada(
    'congelado',
    'Congelado',
    'negativa',
    'Azul',
    'floco',
    [atributo('velocidade'), bloqueio('reageDesv'), danoCura({ recV: 50, recTipo: 'impacto' }), contra(['queimando'], false)],
    turnos(2),
    [{ tipo: 'dano', dano: 'fogo' }],
  ),
  fabricada('molhado', 'Molhado', 'negativa', 'Turquesa', 'onda', [danoCura({ recV: 50, recTipo: 'eletricidade' }), contra(['queimando'], true)], turnos(2), [{ tipo: 'dano', dano: 'fogo' }]),
  fabricada('eletrocutado', 'Eletrocutado', 'negativa', 'Amarelo', 'raio', [vez({ quando: 'fim', recurso: 'sp' }), bloqueio('reageDesv')], turnos(2)),
  fabricada('atordoado', nomeDaPastilha('atordoado'), 'negativa', 'Roxo', 'estrela', [bloqueio('perdeVez', 'naoReage')], turnos(1, 'nada')),
  fabricada('paralisado', 'Paralisado', 'negativa', 'Amarelo', 'xis', [bloqueio('perdeVez', 'naoReage')], turnos(2, 'nada'), [teste('resistencia', 14)]),
  fabricada('aereo', 'Aéreo', 'negativa', 'Cinza', 'sobe', [bloqueio('naoDesvia')], turnos(1)),
  fabricada('enraizado', 'Enraizado', 'negativa', 'Verde', 'raiz', [bloqueio('naoMove')], ATE_TIRAR, [{ tipo: 'pagar', como: 'e', paga: 'acao', atr: 'forca', cd: 15 }]),
  fabricada('lento', nomeDaPastilha('lento'), 'negativa', 'Terra', 'ampulheta', [atributo('velocidade', { ritmo: 'cada', tetoN: 30 }), bloqueio('soSimples')], turnos(3)),
  fabricada('cego', 'Cego', 'negativa', 'Cinza', 'olhoRiscado', [atributo('percepcao', { faz: 'fica', v: 0 })], turnos(1)),
  fabricada('silenciado', 'Silenciado', 'negativa', 'Roxo', 'calado', [bloqueio('naoTecnica')], turnos(2), [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 20, atr: 'espirito', cd: 13 }]),
  fabricada('amedrontado', 'Amedrontado', 'negativa', 'Roxo', 'olho', [atributo('determinacao'), danoCura({ cauV: -20 })], turnos(3), [teste('determinacao', 12)]),
  fabricada('confuso', 'Confuso', 'negativa', 'Rosa', 'espiral', [atributo('intuicao'), bloqueio('soSimples')], turnos(2), [SAI_COM_DANO]),
  fabricada('enfraquecido', 'Enfraquecido', 'negativa', 'Terra', 'desce', [atributo('forca', { conta: 'pct', v: 20 }), danoCura({ cauV: -10 })], turnos(2)),
  fabricada('vulneravel', 'Vulnerável', 'negativa', 'Vermelho', 'alvo', [danoCura({ recV: 25 })], turnos(2)),
  fabricada('cura-reduzida', 'Cura reduzida', 'negativa', 'Rosa', 'cruz', [danoCura({ curaV: -50 })], turnos(3)),
  fabricada('fadiga', 'Fadiga', 'negativa', 'Terra', 'desce', [atributo('agilidade')], turnos(2, 'nada')),
  fabricada('marcado', 'Marcado', 'negativa', 'Vermelho', 'alvo', [marca()], turnos(3)),
  fabricada('drenado', 'Drenado', 'negativa', 'Roxo', 'gota', [vez({ quando: 'fim', recurso: 'sp', rouba: true })], turnos(3)),
  fabricada('corroido', 'Corroído', 'negativa', 'Verde', 'desce', [atributo('ca', { v: 1, ritmo: 'aPartir', aPartirN: 2, tetoN: 3 })], turnos(4, 'nada')),
  fabricada('infectado', 'Infectado', 'negativa', 'Verde', 'rede', [vez({ v: 5 }), aura(1)], turnos(3, 'nada'), [SAI_COM_CURA]),
  fabricada('dormindo', nomeDaPastilha('dormindo'), 'negativa', 'Azul', 'lua', [bloqueio('perdeVez', 'naoReage'), danoCura({ recV: 25 })], ATE_TIRAR, [SAI_COM_DANO]),
  fabricada('caido', nomeDaPastilha('caido'), 'negativa', 'Cinza', 'desce', [bloqueio('naoDesvia')], ATE_TIRAR, [SAI_PAGANDO_A_ACAO]),
  fabricada(
    'pavio',
    'Pavio aceso',
    'negativa',
    'Laranja',
    'bomba',
    [gatilho({ turnos: 2, vezes: 'uma', aoDisparar: 'some', pecas: [{ tipo: 'dano', valor: 30 }, { tipo: 'condicao', nome: 'Queimando', duracao: 2 }] })],
    ATE_TIRAR,
    [{ tipo: 'pagar', como: 'e', paga: 'acao', atr: 'agilidade', cd: 12 }, { tipo: 'dano', dano: 'gelo' }],
  ),
  // O CORPO NA TELA (15/12/2026, PLANO.md das mecânicas novas §2): a vista balança. Nada na luta (só a nota): o efeito
  // é da tela de quem joga e só acende com o Bêbado ligado em Grupo › O corpo na tela.
  { ...fabricada('bebado', 'Bêbado', 'negativa', 'Amarelo', 'estrela', [nota('A vista balança.')], ATE_TIRAR, [SAI_COM_CURA]), efeitoNaTela: 'balanco' },
  fabricada('regenerando', 'Regenerando', 'positiva', 'Verde', 'coracao', [vez({ faz: 'da', v: 15 })], turnos(3)),
  fabricada('fortalecido', 'Fortalecido', 'positiva', 'Laranja', 'sobe', [atributo('forca', { faz: 'soma', v: 20 }), danoCura({ cauV: 10 })], turnos(3)),
  fabricada('acelerado', 'Acelerado', 'positiva', 'Turquesa', 'sobe', [atributo('velocidade', { faz: 'soma', v: 15 }), atributo('agilidade', { faz: 'soma', v: 10 })], turnos(2)),
  fabricada('protegido', 'Protegido', 'positiva', 'Azul', 'escudo', [vez({ quando: 'entrar', faz: 'da', recurso: 'escudo', v: 30 }), danoCura({ recV: -20 })], turnos(2)),
  fabricada('focado', 'Focado', 'positiva', 'Roxo', 'olho', [atributo('percepcao', { faz: 'soma', v: 15 }), atributo('intuicao', { faz: 'soma', v: 10 })], turnos(3), [SAI_COM_DANO]),
  fabricada('inspirado', 'Inspirado', 'positiva', 'Amarelo', 'estrela', [atributo('determinacao', { faz: 'soma', v: 10 }), danoCura({ cauV: 10 }), aura(2)], turnos(2)),
  fabricada('invisivel', nomeDaPastilha('invisivel'), 'positiva', 'Cinza', 'fantasma', [bloqueio('naoAlvo')], turnos(2), [{ tipo: 'agir' }]),
  // Pedido de 27/11/2026 ("fazer o inimigo ser intangível / não tomar dano"): os golpes passam por ele, por X turnos (quem põe escolhe).
  fabricada('intangivel', 'Intangível', 'positiva', 'Azul', 'fantasma', [anula()], turnos(2)),
  fabricada('abencoado', 'Abençoado', 'positiva', 'Rosa', 'coracao', [danoCura({ cddV: 10 })], turnos(3)),
  fabricada('embalado', 'Embalado', 'positiva', 'Vermelho', 'sobe', [atributo('forca', { faz: 'soma', v: 5 })], turnos(2, 'pilha', 5)),
]

/** As 10 de antes do rework, com o mesmo id (`IDS_DE_HOJE` do protótipo): pelo nome, vencem a criada de mesmo nome. */
export const IDS_DE_HOJE: readonly string[] = ['envenenado', 'caido', 'dormindo', 'atordoado', 'invisivel', 'lento', 'sangrando', 'queimando', 'cura-reduzida', 'fadiga']

/** Os outros nomes que acham a mesma de fábrica (o feminino, o nome velho, o da peça Imbuir). Exatos, pela chave. */
const APELIDOS: Readonly<Record<string, readonly string[]>> = {
  envenenado: ['Envenenada'],
  sangrando: ['Sangrenta'],
  atordoado: ['Atordoada'],
  paralisado: ['Paralisada'],
  aereo: ['Aérea'],
  enraizado: ['Enraizada'],
  lento: ['Lenta'],
  cego: ['Cega'],
  silenciado: ['Silenciada'],
  amedrontado: ['Amedrontada'],
  confuso: ['Confusa'],
  enfraquecido: ['Enfraquecida'],
  'cura-reduzida': ['Ferido por prata', 'Ferida por prata'],
  marcado: ['Marcada'],
  drenado: ['Drenada'],
  corroido: ['Corroída'],
  infectado: ['Infectada'],
  caido: ['Caída'],
  fortalecido: ['Fortalecida'],
  acelerado: ['Acelerada'],
  protegido: ['Protegida'],
  focado: ['Focada'],
  inspirado: ['Inspirada'],
  abencoado: ['Abençoada'],
  embalado: ['Embalada'],
  // A peça Imbuir da Eletricidade põe "Eletrizado" (ELEMENTOS_DE_FABRICA, lib/batalha/mecanica/pecas.ts).
  eletrocutado: ['Eletrizado', 'Eletrizada', 'Eletrocutada'],
}

/**
 * O começo de nome que a batalha aceita pelo selo, já na chave (`chaveDaCondicao`): a tolerância da
 * tabela de antes (`sinal`, lib/batalha/condicoes.ts), para "Atordoado 2" e "Queimado" seguirem achados.
 */
const PREFIXOS_DO_SELO: Readonly<Record<string, readonly string[]>> = {
  atordoado: ['atordoad'],
  paralisado: ['paralisad'],
  aereo: ['aereo', 'aerea'],
  cego: ['cego', 'cega'],
  marcado: ['marcado', 'marcada'],
  'cura-reduzida': ['cura reduzida', 'ferido por prata', 'ferida por prata'],
  sangrando: ['sangr'],
  queimando: ['queima'],
  enraizado: ['enraizad'],
}

const POR_ID: ReadonlyMap<string, CondicaoDeFabrica> = new Map(LISTA_DA_FABRICA.map((condicao) => [condicao.id, condicao]))
const DE_HOJE: ReadonlySet<string> = new Set(IDS_DE_HOJE)

/** A de fábrica deste id; `null` = não é de fábrica. */
export function condicaoDaFabrica(id: string): CondicaoDeFabrica | null {
  return POR_ID.get(id) ?? null
}

/** O id é de uma das 37? */
export function ehDaFabrica(id: string): boolean {
  return POR_ID.has(id)
}

/** O id é de uma das 10 de antes do rework? */
export function ehDeHoje(id: string): boolean {
  return DE_HOJE.has(id)
}

/** Os apelidos de uma de fábrica (vazio = nenhum). */
export function apelidosDaFabrica(id: string): readonly string[] {
  return APELIDOS[id] ?? []
}

/** A de fábrica com este NOME exato (pela chave, sem acento nem caixa); `null` = nenhuma. Os apelidos não contam. */
export function condicaoDaFabricaPeloNome(nome: string): CondicaoDeFabrica | null {
  const chave = chaveDaCondicao(nome)
  if (chave === '') return null
  return LISTA_DA_FABRICA.find((condicao) => chaveDaCondicao(condicao.nome) === chave) ?? null
}

/** A de fábrica com este APELIDO exato ("Atordoada", "Eletrizado"); `null` = nenhuma. */
export function condicaoDaFabricaPeloApelido(nome: string): CondicaoDeFabrica | null {
  const chave = chaveDaCondicao(nome)
  if (chave === '') return null
  return LISTA_DA_FABRICA.find((condicao) => apelidosDaFabrica(condicao.id).some((apelido) => chaveDaCondicao(apelido) === chave)) ?? null
}

/**
 * A de fábrica pelo nome de um SELO da batalha: o nome exato, o apelido, e por fim o começo de nome que
 * a tabela de antes aceitava ("Atordoado 2", "Queimado", "Ferida por prata 3"). `null` = nenhuma.
 */
export function condicaoDaFabricaDoSelo(nomeDoSelo: string): CondicaoDeFabrica | null {
  const exata = condicaoDaFabricaPeloNome(nomeDoSelo) ?? condicaoDaFabricaPeloApelido(nomeDoSelo)
  if (exata !== null) return exata
  const chave = chaveDaCondicao(nomeDoSelo)
  if (chave === '') return null
  return LISTA_DA_FABRICA.find((condicao) => (PREFIXOS_DO_SELO[condicao.id] ?? []).some((prefixo) => chave.startsWith(prefixo))) ?? null
}

/**
 * Condições personalizáveis (D2, §1 linha 3): a marca da técnica (a peça Marca ou a marca da forma) desvia com
 * desvantagem? A escolha gravada (`desvDesv`) vale; sem ela (a de antes), o nome decide como o motor faz hoje: o
 * nome que acende uma de fábrica com a Marca que desvia (o "Marcado", "Marcada 2") desvia. Mora aqui, e não no leitor
 * da mecânica, porque a lista de fábrica carregada de dentro de `mecanica/` fecharia um ciclo de módulos.
 */
export function desviaComDesvantagem(marca: { readonly nome: string; readonly desvDesv?: boolean }): boolean {
  return marca.desvDesv ?? (condicaoDaFabricaDoSelo(marca.nome)?.pecas.some((peca) => peca.tipo === 'marca' && peca.desvDesv) === true)
}

/**
 * A pastilha da de fábrica no molde das criadas, só com o que se desenha (id, nome, cor, desenho e a
 * reserva): é o que vai na ficha (`Token.condicoesProprias`) quando o nome a acende, sem a regra.
 */
export function pastilhaDaFabrica(condicao: CondicaoDeFabrica): CondicaoPropria {
  return { id: condicao.id, nome: condicao.nome, cor: condicao.cor, simbolo: condicao.simbolo, ...(condicao.desenho === undefined ? {} : { desenho: condicao.desenho }) }
}

/** A pastilha de sempre do mapa (as 6 de `TokenCondition`, D11: mantêm o desenho do mapa); `null` = a de fábrica usa a pastilha no molde das criadas. */
export function pastilhaDeFabricaDoMapa(id: string): TokenCondition | null {
  return TOKEN_CONDITION_ORDER.find((condicao) => condicao === id) ?? null
}

// ─── As 6 das fichas (condições personalizáveis, D7) ──────────────────────────

/**
 * As 6 da tabela pelo nome (`COMPORTAMENTOS_DOS_SELOS`, lib/batalha/condicoes.ts), na mesma ordem, com o mesmo nome e o
 * mesmo efeito: Bênção (cura 10% do dano), Imã-Gumelo, Atração e Chamas Celestes (só lembram), Campo de Contenção
 * (reage com desvantagem) e Redoma (Percepção 0, sai no golpe, até no de ajuda). As notas são o lembrete de hoje,
 * letra por letra. O tipo e o "se ganhar de novo" são escolha da E1 (a tabela não os tinha): a Bênção é positiva e as
 * outras negativas; todas recomeçam o prazo.
 */
export const LISTA_DAS_FICHAS: readonly CondicaoDeFabrica[] = [
  fabricada('bencao-da-raposa', 'Bênção de uma Raposa', 'positiva', 'Rosa', 'coracao', [danoCura({ cddV: 10 })], turnos(3)),
  fabricada('preso-pelo-ima', 'Preso pelo Imã-Gumelo', 'negativa', 'Cinza', 'raiz', [nota('para se mover ou arremessar, d20 12 ou mais (senão fica no lugar)')], turnos(3)),
  fabricada(
    'preso-no-campo',
    'Preso no Campo de Contenção',
    'negativa',
    'Amarelo',
    'raio',
    [
      bloqueio('reageDesv'),
      nota(
        'reage com desvantagem (o app rola 2 d20); para se aproximar ou atacar o Vagn com metal, teste de Espírito contra a CD da fruta (11 + mod. de Espírito do Vagn; com carga: 11, 14, ou pega sem teste na 3ª); de armadura, fica paralisado',
      ),
    ],
    turnos(3),
  ),
  fabricada('puxado-pela-atracao', 'Puxado pela Atração', 'negativa', 'Turquesa', 'espiral', [nota('puxado até o Vagn (o mestre move a ficha) e vulnerável a ataques até o fim da próxima vez dele')], turnos(3)),
  fabricada(
    'redoma-da-orquidea',
    'Redoma da Orquídea',
    'negativa',
    'Roxo',
    'olhoRiscado',
    [atributo('percepcao', { faz: 'fica', v: 0 }), nota('cego e sem poder se mexer; se tentar atacar ou sair: 30 de fogo e o Siegfried ganha um golpe de oportunidade (a Florescer sai sem a Bônus)')],
    { modo: 'proximoGolpe', deNovo: 'renova', tiraComAjuda: true },
  ),
  fabricada('chamas-celestes', 'Chamas Celestes', 'negativa', 'Laranja', 'chama', [nota('no fim de cada vez dele: -15 SP nele, +10 SP e -3% do HP no Siegfried (o app faz)')], turnos(3)),
]

/** O começo de nome de cada uma, já na chave: o `sinal` da tabela de antes ("Bênção de uma Raposa 2", "Puxada pela Atração"). */
const PREFIXOS_DAS_FICHAS: Readonly<Record<string, readonly string[]>> = {
  'bencao-da-raposa': ['bencao de uma raposa'],
  'preso-pelo-ima': ['preso pelo ima'],
  'preso-no-campo': ['preso no campo'],
  'puxado-pela-atracao': ['puxado pela atracao', 'puxada pela atracao'],
  'redoma-da-orquidea': ['redoma da orquidea'],
  'chamas-celestes': ['chamas celestes'],
}

/**
 * Migração das habilidades (M1): o nome INTEIRO, letra por letra, de uma de fábrica ou das fichas. O selo do efeito da
 * técnica montada aceita esse nome acima do teto do selo (`nomeDoSeloDoEfeito` em lib/batalha/mecanica/modelo.ts).
 */
export function ehNomeDoCatalogo(nome: string): boolean {
  return LISTA_DA_FABRICA.some((condicao) => condicao.nome === nome) || LISTA_DAS_FICHAS.some((condicao) => condicao.nome === nome)
}

/** A das fichas pelo nome de um SELO: o começo de nome da tabela de antes, sem acento nem caixa. `null` = nenhuma. */
export function condicaoDasFichasDoSelo(nomeDoSelo: string): CondicaoDeFabrica | null {
  const chave = chaveDaCondicao(nomeDoSelo)
  if (chave === '') return null
  return LISTA_DAS_FICHAS.find((condicao) => (PREFIXOS_DAS_FICHAS[condicao.id] ?? []).some((prefixo) => chave.startsWith(prefixo))) ?? null
}
