import { join } from '@tauri-apps/api/path'
import { rotuloDaParte } from '../../lib/ajusteDaFicha'
import { lerContas } from '../../lib/contasNoDisco'
import { idDePastaValido, lerRpgDaPasta, rpgDoArquivo, type RpgDaPasta } from '../../lib/pastasDeMapas'
import { voltaMarcada } from '../../lib/pontos/ponteDosPontos'
import { trocasGuardadas } from '../../lib/trocas/trocasNoDisco'
import { subscribeToOpenings, useAdventureStore } from '../../stores/adventureStore'
import { useMundoDoLivroStore } from '../../stores/mundoDoLivroStore'
import { useNuvemStore } from '../../stores/nuvemStore'
import { sistemaPorId, useRpgStore } from '../../stores/rpgStore'
import { useToastStore } from '../../stores/toastStore'
import { abrirCopiaDaSala, fonteDaSalaSobre, type CopiaDaSalaNoDisco } from './chatSala'
import { comandosDaR1 } from './comandosDaR1'
import { pastaDaNuvemNoApp, pastaNoDisco, primitivasDoTauri, type PastaNoDisco } from './discoDaNuvem'
import { ligarEmissor } from './emissor'
import { lerBase, lerCampanhas, lerEstado, registrarCampanha, type CampanhaPublicada } from './estadoNoDisco'
import { gravarRpgLeve } from './gravadorLeve'
import { criarLaco, ESPERA_DEPOIS_DA_MUDANCA_MS, type Laco } from './laco'
import { corpoDosMembros, criarMembrosPendentes, type EnvioDaLista, type MembrosPendentes } from './membrosPendentes'
import { ponteComMidia } from './midiaNaNuvem'
import { ARQUIVO_DAS_MUDADAS_NO_DISCO, mudadasDaVolta, mudadasDoTexto, opsDaVolta, ORIGEM_DA_VOLTA, textoDasMudadas, textoEhDaVolta, type FichaMudadaNoDisco, type MudadasNoDisco } from './mudadasNoDisco'
import { ehFalha, falhaDoStatus, pedirComFalha, ponteSobre, transporteDoTauri, type TransporteDaNuvem } from './ponte'
import { abrirSincronizador, sincronizarEFechar, type AplicadorNoApp, type EscolhaDaDecisao, type Sincronizador } from './sincronizador'
import type { ResultadoNaFila } from '../../lib/nuvem/fila'
import { ehRegistro, proprio } from '../../lib/nuvem/json'

/**
 * O LOBBY LIGADO AO APP (docs/planos/lobby-jogadores-2026-11-05.md §5.5-5.6,
 * fatia A5): um sincronizador e um laço por campanha publicada
 * (`<appData>/nuvem/campanhas.json`), com o disco do Tauri, a ponte da R1, o
 * editor (`adventureStore`) e o indicador (`nuvemStore`). Quem chama:
 * `iniciarNuvem()` uma vez quando o app abre; a A6 chama `ligarCampanha`
 * depois de publicar e `decidirNoLobby` na lista "Mudanças para decidir".
 *
 * VOLTAR NO TEMPO (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md §5):
 * `fichasQueOLobbyRecusaria`, `pausarLobbyParaVoltar` e `gravarMudadasDaVolta`,
 * nesta ordem, antes de o app trocar os arquivos e reabrir.
 */

interface Ligada {
  sincronizador: Sincronizador
  laco: Laco
}

const ligadas = new Map<string, Ligada>()
/** As que estão abrindo agora: ligar a mesma duas vezes poria dois sincronizadores na mesma fila. */
const ligando = new Map<string, Promise<boolean>>()
/** O Lobby parou para voltar no tempo: nada liga até `religar`, e nem ele liga com a volta ainda marcada no disco. */
let pausado = false
let ouvindoAJanela = false

interface EsperandoAVolta {
  campanha: CampanhaPublicada
  motivo: string
  /** O aviso na tela, que sai quando a nova tentativa der certo. */
  avisoId: string
}

/** As campanhas que voltaram no tempo e cujas fichas ainda não entraram na fila: o app tenta ligar de novo sozinho. */
const esperandoAVolta = new Map<string, EsperandoAVolta>()

