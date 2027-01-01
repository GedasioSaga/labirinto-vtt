import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import { ehCena, ehDoDieselpunk, ehDoFrostpunk, TODOS_OS_TIPOS, type TipoDeLugar } from '../../types/mapa/lugares'

/** O que a busca do Objeto aceita para cada lugar, além do nome dele. */
const DO_PASSEIO = ['diversão', 'passeio', 'ponto turístico', 'pontos turísticos', 'atração', 'lazer', 'lugar pronto']
const DA_INDUSTRIA = ['dieselpunk', 'diesel', 'indústria', 'lugar pronto']
const DO_FRIO = ['frostpunk', 'neve', 'gelo', 'inverno', 'lugar pronto']
const DA_CENA = ['cena pronta', 'base pronta', 'lugar pronto']
const APELIDOS: Readonly<Record<TipoDeLugar, readonly string[]>> = {
  parque: ['roda-gigante', 'montanha-russa', 'carrossel', 'feira', 'quermesse', 'brinquedo'],
  circo: ['tenda', 'lona', 'picadeiro', 'palhaço', 'espetáculo'],
  jardim: ['praça', 'coreto', 'fonte', 'labirinto', 'lago', 'bosque'],
  teatroAberto: ['anfiteatro', 'concha', 'palco', 'show', 'espetáculo'],
  teatroFechado: ['ópera', 'palco', 'plateia', 'cortina', 'espetáculo'],
  arena: ['coliseu', 'gladiador', 'arquibancada', 'torneio', 'luta'],
  fabricaDeMotores: ['galpão', 'oficina', 'esteira', 'prensa', 'linha de montagem', 'fundição'],
  usina: ['energia', 'turbina', 'gerador', 'sala de comando', 'torre de resfriamento'],
  refinaria: ['petróleo', 'óleo', 'tanques', 'tubulação', 'laboratório', 'rio verde'],
  estacaoDeManobra: ['trem', 'ferrovia', 'pátio', 'locomotiva', 'trilhos', 'cais'],
  arranhaCeu: ['prédio', 'torre', 'déco', 'elevador', 'escritório', 'diretoria'],
  bunker: ['abrigo', 'casamata', 'subterrâneo', 'guerra', 'paiol', 'quartel'],
  mirante: ['torre', 'relógio', 'luneta', 'vista', 'observatório', 'farol'],
  termas: ['banho', 'piscina', 'sauna', 'spa', 'vapor', 'águas quentes'],
  praia: ['areia', 'mar', 'guarda-sol', 'quiosque', 'vôlei', 'bote', 'balneário'],
  zoologico: ['bicho', 'animais', 'recinto', 'jaula', 'aquário', 'reserva'],
  museu: ['esqueleto', 'dinossauro', 'exposição', 'galeria', 'vitrine', 'história'],
  feiraNoturna: ['mercado', 'barraca', 'lanterna', 'comida', 'noite', 'festival', 'quermesse'],
  estadio: ['campo', 'futebol', 'arquibancada', 'jogo', 'placar', 'ginásio'],
  pistaDeCorrida: ['corrida', 'hipódromo', 'cavalo', 'aposta', 'jóquei', 'animais'],
  pracaDoGerador: ['calor', 'casas', 'cidade', 'vapor', 'cratera'],
  minaDeCarvao: ['galeria', 'subterrâneo', 'guincho', 'trilhos', 'poço'],
  estufaERefeitorio: ['horta', 'comida', 'cozinha', 'panelão', 'vidro'],
  casaDasCaldeiras: ['vapor', 'silos', 'tubo', 'válvulas', 'fornalha'],
  postoNaNevasca: ['nevasca', 'rádio', 'enfermaria', 'trenó', 'balão', 'acampamento'],
  portaoDaCidade: ['muralha', 'engrenagem', 'guarita', 'entrada'],
  baseNoCeu: ['ilha', 'ilhas', 'nuvens', 'plataforma', 'dirigível', 'voadora'],
  baseDeTransmissao: ['rádio', 'antena', 'farol', 'torre', 'militar', 'mar'],
  quadraDieselpunk: ['dieselpunk', 'cidade', 'avenida', 'fábrica', 'chaminés', 'trem'],
  bairroDoGerador: ['frostpunk', 'neve', 'gelo', 'cratera', 'calor', 'muralha'],
}

export interface LugarAchado {
  readonly tipo: TipoDeLugar
  readonly nome: string
}

/** Os lugares com todas as palavras da busca, no nome ou no apelido, pelo começo da palavra. */
export function acharLugares(consulta: string): readonly LugarAchado[] {
  const pedacos = normalizarParaBusca(consulta).split(/\s+/).filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return TODOS_OS_TIPOS.filter((tipo) => {
    const texto = ` ${normalizarParaBusca([NOME_DO_TIPO[tipo], ...APELIDOS[tipo], ...(ehCena(tipo) ? DA_CENA : ehDoDieselpunk(tipo) ? DA_INDUSTRIA : ehDoFrostpunk(tipo) ? DO_FRIO : DO_PASSEIO)].join(' '))}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  }).map((tipo) => ({ tipo, nome: NOME_DO_TIPO[tipo] }))
}

/** Abre a seção com o lugar já escolhido; a ferramenta na mão continua a mesma. */
export function escolherLugar(id: string): void {
  const tipo = TODOS_OS_TIPOS.find((t) => t === id)
  if (tipo !== undefined) useFerramentaDosLugares.getState().abrirCom(tipo)
}
