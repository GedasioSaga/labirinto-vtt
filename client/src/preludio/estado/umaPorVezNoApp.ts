const filas = new Map<string, Promise<unknown>>()

/**
 * Uma gravação por vez de cada coisa: nesta janela, pela fila (na ordem em que foram pedidas), e entre as janelas do app,
 * pelo Web Locks (mesma origem). Sem ele (teste, navegador antigo), vale a fila.
 */
export function umaPorVezNoApp<T>(oQue: string, tarefa: () => Promise<T>): Promise<T> {
  const travasDoApp = typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks : undefined
  const rodar = (): Promise<T> => (travasDoApp === undefined ? tarefa() : travasDoApp.request(`labirinto-preparo-${oQue}`, tarefa))
  const minha = (filas.get(oQue) ?? Promise.resolve()).then(rodar, rodar)
  filas.set(oQue, minha)
  const soltar = () => {
    if (filas.get(oQue) === minha) filas.delete(oQue)
  }
  minha.then(soltar, soltar)
  return minha
}
