import type { Periodo } from '../../types/map'
import type { FazerDoDia, JeitoDaFicha, LinhaDoDia } from '../../types/mapa/diaDaFicha'

/**
 * Os TEXTOS DA VIDA na tela do mestre (rotina de NPC, R2): os rótulos moram aqui, não em `labels.ts`, para a vida
 * crescer sem mexer no arquivo comum. As palavras são as do protótipo aprovado (`docs/design/imersao/rotina/`).
 */

export const ROTULO_DO_CARTAO = 'O dia dele'
export const PASSAR_PARA_O_DIA = 'Passar para o dia dele'
export const TIRAR_DO_DIA = 'Tirar do dia dele'
/** O botão das frases que pedem um NPC com Jeito: leva aos Jeitos do Acervo, de onde se arrasta. */
export const ABRIR_OS_JEITOS = 'Abrir os Jeitos'
export const DICA_SEM_VIDA = 'Anda sozinha pelo que faz de Dia, de Tarde e de Noite. A patrulha e a rotina que ela já tem ficam guardadas.'
export const DICA_COM_VIDA = 'Anda sozinha. Tirar volta à rotina e à ronda de antes; Ctrl+Z também desfaz.'

/** R2.2: os jeitos, como o mestre os lê. */
export const ROTULO_DO_JEITO = 'Jeito'
export const NOME_DO_JEITO: Readonly<Record<JeitoDaFicha, string>> = { guarda: 'Guarda', trabalhador: 'Trabalhador', vendedor: 'Vendedor', morador: 'Morador', bicho: 'Bicho' }
export const DICA_DO_JEITO = 'O jeito dá o dia de fábrica. O programa acha o lugar de cada coisa no mapa, a até 20 casas.'
export const NOME_DA_HORA: Readonly<Record<Periodo, string>> = { dia: 'Dia', tarde: 'Tarde', noite: 'Noite' }
const FAZENDO: Readonly<Record<FazerDoDia, string>> = { ronda: 'Ronda', fica: 'De vigia', trabalha: 'Trabalha', atende: 'Atende', conversa: 'Conversa', passeia: 'Passeia', dorme: 'Dorme' }
const NAO_ACHOU: Readonly<Partial<Record<FazerDoDia, string>>> = {
  trabalha: 'não achei bancada: fica aqui mesmo',
  atende: 'não achei balcão livre: atende daqui',
  conversa: 'não achei onde sentar: fica aqui mesmo',
  dorme: 'não achei cama: dorme aqui mesmo',
}

/** "Ronda em 4 pontos", "Dorme junto do móvel", "Atende: não achei balcão livre: atende daqui". */
export function textoDaLinha(linha: LinhaDoDia): string {
  const { faz, onde } = linha
  const nome = FAZENDO[faz]
  if (onde.t === 'ronda') return `${nome} em ${onde.pontos.length} pontos`
  if (onde.t === 'movel') return `${nome} junto do móvel`
  if (onde.t === 'sala') return `${nome} na sala`
  if (onde.t === 'perto') return `${nome} por perto, até ${onde.raio} casas`
  const faltou = NAO_ACHOU[faz]
  return faltou === undefined ? nome : `${nome}: ${faltou}`
}

/** R2.3: a troca da hora com gente que muda de lugar. */
export const IR_ANDANDO = 'Ir andando'
export const JA_ESTAR_LA = 'Já estar lá'
export const DICA_DA_HORA = 'Ir andando: cada um sai para o lugar da hora nova. Já estar lá: aparecem lá agora. Esc cancela.'

/** "Noite: 3 vão mudar de lugar." */
export function textoDaHora(para: Periodo, quantos: number): string {
  return `${NOME_DA_HORA[para]}: ${quantos} ${quantos === 1 ? 'vai' : 'vão'} mudar de lugar.`
}
