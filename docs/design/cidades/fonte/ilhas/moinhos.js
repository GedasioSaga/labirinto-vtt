/**
 * OS MOINHOS: cada um é um marco no mapa, de pé num lugar alto e aberto perto do mar. Quantos são se conta neles mesmos:
 * apagar um pelo cartão e baixar o número no controle dão na mesma. O tamanho pedido vale para todos; onde não cabe um
 * tão grande, aquele nasce menor.
 */
import { Blocos, caixaDosPontos, comprimento, curto, distanciaAoTrecho, sorte } from '../contas.js'
import { CASAS_COMUNS, MODELO, TAMANHO_DO_MARCO, X, Y, N, abrirEspaco, encherZona, linhaDaRua, raioDoMarco, semMudar, tracosDaMuralha, zonaDoGesto } from '../cidade.js'
import { aguaEm, campoDoEstado } from '../agua.js'
import { terrasDoEstado } from './terras.js'

/** Entre um e outro cabem as pás dos dois. */
const LONGE_DO_OUTRO = 29
/** Do mar ele fica perto o bastante para o vento, com a torre em chão seco. */
const [SECO, LONGE_DO_MAR] = [1.6, -17]
/** A varanda pode passar por cima da areia e da água, com os postes nela: numa vila pequena o moinho grande só cabe na beira. */
const PARTE_EM_TERRA = 0.62
/** Menor que isto deixa de parecer moinho. */
const MENOR_MOINHO = 0.35
const PASSO_DO_TAMANHO = 0.05
/** Um armazém no caminho pesa muito mais do que uma casa: o número deles também foi escolhido. */
const [PESO_DA_CASA, PESO_DO_ARMAZEM, MEIO_ARMAZEM] = [0.7, 20, 6]
const PASSO_DA_BUSCA = 2.5

/** Quanto as pás giram, de 0 (paradas) a 1. */
export const VENTO_DE_FABRICA = 0.4
export const ventoDoEstado = (estado) => estado.jeito?.vento ?? VENTO_DE_FABRICA

const moinhosDe = (estado) => (estado.marcos || []).filter((m) => m.tipo === 'moinho')
export const contarMoinhos = (estado) => moinhosDe(estado).length
const tamanhoPedido = (estado) => estado.jeito?.moinhoTam ?? 1

/** O moinho neste ponto, do tamanho que ele tiver; `marco` é o que já existia e só mudou de lugar ou de tamanho. */
function porMoinhoAqui(estado, { x, y, tam }, marco = null) {
  const { casas, saiu, presas } = abrirEspaco(estado, [[x, y], [x + 0.01, y]], TAMANHO_DO_MARCO.moinho * tam)
  if (presas.length) return semMudar(estado, 'Há uma casa aberta aqui. Feche o telhado ou escolha outro lugar.')
  const novo = { id: marco ? marco.id : estado.proximo, tipo: 'moinho', x: curto(x), y: curto(y), ...(tam === 1 ? null : { tam }) }
  return { ...semMudar({ ...estado, casas, marcos: [...(estado.marcos || []), novo], proximo: estado.proximo + (marco ? 0 : 1) }), saiu: saiu.map((c) => c[N]) }
}

function semMarcos(estado, saem) {
  const { marcos, ...resto } = estado
  const ficam = marcos.filter((m) => !saem.includes(m))
  return ficam.length ? { ...resto, marcos: ficam } : resto
}

/** O chão que o moinho largou volta a ter casas. */
function devolverOChao(estado, marco) {
  const pe = [[marco.x, marco.y], [marco.x + 0.01, marco.y]]
  const alcance = raioDoMarco(marco) + 5
  return encherZona(estado, zonaDoGesto([], pe, alcance), caixaDosPontos(pe, alcance + 6))
}

/** Fica com `quantos`: os que faltam nascem um por ilha com casas, e os que sobram saem do último para o primeiro. */
export function mudarMoinhos(estado, quantos) {
  const ha = moinhosDe(estado)
  if (ha.length === quantos) return semMudar(estado)
  if (ha.length < quantos) {
    const r = porMais(estado, quantos - ha.length)
    const postos = contarMoinhos(r.estado)
    return { ...r, avisos: postos < quantos ? [`Só há lugar para ${postos === 1 ? '1 moinho' : `${postos} moinhos`} neste mapa.`] : [], nota: null }
  }
  const saem = ha.slice(quantos)
  const nasceu = []
  const fim = saem.reduce((e, m) => {
    const r = devolverOChao(e, m)
    nasceu.push(...r.nasceu)
    return r.estado
  }, semMarcos(estado, saem))
  return { ...semMudar(fim), nasceu, nota: null }
}

