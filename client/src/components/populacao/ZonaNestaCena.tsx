/**
 * A ZONA NESTA CENA na aba População (Cidade viva, parte 6, fatia c, 20/12/2026; PARTE-6 §2): as salas e as ruas pintadas
 * da cena aberta que seguem a zona, com quantos aparecem agora em cada uma (a mesma conta do passo, com o teto dos moradores), o
 * "Tirar" de cada sala (a área sai do mapa, um passo do Ctrl+Z do mapa), o nome de cada rua, "Assustar a zona nesta cena" e "Falo com
 * aquele ali". Eram do cartão "Gente de fundo" da sala; o dono pediu tudo o que é gente na População.
 *
 * Só tela: as ações são do `mapStore` (`tirarAGente`) e do `vidaStore` (`assustarAArea`); a conta é de
 * `lib/vida/gente/area.ts` (`quantosAgoraNasAreas`) e `lib/vida/assentosDaCena.ts`.
 */
import { useEffect, useId } from 'react'
import { horaDaCena } from '../../lib/periodo'
import { assentosDaCena } from '../../lib/vida/assentosDaCena'
import { BAIRRO } from '../../regras/cidade/modelos'
import { efetivoDaArea, zonasDaCampanha } from '../../regras/populacao/efetivo'
import { nomeDeFabrica, nomeDoLugar } from '../../regras/populacao/rua/nome'
import { ruaViva } from '../../regras/populacao/rua/ruaViva'
import { quantosAgoraNasAreas } from '../../lib/vida/gente/area'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { pegarACidade } from '../../stores/pegarACidade'
import { useToastStore } from '../../stores/toastStore'
import { useVidaStore } from '../../stores/vidaStore'
import type { Zona } from '../../types/populacao'
import { armarOFalo, DONO_DO_FALO } from '../gente/faloComAqueleAli'
import * as G from '../gente/rotulosDaGente'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { MORADOR_COM_MEMORIA } from '../../regras/populacao/chaveDaMemoria'
import { CampoDoNome } from './CampoDoNome'
import { DICA_DO_FALO } from './pessoa/rotulosDaPessoa'
import './eventos.css'
import { pegarOPincelZona } from './pegarOPincel'
import * as R from './rotulosDaPopulacao'
import { nomesDosEventos } from './rotulosDosEventos'