/** De quanto em quanto tempo a lista de contas (quem é membro) é relida. */
const RELER_CONTAS_MS = 60_000
let membros: ReadonlySet<string> = new Set()
let contasLidasEm = 0
/** A leitura em curso: as campanhas que ligam juntas esperam a mesma, em vez de seguir com `membros` vazio. */
let leituraDasContas: Promise<void> | null = null

function relerContasSePreciso(): Promise<void> {
  if (leituraDasContas !== null) return leituraDasContas
  if (Date.now() - contasLidasEm < RELER_CONTAS_MS) return Promise.resolve()
  contasLidasEm = Date.now()
  leituraDasContas = (async () => {
    const lidas = await lerContas()
    // Só a conta com e-mail entra em `membros` no servidor (§4.3): a sem e-mail edita pela sala como o mestre.
    if (lidas.lido) membros = new Set(lidas.arquivo.contas.filter((conta) => conta.email !== undefined).map((conta) => conta.id))
  })().finally(() => {
    leituraDasContas = null
  })
  return leituraDasContas
}

const aplicadorDoApp: AplicadorNoApp = {
  ajustarPastaAberta(pastaId, ajustar) {
    const { pasta, mudarRpgDaPasta } = useAdventureStore.getState()
    if (pasta === null || pasta.pastaId !== pastaId) return
    const personagens = ajustar(pasta.personagens)
    // `mudarRpgDaPasta` não emite (a mudança veio da nuvem), não marca a pasta como suja e não entra no Ctrl+Z.
    if (personagens !== null) mudarRpgDaPasta(pastaId, (rpg) => ({ ...rpg, personagens }))
  },
  async gravarRpg(pastaId, ajustar) {
    await gravarRpgLeve(pastaId, ajustar)
    // O mundo do livro aberto nesta pasta (porta Livros de regras) só lia a pasta ao abrir: mostrava a ficha velha
    // e, numa gravação que troca a ficha inteira, gravava esse valor velho por cima do que o Lobby trouxe.
    if (useMundoDoLivroStore.getState().aberto?.pastaId === pastaId) void useMundoDoLivroStore.getState().recarregar()
  },
  aoAbrirAPasta(pastaId, aoAbrir) {
    return subscribeToOpenings(() => {
      // O aviso sai antes de o mapa novo entrar; o `open` grava a pasta no mesmo passo, sem `await`, então o acerto vem logo depois dele.
      queueMicrotask(() => {
        if (useAdventureStore.getState().pasta?.pastaId === pastaId) aoAbrir()
      })
    })
  },
  rotuloNoHistorico(pastaId, ficha, parte, chave) {
    const { pasta } = useAdventureStore.getState()
    // O sistema da pasta só se sabe com ela aberta; fechada (ou sistema que não está neste computador), a linha leva a chave.
    const sistema = pasta === null || pasta.pastaId !== pastaId ? undefined : sistemaPorId(useRpgStore.getState().biblioteca, pasta.sistemaDeRpg)
    return sistema === undefined ? chave : rotuloDaParte(sistema, ficha, parte, chave)
  },
}

function agendar(fazer: () => void, ms: number): () => void {
  const id = setTimeout(fazer, ms)
  return () => clearTimeout(id)
}

function avisar(mensagem: string): void {
  useToastStore.getState().push('error', mensagem)
}

// ── C3: a cópia da sala do chat e a lista de jogadores que não chegou ──────

/** A cópia da sala não precisa do ritmo de 5 s das fichas: cada pedido acorda o DO, o recurso mais apertado (§7). */
const COPIA_DA_SALA_A_CADA_MS = 60_000

let membrosPendentes: Promise<MembrosPendentes> | null = null

/** Um só no app: a tela (`reenviarMembros`) e os laços mandam a lista pela mesma vez. */
export function membrosPendentesDoApp(): Promise<MembrosPendentes> {
  membrosPendentes ??= pastaDaNuvemNoApp().then((raiz) => criarMembrosPendentes(pastaNoDisco(primitivasDoTauri, raiz)))
  return membrosPendentes
}

/**
 * A lista de jogadores que ficou marcada (a tela não conseguiu mandar, ou o
 * app fechou no meio) vai de novo, relida do disco. Devolve o motivo da recusa
 * do servidor, que repetir não resolve; `null` = nada a dizer.
 */
