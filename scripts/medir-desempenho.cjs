#!/usr/bin/env node
/*
 * MEDIR DESEMPENHO — harness do mapa grande (27/10/2026).
 *
 * COMO RODAR (da raiz do repositório; uma suíte pesada por vez na máquina):
 *
 *   node scripts/medir-desempenho.cjs --mapa-real C:/caminho/mapa.json
 *   node scripts/medir-desempenho.cjs --conjunto rapido            # só o caso principal, sem perfil
 *   node scripts/medir-desempenho.cjs --so real-mt-1080,sint200-mt-1080
 *   node scripts/medir-desempenho.cjs --modo dev                   # vite de desenvolvimento (perfil legível)
 *   node scripts/medir-desempenho.cjs --sem-build                  # reaproveita o build anterior
 *   node scripts/medir-desempenho.cjs --sem-zonas                  # não põe as 6 zonas ocultas na cópia do mapa real (nem roda os cenários delas)
 *   node scripts/medir-desempenho.cjs --gravar docs/desempenho/linha-de-base-AAAA-MM-DD.json
 *   node scripts/medir-desempenho.cjs --so ... --limites docs/desempenho/limites.json   # reprova (código 1) fora dos limites
 *   node scripts/medir-desempenho.cjs --conjunto rotina --gravar docs/desempenho/rotina-r03/medida.json
 *       # R0.3 da rotina de NPC (client/desempenho/peso-da-rotina.spec.ts): prints, folha de contato e RELATORIO.md
 *       # ao lado do JSON; `LAB_ROTINA_JANELA_S=10` encurta as 3 janelas de 60 s para depurar.
 *
 * VARIÁVEIS: `LAB_DES_DIST` = pasta do build (padrão %TEMP%/labirinto-desempenho/dist;
 * duas fatias medindo em fila não pisam no build uma da outra). `LAB_DES_FOTOS` = pasta das
 * fotos de referência (modo foto do spec: só fotos, sem cenários; `LAB_DES_ATUALIZAR_FOTOS=1` grava).
 *
 * O QUE FAZ:
 *   1. build de produção do client com a sonda (`VITE_LAB_SONDA=1`, ver
 *      client/src/lib/sondaDeDesempenho.ts), sem minificar e com sourcemap
 *      (nomes legíveis no perfil; o modo é produção: React de produção, sem os
 *      ramos de desenvolvimento), numa pasta temporária fora do repositório;
 *   2. `playwright test -c playwright.desempenho.config.ts`, que sobe o
 *      `vite preview` desse build e roda client/desempenho/mapa-grande.spec.ts
 *      com os casos escolhidos;
 *   3. junta as linhas JSON dos casos, imprime a tabela e, com `--gravar`,
 *      escreve o JSON consolidado.
 *
 * O MAPA REAL nunca entra no repositório (conteúdo do usuário, repo público):
 * vem por `--mapa-real` ou `LAB_DES_MAPA_REAL`. Sem ele os casos `real-*` são
 * pulados e os sintéticos rodam.
 */
'use strict'
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..')
const CLIENT = path.join(RAIZ, 'client')
const TEMP = path.join(os.tmpdir(), 'labirinto-desempenho')

const FULLHD = { largura: 1920, altura: 1080, dpr: 1 }
const QHD_150 = { largura: 2560, altura: 1440, dpr: 1.5 }

