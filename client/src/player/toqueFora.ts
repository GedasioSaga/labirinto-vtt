/**
 * TOCAR FORA FECHA O CARTÃO, menos na imagem que o mestre mostrou (28/12/2026). Com um cartão aberto ela chega num aviso, e
 * o "Ver" fechava o que se lia: o pino, a loja, a ficha. O aviso e o visor da imagem abrem por cima do cartão, e não no lugar
 * dele. O visor já guarda o Esc para si.
 */
const DA_IMAGEM_MOSTRADA = '.im-aviso, .ic-visor'

/** O toque caiu fora do cartão? `partes` são os pedaços dele na página (a imagem inteira do item mora num portal). */
export function foiFora(alvo: EventTarget | null, ...partes: ReadonlyArray<Element | null | undefined>): boolean {
  if (!(alvo instanceof Node)) return true
  if (partes.some((parte) => parte?.contains(alvo) === true)) return false
  const elemento = alvo instanceof Element ? alvo : alvo.parentElement
  return (elemento?.closest(DA_IMAGEM_MOSTRADA) ?? null) === null
}
