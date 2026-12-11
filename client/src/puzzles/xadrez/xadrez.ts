/**
 * XADREZ COM REGRAS (29/11, 4ª leva; regras novas em 30/11): um problema de
 * xadrez num tabuleiro pequeno, de 4 a 8 casas de lado, montado pelo mestre.
 * Dois objetivos:
 *
 *   mate    as brancas (o jogador) dão xeque-mate no rei preto; as pretas
 *           respondem sozinhas, com a defesa que mais adia o mate. A ficha diz
 *           o mínimo de lances (até 3, ou 4 e 5 se o mestre pedir) e recusa
 *           posição sem mate forçado.
 *   marcas  as peças brancas vão às casas marcadas (cada marca pede um tipo de
 *           peça); as pretas são sentinelas: não se capturam e guardam as casas
 *           que atacam (a branca não para numa casa guardada). Paradas, ou
 *           andando uma por lance, se o mestre ligar.
 *
 * As regras de cada peça são as do xadrez. As que o mestre liga e desliga
 * (`RegrasDoXadrez`; ausentes = como era antes): o passo duplo do peão (a
 * partir de 5 x 5), o en passant, o roque e a promoção à escolha (sem ela, o
 * peão vira dama). As brancas sobem (a fileira 0 é a de cima). A grade é
 * contada por linhas: a casa `linha * lado + coluna`.
 *
 * Os tipos moram em `tipos.ts` (o contrato). Puro: sem React, sem rede. Os
 * números, o tabuleiro em números e a busca moram em `doXadrez/` (ver o
 * `CLAUDE.md` de lá); este arquivo reexporta o que exportava deles.
 */
import type { AcabamentoDoXadrez, AcaoNoPuzzle, EstadoDoXadrez, LanceDoSelo, MarcaDoXadrez, ObjetivoDoXadrez, PecaDoXadrez, ProgressoDoPuzzle, Puzzle, QuemMexe, RegrasDoXadrez, SeloDoXadrez, TipoDaPeca, XadrezDoPuzzle, XadrezNaVista, XadrezNoProgresso } from '../tipos'
import { POSICOES_PRONTAS, type PosicaoPronta } from './prontas'
import { ACABAMENTOS_DO_XADREZ, BRANCAS_NAS_MARCAS_MAX, CASTIGO_A_CADA_MAX, LADO_DO_XADREZ_MAX, LADO_DO_XADREZ_MIN, LANCES_MAX, MARCAS_DO_XADREZ_MAX, MATE_ATE_MAX, MATE_MAX, OBJETIVOS_DO_XADREZ, PECAS_DO_XADREZ_MAX, PROMOCOES, REGRAS_RECOMENDADAS, SEGUNDOS_DA_CONFERENCIA_LONGA, TETO_DA_CONFERENCIA_LONGA, TETO_DO_AINDA, TIPOS_DA_PECA, VERSAO_DO_SELO } from './doXadrez/constantes'
import { achar, aplicar, atacada, bitsDasRegras, desmontar, destinos, direitosDo, DO_CODIGO, emXeque, epDo, type Lance, lancesLegais, lancesNasMarcas, montar, R_DUPLO, R_EP, R_ESCOLHA, R_ROQUE, R_SENTINELAS, ROQUE_BRANCAS, ROQUE_PRETAS, type Tab } from './doXadrez/tabuleiro'
import { type Busca, BuscaEstourou, caminhoNasMarcas, type ExtrasDaMesa, lanceNasMarcas, marcasCheias, mateMinimoDoTab, mateNaBusca, MATES_MAX, melhorLanceDoMate, minimoNasMarcasDoTab, respostaDasPretas, tabDasExtras, tetoDaConferencia, trabalhoDaUltimaBusca } from './doXadrez/busca'
export { ACABAMENTOS_DO_XADREZ, BRANCAS_NAS_MARCAS_MAX, ESTADOS_DO_XADREZ, LADO_DO_PASSO_DUPLO, LADO_DO_XADREZ_MAX, LADO_DO_XADREZ_MIN, LANCES_MAX, MARCAS_DO_XADREZ_MAX, MATE_ATE_MAX, MATE_MAX, OBJETIVOS_DO_XADREZ, PECAS_DO_XADREZ_MAX, PROMOCOES, REGRAS_RECOMENDADAS, SEGUNDOS_DA_CONFERENCIA_LONGA, TIPOS_DA_PECA } from './doXadrez/constantes'
export { bitsDasRegras } from './doXadrez/tabuleiro'
export type { Lance } from './doXadrez/tabuleiro'
export { lancesDasPretas, lancesQueForcamMate, mateMinimo, minimoNasMarcas, trabalhoDaUltimaBusca } from './doXadrez/busca'
export type { ExtrasDaMesa } from './doXadrez/busca'

export const NOME_DO_XADREZ = 'Xadrez com regras'
export const NOME_DO_OBJETIVO: Readonly<Record<ObjetivoDoXadrez, string>> = { mate: 'Xeque-mate', marcas: 'Levar às marcas' }
export const NOME_DO_ACABAMENTO: Readonly<Record<AcabamentoDoXadrez, string>> = { nogueira: 'Nogueira e buxo', pedra: 'Ônix e alabastro' }
export const NOME_DA_PECA: Readonly<Record<TipoDaPeca, string>> = { rei: 'rei', dama: 'dama', torre: 'torre', bispo: 'bispo', cavalo: 'cavalo', peao: 'peão' }
const FEMININAS: ReadonlySet<TipoDaPeca> = new Set(['dama', 'torre'])

/** "o cavalo", "a torre". */
export function comArtigo(tipo: TipoDaPeca): string {
  return `${FEMININAS.has(tipo) ? 'a' : 'o'} ${NOME_DA_PECA[tipo]}`
}

/** "cavalo branco", "torre preta". */
export function nomeDaPeca(peca: Pick<PecaDoXadrez, 'tipo' | 'cor'>): string {
  const feminina = FEMININAS.has(peca.tipo)
  return `${NOME_DA_PECA[peca.tipo]} ${peca.cor === 'branca' ? (feminina ? 'branca' : 'branco') : feminina ? 'preta' : 'preto'}`
}

