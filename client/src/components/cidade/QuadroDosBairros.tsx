import { useMemo, useState } from 'react'
import { LIMITES_DO_FORMATO, TRACADOS_DO_BAIRRO, formatosDoTipo, valeNoFormato } from '../../regras/cidade/formatos/escolhas'
import { CORES_DO_BAIRRO, caraDoBairro } from '../../regras/cidade/formatos/manchas'
import { formatoNoCartao } from '../../regras/cidade/formatos/noCartao'
import { sorteioDe } from '../../regras/cidade/formatos/sorteio'
import { CLASSES, PALETAS_DO_IMPERIO, paletaDaClasse } from '../../regras/cidade/imperio/estilos'
import { PALETAS } from '../../regras/cidade/modelos'
import { mudarAperto, mudarCara, mudarFormato, sortearAsCaras } from '../../stores/cidade/formato'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import type { Agua } from '../../types/map'
import type { CidadeDoMapa, CidadePronta, PaletaDoBairro } from '../../types/mapa/cidade'
import type { CaraDoBairro, ManchaDaCidade } from '../../types/mapa/formatoDaCidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { Chave, Escolha, ReguaOuAutomatica } from './Escolha'
import { BlocoDoFormato, RefazerComEstas, ReguaDoFormato } from './EscolhasDoFormato'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'

const corDaPaleta = (id: PaletaDoBairro): string => ([...PALETAS, ...PALETAS_DO_IMPERIO].find((p) => p.id === id) ?? PALETAS[0]).tons[1][1]
const caminho = (p: readonly (readonly [number, number])[], fecha: boolean): string => `M${p.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}${fecha ? 'z' : ''}`
const emPares = (anel: readonly number[], casa: number): readonly (readonly [number, number])[] => Array.from({ length: Math.floor(anel.length / 2) }, (_, i) => [anel[i * 2] / casa, anel[i * 2 + 1] / casa])

/** A cidade em miniatura, com um número em cada bairro: a água, os bairros na cor do telhado e as muralhas. */
function Miniatura({ cidade, pronta, manchas, aguas, casa, naMao, pegar }: {
  readonly cidade: CidadeDoMapa
  readonly pronta: CidadePronta
  readonly manchas: readonly ManchaDaCidade[]
  readonly aguas: readonly Agua[] | undefined
  /** Quantos px de mundo mede uma casa da grade da cidade. */
  readonly casa: number
  readonly naMao: number
  readonly pegar: (k: number) => void
}) {
  const { origem: [x0, y0], lados: [largura, altura] } = pronta
  const { bairros, muralhas, mar } = cidade
  const desenho = useMemo(() => {
    const daCidade = mar === undefined ? undefined : aguas?.find((a) => a.id === mar.agua)
    const agua = daCidade === undefined ? '' : [daCidade.pontos.map(({ x, y }): readonly [number, number] => [x / casa, y / casa]), ...(daCidade.ilhas ?? []).map((anel) => emPares(anel, casa))].map((p) => caminho(p, true)).join('')
    return (
      <svg viewBox={`${x0} ${y0} ${largura} ${altura}`} className="lb-miniatura__mapa" aria-hidden="true">
        <path className="lb-m-terra" d={`M${x0} ${y0}h${largura}v${altura}h${-largura}z`} />
        {agua !== '' && <path className="lb-m-agua" fillRule="evenodd" d={agua} />}
        {bairros.map((b) => <path key={b.id} d={caminho(b.contorno, true)} style={{ fill: corDaPaleta(b.paleta) }} />)}
        {(muralhas ?? []).map((m) => <path key={m.id} className="lb-miniatura__muro" d={caminho(m.p, m.fechada)} />)}
      </svg>
    )
  }, [bairros, muralhas, mar, aguas, casa, x0, y0, largura, altura])
  return (
    <div className="lb-miniatura" role="group" aria-label="Escolha um bairro">
      {desenho}
      {manchas.map(([x, y], k) => (
        <button key={k} type="button" className="lb-miniatura__numero" aria-label={`Bairro ${k + 1}`} aria-pressed={k === naMao} style={{ left: `${(x / largura) * 100}%`, top: `${(y / altura) * 100}%` }} onClick={() => pegar(k)}>{k + 1}</button>
      ))}
    </div>
  )
}

