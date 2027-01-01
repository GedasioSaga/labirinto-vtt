/**
 * A GENTE SEM ZONA NESTA CENA (Cidade viva, parte 6, fatia d, 20/12/2026; plano PARTE-6 §4): as áreas de gente de
 * antes da População (sem zona, ou com o id de uma zona que não existe mais) da cena aberta. Só leitura: elas andam
 * como sempre e o arquivo não muda. Cada sala tem o "Levar para a População" (`levarParaAPopulacao.ts`), que cria a
 * zona nesta cidade com os mesmos valores. Sem nenhuma, o bloco não aparece.
 */
import { useId } from 'react'
import { ehDoBairro } from '../../regras/construtor/genteNaRua'
import { zonaDaArea, zonasDaCampanha } from '../../regras/populacao/efetivo'
import { nomeDoLugar } from '../../regras/populacao/rua/nome'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { Cidade } from '../../types/populacao'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { levarParaAPopulacao } from './levarParaAPopulacao'
import * as R from './rotulosDaPopulacao'

export function GenteSemZona({ cidade }: { cidade: Cidade }) {
  const dicaId = useId()
  const gente = useMapStore((s) => s.map.gente)
  const regions = useMapStore((s) => s.map.regions)
  const zonas = useAdventureStore((s) => zonasDaCampanha(s.adventure?.populacao))
  const semZona = (gente ?? []).filter((a) => zonaDaArea(a, zonas) === null && !ehDoBairro(a))
  if (semZona.length === 0) return null
  const salas = semZona.map((a) => ({ area: a, nome: nomeDoLugar({ gente, regions }, a.sala) || R.SALA_SEM_NOME, quantidade: a.quantidade }))
  return (
    <FichaDaPagina id="pop-sem-zona" titulo={R.GENTE_SEM_ZONA} icone="grupo" padrao resumo={R.quantos(salas.length, 'sala', 'salas')}>
      <p className="pop-vazio">{R.resumoSemZona(salas)}</p>
      <ul className="pop-salas" aria-label={R.GENTE_SEM_ZONA}>
        {salas.map(({ area, nome, quantidade }) => (
          <li key={area.id} className="pop-sala">
            <span className="pop-sala__nome">{nome}</span>
            <span className="pop-sala__num">{quantidade.toLocaleString('pt-BR')}</span>
            <Botao variante="fantasma" tamanho="p" aria-label={R.levarASala(nome)} aria-describedby={dicaId} onClick={() => levarParaAPopulacao(area.id, cidade.id)}>
              {R.LEVAR}
            </Botao>
          </li>
        ))}
      </ul>
      <Nota>
        <span id={dicaId}>{R.DICA_DO_LEVAR}</span>
      </Nota>
    </FichaDaPagina>
  )
}
