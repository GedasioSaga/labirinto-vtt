import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import { TIPOS_DE_LUGAR, type TipoDeLugar } from '../../types/mapa/lugares'

/** O que a busca do Objeto aceita para cada lugar, além do nome dele. */
const DE_TODOS = ['diversão', 'passeio', 'ponto turístico', 'pontos turísticos', 'atração', 'lazer', 'lugar pronto']
const APELIDOS: Readonly<Record<TipoDeLugar, readonly string[]>> = {
  parque: ['roda-gigante', 'montanha-russa', 'carrossel', 'feira', 'quermesse', 'brinquedo'],
  circo: ['tenda', 'lona', 'picadeiro', 'palhaço', 'espetáculo'],
  jardim: ['praça', 'coreto', 'fonte', 'labirinto', 'lago', 'bosque'],
  teatroAberto: ['anfiteatro', 'concha', 'palco', 'show', 'espetáculo'],
  teatroFechado: ['ópera', 'palco', 'plateia', 'cortina', 'espetáculo'],
  arena: ['coliseu', 'gladiador', 'arquibancada', 'torneio', 'estádio', 'luta'],
}

export interface LugarAchado {
  readonly tipo: TipoDeLugar
  readonly nome: string
}

/** Os lugares com todas as palavras da busca, no nome ou no apelido, pelo começo da palavra. */
export function acharLugares(consulta: string): readonly LugarAchado[] {
  const pedacos = normalizarParaBusca(consulta).split(/\s+/).filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return TIPOS_DE_LUGAR.filter((tipo) => {
    const texto = ` ${normalizarParaBusca([NOME_DO_TIPO[tipo], ...APELIDOS[tipo], ...DE_TODOS].join(' '))}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  }).map((tipo) => ({ tipo, nome: NOME_DO_TIPO[tipo] }))
}

/** Abre a seção com o lugar já escolhido; a ferramenta na mão continua a mesma. */
export function escolherLugar(id: string): void {
  const tipo = TIPOS_DE_LUGAR.find((t) => t === id)
  if (tipo !== undefined) useFerramentaDosLugares.getState().abrirCom(tipo)
}