/** Mais `quantos`; com `ilha`, só nela, tenha casas ou não. */
export function porMais(estado, quantos, ilha = null) {
  const procura = lugaresParaMoinho(estado, tamanhoPedido(estado), ilha)
  let e = estado
  const saiu = []
  for (let k = 0; k < quantos; k += 1) {
    const lugar = procura.melhor(e)
    const r = lugar ? porMoinhoAqui(e, lugar) : null
    if (!r || r.estado === e) break
    e = r.estado
    saiu.push(...r.saiu)
  }
  return { ...semMudar(e), saiu }
}

/** Um moinho no meio da ilha, do maior tamanho que couber ali; se ali não dá, no melhor lugar dela. */
export function moinhoNoMeio(estado, ilha, [x, y]) {
  const tam = lugaresParaMoinho(estado, tamanhoPedido(estado), ilha).tamanhoEm(estado, x, y)
  return tam ? porMoinhoAqui(estado, { x, y, tam }) : porMais(estado, 1, ilha)
}

/** O tamanho de todos. Cada um cresce onde está; onde não cabe, vai para o melhor lugar da mesma ilha. */
export function mudarTamanhoDosMoinhos(estado, tam) {
  const ha = moinhosDe(estado)
  if (!ha.length) return semMudar(estado)
  const procura = lugaresParaMoinho(estado, tam)
  let e = estado
  const [saiu, nasceu] = [[], []]
  let menores = 0
  for (const m of ha) {
    const sem = semMarcos(e, [m])
    const aqui = { x: m.x, y: m.y, tam: procura.tamanhoEm(sem, m.x, m.y) }
    const outro = aqui.tam < tam ? procura.melhor(sem, m) : null
    const lugar = outro && outro.tam > aqui.tam + PASSO_DO_TAMANHO ? outro : aqui
    if (!lugar.tam) continue
    const r = porMoinhoAqui(sem, lugar, m)
    if (r.estado === sem) continue
    const volta = devolverOChao(r.estado, m)
    e = volta.estado
    saiu.push(...r.saiu)
    nasceu.push(...volta.nasceu)
    if (lugar.tam < tam - PASSO_DO_TAMANHO) menores += 1
  }
  const ficaram = menores === 1 ? '1 moinho ficou menor' : `${menores} moinhos ficaram menores`
  return { ...semMudar(e), saiu, nasceu, nota: menores ? `${ficaram}: não há chão livre desse tamanho entre as ruas.` : null }
}

/**
 * Quem acha lugar para moinho: `melhor(e, junto)` devolve `{ x, y, tam }` longe das ruas e dos outros, com poucas casas no
 * chão dele (`junto`: na mesma ilha deste marco); `tamanhoEm` diz o maior que cabe num ponto, ou `0`.
 */
