/**
 * Os textos da tela do jogador no puzzle (os do protótipo aprovado,
 * `docs/design/puzzles/prototipo-v2.html`; a troca de peso, do v1). Puro: a
 * tela só escolhe onde mostrar.
 */
import { ENCAIXE_DA_PECA_QUE_FALTA } from '../../puzzles/deslizantes/deslizantes'
import { comoAcionarNoComeco } from '../../puzzles/interruptores/interruptores'
import { comoFalar } from '../../puzzles/olhares/olhares'
import { porQueRecomecou, textoDasPesagens } from '../../puzzles/balanca/balanca'
import { TEXTO_DO_CASTIGO_PADRAO } from '../../puzzles/padroes'
import { TEXTO_DA_RECUSA } from '../../puzzles/tipos'
import type { AoErrarNaMistura, ControleDosInterruptores, VistaDoPuzzle } from '../../puzzles/tipos'
import type { CastigoNaTela, ErroNaTela } from './tipos'

/** O tom do aviso: o neutro, o perigo (recusa, dano) e o latão (barulho, ganho). */
export type TomDoAviso = 'neutro' | 'perigo' | 'latao'

export interface AvisoDoPuzzle {
  texto: string
  tom: TomDoAviso
}

/** O título quando o mestre deixou o nome público vazio. */
export const TITULO_SEM_NOME = 'Mecanismo'

export const NOTA_DA_MOCHILA = 'Arraste a peça até um encaixe, ou toque nela e depois no encaixe. Tocar numa peça posta a devolve.'

/** No teste (P9), a mochila é de mentira: as peças certas e duas que não servem (v2). */
export const TITULO_DAS_PECAS_DO_TESTE = 'Peças do teste'
export const NOTA_DAS_PECAS_DO_TESTE = 'As peças certas e duas que não servem. Arraste até um encaixe, ou toque na peça e depois no encaixe.'
export const FAIXA_DO_TESTE = 'Você vê o puzzle como o jogador. Nenhuma peça é gasta e o desfecho não é entregue a ninguém.'
/** O fim do aviso do castigo no teste: a tela pisca e treme, e nada desce de verdade. */
const FIM_DO_CASTIGO_NO_TESTE = ' (No teste, nada acontece de verdade.)'
export const ENCAIXE_VAZIO = 'Encaixe vazio. Escolha uma peça primeiro.'
export const BANDEJA_VAZIA = 'Bandeja vazia. Ponha pedras de peso marcado.'

