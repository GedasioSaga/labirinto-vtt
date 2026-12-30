import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { ask } from '@tauri-apps/plugin-dialog'
import type { HostBridge } from '../net/hostBridge'
import { migrarMochilaAoAbrir } from '../net/nuvem/migracaoDaMochila'
import { conferirMochilaAoAbrir, marcarMapaImportado } from '../net/nuvem/mochilaPendenteNoApp'
import { motivoDaFalhaDeArquivo, motivoDaFalhaDeDisco, temPonteDoApp } from '../lib/foraDoApp'
import { pickBackgroundImage, importBackgroundImage } from '../lib/imageImport'
import { type FaltasDaExportacao, pickExportFolder, pickImportFolder } from '../lib/mapExport'
import { saveMapToAppData, saveMapToPath, pickMapJsonToOpen, openMapFile, openMapFileFirst, mapDirFor, type OpenedMapFile } from '../lib/mapFileIO'
import { imageExportFileName, type ImageExportOptions, type MapImageExporter } from '../lib/mapImageExport'
import { saveMapImage } from '../lib/mapImageSave'
import { levarMidiaDoMapaSolto } from '../lib/midiaDaPasta'
import { pastaAbertaDoArquivo, type PastaAberta } from '../lib/pastasDeMapas'
import { pedirPonto } from '../lib/pontos/pedirPonto'
import type { Ponto } from '../lib/pontos/ponteDosPontos'
import { oPainelTemDeFicar } from '../preludio/aoLado/estado'
import { temEndereco, useMapaNaTela } from '../preludio/mesa/mapaNaTela'
import type { AbrirNaMesa } from '../preludio/mesa/ponte'
import type { PendingRecoveryCopy } from '../lib/recoveryCopy'
import { withStoredTokens } from '../lib/storedTokens'
import { hasUnsavedWork, useAdventureStore } from '../stores/adventureStore'
import { guardarCopiaDasCondicoesAoAbrir } from '../stores/conversaoDasCondicoes'
import { guardarCopiaDasHabilidadesAoAbrir } from '../stores/conversaoDasHabilidades'
import { converterItensAoAbrir } from '../stores/conversaoDosItens'
import { esquecerOMapa, renomearNaMemoria } from '../stores/mapaNaMemoria'
import { useMapStore } from '../stores/mapStore'
import { terminarColocacao } from '../stores/colocacaoDoPreludio'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { useCronometroStore } from '../stores/cronometroStore'
import { usePatrulhaAndandoStore } from '../stores/patrulhaAndandoStore'
import { restoreRecoveryCopy, type RecoveryAutosave } from '../stores/recoveryAutosave'
import { useRotinaAndandoStore } from '../stores/rotinaAndandoStore'
import { gravarPastaDoMapa } from '../stores/rpgDaPasta'
import { saveOpenMap } from '../stores/sessionStore'
import { gravarTentativasAgora } from '../stores/tentativasNasFechadurasStore'
import { trocasDepoisDaCopia } from '../stores/trocasAbertas'
import { useToastStore, type ToastKind } from '../stores/toastStore'
import { useTrensStore } from '../stores/trensStore'
import type { PassoDaVolta, ResultadoDaVolta } from '../tipos/voltaNoTempo'
import type { MapData } from '../types/map'
import type { Screen } from '../types/screen'
import { MAP_SAVED_TEXT, reportFileError } from './ajudantesDoEditor'
import { avisarMapaDeFora } from './avisoDoMapaDeFora'
import { exportarMapaAberto, trazerPastaDoMapa } from './pastaDoMapa'
import { portasDaVolta } from './portasDaVolta'
import { UnsavedChangesDialog, type SaidaParaOInicio, type VoltaNoTempoPedida } from './UnsavedChangesDialog'
import { voltarNoTempo } from './voltarNoTempoDoApp'
import { importarUvtt } from '../lib/importarMapa/importarUvtt'

