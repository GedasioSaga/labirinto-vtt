/** OS TRABALHADORES: um ergue o mundo, os outros pintam. Aqui fica só a conversa com eles; ninguém mais fala com um Worker. */
export function criarOperarios(codigo, letras) {
  const endereco = URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })), quantos = Math.min(6, Math.max(2, Math.round((navigator.hardwareConcurrency || 4) * 0.4)))
  let proximo = 1
  const abrir = () => {
    const w = new Worker(endereco), espera = new Map()
    w.onmessage = ({ data }) => { const p = espera.get(data.id); espera.delete(data.id); if (data.erro) p.falhou(new Error(data.erro)); else p.pronto(data.nada ? null : data) }
    w.onerror = (e) => { for (const p of espera.values()) p.falhou(new Error(e.message)); espera.clear() }
    const o = { ocupado: 0, pedir(tarefa, m = {}, leva = []) { const id = proximo; proximo += 1; o.ocupado += 1; w.postMessage({ id, tarefa, ...m }, leva); return new Promise((pronto, falhou) => espera.set(id, { pronto, falhou })).finally(() => { o.ocupado -= 1 }) } }
    return o
  }
  const conta = abrir(), pintores = Array.from({ length: quantos }, abrir), carregando = Promise.all(pintores.map((p) => p.pedir('letras', { letras })))
  return { conta, pintores, carregando }
}