/** "2 de 3 no lugar"; o destaque vai em negrito, como no v2 (`rotuloEstado`, também o da combinação). */
export function estadoDoPuzzle(vista: Pick<VistaDoPuzzle, 'versaoNova' | 'resolvido' | 'contagem' | 'troca' | 'combinacao' | 'giratorias' | 'interruptores' | 'cooperacao' | 'mistura' | 'camadas' | 'deslizantes' | 'sombra' | 'bolinha' | 'espelhos' | 'fios' | 'caixaDeMusica' | 'estatuas' | 'xadrez' | 'olhares' | 'balanca' | 'barco'> & Partial<Pick<VistaDoPuzzle, 'encaixes'>>, teste = false): { destaque: string; resto: string } {
  if (vista.versaoNova === true) return { destaque: '', resto: TEXTO_DA_RECUSA.versao_nova }
  // O barco: quantas partes já ficaram prontas, do que se vê. O que ninguém achou não entra na conta.
  const barco = vista.barco
  if (barco !== undefined) {
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ' O barco está na água.' }
    const prontas = barco.obras.filter(({ por }) => por !== undefined).length
    if (barco.obras.length === 0) return { destaque: '', resto: 'À primeira vista, está inteiro. Examinem o barco.' }
    const total = barco.modo === 'reparar' ? barco.obras.length : barco.quantas
    const nome = barco.modo === 'reparar' ? 'conserto' : 'melhoria'
    return { destaque: `${prontas} de ${total}`, resto: total === 1 ? ` ${nome} ${nome === 'conserto' ? 'feito' : 'feita'}.` : ` ${nome}s ${nome === 'conserto' ? 'feitos' : 'feitas'}.` }
  }
  // A Balança: quantas pesagens ainda há.
  const balanca = vista.balanca
  if (balanca !== undefined) {
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: balanca.modo === 'falsa' ? ' Era essa.' : ' Os pratos igualaram.' }
    if (balanca.limite === 0) return { destaque: textoDasPesagens(balanca.feitas), resto: balanca.feitas === 1 ? ' feita.' : ' feitas.' }
    const faltam = Math.max(0, balanca.limite - balanca.feitas)
    const recomecou = porQueRecomecou(balanca.ultima)
    if (recomecou !== null) return { destaque: recomecou, resto: ` A conta recomeçou: ${textoDasPesagens(faltam)}.` }
    if (faltam === 0) return { destaque: 'Sem pesagens.', resto: balanca.modo === 'falsa' ? ' Agora é dizer qual é.' : '' }
    return { destaque: textoDasPesagens(faltam), resto: ' ainda.' }
  }
  // O Cada um vê uma parte: quantas etapas já acenderam, e o que esta pessoa vê.
  const painel = vista.olhares
  if (painel !== undefined) {
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ' Todas as teclas da placa acenderam.' }
    const feitas = painel.placa.filter((etapa) => etapa.feita).length
    return { destaque: `${feitas} de ${painel.placa.length}`, resto: painel.meu === null ? ' teclas da placa.' : ` teclas da placa. ${comoFalar(painel.pedacos, painel.vejo)}` }
  }
  // O xadrez: os lances feitos (todos veem o tabuleiro) e como a partida está.
  const tabuleiro = vista.xadrez
  if (tabuleiro !== undefined) {
    const lances = `${tabuleiro.lances} ${tabuleiro.lances === 1 ? 'lance' : 'lances'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${lances}.` }
    if (tabuleiro.estado === 'afogado' || tabuleiro.estado === 'perdeu' || tabuleiro.estado === 'escapou') {
      const parou = tabuleiro.estado === 'afogado' ? 'Afogado: empate.' : tabuleiro.estado === 'perdeu' ? 'As brancas levaram mate.' : tabuleiro.objetivo === 'mate' ? 'O rei preto escapou.' : 'Daqui as peças não chegam.'
      return { destaque: parou, resto: ' O Recomeçar põe o tabuleiro como estava.' }
    }
    const pedido = tabuleiro.objetivo === 'mate' ? `Dê xeque-mate no rei preto${tabuleiro.minimo === null ? '' : ` (dá em ${tabuleiro.minimo} ${tabuleiro.minimo === 1 ? 'lance' : 'lances'})`}.` : 'Leve cada peça branca à sua marca, sem parar em casa guardada.'
    return { destaque: tabuleiro.lances > 0 ? `${lances}.` : '', resto: `${tabuleiro.lances > 0 ? ' ' : ''}${pedido}` }
  }
  // As estátuas: os empurrões feitos (todos veem a sala), quantas marcas já têm estátua e se a sala travou.
  const sala = vista.estatuas
  if (sala !== undefined) {
    const empurroes = `${sala.empurroes} ${sala.empurroes === 1 ? 'empurrão' : 'empurrões'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${empurroes}.` }
    if (sala.presa) return { destaque: 'Uma estátua travou.', resto: ' Daqui ela não chega mais à marca: o Recomeçar põe a sala como estava.' }
    const noLugar = sala.casas.filter((casa) => sala.marcas.includes(casa)).length
    const pedido = `${sala.puxar ? 'Empurre ou puxe' : 'Empurre'} as estátuas até ${sala.marcas.length === 1 ? 'a marca do chão' : 'as marcas do chão'}.`
    return { destaque: sala.empurroes > 0 ? `${empurroes}, ${noLugar} de ${sala.marcas.length} no lugar.` : '', resto: `${sala.empurroes > 0 ? ' ' : ''}${pedido}` }
  }
  // A caixa de música: os movimentos feitos (todos veem o tambor); a partitura está na tampa ou em outro lugar.
  const caixa = vista.caixaDeMusica
  if (caixa !== undefined) {
    const movimentos = `${caixa.movimentos} ${caixa.movimentos === 1 ? 'movimento' : 'movimentos'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${movimentos}.` }
    const pedido = caixa.partitura !== null ? 'Ponha os pinos no tambor até a volta tocar a melodia da partitura.' : 'Ponha os pinos no tambor até a volta tocar a melodia certa; a partitura não está na tampa.'
    return { destaque: caixa.movimentos > 0 ? `${movimentos}.` : '', resto: `${caixa.movimentos > 0 ? ' ' : ''}${pedido}` }
  }
  // Os fios: os movimentos feitos (todos veem o painel); quantas lâmpadas acendem (ou quantos pares ligam) já está no painel.
  const fios = vista.fios
  if (fios !== undefined) {
    const movimentos = `${fios.movimentos} ${fios.movimentos === 1 ? 'movimento' : 'movimentos'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${movimentos}.` }
    const pedido = fios.modo === 'pares' ? `Ligue cada par de terminais da mesma cor sem cruzar os fios${fios.cobrir ? ', passando por todas as casas' : ''}.` : `Gire as peças até a corrente chegar a todas as lâmpadas${fios.cores ? ' da cor certa' : ''}.`
    // O fusível que falta (29/11): sem ele no soquete, a corrente para ali.
    const falta = fios.pecaQueFalta !== undefined && !fios.pecaQueFalta.posta ? ' Falta o fusível: ache-o e encaixe no soquete tracejado.' : ''
    return { destaque: fios.movimentos > 0 ? `${movimentos}.` : '', resto: `${fios.movimentos > 0 ? ' ' : ''}${pedido}${falta}` }
  }
  // Os espelhos: os movimentos feitos (todos veem a grade); quantos olhos o feixe acende já está na grade, à vista de todos.
  const espelhos = vista.espelhos
  if (espelhos !== undefined) {
    const movimentos = `${espelhos.movimentos} ${espelhos.movimentos === 1 ? 'movimento' : 'movimentos'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${movimentos}.` }
    // O espelho que falta (29/11): sem ele na grade, o feixe passa reto pela casa tracejada.
    const falta = espelhos.pecaQueFalta !== undefined && !espelhos.pecaQueFalta.posta ? ' Falta um espelho: ache-o e encaixe na casa tracejada.' : ''
    return { destaque: espelhos.movimentos > 0 ? `${movimentos}.` : '', resto: `${espelhos.movimentos > 0 ? ' ' : ''}Gire os espelhos${espelhos.mover ? ' (e mude-os de casa)' : ''} até o feixe acender todos os olhos${espelhos.cores ? ' com a cor certa' : ''}.${falta}` }
  }
  // O labirinto da bolinha: as inclinações feitas (todos veem a caixa); os buracos só entram no texto quando existem.
  const bolinha = vista.bolinha
  if (bolinha !== undefined) {
    const inclinacoes = `${bolinha.inclinacoes} ${bolinha.inclinacoes === 1 ? 'inclinação' : 'inclinações'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${inclinacoes}.` }
    return { destaque: bolinha.inclinacoes > 0 ? `${inclinacoes}.` : '', resto: `${bolinha.inclinacoes > 0 ? ' ' : ''}Incline a caixa até a bolinha cair na saída${bolinha.buracos.length > 0 ? ', sem cair nos buracos' : ''}.` }
  }
  // A sombra projetada: os movimentos feitos (todos veem a parede), nunca quantos recortes estão no lugar.
  const sombra = vista.sombra
  if (sombra !== undefined) {
    const movimentos = `${sombra.movimentos} ${sombra.movimentos === 1 ? 'movimento' : 'movimentos'}`
    if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: ` Em ${movimentos}.` }
    return { destaque: sombra.movimentos > 0 ? `${movimentos}.` : '', resto: `${sombra.movimentos > 0 ? ' ' : ''}Gire e corra os recortes até a sombra formar a figura${sombra.luzMove ? '; o lampião também corre' : ''}.` }
  }
  const deslizantes = vista.deslizantes
  const lances =deslizantes === undefined ? '' : `${deslizantes.lances} ${deslizantes.lances === 1 ? 'lance' : 'lances'}`
  if (vista.resolvido) return { destaque: teste ? 'Resolvido no teste.' : 'Resolvido.', resto: vista.camadas !== undefined ? ' As lâminas ficaram presas na mesa.' : deslizantes !== undefined ? ` Em ${lances}.` : vista.contagem.total > 0 ? ' As peças ficaram presas.' : '' }
  // O tabuleiro deslizante: os lances feitos (todos veem as peças), nunca quantas estão no lugar nem quanto falta.
  if (deslizantes !== undefined) {
    const como = deslizantes.modo === 'chave' ? 'até a peça-chave chegar à saída' : 'até a figura fechar'
    // A peça que falta fora do quadro: o encaixe dela (a casa vazia) diz se já está posta.
    const tapada = deslizantes.pecaFora === true && (vista.encaixes ?? []).some((encaixe) => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA && encaixe.posta !== null)
    const pedido = tapada ? 'A peça que faltava está na casa vazia, mas a figura ainda não fecha: toque nela para tirá-la e deslizar.' : `Deslize as peças para a casa vazia ${como}.${deslizantes.pecaFora === true ? ' Falta uma peça: ache-a e encaixe na casa vazia.' : ''}`
    return { destaque: deslizantes.lances > 0 ? `${lances}.` : '', resto: `${deslizantes.lances > 0 ? ' ' : ''}${pedido}` }
  }
  // A mesa de luz: quantas lâminas estão na mesa (isso todos veem), nunca quantas estão certas.
  const camadas = vista.camadas
  if (camadas !== undefined) {
    const naMesa = camadas.pilha.length
    if (naMesa < camadas.total) return { destaque: `${naMesa} de ${camadas.total}`, resto: ' lâminas na mesa. Ponha as outras na mesa de luz.' }
    const como = camadas.rotacaoImporta && camadas.ordemImporta ? 'Gire e troque a ordem das lâminas' : camadas.rotacaoImporta ? 'Gire as lâminas' : 'Troque a ordem das lâminas'
    return { destaque: 'Todas na mesa.', resto: ` ${como} até ${camadas.figura === 'codigo' ? 'o código' : 'a figura'} fechar.` }
  }
  // As peças giratórias não contam quantos anéis estão no lugar: seria a resposta pela metade.
  if (vista.giratorias !== undefined) {
    const como = vista.giratorias.desenho === 'simbolos' ? 'até os símbolos certos ficarem sob a marca' : 'até o desenho fechar'
    return { destaque: '', resto: `Gire os anéis ${como}.${vista.giratorias.vizinhas ? ' Cada anel leva os do lado.' : ''}` }
  }
  // Os interruptores também não contam quantos estão certos: o jogador vê os lampiões.
  const interruptores = vista.interruptores
  if (interruptores !== undefined) {
    // Sem o fusível (29/11), o painel não acende nada: a tela diz o que falta.
    if (interruptores.pecaQueFalta !== undefined && !interruptores.pecaQueFalta.posta) return { destaque: 'Sem força.', resto: ' Falta o fusível na caixa ao lado do painel.' }
    // O verbo segue o controle (29/11): aperte os botões, vire os disjuntores.
    const como = comoAcionarNoComeco(interruptores.controle)
    if (interruptores.objetivo === 'todas') return { destaque: '', resto: `${como} até todos os lampiões acenderem.` }
    return { destaque: '', resto: interruptores.desenho !== null ? `${como} até os lampiões ficarem como na plaqueta.` : `${como} até os lampiões ficarem como a pista pede.` }
  }
  // A cooperação: cada um no seu ponto, todos dentro da mesma janela. No teste, o mestre aciona todos.
  const cooperacao = vista.cooperacao
  if (cooperacao !== undefined) {
    const quantos = cooperacao.pontos.length === 2 ? 'os dois pontos' : `os ${cooperacao.pontos.length} pontos`
    if (cooperacao.meuPonto === null) return { destaque: '', resto: `Acione ${quantos} com menos de ${cooperacao.janela} s entre o primeiro e o último.` }
    return { destaque: `Você está no ponto ${cooperacao.meuPonto + 1}.`, resto: ` Acione junto com quem está nos outros: ${quantos} em ${cooperacao.janela} s.` }
  }
  // A mistura: o alvo está na plaqueta (ou na pista); a contagem diria a resposta.
  const mistura = vista.mistura
  if (mistura !== undefined) {
    const onde = mistura.alvo === null ? 'o que a pista pede' : mistura.modo === 'volumes' ? 'a medida da plaqueta' : mistura.modo === 'cores' ? 'a cor da plaqueta' : 'a receita da plaqueta'
    return { destaque: '', resto: `Despeje de um recipiente no outro até ter ${onde}, e leve ao receptáculo.` }
  }
  const combinacao = vista.combinacao
  if (combinacao !== undefined) {
    if (combinacao.forma === 'relogio') return { destaque: '', resto: 'Acerte os ponteiros e tente.' }
    if (combinacao.forma === 'botoes') return { destaque: `${combinacao.certos} de ${combinacao.total}`, resto: ' na sequência' }
    // O piano não conta para o jogador: a melodia é a pista.
    if (combinacao.forma === 'piano') return { destaque: '', resto: 'Toque a melodia no piano.' }
    return { destaque: '', resto: 'Gire as rodas e tente abrir.' }
  }
  if (vista.contagem.total === 0) return { destaque: '', resto: vista.troca !== null ? 'Ponha na bandeja o peso que o pedestal pede.' : 'Nada para encaixar aqui.' }
  return { destaque: `${vista.contagem.postos} de ${vista.contagem.total}`, resto: ' no lugar' }
}

