/**
 * A TELA DO JOGADOR NO PUZZLE (plano `docs/design/puzzles/PLANO.md` §4, P8;
 * protótipo aprovado `prototipo-v2.html`, lado do jogador: o quadro de perto,
 * a gaveta da mochila, pôr arrastando ou tocando, tirar, sair e o cartão do
 * desfecho com Texto ou Cena).
 *
 * Recebe a vista (o recorte do host) e os acontecimentos, e devolve as ações
 * por props: não sabe de rede nem de motor. A tela não adivinha o que serve: o
 * jogador vê o que o recorte mostra, e o "não encaixa" vem do host, como recusa.
 *
 * O movimento sai da diferença entre a vista de antes e a de agora (a peça que
 * assenta, a que volta voando para a mochila) e dos acontecimentos (tremer,
 * clarão, pedestal, o cartão). Nada se move durante o arrasto a não ser o
 * fantasma e o alvo sob ele (`arrastoDaPeca.ts`).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AcoesDaCombinacao, TecladoDoControle } from '../../puzzles/ControlesDaCombinacao'
import { QuadroDoPuzzle, type PropsDoQuadroDoPuzzle } from '../../puzzles/QuadroDoPuzzle'
import { tocarSomDaMistura } from '../../puzzles/mistura/somDaMistura'
import { tocarSomDasCamadas } from '../../puzzles/camadas/somDasCamadas'
import { tocarSomDasGiratorias } from '../../puzzles/giratorias/somDasGiratorias'
import { tocarSomDasDeslizantes } from '../../puzzles/deslizantes/somDasDeslizantes'
import { tocarSomDaSombra } from '../../puzzles/sombra/somDaSombra'
import { tocarSomDosEspelhos } from '../../puzzles/espelhos/somDosEspelhos'
import { tocarSomDosFios } from '../../puzzles/fios/somDosFios'
import type { ControleDosInterruptores, DirecaoDaBolinha } from '../../puzzles/tipos'
import { COMO_ACIONAR } from '../../puzzles/interruptores/interruptores'
import { tocarSomDosInterruptores } from '../../puzzles/interruptores/somDosInterruptores'
import { tocarSomDaCooperacao } from '../../puzzles/cooperacao/somDaCooperacao'
import { tocarSomDoRelevo } from '../../puzzles/relevo/somDoRelevo'
import { tocarEncaixeDaMaquina, tocarSomDaMaquina } from '../../puzzles/maquinas/somDasMaquinas'
import { ehDeMaquina, TEXTO_DA_RECUSA } from '../../puzzles/tipos'
import type { AcaoNoPuzzle, EncaixeNaVista, LugarNaBalanca, MotivoDaRecusa, TipoDaPeca, VistaDoPuzzle } from '../../puzzles/tipos'
import { IconeDoJogador } from '../IconeDoJogador'
import { useArrastoDaPeca, type AlvoNoQuadro } from './arrastoDaPeca'
import { CartaoDoDesfecho } from './CartaoDoDesfecho'
import { inicialDoNome, MochilaDoPuzzle, vagasEmOrdem } from './MochilaDoPuzzle'
import { assentar, brilhar, movimentoReduzido, pedestalDeEstalo, piscar, sacudir, tremer, voarAte } from './movimento'
import {
  avisoDoErro,
  BANDEJA_VAZIA,
  ENCAIXE_VAZIO,
  estadoDoPuzzle,
  FAIXA_DO_TESTE,
  NOTA_DA_MISTURA,
  NOTA_DA_RECEITA,
  NOTA_DAS_CAMADAS,
  NOTA_DAS_PECAS_DO_TESTE,
  textoDaDevolucao,
  textoDoErro,
  TITULO_DAS_PECAS_DO_TESTE,
  TITULO_SEM_NOME,
  type AvisoDoPuzzle,
} from './textos'
import type { AcontecimentoNoPuzzle, DesfechoNaTela, PvNaTela, TesteNaTela } from './tipos'
import './telaDoPuzzle.css'

export interface PropsDaTelaDoPuzzle {
  vista: VistaDoPuzzle
  /** O nome de quem joga: a peça que ele mesmo pôs não leva o "posto por". */
  eu: string
  /** Os PV dele; ausente ou `null` = sem a barra (token sem ficha). */
  pv?: PvNaTela | null
  acontecimentos: readonly AcontecimentoNoPuzzle[]
  /** `rev` é o da vista em que ele agiu: o host recusa a tela velha (`velho`). */
  onAgir: (acao: AcaoNoPuzzle, rev: number) => void
  onSair: () => void
  /** A dica está num documento que ele já leu: o botão "Ler" (`peloTeclado`: o papel abre sem animação). Ausente = sem o botão. */
  onLerDica?: (peloTeclado: boolean) => void
  /** Outra janela está por cima (o documento da dica aberto): a tela não ouve o teclado, que passa a ser dela. */
  porBaixo?: boolean
  /** Onde a tela entra (o portal). Ausente = o `body`. */
  raiz?: Element
  /** O "Testar como jogador" do editor (P9): a faixa TESTE, as peças do teste e o cartão sem entrega. `onSair` volta ao editor. */
  teste?: TesteNaTela
}

/** O tempo da saída (o fade da tela inteira). */
const SAIDA_MS = 140
/** O aviso fica isto e some sozinho (o `Torrada` do app). */
const AVISO_MS = 2600
/** Os textos de recusa: quando a peça certa entra, o que restou deles some na hora (29/11, 4ª leva). */
const TEXTOS_DE_RECUSA: ReadonlySet<string> = new Set(Object.values(TEXTO_DA_RECUSA))
/** O cartão com Texto vem quase junto; com movimento reduzido, quase já (os do v1). */
const CARTAO_TEXTO_MS = 260
const CARTAO_REDUZIDO_MS = 160
/** Cena com imagem própria: só o brilho dos encaixes (520 ms) e o texto (decisão 2 do plano). */
const CARTAO_CENA_SEM_ARTE_MS = 640
const CASCATA_DO_BRILHO_MS = 60
/** O painel em relevo completo ressoa depois do estalo da última placa, e não por cima dele. */
const ATRASO_DO_SOM_COMPLETO_MS = 180
/** A agulha do mostrador anda até a soma antes do pedestal responder (v1), e volta ao pedido depois. */
const SUSPENSE_DA_TROCA_MS = 400
const VOLTA_DA_AGULHA_MS = 380

type AlvoTocado = { tipo: 'encaixe'; id: string } | { tipo: 'bandeja' } | { tipo: 'pedestal' } | { tipo: 'controle' } | { tipo: 'mistura'; destino: string } | { tipo: 'mesa' }

