/**
 * O PUZZLE DO BARCO: a regra pura (25/12/2026). O que cada obra pede de fábrica, a leitura do que veio do disco, o
 * progresso, o que a jogadora recebe e a hora de resolver. As jogadas moram em `jogadas.ts`; o desenho, no painel.
 */
import { ehRefDeMidia } from '../../lib/midia'
import { CORES_PRONTAS } from '../../lib/mobilia/pinturaDoObjeto'
import {
  AVARIAS_DO_BARCO,
  DESENHOS_DO_BARCO,
  MATERIAIS_DO_BARCO,
  MATERIAIS_POR_OBRA_MAX,
  MELHORIAS_DO_BARCO,
  MODOS_DO_BARCO,
  NOME_DA_PECA_MAX,
  QUANTIDADE_DO_MATERIAL_MAX,
  VALOR_DA_MELHORIA_MAX,
  type AvariaDoBarco,
  type AvariaDoPuzzle,
  type BarcoDoPuzzle,
  type BarcoNaVista,
  type BarcoNoProgresso,
  type DesenhoDoBarco,
  type MaterialDaObra,
  type MaterialDoBarco,
  type MaterialNaVista,
  type MelhoriaDoBarco,
  type MelhoriaDoPuzzle,
  type ModoDoBarco,
  type ObraDoBarco,
  type ObraNaVista,
  type ObraNoProgresso,
  type PecaPosta,
  type ProgressoDoPuzzle,
  type Puzzle,
} from '../tipos'
import { idDaPeca } from '../doMotor/idDaPeca'
import { embaralhar, sorteioDaSemente } from '../olhares/olhares'

export const NOME_DO_BARCO = 'Barco no estaleiro'

/**
 * O tipo aparece no editor? Ligado em 25/12/2026, com a jornada do mestre e das duas jogadoras inteira. Desligar só tira
 * o tipo da lista de quem está começando um novo: o puzzle já salvo abre, joga e se edita do mesmo jeito.
 */
export const BARCO_NO_EDITOR = true

export const NOME_DO_DESENHO: Readonly<Record<DesenhoDoBarco, string>> = { bote: 'Bote', pesca: 'Barco de pesca', navio: 'Navio de três mastros' }

export const NOME_DO_MODO_DO_BARCO: Readonly<Record<ModoDoBarco, string>> = { reparar: 'Reparar', melhorar: 'Melhorar' }

export const NOME_DA_OBRA: Readonly<Record<ObraDoBarco, string>> = {
  casco: 'Buraco no casco',
  conves: 'Convés quebrado',
  vela: 'Vela rasgada',
  mastro: 'Mastro partido',
  leme: 'Leme solto',
  amarras: 'Amarras cortadas',
  reforco: 'Casco reforçado',
  velaMaior: 'Vela maior',
  remos: 'Remos',
  porao: 'Porão',
  cabine: 'Cabine',
  canhao: 'Canhão no convés',
  lanterna: 'Lanterna de proa',
  figura: 'Figura de proa',
}

/** O lugar do barco, para quem examina: não diz que há algo quebrado ali. */
export const NOME_DO_LUGAR: Readonly<Record<AvariaDoBarco, string>> = { casco: 'o casco', conves: 'o convés', vela: 'a vela', mastro: 'o mastro', leme: 'o leme', amarras: 'as amarras' }

/** O gesto de cada obra: bater em cada ponto, ou passar a mão por eles na ordem. Os pontos moram na geometria. */
export interface GestoDaObra {
  jeito: 'toque' | 'risco'
  passos: number
  /** O botão e o que se lê: "Bata os pregos". */
  pedido: string
  /** O gesto vai e volta: só os pontos desta ida aparecem, para o caminho não virar um novelo. */
  porVez?: number
  /** Os pontos ficam mais juntos que o alcance da mão: só conta o que está mais perto dela, para a ordem valer. */
  soOMaisPerto?: true
}

