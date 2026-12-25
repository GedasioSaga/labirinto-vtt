import { useState } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { pecaDaTecla, urlDosOlhares } from '../../../puzzles/olhares/imagens'
import {
  avisosDosOlhares,
  comOPronto,
  gerarOlhares,
  lerOlhares,
  NOME_DA_COR,
  NOME_DO_MATERIAL_DOS_OLHARES,
  NOME_DO_SIMBOLO,
  nomeDoPedaco,
  olharesDoPuzzle,
  painelDaSemente,
  prontoDosOlhares,
  PRONTOS_DOS_OLHARES,
  textoDasMarcas,
} from '../../../puzzles/olhares/olhares'
import {
  CORES_DOS_OLHARES,
  ETAPAS_MAX,
  ETAPAS_MIN,
  JEITOS_DE_FALTAR_GENTE,
  MARCAS_MAX,
  MATERIAIS_DOS_OLHARES,
  PEDACOS_DOS_OLHARES,
  SIMBOLOS_DOS_OLHARES,
  TAMANHOS_DOS_OLHARES,
  type FaltaGente,
  type OlharesDoPuzzle,
  type TeclaDosOlhares,
} from '../../../puzzles/tipos'
import { comOlhares } from '../edicao'
import { NumeroDoCampo, Secao, type PropsDaSecao } from './comum'
import './secaoOlhares.css'

/**
 * CADA UM VÊ UMA PARTE NA FICHA DO EDITOR (24/12/2026): o visual, o painel de
 * fábrica, gerado ou montado tecla a tecla, em quantas partes a pista se divide
 * e cada regra num liga e desliga.
 *
 * O painel gerado sempre pede que duas partes conversem. O montado não prende o
 * mestre: a ficha confere e diz qual etapa se acha com uma pista só.
 */

const OPCOES_DO_MATERIAL = MATERIAIS_DOS_OLHARES.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DOS_OLHARES[material] }))
const OPCOES_DE_PEDACOS = PEDACOS_DOS_OLHARES.map((n) => ({ valor: String(n), rotulo: String(n) }))
const OPCOES_DE_TECLAS = TAMANHOS_DOS_OLHARES.map((n) => ({ valor: String(n), rotulo: String(n) }))
const OPCOES_DAS_CORES = CORES_DOS_OLHARES.map((cor) => ({ valor: cor, rotulo: NOME_DA_COR[cor] }))
const OPCOES_DAS_MARCAS = Array.from({ length: MARCAS_MAX }, (_, i) => ({ valor: String(i + 1), rotulo: String(i + 1) }))
const NOME_DA_FALTA: Readonly<Record<FaltaGente, string>> = { troca: 'Troca de lado', tudo: 'Vê tudo', nada: 'Espera' }
const OPCOES_DA_FALTA = JEITOS_DE_FALTAR_GENTE.map((falta) => ({ valor: falta, rotulo: NOME_DA_FALTA[falta] }))
const AJUDA_DA_FALTA: Readonly<Record<FaltaGente, string>> = {
  troca: 'Com menos gente do que partes, quem está dentro passa para a parte vazia e volta, uma por vez. Dá para resolver sozinho, de memória.',
  tudo: 'As partes sem ninguém ficam abertas para quem está dentro. Sozinho, a pessoa vê o painel inteiro.',
  nada: 'A parte sem ninguém fica fechada até alguém chegar. Com menos gente do que partes, só no chute.',
}
const SEMENTES = 1_000_000

function descricaoDaTecla(tecla: TeclaDosOlhares): string {
  return `${NOME_DO_SIMBOLO[tecla.simbolo]} (${NOME_DA_COR[tecla.cor].toLowerCase()}, ${textoDasMarcas(tecla.marcas)})`
}

