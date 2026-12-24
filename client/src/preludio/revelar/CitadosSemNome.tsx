import { useMemo } from 'react'
import { nomesSemLinkNasCampanhas, type NomeSemLink } from '../../lib/preparo/pacoteDoJogador'
import type { Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { esconderOsNomes, frasesDosCitados, mostrarOsNomes } from './citados'

/**
 * O TEXTO CITA QUEM ELES NÃO CONHECEM (24/12/2026): a menção a um verbete
 * oculto sai como "alguém" no texto revelado. Aqui o mestre fica sabendo, e
 * manda mostrar os nomes daquele texto, ou volta atrás.
 */
export function CitadosSemNome({ nomes }: { nomes: readonly NomeSemLink[] }) {
  const { semNome, comNome } = frasesDosCitados(nomes)
  if (semNome === null && comNome === null) return null
  return (
    <p className="pr-citados" role="note">
      <span>{semNome ?? comNome}</span>
      <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => (semNome === null ? esconderOsNomes(nomes) : mostrarOsNomes(nomes))}>
        {semNome === null ? 'Esconder os nomes' : 'Mostrar os nomes'}
      </button>
    </p>
  )
}

/** Os citados sem link nos textos deste verbete que já chegam a alguém. */
export function useNomesSemLink(verbete: Verbete | undefined): readonly NomeSemLink[] {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const revelados = usePreludio((estado) => estado.revelados)
  return useMemo(() => {
    if (verbete === undefined) return []
    // Campanha sem revelado lido (o arquivo não abriu) não revela nada.
    const doPacote = campanhas.map((uma) => ({ campanhaId: uma.id, revelado: revelados.get(uma.id)?.revelado ?? null }))
    return nomesSemLinkNasCampanhas(doPacote, verbetes.values(), new Set([verbete.id]))
  }, [verbete, verbetes, campanhas, revelados])
}
