import { CAMPO_DO_CUSTO } from '../../../lib/batalha/leituraDaFicha'
import { formulaDoDanoDasPecas } from '../../../lib/batalha/mecanica/leitura'
import { golpesDaFicha, melhorGolpe, type GolpeDaFicha } from '../../../lib/livros/encontro'
import type { CartaoDaFicha, Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import {
  ajustarFicha,
  ajusteNeutro,
  avisoSoInforma,
  lerProposta,
  escudoDe,
  hpMaximo,
  BOTOES_DO_AJUSTE,
  LUTAS_DA_CONFERENCIA,
  LUTAS_POR_TENTATIVA,
  NOME_DO_BOTAO,
  tecnicasMudadas,
  type AjusteDaFicha,
  type AvisoDoAchar,
  type TentativaDoAchar,
  type BotaoDoAjuste,
  type PropostaDoAchar,
} from '../../../lib/treino/balanceadorComum'
import type { Guardado, PropostaGuardada } from '../../../stores/balanceadorStore'
import { formatarNumero } from '../comum'
import { pct, umaCasa } from './numeros'

/*
 * O CARTÃO DA PROPOSTA do balanceador: o "Achei: Urso com HP 1.660", a
 * conferência, a confiança, os avisos, as técnicas, o "Como achei" e o
 * Aplicar. Saiu do `ResultadoDoBalanco.tsx` (Fase 3 da arrumação).
 */

type Confianca = { nivel: 'alta' | 'media' | 'baixa'; motivo: string; avisos: readonly AvisoDoAchar[] }

function confiancaDa(proposta: PropostaDoAchar, turnos: number | null, vitoria: number | null): Confianca {
  const { conferencia } = proposta
  // Uma régua só (a do pedido, a mesma da procura e da bateria): dentro dela, nada de "não cheguei".
  const { nivel, avisos, faltaTurnos, faltaVitoria } = lerProposta(proposta, turnos, vitoria)
  const leitura = [turnos === null ? null : `a mediana deu ${umaCasa(conferencia.mediana)} turnos para ${turnos} pedidos`, vitoria === null ? null : `a vitória deu ${pct(conferencia.vitoria)} para ${pct(vitoria)}`].filter((parte) => parte !== null).join(' e ')
  if (nivel === 'alta') return { nivel, motivo: `${leitura}.`, avisos }
  if (nivel === 'media') {
    const pontos = Math.round(faltaVitoria * 100)
    const falta = [turnos === null ? null : `a ${umaCasa(faltaTurnos)} ${faltaTurnos < 2 ? 'turno' : 'turnos'} da meta de duração`, vitoria === null ? null : `a ${pontos} ${pontos === 1 ? 'ponto' : 'pontos'} da meta de vitória`].filter((parte) => parte !== null).join(' e ')
    return { nivel, motivo: `ficou ${falta}, dentro da margem pedida (±1,5 turno e ±10 pontos). Rodar de novo pode afinar.`, avisos }
  }
  if (avisos.some((aviso) => !avisoSoInforma(aviso))) return { nivel, motivo: 'a meta não coube nos botões ligados: o porquê vem logo abaixo, com os números mais perto que achei.', avisos }
  return { nivel, motivo: `${leitura}: longe da meta. Ligue outro botão ou procure de novo.`, avisos }
}

const NOME_DA_CONFIANCA: Readonly<Record<Confianca['nivel'], string>> = { alta: 'Confiança alta', media: 'Confiança média', baixa: 'Confiança baixa' }

/** Até onde o botão vai, no aviso de limite (os de multiplicar com faixa curta). */
const LIMITE_DO_BOTAO: Partial<Readonly<Record<BotaoDoAjuste, string>>> = {
  dano: ' (a força do NPC vai de ×0,5 a ×2)',
  tecnicas: ' (o dano das técnicas vai de ×0,1 a ×8)',
}

/** O lado do limite em que o botão parou, lido no ajuste: abaixo de hoje = no mínimo. */
function ladoDoLimite(botao: BotaoDoAjuste, ajuste: AjusteDaFicha): string {
  if (botao === 'escudo') return ajuste.escudo < 0 ? 'sem Escudo' : 'com o Escudo no máximo'
  return `com ${NOME_DO_BOTAO[botao] === 'Técnicas' ? 'as Técnicas' : `o ${NOME_DO_BOTAO[botao]}`} no ${ajuste[botao] < 1 ? 'mínimo' : 'máximo'} (×${formatarNumero(ajuste[botao])})`
}

function textoDoAviso(aviso: AvisoDoAchar, turnos: number | null, vitoria: number | null, ajuste: AjusteDaFicha): string {
  if (aviso.tipo === 'semAmeaca') return 'A meta de vitória ficou de fora: ligue "Dano", "Atributos" ou "Técnicas" para o app mexer nela.'
  if (aviso.tipo === 'semVida') return 'A meta de duração ficou de fora: com um tipo só de botão, as duas metas não cabem juntas. Ligue "HP" ou "Escudo" para o app mexer nela.'
  if (aviso.tipo === 'semBotao') return 'Os botões ligados não mudam esta ficha: o "Dano" é a força de NPC (jogador não tem) e o "Técnicas" precisa de técnica montada com dano. Ligue outro botão.'
  if (aviso.tipo === 'semTecnicas') return 'O botão "Técnicas" não achou técnica montada com dano fixo ou de fórmula nos inimigos: nada a escalar. Monte a técnica no editor ou ligue outro botão.'
  if (aviso.tipo === 'spAcaba') return `O SP acabava na rodada ${umaCasa(aviso.rodada)} de uma luta de ${umaCasa(aviso.mediana)} turnos: o custo de SP das técnicas caiu para ×${formatarNumero(aviso.custo)} antes de procurar o dano.`
  if (aviso.tipo === 'tetoDaLuta') return `A luta para em ${aviso.rodadas} rodadas (empate pelo tempo): não existe luta de ${turnos ?? '?'} turnos. Procurei a mais longa que cabe.`
  if (aviso.tipo === 'longe') {
    const chegou = aviso.meta === 'turnos' ? `${umaCasa(aviso.chegou)} turnos` : `${pct(aviso.chegou)} de vitória`
    const pedido = aviso.meta === 'turnos' ? `${turnos ?? '?'} turnos` : `${vitoria === null ? '?' : pct(vitoria)} de vitória`
    return `Não cheguei a ${pedido}: o mais perto foi ${chegou}, e mexer mais nos botões ligados não aproximou (a luta não muda mais nesse rumo).`
  }
  if (aviso.tipo === 'limiteTurnos') return `Nem ${ladoDoLimite(aviso.botao, ajuste)} a luta chega a ${turnos ?? '?'} turnos${vitoria === null ? '' : ` mantendo ${pct(vitoria)} de vitória`}. Ligue outro botão e procure de novo.`
  return `Nem ${ladoDoLimite(aviso.botao, ajuste)}${LIMITE_DO_BOTAO[aviso.botao] ?? ''} os aliados chegam a ${vitoria === null ? '?' : pct(vitoria)} de vitória.`
}

/** Uma técnica do inimigo na proposta: o dano (e o custo, se mudou) de hoje e o da proposta. */
interface LinhaDaTecnica {
  id: string
  nome: string
  dano: { hoje: string; proposta: string } | null
  custo: { hoje: string; proposta: string } | null
}

/** O que a proposta diz da técnica que mais pesa: o nome, os usos por luta e a parte do dano das técnicas. */
interface TecnicaQuePesa {
  id: string
  nome: string
  vezes: number
  parte: number
}

/** O dano da técnica como a ficha o lê agora (com a força), pelo golpe; sem número, a fórmula da peça. */
function danoEscrito(cartao: CartaoDaFicha, golpes: ReadonlyMap<string, GolpeDaFicha>): string {
  const valor = golpes.get(cartao.id)?.valor ?? null
  if (valor !== null) return formatarNumero(valor)
  const formula = formulaDoDanoDasPecas(cartao)
  return formula === null || formula === '' ? '—' : formula
}

function golpesPorCartao(personagem: Personagem, sistema: SistemaDeRpg): Map<string, GolpeDaFicha> {
  const mapa = new Map<string, GolpeDaFicha>()
  for (const golpe of golpesDaFicha(personagem, sistema)) if (golpe.cartao !== null) mapa.set(golpe.cartao.id, golpe)
  return mapa
}

/**
 * Botão "Técnicas" (pedido do dono de 30/11): cada técnica que a proposta muda, Hoje → Proposta, e a que pesa mais no
 * resultado (B9b: o dano real de cada técnica nas lutas da conferência, `danos`; sem ele, a estimativa de antes: usos por
 * luta × o dano da proposta), sobre todas as técnicas dos inimigos com dano.
 */
function tecnicasDaProposta(fichas: readonly { modelo: Personagem; depois: Personagem }[], usos: Readonly<Record<string, number>>, sistema: SistemaDeRpg, danos?: Readonly<Record<string, number>>): { linhas: LinhaDaTecnica[]; pesa: TecnicaQuePesa | null } {
  const linhas: LinhaDaTecnica[] = []
  const pesos: { id: string; nome: string; vezes: number; peso: number }[] = []
  for (const { modelo, depois } of fichas) {
    const deQuem = fichas.length > 1 ? ` (${modelo.nome})` : ''
    const hoje = golpesPorCartao(modelo, sistema)
    const proposta = golpesPorCartao(depois, sistema)
    for (const par of tecnicasMudadas(modelo, depois)) {
      const dano = { hoje: danoEscrito(par.antes, hoje), proposta: danoEscrito(par.depois, proposta) }
      const custo = { hoje: par.antes.campos[CAMPO_DO_CUSTO] ?? '', proposta: par.depois.campos[CAMPO_DO_CUSTO] ?? '' }
      linhas.push({ id: par.depois.id, nome: `${par.depois.nome}${deQuem}`, dano: dano.hoje === dano.proposta ? null : dano, custo: custo.hoje === custo.proposta ? null : custo })
    }
    for (const golpe of proposta.values()) {
      if (golpe.cartao === null || golpe.valor === null) continue
      const vezes = usos[golpe.cartao.id] ?? 0
      if (vezes > 0) pesos.push({ id: golpe.cartao.id, nome: `${golpe.nome}${deQuem}`, vezes, peso: danos === undefined ? vezes * golpe.valor : (danos[golpe.cartao.id] ?? 0) })
    }
  }
  const total = pesos.reduce((soma, item) => soma + item.peso, 0)
  const maior = pesos.reduce<(typeof pesos)[number] | null>((melhor, item) => (melhor === null || item.peso > melhor.peso ? item : melhor), null)
  return { linhas, pesa: maior === null || total <= 0 ? null : { id: maior.id, nome: maior.nome, vezes: maior.vezes, parte: maior.peso / total } }
}

function TecnicasDaProposta({ linhas, pesa, n }: { linhas: readonly LinhaDaTecnica[]; pesa: TecnicaQuePesa | null; n: number }) {
  if (linhas.length === 0 && pesa === null) return null
  return (
    <>
      {linhas.length > 0 && (
        <table className="bl-proposta__tabela bl-proposta__tecnicas">
          <caption>Técnicas</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="lb-sr-only">Técnica</span>
              </th>
              <th scope="col">Hoje</th>
              <th scope="col">Proposta</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <LinhasDaTecnica key={linha.id} linha={linha} pesaMais={pesa?.id === linha.id} />
            ))}
          </tbody>
        </table>
      )}
      {pesa !== null && (
        <p className="bl-proposta__conf bl-proposta__pesa">
          Pesa mais no resultado: <b>{pesa.nome}</b>, usada {umaCasa(pesa.vezes)} {pesa.vezes >= 1.95 ? 'vezes' : 'vez'} por luta, com {pct(pesa.parte)} do dano das técnicas nas {n} lutas conferidas.
        </p>
      )}
    </>
  )
}

