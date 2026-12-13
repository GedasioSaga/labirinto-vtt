#!/usr/bin/env node
'use strict'
/*
 * MEDIR AS AÇÕES DO MESTRE E DO JOGADOR, ANTES x DEPOIS (0.6.39). Rode da raiz do repositório, com a máquina calma.
 * Antes: client/desempenho/acoes/preparar.cjs (cópias dos mapas e os dois builds).
 *
 * UM COMANDO POR AÇÃO, na ordem:
 *
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao andar       # passo com 4 jogadores
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao arrastar    # parede e sala
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao chao        # peça de chão
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao abrir       # abrir o mapa
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao trocar      # trocar de cena
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao jogador     # abrir a tela do jogador
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao objetos     # objetos todos prontos
 *   node scripts/pesado.cjs -- node client/desempenho/acoes/medir-acoes.cjs --acao camera      # câmera e zoom
 *
 * OPÇÕES
 *   --lados antes            só a linha de base (metade do tempo); grava em <acao>-<paredes>.base.json
 *   --mapas 1321,240         outros mapas que não os da ação
 *   --pares 5                rodadas de cada lado que contam (há mais uma, de aquecimento, jogada fora)
 *   --perfil                 no fim, uma rodada a mais de cada lado com o perfil de CPU (as 15 funções mais caras)
 *   --com-janela             navegador à vista, e não escondido
 *   --mesmo-assim            mede com a máquina ocupada (fica escrito no JSON)
 *
 * COMO MEDE. Os dois builds ficam no ar ao mesmo tempo (portas 1460 e 1462) e as rodadas alternam: antes, depois, antes,
 * depois. Cada rodada abre um navegador novo. Sai em docs/desempenho/0.6.39/<acao>-<paredes>.json, com mediana, p95 e as
 * amostras cruas. Tudo em ms, e menor é melhor. Com 5 amostras o p95 é a pior delas.
 */
const c = require('./comum.cjs')
const { PORTAS, servir } = require('./mesa.cjs')
const { ACOES } = require('./acoes.cjs')
const { comecarPerfil, terminarPerfil } = require('./perfil.cjs')

const args = c.lerArgs(
  process.argv.slice(2),
  { acao: '', lados: c.LADOS, mapas: [], pares: 5, perfil: false, 'com-janela': false, 'mesmo-assim': false },
  __filename,
)

/** Uma rodada, com uma segunda chance: um navegador que não subiu não derruba meia hora de medida. */
async function rodada(acao, r, falhas) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await acao.rodar(r)
    } catch (erro) {
      falhas[r.lado] += 1
      console.error(`[medir] ${r.lado}: a rodada falhou (${erro.message.split('\n')[0]})`)
      if (tentativa === 2) throw erro
    }
  }
}

async function perfilDe(acao, r, lado, nome) {
  let cdp = null
  let perfil = null
  await acao.rodar({
    ...r,
    comecou: async (sessao) => {
      cdp = sessao
      await comecarPerfil(cdp)
    },
    terminou: async () => {
      perfil = await terminarPerfil(cdp, lado.dist, nome)
    },
  })
  console.log(`\n[perfil] ${nome}: ${perfil.arquivo}`)
  for (const f of perfil.funcoes) console.log(`  ${String(f.proprio_ms).padStart(8)} ms ${String(f.pct).padStart(5)}%  ${f.funcao}  ${f.onde}`)
  return { ocupado_ms: perfil.ocupado_ms, funcoes: perfil.funcoes }
}

async function medirNoMapa(nome, acao, paredes, lados, cpuAntes) {
  const { map, sha256 } = c.lerMapa(paredes)
  const falhas = Object.fromEntries(args.lados.map((l) => [l, 0]))
  const base = {
    paredes, map, memoria: {}, comJanela: args['com-janela'],
    ...(acao.outro === undefined ? {} : { outroMapa: c.lerMapa(acao.outro).map }),
    comecou: async () => undefined,
    terminou: async () => undefined,
  }
  const rodadas = []
  for (let par = 0; par <= args.pares; par++) {
    for (const lado of args.lados) {
      const inicio = Date.now()
      const saida = await rodada(acao, { ...base, lado }, falhas)
      console.log(`[medir] ${nome} p${paredes} ${par === 0 ? 'aquecimento' : `rodada ${par}/${args.pares}`} ${lado}: ${Math.round((Date.now() - inicio) / 1000)} s`)
      if (par > 0) rodadas.push({ lado, par, ...saida })
    }
  }
  const perfil = {}
  if (args.perfil) for (const lado of args.lados) perfil[lado] = await perfilDe(acao, { ...base, lado }, lados[lado], `${nome}-${paredes}-${lado}`)

  const medidas = c.juntar(rodadas, args.lados)
  c.imprimir(`${nome}, mapa de ${paredes} paredes`, medidas)
  const doLado = (lado, campo) => rodadas.filter((r) => r.lado === lado).map((r) => r[campo])
  const destino = c.gravar(nome, paredes, args.lados, {
    acao: nome,
    o_que: acao.oQue,
    gerado_em: new Date().toISOString(),
    lados: Object.fromEntries(args.lados.map((l) => [l, lados[l].marca])),
    mapa: { ...c.formaDoMapa(map), sha256 },
    rodadas_por_lado: args.pares,
    rodadas_de_aquecimento_fora_da_conta: 1,
    rodadas_refeitas_por_falha: falhas,
    p95: 'o valor da posição 95% das amostras; com poucas amostras (n) é a pior delas',
    maquina: { ...c.maquina(cpuAntes), placa: rodadas[0].placa, tela: '1920x1080', navegador_escondido: !args['com-janela'] },
    notas: Object.fromEntries(args.lados.map((l) => [l, Object.assign({}, ...doLado(l, 'notas'))])),
    erros_de_pagina: Object.fromEntries(args.lados.map((l) => [l, doLado(l, 'erros').flat().length])),
    medidas,
    ...(args.perfil ? { perfil } : {}),
  })
  console.log(`[medir] gravado em ${destino}`)
}

async function main() {
  const acao = ACOES[args.acao]
  if (acao === undefined) throw new Error(`diga --acao com uma destas: ${Object.keys(ACOES).join(', ')}`)
  if (args.lados.length === 0 || args.lados.some((l) => !c.LADOS.includes(l))) throw new Error('--lados aceita antes e depois')
  if (args.pares < 1) throw new Error('--pares pede pelo menos 1')
  args.lados = c.LADOS.filter((l) => args.lados.includes(l))
  const lados = Object.fromEntries(args.lados.map((l) => [l, c.ladoPronto(l)]))
  const cpuAntes = await c.exigirMaquinaCalma(args['mesmo-assim'])
  const servidores = []
  let falhou = false
  try {
    for (const l of args.lados) servidores.push(await servir(lados[l].dist, PORTAS[l]))
    for (const paredes of args.mapas.length > 0 ? args.mapas.map(Number) : acao.mapas) {
      try {
        await medirNoMapa(args.acao, acao, paredes, lados, cpuAntes)
      } catch (erro) {
        falhou = true
        console.error(`[medir] ${args.acao} no mapa de ${paredes} paredes não terminou: ${erro.message}`)
      }
    }
  } finally {
    for (const s of servidores) {
      s.closeAllConnections()
      s.close()
    }
  }
  if (falhou) process.exitCode = 1
}

main().catch((erro) => {
  console.error(`[medir] ${erro.message}`)
  process.exit(1)
})