export const GESTO_DA_OBRA: Readonly<Record<ObraDoBarco, GestoDaObra>> = {
  casco: { jeito: 'toque', passos: 4, pedido: 'Bata os quatro pregos' },
  conves: { jeito: 'risco', passos: 5, pedido: 'Passe o piche na emenda' },
  vela: { jeito: 'risco', passos: 6, pedido: 'Costure o rasgo', soOMaisPerto: true },
  mastro: { jeito: 'risco', passos: 4, pedido: 'Puxe o cabo e levante o mastro' },
  leme: { jeito: 'risco', passos: 3, pedido: 'Leve o leme até as dobradiças' },
  amarras: { jeito: 'risco', passos: 5, pedido: 'Dê a volta no cabeço e aperte o nó' },
  reforco: { jeito: 'toque', passos: 6, pedido: 'Bata os seis rebites' },
  velaMaior: { jeito: 'risco', passos: 7, pedido: 'Puxe a adriça três vezes e dê o nó', porVez: 2 },
  remos: { jeito: 'risco', passos: 8, pedido: 'Corra cada remo para fora do barco', porVez: 2 },
  porao: { jeito: 'risco', passos: 6, pedido: 'Leve a carga do gancho até o porão', porVez: 2 },
  cabine: { jeito: 'toque', passos: 6, pedido: 'Pregue a cabine, de baixo para cima' },
  canhao: { jeito: 'risco', passos: 3, pedido: 'Empurre o canhão até a amurada' },
  lanterna: { jeito: 'risco', passos: 5, pedido: 'Pendure a lanterna na proa e gire o pavio' },
  figura: { jeito: 'risco', passos: 4, pedido: 'Leve a figura até a proa e pregue' },
}

// ------------------------------------------------------------------ os materiais do estaleiro

const NOME_DO_MATERIAL: Readonly<Record<MaterialDoBarco, string>> = { tabua: 'Tábua', prego: 'Prego', corda: 'Corda', lona: 'Lona', piche: 'Piche', ferro: 'Chapa de ferro', vidro: 'Vidro' }

export const DESCRICAO_DO_MATERIAL: Readonly<Record<MaterialDoBarco, string>> = {
  tabua: 'Madeira boa para casco e convés.',
  prego: 'Prego grosso, de estaleiro.',
  corda: 'Um rolo de corda forte.',
  lona: 'Pano de vela, dobrado.',
  piche: 'Um balde de piche: veda a madeira contra a água.',
  ferro: 'Chapa de ferro batido.',
  vidro: 'Uma vidraça com a moldura.',
}

const PREFIXO_DO_ITEM = 'barco-material-'

/** O id fixo do material no acervo: salvar outro puzzle cai no mesmo item. */
export const itemDoMaterial = (material: MaterialDoBarco): string => `${PREFIXO_DO_ITEM}${material}`

export const materialDoItem = (itemId: string): MaterialDoBarco | null => MATERIAIS_DO_BARCO.find((material) => itemDoMaterial(material) === itemId) ?? null

export const materialPronto = (material: MaterialDoBarco, quantidade: number): MaterialDaObra => ({ itemId: itemDoMaterial(material), nome: NOME_DO_MATERIAL[material], quantidade })

const SUGESTAO: Readonly<Record<ObraDoBarco, readonly (readonly [MaterialDoBarco, number])[]>> = {
  casco: [['tabua', 4], ['prego', 6], ['piche', 1]],
  conves: [['tabua', 3], ['piche', 1]],
  vela: [['lona', 2], ['corda', 1]],
  mastro: [['tabua', 2], ['corda', 2]],
  leme: [['ferro', 2], ['prego', 4]],
  amarras: [['corda', 2]],
  reforco: [['ferro', 6], ['prego', 8]],
  velaMaior: [['lona', 4], ['corda', 2]],
  remos: [['tabua', 4], ['corda', 1]],
  porao: [['tabua', 4], ['prego', 4]],
  cabine: [['tabua', 6], ['prego', 6], ['vidro', 2]],
  canhao: [['ferro', 4], ['tabua', 2]],
  lanterna: [['ferro', 1], ['vidro', 1]],
  figura: [['tabua', 2], ['prego', 2]],
}