export function ZonaNestaCena({ zona }: { zona: Zona }) {
  const tituloId = useId()
  const sustoId = useId()
  const gente = useMapStore((s) => s.map.gente)
  const map = useMapStore((s) => s.map)
  const periodo = horaDaCena(map, useAdventureStore(periodoDaSessao))
  const zonas = useAdventureStore((s) => zonasDaCampanha(s.adventure?.populacao, periodo))
  const areas = (gente ?? []).filter((a) => a.zona === zona.id)
  const lugares = areas.reduce((soma, a) => soma + assentosDaCena(map, a.sala).length, 0)
  const sustoLigado = areas.some((a) => efetivoDaArea(a, zonas).susto.ligado && efetivoDaArea(a, zonas).ligada)
  const assustar = () => {
    let correram = 0
    for (const a of areas) correram += useVidaStore.getState().assustarAArea(a.id)
    useToastStore.getState().push('info', G.correram(correram))
  }
  return (
    <section className="pop-cena" aria-labelledby={tituloId}>
      <h4 className="pop-subtitulo" id={tituloId}>
        {R.NESTA_CENA}
      </h4>
      {areas.length === 0 ? (
        <Nota ir={{ rotulo: R.PINTAR_COM_ESTA_ZONA, onClick: () => pegarOPincelZona(zona.id) }}>{R.NENHUMA_SALA_NESTA_CENA}</Nota>
      ) : (
        <>
          <ul className="pop-salas" aria-label={R.salasDaZonaNestaCena(zona.nome)}>
            {areas.map((a) => {
              const nome = nomeDoLugar(map, a.sala) || R.SALA_SEM_NOME
              const { eventos, passagem } = efetivoDaArea(a, zonas)
              const pedacos = passagem.ligada ? ruaViva(map, a.sala)?.pedacos : undefined
              return (
                <li key={a.id} className={a.mancha === undefined ? 'pop-sala' : 'pop-sala pop-sala--rua'}>
                  <span className="pop-sala__nome">
                    {nome}
                    {eventos.length > 0 && <small>{nomesDosEventos(eventos)}</small>}
                  </span>
                  <span className="pop-sala__num">{R.naTelaAgora(quantosAgoraNasAreas(semGenteNasCasas(map), [a], periodo, zonas))}</span>
                  <Botao variante="fantasma" tamanho="p" aria-label={R.tirarDaZona(nome)} onClick={() => useMapStore.getState().tirarAGente(a.id)}>
                    {R.TIRAR}
                  </Botao>
                  {a.mancha !== undefined && (
                    <div className="pop-sala__campo">
                      <CampoDoNome rotulo={R.nomeDesta(a.mancha.cercada === true)} valor={a.nome ?? ''} placeholder={nomeDeFabrica(gente ?? [], a.sala, a.mancha)} onChange={(n) => useMapStore.getState().mudarAreaDeGente(a.id, { nome: n }, 'nome')} />
                    </div>
                  )}
                  {pedacos !== undefined && pedacos.semSaida > 0 && <p className="pop-sala__aviso">{pedacos.semSaida === pedacos.comGente ? R.RUA_SEM_SAIDA : R.PEDACO_SEM_SAIDA}</p>}
                </li>
              )
            })}
          </ul>
          <Nota>{G.lugaresParaSentar(lugares)}</Nota>
          <Botao variante="fantasma" tamanho="p" disabled={!sustoLigado} aria-describedby={sustoId} onClick={assustar}>
            {R.ASSUSTAR_A_ZONA}
          </Botao>
          <p id={sustoId} className="gr-nota">
            {G.DICA_DE_ASSUSTAR}
          </p>
          <BotaoDoFalo />
        </>
      )}
      <BairrosDaZona zona={zona} />
    </section>
  )
}

/** Os bairros do mapa em que a gente desta zona mora. */
function BairrosDaZona({ zona }: { zona: Zona }) {
  const cidade = useMapStore((s) => s.map.cidade)
  const bairros = (cidade?.bairros ?? []).filter((b) => b.quemMora?.zona === zona.id)
  if (cidade === undefined || bairros.length === 0) return null
  const ids = new Set(bairros.map((b) => b.id))
  const casas = cidade.casas.filter((c) => ids.has(c[BAIRRO])).length
  const verNoMapa = (): void => {
    pegarACidade()
    useConstrutorStore.getState().escolher([{ tabela: 'zonas', id: bairros[0].id }])
  }
  return (
    <div className="pop-sala">
      <span className="pop-sala__nome">{`No mapa: ${R.quantos(bairros.length, 'bairro', 'bairros')}, ${R.quantos(casas, 'casa', 'casas')}`}</span>
      <Botao variante="fantasma" tamanho="p" onClick={verNoMapa}>Ver no mapa</Botao>
    </div>
  )
}

/** "Falo com aquele ali": arma o clique no mapa; a aba que fecha (ou outra zona aberta) desarma. Mora também nas Casas desta cena. */
export function BotaoDoFalo() {
  const dicaId = useId()
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DO_FALO)
  useEffect(
    () => () => {
      if (useEscolhaNoMapaStore.getState().escolha?.dono === DONO_DO_FALO) useEscolhaNoMapaStore.getState().desarmar()
    },
    [],
  )
  return (
    <>
      <Botao tamanho="p" aria-pressed={armado} aria-describedby={dicaId} onClick={() => (armado ? useEscolhaNoMapaStore.getState().desarmar() : armarOFalo())}>
        {G.FALO_COM_AQUELE_ALI}
      </Botao>
      <p id={dicaId} className="gr-nota">
        {MORADOR_COM_MEMORIA ? DICA_DO_FALO : G.DICA_DO_FALO}
      </p>
    </>
  )
}
