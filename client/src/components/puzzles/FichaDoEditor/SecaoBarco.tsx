import { useId, useState, type ReactNode } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { useImagemDaMesa } from '../../ImagemDaMesa'
import { PinturaDaPeca } from '../../PinturaDaPeca'
import { useAcervoDeItensStore } from '../../../stores/acervoDeItensStore'
import { avariaPadrao, avisosDoBarco, barcoDoPuzzle, EFEITO_DA_MELHORIA, gerarBarco, lerBarco, materiaisDoPuzzle, materialDoItem, materialPronto, melhoriaPadrao, MELHORIAS_NO_EDITOR, NOME_DA_OBRA, NOME_DO_MODO_DO_BARCO, NOME_DO_DESENHO, obrasDoBarco, PRONTOS_DO_BARCO, quantasPedidas, soNoDesenho, textoDoEfeito, textoDosMateriais, VALOR_MAX_DO_EFEITO } from '../../../puzzles/barco/barco'
import { urlDoBarco, urlDoMaterial } from '../../../puzzles/barco/imagens'
import { AVARIAS_DO_BARCO, DESENHOS_DO_BARCO, MODOS_DO_BARCO, MATERIAIS_DO_BARCO, MATERIAIS_POR_OBRA_MAX, QUANTIDADE_DO_MATERIAL_MAX, type BarcoDoPuzzle, type MaterialDaObra, type MelhoriaDoBarco, type MelhoriaDoPuzzle, type ObraDoBarco } from '../../../puzzles/tipos'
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
const OPCOES_DO_MODO = MODOS_DO_BARCO.map((valor) => ({ valor, rotulo: NOME_DO_MODO_DO_BARCO[valor] }))

/** O que uma parte pede: até quatro materiais, os do estaleiro ou qualquer item do acervo. */
function Materiais({ obra, materiais, onMudar }: { obra: ObraDoBarco; materiais: readonly MaterialDaObra[]; onMudar: (materiais: MaterialDaObra[], chave?: string) => void }) {
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  const daMesa = useImagemDaMesa()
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
            const doAcervo = itens.find((item) => item.id === itemId)
            const sumiu = desenhado === null && doAcervo === undefined
            // A mesma ordem do papel e da mochila: a imagem do item do mestre, o desenho do estaleiro e, sem nenhum, a letra.
            const desenho = daMesa(material.imagem ?? null) ?? (desenhado === null ? null : urlDoMaterial(desenhado))
            return (
              <li key={itemId}>
                <span className="pze-lista-itens__nome">
                  {desenho !== null ? <img src={desenho} alt="" draggable={false} /> : <span className="pze-bc__letra" aria-hidden="true">{nome.slice(0, 1).toUpperCase()}</span>}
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
      {procurando && <EscolhaDeItem verbo="põe" aoFechar={() => setProcurando(false)} aoEscolher={(item) => por({ itemId: item.id, nome: item.nome, quantidade: 1, ...(item.imagem === null ? {} : { imagem: item.imagem }) })} />}
    </>
  )
}

/** O que a melhoria muda no barco do mapa, dito na própria chave: o mestre lê antes de ligar. */
function ajudaDaMelhoria(id: MelhoriaDoBarco, melhoria: MelhoriaDoPuzzle | undefined): string {
  if (soNoDesenho(melhoria ?? melhoriaPadrao(id))) return 'Só no desenho: não muda nada no barco do mapa.'
  const efeito = EFEITO_DA_MELHORIA[id]
  return efeito === 'casas' ? 'Mais casas no passo do barco.' : efeito === 'lugares' ? 'Mais lugares no barco.' : 'Uma luz presa ao barco.'
}

/** Uma parte do barco: o liga e desliga e, ligada, o que ela pede. */
function Obra({ id, ligada, unica, ajuda, onLigar, children }: { id: ObraDoBarco; ligada: boolean; unica: boolean; ajuda?: string; onLigar: (ligada: boolean) => void; children: ReactNode }) {
  return (
    <div className="pze-bc__obra">
      <CampoLiga rotulo={NOME_DA_OBRA[id]} ajuda={unica ? `${ajuda ?? ''} É a única: ligue outra antes de desligar esta.`.trim() : ajuda} ligado={ligada} disabled={unica} onChange={onLigar} />
      {ligada && <div className="pze-bc__dentro">{children}</div>}
    </div>
  )
}

