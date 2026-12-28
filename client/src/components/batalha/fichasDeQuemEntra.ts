import { ladoDoNpc, type LadoDoNpc } from '../../lib/batalha/equipes'
import { AVISO_SEM_HP, fichaDaEscolha, modelosDeNpc, quemPodeEntrar, type CandidatoDaBatalha, type EscolhaDaBatalha } from '../../lib/livros/combate'
import { familiaDa } from '../../lib/ligarFicha'
import type { Personagem } from '../../lib/personagem'
import { equipesAtivas, personagensAtivos, sistemaAtivo, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { sistemaPorId, useRpgStore } from '../../stores/rpgStore'
import { useToastStore } from '../../stores/toastStore'
import { fichasSelecionadasNoMapa } from './escolhaNoMapa'
import { porNpcNoLado } from './ladoDoNpcNaTela'
import { nomesNumerados } from './nomesNumerados'

/**
 * Conserto de 09/11/2026 (achados 2 e 3): o que a lista de quem entra precisa
 * ler e fazer, num lugar só, para o "Iniciar batalha" e o "Incluir na batalha"
 * usarem a MESMA lista: os candidatos da cena, quem já vem marcado, e a
 * criação das fichas de quem entra sem ficha.
 */

/** A ficha da lista não pôde ser gravada (o mapa não tem onde guardar personagem): nada começa pela metade. */
const NAO_CRIOU_AS_FICHAS = 'Não deu para criar as fichas: este mapa não guarda personagens. Ninguém entrou.'

/** A lista abriu filtrada pela seleção do mapa (segunda auditoria, achado 1): o mestre lê por que nem todos vieram marcados. */
const SO_AS_SELECIONADAS = 'Só as fichas selecionadas no mapa vieram marcadas'

/** A foto da cena no momento em que a lista abre (ela não é modal: token que sair do mapa no meio fica de fora ao confirmar). */
export interface ListaDeQuemEntra {
  candidatos: CandidatoDaBatalha[]
  jogadoresSemFicha: number
  /** QoL 26/11/2026: os tokens de jogador sem ficha pelo nome (com o número dos repetidos), na ordem do mapa. */
  jogadoresSemFichaNomes: { tokenId: string; nome: string }[]
  personagens: readonly Personagem[]
  modelos: Personagem[]
  /** O nome de cada token com o número dos repetidos ("Urso 1", "Urso 2"), pela ordem do mapa. */
  rotulos: ReadonlyMap<string, string>
  /** Quem vem marcado; ausente = todos com ficha de combate. */
  marcadosDePartida?: ReadonlySet<string>
  /** A seleção do mapa escolheu quem vem marcado: a linha que a lista mostra, com o "Todos" ao lado. `null` = a seleção não filtrou. */
  avisoDaSelecao: string | null
  /** B27: as fichas de combate escondidas no mapa, pelo nome: o Iniciar não as lista, e a tela diz que ficam de fora. No Incluir, vazio (ele as lista). */
  escondidas: string[]
  /** O lado de cada NPC com ficha quando a lista abriu. */
  ladoDe: (personagemId: string) => LadoDoNpc
}

/** O nome de cada ficha do mapa com o número dos repetidos; ficha sem nome não entra (segue com o nome da carta). */
export function rotulosDoMapa(): Map<string, string> {
  return nomesNumerados(
    useMapStore
      .getState()
      .map.tokens.filter((token) => token.name.trim() !== '')
      .map((token) => ({ id: token.id, nome: token.name })),
  )
}

/**
 * Lê a cena para a lista. O "Incluir" passa `jaNaOrdem` (quem já está na ordem
 * não aparece; a ficha escondida aparece, com "(escondida)" no nome, como no
 * "Fora da ordem" de antes). Chame ANTES de a lista tomar a seleção do mapa:
 * se o mestre tinha fichas selecionadas, só elas vêm marcadas (no Iniciar, com
 * os jogadores, e só se a seleção tem pelo menos um NPC). Sem seleção, ou só
 * com fichas de jogador selecionadas: no Iniciar, todos com ficha de combate;
 * no Incluir, ninguém sem seleção.
 *
 * B27 (28/12/2026): o Ctrl+D deixa selecionada só a ÚLTIMA cópia, e o Iniciar
 * abria com as outras desmarcadas sem ninguém ter escolhido isso. Com UM NPC
 * selecionado, as cópias da mesma ficha vêm marcadas com ele; dois ou mais são
 * uma escolha do mestre e valem como estão.
 */
export function lerQuemPodeEntrar(opcoes: { jaNaOrdem?: ReadonlySet<string> } = {}): ListaDeQuemEntra {
  const incluindo = opcoes.jaNaOrdem !== undefined
  const aventura = useAdventureStore.getState()
  const sistema = sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(aventura)) ?? null
  const daCena = useMapStore.getState().map.tokens.filter((token) => opcoes.jaNaOrdem?.has(token.id) !== true)
  const escondidas = new Set(daCena.filter((token) => token.hidden === true).map((token) => token.id))
  // `quemPodeEntrar` deixa a ficha escondida de fora (o Iniciar não a põe na ordem); o Incluir a mostra.
  const tokens = incluindo ? daCena.map((token) => ({ ...token, hidden: false })) : daCena
  const personagens = personagensAtivos(aventura)
  const equipes = equipesAtivas(aventura)
  const ehNpc = new Set(tokens.filter((token) => token.npc === true).map((token) => token.id))
  // O navio ou o carro sem ficha não é um jogador esquecido: nem entra na conta de quem ficou de fora.
  const veiculos = new Set(tokens.filter((token) => token.veiculo !== undefined && !ehNpc.has(token.id)).map((token) => token.id))
  const todos = quemPodeEntrar(tokens, personagens, sistema).filter((candidato) => candidato.situacao !== 'semFicha' || !veiculos.has(candidato.tokenId))
  // Token de JOGADOR sem ficha não ganha ficha mínima: fica fora da lista, e ela diz quantos.
  const candidatos = todos.filter((candidato) => candidato.situacao !== 'semFicha' || ehNpc.has(candidato.tokenId))
  const naLista = new Set(candidatos.filter((candidato) => candidato.situacao !== 'semHp').map((candidato) => candidato.tokenId))
  const selecionadas = fichasSelecionadasNoMapa().filter((tokenId) => naLista.has(tokenId))
  const fichasDeJogador = new Set(candidatos.filter((candidato) => personagens.find((personagem) => personagem.id === candidato.personagemId)?.tipo === 'jogador').map((candidato) => candidato.tokenId))
  const jogadores = candidatos.filter((candidato) => candidato.situacao === 'combate' && fichasDeJogador.has(candidato.tokenId)).map((candidato) => candidato.tokenId)
  // Segunda auditoria (09/11, achado 1): no Iniciar, a seleção só filtra quando tem NPC. Só a ficha de um jogador
  // selecionada (o que sobra depois de o mestre mover uma ficha) deixava todo NPC desmarcado: batalha sem inimigo.
  const soAsSelecionadas = selecionadas.length > 0 && (incluindo || selecionadas.some((tokenId) => !fichasDeJogador.has(tokenId)))
  const copias = incluindo || !soAsSelecionadas ? [] : copiasDaUnicaSelecionada(selecionadas.filter((tokenId) => !fichasDeJogador.has(tokenId)), candidatos, personagens)
  const marcados = soAsSelecionadas ? new Set(incluindo ? selecionadas : [...selecionadas, ...copias, ...jogadores]) : incluindo ? new Set<string>() : undefined
  const rotulos = rotulosDoMapa()
  if (incluindo) for (const candidato of candidatos) if (escondidas.has(candidato.tokenId)) rotulos.set(candidato.tokenId, `${rotulos.get(candidato.tokenId) ?? candidato.nome} (escondida)`)
  const naListaToda = new Set(candidatos.map((candidato) => candidato.tokenId))
  return {
    candidatos,
    jogadoresSemFicha: todos.length - candidatos.length,
    jogadoresSemFichaNomes: todos.filter((candidato) => !naListaToda.has(candidato.tokenId)).map((candidato) => ({ tokenId: candidato.tokenId, nome: rotulos.get(candidato.tokenId) ?? (candidato.nome.trim() || 'Ficha sem nome') })),
    personagens,
    modelos: modelosDeNpc(personagens),
    rotulos,
    ...(marcados === undefined ? {} : { marcadosDePartida: marcados }),
    avisoDaSelecao: !soAsSelecionadas ? null : avisoDeQuemVeioMarcado(selecionadas, copias, !incluindo && jogadores.some((tokenId) => !selecionadas.includes(tokenId)), rotulos),
    escondidas: incluindo ? [] : quemPodeEntrar(daCena.filter((token) => token.hidden === true).map((token) => ({ ...token, hidden: false })), personagens, sistema).filter((candidato) => candidato.situacao === 'combate').map((candidato) => rotulos.get(candidato.tokenId) ?? candidato.nome),
    ladoDe: (personagemId) => ladoDoNpc(personagemId, equipes, personagens),
  }
}

