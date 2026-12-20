/**
 * O PISO DE TEMPO do esgoto grande (plano 10, T4): imprime a tabela (parte firme e piso com a régua, cada duração com
 * "conta", PALPITE ou "falta") sobre o mapa gravado de hoje. Sem navegador.
 *
 *   cd client; npx playwright test e2e/esgoto/piso-de-tempo.spec.ts
 */
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { deserializeMap } from '../../src/lib/mapFile'
import { calcularPiso, duracao, tabelaDoPiso } from './piso-de-tempo'
import type { Estado } from './provas'

const GRANDE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/design/esgoto-grande/grande')

test('o piso de tempo do mapa de hoje: a tabela, com cada duração marcada', () => {
  test.setTimeout(10 * 60_000)
  const mapa = deserializeMap(readFileSync(resolve(GRANDE, 'map.json'), 'utf8'))
  const estados = (JSON.parse(readFileSync(resolve(GRANDE, 'adventure.json'), 'utf8')) as { estados: Estado[] }).estados // o adventure.json gravado: os estados do mapa
  const piso = calcularPiso(mapa, estados)
  const tabela = tabelaDoPiso(piso)
  for (const linha of tabela) console.log(`[piso] ${linha}`)
  expect(duracao(58)).toBe('58 min')
  expect(duracao(95)).toBe('1h35')
  expect(piso.linhas.length).toBeGreaterThanOrEqual(10)
  for (const l of piso.linhas) expect(['conta', 'PALPITE', 'falta'], `${l.oQue} tem marca`).toContain(l.marca)
  expect(piso.firme, 'a parte firme de hoje é maior que zero').toBeGreaterThan(0)
  expect(piso.piso).toBeGreaterThanOrEqual(piso.firme)
  expect(tabela.join('\n')).toMatch(/Parte firme hoje: .*Alvo da T4: 1h35/)
  expect(tabela.join('\n')).toMatch(/Piso com a régua hoje: .*Alvo com as 4 camadas: 6h30/)
})

test('o piso de um mapa vazio (sem gás, água, desafio, eixo nem Tri): não quebra, e a rota vai para o que falta', () => {
  const piso = calcularPiso(createEmptyMap('map_vazio', 'Vazio', 10, 8, 64), [])
  for (const linha of tabelaDoPiso(piso)) console.log(`[vazio] ${linha}`)
  expect(piso.linhas.find((l) => l.oQue === 'andar (o resto da rota)')?.marca).toBe('falta')
  expect(piso.contagem.gas).toBe(0)
  expect(piso.firme).toBe(0)
})