/** Os casos. `perfil` liga o perfil de CPU (segunda passada de cada cenário). */
const CASOS = [
  { id: 'real-mt-1080', mapa: 'real', obra: 'meio-termo', tela: FULLHD, perfil: true, fases: 'mesa' },
  { id: 'real-linhas-1080', mapa: 'real', obra: 'linhas', tela: FULLHD, perfil: false, fases: 'mesa' },
  { id: 'real-mt-1440-dpr15', mapa: 'real', obra: 'meio-termo', tela: QHD_150, perfil: false, fases: 'mesa' },
  { id: 'real-linhas-1440-dpr15', mapa: 'real', obra: 'linhas', tela: QHD_150, perfil: false, fases: 'mesa' },
  { id: 'sint200-mt-1440-dpr15', mapa: 'sintetico', lado: 200, obra: 'meio-termo', tela: QHD_150, perfil: false, fases: 'mesa' },
  { id: 'sint200-linhas-1440-dpr15', mapa: 'sintetico', lado: 200, obra: 'linhas', tela: QHD_150, perfil: false, fases: 'mesa' },
  { id: 'sint200-mt-1080', mapa: 'sintetico', lado: 200, obra: 'meio-termo', tela: FULLHD, perfil: false, fases: 'mesa' },
  { id: 'sint200-linhas-1440-dpr15', mapa: 'sintetico', lado: 200, obra: 'linhas', tela: QHD_150, perfil: false, fases: 'mesa' },
  { id: 'sint200-linhas-1080', mapa: 'sintetico', lado: 200, obra: 'linhas', tela: FULLHD, perfil: false, fases: 'mesa' },
  { id: 'sint100-mt-1080', mapa: 'sintetico', lado: 100, obra: 'meio-termo', tela: FULLHD, perfil: false, fases: 'mesa' },
  { id: 'sint50-mt-1080', mapa: 'sintetico', lado: 50, obra: 'meio-termo', tela: FULLHD, perfil: false, fases: 'mesa' },
  // R0.3 da rotina de NPC (client/desempenho/peso-da-rotina.spec.ts): 80 figurantes, 30 fichas com vida, 5 jogadoras.
  { id: 'rotina-80-30-5', mapa: 'rotina', cenas: 1, tela: FULLHD, perfil: false, fases: 'mesa' },
  { id: 'rotina-80-30-5-2cenas', mapa: 'rotina', cenas: 2, tela: FULLHD, perfil: false, fases: 'mesa' },
]
const CONJUNTOS = {
  'linha-de-base': CASOS.filter((c) => c.mapa !== 'rotina').map((c) => c.id),
  rapido: ['real-mt-1080'],
  rotina: ['rotina-80-30-5', 'rotina-80-30-5-2cenas'],
}

function lerArgs(argv) {
  const out = { modo: 'prod', conjunto: 'linha-de-base', so: null, semBuild: false, gravar: null, mapaReal: process.env.LAB_DES_MAPA_REAL || '', semPerfil: false, limites: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--modo') out.modo = argv[++i]
    else if (a === '--conjunto') out.conjunto = argv[++i]
    else if (a === '--so') out.so = argv[++i].split(',')
    else if (a === '--sem-build') out.semBuild = true
    else if (a === '--sem-perfil') out.semPerfil = true
    else if (a === '--com-perfil') out.comPerfil = true
    else if (a === '--sem-zonas') process.env.LAB_DES_SEM_ZONAS = '1'
    else if (a === '--janela') process.env.LAB_DES_JANELA = '1'
    else if (a === '--gravar') out.gravar = argv[++i]
    else if (a === '--mapa-real') out.mapaReal = argv[++i]
    else if (a === '--limites') out.limites = argv[++i]
    else if (a === '--help' || a === '-h') {
      console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0])
      process.exit(0)
    } else throw new Error(`argumento desconhecido: ${a}`)
  }
  return out
}

/**
 * O Chromium que a máquina já tem (`LAB_NAVEGADOR`, como no playwright.config.ts).
 * Sem a variável, o `chromium-*` mais novo de %LOCALAPPDATA%/ms-playwright: a
 * revisão exata deste Playwright pode não estar baixada, e baixar pede autorização.
 */
function navegadorDaMaquina() {
  if (process.env.LAB_NAVEGADOR) return process.env.LAB_NAVEGADOR
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (!fs.existsSync(base)) return ''
  const revisoes = fs
    .readdirSync(base)
    .filter((n) => /^chromium-\d+$/.test(n))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const r of revisoes) {
    const exe = path.join(base, r, 'chrome-win64', 'chrome.exe')
    if (fs.existsSync(exe)) return exe
  }
  return ''
}

function rodar(cmd, args, opcoes) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: true, ...opcoes })
  return r.status ?? 1
}