/** B27: as outras fichas de combate da mesma família (a ficha, o modelo dela e as cópias) quando só UM NPC está selecionado; senão, ninguém. */
function copiasDaUnicaSelecionada(npcsSelecionados: readonly string[], candidatos: readonly CandidatoDaBatalha[], personagens: readonly Personagem[]): string[] {
  const [unico, ...outros] = npcsSelecionados
  if (unico === undefined || outros.length > 0) return []
  const personagemId = candidatos.find((candidato) => candidato.tokenId === unico)?.personagemId
  const ficha = personagens.find((personagem) => personagem.id === personagemId)
  if (ficha === undefined) return []
  const familia = familiaDa(ficha, personagens)
  return candidatos.filter((candidato) => candidato.tokenId !== unico && candidato.situacao === 'combate' && candidato.personagemId !== null && familia.has(candidato.personagemId)).map((candidato) => candidato.tokenId)
}

/** Por que nem todos vieram marcados. No Iniciar os jogadores vêm junto: a linha diz, para o mestre não estranhar a jogadora que ele não selecionou. */
function avisoDeQuemVeioMarcado(selecionadas: readonly string[], copias: readonly string[], comOsJogadores: boolean, rotulos: ReadonlyMap<string, string>): string {
  if (copias.length === 0) return comOsJogadores ? `${SO_AS_SELECIONADAS}, com os jogadores.` : `${SO_AS_SELECIONADAS}.`
  const nome = selecionadas.map((tokenId) => rotulos.get(tokenId)).find((rotulo) => rotulo !== undefined)
  const selecionada = `a ficha selecionada no mapa${nome === undefined ? '' : ` (${nome})`}`
  return comOsJogadores ? `Vieram marcados ${selecionada}, as cópias dela e os jogadores.` : `Vieram marcadas ${selecionada} e as cópias dela.`
}

