/**
 * O RECORTE DO JOGADOR (plano §2.3): o puzzle como vai a quem está dentro,
 * montado por LISTA BRANCA, campo a campo. Nunca copia o puzzle e apaga o que
 * não pode: um campo novo no puzzle só chega ao jogador se alguém o escrever
 * aqui, de propósito.
 *
 * Nunca vão ao jogador: a peça certa de cada encaixe, a regra e a ordem certa,
 * a resposta da combinação (vão só o número de rodas, os nomes dos botões, o
 * tamanho da sequência e o que está nos controles agora),
 * a peça guardada da troca, os pesos (só o das pedras já na bandeja, que o
 * mostrador do v1 soma), o castigo, o desfecho, a porta ligada, o `modeloId`
 * e o nome do mestre. O desfecho chega depois, na mensagem de resolvido, só
 * com o que cada um ganhou.
 *
 * Puro: o host chama com o mapa de agora e a mochila da ficha de quem vê.
 */
import type { CarriedItem } from '../types/map'
import { combinacaoDoPuzzle, combinacaoNaVista, mecanicaDesconhecida } from './combinacao'
import { cooperacaoDoPuzzle, cooperacaoNaVista } from './cooperacao/cooperacao'
import { giratoriasDoPuzzle, giratoriasNaVista } from './giratorias/giratorias'
import { interruptoresDoPuzzle, interruptoresNaVista } from './interruptores/interruptores'
import { encaixeDoFusivelDoPainelNoPuzzle, faltaNoPainel } from './interruptores/fusivel'
import { misturaDoPuzzle, misturaNaVista } from './mistura/mistura'
import { camadasDoPuzzle, camadasNaVista } from './camadas/camadas'
import { deslizantesDoPuzzle, deslizantesNaVista, encaixeDaPecaNoPuzzle } from './deslizantes/deslizantes'
import { sombraDoPuzzle, sombraNaVista } from './sombra/sombra'
import { bolinhaDoPuzzle, bolinhaNaVista } from './bolinha/bolinha'
import { encaixeDoEspelhoNoPuzzle, espelhosDoPuzzle, espelhosNaVista, faltaNosEspelhos } from './espelhos/espelhos'
import { encaixeDoFusivelNoPuzzle, faltaNosFios, fiosDoPuzzle, fiosNaVista } from './fios/fios'
import { caixaDeMusicaDoPuzzle, caixaDeMusicaNaVista } from './caixaDeMusica/caixaDeMusica'
import { estatuasDoPuzzle, estatuasNaVista } from './estatuas/estatuas'
import { xadrezDoPuzzle, xadrezNaVista } from './xadrez/xadrez'
import { olharesDoPuzzle, olharesNaVista } from './olhares/olhares'
import { balancaDoPuzzle, balancaNaVista } from './balanca/balanca'
import { barcoDoPuzzle, barcoNaVista } from './barco/barco'
import { idDaPeca } from './doMotor/idDaPeca'
import { contagemDoPuzzle, pesoDe, postaEm } from './motor'
import { CATEGORIA_DA_PECA_DE_PUZZLE } from './tipos'
import type { EncaixeDoPuzzle, EncaixeNaVista, OlharDeQuemVe, PecaPosta, PostaNaVista, ProgressoDoPuzzle, Puzzle, VagaNaVista, VisualDoPuzzle, VistaDoPuzzle } from './tipos'

/** O documento da dica, como quem vê o conhece: o título e se ele já o leu. `null` = o documento sumiu da biblioteca. */
export type DocumentoDaDica = (docId: string) => { titulo: string; podeLer: boolean } | null

export interface EntradaDaVista {
  desafioId: string
  puzzle: Puzzle
  progresso: ProgressoDoPuzzle
  /** A mochila de QUEM VÊ (a da ficha dele). */
  mochila: readonly CarriedItem[]
  /** Ausente = a dica por documento não aparece (o teste local do editor, que não tem a lista de ninguém). */
  documentoDaDica?: DocumentoDaDica
  /** A hora de agora (o relógio de quem monta a vista): na cooperação, o que está aceso e quanto falta. Ausente = tudo apagado. */
  agora?: number
  /** Na cooperação: o ponto pelo qual quem vê entrou (o selo dele); `null` ou ausente = o teste do editor, todos. */
  ponto?: number | null
  /** No Cada um vê uma parte: o que esta pessoa vê. Ausente = nenhum pedaço (quem esquece mostra um painel mudo, nunca o segredo). */
  olhar?: OlharDeQuemVe
}