/** O aviso da mochila num puzzle de combinação sem troca de peso (v2). */
const NOTA_DA_COMBINACAO = 'Este puzzle não usa peças: é uma combinação.'
/** O aviso da mochila nas peças giratórias (o medalhão não leva peça). */
const NOTA_DAS_GIRATORIAS = 'Este puzzle não usa peças: gire os anéis do medalhão.'
/** O aviso da mochila nos interruptores: o verbo segue o controle do painel (29/11). */
function notaDosInterruptores(controle: ControleDosInterruptores): string {
  return `Este puzzle não usa peças: ${COMO_ACIONAR[controle]} do painel.`
}
/** O aviso da mochila com o fusível do painel fora (29/11). */
const NOTA_DO_FUSIVEL_DO_PAINEL = 'Achou o fusível de rosca? Toque nele e depois na caixa tracejada ao lado do painel, ou arraste-o até lá.'
/** O aviso da mochila nas peças deslizantes (as peças são as do tabuleiro). */
const NOTA_DAS_DESLIZANTES = 'Este puzzle não usa a mochila: deslize as peças do tabuleiro.'
/** O aviso da mochila no tabuleiro com a peça que falta fora do quadro: ela vai da mochila para a casa vazia. */
const NOTA_DA_PECA_QUE_FALTA = 'Achou a peça que falta? Toque nela e depois na casa vazia do tabuleiro, ou arraste-a até lá.'
/** O aviso da mochila na sombra projetada (os recortes são os da bancada). */
const NOTA_DA_SOMBRA = 'Este puzzle não usa a mochila: gire e corra os recortes da bancada.'
/** O aviso da mochila no labirinto da bolinha (só a caixa se mexe). */
const NOTA_DA_BOLINHA = 'Este puzzle não usa a mochila: incline a caixa para a bolinha rolar.'
/** O aviso da mochila nos espelhos (as peças são as da grade). */
const NOTA_DOS_ESPELHOS = 'Este puzzle não usa a mochila: gire os espelhos até a luz chegar aos olhos.'
/** O aviso da mochila na grade com o espelho que falta fora (29/11): ele vai da mochila para a casa tracejada. */
const NOTA_DO_ESPELHO_QUE_FALTA = 'Achou o espelho que falta? Toque nele e depois na casa tracejada da grade, ou arraste-o até lá.'
/** O aviso da mochila na caixa de música (só os pinos do tambor). */
const NOTA_DA_CAIXA_DE_MUSICA = 'Este puzzle não usa a mochila: ponha e tire os pinos do tambor.'
const NOTA_DOS_OLHARES = 'Este puzzle não usa a mochila: cada pessoa vê uma parte da pista, e o grupo acha a tecla conversando.'
const NOTA_DA_BALANCA = 'Este puzzle não usa a mochila: arraste ou toque nas peças para pôr nos pratos, e solte a alavanca para pesar.'
const NOTA_DO_XADREZ = 'Este puzzle não usa a mochila: jogue com as peças brancas no tabuleiro.'
const NOTA_DAS_ESTATUAS = 'Este puzzle não usa a mochila: empurre as estátuas até as marcas do chão.'
/** O aviso da mochila nos fios (as peças são as do painel). */
const NOTA_DOS_FIOS = 'Este puzzle não usa a mochila: ligue os fios do painel.'
/** O aviso da mochila no painel com o fusível que falta fora (29/11): ele vai da mochila para o soquete vazio. */
const NOTA_DO_FUSIVEL_QUE_FALTA = 'Achou o fusível que falta? Toque nele e depois no soquete tracejado do painel, ou arraste-o até lá.'
const NOTA_DA_COOPERACAO = 'Este puzzle não usa peças: acione o seu ponto junto com quem está nos outros.'

export function TelaDoPuzzle({ raiz, ...props }: PropsDaTelaDoPuzzle) {
  return createPortal(<Tela {...props} />, raiz ?? document.body)
}

function seletorDaVaga(vagaId: string): string {
  return `[data-vaga="${CSS.escape(vagaId)}"]`
}

function seletorDoEncaixe(encaixeId: string): string {
  return `[data-enc="${CSS.escape(encaixeId)}"]`
}

/** O motivo que a própria tela já sabe (o encaixe ocupado por outro, o resolvido); `null` = só o host decide. */
function motivoNaTela(vista: VistaDoPuzzle, alvo: AlvoNoQuadro, eu: string): MotivoDaRecusa | null {
  if (vista.versaoNova === true) return 'versao_nova'
  if (vista.resolvido) return 'resolvido'
  if (alvo.tipo === 'bandeja') {
    if (vista.troca === null) return 'mudou'
    return vista.troca.feita ? 'troca_feita' : null
  }
  // A mesa de luz aceita qualquer coisa da mão: se é uma lâmina dela, só o host sabe.
  if (alvo.tipo === 'mesa') return vista.camadas === undefined ? 'mudou' : null
  const encaixe = vista.encaixes.find((e) => e.id === alvo.id)
  if (encaixe === undefined) return 'mudou'
  if (encaixe.jeito === 'metades') return (encaixe.metadesPostas ?? 0) >= 2 ? 'ocupado' : null
  // A peça dele mesmo pode ser trocada (o motor devolve a de antes); a de outra pessoa só sai pelo "tirar".
  return encaixe.posta !== null && encaixe.posta.por !== eu ? 'ocupado' : null
}