export const materiaisSugeridos = (obra: ObraDoBarco): MaterialDaObra[] => SUGESTAO[obra].map(([material, quantidade]) => materialPronto(material, quantidade))

export type EfeitoDaMelhoria = 'casas' | 'lugares' | 'luz'
/** Em que a melhoria mexe no barco do mapa; `null` = só enfeita. */
export const EFEITO_DA_MELHORIA: Readonly<Record<MelhoriaDoBarco, EfeitoDaMelhoria | null>> = { reforco: null, velaMaior: 'casas', remos: 'casas', porao: 'lugares', cabine: 'lugares', canhao: null, lanterna: 'luz', figura: null }
const VALOR_DE_FABRICA: Readonly<Record<MelhoriaDoBarco, number>> = { reforco: 0, velaMaior: 2, remos: 1, porao: 2, cabine: 2, canhao: 0, lanterna: 4, figura: 0 }

/**
 * As que o mestre pode ligar. O canhão fica fora: o que atira no mapa é um objeto parado, que ainda não anda com a ficha
 * do barco, e um canhão só de enfeite prometeria o que não faz. O puzzle já guardado com ele abre igual.
 */
export const MELHORIAS_NO_EDITOR: readonly MelhoriaDoBarco[] = MELHORIAS_DO_BARCO.filter((id) => id !== 'canhao')

const casas = (quantas: number): string => (quantas === 1 ? '1 casa' : `${quantas} casas`)

/** "2 casas a mais no passo"; `null` = a melhoria fica só no desenho. */
export function textoDoEfeito({ id, valor }: Pick<MelhoriaDoPuzzle, 'id' | 'valor'>): string | null {
  const efeito = EFEITO_DA_MELHORIA[id]
  if (efeito === 'casas') return `${casas(valor)} a mais no passo do barco`
  if (efeito === 'lugares') return valor === 1 ? '1 lugar a mais' : `${valor} lugares a mais`
  return efeito === 'luz' ? `acende uma luz de ${casas(valor)} em volta do barco` : null
}

/** A melhoria muda alguma coisa no barco do mapa? A que não muda diz isso em todo lugar onde se escolhe. */
export const soNoDesenho = ({ id, efeito, valor }: Pick<MelhoriaDoPuzzle, 'id' | 'efeito' | 'valor'>): boolean => EFEITO_DA_MELHORIA[id] === null || !efeito || valor === 0

/** Até quanto cada efeito vai: os lugares, o teto de um veículo; o passo e a luz, o que ainda faz sentido num mapa. */
export const VALOR_MAX_DO_EFEITO: Readonly<Record<EfeitoDaMelhoria, number>> = { casas: 20, lugares: 11, luz: 20 }

export const avariaPadrao = (id: AvariaDoBarco, escondida = false): AvariaDoPuzzle => ({ id, materiais: materiaisSugeridos(id), escondida })
export const melhoriaPadrao = (id: MelhoriaDoBarco): MelhoriaDoPuzzle => ({ id, materiais: materiaisSugeridos(id), efeito: EFEITO_DA_MELHORIA[id] !== null, valor: VALOR_DE_FABRICA[id] })

// ------------------------------------------------------------------ as prontas e o gerado

export function barcoPadrao(): BarcoDoPuzzle {
  const [{ corpo, faixa }] = CORES_PRONTAS
  return {
    tipo: 'barco',
    modo: 'reparar',
    barco: 'pesca',
    corpo,
    faixa,
    avarias: [avariaPadrao('casco'), avariaPadrao('vela'), avariaPadrao('amarras')],
    melhorias: [melhoriaPadrao('velaMaior'), melhoriaPadrao('porao'), melhoriaPadrao('lanterna')],
    mostraMateriais: true,
    quantas: 0,
  }
}

