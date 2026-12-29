import { useEffect, useMemo, useRef } from 'react'
import { casasAbertas } from '../../regras/cidade/abertas'
import { CASAS_PARA_ENCHER, QUANTAS_RUAS_GRANDES, QUANTOS_BAIRROS, TAMANHO_DA_PRONTA, TETO_DA_SEMENTE, TRACADOS } from '../../regras/cidade/pronta/escolhas'
import { bairrosEmTexto, casasEmTexto } from '../../regras/cidade/emTexto'
import { PALETAS } from '../../regras/cidade/modelos'
import { lugarDaCidade } from '../../regras/cidade/pronta/lugar'
import { comecarVazio, pararAObra, useObraDaCidade } from '../../stores/cidade/obra'
import { erguerACidade } from '../../stores/cidade/fazerACidade'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { EscolhasDaCidade, PaletaDoBairro } from '../../types/mapa/cidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { Toggle } from '../Toggle'
import { Cabeca } from './Cabeca'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'

/**
 * O CARTÃO DA CIDADE INTEIRA (P35), com nada escolhido na ferramenta Bairro: a cidade pronta, o mapa sem cidade e o Encher. O tamanho a
 * que o mapa vai aparece antes do clique; enquanto os bairros nascem, a barra e o Parar ficam no lugar do botão.
 */

const milhar = (n: number): string => n.toLocaleString('pt-BR')
const lados = (largura: number, altura: number): string => `${milhar(largura)} × ${milhar(altura)}`

/** O que o clique em Encher vai fazer com o mapa. */
function oQueVaiAcontecer(map: MapData, casas: number, escolhas: EscolhasDaCidade): string {
  const lugar = lugarDaCidade(map, casas, escolhas)
  if (lugar.tipo === 'perguntar') return 'Não cabe ao lado da cidade que está aqui. Antes de trocar, a pergunta aparece.'
  if (lugar.tipo === 'semLugar') return 'Não cabe ao lado da imagem de fundo.'
  const cabem = lugar.casas < casas ? `Aqui cabem ${milhar(lugar.casas)}. ` : ''
  const onde = lugar.troca ? 'A nova fica no lugar da que está aqui. ' : map.cidade === undefined ? '' : 'A nova nasce ao lado da que está aqui. '
  const tamanho = lugar.largura === map.width && lugar.altura === map.height ? `O mapa continua com ${lados(map.width, map.height)} quadrados.` : `O mapa vai de ${lados(map.width, map.height)} para ${lados(lugar.largura, lugar.altura)} quadrados.`
  return `${cabem}${onde}${tamanho}`
}

function Erguendo({ feitas, total }: { readonly feitas: number; readonly total: number }) {
  const parar = useRef<HTMLButtonElement>(null)
  // O botão Encher, que tinha o foco, deu lugar a este.
  useEffect(() => parar.current?.focus(), [])
  return (
    <div className="lb-cidade-obra">
      <p className="lb-label lb-cidade-titulo">
        Enchendo
        <output>{`${milhar(feitas)} de ${milhar(total)}`}</output>
      </p>
      <div className="lb-cidade-barra" role="progressbar" aria-label="Casas prontas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(feitas, total)}>
        <span style={{ transform: `scaleX(${Math.min(1, feitas / total)})` }} />
      </div>
      <button ref={parar} type="button" className="lb-btn lb-btn--block" onClick={pararAObra}>Parar</button>
    </div>
  )
}

function Pergunta({ casas, sai }: NonNullable<ReturnType<typeof useObraDaCidade.getState>['pergunta']>) {
  const deixar = useRef<HTMLButtonElement>(null)
  useEffect(() => deixar.current?.focus(), [])
  return (
    <div className="lb-cidade-pergunta" role="alertdialog" aria-labelledby="lb-cidade-pergunta-texto">
      <p id="lb-cidade-pergunta-texto">{`Não cabe ao lado. Trocar a cidade que está aqui? Saem ${casasEmTexto(sai.casas)} em ${bairrosEmTexto(sai.bairros)}. Salas, fichas e objetos ficam.`}</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => erguerACidade(casas, true)}>Trocar a cidade</button>
      <button ref={deixar} type="button" className="lb-btn lb-btn--block" onClick={() => useObraDaCidade.getState().largarAPergunta()}>Deixar como está</button>
    </div>
  )
}