function Tela({ vista, eu, pv = null, acontecimentos, onAgir, onSair, onLerDica, porBaixo = false, teste }: Omit<PropsDaTelaDoPuzzle, 'raiz'>) {
  const ehTeste = teste !== undefined
  const idDoTitulo = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const mochila = useRef<HTMLDivElement>(null)
  const botaoSair = useRef<HTMLButtonElement>(null)
  // No teste não há "Sair": a faixa tem "Recomeçar o teste" e "Voltar ao editor" (v2).
  const botaoRecomecar = useRef<HTMLButtonElement>(null)

  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [levantada, setLevantada] = useState<string | null>(null)
  const [novas, setNovas] = useState<ReadonlySet<string>>(() => new Set())
  const [aviso, setAviso] = useState<(AvisoDoPuzzle & { vez: number; visivel: boolean }) | null>(null)
  const [agulha, setAgulha] = useState<number | undefined>(undefined)
  const [desfechoPendente, setDesfechoPendente] = useState<DesfechoNaTela | null>(null)
  const [portaAbriu, setPortaAbriu] = useState(false)
  const [cartao, setCartao] = useState<DesfechoNaTela | null>(null)
  const [saindo, setSaindo] = useState(false)

  // O que a tela pediu e ainda espera ver na vista ou num acontecimento.
  const ultimoAlvo = useRef<AlvoTocado | null>(null)
  const ultimaEnviada = useRef<string | null>(null)
  const pedidoDeTirar = useRef<{ encaixe: EncaixeNaVista } | null>(null)
  const origemDoVoo = useRef<DOMRect | null>(null)
  const trocandoDesde = useRef<number | null>(null)
  const vistaAnterior = useRef(vista)
  const vagasConhecidas = useRef(new Set(vista.mochila.map((vaga) => vaga.vagaId)))
  const ultimoAcontecimento = useRef(acontecimentos.at(-1)?.id ?? 0)
  const timers = useRef(new Set<number>())
  // As setas numa roda ou num ponteiro: a tela segura o teclado inteiro e entrega estas ao controle.
  const tecladoDoControle = useRef<TecladoDoControle | null>(null)

  const depois = useCallback((ms: number, fazer: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      fazer()
    }, ms)
    timers.current.add(id)
  }, [])
  useEffect(() => {
    const pendentes = timers.current
    return () => {
      for (const id of pendentes) window.clearTimeout(id)
    }
  }, [])

  const avisar = useCallback((novo: AvisoDoPuzzle) => setAviso((antes) => ({ ...novo, vez: (antes?.vez ?? 0) + 1, visivel: true })), [])
  // Some sozinho; o texto fica até o fade acabar, e um aviso novo recomeça a conta.
  const vezDoAviso = aviso?.vez
  useEffect(() => {
    if (vezDoAviso === undefined) return
    const id = window.setTimeout(() => setAviso((atual) => (atual === null ? null : { ...atual, visivel: false })), AVISO_MS)
    return () => window.clearTimeout(id)
  }, [vezDoAviso])

  const vagas = useMemo(() => vagasEmOrdem(vista.mochila), [vista.mochila])
  // A vaga escolhida que saiu da mochila (pôs a última, o host devolveu outra) não fica na mão.
  const naMao = escolhida !== null && vista.mochila.some((vaga) => vaga.vagaId === escolhida) ? escolhida : null
  const pecaNoAr = levantada ?? naMao
  const alvos = useMemo(() => {
    if (pecaNoAr === null) return undefined
    return new Set(vista.encaixes.filter((e) => motivoNaTela(vista, { tipo: 'encaixe', id: e.id }, eu) === null).map((e) => e.id))
  }, [pecaNoAr, vista, eu])
  const bandejaEhAlvo = pecaNoAr !== null && motivoNaTela(vista, { tipo: 'bandeja' }, eu) === null

  const elDoQuadro = useCallback((seletor: string) => quadro.current?.querySelector<HTMLElement>(seletor) ?? null, [])

  const agir = useCallback(
    (acao: AcaoNoPuzzle, alvo: AlvoTocado) => {
      ultimoAlvo.current = alvo
      onAgir(acao, vista.rev)
    },
    [onAgir, vista.rev],
  )

  const porNoAlvo = useCallback(
    (vagaId: string, alvo: AlvoNoQuadro) => {
      ultimaEnviada.current = vagaId
      setEscolhida(null)
      if (alvo.tipo === 'bandeja') agir({ tipo: 'porNaBandeja', vagaId }, alvo)
      else if (alvo.tipo === 'mesa') agir({ tipo: 'empilhar', vagaId }, alvo)
      else agir({ tipo: 'por', encaixeId: alvo.id, vagaId }, alvo)
    },
    [agir],
  )

  // A mistura: despejar, recomeçar e (na receita) o item da mão no frasco tocado.
  const nomeNaMao = naMao === null ? '' : (vista.mochila.find((vaga) => vaga.vagaId === naMao)?.nome ?? '')
  const acoesDaMistura = useMemo((): PropsDoQuadroDoPuzzle['acoesDaMistura'] => {
    if (vista.mistura === undefined || vista.versaoNova === true) return undefined
    return {
      onDespejar: (de, para) => agir({ tipo: 'despejar', de, para }, { tipo: 'mistura', destino: String(para) }),
      onRecomecar: () => agir({ tipo: 'recomecar' }, { tipo: 'mistura', destino: 'recomecar' }),
      onDeitar: (vagaId, recipiente) => {
        ultimaEnviada.current = vagaId
        setEscolhida(null)
        agir({ tipo: 'deitar', vagaId, recipiente }, { tipo: 'mistura', destino: String(recipiente) })
      },
      ingrediente: naMao === null ? null : { vagaId: naMao, nome: nomeNaMao },
    }
  }, [vista.mistura, vista.versaoNova, agir, naMao, nomeNaMao])

  // As camadas: a lâmina da mão vai para a mesa; girar, mover e tirar pedem pela lâmina (o encaixe dela).
  const pedidoDeTirarLamina = useRef<{ encaixeId: string; nome: string; por: string } | null>(null)
  const acoesDasCamadas = useMemo((): PropsDoQuadroDoPuzzle['acoesDasCamadas'] => {
    const camadas = vista.camadas
    if (camadas === undefined || vista.versaoNova === true) return undefined
    return {
      onEmpilhar: (vagaId) => porNoAlvo(vagaId, { tipo: 'mesa' }),
      onGirar: (encaixeId, passo) => agir({ tipo: 'girarLamina', encaixeId, passo }, { tipo: 'mesa' }),
      onMover: (encaixeId, passo) => agir({ tipo: 'moverLamina', encaixeId, passo }, { tipo: 'mesa' }),
      onTirar: (encaixeId) => {
        const lamina = camadas.pilha.find((l) => l.encaixeId === encaixeId)
        pedidoDeTirarLamina.current = lamina === undefined ? null : { encaixeId, nome: lamina.nome, por: lamina.por }
        origemDoVoo.current = elDoQuadro('[data-alvo="mesa"]')?.getBoundingClientRect() ?? null
        agir({ tipo: 'tirar', encaixeId }, { tipo: 'mesa' })
      },
      naMao: naMao === null ? null : { vagaId: naMao, nome: nomeNaMao },
    }
  }, [vista.camadas, vista.versaoNova, agir, porNoAlvo, elDoQuadro, naMao, nomeNaMao])

  const recusarNaTela = useCallback(
    (texto: string, el: Element | null) => {
      tremer(el)
      avisar({ texto, tom: 'perigo' })
    },
    [avisar],
  )

  const arrasto = useArrastoDaPeca({
    quadro,
    raiz,
    podeSoltar: (alvo) => motivoNaTela(vista, alvo, eu) === null,
    aoLevantar: (vagaId) => {
      setEscolhida(null)
      setLevantada(vagaId)
    },
    aoSoltar: porNoAlvo,
    aoRecusar: (alvo, el) => recusarNaTela(TEXTO_DA_RECUSA[motivoNaTela(vista, alvo, eu) ?? 'nao_encaixa'], el),
    aoTerminar: () => setLevantada(null),
  })

  // ---------------------------------------------------------------- tocar

  const escolher = useCallback(
    (vagaId: string, peloTeclado: boolean) => {
      if (arrasto.acabouDeSoltar()) return
      const vai = naMao === vagaId ? null : vagaId
      setEscolhida(vai)
      setNovas((antes) => {
        if (!antes.has(vagaId)) return antes
        const sem = new Set(antes)
        sem.delete(vagaId)
        return sem
      })
      // Na receita, pelo teclado, o foco segue para o primeiro frasco.
      if (vai !== null && peloTeclado && vista.mistura?.modo === 'receita') {
        elDoQuadro('[data-destino="0"]')?.focus()
        return
      }
      // Nas camadas, para a mesa de luz.
      if (vai !== null && peloTeclado && vista.camadas !== undefined) {
        elDoQuadro('[data-alvo="mesa"]')?.focus()
        return
      }
      // Pelo teclado, o foco segue para o primeiro encaixe que aceita (v2).
      if (vai !== null && peloTeclado) {
        const primeiro = vista.encaixes.find((e) => motivoNaTela(vista, { tipo: 'encaixe', id: e.id }, eu) === null)
        if (primeiro !== undefined) elDoQuadro(seletorDoEncaixe(primeiro.id))?.focus()
      }
    },
    [arrasto, naMao, vista, eu, elDoQuadro],
  )

  const tocarEncaixe = useCallback(
    (encaixeId: string, botao: HTMLButtonElement) => {
      const encaixe = vista.encaixes.find((e) => e.id === encaixeId)
      if (encaixe === undefined) return
      if (vista.versaoNova === true || vista.resolvido) {
        avisar({ texto: TEXTO_DA_RECUSA[vista.resolvido ? 'resolvido' : 'versao_nova'], tom: 'neutro' })
        return
      }
      if (naMao !== null) {
        const motivo = motivoNaTela(vista, { tipo: 'encaixe', id: encaixeId }, eu)
        if (motivo !== null) recusarNaTela(TEXTO_DA_RECUSA[motivo], botao)
        else porNoAlvo(naMao, { tipo: 'encaixe', id: encaixeId })
        return
      }
      if (encaixe.posta === null) {
        avisar({ texto: ENCAIXE_VAZIO, tom: 'neutro' })
        return
      }
      // Tocar numa peça posta a devolve a quem a pôs, mesmo que seja de outra pessoa.
      pedidoDeTirar.current = { encaixe }
      origemDoVoo.current = botao.getBoundingClientRect()
      agir({ tipo: 'tirar', encaixeId }, { tipo: 'encaixe', id: encaixeId })
    },
    [vista, naMao, eu, avisar, recusarNaTela, porNoAlvo, agir],
  )

  const tocarBandeja = useCallback(
    (botao: HTMLButtonElement) => {
      const troca = vista.troca
      if (troca === null) return
      if (naMao !== null) {
        const motivo = motivoNaTela(vista, { tipo: 'bandeja' }, eu)
        if (motivo !== null) recusarNaTela(TEXTO_DA_RECUSA[motivo], botao)
        else porNoAlvo(naMao, { tipo: 'bandeja' })
        return
      }
      if (troca.feita || vista.resolvido) {
        avisar({ texto: TEXTO_DA_RECUSA.troca_feita, tom: 'neutro' })
        return
      }
      if (troca.naBandeja.length === 0) {
        avisar({ texto: BANDEJA_VAZIA, tom: 'neutro' })
        return
      }
      origemDoVoo.current = botao.getBoundingClientRect()
      agir({ tipo: 'tirarDaBandeja' }, { tipo: 'bandeja' })
    },
    [vista, naMao, eu, avisar, recusarNaTela, porNoAlvo, agir],
  )

  // ---------------------------------------------------------------- a combinação: cada gesto é um pedido; o valor que vale volta na vista

  const acoesDaCombinacao = useMemo(
    (): AcoesDaCombinacao => ({
      onGirar: (roda, passo) => agir({ tipo: 'girar', roda, passo }, { tipo: 'controle' }),
      onPonteiro: (minutos) => agir({ tipo: 'ponteiro', minutos }, { tipo: 'controle' }),
      onApertar: (botao) => agir({ tipo: 'apertar', botao }, { tipo: 'controle' }),
      onTentar: () => agir({ tipo: 'tentar' }, { tipo: 'controle' }),
    }),
    [agir],
  )
  // O tabuleiro deslizante pede pela peça: o host confere no tabuleiro de agora se ela é vizinha da vazia.
  const deslizarPeca = useCallback((peca: number) => agir({ tipo: 'deslizar', peca }, { tipo: 'controle' }), [agir])
  // A sombra projetada pede a casa e o giro absolutos do recorte (ou do lampião); o host confere o trilho.
  const mexerSombra = useCallback(
    (alvo: number, casa: number | undefined, giro: number | undefined) => agir({ tipo: 'mexerSombra', alvo, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) }, { tipo: 'controle' }),
    [agir],
  )
  // Os espelhos pedem o giro e a casa absolutos da peça (a tela já junta a rajada); o host confere se a casa está livre.
  const mexerEspelho = useCallback(
    (peca: number, casa: number | undefined, giro: number | undefined) => agir({ tipo: 'mexerEspelho', peca, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) }, { tipo: 'controle' }),
    [agir],
  )
  // Os fios pedem o giro absoluto da peça (a tela já junta a rajada) ou o fio inteiro do par (ao soltar); o host confere se não cruza.
  const girarFio = useCallback((peca: number, giro: number) => agir({ tipo: 'girarFio', peca, giro }, { tipo: 'controle' }), [agir])
  const ligarFio = useCallback((par: number, caminho: number[]) => agir({ tipo: 'ligarFio', par, caminho }, { tipo: 'controle' }), [agir])
  // O labirinto da bolinha pede só o lado: o host rola a bolinha na regra dele e conta a inclinação (o som do acerto toca na caixa, quando a bolinha cai na saída).
  const inclinarCaixa = useCallback((direcao: DirecaoDaBolinha) => agir({ tipo: 'inclinar', direcao }, { tipo: 'controle' }), [agir])
  const recomecarBolinha = useCallback(() => agir({ tipo: 'recomecar' }, { tipo: 'controle' }), [agir])
  // A caixa de música pede só o pino (a casa e se entra ou sai, absoluto); a melodia certa toca no próprio tambor.
  const mexerPino = useCallback((casa: number, ligado: boolean) => agir({ tipo: 'pino', casa, ligado }, { tipo: 'controle' }), [agir])
  // O xadrez pede só o lance (de onde, para onde); a resposta das pretas vem do host.
  const jogarLance = useCallback((de: number, para: number, promove?: TipoDaPeca) => agir({ tipo: 'lance', de, para, ...(promove !== undefined ? { promove } : {}) }, { tipo: 'controle' }), [agir])
  // Cada um vê uma parte: o host confere a tecla, e a troca de lado só vale para a parte sem ninguém.
  const apertarTecla = useCallback((tecla: number) => agir({ tipo: 'tecla', tecla }, { tipo: 'controle' }), [agir])
  const trocarDeLado = useCallback((pedaco: number) => agir({ tipo: 'trocarDeLado', pedaco }, { tipo: 'controle' }), [agir])
  // A Balança: a peça vai para o lugar; pesar e "é esta" conferem a tela de agora.
  const porNoPrato = useCallback((peca: number, lugar: LugarNaBalanca) => agir({ tipo: 'prato', peca, lugar }, { tipo: 'controle' }), [agir])
  const pesar = useCallback(() => agir({ tipo: 'pesar' }, { tipo: 'controle' }), [agir])
  const acusar = useCallback(() => agir({ tipo: 'acusar' }, { tipo: 'controle' }), [agir])
  const empurrarEstatua = useCallback((casa: number, direcao: DirecaoDaBolinha, puxar: boolean) => agir({ tipo: 'empurrar', casa, direcao, ...(puxar ? { puxar: true as const } : {}) }, { tipo: 'controle' }), [agir])

  const trocar = useCallback(() => {
    const troca = vista.troca
    if (troca === null || troca.feita || trocandoDesde.current !== null) return
    // A agulha anda até o que a bandeja pesa; o pedestal responde depois (o suspense do v1).
    setAgulha(troca.naBandeja.reduce((soma, pedra) => soma + pedra.peso, 0))
    trocandoDesde.current = performance.now()
    origemDoVoo.current = elDoQuadro('[data-pedestal]')?.getBoundingClientRect() ?? null
    agir({ tipo: 'trocar' }, { tipo: 'pedestal' })
  }, [vista.troca, elDoQuadro, agir])

  /** Quanto falta do suspense da troca; fora da troca, nada. */
  const restoDoSuspense = useCallback(() => {
    const desde = trocandoDesde.current
    trocandoDesde.current = null
    if (desde === null || movimentoReduzido()) return 0
    return Math.max(0, SUSPENSE_DA_TROCA_MS - (performance.now() - desde))
  }, [])

  const voltarAgulha = useCallback(() => depois(VOLTA_DA_AGULHA_MS, () => setAgulha(undefined)), [depois])

  // ---------------------------------------------------------------- a vista mudou: o que entrou assenta, o que voltou voa

  useLayoutEffect(() => {
    const antes = vistaAnterior.current
    vistaAnterior.current = vista
    if (antes === vista) return
    // O mestre zerou o progresso: a próxima resolução espera a porta de novo.
    if (antes.resolvido && !vista.resolvido) setPortaAbriu(false)
    const encaixesAntes = new Map(antes.encaixes.map((e) => [e.id, e]))
    let algumEntrou = false
    for (const encaixe of vista.encaixes) {
      const era = encaixesAntes.get(encaixe.id)
      const entrou = era !== undefined && ((era.posta === null && encaixe.posta !== null) || (encaixe.metadesPostas ?? 0) > (era.metadesPostas ?? 0))
      if (entrou) {
        algumEntrou = true
        assentar(elDoQuadro(seletorDoEncaixe(encaixe.id)))
        // O painel em relevo: a placa de metal assenta com o som dela.
        if (encaixe.placa !== undefined) tocarSomDoRelevo('encaixe')
        else if (vista.visual.tipo === 'modelo' && ehDeMaquina(vista.visual.modelo)) tocarEncaixeDaMaquina()
      }
    }
    // A peça entrou (29/11, 4ª leva): a recusa de antes ("Não encaixa aqui.") some na hora, em vez de ficar até o tempo dela acabar.
    if (algumEntrou) setAviso((atual) => (atual !== null && atual.visivel && TEXTOS_DE_RECUSA.has(atual.texto) ? { ...atual, visivel: false } : atual))

    const pedido = pedidoDeTirar.current
    if (pedido !== null && vista.encaixes.find((e) => e.id === pedido.encaixe.id)?.posta === null) {
      pedidoDeTirar.current = null
      const posta = pedido.encaixe.posta
      if (posta !== null) {
        const texto = pedido.encaixe.jeito === 'metades' && pedido.encaixe.metadesPostas === 2 ? 'As metades voltaram para quem as pôs.' : textoDaDevolucao(posta.nome, posta.por, eu, ehTeste)
        avisar({ texto, tom: 'neutro' })
      }
    }
    // A lâmina tirada da mesa voltou: o mesmo aviso da peça devolvida.
    const lamina = pedidoDeTirarLamina.current
    if (lamina !== null && vista.camadas !== undefined && !vista.camadas.pilha.some((l) => l.encaixeId === lamina.encaixeId)) {
      pedidoDeTirarLamina.current = null
      avisar({ texto: textoDaDevolucao(lamina.nome, lamina.por, eu, ehTeste), tom: 'neutro' })
    }
    const naBandejaAntes = antes.troca?.naBandeja ?? []
    const naBandejaAgora = vista.troca?.naBandeja ?? []
    const saiuDaBandeja = naBandejaAgora.length < naBandejaAntes.length ? naBandejaAntes.at(-1) : undefined
    if (saiuDaBandeja !== undefined && !(vista.troca?.feita ?? false)) avisar({ texto: `${saiuDaBandeja.nome} saiu da bandeja.`, tom: 'neutro' })

    // A vaga nova (ou a pilha que cresceu) voa de onde a peça estava; sem origem conhecida, ganha o ponto de "novo".
    const quantasAntes = new Map(antes.mochila.map((vaga) => [vaga.vagaId, vaga.quantidade]))
    const chegaram = vista.mochila.filter((vaga) => (quantasAntes.get(vaga.vagaId) ?? 0) < vaga.quantidade)
    const origem = origemDoVoo.current
    origemDoVoo.current = null
    if (chegaram.length === 0) return
    if (origem !== null) {
      for (const vaga of chegaram) voarAte(mochila.current?.querySelector(seletorDaVaga(vaga.vagaId)) ?? null, origem)
    }
    // "Novo" é só o que ele nunca teve nesta tela: a peça que voltou do encaixe ou da bandeja não ganha o ponto.
    const daqui = chegaram.filter((vaga) => !vagasConhecidas.current.has(vaga.vagaId)).map((vaga) => vaga.vagaId)
    for (const vaga of vista.mochila) vagasConhecidas.current.add(vaga.vagaId)
    if (daqui.length > 0) setNovas((atuais) => new Set([...atuais, ...daqui]))
  }, [vista, eu, ehTeste, avisar, elDoQuadro])

  // ---------------------------------------------------------------- os acontecimentos, cada um uma vez

  useLayoutEffect(() => {
    for (const acontecimento of acontecimentos) {
      if (acontecimento.id <= ultimoAcontecimento.current) continue
      ultimoAcontecimento.current = acontecimento.id
      switch (acontecimento.tipo) {
        case 'recusado': {
          const alvo = ultimoAlvo.current
          const el = alvo === null ? null : elDoAlvo(alvo, elDoQuadro)
          recusarNaTela(acontecimento.texto, el)
          if (vista.visual.tipo === 'relevo' && alvo?.tipo === 'encaixe') tocarSomDoRelevo('nao')
          // A peça recusada continua na mão, como no v2.
          const enviada = ultimaEnviada.current
          if (enviada !== null && vista.mochila.some((vaga) => vaga.vagaId === enviada)) setEscolhida(enviada)
          ultimaEnviada.current = null
          pedidoDeTirar.current = null
          pedidoDeTirarLamina.current = null
          origemDoVoo.current = null
          if (trocandoDesde.current !== null) {
            trocandoDesde.current = null
            setAgulha(undefined)
          }
          break
        }
        case 'errou': {
          const { em, castigo } = acontecimento
          const soma = vista.troca?.naBandeja.reduce((total, pedra) => total + pedra.peso, 0) ?? 0
          const pedido = vista.troca?.pesoPedido ?? 0
          ultimaEnviada.current = null
          origemDoVoo.current = null
          depois(restoDoSuspense(), () => {
            avisar(avisoDoErro(textoDoErro(em, soma, pedido, vista.mistura?.aoErrar, vista.interruptores?.controle), castigo, ehTeste))
            if (em === 'mistura') tremer(elDoQuadro('[data-destino="receptaculo"]'))
            if (em === 'peso') {
              pedestalDeEstalo(elDoQuadro('[data-pedestal]'), soma < pedido)
              voltarAgulha()
            }
            // A combinação errada: o controle diz "não" de lado, como o encaixe recusado.
            if (em === 'combinacao' || em === 'hora' || em === 'sequencia') tremer(elDoQuadro('[data-controle]'))
            // Giros ou puxadas demais: o medalhão ou o painel diz "não" de lado (a queda já tem a bolinha voltando).
            if (em === 'giros' || em === 'puxadas' || em === 'empurroes' || em === 'lances') tremer(elDoQuadro('.qpz-giro, .qpz-int, .qpz-es, .qpz-xz'))
            // A tecla errada diz "não" no lugar dela; as cores que trocam são do painel.
            if (em === 'tecla') tremer(elDoQuadro('.qpz-ol__tecla.is-errada .qpz-ol__soquete'))
            // A tampa do cofrinho recusa a errada; sem pesagens, quem recusa é o quadro das contas.
            if (em === 'falsa') tremer(elDoQuadro('.qpz-ba__cofre'))
            if (em === 'pesagens') tremer(elDoQuadro('.qpz-ba__contas'))
            if (castigo === null) return
            piscar(elDoQuadro('.qpz__flash'), castigo.tipo)
            if (castigo.tipo !== 'barulho') sacudir(quadro.current)
          })
          break
        }
        case 'juntou':
          brilhar(elDoQuadro(seletorDoEncaixe(acontecimento.encaixeId)))
          avisar({ texto: 'As duas metades se juntaram.', tom: 'latao' })
          break
        case 'trocou': {
          const { nome } = acontecimento
          depois(restoDoSuspense(), () => {
            avisar({ texto: `O pedestal nem se mexe. ${nome} está ${ehTeste ? 'nas peças do teste' : 'na sua mochila'}.`, tom: 'latao' })
            voltarAgulha()
          })
          break
        }
        case 'resolvido':
          setEscolhida(null)
          setDesfechoPendente(acontecimento.desfecho)
          // O painel completo ressoa logo depois do som da última placa.
          if (vista.giratorias !== undefined) window.setTimeout(() => tocarSomDasGiratorias('alinhou'), ATRASO_DO_SOM_COMPLETO_MS)
          else if (vista.interruptores !== undefined) window.setTimeout(() => tocarSomDosInterruptores('acerto'), ATRASO_DO_SOM_COMPLETO_MS)
          else if (vista.cooperacao !== undefined) window.setTimeout(() => tocarSomDaCooperacao('acerto'), ATRASO_DO_SOM_COMPLETO_MS)
          else if (vista.mistura !== undefined) window.setTimeout(() => tocarSomDaMistura('acerto'), ATRASO_DO_SOM_COMPLETO_MS)
          else if (vista.camadas !== undefined) {
            const material = vista.camadas.material
            window.setTimeout(() => tocarSomDasCamadas('acerto', material), ATRASO_DO_SOM_COMPLETO_MS)
          } else if (vista.deslizantes !== undefined) {
            const material = vista.deslizantes.material
            window.setTimeout(() => tocarSomDasDeslizantes('acerto', material), ATRASO_DO_SOM_COMPLETO_MS)
          } else if (vista.sombra !== undefined) {
            const material = vista.sombra.material
            window.setTimeout(() => tocarSomDaSombra('acerto', material), ATRASO_DO_SOM_COMPLETO_MS)
          } else if (vista.espelhos !== undefined) {
            const material = vista.espelhos.material
            window.setTimeout(() => tocarSomDosEspelhos('acerto', material), ATRASO_DO_SOM_COMPLETO_MS)
          } else if (vista.fios !== undefined) {
            const material = vista.fios.material
            window.setTimeout(() => tocarSomDosFios('acerto', material), ATRASO_DO_SOM_COMPLETO_MS)
          }
          else if (vista.visual.tipo === 'relevo') window.setTimeout(() => tocarSomDoRelevo('completo'), ATRASO_DO_SOM_COMPLETO_MS)
          // Sem atraso: o som da máquina anda no compasso do que se move no quadro.
          else if (vista.visual.tipo === 'modelo' && ehDeMaquina(vista.visual.modelo)) tocarSomDaMaquina(vista.visual.modelo)
          break
      }
    }
  }, [acontecimentos, vista, ehTeste, avisar, recusarNaTela, elDoQuadro, depois, restoDoSuspense, voltarAgulha])

  // ---------------------------------------------------------------- o cartão do desfecho: Texto logo, Cena depois da arte

  // O medalhão também espera: as juntas acendem e o acorde soa antes do cartão.
  const comArte = vista.visual.tipo === 'modelo' || vista.olhares !== undefined || vista.balanca !== undefined || vista.giratorias !== undefined || vista.interruptores !== undefined || vista.cooperacao !== undefined || vista.mistura !== undefined || vista.camadas !== undefined || vista.deslizantes !== undefined || vista.sombra !== undefined || vista.bolinha !== undefined || vista.espelhos !== undefined || vista.fios !== undefined || vista.caixaDeMusica !== undefined || vista.estatuas !== undefined || vista.xadrez !== undefined
  useEffect(() => {
    if (desfechoPendente === null || !vista.resolvido) return
    const mostrar = () => {
      setCartao(desfechoPendente)
      setDesfechoPendente(null)
    }
    if (movimentoReduzido()) {
      const id = window.setTimeout(mostrar, CARTAO_REDUZIDO_MS)
      return () => window.clearTimeout(id)
    }
    if (desfechoPendente.modo === 'texto') {
      const id = window.setTimeout(mostrar, CARTAO_TEXTO_MS)
      return () => window.clearTimeout(id)
    }
    // Cena com a arte do modelo: o cartão espera a porta (o `onAbriu` do quadro).
    if (comArte) {
      if (portaAbriu) mostrar()
      return
    }
    // Cena com imagem própria: os encaixes brilham em cascata, e depois vem o texto.
    Array.from(quadro.current?.querySelectorAll('.qpz-encaixe') ?? []).forEach((el, i) => brilhar(el, i * CASCATA_DO_BRILHO_MS))
    const id = window.setTimeout(mostrar, CARTAO_CENA_SEM_ARTE_MS)
    return () => window.clearTimeout(id)
  }, [desfechoPendente, vista.resolvido, comArte, portaAbriu])

  const fecharCartao = useCallback(() => {
    setCartao(null)
    ;(botaoSair.current ?? botaoRecomecar.current)?.focus({ preventScroll: true })
  }, [])

  // ---------------------------------------------------------------- sair e o teclado

  /** Pelo Esc sai na hora (ação de teclado não anima); pelo botão, com o fade curto. */
  const sair = useCallback(
    (peloTeclado: boolean) => {
      if (saindo) return
      arrasto.cancelar()
      if (peloTeclado) {
        onSair()
        return
      }
      setSaindo(true)
      depois(SAIDA_MS, onSair)
    },
    [saindo, arrasto, onSair, depois],
  )

  useEffect(() => {
    // O documento da dica aberto por cima: o teclado é dele (o Esc fecha o papel, não o puzzle; as setas viram a página).
    if (porBaixo) return
    const desceu = (e: KeyboardEvent) => {
      // Tela modal: o mapa atrás não ouve as teclas (as setas mexeriam a ficha).
      e.stopPropagation()
      if (tecladoDoControle.current?.(e) === true) return
      if (e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null) return
      e.preventDefault()
      if (arrasto.cancelar()) return
      if (cartao !== null) fecharCartao()
      else if (naMao !== null) setEscolhida(null)
      else sair(true)
    }
    window.addEventListener('keydown', desceu, true)
    return () => window.removeEventListener('keydown', desceu, true)
  }, [arrasto, cartao, fecharCartao, naMao, sair, porBaixo])

  // Ao entrar, o foco vai à primeira peça (ou ao Sair, com a mochila vazia), como no v2.
  useEffect(() => {
    const primeira = mochila.current?.querySelector<HTMLElement>('.tpz-item') ?? botaoSair.current ?? botaoRecomecar.current
    primeira?.focus({ preventScroll: true })
  }, [])

  // No teste, o aviso de entrada (encaixe sem peça certa: assim ninguém resolve), como o `aviso` do v2 ao testar.
  const avisoDoTeste = teste?.aviso ?? null
  useEffect(() => {
    if (avisoDoTeste !== null) avisar({ texto: avisoDoTeste, tom: 'perigo' })
  }, [avisoDoTeste, avisar])

  // ---------------------------------------------------------------- a tela

  const titulo = vista.titulo.trim() !== '' ? vista.titulo : TITULO_SEM_NOME
  const estado = estadoDoPuzzle(vista, ehTeste)
  return (
    <div ref={raiz} className={ehTeste ? 'tpz tpz--teste' : 'tpz'} data-saindo={saindo || undefined} role="dialog" aria-modal="true" aria-labelledby={idDoTitulo}>
      {teste !== undefined && (
        <div className="tpz-faixa" role="note">
          <b>Teste</b>
          <span>{FAIXA_DO_TESTE}</span>
          <button ref={botaoRecomecar} type="button" className="tpz-bt tpz-bt--p" onClick={teste.onRecomecar}>
            Recomeçar o teste
          </button>
          <button type="button" className="tpz-bt tpz-bt--p" onClick={(evento) => sair(evento.detail === 0)}>
            Voltar ao editor <kbd>Esc</kbd>
          </button>
        </div>
      )}
      <section className="tpz__cena">
        <header className="tpz__cab">
          {!ehTeste && (
            <button ref={botaoSair} type="button" className="tpz-bt tpz-bt--fantasma" onClick={(evento) => sair(evento.detail === 0)}>
              <IconeDoJogador nome="sair" />
              Sair <kbd>Esc</kbd>
            </button>
          )}
          <h1 id={idDoTitulo} className="tpz__titulo">
            {titulo}
          </h1>
          {!ehTeste && (
            <span className="tpz-chip">
              <span className="tpz-chip__av" aria-hidden="true">
                {inicialDoNome(eu)}
              </span>
              {eu} (você)
            </span>
          )}
        </header>
        <div className="tpz__palco">
          <div className="tpz__moldura">
            <QuadroDoPuzzle
              ref={quadro}
              visual={vista.visual}
              encaixes={vista.encaixes}
              troca={vista.troca}
              resolvido={vista.resolvido}
              eu={eu}
              alvos={alvos}
              bandejaEhAlvo={bandejaEhAlvo}
              agulha={agulha}
              onTocarEncaixe={tocarEncaixe}
              onTocarBandeja={tocarBandeja}
              onTrocar={trocar}
              onAbriu={() => setPortaAbriu(true)}
              combinacao={vista.combinacao}
              acoesDaCombinacao={vista.versaoNova === true ? undefined : acoesDaCombinacao}
              tecladoDoControle={tecladoDoControle}
              giratorias={vista.giratorias}
              onGirarAnel={vista.versaoNova === true ? undefined : acoesDaCombinacao.onGirar}
              interruptores={vista.interruptores}
              onPuxarAlavanca={vista.versaoNova === true ? undefined : acoesDaCombinacao.onApertar}
              cooperacao={vista.cooperacao}
              onAcionarPonto={vista.versaoNova === true ? undefined : acoesDaCombinacao.onApertar}
              mistura={vista.mistura}
              acoesDaMistura={acoesDaMistura}
              camadas={vista.camadas}
              acoesDasCamadas={acoesDasCamadas}
              deslizantes={vista.deslizantes}
              onDeslizar={vista.versaoNova === true ? undefined : deslizarPeca}
              sombra={vista.sombra}
              onMexerSombra={vista.versaoNova === true ? undefined : mexerSombra}
              bolinha={vista.bolinha}
              onInclinar={vista.versaoNova === true ? undefined : inclinarCaixa}
              onRecomecarBolinha={vista.versaoNova === true ? undefined : recomecarBolinha}
              espelhos={vista.espelhos}
              onMexerEspelho={vista.versaoNova === true ? undefined : mexerEspelho}
              fios={vista.fios}
              onGirarFio={vista.versaoNova === true ? undefined : girarFio}
              onLigarFio={vista.versaoNova === true ? undefined : ligarFio}
              caixaDeMusica={vista.caixaDeMusica}
              onPino={vista.versaoNova === true ? undefined : mexerPino}
              estatuas={vista.estatuas}
              onEmpurrar={vista.versaoNova === true ? undefined : empurrarEstatua}
              onRecomecarSala={vista.versaoNova === true ? undefined : recomecarBolinha}
              xadrez={vista.xadrez}
              onLance={vista.versaoNova === true ? undefined : jogarLance}
              onRecomecarXadrez={vista.versaoNova === true ? undefined : recomecarBolinha}
              olhares={vista.olhares}
              onTecla={vista.versaoNova === true ? undefined : apertarTecla}
              onTrocarDeLado={vista.versaoNova === true ? undefined : trocarDeLado}
              balanca={vista.balanca}
              onPrato={vista.versaoNova === true ? undefined : porNoPrato}
              onPesar={vista.versaoNova === true ? undefined : pesar}
              onAcusar={vista.versaoNova === true ? undefined : acusar}
              rotulo={titulo}
            >
              {cartao !== null && <CartaoDoDesfecho titulo={titulo} desfecho={cartao} eu={eu} onContinuar={fecharCartao} teste={teste} onVoltar={() => sair(false)} />}
            </QuadroDoPuzzle>
          </div>
        </div>
        <footer className="tpz__pe">
          <p className="tpz__estado" aria-live="polite">
            {estado.destaque !== '' && <b>{estado.destaque}</b>}
            {estado.resto}
          </p>
          <Dica dica={vista.dica} onLer={onLerDica} />
        </footer>
      </section>
      <div ref={mochila} className="tpz__gaveta">
        <MochilaDoPuzzle
          vagas={vagas}
          escolhida={naMao}
          novas={novas}
          pv={ehTeste ? null : pv}
          titulo={ehTeste ? TITULO_DAS_PECAS_DO_TESTE : undefined}
          nota={vista.balanca !== undefined ? NOTA_DA_BALANCA : vista.olhares !== undefined ? NOTA_DOS_OLHARES : vista.xadrez !== undefined ? NOTA_DO_XADREZ : vista.estatuas !== undefined ? NOTA_DAS_ESTATUAS : vista.caixaDeMusica !== undefined ? NOTA_DA_CAIXA_DE_MUSICA : vista.fios !== undefined ? (vista.fios.pecaQueFalta !== undefined ? NOTA_DO_FUSIVEL_QUE_FALTA : NOTA_DOS_FIOS) : vista.espelhos !== undefined ? (vista.espelhos.pecaQueFalta !== undefined ? NOTA_DO_ESPELHO_QUE_FALTA : NOTA_DOS_ESPELHOS) : vista.bolinha !== undefined ? NOTA_DA_BOLINHA : vista.sombra !== undefined ? NOTA_DA_SOMBRA : vista.deslizantes !== undefined ? (vista.deslizantes.pecaFora === true ? NOTA_DA_PECA_QUE_FALTA : NOTA_DAS_DESLIZANTES) :vista.camadas !== undefined ? NOTA_DAS_CAMADAS :vista.mistura !== undefined ? (vista.mistura.modo === 'receita' ? NOTA_DA_RECEITA : NOTA_DA_MISTURA) : vista.giratorias !== undefined ? NOTA_DAS_GIRATORIAS : vista.interruptores !== undefined ? (vista.interruptores.pecaQueFalta !== undefined && !vista.interruptores.pecaQueFalta.posta ? NOTA_DO_FUSIVEL_DO_PAINEL : notaDosInterruptores(vista.interruptores.controle)) : vista.cooperacao !== undefined ? NOTA_DA_COOPERACAO : vista.combinacao !== undefined && vista.troca === null ? NOTA_DA_COMBINACAO : ehTeste ? NOTA_DAS_PECAS_DO_TESTE : undefined}
          onEscolher={escolher}
          onApertar={arrasto.aoApertar}
        />
      </div>
      <p className="tpz-aviso" role="status" aria-live="polite" data-tom={aviso?.tom} data-visivel={aviso?.visivel || undefined}>
        {aviso?.texto}
      </p>
    </div>
  )
}