export function SecaoBarco({ puzzle, mudar }: PropsDaSecao) {
  const barco = barcoDoPuzzle(puzzle)
  const [quantas, setQuantas] = useState(3)
  const id = useId()
  if (barco === null) return null
  const { avarias, melhorias, modo } = barco
  const mudarMelhoria = (qual: string, novo: Partial<MelhoriaDoPuzzle>, chave?: string) => trocar((antes) => ({ melhorias: antes.melhorias.map((outra) => (outra.id === qual ? { ...outra, ...novo } : outra)) }), chave)
  const trocar = (mudanca: (antes: BarcoDoPuzzle) => Partial<BarcoDoPuzzle>, chave?: string) => mudar((atual) => comBarco(atual, (antes) => lerBarco({ ...antes, ...mudanca(antes) })), chave)
  const avisos = avisosDoBarco(barco)
  const materiais = materiaisDoPuzzle(barco)

  return (
    <>
      <Secao titulo="Barco no estaleiro" conta={modo === 'reparar' ? `${obrasDoBarco(barco).length} ${obrasDoBarco(barco).length === 1 ? 'conserto' : 'consertos'}` : `${quantasPedidas(barco)} ${quantasPedidas(barco) === 1 ? 'melhoria' : 'melhorias'}`}>
        <CampoSeg rotulo="Jogo" opcoes={OPCOES_DO_MODO} valor={modo} onChange={(novo) => novo !== modo && trocar(() => ({ modo: novo }))} />
        <p className="pze-nota">{modo === 'reparar' ? 'O barco está fora da água, com partes quebradas. O grupo leva o material e conserta parte por parte. O que já foi posto fica: dá para voltar outro dia.' : 'O barco está inteiro, e o grupo escolhe o que melhorar nele. Cada melhoria pede materiais e aparece no desenho. Ligue o barco do mapa na ficha do puzzle para ela valer nele.'}</p>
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
          <span className="gr-campo__rot">{modo === 'reparar' ? 'Quantas partes quebradas no sorteio' : 'Quantas melhorias no sorteio'}</span>
          <NumeroDoCampo valor={quantas} min={1} max={modo === 'reparar' ? AVARIAS_DO_BARCO.length : MELHORIAS_NO_EDITOR.length} rotulo={modo === 'reparar' ? 'Quantas partes quebradas no sorteio' : 'Quantas melhorias no sorteio'} onChange={setQuantas} />
        </div>
        <div className="pze-ba__linha">
          <Botao tamanho="p" onClick={() => mudar((atual) => comBarco(atual, (antes) => gerarBarco(antes, quantas, Math.floor(Math.random() * SEMENTES))))}>
            Sortear outro barco
          </Botao>
        </div>
      </Secao>

      <Secao titulo={modo === 'reparar' ? 'O que está quebrado' : 'O que dá para melhorar'} conta={modo === 'reparar' ? `${avarias.length} de ${AVARIAS_DO_BARCO.length}` : `${melhorias.length} de ${MELHORIAS_NO_EDITOR.length}`}>
        {modo === 'melhorar' && MELHORIAS_NO_EDITOR.map((id) => {
          const melhoria = melhorias.find((outra) => outra.id === id)
          const efeito = EFEITO_DA_MELHORIA[id]
          return (
            <Obra key={id} id={id} ajuda={ajudaDaMelhoria(id, melhoria)} ligada={melhoria !== undefined} unica={melhoria !== undefined && melhorias.length === 1} onLigar={(ligada) => trocar((antes) => ({ melhorias: ligada ? [...antes.melhorias, melhoriaPadrao(id)] : antes.melhorias.filter((outra) => outra.id !== id) }))}>
              {melhoria !== undefined && (
                <>
                  <Materiais obra={id} materiais={melhoria.materiais} onMudar={(novos, chave) => mudarMelhoria(id, { materiais: novos }, chave)} />
                  {efeito !== null && (
                    <>
                      <CampoLiga rotulo="Vale no barco do mapa" ajuda={melhoria.efeito ? `Pronta, ${textoDoEfeito(melhoria) ?? ''}.` : 'Desligado: aparece só no desenho.'} ligado={melhoria.efeito} onChange={(ligado) => mudarMelhoria(id, { efeito: ligado })} />
                      {melhoria.efeito && (
                        <div className="gr-campo">
                          <span className="gr-campo__rot">{efeito === 'lugares' ? 'Lugares a mais' : efeito === 'luz' ? 'Alcance da luz, em casas' : 'Casas a mais no passo'}</span>
                          <NumeroDoCampo valor={melhoria.valor} min={1} max={VALOR_MAX_DO_EFEITO[efeito]} rotulo={`Quanto vale ${NOME_DA_OBRA[id]}`} onChange={(valor) => valor !== melhoria.valor && mudarMelhoria(id, { valor }, `barco:valor:${id}`)} />
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </Obra>
          )
        })}
        {modo === 'reparar' && AVARIAS_DO_BARCO.map((id) => {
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
        {modo === 'melhorar' && melhorias.length > 1 && (
          <div className="gr-campo">
            <span className="gr-campo__rot">Quantas o grupo faz</span>
            <NumeroDoCampo valor={quantasPedidas(barco)} min={1} max={melhorias.length} rotulo="Quantas melhorias o grupo faz" onChange={(novas) => novas !== quantasPedidas(barco) && trocar((antes) => ({ quantas: novas >= antes.melhorias.length ? 0 : novas }), 'barco:quantas')} />
          </div>
        )}
        <CampoLiga rotulo="Dizer o que cada parte pede" ajuda="Desligado, a lista mostra um ponto de interrogação. O grupo descobre levando o material, e o errado castiga." ligado={barco.mostraMateriais} onChange={(mostraMateriais) => trocar(() => ({ mostraMateriais }))} />
      </Secao>
    </>
  )
}
