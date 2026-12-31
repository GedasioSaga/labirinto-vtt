/**
 * A SALA NA GENTE DE FUNDO (Cidade viva, parte 6, fatia c, 20/12/2026; antes o painel inteiro da gente, R1.1 a R1.4).
 * Pedido do dono (17 a 19/12): "tudo que é de população tem que ficar em população". A sala só diz a qual zona pertence,
 * quantos aparecem agora (a mesma conta do passo, com o teto dos moradores) e o que fazem, com "Abrir na População".
 * Quem edita a gente é a aba População (`components/populacao/`: `GenteDaZona.tsx` e `ZonaNestaCena.tsx`).
 * - Sala sem gente: a dica do pincel Zona (que cria a gente na sala vazia).
 * - Área de antes, sem zona (fatia d): o resumo, só leitura, e "Levar para a População" (a zona nasce na primeira
 *   cidade com os mesmos valores); ela anda como sempre e o arquivo não muda até o clique.
 */
import { useId } from 'react'
import { horaDaCena } from '../../lib/periodo'
import { areaDaSala, fazerDaArea, quantosAgoraNaSala } from '../../lib/vida/gente/area'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { zonaDaArea, zonasDaCampanha } from '../../regras/populacao/efetivo'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { AreaDeGente } from '../../types/mapa/vida'
import type { Cidade } from '../../types/populacao'
import { irParaOMestre } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import { cidadeQueRecebe, levarParaAPopulacao } from '../populacao/levarParaAPopulacao'
import { pegarOPincelZona } from '../populacao/pegarOPincel'
import * as P from '../populacao/rotulosDaPopulacao'
import * as Z from './rotulosDaZona'
import './gente.css'

const SEM_CIDADES: readonly Cidade[] = []
const SEM_GENTE: readonly AreaDeGente[] = []

export interface GenteDaSalaProps {
  salaId: string
}

export function GenteDaSala({ salaId }: GenteDaSalaProps) {
  const area = useMapStore((s) => areaDaSala(s.map, salaId))
  const periodo = horaDaCena({ periodoFixo: useMapStore((s) => s.map.periodoFixo) }, useAdventureStore(periodoDaSessao))
  const zonas = useAdventureStore((s) => zonasDaCampanha(s.adventure?.populacao, periodo))
  const agora = useMapStore((s) => quantosAgoraNaSala(semGenteNasCasas(s.map), salaId, periodo, zonas))
  const cidade = useAdventureStore((s) => cidadeQueRecebe(s.adventure?.populacao?.cidades ?? SEM_CIDADES))
  const gente = useMapStore((s) => s.map.gente ?? SEM_GENTE)
  const dicaId = useId()
  if (area === null) {
    return (
      <div className="lb-gente">
        <p className="lb-field__hint">{Z.SALA_SEM_GENTE}</p>
        <LinkDoLivro rotulo={Z.PEGAR_O_PINCEL} aoClicar={() => pegarOPincelZona()} />
      </div>
    )
  }
  const resumo = Z.resumoDaSala(agora, fazerDaArea(area, zonas))
  const achada = zonaDaArea(area, zonas)
  if (achada === null) {
    const titulo = area.zona === undefined ? Z.SEM_ZONA : Z.ZONA_SUMIU
    return (
      <div className="lb-gente lb-gente--sala" role="group" aria-label={titulo}>
        <span className="lb-label">{titulo}</span>
        <p className="lb-gente__resumo">{resumo}</p>
        <p id={dicaId} className="lb-field__hint">
          {cidade === undefined ? P.SEM_CIDADE_PARA_LEVAR : area.zona === undefined ? Z.DICA_SEM_ZONA : P.DICA_DO_LEVAR}
        </p>
        <button type="button" className="lb-btn lb-btn--block" aria-describedby={dicaId} disabled={cidade === undefined} onClick={() => cidade !== undefined && levarParaAPopulacao(area.id, cidade.id)}>
          {P.LEVAR}
        </button>
        {cidade === undefined && <LinkDoLivro rotulo={Z.IR_PARA_POPULACAO} aoClicar={irParaOMestre('populacao')} />}
      </div>
    )
  }
  const { zona } = achada
  const linha = `${Z.linhaDaZona(zona.nome, zona.padrao)}${area.pedaco === undefined ? '' : ` · ${Z.SO_ONDE_PINTOU}`}`
  const outras = gente.filter((a) => a.sala === salaId && a.id !== area.id).flatMap((a) => zonaDaArea(a, zonas)?.zona.nome ?? [])
  return (
    <div className="lb-gente lb-gente--sala" role="group" aria-label={linha}>
      <span className="lb-label">{linha}</span>
      <p className="lb-gente__resumo">{resumo}</p>
      <p id={dicaId} className="lb-field__hint">
        {Z.DICA_DA_SALA_NA_ZONA}
      </p>
      {outras.length > 0 && <p className="lb-field__hint">{Z.tambemNestaSala(outras)}</p>}
      <button type="button" className="lb-btn lb-btn--block" aria-describedby={dicaId} onClick={() => useLivroDoMestreStore.getState().abrirZonaNaPopulacao(zona.id)}>
        {Z.ABRIR_NA_POPULACAO}
      </button>
    </div>
  )
}
