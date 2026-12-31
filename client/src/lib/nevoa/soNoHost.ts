/**
 * O QUE FICA NO HOST (31/12/2026). A lembrança do terreno e a da água guardam as listas do mestre, para saber quando ele mexe. Elas
 * viajam na memória da planta, dentro do mestre, e nunca em mensagem nem arquivo: em texto, não há nada delas.
 */
export function soNoHost<T extends object>(guardado: T): T {
  if (!Object.hasOwn(guardado, 'toJSON')) Object.defineProperty(guardado, 'toJSON', { value: () => undefined })
  return guardado
}
