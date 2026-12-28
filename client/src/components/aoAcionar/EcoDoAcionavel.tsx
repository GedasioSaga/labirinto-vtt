/**
 * O "ECO" na ficha da alavanca e do objeto que se aciona (27/12/2026, `regras/ecoDoMecanismo.ts`): a porta abre longe, cai
 * poeira lá, e quem está perto ouve de que lado veio. À vista, o que se decide sempre; em "Mais opções do eco", os números.
 * O que uma escolha desligou some da ficha: nenhum controle aqui mexe em algo que não vai acontecer.
 */
import { useId } from 'react'
import { FRASE_DA_AUTOMACAO_MAX } from '../../regras/automacao/limites'
import { ALCANCE_DO_ECO, O_QUE_MAX, O_QUE_PADRAO, temAlvoPesado } from '../../regras/ecoDoMecanismo'
import { leverNoticeText } from '../../player/leverNotice'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import { Toggle } from '../Toggle'
import { NumeroComPassos } from './LinhaDoEfeito'
import './aoAcionar.css'

const TEXTOS = {
  eco: 'Eco',
  sobreEco: 'A coisa pesada que isto move é sentida longe daqui.',
  semAlvo: 'O eco só sai com porta, comporta, grade, jaula ou portão. A frase de quem puxou só aparece quando isto faz alguma coisa.',
  noLugar: 'No lugar',
  sobreNoLugar: 'Quem vê a coisa se mexer vê a poeira cair, sente o tremor e ouve a pedra raspar.',
  porPerto: 'Por perto',
  frase: 'O que lê quem puxou',
  mais: 'Mais opções do eco',
  npcs: 'Os NPCs também ouvem',
  sobreNpcs: 'Os NPCs com rotina que estiverem ao alcance reagem como a qualquer barulho.',
  alcance: 'Até onde se ouve',
  sobreAlcance: 'Cada porta fechada no caminho gasta 4 casas, e cada parede, 8.',
  oQue: 'O que lê quem só ouve',
  sobreOQue: 'A direção entra sozinha no fim.',
  poeira: 'Poeira',
  tremor: 'Tremor',
  som: 'Som',
} as const

type Forca = 'poeira' | 'tremor' | 'som'
const PORCENTO = { minimo: 0, maximo: 100, padrao: 100 }
const emPorcento = (n: number): string => (n === 0 ? 'sem' : `${n}%`)
const emCasas = (n: number): string => `${n} casas`