export interface BarcoPronto {
  id: string
  nome: string
  modo: ModoDoBarco
  mudar: (barco: BarcoDoPuzzle) => BarcoDoPuzzle
}

export const PRONTOS_DO_BARCO: readonly BarcoPronto[] = [
  { id: 'encalhado', nome: 'Encalhou nas pedras', modo: 'reparar', mudar: (b) => ({ ...b, modo: 'reparar', avarias: [avariaPadrao('casco'), avariaPadrao('leme')] }) },
  { id: 'tempestade', nome: 'Depois da tempestade', modo: 'reparar', mudar: (b) => ({ ...b, modo: 'reparar', avarias: [avariaPadrao('mastro'), avariaPadrao('vela'), avariaPadrao('amarras'), avariaPadrao('conves', true)] }) },
  { id: 'abandonado', nome: 'Barco abandonado', modo: 'reparar', mudar: (b) => ({ ...b, modo: 'reparar', avarias: AVARIAS_DO_BARCO.map((id) => avariaPadrao(id, id === 'leme' || id === 'conves')) }) },
  { id: 'viagem', nome: 'Para uma viagem longa', modo: 'melhorar', mudar: (b) => ({ ...b, modo: 'melhorar', quantas: 0, melhorias: [melhoriaPadrao('velaMaior'), melhoriaPadrao('porao'), melhoriaPadrao('lanterna')] }) },
  { id: 'guerra', nome: 'Pronto para a guerra', modo: 'melhorar', mudar: (b) => ({ ...b, modo: 'melhorar', quantas: 0, melhorias: [melhoriaPadrao('reforco'), melhoriaPadrao('remos'), melhoriaPadrao('figura')] }) },
  { id: 'escolha', nome: 'Escolham duas de seis', modo: 'melhorar', mudar: (b) => ({ ...b, modo: 'melhorar', quantas: 2, melhorias: (['reforco', 'velaMaior', 'remos', 'porao', 'cabine', 'lanterna'] as const).map(melhoriaPadrao) }) },
]

/** O gerado: tantas obras sorteadas, com as quantidades mexidas de leve em volta da sugestão. */
export function gerarBarco(barco: BarcoDoPuzzle, quantas: number, semente: number): BarcoDoPuzzle {
  const sorteio = sorteioDaSemente(semente)
  const mexida = (material: MaterialDaObra): MaterialDaObra => ({ ...material, quantidade: Math.max(1, Math.min(QUANTIDADE_DO_MATERIAL_MAX, material.quantidade + Math.floor(sorteio() * 3) - 1)) })
  if (barco.modo === 'reparar') {
    const ids = embaralhar(AVARIAS_DO_BARCO, sorteio).slice(0, quantas)
    return { ...barco, avarias: ids.map((id) => ({ ...avariaPadrao(id), materiais: materiaisSugeridos(id).map(mexida) })) }
  }
  const ids = embaralhar(MELHORIAS_NO_EDITOR, sorteio).slice(0, quantas)
  return { ...barco, quantas: 0, melhorias: ids.map((id) => ({ ...melhoriaPadrao(id), materiais: materiaisSugeridos(id).map(mexida) })) }
}

// ------------------------------------------------------------------ o que vem do disco

const FORMA_DA_COR = /^#[0-9a-f]{6}$/

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function inteiro(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, Math.round(valor))) : padrao
}

