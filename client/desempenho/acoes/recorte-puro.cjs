#!/usr/bin/env node
'use strict'
/*
 * O RECORTE SEM NAVEGADOR, ANTES x DEPOIS (0.6.39): a sessão do mestre (`createHostSession`) em Node, com 4 jogadores
 * andando uma casa por vez. Mede só a conta do mestre e prova que o resultado é o mesmo. Rode da raiz do repositório.
 * Antes: client/desempenho/acoes/preparar.cjs (cópias dos mapas e os dois pacotes).
 *
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/recorte-puro.cjs                  # antes x depois, 5 mapas
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/recorte-puro.cjs --lados antes    # só a linha de base
 *
 * OPÇÕES
 *   --mapas 1321,240    outros mapas
 *   --passos 60         passos que contam, por lugar (há mais 10 de aquecimento, jogados fora)
 *   --mesmo-assim       mede com a máquina ocupada (fica escrito no JSON)
 *
 * COMO MEDE. Os dois pacotes rodam no mesmo processo, sobre a mesma cópia do mapa, e trocam de ordem a cada passo. O trajeto
 * é o do primeiro lado, repetido no outro. Dois lugares: `fichas` (em volta da ficha do dono com mais paredes à vista) e
 * `pior` (o ponto do mapa com mais paredes ao alcance). Medidas, em ms:
 *   passo_total       pedido + a tela de quem andou + a tela dos 3 colegas (no app, cada tela adiada é uma tarefa)
 *   passo_maior_parte a maior dessas tarefas: é o que trava a mão do mestre
 *   passo_json        transformar em texto tudo o que o passo manda
 *   primeira_tela     a tela inteira dos 4, com o mapa recém-aberto (nada guardado de antes)
 *   filtro            `filterMapForPlayer` sozinho, para um jogador
 *   contorno          `buildFloorOutline` com a maior peça de chão em outro lugar (o que o arrasto de chão refaz)
 *
 * IGUALDADE. Toda mensagem dos dois lados é comparada campo a campo. O JSON leva quantas saíram diferentes e o caminho dos
 * campos, nunca o valor. A correção da zona oculta muda o recorte de propósito: ali a diferença é esperada.
 */
const c = require('./comum.cjs')
const { comFichas, postosDoGrupo, raioDaVisao, noTerreo, idDaFicha } = require('./mesa.cjs')

const JOGADORES = 4
const AQUECIMENTO = 10
const PRIMEIRAS_TELAS = 8
const ISOLADAS = 40
const RUMOS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]
/** O que o mestre usa sem `visionCells` no mapa (`DEFAULT_VISION_RADIUS`). */
const RAIO_PADRAO = 700

const args = c.lerArgs(process.argv.slice(2), { lados: c.LADOS, mapas: c.PAREDES, passos: 60, 'mesmo-assim': false }, __filename)

const cronometrar = (conta) => {
  const t0 = performance.now()
  const saida = conta()
  return { saida, ms: performance.now() - t0 }
}

// ---------------------------------------------------------------- igualdade

/** Chave de objeto que é nome de campo do código; o resto (id, nome) vira `{}`: o caminho vai para o JSON público. */
const campo = (chave) => (/^[a-z][A-Za-z]{0,39}$/.test(chave) ? chave : '{}')

function compararValor(a, b, caminho, diferentes) {
  if (Object.is(a, b)) return
  const objetos = typeof a === 'object' && typeof b === 'object' && a !== null && b !== null && Array.isArray(a) === Array.isArray(b)
  if (!objetos) {
    diferentes.add(caminho)
    return
  }
  if (Array.isArray(a)) {
    if (a.length !== b.length) diferentes.add(`${caminho}[].length`)
    for (let i = 0; i < Math.min(a.length, b.length); i++) compararValor(a[i], b[i], `${caminho}[]`, diferentes)
    return
  }
  for (const chave of new Set([...Object.keys(a), ...Object.keys(b)])) compararValor(a[chave], b[chave], `${caminho}.${campo(chave)}`, diferentes)
}

function criarConferencia() {
  const conta = { comparadas: 0, diferentes: 0, campos: {} }
  return {
    conta,
    /** `antes` e `depois` como saem na rede: passam pelo JSON, então `undefined` e campo ausente são a mesma coisa. */
    conferir(nome, antes, depois) {
      conta.comparadas += 1
      const [a, b] = [JSON.stringify(antes), JSON.stringify(depois)]
      if (a === b) return
      const diferentes = new Set()
      compararValor(JSON.parse(a), JSON.parse(b), nome, diferentes)
      // Só a ordem das chaves mudou: para quem recebe, é a mesma mensagem.
      if (diferentes.size === 0) return
      conta.diferentes += 1
      for (const caminho of diferentes) conta.campos[caminho] = (conta.campos[caminho] ?? 0) + 1
    },
  }
}