async function reenviarMembrosPendentes(campanhaId: string, transporte: TransporteDaNuvem): Promise<string | null> {
  const pendentes = await membrosPendentesDoApp()
  if (!(await pendentes.pendentes()).has(campanhaId)) return null
  const recusas: string[] = []
  await pendentes.enviar([campanhaId], async (id): Promise<EnvioDaLista> => {
    const lidas = await lerContas()
    // Sem ler as contas não manda: a lista vazia tiraria todo mundo da campanha.
    if (!lidas.lido) return 'pendente'
    const resposta = await pedirComFalha(transporte, { rota: 'membros', campanhaId: id }, corpoDosMembros(lidas.arquivo.contas))
    if (!ehFalha(resposta) && resposta.status === 200) return 'confirmado'
    const falha = ehFalha(resposta) ? resposta : falhaDoStatus(resposta)
    if (falha.t !== 'erro') return 'pendente'
    recusas.push(falha.detalhe)
    return 'recusado'
  })
  return recusas[0] ?? null
}

interface ExtrasDaCampanha {
  campanhaId: string
  transporte: TransporteDaNuvem
  sala: CopiaDaSalaNoDisco
  /** Quando a cópia da sala foi pedida pela última vez; `null` = ainda não neste app aberto. */
  salaPedidaEm: number | null
  /** Cada aviso uma vez por campanha: o laço roda a cada 5 s. */
  avisados: Set<string>
}

function avisarUmaVez(extras: ExtrasDaCampanha, mensagem: string): void {
  if (extras.avisados.has(mensagem)) return
  extras.avisados.add(mensagem)
  avisar(mensagem)
}

/** Depois de um ciclo bom das fichas (rede e token valendo): a lista de jogadores pendente e a cópia da sala. Nunca lança. */
async function cuidarDosExtras(extras: ExtrasDaCampanha): Promise<void> {
  try {
    const recusa = await reenviarMembrosPendentes(extras.campanhaId, extras.transporte)
    if (recusa !== null) avisarUmaVez(extras, `O Lobby não aceitou a lista de jogadores: ${recusa}`)
  } catch (erro) {
    avisarUmaVez(extras, `A lista de jogadores do Lobby não foi guardada no disco: ${erro instanceof Error ? erro.message : String(erro)}`)
  }
  const agora = Date.now()
  if (extras.salaPedidaEm !== null && agora - extras.salaPedidaEm < COPIA_DA_SALA_A_CADA_MS) return
  extras.salaPedidaEm = agora
  try {
    const copia = await extras.sala.atualizar()
    // Sem rede passa sozinho no próximo; o resto (até a ponte de antes da C3R, que não conhece a rota) aparece uma vez.
    if (copia.t !== 'ok' && copia.t !== 'sem-rede') avisarUmaVez(extras, `A cópia do chat da sala não foi gravada: ${copia.detalhe}`)
  } catch (erro) {
    avisarUmaVez(extras, `A cópia do chat da sala não foi gravada: ${erro instanceof Error ? erro.message : String(erro)}`)
  }
}

function ouvirAJanela(): void {
  if (ouvindoAJanela) return
  ouvindoAJanela = true
  // Ao focar a janela, cada campanha consulta já (§5.5).
  const aoVoltar = (): void => {
    if (document.visibilityState !== 'visible') return
    for (const { laco } of ligadas.values()) laco.cutucar(0)
    tentarDeNovoDepoisDaVolta()
  }
  document.addEventListener('visibilitychange', aoVoltar)
  window.addEventListener('focus', aoVoltar)
  window.addEventListener('online', tentarDeNovoDepoisDaVolta)
}

function tentarDeNovoDepoisDaVolta(): void {
  for (const { campanha } of esperandoAVolta.values()) void ligarCampanha(campanha).catch(falhaAoLigar)
}

/** O Lobby não ligou porque a volta no tempo não foi adotada. O aviso não some sozinho, e só aparece de novo se o motivo mudar. */
function esperarAVolta(campanha: CampanhaPublicada, motivo: string): void {
  ouvirAJanela()
  useNuvemStore.getState().definirFalhaAoLigar(motivo)
  const deAntes = esperandoAVolta.get(campanha.campanhaId)
  if (deAntes?.motivo === motivo) return
  if (deAntes !== undefined) useToastStore.getState().dismiss(deAntes.avisoId)
  esperandoAVolta.set(campanha.campanhaId, { campanha, motivo, avisoId: useToastStore.getState().push('error', motivo, null) })
}

