import { useId } from 'react'
import { salaNaZonaOculta } from '../lib/nevoa/salaNaZonaOculta'
import { useMapStore } from '../stores/mapStore'
import { usePausaDosSonsDaMesa } from '../stores/pausaDosSonsDaMesa'
import { useZonaReveladaPara } from '../stores/revelacoesDaMesaStore'
import { useVideoDaVezStore } from '../stores/videoDaVezStore'
import { videoDaFonte } from '../lib/sons/youtube/refDoYoutube'
import type { Region, SomDaSala, SomDoObjeto } from '../types/map'
import { chegadaDoSom, ouvidosDaSala, outroVideoTomaAVez, palavraDoVolume, porQueNaoOuve, salaEscondida, type ChegadaDoSom, type PorQueNaoOuve, SOM_DA_SALA_PADRAO, SOM_PELA_PORTA, TEXTO_MAX_DO_SOM, TEXTO_PADRAO_DO_SOM, TEXTO_PADRAO_DO_VAZAMENTO, VAZAMENTO_PADRAO } from '../regras/somPelaPorta'
import { AjustesDoSom, Deslizante } from './livro/BrilhoESomDoObjetoFicha'
import { Toggle } from './Toggle'
import './somDaSala.css'

/**
 * SOM PELA PORTA (ideia 7), a ficha "Som da sala" do painel da Sala: o som enche a sala e sai pelas portas; cada porta
 * fechada no caminho abafa, parede corta. "Faz som" e, na sala secreta, "Deixar vazar" são chaves com valor;
 * "Porta fechada abafa" é um deslizante (de 10% a 100%, nunca desligado). Embaixo, quem ouve agora e como (a mesma regra que vai a cada jogadora,
 * `regras/somPelaPorta.ts`). Clicar numa porta no mapa abre ou fecha, e a linha muda na hora.
 */

/** Até quantas fichas a linha "Quem ouve agora" lista. */
const FICHAS_NA_LISTA = 6

const porcento = (n: number): string => `${Math.round(n * 100)}%`

/** Volta ao som da sala o que é da porta (o ajuste do objeto não sabe dele). */
function comOQueEDaSala(base: SomDoObjeto, som: SomDaSala): SomDaSala {
  return {
    ...base,
    ...(som.abafa === undefined ? {} : { abafa: som.abafa }),
    ...(som.texto === undefined ? {} : { texto: som.texto }),
    ...(som.vaza === undefined ? {} : { vaza: som.vaza }),
  }
}

const MOTIVO: Record<PorQueNaoOuve, string> = {
  segredo: 'sala secreta: calada para quem não a conhece',
  zona: 'na zona oculta: calada até você revelar a zona',
  fora: 'fora do mapa: os jogadores não ouvem o que está além da borda',
  portas: 'portas fechadas demais no caminho',
  longe: 'longe demais ou atrás de parede',
}

const casasEPortas = (c: ChegadaDoSom): string =>
  `a ${c.casas} ${c.casas === 1 ? 'casa' : 'casas'}${c.portas > 0 ? `, ${c.portas} ${c.vaza ? (c.portas === 1 ? 'parede' : 'paredes') : c.portas === 1 ? 'porta fechada' : 'portas fechadas'}` : ''}`

/**
 * Quem ouve agora: a ficha, a barrinha do volume, como chega e por onde (como no protótipo). Pela mesma regra do fio.
 * Com "Das salas" pausada (a pílula em cima do mapa), quem ouviria lê "pausado" e a barrinha zera: bate com
 * "Sai para a …: nada" embaixo do mapa (volta 3 do conselho).
 */
