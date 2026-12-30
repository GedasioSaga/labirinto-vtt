/** O que a página precisa para a tempestade andar: os números dela e as pontas de ferro da cena, onde a faísca nasce. */
const PONTA = /^(ourico|lamina|ima\dx|paraRaio)/
/** Os topos das torres também puxam raio: há uma haste em cada uma. */
export function tempestadeDaCena({ terreno, enfeites = [], muralhas = [] }) {
  if (!terreno || !terreno.tempestade) return null
  return { ...terreno.tempestade, vento: terreno.vento, pontas: [...enfeites.filter((e) => PONTA.test(e.peca)), ...muralhas.flatMap((m) => m.torres)].map((e) => [e.x, e.y]) }
}