/** A casa no jeito do xadrez: a coluna em letra e a fileira contada de baixo ("b3"). */
export function nomeDaCasa(casa: number, lado: number): string {
  return `${'abcdefgh'[casa % lado] ?? '?'}${lado - Math.floor(casa / lado)}`
}

type AcaoDeLance = Extract<AcaoNoPuzzle, { tipo: 'lance' }>

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : padrao
}

/** As peças guardadas, uma por casa (a primeira fica), dentro do tabuleiro. */
export function lerPecas(valor: unknown, lado: number): PecaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const pecas: PecaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || pecas.length >= PECAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    const cor = bruta.cor === 'branca' || bruta.cor === 'preta' ? bruta.cor : undefined
    if (casa < 0 || tipo === undefined || cor === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    pecas.push({ casa, cor, tipo })
  }
  return pecas.sort((a, b) => a.casa - b.casa)
}

function lerMarcas(valor: unknown, lado: number): MarcaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const marcas: MarcaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || marcas.length >= MARCAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    if (casa < 0 || tipo === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    marcas.push({ casa, tipo })
  }
  return marcas.sort((a, b) => a.casa - b.casa)
}

/** As regras guardadas: só o `true` (e o `'escolha'`) conta; nenhuma = ausente. O en passant fica guardado mesmo sem o passo duplo (só não vale até ele voltar). */
export function lerRegras(valor: unknown): RegrasDoXadrez | undefined {
  if (!isRecord(valor)) return undefined
  const regras: RegrasDoXadrez = {
    ...(valor.passoDuplo === true ? { passoDuplo: true as const } : {}),
    ...(valor.enPassant === true ? { enPassant: true as const } : {}),
    ...(valor.roque === true ? { roque: true as const } : {}),
    ...(valor.promocao === 'escolha' ? { promocao: 'escolha' as const } : {}),
    ...(valor.sentinelasAndam === true ? { sentinelasAndam: true as const } : {}),
  }
  return Object.keys(regras).length > 0 ? regras : undefined
}

/** Um lance guardado no selo (casas dentro do tabuleiro, a promoção da lista); `null` = torto. */
function lerLanceDoSelo(valor: unknown, lado: number): Lance | null {
  if (!isRecord(valor)) return null
  const de = inteiroEntre(valor.de, 0, lado * lado - 1, -1)
  const para = inteiroEntre(valor.para, 0, lado * lado - 1, -1)
  if (de < 0 || para < 0 || de === para) return null
  const promove = umDaLista(PROMOCOES, valor.promove)
  return { de, para, ...(promove !== undefined ? { promove } : {}) }
}

/** O selo guardado: só o que ainda é desta posição (a chave igual) e tem a forma certa; senão, ausente. */
function lerSelo(valor: unknown, posicao: PosicaoMontada, lado: number): SeloDoXadrez | undefined {
  if (!isRecord(valor) || posicao.objetivo !== 'mate' || valor.chave !== chaveDoSelo(posicao) || !Array.isArray(valor.linha)) return undefined
  const minimo = inteiroEntre(valor.minimo, 1, mateAteDa(posicao), 0)
  if (minimo === 0 || valor.linha.length < 1 || valor.linha.length > minimo) return undefined
  const linha: LanceDoSelo[] = []
  for (const bruto of valor.linha) {
    const lance = lerLanceDoSelo(bruto, lado)
    if (lance === null) return undefined
    const resposta = isRecord(bruto) && bruto.resposta !== undefined ? lerLanceDoSelo(bruto.resposta, lado) : undefined
    if (resposta === null) return undefined
    linha.push({ ...lance, ...(resposta !== undefined ? { resposta } : {}) })
  }
  return { chave: valor.chave, minimo, linha }
}

/** O tabuleiro guardado, campo a campo (campo torto vira o padrão). `null` = não é xadrez. */
export function lerXadrez(valor: unknown): XadrezDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'xadrez') return null
  const lado = inteiroEntre(valor.lado, LADO_DO_XADREZ_MIN, LADO_DO_XADREZ_MAX, 6)
  const castigoACada = inteiroEntre(valor.castigoACada, 1, CASTIGO_A_CADA_MAX, 0)
  const pronta = typeof valor.pronta === 'string' && POSICOES_PRONTAS.some((p) => p.id === valor.pronta) ? valor.pronta : undefined
  const regras = lerRegras(valor.regras)
  const mateAte = inteiroEntre(valor.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
  const xadrez: XadrezDoPuzzle = {
    tipo: 'xadrez',
    lado,
    objetivo: umDaLista(OBJETIVOS_DO_XADREZ, valor.objetivo) ?? 'mate',
    pecas: lerPecas(valor.pecas, lado),
    marcas: lerMarcas(valor.marcas, lado),
    acabamento: umDaLista(ACABAMENTOS_DO_XADREZ, valor.acabamento) ?? 'nogueira',
    ...(pronta !== undefined ? { pronta } : {}),
    ...(castigoACada > 0 ? { castigoACada } : {}),
    ...(regras !== undefined ? { regras } : {}),
    ...(mateAte !== MATE_MAX ? { mateAte } : {}),
  }
  // Mexeu na posição, o selo de antes sai (a chave não bate mais).
  const selo = lerSelo(valor.selo, xadrez, lado)
  return selo !== undefined ? { ...xadrez, selo } : xadrez
}

/** O xadrez do puzzle; `null` = é outra mecânica. */
export function xadrezDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): XadrezDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'xadrez') return null
  return lerXadrez(futuro)
}

/** As regras com que a pronta foi conferida (as recomendadas, se ela não diz outras). */
export function regrasDaPronta(pronta: PosicaoPronta): RegrasDoXadrez {
  return { ...(pronta.regras ?? REGRAS_RECOMENDADAS) }
}