/** A campanha ligou: o aviso da volta que não tinha sido adotada sai da tela. */
function pararDeEsperarAVolta(campanhaId: string): void {
  const espera = esperandoAVolta.get(campanhaId)
  if (espera === undefined) return
  esperandoAVolta.delete(campanhaId)
  useToastStore.getState().dismiss(espera.avisoId)
  if (useNuvemStore.getState().falhaAoLigar === espera.motivo) useNuvemStore.getState().definirFalhaAoLigar(null)
}

/** Liga uma campanha publicada (ao abrir o app, ou logo depois de publicar). `false` = não ligou (o motivo vai para a tela). */
export function ligarCampanha(campanha: CampanhaPublicada): Promise<boolean> {
  if (pausado) return Promise.resolve(false)
  if (ligadas.has(campanha.campanhaId)) return Promise.resolve(true)
  const emCurso = ligando.get(campanha.campanhaId)
  if (emCurso !== undefined) return emCurso
  const ligacao = ligarAgora(campanha).finally(() => ligando.delete(campanha.campanhaId))
  ligando.set(campanha.campanhaId, ligacao)
  return ligacao
}

async function ligarAgora(campanha: CampanhaPublicada): Promise<boolean> {
  await relerContasSePreciso()
  const pasta = pastaNoDisco(primitivasDoTauri, await join(await pastaDaNuvemNoApp(), campanha.campanhaId))
  const transporte = transporteDoTauri()
  const extras: ExtrasDaCampanha = {
    campanhaId: campanha.campanhaId,
    transporte,
    sala: abrirCopiaDaSala(campanha.campanhaId, pasta, fonteDaSalaSobre(transporte)),
    salaPedidaEm: null,
    avisados: new Set(),
  }
  // O retrato ou a imagem de cartão trocados depois de publicar: o arquivo sobe antes da op que o cita.
  const r1 = comandosDaR1()
  const ponte = ponteComMidia(ponteSobre(transporte), {
    enviar: (midiaId) => r1.enviarMidia(campanha.campanhaId, campanha.pastaId, midiaId),
    aoDesistir: (_midiaId, motivo) => avisarUmaVez(extras, `Uma imagem não subiu ao Lobby (${motivo}). A mudança subiu; no site, a ficha mostra as iniciais no lugar dela.`),
  })
  let laco: Laco | null = null
  const aberto = await abrirSincronizador(campanha, {
    ponte,
    pasta,
    app: aplicadorDoApp,
    ligarEmissor: (destino) => ligarEmissor(campanha.pastaId, destino),
    ehMembro: (contaId) => membros.has(contaId),
    agora: () => Date.now(),
    novoId: () => crypto.randomUUID(),
    agendar,
    aoMudar: (situacao) => useNuvemStore.getState().atualizar({ ...situacao, campanhaId: campanha.campanhaId, pastaId: campanha.pastaId, nome: campanha.nome }),
    avisar,
    aoEnfileirar: () => laco?.cutucar(ESPERA_DEPOIS_DA_MUDANCA_MS),
    antesDaFila: trocasGuardadas,
  })
  if (!aberto.ok && aberto.tentarDeNovo === true) {
    esperarAVolta(campanha, aberto.motivo)
    return false
  }
  if (!aberto.ok) {
    useNuvemStore.getState().definirFalhaAoLigar(aberto.motivo)
    avisar(aberto.motivo)
    return false
  }
  const { sincronizador } = aberto
  laco = criarLaco(
    async () => {
      await relerContasSePreciso().catch(() => undefined)
      const resultado = await sincronizador.ciclo()
      if (resultado.t === 'ok') await cuidarDosExtras(extras)
      return resultado
    },
    {
      janelaVisivel: () => document.visibilityState === 'visible',
      campanhaAberta: () => useAdventureStore.getState().pasta?.pastaId === campanha.pastaId,
    },
    agendar,
    () => Date.now(),
  )
  ligadas.set(campanha.campanhaId, { sincronizador, laco })
  pararDeEsperarAVolta(campanha.campanhaId)
  ouvirAJanela()
  laco.iniciar()
  return true
}

function falhaAoLigar(erro: unknown): void {
  const motivo = `O Lobby não ligou: ${erro instanceof Error ? erro.message : String(erro)}`
  useNuvemStore.getState().definirFalhaAoLigar(motivo)
  avisar(motivo)
}

