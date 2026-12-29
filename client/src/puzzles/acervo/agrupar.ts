import { idDoItemDaPeca, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { desafiosDo } from '../../lib/desafios'
import { normalizeForSearch } from '../../lib/mapObjects'
import { IDS_DAS_PECAS_DESENHADAS } from '../arte/pecas'
import { camadasDoPuzzle, camadasPadrao, descricaoDaLamina, idDoItemDaLamina, marcasDas, NOME_DA_FIGURA, NOME_DA_MARCA, NOME_DO_MATERIAL_DAS_CAMADAS, puzzleDasCamadas, quantasLaminas } from '../camadas/camadas'
import { deslizantesPadrao, encaixeDaPecaQueFalta } from '../deslizantes/deslizantes'
import { NOME_DO_MODELO, PECAS_DESENHADAS, puzzleDoModelo } from '../padroes'
import { encaixesDoRelevo, ordemDasPlacas, puzzleDoRelevo, visualDoRelevo } from '../relevo/relevo'
import {
  CATEGORIA_DA_PECA_DE_PUZZLE,
  CENAS_DO_RELEVO,
  FIGURAS_DAS_DESLIZANTES,
  LACUNAS_DO_RELEVO_MAX,
  LACUNAS_DO_RELEVO_MIN,
  LADO_DAS_DESLIZANTES_PADRAO,
  MATERIAIS_DAS_CAMADAS,
  MODELOS_DO_PUZZLE,
  type FiguraDasCamadas,
  type IdDaPecaDesenhada,
  type MaterialDasCamadas,
  type ModeloDePuzzle,
  type Puzzle,
} from '../tipos'
import { jogoEmUso } from './limpar'
import { lugaresDasPecas, quantasNaMesa, type FichaComMochila, type LugarDaPeca, type LugaresDasPecas, type MapaDosPuzzles } from './ondeEsta'
import { conjuntoDaOrigem, grupoDaDesenhada, grupoDaPecaAvulsa, GRUPOS_DE_PECAS, nomeDoConjunto, nomeDoPainel, nomeDoTabuleiro, NOME_DO_GRUPO_DE_PECAS, origemDaPeca, type IdDoGrupoDePecas, type OrigemDaPeca } from './origem'
import { pecasDoPuzzle, type PecaPedida } from './pecasDoPuzzle'

/**
 * OS PUZZLES DO ACERVO (pedido do dono de 26/12/2026: "as peças do puzzles são tantas que eu fico perdido"): junta as
 * peças de cada puzzle num cartão só. Nada disto se grava: o agrupamento sai do id de cada item (`origem.ts`) e dos
 * puzzles que já estão nos mapas e em Meus puzzles. Todo item de puzzle cai em pelo menos um lugar, e o que sumiu do
 * acervo aparece como falta. Puro.
 */

export interface PecaNoAcervo {
  itemId: string
  /** O nome do item, como o mestre deixou; sem o item, o de fábrica. */
  nome: string
  /** `null` = não está no acervo (nunca entrou, ou foi apagada). */
  item: ItemDoCatalogo | null
  /** Sem item no acervo e feita só para o mapa: quem a tem é o objeto do mapa, com o nome e a imagem de lá. */
  soNoMapa: boolean
  imagem: string | null
  /** Quantas o puzzle pede. */
  pedidas: number
  lugares: readonly LugarDaPeca[]
}

/**
 * `montado`: está num mapa. `modelo`: só em Meus puzzles. `orfao`: as peças existem, e o puzzle delas não está em lugar
 * nenhum. `pronto`: arte do programa que nenhum puzzle do mestre usa.
 */
export type TipoDoCartao = 'montado' | 'modelo' | 'orfao' | 'pronto'

/** Um lugar onde o puzzle está; `desafio` = o id dele naquele mapa. */
export interface MapaDoCartao {
  id: string
  nome: string
  aqui: boolean
  naMesa: boolean
  desafio: string
}

export interface CartaoDoPuzzle {
  id: string
  tipo: TipoDoCartao
  nome: string
  /** De onde sai a imagem inteira; `null` = não dá para saber (a tela mostra as peças juntas). */
  arte: Puzzle | null
  modeloId: string | null
  mapas: readonly MapaDoCartao[]
  pecas: readonly PecaNoAcervo[]
  /** Da mesma arte, mas este puzzle não pede (as outras placas do painel). */
  outras: readonly PecaNoAcervo[]
  /** Encaixes em que o mestre ainda não escolheu a peça. */
  semEscolha: number
  /** A posição, no acervo, da peça que entrou por último; -1 = nenhuma entrou. */
  recente: number
  /**
   * Só no cartão de uma figura: os jogos de lâminas dela, o que está em uso primeiro. O de um puzzle do mestre é o próprio
   * cartão dele, que continua na lista; `pecas` tem só as dos que nenhum puzzle usa.
   */
  jogos?: readonly CartaoDoPuzzle[]
  /** O que distingue este jogo dos outros da mesma figura: "3 lâminas: lua, coroa e sol". */
  jogo?: string
}

export interface GrupoDePecas {
  id: IdDoGrupoDePecas
  nome: string
  pecas: readonly PecaNoAcervo[]
  /** Os desenhos do programa que ainda não viraram item. */
  desenhos: readonly IdDaPecaDesenhada[]
}

export interface PuzzlesDoAcervo {
  montados: readonly CartaoDoPuzzle[]
  /** Os que não pedem peça solta (rodas, xadrez, luzes…). */
  semPeca: readonly CartaoDoPuzzle[]
  orfaos: readonly CartaoDoPuzzle[]
  prontos: readonly CartaoDoPuzzle[]
  grupos: readonly GrupoDePecas[]
  /** Quantos itens do acervo são peça de puzzle. */
  quantasPecas: number
}

export interface EntradaDosPuzzles {
  itens: readonly ItemDoCatalogo[]
  /** A pasta "Peça de puzzle" do acervo, se há uma. */
  pastaDasPecas: string | undefined
  mapas: readonly MapaDosPuzzles[]
  fichas: readonly FichaComMochila[]
  modelos: readonly ModeloDePuzzle[]
  /** A figura reconhecida pela imagem das lâminas, por conjunto (`reconhecer.ts`): `null` = olhou e não deu para dizer; ausente = ninguém olhou ainda. */
  figuras?: ReadonlyMap<string, FiguraDasCamadas | null>
}

const semCaixa = (texto: string): string => texto.toLocaleLowerCase('pt-BR')

/** É peça de puzzle: pelo id, pela categoria ou por morar na pasta das peças (o que o mestre pôs lá). */
export function ehPecaDePuzzle(item: Pick<ItemDoCatalogo, 'id' | 'categoria' | 'pasta'>, pastaDasPecas: string | undefined): boolean {
  return origemDaPeca(item.id) !== null || semCaixa(item.categoria) === semCaixa(CATEGORIA_DA_PECA_DE_PUZZLE) || (pastaDasPecas !== undefined && item.pasta === pastaDasPecas)
}

// ------------------------------------------------------------------ os puzzles prontos do programa

/** As peças desenhadas pelo id que elas têm (ou terão) no acervo. */
const DESENHADAS_LIGADAS: Readonly<Partial<Record<IdDaPecaDesenhada, string>>> = Object.fromEntries(IDS_DAS_PECAS_DESENHADAS.map((peca) => [peca, idDoItemDaPeca(peca)]))
const FIGURAS_DE_FABRICA: readonly Exclude<FiguraDasCamadas, 'codigo' | 'imagem'>[] = ['farol', 'rosa', 'chave', 'mariposa']

function tabuleiroPronto(figura: Parameters<typeof nomeDoTabuleiro>[0], material: Parameters<typeof nomeDoTabuleiro>[1], lado: number): Puzzle {
  // Embaralho fixo: o cartão é o mesmo a cada vez que a aba abre.
  const deslizantes = { ...deslizantesPadrao(1), figura, material, lado, alvo: lado * lado - 1, pecaFora: true as const }
  return { ...puzzleDoModelo('fonte'), nome: nomeDoTabuleiro(figura, material), futuro: deslizantes, encaixes: [encaixeDaPecaQueFalta(deslizantes)], troca: null }
}

function mesaPronta(figura: FiguraDasCamadas, material: MaterialDasCamadas, quantas?: number): Puzzle {
  return { ...puzzleDasCamadas(puzzleDoModelo('fonte'), { ...camadasPadrao(), figura, material }, quantas), nome: nomeDaMesa(figura, material) }
}

function nomeDaMesa(figura: FiguraDasCamadas, material: MaterialDasCamadas): string {
  return `Mesa de luz: ${NOME_DA_FIGURA[figura]}, ${semCaixa(NOME_DO_MATERIAL_DAS_CAMADAS[material])}`
}

interface Pronto {
  id: string
  nome: string
  puzzle: Puzzle
  conjunto: string | null
}

let mesasProntas: readonly Pronto[] | null = null
let modelosProntos: readonly Pronto[] | null = null

/** As quatro figuras da mesa de luz, no corte de fábrica: o mesmo corte sempre, e por isso as mesmas lâminas. */
function asMesasProntas(): readonly Pronto[] {
  mesasProntas ??= FIGURAS_DE_FABRICA.map((figura) => {
    const puzzle = mesaPronta(figura, 'vidro')
    return { id: `pronto-mesa-${figura}`, nome: puzzle.nome, puzzle, conjunto: conjuntoDasCamadas(puzzle) }
  })
  return mesasProntas
}

function osModelosProntos(): readonly Pronto[] {
  modelosProntos ??= MODELOS_DO_PUZZLE.map((modelo) => ({ id: `pronto-modelo-${modelo}`, nome: NOME_DO_MODELO[modelo], puzzle: puzzleDoModelo(modelo, DESENHADAS_LIGADAS), conjunto: null })).filter(({ puzzle }) => pecasDoPuzzle(puzzle).pecas.length > 0)
  return modelosProntos
}

function conjuntoDasCamadas(puzzle: Puzzle): string | null {
  const camadas = camadasDoPuzzle(puzzle)
  if (camadas === null) return null
  const quantas = quantasLaminas(puzzle)
  return conjuntoDaOrigem(origemDaPeca(idDoItemDaLamina(camadas, quantas, marcasDas(camadas, quantas)[0])))
}

// ------------------------------------------------------------------ juntar

interface Achado {
  puzzle: Puzzle
  nome: string
  pedidas: readonly PecaPedida[]
  semEscolha: number
  modeloId: string | null
  mapas: MapaDoCartao[]
}

/** Os puzzles dos mapas. O mesmo puzzle em cópias do mapa é um cartão só, com os lugares todos; dois no mesmo mapa são dois. */
function puzzlesDosMapas(mapas: readonly MapaDosPuzzles[]): Map<string, Achado> {
  const achados = new Map<string, Achado>()
  for (const mapa of mapas) {
    const vistosAqui = new Map<string, number>()
    for (const desafio of desafiosDo(mapa.map)) {
      if (desafio.minigame.jogo !== 'puzzle') continue
      const { puzzle, modeloId } = desafio.minigame
      const { pecas, semEscolha } = pecasDoPuzzle(puzzle)
      const nome = desafio.nomeProprio === true || puzzle.nome.trim() === '' ? desafio.nome : puzzle.nome
      const chave = JSON.stringify([nome, puzzle.visual, puzzle.futuro?.tipo ?? '', pecas.map((peca) => peca.itemId)])
      const vez = vistosAqui.get(chave) ?? 0
      vistosAqui.set(chave, vez + 1)
      const lugar = { id: mapa.id, nome: mapa.nome, aqui: mapa.aqui, naMesa: mapa.naMesa, desafio: desafio.id }
      const antes = achados.get(`${chave}|${vez}`)
      if (antes === undefined) achados.set(`${chave}|${vez}`, { puzzle, nome, pedidas: pecas, semEscolha, modeloId, mapas: [lugar] })
      else antes.mapas.push(lugar)
    }
  }
  return achados
}

/** Dá a cada nome repetido um número ("Mesa de luz de 4 lâminas (2)"): dois cartões iguais não se distinguem. */
function semNomeRepetido(cartoes: readonly CartaoDoPuzzle[]): CartaoDoPuzzle[] {
  const vezes = new Map<string, number>()
  return cartoes.map((cartao) => {
    const vez = (vezes.get(cartao.nome) ?? 0) + 1
    vezes.set(cartao.nome, vez)
    return vez === 1 ? cartao : { ...cartao, nome: `${cartao.nome} (${vez})` }
  })
}

// ------------------------------------------------------------------ os jogos da mesma figura

const POR_OLHAR = 'por-olhar'

/** "3 lâminas: lua, coroa e sol": as marcas são as que o nome de cada peça traz. */
function nomeDoJogo(pecas: readonly { itemId: string }[]): string | undefined {
  const laminas = pecas.flatMap(({ itemId }) => {
    const origem = origemDaPeca(itemId)
    return origem?.tipo === 'lamina' ? [origem] : []
  })
  if (laminas.length === 0) return undefined
  const marcas = laminas.map(({ marca }) => semCaixa(NOME_DA_MARCA[marca]))
  const quantas = laminas.length < laminas[0].quantas ? `${laminas.length} de ${laminas[0].quantas} lâminas` : `${laminas.length} lâminas`
  return `${quantas}: ${marcas.length === 1 ? marcas[0] : `${marcas.slice(0, -1).join(', ')} e ${marcas[marcas.length - 1]}`}`
}

/** O cartão da figura: um só, por mais jogos de lâminas que ela tenha (nove cartões iguais não dizem nada). */
function cartaoDaFigura(figura: FiguraDasCamadas | typeof POR_OLHAR, semPuzzle: readonly CartaoDoPuzzle[], doMestre: readonly CartaoDoPuzzle[]): CartaoDoPuzzle {
  const posicao = (jogo: CartaoDoPuzzle) => (jogo.tipo !== 'orfao' ? distancia(jogo) : jogoEmUso(jogo) ? 4 : 5)
  const vezes = new Map<string, number>()
  const jogos = [...doMestre, ...semPuzzle]
    .sort((a, b) => posicao(a) - posicao(b))
    .map((jogo) => {
      const nome = nomeDoJogo(jogo.pecas) ?? ''
      const vez = (vezes.get(nome) ?? 0) + 1
      vezes.set(nome, vez)
      return { ...jogo, jogo: vez === 1 ? nome : `${nome} (${vez})` }
    })
  return {
    ...semPuzzle[0],
    id: `mesas-${figura}`,
    nome: figura === POR_OLHAR ? 'Mesas de luz' : `Mesa de luz: ${NOME_DA_FIGURA[figura]}`,
    pecas: semPuzzle.flatMap(({ pecas }) => pecas),
    recente: Math.max(...semPuzzle.map(({ recente }) => recente)),
    jogos,
  }
}

/** O material das lâminas, pela descrição de fábrica do item; `null` = o mestre trocou todas. */
export function materialDasLaminas(itens: readonly ItemDoCatalogo[]): MaterialDasCamadas | null {
  return MATERIAIS_DAS_CAMADAS.find((material) => itens.some((item) => item.descricao === descricaoDaLamina({ material }))) ?? null
}

export function puzzlesDoAcervo({ itens, pastaDasPecas, mapas, fichas, modelos, figuras }: EntradaDosPuzzles): PuzzlesDoAcervo {
  const lugares = lugaresDasPecas(mapas, fichas)
  const porId = new Map(itens.map((item, i) => [item.id, { item, i }]))
  const naPeca = (itemId: string, nome: string, pedidas: number): PecaNoAcervo => peca(itemId, nome, pedidas, porId.get(itemId)?.item ?? null, lugares)
  const doItem = (item: ItemDoCatalogo): PecaNoAcervo => peca(item.id, item.nome, 1, item, lugares)
  const recenteDe = (pecas: readonly { itemId: string }[]): number => pecas.reduce((maior, { itemId }) => Math.max(maior, porId.get(itemId)?.i ?? -1), -1)

  const dePuzzle = itens.filter((item) => ehPecaDePuzzle(item, pastaDasPecas))
  /** Os itens de cada conjunto (placas do mesmo painel, lâminas da mesma mesa). */
  const doConjunto = new Map<string, { origem: OrigemDaPeca; itens: ItemDoCatalogo[] }>()
  for (const item of dePuzzle) {
    const origem = origemDaPeca(item.id)
    const conjunto = conjuntoDaOrigem(origem)
    if (origem === null || conjunto === null) continue
    const lista = doConjunto.get(conjunto)
    if (lista === undefined) doConjunto.set(conjunto, { origem, itens: [item] })
    else lista.itens.push(item)
  }

  /** O conjunto já tem dono: as peças dele que sobram vão no primeiro cartão que o usa. */
  const comDono = new Set<string>()
  const cartao = (base: Pick<CartaoDoPuzzle, 'id' | 'tipo' | 'nome' | 'arte' | 'modeloId' | 'mapas' | 'semEscolha'>, pedidas: readonly PecaPedida[]): CartaoDoPuzzle => {
    const pecas = pedidas.map((pedida) => naPeca(pedida.itemId, pedida.nome, pedida.quantas))
    const pedidasAqui = new Set(pedidas.map((pedida) => pedida.itemId))
    const novos = [...new Set(pedidas.map((pedida) => conjuntoDaOrigem(origemDaPeca(pedida.itemId))))].filter((conjunto): conjunto is string => conjunto !== null && !comDono.has(conjunto))
    for (const conjunto of novos) comDono.add(conjunto)
    const outras = novos.flatMap((conjunto) => doConjunto.get(conjunto)?.itens ?? []).filter((item) => !pedidasAqui.has(item.id)).map(doItem)
    return { ...base, pecas, outras, recente: recenteDe([...pecas, ...outras]) }
  }

  const usados = new Set<string>()
  const montados = [...puzzlesDosMapas(mapas)].map(([chave, achado]) => {
    if (achado.modeloId !== null) usados.add(achado.modeloId)
    return cartao({ id: `puzzle-${chave}`, tipo: 'montado', nome: achado.nome, arte: achado.puzzle, modeloId: modelos.some((modelo) => modelo.id === achado.modeloId) ? achado.modeloId : null, mapas: achado.mapas, semEscolha: achado.semEscolha }, achado.pedidas)
  })
  for (const modelo of modelos) {
    if (usados.has(modelo.id)) continue
    const { pecas, semEscolha } = pecasDoPuzzle(modelo.puzzle)
    montados.push(cartao({ id: `modelo-${modelo.id}`, tipo: 'modelo', nome: modelo.puzzle.nome, arte: modelo.puzzle, modeloId: modelo.id, mapas: [], semEscolha }, pecas))
  }

  // A sobra das placas que dois puzzles dividem não pode repetir a que o outro pede.
  const pedidasPorAlguem = new Set(montados.flatMap((feito) => feito.pecas.map(({ itemId }) => itemId)))
  const semSobraPedida = montados.map((feito) => (feito.outras.some(({ itemId }) => pedidasPorAlguem.has(itemId)) ? { ...feito, outras: feito.outras.filter(({ itemId }) => !pedidasPorAlguem.has(itemId)) } : feito))

  const solto = { modeloId: null, mapas: [], semEscolha: 0 }
  const orfaos: CartaoDoPuzzle[] = []
  /** Os jogos de lâminas sem puzzle, por figura. As que ninguém olhou ainda ficam juntas, para a lista não abrir com nove cartões e encolher para um. */
  const porFigura = new Map<FiguraDasCamadas | typeof POR_OLHAR, CartaoDoPuzzle[]>()
  const prontos: CartaoDoPuzzle[] = []
  const pronto = ({ id, nome, puzzle }: Pronto) => prontos.push(cartao({ ...solto, id, tipo: 'pronto', nome, arte: puzzle }, pecasDoPuzzle(puzzle).pecas))
  const conjuntosDasMesas = new Set(asMesasProntas().map(({ conjunto }) => conjunto))
  for (const [conjunto, { origem, itens: doMesmo }] of doConjunto) {
    if (comDono.has(conjunto) || conjuntosDasMesas.has(conjunto)) continue
    const nome = nomeDoConjunto(origem) ?? ''
    if (origem.tipo === 'placa' && origem.cena !== null && origem.metal !== null) pronto({ id: conjunto, nome, puzzle: painelComAsPlacas(origem.cena, origem.metal, doMesmo), conjunto })
    else if (origem.tipo === 'deslizante' && origem.figura !== 'imagem') pronto({ id: conjunto, nome, puzzle: tabuleiroPronto(origem.figura, origem.material, origem.lado), conjunto })
    else {
      const figura = origem.tipo === 'lamina' ? (figuras?.get(conjunto) ?? (figuras?.has(conjunto) === true ? null : POR_OLHAR)) : null
      const material = materialDasLaminas(doMesmo) ?? 'vidro'
      const mesa = origem.tipo === 'lamina' && figura !== null && figura !== POR_OLHAR ? { nome: nomeDaMesa(figura, material), arte: mesaPronta(figura, material, origem.quantas) } : { nome, arte: null }
      const pecas = doMesmo.map(doItem)
      comDono.add(conjunto)
      const orfao: CartaoDoPuzzle = { ...solto, id: conjunto, tipo: 'orfao', ...mesa, pecas, outras: [], recente: recenteDe(pecas) }
      if (figura === null) orfaos.push(orfao)
      else porFigura.set(figura, [...(porFigura.get(figura) ?? []), orfao])
    }
  }
  for (const [figura, semPuzzle] of porFigura) {
    const doMestre = semSobraPedida.filter(({ arte, pecas }) => arte !== null && camadasDoPuzzle(arte)?.figura === figura && nomeDoJogo(pecas) !== undefined)
    orfaos.push(semPuzzle.length + doMestre.length === 1 ? semPuzzle[0] : cartaoDaFigura(figura, semPuzzle, doMestre))
  }
  // As artes do programa que nem peça no acervo têm: por último, uma de cada.
  const temConjunto = (comeco: string) => [...comDono].some((conjunto) => conjunto.startsWith(comeco))
  for (const cena of CENAS_DO_RELEVO) if (!temConjunto(`item_placa_${cena}_`)) pronto({ id: `pronto-painel-${cena}`, nome: nomeDoPainel(cena, 'bronze'), puzzle: puzzleDoRelevo(visualDoRelevo(cena)), conjunto: null })
  for (const mesa of asMesasProntas()) if (mesa.conjunto !== null && !comDono.has(mesa.conjunto)) pronto(mesa)
  for (const figura of FIGURAS_DAS_DESLIZANTES) if (figura !== 'imagem' && !temConjunto(`item_deslizante_${figura}_`)) pronto({ id: `pronto-tabuleiro-${figura}`, nome: nomeDoTabuleiro(figura, 'madeira'), puzzle: tabuleiroPronto(figura, 'madeira', LADO_DAS_DESLIZANTES_PADRAO), conjunto: null })
  const modelosEmUso = new Set(montados.flatMap(({ arte }) => (arte?.visual.tipo === 'modelo' && arte.futuro === undefined ? [arte.visual.modelo] : [])))
  for (const modelo of osModelosProntos()) if (modelo.puzzle.visual.tipo !== 'modelo' || !modelosEmUso.has(modelo.puzzle.visual.modelo)) pronto(modelo)

  return {
    montados: semNomeRepetido(semSobraPedida.filter((feito) => feito.pecas.length > 0 || feito.semEscolha > 0)),
    semPeca: semNomeRepetido(semSobraPedida.filter((feito) => feito.pecas.length === 0 && feito.semEscolha === 0)),
    orfaos: semNomeRepetido(orfaos),
    prontos: [...prontos].sort((a, b) => Number(b.recente >= 0) - Number(a.recente >= 0)),
    grupos: gruposDasAvulsas(dePuzzle, porId, doItem),
    quantasPecas: dePuzzle.length,
  }
}

function peca(itemId: string, nome: string, pedidas: number, item: ItemDoCatalogo | null, lugares: LugaresDasPecas): PecaNoAcervo {
  const onde = lugares.get(itemId) ?? []
  // A do programa sabe voltar ao acervo (`origemDaPeca`): essa, fora dele, foi apagada, e não feita para o mapa.
  const copia = item === null && origemDaPeca(itemId) === null ? onde.find((lugar) => lugar.copia !== undefined)?.copia : undefined
  return { itemId, nome: item?.nome ?? copia?.nome ?? nome, item, soNoMapa: copia !== undefined, imagem: item?.imagem ?? copia?.imagem ?? null, pedidas, lugares: onde }
}

/** O painel pronto pede as placas que o acervo já tem (até o teto), da que mais importa para a que menos; com menos de três, as de fábrica. */
function painelComAsPlacas(cena: (typeof CENAS_DO_RELEVO)[number], metal: Parameters<typeof visualDoRelevo>[1], itens: readonly ItemDoCatalogo[]): Puzzle {
  const visual = visualDoRelevo(cena, metal)
  const noAcervo = new Set(itens.flatMap((item) => { const origem = origemDaPeca(item.id); return origem?.tipo === 'placa' ? [origem.placa] : [] }))
  const placas = ordemDasPlacas(cena).filter((placa) => noAcervo.has(placa)).slice(0, LACUNAS_DO_RELEVO_MAX)
  const padrao = puzzleDoRelevo(visual)
  return { ...padrao, nome: nomeDoPainel(cena, visual.metal), ...(placas.length < LACUNAS_DO_RELEVO_MIN ? {} : { encaixes: encaixesDoRelevo(visual, placas) }) }
}

/** Apagada uma placa que o painel pronto pede, outra da mesma arte entra no lugar (`painelComAsPlacas`): qual. `null` = nenhuma entra. */
export function placaQueEntra({ tipo, pecas, outras }: Pick<CartaoDoPuzzle, 'tipo' | 'pecas' | 'outras'>, apagada: string): PecaNoAcervo | null {
  const origem = origemDaPeca(apagada)
  if (tipo !== 'pronto' || origem?.tipo !== 'placa' || origem.cena === null || origem.metal === null || !pecas.some(({ itemId }) => itemId === apagada)) return null
  const ficam = [...pecas, ...outras].flatMap(({ item }) => (item === null || item.id === apagada ? [] : [item]))
  const pedidas = new Set(pecasDoPuzzle(painelComAsPlacas(origem.cena, origem.metal, ficam)).pecas.map(({ itemId }) => itemId))
  return outras.find(({ itemId }) => pedidas.has(itemId)) ?? null
}

function gruposDasAvulsas(dePuzzle: readonly ItemDoCatalogo[], porId: ReadonlyMap<string, unknown>, doItem: (item: ItemDoCatalogo) => PecaNoAcervo): GrupoDePecas[] {
  const itensDo = new Map<IdDoGrupoDePecas, PecaNoAcervo[]>()
  for (const item of dePuzzle) {
    const grupo = grupoDaPecaAvulsa(origemDaPeca(item.id))
    if (grupo !== null) itensDo.set(grupo, [...(itensDo.get(grupo) ?? []), doItem(item)])
  }
  const desenhos = IDS_DAS_PECAS_DESENHADAS.filter((desenho) => !porId.has(idDoItemDaPeca(desenho)))
  return GRUPOS_DE_PECAS.map((id) => ({ id, nome: NOME_DO_GRUPO_DE_PECAS[id], pecas: itensDo.get(id) ?? [], desenhos: desenhos.filter((desenho) => grupoDaDesenhada(desenho) === id) })).filter((grupo) => grupo.pecas.length > 0 || grupo.desenhos.length > 0)
}

// ------------------------------------------------------------------ os mesmos grupos para escolher uma peça

export interface GrupoParaEscolher {
  id: string
  nome: string
  /** Os ids dos itens; os dos desenhos que ainda não estão no acervo vêm depois. */
  itens: readonly string[]
}

/**
 * Os grupos da aba Puzzles numa lista plana, para o editor escolher a peça do encaixe. As que servem a vários puzzles vêm
 * antes: são as que se escolhe à mão; as cortadas de uma arte entram sozinhas no puzzle dela. Cada peça sai uma vez.
 */
export function gruposParaEscolher({ montados, orfaos, prontos, grupos }: PuzzlesDoAcervo): GrupoParaEscolher[] {
  const vistas = new Set<string>()
  const dosPuzzles = [...montados, ...orfaos, ...prontos].map(({ id, nome, pecas, outras }) => {
    const itens = [...pecas, ...outras].filter(({ itemId, item }) => item !== null && conjuntoDaOrigem(origemDaPeca(itemId)) !== null && !vistas.has(itemId)).map(({ itemId }) => itemId)
    for (const itemId of itens) vistas.add(itemId)
    return { id, nome, itens }
  })
  const deVarios = grupos.map(({ id, nome, pecas, desenhos }) => ({ id, nome, itens: [...pecas.map(({ itemId }) => itemId), ...desenhos.map(idDoItemDaPeca)] }))
  return [...deVarios, ...dosPuzzles].filter(({ itens }) => itens.length > 0)
}

// ------------------------------------------------------------------ a conta do cartão, a ordem e a busca

/** As peças que o puzzle ainda precisa e não estão em jogo na mesa: é o que "Pôr todas no mapa" põe. */
export function pecasAPor(cartao: Pick<CartaoDoPuzzle, 'pecas'>): { peca: PecaNoAcervo; quantas: number }[] {
  return cartao.pecas.flatMap((falta) => {
    const quantas = falta.pedidas - quantasNaMesa(falta.lugares)
    return quantas > 0 ? [{ peca: falta, quantas }] : []
  })
}

export type OrdemDosPuzzles = 'aqui' | 'nome' | 'recente'

const NOMES = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })

