import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Botao } from '../grimorio/Botao'
import { classes, focaveisEm, movimentoReduzido, SAIDA_DO_DIALOGO_MS } from '../grimorio/comum'
import type { AoClicar } from '../livro/irPara'
import { atualizarDesafio, desafiosDo, mapaComProgressoDoPuzzle } from '../../lib/desafios'
import { leverDoorOptions } from '../../lib/lever'
import { copiaSalva, mesmoPuzzle } from '../../puzzles/meusPuzzles'
import type { CenaDoRelevo, IdDaPecaDesenhada, ModeloDoPuzzle, Puzzle } from '../../puzzles/tipos'
import { ehRelevo, placasDoPuzzle, visualDoRelevo } from '../../puzzles/relevo/relevo'
import { LACUNAS_DO_RELEVO_MAX, LACUNAS_DO_RELEVO_MIN } from '../../puzzles/tipos'
import { SecaoPlacas } from './FichaDoEditor/SecaoRelevo'
import { useGarantirPlacasNoAcervo } from './relevoNoEditor'
import { lerOAcervoSeFaltar } from '../../stores/acervoDeItensStore'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { PUZZLE_SEM_NOME, useMeusPuzzlesStore } from '../../stores/meusPuzzlesStore'
import { comecarTroca } from '../../stores/trocasAbertas'
import { BibliotecaDePecas } from './BibliotecaDePecas'
import { combinacaoDoPuzzle } from '../../puzzles/combinacao'
import { giratoriasDoPuzzle } from '../../puzzles/giratorias/giratorias'
import { interruptoresDoPuzzle, NOME_DA_LIGACAO } from '../../puzzles/interruptores/interruptores'
import { ESCALA_DO_CONTROLE_MAX, ESCALA_DO_CONTROLE_MIN } from '../../puzzles/tipos'
import { comCamadas, comControle, comDeslizantes, comEncaixeNovo, comGiratorias, comModelo, comRelevo, comSombra, comVisual, encaixeComPeca, semEncaixe } from './edicao'
import { SecaoCamadas } from './FichaDoEditor/SecaoCamadas'
import { useGarantirLaminasNoAcervo } from './camadasNoEditor'
import { useGarantirPecaQueFaltaNoAcervo } from './deslizantesNoEditor'
import { camadasDoPuzzle, NOME_DO_MATERIAL_DAS_CAMADAS, quantasLaminas } from '../../puzzles/camadas/camadas'
import { SecaoGiratorias } from './FichaDoEditor/SecaoGiratorias'
import { SecaoDeslizantes } from './FichaDoEditor/SecaoDeslizantes'
import { comecoDasDeslizantes, deslizantesDoPuzzle, minimoDeLances, NOME_DO_MATERIAL_DAS_DESLIZANTES, textoDoMinimo } from '../../puzzles/deslizantes/deslizantes'
import { SecaoSombra } from './FichaDoEditor/SecaoSombra'
import { SecaoBolinha } from './FichaDoEditor/SecaoBolinha'
import { SecaoEspelhos } from './FichaDoEditor/SecaoEspelhos'
import { SecaoFios } from './FichaDoEditor/SecaoFios'
import { SecaoCaixaDeMusica } from './FichaDoEditor/SecaoCaixaDeMusica'
import { SecaoEstatuas } from './FichaDoEditor/SecaoEstatuas'
import { SecaoXadrez } from './FichaDoEditor/SecaoXadrez'
import { SecaoOlhares } from './FichaDoEditor/SecaoOlhares'
import { SecaoBalanca } from './FichaDoEditor/SecaoBalanca'
import { SecaoBarco } from './FichaDoEditor/SecaoBarco'
import { useGarantirMateriaisDoBarco } from './materiaisDoBarcoNoEditor'
import { SairDoEditorPara, SEM_PASSO_NO_DESFAZER } from './FichaDoEditor/comum'
import { estatuasDoPuzzle, textoDaSala } from '../../puzzles/estatuas/estatuas'
import { textoDoTabuleiro, xadrezDoPuzzle } from '../../puzzles/xadrez/xadrez'
import { NOME_DO_SIMBOLO, olharesDoPuzzle, comecoDosOlhares, solucaoDosOlhares } from '../../puzzles/olhares/olhares'
import { balancaDoPuzzle, solucaoDaBalanca } from '../../puzzles/balanca/balanca'
import { barcoDoPuzzle } from '../../puzzles/barco/barco'
import { melhoriasDoPuzzleNoBarco, semAsMelhorias } from '../../puzzles/barco/noMapa'
import { PerguntaDasMelhorias } from '../controlesDoMinigame/PerguntaDasMelhorias'
import { caixaDeMusicaDoPuzzle, caixaDeMusicaResolvida, textoDaMelodia } from '../../puzzles/caixaDeMusica/caixaDeMusica'
import { fiosDoPuzzle, fiosResolvidos, textoDaPlaca } from '../../puzzles/fios/fios'
import { espelhosDoPuzzle, espelhosResolvidos, textoDoTabuleiro as textoDoTabuleiroDeLuz } from '../../puzzles/espelhos/espelhos'
import { bolinhaDoPuzzle, labirintoDaBolinha, solucaoDaBolinha, textoDaRota, textoDasInclinacoes, textoDoLabirinto } from '../../puzzles/bolinha/bolinha'
import { NOME_DA_FIGURA_DA_SOMBRA, NOME_DO_MATERIAL_DA_SOMBRA, sombraDoPuzzle } from '../../puzzles/sombra/sombra'
import { SecaoInterruptores } from './FichaDoEditor/SecaoInterruptores'
import { SecaoCooperacao } from './FichaDoEditor/SecaoCooperacao'
import { SecaoMistura } from './FichaDoEditor/SecaoMistura'
import { misturaDoPuzzle, NOME_DO_MODO } from '../../puzzles/mistura/mistura'
import { passosMinimos } from '../../puzzles/mistura/solucao'
import { cooperacaoDoPuzzle } from '../../puzzles/cooperacao/cooperacao'
import { SecaoCombinacao } from './FichaDoEditor/SecaoCombinacao'
import { devolverAsPecas, useEditorDoPuzzleStore, type AlvoDoEditor } from './editorDoPuzzleStore'
import { SecaoCastigo, SecaoDesfecho, SecaoDica, type PortaDoEditor } from './FichaDoEditor/SecaoDesfecho'
import { completarViraDoPar, comPecaNoEncaixe, SecaoEncaixes, SecaoMecanica } from './FichaDoEditor/SecaoEncaixes'
import { SecaoTroca } from './FichaDoEditor/SecaoTroca'
import { SecaoBasico, SecaoVisual } from './FichaDoEditor/SecaoVisual'
import { escolherFundoDoPuzzle, fundoDoPuzzleDoArquivo } from './imagemDoPuzzle'
import { garantirNoAcervo, usePecasDoEditor, type PecaDoEditor } from './pecasDoEditor'
import { QuadroDoEditor } from './QuadroDoEditor'
import { TestarComoJogador } from './TestarComoJogador'
import './editorDoPuzzle.css'

