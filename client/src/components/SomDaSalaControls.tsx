import { useId } from 'react'
import { useMapStore } from '../stores/mapStore'
import type { Region, SomDaSala, SomDoObjeto } from '../types/map'
import { chegadaDoSom, palavraDoVolume, salaEscondida, SOM_PELA_PORTA, TEXTO_PADRAO_DO_SOM, TEXTO_PADRAO_DO_VAZAMENTO } from '../regras/somPelaPorta'
import { AjustesDoSom, Deslizante } from './livro/BrilhoESomDoObjetoFicha'
import { Toggle } from './Toggle'

/**
 * SOM PELA PORTA (ideia 7), a ficha "Som da sala" do painel da Sala: o som enche a sala e sai pelas portas; cada porta
 * fechada no caminho abafa, parede corta. Cada efeito é uma chave com valor: "Faz som", "Porta fechada abafa" e, na
 * sala secreta, "Deixar vazar". Embaixo, quem ouve agora e como (a mesma regra que vai a cada jogadora,
 * `regras/somPelaPorta.ts`). Clicar numa porta no mapa abre ou fecha, e a linha muda na hora.
 */

/** O som de quem acabou de ligar: a máquina pronta, médio, 12 casas, a porta tirando 60%. */
export const SOM_DA_SALA_PADRAO: SomDaSala = { fonte: 'pronto:maquina', volume: 0.7, alcance: 12, abafa: SOM_PELA_PORTA.abafaPadrao }
const VAZA_PADRAO = { volume: 0.35 }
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

function QuemOuve({ sala }: { sala: Region }) {
  const map = useMapStore((state) => state.map)
  const fichas = map.tokens.filter((t) => t.hidden !== true && t.vida === undefined && (t.piso ?? 0) === (sala.piso ?? 0)).slice(0, FICHAS_NA_LISTA)
  if (fichas.length === 0) return <p className="lb-field__hint">Ponha uma ficha no mapa para ver quem ouve.</p>
  return (
    <ul className="lb-field__hint" aria-label="Quem ouve agora" data-quem-ouve>
      {fichas.map((t) => {
        const c = chegadaDoSom(map, sala, t, { conhece: false })
        const como =
          c === null
            ? 'não ouve'
            : c.dentro
              ? 'ouve inteiro (está na sala)'
              : `${palavraDoVolume(c.volume)}${c.abafado ? ', abafado' : ''}${c.portas > 0 ? ` (${c.portas} ${c.vaza ? 'parede' : c.portas === 1 ? 'porta fechada' : 'portas fechadas'})` : ''}`
        return (
          <li key={t.id}>
            {t.name}: {como}
          </li>
        )
      })}
    </ul>
  )
}

export function SomDaSalaControls({ sala }: { sala: Region }) {
  const setRegionSom = useMapStore((state) => state.setRegionSom)
  const regions = useMapStore((state) => state.map.regions)
  const ids = useId()
  const som = sala.som
  const faz = som !== undefined && som.desligado !== true
  const secreta = salaEscondida(regions, sala)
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
          <AjustesDoSom som={som} mudar={(base, arrasto) => mudar(comOQueEDaSala(base, som), arrasto)} />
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
            <input id={`${ids}-texto`} className="lb-input" type="text" maxLength={60} placeholder={TEXTO_PADRAO_DO_SOM} value={som.texto ?? ''} onChange={(event) => mudar({ ...som, texto: event.target.value }, 'texto')} />
          </div>
          {secreta && (
            <>
              <p className="lb-field__hint" id={`${ids}-segredo`}>
                Sala secreta: o som fica calado para quem não a conhece, seja sala escondida dos jogadores ou passagem secreta ainda não achada, qualquer uma das duas. Quem está dentro ouve.
              </p>
              <Toggle
                label="Deixar vazar"
                checked={som.vaza !== undefined}
                describedBy={`${ids}-vaza`}
                onChange={(ligado) => {
                  const { vaza: _vaza, ...semVaza } = som
                  mudar(ligado ? { ...semVaza, vaza: VAZA_PADRAO } : semVaza)
                }}
              />
              <p className="lb-field__hint" id={`${ids}-vaza`}>
                Sai o próprio som da sala, baixo e abafado, sem dizer de que lado. O ouvido pode reconhecer o som mesmo com o texto “{som.vaza?.texto ?? TEXTO_PADRAO_DO_VAZAMENTO}”.
              </p>
              {som.vaza !== undefined && (
                <Deslizante rotulo="Quanto vaza" valor={som.vaza.volume} mostra={porcento(som.vaza.volume)} {...SOM_PELA_PORTA.vazaVolume} passo={0.05} onChange={(volume) => mudar({ ...som, vaza: { ...som.vaza, volume } }, 'vaza')} />
              )}
            </>
          )}
          <span className="lb-label">Quem ouve agora</span>
          <QuemOuve sala={sala} />
        </>
      )}
    </section>
  )
}
