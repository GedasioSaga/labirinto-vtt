import type { Modificador } from '../../../personagem'
import { ATRIBUTO_DA_VELOCIDADE, atributoNoMotor, type ElementoDaPeca, type FamiliaDaPeca, type IdDoElemento } from './tipos'
import { DE_PE_DE_PARTIDA } from './pecaDePe'
import type { PecaDa, PecaDaMecanica } from './tiposDaInvocacaoEDoDevolve'

/** Os padrões das peças: os elementos de fábrica, `PECA_DE_PARTIDA` e `pecaNova` (parte de `pecas.ts`, que reexporta tudo). */

// ─── Os padrões (o `pecaNova` do protótipo) ────────────────────────────────

/** Os 7 elementos de fábrica (`ELEMENTOS` do protótipo). A cor e o ícone são da tela (`components/batalha/editor/pecas/registro.ts`). */
export const ELEMENTOS_DE_FABRICA: readonly (ElementoDaPeca & { id: IdDoElemento })[] = [
  { id: 'fogo', nome: 'Fogo', dano: 10, condicao: { nome: 'Queimando', turnos: 3 }, sp: 5, desvantagem: false },
  { id: 'gelo', nome: 'Gelo', dano: 5, condicao: { nome: 'Congelado', turnos: 2 }, sp: 5, desvantagem: true },
  { id: 'eletricidade', nome: 'Eletricidade', dano: 10, condicao: { nome: 'Eletrizado', turnos: 2 }, sp: 5, desvantagem: false },
  { id: 'veneno', nome: 'Veneno', dano: 5, condicao: { nome: 'Envenenado', turnos: 3 }, sp: 5, desvantagem: false },
  { id: 'luz', nome: 'Luz', dano: 5, condicao: { nome: 'Cego', turnos: 1 }, sp: 10, desvantagem: false },
  { id: 'trevas', nome: 'Trevas', dano: 10, condicao: { nome: 'Enfraquecido', turnos: 2 }, sp: 10, desvantagem: false },
  { id: 'vento', nome: 'Vento', dano: 5, sp: 5, desvantagem: true },
]

export const IDS_DOS_ELEMENTOS: readonly IdDoElemento[] = ELEMENTOS_DE_FABRICA.map((elemento) => elemento.id)

export function elementoDeFabrica(id: IdDoElemento): ElementoDaPeca {
  const achado = ELEMENTOS_DE_FABRICA.find((elemento) => elemento.id === id)
  // A lista de ids sai da própria tabela: todo id dela tem a linha.
  if (achado === undefined) throw new Error(`elemento de fábrica sem linha: ${id}`)
  return achado
}

/** O que cada família traz ao nascer (o `pecaNova` do protótipo, sem os ids da tela). */
export const PECA_DE_PARTIDA: { readonly [F in FamiliaDaPeca]: PecaDa<F> } = {
  pergunta: {
    tipo: 'pergunta',
    perguntas: [
      {
        texto: 'Como o golpe bate?',
        respostas: [
          { nome: 'Impacto', bate: 'impacto', dano: 0, condicao: { nome: 'Atordoado', turnos: 1 }, perfuracao: 0 },
          { nome: 'Perfurante', bate: 'perfurante', dano: 0, perfuracao: 100 },
          { nome: 'Cortante', bate: 'cortante', dano: -5, condicao: { nome: 'Sangrando', turnos: 3 }, perfuracao: 0 },
        ],
      },
    ],
    npc: 'primeira',
  },
  imbuir: { tipo: 'imbuir', elementos: [elementoDeFabrica('fogo'), elementoDeFabrica('gelo')] },
  gatilho: { tipo: 'gatilho', quando: 'comeco', n: 2, vezes: 'sempre', pergunta: false, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] },
  raca: { tipo: 'raca', corta: true, cortaPorcento: 30, soma: true, somaValor: 20, somaEm: 'fisico', naoDesvia: false, naoDesviaQuem: 'dono' },
  transformacao: {
    tipo: 'transformacao',
    dura: 3,
    acoes: 1,
    mods: [{ atributo: 'agilidade', valor: 20 }],
    danoRecebido: 0,
    deslocamento: 0,
    deslocamentoMax: 0,
    grupo: '',
    naoErra: true,
    marca: false,
    fadiga: true,
    fadigaTurnos: 2,
    fadigaMods: [{ atributo: 'agilidade', valor: -10 }],
  },
  status: { tipo: 'status', quem: 'si', itens: [{ atributo: 'forca', modo: 'fixo', valor: 10, porcento: 50, de: 'determinacao', dura: 'turnos', turnos: 3 }] },
  diminui: { tipo: 'diminui', atributo: ATRIBUTO_DA_VELOCIDADE, modo: 'fixo', valor: 10, ritmo: 'umaVez', dura: 3, depoisDe: 1, depoisVezes: 'cada', teto: false, tetoValor: 20, volta: 'turnos', voltaEm: 3, nome: 'Lento' },
  marca: { tipo: 'marca', quando: 'aoAcertar', paga: 40, teste: 'percepcao', nome: 'Marcado', vezes: 2, quem: 'dono', some: true, turnos: 3 },
  invocacao: { tipo: 'invocacao', nome: 'Lobo', vida: 80, dano: 20, casas: 1, max: 2, concentracao: 0, ultra: false, carga: 3 },
  devolve: { tipo: 'devolve', escolha: true, divide: 7, soma: 'forca' },
  valor: { tipo: 'valor', valores: [{ nome: 'Campo', n: 2 }] },
  resiste: { tipo: 'resiste', contra: ['deslocamento'], como: 'vantagem' },
  seloPelasRespostas: { tipo: 'seloPelasRespostas', nome: 'Bênção', natureza: 'buff', turnos: { minimo: 1, maximo: 3 } },
  ligada: { tipo: 'ligada' },
  reageComoSempre: { tipo: 'reageComoSempre' },
  dePe: DE_PE_DE_PARTIDA,
}

