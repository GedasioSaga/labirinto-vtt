/**
 * As provas do aceite da T1 sobre os arquivos gravados em docs/design/esgoto-grande/grande/.
 * Só roda com LAB_PROVAR_ESGOTO=1 (sem ela, pula). O teste de caminhos é só Node; o de abrir e
 * medir usa o mestre e a jogadora de mentira (lanDeMentira) e a sonda lab-quadro (VITE_LAB_SONDA=1).
 *
 *   cd client; $env:LAB_PROVAR_ESGOTO='1'; npx playwright test e2e/esgoto/provar-esgoto.spec.ts -g caminhos
 */
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deserializeMap } from '../../src/lib/mapFile'
import { conferirAgua, descreverAguas } from './agua-faz-sentido'
import { fatiaDeslocada } from './base'
import { MUDANCAS } from './busca'
import { alcanceDe, contarPalavras, eixoComPecas, ENGRENAGENS_DA_ETAPA, listasVoltam, PARTE_1, PARTE_2, pontoDe, pontosDasEngrenagens, pontosDasValvulas, TETO_DO_MAPA, TETO_POR_PINO } from './provasDaT1b'
import { alavancasVoltam, analisar, CENARIOS, caminhosSeparados, grafoDeSalas, pontosPorSala, salasCaras, tabelaDeAlcance, type Estado } from './provas'
import { ligacoesAMao, LINHA_LESTE, LINHA_OESTE, lugaresDePista, provarLinha, rochaNaCaixa } from './provasDaT2'
import { colaIncompleta, LINHA_NORTE, LINHA_SUL, LINHAS_DO_ESGOTO, nomesProibidos, PARTE_2_T3, PECAS_DA_T3, PISTAS_DO_PORTICO, PORTAS_DA_T3, provarFinal, provarPortico } from './provasDaT3'
import { contarT3c, META_DE_FECHADURAS, META_DE_PUZZLES, voltasDaT3c } from './provasDaT3c'
import { TITULOS_DA_COLA_DA_T3D } from './pecasDaT3d'
import { contarT3d, maosPorSetor, META_DE_DESAFIOS, META_DE_SELOS, provarT3d, TETO_DE_MAOS } from './provasDaT3d'
import { rotaDoTri } from './rota'
import { CODIGO_DO_COFRE } from './t2'
import { calcularPiso, duracao, maosDoMapa, tabelaDasMaos, tabelaDoPiso } from './piso-de-tempo'
import { estadosDoArquivo } from '../../src/lib/estadoDoMundo'
import { lerCronometrosGuardados } from '../../src/regras/cronometro'
import { provarT3b, provarTrava } from './provasDaT3b'
import { provarT3b2 } from './provasDaT3b2'

const AQUI = dirname(fileURLToPath(import.meta.url))
const PASTA = resolve(AQUI, '../../../docs/design/esgoto-grande')
const ler = (caminho: string): string => readFileSync(resolve(PASTA, caminho), 'utf8')
const SETORES_NOVOS = ['m-', 'n-', 'o-', 'e-', 'r-']

// Aceite do dono (19/12/2026): toda água tem origem e destino, atravessa parede só por abertura, comporta
// atravessada no canal, nada em ciclo fechado, cascata só caindo num canal. Falha se achar qualquer erro.
test('a água faz sentido (origem, destino, abertura, comporta, cascata)', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  const mapa = deserializeMap(ler('grande/map.json'))
  const achados = conferirAgua(mapa)
  for (const l of descreverAguas(mapa)) console.log(`[agua] ${l}`)
  for (const a of achados) console.log(`[agua] ERRO ${a.regra} | ${a.id} | (${a.x}, ${a.y}) | ${a.texto}`)
  expect(achados).toEqual([])
})

