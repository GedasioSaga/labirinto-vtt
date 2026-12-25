/** Uma gravação por vez também entre as janelas do app (Web Locks, mesma origem). Sem ele (teste, navegador antigo), vale só a fila desta janela. */
export function umaPorVezNoApp<T>(oQue: string, tarefa: () => Promise<T>): Promise<T> {
  const travasDoApp = typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks : undefined
  return travasDoApp === undefined ? tarefa() : travasDoApp.request(`labirinto-preparo-${oQue}`, tarefa)
}