/** O peso em traços, como o mostrador do v1 ("IIII"). */
function tracos(n: number): string {
  return n <= 0 ? '0' : 'I'.repeat(n)
}

/** Por que errou: a tranca da Ordem certa, o pedestal da Troca de peso, ou a combinação (os textos do v2). */
export function textoDoErro(em: ErroNaTela, soma: number, pedido: number, aoErrar?: AoErrarNaMistura, controle: ControleDosInterruptores = 'alavanca'): string {
  if (em === 'mistura') return aoErrar === 'recomeca' ? 'O receptáculo cospe a mistura: a bancada inteira volta ao começo.' : 'O receptáculo cospe a mistura: ela não era a certa.'
  if (em === 'ordem') return 'A tranca não cede: a ordem está errada.'
  if (em === 'combinacao') return 'A trava não cede.'
  if (em === 'hora') return 'Os ponteiros voltam a tremer: não é essa hora.'
  if (em === 'sequencia') return 'Os botões voltam para cima: a sequência recomeça.'
  // O castigo a cada N movimentos e a queda (29/11): o mestre ligou na ficha.
  if (em === 'giros') return 'O medalhão range e trava um instante: foram giros demais.'
  if (em === 'empurroes') return 'Um estrondo de pedra na sala: foram empurrões demais.'
  if (em === 'lances') return 'Um estalo seco embaixo da mesa: foram lances demais.'
  if (em === 'tecla') return 'A tecla volta para cima: não era essa.'
  if (em === 'falsa') return 'Não era essa: as peças voltam para a bandeja.'
  if (em === 'pesagens') return 'Acabaram as pesagens: a conta recomeça.'
  if (em === 'material') return 'Isto não serve para esta parte do barco.'
  if (em === 'puxadas') return `O painel dá um estalo seco: foram ${controle === 'botao' ? 'apertos' : controle === 'disjuntor' ? 'viradas' : 'puxadas'} demais.`
  if (em === 'queda') return 'A bolinha cai no buraco, e algo dispara lá dentro.'
  if (soma === 0) return 'Você tira a joia sem nada no lugar: o pedestal sobe de estalo.'
  return `O pedestal ${soma < pedido ? 'sobe' : 'afunda'}: ${tracos(soma)} não é ${tracos(pedido)}.`
}

