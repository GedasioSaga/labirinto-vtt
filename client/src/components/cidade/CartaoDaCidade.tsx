import { useEffect, useMemo, useRef } from 'react'
import { casasAbertas } from '../../regras/cidade/abertas'
import { CASAS_PARA_ENCHER, QUANTAS_RUAS_GRANDES, QUANTOS_BAIRROS, TAMANHO_DA_PRONTA, TETO_DA_SEMENTE, TRACADOS } from '../../regras/cidade/pronta/escolhas'
import { bairrosEmTexto, casasEmTexto, oQueSaiEmTexto } from '../../regras/cidade/emTexto'
import { TIPOS_DE_CIDADE } from '../../regras/cidade/mar/escolhas'
import { PALETAS } from '../../regras/cidade/modelos'
import { NOME_DA_BRANCA, brancaEAzul } from '../../regras/cidade/pronta/brancaEAzul'
import { lugarDaCidade, type LugarDaCidade } from '../../regras/cidade/pronta/lugar'
import { plantaDaCidade } from '../../regras/cidade/pronta/planta'
import { casasDoBotao, comecarVazio, pararAObra, perguntaDeAgora, sementeDaProxima, useObraDaCidade, type PerguntaDaCidade } from '../../stores/cidade/obra'
import { erguerABranca, erguerACidade } from '../../stores/cidade/fazerACidade'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { BotaoDaCidade, CidadePronta, EscolhasDaCidade, PaletaDoBairro } from '../../types/mapa/cidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { Toggle } from '../Toggle'
import { Cabeca } from './Cabeca'
import { Escolha } from './Escolha'
import { EscolhasDaCosta } from './EscolhasDaCosta'
import { EscolhasDasCasas } from './EscolhasDasCasas'
import { EscolhasDasIlhas } from './EscolhasDasIlhas'
import { EscolhasDosMoinhos } from './EscolhasDosMoinhos'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'

/**
 * O CARTÃO DA CIDADE INTEIRA (P35), com nada escolhido na ferramenta Bairro: a cidade pronta, o mapa sem cidade e o Encher. O tamanho a
 * que o mapa vai aparece antes do clique, em cada botão; enquanto os bairros nascem, a barra e o Parar ficam no lugar do Encher.
 */

const milhar = (n: number): string => n.toLocaleString('pt-BR')
const lados = (largura: number, altura: number): string => `${milhar(largura)} × ${milhar(altura)}`