function lerMateriais(valor: unknown, obra: ObraDoBarco): MaterialDaObra[] {
  if (!Array.isArray(valor)) return materiaisSugeridos(obra)
  const lidos: MaterialDaObra[] = []
  for (const bruto of valor) {
    if (!isRecord(bruto) || typeof bruto.itemId !== 'string' || bruto.itemId === '' || bruto.itemId.length > 128 || typeof bruto.nome !== 'string') continue
    // O mesmo item duas vezes na mesma obra seria uma conta em dois lugares.
    if (lidos.some((material) => material.itemId === bruto.itemId)) continue
    lidos.push({ itemId: bruto.itemId, nome: bruto.nome.slice(0, NOME_DA_PECA_MAX), quantidade: inteiro(bruto.quantidade, 1, QUANTIDADE_DO_MATERIAL_MAX, 1), ...(ehRefDeMidia(bruto.imagem) ? { imagem: bruto.imagem } : {}) })
  }
  return lidos.slice(0, MATERIAIS_POR_OBRA_MAX)
}

/** Uma de cada, na ordem guardada; o que não se conhece sai. */
function lerObras<Id extends ObraDoBarco, Obra extends { id: Id }>(valor: unknown, ids: readonly Id[], ler: (id: Id, bruto: Record<string, unknown>) => Obra): Obra[] {
  if (!Array.isArray(valor)) return []
  const lidas: Obra[] = []
  for (const bruto of valor) {
    if (!isRecord(bruto)) continue
    const id = ids.find((nome) => nome === bruto.id)
    if (id !== undefined && !lidas.some((obra) => obra.id === id)) lidas.push(ler(id, bruto))
  }
  return lidas
}

/** O `futuro` como vem do arquivo: entrada hostil. Campo torto vira o de fábrica. */
export function lerBarco(valor: Record<string, unknown>): BarcoDoPuzzle {
  const padrao = barcoPadrao()
  const avarias = lerObras(valor.avarias, AVARIAS_DO_BARCO, (id, bruto) => ({ id, materiais: lerMateriais(bruto.materiais, id), escondida: bruto.escondida === true }))
  const melhorias = lerObras(valor.melhorias, MELHORIAS_DO_BARCO, (id, bruto) => ({
    id,
    materiais: lerMateriais(bruto.materiais, id),
    efeito: bruto.efeito === true && EFEITO_DA_MELHORIA[id] !== null,
    valor: inteiro(bruto.valor, 0, VALOR_DA_MELHORIA_MAX, VALOR_DE_FABRICA[id]),
  }))
  const cor = (bruta: unknown, deFabrica: string): string => (typeof bruta === 'string' && FORMA_DA_COR.test(bruta.toLowerCase()) ? bruta.toLowerCase() : deFabrica)
  return {
    tipo: 'barco',
    modo: MODOS_DO_BARCO.find((nome) => nome === valor.modo) ?? padrao.modo,
    barco: DESENHOS_DO_BARCO.find((nome) => nome === valor.barco) ?? padrao.barco,
    corpo: cor(valor.corpo, padrao.corpo),
    faixa: cor(valor.faixa, padrao.faixa),
    avarias: avarias.length === 0 ? padrao.avarias : avarias,
    melhorias: melhorias.length === 0 ? padrao.melhorias : melhorias,
    mostraMateriais: valor.mostraMateriais !== false,
    quantas: inteiro(valor.quantas, 0, MELHORIAS_DO_BARCO.length, 0),
  }
}

/** O que o mestre lê na ficha: "3 consertos, Buraco no casco, Vela rasgada e Amarras cortadas". */
export function textoDoBarco(barco: BarcoDoPuzzle): string {
  const nomes = obrasDoBarco(barco).map((obra) => `${NOME_DA_OBRA[obra.id].toLowerCase()}${ehMelhoria(obra) && soNoDesenho(obra) ? ' (só no desenho)' : ''}`)
  const lista = nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
  const pedidas = quantasPedidas(barco)
  return barco.modo === 'melhorar' && pedidas < nomes.length ? `${pedidas} de: ${lista}` : lista
}

/** Tudo o que o grupo precisa achar, somado: "Tábua 5, Prego 8". */
export function textoDosMateriais(barco: BarcoDoPuzzle): string {
  const materiais = materiaisDoPuzzle(barco)
  return materiais.length === 0 ? 'Nenhum: só o gesto' : materiais.map(({ nome, quantidade }) => `${nome} ${quantidade}`).join(', ')
}