/** O xadrez de uma posição pronta (o padrão do editor: o mate em 2 da Escada), com as regras dela. */
export function xadrezDaPronta(pronta: PosicaoPronta, acabamento: AcabamentoDoXadrez = 'nogueira'): XadrezDoPuzzle {
  const regras = lerRegras(regrasDaPronta(pronta))
  return {
    tipo: 'xadrez',
    lado: pronta.lado,
    objetivo: pronta.objetivo,
    pecas: pronta.pecas.map((p) => ({ ...p })),
    marcas: pronta.marcas.map((m) => ({ ...m })),
    acabamento,
    pronta: pronta.id,
    ...(regras !== undefined ? { regras } : {}),
    ...(pronta.mateAte !== undefined && pronta.mateAte !== MATE_MAX ? { mateAte: pronta.mateAte } : {}),
  }
}

export function prontaPorId(id: string | undefined): PosicaoPronta | undefined {
  return POSICOES_PRONTAS.find((p) => p.id === id)
}

export function xadrezPadrao(): XadrezDoPuzzle {
  return xadrezDaPronta(POSICOES_PRONTAS[0] as PosicaoPronta)
}

// ------------------------------------------------------------------ a conferência da posição

/** `longa` = valeu pelo selo da conferência longa; `complexa` = a busca bateu no teto (a longa do editor ainda pode fechar). */
export type Conferencia = { valida: true; minimo: number; longa?: true } | { valida: false; motivo: string; complexa?: true }

/** Uma posição montada (a do mestre ou uma pronta): o tamanho, o objetivo, as peças, as marcas, as regras, o mate mais longo e o selo da conferência longa. */
export interface PosicaoMontada {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: readonly PecaDoXadrez[]
  marcas: readonly MarcaDoXadrez[]
  regras?: RegrasDoXadrez
  mateAte?: number
  selo?: SeloDoXadrez
}

/** A chave do selo: a forma da posição (as peças em ordem de casa, como o leitor as guarda) com a versão da busca e dos tetos. */
export function chaveDoSelo(posicao: PosicaoMontada): string {
  return `${VERSAO_DO_SELO}|${chaveDaPosicao({ ...posicao, pecas: [...posicao.pecas].sort((a, b) => a.casa - b.casa) })}`
}

/** O selo que vale para esta posição (a chave igual); `null` = nenhum. */
function seloQueVale(posicao: PosicaoMontada): SeloDoXadrez | null {
  const selo = posicao.selo
  return selo !== undefined && posicao.objetivo === 'mate' && selo.chave === chaveDoSelo(posicao) && selo.minimo <= mateAteDa(posicao) ? selo : null
}

