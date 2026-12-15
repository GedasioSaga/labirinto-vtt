/**
 * POÇAS NO RECORTE DO JOGADOR (`types/mapa/pocas.ts`): sai só a poça que ele
 * conhece (vista agora ou lembrada), fora de lugar escondido e de zona oculta
 * (`mostra`, montado em `faseDoPacote.ts`), e nunca a marcada "Oculta para
 * jogadores". Vai só o desenho: centro, raio, líquido, cor e piso. Nunca vão o
 * id do mestre (vai um id da ordem do envio), os efeitos nem a marca de segredo.
 *
 * A poça vai inteira, nunca cortada na borda do que ele conhece: o corte
 * desenharia a forma da sala ou da zona que ele não viu.
 */
import type { Poca } from '../../types/mapa/pocas'

export function pocasParaJogador(lista: readonly Poca[] | undefined, mostra: (poca: Poca) => boolean): Poca[] | undefined {
  if (lista === undefined || lista.length === 0) return undefined
  const vao: Poca[] = []
  for (const poca of lista) {
    if (poca.secret === true || !mostra(poca)) continue
    vao.push({
      id: `poca-${vao.length + 1}`,
      x: poca.x,
      y: poca.y,
      raio: poca.raio,
      liquido: poca.liquido,
      ...(poca.cor === undefined ? {} : { cor: poca.cor }),
      ...(poca.piso === undefined ? {} : { piso: poca.piso }),
    })
  }
  return vao.length > 0 ? vao : undefined
}
