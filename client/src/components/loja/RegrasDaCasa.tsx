/** REGRAS DA CASA: cada mecânica da loja liga e desliga, e a ligada abre os seus valores logo abaixo. O que é regra só se muda aqui. */
import type { ReactNode } from 'react'
import { Icone } from '../../loja/Icone'
import { CASA_DE_FABRICA, casaCompleta, comACasaMudada, FAIXAS_MAX, FAIXA_NOME_MAX, LIMITES_DA_CASA, PERICIA_NOME_MAX, type CasaDaLoja } from '../../regras/loja/casa'
import * as M from '../../regras/loja/doMestre'
import { ESCOLHAS, GRUPOS_DE_ESCOLHAS, regrasDeFabrica, soAsMudadas, type EscolhaDaLoja, type RegrasDaLoja } from '../../regras/loja/escolhas'
import { sistemaAtivo } from '../../stores/donoDasFichas'
import { useAdventureStore } from '../../stores/adventureStore'
import { useRpgStore } from '../../stores/rpgStore'
import type { ChaveDaRegra, FaixaDaAmizade, LojaDoMestre, RegrasDaCasa as CasaMudada } from '../../types/mapa/loja'
import { Bloco, Faixa, Liga, Numero, Seg, Texto } from './campos'
import type { GestosDaLoja } from './useGestosDaLoja'

interface Props extends Pick<GestosDaLoja, 'mudar' | 'mudarRegra'> {
  loja: LojaDoMestre
  regras: RegrasDaLoja
}
interface PropsDosValores {
  casa: CasaDaLoja
  muda: (nova: CasaMudada, passo?: string) => void
}

/** Quando o sistema da aventura não tem lista; o campo aceita qualquer nome da ficha. */
const PERICIAS_CONHECIDAS = ['Persuasão', 'Enganação', 'Intimidação', 'Intuição', 'Carisma']
const emPorcento = (n: number): string => `${n}%`
const lidaComo = (texto: string): number | null => (texto === '' || !Number.isFinite(Number(texto)) ? null : Number(texto))

function UmaFaixa({ faixa, primeira, aoMudar, aoTirar }: { faixa: FaixaDaAmizade; primeira: boolean; aoMudar: (x: Partial<FaixaDaAmizade>) => void; aoTirar: (() => void) | null }) {
  const numero = (chave: 'de' | 'desconto' | 'folga') => (texto: string): void => {
    const lido = lidaComo(texto)
    if (lido !== null) aoMudar({ [chave]: lido })
  }
  return (
    <div className="faixa-da-casa" role="group" aria-label={`Faixa ${faixa.nome}`}>
      <span className="faixa-da-casa__topo">
        <Texto rotulo="Nome da faixa" valor={faixa.nome} max={FAIXA_NOME_MAX} aoMudar={(nome) => nome.trim() !== '' && aoMudar({ nome: nome.trim() })} />
        {aoTirar !== null && <button type="button" className="gr-bt gr-bt--mini gr-bt--so-ic" aria-label={`Tirar a faixa ${faixa.nome}`} onClick={aoTirar}><Icone nome="lixo" /></button>}
      </span>
      <div className="faixa-da-casa__numeros">
        {primeira ? <p className="gr-nota">Começa aqui</p> : <Numero rotulo="A partir de" valor={String(faixa.de)} max={LIMITES_DA_CASA.de[1]} aoMudar={numero('de')} />}
        <Numero rotulo="Desconto %" valor={String(faixa.desconto)} max={LIMITES_DA_CASA.desconto[1]} aoMudar={numero('desconto')} />
        <Numero rotulo="Pechincha +%" valor={String(faixa.folga)} max={LIMITES_DA_CASA.folga[1]} aoMudar={numero('folga')} />
      </div>
    </div>
  )
}