export function EcoDoAcionavel({ acionavel }: { acionavel: AcionavelDoMapa }) {
  const ids = useId()
  const peca = useMapStore((s) => (acionavel.tipo === 'objeto' ? s.map.props.find((p) => p.id === acionavel.id) : s.map.pins.find((p) => p.id === acionavel.id)))
  if (peca === undefined) return null

  const { eco } = peca
  const mobilia = 'mobilia' in peca ? peca.mobilia : undefined
  const ligado = eco !== undefined && eco.desligado !== true
  const atual: EcoDoMecanismo = eco ?? {}
  // `undefined` apaga o campo; a fatia grava só o que não é de fábrica.
  const mudar = (campos: EcoDoMecanismo, juntar?: string) =>
    useMapStore.getState().mudarEco(acionavel, { ...atual, ...campos }, juntar === undefined ? undefined : `eco:${acionavel.id}:${juntar}`)

  const noLugar = atual.semLugar !== true
  const porPerto = atual.semPerto !== true
  const npcs = atual.npcs === true
  const oQue = atual.oQue ?? O_QUE_PADRAO

  const forca = (campo: Forca, gravar: (valor: number) => void) => (
    <div className="lb-ao-acionar__linha">
      <span className="lb-label">{TEXTOS[campo]}</span>
      <NumeroComPassos rotulo={TEXTOS[campo]} valor={Math.round((atual[campo] ?? 1) * 100)} faixa={PORCENTO} passo={10} mostrar={emPorcento} onChange={(n) => gravar(n / 100)} />
    </div>
  )

  return (
    <div className="lb-field" data-eco="">
      <Toggle label={TEXTOS.eco} checked={ligado} describedBy={`${ids}-eco`} onChange={(liga) => mudar({ desligado: liga ? undefined : true })} />
      <p className="lb-field__hint" id={`${ids}-eco`}>
        {ligado && !temAlvoPesado(peca) ? TEXTOS.semAlvo : TEXTOS.sobreEco}
      </p>
      {ligado && (
        <>
          <div className="lb-field">
            <Toggle label={TEXTOS.noLugar} checked={noLugar} describedBy={`${ids}-lugar`} onChange={(sim) => mudar({ semLugar: sim ? undefined : true })} />
            <p className="lb-field__hint" id={`${ids}-lugar`}>
              {TEXTOS.sobreNoLugar}
            </p>
          </div>
          <div className="lb-field">
            <Toggle label={TEXTOS.porPerto} checked={porPerto} describedBy={`${ids}-perto`} onChange={(sim) => mudar({ semPerto: sim ? undefined : true })} />
            <p className="lb-field__hint" id={`${ids}-perto`}>
              Quem está perto e não vê lê “{oQue} a leste”.
            </p>
          </div>
          <div className="lb-field">
            <label className="lb-label" htmlFor={`${ids}-frase`}>
              {TEXTOS.frase}
            </label>
            <input id={`${ids}-frase`} className="gr-entrada" maxLength={FRASE_DA_AUTOMACAO_MAX} placeholder={leverNoticeText('pulled', mobilia)} value={atual.frase ?? ''} onChange={(e) => mudar({ frase: e.target.value }, 'frase')} />
          </div>
          <details className="lb-ao-acionar__mais">
            <summary>
              <b>{TEXTOS.mais}</b>
              {(porPerto || npcs) && ` · ouve-se a até ${emCasas(atual.alcance ?? ALCANCE_DO_ECO.padrao)}`}
            </summary>
            <div className="lb-ao-acionar__mais-corpo">
              <div className="lb-field">
                <Toggle label={TEXTOS.npcs} checked={npcs} describedBy={`${ids}-npcs`} onChange={(sim) => mudar({ npcs: sim ? true : undefined })} />
                <p className="lb-field__hint" id={`${ids}-npcs`}>
                  {TEXTOS.sobreNpcs}
                </p>
              </div>
              {(porPerto || npcs) && (
                <div className="lb-field">
                  <div className="lb-ao-acionar__linha">
                    <span className="lb-label">{TEXTOS.alcance}</span>
                    <NumeroComPassos rotulo={TEXTOS.alcance} valor={atual.alcance ?? ALCANCE_DO_ECO.padrao} faixa={ALCANCE_DO_ECO} passo={1} mostrar={emCasas} onChange={(alcance) => mudar({ alcance }, 'alcance')} />
                  </div>
                  <p className="lb-field__hint">{TEXTOS.sobreAlcance}</p>
                </div>
              )}
              {porPerto && (
                <div className="lb-field">
                  <label className="lb-label" htmlFor={`${ids}-oque`}>
                    {TEXTOS.oQue}
                  </label>
                  <input id={`${ids}-oque`} className="gr-entrada" maxLength={O_QUE_MAX} placeholder={O_QUE_PADRAO} aria-describedby={`${ids}-dica-oque`} value={atual.oQue ?? ''} onChange={(e) => mudar({ oQue: e.target.value }, 'oQue')} />
                  <p className="lb-field__hint" id={`${ids}-dica-oque`}>
                    {TEXTOS.sobreOQue}
                  </p>
                </div>
              )}
              {noLugar && forca('poeira', (poeira) => mudar({ poeira }, 'poeira'))}
              {noLugar && forca('tremor', (tremor) => mudar({ tremor }, 'tremor'))}
              {(noLugar || porPerto) && forca('som', (som) => mudar({ som }, 'som'))}
            </div>
          </details>
        </>
      )}
    </div>
  )
}