/**
 * O EDITOR DO PUZZLE em tela cheia, por cima do mapa (plano dos puzzles, §4
 * P6 e decisão 7; protótipo aprovado, aba "Editor do puzzle"). À esquerda a
 * ficha (básico, visual, mecânica, encaixes, troca, dica, desfecho, castigo);
 * à direita o quadro de verdade com os encaixes editáveis e a biblioteca de
 * peças. As mudanças ficam no editor (com Desfazer, Ctrl+Z) até salvar.
 *
 * As teclas não passam daqui: o mapa atrás não recebe Ctrl+Z, Delete nem setas.
 */

/** O Desfazer guarda até 40 passos (v2). */
const DESFAZER_MAX = 40

interface Edicao {
  alvo: AlvoDoEditor
  puzzle: Puzzle
  /** O puzzle como está salvo no alvo: a diferença é o "ainda não salvo". */
  base: Puzzle
  desfazer: Puzzle[]
  /** O campo do último passo: passos seguidos dele viram um só. */
  chave: string | null
  /** Só na cópia: a porta do mapa, salva junto. */
  porta: string | null
  portaBase: string | null
}

type Aviso = { texto: string; tipo: 'info' | 'error' } | null

function chaveDoAlvo(alvo: AlvoDoEditor): string {
  return alvo.tipo === 'copia' ? `copia:${alvo.desafioId}` : alvo.tipo === 'modelo' ? `modelo:${alvo.modeloId}` : 'rascunho'
}

/** O puzzle do alvo agora; `null` = sumiu (o desafio foi apagado, o modelo também). */
function lerAlvo(alvo: AlvoDoEditor): { puzzle: Puzzle; porta: string | null } | null {
  if (alvo.tipo === 'rascunho') return { puzzle: structuredClone(alvo.puzzle), porta: null }
  if (alvo.tipo === 'modelo') {
    const modelo = useMeusPuzzlesStore.getState().modelos.find((candidato) => candidato.id === alvo.modeloId)
    return modelo === undefined ? null : { puzzle: structuredClone(modelo.puzzle), porta: null }
  }
  const desafio = desafiosDo(useMapStore.getState().map).find((candidato) => candidato.id === alvo.desafioId)
  if (desafio === undefined || desafio.minigame.jogo !== 'puzzle') return null
  return { puzzle: structuredClone(desafio.minigame.puzzle), porta: desafio.portaLigada ?? null }
}

/** Monta o editor do alvo aberto (e o tira com a saída curta do diálogo). Vive na página Jogos. */
export function EditorDoPuzzleNaTela() {
  const alvo = useEditorDoPuzzleStore((estado) => estado.alvo)
  const [mostrado, setMostrado] = useState<AlvoDoEditor | null>(alvo)
  const [saindo, setSaindo] = useState(false)
  if (alvo !== null && alvo !== mostrado) {
    setMostrado(alvo)
    setSaindo(false)
  } else if (alvo === null && mostrado !== null && !saindo) {
    setSaindo(true)
  }
  useEffect(() => {
    if (!saindo) return
    const timer = window.setTimeout(
      () => {
        setMostrado(null)
        setSaindo(false)
      },
      movimentoReduzido() ? 0 : SAIDA_DO_DIALOGO_MS,
    )
    return () => window.clearTimeout(timer)
  }, [saindo])
  // Fechar a página Jogos (outra página do livro, outra cena) fecha o editor junto.
  useEffect(() => () => useEditorDoPuzzleStore.getState().fechar(), [])
  if (mostrado === null) return null
  return <EditorDoPuzzle key={chaveDoAlvo(mostrado)} alvo={mostrado} saindo={saindo} />
}