// ---------------------------------------------------------------- a mesa de um lado

const moverFicha = (map, { tokenId, x, y }) => ({ ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) })

/** A sessão de um lado com os 4 jogadores dentro e com ficha. Relógio e ids de mentira: os dois lados veem os mesmos. */
function criarMesa(modulo, texto) {
  const map = modulo.deserializeMap(texto)
  const relogio = { agora: 1_000_000 }
  let ids = 0
  const sessao = modulo.createHostSession({ code: 'MEDE01', visionRadius: RAIO_PADRAO, now: () => relogio.agora, randomId: () => `medida-${++ids}` })
  const clientes = []
  for (let i = 0; i < JOGADORES; i++) {
    const clientId = `c${i + 1}`
    const entrada = sessao.handleMessage(clientId, { type: 'join', code: 'MEDE01', name: `Jogador ${i + 1}` }, map)
    const playerId = entrada.outbound.map((o) => o.msg.playerId).find((id) => typeof id === 'string')
    if (playerId === undefined) throw new Error('a sessão não deixou o jogador entrar')
    // Como a página de verdade: daqui em diante o passo sai como remendo, e não como a tela inteira.
    sessao.handleMessage(clientId, { type: 'view.patches', grupo: true }, map)
    sessao.assignToken(playerId, idDaFicha(i))
    clientes.push(clientId)
  }
  return { map, sessao, relogio, clientes }
}

/** Um pedido de passo. `forcar`: ninguém deixou passar, então quem leva a ficha é o mestre (a conta das telas é a mesma). */
function darPasso(mesa, pedido, forcar) {
  const { sessao, relogio } = mesa
  relogio.agora += 1000
  const doPedido = cronometrar(() => sessao.handleMessage(pedido.clientId, { type: 'token.move', reqId: pedido.reqId, tokenId: pedido.tokenId, x: pedido.x, y: pedido.y }, mesa.map))
  const movimento = doPedido.saida.applyMove ?? (forcar ? pedido : null)
  if (movimento === null) return { movimento: null, mensagens: doPedido.saida.outbound }
  mesa.map = moverFicha(mesa.map, movimento)
  const deQuemAndou = cronometrar(() => sessao.broadcast(mesa.map, { primeiro: pedido.clientId }))
  const adiados = deQuemAndou.saida.recortesAdiados ?? []
  const dosColegas = adiados.map((so, i) => cronometrar(() => sessao.broadcast(mesa.map, { so, ultima: i === adiados.length - 1 })))
  const mensagens = [doPedido, deQuemAndou, ...dosColegas].flatMap((r) => r.saida.outbound)
  const emTexto = cronometrar(() => mensagens.map((o) => JSON.stringify(o.msg)))
  const primeiraTarefa = doPedido.ms + deQuemAndou.ms
  const colegas = dosColegas.map((r) => r.ms)
  return {
    movimento: { tokenId: movimento.tokenId, x: movimento.x, y: movimento.y },
    mensagens,
    medidas: {
      passo_total_ms: primeiraTarefa + colegas.reduce((s, ms) => s + ms, 0),
      passo_maior_parte_ms: Math.max(primeiraTarefa, ...colegas),
      passo_pedido_ms: doPedido.ms,
      passo_tela_de_quem_andou_ms: deQuemAndou.ms,
      passo_tela_do_colega_ms: colegas,
      passo_json_ms: emTexto.ms,
      passo_bytes: emTexto.saida.reduce((s, t) => s + t.length, 0),
    },
  }
}

// ---------------------------------------------------------------- as medidas

const comPrefixo = (prefixo, medidas) => Object.fromEntries(Object.entries(medidas).map(([nome, valor]) => [`${prefixo}_${nome}`, valor]))
/** A ordem dos lados na vez `n`: A, B, depois B, A. */
const naVez = (lados, n) => (n % 2 === 0 ? lados : [...lados].reverse())

