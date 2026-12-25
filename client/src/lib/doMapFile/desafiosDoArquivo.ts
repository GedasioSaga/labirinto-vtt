import type { Desafio, LugarDoDesafio, MapData, Pin, QuemChamaODesafio } from '../../types/map'
import { DESAFIO_NOME_MAX_LENGTH, anguloDoSelo, nomeDoDesafio, tamanhoDoSeloNaFaixa } from '../desafios'
import { lerProgressoDoPuzzle } from '../../puzzles/leitor'
import { ehIdDeDocumento } from '../../documentos/leitor'
import { DOCUMENTOS_NO_MAPA_MAX, NOME_DE_QUEM_PEGOU_MAX, tamanhoDoPapelNaFaixa, type DocumentoNoMapa } from '../../documentos/tipos'
import { readPinLeverDoor } from '../lever'
import { pisoLido } from '../pisos'
import { semCamadaTorta } from '../camadas/arquivo'
import { lerMinigameDoArquivo } from './minigamesDoArquivo'
import { lerPinoDoArquivo, semNotaDoMestre } from './pinoDoArquivo'
import { campoDoArquivo, ehObjetoDoArquivo, textoDoArquivo } from './leituraDoArquivo'

/**
 * DESAFIOS do disco (minigames fora do pino): campo NOVO e OPCIONAL, lido
 * desafio a desafio. O torto cai e os bons ficam: sem id ou com jogo que
 * este app não conhece (versão futura) o desafio não entra; lugar torto vira
 * "sem lugar" (o mestre ainda o convida); id repetido entra uma vez só.
 */
export function desafiosDoArquivo(lista: readonly Desafio[] | undefined): { desafios?: Desafio[] } {
  if (!Array.isArray(lista)) return {}
  const desafios: Desafio[] = []
  const ids = new Set<string>()
  for (const cru of lista) {
    const desafio = lerDesafioDoArquivo(cru)
    if (desafio === null || ids.has(desafio.id)) continue
    ids.add(desafio.id)
    desafios.push(desafio)
  }
  return desafios.length === 0 ? {} : { desafios }
}

function lerDesafioDoArquivo(cru: Desafio): Desafio | null {
  if (!ehObjetoDoArquivo(cru) || typeof cru.id !== 'string' || cru.id === '') return null
  const minigame = lerMinigameDoArquivo(cru.minigame)
  if (minigame === undefined) return null
  const portaLigada = readPinLeverDoor(cru.portaLigada)
  const barcoLigado = readPinLeverDoor(cru.barcoLigado)
  const eraPino = lerPinoDeAntes(cru.eraPino, cru.id)
  // PUZZLE: o progresso é lido só no desafio que é puzzle; o de um desafio que mudou de jogo não volta.
  const progressoDoPuzzle = minigame.jogo === 'puzzle' ? lerProgressoDoPuzzle(cru.progressoDoPuzzle) : undefined
  // NOME (editor de 21/11/2026, NOTAS §5.4): com `nomeProprio`, o nome é do mestre e fica. Sem ele, o nome de
  // fábrica de qualquer jogo (a "Dança com Dona Ziza" num Fogo) e o vazio viram o automático; outro texto é do mestre.
  const nomeGravado = textoDoArquivo(cru.nome, DESAFIO_NOME_MAX_LENGTH, '')
  const nome = cru.nomeProprio === true && nomeGravado !== '' ? { nome: nomeGravado, nomeProprio: true as const } : nomeDoDesafio({ minigame }, nomeGravado)
  // QUEM CHAMA de ficha (21/11/2026, campo novo e opcional): só com o mesmo nome do convite; torto não entra.
  const quem = lerQuemChama(cru.quem, minigame.jogo === 'puzzle' ? '' : minigame.npc)
  return {
    id: cru.id,
    ...nome,
    ...(quem === undefined ? {} : { quem }),
    lugar: lerLugarDoDesafio(cru.lugar),
    minigame,
    ...(portaLigada === undefined ? {} : { portaLigada }),
    ...(barcoLigado === undefined ? {} : { barcoLigado }),
    ...lerOutrosLugares(cru.outrosLugares),
    ...(Number.isInteger(cru.piso) ? { piso: cru.piso } : {}),
    ...lerTamanhoDoSelo(cru.tamanho),
    ...lerAnguloDoSelo(cru.angulo),
    ...(eraPino === undefined ? {} : { eraPino }),
    ...(progressoDoPuzzle === undefined ? {} : { progressoDoPuzzle }),
  }
}