export function SecaoOlhares({ puzzle, mudar }: PropsDaSecao) {
  const olhares = olharesDoPuzzle(puzzle)
  const [escolhida, setEscolhida] = useState(0)
  if (olhares === null) return null
  const { teclas, passos, pedacos, material } = olhares
  const trocar = (mudanca: Partial<OlharesDoPuzzle>) => mudar((atual) => comOlhares(atual, (antes) => lerOlhares({ ...antes, ...mudanca }) ?? antes))
  const refazer = (semente: number, quantas: number, etapas: number) => trocar({ ...gerarOlhares(semente, quantas, Math.min(etapas, quantas)), semente })
  const pronto = prontoDosOlhares(olhares)
  const origem = pronto !== null ? `De fábrica: ${pronto.nome}.` : painelDaSemente(olhares) ? 'Gerado.' : 'Montado por você.'
  const avisos = avisosDosOlhares(olhares)

  const n = Math.min(escolhida, teclas.length - 1)
  const tecla = teclas[n]
  const trocarTecla = (mudanca: Partial<TeclaDosOlhares>) => trocar({ teclas: teclas.map((antes, i) => (i === n ? { ...antes, ...mudanca } : antes)) })
  const livre = teclas.findIndex((_, i) => !passos.includes(i))

  return (
    <>
      <Secao titulo="Painel de teclas" conta={`${teclas.length} teclas, ${passos.length} etapas`}>
        <CampoSeg rotulo="Visual" opcoes={OPCOES_DO_MATERIAL} valor={material} onChange={(novo) => novo !== material && trocar({ material: novo })} />
        <div className="gr-campo">
          <span className="gr-campo__rot">De fábrica</span>
          <div className="pze-ol__prontos">
            {PRONTOS_DOS_OLHARES.map((opcao) => (
              <Botao key={opcao.id} tamanho="p" aria-pressed={pronto?.id === opcao.id} title={opcao.quando} onClick={() => trocar(comOPronto(olhares, opcao))}>
                {opcao.nome}
              </Botao>
            ))}
          </div>
          {pronto !== null && <p className="pze-nota">{pronto.quando}.</p>}
        </div>
        <CampoSeg rotulo="Teclas" opcoes={OPCOES_DE_TECLAS} valor={String(teclas.length)} onChange={(valor) => Number(valor) !== teclas.length && refazer(olhares.semente, Number(valor), passos.length)} />
        <div className="gr-campo">
          <span className="gr-campo__rot">Etapas da sequência</span>
          <NumeroDoCampo rotulo="Etapas da sequência" valor={passos.length} min={ETAPAS_MIN} max={Math.min(ETAPAS_MAX, teclas.length)} onChange={(etapas) => etapas !== passos.length && refazer(olhares.semente, teclas.length, etapas)} />
        </div>
        <div className="pze-ol__prontos">
          <Botao tamanho="p" onClick={() => refazer(Math.floor(Math.random() * SEMENTES), teclas.length, passos.length)}>
            Gerar outro painel
          </Botao>
        </div>
        <p className="pze-nota">
          {origem} Mudar o número de teclas ou de etapas gera o painel de novo; Ctrl+Z traz o de antes.
        </p>
      </Secao>

      <Secao titulo="Montar tecla a tecla">
        <p className="pze-nota">Escolha uma tecla para mudar o símbolo, a cor e as marcas. O símbolo todos veem; a cor e as marcas são as pistas.</p>
        <div className="pze-ol__grade" data-teclas={teclas.length} role="group" aria-label="Teclas do painel">
          {teclas.map((cada, i) => {
            const simbolo = SIMBOLOS_DOS_OLHARES.indexOf(cada.simbolo)
            return (
              <button key={i} type="button" className="pze-ol__tecla" aria-pressed={i === n} aria-label={`Tecla ${i + 1}: ${descricaoDaTecla(cada)}`} onClick={() => setEscolhida(i)}>
                <img src={urlDosOlhares(material, pecaDaTecla(cada.cor))} alt="" draggable={false} />
                <span
                  className="pze-ol__simbolo"
                  style={{ backgroundImage: `url(${urlDosOlhares(material, 'simbolos')})`, backgroundPosition: `${((simbolo % 4) * 100) / 3}% ${(Math.floor(simbolo / 4) * 100) / 3}%` }}
                />
                <span className="pze-ol__marcas">{cada.marcas}</span>
              </button>
            )
          })}
        </div>
        <label className="gr-campo">
          <span className="gr-campo__rot">Símbolo da tecla {n + 1}</span>
          <select className="gr-entrada" value={tecla.simbolo} onChange={(evento) => trocarTecla({ simbolo: SIMBOLOS_DOS_OLHARES.find((s) => s === evento.currentTarget.value) ?? tecla.simbolo })}>
            {SIMBOLOS_DOS_OLHARES.map((simbolo) => (
              <option key={simbolo} value={simbolo}>
                {NOME_DO_SIMBOLO[simbolo]}
              </option>
            ))}
          </select>
        </label>
        <CampoSeg rotulo="Cor" opcoes={OPCOES_DAS_CORES} valor={tecla.cor} onChange={(cor) => cor !== tecla.cor && trocarTecla({ cor })} />
        <CampoSeg rotulo="Marcas" opcoes={OPCOES_DAS_MARCAS} valor={String(tecla.marcas)} onChange={(valor) => Number(valor) !== tecla.marcas && trocarTecla({ marcas: Number(valor) })} />
        <div className="gr-campo" role="group" aria-label="Sequência da placa">
          <span className="gr-campo__rot">Sequência da placa</span>
          <ol className="pze-ol__passos">
            {passos.map((passo, i) => (
              <li key={i}>
                <select className="gr-entrada" aria-label={`Etapa ${i + 1}`} value={passo} onChange={(evento) => trocar({ passos: passos.map((antes, k) => (k === i ? Number(evento.currentTarget.value) : antes)) })}>
                  {teclas.map((cada, k) => (
                    <option key={k} value={k} disabled={k !== passo && passos.includes(k)}>
                      {descricaoDaTecla(cada)}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ol>
          <div className="pze-ol__prontos">
            <Botao tamanho="p" disabled={passos.length >= ETAPAS_MAX || livre === -1} onClick={() => trocar({ passos: [...passos, livre] })}>
              Pôr uma etapa
            </Botao>
            <Botao tamanho="p" disabled={passos.length <= ETAPAS_MIN} onClick={() => trocar({ passos: passos.slice(0, -1) })}>
              Tirar a última
            </Botao>
          </div>
        </div>
        {avisos.length === 0 ? (
          <p className="pze-nota">Conferido: toda etapa pede que duas partes conversem.</p>
        ) : (
          <ul className="pze-ol__avisos">
            {avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Quem vê o quê">
        <CampoSeg rotulo="Partes da pista" opcoes={OPCOES_DE_PEDACOS} valor={String(pedacos)} onChange={(valor) => Number(valor) !== pedacos && trocar({ pedacos: PEDACOS_DOS_OLHARES.find((p) => String(p) === valor) ?? pedacos })} />
        <p className="pze-nota">Uma pessoa por parte: {Array.from({ length: pedacos }, (_, i) => nomeDoPedaco(pedacos, i)).join('; ')}. Cada uma recebe a sua ao entrar e fica com ela até o fim, mesmo se cair e voltar. Com mais gente do que partes, elas se repetem.</p>
        <CampoSeg rotulo="Se faltar gente" opcoes={OPCOES_DA_FALTA} valor={olhares.faltaGente} onChange={(faltaGente) => faltaGente !== olhares.faltaGente && trocar({ faltaGente })} />
        <p className="pze-nota">{AJUDA_DA_FALTA[olhares.faltaGente]}</p>
        <CampoLiga rotulo="Dizer quem está com cada parte" ajuda="O nome de cada pessoa aparece no alto do painel, na parte dela." ligado={olhares.mostraQuem} onChange={(mostraQuem) => trocar({ mostraQuem })} />
        <CampoLiga rotulo="As teclas só valem na ordem da placa" ajuda={olhares.naOrdem ? 'A primeira etapa, depois a segunda, e assim por diante.' : 'Qualquer tecla da placa vale, em qualquer ordem.'} ligado={olhares.naOrdem} onChange={(naOrdem) => trocar({ naOrdem })} />
        <CampoLiga rotulo="Errar troca as cores e as marcas de lugar" ajuda="Quem chuta perde o que já sabia: a tecla errada faz as apagadas virarem com outra cara." ligado={olhares.embaralhaNoErro} onChange={(embaralhaNoErro) => trocar({ embaralhaNoErro })} />
        <CampoLiga rotulo="Errar apaga as teclas acesas" ajuda="A sequência volta ao começo. Desligado, o grupo continua de onde estava." ligado={olhares.recomecaNoErro} onChange={(recomecaNoErro) => trocar({ recomecaNoErro })} />
      </Secao>
    </>
  )
}