export function barcoDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): BarcoDoPuzzle | null {
  return puzzle.futuro?.tipo === 'barco' ? lerBarco({ ...puzzle.futuro }) : null
}

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** "Tábua ×4 e Corda": o material que volta à mochila, no cartão do fim, no recado e no aviso do mestre. */
export const listaDeMateriais = (itens: readonly { nome: string; quantidade: number }[]): string => juntar.format(itens.map(({ nome, quantidade }) => (quantidade > 1 ? `${nome} ×${quantidade}` : nome)))

// ------------------------------------------------------------------ as obras e o progresso

export type ObraDaLista = AvariaDoPuzzle | MelhoriaDoPuzzle

const ehMelhoria = (obra: ObraDaLista): obra is MelhoriaDoPuzzle => 'efeito' in obra

export const obrasDoBarco = (barco: BarcoDoPuzzle): readonly ObraDaLista[] => (barco.modo === 'reparar' ? barco.avarias : barco.melhorias)

/** Quantas obras terminam o puzzle. */
export function quantasPedidas(barco: BarcoDoPuzzle): number {
  const total = obrasDoBarco(barco).length
  return barco.modo === 'reparar' || barco.quantas === 0 ? total : Math.min(barco.quantas, total)
}

export const comecoDoBarco = (): BarcoNoProgresso => ({ obras: [], olhadas: [], ultima: null })

export const barcoNoProgresso = (progresso: Pick<ProgressoDoPuzzle, 'barco'>): BarcoNoProgresso => progresso.barco ?? comecoDoBarco()

export function obraNoProgresso(estado: BarcoNoProgresso, id: ObraDoBarco): ObraNoProgresso {
  return estado.obras.find((obra) => obra.id === id) ?? { id, postos: [], passos: 0, pronta: null }
}

export function postoDe(obra: ObraNoProgresso, material: MaterialDaObra): number {
  return obra.postos.reduce((soma, posto) => soma + (idDaPeca(posto.vaga) === material.itemId ? posto.quantos : 0), 0)
}

export const materiaisCompletos = (lista: ObraDaLista, obra: ObraNoProgresso): boolean => lista.materiais.every((material) => postoDe(obra, material) >= material.quantidade)

/** O grupo conhece esta obra? A avaria escondida, só depois de alguém examinar o lugar dela. */
export const conhecida = (estado: BarcoNoProgresso, obra: ObraDaLista): boolean => !('escondida' in obra) || !obra.escondida || estado.olhadas.includes(obra.id)

const temEscondida = (barco: BarcoDoPuzzle): boolean => barco.modo === 'reparar' && barco.avarias.some((avaria) => avaria.escondida)

/** Os lugares que dá para examinar: todos os que ninguém olhou e onde não há avaria à vista. Vale o mesmo com ou sem avaria ali. */
export function porOlhar(barco: BarcoDoPuzzle, estado: BarcoNoProgresso): AvariaDoBarco[] {
  if (!temEscondida(barco)) return []
  return AVARIAS_DO_BARCO.filter((lugar) => !estado.olhadas.includes(lugar) && !barco.avarias.some((avaria) => avaria.id === lugar && !avaria.escondida))
}

export const prontasDoBarco = (barco: BarcoDoPuzzle, estado: BarcoNoProgresso): number => obrasDoBarco(barco).filter((obra) => obraNoProgresso(estado, obra.id).pronta !== null).length

export const barcoPronto = (barco: BarcoDoPuzzle, estado: BarcoNoProgresso): boolean => prontasDoBarco(barco, estado) >= quantasPedidas(barco)

/** Cada unidade posta, com quem a pôs: é o que volta às mochilas quando o mestre zera. */
export const materiaisPostos = (estado: BarcoNoProgresso | undefined): PecaPosta[] => (estado?.obras ?? []).flatMap((obra) => obra.postos.flatMap(({ vaga, por, quantos }) => Array.from({ length: quantos }, () => ({ vaga, por }))))