function mateAteDa(posicao: Pick<PosicaoMontada, 'mateAte'>): number {
  return inteiroEntre(posicao.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
}

/** O tabuleiro do começo: as peças, as regras e os direitos de roque de quem ainda não andou. */
function tabDoComeco(posicao: PosicaoMontada): Tab {
  return tabDasExtras(posicao.pecas, posicao.lado, { ...(posicao.regras !== undefined ? { regras: posicao.regras } : {}) })
}

/** A posição presta? O mínimo de lances, ou por que não (o texto da ficha). */
export function conferirPosicao(posicao: PosicaoMontada): Conferencia {
  const { lado, pecas } = posicao
  const conta = (cor: PecaDoXadrez['cor'], tipo?: TipoDaPeca) => pecas.filter((p) => p.cor === cor && (tipo === undefined || p.tipo === tipo)).length
  if (pecas.some((p) => p.tipo === 'peao' && ((p.cor === 'branca' && p.casa < lado) || (p.cor === 'preta' && p.casa >= lado * (lado - 1))))) return { valida: false, motivo: 'Há um peão na última fileira: ali ele já teria virado outra peça.' }
  const tab = tabDoComeco(posicao)
  if (posicao.objetivo === 'mate') {
    const ate = mateAteDa(posicao)
    if (conta('preta', 'rei') !== 1) return { valida: false, motivo: conta('preta', 'rei') === 0 ? 'Falta o rei preto: é nele que se dá o mate.' : 'Só cabe um rei preto.' }
    if (conta('branca', 'rei') > 1) return { valida: false, motivo: 'Só cabe um rei branco.' }
    if (conta('branca') === 0) return { valida: false, motivo: 'Ponha as peças brancas, as do jogador.' }
    if (emXeque(tab, lado, false)) return { valida: false, motivo: 'O rei preto já começa em xeque: as brancas o capturariam.' }
    if (lancesLegais(tab, lado, true).length === 0) return { valida: false, motivo: 'As brancas não têm lance nesta posição.' }
    // O selo só nasce quando a busca de sempre bate no teto nesta mesma chave (a versão da busca e dos tetos entra nela): com ele, a
    // busca de sempre daria 'complexa' de novo, então pular a busca dá a mesma decisão, sem os ~150 ms dela.
    const selo = seloQueVale(posicao)
    if (selo !== null) return { valida: true, minimo: selo.minimo, longa: true }
    const minimo = mateMinimoDoTab(tab, lado, ate, tetoDaConferencia(ate))
    if (minimo === 'complexa') return { valida: false, complexa: true, motivo: ate > MATE_MAX ? `Posição complexa demais para a busca conferir o mate em até ${ate}: tire algumas peças ou baixe o mate para ${MATE_MAX}.` : 'Posição complexa demais para a busca conferir: tire algumas peças.' }
    if (minimo === null) return { valida: false, motivo: `Não há mate forçado em até ${ate} lances.` }
    return { valida: true, minimo }
  }
  const brancas = conta('branca')
  if (brancas === 0) return { valida: false, motivo: 'Ponha uma peça branca para levar às marcas.' }
  if (brancas > BRANCAS_NAS_MARCAS_MAX) return { valida: false, motivo: `No máximo ${BRANCAS_NAS_MARCAS_MAX} peças brancas andam nas marcas.` }
  if (posicao.marcas.length === 0) return { valida: false, motivo: 'Ponha ao menos uma marca no tabuleiro.' }
  if (posicao.marcas.some((m) => (tab[m.casa] ?? 0) < 0)) return { valida: false, motivo: 'Há uma marca debaixo de uma sentinela preta.' }
  if (TIPOS_DA_PECA.some((tipo) => posicao.marcas.filter((m) => m.tipo === tipo).length > conta('branca', tipo))) return { valida: false, motivo: 'Cada marca pede uma peça branca do tipo dela, e falta peça.' }
  const minimo = minimoNasMarcasDoTab(tab, lado, posicao.marcas)
  if (minimo === 0) return { valida: false, motivo: 'As peças já começam nas marcas.' }
  if (minimo === 'complexa') return { valida: false, motivo: 'Posição complexa demais para a busca conferir: tire algumas peças.' }
  if (minimo === null) return { valida: false, motivo: 'Por essas regras as peças não chegam às marcas.' }
  return { valida: true, minimo }
}

/** A resposta da conferência longa: a conferência, o selo (quando ela fechou onde a de sempre bateu no teto) e o trabalho gasto. */
export interface ConferenciaLonga {
  conferencia: Conferencia
  selo: SeloDoXadrez | null
  trabalho: number
}

/** Quem "joga" a linha na conferência longa (só para o `aplicarLance` devolver a resposta das pretas no `ultima`). */
const QUEM_DA_CONFERENCIA: QuemMexe = { personagemId: null, tokenId: '', nome: '' }

/**
 * A CONFERÊNCIA DO EDITOR (30/11, 2ª leva), no worker: primeiro a de sempre,
 * a mesma do host; só quando ela bate no teto (no mate), a busca longa acha o
 * mínimo e a linha que resolve, numa busca só e com o teto dela. A linha é
 * jogada pelo `aplicarLance`, o caminho do host, com o selo provisório: as
 * pretas respondem como o host vai responder e a linha só vira selo se termina
 * em mate. O host nunca discorda: ele aceita o selo pela chave e, sem selo, faz
 * a conferência de sempre, que é a primeira daqui.
 */
export function conferirPosicaoLonga(xadrez: XadrezDoPuzzle, teto: number = TETO_DA_CONFERENCIA_LONGA): ConferenciaLonga {
  const { selo: _velho, ...semSelo } = xadrez
  const curta = conferirPosicao(semSelo)
  if (curta.valida || curta.complexa !== true || xadrez.objetivo !== 'mate') return { conferencia: curta, selo: null, trabalho: trabalhoDaUltimaBusca() }
  const { lado } = xadrez
  const ate = mateAteDa(xadrez)
  const busca: Busca = { nos: 0, teto, memo: new Map() }
  const naoFechou = (motivo: string): ConferenciaLonga => ({ conferencia: { valida: false, motivo }, selo: null, trabalho: busca.nos })
  try {
    const comeco = mateNaBusca(tabDoComeco(semSelo), lado, ate, busca)
    if (comeco === null) return naoFechou(`Não há mate forçado em até ${ate} lances.`)
    const chave = chaveDoSelo(semSelo)
    const provisorio: XadrezDoPuzzle = { ...semSelo, selo: { chave, minimo: comeco.minimo, linha: [{ de: comeco.lance.de, para: comeco.lance.para }] } }
    const linha: LanceDoSelo[] = []
    let progresso: XadrezNoProgresso | undefined
    let lance: Lance | null = comeco.lance
    for (let i = 0; i < comeco.minimo && lance !== null; i++) {
      const feito = aplicarLance(progresso, provisorio, { tipo: 'lance', ...lance }, QUEM_DA_CONFERENCIA)
      if (typeof feito === 'string') break
      progresso = feito
      const resposta = feito.ultima?.resposta ?? null
      linha.push({ de: lance.de, para: lance.para, ...(lance.promove !== undefined ? { promove: lance.promove } : {}), ...(resposta !== null ? { resposta } : {}) })
      if (xadrezResolvido(progresso, provisorio)) {
        return { conferencia: { valida: true, minimo: comeco.minimo, longa: true }, selo: { chave, minimo: comeco.minimo, linha }, trabalho: busca.nos }
      }
      lance = mateNaBusca(tabNoProgresso(progresso, provisorio), lado, ate, busca)?.lance ?? null
    }
    return naoFechou('A busca longa achou o mate, mas a linha não fechou no jogo: tire algumas peças ou baixe o mate.')
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
    return { conferencia: { valida: false, complexa: true, motivo: `Complexa demais até para a conferência longa (${SEGUNDOS_DA_CONFERENCIA_LONGA} s de busca): tire algumas peças ou baixe o mate.` }, selo: null, trabalho: busca.nos }
  }
}

/** A posição que o jogo usa: a do mestre, se presta; senão, a primeira pronta do mesmo objetivo. */
export interface PosicaoDoJogo {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  minimo: number
  /** As regras que valem (ausente = nenhuma) e o mate mais longo da busca. */
  regras?: RegrasDoXadrez
  ate: number
  /** Ausente = a do mestre; presente = a dele não presta e o jogo usa esta pronta. */
  trocadaPor?: PosicaoPronta
}

const posicoes = new Map<string, PosicaoDoJogo>()

/** A forma da posição. As regras e o mate mais longo só entram quando ligados: a chave de um puzzle salvo antes não muda. */
function chaveDaPosicao(posicao: PosicaoMontada): string {
  const pecas = posicao.pecas.map((p) => `${p.casa}${p.cor[0]}${p.tipo}`).join(',')
  const marcas = posicao.objetivo === 'marcas' ? posicao.marcas.map((m) => `${m.casa}${m.tipo}`).join(',') : ''
  const regras = bitsDasRegras(posicao.regras)
  const ate = posicao.objetivo === 'mate' ? mateAteDa(posicao) : MATE_MAX
  return `${posicao.lado}|${posicao.objetivo}|${pecas}|${marcas}${regras !== 0 ? `|r${regras}` : ''}${ate !== MATE_MAX ? `|a${ate}` : ''}`
}

export function posicaoDoJogo(xadrez: XadrezDoPuzzle): PosicaoDoJogo {
  // O selo entra na chave da memória (não na forma do tabuleiro): selada, a mesma posição deixa de usar a reserva.
  const selo = seloQueVale(xadrez)
  const chave = `${chaveDaPosicao(xadrez)}${selo !== null ? `|s${selo.minimo}` : ''}`
  const pronta = posicoes.get(chave)
  if (pronta !== undefined) return pronta
  const conferida = conferirPosicao(xadrez)
  let posicao: PosicaoDoJogo
  if (conferida.valida) {
    posicao = { lado: xadrez.lado, objetivo: xadrez.objetivo, pecas: xadrez.pecas.map((p) => ({ ...p })), marcas: xadrez.objetivo === 'marcas' ? xadrez.marcas.map((m) => ({ ...m })) : [], minimo: conferida.minimo, ate: mateAteDa(xadrez), ...(xadrez.regras !== undefined ? { regras: { ...xadrez.regras } } : {}) }
  } else {
    // A reserva joga com as regras do mestre; se nelas ela não vale, com as dela de antes (sem regras novas).
    const reserva = POSICOES_PRONTAS.find((p) => p.objetivo === xadrez.objetivo) ?? (POSICOES_PRONTAS[0] as PosicaoPronta)
    const comAsDele = conferirPosicao({ ...reserva, ...(xadrez.regras !== undefined ? { regras: xadrez.regras } : {}) })
    const regras = comAsDele.valida ? xadrez.regras : undefined
    const daReserva = comAsDele.valida ? comAsDele : conferirPosicao(reserva)
    posicao = { lado: reserva.lado, objetivo: reserva.objetivo, pecas: reserva.pecas.map((p) => ({ ...p })), marcas: reserva.marcas.map((m) => ({ ...m })), minimo: daReserva.valida ? daReserva.minimo : 1, ate: MATE_MAX, trocadaPor: reserva, ...(regras !== undefined ? { regras: { ...regras } } : {}) }
  }
  if (posicoes.size >= MATES_MAX) posicoes.clear()
  posicoes.set(chave, posicao)
  return posicao
}

/** O que muda o tabuleiro: quando o mestre troca a posição (ou as regras), a partida volta ao começo. */
export function formaDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  return chaveDaPosicao(posicaoDoJogo(xadrez))
}