/** Neste mapa, na mesa, noutro mapa, em nenhum. */
function distancia({ mapas }: CartaoDoPuzzle): number {
  if (mapas.some((mapa) => mapa.aqui)) return 0
  if (mapas.some((mapa) => mapa.naMesa)) return 1
  return mapas.length > 0 ? 2 : 3
}

export function naOrdem(cartoes: readonly CartaoDoPuzzle[], ordem: OrdemDosPuzzles): CartaoDoPuzzle[] {
  const porNome = (a: CartaoDoPuzzle, b: CartaoDoPuzzle) => NOMES.compare(a.nome, b.nome)
  if (ordem === 'nome') return [...cartoes].sort(porNome)
  if (ordem === 'recente') return [...cartoes].sort((a, b) => b.recente - a.recente || porNome(a, b))
  return [...cartoes].sort((a, b) => distancia(a) - distancia(b))
}

const casa = (texto: string, palavras: readonly string[]): boolean => palavras.every((palavra) => texto.includes(palavra))

/** O puzzle casa pelo nome dele, pelo de uma peça ou pelo do mapa; sem acento nem maiúscula. */
export function cartaoCasa(cartao: CartaoDoPuzzle, palavras: readonly string[]): boolean {
  if (palavras.length === 0) return true
  return casa(normalizeForSearch([cartao.nome, ...[cartao, ...(cartao.jogos ?? [])].flatMap(({ mapas }) => mapas.map((mapa) => mapa.nome)), ...[...cartao.pecas, ...cartao.outras].map(({ nome }) => nome)].join(' ')), palavras)
}