const AVENTURA_DANIFICADA =
  'A lista de cenas deste mapa (adventure.json) não pôde ser lida: só esta cena abriu, sem as fichas da aventura. As outras cenas continuam na pasta. Saia sem salvar e abra o mapa de novo: se era só o antivírus ou a nuvem segurando o arquivo, tudo volta. Se este aviso aparecer outra vez, use Carregar Mapa > Voltar no tempo. Se salvar agora, a aventura recomeça só com esta cena, e a lista de antes fica guardada ao lado.'

/** A campanha do Lobby fechou sem salvar depois de uma compra: o que valia continua valendo, e o Salvar ainda é do mestre. */
function avisarTrocasPorSalvar(): void {
  useToastStore.getState().push('info', 'As compras, as fichas do cassino e os itens que trocaram de mão depois do último Salvar continuam valendo. Salve o mapa para guardar de vez.')
}

/** O aviso do Exportar: o que faltou fica na tela até o mestre dispensar, porque noutro computador ele só descobriria tarde. */
function avisoDoExportado(destDir: string, { semAbrir, semImagem }: FaltasDaExportacao): [ToastKind, string] {
  const primeira = semImagem[0]
  if (semAbrir.length === 0 && primeira === undefined) return ['info', `Mapa exportado em ${destDir}`]
  const cenas = semAbrir.length === 0 ? '' : `, menos o que não abriu do disco: ${semAbrir.join(', ')}`
  const imagens =
    primeira === undefined
      ? ''
      : `, mas sem todas as imagens de: ${semImagem.map((falta) => falta.cena).join(', ')}. Motivo: ${motivoDaFalhaDeDisco(primeira.motivo)}. Resolva e exporte de novo na mesma pasta`
  return ['instrucao', `Mapa exportado em ${destDir}${cenas}${imagens}.`]
}

/** A troca de mapa que espera a resposta da pergunta de trabalho não salvo. */
export interface AberturaPendente {
  run: () => Promise<void>
  saida?: SaidaParaOInicio
  volta?: VoltaNoTempoPedida
}

/** O estado da janela "Exportar imagem": `null` fechada. */
export type EstadoDaExportacao = { busy: boolean; error: string | null; esperandoPecas?: boolean } | null

/** O que o abrir, salvar e exportar leem do App. */
export interface ContextoDoArquivo {
  map: MapData
  setBackground: (background: MapData['background']) => void
  setScreen: Dispatch<SetStateAction<Screen>>
  hostBridgeRef: RefObject<HostBridge | null>
  currentMapPath: string | null
  setCurrentMapPath: Dispatch<SetStateAction<string | null>>
  currentMapPathRef: RefObject<string | null>
  pendingOpen: AberturaPendente | null
  setPendingOpen: Dispatch<SetStateAction<AberturaPendente | null>>
  unsavedOpenerRef: RefObject<HTMLElement | null>
  recoveryAutosaveRef: RefObject<RecoveryAutosave | null>
  setRecoveryCopy: Dispatch<SetStateAction<PendingRecoveryCopy | null>>
  imageExporterRef: RefObject<MapImageExporter | null>
  esperasDoMapaRef: RefObject<(() => void)[]>
  setExportImageState: Dispatch<SetStateAction<EstadoDaExportacao>>
}

/** Abrir, salvar, importar e exportar o mapa (menu Arquivo, Ctrl+S, Início e o menu inicial), com a pergunta de trabalho não salvo. */
export interface AcoesDoArquivo {
  handleSave: () => Promise<void>
  handleGoHome: () => void
  abrirNaMesaPeloRoteiro: AbrirNaMesa
  handleOpen: () => void
  handleOpenSavedPath: (path: string) => void
  /** O mestre apagou ou renomeou um mapa na lista: o que ficou na memória acompanha o arquivo. */
  aoApagarDoDisco: (chave: string) => void
  mapaEmJogo: (chave: string) => boolean
  aoRenomearNoDisco: (chave: string, nome: string) => void
  /** Volta a campanha para um ponto. Só responde se ela não voltou: quando volta, o app reinicia. */
  handleVoltarNoTempo: (ponto: Ponto, andar: (passo: PassoDaVolta) => void) => Promise<ResultadoDaVolta>
  unsavedDialog: ReactNode
  handleCreate: (newMap: MapData) => void
  handleRecover: (pending: PendingRecoveryCopy) => void
  handleDiscardRecovery: (pending: PendingRecoveryCopy) => Promise<void>
  handleImportBackground: () => Promise<void>
  handleExportFolder: () => Promise<void>
  handleExportImage: (options: ImageExportOptions) => Promise<void>
  handleImportFolder: () => void
  handleImportUvtt: () => void
}

