// O QUE VOA: a mercadoria da prateleira para a bandeja, e a moeda da bolsa para o balcão. Tudo em `transform`, curto, e some no modo calmo.
const SAI = 'cubic-bezier(0.23, 1, 0.32, 1)'
const PASSA = 'cubic-bezier(0.77, 0, 0.175, 1)'

/** `camada`: o vidro por cima do palco. `escala()`: quantos pixels da tela valem um do palco. */
export function criarMovimento(camada, nucleo, escala) {
  /** O lugar de um elemento, na régua do palco. */
  function lugarDe(no) {
    const a = no.getBoundingClientRect()
    const b = camada.getBoundingClientRect()
    const k = escala()
    return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k }
  }
  /** Leva uma cópia de `foto` de um lugar a outro e chama `fim`. No modo calmo, chega direto. */
  function voar(foto, de, para, fim, { ms = 330, arco = 46 } = {}) {
    if (nucleo.calmo) { fim(); return }
    const no = document.createElement('div')
    no.className = 'voo__coisa'
    no.append(foto)
    camada.append(no)
    const [x0, y0, x1, y1] = [de.x + de.w / 2, de.y + de.h / 2, para.x + para.w / 2, para.y + para.h / 2]
    const [e0, e1] = [de.w / foto.lado, para.w / foto.lado]
    const passo = (x, y, e) => `translate(${x - foto.lado / 2}px, ${y - foto.lado / 2}px) scale(${e})`
    const meio = passo((x0 + x1) / 2, Math.min(y0, y1) + Math.abs(y1 - y0) * 0.25 - arco, (e0 + e1) / 2)
    const anima = no.animate([{ transform: passo(x0, y0, e0), easing: 'cubic-bezier(0.3, 0.6, 0.5, 1)' }, { transform: meio, offset: 0.46, easing: 'cubic-bezier(0.45, 0, 0.7, 0.6)' }, { transform: passo(x1, y1, e1) }], { duration: ms, fill: 'both' })
    anima.onfinish = () => { no.remove(); fim() }
    anima.oncancel = () => { no.remove(); fim() }
  }
  /** Um punhado de moedas, uma atrás da outra. */
  function jogarMoedas(quantas, de, para, aoCair) {
    if (nucleo.calmo) { aoCair(); return }
    const n = Math.min(9, Math.max(3, Math.round(Math.sqrt(quantas))))
    for (let i = 0; i < n; i++) {
      const no = document.createElement('i')
      no.className = 'moeda voo__moeda'
      camada.append(no)
      const [x0, y0] = [de.x + de.w / 2 + (i % 3) * 14 - 14, de.y + de.h / 2 + (i % 2) * 10]
      const [x1, y1] = [para.x + para.w / 2 + ((i * 7) % 5) * 9 - 18, para.y + para.h / 2]
      const p = (x, y) => `translate(${x}px, ${y}px)`
      const anima = no.animate([{ transform: p(x0, y0), opacity: 0 }, { transform: p(x0, y0), opacity: 1, offset: 0.08, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: p((x0 + x1) / 2, Math.min(y0, y1) - 90 - (i % 3) * 22), opacity: 1, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' }, { transform: p(x1, y1), opacity: 1 }], { duration: 430, delay: i * 45, fill: 'both' })
      anima.onfinish = () => { no.remove(); if (i === 0) aoCair() }
    }
  }
  /** Um tranco pequeno de quem recebeu: 3% e volta. */
  const receber = (no) => { if (!nucleo.calmo) no.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 190, easing: SAI }) }
  /** A recusa: ele balança a coisa de um lado para o outro. */
  const recusar = (no) => { if (!nucleo.calmo) no.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260, easing: PASSA }) }
  return { voar, jogarMoedas, receber, recusar, lugarDe }
}