/** O que o castigo fez, depois do motivo do erro. */
export function avisoDoErro(motivo: string, castigo: CastigoNaTela | null, teste = false): AvisoDoPuzzle {
  if (castigo === null) return { texto: `${motivo} Nada acontece.`, tom: 'neutro' }
  const texto = castigo.texto.trim() !== '' ? castigo.texto.trim() : TEXTO_DO_CASTIGO_PADRAO[castigo.tipo]
  const fim = teste ? FIM_DO_CASTIGO_NO_TESTE : ''
  if (castigo.tipo === 'barulho') return { texto: `${motivo} ${texto}${fim}`, tom: 'latao' }
  const pv = castigo.pv > 0 ? `${semPontoFinal(texto)}: −${castigo.pv} PV.` : texto
  return { texto: `${motivo} ${pv}${fim}`, tom: 'perigo' }
}

function semPontoFinal(texto: string): string {
  return texto.endsWith('.') ? texto.slice(0, -1) : texto
}

/** "Medalhão do Sapo voltou para a sua mochila", ou para a de quem a pôs. */
export function textoDaDevolucao(nome: string, por: string, eu: string, teste = false): string {
  if (teste) return `${nome} voltou para as peças do teste.`
  return por === '' || por === eu ? `${nome} voltou para a sua mochila.` : `${nome} voltou para a mochila de ${por}.`
}