function ValoresDaAmizade({ casa: { amizade }, muda }: PropsDosValores) {
  const { faixas, porCompra, porPresente } = amizade
  const trocar = (novas: FaixaDaAmizade[]): void => muda({ amizade: { faixas: novas } })
  const outra = (): void => {
    const ultima = faixas[faixas.length - 1]
    trocar([...faixas, { id: `f${crypto.randomUUID().slice(0, 8)}`, nome: 'Outra faixa', de: Math.min(LIMITES_DA_CASA.de[1], ultima.de + 10), desconto: ultima.desconto, folga: ultima.folga }])
  }
  return (
    <>
      {faixas.map((faixa, i) => (
        <UmaFaixa key={faixa.id} faixa={faixa} primeira={i === 0} aoMudar={(x) => trocar(faixas.map((f) => (f.id === faixa.id ? { ...f, ...x } : f)))} aoTirar={faixas.length === 1 ? null : () => trocar(faixas.filter((f) => f.id !== faixa.id))} />
      ))}
      <button type="button" className="gr-bt" disabled={faixas.length >= FAIXAS_MAX} onClick={outra}><Icone nome="mais" />Outra faixa</button>
      <Faixa rotulo="Sobe num dia de compra" valor={porCompra} min={LIMITES_DA_CASA.porCompra[0]} max={LIMITES_DA_CASA.porCompra[1]} aoMudar={(n) => muda({ amizade: { porCompra: n } }, 'porCompra')} />
      <Faixa rotulo="Sobe num dia de presente" valor={porPresente} min={LIMITES_DA_CASA.porPresente[0]} max={LIMITES_DA_CASA.porPresente[1]} aoMudar={(n) => muda({ amizade: { porPresente: n } }, 'porPresente')} />
      <p className="gr-nota">Vai de 0 a 100. Os pontos de cada ficha se mudam em Pessoas; “Aparece a partir de”, em Coisa.</p>
    </>
  )
}

function ValoresDaPericia({ casa: { pericia }, muda }: PropsDosValores) {
  const sistemaId = useAdventureStore((s) => sistemaAtivo(s))
  const doSistema = useRpgStore((s) => s.biblioteca.find((x) => x.id === sistemaId)?.catalogos?.pericias)
  return (
    <>
      <Texto rotulo="Que perícia ela rola" valor={pericia.nome} max={PERICIA_NOME_MAX} dica={CASA_DE_FABRICA.pericia.nome} sugestoes={doSistema === undefined || doSistema.length === 0 ? PERICIAS_CONHECIDAS : [...new Set(doSistema.map((x) => x.nome))]} aoMudar={(nome) => muda({ pericia: { nome: nome.trim() } })} />
      <Seg nome="O que o teste muda" opcoes={[{ id: 'paciencia', texto: 'A paciência' }, { id: 'piso', texto: 'Até onde desce' }]} valor={pericia.muda} aoMudar={(novo) => muda({ pericia: { muda: novo } })} />
      <p className="gr-nota">O bônus é o da ficha dela. Sem essa perícia na ficha, vale o dado puro.</p>
    </>
  )
}

/** Os valores que cada regra tem além do número dela. */
const VALORES: Partial<Record<ChaveDaRegra, (props: PropsDosValores) => ReactNode>> = {
  caixa: ({ casa: { caixa }, muda }) => (
    <>
      <Faixa rotulo="Volta por dia, do caixa cheio" valor={caixa.volta} min={LIMITES_DA_CASA.volta[0]} max={LIMITES_DA_CASA.volta[1]} passo={5} dizer={emPorcento} aoMudar={(volta) => muda({ caixa: { volta } }, 'volta')} />
      <Seg nome="Quando o caixa acaba" opcoes={[{ id: 'espera', texto: 'A venda espera' }, { id: 'troca', texto: 'Parte em troca' }]} valor={caixa.quandoAcaba} aoMudar={(quandoAcaba) => muda({ caixa: { quandoAcaba } })} />
    </>
  ),
  amizade: ValoresDaAmizade,
  fiado: ({ casa: { fiado }, muda }) => (
    <>
      <Numero rotulo="Dias para pagar" valor={String(fiado.prazo)} max={LIMITES_DA_CASA.prazo[1]} aoMudar={(texto) => {
        const prazo = lidaComo(texto)
        if (prazo !== null) muda({ fiado: { prazo } })
      }} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Quem não paga no prazo</span>
        <Seg nome="Quem não paga no prazo" quebra opcoes={[{ id: 'nada', texto: 'Nada muda' }, { id: 'sobe', texto: 'O preço sobe' }, { id: 'naoVende', texto: 'Não compra mais' }]} valor={fiado.quemNaoPaga} aoMudar={(quemNaoPaga) => muda({ fiado: { quemNaoPaga } })} />
      </div>
      {fiado.quemNaoPaga === 'sobe' && <Faixa rotulo="O preço sobe" valor={fiado.sobe} min={LIMITES_DA_CASA.sobe[0]} max={LIMITES_DA_CASA.sobe[1]} passo={5} dizer={emPorcento} aoMudar={(sobe) => muda({ fiado: { sobe } }, 'sobe')} />}
    </>
  ),
  encomenda: ({ casa: { encomenda }, muda }) => <Faixa rotulo="Sinal, do preço" valor={encomenda.sinal} min={LIMITES_DA_CASA.sinal[0]} max={LIMITES_DA_CASA.sinal[1]} passo={5} dizer={emPorcento} aoMudar={(sinal) => muda({ encomenda: { sinal } }, 'sinal')} />,
  pericia: ValoresDaPericia,
  disputa: ({ casa: { disputa }, muda }) => (
    <>
      <Seg nome="Quem leva a última" opcoes={[{ id: 'antes', texto: 'Quem fechar antes' }, { id: 'lance', texto: 'Quem der mais' }]} valor={disputa.modo} aoMudar={(modo) => muda({ disputa: { modo } })} />
      {disputa.modo === 'lance' && <p className="gr-nota">O passo e o tempo são os do Leilão, aqui embaixo.</p>}
    </>
  ),
  leilao: ({ casa: { leilao }, muda }) => <Numero rotulo="Cada lance sobe pelo menos" valor={String(leilao.passo)} max={LIMITES_DA_CASA.passo[1]} aoMudar={(texto) => {
    const passo = lidaComo(texto)
    if (passo !== null) muda({ leilao: { passo } })
  }} />,
}

