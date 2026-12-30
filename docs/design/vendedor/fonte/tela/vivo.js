// ELE VIVO: molas levando uma cara à outra, a respiração, a piscada, o olhar que segue a mão dela e a boca que mexe quando fala.
import { CARAS, pintarVendedor } from '../arte/vendedor.js'
import { noCanvas } from '../arte/pena.js'
import { PALCO } from '../arte/cenarios.js'

/** O pedaço do palco que cada tela cobre, em volta do meio. */
const JANELA = { x: -340, w: 680, corpo: { y: 24, h: 640 }, bracos: { y: 330, h: 410 } }
const MOLA = { forca: 150, freio: 21 }
const PARADO_MS = 33

export function criarVivo(telaCorpo, telaBracos, nucleo) {
  const chaves = Object.keys(CARAS.neutro)
  const x = { ...CARAS.neutro }
  const v = Object.fromEntries(chaves.map((k) => [k, 0]))
  const sorte = () => Math.random()
  let aparencia = null
  let base = 'neutro'
  let passageira = null
  let ate = 0
  let escala = 1
  let olhar = null
  let falaAte = 0
  let piscaEm = 1800
  let ultimo = 0
  let sujo = true

  const alvo = (agora) => {
    const c = CARAS[passageira !== null && agora < ate ? passageira : base]
    if (olhar === null || base === 'abaixado') return c
    return { ...c, olhaX: c.olhaX * 0.35 + olhar.x, olhaY: c.olhaY * 0.35 + olhar.y }
  }
  for (const [tela, r] of [[telaCorpo, JANELA.corpo], [telaBracos, JANELA.bracos]]) { tela.style.left = `${JANELA.x - PALCO.esq}px`; tela.style.top = `${r.y}px`; tela.style.width = `${JANELA.w}px`; tela.style.height = `${r.h}px` }

  function pintar(vivo) {
    for (const [tela, r, parte] of [[telaCorpo, JANELA.corpo, 'corpo'], [telaBracos, JANELA.bracos, 'bracos']]) {
      const ctx = tela.getContext('2d')
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, tela.width, tela.height)
      ctx.setTransform(escala, 0, 0, escala, -JANELA.x * escala, (PALCO.tampo - r.y) * escala)
      noCanvas(ctx, pintarVendedor(aparencia, x, parte, vivo))
    }
  }

  return {
    vestir(nova) { if (JSON.stringify(nova) !== JSON.stringify(aparencia)) { aparencia = nova; sujo = true } },
    medir(k) {
      escala = k
      for (const [tela, r] of [[telaCorpo, JANELA.corpo], [telaBracos, JANELA.bracos]]) { tela.width = Math.round(JANELA.w * k); tela.height = Math.round(r.h * k) }
      sujo = true
    },
    /** A cara que fica. */
    ficar(cara) { if (base !== cara) { base = cara; sujo = true } },
    /** A cara de um momento: passa e volta à que fica. */
    reagir(cara, ms = 1500) { passageira = cara; ate = performance.now() + ms; sujo = true },
    falar(texto) { falaAte = performance.now() + Math.min(2600, 260 + texto.length * 42) },
    /** Para onde ele olha, em pedaços de -1 a 1; `null` volta a olhar para a frente. */
    olharPara(alvoDele) { olhar = alvoDele },
    quadro(agora) {
      if (aparencia === null) return
      const c = alvo(agora)
      const dt = Math.min(0.05, (agora - ultimo) / 1000)
      let anda = 0
      for (const k of chaves) {
        if (nucleo.calmo) { if (x[k] !== c[k]) { x[k] = c[k]; anda = 1 } v[k] = 0; continue }
        v[k] += ((c[k] - x[k]) * MOLA.forca - v[k] * MOLA.freio) * dt
        x[k] += v[k] * dt
        anda = Math.max(anda, Math.abs(c[k] - x[k]) + Math.abs(v[k]) * 0.05)
      }
      const falando = agora < falaAte
      if (agora - ultimo < (anda > 0.4 || falando ? 0 : PARADO_MS) && !sujo) return
      if (nucleo.calmo && !anda && !sujo && !falando) { ultimo = agora; return }
      ultimo = agora
      const daPisca = agora - piscaEm
      if (daPisca > 170) piscaEm = agora + 1900 + sorte() * 3200
      const pisca = daPisca > 0 && !nucleo.calmo ? Math.sin((Math.PI * Math.min(170, daPisca)) / 170) : 0
      const compasso = agora / 1000
      const fala = falando && !nucleo.calmo ? Math.max(0, Math.sin(compasso * 21) * 0.5 + Math.sin(compasso * 13.3) * 0.4 + 0.2) : 0
      const bate = base === 'pressa' && !nucleo.calmo ? Math.max(0, Math.sin(compasso * 15)) * (Math.sin(compasso * 1.7) > 0.2 ? 1 : 0) : 0
      pintar({ respira: nucleo.calmo ? 0 : Math.sin(compasso * 1.7) * 0.5 + 0.5, pisca, fala, tamborila: bate })
      sujo = false
    },
  }
}