export function vistaDoPuzzle(entrada: EntradaDaVista): VistaDoPuzzle {
  const { puzzle, progresso } = entrada
  const combinacao = combinacaoDoPuzzle(puzzle)
  const giratorias = giratoriasDoPuzzle(puzzle)
  // Na combinação e nas peças giratórias os encaixes não valem (o motor recusa pôr e tirar): não vão, nem na contagem.
  const interruptores = interruptoresDoPuzzle(puzzle)
  // Nos interruptores também: o painel só tem alavancas.
  // Na cooperação também: os pontos são alavancas, placas e botões.
  const cooperacao = cooperacaoDoPuzzle(puzzle)
  // Na mistura também: a bancada só tem recipientes (os ingredientes da receita vão dentro deles).
  const mistura = misturaDoPuzzle(puzzle)
  // Na mesa de luz as lâminas vão na pilha da vista (os encaixes diriam a ordem certa).
  const camadas = camadasDoPuzzle(puzzle)
  // No tabuleiro deslizante também: só há peças do próprio tabuleiro.
  const deslizantes = deslizantesDoPuzzle(puzzle)
  const sombra = sombraDoPuzzle(puzzle)
  // Na caixa da bolinha também: só há a bolinha.
  const bolinha = bolinhaDoPuzzle(puzzle)
  // No tabuleiro dos espelhos também: só há as peças de luz.
  const espelhos = espelhosDoPuzzle(puzzle)
  // Na placa de fios também: só há as peças e os terminais.
  const placaDeFios = fiosDoPuzzle(puzzle)
  // Na caixa de música também: só há o cilindro.
  const caixaDeMusica = caixaDeMusicaDoPuzzle(puzzle)
  const estatuas = estatuasDoPuzzle(puzzle)
  const xadrez = xadrezDoPuzzle(puzzle)
  const olhares = olharesDoPuzzle(puzzle)
  const balanca = balancaDoPuzzle(puzzle)
  const barco = barcoDoPuzzle(puzzle)
  // No tabuleiro deslizante com a peça que falta fora, a casa vazia é o encaixe dela (o item certo fica aqui, como em todo encaixe).
  // Nos espelhos e nos fios, o encaixe da peça que falta (o espelho, o fusível) vai do mesmo jeito.
  const daPecaQueFalta = deslizantes !== null ? encaixeDaPecaNoPuzzle(puzzle, deslizantes) : espelhos !== null ? encaixeDoEspelhoNoPuzzle(puzzle, espelhos) : placaDeFios !== null ? encaixeDoFusivelNoPuzzle(puzzle, placaDeFios) : interruptores !== null ? encaixeDoFusivelDoPainelNoPuzzle(puzzle, interruptores) : null
  const encaixes = combinacao === null && giratorias === null && interruptores === null && cooperacao === null && mistura === null && camadas === null && deslizantes === null && sombra === null && bolinha === null && espelhos === null && placaDeFios === null && caixaDeMusica === null && estatuas === null && xadrez === null && olhares === null && balanca === null && barco === null ? puzzle.encaixes : daPecaQueFalta === null ? [] : [daPecaQueFalta]
  const vista: VistaDoPuzzle = {
    desafioId: entrada.desafioId,
    rev: progresso.rev,
    titulo: puzzle.nomePublico,
    visual: visualNaVista(puzzle.visual),
    encaixes: encaixes.map((encaixe) => encaixeNaVista(encaixe, progresso)),
    // O medalhão não tem troca de peso (o motor a recusa).
    troca: giratorias === null && interruptores === null && cooperacao === null && mistura === null && camadas === null && deslizantes === null && sombra === null && bolinha === null && espelhos === null && placaDeFios === null && caixaDeMusica === null && estatuas === null && xadrez === null && olhares === null && balanca === null && barco === null ? trocaNaVista(puzzle, progresso) : null,
    dica: dicaNaVista(puzzle, entrada.documentoDaDica),
    resolvido: progresso.resolvido !== null,
    contagem: contagemDoPuzzle(puzzle, progresso),
    mochila: entrada.mochila.map(vagaNaVista),
  }
  if (combinacao !== null) vista.combinacao = combinacaoNaVista(combinacao, progresso, puzzle.controle)
  // As peças giratórias: onde cada anel está agora (a posição certa e o começo ficam aqui).
  if (giratorias !== null) vista.giratorias = giratoriasNaVista(giratorias, progresso)
  // Os interruptores: o que cada lampião mostra agora (a regra, o começo e o desenho escondido ficam aqui).
  if (interruptores !== null) vista.interruptores = interruptoresNaVista(interruptores, progresso, faltaNoPainel(puzzle, interruptores, progresso))
  // A cooperação: cada ponto aceso ou não, e quanto falta (os lugares no mapa e os ids ficam aqui).
  if (cooperacao !== null) vista.cooperacao = cooperacaoNaVista(cooperacao, progresso, entrada.agora, entrada.ponto ?? null)
  // A mistura: o que cada recipiente tem e o alvo da plaqueta (a proporção certa, os ids da receita e o começo ficam aqui).
  if (mistura !== null) vista.mistura = misturaNaVista(mistura, progresso)
  // A mesa de luz: as lâminas postas, de baixo para cima, com o giro e os cacos (a ordem certa, o giro de quando pousam e a semente ficam aqui).
  if (camadas !== null) vista.camadas = camadasNaVista(puzzle, camadas, progresso)
  // O tabuleiro deslizante: onde cada peça está e os lances (a semente e o começo ficam aqui).
  if (deslizantes !== null) vista.deslizantes = deslizantesNaVista(deslizantes, progresso)
  if (sombra !== null) vista.sombra = sombraNaVista(sombra, progresso)
  // A caixa da bolinha: o labirinto, a bolinha e as contas; o tempo que falta sai da hora de quem monta a vista.
  if (bolinha !== null) vista.bolinha = bolinhaNaVista(bolinha, progresso, entrada.agora)
  // Os espelhos: as peças onde estão agora (a semente e a casa certa das que mudam de casa ficam aqui).
  if (espelhos !== null) vista.espelhos = espelhosNaVista(espelhos, progresso, undefined, faltaNosEspelhos(puzzle, espelhos, progresso))
  // Os fios: as peças no giro de agora e os fios puxados (a semente, o embaralho e a solução ficam aqui).
  if (placaDeFios !== null) vista.fios = fiosNaVista(placaDeFios, progresso, undefined, faltaNosFios(puzzle, placaDeFios, progresso))
  // A caixa de música: os pinos de agora e a partitura, se está na tampa (a semente fica aqui).
  if (caixaDeMusica !== null) vista.caixaDeMusica = caixaDeMusicaNaVista(caixaDeMusica, progresso.caixaDeMusica)
  // A galeria NO MAPA (01/12) não tem sala na tela: as estátuas andam no mapa.
  if (estatuas !== null && estatuas.noMapa === undefined) vista.estatuas = estatuasNaVista(estatuas, progresso.estatuas)
  if (xadrez !== null) vista.xadrez = xadrezNaVista(xadrez, progresso.xadrez)
  // O Cada um vê uma parte: só os véus do pedaço de quem vê (o dos outros, a semente e a resposta ficam aqui).
  if (olhares !== null) vista.olhares = olharesNaVista(olhares, progresso, entrada.olhar)
  if (balanca !== null) vista.balanca = balancaNaVista(balanca, progresso)
  // O barco: só as obras que o grupo conhece. A contagem do mestre diria que há avaria escondida: aqui ela é a do que se vê.
  if (barco !== null) {
    vista.barco = barcoNaVista(barco, progresso)
    vista.contagem = { postos: vista.barco.obras.filter((obra) => obra.por !== undefined).length, total: barco.modo === 'reparar' ? vista.barco.obras.length : vista.barco.quantas }
  }
  if (mecanicaDesconhecida(puzzle)) vista.versaoNova = true
  return vista
}