/** Uma peça achada pela busca, e de onde ela é: o puzzle dela ou o grupo das que servem a vários. */
export interface PecaAchada {
  peca: PecaNoAcervo
  de: string
}

/** As peças dos cartões que casam pelo nome DELAS, cada uma uma vez: a busca as mostra soltas, sem ter de abrir o puzzle. A que não está no acervo nem no mapa não se acha. */
export function pecasQueCasam(cartoes: readonly CartaoDoPuzzle[], palavras: readonly string[]): PecaAchada[] {
  if (palavras.length === 0) return []
  const vistas = new Set<string>()
  // Uma figura pode ter mais de um jogo de lâminas: sem dizer de qual a peça é, as linhas saíam iguais.
  const deOnde = ({ nome, jogos }: CartaoDoPuzzle, itemId: string): string => {
    const jogo = jogos?.find(({ pecas }) => pecas.some((peca) => peca.itemId === itemId))?.jogo
    return jogo ? `${nome} (${jogo})` : nome
  }
  return cartoes.flatMap((cartao) =>
    [...cartao.pecas, ...cartao.outras].flatMap((peca) => {
      if (vistas.has(peca.itemId) || (peca.item === null && !peca.soNoMapa) || !casa(normalizeForSearch(peca.nome), palavras)) return []
      vistas.add(peca.itemId)
      return [{ peca, de: deOnde(cartao, peca.itemId) }]
    }),
  )
}

/** O grupo só com as peças que casam (pelo nome delas ou pelo do grupo); nada casa = `null`. */
export function grupoCasa(grupo: GrupoDePecas, palavras: readonly string[]): GrupoDePecas | null {
  if (palavras.length === 0) return grupo
  const nomeDoGrupo = normalizeForSearch(grupo.nome)
  const pecas = grupo.pecas.filter(({ nome }) => casa(`${nomeDoGrupo} ${normalizeForSearch(nome)}`, palavras))
  const desenhos = grupo.desenhos.filter((desenho) => casa(`${nomeDoGrupo} ${normalizeForSearch(PECAS_DESENHADAS[desenho].nome)}`, palavras))
  return pecas.length === 0 && desenhos.length === 0 ? null : { ...grupo, pecas, desenhos }
}
