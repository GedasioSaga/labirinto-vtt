import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { portasAbertas, saiEm } from '../../regras/ferrovia/estacao'
import { ESPERA_NA_PONTA, type PorqueParado } from '../../regras/ferrovia/trem'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBatalhaDBTStore } from '../../stores/batalhaDBTStore'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useFollowStore } from '../../stores/followStore'
import { useMapStore } from '../../stores/mapStore'
import { usePausaDosNpcsStore } from '../../stores/pausaDosNpcsStore'
import { cenaDoTrem, cenaParada, chaveDoTrem, quemVaiNoTrem, useTrensStore } from '../../stores/trensStore'
import type { Trem } from '../../types/mapa/trens'
import { MontarOTrem } from './MontarOTrem'
import { nomeDoTrem } from './nomes'
import { DONO_DA_ESTACAO } from './porEstacao'
import { DONO_DO_TREM } from './porTrem'
import './trem.css'

/**
 * O CONSOLE DO TREM (28/12/2026), no pé do mapa do mestre, como a barra do canhão: acelerar, frear, inverter, apitar e deixar andar
 * sozinho; "Montar" abre os vagões. Quando o mestre vai para dentro do metrô, a barra vai com ele, só com os comandos: "Montar" e "Andar
 * sozinho" mexem no mapa aberto, e ali ele é outro. O trem anda cinco vezes por segundo: a barra só se refaz quando o que ela diz muda.
 */
const velocidadeEscrita = (v: number): string => (v === 0 ? 'Parado' : `${v} ${v === 1 ? 'casa' : 'casas'} por segundo`)

interface Situacao {
  v: number
  marcha: 0 | 1 | 2
  invertendo: boolean
  nomes: string[]
  /** O nome de quem o parou. */
  parou: string | null
  /** Pausa da cena ou batalha. */
  cenaParada: boolean
  porque: PorqueParado | null
  metro: boolean
  parada: NaParada | null
}

/** Ele está numa estação, ou de portas abertas fora dela. */
interface NaParada {
  /** `null` = fora de estação. */
  nome: string | null
  /** Segundos até sair; `null` = só quando o mestre mandar. */
  sai: number | null
  /** Só no metrô. */
  abertas: boolean
}

/** Tudo de que a barra fala: quem sobe no trem parado muda só o mapa, e a batalha que começa, só a store dela. */
const DE_ONDE_SAI: readonly { subscribe: (avisar: () => void) => () => void }[] = [useTrensStore, useMapStore, useAdventureStore, useBatalhaStore, useBatalhaDBTStore, usePausaDosNpcsStore]
function ouvirTudo(avisar: () => void): () => void {
  const largar = DE_ONDE_SAI.map((store) => store.subscribe(avisar))
  return () => largar.forEach((solta) => solta())
}

/** O que a barra diz agora, em texto: o mesmo enquanto nada muda. */
function lerSituacao(tremId: string): string {
  const cena = cenaDoTrem(tremId)
  const vivo = cena === null ? undefined : useTrensStore.getState().trens.get(chaveDoTrem(cena.sceneId, tremId))
  if (cena === null || vivo === undefined) return ''
  const { sceneId, map } = cena
  const { v, marcha, invertendo, naEstacao } = vivo.estado
  const metro = vivo.percurso.tipo === 'metro'
  const falta = naEstacao === null ? null : saiEm(naEstacao, metro)
  const parada = naEstacao === null ? null : { nome: map.estacoes?.find((e) => e.id === naEstacao.id)?.nome ?? null, sai: falta === null ? null : Math.ceil(falta), abertas: metro && portasAbertas(naEstacao) !== 0 }
  const nomes = quemVaiNoTrem(vivo, map.tokens).flatMap((p) => map.tokens.find((t) => t.id === p.tokenId)?.name ?? [])
  const situacao: Situacao = { v: v === 0 ? 0 : Math.max(1, Math.round(v)), marcha, invertendo, nomes, parou: vivo.bloqueio?.nome ?? null, cenaParada: cenaParada(sceneId, map), porque: vivo.porque, metro, parada }
  return JSON.stringify(situacao)
}