function visualNaVista(visual: VisualDoPuzzle): VisualDoPuzzle {
  if (visual.tipo === 'imagem') return { tipo: 'imagem', imagem: visual.imagem }
  // O painel em relevo: a arte e o metal são o que ele vê olhando; as placas que faltam vão nos encaixes.
  if (visual.tipo === 'relevo') return { tipo: 'relevo', cena: visual.cena, imagem: visual.imagem, metal: visual.metal }
  return {
    tipo: 'modelo',
    modelo: visual.modelo,
    cores: { parede: visual.cores.parede, chao: visual.cores.chao, objeto: visual.cores.objeto },
    inscricao: visual.inscricao,
    moldura: visual.moldura,
  }
}

function postaNaVista(posta: PecaPosta): PostaNaVista {
  return { nome: posta.vaga.nome, imagem: posta.vaga.imagem ?? null, por: posta.por.nome }
}

function encaixeNaVista(encaixe: EncaixeDoPuzzle, progresso: ProgressoDoPuzzle): EncaixeNaVista {
  // A placa do relevo diz só o formato do vão (o que ele vê): a peça certa continua no mestre.
  const base = { id: encaixe.id, x: encaixe.x, y: encaixe.y, t: encaixe.t, forma: encaixe.forma, ...(encaixe.placa === undefined ? {} : { placa: encaixe.placa }) }
  const posta = postaEm(progresso, encaixe.id)
  if (encaixe.jeito === 'peca') {
    return { ...base, jeito: 'peca', posta: posta !== null && 'vaga' in posta ? postaNaVista(posta) : null }
  }
  const metades = posta !== null && 'a' in posta ? [posta.a, posta.b].filter((metade): metade is PecaPosta => metade !== null) : []
  const [primeira, segunda] = metades
  if (primeira === undefined) return { ...base, jeito: 'metades', posta: null, metadesPostas: 0 }
  if (segunda === undefined) return { ...base, jeito: 'metades', posta: postaNaVista(primeira), metadesPostas: 1 }
  // Juntas, viram a peça do puzzle: o nome e o desenho que o mestre deu a ela.
  const quem = [...new Set([primeira.por.nome, segunda.por.nome])].join(' e ')
  return { ...base, jeito: 'metades', posta: { nome: encaixe.vira.nome, imagem: encaixe.vira.imagem, por: quem }, metadesPostas: 2 }
}