test('caminhos, rota curta, densidade, alavancas e regressão (b, c, d, e, k)', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(20 * 60_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados
  const a = analisar(mapa, estados)
  const nomeDe = (s: number): string => a.grade.salas[s]?.nome ?? '?'
  const idx = (id: string): number => a.grade.salas.findIndex((s) => s.id === id)

  // (k) a fatia de hoje, só deslocada, e o mapa novo, pelos mesmos cenários
  const base = analisar(fatiaDeslocada(ler('fatia/map.json')), [])
  const CALIBRAR: Record<string, string[]> = { nada: [], 'só Válvula de B': ['valvulaB'], 'só porta de ferro': ['portaDeFerro'], 'só chave da grade': ['chave'], 'só comporta-mestra': ['comportaMestra'], 'só Grande Comporta (leito)': ['grandeComporta'], 'Grande Comporta + comporta-mestra': ['grandeComporta', 'comportaMestra'], 'chave + desvio + comporta-mestra': ['chave', 'desvio', 'comportaMestra'], 'porta de ferro + desvio + comporta-mestra': ['portaDeFerro', 'desvio', 'comportaMestra'], 'Válvula de B + desvio': ['valvulaB', 'desvio'] }
  const antes = tabelaDeAlcance(base, 'fatia deslocada (antes)', CALIBRAR)
  const agora = tabelaDeAlcance(a, 'grande', CENARIOS)
  const semAtalhos = tabelaDeAlcance(a, 'grande sem os atalhos novos', CALIBRAR, [], (s) => SETORES_NOVOS.some((p) => a.grade.salas[s]?.id.startsWith(p)))

  // (b) começo: nem roda nem Tri
  expect.soft(agora.nada.Tri, 'sem mexer em nada, o Tri não é alcançável').toBe(-1)
  expect.soft(agora.nada.roda, 'sem mexer em nada, a roda não é alcançável').toBe(-1)
  // a roda não sai sem o cofre, e não chega sem passar pelo Mercado
  expect.soft(agora['porta de ferro + cofre'].roda).toBeGreaterThan(0)
  for (const c of ['só porta de ferro', 'só chave da grade', 'só Válvula de B']) expect.soft(agora[c].roda, `${c}: cofre fechado, roda inalcançável`).toBe(-1)
  const salasDoMercado = a.grade.salas.map((s, i) => (s.id.startsWith('m-') ? i : -1)).filter((i) => i >= 0)
  // com tudo aberto, mas sem poder pisar no Mercado (só o cofre fica de fora da proibição, para ver se há outra porta)
  const rodaSemMercado = a.rodar(CENARIOS.tudo, [], (s) => salasDoMercado.includes(s) && a.grade.salas[s].id !== 'm-cofre').dist[a.alvos.roda] >= 0
  console.log(`[b] com tudo aberto mas sem entrar no Mercado, a roda é alcançável? ${rodaSemMercado ? 'SIM (falha)' : 'não'}`)
  expect.soft(rodaSemMercado).toBe(false)

  // (b) tudo resolvido: todas as salas, caminhos separados, ligações por setor, becos
  const tudo = a.rodar(CENARIOS.tudo)
  const alcancadas = new Set<number>()
  tudo.dist.forEach((d, c) => d >= 0 && alcancadas.add(a.grade.salaDaCasa[c]))
  const faltam = a.grade.salas.filter((_, i) => !alcancadas.has(i)).map((s) => s.nome)
  console.log(`[b] tudo resolvido: ${alcancadas.size}/${a.grade.salas.length} salas; faltam: ${faltam.join(', ') || 'nenhuma'}`)
  expect.soft(faltam).toEqual([])
  const g = grafoDeSalas(a.grade, tudo.adj)
  const hub = idx('h-juncao')
  const chegadas: Record<string, number> = { roda: idx('m-anel'), Tri: idx('d-bolsao'), 'portão do Castelo': idx('n-portao-castelo') }
  for (const [alvo, s] of Object.entries(chegadas)) {
    const n = caminhosSeparados(g, hub, s)
    console.log(`[b] caminhos separados hub -> ${nomeDe(s)} (${alvo}): ${n}`)
    expect.soft(n, alvo).toBeGreaterThanOrEqual(2)
  }
  for (const prefixo of SETORES_NOVOS) {
    const ligacoes = new Set<string>()
    g.forEach((vs, s) => vs.forEach((t) => {
      const a1 = a.grade.salas[s].id.startsWith(prefixo)
      const b1 = a.grade.salas[t].id.startsWith(prefixo)
      if (a1 && !b1) ligacoes.add(`${a.grade.salas[s].id}->${a.grade.salas[t].id}`)
    }))
    console.log(`[b] ligações do setor ${prefixo}: ${ligacoes.size}: ${[...ligacoes].join(', ')}`)
    expect.soft(ligacoes.size).toBeGreaterThanOrEqual(3)
  }
  const vizinhos = (s: number): Set<number> => new Set([...g[s], ...g.flatMap((vs, t) => (vs.has(s) ? [t] : []))])
  const becos = a.grade.salas.map((s, i) => ({ s, n: vizinhos(i).size })).filter((x) => x.n === 1)
  console.log(`[b] salas com 1 entrada (tudo resolvido): ${becos.map((x) => x.s.id).join(', ')}`)

  // (c) refeito na ponta A2 da T1b (20/12): a ROTA REAL de quem joga, não a força bruta da T1 (que ignorava as
  // engrenagens). Da escada, as engrenagens da Parte 1 e a roda na ordem da mais perto, o eixo, a partida, a Grande
  // Comporta, as Linhas Oeste e Leste elo por elo (T2), as outras válvulas das trancas, a comporta-mestra e o Tri;
  // salas caras pela régua do plano 10 (`rota.ts`).
  const caras = salasCaras(mapa, a.grade)
  // T3: as 4 linhas e as 3 placas do pórtico (a rota de 2 linhas parava nas válvulas da Sul e da Norte).
  const rota = rotaDoTri(mapa, estados, ENGRENAGENS_DA_ETAPA, PARTE_1, PARTE_2_T3, LINHAS_DO_ESGOTO, PISTAS_DO_PORTICO)
  for (const p of rota.pernas) console.log(`[c] -> ${p.ate}: ${p.passos} passos; ${p.salas.map(nomeDe).join(' > ')}`)
  console.log(`[c] rota real: ${rota.falhou ?? 'completa'}; ${rota.passos} passos, ${rota.salas.length} salas; caras ${rota.caras.length}: ${rota.caras.map(nomeDe).join(', ')}`)
  expect.soft(rota.falhou, 'a rota real chega ao Tri').toBeNull()
  expect.soft(rota.caras.length, '(c) 8 salas caras ou mais na rota real').toBeGreaterThanOrEqual(8)

  // (d) densidade
  const pontos = pontosPorSala(mapa, a.grade)
  const novas = a.grade.salas.map((s, i) => ({ ...s, i })).filter((s) => SETORES_NOVOS.some((p) => s.id.startsWith(p)))
  for (const prefixo of SETORES_NOVOS) {
    const doSetor = novas.filter((s) => s.id.startsWith(prefixo))
    const vazias = doSetor.filter((s) => pontos[s.i] === 0)
    console.log(`[d] setor ${prefixo}: ${doSetor.length} salas, ${vazias.length} sem nada (${Math.round((100 * vazias.length) / doSetor.length)}%): ${vazias.map((s) => s.id).join(', ')}; caras: ${doSetor.filter((s) => caras.has(s.i)).length}`)
    expect.soft(vazias.length / doSetor.length).toBeLessThanOrEqual(0.3)
  }
  const grandesPobres = novas.filter((s) => s.casas > 100 && pontos[s.i] < 2)
  console.log(`[d] salas novas > 100 casas: ${novas.filter((s) => s.casas > 100).map((s) => `${s.id} ${s.casas} casas ${pontos[s.i]} pontos`).join('; ')}`)
  expect.soft(grandesPobres.map((s) => s.id)).toEqual([])
  const piso = Array.from(a.grade.salaDaCasa).filter((s) => s >= 0).length
  const total = a.grade.largura * a.grade.altura
  // A zona construída: a faixa M+N, a caixa da fatia, as caixas da Fornalha (O) e das Eclusas (E) da T2 e a do Rio de
  // Baixo com a Obra Velha (R) da T3.
  const naZona = (x: number, y: number): boolean => y < 21 || (x >= 30 && x < 110 && y < 75) || (x >= 4 && x < 30 && y >= 24 && y < 68) || (x >= 110 && x < 136 && y >= 14 && y < 63) || (x >= 34 && x < 128 && y >= 75 && y < 93)
  let zona = 0
  let pisoNaZona = 0
  for (let c = 0; c < total; c += 1) {
    const x = c % a.grade.largura
    const y = Math.floor(c / a.grade.largura)
    if (!naZona(x, y)) continue
    zona += 1
    if (a.grade.salaDaCasa[c] >= 0) pisoNaZona += 1
  }
  console.log(`[d] piso ${piso} de ${total} casas: rocha ${((100 * (total - piso)) / total).toFixed(1)}% no mapa inteiro; na zona construída (faixa M+N 140x21, caixa da fatia 80x54 e as caixas O e E da T2 = ${zona} casas): piso ${pisoNaZona}, rocha ${((100 * (zona - pisoNaZona)) / zona).toFixed(1)}%`)
  const salasNovasAntigas = a.grade.salas.filter((s) => !SETORES_NOVOS.some((p) => s.id.startsWith(p)))
  console.log(`[d] salas: ${a.grade.salas.length} (fatia ${salasNovasAntigas.length}, novas ${novas.length}); caras no mapa: ${caras.size}`)

  // (e) alavancas e válvulas
  for (const linha of alavancasVoltam(mapa, estados)) console.log(`[e] ${linha}`)
  expect.soft(alavancasVoltam(mapa, estados).filter((l) => l.includes('NÃO'))).toEqual([])
  expect.soft(Object.keys(MUDANCAS).length).toBeGreaterThan(0)

  // (k) comparação
  for (const c of Object.keys(antes)) console.log(`[k] ${c}: antes ${JSON.stringify(antes[c])} agora ${JSON.stringify(agora[c] ?? {})} sem atalhos novos ${JSON.stringify(semAtalhos[c] ?? '-')}`)
})