export function RegrasDaCasa({ loja, regras, mudar, mudarRegra }: Props) {
  const casa = casaCompleta(loja.vitrine.casa)
  const muda: PropsDosValores['muda'] = (nova, passo) => mudar((l) => M.mudarVitrine(l, { casa: comACasaMudada(l.vitrine.casa, nova) }), passo)
  const deFabrica = soAsMudadas(regras) === undefined && loja.vitrine.casa === undefined
  // O leilão também dá o passo e o tempo da disputa por lance: os valores dele aparecem com qualquer uma das duas.
  const aberta = (chave: ChaveDaRegra): boolean => regras[chave].liga || (chave === 'leilao' && regras.disputa.liga && casa.disputa.modo === 'lance')
  const numeroDaRegra = ({ chave, valor }: EscolhaDaLoja): ReactNode => {
    if (valor === undefined) return null
    const atual = regras[chave]
    if (valor.campo === 'numero') return <Numero rotulo={valor.nome} valor={String(atual.valor)} max={valor.max} aoMudar={(texto) => {
      const lido = lidaComo(texto)
      if (lido !== null) mudarRegra(chave, { liga: atual.liga, valor: lido })
    }} />
    return <Faixa rotulo={valor.nome} valor={atual.valor} min={valor.min} max={valor.max} passo={valor.passo} dizer={(n) => `${n}${valor.sufixo}`} aoMudar={(n) => mudarRegra(chave, { liga: atual.liga, valor: n }, chave)} />
  }
  return (
    <>
      <p className="gr-nota">De fábrica só vem ligado o simples. Ligue o que quiser e mude o valor.</p>
      <button type="button" className="gr-bt" disabled={deFabrica} onClick={() => {
        const fabrica = regrasDeFabrica()
        mudar((l) => M.mudarVitrine(l, { regras: undefined, casa: undefined }), 'fabrica')
        // Estas duas a loja da cidade guarda na casa dela.
        mudarRegra('vender', fabrica.vender, 'fabrica')
        mudarRegra('esperaVoce', fabrica.esperaVoce, 'fabrica')
      }}>Voltar ao de fábrica</button>
      {GRUPOS_DE_ESCOLHAS.map((grupo) => (
        <Bloco key={grupo} nome={grupo}>
          {ESCOLHAS.filter((e) => e.grupo === grupo).map((escolha) => {
            const { chave, nome, nota, valor } = escolha
            const Valores = VALORES[chave]
            return (
              <div key={chave} className="escolha">
                <Liga rotulo={nome} nota={nota} ligado={regras[chave].liga} aoMudar={(liga) => mudarRegra(chave, { liga, ...(valor === undefined ? {} : { valor: regras[chave].valor || valor.fabrica }) })} />
                {aberta(chave) && (valor !== undefined || Valores !== undefined) && (
                  <div className={Valores === undefined ? undefined : 'valores-da-casa'}>
                    {numeroDaRegra(escolha)}
                    {Valores !== undefined && <Valores casa={casa} muda={muda} />}
                  </div>
                )}
              </div>
            )
          })}
        </Bloco>
      ))}
    </>
  )
}
