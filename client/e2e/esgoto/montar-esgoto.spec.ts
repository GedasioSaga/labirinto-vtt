/**
 * Monta o esgoto grande (T1) e grava em docs/design/esgoto-grande/grande/. Só roda com
 * LAB_MONTAR_ESGOTO=1; sem ela, pula. Monta duas vezes e exige o mesmo texto byte a byte.
 *
 *   cd client; $env:LAB_MONTAR_ESGOTO='1'; npx playwright test e2e/esgoto/montar-esgoto.spec.ts
 */
import { test, expect } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { montarEsgoto } from './montar'

const AQUI = dirname(fileURLToPath(import.meta.url))
export const PASTA_DO_ESGOTO = resolve(AQUI, '../../../docs/design/esgoto-grande')

test('monta o esgoto grande e grava a pasta grande/', () => {
  test.skip(process.env.LAB_MONTAR_ESGOTO !== '1', 'só com LAB_MONTAR_ESGOTO=1')
  const fatia = readFileSync(resolve(PASTA_DO_ESGOTO, 'fatia/map.json'), 'utf8')
  const primeira = montarEsgoto(fatia)
  const segunda = montarEsgoto(fatia)
  expect(segunda.textoDoMapa, 'montar duas vezes dá o mesmo map.json').toBe(primeira.textoDoMapa)
  expect(segunda.textoDaAventura).toBe(primeira.textoDaAventura)
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}/g
  const novos = (primeira.textoDoMapa.match(uuid) ?? []).filter((id) => !fatia.includes(id))
  expect(novos, 'nenhum id aleatório novo (os UUIDs que ficam são os da fatia)').toEqual([])
  const destino = resolve(PASTA_DO_ESGOTO, 'grande')
  mkdirSync(destino, { recursive: true })
  writeFileSync(resolve(destino, 'map.json'), primeira.textoDoMapa)
  writeFileSync(resolve(destino, 'adventure.json'), primeira.textoDaAventura)
  const m = primeira.mapa
  console.log(`[montar] ${m.width}x${m.height} salas=${m.regions.length} paredes=${m.walls.length} portas=${m.walls.filter((w) => w.door).length} aguas=${(m.aguas ?? []).length} pinos=${m.pins.length} fichas=${m.tokens.length} (${m.tokens.map((t) => t.id).join('+')}) objetos=${m.props.length} luzes=${m.lights.length} bytes=${primeira.textoDoMapa.length}`)
})