// ------------------------------------------------------------------ o jogo

/** O tabuleiro de agora: o guardado, se a posição é a mesma (com o roque e o en passant dele); senão, o começo. */
function tabNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): Tab {
  const posicao = posicaoDoJogo(xadrez)
  if (progresso === undefined || progresso.posicao !== formaDoTabuleiro(xadrez)) return tabDoComeco(posicao)
  const { lado } = posicao
  return montar(lerPecas(progresso.pecas, lado), lado, { regras: bitsDasRegras(posicao.regras), direitos: inteiroEntre(progresso.direitos, 0, ROQUE_BRANCAS | ROQUE_PRETAS, 0), ep: inteiroEntre(progresso.enPassant, 0, lado * lado - 1, -1) })
}

/** As peças de agora: as guardadas, se a posição é a mesma; senão, o começo. */
export function pecasNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): PecaDoXadrez[] {
  return desmontar(tabNoProgresso(progresso, xadrez), posicaoDoJogo(xadrez).lado)
}

function lancesNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): number {
  return progresso?.posicao === formaDoTabuleiro(xadrez) ? progresso.lances : 0
}

/** Como a partida está, com as brancas na vez: resolvida, seguindo, sem caminho daqui, afogada ou perdida. */
function estadoDoTab(tab: Tab, posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo' | 'marcas' | 'ate'>): EstadoDoXadrez {
  const { lado } = posicao
  if (posicao.objetivo === 'marcas') {
    if (marcasCheias(tab, posicao.marcas)) return 'resolvido'
    return minimoNasMarcasDoTab(tab, lado, posicao.marcas) === null ? 'escapou' : 'jogando'
  }
  if (achar(tab, lado, -1) < 0) return 'perdeu'
  const pretasNaVez = lancesLegais(tab, lado, false)
  if (emXeque(tab, lado, false)) return pretasNaVez.length === 0 ? 'resolvido' : 'jogando'
  const brancasNaVez = lancesLegais(tab, lado, true)
  if (brancasNaVez.length === 0) return emXeque(tab, lado, true) ? 'perdeu' : 'afogado'
  // Sem mate forçado em até `ate` daqui (ainda dá para ganhar com mais lances do que o mínimo, se o lance errado deixou).
  return mateMinimoDoTab(tab, lado, posicao.ate, TETO_DO_AINDA) === null ? 'escapou' : 'jogando'
}

/** A mesa como a tela a conhece (a vista do host): o tamanho, o objetivo, as regras e o estado do roque e do en passant. */
export interface ContextoDaMesa extends ExtrasDaMesa {
  lado: number
  objetivo: ObjetivoDoXadrez
  marcas?: readonly MarcaDoXadrez[]
  mateAte?: number
}

/** A mesa da vista: o que a tela passa às funções de lance (os direitos ausentes = nenhum, como o host mandou). */
export function contextoDaVista(vista: XadrezNaVista): ContextoDaMesa {
  return { lado: vista.lado, objetivo: vista.objetivo, marcas: vista.marcas, direitos: vista.direitos ?? 0, enPassant: vista.enPassant ?? null, ...(vista.regras !== undefined ? { regras: vista.regras } : {}) }
}

function lancesDaMesa(tab: Tab, mesa: Pick<ContextoDaMesa, 'lado' | 'objetivo'>): Lance[] {
  return mesa.objetivo === 'mate' ? lancesLegais(tab, mesa.lado, true) : lancesNasMarcas(tab, mesa.lado)
}

/** Os lances da peça branca da casa agora (com a peça de cada promoção à escolha). */
export function lancesDaPeca(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, casa: number): Lance[] {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if ((tab[casa] ?? 0) <= 0) return []
  return lancesDaMesa(tab, mesa).filter((l) => l.de === casa)
}

/** Para onde a peça branca da casa pode ir agora (a tela mostra os pontos; o host confere de novo). */
export function destinosDaPeca(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, casa: number): number[] {
  return [...new Set(lancesDaPeca(pecas, mesa, casa).map((l) => l.para))]
}