/** O que o mestre muda no bairro que está na mão. */
function CaraDoBairroNaMao({ k, mancha, cidade, pronta }: { readonly k: number; readonly mancha: ManchaDaCidade; readonly cidade: CidadeDoMapa; readonly pronta: CidadePronta }) {
  const f = formatoNoCartao(useObraDaCidade((s) => s.escolhas))
  const pedida = f.caras[k] ?? null
  const cara = caraDoBairro(k, f, sorteioDe(pronta.semente).h)
  const estilo = cidade.imperio?.estilo
  // Na capital a cor é a de quem mora ali.
  const cores: readonly { readonly id: NonNullable<CaraDoBairro['cor']>; readonly nome: string; readonly paleta: PaletaDoBairro }[] = estilo === undefined
    ? CORES_DO_BAIRRO.map((id) => ({ id, paleta: id, nome: PALETAS.find((p) => p.id === id)?.nome ?? id }))
    : CLASSES.map(({ id, nome }) => ({ id, nome, paleta: paletaDaClasse(estilo, id) }))
  const marcada = cores.find((c) => (pedida?.cor ?? null) === null ? c.paleta === mancha[2] : c.id === pedida?.cor)?.id ?? null
  const corDe = new Map(cores.map((c) => [c.id, corDaPaleta(c.paleta)]))
  const deQuem = estilo === undefined ? 'Cor dos telhados deste bairro' : 'Quem mora neste bairro'
  return (
    <>
      <p className="lb-label lb-cidade-titulo lb-formato-bairro">
        {`Bairro ${k + 1}`}
        <button type="button" className="lb-formato-voltar" disabled={pedida === null} onClick={() => mudarCara(k, null)}>Voltar ao sorteio</button>
      </p>
      <GrupoDeEscolha rotulo={deQuem} className="lb-formato-cores" opcaoClassName="lb-cidade-cor lb-formato-cor" opcoes={cores.map((c) => ({ valor: c.id, nome: c.nome }))} valor={marcada} aoEscolher={(cor) => mudarCara(k, { cor })} desenhar={(cor) => <i style={{ background: corDe.get(cor) }} />} />
      <Regua id="lb-formato-aperto" rotulo="Distância entre as casas deste bairro" comTitulo menos="Espaçado" mais="Apertado" valor={cara.aperto} aoMudar={(v) => mudarAperto(k, Math.round(v * 100))} />
      <Escolha rotulo="Ruas deste bairro" opcoes={[{ id: 'formato', nome: 'Do formato' }, ...TRACADOS_DO_BAIRRO]} valor={cara.traca ?? 'formato'} aoEscolher={(v) => mudarCara(k, { traca: TRACADOS_DO_BAIRRO.find((t) => t.id === v)?.id ?? null })} />
      <Chave nome="Tem casas" ajuda="Desligado, o bairro fica com as ruas e o muro, e nenhuma casa." valor={!cara.semCasas} aoMudar={(tem) => mudarCara(k, { semCasas: !tem })} />
    </>
  )
}

/** OS BAIRROS (P66): quantos são, a cara de cada um pela miniatura, o parque grande e as praças pequenas. */
export function QuadroDosBairros({ ocupado }: { readonly ocupado: boolean }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const cidade = useMapStore((s) => s.map.cidade)
  const aguas = useMapStore((s) => s.map.aguas)
  const casa = useMapStore((s) => s.map.cidade?.grade ?? s.map.grid)
  /** O bairro na mão: trocar a cidade não o solta. */
  const [naMao, setNaMao] = useState(0)
  const { tipo, formato } = escolhas
  if (formatosDoTipo(tipo).length === 0) return null
  const f = formatoNoCartao(escolhas)
  const pronta = cidade?.pronta
  const manchas = pronta?.escolhas.tipo === tipo ? pronta?.manchas : undefined
  const k = Math.min(naMao, (manchas?.length ?? 1) - 1)
  const { minimo, maximo } = LIMITES_DO_FORMATO.pracas
  return (
    <BlocoDoFormato titulo="Bairros" ocupado={ocupado}>
      {formato !== undefined && <ReguaDoFormato qual="bairros" rotulo="Quantos bairros" />}
      {cidade !== undefined && pronta !== undefined && manchas !== undefined ? (
        <>
          <Miniatura cidade={cidade} pronta={pronta} manchas={manchas} aguas={aguas} casa={casa} naMao={k} pegar={setNaMao} />
          <CaraDoBairroNaMao k={k} mancha={manchas[k]} cidade={cidade} pronta={pronta} />
        </>
      ) : <p className="lb-field__hint lb-field__hint--fixa">Toque em Sortear as caras, ou escolha outro formato, para cada bairro ganhar a cor, a distância e as ruas dele.</p>}
      <button type="button" className="lb-btn lb-btn--block" onClick={sortearAsCaras}>Sortear as caras</button>
      {(valeNoFormato('parque', f, tipo) || valeNoFormato('pracas', f, tipo)) && (
        <CollapsibleSection id="cidade-formato-bairros" title="Parque e praças" defaultOpen={false} headingLevel={3} lazy>
          <Chave nome="Parque grande" ajuda="Gramado com trilhas e árvores, o mais perto do meio que couber." valor={f.parque} aoMudar={(parque) => mudarFormato({ parque })} />
          {valeNoFormato('parqueTam', f, tipo) && <Regua id="lb-formato-parque" rotulo="Tamanho do parque" comTitulo menos="Pequeno" mais="Grande" valor={f.parqueTam} aoMudar={(parqueTam) => mudarFormato({ parqueTam })} />}
          <ReguaOuAutomatica id="lb-formato-pracas" rotulo="Praças pequenas" minimo={minimo} maximo={maximo} dizer={(n) => (n === 0 ? 'Nenhuma' : String(n))} valor={f.pracas} aoMudar={(pracas) => mudarFormato({ pracas })} />
        </CollapsibleSection>
      )}
      <RefazerComEstas />
    </BlocoDoFormato>
  )
}