function useSituacao(tremId: string): Situacao | null {
  const texto = useSyncExternalStore(ouvirTudo, () => lerSituacao(tremId))
  return texto === '' ? null : (JSON.parse(texto) as Situacao) // o texto é o de cima, feito de uma `Situacao`
}

function dizerNaParada({ nome, sai, abertas }: NaParada, marcha: number): string {
  const onde = nome === null ? 'Parado' : nome.trim() === '' ? 'Parado na estação' : `Parado em ${nome}`
  if (sai === null) return abertas ? `${onde}, de portas abertas` : onde
  return marcha === 0 ? `${onde}. Acelere para sair.` : `${onde}: sai em ${sai} s`
}

function dizer({ v, marcha, invertendo, cenaParada: semAndar, porque, parada }: Situacao, sozinho: boolean): string {
  if (semAndar) return 'Parado: a cena está pausada ou em batalha'
  if (parada !== null) return dizerNaParada(parada, marcha)
  if (invertendo) return 'Freando para inverter'
  if (porque === 'outro-trem') return 'Parado: há outro trem na frente.'
  if (porque === 'fim') return sozinho ? 'Parado no fim da linha: volta sozinho.' : 'Parado no fim da linha. Use Inverter para voltar.'
  return velocidadeEscrita(v)
}

function voltarAosTrilhos(sceneId: string): void {
  // Trocar de cena à mão desliga o "Seguir", como na lista de Cenas.
  useFollowStore.getState().stop()
  useAdventureStore.getState().switchScene(sceneId)
}

/** `trilhosEm`: a cena dos trilhos, com o mestre dentro do metrô; `null` = ele está nela. */
function Barra({ trem, indice, caminhoDoMapa, trilhosEm }: { trem: Trem; indice: number; caminhoDoMapa: string | null; trilhosEm: string | null }) {
  const { abrir, acelerar, frear, inverter, apitar, deixarPassar, mexerNasPortas } = useTrensStore.getState()
  const mudarTrem = useMapStore((s) => s.mudarTrem)
  const [montando, setMontando] = useState(false)
  const situacao = useSituacao(trem.id)
  if (situacao === null) return null
  const { v, marcha, nomes, parou, porque, metro, parada, cenaParada: semAndar } = situacao
  const naoAcelera = semAndar || porque !== null
  // Andando não abrem, e as que já estão fechando terminam.
  const portasPresas = v > 0 || (parada !== null && !parada.abertas)
  const nome = nomeDoTrem(trem, indice)
  return (
    <div className="lb-trem" role="group" aria-label={nome}>
      {montando && trilhosEm === null && <MontarOTrem trem={trem} caminhoDoMapa={caminhoDoMapa} />}
      {parou !== null && (
        <div className="lb-trem__aviso" role="status">
          <span>O trem parou: {parou} está no trilho.</span>
          <button type="button" className="lb-btn lb-btn--compact" title="Só desta vez. Nenhum dano é aplicado sozinho." onClick={() => deixarPassar(trem.id)}>
            Deixar passar
          </button>
        </div>
      )}
      <div className="lb-trem__barra">
        <div className="lb-trem__texto">
          <strong className="lb-trem__nome">{nome}</strong>
          <span className="lb-trem__guia">{dizer(situacao, trem.sozinho !== undefined)}</span>
          {nomes.length > 0 && <span className="lb-trem__guia">A bordo: {nomes.join(', ')}</span>}
        </div>
        <div className="lb-trem__botoes">
          <button type="button" className="lb-btn lb-btn--compact" aria-disabled={marcha === 0} onClick={() => frear(trem.id)}>
            Frear
          </button>
          <span className="lb-trem__marchas" role="img" aria-label={`Marcha ${marcha} de 2`}>
            {[1, 2].map((m) => (
              <i key={m} data-acesa={marcha >= m || undefined} />
            ))}
          </span>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" aria-disabled={marcha === 2 || naoAcelera} onClick={() => !naoAcelera && acelerar(trem.id)}>
            Acelerar
          </button>
          <button type="button" className="lb-btn lb-btn--compact" title="Parado, vira na hora; andando, freia e volta." onClick={() => inverter(trem.id)}>
            Inverter
          </button>
          {metro && (
            <button type="button" className="lb-btn lb-btn--compact" aria-disabled={portasPresas} title="Numa estação abre só o lado da plataforma; fora dela, os dois." onClick={() => !portasPresas && mexerNasPortas(trem.id)}>
              {parada?.abertas === true ? 'Fechar as portas' : 'Abrir as portas'}
            </button>
          )}
          {!metro && parada !== null && marcha > 0 && (
            <button type="button" className="lb-btn lb-btn--compact" onClick={() => mexerNasPortas(trem.id)}>
              Sair já
            </button>
          )}
          <button type="button" className="lb-btn lb-btn--compact" title="Quem está a até 60 casas ouve, mesmo sem ver o trem." onClick={() => apitar(trem.id)}>
            Apitar
          </button>
          {trilhosEm === null ? (
            <>
              <button
                type="button"
                className="lb-btn lb-btn--compact"
                aria-pressed={trem.sozinho !== undefined}
                title="Dá a volta sem parar; numa linha com ponta, vai e volta."
                onClick={() => mudarTrem(trem.id, ({ sozinho, ...resto }) => (sozinho === undefined ? { ...resto, sozinho: { esperaS: ESPERA_NA_PONTA.fabrica } } : resto))}
              >
                Andar sozinho
              </button>
              <button type="button" className="lb-btn lb-btn--compact" aria-expanded={montando} onClick={() => setMontando(!montando)}>
                Montar
              </button>
            </>
          ) : (
            <button type="button" className="lb-btn lb-btn--compact" onClick={() => voltarAosTrilhos(trilhosEm)}>
              Voltar aos trilhos
            </button>
          )}
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => abrir(null)}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

const ONDE_CLICAR: Readonly<Record<string, string>> = {
  [DONO_DO_TREM]: 'Clique na linha, onde a frente do trem vai ficar.',
  [DONO_DA_ESTACAO]: 'Clique ao lado da linha, onde fica a plataforma.',
}

function AvisoDoClique({ texto }: { texto: string }) {
  const desarmar = useEscolhaNoMapaStore((s) => s.desarmar)
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      desarmar()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [desarmar])
  return (
    <div className="lb-trem lb-trem__aviso" role="status">
      <span>{texto}</span>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={desarmar}>
        Cancelar <kbd>Esc</kbd>
      </button>
    </div>
  )
}

