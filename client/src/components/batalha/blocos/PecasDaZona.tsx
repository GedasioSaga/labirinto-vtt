import { NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { DISPAROS_DA_ARMADILHA_MAX, PEGAS_DA_ZONA_MAX, RODADAS_DA_ZONA_MAX, TESTE_DO_TIPO_DE_PARTIDA, type ArmadilhaDaZona, type PegaDaZonaDaMecanica, type TesteDoTipo, type ZonaDaMecanica } from '../../../lib/batalha/mecanica/modelo'
import type { FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { CampoDaCd, CategoriaNoBloco } from './BlocoDoTeste'
import { CampoInteiro, Escolha, Marcar, Texto, type Opcao } from './controles'
import { PedidoDaCondicaoNoBloco } from './PilhasEForca'

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E4): o efeito "Zona no chão" no bloco "O que deixa". A área da
 * própria técnica fica N rodadas, no chão ou andando com quem usa, com 1 ou 2 pegas (quem pega, a condição e o teste
 * opcional). A mesma peça que o motor executa (`lib/batalha/zona.ts`, `stores/batalha/nucleo.ts`) e que o resumo
 * escreve (`fraseDaZona`).
 */

export type ZonaDaPeca = { tipo: 'zona' } & ZonaDaMecanica

const QUEM_PEGA: readonly Opcao<PegaDaZonaDaMecanica['quem']>[] = [
  { valor: 'inimigos', rotulo: 'Inimigos' },
  { valor: 'aliados', rotulo: 'Aliados (quem usa também)' },
  { valor: 'todos', rotulo: 'Todos' },
]

/** Rodadas da zona de partida (as do Campo de Arrasto). */
const RODADAS_DE_PARTIDA = 2

/** O atributo do teste de partida: o do kit se o sistema tem, senão o primeiro; `null` = o sistema não tem atributos. */
function atributoDePartida(ficha: FichaDaPrevia): string | null {
  const { atributos } = ficha.sistema
  if (atributos.some((atributo) => atributo.id === TESTE_DO_TIPO_DE_PARTIDA.atributo)) return TESTE_DO_TIPO_DE_PARTIDA.atributo
  return atributos[0]?.id ?? null
}

function testeDePartida(ficha: FichaDaPrevia): TesteDoTipo | undefined {
  const atributo = atributoDePartida(ficha)
  return atributo === null ? undefined : { atributo, cd: TESTE_DO_TIPO_DE_PARTIDA.cd }
}

/** A zona de partida: o inimigo que entra testa e, falhando, fica Arrastado por 2 turnos (sem atributos no sistema, sem teste). */
export function zonaDePartida(ficha: FichaDaPrevia): ZonaDaPeca {
  const teste = testeDePartida(ficha)
  const pega: PegaDaZonaDaMecanica = { quem: 'inimigos', condicao: { nome: 'Arrastado', turnos: 2 }, ...(teste === undefined ? {} : { teste }) }
  return { tipo: 'zona', rodadas: RODADAS_DE_PARTIDA, presa: 'chao', pegas: [pega] }
}

/** A segunda pega de partida: quem usa e os aliados dentro ficam com o Campo Magnético enquanto estiverem nela. */
const SEGUNDA_PEGA: PegaDaZonaDaMecanica = { quem: 'aliados', condicao: { nome: 'Campo Magnético', turnos: 1 } }

function PecasDaPega({ pega, ficha, onChange }: { pega: PegaDaZonaDaMecanica; ficha: FichaDaPrevia; onChange: (pega: PegaDaZonaDaMecanica) => void }) {
  const atributos = ficha.sistema.atributos
  const { teste } = pega
  const trocarTeste = (novo: TesteDoTipo | undefined) => {
    const { teste: _antes, ...semTeste } = pega
    onChange(novo === undefined ? semTeste : { ...semTeste, teste: novo })
  }
  // Kit magnético (item K): a CD por número ou fórmula (a da fruta); a da Concentração fica à parte.
  const cdDeUmValor = teste === undefined || 'porCarga' in teste.cd ? null : teste.cd
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha<PegaDaZonaDaMecanica['quem']> legenda="Quem pega" opcoes={QUEM_PEGA} valor={pega.quem} onChange={(quem) => onChange({ ...pega, quem })} />
      {/* Nome novo = condição nova: o pedido de antes (pilhas, força, só o nome) era da outra e sai, como no seletor. */}
      <Texto rotulo="Condição" valor={pega.condicao.nome} maximo={NOME_DO_SELO_MAX} placeholder="Ex.: Arrastado" onChange={(nome) => onChange({ ...pega, condicao: { nome, turnos: pega.condicao.turnos } })} />
      <PedidoDaCondicaoNoBloco condicao={pega.condicao} onChange={(condicao) => onChange({ ...pega, condicao })} />
      <Marcar
        rotulo="Com teste: quem entra ou começa a vez nela testa; falhou, fica com a condição"
        marcado={teste !== undefined}
        bloqueio={teste === undefined && atributos.length === 0 ? 'O sistema da ficha não tem atributos para testar.' : null}
        onChange={(sim) => trocarTeste(sim ? testeDePartida(ficha) : undefined)}
      />
      {teste === undefined ? (
        <p className="lb-field__hint">Sem teste, a condição vale enquanto a ficha estiver dentro da zona e sai quando ela sai.</p>
      ) : (
        <>
          <Escolha legenda="Testa" opcoes={atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome }))} valor={teste.atributo} onChange={(atributo) => trocarTeste({ ...teste, atributo })} />
          {cdDeUmValor === null ? (
            <p className="lb-field__hint">A CD deste teste muda com a Concentração: o editor mostra só a CD de um valor.</p>
          ) : (
            <CampoDaCd rotulo="Contra CD" numero={cdDeUmValor} ficha={ficha} onChange={(cd) => trocarTeste({ ...teste, cd })} />
          )}
          <CategoriaNoBloco
            contra={teste.contra}
            onChange={(contra) => {
              const { contra: _antes, ...semCategoria } = teste
              trocarTeste(contra === undefined ? semCategoria : { ...semCategoria, contra })
            }}
          />
          <CampoInteiro rotulo="Por" valor={pega.condicao.turnos} minimo={1} maximo={TURNOS_DO_SELO_MAX} depois="turnos dele" onChange={(turnos) => onChange({ ...pega, condicao: { ...pega.condicao, turnos } })} />
          <p className="lb-field__hint">Passou, testa de novo na próxima vez que começar dentro.</p>
        </>
      )}
    </div>
  )
}