/**
 * O TAMANHO do selo (21/11/2026): campo NOVO e OPCIONAL. Ausente (o mapa de
 * antes) ou torto = o padrão, e a chave não entra; número fora da faixa fica
 * na borda dela (`tamanhoDoSeloNaFaixa`), como o tamanho do papel.
 */
/** Quem chama de uma ficha: nome igual ao `npc` do convite, e os ids só se forem texto. Fora disso, `undefined`. */
function lerQuemChama(valor: unknown, npc: string): QuemChamaODesafio | undefined {
  if (!ehObjetoDoArquivo(valor)) return undefined
  const nome = campoDoArquivo(valor, 'nome')
  if (typeof nome !== 'string' || nome.trim() === '' || nome !== npc) return undefined
  const tokenId = campoDoArquivo(valor, 'tokenId')
  const acervoId = campoDoArquivo(valor, 'acervoId')
  return { nome, ...(typeof tokenId === 'string' && tokenId !== '' ? { tokenId } : {}), ...(typeof acervoId === 'string' && acervoId !== '' ? { acervoId } : {}) }
}

/** O GIRO do selo (21/11/2026): campo NOVO e OPCIONAL, em graus; ausente, torto ou 0 = sem giro, e a chave não entra. */
function lerAnguloDoSelo(valor: unknown): Pick<Desafio, 'angulo'> {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return {}
  const angulo = anguloDoSelo({ angulo: valor })
  return angulo === 0 ? {} : { angulo }
}

function lerTamanhoDoSelo(valor: unknown): Pick<Desafio, 'tamanho'> {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) return {}
  return { tamanho: tamanhoDoSeloNaFaixa(valor) }
}

/** Teto dos outros pontos do puzzle de cooperação (o 2 e o 3: `PONTOS_MAX` - 1). */
const OUTROS_LUGARES_MAX = 2

/**
 * COOPERAÇÃO (28/11/2026, campo novo e opcional): os outros pontos do puzzle,
 * cada um um lugar com o piso dele. Torto vira "sem lugar" e guarda a posição
 * na lista (o ponto 3 continua o 3). Nenhum marcado = o campo sai.
 */
function lerOutrosLugares(valor: unknown): Pick<Desafio, 'outrosLugares'> {
  if (!Array.isArray(valor)) return {}
  const lidos = valor.slice(0, OUTROS_LUGARES_MAX).map((outro): NonNullable<Desafio['outrosLugares']>[number] => {
    if (!ehObjetoDoArquivo(outro)) return { lugar: { tipo: 'nenhum' } }
    const lugar = lerLugarDoDesafio(campoDoArquivo(outro, 'lugar'))
    const piso = campoDoArquivo(outro, 'piso')
    return lugar.tipo === 'ponto' && typeof piso === 'number' && Number.isInteger(piso) && piso !== 0 ? { lugar, piso } : { lugar }
  })
  return lidos.some((outro) => outro.lugar.tipo !== 'nenhum') ? { outrosLugares: lidos } : {}
}

function lerLugarDoDesafio(valor: unknown): LugarDoDesafio {
  if (!ehObjetoDoArquivo(valor)) return { tipo: 'nenhum' }
  const tipo = campoDoArquivo(valor, 'tipo')
  if (tipo === 'ponto') {
    const x = campoDoArquivo(valor, 'x')
    const y = campoDoArquivo(valor, 'y')
    return typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y) ? { tipo: 'ponto', x, y } : { tipo: 'nenhum' }
  }
  if (tipo === 'objeto') {
    const propId = campoDoArquivo(valor, 'propId')
    return typeof propId === 'string' && propId !== '' ? { tipo: 'objeto', propId } : { tipo: 'nenhum' }
  }
  return { tipo: 'nenhum' }
}