const AINDA_VAI_VOLTAR = 'A volta no tempo ainda vai acontecer, e o Lobby fica parado até lá. Feche todos os Labirintos e abra de novo.'
const NAO_DEU_PARA_CONFERIR = 'O Labirinto não conseguiu conferir se a volta no tempo ainda vai acontecer, então o Lobby fica parado. Feche todos os Labirintos e abra de novo.'

let avisoDaVoltaMarcada: { id: string; texto: string } | null = null

/** As fichas de uma volta esperam ser adotadas em alguma campanha: houve uma volta há pouco, mesmo que o Rust não responda. */
async function haFichasDeUmaVoltaEsperando(campanhas: readonly CampanhaPublicada[]): Promise<boolean> {
  const raiz = await pastaDaNuvemNoApp()
  const esperando = await Promise.all(
    campanhas.map(async ({ campanhaId }) => {
      const texto = await pastaNoDisco(primitivasDoTauri, await join(raiz, campanhaId)).ler(ARQUIVO_DAS_MUDADAS_NO_DISCO)
      return texto !== null && textoEhDaVolta(texto) && mudadasDoTexto(texto)?.feito === undefined
    }),
  )
  return esperando.includes(true)
}

/**
 * Com a volta ainda marcada, o disco de agora vai ser trocado na próxima abertura. Ligado
 * antes disso, o Lobby adotaria as `mudadas-no-disco.json` com as fichas de agora e as
 * daria por feitas: depois da troca, a vista dele venceria com as fichas novas. Devolve
 * por que não ligar; `null` = pode.
 */
async function porQueNaoLigar(campanhas: readonly CampanhaPublicada[], depoisDeUmaVolta: boolean): Promise<string | null> {
  try {
    return (await voltaMarcada()) ? AINDA_VAI_VOLTAR : null
  } catch {
    // Sem resposta: só segura o Lobby de quem mexeu com uma volta agora há pouco.
    return depoisDeUmaVolta || (await haFichasDeUmaVoltaEsperando(campanhas)) ? NAO_DEU_PARA_CONFERIR : null
  }
}

/** O aviso fica na tela até o Lobby ligar: parado em silêncio, o mestre acharia que o site está em dia. */
function avisarDaVoltaMarcada(texto: string | null): void {
  const { definirFalhaAoLigar, falhaAoLigar: falhaNaTela } = useNuvemStore.getState()
  if (avisoDaVoltaMarcada !== null && avisoDaVoltaMarcada.texto !== texto) {
    useToastStore.getState().dismiss(avisoDaVoltaMarcada.id)
    if (falhaNaTela === avisoDaVoltaMarcada.texto) definirFalhaAoLigar(null)
    avisoDaVoltaMarcada = null
  }
  if (texto === null) return
  // O mesmo texto troca o aviso que já está na tela; o que o mestre dispensou volta.
  avisoDaVoltaMarcada = { id: useToastStore.getState().push('error', texto, null), texto }
  definirFalhaAoLigar(texto)
}

/** Abre o Lobby de todas as campanhas publicadas. Nunca lança: a falha vira aviso. */
export function iniciarNuvem(): Promise<void> {
  return ligarTodas(false)
}

async function ligarTodas(depoisDeUmaVolta: boolean): Promise<void> {
  try {
    const raiz = pastaNoDisco(primitivasDoTauri, await pastaDaNuvemNoApp())
    const campanhas = await lerCampanhas(raiz)
    const motivo = await porQueNaoLigar(campanhas, depoisDeUmaVolta)
    avisarDaVoltaMarcada(motivo)
    if (motivo !== null) {
      pausado = true
      return
    }
    // Só o `religar` solta a pausa: a partida do app pode terminar com outra volta já começada.
    if (depoisDeUmaVolta) pausado = false
    // Todas juntas: uma na fila das outras ficaria sem emissor (a mudança do mestre nela sumiria no acerto) até a vez dela.
    const ligacoes = await Promise.allSettled(campanhas.map((campanha) => ligarCampanha(campanha)))
    for (const ligacao of ligacoes) if (ligacao.status === 'rejected') falhaAoLigar(ligacao.reason)
  } catch (erro) {
    falhaAoLigar(erro)
  }
}

/** Acrescenta a campanha recém-publicada à lista do disco e a liga (a A6 chama depois do `publicar`). */
export async function registrarELigar(campanha: CampanhaPublicada): Promise<boolean> {
  const raiz = pastaNoDisco(primitivasDoTauri, await pastaDaNuvemNoApp())
  await registrarCampanha(raiz, campanha)
  return ligarCampanha(campanha)
}