/** O elemento que diz "não" quando o host recusa o pedido feito nele. */
function elDoAlvo(alvo: AlvoTocado, elDoQuadro: (seletor: string) => HTMLElement | null): HTMLElement | null {
  switch (alvo.tipo) {
    case 'encaixe':
      return elDoQuadro(seletorDoEncaixe(alvo.id))
    case 'bandeja':
      return elDoQuadro('[data-alvo="bandeja"]')
    case 'pedestal':
      return elDoQuadro('[data-pedestal]')
    case 'controle':
      return elDoQuadro('[data-controle]')
    case 'mistura':
      return elDoQuadro(`[data-destino="${alvo.destino}"]`)
    case 'mesa':
      return elDoQuadro('[data-alvo="mesa"]')
  }
}

function Dica({ dica, onLer }: { dica: VistaDoPuzzle['dica']; onLer: ((peloTeclado: boolean) => void) | undefined }) {
  if (dica === null) return null
  if (dica.tipo === 'texto') {
    return (
      <p className="tpz__dica">
        <em>Dica:</em> {dica.texto}
      </p>
    )
  }
  if (!dica.podeLer) {
    return (
      <p className="tpz__dica">
        <em>Dica:</em> está num documento que você ainda não leu.
      </p>
    )
  }
  return (
    <p className="tpz__dica">
      <em>Dica:</em> está no documento “{dica.titulo}”
      {onLer !== undefined && (
        // `detail` 0: o clique veio do Enter ou do Espaço (o papel abre na hora, sem animação).
        <button type="button" className="tpz-bt tpz-bt--latao tpz-bt--p" onClick={(evento) => onLer(evento.detail === 0)}>
          Ler
        </button>
      )}
    </p>
  )
}