function main() {
  const args = lerArgs(process.argv.slice(2))
  const ids = args.so ?? CONJUNTOS[args.conjunto]
  if (ids === undefined) throw new Error(`conjunto desconhecido: ${args.conjunto}`)
  const casos = CASOS.filter((c) => ids.includes(c.id)).map((c) => (args.semPerfil ? { ...c, perfil: false } : args.comPerfil ? { ...c, perfil: true } : c))
  if (casos.length === 0) throw new Error(`nenhum caso com os ids ${ids.join(',')}`)
  fs.mkdirSync(TEMP, { recursive: true })
  const dist = process.env.LAB_DES_DIST || path.join(TEMP, 'dist')

  if (args.modo === 'prod' && !args.semBuild) {
    console.log(`[medir] build de produção com a sonda -> ${dist}`)
    const status = rodar('npx', ['vite', 'build', '--outDir', `"${dist}"`, '--emptyOutDir', '--sourcemap', '--minify', 'false', '--logLevel', 'warn'], { cwd: CLIENT, env: { ...process.env, VITE_LAB_SONDA: '1' } })
    if (status !== 0) process.exit(status)
  }

  const saida = path.join(TEMP, `casos-${Date.now()}.jsonl`)
  // Prints e folha de contato da rotina: ao lado do JSON gravado (ou na pasta padrão do R0.3).
  const provasDaRotina = args.gravar ? path.dirname(path.resolve(RAIZ, args.gravar)) : path.join(RAIZ, 'docs', 'desempenho', 'rotina-r03')
  console.log(`[medir] ${casos.length} caso(s): ${casos.map((c) => c.id).join(', ')}`)
  const status = rodar('npx', ['playwright', 'test', '-c', 'playwright.desempenho.config.ts'], {
    cwd: CLIENT,
    env: { ...process.env, LAB_NAVEGADOR: navegadorDaMaquina(), LAB_DES_MODO: args.modo, LAB_DES_DIST: dist, LAB_DES_CASOS: JSON.stringify(casos), LAB_DES_SAIDA: saida, LAB_DES_MAPA_REAL: args.mapaReal, LAB_ROTINA_PROVAS: provasDaRotina },
  })
  const linhas = fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
  for (const r of linhas) {
    console.log(`\n== ${r.caso.id}  (${r.mapa.lado}, ${r.gpu})`)
    console.log(`abrir mestre: ${JSON.stringify(r.abrir_mestre)}`)
    if (r.abrir_jogador) console.log(`abrir jogador: ${JSON.stringify(r.abrir_jogador)}`)
    for (const c of r.cenarios) console.log(`${c.papel.padEnd(8)} ${c.cenario.padEnd(46)} fps ${String(c.fps).padStart(5)}  p95 ${String(c.quadro_p95_ms).padStart(6)} ms  longa max ${String(c.longas_max_ms).padStart(6)} ms  cpu ${String(c.cpu_ms_por_s).padStart(6)} ms/s`)
    if (r.rotina) for (const m of r.rotina.metas) console.log(`${m.passou ? 'PASSA  ' : 'REPROVA'} ${m.meta}: ${m.valor}`)
  }
  if (args.gravar) {
    const destino = path.resolve(RAIZ, args.gravar)
    fs.mkdirSync(path.dirname(destino), { recursive: true })
    fs.writeFileSync(destino, `${JSON.stringify({ gerado_em: new Date().toISOString(), modo: args.modo, build: args.modo === 'prod' ? 'vite build, VITE_LAB_SONDA=1, --minify false, --sourcemap' : 'vite dev', casos: linhas }, null, 1)}\n`)
    console.log(`\n[medir] gravado em ${destino}`)
    const daRotina = linhas.filter((r) => r.rotina)
    if (daRotina.length > 0) {
      const relatorio = path.join(path.dirname(destino), 'RELATORIO.md')
      fs.writeFileSync(relatorio, relatorioDaRotina(daRotina, path.basename(destino)))
      console.log(`[medir] relatório da rotina em ${relatorio}`)
    }
  }
  if (args.limites) {
    const reprovas = conferirLimites(JSON.parse(fs.readFileSync(path.resolve(RAIZ, args.limites), 'utf8')), linhas)
    console.log(`\n[medir] limites (${args.limites}): ${reprovas.length === 0 ? 'PASSOU' : `REPROVOU em ${reprovas.length}`}`)
    for (const r of reprovas) console.log(`  REPROVA ${r}`)
    if (reprovas.length > 0) process.exit(1)
  }
  process.exit(status)
}

/**
 * O RELATÓRIO HUMANO DA ROTINA (R0.3): o resumo do JSON gravado, meta por meta, com os prints e a folha de contato.
 * Sai ao lado do JSON (`RELATORIO.md`). Os números são os do JSON; nada é medido aqui.
 */