/**
 * A linha do "Incluir" antes de a lista abrir (segunda auditoria, achado 5):
 * quantas fichas da cena estão fora da ordem e, na própria linha, quantas a
 * lista não mostra e por quê (o aviso dizia 5 e a lista mostrava 4: o token de
 * jogador sem ficha e a ficha sem HP não entram). Sai da MESMA leitura da
 * lista (`lerQuemPodeEntrar` com `jaNaOrdem`). `null` = ninguém fora da ordem.
 */
export function avisoDeForaDaOrdem(lista: ListaDeQuemEntra): string | null {
  const naLista = lista.candidatos.filter((candidato) => candidato.situacao !== 'semHp').length
  const semHp = lista.candidatos.length - naLista
  const fora = lista.candidatos.length + lista.jogadoresSemFicha
  if (fora === 0) return null
  const conta = fora === 1 ? '1 ficha da cena está fora da ordem.' : `${fora} fichas da cena estão fora da ordem.`
  const deFora = [
    ...(lista.jogadoresSemFicha === 0 ? [] : [lista.jogadoresSemFicha === 1 ? '1 token de jogador sem ficha' : `${lista.jogadoresSemFicha} tokens de jogador sem ficha`]),
    ...(semHp === 0 ? [] : [semHp === 1 ? `1 ${AVISO_SEM_HP}` : `${semHp} fichas sem HP`]),
  ]
  if (deFora.length === 0) return conta
  return `${conta} A lista mostra ${naLista}: ${deFora.join(' e ')} ${fora - naLista === 1 ? 'fica' : 'ficam'} de fora.`
}

/**
 * O confirmar da lista: cria as fichas escolhidas (mínima ou variação do
 * modelo, com o nome do token; ficam nos NPCs de combate, decisão D3), liga
 * cada token à ficha nova e põe cada NPC no lado escolhido. Devolve os tokens
 * que entram, com a ficha de agora; `null` = não deu para gravar as fichas.
 */