/** O que o clique no botão vai fazer com o mapa. */
function oQueVaiAcontecer(map: MapData, casas: number, lugar: LugarDaCidade): string {
  if (lugar.tipo === 'perguntar') return 'Não cabe ao lado da cidade que está aqui. Antes de trocar, a pergunta aparece.'
  if (lugar.tipo === 'semLugar') return 'Não cabe ao lado da imagem de fundo.'
  const cabem = lugar.casas < casas ? `Aqui cabem ${milhar(lugar.casas)}. ` : ''
  const onde = lugar.sai !== 'nada' ? 'A nova fica no lugar da que está aqui. ' : map.cidade === undefined ? '' : 'A nova nasce ao lado da que está aqui. '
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

function Pergunta({ botao, sai, semente }: PerguntaDaCidade) {
  const deixar = useRef<HTMLButtonElement>(null)
  useEffect(() => deixar.current?.focus(), [])
  return (
    <div className="lb-cidade-pergunta" role="alertdialog" aria-labelledby="lb-cidade-pergunta-texto">
      <p id="lb-cidade-pergunta-texto">{`${semente === undefined ? 'Não cabe ao lado.' : 'Você mudou esta cidade, e refazer apaga essas mudanças.'} Trocar a cidade que está aqui? Saem ${oQueSaiEmTexto(sai)}. ${sai.abertas === 0 ? 'Salas, fichas e objetos ficam.' : 'As fichas, as outras salas e os objetos fora das casas abertas ficam.'}`}</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => erguerACidade(botao, true, semente)}>Trocar a cidade</button>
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

/** O que repete a cidade do mapa: o número só não basta, porque as escolhas e o botão mudam a planta. */
function comoRepetir({ semente, botao, escolhas, casas }: CidadePronta): string {
  const couberam = casas < casasDoBotao(escolhas, botao) ? ` (couberam ${milhar(casas)})` : ''
  return `A de agora é ${semente}, do botão ${botao === 'encher' ? `Encher com ${casasEmTexto(escolhas.casas)}` : 'Outra cidade pronta'}${couberam}. O mesmo número repete a mesma cidade, com as mesmas escolhas e no mesmo botão.`
}

function Semente() {
  const { semente, sorteada, escolhas, usarSemente, usarAsDe } = useObraDaCidade()
  const daqui = useMapStore((s) => s.map.cidade?.pronta)
  const jaNoCartao = daqui !== undefined && semente === daqui.semente && JSON.stringify(escolhas) === JSON.stringify({ ...escolhas, ...daqui.escolhas })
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
        placeholder={`${sorteada} (sorteada)`}
        aria-describedby="lb-cidade-semente-dica"
        value={semente ?? ''}
        onChange={(evento) => {
          const numeros = evento.target.value.replace(/[^0-9]/g, '')
          usarSemente(numeros === '' ? null : Number(numeros))
        }}
      />
      <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-semente-dica">
        {daqui === undefined ? 'O mesmo número repete a mesma cidade, com as mesmas escolhas.' : comoRepetir(daqui)}
      </p>
      {daqui !== undefined && !jaNoCartao && <button type="button" className="lb-btn lb-btn--block" onClick={() => usarAsDe(daqui)}>Usar esta, com as escolhas dela</button>}
    </div>
  )
}

const MURALHAS = [{ valor: 0, nome: 'Nenhuma' }, { valor: 1, nome: 'Uma' }, { valor: 2, nome: 'Duas' }] as const // as const: os valores são os do tipo das escolhas

/** A régua que também pode ficar por conta do programa começa um passo antes do menor número. */
const semNumero = (minimo: number): number => minimo - 1

/** Quantas casas cada botão vai pedir à planta. */
type CasasPorBotao = Readonly<Record<BotaoDaCidade, number>>

/**
 * O que a régua pedida dá em cada botão: a cidade pequena não tem lugar para vinte bairros, e a grade só tem linhas inteiras. A conta é a
 * da própria planta. A cidade com mar não tem estas réguas: a costa e as ilhas dizem quantos bairros cabem.
 */
function oQueSaiDasReguas(escolhas: EscolhasDaCidade, semente: number, casas: CasasPorBotao): { readonly bairros: string; readonly ruas: string } | null {
  if (escolhas.tipo !== undefined) return null
  const [pronta, encher] = [casas.pronta, casas.encher].map((n) => plantaDaCidade(n, escolhas, semente))
  const emTexto = (daPronta: number, doEncher: number): string => `Outra cidade pronta: ${daPronta}. Encher: ${doEncher}.`
  return { bairros: emTexto(pronta.bairros.length, encher.bairros.length), ruas: emTexto(pronta.ruasGrandes, encher.ruasGrandes) }
}

function EscolhasDaCidadeInteira({ casas }: { readonly casas: CasasPorBotao }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const semente = useObraDaCidade(sementeDaProxima)
  const { pronta, encher } = casas
  const vaoSair = useMemo(() => oQueSaiDasReguas(escolhas, semente, { pronta, encher }), [escolhas, semente, pronta, encher])
  const mudar = useObraDaCidade((s) => s.mudarEscolhas)
  const automatico = (minimo: number, dizer: (n: number) => string) => (v: number): string => (v < minimo ? 'Automático' : dizer(v))
  const ouNulo = (minimo: number, v: number): number | null => (v < minimo ? null : v)
  const { minimo: menosBairros, maximo: maisBairros } = QUANTOS_BAIRROS
  const { minimo: menosRuas, maximo: maisRuas } = QUANTAS_RUAS_GRANDES
  return (
    <CollapsibleSection id="cidade-escolhas" title="Escolhas da cidade" defaultOpen={false} headingLevel={3} lazy>
      {vaoSair !== null && (
        <>
          <Regua id="lb-cidade-pronta" rotulo="Tamanho da cidade pronta" limites={[TAMANHO_DA_PRONTA.minimo, TAMANHO_DA_PRONTA.maximo]} passo={50} dizer={casasEmTexto} valor={escolhas.tamanhoDaPronta} aoMudar={(tamanhoDaPronta) => mudar({ tamanhoDaPronta })} />
          <Escolha rotulo="Traçado" opcoes={TRACADOS} valor={escolhas.tracado} aoEscolher={(tracado) => mudar({ tracado })} />
          <Regua id="lb-cidade-bairros" rotulo="Bairros" limites={[semNumero(menosBairros), maisBairros]} passo={1} dizer={automatico(menosBairros, bairrosEmTexto)} valor={escolhas.bairros ?? semNumero(menosBairros)} aoMudar={(v) => mudar({ bairros: ouNulo(menosBairros, v) })} />
          <p className="lb-field__hint lb-field__hint--fixa">{vaoSair.bairros}</p>
          <Regua id="lb-cidade-ruas-grandes" rotulo="Ruas grandes" limites={[semNumero(menosRuas), maisRuas]} passo={1} dizer={automatico(menosRuas, String)} valor={escolhas.ruasGrandes ?? semNumero(menosRuas)} aoMudar={(v) => mudar({ ruasGrandes: ouNulo(menosRuas, v) })} />
          <p className="lb-field__hint lb-field__hint--fixa">{vaoSair.ruas}</p>
          <div className="lb-field">
            <p className="lb-label lb-cidade-titulo">Muralha</p>
            <GrupoDeEscolha rotulo="Muralha" className="lb-cidade-opcoes" opcaoClassName="lb-cidade-opcao" opcoes={MURALHAS} valor={escolhas.muralhas} aoEscolher={(muralhas) => mudar({ muralhas })} />
          </div>
        </>
      )}
      {escolhas.estilo === undefined && <CoresDosTelhados valor={escolhas.telhados} aoMudar={(telhados) => mudar({ telhados })} />}
      <Regua id="lb-cidade-juntas" rotulo="Distância entre as casas" menos="Espaçadas" mais="Juntas" valor={escolhas.juntas} aoMudar={(juntas) => mudar({ juntas })} />
      <div className="lb-field"><Toggle label="Praça no centro" checked={escolhas.praca} onChange={(praca) => mudar({ praca })} /></div>
      <div className="lb-field"><Toggle label="Campo em volta" checked={escolhas.campo} onChange={(campo) => mudar({ campo })} /></div>
      <Semente />
    </CollapsibleSection>
  )
}

export function CartaoDaCidade() {
  const map = useMapStore((s) => s.map)
  const { escolhas, obra, mudarEscolhas, mudarTipo, pergunta: feita } = useObraDaCidade()
  const semente = useObraDaCidade(sementeDaProxima)
  const encher = useRef<HTMLButtonElement>(null)
  const erguia = useRef(false)
  const { casas, tipo } = escolhas
  const { cidade, floor, walls, width, height, grid, background, aguas, props, regions, drawings } = map
  const pronta = cidade?.pronta
  const pergunta = perguntaDeAgora(feita, map)
  // Só o que a conta lê: a ficha que anda não a refaz.
  const lugares = useMemo(() => {
    if (obra !== null) return null
    const doBotao = (botao: BotaoDaCidade, comEstas = escolhas) => {
      const pedidas = casasDoBotao(comEstas, botao)
      const lugar = lugarDaCidade(map, pedidas, comEstas, false, semente)
      return { frase: oQueVaiAcontecer(map, pedidas, lugar), casas: lugar.tipo === 'nasce' ? lugar.casas : pedidas }
    }
    const branca = escolhas.tipo === undefined ? null : doBotao('pronta', brancaEAzul(escolhas, escolhas.tipo))
    return { pronta: doBotao('pronta'), encher: doBotao('encher'), branca }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obra === null, escolhas, semente, cidade, floor, walls, width, height, grid, background, aguas, props, regions, drawings])
  useEffect(() => {
    // Acabou: o foco que estava no Parar volta para o Encher.
    if (obra === null && erguia.current && (document.activeElement === null || document.activeElement === document.body)) encher.current?.focus()
    erguia.current = obra !== null
  }, [obra])
  const quantas = (cidade?.casas.length ?? 0) + casasAbertas(map).length
  const ocupado = obra !== null
  const branca = lugares?.branca ?? null
  return (
    <>
      <Cabeca titulo="A cidade">{quantas === 0 ? 'Nenhuma casa ainda' : `${casasEmTexto(quantas)} em ${bairrosEmTexto(cidade?.bairros.length ?? 0)}`}</Cabeca>
      <p className="lb-field__hint">Clique em qualquer coisa do mapa para ver o cartão dela. Dois cliques numa casa abrem e fecham o telhado.</p>
      <Escolha rotulo="Tipo de cidade" opcoes={TIPOS_DE_CIDADE} valor={escolhas.tipo ?? 'murada'} aoEscolher={mudarTipo} />
      {tipo !== undefined && branca !== null && (
        <>
          <button type="button" className="lb-btn lb-btn--primary lb-btn--block" aria-describedby="lb-cidade-branca-vai" onClick={() => erguerABranca(tipo)}>{NOME_DA_BRANCA[tipo]}</button>
          <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-branca-vai">{`Nasce pronta, e as escolhas dela vão para os controles daqui. ${branca.frase}`}</p>
        </>
      )}
      {tipo === 'costeira' && <EscolhasDaCosta />}
      {tipo === 'arquipelago' && <EscolhasDasIlhas />}
      {!ocupado && (
        <>
          <EscolhasDasCasas />
          <EscolhasDosMoinhos />
        </>
      )}
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado} aria-describedby="lb-cidade-pronta-vai" onClick={() => erguerACidade('pronta')}>Outra cidade pronta</button>
      {lugares !== null && <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-pronta-vai">{lugares.pronta.frase}</p>}
      {pronta !== undefined && (
        <>
          <button type="button" className="lb-btn lb-btn--block" disabled={ocupado} aria-describedby="lb-cidade-refazer-vai" onClick={() => erguerACidade(pronta.botao, false, pronta.semente)}>Refazer esta cidade</button>
          <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-refazer-vai">A mesma semente, com as escolhas de agora.</p>
        </>
      )}
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado || cidade === undefined} onClick={comecarVazio}>Começar vazio</button>
      {pergunta !== null ? <Pergunta {...pergunta} /> : obra !== null ? <Erguendo {...obra} /> : (
        <>
          <Regua id="lb-cidade-quantas" rotulo="Quantas casas" limites={[CASAS_PARA_ENCHER.minimo, CASAS_PARA_ENCHER.maximo]} passo={1000} dizer={milhar} valor={casas} aoMudar={(v) => mudarEscolhas({ casas: v })} />
          <button ref={encher} type="button" className="lb-btn lb-btn--block" aria-describedby="lb-cidade-vai" onClick={() => erguerACidade('encher')}>{`Encher com ${casasEmTexto(casas)}`}</button>
          <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-vai">{`${lugares?.encher.frase ?? ''} Os bairros nascem aos poucos. Um Ctrl+Z traz a cidade de antes.`}</p>
        </>
      )}
      {lugares !== null && <EscolhasDaCidadeInteira casas={{ pronta: lugares.pronta.casas, encher: lugares.encher.casas }} />}
    </>
  )
}
