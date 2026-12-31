/**
 * O DESENHO DA COISA SEM IMAGEM: a categoria do Acervo é texto livre do mestre, e a arte tem 14 desenhos. A ligação é por palavra; o que
 * nenhuma reconhece vira a curiosidade. É este nome, e nunca a categoria escrita, que vai a uma jogadora.
 */
export type DesenhoDaCoisa = 'arma' | 'armadura' | 'ferramenta' | 'remedio' | 'erva' | 'comida' | 'bebida' | 'livro' | 'papel' | 'joia' | 'tecido' | 'casa' | 'curiosidade' | 'segredo'

export const DESENHOS_DA_COISA: readonly DesenhoDaCoisa[] = ['arma', 'armadura', 'ferramenta', 'remedio', 'erva', 'comida', 'bebida', 'livro', 'papel', 'joia', 'tecido', 'casa', 'curiosidade', 'segredo']

/** Do mais específico para o mais geral: "armadura" antes de "arma". */
const PALAVRAS: readonly (readonly [DesenhoDaCoisa, readonly string[]])[] = [
  ['armadura', ['armadura', 'escudo', 'protec', 'elmo', 'equipamento', 'defesa']],
  ['arma', ['arma', 'munic', 'arremess', 'espada', 'bala']],
  ['ferramenta', ['ferramenta', 'chave', 'utens', 'peca', 'kit']],
  ['remedio', ['remedio', 'consum', 'pocao', 'cura', 'medic', 'elixir']],
  ['erva', ['erva', 'planta', 'ingrediente', 'raiz', 'flor']],
  ['bebida', ['bebida', 'vinho', 'cerveja']],
  ['comida', ['comida', 'fruta', 'aliment', 'racao']],
  ['livro', ['livro', 'grimorio', 'diario', 'tomo']],
  ['papel', ['papel', 'mapa', 'carta', 'pergaminho', 'documento', 'pista']],
  ['joia', ['joia', 'tesouro', 'gema', 'anel', 'colar', 'reliquia']],
  ['tecido', ['tecido', 'roupa', 'manto', 'capa', 'vestimenta']],
  ['casa', ['casa', 'movel', 'decorac', 'objeto']],
  ['segredo', ['segredo', 'proibid', 'contrabando', 'veneno', 'ilegal']],
]

/** Sem acento e em minúsculas, para comparar o que gente escreve. */
export const semAcento = (texto: string): string => texto.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[^a-z0-9 ]/g, '').trim()

export function desenhoDaCategoria(categoria: string | undefined): DesenhoDaCoisa {
  const limpa = semAcento(categoria ?? '')
  if (limpa === '') return 'curiosidade'
  return PALAVRAS.find(([, palavras]) => palavras.some((palavra) => limpa.includes(palavra)))?.[0] ?? 'curiosidade'
}

export const ehDesenhoDaCoisa = (valor: unknown): valor is DesenhoDaCoisa => DESENHOS_DA_COISA.some((desenho) => desenho === valor)
