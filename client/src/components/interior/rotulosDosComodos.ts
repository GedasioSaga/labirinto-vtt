/**
 * Os TEXTOS DOS CÔMODOS QUE A CASA JÁ TEM (27/12/2026): a casa com as paredes do dono, mobiliada cômodo por cômodo, e a
 * pergunta de "Trocar a planta", que refaz as paredes dele. Só português simples, sem "sala emprestada" na tela.
 */
import type { PorqueParece } from '../../regras/interior/planta/oQueParece'
import type { MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { listaDasMudancas } from './rotulosDaPlanta'
import { nomeDoMovel } from './rotulosDoInterior'

/** O 1º botão da ficha, na casa com dois cômodos ou mais separados por parede. */
export const MOBILIAR_OS_COMODOS = 'Mobiliar os cômodos'
export const MOBILIAR_O_COMODO = 'Mobiliar o cômodo'
/** O 2º botão: a casa com paredes do dono ganha outras. */
export const TROCAR_A_PLANTA = 'Trocar a planta'

export const DICA = 'Esta casa já tem paredes: cada cômodo será mobiliado como está. Paredes e portas não mudam.'
export const DICA_FECHADA = 'Esta casa já tem cômodos. Veja o que cada um parece ser, troque se quiser e mobilie todos de uma vez.'

const comodos = (n: number): string => (n === 1 ? '1 cômodo' : `${n} cômodos`)
export const resumoDaCasa = (n: number): string => comodos(n)
export const casaDeParedes = (n: number): string => `Casa feita só de paredes: ${comodos(n)}.`
/** O Mobiliar de sempre, na casa com cômodos: é nele que estão os arranjos guardados e os outros pisos do prédio. */
export const MOBILIAR_COMO_UMA_SO = 'Mobiliar como uma sala só'
export const DICA_DE_UMA_SO = 'Um modelo só para a casa inteira. Os seus arranjos guardados e “Mobiliar todos os pisos” estão aí.'
export const SO_COM_A_FERRAMENTA_SALA = 'Trocar a planta: só na casa feita com a ferramenta Sala.'
export const PREDIO_SO_NA_SALA = 'Prédio por fora: também só nela. Desenhe uma Sala por cima destas paredes e ligue na ficha dela.'

/** "Cômodo 2 · 4 x 3", com o nome da Sala quando ela tem. */
export const tituloDoComodo = (numero: number, nome: string, colunas: number, linhas: number): string => `Cômodo ${numero}${nome === '' ? '' : ` · ${nome}`} · ${colunas} x ${linhas}`
export const rotuloDoModelo = (numero: number): string => `Modelo do cômodo ${numero}`
export const DEIXAR_ASSIM = 'Deixar assim'
export const MOBILIAR = 'Mobiliar'
export const OUTRA_VERSAO = 'Outra versão'
/** O nome acessível dos botões da linha: sem ele, o leitor de tela ouve "Mobiliar" quatro vezes. */
export const doComodo = (botao: string, numero: number): string => `${botao}: cômodo ${numero}`

function porque(p: PorqueParece): string {
  switch (p.de) {
    case 'nome':
      return `o nome dele é “${p.escrito}”`
    case 'casa':
      return `a casa se chama “${p.escrito}”`
    case 'texto':
      return `está escrito “${p.escrito}” dentro`
    case 'movel':
      return `já tem ${nomeDoMovel(p.tipo).toLowerCase()}`
    case 'casaDeUm':
      return 'a casa é um cômodo só'
    case 'corredor':
      return 'estreito e com duas saídas'
    case 'apertado':
      return 'pequeno demais para os modelos'
    case 'daRua':
      return 'tem a porta da rua'
    case 'maior':
      return 'é o maior'
    case 'pequeno':
      return 'é pequeno'
    case 'pertoDaSala':
      return 'fica ao lado da sala'
    case 'resto':
      return 'é o que sobra na casa'
  }
}

/** "Parece Cozinha: já tem fogão"; sem modelo, o que ele é e por que fica como está. */
export function textoDoPalpite(modelo: string | null, p: PorqueParece): string {
  if (modelo !== null) return `Parece ${modelo}: ${porque(p)}`
  return p.de === 'corredor' ? `Parece corredor: ${porque(p)}` : `Canto apertado: ${porque(p)}`
}

/** "objetos" e não "móveis": a conta inclui a cadeira, o prato em cima da mesa e o tapete. */
export const mobiliadoCom = (objetos: number): string => (objetos === 0 ? 'Nenhum móvel coube: tente outro modelo' : objetos === 1 ? 'Mobiliado com 1 objeto' : `Mobiliado com ${objetos} objetos`)

/** O botão de todos: só os que faltam. Nada escolhido = parado. */
export const botaoDeTodos = (faltam: number): string => (faltam === 1 ? 'Mobiliar 1 cômodo' : `Mobiliar os ${faltam} cômodos`)
export const OUTRA_VERSAO_EM_TODOS = 'Outra versão em todos'
export const NADA_ESCOLHIDO = 'Escolha o modelo de pelo menos um cômodo'
export const MOBILIANDO = 'Mobiliando…'

export const feitos = (n: number, semMovel: number): string => {
  const prontos = n - semMovel
  const cabeca = prontos === 0 ? '' : prontos === 1 ? 'Pronto: 1 cômodo mobiliado.' : `Pronto: ${prontos} cômodos mobiliados.`
  const resto = semMovel === 0 ? '' : semMovel === 1 ? 'Em 1 cômodo nenhum móvel coube.' : `Em ${semMovel} cômodos nenhum móvel coube.`
  return [cabeca, resto].filter((t) => t !== '').join(' ')
}
export const DICA_DO_CTRL_Z = 'Um Ctrl+Z desfaz o que o último clique pôs.'
export const O_MAPA_MUDOU = 'O mapa mudou enquanto os cômodos eram mobiliados, e nenhum móvel entrou. Clique em Mobiliar de novo.'

export const JA_TEM_MOVEIS = 'A casa já tem móveis'
export const DICA_DO_MODO = 'Somar guarda tudo o que está lá e põe os móveis em volta. Trocar tira só os móveis soltos de cada cômodo mobiliado.'

export const JANELAS_LIVRES = 'Deixar as janelas livres'
export const DICA_DAS_JANELAS = 'Nenhum móvel na frente das janelas. A frente das portas já fica livre.'
export const VAO_SEPARA = 'Passagem sem porta separa os cômodos'
export const DICA_DO_VAO = 'Desligada, os dois lados de uma passagem aberta viram um cômodo só.'

export const SUMIRAM = 'As paredes mudaram e a casa não tem mais cômodo fechado.'

// ------------------------------------------------------------------- "Trocar a planta" na casa com as paredes do dono
export const REFAZER_AS_PAREDES = 'Refazer as suas paredes?'
export const REFAZER = 'Ver as plantas'
export const VOLTAR_AS_SUAS_PAREDES = 'Voltar às suas paredes'
/** A pergunta conta o que sai; quem lê decide antes de ver as plantas. `soltos`: quantos móveis soltos há na casa. */
export function textoDoRefazer(m: MudancasNaPlanta, soltos: number): string {
  const portas = m.portas + m.portasSecretas + m.portasTrancadas
  const ligado = portas === 0 ? '' : ` O que estava ligado ${portas === 1 ? 'a essa porta' : 'a essas portas'} (alavanca, chave, fechadura) deixa de valer.`
  return `Ao escolher uma planta, ${quantasCoisas(m) === 1 ? 'sai' : 'saem'} ${listaDasMudancas(m)} que você pôs dentro da casa.${ligado} Os seus móveis ficam onde estão${soltos === 0 ? '' : ', e alguns podem acabar atravessados nas paredes novas'}. Nada muda até você clicar numa planta, e um Ctrl+Z traz tudo de volta.`
}
export const tirarOsSoltos = (n: number): string => (n === 1 ? 'Tirar também o móvel solto' : `Tirar também os móveis soltos (${n} objetos)`)
export const DICA_DOS_SOLTOS = 'O que você mudou ou ligou a outra coisa fica.'
/** Com as plantas abertas e as paredes do dono ainda no lugar: o que o clique numa planta leva. */
export const oQueSaiNoClique = (tiraOsSoltos: boolean): string => (tiraOsSoltos ? 'Ao clicar numa planta, saem as suas paredes de dentro e os móveis soltos.' : 'Ao clicar numa planta, saem as suas paredes de dentro. Os móveis ficam onde estão.')
const quantasCoisas = (m: MudancasNaPlanta): number => m.paredes + m.portas + m.portasSecretas + m.portasTrancadas
