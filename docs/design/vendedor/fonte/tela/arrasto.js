// ARRASTAR NA TELA DO MESTRE: do Acervo para a loja, de um lugar da vitrine para outro, uma prateleira para antes da outra. O que vai na mão
// é uma cópia do que se pegou; onde vai cair aparece antes de soltar.
import { copia } from './fotos.js'
import { el } from './nucleo.js'

const FOLGA_DO_CLIQUE = 6
const LADO_NA_MAO = 92
const VISTAS_NA_MAO = 3

/** `alvoEm(e, carga)`: onde cairia agora, ou nada. `mostrar(alvo, carga)`: acende o lugar. `soltar(carga, alvo, mao)`. */
export function criarArrasto({ alvoEm, mostrar, soltar }) {
  let x = null
  let semCliqueAte = 0
  const mao = el('div', { class: 'mao', 'aria-hidden': 'true' })
  document.addEventListener('click', (e) => { if (performance.now() < semCliqueAte) { e.stopPropagation(); e.preventDefault() } }, true)
  function encherAMao({ quadros, quantas, texto }) {
    mao.replaceChildren(...quadros.slice(0, VISTAS_NA_MAO).map((q, i) => {
      const c = copia(q)
      const s = LADO_NA_MAO / Math.max(c.larg, c.alt)
      Object.assign(c.style, { width: `${c.larg * s}px`, height: `${c.alt * s}px`, transform: `translate(calc(-50% + ${i * 11}px), calc(-60% + ${i * 7}px)) rotate(${i * 5}deg)`, zIndex: String(VISTAS_NA_MAO - i) })
      return c
    }), ...(texto ? [el('span', { class: 'mao__texto', texto })] : []), ...(quantas > 1 ? [el('b', { class: 'mao__conta', texto: String(quantas) })] : []))
    document.body.append(mao)
  }
  function acabar(e, valeu) {
    if (!x || e.pointerId !== x.dedo) return
    const { carga, andando, alvo } = x
    x = null
    if (!andando) return
    mao.remove()
    delete document.body.dataset.puxando
    mostrar(null, carga)
    semCliqueAte = performance.now() + 60
    if (valeu && alvo) soltar(carga, alvo, { x: e.clientX, y: e.clientY })
  }
  addEventListener('pointermove', (e) => {
    if (!x || e.pointerId !== x.dedo) return
    if (!x.andando) {
      if (Math.hypot(e.clientX - x.x, e.clientY - x.y) < FOLGA_DO_CLIQUE) return
      x.andando = true
      x.carga = x.carga()
      encherAMao(x.carga)
      document.body.dataset.puxando = x.carga.tipo
    }
    mao.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    x.alvo = alvoEm(e, x.carga)
    mostrar(x.alvo, x.carga)
  })
  addEventListener('pointerup', (e) => acabar(e, true))
  addEventListener('pointercancel', (e) => acabar(e, false))
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && x?.andando) acabar({ pointerId: x.dedo }, false) })
  /** `carga()`: { tipo, quadros, quantas, texto?, ...}. Só é feita se o arrasto começar mesmo. */
  return { comecar(e, carga) { if (e.button === 0 && !x) x = { carga, dedo: e.pointerId, x: e.clientX, y: e.clientY, andando: false, alvo: null } }, puxando: () => x?.andando === true }
}