/** "Mudanças para decidir" (A6). */
export async function decidirNoLobby(campanhaId: string, opId: string, escolha: EscolhaDaDecisao): Promise<ResultadoNaFila> {
  const ligada = ligadas.get(campanhaId)
  if (ligada === undefined) return { ok: false, problemas: [{ opId, motivo: 'sem-decisao', detalhe: 'O Lobby desta campanha não está ligado' }] }
  return ligada.sincronizador.decidir(opId, escolha)
}

/** Depois de colar o token ("Conta na nuvem") ou de atualizar o app: os laços parados voltam. */
export function retomarLobby(): void {
  for (const { laco } of ligadas.values()) laco.retomar()
  tentarDeNovoDepoisDaVolta()
}

// ── Voltar no tempo ─────────────────────────────────────────────────────────

/** Lê um arquivo do ponto escolhido (o `pontos_ler` do Rust, com o id já preso por quem chama). `null` = não está no ponto. */
export type LerDoPonto = (caminho: string) => Promise<string | null>

/** Uma ficha do ponto que o Lobby não aceitaria, com o porquê em português. */
export interface FichaRecusada {
  nome: string
  motivo: string
}

export interface PausaDoLobby {
  /**
   * A volta não aconteceu agora: liga de novo todas as campanhas, a não ser que ela
   * continue marcada no disco (aí o Lobby segue parado, com um aviso que fica na tela).
   * Nunca lança (a falha vira aviso).
   */
  religar(): Promise<void>
}

interface VoltaDaCampanha {
  pasta: PastaNoDisco
  fichas: FichaMudadaNoDisco[]
  recusadas: FichaRecusada[]
}

/** As fichas do ponto. Lança quando o arquivo está ilegível: voltar para ele deixaria a campanha sem fichas. */
function rpgDoPontoNoTexto(texto: string, nome: string): RpgDaPasta {
  let valor: unknown
  try {
    valor = JSON.parse(texto)
  } catch {
    valor = null
  }
  if (!ehRegistro(valor) || !Array.isArray(proprio(valor, 'personagens'))) throw new Error(`As fichas de "${nome}" neste ponto estão danificadas.`)
  return rpgDoArquivo(valor)
}

/**
 * As fichas de agora, para o `antes` da volta: o `rpg.json`, que o Lobby parado
 * deixou igual à vista. Danificado (pode ser por isso que o mestre quer voltar),
 * nenhuma: sem `antes`, a adoção tira a diferença da cópia da nuvem.
 */
async function rpgDeAgora(pastaId: string): Promise<Pick<RpgDaPasta, 'personagens'>> {
  const lido = await lerRpgDaPasta(pastaId)
  return lido.ok ? lido.rpg : { personagens: [] }
}

/** O que a volta muda no Lobby de uma campanha, e o que ele recusaria. `null` = a pasta dela não está no ponto: nada a fazer. */
async function prepararVolta(campanha: CampanhaPublicada, raiz: string, lerDoPonto: LerDoPonto): Promise<VoltaDaCampanha | null> {
  const { campanhaId, pastaId, nome } = campanha
  if (!idDePastaValido(pastaId)) return null
  const texto = await lerDoPonto(`pastas/${pastaId}/rpg.json`)
  if (texto === null) return null
  const doPonto = rpgDoPontoNoTexto(texto, nome)
  const pasta = pastaNoDisco(primitivasDoTauri, await join(raiz, campanhaId))
  const naNuvem = (await lerBase(pasta))?.fichas ?? []
  const guardado = await pasta.ler(ARQUIVO_DAS_MUDADAS_NO_DISCO)
  const pendente = mudadasDoTexto(guardado)
  // Uma volta anterior não adotada cujo arquivo se estragou: o `rpg.json` já é o dela, e não o que o Lobby tem.
  const perdeuOAntes = pendente === null && guardado !== null && textoEhDaVolta(guardado)
  const fichas = mudadasDaVolta(perdeuOAntes ? { personagens: [] } : await rpgDeAgora(pastaId), doPonto, pendente)
  const estado = await lerEstado(pasta)
  // O envelope só serve para medir: as ops de verdade nascem na adoção, com o estado de lá.
  const envelope = { clienteId: estado?.clienteId ?? crypto.randomUUID(), quandoCliente: Date.now(), baseRev: estado?.revNoRpg ?? 0, loteId: crypto.randomUUID() }
  const recusadas = fichas.flatMap((mudada): FichaRecusada[] => {
    const ficha = doPonto.personagens.find((personagem) => personagem.id === mudada.id)
    if (ficha === undefined) return []
    const ops = opsDaVolta(mudada, ficha, { ficha: naNuvem.find((guardada) => guardada.id === mudada.id), loteNaFila: false }, envelope, () => crypto.randomUUID())
    return ops.ok ? [] : [{ nome: ficha.nome, motivo: ops.problema }]
  })
  return { pasta, fichas, recusadas }
}