function lugaresParaMoinho(estado, maior, ilha = null) {
  const campo = campoDoEstado(estado)
  const terras = terrasDoEstado(estado)
  const teto = TAMANHO_DO_MARCO.moinho * maior
  const menor = TAMANHO_DO_MARCO.moinho * MENOR_MOINHO
  const riscos = new Blocos(16)
  const riscar = (p, folga) => { for (let k = 1; k < p.length; k += 1) riscos.por(caixaDosPontos([p[k - 1], p[k]], folga + teto), { a: p[k - 1], b: p[k], folga }) }
  for (const r of estado.ruas) if (r.feitio !== 'quebramar') riscar(linhaDaRua(r), r.largura / 2 + 0.2)
  for (const m of estado.muralhas) for (const p of tracosDaMuralha(estado, m)) riscar(p, m.largura / 2 + 0.4)
  for (const { p } of estado.pracas) riscar([...p, p[0]], 1)
  const casas = new Blocos(16)
  for (const c of estado.casas) casas.por([c[X], c[Y], c[X], c[Y]], c)
  const dono = (x, y) => (terras ? terras.quem(x, y, 1) : -1)
  const casasDaTerra = new Map()
  for (const c of estado.casas) casasDaTerra.set(dono(c[X], c[Y]), (casasDaTerra.get(dono(c[X], c[Y])) || 0) + 1)

  /** O raio livre em volta do ponto, até o teto. */
  const raioEm = (x, y) => {
    const seco = campo ? (-aguaEm(campo, x, y) - SECO) / PARTE_EM_TERRA : teto
    let raio = Math.min(teto, seco, Math.min(x, y, estado.largura - x, estado.altura - y) - 3)
    for (const s of raio < menor ? [] : riscos.perto([x, y, x, y])) raio = Math.min(raio, distanciaAoTrecho(x, y, ...s.a, ...s.b) - s.folga)
    return raio
  }
  /** O tamanho que os outros marcos deixam, do raio que o chão deixa. */
  const tamanho = (e, x, y, raio) => {
    let t = raio / TAMANHO_DO_MARCO.moinho
    for (const m of e.marcos || []) {
      const d = comprimento(m.x - x, m.y - y)
      t = Math.min(t, m.tipo === 'moinho' ? (2 * d) / LONGE_DO_OUTRO - (m.tam || 1) : (d - raioDoMarco(m)) / TAMANHO_DO_MARCO.moinho)
      if (t < MENOR_MOINHO) return 0
    }
    return t >= maior ? maior : curto(Math.floor(t / PASSO_DO_TAMANHO + 1e-6) * PASSO_DO_TAMANHO)
  }

  let candidatos = null
  function procurar() {
    const achados = []
    for (let y = 4; y < estado.altura - 4; y += PASSO_DA_BUSCA) {
      for (let x = 4; x < estado.largura - 4; x += PASSO_DA_BUSCA) {
        const raio = raioEm(x, y)
        if (raio < menor) continue
        const terra = dono(x, y)
        const moradores = casasDaTerra.get(terra) || 0
        if (ilha === null ? !moradores : terra !== ilha) continue
        const vizinhas = casas.perto([x - 26, y - 26, x + 26, y + 26])
        const tira = vizinhas.reduce((n, c) => {
          const armazem = c[MODELO] >= CASAS_COMUNS
          if (comprimento(c[X] - x, c[Y] - y) >= raio + (armazem ? MEIO_ARMAZEM : 2.6)) return n
          return n + (armazem ? PESO_DO_ARMAZEM : PESO_DA_CASA)
        }, 0)
        const perto = vizinhas.some((c) => comprimento(c[X] - x, c[Y] - y) < 26)
        const d = campo ? aguaEm(campo, x, y) : LONGE_DO_MAR
        achados.push({ x, y, terra, moradores, raio, nota: tira + (teto - raio) * 3 + Math.max(0, LONGE_DO_MAR - d) * 0.22 + (perto ? 0 : 6) + sorte(estado.semente, 41, Math.round(x), Math.round(y)) * 2.4 })
      }
    }
    return achados
  }

  return {
    tamanhoEm: (e, x, y) => tamanho(e, x, y, raioEm(x, y)),
    melhor(e, junto = null) {
      candidatos ??= procurar()
      const postos = moinhosDe(e).map((m) => dono(m.x, m.y))
      const daqui = junto && dono(junto.x, junto.y)
      let melhor = null
      for (const c of candidatos) {
        if (junto && c.terra !== daqui) continue
        // Primeiro um em cada ilha, da mais povoada para a menos; só depois o segundo.
        const nota = c.nota + (junto ? comprimento(c.x - junto.x, c.y - junto.y) * 0.5 : postos.filter((t) => t === c.terra).length * 60 - Math.min(12, c.moradores / 12))
        if (melhor && nota >= melhor.nota) continue
        const tam = tamanho(e, c.x, c.y, c.raio)
        if (!tam) continue
        // O vizinho pode ter encolhido este: menor, ele vale menos do que o chão prometia.
        const perde = Math.max(0, c.raio - tam * TAMANHO_DO_MARCO.moinho) * 3
        if (!melhor || nota + perde < melhor.nota) melhor = { nota: nota + perde, lugar: { x: c.x, y: c.y, tam } }
      }
      return melhor && melhor.lugar
    },
  }
}