function QuemOuve({ sala }: { sala: Region }) {
  const map = useMapStore((state) => state.map)
  const pausada = usePausaDosSonsDaMesa((state) => state.salas)
  const zonaReveladaPara = useZonaReveladaPara()
  const videoDaVez = useVideoDaVezStore((state) => state.porFicha)
  // A ficha com vida (o NPC da rotina) não é de jogadora: fica fora da lista; quem ouve é a regra do host.
  const fichas = ouvidosDaSala(sala, map.tokens.filter((t) => t.vida === undefined)).slice(0, FICHAS_NA_LISTA)
  return (
    <div className="lb-field">
      <span className="lb-label">Quem ouve agora</span>
      {fichas.length === 0 ? (
        <p className="lb-field__hint">Ponha uma ficha no mapa para ver quem ouve.</p>
      ) : (
        <ul className="lb-som-da-sala__quem" aria-label="Quem ouve agora">
          {fichas.map((t) => {
            const opcoes = { conhece: false, zonaRevelada: zonaReveladaPara(t.id) }
            const chega = chegadaDoSom(map, sala, t, opcoes)
            // Cada um ouve um YouTube por vez: com o dono na mesa, vale a escolha do host.
            const perdeAVez = chega !== null && outroVideoTomaAVez(map, sala, t, opcoes, videoDaVez[t.id])
            const c = perdeAVez ? null : chega
            const ouviria = c === null ? 'não ouve' : c.dentro ? 'ouve inteiro' : `${palavraDoVolume(c.volume)}${c.abafado ? ', abafado' : ''}`
            const como = c !== null && pausada ? 'pausado' : ouviria
            const caminho = perdeAVez ? 'outro som do YouTube está na vez' : c === null ? MOTIVO[porQueNaoOuve(map, sala, t, opcoes)] : c.dentro ? 'está na sala' : casasEPortas(c)
            const onde = c !== null && pausada ? `você pausou "Das salas" (${caminho})` : caminho
            return (
              <li key={t.id} className="lb-som-da-sala__ficha">
                <span className="lb-som-da-sala__nome">{t.name}</span>
                <span className="lb-som-da-sala__barra" aria-hidden="true">
                  <i style={{ width: porcento(pausada ? 0 : (c?.volume ?? 0)) }} />
                </span>
                <span className="lb-som-da-sala__como">{como}</span>
                <span className="lb-field__hint lb-som-da-sala__onde">{onde}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function SomDaSalaControls({ sala }: { sala: Region }) {
  const setRegionSom = useMapStore((state) => state.setRegionSom)
  const regions = useMapStore((state) => state.map.regions)
  const ids = useId()
  const som = sala.som
  const faz = som !== undefined && som.desligado !== true
  const naZona = useMapStore((state) => salaNaZonaOculta(state.map, sala))
  const secreta = naZona || salaEscondida(regions, sala)
  const mudar = (novo: SomDaSala, arrasto?: string) => setRegionSom(sala.id, novo, arrasto)
  const trocarSom = (ligado: boolean) => {
    const { desligado: _desligado, ...ajustes } = som ?? SOM_DA_SALA_PADRAO
    mudar(ligado ? ajustes : { ...ajustes, desligado: true })
  }
  return (
    <section className="lb-section lb-brilho-e-som" aria-label="Som da sala">
      <Toggle label="Faz som" checked={faz} describedBy={`${ids}-som`} onChange={trocarSom} />
      <p className="lb-field__hint" id={`${ids}-som`}>
        O som enche a sala e sai pelas portas. Cada porta fechada no caminho abafa; parede corta. Cada jogador ouve só o que a ficha dele ouviria.
      </p>
      {faz && (
        <>
          <QuemOuve sala={sala} />
          <AjustesDoSom naSala som={som} mudar={(base, arrasto) => mudar(comOQueEDaSala(base, som), arrasto)} />
          <Deslizante
            rotulo="Porta fechada abafa"
            valor={som.abafa ?? SOM_PELA_PORTA.abafaPadrao}
            mostra={porcento(som.abafa ?? SOM_PELA_PORTA.abafaPadrao)}
            {...SOM_PELA_PORTA.abafa}
            passo={0.05}
            onChange={(abafa) => mudar({ ...som, abafa }, 'abafa')}
          />
          <div className="lb-field">
            <label className="lb-label" htmlFor={`${ids}-texto`}>
              O que o jogador lê
            </label>
            <input id={`${ids}-texto`} className="lb-input" type="text" maxLength={TEXTO_MAX_DO_SOM} placeholder={TEXTO_PADRAO_DO_SOM} value={som.texto ?? ''} onChange={(event) => mudar({ ...som, texto: event.target.value }, 'texto')} />
          </div>
          {secreta && (
            <>
              <p className="lb-field__hint" id={`${ids}-segredo`}>
                {naZona
                  ? 'Sala na zona oculta: o som fica calado para os jogadores, até para quem pisa lá dentro, enquanto você não revelar a zona.'
                  : 'Sala secreta: o som fica calado para quem não a conhece, seja sala escondida dos jogadores ou passagem secreta ainda não achada, qualquer uma das duas. Quem está dentro ouve.'}
              </p>
              <Toggle
                label="Deixar vazar"
                checked={som.vaza !== undefined}
                describedBy={`${ids}-vaza`}
                onChange={(ligado) => {
                  const { vaza: _vaza, ...semVaza } = som
                  mudar(ligado ? { ...semVaza, vaza: VAZAMENTO_PADRAO } : semVaza)
                }}
              />
              {/* `--fixa`: é aviso, não explicação (volta 2 do conselho: as três frases da sala secreta à vista, inteiras). */}
              <p className="lb-field__hint lb-field__hint--fixa" id={`${ids}-vaza`}>
                Sai o próprio som da sala, {videoDaFonte(som.fonte) === null ? 'baixo e abafado' : 'mais baixo'}, sem dizer de que lado. O ouvido pode reconhecer o som mesmo com o texto “{som.vaza?.texto ?? TEXTO_PADRAO_DO_VAZAMENTO}”.
              </p>
              {som.vaza !== undefined && (
                <Deslizante rotulo="Quanto vaza" valor={som.vaza.volume} mostra={porcento(som.vaza.volume)} {...SOM_PELA_PORTA.vazaVolume} passo={0.05} onChange={(volume) => mudar({ ...som, vaza: { ...som.vaza, volume } }, 'vaza')} />
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