/**
 * Condições personalizáveis (E2): a peça nova nasce sem nada escondido pelo nome. A Marca nasce sem o "desvia com
 * desvantagem" e o Diminui sem a regra de Lento, os dois gravados (a peça de antes, sem a chave, segue pelo nome).
 * O padrão do disco (`PECA_DE_PARTIDA`) não muda: é ele que diz o que falta na peça guardada.
 */
const PECA_NOVA: { readonly [F in FamiliaDaPeca]: PecaDa<F> } = {
  ...PECA_DE_PARTIDA,
  marca: { ...PECA_DE_PARTIDA.marca, desvDesv: false },
  diminui: { ...PECA_DE_PARTIDA.diminui, semRegra: true },
}

/** A peça nova da família, com o padrão (o editor põe na lista). */
export function pecaNova<F extends FamiliaDaPeca>(familia: F): PecaDa<F> {
  return PECA_NOVA[familia]
}

/** As peças de uma família, na ordem da lista. */
export function pecasDo<F extends FamiliaDaPeca>(pecas: readonly PecaDaMecanica[] | undefined, familia: F): PecaDa<F>[] {
  return (pecas ?? []).filter((peca): peca is PecaDa<F> => peca.tipo === familia)
}

/**
 * D5: os `modificadores` que a peça Transformação dá ao cartão (a Velocidade é a Agilidade); a última
 * peça vale, como no motor. `null` = a mecânica não tem a peça. Gravados pelo texto gerado (o Salvar do
 * editor), pelo "+ Transformação" e pelo "Pôr em" do catálogo: a forma ligada os aplica, e o app de antes,
 * o site e a Arena já os leem. Rodada 2 (motor-5): `recursoDaChave` troca a chave do status ('vida', 'sp') pelo recurso do
 * sistema (`recursoDaChaveDaPeca`); sem ela, a chave passa igual (a forma nova de partida não mexe em recurso).
 */
export function modificadoresDaPecaDaForma(mecanica: { readonly pecas?: readonly PecaDaMecanica[] }, recursoDaChave: (chave: string) => string = (chave) => chave): Modificador[] | null {
  const forma = pecasDo(mecanica.pecas, 'transformacao').at(-1)
  const chave = (atributo: string): string => recursoDaChave(atributoNoMotor(atributo))
  // M1 (D2): o "multiplica" vai como `vezes` com delta 0 (o app de antes e o site leem 0: a forma fica sem o bônus, nada quebra).
  return forma === undefined ? null : forma.mods.map((mod) => (mod.modo === 'multiplica' ? { atributo: chave(mod.atributo), delta: 0, vezes: mod.valor } : { atributo: chave(mod.atributo), delta: mod.valor }))
}