/** L7 (MUR): a Muralha na peça ("Não" = a zona de sempre). */
type MuralhaNoEditor = 'nao' | NonNullable<ZonaDaMecanica['bloqueia']>

const MURALHAS: readonly Opcao<MuralhaNoEditor>[] = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'passagem', rotulo: 'Barra a passagem' },
  { valor: 'visao', rotulo: 'Barra a passagem e a visão' },
]

/** L7 (MUR): liga ou desliga a Muralha. Ligada, a zona fica no chão (e sai a armadilha); desligada sem pega, volta a pega de partida (a zona de sempre precisa de uma). */
function zonaComAMuralha(zona: ZonaDaPeca, muralha: MuralhaNoEditor, ficha: FichaDaPrevia): ZonaDaPeca {
  const { bloqueia: _antes, armadilha: _armadilha, ...semMuralha } = zona
  if (muralha !== 'nao') return { ...semMuralha, presa: 'chao', bloqueia: muralha }
  const comArmadilha = zona.armadilha === undefined ? semMuralha : { ...semMuralha, armadilha: zona.armadilha }
  return comArmadilha.pegas.length === 0 && zona.armadilha === undefined ? { ...comArmadilha, pegas: zonaDePartida(ficha).pegas } : comArmadilha
}

/** L8 (ARM): a armadilha de partida: pega os inimigos, some no 1º disparo, à vista e sem teste. */
const ARMADILHA_DE_PARTIDA: ArmadilhaDaZona = { quem: 'inimigos', disparos: 1 }

