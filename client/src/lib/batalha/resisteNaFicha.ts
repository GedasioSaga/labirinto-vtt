import type { Personagem } from '../personagem'
import { acumuladorDaReferencia, acumuladoresDoPersonagem, nivelDoAcumulador } from './acumuladorNaBatalha'
import type { CombateDoPersonagem } from './combate'
import type { CategoriaDoTeste } from './mecanica/pecas'
import { chavesDoDono, resistesDoDono } from './mecanicasAMao'
import { resistenciaPelasPecas, testeSemprePelasPecas, type ResistenciaNoTeste } from './resiste'

/**
 * A Resiste na ficha (kit magnético, PLANO.md E3): as passivas montadas de quem testa e o nível de agora dos
 * acumuladores dele (o "enquanto Carga 1 ou mais"). Os roladores da store chamam daqui; a regra pura mora em
 * `resiste.ts`.
 */

/** O nível de agora do acumulador da referência (o id, ou o nome quando a peça veio do catálogo); fora da ficha = 0. */
function nivelNaFicha(personagem: Pick<Personagem, 'abas'>, combate: CombateDoPersonagem | undefined): (acumulador: { id?: string; nome: string }) => number {
  const definicoes = acumuladoresDoPersonagem(personagem)
  return (acumulador) => {
    const definicao = acumuladorDaReferencia(definicoes, acumulador)
    return definicao === null ? 0 : nivelDoAcumulador(combate, definicao.id)
  }
}

/** A Resiste que vale no teste da `categoria` para quem tem a ficha `personagem` (sem ficha, sem categoria = `null`). */
export function resistenciaDaFicha(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'> | undefined, combate: CombateDoPersonagem | undefined, categoria: CategoriaDoTeste | undefined): ResistenciaNoTeste | null {
  if (personagem === undefined || categoria === undefined) return null
  return resistenciaPelasPecas(resistesDoDono(chavesDoDono(personagem)), categoria, nivelNaFicha(personagem, combate))
}

/** O "testa sempre" da Resiste na ficha (até o deslocamento sem teste pede um); `null` = nenhum. */
export function testeSempreDaFicha(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'> | undefined, combate: CombateDoPersonagem | undefined, categoria: CategoriaDoTeste): { atributoId: string; cd: number; nome: string } | null {
  if (personagem === undefined) return null
  return testeSemprePelasPecas(resistesDoDono(chavesDoDono(personagem)), categoria, nivelNaFicha(personagem, combate))
}