/** "Ver resolvido", no editor: as obras que terminam o puzzle, prontas. */
export function barcoFeito(barco: BarcoDoPuzzle): BarcoNoProgresso {
  const ninguem = { tokenId: '', personagemId: null, nome: '' }
  return {
    obras: obrasDoBarco(barco)
      .slice(0, quantasPedidas(barco))
      .map(({ id }) => ({ id, postos: [], passos: GESTO_DA_OBRA[id].passos, pronta: ninguem })),
    olhadas: [...AVARIAS_DO_BARCO],
    ultima: null,
  }
}

// ------------------------------------------------------------------ o que a jogadora recebe

function materialNaVista(barco: BarcoDoPuzzle, obra: ObraNoProgresso, material: MaterialDaObra): MaterialNaVista {
  const posto = postoDe(obra, material)
  // Pronta, a obra não tem mais o que esconder.
  if (!barco.mostraMateriais && posto === 0 && obra.pronta === null) return { nome: null, arte: null, quantidade: null, posto: 0 }
  return { nome: material.nome, arte: materialDoItem(material.itemId), quantidade: material.quantidade, posto, ...(material.imagem === undefined ? {} : { imagem: material.imagem }) }
}

export function barcoNaVista(barco: BarcoDoPuzzle, progresso: Pick<ProgressoDoPuzzle, 'barco' | 'resolvido'>): BarcoNaVista {
  const estado = barcoNoProgresso(progresso)
  const obras: ObraNaVista[] = obrasDoBarco(barco)
    .filter((obra) => conhecida(estado, obra))
    .map((obra) => {
      const feita = obraNoProgresso(estado, obra.id)
      return { id: obra.id, materiais: obra.materiais.map((material) => materialNaVista(barco, feita, material)), passos: feita.passos, ...(feita.pronta === null ? {} : { por: feita.pronta.nome }), ...(ehMelhoria(obra) && soNoDesenho(obra) ? { soNoDesenho: true as const } : {}) }
    })
  const vista: BarcoNaVista = { modo: barco.modo, barco: barco.barco, corpo: barco.corpo, faixa: barco.faixa, obras, quantas: barco.modo === 'reparar' ? 0 : quantasPedidas(barco), ultima: estado.ultima === null ? null : { ...estado.ultima, por: estado.ultima.por.nome } }
  if (temEscondida(barco)) {
    vista.porOlhar = porOlhar(barco, estado)
    if (progresso.resolvido === null && obras.every((obra) => obra.por !== undefined)) vista.aindaFalta = true
  }
  return vista
}

// ------------------------------------------------------------------ para o mestre

/** O que falta para o puzzle dar para resolver; vazio = pronto. */
export function avisosDoBarco(barco: BarcoDoPuzzle): string[] {
  const avisos: string[] = []
  for (const obra of obrasDoBarco(barco)) if (obra.materiais.length === 0) avisos.push(`${NOME_DA_OBRA[obra.id]} não pede nenhum material: o grupo só faz o gesto.`)
  if (barco.modo === 'reparar' && barco.avarias.every((avaria) => avaria.escondida)) avisos.push('Todas as avarias estão escondidas: quem abrir vê um barco inteiro.')
  return avisos
}

/** A conta dos materiais do puzzle inteiro, para o mestre espalhar pelo mapa: "Tábua 7, Prego 6". */
export function materiaisDoPuzzle(barco: BarcoDoPuzzle): MaterialDaObra[] {
  const soma = new Map<string, MaterialDaObra>()
  for (const obra of obrasDoBarco(barco)) for (const material of obra.materiais) soma.set(material.itemId, { ...material, quantidade: material.quantidade + (soma.get(material.itemId)?.quantidade ?? 0) })
  return [...soma.values()]
}
