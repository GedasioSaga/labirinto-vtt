/**
 * A MUDANÇA DE FUNDO DO MAPA (16/12/2026, a tela do mestre a 1920 com a rotina ligada): a que não veio de um gesto do
 * mestre, como o tique da vida mexendo as fichas com vida a cada 200 ms. Quem a faz chama `emFundo(() => ...)`; quem
 * assina a store do mapa pergunta `mudancaDeFundo()` DENTRO da assinatura (ela roda síncrona, dentro do `set`).
 *
 * Por que existe: o editor inteiro (o App e quase todos os painéis) lê o mapa pelo React. Cada tique da vida trocava o
 * mapa e refazia a tela toda num bloco só, de 60 a 120 ms no navegador (medido em
 * `e2e/desempenho-mestre-1920.spec.ts`): 3 quadros perdidos por segundo. A tela agora recebe a mudança de fundo como
 * transição do React (`doApp/useMapaDaTela.ts`), que se reparte entre os quadros. O Pixi, a rede e as outras
 * assinaturas continuam lendo a store na hora, sem diferença.
 */
let fundos = 0

/** Roda `mudar` marcando as mudanças de store que ele fizer como de fundo. */
export function emFundo(mudar: () => void): void {
  fundos += 1
  try {
    mudar()
  } finally {
    fundos -= 1
  }
}

/** A mudança que a assinatura está vendo agora é de fundo? */
export function mudancaDeFundo(): boolean {
  return fundos > 0
}