// T1b (plano 10, seção 6): os aceites escritos antes da construção. Vermelho antes: sem `estado-esgoto`, sem as grades,
// sem o eixo e sem as engrenagens no arquivo, cada um falha.
test('T1b: válvulas atrás das grades, engrenagens, eixo, cofre e teto de palavras (p1 a p5)', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(600_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados
  const esgoto = estados.find((e) => e.id === 'estado-esgoto')
  console.log(`[T1b] estado Esgoto: ${JSON.stringify(esgoto ?? null)}`)
  expect(esgoto?.atual, 'o estado Esgoto nasce Parado').toBe('Parado')

  // (p1) Parte 1, Esgoto Parado: nenhuma válvula, todas as engrenagens da etapa.
  const valvulas1 = alcanceDe(mapa, estados, PARTE_1, pontosDasValvulas(mapa))
  const engrenagens1 = alcanceDe(mapa, estados, PARTE_1, pontosDasEngrenagens(mapa))
  console.log(`[p1] válvulas ${JSON.stringify(valvulas1)} | engrenagens ${JSON.stringify(engrenagens1)}`)
  expect.soft(Object.values(valvulas1).every((d) => d < 0), 'p1: nenhuma válvula alcançável no Parado').toBe(true)
  expect.soft(Object.values(engrenagens1).every((d) => d >= 0), 'p1: todas as engrenagens da etapa alcançáveis').toBe(true)

  // (p2) Parte 2 (eixo completo, partida): todas as válvulas.
  const valvulas2 = alcanceDe(mapa, estados, PARTE_2, pontosDasValvulas(mapa))
  console.log(`[p2] válvulas ${JSON.stringify(valvulas2)}`)
  expect.soft(Object.values(valvulas2).every((d) => d >= 0), 'p2: todas as válvulas alcançáveis no Funcionando').toBe(true)

  // (p3) O eixo: 6 peças resolvem, 5 não; e só ele abre a sala de partida.
  const com6 = eixoComPecas(mapa, 6)
  const com5 = eixoComPecas(mapa, 5)
  const partida = { alavanca: pontoDe(mapa, 'objeto', 'alavanca-de-partida') }
  const semEixo = alcanceDe(mapa, estados, PARTE_1, partida).alavanca
  const comEixo = alcanceDe(mapa, estados, [...PARTE_1, 'eixo'], partida).alavanca
  console.log(`[p3] eixo com 6: ${com6}; com 5: ${com5}; alavanca de partida sem o eixo ${semEixo}, com ${comEixo}`)
  expect.soft(com6 && !com5, 'p3: 6 resolvem, 5 não').toBe(true)
  expect.soft(semEixo < 0 && comEixo >= 0, 'p3: só o eixo abre a sala de partida').toBe(true)

  // (p4) O cofre na Parte 1: a G3 só com a senha, e o anel nasce em Baixa.
  const g3 = { g3: pontoDe(mapa, 'pino', 'engrenagem-3') }
  const semSenha = alcanceDe(mapa, estados, PARTE_1.filter((n) => n !== 'cofre'), g3).g3
  const comSenha = alcanceDe(mapa, estados, PARTE_1, g3).g3
  const anel = (mapa.aguas ?? []).find((a) => a.id === 'anel-do-capataz')?.nivel
  console.log(`[p4] anel ${anel ?? 'baixa'}; G3 sem a senha ${semSenha}, com ${comSenha}`)
  expect.soft(semSenha < 0 && comSenha >= 0 && anel === undefined, 'p4: cofre alcançável na Parte 1 só com a senha').toBe(true)

  // (p5) O teto de palavras.
  const palavras = contarPalavras(mapa)
  console.log(`[p5] ${mapa.pins.length} pinos, ${palavras.total} palavras no mapa (teto ${TETO_DO_MAPA}); acima de ${TETO_POR_PINO}: ${palavras.acima.join(', ') || 'nenhum'}`)
  expect.soft(palavras.acima, 'p5: nenhum pino acima do teto').toEqual([])
  expect.soft(palavras.total, 'p5: o mapa abaixo do teto').toBeLessThanOrEqual(TETO_DO_MAPA)

  // As listas de efeitos, tocadas 2 vezes, voltam.
  const listas = listasVoltam(mapa)
  for (const l of listas) console.log(`[e] ${l}`)
  expect.soft(listas.length, 'há listas de efeitos').toBeGreaterThan(0)
  expect.soft(listas.filter((l) => !l.endsWith('muda e volta')), 'toda lista muda e volta').toEqual([])
})