function LinhasDaTecnica({ linha, pesaMais }: { linha: LinhaDaTecnica; pesaMais: boolean }) {
  const marca = pesaMais ? <span className="bl-proposta__selo">pesa mais</span> : null
  return (
    <>
      {linha.dano !== null && (
        <tr>
          <th scope="row">
            {linha.nome}
            {marca}
          </th>
          <td>{linha.dano.hoje}</td>
          <td className="bl-proposta__mudou">{linha.dano.proposta}</td>
        </tr>
      )}
      {linha.custo !== null && (
        <tr>
          <th scope="row">
            {linha.nome} · custo
            {linha.dano === null ? marca : null}
          </th>
          <td>{linha.custo.hoje || '—'}</td>
          <td className="bl-proposta__mudou">{linha.custo.proposta || '—'}</td>
        </tr>
      )}
    </>
  )
}

export interface CartaoDaPropostaProps {
  guardada: Guardado<PropostaGuardada>
  velha: boolean
  porId: ReadonlyMap<string, Personagem>
  sistema: SistemaDeRpg
  onAplicar: () => void
  onDescartar: () => void
}

export function CartaoDaProposta({ guardada, velha, porId, sistema, onAplicar, onDescartar }: CartaoDaPropostaProps) {
  const { proposta, alvos, turnos, vitoria } = guardada.valor
  const { ajuste, conferencia } = proposta
  const modelo = porId.get(alvos[0])
  const nulo = ajusteNeutro(ajuste)
  const depois = modelo === undefined ? undefined : ajustarFicha(modelo, ajuste, sistema)
  const fichas = alvos.flatMap((id) => {
    const ficha = porId.get(id)
    return ficha === undefined ? [] : [{ modelo: ficha, depois: id === alvos[0] && depois !== undefined ? depois : ajustarFicha(ficha, ajuste, sistema) }]
  })
  const tecnicas = tecnicasDaProposta(fichas, proposta.usosDasTecnicas, sistema, proposta.danoDasTecnicas)
  const quem = alvos.length > 1 ? 'todos os inimigos' : (modelo?.nome ?? 'o inimigo')
  const hpHoje = modelo === undefined ? null : hpMaximo(modelo, sistema)
  const hpDepois = depois === undefined ? null : hpMaximo(depois, sistema)
  const mudancas: string[] = []
  if (ajuste.hp !== 1) mudancas.push(alvos.length > 1 || hpDepois === null ? `HP ×${umaCasa(ajuste.hp)}` : `HP ${formatarNumero(hpDepois)}`)
  if (ajuste.escudo !== 0) mudancas.push(`Escudo ${ajuste.escudo > 0 ? '+' : '−'}${formatarNumero(Math.abs(ajuste.escudo))}`)
  if (ajuste.dano !== 1) mudancas.push(`dano ×${formatarNumero(ajuste.dano)}`)
  if (ajuste.atributos !== 1) mudancas.push(`atributos ×${formatarNumero(ajuste.atributos)}`)
  if (ajuste.tecnicas !== 1) mudancas.push(`dano das técnicas ×${formatarNumero(ajuste.tecnicas)}`)
  if (ajuste.custo !== 1) mudancas.push(`custo de SP ×${formatarNumero(ajuste.custo)}`)
  const titulo = nulo ? 'Não achei números melhores que os de hoje' : `Achei: ${quem} com ${mudancas.join(' e ')}`
  const confianca = confiancaDa(proposta, turnos, vitoria)
  const sufixo = turnos !== null ? `${turnos} turnos` : vitoria !== null ? `${Math.round(vitoria * 100)}% de vitória` : 'ajustado'
  const motivo = velha ? 'A montagem mudou depois da procura: procure de novo.' : nulo ? 'Nada a aplicar: os números ficaram iguais aos de hoje.' : null
  const linhas: { rotulo: string; hoje: number | null; depois: number | null }[] =
    modelo === undefined || depois === undefined
      ? []
      : [
          { rotulo: 'HP', hoje: hpHoje, depois: hpDepois },
          { rotulo: 'Escudo', hoje: escudoDe(modelo, sistema), depois: escudoDe(depois, sistema) },
          { rotulo: 'Golpe mais forte', hoje: melhorGolpe(modelo, sistema)?.valor ?? null, depois: melhorGolpe(depois, sistema)?.valor ?? null },
        ]
  const outraSaida = !nulo && ajuste.hp > 1 && ajuste.escudo === 0 && hpHoje !== null && hpDepois !== null && alvos.length === 1 ? Math.round((hpDepois - hpHoje) / 50) * 50 : null
  return (
    <section className={velha ? 'mu-cartao bl-proposta bl-proposta--velha' : 'mu-cartao bl-proposta'} aria-live="polite" aria-labelledby="bl-proposta-tit">
      <h3 className="bl-proposta__tit" id="bl-proposta-tit">
        {titulo}
        <small>
          {proposta.tentativas.length} tentativas ({formatarNumero(proposta.tentativas.reduce((soma, tentativa) => soma + tentativa.n, 0))} lutas) + {LUTAS_DA_CONFERENCIA} lutas novas para conferir · {umaCasa(guardada.ms / 1000)} s
        </small>
      </h3>
      <div className="bl-proposta__corpo">
        <div>
          {linhas.length > 0 && (
            <table className="bl-proposta__tabela">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="lb-sr-only">Linha</span>
                  </th>
                  <th scope="col">Hoje</th>
                  <th scope="col">Proposta</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr key={linha.rotulo}>
                    <th scope="row">{linha.rotulo}</th>
                    <td>{linha.hoje === null ? '—' : formatarNumero(linha.hoje)}</td>
                    <td className={linha.hoje !== linha.depois ? 'bl-proposta__mudou' : undefined}>{linha.depois === null ? '—' : formatarNumero(linha.depois)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <TecnicasDaProposta linhas={tecnicas.linhas} pesa={tecnicas.pesa} n={conferencia.n} />
          <p className="bl-proposta__conf">
            Em {conferencia.n} lutas novas com estes números: a luta dura <b>{umaCasa(conferencia.mediana)} turnos</b> (mediana; metade entre {conferencia.q25} e {conferencia.q75}) e os aliados vencem <b>{pct(conferencia.vitoria)}</b> (de {pct(conferencia.vitoriaMin)} a {pct(conferencia.vitoriaMax)} com 95% de certeza).
          </p>
          <p className={`bl-confianca bl-confianca--${confianca.nivel}`}>
            <span className="bl-confianca__pontos" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {NOME_DA_CONFIANCA[confianca.nivel]}: {confianca.motivo}
          </p>
          {confianca.avisos.map((aviso, i) => (
            <p key={i} className={aviso.tipo === 'spAcaba' ? 'bl-proposta__conf' : 'bl-proposta__aviso'}>
              {textoDoAviso(aviso, turnos, vitoria, ajuste)}
            </p>
          ))}
          {outraSaida !== null && outraSaida > 0 && (
            <p className="bl-proposta__outra">
              Outra saída com a mesma vida total: manter HP {formatarNumero(hpHoje ?? 0)} e dar Escudo ~{formatarNumero(outraSaida)}. É uma estimativa: ligue só "Escudo" e clique de novo para conferir.
            </p>
          )}
        </div>
        <ComoAchei proposta={proposta} turnos={turnos} vitoria={vitoria} />
      </div>
      <div className="bl-proposta__acoes">
        <button type="button" className="mu-bt mu-bt--primario" disabled={motivo !== null} onClick={onAplicar}>
          {alvos.length > 1 ? 'Aplicar aos inimigos (cria variações)' : `Aplicar ao ${quem} (cria "${quem} (${sufixo})")`}
        </button>
        <button type="button" className="mu-bt mu-bt--fantasma" onClick={onDescartar}>
          Descartar
        </button>
        <p className="bl-proposta__nota">{motivo ?? 'A ficha original não muda: a proposta vira uma ficha nova, só dela, e a luta passa a usá-la.'}</p>
      </div>
    </section>
  )
}

const GRAF = { largura: 340, altura: 112, esq: 34, dir: 12, topo: 18, base: 16 }

/** Um botão que a procura mexeu: o menor e o maior valor das tentativas e o da proposta (abaixo de ×1 inclusive). */
interface BotaoDaProcura {
  botao: BotaoDoAjuste
  menor: number
  maior: number
  proposta: number
}

function botoesDaProcura(tentativas: readonly TentativaDoAchar[], ajuste: AjusteDaFicha): BotaoDaProcura[] {
  return BOTOES_DO_AJUSTE.flatMap((botao) => {
    const valores = tentativas.map((tentativa) => tentativa.ajuste[botao])
    const neutro = botao === 'escudo' ? 0 : 1
    if (valores.every((valor) => valor === neutro)) return []
    return [{ botao, menor: Math.min(...valores), maior: Math.max(...valores), proposta: ajuste[botao] }]
  })
}

function escreverBotao(botao: BotaoDoAjuste, valor: number): string {
  if (botao === 'escudo') return `${valor < 0 ? '−' : '+'}${formatarNumero(Math.abs(Math.round(valor)))}`
  return `×${formatarNumero(Math.round(valor * 100) / 100)}`
}

/** 04/12: o "Como achei" mostra a procura de verdade: as duas metas por tentativa, na ordem, e cada botão mexido. */
function ComoAchei({ proposta, turnos, vitoria }: { proposta: PropostaDoAchar; turnos: number | null; vitoria: number | null }) {
  const { tentativas, ajuste } = proposta
  const paineis: { meta: 'turnos' | 'vitoria'; alvo: number }[] = []
  if (turnos !== null) paineis.push({ meta: 'turnos', alvo: turnos })
  if (vitoria !== null) paineis.push({ meta: 'vitoria', alvo: vitoria })
  if (tentativas.length < 2 || paineis.length === 0) return null
  const chave = JSON.stringify(ajuste)
  // A proposta é a tentativa com o mesmo ajuste e mais lutas (o ajuste fino mede de novo o ponto da procura grossa).
  const final = tentativas.reduce((achada, tentativa, i) => (JSON.stringify(tentativa.ajuste) === chave && (achada < 0 || tentativa.n >= tentativas[achada].n) ? i : achada), -1)
  const mexidos = botoesDaProcura(tentativas, ajuste)
  return (
    <figure className="bl-como">
      <figcaption>Como achei: cada ponto é uma tentativa, na ordem. O primeiro é a luta de hoje; os maiores tiveram mais de {LUTAS_POR_TENTATIVA} lutas; o anel é a proposta.</figcaption>
      {paineis.map(({ meta, alvo }) => (
        <PainelDaProcura key={meta} tentativas={tentativas} meta={meta} alvo={alvo} final={final} />
      ))}
      {mexidos.length > 0 && (
        <ul className="bl-como__botoes" aria-label="Botões que a procura mexeu">
          {mexidos.map((mexido) => (
            <li key={mexido.botao}>
              <b>{NOME_DO_BOTAO[mexido.botao]}</b> de {escreverBotao(mexido.botao, mexido.menor)} a {escreverBotao(mexido.botao, mexido.maior)} · proposta {escreverBotao(mexido.botao, mexido.proposta)}
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

function PainelDaProcura({ tentativas, meta, alvo, final }: { tentativas: readonly TentativaDoAchar[]; meta: 'turnos' | 'vitoria'; alvo: number; final: number }) {
  const valores = tentativas.map((tentativa) => (meta === 'turnos' ? tentativa.mediana : tentativa.vitoria))
  const ys = [...valores, alvo]
  const [yMin, yMax] = [Math.min(...ys), Math.max(...ys)]
  const largura = GRAF.largura - GRAF.esq - GRAF.dir
  const altura = GRAF.altura - GRAF.topo - GRAF.base
  const px = (i: number) => GRAF.esq + (tentativas.length < 2 ? largura / 2 : (i / (tentativas.length - 1)) * largura)
  const py = (valor: number) => GRAF.topo + altura - (yMax === yMin ? altura / 2 : ((valor - yMin) / (yMax - yMin)) * altura)
  const escrever = (valor: number) => (meta === 'turnos' ? umaCasa(valor) : pct(valor))
  const rotulo = meta === 'turnos' ? 'Turnos (mediana)' : 'Vitória dos aliados'
  const leitura = `${rotulo} em cada tentativa: ${valores.map((valor, i) => `${i + 1}: ${escrever(valor)}`).join('; ')}. Meta ${escrever(alvo)}.`
  return (
    <svg viewBox={`0 0 ${GRAF.largura} ${GRAF.altura}`} role="img" aria-label={leitura}>
      <text x={GRAF.esq} y={10} className="bl-hist__rot">
        {rotulo}
      </text>
      <line x1={GRAF.esq} x2={GRAF.largura - GRAF.dir} y1={py(alvo)} y2={py(alvo)} className="bl-como__meta" />
      <text x={GRAF.largura - GRAF.dir} y={py(alvo) - 4} textAnchor="end" className="bl-hist__rot bl-hist__rot--meta">
        meta {escrever(alvo)}
      </text>
      <polyline points={valores.map((valor, i) => `${px(i)},${py(valor)}`).join(' ')} className="bl-como__linha" />
      {valores.map((valor, i) => (
        <circle key={i} cx={px(i)} cy={py(valor)} r={tentativas[i].n > LUTAS_POR_TENTATIVA ? 4 : 2.5} className={i === 0 ? 'bl-como__ponto bl-como__ponto--hoje' : 'bl-como__ponto'} />
      ))}
      {final >= 0 && <circle cx={px(final)} cy={py(valores[final])} r={7} className="bl-como__final" />}
      <text x={GRAF.esq - 4} y={py(yMax) + 3} textAnchor="end" className="bl-hist__eixo">
        {escrever(yMax)}
      </text>
      <text x={GRAF.esq - 4} y={py(yMin) + 3} textAnchor="end" className="bl-hist__eixo">
        {escrever(yMin)}
      </text>
      <text x={GRAF.esq} y={GRAF.altura - 3} className="bl-hist__eixo">
        1
      </text>
      <text x={GRAF.largura - GRAF.dir} y={GRAF.altura - 3} textAnchor="end" className="bl-hist__eixo">
        {tentativas.length}
      </text>
    </svg>
  )
}