function trocaNaVista(puzzle: Puzzle, progresso: ProgressoDoPuzzle): VistaDoPuzzle['troca'] {
  const troca = puzzle.troca
  if (troca === null) return null
  return {
    x: troca.x,
    y: troca.y,
    pesoPedido: troca.peso,
    naBandeja: progresso.bandeja.map((pedra) => ({ nome: pedra.vaga.nome, peso: pesoDe(troca, idDaPeca(pedra.vaga)) ?? 0 })),
    feita: progresso.trocaFeita,
  }
}

function dicaNaVista(puzzle: Puzzle, documentoDaDica: DocumentoDaDica | undefined): VistaDoPuzzle['dica'] {
  const dica = puzzle.dica
  if (dica.tipo === 'texto') return dica.texto.trim() === '' ? null : { tipo: 'texto', texto: dica.texto }
  const documento = documentoDaDica?.(dica.docId) ?? null
  if (documento === null) return null
  // Quem não leu só sabe que existe: nem o título nem o id vão, porque o documento pode nunca ter estado no mapa.
  return documento.podeLer ? { tipo: 'documento', titulo: documento.titulo, podeLer: true, docId: dica.docId } : { tipo: 'documento', titulo: '', podeLer: false }
}

function vagaNaVista(vaga: CarriedItem): VagaNaVista {
  return {
    vagaId: vaga.id,
    nome: vaga.nome,
    imagem: vaga.imagem ?? null,
    quantidade: vaga.quantidade ?? 1,
    // Pela categoria, nunca por "serve neste puzzle": isso diria quais peças são a resposta.
    peca: vaga.categoria === CATEGORIA_DA_PECA_DE_PUZZLE,
  }
}
