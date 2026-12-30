import type { PlataformaNoAr as Moldura } from '../../types/map'
import { useMapStore } from '../../stores/mapStore'
import {
  ALTURA_MAXIMA,
  CARAS_DA_PLATAFORMA,
  comAMudancaNaPlataforma,
  EMBAIXO_DA_PLATAFORMA,
  FORCA_MAXIMA,
  FORCA_MINIMA,
  LATERAL_MAXIMA,
  MATERIAL_DA_CARA,
  METAIS_DA_PLATAFORMA,
  PLATAFORMA_NOVA,
  plataformaEmVigor,
  temCoisaEmbaixo,
  temMetal,
  temParapeito,
  type MudancaDaPlataforma,
} from '../../regras/ceu/plataforma'
import { Toggle } from '../Toggle'
import './ceu.css'

/**
 * PLATAFORMA NO AR (30/12/2026): a chave que faz a peça de Chão flutuar, e tudo o que dá para mudar na moldura dela. A mesma seção na ferramenta
 * Chão (a próxima peça) e na ficha da peça já feita. Ligar, ou trocar de cara, põe o material que combina e tira a borda irregular: o recorte
 * dela apareceria por fora do metal. O mestre troca o material depois, se quiser.
 */

export interface PlataformaNoArProps {
  /** `null` = a peça não flutua. */
  readonly flutua: Moldura | null
  /** Prefixo dos ids: a seção aparece em dois lugares. */
  readonly id: string
  /** A peça que não conta como Chão não segura ninguém, e a dica avisa. */
  readonly contaComoChao: boolean
  readonly onChange: (flutua: Moldura | null, comEla?: { readonly material: string; readonly borda: 0 }) => void
}

interface EscolhaProps<T extends string> {
  readonly id: string
  readonly rotulo: string
  readonly opcoes: readonly { readonly id: T; readonly nome: string }[]
  readonly valor: T
  readonly escolher: (valor: T) => void
  /** A classe da amostra de cada opção (`ceu.css`); ausente = só o nome. */
  readonly amostra?: string
}

function Escolha<T extends string>({ id, rotulo, opcoes, valor, escolher, amostra }: EscolhaProps<T>) {
  return (
    <div className="lb-field">
      <span className="lb-label" id={`${id}-rotulo`}>
        {rotulo}
      </span>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={`${id}-rotulo`}>
        {opcoes.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="lb-seg__option" onClick={() => escolher(o.id)}>
            {amostra !== undefined && <span aria-hidden="true" className={`ceu-amostra ${amostra}--${o.id}`} />}
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  )
}

interface BarraProps {
  readonly id: string
  readonly rotulo: string
  readonly texto: string
  readonly valor: number
  readonly minimo: number
  readonly maximo: number
  readonly passo: number
  readonly mudar: (valor: number) => void
}

function Barra({ id, rotulo, texto, valor, minimo, maximo, passo, mudar }: BarraProps) {
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={minimo} max={maximo} step={passo} value={valor} aria-valuetext={texto} onChange={(evento) => mudar(Number(evento.target.value))} />
    </div>
  )
}

const emCasas = (casas: number): string => (casas === 0 ? 'nenhuma' : `${casas.toLocaleString('pt-BR')} ${casas === 1 ? 'casa' : 'casas'}`)