/** L8 (ARM): liga ou desliga a armadilha. Ligada, a zona fica no chão e sai a Muralha; desligada sem pega, volta a pega de partida. */
function zonaComAArmadilha(zona: ZonaDaPeca, liga: boolean, ficha: FichaDaPrevia): ZonaDaPeca {
  const { armadilha: _antes, bloqueia: _muralha, ...semArmadilha } = zona
  if (liga) return { ...semArmadilha, presa: 'chao', armadilha: ARMADILHA_DE_PARTIDA }
  const comMuralha = zona.bloqueia === undefined ? semArmadilha : { ...semArmadilha, bloqueia: zona.bloqueia }
  return comMuralha.pegas.length === 0 && zona.bloqueia === undefined ? { ...comMuralha, pegas: zonaDePartida(ficha).pegas } : comMuralha
}

const ARMADILHA_NO_EDITOR: readonly Opcao<'nao' | 'sim'>[] = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'sim', rotulo: 'Sim: tira o dano da técnica em quem pisa' },
]

/** L8 (ARM): as opções da armadilha (cada uma liga e desliga com o valor dela). */
function PecasDaArmadilha({ armadilha, ficha, onChange }: { armadilha: ArmadilhaDaZona; ficha: FichaDaPrevia; onChange: (armadilha: ArmadilhaDaZona) => void }) {
  const atributos = ficha.sistema.atributos
  const { teste } = armadilha
  const trocarTeste = (novo: TesteDoTipo | undefined) => {
    const { teste: _antes, ...semTeste } = armadilha
    onChange(novo === undefined ? semTeste : { ...semTeste, teste: novo })
  }
  const cdDeUmValor = teste === undefined || 'porCarga' in teste.cd ? null : teste.cd
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha<ArmadilhaDaZona['quem']> legenda="Quem pisa e toma" opcoes={QUEM_PEGA} valor={armadilha.quem} onChange={(quem) => onChange({ ...armadilha, quem })} />
      <CampoInteiro rotulo="Some depois de" valor={armadilha.disparos} minimo={1} maximo={DISPAROS_DA_ARMADILHA_MAX} depois={armadilha.disparos === 1 ? 'disparo' : 'disparos'} onChange={(disparos) => onChange({ ...armadilha, disparos })} />
      <Marcar
        rotulo="Escondida: só quem pôs (e o mestre) vê"
        marcado={armadilha.escondida === true}
        onChange={(sim) => {
          const { escondida: _antes, ...aVista } = armadilha
          onChange(sim ? { ...aVista, escondida: true } : aVista)
        }}
      />
      <Marcar
        rotulo="Com teste: quem passa toma a metade"
        marcado={teste !== undefined}
        bloqueio={teste === undefined && atributos.length === 0 ? 'O sistema da ficha não tem atributos para testar.' : null}
        onChange={(sim) => trocarTeste(sim ? testeDePartida(ficha) : undefined)}
      />
      {teste !== undefined && (
        <>
          <Escolha legenda="Testa" opcoes={atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome }))} valor={teste.atributo} onChange={(atributo) => trocarTeste({ ...teste, atributo })} />
          {cdDeUmValor === null ? (
            <p className="lb-field__hint">A CD deste teste muda com a Concentração: o editor mostra só a CD de um valor.</p>
          ) : (
            <CampoDaCd rotulo="Contra CD" numero={cdDeUmValor} ficha={ficha} onChange={(cd) => trocarTeste({ ...teste, cd })} />
          )}
        </>
      )}
      <p className="lb-field__hint">Quem entra nela, já está nela quando nasce ou começa a vez nela toma o dano da técnica (o do Quanto dano, com a ficha de quem pôs). O golpe não tira esse dano na hora.</p>
    </div>
  )
}

