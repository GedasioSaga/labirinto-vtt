/**
 * AS CATORZE ANIMAÇÕES DE LUGAR, em dado: o que a ficha do pino, o disco e a rede precisam saber delas. O desenho, a
 * conta e o som ficam em `estilos/`, `pintura/`, `motor/` e `som/`, e só são baixados na hora de tocar. Nada daqui
 * importa aqueles: este arquivo entra na abertura do programa.
 */

export const IDS_DOS_LUGARES = [
  'quadro-na-parede', 'mapa-a-tinta', 'nevoa-que-abre', 'tocha-na-caverna', 'porta-dupla', 'telhados-da-cidade', 'onda-do-mar',
  'galhos-que-se-afastam', 'ruina-que-se-monta', 'vitral-que-acende', 'corte-seco', 'comporta-rebitada', 'tinta-na-agua', 'lembranca',
] as const
export type IdDoLugar = (typeof IDS_DOS_LUGARES)[number]
export const ehLugar = (valor: unknown): valor is IdDoLugar => typeof valor === 'string' && (IDS_DOS_LUGARES as readonly string[]).includes(valor)

export type IdDoLetreiro = 'latao' | 'pedra' | 'pintado' | 'brasa' | 'tinta' | 'areia' | 'casca' | 'nevoa' | 'ouro' | 'riscado' | 'estampado' | 'agua' | 'mao'

export interface InfoDoLugar {
  id: IdDoLugar
  nome: string
  /** O tipo de lugar com que ela combina, escrito embaixo da miniatura. */
  tipo: string
  duracaoS: number
  /** O instante forte (0 a 1): o que a miniatura mostra. */
  forte: number
  /** De onde a versão de 1 segundo começa (0 a 1). */
  curta: number
  letreiro: IdDoLetreiro
  cor: string
  /** Pontos a mais no alto, para o que fica em cima da imagem. */
  folga?: number
  /** Como esta animação chama as partículas dela. */
  graos: string
  frase: string
}

