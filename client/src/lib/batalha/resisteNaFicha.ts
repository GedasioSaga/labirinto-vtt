import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { CombateDoPersonagem } from './combate'
import { CATEGORIAS_DO_TESTE, type CategoriaDoTeste } from './mecanica/pecas'
import { chavesDoDono, resistesDoDono } from './mecanicasAMao'
import { retratoDoDono } from './requisitos/montar'
import { resistenciaPelasPecas, testeSemprePelasPecas, type ResistenciaNoTeste } from './resiste'
import type { TurnosDaCena } from './turnos'

/**
 * A Resiste na ficha (kit magnético, PLANO.md E3): as passivas montadas de quem testa e o retrato de agora dele (o
 * "enquanto Carga 1 ou mais" e, desde a L4 SOS 1, todo o "Enquanto": a vida, o Escudo, os selos). Os roladores da store
 * chamam daqui; a regra pura mora em `resiste.ts`. `selos` = os nomes dos selos nele (ausente = não sei). `ordem` = os
 * selos da cena, para o "Enquanto a técnica X ligada" (L4, 9b-SOS (e); ausente = não sei, não liga).
 */

/**
 * L4 (ACU 2, nº 9b): a Resiste que vale AGORA em cada categoria, para a nota por alvo da mira ("Âncora Magnética:
 * vantagem"). Só as categorias com uma Resiste valendo; sem ficha = nenhuma.
 */
export function resistenciasDaFicha(personagem: Personagem | undefined, combate: CombateDoPersonagem | undefined, sistema: SistemaDeRpg | null, selos?: readonly string[], ordem?: Pick<TurnosDaCena, 'selos'>): Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>> {
  if (personagem === undefined) return {}
  const resistes = resistesDoDono(chavesDoDono(personagem))
  if (resistes.length === 0) return {}
  const retrato = retratoDoDono(personagem, sistema, combate, selos, ordem)
  const valem: Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>> = {}
  for (const categoria of CATEGORIAS_DO_TESTE) {
    const resistencia = resistenciaPelasPecas(resistes, categoria, retrato)
    if (resistencia !== null) valem[categoria] = resistencia
  }
  return valem
}

/** A Resiste que vale no teste da `categoria` para quem tem a ficha `personagem` (sem ficha, sem categoria = `null`). */
export function resistenciaDaFicha(personagem: Personagem | undefined, combate: CombateDoPersonagem | undefined, categoria: CategoriaDoTeste | undefined, sistema: SistemaDeRpg | null, selos?: readonly string[], ordem?: Pick<TurnosDaCena, 'selos'>): ResistenciaNoTeste | null {
  if (personagem === undefined || categoria === undefined) return null
  return resistenciaPelasPecas(resistesDoDono(chavesDoDono(personagem)), categoria, retratoDoDono(personagem, sistema, combate, selos, ordem))
}

/** O "testa sempre" da Resiste na ficha (até o deslocamento sem teste pede um); `null` = nenhum. */
export function testeSempreDaFicha(personagem: Personagem | undefined, combate: CombateDoPersonagem | undefined, categoria: CategoriaDoTeste, sistema: SistemaDeRpg | null, selos?: readonly string[], ordem?: Pick<TurnosDaCena, 'selos'>): { atributoId: string; cd: number; nome: string } | null {
  if (personagem === undefined) return null
  return testeSemprePelasPecas(resistesDoDono(chavesDoDono(personagem)), categoria, retratoDoDono(personagem, sistema, combate, selos, ordem))
}
