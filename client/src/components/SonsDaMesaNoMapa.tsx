import { useMemo } from 'react'
import { useMapStore } from '../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../stores/pausaDosSonsDaMesa'
import { useZonaReveladaPara } from '../stores/revelacoesDaMesaStore'
import { useVideoDaVezStore } from '../stores/videoDaVezStore'
import type { MapData, Region } from '../types/map'
import { chegadaDoSom, ouvidosDaSala, outroVideoTomaAVez, porQueNaoOuve, somDaSalaLigado, type PorQueNaoOuve } from '../regras/somPelaPorta'
import './sonsDaMesaNoMapa.css'

/**
 * SOM PELA PORTA (ideia 7, volta 2 do conselho), por cima do mapa do mestre (protótipo, fotos 1, 5 e 7):
 *  - em cima, as duas pausas: "Da cena" (música e efeitos da aba Sons) e "Das salas" (o som das salas, para todos). Um
 *    clique pausa, outro traz de volta (`stores/pausaDosSonsDaMesa.ts`);
 *  - embaixo, o que sai e o que fica: "Sai para a Lara: Oficina" e "Fica com você: Cofre (sala secreta)". A conta é a
 *    mesma regra que vai a cada jogadora (`regras/somPelaPorta.ts`), sobre as fichas dos jogadores da sala.
 * Só aparece com alguma sala com som no mapa (ou com uma pausa ligada).
 */

const POR_QUE: Record<PorQueNaoOuve | 'outroVideo', string> = { segredo: 'sala secreta', zona: 'na zona oculta', fora: 'fora do mapa', portas: 'portas demais', longe: 'longe', outroVideo: 'outro som do YouTube está na vez' }
/** Até quantos nomes cada linha mostra antes do "e mais N". */
const NOMES_NA_LINHA = 3

interface Saida {
  vai: { ficha: string; salas: string[] }[]
  fica: string[]
}

const nomeDaSala = (sala: Region): string => sala.room?.name?.trim() || 'Sala sem nome'

function juntos(nomes: readonly string[]): string {
  if (nomes.length === 0) return 'nada'
  if (nomes.length <= NOMES_NA_LINHA) return nomes.join(', ')
  return `${nomes.slice(0, NOMES_NA_LINHA - 1).join(', ')} e mais ${nomes.length - (NOMES_NA_LINHA - 1)}`
}

/** O que sai para cada ficha e o que fica com o mestre, com o porquê. Só fichas à mostra, no piso da sala. */
function saidaDosSons(map: MapData, fichas: readonly string[], pausadas: boolean, zonaReveladaPara: ReturnType<typeof useZonaReveladaPara>, videoDaVez: Readonly<Record<string, string>>): Saida {
  const salas = map.regions.filter((r) => somDaSalaLigado(r) !== undefined)
  const naMesa = fichas.flatMap((id) => {
    const token = map.tokens.find((t) => t.id === id && t.hidden !== true)
    return token === undefined ? [] : [{ nome: token.name, token }]
  })
  if (pausadas) return { vai: naMesa.map((f) => ({ ficha: f.nome, salas: [] })), fica: salas.length === 0 ? [] : [`${juntos(salas.map(nomeDaSala))} (você pausou)`] }
  const vai = naMesa.map((f) => ({ ficha: f.nome, salas: [] as string[] }))
  const porMotivo = new Map<string, string[]>()
  for (const sala of salas) {
    let chegou = false
    let motivo: PorQueNaoOuve | 'outroVideo' | 'ninguem' = 'ninguem'
    const ouvem = new Set(ouvidosDaSala(sala, naMesa.map((f) => f.token)))
    naMesa.forEach((f, i) => {
      if (!ouvem.has(f.token)) return
      const opcoes = { conhece: false, zonaRevelada: zonaReveladaPara(f.token.id) }
      if (chegadaDoSom(map, sala, f.token, opcoes) !== null) {
        // Cada jogador ouve um YouTube por vez: vale a escolha do host.
        if (outroVideoTomaAVez(map, sala, f.token, opcoes, videoDaVez[f.token.id])) {
          motivo = 'outroVideo'
          return
        }
        chegou = true
        vai[i]?.salas.push(nomeDaSala(sala))
      } else if (motivo !== 'segredo') motivo = porQueNaoOuve(map, sala, f.token, opcoes)
    })
    if (chegou) continue
    const porque = motivo === 'ninguem' ? 'ninguém na mesa' : POR_QUE[motivo]
    porMotivo.set(porque, [...(porMotivo.get(porque) ?? []), nomeDaSala(sala)])
  }
  return { vai, fica: [...porMotivo].map(([porque, nomes]) => `${juntos(nomes)} (${porque})`) }
}

function IconeDaPausa({ pausada }: { pausada: boolean }) {
  return (
    <svg className="lb-sons-mesa__icone" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      {pausada ? <path d="M3 1.8 10 6l-7 4.2z" fill="currentColor" /> : <path d="M3 2h2v8H3zM7 2h2v8H7z" fill="currentColor" />}
    </svg>
  )
}

/** `fichasDosJogadores`: os ids das fichas que os jogadores da sala controlam. */
export function SonsDaMesaNoMapa({ fichasDosJogadores }: { fichasDosJogadores: readonly string[] }) {
  const map = useMapStore((state) => state.map)
  const { cena, salas, alternarCena, alternarSalas } = usePausaDosSonsDaMesa()
  const zonaReveladaPara = useZonaReveladaPara()
  const videoDaVez = useVideoDaVezStore((state) => state.porFicha)
  const soando = map.regions.filter((r) => somDaSalaLigado(r) !== undefined).length
  // A lista chega nova a cada render da tela: a conta só refaz quando os ids mudam (a chave resume a lista).
  const chaveDasFichas = fichasDosJogadores.join('\n')
  const saida = useMemo(() => saidaDosSons(map, chaveDasFichas === '' ? [] : chaveDasFichas.split('\n'), salas, zonaReveladaPara, videoDaVez), [map, chaveDasFichas, salas, zonaReveladaPara, videoDaVez])
  if (soando === 0 && !cena && !salas) return null
  return (
    <>
      <div className="lb-sons-mesa__pausas" role="group" aria-label="Pausar os sons">
        <button type="button" className="lb-sons-mesa__pilula" aria-pressed={cena} onClick={alternarCena} title={cena ? 'Trazer de volta a música e os efeitos' : 'Pausar a música e os efeitos para todos'}>
          <span>Da cena: {cena ? 'pausada' : 'música e efeitos'}</span>
          <IconeDaPausa pausada={cena} />
        </button>
        <button type="button" className="lb-sons-mesa__pilula lb-sons-mesa__pilula--salas" aria-pressed={salas} onClick={alternarSalas} title={salas ? 'Trazer de volta o som das salas' : 'Pausar o som das salas para todos'}>
          <span>Das salas: {salas ? 'pausadas' : `${soando} soando`}</span>
          <IconeDaPausa pausada={salas} />
        </button>
      </div>
      <div className="lb-sons-mesa__saida" aria-label="O que sai e o que fica" role="group">
        {saida.vai.map((linha) => (
          <p key={linha.ficha} className="lb-sons-mesa__linha">
            <b>Sai para a {linha.ficha}</b>
            <span>{juntos(linha.salas)}</span>
          </p>
        ))}
        {saida.fica.length > 0 && (
          <p className="lb-sons-mesa__linha lb-sons-mesa__linha--fica">
            <b>Fica com você</b>
            <span>{saida.fica.join(' · ')}</span>
          </p>
        )}
      </div>
    </>
  )
}