export const LUGARES: readonly InfoDoLugar[] = [
  { id: 'quadro-na-parede', nome: 'Quadro na parede', tipo: 'Casa, salão', duracaoS: 4, forte: 0.2, curta: 0.17, letreiro: 'latao', cor: '#3c5a4a', folga: 40, graos: 'Poeira na luz', frase: 'A luminária acende, a luz corre pelo vidro e a placa cai na dobradiça.' },
  { id: 'mapa-a-tinta', nome: 'Mapa a tinta', tipo: 'Região, estrada', duracaoS: 4.8, forte: 0.62, curta: 0.5, letreiro: 'tinta', cor: '#d9bf8f', graos: 'Respingos', frase: 'O pergaminho desenrola, a pena risca o lugar e a aguada devolve a cor.' },
  { id: 'nevoa-que-abre', nome: 'Névoa que abre', tipo: 'Pântano, serra', duracaoS: 4.6, forte: 0.44, curta: 0.36, letreiro: 'nevoa', cor: '#b9c6cc', graos: 'Gotículas', frase: 'Vultos primeiro; depois os bancos de névoa se rasgam e o fundo aparece por último.' },
  { id: 'tocha-na-caverna', nome: 'Tocha na caverna', tipo: 'Caverna, mina', duracaoS: 4.6, forte: 0.56, curta: 0.48, letreiro: 'brasa', cor: '#6d5a4c', graos: 'Fagulhas', frase: 'No escuro, uma tocha entra pelo canto; a luz acha a pedra, depois o lugar.' },
  { id: 'porta-dupla', nome: 'Porta dupla', tipo: 'Castelo, taverna', duracaoS: 4.4, forte: 0.4, curta: 0.36, letreiro: 'pedra', cor: '#6e4526', graos: 'Pó no facho', frase: 'Uma fresta de luz, o ferrolho corre e as duas folhas se abrem com pó no facho.' },
  { id: 'telhados-da-cidade', nome: 'Telhados da cidade', tipo: 'Cidade, porto', duracaoS: 4.6, forte: 0.5, curta: 0.42, letreiro: 'pintado', cor: '#8a5a44', graos: 'Fuligem', frase: 'O voo desce até a altura das chaminés, passa entre os telhados e chega.' },
  { id: 'onda-do-mar', nome: 'Onda do mar', tipo: 'Praia, navio', duracaoS: 4.6, forte: 0.33, curta: 0.36, letreiro: 'areia', cor: '#1f7f8c', graos: 'Gotas', frase: 'A onda cobre tudo, estoura em espuma e, quando volta, o lugar ficou na areia.' },
  { id: 'galhos-que-se-afastam', nome: 'Galhos que se afastam', tipo: 'Floresta, jardim', duracaoS: 4.4, forte: 0.46, curta: 0.36, letreiro: 'casca', cor: '#7d9a4a', graos: 'Folhas soltas', frase: 'Entre as folhas dá para ver um pedaço; os galhos cedem e a clareira se abre.' },
  { id: 'ruina-que-se-monta', nome: 'Ruína que se monta', tipo: 'Ruína, masmorra', duracaoS: 4.4, forte: 0.56, curta: 0.46, letreiro: 'pedra', cor: '#9a8d7a', graos: 'Pó de pedra', frase: 'Cada bloco cai com o seu pedaço do lugar; o último tranca a parede e as juntas somem.' },
  { id: 'vitral-que-acende', nome: 'Vitral que acende', tipo: 'Templo, altar', duracaoS: 5, forte: 0.6, curta: 0.52, letreiro: 'ouro', cor: '#d8b25a', graos: 'Pó dourado', frase: 'Vidro escuro; a luz sobe de pedaço em pedaço, o sol bate e o chumbo derrete.' },
  { id: 'corte-seco', nome: 'Corte seco', tipo: 'Perigo, covil', duracaoS: 3.6, forte: 0.5, curta: 0.44, letreiro: 'riscado', cor: '#8e2f26', graos: 'Cinza', frase: 'Dois relances, uma respiração no escuro, e três riscos rasgam a tela.' },
  { id: 'comporta-rebitada', nome: 'Comporta rebitada', tipo: 'Laboratório, fábrica', duracaoS: 4.6, forte: 0.47, curta: 0.42, letreiro: 'estampado', cor: '#5f6a6c', graos: 'Vapor', frase: 'As engrenagens vencem dente por dente, os ferrolhos recolhem e a comporta corre.' },
  { id: 'tinta-na-agua', nome: 'Tinta na água', tipo: 'Sonho, magia', duracaoS: 4.8, forte: 0.42, curta: 0.4, letreiro: 'agua', cor: '#7a5bb0', graos: 'Bolhas de luz', frase: 'Uma gota cai, a tinta floresce em volutas e as volutas viram o lugar.' },
  { id: 'lembranca', nome: 'Lembrança', tipo: 'Passado, memória', duracaoS: 5, forte: 0.56, curta: 0.46, letreiro: 'mao', cor: '#7a5636', graos: 'Poeira', frase: 'Uma fotografia em branco cai na mesa, revela em sépia e a cor volta.' },
]
export function infoDoLugar(id: IdDoLugar): InfoDoLugar {
  const info = LUGARES.find((um) => um.id === id)
  if (!info) throw new Error(`animação de lugar desconhecida: ${id}`)
  return info
}