/** O jeito do lance, para a tela e o leitor de tela: roque (pequeno, para o lado h; grande, para o lado a), en passant, promoção, captura ou lance. */
export type JeitoDoLance = 'roque-pequeno' | 'roque-grande' | 'en-passant' | 'promocao' | 'captura' | 'lance'

export function jeitoDoLance(pecas: readonly PecaDoXadrez[], lado: number, de: number, para: number): JeitoDoLance {
  const mexe = pecas.find((p) => p.casa === de)
  const alvo = pecas.find((p) => p.casa === para)
  const dx = (para % lado) - (de % lado)
  if (mexe?.tipo === 'rei' && Math.abs(dx) === 2) return dx > 0 ? 'roque-pequeno' : 'roque-grande'
  if (mexe?.tipo === 'peao' && Math.floor(para / lado) === (mexe.cor === 'branca' ? 0 : lado - 1)) return 'promocao'
  if (mexe?.tipo === 'peao' && dx !== 0 && alvo === undefined) return 'en-passant'
  return alvo !== undefined ? 'captura' : 'lance'
}

/** O lance pede a escolha da peça (o peão chega ao fim e a promoção é à escolha). */
export function pedeEscolha(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, de: number, para: number): boolean {
  return lancesDaPeca(pecas, mesa, de).some((l) => l.para === para && l.promove !== undefined)
}

function casaGuardadaNoTab(tab: Tab, lado: number, de: number, para: number): boolean {
  return (tab[de] ?? 0) > 0 && destinos(tab, lado, de, false).includes(para) && atacada(aplicar(tab, lado, de, para), lado, para, false)
}

/** Nas marcas: o lance que a regra da peça permite, mas cai numa casa guardada (a tela explica por quê). */
export function casaGuardada(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, de: number, para: number): boolean {
  if (mesa.objetivo !== 'marcas') return false
  return casaGuardadaNoTab(tabDasExtras(pecas, mesa.lado, mesa), mesa.lado, de, para)
}

/** As casas que as sentinelas guardam agora (a tela as hachura nas marcas). */
export function casasGuardadas(pecas: readonly PecaDoXadrez[], lado: number): number[] {
  const tab = montar(pecas, lado)
  const saida: number[] = []
  for (let casa = 0; casa < lado * lado; casa++) if ((tab[casa] ?? 0) === 0 && atacada(tab, lado, casa, false)) saida.push(casa)
  return saida
}

/** Só o lance do jogador aplicado (a previsão da tela, antes da resposta): o roque leva a torre, o en passant tira o peão, a promoção vira a peça. */
export function pecasDepoisDoLance(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa, lance: Lance): PecaDoXadrez[] {
  return desmontar(aplicar(tabDasExtras(pecas, mesa.lado, mesa), mesa.lado, lance.de, lance.para, lance.promove), mesa.lado)
}

/** O rei de uma cor está em xeque nestas peças. */
export function reiEmXeque(pecas: readonly PecaDoXadrez[], lado: number, cor: PecaDoXadrez['cor']): boolean {
  return emXeque(montar(pecas, lado), lado, cor === 'branca')
}

/** A peça em que o peão virou neste lance (o leitor de tela diz); `undefined` = não houve promoção. */
function promovidaNo(antes: Tab, depois: Tab, de: number, para: number): TipoDaPeca | undefined {
  if (Math.abs(antes[de] ?? 0) !== 6 || Math.abs(depois[para] ?? 0) === 6) return undefined
  return DO_CODIGO[Math.abs(depois[para] ?? 0)]
}

/** O roque e o en passant que ficam para o próximo lance (só o que existe vai ao progresso). */
function estadoQueFica(tab: Tab, lado: number): Pick<XadrezNoProgresso, 'direitos' | 'enPassant'> {
  const direitos = direitosDo(tab, lado)
  const ep = epDo(tab, lado)
  return { ...(direitos !== 0 ? { direitos } : {}), ...(ep >= 0 ? { enPassant: ep } : {}) }
}

/**
 * O jogador fez um lance: o progresso novo (com a resposta das pretas, no mate,
 * ou o passo das sentinelas, nas marcas que andam), `'ilegal'` (a peça não anda
 * assim, ou deixaria o próprio rei em xeque), `'guardada'` (nas marcas, a casa
 * está guardada), `'parada'` (a partida acabou sem mate: só o Recomeçar) ou
 * `'mudou'` (não há peça branca ali). Na promoção à escolha sem peça pedida, a
 * dama.
 */
export function aplicarLance(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle, acao: AcaoDeLance, quem?: QuemMexe): XadrezNoProgresso | 'ilegal' | 'guardada' | 'parada' | 'mudou' {
  const posicao = posicaoDoJogo(xadrez)
  const { lado } = posicao
  const tab = tabNoProgresso(progresso, xadrez)
  if ((tab[acao.de] ?? 0) <= 0) return 'mudou'
  const estado = estadoDoTab(tab, posicao)
  if (estado === 'afogado' || estado === 'perdeu' || estado === 'resolvido') return 'parada'
  const daPeca = lancesDaMesa(tab, posicao).filter((l) => l.de === acao.de && l.para === acao.para)
  if (daPeca.length === 0) return posicao.objetivo === 'marcas' && casaGuardadaNoTab(tab, lado, acao.de, acao.para) ? 'guardada' : 'ilegal'
  const lance = daPeca.find((l) => l.promove === acao.promove) ?? daPeca.find((l) => l.promove === 'dama') ?? (daPeca[0] as Lance)
  let depois: Tab
  let final: Tab
  let resposta: Lance | null = null
  if (posicao.objetivo === 'mate') {
    depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    resposta = respostaDasPretas(depois, lado, Math.max(1, Math.min(posicao.ate, posicao.minimo)))
    final = resposta === null ? depois : aplicar(depois, lado, resposta.de, resposta.para, resposta.promove)
  } else {
    const feito = lanceNasMarcas(tab, lado, posicao.marcas, lance)
    depois = feito.depois
    final = feito.final
    resposta = feito.passo
  }
  const promove = promovidaNo(tab, depois, lance.de, lance.para)
  const promoveDela = resposta === null ? undefined : promovidaNo(depois, final, resposta.de, resposta.para)
  return {
    posicao: formaDoTabuleiro(xadrez),
    pecas: desmontar(final, lado),
    lances: Math.min(LANCES_MAX, lancesNoProgresso(progresso, xadrez) + 1),
    ...estadoQueFica(final, lado),
    ...(quem !== undefined
      ? {
          ultima: {
            de: lance.de,
            para: lance.para,
            por: quem,
            ...(promove !== undefined ? { promove } : {}),
            ...(resposta !== null ? { resposta: { de: resposta.de, para: resposta.para, ...(promoveDela !== undefined ? { promove: promoveDela } : {}) }, antes: desmontar(depois, lado) } : {}),
          },
        }
      : {}),
  }
}

