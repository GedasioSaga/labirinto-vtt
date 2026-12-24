import type { NomeSemLink } from '../../lib/preparo/pacoteDoJogador'
import type { Secao } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'

/**
 * MOSTRAR OU ESCONDER OS NOMES de quem os jogadores não conhecem, num texto já
 * revelado (24/12/2026). A escolha fica na seção, por verbete citado: a menção
 * escrita depois a outro oculto volta a sair sem o nome, e o aviso volta.
 */

/** O que o aviso diz; `null` = nada a dizer. Um verbete citado duas vezes conta uma. */
export function frasesDosCitados(nomes: readonly NomeSemLink[]): { semNome: string | null; comNome: string | null } {
  const quantos = (mostrado: boolean): number => new Set(nomes.filter((nome) => nome.mostrado === mostrado).map((nome) => nome.mencionadoId)).size
  const [ocultos, mostrados] = [quantos(false), quantos(true)]
  return {
    semNome: ocultos === 0 ? null : `O texto cita ${ocultos} que os jogadores não conhecem: ${ocultos === 1 ? 'vai' : 'vão'} sem o nome.`,
    comNome: mostrados === 0 ? null : `O texto mostra o nome de ${mostrados} que os jogadores não conhecem.`,
  }
}

function mudarSecoes(nomes: readonly NomeSemLink[], mudar: (secao: Secao, citados: readonly string[]) => Secao): void {
  const porVerbete = new Map<string, NomeSemLink[]>()
  for (const nome of nomes) porVerbete.set(nome.verbeteId, [...(porVerbete.get(nome.verbeteId) ?? []), nome])
  for (const [verbeteId, dele] of porVerbete) {
    usePreludio.getState().mudarVerbete(verbeteId, (verbete) => ({
      ...verbete,
      formas: verbete.formas.map((forma) => ({
        ...forma,
        secoes: forma.secoes.map((secao) => {
          const citados = dele.filter((nome) => nome.formaId === forma.id && nome.secaoId === secao.id).map((nome) => nome.mencionadoId)
          return citados.length === 0 ? secao : mudar(secao, citados)
        }),
      })),
    }))
  }
}

export function mostrarOsNomes(nomes: readonly NomeSemLink[]): void {
  mudarSecoes(nomes, (secao, citados) => ({ ...secao, nomesMostrados: [...new Set([...(secao.nomesMostrados ?? []), ...citados])] }))
}

export function esconderOsNomes(nomes: readonly NomeSemLink[]): void {
  mudarSecoes(nomes, (secao, citados) => {
    const ficam = (secao.nomesMostrados ?? []).filter((id) => !citados.includes(id))
    const { nomesMostrados: _antes, ...semNomes } = secao
    return ficam.length === 0 ? semNomes : { ...semNomes, nomesMostrados: ficam }
  })
}