function medirPassos({ modulos, lados, lugar, texto, rodadas, conferencia, notas }) {
  const mesas = Object.fromEntries(lados.map((l) => [l, criarMesa(modulos[l], texto)]))
  for (const l of lados) mesas[l].sessao.broadcast(mesas[l].map)
  const [referencia] = lados
  const grade = mesas[referencia].map.grid
  const rumoDe = Array.from({ length: JOGADORES }, (_, i) => i)
  const conta = { recusados: 0, forcados: 0, decisoes_diferentes: 0 }
  for (let n = 0; n < AQUECIMENTO + args.passos; n++) {
    const i = n % JOGADORES
    for (let tentativa = 0; tentativa < RUMOS.length; tentativa++) {
      const ficha = mesas[referencia].map.tokens.find((t) => t.id === idDaFicha(i))
      const [dx, dy] = RUMOS[rumoDe[i] % RUMOS.length]
      const pedido = { clientId: `c${i + 1}`, reqId: `r${n}-${tentativa}`, tokenId: ficha.id, x: ficha.x + dx * grade, y: ficha.y + dy * grade }
      const forcar = tentativa === RUMOS.length - 1
      const passos = {}
      for (const l of naVez(lados, n)) passos[l] = darPasso(mesas[l], pedido, forcar)
      if (lados.length === 2) {
        const [a, b] = lados.map((l) => passos[l])
        conferencia.conferir('passo', a.mensagens, b.mensagens)
        if (JSON.stringify(a.movimento) !== JSON.stringify(b.movimento)) {
          conta.decisoes_diferentes += 1
          // Os dois seguem do lugar que a referência decidiu, senão o resto do trajeto mediria lugares diferentes.
          for (const l of lados) mesas[l].map = moverFicha(mesas[l].map, a.movimento ?? { tokenId: ficha.id, x: ficha.x, y: ficha.y })
        }
      }
      if (passos[referencia].movimento === null) {
        conta.recusados += 1
        rumoDe[i] += 1
        continue
      }
      if (forcar) conta.forcados += 1
      if (n >= AQUECIMENTO) for (const l of lados) if (passos[l].medidas) rodadas.push({ lado: l, par: n, medidas: comPrefixo(lugar, passos[l].medidas) })
      break
    }
  }
  notas[lugar] = { ...notas[lugar], pedidos_recusados: conta.recusados, passos_levados_pelo_mestre: conta.forcados, decisoes_diferentes: conta.decisoes_diferentes }
}

/** A tela inteira dos 4 com o mapa recém-lido: cada vez é um mapa novo, então nada do que o código guarda por lista vale. */
function medirPrimeiraTela({ modulos, lados, lugar, texto, rodadas, conferencia }) {
  for (let n = 0; n < PRIMEIRAS_TELAS + 1; n++) {
    const telas = {}
    for (const l of naVez(lados, n)) {
      const mesa = criarMesa(modulos[l], texto)
      const tela = cronometrar(() => mesa.sessao.broadcast(mesa.map))
      telas[l] = tela.saida.outbound
      if (n > 0) rodadas.push({ lado: l, par: n, medidas: { [`${lugar}_primeira_tela_ms`]: tela.ms } })
    }
    if (lados.length === 2) conferencia.conferir('primeira_tela', telas[lados[0]], telas[lados[1]])
  }
}

function medirFiltro({ modulos, lados, lugar, texto, rodadas, conferencia }) {
  const mapas = Object.fromEntries(lados.map((l) => [l, modulos[l].deserializeMap(texto)]))
  const raio = raioDaVisao(mapas[lados[0]])
  for (let n = 0; n < ISOLADAS + AQUECIMENTO; n++) {
    const vistas = {}
    for (const l of naVez(lados, n)) {
      const ficha = mapas[l].tokens.find((t) => t.id === idDaFicha(n % JOGADORES))
      // Um lugar novo a cada vez, dentro da casa: a conta da visão não pode sair pronta da vez anterior.
      const map = moverFicha(mapas[l], { tokenId: ficha.id, x: ficha.x + (n % 11) - 5, y: ficha.y + (n % 7) - 3 })
      const vista = cronometrar(() => modulos[l].filterMapForPlayer(map, 'p1', { p1: [ficha.id] }, raio))
      vistas[l] = vista.saida
      if (n >= AQUECIMENTO) rodadas.push({ lado: l, par: n, medidas: { [`${lugar}_filtro_ms`]: vista.ms } })
    }
    if (lados.length === 2) conferencia.conferir('filtro', vistas[lados[0]], vistas[lados[1]])
  }
}