export function PecasDaZona({ zona, ficha, longe, onChange }: { zona: ZonaDaPeca; ficha: FichaDaPrevia; longe: boolean; onChange: (zona: ZonaDaPeca) => void }) {
  const presas: readonly Opcao<ZonaDaMecanica['presa']>[] = [
    { valor: 'chao', rotulo: 'Fica no chão' },
    {
      valor: 'quemUsa',
      rotulo: 'Anda com quem usa',
      bloqueio: zona.bloqueia !== undefined && zona.presa !== 'quemUsa' ? 'A Muralha fica no chão.' : zona.armadilha !== undefined && zona.presa !== 'quemUsa' ? 'A armadilha fica no chão.' : longe && zona.presa !== 'quemUsa' ? 'Só com a área em volta de quem usa (bloco 4).' : null,
    },
  ]
  // Com a Muralha a zona pode ficar só com a parede: a última pega também sai.
  const podeTirar = zona.pegas.length > 1 || zona.bloqueia !== undefined || zona.armadilha !== undefined
  const trocarPega = (indice: number, nova: PegaDaZonaDaMecanica | null) =>
    onChange({ ...zona, pegas: nova === null ? zona.pegas.filter((_, j) => j !== indice) : zona.pegas.map((pega, j) => (j === indice ? nova : pega)) })
  return (
    <>
      <div className="lb-mec__linha lb-mec__linha--recuo">
        <CampoInteiro rotulo="Fica" valor={zona.rodadas} minimo={1} maximo={RODADAS_DA_ZONA_MAX} depois={zona.rodadas === 1 ? 'rodada' : 'rodadas'} onChange={(rodadas) => onChange({ ...zona, rodadas })} />
        <Escolha<ZonaDaMecanica['presa']> legenda="A zona" opcoes={presas} valor={zona.presa} onChange={(presa) => onChange({ ...zona, presa })} />
        <Escolha<MuralhaNoEditor> legenda="Muralha (as casas viram parede)" opcoes={MURALHAS} valor={zona.bloqueia ?? 'nao'} onChange={(muralha) => onChange(zonaComAMuralha(zona, muralha, ficha))} />
      </div>
      <div className="lb-mec__linha lb-mec__linha--recuo">
        <Escolha<'nao' | 'sim'> legenda="Armadilha" opcoes={ARMADILHA_NO_EDITOR} valor={zona.armadilha === undefined ? 'nao' : 'sim'} onChange={(liga) => onChange(zonaComAArmadilha(zona, liga === 'sim', ficha))} />
      </div>
      {zona.armadilha !== undefined && <PecasDaArmadilha armadilha={zona.armadilha} ficha={ficha} onChange={(armadilha) => onChange({ ...zona, armadilha })} />}
      {zona.bloqueia !== undefined && (
        <p className="lb-field__hint">Enquanto a zona dura, ninguém anda pelas casas dela, o empurrão bate nelas{zona.bloqueia === 'visao' ? ' e a mira não passa' : ''}. Não nasce em casa ocupada.</p>
      )}
      {zona.pegas.map((pega, indice) => (
        <div key={indice} className="lb-mec__efeito">
          <div className="lb-mec__efeito-cab">
            <span className="lb-mec__legenda">{zona.pegas.length === 1 ? 'Quem pega' : `Pega ${indice + 1}`}</span>
            {podeTirar && (
              <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Tirar a pega ${pega.condicao.nome.trim() || indice + 1}`} onClick={() => trocarPega(indice, null)}>
                Tirar
              </button>
            )}
          </div>
          <PecasDaPega pega={pega} ficha={ficha} onChange={(nova) => trocarPega(indice, nova)} />
        </div>
      ))}
      <div className="lb-mec__linha lb-mec__linha--recuo">
        <button
          type="button"
          className="lb-btn lb-btn--compact lb-mec__mais"
          disabled={zona.pegas.length >= PEGAS_DA_ZONA_MAX}
          title={zona.pegas.length >= PEGAS_DA_ZONA_MAX ? `Até ${PEGAS_DA_ZONA_MAX} pegas na mesma zona` : undefined}
          onClick={() => onChange({ ...zona, pegas: [...zona.pegas, SEGUNDA_PEGA] })}
        >
          {zona.pegas.length === 0 ? '+ Pega' : '+ Outra pega'}
        </button>
        <p className="lb-field__hint">A zona some no começo da vez de quem usou, depois das rodadas. Sem mapa (Arena, treino), o registro avisa e o mestre narra.</p>
      </div>
    </>
  )
}