function relatorioDaRotina(linhas, nomeDoJson) {
  const ms = (v) => (v === undefined || v === null ? '-' : `${v} ms`)
  const kb = (v) => (v === undefined || v === null ? '-' : `${(v / 1024).toFixed(2)} KB`)
  const navegador = linhas[0].rotina.navegador
  const saida = [
    '# Peso da rotina de NPC (R0.3): a medida',
    '',
    `Gerado de \`${nomeDoJson}\` por \`scripts/medir-desempenho.cjs\` em ${new Date().toISOString().slice(0, 16).replace('T', ' ')}. Build de produção com a sonda.`,
    `Navegador: ${navegador.executavel} (${navegador.versao}); GPU: ${navegador.gpu}. **Nota:** ${navegador.nota}.`,
    '',
  ]
  for (const r of linhas) {
    const ro = r.rotina
    saida.push(`## ${r.caso.id}: ${ro.passou ? 'PASSOU' : 'REPROVOU'}`, '')
    if (r.modo_do_navegador) saida.push(`- Navegador ${r.modo_do_navegador} (\`LAB_DES_JANELA=1\` abre com janela).`)
    saida.push(`- Mesa: ${r.mapa.cenas} cena(s) de ${r.mapa.lado} casas, ${r.mapa.salas} salas, ${r.mapa.gente} figurantes e 30 fichas com vida por cena, névoa por ficha${r.mapa.pocas ? `, ${r.mapa.luzes} luzes com ritmo e ${r.mapa.pocas} poças de líquido` : ` e ${r.mapa.luzes} luzes com ritmo`}; 5 jogadoras andando por robô (reação de ~250 ms, semente fixa).`)
    if (ro.pocas && r.mapa.pocas) {
      const desenhadas = (lista) => lista.map((t) => `${t.nome} ${t.desenhadas ?? '-'}`).join(', ')
      saida.push(`- Poças desenhadas por tela (\`data-pocas\`; a jogadora só recebe as que conhece): ao começar ${desenhadas(ro.pocas.ao_comecar)}; ao fim ${desenhadas(ro.pocas.ao_fim)}.`)
    }
    saida.push(`- ${ro.janelas.length} janelas de ${ro.janela_s} s; o tiro no pátio abre a 2ª, e os ${ro.pico_s} s do pico saem à parte.`)
    saida.push(`- Telas medidas: ${ro.telas.map((t) => `${t.nome} ${t.resolucao} (dpr ${t.dpr}), zoom ${t.zoom} (casa de ${t.casa_px} px), ${t.figurantes_na_tela} figurantes na tela ao começar`).join('; ')}. O zoom da jogadora é de prova, mais afastado que o jogo.`)
    saida.push(`- Tique da vida no mestre: p95 por janela ${ro.tique_p95_por_janela_ms.map(ms).join(', ')}; máximo ${ms(ro.tique_max_ms)} (p95 acima de 8 ms é o gatilho do Worker: ${ro.tique_acima_do_gatilho_do_worker ? 'PASSOU DO GATILHO' : 'abaixo'}).`)
    saida.push(`- Porta aberta pelo mestre até a jogadora: p95 ${ms(ro.porta.latencia_ms.p95)}, máximo ${ms(ro.porta.latencia_ms.max)} (${ro.porta.latencia_ms.n} chegadas).`)
    if (ro.pico) saida.push(`- Pico: ouviram o tiro ${ro.pico.tiros.map((t) => `${t.gente} figurantes e ${t.fichas} fichas (${t.cena})`).join('; ')}; a conta de quem ouviu levou ${ms(ro.pico.ouvir_ms.max)}.`)
    if (ro.reconectou.length > 0) saida.push(`- Reconectaram no meio (os envios delas depois disso não foram contados): ${ro.reconectou.join(', ')}.`)
    if (r.erros_de_pagina.length > 0) saida.push(`- Erros de página: ${r.erros_de_pagina.join(' | ')}`)
    saida.push('', 'O p95 do quadro fica preso no vsync (16,7 ms); o p99 e as tarefas longas por minuto mostram os soluços. "Cones e avisos" é o pedaço do desenho da vida gasto nos cones, nas marcas e nas ondas; "marcas / ondas" é quantas chegaram e foram desenhadas desde a abertura da página.', '', '| Trecho | Tela | fps | quadro p50 / p95 / p99 | maior tarefa | tarefas >= 50 ms (por min) | figurantes na tela (mín / média) | desenho da vida p95 / máx | cones e avisos p95 / máx | marcas / ondas |', '|---|---|---|---|---|---|---|---|---|---|')
    const trechos = [...ro.janelas.map((j) => [`janela ${j.janela}`, j]), ...(ro.pico ? [[`pico ${ro.pico.segundos} s`, ro.pico]] : [])]
    for (const [rotulo, j] of trechos) {
      for (const t of j.telas) {
        const naTela = t.figurantes_na_tela && typeof t.figurantes_na_tela === 'object' ? `${t.figurantes_na_tela_min} / ${t.figurantes_na_tela.media}` : '-'
        const avisos = t.desenho_dos_cones_e_avisos_ms
        saida.push(`| ${rotulo} | ${t.nome} | ${t.fps} | ${ms(t.quadro_p50_ms)} / ${ms(t.quadro_p95_ms)} / ${ms(t.quadro_p99_ms)} | ${ms(t.longas_max_ms)} | ${t.longas_n} (${t.longas_por_min ?? '-'}) | ${naTela} | ${ms(t.desenho_da_vida_ms.p95)} / ${ms(t.desenho_da_vida_ms.max)} | ${avisos ? `${ms(avisos.p95)} / ${ms(avisos.max)}` : '-'} | ${t.marcas_desenhadas ?? '-'} / ${t.ondas_desenhadas ?? '-'} |`)
      }
    }
    saida.push('', 'Envios: o "envio com vida" é a mensagem inteira que leva o campo `vida` (a meta de 1,5 KB é sobre ela); "só a vida" é o campo sozinho. "Na chegada" conta no repasse da LAN de mentira (relógio do Node); "na saída" conta no carimbo do mestre (`Date.now()` quando a mensagem sai), que é a meta. "Partes nos maiores" são os campos que mais pesam nos 5% maiores envios com vida (JSON cru).', '')
    saida.push('| Trecho | Jogadora | cena | envios com vida no pior segundo (chegada / saída) | segundos acima de 5 (saída) | envios (todos) no pior segundo | envio com vida, gzip médio / p95 / máx | só a vida, gzip p95 | maior envio (gzip) | partes nos maiores | figurantes novos por segundo |', '|---|---|---|---|---|---|---|---|---|---|---|')
    for (const [rotulo, j] of trechos) {
      for (const e of j.envios) saida.push(`| ${rotulo} | ${e.jogadora} | ${e.cena} | ${e.vida_por_segundo_max} / ${e.vida_na_saida_por_segundo_max ?? '-'} | ${e.segundos_acima_da_meta_na_saida ?? '-'} | ${e.envios_por_segundo_max ?? '-'} | ${kb(e.vida_gzip_bytes.media)} / ${kb(e.vida_gzip_bytes.p95)} / ${kb(e.vida_gzip_bytes.max)} | ${kb(e.vida_campo_gzip_bytes ? e.vida_campo_gzip_bytes.p95 : null)} | ${kb(e.maior_envio_gzip_bytes)} | ${e.partes_nos_maiores_bytes ? Object.entries(e.partes_nos_maiores_bytes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)} KB`).join(', ') : '-'} | ${rotulo.startsWith('pico') ? e.novos_por_segundo.join(' ') : '-'} |`)
    }
    saida.push('', '| Trecho | tique p95 / máx | cones p95 / máx |', '|---|---|---|')
    for (const [rotulo, j] of trechos) saida.push(`| ${rotulo} | ${ms(j.tique_ms.p95)} / ${ms(j.tique_ms.max)} | ${ms(j.cones_ms.p95)} / ${ms(j.cones_ms.max)} |`)
    if (Array.isArray(ro.repasse)) saida.push('', `Atraso do repasse (chegada no Node menos saída no mestre, envios com vida): ${ro.repasse.map((x) => `${x.jogadora} p50 ${ms(x.atraso_ms.p50)} / p95 ${ms(x.atraso_ms.p95)} / máx ${ms(x.atraso_ms.max)} (${x.saidas} saídas, ${x.chegadas} chegadas)`).join('; ')}.`)
    saida.push('', '**Metas**', '')
    for (const m of ro.metas) saida.push(`- ${m.passou ? 'PASSA' : '**REPROVA**'}: ${m.meta} (${m.valor})`)
    saida.push('', `Prints (depois de cada janela, do mestre e da 1ª jogadora medida): ${ro.janelas.flatMap((j) => Object.values(j.prints).map((p) => `[${p}](${p})`)).join(', ')}.`)
    if (ro.folha) saida.push(ro.folha.arquivo ? `Folha de contato do balanço ao andar: [${ro.folha.arquivo}](${ro.folha.arquivo}), zoom ${ro.folha.zoom} (casa de ${ro.folha.casa_px} px), recortes em ${ro.folha.tempos_ms.join(', ')} ms.` : `Folha de contato: ${ro.folha.erro}.`)
    saida.push('')
  }
  return `${saida.join('\n')}\n`
}

/**
 * Confere o resultado com os limites (`docs/desempenho/limites.json`). Cada regra:
 * `{ casos: [ids], cenarios: [nomes], papeis: [papeis], fps_min, p95_max_ms }` sobre os
 * cenários, ou `{ casos, gpu: [chaves do registro], mb_max, lado_max_px }` sobre a memória
 * de textura, ou `{ casos, filtro: [chaves do registro], passadas_max }` sobre as passadas
 * de filtro por quadro (`passadasDeFiltro` do spec). Nos cenários também `longas_max_ms`
 * (maior tarefa longa). Caso pedido que não rodou, cenário que faltou ou campo ausente
 * REPROVA: limite que não mede nada não protege nada.
 */
function conferirLimites(limites, linhas) {
  const reprovas = []
  const porCaso = new Map(linhas.map((r) => [r.caso.id, r]))
  for (const regra of limites.regras) {
    for (const id of regra.casos) {
      const r = porCaso.get(id)
      if (r === undefined) {
        reprovas.push(`${id}: o caso não rodou (mapa real ausente?) [${regra.nome}]`)
        continue
      }
      if (regra.filtro) {
        for (const chave of regra.filtro) {
          const f = r[chave]
          if (!f) reprovas.push(`${id} ${chave}: sem medida [${regra.nome}]`)
          else {
            if (regra.passadas_max !== undefined && f.passadas_por_quadro > regra.passadas_max) reprovas.push(`${id} ${chave}: ${f.passadas_por_quadro} passadas de filtro por quadro > ${regra.passadas_max} [${regra.nome}]`)
            if (regra.area_max_mpx !== undefined && f.megapixels_de_area_por_quadro > regra.area_max_mpx) reprovas.push(`${id} ${chave}: ${f.megapixels_de_area_por_quadro} Mpx de filtro por quadro > ${regra.area_max_mpx} [${regra.nome}]`)
          }
        }
        continue
      }
      if (regra.gpu) {
        for (const chave of regra.gpu) {
          const g = r[chave]
          if (!g) {
            reprovas.push(`${id} ${chave}: sem medida [${regra.nome}]`)
            continue
          }
          if (regra.mb_max !== undefined && g.mb_rgba > regra.mb_max) reprovas.push(`${id} ${chave}: ${g.mb_rgba} MB > ${regra.mb_max} [${regra.nome}]`)
          const lado = Math.max(0, ...(g.maiores ?? []).map((d) => Math.max(...d.split(' ')[0].split('x').map(Number))))
          if (regra.lado_max_px !== undefined && lado > regra.lado_max_px) reprovas.push(`${id} ${chave}: textura de ${lado} px > ${regra.lado_max_px} [${regra.nome}]`)
        }
        continue
      }
      for (const nome of regra.cenarios) {
        for (const papel of regra.papeis) {
          const c = (r.cenarios ?? []).find((x) => x.cenario === nome && x.papel === papel)
          if (c === undefined) {
            reprovas.push(`${id} ${papel} ${nome}: cenário não mediu [${regra.nome}]`)
            continue
          }
          if (regra.fps_min !== undefined && c.fps < regra.fps_min) reprovas.push(`${id} ${papel} ${nome}: ${c.fps} fps < ${regra.fps_min} [${regra.nome}]`)
          if (regra.p95_max_ms !== undefined && c.quadro_p95_ms > regra.p95_max_ms) reprovas.push(`${id} ${papel} ${nome}: p95 ${c.quadro_p95_ms} ms > ${regra.p95_max_ms} [${regra.nome}]`)
          if (regra.longas_max_ms !== undefined && c.longas_max_ms >= regra.longas_max_ms) reprovas.push(`${id} ${papel} ${nome}: tarefa longa de ${c.longas_max_ms} ms >= ${regra.longas_max_ms} [${regra.nome}]`)
        }
      }
    }
  }
  return reprovas
}

main()
