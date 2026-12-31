// TOCAR NA PÁGINA. As ondas são escritas antes, aos pedaços, para o primeiro toque sair na hora e nada travar.
import { escreverSom } from './sons.js'
import { TAXA } from './instrumentos.js'
import { duracaoDe } from '../conta/encenar.js'

const SAI_S = 0.12
let contexto = null
const prontos = new Map()
const chave = (estilo, o) => `${estilo.info.id}|${duracaoDe(estilo, o).toFixed(2)}|${o.curta ? 'c' : ''}${o.reduzirMovimento ? 'm' : ''}`
const folga = () => new Promise((segue) => setTimeout(segue, 0))

/** Deixa o som desta escolha pronto. Chamar de novo com a mesma escolha não custa nada. */
export function prepararSom(estilo, o) {
  const k = chave(estilo, o)
  if (typeof AudioBuffer === 'undefined') return Promise.resolve(null)
  if (!prontos.has(k)) {
    prontos.set(k, (async () => {
      const g = escreverSom(estilo, o)
      let r = g.next()
      while (!r.done) { await folga(); r = g.next() }
      const b = new AudioBuffer({ length: r.value[0].length, sampleRate: TAXA, numberOfChannels: 2 })
      r.value.forEach((l, i) => b.copyToChannel(l, i))
      return b
    })())
    // Guardar só os últimos: cada som pronto pesa uns 2 MB.
    if (prontos.size > 6) prontos.delete(prontos.keys().next().value)
  }
  return prontos.get(k)
}
/** Toca junto com o relógio da animação. Devolve `calar`, que some em 0,12 s para não estalar. */
export function tocarLugar(estilo, o) {
  let calado = false
  let parar = () => {}
  if (typeof AudioContext === 'undefined' || !navigator.userActivation?.hasBeenActive) return { calar() {} }
  const inicio = performance.now() - (o.desde ?? 0) * 1000
  prepararSom(estilo, o).then((onda) => {
    if (calado || !onda) return
    contexto ??= new AudioContext({ sampleRate: TAXA })
    if (contexto.state === 'suspended') contexto.resume()
    const atraso = (performance.now() - inicio) / 1000
    if (atraso >= onda.duration) return
    const fonte = contexto.createBufferSource()
    const volume = contexto.createGain()
    fonte.buffer = onda
    volume.gain.value = o.volume ?? 1
    fonte.connect(volume).connect(contexto.destination)
    fonte.start(0, atraso)
    parar = () => { volume.gain.setTargetAtTime(0, contexto.currentTime, SAI_S / 4); fonte.stop(contexto.currentTime + SAI_S * 2) }
    fonte.onended = () => volume.disconnect()
  })
  return { calar() { if (calado) return; calado = true; parar() } }
}
