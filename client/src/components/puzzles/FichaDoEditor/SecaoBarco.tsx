import { useId, useState, type ReactNode } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { PinturaDaPeca } from '../../PinturaDaPeca'
import { useAcervoDeItensStore } from '../../../stores/acervoDeItensStore'
import { avariaPadrao, avisosDoBarco, barcoDoPuzzle, gerarBarco, lerBarco, materiaisDoPuzzle, materialDoItem, materialPronto, NOME_DA_OBRA, NOME_DO_DESENHO, obrasDoBarco, PRONTOS_DO_BARCO, textoDosMateriais } from '../../../puzzles/barco/barco'
import { urlDoBarco, urlDoMaterial } from '../../../puzzles/barco/imagens'
import { AVARIAS_DO_BARCO, DESENHOS_DO_BARCO, MATERIAIS_DO_BARCO, MATERIAIS_POR_OBRA_MAX, QUANTIDADE_DO_MATERIAL_MAX, type BarcoDoPuzzle, type MaterialDaObra, type ObraDoBarco } from '../../../puzzles/tipos'
import { comBarco } from '../edicao'
import { EscolhaDeItem, NumeroDoCampo, Secao, type PropsDaSecao } from './comum'
import './secaoBalanca.css'
import './secaoBarco.css'

/**
 * O PUZZLE DO BARCO NA FICHA DO EDITOR (25/12/2026): de fábrica, gerado ou montado, cada parte do barco num liga e desliga,
 * com os materiais que ela pede. A sugestão vem pronta; o mestre troca, muda a conta ou apaga.
 */

const SEMENTES = 1_000_000
const DO_ACERVO = 'acervo'