function medirContorno({ modulos, lados, map, rodadas, conferencia }) {
  const [peca] = (map.floor ?? []).filter((f) => f.op === 'add' && f.shape.kind === 'rect').sort((a, b) => b.shape.w * b.shape.h - a.shape.w * a.shape.h)
  if (peca === undefined) return false
  for (let n = 0; n < ISOLADAS + AQUECIMENTO; n++) {
    const contornos = {}
    // Uma casa por vez, sem voltar a um lugar recente: o contorno guarda os 8 últimos.
    const dx = ((n % 20) - 10) * map.grid
    const dy = (n % 3) * map.grid
    for (const l of naVez(lados, n)) {
      const chao = map.floor.map((f) => (f === peca ? { ...f, shape: { ...f.shape, cx: f.shape.cx + dx, cy: f.shape.cy + dy } } : f))
      const contorno = cronometrar(() => modulos[l].buildFloorOutline(chao, { step: map.floorStyle.sampleStep, clip: modulos[l].mapFloorClip(map) }))
      contornos[l] = contorno.saida
      if (n >= AQUECIMENTO) rodadas.push({ lado: l, par: n, medidas: { contorno_ms: contorno.ms } })
    }
    if (lados.length === 2) conferencia.conferir('contorno', contornos[lados[0]], contornos[lados[1]])
  }
  return true
}

function medirNoMapa(paredes, modulos, infos, cpuAntes) {
  const { map, sha256 } = c.lerMapa(paredes)
  const { lados } = args
  const rodadas = []
  const conferencia = criarConferencia()
  const notas = {}
  const meios = map.walls.filter(noTerreo).map((w) => ({ id: w.id, x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }))
  for (const [lugar, ancoras] of [['fichas', map.tokens], ['pior', meios]]) {
    const grupo = postosDoGrupo(map, JOGADORES, ancoras)
    notas[lugar] = { paredes_ao_alcance_da_visao: grupo.paredes_ao_alcance }
    const pedido = { modulos, lados, lugar, texto: JSON.stringify(comFichas(map, grupo.postos)), rodadas, conferencia, notas }
    medirPassos(pedido)
    medirPrimeiraTela(pedido)
    medirFiltro(pedido)
  }
  notas.tem_contorno_de_chao = medirContorno({ modulos, lados, map: modulos[lados[0]].deserializeMap(JSON.stringify(map)), rodadas, conferencia })

  const medidas = c.juntar(rodadas, lados)
  c.imprimir(`recorte puro, mapa de ${paredes} paredes`, medidas)
  const { comparadas, diferentes, campos } = conferencia.conta
  if (lados.length === 2) console.log(`[recorte] igualdade: ${comparadas - diferentes} de ${comparadas} saídas iguais${diferentes > 0 ? `; campos diferentes: ${Object.keys(campos).slice(0, 12).join(', ')}` : ''}`)
  const destino = c.gravar('recorte-puro', paredes, lados, {
    acao: 'recorte-puro',
    o_que: 'a conta do mestre com 4 jogadores andando, sem navegador',
    gerado_em: new Date().toISOString(),
    lados: Object.fromEntries(lados.map((l) => [l, infos[l].marca])),
    mapa: { ...c.formaDoMapa(map), sha256 },
    passos_por_lugar: args.passos,
    passos_de_aquecimento_fora_da_conta: AQUECIMENTO,
    maquina: c.maquina(cpuAntes),
    notas,
    ...(lados.length === 2 ? { igualdade: conferencia.conta } : {}),
    medidas,
  })
  console.log(`[recorte] gravado em ${destino}`)
}

async function main() {
  if (args.lados.length === 0 || args.lados.some((l) => !c.LADOS.includes(l))) throw new Error('--lados aceita antes e depois')
  args.lados = c.LADOS.filter((l) => args.lados.includes(l))
  const infos = Object.fromEntries(args.lados.map((l) => [l, c.ladoPronto(l)]))
  const cpuAntes = await c.exigirMaquinaCalma(args['mesmo-assim'])
  const modulos = Object.fromEntries(args.lados.map((l) => [l, require(infos[l].recorte)]))
  let falhou = false
  for (const paredes of args.mapas.map(Number)) {
    try {
      medirNoMapa(paredes, modulos, infos, cpuAntes)
    } catch (erro) {
      falhou = true
      console.error(`[recorte] mapa de ${paredes} paredes não terminou: ${erro.stack}`)
    }
  }
  if (falhou) process.exitCode = 1
}

main().catch((erro) => {
  console.error(`[recorte] ${erro.message}`)
  process.exit(1)
})