export function prepararQuemEntra(escolhas: readonly EscolhaDaBatalha[], lados: ReadonlyMap<string, LadoDoNpc>): { id: string; characterId: string; name: string }[] | null {
  const aventura = useAdventureStore.getState()
  const sistema = sistemaPorId(useRpgStore.getState().biblioteca, sistemaAtivo(aventura))
  const porToken = new Map(useMapStore.getState().map.tokens.map((token) => [token.id, token]))
  const personagens = personagensAtivos(aventura)
  const novas = new Map<string, Personagem>()
  const fora: QuemFicouDeFora = { saiuDoMapa: 0, semSistema: 0, semFicha: 0 }
  for (const escolha of escolhas) {
    const token = porToken.get(escolha.tokenId)
    if (sistema === undefined || token === undefined) continue
    const ficha = fichaDaEscolha(escolha.como, sistema, token.name, personagens)
    if (ficha !== null) novas.set(escolha.tokenId, ficha)
  }
  if (novas.size > 0) {
    if (!aventura.adicionarPersonagens([...novas.values()])) {
      useToastStore.getState().push('error', NAO_CRIOU_AS_FICHAS)
      return null
    }
    // Cada ligação é um passo do desfazer do mapa, como o "Ligar token" da ficha.
    for (const [tokenId, ficha] of novas) useMapStore.getState().updateToken(tokenId, { characterId: ficha.id })
  }
  const rotulos = rotulosDoMapa()
  const entram: { id: string; characterId: string; name: string }[] = []
  for (const escolha of escolhas) {
    const token = porToken.get(escolha.tokenId)
    const characterId = novas.get(escolha.tokenId)?.id ?? token?.characterId ?? null
    // Token que saiu do mapa com a lista aberta, ou sem ficha: fica de fora, e o aviso diz por quê.
    if (token === undefined) {
      fora.saiuDoMapa += 1
      continue
    }
    if (characterId === null) {
      if (escolha.como.tipo !== 'propria' && sistema === undefined) fora.semSistema += 1
      else fora.semFicha += 1
      continue
    }
    const lado = lados.get(escolha.tokenId)
    if (lado !== undefined) porNpcNoLado(characterId, lado)
    // Achado 4: o nome numerado vai na carta, e dela para o registro ("Urso 2 usa Mão nua").
    entram.push({ id: token.id, characterId, name: rotulos.get(token.id) ?? token.name })
  }
  avisarQuemFicouDeFora(escolhas.length, entram.length, fora)
  return entram
}

/** Quantas fichas marcadas não entraram, por motivo. */
interface QuemFicouDeFora {
  saiuDoMapa: number
  semSistema: number
  semFicha: number
}

/**
 * Explorador 26/11/2026, bug 1: sem o sistema de regras ninguém ganha ficha
 * nova (a mínima e a variação do modelo saem dele). O motivo em palavras;
 * `null` = o sistema está carregado.
 */
function motivoDoSistemaQueFalta(): string | null {
  const id = sistemaAtivo(useAdventureStore.getState())
  if (id === undefined) return 'este mapa não tem sistema de regras (escolha um na aventura ou na pasta)'
  if (sistemaPorId(useRpgStore.getState().biblioteca, id) === undefined) return 'a biblioteca de sistemas de regras não carregou'
  return null
}

/** Bug 1: o "Iniciar com 3" que deixava a ordem vazia sem dizer nada. Quem ficou de fora vira um aviso com o motivo. */
function avisarQuemFicouDeFora(marcados: number, entraram: number, fora: QuemFicouDeFora): void {
  if (entraram >= marcados) return
  const motivos = [
    ...(fora.semSistema === 0 ? [] : [`${fora.semSistema} sem ficha: ${motivoDoSistemaQueFalta() ?? 'o sistema de regras não carregou'}`]),
    ...(fora.saiuDoMapa === 0 ? [] : [fora.saiuDoMapa === 1 ? '1 saiu do mapa com a lista aberta' : `${fora.saiuDoMapa} saíram do mapa com a lista aberta`]),
    ...(fora.semFicha === 0 ? [] : [`${fora.semFicha} sem ficha (o modelo escolhido não existe mais)`]),
  ].join('; ')
  if (entraram === 0) {
    useToastStore.getState().push('error', `Ninguém entrou na batalha: ${motivos}.`)
    return
  }
  const deFora = marcados - entraram
  useToastStore.getState().push('info', `${deFora} de ${marcados} ${deFora === 1 ? 'ficou' : 'ficaram'} fora da batalha: ${motivos}.`)
}