export function PlataformaNoAr({ flutua, id, contaComoChao, onChange }: PlataformaNoArProps) {
  const foraDoChaoSegura = useMapStore((s) => s.map.offFloor !== 'free')
  const ligar = (liga: boolean): void => {
    if (liga) onChange(PLATAFORMA_NOVA, { material: MATERIAL_DA_CARA[PLATAFORMA_NOVA.cara], borda: 0 })
    else onChange(null)
  }
  if (flutua === null) {
    return (
      <div className="ceu-plataforma">
        <Toggle label="Plataforma no ar" checked={false} onChange={ligar} describedBy={`${id}-dica`} />
        <p id={`${id}-dica`} className="lb-field__hint">
          O chão flutua sobre as nuvens, com a lateral à mostra e a beira que segura quem joga.
        </p>
      </div>
    )
  }
  const agora = plataformaEmVigor(flutua)
  const mudar = (mudanca: MudancaDaPlataforma): void => onChange(comAMudancaNaPlataforma(flutua, mudanca))
  return (
    <div className="ceu-plataforma ceu-plataforma--ligada">
      <Toggle label="Plataforma no ar" checked onChange={ligar} />
      <Escolha
        id={`${id}-cara`}
        rotulo="Feita de"
        opcoes={CARAS_DA_PLATAFORMA}
        valor={agora.cara}
        amostra="ceu-cara"
        escolher={(cara) => {
          // Trocar de cara recomeça as medidas da nova: a descida da rocha não serve à passarela.
          const nova = comAMudancaNaPlataforma(flutua, { cara, lateral: undefined, altura: undefined, parapeito: undefined, embaixo: undefined })
          onChange(nova, { material: MATERIAL_DA_CARA[cara], borda: 0 })
        }}
      />
      {temMetal(agora.cara) && <Escolha id={`${id}-metal`} rotulo="Metal da beira" opcoes={METAIS_DA_PLATAFORMA} valor={agora.metal} amostra="ceu-metal" escolher={(metal) => mudar({ metal })} />}
      {temCoisaEmbaixo(agora.cara) && <Escolha id={`${id}-embaixo`} rotulo="Pendurado embaixo" opcoes={EMBAIXO_DA_PLATAFORMA} valor={agora.embaixo} escolher={(embaixo) => mudar({ embaixo })} />}
      <Barra id={`${id}-lateral`} rotulo="Lateral" texto={emCasas(agora.lateral)} valor={agora.lateral} minimo={0} maximo={LATERAL_MAXIMA} passo={0.1} mudar={(lateral) => mudar({ lateral })} />
      <Barra id={`${id}-altura`} rotulo="Altura sobre a nuvem" texto={`${agora.altura}%`} valor={agora.altura} minimo={0} maximo={ALTURA_MAXIMA} passo={5} mudar={(altura) => mudar({ altura })} />
      {temParapeito(agora.cara) && <Toggle label="Parapeito" checked={agora.parapeito} onChange={(parapeito) => mudar({ parapeito })} />}
      <Toggle label="A beira segura quem joga" checked={agora.segura} onChange={(segura) => mudar({ semBeirada: !segura })} describedBy={`${id}-segura`} />
      <p id={`${id}-segura`} className="lb-field__hint">
        {!agora.segura
          ? 'A beira é só desenho: qualquer um sai por ela.'
          : foraDoChaoSegura
            ? 'Fora do Chão ninguém anda nesta cena, então a borda já segura. Para cair, deixe "Fora do Chão" livre na página Cena.'
            : !contaComoChao
              ? 'Com "Conta como Chão" desligado, a beira não segura.'
              : 'Você atravessa, e quem voa também. Encostada em outro Chão ou numa ponte, ela abre a passagem.'}
      </p>
      <Toggle label="Balanço" checked={agora.balanco.ligado} onChange={(liga) => mudar({ balanco: { desligado: !liga } })} />
      {agora.balanco.ligado && <Barra id={`${id}-balanco`} rotulo="Força do balanço" texto={`${agora.balanco.valor}%`} valor={agora.balanco.valor} minimo={FORCA_MINIMA} maximo={FORCA_MAXIMA} passo={5} mudar={(valor) => mudar({ balanco: { valor } })} />}
      <Toggle label="Nuvem que passa embaixo" checked={agora.nuvens.ligado} onChange={(liga) => mudar({ nuvens: { desligado: !liga } })} />
      {agora.nuvens.ligado && (
        <>
          <Barra id={`${id}-nuvens`} rotulo="Força da nuvem" texto={`${agora.nuvens.valor}%`} valor={agora.nuvens.valor} minimo={FORCA_MINIMA} maximo={FORCA_MAXIMA} passo={5} mudar={(valor) => mudar({ nuvens: { valor } })} />
          <Barra id={`${id}-vento`} rotulo="Velocidade da nuvem" texto={`${agora.nuvens.velocidade}%`} valor={agora.nuvens.velocidade} minimo={FORCA_MINIMA} maximo={FORCA_MAXIMA} passo={5} mudar={(velocidade) => mudar({ nuvens: { velocidade } })} />
        </>
      )}
    </div>
  )
}