/** O trem do console, da cena aberta ou da dos trilhos; o mesmo objeto enquanto ele não muda no mapa. */
const oTrem = (aberto: string | null): Trem | undefined => (aberto === null ? undefined : cenaDoTrem(aberto)?.map.trens?.find((t) => t.id === aberto))

/** `caminhoDoMapa`: o do mapa solto aberto, que vira aventura quando o metrô ganha a cena de dentro. */
export function ConsoleDoTrem({ caminhoDoMapa }: { caminhoDoMapa: string | null }) {
  const aberto = useTrensStore((s) => s.aberto)
  const ondeClicar = useEscolhaNoMapaStore((s) => ONDE_CLICAR[s.escolha?.dono ?? ''])
  const daquiMesmo = useMapStore((s) => s.map.trens?.some((t) => t.id === aberto) === true)
  const trem = useSyncExternalStore(ouvirTudo, () => oTrem(aberto))
  if (ondeClicar === undefined && trem === undefined) return null
  const casca = document.querySelector<HTMLElement>('.lb-editor__canvas')
  if (casca === null) return null
  const cena = trem === undefined ? null : cenaDoTrem(trem.id)
  return createPortal(
    <div className="lb-trem-pe">
      {ondeClicar !== undefined && <AvisoDoClique texto={ondeClicar} />}
      {trem !== undefined && cena !== null && <Barra key={trem.id} trem={trem} indice={(cena.map.trens ?? []).indexOf(trem)} caminhoDoMapa={caminhoDoMapa} trilhosEm={daquiMesmo ? null : cena.sceneId} />}
    </div>,
    casca,
  )
}