function EditorDoPuzzle({ alvo: alvoInicial, saindo }: { alvo: AlvoDoEditor; saindo: boolean }) {
  const tituloId = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const [edicao, setEdicao] = useState<Edicao | null>(() => {
    const lido = lerAlvo(alvoInicial)
    return lido === null ? null : { alvo: alvoInicial, puzzle: lido.puzzle, base: lido.puzzle, desfazer: [], chave: null, porta: lido.porta, portaBase: lido.porta }
  })
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [pecaEscolhida, setPecaEscolhida] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso>(null)
  const [confirmarSair, setConfirmarSair] = useState(false)
  const [salvando, setSalvando] = useState(false)
  /** Quantas melhorias deste puzzle estão no barco, enquanto o salvar espera a resposta do mestre; 0 = nada a perguntar. */
  const [presasNoBarco, setPresasNoBarco] = useState(0)
  // "Testar como jogador" (P9): a tela do jogador por cima do editor, com o que está aqui agora.
  const [testando, setTestando] = useState(false)
  // As peças giratórias: o quadro mostra o começo (o que o jogador vê primeiro) ou o medalhão fechado.
  const [verResolvido, setVerResolvido] = useState(false)
  const testandoAgora = useRef(false)
  testandoAgora.current = testando
  const pecas = usePecasDoEditor()
  // O painel em relevo: as placas que faltam entram no acervo sozinhas (cena, metal, Desfazer, outro computador).
  useGarantirPlacasNoAcervo(edicao?.puzzle ?? null, (texto, tipo = 'info') => setAviso({ texto, tipo }))
  // As camadas: as lâminas entram no acervo sozinhas do mesmo jeito.
  useGarantirLaminasNoAcervo(edicao?.puzzle ?? null, (texto, tipo = 'info') => setAviso({ texto, tipo }))
  // As deslizantes com a peça que falta fora: ela entra no acervo sozinha do mesmo jeito.
  useGarantirPecaQueFaltaNoAcervo(edicao?.puzzle ?? null, (texto, tipo = 'info') => setAviso({ texto, tipo }))
  useGarantirMateriaisDoBarco(edicao?.puzzle ?? null, (texto, tipo = 'info') => setAviso({ texto, tipo }))
  // Só paredes e salas: o resto do mapa (fichas andando na sessão) não redesenha o editor.
  const walls = useMapStore((estado) => estado.map.walls)
  const regions = useMapStore((estado) => estado.map.regions)
  const opcoesDePorta = useMemo(() => leverDoorOptions({ walls, regions }), [walls, regions])
  const titulo = useRef<HTMLHeadingElement>(null)

  // O foco entra no editor e, ao fechar, volta a quem o abriu (o "Abrir editor").
  useEffect(() => {
    const antes = document.activeElement
    titulo.current?.focus()
    lerOAcervoSeFaltar()
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    }
  }, [])

  // Rede de segurança: a tecla que nasce FORA do editor (o foco caiu no body
  // quando o encaixe focado saiu) não chega ao mapa atrás, e o Ctrl+Z e o Esc
  // continuam sendo do editor.
  const teclaDeFora = useRef<((evento: globalThis.KeyboardEvent) => void) | null>(null)
  useEffect(() => {
    const ouvir = (evento: globalThis.KeyboardEvent) => {
      // No teste, as teclas são da tela do jogador (o Esc volta ao editor por ela).
      if (testandoAgora.current) return
      const alvo = evento.target
      if (raiz.current === null || (alvo instanceof Node && raiz.current.contains(alvo))) return
      evento.stopPropagation()
      teclaDeFora.current?.(evento)
    }
    window.addEventListener('keydown', ouvir, true)
    return () => window.removeEventListener('keydown', ouvir, true)
  }, [])

  if (edicao === null) {
    return <EditorSemAlvo saindo={saindo} />
  }

  const { alvo, puzzle } = edicao
  const sujo = !mesmoPuzzle(puzzle, edicao.base) || edicao.porta !== edicao.portaBase
  const fechar = () => useEditorDoPuzzleStore.getState().fechar()
  const avisar = (texto: string, tipo: 'info' | 'error' = 'info') => setAviso({ texto, tipo })

  const mudar = (proximo: Puzzle | ((atual: Puzzle) => Puzzle), chave?: string) => {
    setConfirmarSair(false)
    setEdicao((antes) => {
      if (antes === null) return antes
      const novo = typeof proximo === 'function' ? proximo(antes.puzzle) : proximo
      if (novo === antes.puzzle) return antes
      // A mudança que não é do mestre (o selo do xadrez) entra no passo de agora e não mexe no "junta" de quem digita.
      if (chave === SEM_PASSO_NO_DESFAZER) return { ...antes, puzzle: novo }
      const junta = chave !== undefined && chave === antes.chave
      return { ...antes, puzzle: novo, desfazer: junta ? antes.desfazer : [...antes.desfazer, antes.puzzle].slice(-DESFAZER_MAX), chave: chave ?? null }
    })
  }

  const desfazer = () => {
    const anterior = edicao.desfazer.at(-1)
    if (anterior === undefined) {
      avisar('Nada para desfazer.')
      return
    }
    // O encaixe que volta fica escolhido (Delete logo depois tira o mesmo); um que some sai da escolha.
    const atuais = new Set(puzzle.encaixes.map((encaixe) => encaixe.id))
    const voltou = anterior.encaixes.find((encaixe) => !atuais.has(encaixe.id))
    if (voltou !== undefined) setEscolhido(voltou.id)
    else if (escolhido !== null && !anterior.encaixes.some((encaixe) => encaixe.id === escolhido)) setEscolhido(null)
    setEdicao({ ...edicao, puzzle: anterior, desfazer: edicao.desfazer.slice(0, -1), chave: null })
    avisar('Desfeito.')
  }

  /** A peça escolhida pronta: a desenhada entra no acervo antes de virar a peça certa. */
  const usarPeca = async (peca: PecaDoEditor): Promise<string | null> => {
    try {
      return await garantirNoAcervo(peca)
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : String(erro), 'error')
      return null
    }
  }

  const pecaNoEncaixe = (encaixeId: string, peca: PecaDoEditor) => {
    const numero = puzzle.encaixes.findIndex((encaixe) => encaixe.id === encaixeId) + 1
    if (numero === 0) return
    setEscolhido(encaixeId)
    void usarPeca(peca).then((itemId) => {
      if (itemId === null) return
      mudar((atual) => comPecaNoEncaixe(atual, encaixeId, itemId))
      // A segunda metade de um par desenhado: "Juntas, viram" ganha a peça inteira.
      const encaixe = puzzle.encaixes.find((candidato) => candidato.id === encaixeId)
      const depois = encaixe === undefined ? null : encaixeComPeca(encaixe, itemId)
      if (depois?.jeito === 'metades') completarViraDoPar(encaixeId, depois.metades, pecas, usarPeca, mudar)
      avisar(`${peca.nome} é a peça certa do encaixe ${numero}.`)
    })
  }

  const novoEncaixe = () => {
    const novo = comEncaixeNovo(puzzle)
    if (novo === null) {
      avisar('Já são 12 encaixes, o máximo de um puzzle.', 'error')
      return
    }
    mudar(novo.puzzle)
    setEscolhido(novo.id)
    avisar(`Encaixe ${novo.puzzle.encaixes.length} no meio do quadro. Arraste para o lugar e escolha a peça certa.`)
    requestAnimationFrame(() => {
      const botao = raiz.current?.querySelector(`[data-enc-ed="${novo.id}"]`)
      if (botao instanceof HTMLElement) botao.focus()
    })
  }

  const tirarEncaixe = (encaixeId: string) => {
    const numero = puzzle.encaixes.findIndex((encaixe) => encaixe.id === encaixeId) + 1
    if (numero === 0) return
    mudar(semEncaixe(puzzle, encaixeId))
    setEscolhido(null)
    avisar(`Encaixe ${numero} tirado. Desfazer (Ctrl+Z) traz de volta.`)
    // O botão focado sumiu: o foco fica no editor, para o Ctrl+Z seguinte ser dele.
    requestAnimationFrame(() => {
      const caixa = raiz.current
      if (caixa !== null && !caixa.contains(document.activeElement)) caixa.focus({ preventScroll: true })
    })
  }

  const usarModelo = (modelo: ModeloDoPuzzle) => {
    const ligadas: Partial<Record<IdDaPecaDesenhada, string>> = {}
    for (const peca of pecas.biblioteca) if (peca.desenhada !== null && peca.noAcervo) ligadas[peca.desenhada] = peca.itemId
    mudar(comModelo(puzzle, modelo, ligadas))
    setEscolhido(null)
    avisar('Modelo aplicado. Desfazer volta ao que estava.')
  }

  /** Uma cena de fábrica do painel em relevo: as placas que já faltavam continuam faltando (o Desfazer volta). */
  const usarCenaDoRelevo = (cena: CenaDoRelevo) => {
    mudar((atual) => comRelevo(atual, visualDoRelevo(cena, ehRelevo(atual.visual) ? atual.visual.metal : 'bronze')))
    setEscolhido(null)
    avisar('Painel em relevo aplicado. Clique nas placas do painel para escolher quais faltam.')
  }

  /** "Imagem sua em placas": a imagem vai para a mídia da mesa e é cortada nas mesmas placas do painel. */
  const usarImagemDoRelevo = async (pegar: () => Promise<string | null> = escolherFundoDoPuzzle) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comRelevo(atual, visualDoRelevo(null, ehRelevo(atual.visual) ? atual.visual.metal : 'bronze', imagem)))
      setEscolhido(null)
      avisar('Sua imagem está no painel, cortada em placas. Clique nas placas para escolher quais faltam.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  /** A imagem própria do medalhão: vai para a mídia da mesa e é cortada nos anéis. */
  const usarImagemDasGiratorias = async (pegar: () => Promise<string | null> = escolherFundoDoPuzzle) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comGiratorias(atual, (antes) => ({ ...antes, desenho: 'imagem', imagem })))
      avisar('Sua imagem está no medalhão, cortada nos anéis.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  /** A imagem própria da sombra: vai para a mídia da mesa e o escuro dela vira a sombra dos recortes. */
  const usarImagemDaSombra = async (pegar: () => Promise<string | null> = escolherFundoDoPuzzle) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comSombra(atual, (antes) => ({ ...antes, figura: 'imagem', imagem })))
      avisar('Sua imagem virou a sombra, cortada nos recortes.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  /** A imagem própria do tabuleiro deslizante: vai para a mídia da mesa e é cortada nas peças. */
  const usarImagemDasDeslizantes = async (pegar: () => Promise<string | null> = escolherFundoDoPuzzle) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comDeslizantes(atual, (antes) => ({ ...antes, modo: 'figura', figura: 'imagem', imagem })))
      avisar('Sua imagem está no tabuleiro, cortada nas peças.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  /** A imagem própria das camadas: vai para a mídia da mesa e é cortada nas lâminas. */
  const usarImagemDasCamadas = async (pegar: () => Promise<string | null> = escolherFundoDoPuzzle) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comCamadas(atual, (antes) => ({ ...antes, figura: 'imagem', imagem })))
      avisar('Sua imagem está nas lâminas, cortada em pedaços. As lâminas vão para o acervo.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  const usarImagem = async (pegar: () => Promise<string | null>) => {
    try {
      const imagem = await pegar()
      if (imagem === null) return
      mudar((atual) => comVisual(atual, { tipo: 'imagem', imagem }))
      avisar('Imagem própria no fundo. Agora arraste os encaixes sobre ela.')
    } catch (erro) {
      avisar(`Não deu para usar a imagem: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
    }
  }

  /** O puzzle que pôs melhorias no barco do mapa e vai deixar de ser o Melhorar pergunta o que fazer com elas antes de salvar. */
  const salvarACopia = () => {
    const noBarco = alvo.tipo !== 'copia' || barcoDoPuzzle(puzzle)?.modo === 'melhorar' ? 0 : melhoriasDoPuzzleNoBarco(useMapStore.getState().map, alvo.desafioId).length
    if (noBarco > 0) setPresasNoBarco(noBarco)
    else void salvar('copia')
  }

  const salvar = async (como: 'copia' | 'modelo' | 'novo', tirarDoBarco = false) => {
    setPresasNoBarco(0)
    if (puzzle.nome.trim() === '') {
      avisar(PUZZLE_SEM_NOME, 'error')
      return
    }
    setSalvando(true)
    try {
      if (como === 'copia' && alvo.tipo === 'copia') {
        await salvarCopia(alvo.desafioId, tirarDoBarco)
      } else if (como === 'modelo' && alvo.tipo === 'modelo') {
        const modelo = await useMeusPuzzlesStore.getState().salvarNoModelo(alvo.modeloId, puzzle)
        setEdicao((antes) => (antes === null ? antes : { ...antes, puzzle: modelo.puzzle, base: modelo.puzzle, chave: null }))
        avisar('Modelo salvo. As cópias que já estão nos lugares não mudam.')
      } else {
        const modelo = await useMeusPuzzlesStore.getState().salvarComoNovo(puzzle)
        // A cópia continua a do lugar; o rascunho vira o modelo que acabou de nascer.
        setEdicao((antes) => (antes === null ? antes : antes.alvo.tipo === 'copia' ? antes : { ...antes, alvo: { tipo: 'modelo', modeloId: modelo.id }, puzzle: modelo.puzzle, base: modelo.puzzle, chave: null }))
        avisar(`“${modelo.puzzle.nome}” guardado em Meus puzzles.`)
      }
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : String(erro), 'error')
    } finally {
      setSalvando(false)
    }
  }

  /** "Salvar a cópia deste lugar": a configuração pelo patch (Ctrl+Z do mestre), o progresso recomeçado fora dele. */
  const salvarCopia = async (desafioId: string, tirarDoBarco: boolean) => {
    const loja = useMapStore.getState()
    const desafio = desafiosDo(loja.map).find((candidato) => candidato.id === desafioId)
    if (desafio === undefined || desafio.minigame.jogo !== 'puzzle') throw new Error('Esse lugar não existe mais neste mapa. Use “Salvar como novo em Meus puzzles”.')
    const portaMudou = edicao.porta !== edicao.portaBase
    if (mesmoPuzzle(puzzle, edicao.base)) {
      if (portaMudou) loja.updateDesafio(desafioId, { portaLigada: edicao.porta ?? undefined })
    } else {
      const salva = copiaSalva(desafio.minigame, puzzle, desafio.progressoDoPuzzle)
      // As peças postas voltam a quem pôs ANTES de o progresso recomeçar (a P7 liga a devolução).
      const terminarTroca = comecarTroca(useAdventureStore.getState)
      await devolverAsPecas(desafioId, salva.devolver)
      const patch = portaMudou ? { minigame: salva.minigame, portaLigada: edicao.porta ?? undefined } : { minigame: salva.minigame }
      if (tirarDoBarco) loja.mudarBarcoDoPuzzle((map) => atualizarDesafio(semAsMelhorias(map, desafioId), desafioId, patch))
      else loja.updateDesafio(desafioId, patch)
      loja.applyPlayerChange((map) => mapaComProgressoDoPuzzle(map, desafioId, salva.progresso))
      terminarTroca()
      setEdicao((antes) => (antes === null ? antes : { ...antes, puzzle: salva.minigame.puzzle, base: salva.minigame.puzzle, portaBase: antes.porta, chave: null }))
    }
    setEdicao((antes) => (antes === null ? antes : { ...antes, portaBase: antes.porta }))
    avisar('Cópia salva neste lugar. O puzzle recomeça daqui, e o modelo continua igual.')
  }

  /** Com mudança por salvar, a primeira vez só avisa. */
  const podeSair = (): boolean => {
    if (!sujo || confirmarSair) return true
    setConfirmarSair(true)
    avisar('Há mudanças ainda não salvas. Aperte de novo para sair sem salvar.', 'error')
    return false
  }

  const pedirFechar = () => {
    if (podeSair()) fechar()
  }

  /** O "Ir para…" das seções: a página nova leva o editor junto, então ele fecha antes, pela mesma pergunta. */
  const sairPara =
    (levar: AoClicar): AoClicar =>
    (evento) => {
      if (!podeSair()) return
      fechar()
      levar(evento)
    }

  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    // O mapa atrás não ouve nada do editor (a tecla para no portal, antes da janela).
    evento.stopPropagation()
    const alvoDaTecla = evento.target instanceof HTMLElement ? evento.target : null
    const emCampo = alvoDaTecla?.closest('input, textarea, select, [contenteditable="true"]') != null
    if ((evento.ctrlKey || evento.metaKey) && !evento.shiftKey && evento.key.toLowerCase() === 'z' && !emCampo) {
      evento.preventDefault()
      desfazer()
    } else if (evento.key === 'Escape' && !evento.defaultPrevented) {
      evento.preventDefault()
      pedirFechar()
    } else if (evento.key === 'Tab' && raiz.current !== null) {
      prenderOFoco(evento, raiz.current)
    }
  }
  // Lido pelo ouvinte da janela (efeito acima) só na hora da tecla: sempre o desfazer e o fechar desta renderização.
  teclaDeFora.current = (evento) => {
    if ((evento.ctrlKey || evento.metaKey) && !evento.shiftKey && evento.key.toLowerCase() === 'z') {
      evento.preventDefault()
      desfazer()
    } else if (evento.key === 'Escape') {
      evento.preventDefault()
      pedirFechar()
    }
    raiz.current?.focus({ preventScroll: true })
  }

  const numeroEscolhido = puzzle.encaixes.findIndex((encaixe) => encaixe.id === escolhido) + 1
  // Na combinação os encaixes ficam guardados, mas o quadro e a ficha mostram o controle e a resposta.
  const ehCombinacao = combinacaoDoPuzzle(puzzle) !== null
  const giratorias = giratoriasDoPuzzle(puzzle)
  const interruptores = interruptoresDoPuzzle(puzzle)
  const cooperacao = cooperacaoDoPuzzle(puzzle)
  const mistura = misturaDoPuzzle(puzzle)
  const camadas = camadasDoPuzzle(puzzle)
  const deslizantes = deslizantesDoPuzzle(puzzle)
  const sombra = sombraDoPuzzle(puzzle)
  const bolinha = bolinhaDoPuzzle(puzzle)
  const espelhos = espelhosDoPuzzle(puzzle)
  const fios = fiosDoPuzzle(puzzle)
  const caixaDeMusica = caixaDeMusicaDoPuzzle(puzzle)
  const estatuas = estatuasDoPuzzle(puzzle)
  const xadrez = xadrezDoPuzzle(puzzle)
  const olhares = olharesDoPuzzle(puzzle)
  const balanca = balancaDoPuzzle(puzzle)
  const barco = barcoDoPuzzle(puzzle)
  // O medalhão, o painel de lampiões, os pontos da cooperação, a mesa de luz e o tabuleiro não usam o visual, a troca de peso, o castigo nem a biblioteca de peças.
  // O castigo a cada N movimentos (giros, puxadas, empurrões, lances), ou a cada queda da bolinha (29/11): aí o "Se errar" aparece.
  const castigaAoMexer = [giratorias, interruptores, estatuas, xadrez].some((jogo) => (jogo?.castigoACada ?? 0) > 0) || (bolinha?.castigoNaQueda === true && bolinha.buracos)
  const semPecas = giratorias !== null || interruptores !== null || cooperacao !== null || mistura !== null || camadas !== null || deslizantes !== null || sombra !== null || bolinha !== null || espelhos !== null || fios !== null || caixaDeMusica !== null || estatuas !== null || xadrez !== null || olhares !== null || balanca !== null || barco !== null
  const solucaoDaCaixa = bolinha === null ? null : solucaoDaBolinha(labirintoDaBolinha(bolinha), bolinha.aoCair)
  const minimoDoComeco = deslizantes === null ? null : minimoDeLances(comecoDasDeslizantes(deslizantes), deslizantes)
  const relevo = ehRelevo(puzzle.visual) ? puzzle.visual : null
  const nomeDaPorta = alvo.tipo === 'copia' && edicao.porta !== null ? (opcoesDePorta.find((opcao) => opcao.id === edicao.porta)?.label ?? null) : null
  const porta: PortaDoEditor | null =
    alvo.tipo === 'copia'
      ? { valor: edicao.porta, opcoes: opcoesDePorta, onChange: (wallId) => setEdicao((antes) => (antes === null ? antes : { ...antes, porta: wallId })) }
      : null

  return (
    <>
      {createPortal(
        <div ref={raiz} className={classes('pze', saindo && 'is-saindo')} role="dialog" aria-modal="true" aria-labelledby={tituloId} tabIndex={-1} onKeyDown={teclar}>
          <div className="pze__janela">
            <header className="pze-cab">
              <div className="pze-cab__titulo">
                <h2 ref={titulo} id={tituloId} tabIndex={-1}>
                  {puzzle.nome.trim() === '' ? 'Puzzle sem nome' : puzzle.nome}
                </h2>
                <p>
                  <span className={classes('pze-alvo', alvo.tipo === 'copia' && 'pze-alvo--copia')}>{textoDoAlvo(alvo)}</span>
                  <span className={classes('pze-sujo', sujo && 'is-sujo')}>{sujo ? 'Mudanças só no editor, ainda não salvas' : 'Tudo salvo'}</span>
                </p>
              </div>
              <div className="pze-cab__acoes">
                <Botao tamanho="p" disabled={edicao.desfazer.length === 0} title="Desfazer (Ctrl+Z)" onClick={desfazer}>
                  Desfazer
                </Botao>
                <Botao variante="latao" tamanho="p" title="Jogar o que está no editor, sem entregar nada a ninguém" onClick={() => setTestando(true)}>
                  Testar como jogador
                </Botao>
                {alvo.tipo === 'copia' && (
                  <Botao variante="primario" tamanho="p" disabled={!sujo || salvando} onClick={salvarACopia}>
                    Salvar a cópia deste lugar
                  </Botao>
                )}
                {alvo.tipo === 'modelo' && (
                  <Botao variante="primario" tamanho="p" disabled={!sujo || salvando} onClick={() => void salvar('modelo')}>
                    Salvar no modelo
                  </Botao>
                )}
                <Botao variante={alvo.tipo === 'rascunho' ? 'primario' : 'latao'} tamanho="p" disabled={salvando} onClick={() => void salvar('novo')}>
                  {alvo.tipo === 'rascunho' ? 'Salvar nos meus puzzles' : 'Salvar como novo em Meus puzzles'}
                </Botao>
                <Botao variante={confirmarSair ? 'perigo' : 'fantasma'} tamanho="p" onClick={pedirFechar} onBlur={() => setConfirmarSair(false)}>
                  {confirmarSair ? 'Sair sem salvar?' : 'Fechar'}
                </Botao>
              </div>
            </header>
            {presasNoBarco > 0 && (
              <div className="pze-pergunta">
                <PerguntaDasMelhorias quantas={presasNoBarco} aviso="Salvar sem o jogo de melhorar?" desistir="Não salvar" onEscolher={(tirar) => void salvar('copia', tirar)} onDesistir={() => setPresasNoBarco(0)} />
              </div>
            )}
            <p className={classes('pze-aviso', aviso?.tipo === 'error' && 'pze-aviso--perigo')} role="status" aria-live="polite">
              {aviso?.texto ?? (barco !== null ? 'O quadro mostra o barco com tudo o que está quebrado, também o escondido. Ver resolvido termina o conserto; Testar como jogador deixa trabalhar. Ctrl+Z desfaz.' : balanca !== null ? 'O quadro mostra a balança como o jogador a encontra. Ver resolvido mostra a resposta; Testar como jogador deixa pesar. Ctrl+Z desfaz.' : olhares !== null ? 'O quadro mostra o painel com todas as partes abertas: cada jogador só recebe a dele. Testar como jogador deixa apertar as teclas. Ctrl+Z desfaz.' : xadrez !== null ? 'O quadro mostra o tabuleiro como o jogador o encontra. Ver resolvido mostra o fim da solução; Testar como jogador deixa jogar. Ctrl+Z desfaz.' : estatuas !== null ? 'O quadro mostra a sala como o jogador a encontra. Ver resolvido mostra uma estátua em cada marca; Testar como jogador deixa empurrar. Ctrl+Z desfaz.' : caixaDeMusica !== null ? 'O quadro mostra o tambor como o jogador o encontra; a manivela toca o que está nele. Ver resolvido mostra o tambor certo; Ctrl+Z desfaz.' : fios !== null ? 'O quadro mostra o painel como o jogador o encontra. Ver resolvido mostra um jeito de resolver; Ctrl+Z desfaz.' : espelhos !== null ? 'O quadro mostra a grade como o jogador a encontra. Ver resolvido mostra a solução mais curta; Ctrl+Z desfaz.' : bolinha !== null ? 'O quadro mostra a caixa como o jogador a encontra. Ver resolvido traça a rota mais curta; Ctrl+Z desfaz.' : sombra !== null ? 'O quadro mostra a bancada como o jogador a encontra. Ver resolvido mostra a sombra fechada na moldura; Ctrl+Z desfaz.' : deslizantes !== null ? 'O quadro mostra o tabuleiro como o jogador o encontra. Ver resolvido mostra a figura pronta; Ctrl+Z desfaz.' : camadas !== null ?'O quadro mostra todas as lâminas na mesa, como pousam. Ver resolvido mostra a figura fechada; Ctrl+Z desfaz.' : mistura !== null ?'O quadro mostra a bancada como o jogador a encontra. A ficha mostra o caminho mais curto até o alvo; Ctrl+Z desfaz.' : cooperacao !== null ? 'O quadro mostra os pontos como o jogador os encontra. Ver resolvido mostra todos os lampiões acesos; Ctrl+Z desfaz.' : interruptores !== null ? 'O quadro mostra o painel como o jogador o encontra. Ver resolvido mostra os lampiões como o objetivo pede; Ctrl+Z desfaz.' : giratorias !== null ? 'O quadro mostra o medalhão como o jogador o encontra. Ver resolvido mostra o desenho fechado; Ctrl+Z desfaz.' : relevo !== null ? 'Clique numa placa do painel para ela faltar ou voltar. Teclado: Tab anda pelas placas, Enter troca, Ctrl+Z desfaz.' : ehCombinacao ?'Arraste o controle no quadro. Teclado: setas movem, + e − mudam o tamanho, Ctrl+Z desfaz.' : 'Arraste os encaixes no quadro. Teclado: setas movem, + e − mudam o tamanho, Delete tira, Ctrl+Z desfaz.')}
            </p>
            <div className="pze-corpo">
              <SairDoEditorPara.Provider value={sairPara}>
              <div className="pze-ficha-col">
                <SecaoBasico puzzle={puzzle} mudar={mudar} />
                {!semPecas && (
                <SecaoVisual
                  puzzle={puzzle}
                  mudar={mudar}
                  onModelo={usarModelo}
                  onImagem={() => void usarImagem(escolherFundoDoPuzzle)}
                  onCenaDoRelevo={usarCenaDoRelevo}
                  onImagemDoRelevo={() => void usarImagemDoRelevo()}
                />
                )}
                {relevo !== null ? (
                  // O painel em relevo é sempre de placas no lugar certo: sem mecânica, sem encaixes soltos, sem troca.
                  <SecaoPlacas puzzle={puzzle} mudar={mudar} visual={relevo} />
                ) : (
                  <>
                    <SecaoMecanica puzzle={puzzle} mudar={mudar} />
                    {barco !== null ? (
                      // O barco não usa encaixes nem a troca de peso: só as partes e os materiais.
                      <SecaoBarco puzzle={puzzle} mudar={mudar} />
                    ) : balanca !== null ? (
                      // A Balança não usa encaixes nem a troca de peso: só as peças dela e as regras.
                      <SecaoBalanca puzzle={puzzle} mudar={mudar} />
                    ) : olhares !== null ? (
                      // Cada um vê uma parte não usa encaixes nem troca de peso: só o painel e as regras.
                      <SecaoOlhares puzzle={puzzle} mudar={mudar} />
                    ) : xadrez !== null ? (
                      // O xadrez não usa encaixes nem troca de peso: só o tabuleiro.
                      <SecaoXadrez puzzle={puzzle} mudar={mudar} />
                    ) : estatuas !== null ? (
                      // As estátuas não usam encaixes nem troca de peso: só a sala.
                      <SecaoEstatuas puzzle={puzzle} mudar={mudar} />
                    ) : caixaDeMusica !== null ? (
                      // A caixa de música não usa encaixes nem troca de peso: só o tambor e a partitura.
                      <SecaoCaixaDeMusica puzzle={puzzle} mudar={mudar} />
                    ) : fios !== null ? (
                      // Os fios não usam encaixes nem troca de peso: só o painel.
                      <SecaoFios puzzle={puzzle} mudar={mudar} />
                    ) : espelhos !== null ? (
                      // Os espelhos não usam encaixes nem troca de peso: só a grade.
                      <SecaoEspelhos puzzle={puzzle} mudar={mudar} />
                    ) : bolinha !== null ? (
                      // A caixa da bolinha não usa encaixes nem troca de peso: só o labirinto.
                      <SecaoBolinha puzzle={puzzle} mudar={mudar} />
                    ) : sombra !== null ? (
                      // A sombra não usa encaixes nem troca de peso: os recortes saem da figura.
                      <SecaoSombra puzzle={puzzle} mudar={mudar} onImagem={() => void usarImagemDaSombra()} />
                    ) : deslizantes !== null ? (
                      // O tabuleiro não usa encaixes nem troca de peso: as peças saem da figura.
                      <SecaoDeslizantes puzzle={puzzle} mudar={mudar} onImagem={() => void usarImagemDasDeslizantes()} />
                    ) : camadas !== null ? (
                      // A mesa de luz não usa encaixes soltos nem troca de peso: as lâminas saem da figura.
                      <SecaoCamadas puzzle={puzzle} mudar={mudar} onImagem={() => void usarImagemDasCamadas()} />
                    ) : mistura !== null ? (
                      // A bancada não usa encaixes nem troca de peso: só os recipientes, a torneira e o alvo.
                      <SecaoMistura puzzle={puzzle} mudar={mudar} />
                    ) : cooperacao !== null ? (
                      // A cooperação não usa encaixes nem troca de peso: só os pontos e a janela.
                      <SecaoCooperacao puzzle={puzzle} mudar={mudar} />
                    ) : interruptores !== null ? (
                      // O painel não usa encaixes nem troca de peso: só os lampiões e as alavancas.
                      <SecaoInterruptores puzzle={puzzle} mudar={mudar} />
                    ) : giratorias !== null ? (
                      // O medalhão não usa encaixes nem troca de peso: só os anéis.
                      <SecaoGiratorias puzzle={puzzle} mudar={mudar} onImagem={() => void usarImagemDasGiratorias()} />
                    ) : ehCombinacao ? (
                      <SecaoCombinacao puzzle={puzzle} mudar={mudar} />
                    ) : (
                      <SecaoEncaixes puzzle={puzzle} mudar={mudar} pecas={pecas} escolhido={escolhido} onEscolher={setEscolhido} onTirar={tirarEncaixe} usarPeca={usarPeca} />
                    )}
                    {!semPecas && <SecaoTroca puzzle={puzzle} mudar={mudar} pecas={pecas} usarPeca={usarPeca} />}
                  </>
                )}
                <SecaoDica puzzle={puzzle} mudar={mudar} />
                <SecaoDesfecho puzzle={puzzle} mudar={mudar} porta={porta} />
                {/* O piano não castiga: tocar outra nota só recomeça a conta. As mecânicas sem erro só castigam com o castigo a cada N (ou a queda) ligado. */}
                {(!semPecas || mistura !== null || olhares !== null || balanca !== null || barco !== null || castigaAoMexer) && combinacaoDoPuzzle(puzzle)?.forma !== 'piano' && <SecaoCastigo puzzle={puzzle} mudar={mudar} />}
              </div>
              </SairDoEditorPara.Provider>
              <div className="pze-palco">
                <QuadroDoEditor
                  puzzle={puzzle}
                  escolhido={escolhido}
                  pecas={pecas}
                  onEscolher={setEscolhido}
                  onMudar={mudar}
                  onTirar={tirarEncaixe}
                  verResolvido={verResolvido}
                  onImagemSolta={(arquivo) => void (barco !== null ? avisar('O estaleiro não usa imagem.') : balanca !== null ? avisar('A balança não usa imagem.') : olhares !== null ? avisar('O painel de teclas não usa imagem.') : xadrez !== null ? avisar('O tabuleiro de xadrez não usa imagem.') : estatuas !== null ? avisar('A sala das estátuas não usa imagem.') : caixaDeMusica !== null ? avisar('A caixa de música não usa imagem.') : fios !== null ? avisar('O painel dos fios não usa imagem.') : espelhos !== null ? avisar('O tabuleiro dos espelhos não usa imagem.') : bolinha !== null ? avisar('A caixa da bolinha não usa imagem.') : sombra !== null ? usarImagemDaSombra(() => fundoDoPuzzleDoArquivo(arquivo)) : deslizantes !== null ? usarImagemDasDeslizantes(() => fundoDoPuzzleDoArquivo(arquivo)) : camadas !== null ?usarImagemDasCamadas(() => fundoDoPuzzleDoArquivo(arquivo)) : mistura !== null ?avisar('A bancada de mistura não usa imagem.') : cooperacao !== null ? avisar('Os pontos da cooperação não usam imagem.') : interruptores !== null ? avisar('O painel de lampiões não usa imagem.') : giratorias !== null ? usarImagemDasGiratorias(() => fundoDoPuzzleDoArquivo(arquivo)) : relevo !== null ? usarImagemDoRelevo(() => fundoDoPuzzleDoArquivo(arquivo)) : usarImagem(() => fundoDoPuzzleDoArquivo(arquivo)))}
                  onAviso={avisar}
                />
                {barco !== null ? (
                  <div className="pze-barra">
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                  </div>
                ) : balanca !== null ? (
                  <div className="pze-barra">
                    <span>Resposta: {solucaoDaBalanca(balanca, 0)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                  </div>
                ) : olhares !== null ? (
                  <div className="pze-barra">
                    <span>Sequência: {solucaoDosOlhares(olhares, comecoDosOlhares(olhares)).map((simbolo) => NOME_DO_SIMBOLO[simbolo]).join(', ')}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                  </div>
                ) : xadrez !== null ? (
                  <div className="pze-barra">
                    <span>{textoDoTabuleiro(xadrez)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica o tabuleiro no fim da solução, com as pretas na melhor defesa.' : 'As peças como o jogador as encontra.'}</span>
                  </div>
                ) : estatuas !== null && estatuas.noMapa !== undefined ? (
                  <div className="pze-barra">
                    <span>
                      Galeria no mapa: {estatuas.noMapa.estatuas.length} {estatuas.noMapa.estatuas.length === 1 ? 'estátua' : 'estátuas'} e {estatuas.noMapa.marcas.length} {estatuas.noMapa.marcas.length === 1 ? 'marca' : 'marcas'}. A jogadora empurra direto no mapa; a ficha ao lado diz o mínimo de movimentos.
                    </span>
                  </div>
                ) : estatuas !== null ? (
                  <div className="pze-barra">
                    <span>{textoDaSala(estatuas)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica a sala resolvida: uma estátua em cada marca.' : 'As estátuas como o jogador as encontra.'}</span>
                  </div>
                ) : caixaDeMusica !== null ? (
                  <div className="pze-barra">
                    <span>{textoDaMelodia(caixaDeMusica)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} disabled={caixaDeMusicaResolvida(caixaDeMusica) === null} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{caixaDeMusicaResolvida(caixaDeMusica) === null ? 'A melodia só tem pausas: ponha pelo menos uma nota em Caixa de música.' : verResolvido ? 'Assim fica o tambor certo: um pino por nota da partitura.' : 'Assim o jogador encontra o tambor: parte dos pinos certos caiu e alguns estão em furos errados.'}</span>
                  </div>
                ) : fios !== null ? (
                  <div className="pze-barra">
                    <span>{textoDaPlaca(fios)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} disabled={fiosResolvidos(fios) === null} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{fiosResolvidos(fios) === null ? 'Sem solução ainda: veja a nota em Fios e conexões.' : verResolvido ? (fios.modo === 'pares' ? 'Assim fica um jeito de ligar todos os pares sem cruzar.' : 'Assim fica a placa resolvida: a corrente em todas as lâmpadas.') : 'Assim o jogador encontra o painel.'}</span>
                  </div>
                ) : espelhos !== null ? (
                  <div className="pze-barra">
                    <span>{textoDoTabuleiroDeLuz(espelhos)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} disabled={espelhosResolvidos(espelhos) === null} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{espelhosResolvidos(espelhos) === null ? 'Sem solução ainda: veja a nota em Espelhos.' : verResolvido ? 'Assim fica a solução mais curta: a luz em todos os olhos.' : 'Assim o jogador encontra a grade: as peças que ele mexe, giradas.'}</span>
                  </div>
                ) : bolinha !== null ? (
                  <div className="pze-barra">
                    <span>{textoDoLabirinto(bolinha)}</span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">
                      {solucaoDaCaixa === null ? 'Esta caixa não tem saída alcançável: escolha outro labirinto.' : verResolvido ? `A rota mais curta: ${textoDaRota(solucaoDaCaixa.direcoes)} (${textoDasInclinacoes(solucaoDaCaixa.direcoes.length)}).` : `Assim o jogador encontra a caixa: a saída está a ${textoDasInclinacoes(solucaoDaCaixa.direcoes.length)}.`}
                    </span>
                  </div>
                ) : sombra !== null ? (
                  <div className="pze-barra">
                    <span>
                      {NOME_DA_FIGURA_DA_SOMBRA[sombra.figura]}, {sombra.pecas === 1 ? '1 recorte' : `${sombra.pecas} recortes`} de {NOME_DO_MATERIAL_DA_SOMBRA[sombra.material].toLowerCase()}
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando o jogador acerta a sombra.' : 'Assim o jogador encontra a bancada: os recortes tortos e fora do lugar.'}</span>
                  </div>
                ) : deslizantes !== null && minimoDoComeco !== null ? (
                  <div className="pze-barra">
                    <span>
                      Tabuleiro de {deslizantes.lado} x {deslizantes.lado}, {NOME_DO_MATERIAL_DAS_DESLIZANTES[deslizantes.material].toLowerCase()}
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando o jogador acerta o tabuleiro.' : `Assim o jogador encontra o tabuleiro: ${textoDoMinimo(minimoDoComeco)}.`}</span>
                  </div>
                ) : camadas !== null ? (
                  <div className="pze-barra">
                    <span>
                      {NOME_DO_MATERIAL_DAS_CAMADAS[camadas.material]}: {quantasLaminas(puzzle)} lâminas{camadas.rotacaoImporta ? ', giram' : ''}
                      {camadas.ordemImporta ? ', a ordem importa' : ''}
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver como pousam' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando o jogador fecha a figura.' : 'Assim as lâminas pousam na mesa, fora de ordem e tortas.'}</span>
                  </div>
                ) : mistura !== null ? (
                  <div className="pze-barra">
                    <span>
                      {NOME_DO_MODO[mistura.modo]}: {mistura.recipientes.length} {mistura.modo === 'volumes' ? 'jarras' : 'frascos'}
                    </span>
                    <span className="pze-nota">{passosMinimos(mistura) === null ? 'Sem solução: veja o aviso na ficha.' : `Mínimo: ${passosMinimos(mistura)} passos. A solução está na ficha.`}</span>
                  </div>
                ) : cooperacao !== null ? (
                  <div className="pze-barra">
                    <span>
                      {cooperacao.pontos.length} pontos, janela de {cooperacao.janela} s
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando todos acionam juntos.' : 'Assim o jogador encontra os pontos.'}</span>
                  </div>
                ) : interruptores !== null ? (
                  <div className="pze-barra">
                    <span>
                      Painel de {interruptores.quantos} lampiões, cada alavanca vira: {NOME_DA_LIGACAO[interruptores.ligacao].toLowerCase()}
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando o jogador acerta os lampiões.' : 'Assim o jogador encontra o painel.'}</span>
                  </div>
                ) : giratorias !== null ? (
                  <div className="pze-barra">
                    <span>
                      Medalhão de {giratorias.aneis} anéis{giratorias.vizinhas ? ', cada um leva os do lado' : ''}
                    </span>
                    <Botao tamanho="p" aria-pressed={verResolvido} onClick={() => setVerResolvido((antes) => !antes)}>
                      {verResolvido ? 'Ver o começo' : 'Ver resolvido'}
                    </Botao>
                    <span className="pze-nota">{verResolvido ? 'Assim fica quando o jogador fecha o medalhão.' : 'Assim o jogador encontra o medalhão.'}</span>
                  </div>
                ) : ehCombinacao ? (
                  <div className="pze-barra">
                    <span>Controle da combinação</span>
                    <label className="pze-barra__campo">
                      <span>Tamanho</span>
                      <input
                        type="range"
                        className="pze-faixa"
                        min={ESCALA_DO_CONTROLE_MIN}
                        max={ESCALA_DO_CONTROLE_MAX}
                        step={0.05}
                        value={puzzle.controle.s}
                        aria-label="Tamanho do controle"
                        onChange={(evento) => mudar(comControle(puzzle, { s: Number(evento.currentTarget.value) }), 'tamanho:controle')}
                      />
                    </label>
                    <span className="pze-nota">Arraste o controle para onde ele fica na imagem.</span>
                  </div>
                ) : relevo !== null ? (
                  <div className="pze-barra">
                    <span>
                      Faltam {placasDoPuzzle(puzzle).length} placas (de {LACUNAS_DO_RELEVO_MIN} a {LACUNAS_DO_RELEVO_MAX})
                    </span>
                    <span className="pze-nota">Clique numa placa para ela faltar ou voltar ao painel.</span>
                  </div>
                ) : (
                <div className="pze-barra">
                  <Botao variante="latao" tamanho="p" onClick={novoEncaixe}>
                    + Adicionar encaixe
                  </Botao>
                  <Botao tamanho="p" disabled={numeroEscolhido === 0} title={numeroEscolhido === 0 ? 'Escolha um encaixe no quadro' : undefined} onClick={() => escolhido !== null && tirarEncaixe(escolhido)}>
                    {numeroEscolhido === 0 ? 'Tirar o encaixe' : `Tirar o encaixe ${numeroEscolhido}`}
                  </Botao>
                  <span className="pze-nota">Arraste para mover; a alça do canto muda o tamanho.</span>
                </div>
                )}
                {!ehCombinacao && relevo === null && !semPecas && (
                <BibliotecaDePecas
                  pecas={pecas}
                  selecionada={pecaEscolhida}
                  onSelecionar={setPecaEscolhida}
                  encaixe={escolhido !== null && numeroEscolhido > 0 ? { id: escolhido, numero: numeroEscolhido } : null}
                  onPecaNoEncaixe={pecaNoEncaixe}
                  onAviso={avisar}
                />
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {testando && <TestarComoJogador puzzle={puzzle} porta={nomeDaPorta} onVoltar={() => setTestando(false)} />}
    </>
  )
}

function textoDoAlvo(alvo: AlvoDoEditor): string {
  if (alvo.tipo === 'copia') return 'Cópia deste lugar: o modelo não muda'
  if (alvo.tipo === 'modelo') return 'Modelo de Meus puzzles'
  return 'Rascunho novo'
}

/** O Tab dá a volta dentro do editor: atrás dele só há o mapa, que não é para mexer agora. */
function prenderOFoco(evento: KeyboardEvent<HTMLDivElement>, raiz: HTMLElement): void {
  const focaveis = focaveisEm(raiz)
  const primeiro = focaveis[0]
  const ultimo = focaveis.at(-1)
  if (primeiro === undefined || ultimo === undefined) return
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault()
    ultimo.focus()
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault()
    primeiro.focus()
  }
}

/** O alvo sumiu entre abrir e montar (o desafio apagado, o modelo também). */
function EditorSemAlvo({ saindo }: { saindo: boolean }) {
  return createPortal(
    <div className={classes('pze', saindo && 'is-saindo')} role="alertdialog" aria-modal="true" aria-label="Editor do puzzle">
      <div className="pze__janela pze__janela--vazia">
        <p>Este puzzle não existe mais: o lugar ou o modelo foi apagado.</p>
        <Botao variante="primario" onClick={() => useEditorDoPuzzleStore.getState().fechar()}>
          Fechar
        </Botao>
      </div>
    </div>,
    document.body,
  )
}