/**
 * DOCUMENTOS NO CHÃO do disco (plano dos puzzles, §1.5 e §1.7): campo NOVO e
 * OPCIONAL, lido papel a papel. Ausente continua ausente; lista sem nenhum
 * papel bom abre sem o campo. O torto cai e os bons ficam: sem id, sem
 * `docId` ou sem lugar no mapa o papel não entra (ele só existe para estar
 * num ponto ou num objeto); id repetido entra uma vez só; no máximo
 * `DOCUMENTOS_NO_MAPA_MAX`. Mora aqui, e não em `documentos/leitor.ts`,
 * porque usa o lugar do desafio e o piso, que puxam o mapa inteiro.
 */
export function documentosDoArquivo(lista: unknown): Pick<MapData, 'documentos'> {
  if (!Array.isArray(lista)) return {}
  const documentos: DocumentoNoMapa[] = []
  const ids = new Set<string>()
  for (const cru of lista) {
    if (documentos.length >= DOCUMENTOS_NO_MAPA_MAX) break
    const documento = lerDocumentoNoMapa(cru)
    if (documento === null || ids.has(documento.id)) continue
    ids.add(documento.id)
    documentos.push(documento)
  }
  return documentos.length === 0 ? {} : { documentos }
}

function lerDocumentoNoMapa(cru: unknown): DocumentoNoMapa | null {
  if (!ehObjetoDoArquivo(cru)) return null
  const id = campoDoArquivo(cru, 'id')
  const docId = campoDoArquivo(cru, 'docId')
  const lugar = lerLugarDoDesafio(campoDoArquivo(cru, 'lugar'))
  if (!ehIdDeDocumento(id) || !ehIdDeDocumento(docId) || lugar.tipo === 'nenhum') return null
  const pego = lerPegoDoDocumento(campoDoArquivo(cru, 'pego'))
  return {
    id,
    docId,
    lugar,
    depois: campoDoArquivo(cru, 'depois') === 'some' ? 'some' : 'fica',
    ...(pego === undefined ? {} : { pego }),
    // PISOS: só inteiro na faixa e fora do térreo (`pisoLido`), como o passo de textura.
    ...pisoLido(cru),
    ...lerTamanhoDoPapel(campoDoArquivo(cru, 'tamanho')),
  }
}

/**
 * O TAMANHO do papel (20/11/2026): campo NOVO e OPCIONAL. Ausente (o mapa de
 * antes), torto ou 1 = o padrão, e a chave não entra; número fora da faixa
 * fica na borda dela (`tamanhoDoPapelNaFaixa`).
 */
function lerTamanhoDoPapel(valor: unknown): Pick<DocumentoNoMapa, 'tamanho'> {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) return {}
  const tamanho = tamanhoDoPapelNaFaixa(valor)
  return tamanho === 1 ? {} : { tamanho }
}

/** Quem pegou primeiro: nome aparado no teto (vazio vira "Alguém") e instante válido; o resto, ninguém pegou. */
function lerPegoDoDocumento(valor: unknown): DocumentoNoMapa['pego'] {
  if (!ehObjetoDoArquivo(valor)) return undefined
  const em = campoDoArquivo(valor, 'em')
  if (typeof em !== 'number' || !Number.isSafeInteger(em) || em < 0) return undefined
  return { por: textoDoArquivo(campoDoArquivo(valor, 'por'), NOME_DE_QUEM_PEGOU_MAX, '') || 'Alguém', em }
}

/**
 * O pino de antes de um desafio migrado, pela leitura de todo pino
 * (`lerPinoDoArquivo`): o torto dele cai como cairia na lista `pins`. Fica
 * com o id do desafio, e sem o desafio de jogo (que mora no próprio desafio).
 */
function lerPinoDeAntes(cru: Pin | undefined, id: string): Pin | undefined {
  if (!ehObjetoDoArquivo(cru) || typeof cru.x !== 'number' || typeof cru.y !== 'number') return undefined
  const { minigame: _doDesafio, minigameVisivel: _soDoRecorte, ...pino } = lerPinoDoArquivo(semCamadaTorta(semNotaDoMestre({ ...cru, id, kind: 'minigame' })))
  return pino
}