/** O lance resolve o puzzle (o mate dado, ou toda marca com a sua peça). */
export function xadrezResolvido(progresso: XadrezNoProgresso, xadrez: XadrezDoPuzzle): boolean {
  return estadoDoTab(tabNoProgresso(progresso, xadrez), posicaoDoJogo(xadrez)) === 'resolvido'
}

/** O Recomeçar: as peças como estavam, com os direitos de roque do começo (os lances continuam contando). `null` = já está no começo. */
export function recomecarOTabuleiro(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const posicao = posicaoDoJogo(xadrez)
  const comeco = tabDoComeco(posicao)
  if (tabNoProgresso(progresso, xadrez).join(',') === comeco.join(',')) return null
  return { posicao: formaDoTabuleiro(xadrez), pecas: posicao.pecas.map((p) => ({ ...p })), lances: lancesNoProgresso(progresso, xadrez), ...estadoQueFica(comeco, posicao.lado) }
}

/**
 * A linha que resolve, lance a lance das brancas, com as pretas respondendo
 * pela defesa do motor (o Ver resolvido do editor, a vitrine e o robô). Vazia =
 * não achou (nunca numa posição que a conferência aceitou).
 */
export function linhaQueResolve(xadrez: XadrezDoPuzzle, progresso?: XadrezNoProgresso): Lance[] {
  const posicao = posicaoDoJogo(xadrez)
  if (posicao.objetivo === 'marcas') {
    // Nas marcas ninguém responde (ou as sentinelas andam pela regra fixa): a linha é o caminho da busca em largura, de uma vez.
    const caminho = caminhoNasMarcas(tabNoProgresso(progresso, xadrez), posicao.lado, posicao.marcas)
    return Array.isArray(caminho) ? caminho : []
  }
  const doSelo = linhaDoSelo(xadrez, tabNoProgresso(progresso, xadrez))
  if (doSelo !== null) return doSelo.map(({ de, para, promove }) => ({ de, para, ...(promove !== undefined ? { promove } : {}) }))
  const linha: Lance[] = []
  let atual = progresso
  for (let i = 0; i < posicao.minimo + posicao.ate + 8; i++) {
    const tab = tabNoProgresso(atual, xadrez)
    if (estadoDoTab(tab, posicao) === 'resolvido') return linha
    const lance = melhorLanceDoMate(tab, posicao.lado, posicao.ate)
    if (lance === null) return []
    linha.push(lance)
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return []
    atual = feito
  }
  return []
}

/** O lance das brancas que mais encurta o caminho daqui (a busca; o robô). `null` = nenhum. */
export function melhorLance(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa): Lance | null {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if (mesa.objetivo === 'marcas') {
    const caminho = caminhoNasMarcas(tab, mesa.lado, mesa.marcas ?? [])
    return Array.isArray(caminho) ? (caminho[0] ?? null) : null
  }
  return melhorLanceDoMate(tab, mesa.lado, inteiroEntre(mesa.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX))
}

/** Quanto falta daqui na mesa da vista (o robô e o gráfico do estado): o mínimo de lances; `null` = sem caminho. */
export function faltaNaMesa(pecas: readonly PecaDoXadrez[], mesa: ContextoDaMesa): number | null | 'complexa' {
  const tab = tabDasExtras(pecas, mesa.lado, mesa)
  if (mesa.objetivo === 'marcas') return minimoNasMarcasDoTab(tab, mesa.lado, mesa.marcas ?? [])
  const ate = inteiroEntre(mesa.mateAte, MATE_MAX, MATE_ATE_MAX, MATE_MAX)
  return mateMinimoDoTab(tab, mesa.lado, ate, tetoDaConferencia(ate))
}

/**
 * O resto da linha do selo daqui (a posição de agora é uma das da linha, com
 * as pretas respondendo como o host responde), jogado sem busca: só o
 * `aplicar`. `null` = sem selo que valha, a reserva no lugar, ou fora da linha.
 */
function linhaDoSelo(xadrez: XadrezDoPuzzle, agora: Tab): LanceDoSelo[] | null {
  const selo = seloQueVale(xadrez)
  const posicao = posicaoDoJogo(xadrez)
  if (selo === null || posicao.trocadaPor !== undefined) return null
  const { lado } = posicao
  const alvo = agora.join(',')
  let tab = tabDoComeco(posicao)
  for (let k = 0; k < selo.linha.length; k++) {
    if (tab.join(',') === alvo) return selo.linha.slice(k)
    const lance = selo.linha[k] as LanceDoSelo
    tab = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    if (lance.resposta !== undefined) tab = aplicar(tab, lado, lance.resposta.de, lance.resposta.para, lance.resposta.promove)
  }
  return null
}

/** O fim da linha do selo, sem busca (o Ver resolvido da posição selada). `null` = sem selo que valha. */
function resolvidoPeloSelo(xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const posicao = posicaoDoJogo(xadrez)
  const linha = linhaDoSelo(xadrez, tabDoComeco(posicao))
  if (linha === null) return null
  let tab = tabDoComeco(posicao)
  for (const lance of linha) {
    tab = aplicar(tab, posicao.lado, lance.de, lance.para, lance.promove)
    if (lance.resposta !== undefined) tab = aplicar(tab, posicao.lado, lance.resposta.de, lance.resposta.para, lance.resposta.promove)
  }
  return estadoDoTab(tab, posicao) === 'resolvido' ? { posicao: formaDoTabuleiro(xadrez), pecas: desmontar(tab, posicao.lado), lances: 0, ...estadoQueFica(tab, posicao.lado) } : null
}

