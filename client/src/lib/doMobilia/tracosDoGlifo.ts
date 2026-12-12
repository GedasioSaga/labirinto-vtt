/*
 * PEÇAS DO GLIFO (saíram de `lib/mobilia.ts` na Fase 3 da arrumação): o traço,
 * as medidas de cada móvel em fração do tamanho e os ajudantes pequenos que
 * a cerca, a fogueira, o tapete e a vista de lado usam juntos.
 */

/** Um traço reto do glifo, em px de mundo, com o CENTRO do móvel na origem e sem giro. */
export interface TracoDoGlifo {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Os quatro lados de um retângulo alinhado aos eixos. */
export function retangulo(esquerda: number, topo: number, direita: number, base: number): TracoDoGlifo[] {
  return [
    { x1: esquerda, y1: topo, x2: direita, y2: topo },
    { x1: direita, y1: topo, x2: direita, y2: base },
    { x1: direita, y1: base, x2: esquerda, y2: base },
    { x1: esquerda, y1: base, x2: esquerda, y2: topo },
  ]
}

/** Recuo do travesseiro do catre, em fração do lado menor. */
export const RECUO_TRAVESSEIRO = 0.12
/** Altura do travesseiro, em fração da altura do catre. */
export const ALTURA_TRAVESSEIRO = 0.18
/** Onde a coberta dobra, em fração da altura a partir da cabeceira. */
export const DOBRA_DA_COBERTA = 0.42
/** O cobertor com cor própria deixa a madeira à vista nos lados e no pé, nesta fração do lado menor. */
export const BEIRA_DA_MOLDURA = 0.07
/** Recuo do tampo da mesa, em fração do lado menor. */
export const RECUO_TAMPO = 0.18
/** Onde a tampa do baú fecha, em fração da altura a partir de cima. */
export const LINHA_DA_TAMPA = 0.35
/** Comprimento do fecho do baú, em fração da altura. */
export const FECHO_DO_BAU = 0.25
/** Tamanho da borda da tampa do barril, em fração do barril. */
export const TAMPA_DO_BARRIL = 0.6
/** Lados da borda da tampa: menor que a silhueta, pede menos pontos. */
export const LADOS_DA_TAMPA = 24
/** Onde o encosto da cadeira termina, em fração da altura a partir de cima. */
export const FIM_DO_ENCOSTO = 0.28
/** Cadeira de lado: grossura do encosto, em fração da largura. */
export const ESPESSURA_DO_ENCOSTO = 0.2
/** Cadeira de lado: onde o assento começa, em fração da altura a partir de cima. */
export const TOPO_DO_ASSENTO = 0.5
/** Cadeira de lado: grossura do assento, em fração da altura. */
export const ESPESSURA_DO_ASSENTO = 0.14
/** Baú de lado: altura da tampa em arco, em fração da altura a partir de cima. */
export const ALTURA_DA_TAMPA_DE_LADO = 0.4
/** Baú de lado: lados do meio arco da tampa — redondo a olho, poucos pontos. */
export const LADOS_DO_ARCO = 16

/**
 * Armário de cozinha visto de cima: o DEGRAU (a frente do armário de cima, mais
 * raso que a base, como num guarda-louça) e os dois puxadores da porta de
 * baixo, riscos curtos que sobem da frente sem tocar o degrau. Alturas em
 * fração a partir de cima (a parede); `x` em fração da largura.
 */
export const ARMARIO_DE_CIMA = { degrau: 0.45, pontaDoPuxador: 0.82, xDoPuxador: 0.25 }
/**
 * Armário de cozinha de lado — a frente em pé: em cima a portinha do armário de
 * cima, o nicho aberto (prateleira sem porta), a bancada, duas gavetas com um
 * puxador cada e o rodapé. Alturas em fração a partir de cima; `x` em fração da
 * largura (meia portinha, lateral do nicho, meio puxador).
 */
export const ARMARIO_DE_LADO = {
  topoDaPortinha: 0.06,
  baseDaPortinha: 0.25,
  xDaPortinha: 0.34,
  fimDoArmarioDeCima: 0.3,
  xDoNicho: 0.42,
  bancada: 0.56,
  puxadorDeCima: 0.655,
  divisaoDasGavetas: 0.75,
  puxadorDeBaixo: 0.845,
  xDoPuxador: 0.08,
  rodape: 0.94,
}
/**
 * Aparador visto de cima: a borda do tampo sobre as portas, baixa (perto da
 * frente), e o encontro das duas portas descendo dela até a frente — um T
 * invertido, como o fecho do baú projetado na frente.
 */
export const APARADOR_DE_CIMA = { frente: 0.72 }
/**
 * Aparador de lado — a frente em pé: o tampo sobra dos dois lados do corpo, as
 * duas portas se encontram no meio (um puxador de cada lado do encontro) e o
 * rodapé fecha embaixo. Alturas em fração a partir de cima; `x` em fração da
 * largura.
 */
export const APARADOR_DE_LADO = { baseDoTampo: 0.14, sobraDoTampo: 0.035, rodape: 0.88, topoDoPuxador: 0.38, baseDoPuxador: 0.6, xDoPuxador: 0.045 }

/**
 * Fogueira vista de cima, dentro da silhueta redonda: a borda de dentro da roda
 * de pedras (elipse menor, em fração do objeto), as juntas entre as pedras
 * (raios dela até a silhueta, a meio caminho entre os eixos) e a lenha em X
 * (comprimento e grossura em fração do lado menor, ângulo em graus de cada tora).
 */
export const FOGUEIRA_DE_CIMA = { roda: 0.7, juntas: 8, comprimentoDaLenha: 0.56, grossuraDaLenha: 0.08, anguloDaLenha: 35 }
/** Lados da borda de dentro da roda: a mesma régua da tampa do barril. */
export const LADOS_DA_RODA = LADOS_DA_TAMPA
/**
 * Fogueira de lado: 4 pedras em domo, um pouco desiguais (`picos`, o alto de
 * cada uma em fração da altura a partir de cima), sobre a faixa do `vale`; a
 * lenha em X (pontas em `x` = ±`xDaLenha`·largura, de `deBaixo` a `deCima` na
 * altura, grossura em fração da largura). O resto do retângulo fica sem fundo,
 * como a cadeira em L: a chama sobe sobre o chão.
 */
export const FOGUEIRA_DE_LADO = {
  vale: 0.95,
  picos: [0.81, 0.79, 0.82, 0.8],
  ladosDaPedra: 8,
  xDaLenha: 0.26,
  lenhaDeBaixo: 0.79,
  lenhaDeCima: 0.56,
  grossuraDaLenha: 0.07,
}
/**
 * A chama da fogueira (`chamaDaFogueira`): de cima, a base fica a `baseDeCima`
 * do lado menor abaixo do centro e a altura em repouso é `alturaDeCima` do lado
 * menor; de lado, a base fica na altura `baseDeLado` (a partir de cima), onde a
 * lenha cruza, e a altura é `alturaDeLado` da altura do objeto.
 */
export const CHAMA_DA_FOGUEIRA = { baseDeCima: 0.18, alturaDeCima: 0.4, baseDeLado: 0.68, alturaDeLado: 0.464 }

/** Cerca: raio do mourão em fração da espessura — 0,45 de 1/4 de casa dá ~0,22 casa de diâmetro. */
export const RAIO_DO_MOURAO = 0.45
/** Lados do polígono do mourão: círculo pequeno, redondo a olho com poucos pontos. */
export const LADOS_DO_MOURAO = 12

/** Pedaço do arco do fio da cerca curva, em radianos: com meia volta numa cerca de 10 casas o fio sai a menos de 0,2 px do arco. */
export const ANGULO_DO_PEDACO_DO_FIO = Math.PI / 64
/** Pedaço do arco do contorno da cerca curva (clique, borracha, seleção): mais grosso que o do fio, ninguém o vê. */
export const ANGULO_DO_PEDACO_DO_CONTORNO = Math.PI / 32

/** Polígono fechado como traços, um por lado. */
export function contorno(pontos: readonly { x: number; y: number }[]): TracoDoGlifo[] {
  return pontos.map((p, i) => {
    const proximo = pontos[(i + 1) % pontos.length]
    return { x1: p.x, y1: p.y, x2: proximo.x, y2: proximo.y }
  })
}

export type Ponto = { x: number; y: number }

/** Tamanho finito e positivo: o resto (zero, negativo, NaN de arquivo estragado) não tem o que desenhar. */
export function tamanhoDesenhavel(largura: number, altura: number): boolean {
  return Number.isFinite(largura) && Number.isFinite(altura) && largura > 0 && altura > 0
}

/** A linha na fração `fracao` da altura, contada de cima (a parede), com o centro na origem. */
export function naAltura(altura: number, fracao: number): number {
  return (fracao - 0.5) * altura
}