/** O jeito de escrever o nome. `modo` e `placa` são os números que o desenho entende (`pintura/letreiros.ts`). */
export interface Letreiro {
  nome: string
  modo: number
  /** O material da placa; 0 = a letra solta. */
  placa: number
  base?: string
  tinta: string
  linha: string
  fonte: string
  peso?: number
  estilo?: string
  corpo?: number
  largo?: number
  maiusculas?: boolean
}
const SERIFA = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif"
const TITULO = "'Sitka Banner', 'Sitka Display', Constantia, Georgia, 'Times New Roman', serif"
const MAO = "'Segoe Print', 'Ink Free', 'Bradley Hand', 'Comic Sans MS', cursive"
const PLACA = "'Bahnschrift', 'DIN Alternate', 'Franklin Gothic Medium', 'Arial Narrow', sans-serif"
export const LETREIROS: Readonly<Record<IdDoLetreiro, Letreiro>> = {
  latao: { nome: 'Gravado em latão', modo: 0, placa: 1, tinta: '#2a1808', linha: '#2f1c0a', fonte: TITULO, corpo: 0.86, largo: 0.76 },
  pedra: { nome: 'Gravado em pedra', modo: 0, placa: 2, base: '#a79c8c', tinta: '#1d1915', linha: '#26211b', fonte: SERIFA, corpo: 0.84, maiusculas: true },
  pintado: { nome: 'Pintado na madeira', modo: 1, placa: 3, base: '#5d3c24', tinta: '#f3e4bf', linha: '#e3cd9c', fonte: SERIFA, peso: 700, corpo: 0.82, largo: 0.78 },
  brasa: { nome: 'Em brasa', modo: 2, placa: 8, tinta: '#ffb35a', linha: '#e9b887', fonte: SERIFA, peso: 700, corpo: 0.86 },
  tinta: { nome: 'Tinta no papel', modo: 3, placa: 4, tinta: '#35200f', linha: '#5a3b22', fonte: SERIFA, estilo: 'italic', corpo: 0.9 },
  areia: { nome: 'Na areia molhada', modo: 4, placa: 6, tinta: '#3a2a19', linha: '#3f2d1b', fonte: MAO, peso: 700, corpo: 0.72 },
  casca: { nome: 'Entalhado no tronco', modo: 0, placa: 7, tinta: '#24160a', linha: '#2c1b0d', fonte: SERIFA, peso: 700, corpo: 0.8, largo: 0.84 },
  nevoa: { nome: 'De névoa', modo: 5, placa: 0, tinta: '#f2f5f7', linha: '#cfd8df', fonte: TITULO, corpo: 1 },
  ouro: { nome: 'Folha de ouro', modo: 6, placa: 0, tinta: '#f4cf7a', linha: '#e9dcc0', fonte: SERIFA, corpo: 0.98, maiusculas: true },
  riscado: { nome: 'Riscado', modo: 7, placa: 0, tinta: '#f0e6dc', linha: '#d9b9b0', fonte: "'Bahnschrift Condensed', Impact, 'Arial Narrow', sans-serif", corpo: 1, maiusculas: true },
  estampado: { nome: 'Estampado no aço', modo: 8, placa: 5, tinta: '#e9e6de', linha: '#17191b', fonte: PLACA, peso: 600, corpo: 0.76, maiusculas: true, largo: 0.8 },
  agua: { nome: 'Tinta na água', modo: 9, placa: 0, tinta: '#f3ecff', linha: '#d8cfe8', fonte: TITULO, estilo: 'italic', corpo: 1 },
  mao: { nome: 'Escrito à mão', modo: 10, placa: 0, tinta: '#33261c', linha: '#5b4838', fonte: MAO, corpo: 0.8 },
}

export const IDS_DOS_LETREIROS = Object.keys(LETREIROS) as IdDoLetreiro[]
export const ehLetreiro = (valor: unknown): valor is IdDoLetreiro => typeof valor === 'string' && Object.hasOwn(LETREIROS, valor)

/** De onde a câmera vem. `propria` = a da animação. */
export const CAMERAS = { propria: 'A da animação', longe: 'De longe', perto: 'De perto', cima: 'De cima', baixo: 'De baixo', esquerda: 'Da esquerda', direita: 'Da direita' } as const
export type CameraDoLugar = keyof typeof CAMERAS
export const ehCamera = (valor: unknown): valor is CameraDoLugar => typeof valor === 'string' && Object.hasOwn(CAMERAS, valor)

export const CORES_DO_LUGAR = ['#3c5a4a', '#8a5a44', '#1f7f8c', '#6d5a4c', '#7a5bb0', '#8e2f26', '#c99a3c', '#5f6a6c'] as const

export const DURACAO_MIN_S = 3
export const DURACAO_MAX_S = 8
/** De fábrica nenhuma passa disto: animação de ambiente termina, com o texto, em até 5 segundos. */
export const DURACAO_COMBINADA_S = 5
export const FORCA_MIN = 0.2
export const FORCA_MAX = 1.8
export const PARTICULAS_MAX = 2
export const LINHA_MAX = 90

/** A partir daqui nada mais se mexe: os últimos 3% são a imagem parada, limpa e inteira. */
export const REPOUSO = 0.97
/** A versão de quem já viu. */
export const CURTA_S = 1
/** A versão de quem pediu menos movimento: nada anda, só a luz chega. */
export const CALMA_S = 2.2

/** Tudo o que muda o que se vê e se ouve numa vez que ela toca. */
export interface OpcoesDaCena {
  nome: string
  linha: string
  /** `null` = a da animação. */
  duracaoS: number | null
  forca: number
  cor: string | null
  letreiro: IdDoLetreiro | null
  particulas: number
  camera: CameraDoLugar
  curta: boolean
  reduzirMovimento: boolean
  /** 0 a 1, já com o som da mesa dentro. 0 = nem escreve o som. */
  volume: number
  /** O texto do pino vai junto: a imagem e o nome abrem espaço para ele. */
  comTexto: boolean
}
export const OPCOES_DE_FABRICA: OpcoesDaCena = { nome: '', linha: '', duracaoS: null, forca: 1, cor: null, letreiro: null, particulas: 1, camera: 'propria', curta: false, reduzirMovimento: false, volume: 1, comTexto: false }
