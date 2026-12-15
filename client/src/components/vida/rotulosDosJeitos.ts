import type { JeitoDaFicha } from '../../types/mapa/diaDaFicha'
import type { AtencaoDoGuarda } from '../../types/mapa/vida'

/**
 * Os TEXTOS E AS CORES DOS JEITOS na tela do mestre (rotina de NPC, R2.4): o acervo arrastável, o lápis da ronda e
 * "Meus jeitos". Arquivo próprio para não cruzar com os rótulos da vida (`rotulosDaVida.ts`). As palavras e as cores são
 * as do protótipo aprovado (`docs/design/imersao/rotina/vida.js`, `JEITOS`, e `app.js`). Nada daqui vai ao jogador.
 */

/** A cor de cada jeito (a "A cor diz o jeito" da legenda do protótipo). */
export const COR_DO_JEITO: Readonly<Record<JeitoDaFicha, string>> = {
  guarda: '#b5493f',
  trabalhador: '#c98a3d',
  vendedor: '#8a66ad',
  morador: '#5f93a8',
  bicho: '#8d7a5c',
}

/** O acervo dos jeitos. */
export const TITULO_DOS_JEITOS = 'Jeitos'
export const DICA_DO_ACERVO = 'Arraste um jeito até uma ficha para ela viver o dia dela, ou até o chão para nascer um NPC novo. Clicar dá o jeito à ficha escolhida.'
export const TITULO_MEUS_JEITOS = 'Meus jeitos'
export const MEUS_JEITOS_VAZIO = 'Ajuste um jeito na ficha e clique em "Guardar em Meus jeitos" para reusar aqui, em qualquer cena desta aventura.'
export const SOLTE_NA_FICHA = 'Solte em cima de uma ficha ou do chão do mapa.'
export const FICHA_DE_JOGADOR = 'Ficha de jogador não recebe jeito.'
export const ESCOLHA_UMA_FICHA = 'Escolha uma ficha no mapa, ou arraste o jeito até ela.'

/** "Apagar Guarda do Tomé" e a pergunta do segundo clique. */
export const apagarMeuJeito = (nome: string): string => `Apagar ${nome}`
export const perguntaDeApagar = (nome: string): string => `Apagar ${nome} de vez?`

/** O lápis da ronda. */
export const DESENHAR_A_RONDA = 'Desenhar a ronda'
export const TERMINAR_A_RONDA = 'Pronto'
export const DICA_DO_LAPIS = 'Clique os pontos da ronda no chão. Arraste um ponto para mover; o botão direito ou Delete apaga. Enter ou clicar fora termina; Esc desiste.'
export const RONDA_CURTA = 'A ronda precisa de pelo menos 2 pontos: a de antes ficou.'
export const rondaDesenhada = (pontos: number): string => `Ronda nova: ${pontos} pontos. Ctrl+Z desfaz.`
export const pontosNoLapis = (pontos: number): string => (pontos === 1 ? '1 ponto' : `${pontos} pontos`)

/** A atenção do guarda. */
export const ROTULO_DA_ATENCAO = 'Atenção'
export const NOME_DA_ATENCAO: Readonly<Record<AtencaoDoGuarda, string>> = { distraido: 'Distraído', normal: 'Normal', esperto: 'Esperto' }

/** Guardar em "Meus jeitos". */
export const GUARDAR_JEITO = 'Guardar em Meus jeitos'
export const ROTULO_DO_NOME_DO_JEITO = 'Nome do jeito'
export const GUARDAR = 'Guardar'
export const CANCELAR = 'Cancelar'
export const jeitoGuardado = (nome: string): string => `${nome} entrou em "Meus jeitos", no Acervo. Vale em toda cena desta aventura.`
export const veioDe = (nome: string): string => `Do jeito ${nome}`

/** Os ajustes que ficam dobrados no fim do cartão. */
export const ROTULO_DOS_AJUSTES = 'Ajustes'
export const ROTULO_DA_COR = 'Cor na ficha do mestre'
export const COR_DO_JEITO_VOLTA = 'Cor do jeito'
export const ROTULO_DO_CONE = 'Cone de visão'
export const DICA_DO_CONE = 'De fábrica, só o Guarda olha com cone. O jogador vê o cone só quando vê a ficha.'
