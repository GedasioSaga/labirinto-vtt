/** AS ALÇAS da coisa escolhida: onde ficam e o que cada uma faz quando puxada. Tudo em quadrados do mapa. */
import { comprimento, entre, pontoMaisPerto } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { centroDe, girar, grudarNaRua, mover, mudarCasa, mudarForma, porPonto, vestirObjeto } from './gestos.js'
import { centroDoPoligono, girarPonto, portaDe } from './geometria.js'
import { acharCoisa, contornoDaArea, raioDoObjeto, tipoDaPeca } from './modelo.js'

/** Em pixels da tela: pontos mais juntos que isto não ganham losango no meio, e a alça de mover fica afastada da linha. */
const [LONGE_PARA_O_MEIO, FORA] = [54, 30]
const MENOR_LADO = 3
const QUINZE_GRAUS = Math.PI / 12

/** A linha que se vê de um bairro, rua, muro ou água. */
export function linhaDe({ tipo }, c) {
  if (tipo === 'area') { const l = contornoDaArea(c); return [...l, l[0]] }
  if (tipo === 'rua') return linhaDaRua(c)
  if (tipo === 'agua') return c.raio ? linhaDaRua({ p: c.p, reta: c.reta }) : c.reta ? [...c.p, c.p[0]] : linhaDaRua({ p: [...c.p, c.p[0]] })
  return c.fechada ? [...c.p, c.p[0]] : c.p
}
const fecha = ({ tipo }, c) => tipo === 'area' || c.fechada || (tipo === 'agua' && !c.raio)

/** `escala`: pixels por quadrado. */
export function alcasDe(estado, escolha, escala) {
  if (!escolha.length) return []
  const [ref] = escolha
  const c = acharCoisa(estado, ref)
  if (!c) return []
  if (escolha.length > 1) { const [x, y] = centroDe(estado, escolha); return [{ q: 'mover', x, y }, { q: 'girar', x: x + (FORA * 1.3) / escala, y, centro: [x, y] }] }
  if (ref.tipo === 'casa') {
    if (c.tranca) return []
    const lados = [0, 1, 2, 3].map((k) => { const a = c.giro + (k * Math.PI) / 2; const f = (k % 2 ? c.w : c.d) / 2; return { q: 'lado', eixo: k % 2 ? 'w' : 'd', x: c.x - Math.sin(a) * f, y: c.y + Math.cos(a) * f } })
    const [x, y] = portaDe(c, 28 / escala)
    return [...lados, { q: 'girar', x, y, centro: [c.x, c.y] }]
  }
  if (ref.tipo === 'objeto') return tipoDaPeca(c.peca) ? [{ q: 'tamanho', x: c.x + raioDoObjeto(c), y: c.y }] : []
  const linha = linhaDe(ref, c)
  const voltaInteira = fecha(ref, c)
  const n = c.p.length
  const circular = ref.tipo === 'rua' && n > 3 && c.p[0][0] === c.p[n - 1][0] && c.p[0][1] === c.p[n - 1][1]
  const pontos = c.p.slice(0, circular ? n - 1 : n).map(([x, y], i) => ({ q: 'ponto', i, x, y }))
  const meios = []
  for (let i = 0; i < n - (voltaInteira ? 0 : 1); i += 1) {
    const [a, b] = [c.p[i], c.p[(i + 1) % n]]
    if (comprimento(b[0] - a[0], b[1] - a[1]) * escala < LONGE_PARA_O_MEIO) continue
    const m = pontoMaisPerto(linha, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    meios.push({ q: 'meio', i, x: m.x, y: m.y })
  }
  const [mx, my] = voltaInteira ? centroDoPoligono(linha.slice(0, -1)) : centroDe(estado, [ref])
  const aqui = voltaInteira ? [mx, my] : (() => { const m = pontoMaisPerto(linha, mx, my); return [m.x + FORA / escala, m.y - FORA / escala] })()
  return [...meios, ...pontos, { q: 'mover', x: aqui[0], y: aqui[1] }, ...(ref.tipo === 'area' ? [{ q: 'girar', x: aqui[0] + (FORA * 1.3) / escala, y: aqui[1], centro: aqui }] : [])]
}

/** O gesto de puxar `alca` de `de` até `ate`. `reto`: Shift, para girar de quinze em quinze graus. */
export function puxar(escolha, alca, de, ate, reto) {
  const [ref] = escolha
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
  if (alca.q === 'mover') return (e) => mover(e, escolha, dx, dy)
  if (alca.q === 'girar') return (e) => girar(e, escolha, anguloDe(alca.centro, de, ate, reto), alca.centro)
  if (alca.q === 'tamanho') return (e) => vestirObjeto(e, ref.id, (o) => ({ tam: entre(o.tam * (comprimento(ate[0] - o.x, ate[1] - o.y) / Math.max(0.3, raioDoObjeto(o))), 0.5, 2.6) }))
  if (alca.q === 'lado') return (e) => { const c = acharCoisa(e, ref); const [u, v] = girarPonto([ate[0] - c.x, ate[1] - c.y], [0, 0], -c.giro); return mudarCasa(e, ref.id, { [alca.eixo]: entre(Math.round(Math.abs(alca.eixo === 'w' ? u : v) * 20) / 10, MENOR_LADO, 24) }) }
  if (alca.q === 'meio') return (e) => mudarForma(e, ref, porPonto(acharCoisa(e, ref).p, alca.i + 1, ...ate))
  return (e) => {
    const { p } = acharCoisa(e, ref)
    const n = p.length
    const circular = ref.tipo === 'rua' && n > 3 && p[0][0] === p[n - 1][0] && p[0][1] === p[n - 1][1]
    const ponta = ref.tipo === 'rua' && !circular && !acharCoisa(e, ref).feitio && (alca.i === 0 || alca.i === n - 1)
    const lugar = ponta ? grudarNaRua(e, ate, ref.id) : ate
    return mudarForma(e, ref, p.map((v, k) => (k === alca.i || (circular && alca.i === 0 && k === n - 1) ? lugar : v)))
  }
}
/** A coisa como o dedo a deixa agora, sem arrumar nada em volta: só o contorno, que segue o dedo mesmo numa cidade enorme. */
export function fantasma(ref, c, { alca, de, giro = 0, reto }, ate) {
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
  const levar = (f) => (c.p ? { ...c, p: c.p.map(f) } : { ...c, ...(([x, y]) => ({ x, y }))(f([c.x, c.y])) })
  if (!alca || alca.q === 'mover') return { ...levar(([x, y]) => [x + dx, y + dy]), ...(c.giro === undefined ? null : { giro: c.giro + giro }) }
  if (alca.q === 'girar') { const a = anguloDe(alca.centro, de, ate, reto); return { ...levar((p) => girarPonto(p, alca.centro, a)), ...(c.giro === undefined ? null : { giro: c.giro + a }) } }
  if (alca.q === 'meio') return { ...c, p: [...c.p.slice(0, alca.i + 1), ate, ...c.p.slice(alca.i + 1)] }
  return alca.q === 'ponto' ? { ...c, p: c.p.map((v, k) => (k === alca.i ? ate : v)) } : null
}
export function anguloDe(centro, de, ate, reto) {
  const a = Math.atan2(ate[1] - centro[1], ate[0] - centro[0]) - Math.atan2(de[1] - centro[1], de[0] - centro[0])
  return reto ? Math.round(a / QUINZE_GRAUS) * QUINZE_GRAUS : a
}