// T2 (plano 10, seção 6): os aceites escritos antes da construção. Vermelho antes: sem a Fornalha e as Eclusas no
// arquivo (as engrenagens 5 e 6, as válvulas das linhas e as placas do código), o primeiro expect já falha.
test('T2: Fornalha e Eclusas, G5 e G6, Linhas Oeste e Leste, código, pistas, ligações à mão e densidade', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(900_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados
  const pecas = ['engrenagem-5', 'engrenagem-6', 'placa-codigo-1', 'placa-codigo-2', ...[...LINHA_OESTE, ...LINHA_LESTE].map((e) => e.valvula)]
  const faltam = pecas.filter((id) => !mapa.pins.some((p) => p.id === id))
  console.log(`[T2] peças que faltam no arquivo: ${faltam.join(', ') || 'nenhuma'}`)
  expect(faltam, 'as peças da T2 no arquivo').toEqual([])

  // G5 e G6 na Parte 1, cada uma por 2 jeitos (e nenhuma sem um deles).
  const semG = PARTE_1.filter((n) => n !== 'g5' && n !== 'g6')
  const jeitos: Array<[string, string[]]> = [['engrenagem-5', ['g5', 'g5PelaCaldeira']], ['engrenagem-6', ['g6', 'g6PelasSecas']]]
  for (const [id, js] of jeitos) {
    const ponto = { g: pontoDe(mapa, 'pino', id) }
    const sem = alcanceDe(mapa, estados, semG, ponto).g
    const com = js.map((j) => alcanceDe(mapa, estados, [...semG, j], ponto).g)
    console.log(`[T2] ${id}: sem jeito ${sem}; ${js.map((j, i) => `${j} ${com[i]}`).join(', ')}`)
    expect.soft(sem < 0 && com.every((d) => d >= 0), `${id}: só por um dos 2 jeitos`).toBe(true)
  }

  // O código do cofre: as 2 placas alcançáveis na Parte 1 sem o cofre, e a porta pede o código delas.
  const placas = alcanceDe(mapa, estados, PARTE_1.filter((n) => n !== 'cofre'), { p1: pontoDe(mapa, 'pino', 'placa-codigo-1'), p2: pontoDe(mapa, 'pino', 'placa-codigo-2') })
  const fechadura = mapa.walls.find((w) => w.id === 'porta-m-10')?.door?.fechadura
  const textos = ['placa-codigo-1', 'placa-codigo-2'].map((id) => (mapa.pins.find((p) => p.id === id)?.description ?? '').replace(/[^0-9]/g, ''))
  console.log(`[T2] placas do código ${JSON.stringify(placas)}; dígitos ${textos.join(' + ')}; fechadura ${fechadura?.tipo}`)
  expect.soft(placas.p1 >= 0 && placas.p2 >= 0, 'as 2 placas na Parte 1').toBe(true)
  expect.soft(fechadura?.tipo === 'senha' ? fechadura.senha : null, 'o cofre pede o código das placas').toBe(textos.join(''))
  expect.soft(textos.join(''), 'o código do montador').toBe(CODIGO_DO_COFRE)

  // As Linhas Oeste e Leste, provadas por busca elo por elo.
  for (const [nome, elos, tranca] of [['Oeste', LINHA_OESTE, 'tranca-o'], ['Leste', LINHA_LESTE, 'tranca-e']] as const) {
    const r = provarLinha(mapa, estados, PARTE_1, PARTE_2, elos, tranca)
    for (const l of r.linhas) console.log(`[linha ${nome}] ${l}`)
    expect.soft(r.ok, `Linha ${nome}: elo por elo, e a tranca solta com a luz`).toBe(true)
  }

  // (c) a rota real com as 6 engrenagens e as 2 linhas: 14 salas caras ou mais (plano 08, a partir da T2).
  const a = analisar(mapa, estados)
  const nomeDe = (s: number): string => a.grade.salas[s]?.nome ?? '?'
  const rota = rotaDoTri(mapa, estados, ENGRENAGENS_DA_ETAPA, PARTE_1, PARTE_2_T3, LINHAS_DO_ESGOTO, PISTAS_DO_PORTICO)
  for (const p of rota.pernas) console.log(`[c T2] -> ${p.ate}: ${p.passos} passos`)
  console.log(`[c T2] rota real: ${rota.falhou ?? 'completa'}; ${rota.passos} passos, ${rota.salas.length} salas; caras ${rota.caras.length}: ${rota.caras.map(nomeDe).join(', ')}`)
  expect.soft(rota.falhou, 'a rota real chega ao Tri').toBeNull()
  expect.soft(rota.caras.length, '(c) 14 salas caras ou mais na rota real').toBeGreaterThanOrEqual(14)

  // (d) densidade dos setores O e E (plano 10): no máximo 10% de salas sem nada, toda sala > 40 casas com algo.
  const pontos = pontosPorSala(mapa, a.grade)
  for (const prefixo of ['o-', 'e-']) {
    const doSetor = a.grade.salas.map((s, i) => ({ ...s, i })).filter((s) => s.id.startsWith(prefixo))
    const vazias = doSetor.filter((s) => pontos[s.i] === 0).map((s) => s.id)
    const grandesVazias = doSetor.filter((s) => s.casas > 40 && pontos[s.i] === 0).map((s) => s.id)
    console.log(`[d T2] setor ${prefixo}: ${doSetor.length} salas; sem nada: ${vazias.join(', ') || 'nenhuma'}; ${doSetor.map((s) => `${s.id} ${s.casas}c ${pontos[s.i]}p`).join('; ')}`)
    expect.soft(vazias.length / Math.max(1, doSetor.length), `(d) ${prefixo}: no máximo 10% sem nada`).toBeLessThanOrEqual(0.1)
    expect.soft(grandesVazias, `(d) ${prefixo}: sala > 40 casas com algo`).toEqual([])
  }
  console.log(`[d T2] rocha na caixa O ${rochaNaCaixa(a.grade, 4, 24, 34, 68)}%, na caixa E ${rochaNaCaixa(a.grade, 106, 14, 136, 63)}%`)

  // (i) no máximo 2 ligações à mão por setor novo. T3b, rodada 2: o plano 10 (seção 6, aceite i) conta "até a T3b, 2 ou
  // menos por setor; depois dela, 4 ou menos no mapa todo", e a T3b conta em BLOCOS (tipos): a ventilação deu à Fornalha
  // um 2º gás (as 3 câmaras), mesmo bloco do 1º (o clique do dano). O setor fica em 2 blocos ou menos; o mapa todo, na
  // prova da T3b.
  for (const prefixo of ['o-', 'e-']) {
    const maos = ligacoesAMao(mapa, a.grade, prefixo)
    const blocos = new Set(maos.map((m) => m.replace(/ .*\(/, ' (')))
    console.log(`[i] setor ${prefixo}: ${maos.length} ligações em ${blocos.size} blocos: ${maos.join('; ') || 'nenhuma'}`)
    expect.soft(blocos.size, `(i) ${prefixo}: no máximo 2 blocos de ligação à mão`).toBeLessThanOrEqual(2)
  }

  // Os 18 lugares de pista (placa, luz e peça à vista) e os 3 lugares de história sem texto por setor novo.
  const pistas = lugaresDePista(mapa)
  console.log(`[pistas] ${pistas.total}: placas ${pistas.placas.length} (${pistas.placas.join(', ')}); luzes ${pistas.luzes.length}; peças ${pistas.pecas.length}`)
  expect.soft(pistas.total, '18 lugares de pista ou mais').toBeGreaterThanOrEqual(18)
  for (const setor of ['o', 'e']) {
    const lugares = mapa.pins.filter((p) => p.id.startsWith(`historia-${setor}-`))
    console.log(`[historia] ${setor}: ${lugares.map((p) => `${p.id} "${p.nome ?? ''}" ${p.description.length}`).join('; ')}`)
    expect.soft(lugares.length === 3 && lugares.every((p) => p.description === ''), `3 lugares de história sem texto em ${setor}`).toBe(true)
  }
})

// T3 (plano 10, seção 6): os aceites escritos antes da construção. Vermelho antes: sem o Rio de Baixo, a Linha Norte e o
// final no arquivo (as válvulas das linhas, a alavanca da Grande Comporta, as placas do pórtico), o primeiro expect falha.
test('T3: Rio de Baixo e Obra Velha, Linhas Sul e Norte, o final, o texto, a cola e o piso', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(1_200_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados
  const faltam = [...PECAS_DA_T3.filter((id) => !mapa.pins.some((p) => p.id === id)), ...PORTAS_DA_T3.filter((id) => !mapa.walls.some((w) => w.id === id && w.door))]
  console.log(`[T3] peças que faltam no arquivo: ${faltam.join(', ') || 'nenhuma'}`)
  expect(faltam, 'as peças da T3 no arquivo').toEqual([])

  // As Linhas Sul e Norte, elo por elo (a Sul com o pórtico resolvido: o pórtico tem a prova dele logo abaixo).
  for (const [nome, elos, tranca, parte2] of [['Sul', LINHA_SUL, 'tranca-s', PARTE_2_T3], ['Norte', LINHA_NORTE, 'tranca-n', PARTE_2]] as const) {
    const r = provarLinha(mapa, estados, PARTE_1, [...parte2], elos, tranca)
    for (const l of r.linhas) console.log(`[linha ${nome}] ${l}`)
    expect.soft(r.ok, `Linha ${nome}: elo por elo, e a tranca solta com a luz`).toBe(true)
  }
  const portico = provarPortico(mapa, estados)
  for (const l of portico.linhas) console.log(`[pórtico] ${l}`)
  expect.soft(portico.ok, 'o pórtico: 3 placas na Parte 1, só ele abre o Dreno Velho, a resposta é a das placas').toBe(true)

  // O final: o Tri solto com as 4 linhas.
  const final = provarFinal(mapa, estados)
  for (const l of final.linhas) console.log(`[final] ${l}`)
  expect.soft(final.ok, 'o Tri solto com as 4 linhas, nenhuma sobrando, sem arrombar').toBe(true)

  // (c) a rota real com as 4 linhas e as placas do pórtico.
  const a = analisar(mapa, estados)
  const nomeDe = (s: number): string => a.grade.salas[s]?.nome ?? '?'
  const rota = rotaDoTri(mapa, estados, ENGRENAGENS_DA_ETAPA, PARTE_1, PARTE_2_T3, LINHAS_DO_ESGOTO, PISTAS_DO_PORTICO)
  for (const p of rota.pernas) console.log(`[c T3] -> ${p.ate}: ${p.passos} passos`)
  console.log(`[c T3] rota real: ${rota.falhou ?? 'completa'}; ${rota.passos} passos, ${rota.pernas.length} pernas, ${rota.salas.length} salas; caras ${rota.caras.length}: ${rota.caras.map(nomeDe).join(', ')}`)
  expect.soft(rota.falhou, 'a rota real chega ao Tri').toBeNull()

  // (d) densidade do setor R e das salas novas da Montante; a rocha da caixa R.
  const pontos = pontosPorSala(mapa, a.grade)
  for (const prefixo of ['r-', 'n-tanque-', 'o-escada-']) {
    const doSetor = a.grade.salas.map((s, i) => ({ ...s, i })).filter((s) => s.id.startsWith(prefixo))
    const vazias = doSetor.filter((s) => pontos[s.i] === 0).map((s) => s.id)
    const grandesVazias = doSetor.filter((s) => s.casas > 40 && pontos[s.i] === 0).map((s) => s.id)
    console.log(`[d T3] ${prefixo}: ${doSetor.length} salas; sem nada: ${vazias.join(', ') || 'nenhuma'}; ${doSetor.map((s) => `${s.id} ${s.casas}c ${pontos[s.i]}p`).join('; ')}`)
    expect.soft(doSetor.length, `(d) ${prefixo}: há salas`).toBeGreaterThan(0)
    expect.soft(vazias.length / Math.max(1, doSetor.length), `(d) ${prefixo}: no máximo 10% sem nada`).toBeLessThanOrEqual(0.1)
    expect.soft(grandesVazias, `(d) ${prefixo}: sala > 40 casas com algo`).toEqual([])
  }
  console.log(`[d T3] rocha na caixa R (34-128 x 75-93) ${rochaNaCaixa(a.grade, 34, 75, 128, 93)}%; na caixa da Linha Norte (116-126 x 1-14) ${rochaNaCaixa(a.grade, 116, 1, 126, 14)}%`)

  // (i) no máximo 2 ligações à mão por setor novo.
  for (const prefixo of ['r-', 'n-tanque-']) {
    const maos = ligacoesAMao(mapa, a.grade, prefixo)
    console.log(`[i T3] ${prefixo}: ${maos.length}: ${maos.join('; ') || 'nenhuma'}`)
    expect.soft(maos.length, `(i) ${prefixo}: no máximo 2 ligações à mão`).toBeLessThanOrEqual(2)
  }

  // (m) o texto: o teto e nenhum nome de personagem nem de criatura; os 3 lugares de história do R sem texto.
  const palavras = contarPalavras(mapa)
  const nomes = nomesProibidos(mapa)
  console.log(`[m T3] ${mapa.pins.length} pinos, ${palavras.total} palavras (teto ${TETO_DO_MAPA}); acima de ${TETO_POR_PINO}: ${palavras.acima.join(', ') || 'nenhum'}; nomes: ${nomes.join('; ') || 'nenhum'}`)
  expect.soft(palavras.total).toBeLessThanOrEqual(TETO_DO_MAPA)
  expect.soft(palavras.acima).toEqual([])
  expect.soft(nomes, '(m) nenhum nome de personagem nem de criatura').toEqual([])
  const lugares = mapa.pins.filter((p) => p.id.startsWith('historia-r-'))
  expect.soft(lugares.length === 3 && lugares.every((p) => p.description === ''), '3 lugares de história sem texto em r').toBe(true)

  // O mundo mapeia: cada lista nova, tocada 2 vezes, muda e volta.
  const novas = ['registro-do-rio', 'comporta-do-dreno', 'dreno-velho', 'registro-da-descarga', 'registro-do-fundo', 'valvula-da-linha-norte', 'alavanca-da-grande-comporta', 'descarga-de-emergencia']
  const listas = listasVoltam(mapa).filter((l) => novas.some((id) => l.startsWith(`lista ${id}:`)))
  for (const l of listas) console.log(`[e T3] ${l}`)
  expect.soft(listas.length, 'as listas novas da T3').toBe(novas.length)
  expect.soft(listas.filter((l) => !l.endsWith('muda e volta'))).toEqual([])

  // (j) a cola: o que pede, onde, os jeitos, a falha e a volta de cada puzzle e perigo novo.
  const cola = colaIncompleta(ler('grande/cola-do-mestre.md'), ['A Linha Sul', 'A gruta dos esporos', 'O pórtico', 'A Linha Norte', 'O final'])
  console.log(`[j T3] faltas na cola: ${cola.join('; ') || 'nenhuma'}`)
  expect.soft(cola).toEqual([])

  // O piso de tempo (T4: script `piso-de-tempo.ts`): o aceite da T3 pede 3h15 ou mais, impresso.
  const piso = calcularPiso(mapa, estados)
  for (const linha of tabelaDoPiso(piso)) console.log(`[piso T3] ${linha}`)
  console.log(`[piso T3] parte firme ${duracao(piso.firme)}; piso com a régua ${duracao(piso.piso)} (aceite da T3: 3h15)`)
  expect.soft(piso.piso, 'piso impresso de 3h15 ou mais').toBeGreaterThanOrEqual(195)
})

// T3c (plano 10, seção 6): puzzles de tela e fechaduras nas portas. Só contagem (rápido); o caminho e o piso ficam
// nos testes acima. Nasce vermelho no mapa da T3 (5 puzzles e 10 fechaduras).
test('T3c: puzzles de tela e fechaduras, por setor e por tipo, nomes, painéis, texto e cola', () => {
  const mapa = deserializeMap(ler('grande/map.json'))
  const t3c = contarT3c(mapa)
  for (const linha of t3c.linhas) console.log(`[T3c] ${linha}`)
  console.log(`[T3c] puzzles ${t3c.puzzles} (meta ${META_DE_PUZZLES}); fechaduras ${t3c.fechaduras} (meta ${META_DE_FECHADURAS})`)
  expect.soft(t3c.puzzles, 'puzzles de tela, fora o eixo').toBeGreaterThanOrEqual(META_DE_PUZZLES)
  expect.soft(t3c.fechaduras, 'portas com fechadura').toBeGreaterThanOrEqual(META_DE_FECHADURAS)
  expect.soft(t3c.setoresPobres, '2 ou mais puzzles e 2 ou mais fechaduras por setor').toEqual([])
  expect.soft(t3c.tiposRepetidos, 'nenhum tipo de puzzle 3 vezes no setor').toEqual([])
  expect.soft(t3c.nomesRepetidos, 'nomes de puzzle e dicas de porta únicos').toEqual([])
  expect.soft(t3c.paineisSemPlaca, 'placa ao lado de cada painel de manômetros').toEqual([])
  const palavras = contarPalavras(mapa)
  console.log(`[T3c] ${mapa.pins.length} pinos, ${palavras.total} palavras (teto ${TETO_DO_MAPA}); acima de ${TETO_POR_PINO}: ${palavras.acima.join(', ') || 'nenhum'}`)
  expect.soft(palavras.total).toBeLessThanOrEqual(TETO_DO_MAPA)
  expect.soft(palavras.acima).toEqual([])
  expect.soft(nomesProibidos(mapa)).toEqual([])
  const cola = colaIncompleta(ler('grande/cola-do-mestre.md'), t3c.titulosDaCola)
  console.log(`[T3c] cola: ${t3c.titulosDaCola.length} seções; faltas: ${cola.join('; ') || 'nenhuma'}`)
  expect.soft(cola).toEqual([])
  // A volta de cada porta (o jeito sem resolver), só no log: a cola diz qual vale.
  const estadosDaT3c = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados // o adventure.json é gerado pelo montar.ts, com estados sempre
  for (const linha of voltasDaT3c(mapa, estadosDaT3c)) console.log(`[T3c volta] ${linha}`)
})

// T3d (plano 10, seções 4 e 6): os 12 selos, o cofre dos selos, os 6 desafios opcionais e o segundo caminho. Nasce
// vermelho no mapa da T3c (nenhum selo, nenhum desafio); a busca só roda com as peças no mapa.
test('T3d: selos, cofre dos selos, desafios opcionais, segundo caminho, texto, mãos e cola', () => {
  test.setTimeout(1_200_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const t3d = contarT3d(mapa)
  for (const linha of t3d.linhas) console.log(`[T3d] ${linha}`)
  for (const falha of t3d.falhas) console.log(`[T3d] FALTA ${falha}`)
  console.log(`[T3d] selos ${t3d.selos} (meta ${META_DE_SELOS}); desafios ${t3d.desafios} (meta ${META_DE_DESAFIOS})`)
  expect.soft(t3d.selos, 'os 12 selos da coleção').toBe(META_DE_SELOS)
  expect.soft(t3d.desafios, 'os 6 desafios opcionais').toBe(META_DE_DESAFIOS)
  expect.soft(t3d.falhas).toEqual([])
  const palavras = contarPalavras(mapa)
  console.log(`[T3d] ${mapa.pins.length} pinos, ${palavras.total} palavras (teto ${TETO_DO_MAPA}); acima de ${TETO_POR_PINO}: ${palavras.acima.join(', ') || 'nenhum'}`)
  expect.soft(palavras.total).toBeLessThanOrEqual(TETO_DO_MAPA)
  expect.soft(palavras.acima).toEqual([])
  expect.soft(nomesProibidos(mapa)).toEqual([])
  // (i) as ligações à mão: o Rio de Baixo ganha a câmara que enche [A]; o Mercado, a chave-mestra.
  for (const { setor, maos, opcionais } of maosPorSetor(mapa)) {
    console.log(`[T3d mãos] ${setor}: ${maos.length}: ${maos.join('; ') || 'nenhuma'}${opcionais.length > 0 ? `; opcional [A]: ${opcionais.join('; ')}` : ''}`)
    if (setor === 'r' || setor === 'm') expect.soft(maos.length, `(i) ${setor}: até ${TETO_DE_MAOS} ligações à mão`).toBeLessThanOrEqual(TETO_DE_MAOS)
  }
  const cola = colaIncompleta(ler('grande/cola-do-mestre.md'), TITULOS_DA_COLA_DA_T3D)
  console.log(`[T3d] cola: ${TITULOS_DA_COLA_DA_T3D.length} seções; faltas: ${cola.join('; ') || 'nenhuma'}`)
  expect.soft(cola).toEqual([])
  if (t3d.selos === 0 || t3d.desafios === 0) {
    console.log('[T3d] sem as peças no mapa: a busca não roda')
    return
  }
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados // o adventure.json é gerado pelo montar.ts, com estados sempre
  const prova = provarT3d(mapa, estados)
  for (const linha of prova.linhas) console.log(`[T3d busca] ${linha}`)
  for (const falha of prova.falhas) console.log(`[T3d busca] FALHA ${falha}`)
  expect.soft(prova.falhas).toEqual([])
})

// T3b, rodada 1 (plano 10, seção 6, item 1): religar o que era à mão com a automação. Nasce vermelho no mapa da T3d: os
// painéis o3, o4 e o5 sem lista, o relógio, a onda, o bolsão e o kit à mão, a comporta-mestra sem trava e o Tri só com a
// chave do acampamento.
test('T3b: listas que voltam, relógio, onda, trava da Grande Comporta, mãos em blocos, rótulos e texto', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(1_200_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const aventura: unknown = JSON.parse(ler('grande/adventure.json'))
  const campo = (dono: unknown, chave: string): unknown => (typeof dono === 'object' && dono !== null ? Reflect.get(dono, chave) : undefined)
  const estados = estadosDoArquivo(campo(aventura, 'estados')) ?? []
  const cronometros = lerCronometrosGuardados(campo(campo(aventura, 'mesa'), 'cronometros')) ?? []
  const prova = provarT3b(mapa, estados, cronometros)
  for (const linha of prova.linhas) console.log(`[T3b] ${linha}`)
  for (const falha of prova.falhas) console.log(`[T3b] FALHA ${falha}`)
  for (const linha of tabelaDasMaos(maosDoMapa(mapa))) console.log(`[T3b mãos] ${linha}`)
  expect.soft(prova.falhas).toEqual([])
  const trava = provarTrava(mapa, estados)
  for (const linha of trava.linhas) console.log(`[T3b busca] ${linha}`)
  for (const falha of trava.falhas) console.log(`[T3b busca] FALHA ${falha}`)
  expect.soft(trava.falhas).toEqual([])
})

// T3b, rodada 2 (plano 10, seção 6, item 2): as cadeias novas do norte e do oeste. Nasce vermelho no mapa da rodada 1:
// as Linhas Norte e Oeste com 3 elos, sem a ventilação, sem a cadeia da represa, 6 painéis sem estado, a chave-mestra à
// mão e os rótulos da Montante encavalados.
test('T3b rodada 2: Linhas Norte e Oeste de 5 elos, ventilação, cadeia da represa, painéis, chave-mestra, rótulos e piso', () => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(1_800_000)
  const mapa = deserializeMap(ler('grande/map.json'))
  const aventura: unknown = JSON.parse(ler('grande/adventure.json'))
  const campo = (dono: unknown, chave: string): unknown => (typeof dono === 'object' && dono !== null ? Reflect.get(dono, chave) : undefined)
  const estadosDoMundo = estadosDoArquivo(campo(aventura, 'estados')) ?? []
  const cronometros = lerCronometrosGuardados(campo(campo(aventura, 'mesa'), 'cronometros')) ?? []
  const estados = (JSON.parse(ler('grande/adventure.json')) as { estados: Estado[] }).estados // o adventure.json é gerado pelo montar.ts, com estados sempre
  const prova = provarT3b2(mapa, estados, estadosDoMundo, cronometros)
  for (const linha of prova.linhas) console.log(`[T3b2] ${linha}`)
  for (const falha of prova.falhas) console.log(`[T3b2] FALHA ${falha}`)
  for (const linha of tabelaDasMaos(maosDoMapa(mapa))) console.log(`[T3b2 mãos] ${linha}`)
  expect.soft(prova.falhas).toEqual([])
})
