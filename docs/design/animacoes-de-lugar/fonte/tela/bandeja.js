// A BANDEJA: as catorze animações, cada uma com a miniatura do instante forte pintada com a imagem deste pino.
import { ESTILOS } from '../estilos/indice.js'
import { criarLugar } from '../criar.js'
import { motorDe } from '../motor.js'
import { prepararSom } from '../som/tocar.js'
import { andarNoGrupo, el } from './pecas.js'
import { avisar, estado, estiloDoPino, fotoDo, opcoesDe, pinoAtual } from './estado.js'

const [LARGO, ALTO] = [240, 135]
const espera = (ms) => new Promise((segue) => setTimeout(segue, ms))

export function criarBandeja(palco) {
  const oficina = document.createElement('canvas')
  oficina.width = LARGO
  oficina.height = ALTO
  motorDe(oficina)?.segura()
  const dica = el('p', { class: 'bandeja__frase', role: 'status' })
  const itens = ESTILOS.map((e, i) => {
    const mini = el('canvas', { class: 'item__mini', width: LARGO, height: ALTO, 'aria-hidden': 'true' })
    const no = el('button', {
      type: 'button', role: 'radio', class: 'item', k: `animacao-${e.apelido}`, 'aria-describedby': 'frase-da-bandeja',
      ao: { click: () => escolher(e), pointerenter: () => { frase(e); prepararSom(e, opcoesDe(pinoAtual())) }, pointerleave: () => frase(null), focus: () => frase(e), blur: () => frase(null) },
    }, el('span', { class: 'item__vidro' }, mini), el('span', { class: 'item__nome', texto: e.info.nome }), el('span', { class: 'item__tipo', texto: e.info.tipo }))
    return { e, i, no, mini, feita: '' }
  })
  dica.id = 'frase-da-bandeja'
  const no = el('section', { class: 'bandeja', 'aria-label': 'As catorze animações' }, dica, el('div', { class: 'bandeja__couro', role: 'radiogroup', 'aria-label': 'Animação deste lugar', ao: { keydown: andarNoGrupo } }, itens.map((x) => x.no)))

  function frase(e) { const x = e ?? estiloDoPino(pinoAtual()); dica.replaceChildren(el('strong', { texto: x.info.nome }), ` ${x.info.frase}`) }
  function escolher(e) {
    const p = pinoAtual()
    // Escolher a que o tipo já daria é voltar ao automático: assim ela acompanha o tipo quando ele mudar.
    p.animacao = e.apelido === p.tipo ? null : e.apelido
    avisar('cena')
  }
  function marcar() {
    const p = pinoAtual()
    const agora = estiloDoPino(p)
    for (const x of itens) { const sim = x.e === agora; x.no.setAttribute('aria-checked', String(sim)); x.no.tabIndex = sim ? 0 : -1; x.no.toggleAttribute('data-do-tipo', x.e.apelido === p.tipo) }
    frase(null)
  }

  // As miniaturas nascem uma por vez, e só quando o palco não está tocando: a animação grande tem a placa só para ela.
  let vez = 0
  async function pintarMiniaturas() {
    const minha = ++vez
    const p = pinoAtual()
    const foto = await fotoDo(p)
    const chave = `${p.id}|${foto?.src?.length ?? 0}|${foto?.src?.slice(-24) ?? ''}`
    const ordem = [...itens].sort((a, b) => (b.e === estiloDoPino(p)) - (a.e === estiloDoPino(p)) || a.i - b.i)
    for (const x of ordem) {
      if (x.feita === chave) continue
      do await espera(40); while (minha === vez && (palco.fase === 'tocando' || palco.fase === 'montando' || document.hidden))
      if (minha !== vez) return
      const lugar = criarLugar(x.e, oficina, foto, { nome: '', linha: '', volume: 0 })
      await lugar.pronto
      if (minha === vez) {
        lugar.atualizar(x.e.info.forte * x.e.info.duracaoS)
        x.mini.getContext('2d').drawImage(oficina, 0, 0, LARGO, ALTO)
        x.no.dataset.pronta = ''
        x.feita = chave
      }
      lugar.descartar()
      if (minha !== vez) return
    }
    no.dataset.pronta = ''
  }
  return { no, marcar, pintarMiniaturas }
}
