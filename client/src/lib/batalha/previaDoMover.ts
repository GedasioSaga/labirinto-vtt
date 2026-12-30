import { hasLineOfSight } from '../linhaDeVisao'
import type { MapaDoAlcance } from './alcance/quemEntra'
import type { Casa, PegadaNaGrade } from './area'
import { casaDoPonto, centroDaCasa } from './blocos'
import type { MoverDoGolpe } from './combate'
import { caminhoDoDeslocamento, ehQueda, paradaBate, passosNoRelevo, textoDaBatidaNoChao, textoDoDeslocamento, textoDoMover, type CaminhoDoDeslocamento, type PassoDoDeslocamento } from './deslocamento'

/**
 * A PRÉVIA DO MOVER NA MIRA (kit magnético, docs/design/kit-magnetico/PLANO.md E3): por alvo marcado, onde ele para
 * ("puxado 2 casas, fica colado"; "bate no Orc: 10 em cada"; "parede: 10"), pelo MESMO `caminhoDoDeslocamento` da mesa,
 * com o mapa que a tela tem (o mestre, o inteiro; o jogador, o recorte). Quem decide é o host: a prévia só avisa. Na tela da jogadora
 * ela termina sempre em "(pode mudar)": dizer isso só perto de uma parede escondida contaria onde ela está.
 *
 * Puro: sem store (a mira passa as fichas na grade e o mapa da conta do alcance).
 */

/** Uma ficha na grade, como a mira a conhece. */
export interface FichaNaPrevia {
  tokenId: string
  nome: string
  ficha: PegadaNaGrade
}

/** A ficha cobre a casa (a grande ocupa um quadrado de `tamanho` por lado). */
function cobre(ficha: PegadaNaGrade, casa: Casa): boolean {
  return casa.col >= ficha.col && casa.col < ficha.col + ficha.tamanho && casa.row >= ficha.row && casa.row < ficha.row + ficha.tamanho
}

/** O que há na próxima casa, como a mesa confere: a borda da grade, a parede da visão, outra ficha, ou colado em quem puxa. */
function passoNoMapa(mapa: MapaDoAlcance, fichas: readonly FichaNaPrevia[], movido: FichaNaPrevia, referencia: string): (de: Casa, para: Casa) => PassoDoDeslocamento {
  const { grade, relevo, segmentos } = mapa
  const quemEsta = (casa: Casa): FichaNaPrevia | undefined => fichas.find((outra) => outra.tokenId !== movido.tokenId && cobre(outra.ficha, casa))
  const fora = movido.ficha.foraDoChao
  const passos = relevo === undefined ? undefined : passosNoRelevo(relevo, { ...centroDaCasa(movido.ficha, grade), piso: relevo.piso, naPonte: fora?.naPonte, movimento: fora?.movimento }, grade, (de, p) => hasLineOfSight(de, p, segmentos) && quemEsta(casaDoPonto(p, grade)) === undefined)
  return (de, para) => {
    if (para.col < 0 || para.row < 0 || para.col >= mapa.colunas || para.row >= mapa.linhas) return 'borda'
    if (!hasLineOfSight(centroDaCasa(de, grade), centroDaCasa(para, grade), segmentos)) return 'parede'
    const noRelevo = passos?.passo(centroDaCasa(de, grade), centroDaCasa(para, grade), para) ?? 'livre'
    if (noRelevo !== 'livre') return noRelevo
    const ocupante = quemEsta(para)
    if (ocupante === undefined) return 'livre'
    return ocupante.tokenId === referencia ? 'colado' : { ficha: ocupante.tokenId }
  }
}

/** O caminho do Mover entre duas fichas da grade: quem anda e por onde (a frase da mira e a seta do Testar do editor). */
export function caminhoNaPrevia(mover: Pick<MoverDoGolpe, 'quem' | 'rumo' | 'casas'>, quemUsa: FichaNaPrevia, alvo: FichaNaPrevia, mapa: MapaDoAlcance, fichas: readonly FichaNaPrevia[]): { movido: FichaNaPrevia; caminho: CaminhoDoDeslocamento } {
  const anda = mover.quem === 'quemUsa'
  const movido = anda ? quemUsa : alvo
  const referencia = anda ? alvo : quemUsa
  return { movido, caminho: caminhoDoDeslocamento(referencia.ficha, movido.ficha, mover.casas, mover.rumo, passoNoMapa(mapa, fichas, movido, referencia.tokenId)) }
}

/**
 * A frase da prévia de um alvo. Sem a ficha dele na grade (a Arena, o recorte que não o mostra), só o que o Mover faz e
 * "sem mapa: o mestre move", como o registro do host diz.
 */
export function previaDoMover(mover: MoverDoGolpe, quemUsa: FichaNaPrevia | null, alvo: Pick<FichaNaPrevia, 'tokenId' | 'nome'> & { ficha: PegadaNaGrade | undefined }, mapa: MapaDoAlcance | undefined, fichas: readonly FichaNaPrevia[]): string {
  const comTeste = mover.teste === undefined ? '' : ' se falhar no teste'
  const alvoNaGrade = alvo.ficha
  if (quemUsa === null || alvoNaGrade === undefined || mapa === undefined) return `${alvo.nome}: ${textoDoMover(mover)}${comTeste} (sem mapa: o mestre move)`
  const anda = mover.quem === 'quemUsa'
  const { caminho } = caminhoNaPrevia(mover, quemUsa, { tokenId: alvo.tokenId, nome: alvo.nome, ficha: alvoNaGrade }, mapa, fichas)
  const frase = textoDoDeslocamento(mover, caminho.casas.length, caminho.parou, quemUsa.nome, alvo.nome)
  const { parou } = caminho
  const colisao = mover.colisao
  // Quem anda já diz os dois nomes ("Vagn anda 3 casas até o Goblin").
  const prefixo = anda ? '' : `${alvo.nome}: `
  const fim = `${comTeste}${mapa.parcial === true ? ' (pode mudar)' : ''}`
  if (colisao === undefined || !paradaBate(parou)) return `${prefixo}${frase}${fim}`
  const batida = parou === 'parede' ? `parede: ${colisao}` : ehQueda(parou) ? textoDaBatidaNoChao(colisao) : `bate em ${fichas.find((outra) => outra.tokenId === parou.ficha)?.nome ?? 'outra ficha'}: ${colisao} em cada`
  return `${prefixo}${frase}; ${batida}${fim}`
}
