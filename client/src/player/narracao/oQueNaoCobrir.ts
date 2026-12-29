/**
 * O QUE A FRASE DO NARRADOR NÃO COBRE (26/12/2026), num lugar só. Jogo, cartão ou aviso novo que mora no alto da tela ganha
 * uma linha aqui. Quem escolhe o lugar é `lugarDaNarracao.ts`.
 */
import type { Retangulo } from './lugarDaNarracao'

/** O placar e o que se lê o tempo todo em cada jogo. */
export const PLACARES: readonly string[] = [
  '.un-lugares',
  '.tr-placar',
  '.bu-cabecalho',
  '.bj-caixa',
  '.bj-rodada',
  '.bj-banca',
  '.tr-vaza',
  '.jm-assento',
  '.dz-hud',
  '.pz-hud',
  '.tz-hud',
  '.al-topo',
  '.al-coluna',
  '.alq-topo',
  '.ab-topo',
  '.ab-hud',
  '.tpz__cab',
]

/**
 * O miolo de cada jogo de mesa, o que se olha a cada jogada: o monte, o descarte, a cor, as cartas e as peças jogadas, e a
 * pergunta aberta por cima delas. No notebook, a frase de três linhas os cobria por 10 s. Jogo novo ganha as linhas dele aqui.
 */
export const NA_MESA: readonly string[] = [
  '.un-monte',
  '.un-descarte',
  '.un-cor',
  '.un-escolha',
  '.un-fim-rodada',
  '.tr-lado-direito',
  '.tr-parceiro',
  '.tr-faixa',
  '.bu-jogo',
  '.bu-monte',
  '.bu-mortos',
  '.bu-lixo',
  '.bj-monte',
  '.bj-maos',
  '.bj-circulo',
  '.jm-feltro-moldura',
  '.jm-tabuleiro',
  '.jm-fim-cartao',
]

/** Os botões da barra de cima dela: Painel, Minha ficha, DOCS e Ficha. */
export const NA_BARRA = '.pp-bar button'

/** O canhão, a batalha, os cartões abertos e os avisos do alto. */
export const NO_MAPA: readonly string[] = [
  '.lb-canhao-barra',
  '.lb-canhao-dela__pegar',
  '.lb-colheita-dela__cartao',
  '.lb-colheita-dela__bt',
  '.qj-topo',
  '.qj-perto__papel',
  '.bt-queda',
  '.pp-batalha-reacao',
  '.pp-batalha-reacao-botao',
  '.pp-batalha-faixa',
  '.pp-batalha-lembretes',
  '.bt-vez',
  '.pp-pincard',
  '.pp-note',
  '.pp-leitura',
  '.pp-alarm',
  '.pp-lugar button',
  '.lb-volante-dela__pedido',
  '.pp-estado',
  '.crono-pilha',
  '.pp-notice--por-cima',
  '.pp-reconnecting__card',
]

/** Tela inteira de cinema (na batalha, o corte do golpe e a faixa da vez): a frase espera ela acabar. */
export const TELA_INTEIRA: readonly string[] = ['.lb-transicao-jogo', '.lb-cutscene-video', '.lb-revelacao-jogo', '.bt-efeitos[data-pulavel]']

/** Os jogos do Godot desenham o placar dentro do quadro, sempre 1280 x 720 no meio dele: as caixas de cima, nessa medida. */
const QUADRO = { largura: 1280, altura: 720 }
export const DENTRO_DO_QUADRO: readonly { quadro: string; caixas: readonly Retangulo[] }[] = [
  { quadro: '.lb-bolha--jogo .lb-bolha__jogo', caixas: [{ x: 0, y: 0, largura: 1280, altura: 64 }] },
  {
    quadro: '.lb-fogo--jogo .lb-fogo__jogo',
    caixas: [
      { x: 0, y: 0, largura: 306, altura: 134 },
      { x: 535, y: 0, largura: 210, altura: 64 },
      { x: 1016, y: 0, largura: 264, altura: 191 },
    ],
  },
]

const SELETOR = [...PLACARES, ...NA_MESA, ...NO_MAPA].join(',')

function retanguloDe(elemento: Element): Retangulo | null {
  const { x, y, width, height } = elemento.getBoundingClientRect()
  return width > 0 && height > 0 ? { x, y, largura: width, altura: height } : null
}

/** O botão da barra só conta se é ele que se vê ali: com a janela de um jogo por cima, não há o que desviar. */
function botaoAVista(botao: Element): Retangulo | null {
  const onde = retanguloDe(botao)
  return onde !== null && botao.contains(document.elementFromPoint(onde.x + onde.largura / 2, onde.y + onde.altura / 2)) ? onde : null
}

function caixasDoQuadro(quadro: Retangulo, caixas: readonly Retangulo[]): Retangulo[] {
  const escala = Math.min(quadro.largura / QUADRO.largura, quadro.altura / QUADRO.altura)
  const x0 = quadro.x + (quadro.largura - QUADRO.largura * escala) / 2
  const y0 = quadro.y + (quadro.altura - QUADRO.altura * escala) / 2
  return caixas.map(({ x, y, largura, altura }) => ({ x: x0 + x * escala, y: y0 + y * escala, largura: largura * escala, altura: altura * escala }))
}

/** O que está na tela agora e a frase não pode cobrir. `null` = tela inteira de cinema, não há lugar. */
export function oQueNaoCobrir(): Retangulo[] | null {
  if (document.querySelector(TELA_INTEIRA.join(',')) !== null) return null
  const soltos = Array.from(document.querySelectorAll(SELETOR), retanguloDe)
  const daBarra = Array.from(document.querySelectorAll(NA_BARRA), botaoAVista)
  const noQuadro = DENTRO_DO_QUADRO.flatMap(({ quadro, caixas }) => {
    const elemento = document.querySelector(quadro)
    const onde = elemento === null ? null : retanguloDe(elemento)
    return onde === null ? [] : caixasDoQuadro(onde, caixas)
  })
  return [...soltos, ...daBarra, ...noQuadro].filter((um) => um !== null)
}