/** As cores que os bairros revezam: quantas o mestre quiser, e pelo menos uma. */
function CoresDosTelhados({ valor, aoMudar }: { readonly valor: readonly PaletaDoBairro[]; readonly aoMudar: (cores: readonly PaletaDoBairro[]) => void }) {
  return (
    <div className="lb-field" role="group" aria-labelledby="lb-cidade-cores-titulo">
      <p className="lb-label lb-cidade-titulo" id="lb-cidade-cores-titulo">
        Cores dos telhados
        <output>{valor.length === PALETAS.length ? 'Todas' : valor.length === 1 ? PALETAS.find((p) => p.id === valor[0])?.nome : `${valor.length} cores`}</output>
      </p>
      <div className="lb-cidade-cores">
        {PALETAS.map(({ id, nome, tons }) => {
          const marcada = valor.includes(id)
          return (
            <button
              key={id}
              type="button"
              className="lb-cidade-cor"
              aria-pressed={marcada}
              aria-label={nome}
              title={nome}
              disabled={marcada && valor.length === 1}
              onClick={() => aoMudar(PALETAS.map((p) => p.id).filter((cor) => (cor === id ? !marcada : valor.includes(cor))))}
            >
              <span className="lb-cidade-cor__tons" aria-hidden="true">{tons.slice(0, 4).map(([, cor], i) => <span key={i} style={{ background: cor }} />)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Semente() {
  const semente = useObraDaCidade((s) => s.semente)
  const usarSemente = useObraDaCidade((s) => s.usarSemente)
  const daqui = useMapStore((s) => s.map.cidade?.pronta?.semente)
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor="lb-cidade-semente">Semente</label>
      <input
        id="lb-cidade-semente"
        className="lb-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={String(TETO_DA_SEMENTE - 1).length}
        placeholder="Sorteia a cada cidade"
        aria-describedby="lb-cidade-semente-dica"
        value={semente ?? ''}
        onChange={(evento) => {
          const numeros = evento.target.value.replace(/[^0-9]/g, '')
          usarSemente(numeros === '' ? null : Number(numeros))
        }}
      />
      <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-semente-dica">
        {daqui === undefined ? 'O mesmo número repete a mesma cidade, com as mesmas escolhas.' : `A de agora é ${daqui}. O mesmo número repete a mesma cidade.`}
      </p>
      {daqui !== undefined && semente !== daqui && <button type="button" className="lb-btn lb-btn--block" onClick={() => usarSemente(daqui)}>Usar esta</button>}
    </div>
  )
}

const MURALHAS = [{ valor: 0, nome: 'Nenhuma' }, { valor: 1, nome: 'Uma' }, { valor: 2, nome: 'Duas' }] as const // as const: os valores são os do tipo das escolhas
const OS_TRACADOS = TRACADOS.map(({ id, nome }) => ({ valor: id, nome }))
/** A régua que também pode ficar por conta do programa começa um passo antes do menor número. */
const semNumero = (minimo: number): number => minimo - 1

function EscolhasDaCidadeInteira() {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const mudar = useObraDaCidade((s) => s.mudarEscolhas)
  const automatico = (minimo: number, dizer: (n: number) => string) => (v: number): string => (v < minimo ? 'Automático' : dizer(v))
  const ouNulo = (minimo: number, v: number): number | null => (v < minimo ? null : v)
  const { minimo: menosBairros, maximo: maisBairros } = QUANTOS_BAIRROS
  const { minimo: menosRuas, maximo: maisRuas } = QUANTAS_RUAS_GRANDES
  return (
    <CollapsibleSection id="cidade-escolhas" title="Escolhas da cidade" defaultOpen={false} headingLevel={3} lazy>
      <Regua id="lb-cidade-pronta" rotulo="Tamanho da cidade pronta" limites={[TAMANHO_DA_PRONTA.minimo, TAMANHO_DA_PRONTA.maximo]} passo={50} dizer={casasEmTexto} valor={escolhas.tamanhoDaPronta} aoMudar={(tamanhoDaPronta) => mudar({ tamanhoDaPronta })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Traçado</p>
        <GrupoDeEscolha rotulo="Traçado" className="lb-cidade-opcoes" opcaoClassName="lb-cidade-opcao" opcoes={OS_TRACADOS} valor={escolhas.tracado} aoEscolher={(tracado) => mudar({ tracado })} />
      </div>
      <Regua id="lb-cidade-bairros" rotulo="Bairros" limites={[semNumero(menosBairros), maisBairros]} passo={1} dizer={automatico(menosBairros, bairrosEmTexto)} valor={escolhas.bairros ?? semNumero(menosBairros)} aoMudar={(v) => mudar({ bairros: ouNulo(menosBairros, v) })} />
      <Regua id="lb-cidade-ruas-grandes" rotulo="Ruas grandes" limites={[semNumero(menosRuas), maisRuas]} passo={1} dizer={automatico(menosRuas, String)} valor={escolhas.ruasGrandes ?? semNumero(menosRuas)} aoMudar={(v) => mudar({ ruasGrandes: ouNulo(menosRuas, v) })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Muralha</p>
        <GrupoDeEscolha rotulo="Muralha" className="lb-cidade-opcoes" opcaoClassName="lb-cidade-opcao" opcoes={MURALHAS} valor={escolhas.muralhas} aoEscolher={(muralhas) => mudar({ muralhas })} />
      </div>
      <CoresDosTelhados valor={escolhas.telhados} aoMudar={(telhados) => mudar({ telhados })} />
      <Regua id="lb-cidade-juntas" rotulo="Distância entre as casas" menos="Espaçadas" mais="Juntas" valor={escolhas.juntas} aoMudar={(juntas) => mudar({ juntas })} />
      <div className="lb-field"><Toggle label="Praça no centro" checked={escolhas.praca} onChange={(praca) => mudar({ praca })} /></div>
      <div className="lb-field"><Toggle label="Campo em volta" checked={escolhas.campo} onChange={(campo) => mudar({ campo })} /></div>
      <Semente />
    </CollapsibleSection>
  )
}

export function CartaoDaCidade() {
  const map = useMapStore((s) => s.map)
  const { escolhas, obra, pergunta, mudarEscolhas } = useObraDaCidade()
  const encher = useRef<HTMLButtonElement>(null)
  const erguia = useRef(false)
  const { casas } = escolhas
  const { cidade, floor, width, height, grid, background } = map
  // Só o que a conta lê: a ficha que anda não a refaz.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vaiAcontecer = useMemo(() => (obra === null ? oQueVaiAcontecer(map, casas, escolhas) : ''), [obra === null, casas, escolhas, cidade, floor, width, height, grid, background])
  useEffect(() => {
    // Acabou: o foco que estava no Parar volta para o Encher.
    if (obra === null && erguia.current && (document.activeElement === null || document.activeElement === document.body)) encher.current?.focus()
    erguia.current = obra !== null
  }, [obra])
  const quantas = (cidade?.casas.length ?? 0) + casasAbertas(map).length
  const ocupado = obra !== null
  return (
    <>
      <Cabeca titulo="A cidade">{quantas === 0 ? 'Nenhuma casa ainda' : `${casasEmTexto(quantas)} em ${bairrosEmTexto(cidade?.bairros.length ?? 0)}`}</Cabeca>
      <p className="lb-field__hint">Clique em qualquer coisa do mapa para ver o cartão dela. Dois cliques numa casa abrem e fecham o telhado.</p>
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado} onClick={() => erguerACidade(escolhas.tamanhoDaPronta)}>Outra cidade pronta</button>
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado || cidade === undefined} onClick={comecarVazio}>Começar vazio</button>
      {pergunta !== null ? <Pergunta {...pergunta} /> : obra !== null ? <Erguendo {...obra} /> : (
        <>
          <Regua id="lb-cidade-quantas" rotulo="Quantas casas" limites={[CASAS_PARA_ENCHER.minimo, CASAS_PARA_ENCHER.maximo]} passo={1000} dizer={milhar} valor={casas} aoMudar={(v) => mudarEscolhas({ casas: v })} />
          <button ref={encher} type="button" className="lb-btn lb-btn--block" aria-describedby="lb-cidade-vai" onClick={() => erguerACidade(casas)}>{`Encher com ${casasEmTexto(casas)}`}</button>
          <p className="lb-field__hint" id="lb-cidade-vai">{`${vaiAcontecer} Os bairros nascem aos poucos. Um Ctrl+Z traz a cidade de antes.`}</p>
        </>
      )}
      {!ocupado && <EscolhasDaCidadeInteira />}
    </>
  )
}