/** O tabuleiro resolvido (o Ver resolvido do editor e a vitrine): a linha que resolve, jogada até o fim. */
export function xadrezResolvidoNoProgresso(xadrez: XadrezDoPuzzle): XadrezNoProgresso {
  const selado = resolvidoPeloSelo(xadrez)
  if (selado !== null) return selado
  let atual: XadrezNoProgresso | undefined
  for (const lance of linhaQueResolve(xadrez)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') break
    atual = feito
  }
  const posicao = posicaoDoJogo(xadrez)
  return atual === undefined ? { posicao: formaDoTabuleiro(xadrez), pecas: posicao.pecas, lances: 0, ...estadoQueFica(tabDoComeco(posicao), posicao.lado) } : { ...atual, lances: 0 }
}

/** A um lance do fim (o `&quase=1` da vitrine e os testes): a linha que resolve, menos o último lance. */
export function umLanceDoFim(xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const linha = linhaQueResolve(xadrez)
  if (linha.length < 2) return null
  let atual: XadrezNoProgresso | undefined
  for (const lance of linha.slice(0, -1)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return null
    atual = feito
  }
  return atual === undefined ? null : { ...atual, lances: 0 }
}

// ------------------------------------------------------------------ os textos e a vista

function textoDoMinimo(posicao: PosicaoDoJogo): string {
  return posicao.objetivo === 'mate' ? `mate em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}` : `resolve em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}, no mínimo`
}

/** As regras ligadas em palavras ("passo duplo, en passant, roque, promoção à escolha"); vazio = nenhuma. */
export function textoDasRegras(regras: RegrasDoXadrez | undefined, objetivo: ObjetivoDoXadrez): string {
  const bits = bitsDasRegras(regras)
  const partes = [
    ...((bits & R_DUPLO) !== 0 ? ['passo duplo'] : []),
    ...((bits & R_EP) !== 0 ? ['en passant'] : []),
    ...((bits & R_ROQUE) !== 0 ? ['roque'] : []),
    ...((bits & R_ESCOLHA) !== 0 ? ['promoção à escolha'] : []),
    ...((bits & R_SENTINELAS) !== 0 && objetivo === 'marcas' ? ['sentinelas que andam'] : []),
  ]
  return partes.join(', ')
}

/** O tabuleiro em uma linha, para a ficha e o painel do mestre ("Tabuleiro 6 x 6, 5 peças; mate em 2 lances; com roque"). */
export function textoDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const troca = posicao.trocadaPor !== undefined ? ` (a posição montada não vale: o jogo usa a pronta "${posicao.trocadaPor.nome}")` : ''
  const regras = textoDasRegras(posicao.regras, posicao.objetivo)
  return `Tabuleiro ${posicao.lado} x ${posicao.lado}, ${posicao.pecas.length} ${posicao.pecas.length === 1 ? 'peça' : 'peças'}; ${textoDoMinimo(posicao)}${regras !== '' ? `; com ${regras}` : ''}${troca}`
}

const TEXTO_DO_ESTADO: Readonly<Record<Exclude<EstadoDoXadrez, 'jogando'>, string>> = {
  resolvido: 'resolvido',
  escapou: 'sem caminho daqui (só o Recomeçar resolve)',
  afogado: 'afogado: as pretas sem lance e sem xeque (só o Recomeçar resolve)',
  perdeu: 'as brancas levaram mate (só o Recomeçar resolve)',
}

/** O andamento para o mestre: os lances e como a partida está. */
export function textoDoXadrez(xadrez: XadrezDoPuzzle, progresso: ProgressoDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const lances = lancesNoProgresso(progresso.xadrez, xadrez)
  const estado = estadoDoTab(tabNoProgresso(progresso.xadrez, xadrez), posicao)
  return `${lances} ${lances === 1 ? 'lance' : 'lances'} (${textoDoMinimo(posicao)})${estado === 'jogando' ? '' : `; ${TEXTO_DO_ESTADO[estado]}`}`
}

/** O tabuleiro para o jogador, por lista branca: as peças, as marcas, as regras, o roque e o en passant de agora e os lances, nunca a linha que resolve. */
export function xadrezNaVista(xadrez: XadrezDoPuzzle, progresso: XadrezNoProgresso | undefined): XadrezNaVista {
  const posicao = posicaoDoJogo(xadrez)
  const { lado } = posicao
  const tab = tabNoProgresso(progresso, xadrez)
  const mesma = progresso?.posicao === formaDoTabuleiro(xadrez)
  const ultima = mesma ? progresso?.ultima : undefined
  const fica = estadoQueFica(tab, lado)
  return {
    lado,
    objetivo: posicao.objetivo,
    acabamento: xadrez.acabamento,
    pecas: desmontar(tab, lado),
    marcas: posicao.marcas.map((m) => ({ ...m })),
    lances: lancesNoProgresso(progresso, xadrez),
    minimo: posicao.minimo,
    estado: estadoDoTab(tab, posicao),
    ultima:
      ultima === undefined
        ? null
        : {
            de: ultima.de,
            para: ultima.para,
            por: ultima.por.nome,
            ...(ultima.promove !== undefined ? { promove: ultima.promove } : {}),
            resposta: ultima.resposta === undefined ? null : { de: ultima.resposta.de, para: ultima.resposta.para, ...(ultima.resposta.promove !== undefined ? { promove: ultima.resposta.promove } : {}) },
            antes: ultima.antes === undefined ? null : lerPecas(ultima.antes, lado),
          },
    ...(posicao.regras !== undefined && bitsDasRegras(posicao.regras) !== 0 ? { regras: { ...posicao.regras } } : {}),
    ...(fica.direitos !== undefined ? { direitos: fica.direitos } : {}),
    ...(fica.enPassant !== undefined ? { enPassant: fica.enPassant } : {}),
  }
}