export function acoesDoArquivo(ctx: ContextoDoArquivo): AcoesDoArquivo {
  const {
    map,
    setBackground,
    setScreen,
    hostBridgeRef,
    currentMapPath,
    setCurrentMapPath,
    currentMapPathRef,
    pendingOpen,
    setPendingOpen,
    unsavedOpenerRef,
    recoveryAutosaveRef,
    setRecoveryCopy,
    imageExporterRef,
    esperasDoMapaRef,
    setExportImageState,
  } = ctx

  /**
   * Salva o mapa em edição de volta na origem (`currentMapPath`) quando ela
   * existe; um mapa novo (`currentMapPath === null`) ainda não tem origem,
   * então cai em `saveMapToAppData` e passa a ter uma a partir daqui. Numa
   * aventura grava todas as cenas pendentes e o `adventure.json`
   * (`useAdventureStore.flush`). Compartilhado por `handleSave`,
   * `handleGoHome` e `saveAndOpen` — só o que acontece depois muda.
   *
   * Já marca como salvo SÓ o que foi gravado (`saveOpenMap` e `flush`): a
   * edição feita enquanto o disco grava continua não salva. Quem chama não
   * deve chamar `markSaved()` depois — isso marcaria o mapa de agora.
   */
  const gravarOMapa = async (): Promise<string> => {
    // "Guardar ficha" tira a ficha do mapa, não do arquivo: gravar sem ela e
    // fechar a janela a apagaria para sempre (a cópia só vive na ponte da sala).
    const stored = hostBridgeRef.current?.storedTokens() ?? []
    // CRONÔMETRO: o que está contando vai à mesa com o restante de agora (pausado). Só aqui: o relógio sozinho não grava.
    useCronometroStore.getState().guardarNaMesa(Date.now())
    const adventureState = useAdventureStore.getState()
    if (adventureState.adventure !== null) {
      const path = await adventureState.flush(stored)
      setCurrentMapPath(path)
      // A ficha da PASTA DE MAPAS grava junto (`rpg.json` da pasta); a falha dela vira aviso próprio.
      await gravarPastaDoMapa()
      return path
    }
    // A mídia das mochilas vai para a pasta irmã do arquivo (`levarMidiaDoMapaSolto`),
    // depois do `map.json`: o mapa levado a outro computador abre com as imagens de item.
    if (currentMapPath) {
      const path = currentMapPath
      const saved = await saveOpenMap(async (saving) => {
        const forDisk = withStoredTokens(saving, stored)
        await saveMapToPath(forDisk, path)
        return forDisk
      })
      await levarMidiaDoMapaSolto(path, saved)
      await gravarPastaDoMapa()
      return path
    }
    const { path, saved } = await saveOpenMap(async (saving) => {
      const forDisk = withStoredTokens(saving, stored)
      return { path: await saveMapToAppData(forDisk), saved: forDisk }
    })
    setCurrentMapPath(path)
    await levarMidiaDoMapaSolto(path, saved)
    return path
  }

  /** Grava e pede um ponto da campanha: só pede, então o Salvar não espera nem falha por ele. */
  const persistMap = async (): Promise<string> => {
    const path = await gravarOMapa()
    pedirPonto('salvar')
    return path
  }

  const handleSave = async () => {
    try {
      await persistMap()
      useToastStore.getState().push('info', MAP_SAVED_TEXT)
    } catch (err) {
      reportFileError('salvar o mapa', err)
    }
  }

  /**
   * Sair para o menu encerra a sessão de jogo: as rotinas, as patrulhas e os
   * trens param, senão os jogadores seguiam vendo o NPC andar.
   */
  const pararAndancasDaSessao = () => {
    useRotinaAndandoStore.getState().reset()
    usePatrulhaAndandoStore.getState().reset()
    useTrensStore.getState().pararTodos()
  }

  /**
   * Voltar ao início passa pela mesma pergunta do "Abrir": sem trabalho
   * pendente sai direto; com trabalho, Salvar e continuar / Descartar /
   * Cancelar. Antes salvava calado e, se salvar falhava (sempre, no
   * navegador), prendia o mestre no mapa. As rotinas só param depois que o
   * mestre decide sair; no "Salvar e continuar" param ANTES de gravar, senão
   * um passo depois da gravação sujava o mapa e o "Abrir" do menu avisava
   * trabalho não salvo.
   *
   * O texto por salvar no Prelúdio ao lado do mapa sairia da tela junto: o
   * mestre fica, com o painel e o motivo à vista, e decide.
   */
  const handleGoHome = () => {
    if (oPainelTemDeFicar()) return
    askBeforeReplacingMap(
      async () => {
        pararAndancasDaSessao()
        // O "Pôr no mapa" que ainda esperava o clique era deste mapa: sem isto, o clique no próximo poria o verbete lá.
        terminarColocacao('cancelado')
        setScreen('menu')
        // Fechar a aventura: a tentativa que a espera de 1 s segurava vai ao disco já.
        await gravarTentativasAgora()
      },
      { antesDeSalvar: pararAndancasDaSessao },
    )
  }

  /**
   * Põe no editor o que `openMapFileFirst` leu: o mapa pedido na hora e, se
   * ele é cena de uma aventura, as outras cenas na lista, "carregando" até
   * chegarem do disco. O store marca o ponto de sincronia com o disco
   * (`markSaved`) — portal antigo convertido ao abrir continua pendente,
   * porque a conversão ainda não foi gravada.
   */
  const openInEditor = (opened: OpenedMapFile, pasta: PastaAberta | null) => {
    // Vale para toda porta (lista, seletor, link do Prelúdio, importar): o clique que faltava era no mapa que sai.
    terminarColocacao('cancelado')
    // Não espera as cenas de fundo: a promessa nunca rejeita (a cena que não
    // abre vira "indisponível" dentro do store).
    void useAdventureStore.getState().open(opened, pasta)
    setCurrentMapPath(opened.path)
  }

  /**
   * Lê o arquivo e a PASTA DE MAPAS dele antes de pôr no editor: a ficha que
   * herda da pasta já abre com os personagens dela, sem piscar os do mapa.
   * A aventura abre na CENA INICIAL (`startSceneId`), não na cena do arquivo
   * — o card da lista aponta para o arquivo da cena salva por último.
   */
  const openMapFileWithFolder = async (path: string) => {
    // REWORK DAS HABILIDADES (E2): a cópia das fichas como estavam, UMA vez, antes de qualquer gravação; a conversão é só na leitura (nunca lança).
    await guardarCopiaDasHabilidadesAoAbrir(path)
    // REWORK DAS CONDIÇÕES (E2): a cópia das fichas que tocam em condição, UMA vez, antes de qualquer gravação; a condição de antes ganha as peças só na leitura (nunca lança).
    await guardarCopiaDasCondicoesAoAbrir(path)
    // MOCHILA NA FICHA: a migração grava nas fichas ANTES de o editor lê-las (nunca lança).
    await migrarMochilaAoAbrir(path)
    // SISTEMA DE ITENS REFEITO (E1): os cartões das abas Armas e Itens passam para a mochila, antes de o editor ler as fichas (nunca lança).
    await converterItensAoAbrir(path)
    // O mapa que entrou numa pasta convertida: o que só os bonecos dele têm vira pendente antes do espelho (nunca lança).
    await conferirMochilaAoAbrir(path)
    const opened = await openMapFileFirst(path, true)
    openInEditor(opened, await pastaAbertaDoArquivo(opened.path))
    if (opened.aventuraDanificada === true) useToastStore.getState().push('instrucao', AVENTURA_DANIFICADA)
    if (opened.trocasPorSalvar === true) avisarTrocasPorSalvar()
    void avisarMapaDeFora(opened.path)
  }

  /** Abre pelo seletor de arquivo. Não checa trabalho não salvo — quem checa é `askBeforeReplacingMap`. */
  const openMapFromPicker = async () => {
    try {
      const path = await pickMapJsonToOpen()
      if (!path) return
      await openMapFileWithFolder(path)
      setScreen('editor')
    } catch (err) {
      reportFileError('abrir o mapa', err)
    }
  }

  /** Abre um caminho já escolhido (lista "Carregar Mapa"). Mesma regra de checagem acima. */
  const openMapFromPath = async (path: string) => {
    try {
      await openMapFileWithFolder(path)
      setScreen('editor')
    } catch (err) {
      reportFileError('abrir o mapa', err)
    }
  }

  /**
   * Porta única de toda troca de mapa: com trabalho não salvo, PERGUNTA antes
   * e o seletor de arquivo só abre depois da resposta; sem trabalho pendente,
   * abre direto — abrir um mapa logo depois de salvar não pergunta nada.
   */
  const askBeforeReplacingMap = (run: () => Promise<void>, saida?: SaidaParaOInicio, volta?: VoltaNoTempoPedida): void => {
    if (!hasUnsavedWork()) {
      void run()
      return
    }
    unsavedOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPendingOpen({ run, saida, volta })
  }

  const salaAberta = () => (hostBridgeRef.current?.room() ?? null) !== null

  /** Há jogadores neste mapa agora: apagá-lo pela lista tira a tela deles. */
  const mapaEmJogo = (chave: string) => salaAberta() && temEndereco(currentMapPathRef.current, chave)

  /**
   * PRELÚDIO (F4): o link de cena ou pino do roteiro abre o mapa dele, na cena
   * e no pino. Trocar de mapa passa pela mesma pergunta de trabalho não salvo;
   * o Prelúdio a faz na tela dele e manda a resposta (`naoSalvo`).
   */
  const abrirNaMesaPeloRoteiro: AbrirNaMesa = async (alvo, naoSalvo) => {
    const avisar = (texto: string, tipo: ToastKind) => useToastStore.getState().push(tipo, texto)
    try {
      const { abrirNaMesa } = await import('../preludio/mesa/irParaAMesa')
      return await abrirNaMesa(
        alvo,
        {
          caminhoAberto: () => currentMapPathRef.current,
          noEditor: () => useMapaNaTela.getState().editor,
          salaAberta,
          abrirArquivo: openMapFileWithFolder,
          // O canvas descarta o pedido de câmera que chega antes de montar: o link espera o mapa ficar pronto.
          irAoEditor: () => {
            setScreen('editor')
            return imageExporterRef.current !== null ? Promise.resolve() : new Promise<void>((pronto) => esperasDoMapaRef.current.push(pronto))
          },
          comTrabalhoNaoSalvo: () => (hasUnsavedWork() ? useMapStore.getState().map.name.trim() || 'Mapa sem nome' : null),
          salvar: async () => void (await persistMap()),
          antesDeTrocar: askBeforeReplacingMap,
          avisar,
        },
        naoSalvo,
      )
    } catch {
      const motivo = 'Não deu para abrir o mapa do link. Feche e abra o Labirinto de novo.'
      avisar(motivo, 'error')
      return { t: 'falhou', motivo }
    }
  }

  const handleOpen = () => askBeforeReplacingMap(openMapFromPicker)

  const handleOpenSavedPath = (path: string) => askBeforeReplacingMap(() => openMapFromPath(path))

  const aoApagarDoDisco = (chave: string) => {
    if (!temEndereco(currentMapPathRef.current, chave)) return
    esquecerOMapa()
    setCurrentMapPath(null)
  }

  const aoRenomearNoDisco = (chave: string, nome: string) => {
    if (temEndereco(currentMapPathRef.current, chave)) renomearNaMemoria(nome)
  }

  const handleVoltarNoTempo: AcoesDoArquivo['handleVoltarNoTempo'] = (ponto, andar) =>
    voltarNoTempo(ponto, portasDaVolta((seguir, aoFicar) => askBeforeReplacingMap(seguir, undefined, { aoFicar })), andar)

  const closeUnsavedDialog = () => {
    setPendingOpen(null)
    unsavedOpenerRef.current?.focus()
    unsavedOpenerRef.current = null
  }

  /**
   * "Descartar e sair" joga fora mesmo: o mapa da memória não volta por nenhum
   * caminho, e a pergunta não se repete no menu. Com a mesa aberta os jogadores
   * seguem nele, então ele volta ao que está salvo; sem mesa, fecha.
   */
  const descartarESair = async (sair: () => Promise<void>) => {
    const path = currentMapPathRef.current
    if (path === null || !salaAberta()) {
      const saindo = sair()
      esquecerOMapa()
      setCurrentMapPath(null)
      return saindo
    }
    try {
      await openMapFileWithFolder(path)
    } catch (err) {
      // Não releu: nada se perde calado. O desenho continua marcado como não salvo, e a pergunta volta.
      reportFileError('voltar ao mapa salvo', err)
    }
    return sair()
  }

  const discardAndOpen = () => {
    const pending = pendingOpen
    setPendingOpen(null)
    unsavedOpenerRef.current = null
    if (pending) void (pending.saida === undefined ? pending.run() : descartarESair(pending.run))
  }

  const saveAndOpen = async () => {
    const pending = pendingOpen
    // Quem pediu (Voltar ao início) para o que sujaria o mapa durante a gravação.
    if (pending?.saida) pending.saida.antesDeSalvar()
    try {
      await persistMap()
      useToastStore.getState().push('info', MAP_SAVED_TEXT)
    } catch (err) {
      // Falhou salvar: a pergunta CONTINUA aberta. Fechar aqui descartaria o
      // desenho exatamente no caso em que ele não chegou ao disco.
      reportFileError('salvar o mapa', err)
      return
    }
    setPendingOpen(null)
    unsavedOpenerRef.current = null
    if (pending) void pending.run()
  }

  const unsavedDialog = pendingOpen ? (
    <UnsavedChangesDialog
      onSaveAndContinue={() => void saveAndOpen()}
      onDiscardAndContinue={discardAndOpen}
      onCancel={closeUnsavedDialog}
      destino={pendingOpen.volta ? 'voltar' : pendingOpen.saida ? 'inicio' : 'abrir'}
    />
  ) : null

  /**
   * "Criar" do Novo mapa, pela mesma porta do "Abrir" (`askBeforeReplacingMap`):
   * com trabalho não salvo (ficha mexida fora do editor, salvamento que falhou
   * ao sair para o Início), pergunta antes de trocar o mapa.
   */
  const handleCreate = (newMap: MapData) =>
    askBeforeReplacingMap(async () => {
      // MAPA JÁ É AVENTURA: o mapa novo já nasce aventura de uma cena (o primeiro Salvar grava o
      // `adventure.json` na pasta do id dele). Onda 2, item 11 (Frente D) — mapa recém-criado, sem edição
      // nenhuma ainda: não conta como "trabalho não salvo" (`abrirMapaNovo` marca salvo; decisão de
      // produto documentada no CONTRATO da frente). A pasta sai já aqui (a batalha guardada e o Prelúdio
      // acham a mesa por ela); fora do app instalado não há pasta, e o Salvar a acha depois.
      const pasta = await mapDirFor(newMap.id).catch(() => null)
      useAdventureStore.getState().abrirMapaNovo(newMap, pasta)
      setCurrentMapPath(null)
      setScreen('editor')
    })

  /**
   * "Recuperar" do menu (`restoreRecoveryCopy`): o trabalho não salvo volta
   * ao editor como NÃO salvo, apontado para o arquivo de onde veio, e a cópia
   * passa a ser desta abertura — Salvar a apaga. Como toda troca de mapa,
   * pergunta antes se há trabalho não salvo no editor. Falhou: a oferta fica.
   */
  const handleRecover = (pending: PendingRecoveryCopy) =>
    askBeforeReplacingMap(async () => {
      const { copy } = pending
      try {
        // MOCHILA NA FICHA: o trabalho recuperado entra na migração com a hora da cópia.
        if (copy.mapPath !== null) {
          await guardarCopiaDasHabilidadesAoAbrir(copy.mapPath)
          await guardarCopiaDasCondicoesAoAbrir(copy.mapPath)
          await migrarMochilaAoAbrir(copy.mapPath, copy)
          await converterItensAoAbrir(copy.mapPath)
          await conferirMochilaAoAbrir(copy.mapPath, copy)
        }
        const comTrocas = { porSalvar: false }
        const abrirDoDisco = async (path: string) => {
          const opened = await openMapFile(path)
          if (opened.trocasPorSalvar === true) comTrocas.porSalvar = true
          return opened
        }
        // Com a pasta do mapa, como na abertura normal: o mapa que herda volta com as fichas (e a mochila) da pasta.
        setCurrentMapPath(await restoreRecoveryCopy(copy, abrirDoDisco, pastaAbertaDoArquivo, trocasDepoisDaCopia))
        if (comTrocas.porSalvar) avisarTrocasPorSalvar()
      } catch (err) {
        reportFileError('recuperar o trabalho não salvo', err)
        return
      }
      recoveryAutosaveRef.current?.adoptExistingCopy(pending)
      setRecoveryCopy(null)
      setScreen('editor')
    })

  /** "Descartar cópia" do menu: apaga a cópia de vez, depois de o mestre confirmar (não tem volta). */
  const handleDiscardRecovery = async (pending: PendingRecoveryCopy) => {
    const texto = `Descartar a cópia de recuperação de "${pending.copy.map.name}"? O trabalho não salvo dela se perde de vez.`
    const confirmou = isTauri() ? await ask(texto, { title: 'Labirinto', kind: 'warning', okLabel: 'Descartar', cancelLabel: 'Cancelar' }) : window.confirm(texto)
    if (!confirmou) return
    recoveryAutosaveRef.current?.discardPreviousCopy(pending)
    setRecoveryCopy(null)
  }

  const handleImportBackground = async () => {
    try {
      const sourcePath = await pickBackgroundImage()
      if (!sourcePath) return
      const mapDir = await mapDirFor(map.id)
      const destPath = await importBackgroundImage(sourcePath, mapDir)
      setBackground({ type: 'image', src: destPath })
    } catch (err) {
      reportFileError('importar a imagem de fundo', err)
    }
  }

  const handleExportFolder = async () => {
    try {
      const destDir = await pickExportFolder()
      if (!destDir) return
      const faltas = await exportarMapaAberto(hostBridgeRef.current?.storedTokens() ?? [], destDir)
      // O mestre precisa ver que deu certo e onde a pasta foi parar, como no "Exportar imagem".
      useToastStore.getState().push(...avisoDoExportado(destDir, faltas))
    } catch (err) {
      reportFileError('exportar o mapa', err)
    }
  }

  /**
   * "Exportar imagem" confirmado: gera o PNG da cena pelo canvas e grava onde
   * o mestre escolher. Falha fica DENTRO da janela, perto do botão, com as
   * opções como estavam; cancelar a janela de salvar só volta ao diálogo.
   */
  const handleExportImage = async (options: ImageExportOptions) => {
    const exporter = imageExporterRef.current
    if (exporter === null) {
      setExportImageState({ busy: false, error: 'O mapa ainda está carregando. Tente de novo em instantes.' })
      return
    }
    setExportImageState({ busy: true, error: null })
    try {
      let faltaram = 0
      const bytes = await exporter({ ...options, preludio: usePreludioNaMesa.getState().mesa?.leitorDe(null) }, {
        esperando: () => setExportImageState({ busy: true, error: null, esperandoPecas: true }),
        faltaram: (quantos) => void (faltaram = quantos),
      })
      const saved = await saveMapImage(bytes, imageExportFileName(useMapStore.getState().map.name))
      if (saved === null) {
        setExportImageState({ busy: false, error: null })
        return
      }
      setExportImageState(null)
      useToastStore.getState().push('info', `Imagem exportada: ${saved}`)
      if (faltaram > 0) {
        useToastStore.getState().push('instrucao', `${faltaram === 1 ? 'O desenho de 1 peça não ficou pronto' : `O desenho de ${faltaram} peças não ficou pronto`} a tempo e saiu simples. Exporte de novo daqui a pouco.`)
      }
    } catch (err) {
      setExportImageState({ busy: false, error: `Não foi possível exportar a imagem: ${motivoDaFalhaDeArquivo(err, temPonteDoApp())}` })
    }
  }

  const importarPastaDoMapa = async () => {
    try {
      const sourceDir = await pickImportFolder()
      if (!sourceDir) return
      const importado = await trazerPastaDoMapa(sourceDir)
      if (importado === null) return
      // Importar por cima de um mapa que já está numa pasta convertida: anota para a abertura conferir os bonecos.
      await marcarMapaImportado(importado.id)
      // Já está no disco sem ninguém ter salvado: sem um ponto que o cite, a lixeira não saberia que ele era da campanha.
      pedirPonto('salvar')
      // O mapa importado já ganha pasta própria em maps/ — mesma lógica de
      // "sincronizar currentMapPath com a origem" de handleOpen, senão o próximo
      // Salvar/Início gravaria por engano no caminho do mapa anterior.
      await openMapFileWithFolder(importado.path)
    } catch (err) {
      reportFileError('importar a pasta do mapa', err)
    }
  }

  /** Importar abre o mapa importado no lugar do aberto: a mesma pergunta do "Abrir", senão o trabalho não salvo e a cópia de recuperação dele sumiam. */
  const handleImportFolder = () => askBeforeReplacingMap(importarPastaDoMapa)

  /** MAPA PRONTO (22/12/2026, item 27, `lib/importarMapa/importarUvtt.ts`): os mesmos cuidados do importar pasta. */
  const importarMapaPronto = async () => {
    try {
      const importado = await importarUvtt()
      if (importado === null) return
      if (!importado.ok) {
        useToastStore.getState().push('error', importado.erro)
        return
      }
      await marcarMapaImportado(importado.id)
      pedirPonto('salvar')
      await openMapFileWithFolder(importado.caminho)
      // A câmera ainda é a do mapa de antes: o recém-chegado aparece inteiro.
      const { width, height, grid } = useMapStore.getState().map
      const [largura, altura] = [width * grid, height * grid]
      useAdventureStore.getState().goToPoint(null, { x: largura / 2, y: altura / 2 }, { minX: 0, minY: 0, maxX: largura, maxY: altura })
      useToastStore.getState().push('info', importado.resumo)
    } catch (err) {
      reportFileError('importar o mapa pronto', err)
    }
  }
  const handleImportUvtt = () => askBeforeReplacingMap(importarMapaPronto)

  return {
    handleSave,
    handleGoHome,
    abrirNaMesaPeloRoteiro,
    handleOpen,
    handleOpenSavedPath,
    aoApagarDoDisco,
    mapaEmJogo,
    aoRenomearNoDisco,
    handleVoltarNoTempo,
    unsavedDialog,
    handleCreate,
    handleRecover,
    handleDiscardRecovery,
    handleImportBackground,
    handleExportFolder,
    handleExportImage,
    handleImportFolder,
    handleImportUvtt,
  }
}
