/**
 * AJUDANTE CONTRATADO — quem vai à frente numa passagem: as fichas próprias
 * do jogador; só com ajudantes na mão, eles. A mesma conta no mestre
 * (`travelCandidates` e `chosenTravelers` em `net/hostSession.ts`, que injeta
 * os empréstimos dele) e no jogador (`lib/pinTravelers.ts`, que injeta o
 * `contrato` posto pelo recorte). Antes: o "próprias, senão todas" escrito à
 * mão em cada lugar, e o `isHelper` de cada lado.
 */
export function quemPodeIrAFrente<T>(minhas: readonly T[], ehAjudante: (ficha: T) => boolean): readonly T[] {
  const proprias = minhas.filter((ficha) => !ehAjudante(ficha))
  return proprias.length > 0 ? proprias : minhas
}