/** O que uma parte pede: até quatro materiais, os do estaleiro ou qualquer item do acervo. */
function Materiais({ obra, materiais, onMudar }: { obra: ObraDoBarco; materiais: readonly MaterialDaObra[]; onMudar: (materiais: MaterialDaObra[], chave?: string) => void }) {
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  const [procurando, setProcurando] = useState(false)
  const por = (novo: MaterialDaObra) => {
    setProcurando(false)
    if (!materiais.some(({ itemId }) => itemId === novo.itemId)) onMudar([...materiais, novo])
  }
  const livres = MATERIAIS_DO_BARCO.map((material) => ({ material, pronto: materialPronto(material, 1) })).filter(({ pronto }) => !materiais.some(({ itemId }) => itemId === pronto.itemId))
  return (
    <>
      {materiais.length === 0 ? (
        <p className="pze-vazio">Nenhum material: o grupo só faz o gesto.</p>
      ) : (
        <ul className="pze-lista-itens">
          {materiais.map((material) => {
            const { itemId, nome, quantidade } = material
            const desenhado = materialDoItem(itemId)
            const sumiu = desenhado === null && !itens.some((item) => item.id === itemId)
            return (
              <li key={itemId}>
                <span className="pze-lista-itens__nome">
                  {desenhado !== null && <img src={urlDoMaterial(desenhado)} alt="" draggable={false} />}
                  {sumiu ? `${nome} (apagado do acervo)` : nome}
                </span>
                <NumeroDoCampo valor={quantidade} min={1} max={QUANTIDADE_DO_MATERIAL_MAX} rotulo={`Quantidade de ${nome} em ${NOME_DA_OBRA[obra]}`} onChange={(nova) => nova !== quantidade && onMudar(materiais.map((outro) => (outro.itemId === itemId ? { ...outro, quantidade: nova } : outro)), `barco:${obra}:${itemId}`)} />
                <button type="button" className="pze-bt-ico" aria-label={`Tirar ${nome} de ${NOME_DA_OBRA[obra]}`} onClick={() => onMudar(materiais.filter((outro) => outro.itemId !== itemId))}>
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {materiais.length < MATERIAIS_POR_OBRA_MAX && (
        <select
          className="gr-entrada"
          aria-label={`Pôr um material em ${NOME_DA_OBRA[obra]}`}
          value=""
          onChange={(evento) => {
            const valor = evento.currentTarget.value
            if (valor === DO_ACERVO) setProcurando(true)
            const escolhido = livres.find(({ material }) => material === valor)
            if (escolhido !== undefined) por(escolhido.pronto)
          }}
        >
          <option value="">Pôr um material</option>
          {livres.map(({ material, pronto }) => (
            <option key={material} value={material}>
              {pronto.nome}
            </option>
          ))}
          <option value={DO_ACERVO}>Outro item do acervo</option>
        </select>
      )}
      {procurando && <EscolhaDeItem verbo="põe" aoFechar={() => setProcurando(false)} aoEscolher={(item) => por({ itemId: item.id, nome: item.nome, quantidade: 1 })} />}
    </>
  )
}

/** Uma parte do barco: o liga e desliga e, ligada, o que ela pede. */
function Obra({ id, ligada, unica, onLigar, children }: { id: ObraDoBarco; ligada: boolean; unica: boolean; onLigar: (ligada: boolean) => void; children: ReactNode }) {
  return (
    <div className="pze-bc__obra">
      <CampoLiga rotulo={NOME_DA_OBRA[id]} ajuda={unica ? 'É a única: ligue outra antes de desligar esta.' : undefined} ligado={ligada} disabled={unica} onChange={onLigar} />
      {ligada && <div className="pze-bc__dentro">{children}</div>}
    </div>
  )
}

export function SecaoBarco({ puzzle, mudar }: PropsDaSecao) {
  const barco = barcoDoPuzzle(puzzle)
  const [quantas, setQuantas] = useState(3)
  const id = useId()
  if (barco === null) return null
  const { avarias, modo } = barco
  const trocar = (mudanca: (antes: BarcoDoPuzzle) => Partial<BarcoDoPuzzle>, chave?: string) => mudar((atual) => comBarco(atual, (antes) => lerBarco({ ...antes, ...mudanca(antes) })), chave)
  const avisos = avisosDoBarco(barco)
  const materiais = materiaisDoPuzzle(barco)

  return (
    <>
      <Secao titulo="Barco no estaleiro" conta={`${obrasDoBarco(barco).length} ${obrasDoBarco(barco).length === 1 ? 'conserto' : 'consertos'}`}>
        <p className="pze-nota">O barco está fora da água, com partes quebradas. O grupo leva o material e conserta parte por parte. O que já foi posto fica: dá para voltar outro dia.</p>
        <div className="gr-campo" role="radiogroup" aria-labelledby={`${id}-desenho`}>
          <span className="gr-campo__rot" id={`${id}-desenho`}>
            Qual barco
          </span>
          <div className="pze-bc__desenhos">
            {DESENHOS_DO_BARCO.map((desenho) => (
              <label key={desenho} className="pze-bc__desenho">
                <input type="radio" name={`${id}-desenho`} checked={barco.barco === desenho} onChange={() => trocar(() => ({ barco: desenho }))} />
                <img src={urlDoBarco(desenho, 'mini')} alt="" draggable={false} />
                <span>{NOME_DO_DESENHO[desenho]}</span>
              </label>
            ))}
          </div>
        </div>
        <PinturaDaPeca pintura={{ corpo: barco.corpo, faixa: barco.faixa }} onEscolher={(pintura, tinta) => trocar(() => ({ corpo: pintura.corpo, faixa: pintura.faixa }), tinta === undefined ? undefined : `barco:cor:${tinta}`)} />
        <div className="gr-campo">
          <span className="gr-campo__rot">De fábrica</span>
          <div className="pze-ba__linha">
            {PRONTOS_DO_BARCO.filter((pronto) => pronto.modo === modo).map((pronto) => (
              <Botao key={pronto.id} tamanho="p" onClick={() => mudar((atual) => comBarco(atual, pronto.mudar))}>
                {pronto.nome}
              </Botao>
            ))}
          </div>
        </div>
        <div className="gr-campo">
          <span className="gr-campo__rot">Quantas partes quebradas no sorteio</span>
          <NumeroDoCampo valor={quantas} min={1} max={AVARIAS_DO_BARCO.length} rotulo="Quantas partes quebradas no sorteio" onChange={setQuantas} />
        </div>
        <div className="pze-ba__linha">
          <Botao tamanho="p" onClick={() => mudar((atual) => comBarco(atual, (antes) => gerarBarco(antes, quantas, Math.floor(Math.random() * SEMENTES))))}>
            Sortear outro barco
          </Botao>
        </div>
      </Secao>

      <Secao titulo="O que está quebrado" conta={`${avarias.length} de ${AVARIAS_DO_BARCO.length}`}>
        {AVARIAS_DO_BARCO.map((id) => {
          const avaria = avarias.find((outra) => outra.id === id)
          return (
            <Obra key={id} id={id} ligada={avaria !== undefined} unica={avaria !== undefined && avarias.length === 1} onLigar={(ligada) => trocar((antes) => ({ avarias: ligada ? [...antes.avarias, avariaPadrao(id)] : antes.avarias.filter((outra) => outra.id !== id) }))}>
              {avaria !== undefined && (
                <>
                  <Materiais obra={id} materiais={avaria.materiais} onMudar={(novos, chave) => trocar((antes) => ({ avarias: antes.avarias.map((outra) => (outra.id === id ? { ...outra, materiais: novos } : outra)) }), chave)} />
                  <CampoLiga rotulo="Escondida" ajuda="Só aparece quando alguém examina essa parte do barco." ligado={avaria.escondida} onChange={(escondida) => trocar((antes) => ({ avarias: antes.avarias.map((outra) => (outra.id === id ? { ...outra, escondida } : outra)) }))} />
                </>
              )}
            </Obra>
          )
        })}
        {materiais.length > 0 && <p className="pze-nota">Para espalhar pelo mapa: {textoDosMateriais(barco)}.</p>}
        {avisos.length > 0 && (
          <ul className="pze-ba__avisos">
            {avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Regras do barco">
        <CampoLiga rotulo="Dizer o que cada parte pede" ajuda="Desligado, a lista mostra um ponto de interrogação. O grupo descobre levando o material, e o errado castiga." ligado={barco.mostraMateriais} onChange={(mostraMateriais) => trocar(() => ({ mostraMateriais }))} />
      </Secao>
    </>
  )
}
