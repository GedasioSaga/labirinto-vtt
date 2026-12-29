/**
 * A CENA: o que o pintor recebe. Sai do estado (mestre) ou do que a jogadora já viu, sempre na mesma forma, e não leva
 * nada que não se veja. Também diz quais pedaços do mapa mudaram de uma cena para outra, para repintar só eles.
 */
import { caixaDaLigacao, caixaDaLuz, caixaDasMudancas } from './caverna.js'
import { caixasSujas } from './campo.js'
import { alargar, juntar } from './contas.js'

export const LADO_DO_AZULEJO = 256
/** Pixels por quadrado no nível 0; cada nível tem a metade do anterior. */
export const PX = 64
export const NIVEIS = 5

export const ladoEmQuadrados = (nivel) => (LADO_DO_AZULEJO * 2 ** nivel) / PX

export function cenaDoMestre(estado) {
  const { largura, altura, grao, aparencia, nivel, liquido, ligacoes, luzes, objetos } = estado
  return { largura, altura, grao, aparencia, nivel, liquido, ligacoes, luzes, objetos, lume: null }
}

const CAIXAS = {
  ligacoes: (l) => alargar(caixaDaLigacao(l), 2),
  luzes: (l) => alargar(l.tipo === 'facho' ? caixaDaLuz(l) : [l.x, l.y, l.x, l.y], 1.6),
  objetos: (o) => [o.x - 2.5, o.y - 2.5, o.x + 2.5, o.y + 2.5],
}

/**
 * O que repintar entre duas cenas do mesmo mapa, em quadrados: `{ campo, tudo }`. `campo` é onde o relevo e a luz se
 * refazem; `tudo` soma a isso as peças que entraram ou saíram. `null` quer dizer o mapa inteiro.
 */
export function oQueMudou(antes, depois, caixa = antes && caixaDaTroca(antes, depois)) {
  if (!antes || antes.largura !== depois.largura || antes.altura !== depois.altura) return null
  const campo = caixasSujas(antes, depois, caixa)
  const { grao, aparencia } = depois
  if (antes.grao !== grao || antes.aparencia !== aparencia) return { campo, tudo: [[0, 0, depois.largura, depois.altura]] }
  const tudo = [...campo]
  for (const [lista, caixaDe] of Object.entries(CAIXAS)) {
    if (antes[lista] === depois[lista]) continue
    // Pelo conteúdo, não pela identidade: o pacote da jogadora chega sempre com objetos novos.
    const [a, b] = [antes, depois].map((c) => new Map(c[lista].map((v) => [JSON.stringify({ ...v, id: 0 }), v])))
    for (const [chave, v] of a) if (!b.has(chave)) tudo.push(caixaDe(v))
    for (const [chave, v] of b) if (!a.has(chave)) tudo.push(caixaDe(v))
  }
  return { campo, tudo }
}

/** Onde as células de dois estados do mesmo tamanho são diferentes, ou `null`. */
export function caixaDaTroca(antes, depois) {
  if (antes.nivel.length !== depois.nivel.length) return null
  const mapa = [0, 0, depois.largura, depois.altura]
  return juntar(antes.nivel === depois.nivel ? null : caixaDasMudancas(depois, antes.nivel, depois.nivel, mapa), antes.liquido === depois.liquido ? null : caixaDasMudancas(depois, antes.liquido, depois.liquido, mapa))
}