/** Todas as campanhas publicadas, também a que não está ligada (a de uma volta anterior que ainda não foi adotada). */
async function prepararVoltas(lerDoPonto: LerDoPonto): Promise<VoltaDaCampanha[]> {
  const raiz = await pastaDaNuvemNoApp()
  const campanhas = await lerCampanhas(pastaNoDisco(primitivasDoTauri, raiz))
  const voltas = await Promise.all(campanhas.map((campanha) => prepararVolta(campanha, raiz, lerDoPonto)))
  return voltas.filter((volta) => volta !== null)
}

/**
 * 1º passo da volta, com o trabalho salvo e o Lobby ainda ligado: as fichas do
 * ponto que o Lobby recusaria. Vazia = pode começar; com alguma, a tela mostra
 * os nomes e não começa (o Lobby não ligaria depois). Lança quando as fichas do
 * ponto, ou o disco, não deixam conferir: também não é para começar.
 */
export async function fichasQueOLobbyRecusaria(lerDoPonto: LerDoPonto): Promise<FichaRecusada[]> {
  return (await prepararVoltas(lerDoPonto)).flatMap((volta) => volta.recusadas)
}

/**
 * 2º passo: para o Lobby de todas as campanhas. Cada uma faz o último ciclo
 * (até 10 s; sem rede, segue com a fila guardada) e deixa o `rpg.json` igual ao
 * que o Lobby tem, que é o que faz o `antes` da volta ser verdade. Dali em
 * diante nada liga, até `religar` (a volta foi cancelada) ou o app reabrir.
 */
export async function pausarLobbyParaVoltar(): Promise<PausaDoLobby> {
  pausado = true
  // A que estava abrindo termina de abrir para poder ser fechada: parar no meio deixaria o emissor ligado a ninguém.
  await Promise.allSettled([...ligando.values()])
  const paradas = [...ligadas.values()]
  ligadas.clear()
  for (const { laco } of paradas) laco.parar()
  await Promise.allSettled(paradas.map(({ sincronizador }) => sincronizarEFechar(sincronizador, agendar)))
  useNuvemStore.setState({ campanhas: {} })
  return { religar: () => ligarTodas(true) }
}

/**
 * 3º passo, com o Lobby parado e o ponto "antes de restaurar" já criado: grava
 * o `mudadas-no-disco.json` de cada campanha. É ele que, quando o app reabrir
 * com os arquivos do ponto, manda as fichas de volta ao Lobby em vez de deixar
 * o Lobby trazer as novas. Lança sem começar a gravar se alguma ficha seria
 * recusada. Cancelar a volta depois daqui não muda nada: com o `rpg.json` de
 * antes no lugar, a diferença é vazia.
 */
export async function gravarMudadasDaVolta(lerDoPonto: LerDoPonto): Promise<void> {
  // Ligado, o Lobby ainda mexe no `rpg.json`, e o `antes` gravado agora já nasceria velho.
  if (!pausado) throw new Error('O Lobby precisa estar parado para voltar no tempo.')
  const voltas = await prepararVoltas(lerDoPonto)
  const recusadas = voltas.flatMap((volta) => volta.recusadas)
  if (recusadas.length > 0) throw new Error(`O Lobby não aceita as fichas deste ponto: ${recusadas.map(({ nome, motivo }) => `${nome} (${motivo})`).join(', ')}.`)
  for (const { pasta, fichas } of voltas) {
    const mudadas: MudadasNoDisco = { versao: 1, id: crypto.randomUUID(), origem: ORIGEM_DA_VOLTA, quando: Date.now(), fichas }
    await pasta.reescrever(ARQUIVO_DAS_MUDADAS_NO_DISCO, textoDasMudadas(mudadas))
  }
}
