/**
 * A CONFERÊNCIA DO ALTO, por uma conta à parte da que põe as coisas: olha os traços do relevo direto (`andarNoPonto`), sem
 * a malha que as casas leram, e anda pelas ruas para ver se dá para chegar ao portão.
 */
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, mistura } from '../contas.js'
import { aguaNoPonto } from '../agua.js'
import { cantosDaCasa, ehEscavada, estaAberta, meioDaFrente, partesDaMuralha } from '../cidade.js'
import { partesDaRua } from '../ruas.js'
import { ABISMO, ROCHA, andarNoPonto, larguraDaFace, sePisa } from './andares.js'
import { PASSEIO_DA_PORTA, inteiraNaRocha } from './escavadas.js'

const RUMOS = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])

export function faltasDoAlto(estado) {
  const { relevo } = estado
  const faltas = { noAbismo: 0, naRocha: 0, noLiquido: 0, naBeira: 0, noPeDaParede: 0, escavadaForaDaRocha: 0, ponteSemChao: 0, escadaErrada: 0, semCaminho: 0 }
  const rio = { base: 'terra', formas: relevo.liquido ? relevo.liquido.formas : [] }
  for (const casa of estado.casas) {
    if (estaAberta(casa)) continue
    if (ehEscavada(casa)) {
      if (!inteiraNaRocha(cantosDaCasa(casa, -0.12), (x, y) => andarNoPonto(relevo, x, y) === ROCHA)) faltas.escavadaForaDaRocha += 1
      continue
    }
    const falta = faltaDaCasa(casa)
    if (falta) faltas[falta] += 1
  }
  for (const rua of estado.ruas) {
    const { lances, pontes } = partesDaRua(estado, rua)
    for (const { linha, andar } of pontes) if ([linha[0], linha[linha.length - 1]].some((p) => andarNoPonto(relevo, ...p) !== andar || aguaNoPonto(rio, ...p))) faltas.ponteSemChao += 1
    for (const { linha, de, ate } of lances) if (de - ate !== 1 || !sePisa(ate) || andarNoPonto(relevo, ...linha[0]) !== de || andarNoPonto(relevo, ...linha[linha.length - 1]) !== ate) faltas.escadaErrada += 1
  }
  faltas.semCaminho = casasSemCaminho(estado).length
  return faltas

  /** Uma farpa menor que a malha, que o tremor da beira solta e ninguém vê, não é penhasco. */
  function farpa(x, y, andar) {
    return [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].filter(([dx, dy]) => andarNoPonto(relevo, x + dx, y + dy) !== andar).length < 2
  }

  function faltaDaCasa(casa) {
    const P = cantosDaCasa(casa)
    const andar = andarNoPonto(relevo, casa[1], casa[2])
    if (andar === ABISMO) return 'noAbismo'
    if (!sePisa(andar)) return 'naRocha'
    for (let e = 0; e < 4; e += 1) {
      const [a, b] = [P[e], P[(e + 1) % 4]]
      const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / 0.25)
      for (let k = 0; k < n; k += 1) {
        const [x, y] = [mistura(a[0], b[0], k / n), mistura(a[1], b[1], k / n)]
        const aqui = andarNoPonto(relevo, x, y)
        if (aqui !== andar && !farpa(x, y, andar)) return aqui === ABISMO ? 'noAbismo' : 'naBeira'
        if (rio.formas.length && aguaNoPonto(rio, x, y)) return 'noLiquido'
        if (k % 5) continue
        for (const [dx, dy] of RUMOS) {
          const vizinho = andarNoPonto(relevo, x + dx * 0.6, y + dy * 0.6)
          if (vizinho > andar && larguraDaFace(relevo.alturas[vizinho] - relevo.alturas[andar]) > 0.75) return 'noPeDaParede'
        }
      }
    }
    return null
  }
}

/**
 * As casas de onde não se chega a portão nenhum, andando só por rua, ladeira, escadaria e ponte. Cidade sem portão:
 * vale a rua que sai do mapa. `casas` pode ser de outro estado: aí se pergunta pelo lugar delas neste.
 */
export function casasSemCaminho(estado, casas = estado.casas) {
  const rede = redeDasRuas(estado)
  const { trechos, chefes } = rede
  const saidas = saidasDaRede(estado, rede)
  return casas.filter((casa) => {
    const [x, y] = meioDaFrente(estado, casa)
    const limite = ehEscavada(casa) ? PASSEIO_DA_PORTA : 1.2
    const perto = trechos.indice.perto([x - 5, y - 5, x + 5, y + 5]).filter((t) => distanciaAoTrecho(x, y, ...t.a, ...t.b) - t.r <= limite)
    return !perto.some((t) => saidas.has(chefes(t.pedaco)))
  })
}

/** As ruas em que nenhum pedaço chega ao portão. A volta de uma praça fica: sem ela a praça não teria beira. */
export function ruasSemCaminho(estado) {
  const rede = redeDasRuas(estado)
  const saidas = saidasDaRede(estado, rede)
  const ligadas = new Set(rede.pedacos.filter((p) => saidas.has(rede.chefes(p.pedaco))).map((p) => p.rua))
  return new Set(estado.ruas.filter((r) => !ligadas.has(r) && !r.praca))
}

function saidasDaRede(estado, { trechos, chefes }) {
  const saidas = new Set()
  const portoes = estado.muralhas.flatMap((m) => partesDaMuralha(estado, m).portoes)
  const naSaida = portoes.length
    ? (t) => portoes.some((p) => distanciaAoTrecho(p.x, p.y, ...t.a, ...t.b) < 1.5)
    : (t) => [t.a, t.b].some(([x, y]) => x < 3 || y < 3 || x > estado.largura - 3 || y > estado.altura - 3)
  for (const t of trechos.todos) if (naSaida(t)) saidas.add(chefes(t.pedaco))
  return saidas
}

/** As ruas em pedaços de um andar só, e quem se liga a quem. */
export function redeDasRuas(estado) {
  const trechos = { todos: [], indice: new Blocos(12) }
  const chefe = []
  const quem = (i) => (chefe[i] === i ? i : (chefe[i] = quem(chefe[i])))
  const pedacos = []
  for (const rua of estado.ruas) {
    const { chao, andares, ligacoes } = partesDaRua(estado, rua)
    const primeiro = chefe.length
    chao.forEach((linha, k) => {
      const pedaco = chefe.length
      chefe.push(pedaco)
      pedacos.push({ linha, andar: andares[k], r: rua.largura / 2, pedaco, rua })
      for (let i = 1; i < linha.length; i += 1) {
        const t = { a: linha[i - 1], b: linha[i], r: rua.largura / 2, andar: andares[k], pedaco }
        trechos.todos.push(t)
        trechos.indice.por(caixaDosPontos([t.a, t.b], t.r + 1), t)
      }
    })
    for (const [a, b] of ligacoes) chefe[quem(primeiro + a)] = quem(primeiro + b)
  }
  for (const { linha, andar, r, pedaco } of pedacos) {
    for (let i = 0; i < linha.length; i += 1) {
      const [x, y] = linha[i]
      for (const t of trechos.indice.perto([x - r, y - r, x + r, y + r])) {
        if (t.andar !== andar || quem(t.pedaco) === quem(pedaco)) continue
        if (distanciaAoTrecho(x, y, ...t.a, ...t.b) <= r + t.r + 0.1) chefe[quem(t.pedaco)] = quem(pedaco)
      }
    }
  }
  return { trechos, pedacos, chefes: quem }
}
