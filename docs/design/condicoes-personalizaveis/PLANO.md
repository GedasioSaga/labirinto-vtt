# Plano: leva das condições personalizáveis (28/11/2026)

Fontes: os literais de 28/11 12:34, 12:38 e 12:40 em `PEDIDOS.md` ("coloque personalizado para tudo"; "Ajustar só nesta habilidade"; abas De fábrica / do Mestre / dos jogadores; jogador cria por pedido; "aplica N pilhas / multiplicador"). Molde: `docs/design/condicoes-rework/PLANO.md` (D1-D14, que continuam valendo) e o kit magnético (`docs/design/kit-magnetico/PLANO.md`). Feito sobre a main de `e9aa0185`. Caminhos relativos a `client/src/`. Regras: na main, sem worktree; 1 dono por etapa (o motor é acoplado); commit só dos próprios caminhos; `net/protocol.ts` intocado; 1 a 3 testes certeiros por etapa; publicar no fim.

## 1. Inventário: o que acontece hoje sem aparecer como opção

O modelo da condição (`lib/condicoes/modelo.ts:101-112`) já guarda cada efeito como campo, e a Marca da condição já tem as caixas (`components/condicoes/editor/pecas/PecaMarca.tsx:29-48`). O escondido está em 4 lugares: a **herança pelo nome** (todo selo sem `regras` congeladas pega a regra da de fábrica de mesmo nome ou prefixo), as **peças da habilidade** que põem selo com nome de fábrica, a **tabela por nome** e algumas **regras fixas** do motor.

| # | Onde | Embutido hoje | Vira (padrão = o de hoje) |
|---|---|---|---|
| 1 | `lib/batalha/condicoes.ts:272-280` (`regrasDoSelo`, `peloNome`), `:427-429`; `lib/batalha/marca.ts:164-176`; `lib/batalha/selos.ts:636` | selo sem `regras` herda a de fábrica pelo nome na hora (esquiva, marca, zera, cura) | só no selo de antes sem escolha gravada (D2); selo novo nasce sempre com `regras` (D1) |
| 2 | `lib/condicoes/fabrica.ts:214-224`, `:267-273` | prefixo acende a de fábrica: "Queimadura leve" vira Queimando, "Cegonha" vira Cego | só no nome livre de antes; nome livre novo grava `semRegra` ou a condição escolhida |
| 3 | `lib/batalha/mecanica/pecas.ts:474` + `lib/batalha/marca.ts:52,227` | **o caso do dono**: a peça Marca da técnica nasce "Marcado", o selo sai sem `regras` e herda "desvia com desvantagem" (`condicoes.ts:427`); o texto (`mecanica/resumo.ts:713`) não diz | caixa "Desvia com desvantagem" na peça (`desvDesv`); a de antes, sem a chave e com nome de Marcado, vem marcada |
| 4 | `lib/batalha/mecanica/pecas.ts:341`; `lib/condicoes/modelo.ts:238-242`; `PecaMarca.tsx:12-14` | o ×1 só com "sai com vantagem"; desligar a vantagem força ×2 | "Multiplica o dano [ ] ×N (2-5)": desligada = nenhum; marca sem nada = aviso |
| 5 | `lib/batalha/mecanica/pecas.ts:279-280`; `mecanica/leitura.ts:625`; `resumo.ts:642` | marca da Transformação fixa: ×2, de quem usa, some, 3 turnos e, pelo nome, desvia com desvantagem | `marcaComo` com as opções da peça Marca |
| 6 | `pecas.ts:66,281-284`; `mecanica/leitura.ts:626-627` | Fadiga da forma é a de fábrica pelo nome (−10 Agilidade, "nada muda") | "Quando acaba, vem: [condição ▾]" (`fadigaCond`); padrão Fadiga |
| 7 | `pecas.ts:473`; `mecanica/leitura.ts:517-523` | Diminui nasce "Lento", que herda "só ação simples" (`fabrica.ts:138`) | caixa "Com a regra de Lento"; nova nasce sem (`semRegra`) |
| 8 | `lib/batalha/mecanica/golpe.ts:46-55`, `:89-121`; `stores/batalha/selos.ts:100-104`; `lib/batalha/selos.ts:365-395` | o tipo do golpe põe a condição pelo nome com os números dele, e o resto da de fábrica entra calado: Congelamento ganha −10 Velocidade, +50% de Impacto, apaga Queimando, sai com Fogo; Veneno ganha teste CD 12 e pilhas; Cortante sai com cura; Choque reage com desvantagem; Enfraquecer −10% de dano causado; Queimadura sai pagando a ação | o texto passa a dizer tudo (D3) e a escolha "A condição inteira / Só o que o tipo diz" (`soOQueOTipoDiz`) |
| 9 | `resumo.ts:370-389`; `textoGerado.ts:57-61` | o texto do tipo cita só os números próprios; o título lê a de fábrica com catálogo vazio, não o que executa | texto = selo resultante (D3) |
| 10 | `pecas.ts:419-427` (Imbuir), `:446-448` (Pergunta), `mecanica/leitura.ts:474` | elemento e resposta põem condição só pelo nome; Gelo soma "desvantagem" ao "reage com desvantagem" do Congelado | frase curta da condição no seletor + `semRegra`, pilhas e força (D6) |
| 11 | `lib/batalha/condicoes.ts:109-136` | 6 regras por nome escondidas: Bênção de uma Raposa (cura 10% do dano), Preso pelo Imã-Gumelo, Preso no Campo de Contenção (reage com desvantagem), Puxado pela Atração, Redoma da Orquídea (Percepção 0, sai no golpe, até de ajuda), Chamas Celestes | de fábrica, grupo "Das fichas" (D7), mesmas peças e a Nota com o texto de hoje |
| 12 | `lib/batalha/condicoes.ts:149`, `:225`, `:502` | "Não desvia" tira Esquiva e Contra-ataque juntos | sub-opção: quais reações tira (padrão as duas) |
| 13 | rework D10 (`condicoes-rework/PLANO.md:71`) | "Não pode ser alvo": área pega, ajuda pode | sub-opções "área pega" e "ajuda pode" (padrão sim e sim) |
| 14 | `condicoes.ts:224` | Perde a vez + Não reage = trava (o menu some) | fica, e a frase diz "trava" |
| 15 | `lib/condicoes/traducao.ts:124`, `:167` (D7) | pilhas multiplicam só o fixo do Efeito na vez e do Muda atributo | `prazo.pilhasMultiplicam` (padrão vez e atributo) |
| 16 | `condicoes.ts:345-347` | "até o próximo golpe" da tabela sai até com golpe de ajuda; o da condição, não | `prazo.tiraComAjuda` (padrão não; a Redoma sim) |
| 17 | `traducao.ts:85`, rework D10 | Velocidade = Agilidade e CA = reação no motor | o rótulo no editor diz ("Velocidade, no motor a Agilidade") |
| 18 | `traducao.ts:141-151`, `:252-257`, `:286` | Alcance só a 1ª peça, sem ritmo nem %; 1 Gatilho, 1 Marca e 1 Intangível por condição | já há aviso; fica, e o aviso vira linha no cartão |
| 19 | `lib/movementRules.ts:81-82` | a pastilha Lento anda metade do passo no mapa | linha visível no cartão do Lento; regra da pastilha, não editável (a cópia não tem a pastilha do mapa) |
| 20 | `lib/itens/editorDoItem.ts:128-153` | peça Condição nova do item nasce com `n` próprio pelo nome (Sangrando 10, Envenenado 3, Cura reduzida 50) que vence a condição | nasce sem `n`; o `n` de antes segue em "Regra própria (de antes)" |
| 21 | `condicoes.ts:96-102`, `:660`; `marca.ts:54`; `selos.ts:43` | 10 do Sangrando, 50% da Cura reduzida, ×2 da marca: recuo de selo e lembrete de antes | ficam só como recuo do de antes (nunca para selo novo) |
| 22 | `lib/batalha/marca.ts:127-149` | técnica só de texto com "marca" no texto marca ×2 ao acertar | fora (D9); o cartão mostra "lido do texto" |

As 36 de fábrica (`fabrica.ts:118-174`) não mudam: toda opção nova tem o padrão de hoje, e o teste da E1 prova a tradução igual à de hoje.

## 2. Decisões (do Claude, pelo recomendado)

- **D1. O explícito vence o nome.** Todo lugar que põe condição grava a escolha: condição do catálogo, variação (`ajuste`), condição nova (`propria`) ou "só o nome" (`semRegra`). O selo nasce com `regras` congeladas também na marca da peça e da forma, no Diminui e no tipo do golpe: nada chega pelo nome depois.
- **D2. O de antes roda como hoje, mas à vista.** Chave ausente lê o comportamento de hoje (a Marca "Marcado" sem `desvDesv` desvia com desvantagem), e o editor mostra a caixa já marcada. Abrir não regrava; o próximo Salvar grava a escolha explícita.
- **D3. O texto é o que executa.** A frase da técnica, do item e da pílula sai do selo resultante (`seloComACondicao` + tradução), por uma função só (`fraseDoSelo`, em `frasesDaCondicao.ts`), e cita só o que está ligado.
- **D4. A variação mora na habilidade.** O efeito selo guarda o nome da base e um `ajuste` com só as seções mexidas; herda da base de agora; a pílula diz "Envenenado (Punho Tóxico)"; para Contra, "Tira condições", imune e "se ganhar de novo" ela é a base (`regras.base`). Livros lista a variação sob a original (pelos usos), com "Abrir a habilidade" e "Virar condição própria". Rejeitado: guardar a variação em `condicoes.json`, porque o site e a Arena não veem o catálogo do mestre e o pedido do jogador ficaria sem caminho.
- **D5. O pedido do jogador usa a `mecanicaProposta` que já existe** (fatia C2). Na LAN vai em `personagem.editar` (`net/protocoloDoPersonagem.ts:84`); no site, pelo caminho `mecanicaProposta` (`lib/nuvem/caminho.ts:104`, JSON opaco de até 16 000 caracteres, `lib/personagem.ts:643`). O jogador cria ou ajusta a condição no editor da técnica; ela viaja dentro da proposta (`propria` ou `ajuste`). O mestre decide pela regra do `decidirProposta` (`components/batalha/editor/EditorDaHabilidade.tsx:305-316`), que passa a valer também na aba dos jogadores. "Guardar no catálogo" copia para `condicoes.json` com `origem`. Nada muda em `net/`, `lobby/nuvem/src` nem `caminho.ts`. Rejeitado: um campo `Personagem.condicoesPropostas`, que mexeria no fio, em `caminho.ts`, na permissão e no Worker.
- **D6. Pilhas e força na técnica.** "Aplica N pilhas" vale só em condição com "soma uma pilha", de 1 ao teto. "Força ×N" vai de 1 a 5, em qualquer condição com número. As duas multiplicam o que `pilhasMultiplicam` diz; a força não conta no teto e não muda quando a condição pega de novo. Valem no Efeito selo e na `CondicaoDaPeca` (Pergunta, Imbuir, Gatilho, Zona, Mover); no item, não nesta leva.
- **D7. As 6 da tabela viram de fábrica "Das fichas"** (`LISTA_DAS_FICHAS` em `fabrica.ts`), com o mesmo nome, o mesmo prefixo e o mesmo efeito. O que peça não expressa (o SP do Siegfried, em `mecanicasAMao.ts`) fica numa peça nova **Nota** (só lembra), que diz isso às claras.
- **D8. Abas de Livros › Condições.** *De fábrica*: as 36 e as 6 das fichas. *Condições do Mestre*: as criadas sem `origem`, mais as variações e próprias das habilidades de NPC e do livro, sob a original. *Condições dos jogadores*: pedidos, aprovadas nas fichas de jogador e as guardadas com `origem`, com o número de pedidos na aba.
- **D9. Fora desta leva**: `lib/batalha/mecanicasAMao.ts` (fichas à mão), a leitura de texto da marca (só o aviso), pilhas e força no item, e "Ajustar" nas peças Pergunta, Imbuir, Gatilho, Zona e Mover (vão para PENDENCIAS).

## 3. Modelo de dados aditivo (tudo opcional; ausente = hoje)

```ts
// lib/condicoes/modelo.ts
interface AjusteDaCondicao { rotulo: string; tipo?: TipoDaCondicao; pecas?: readonly PecaDaCondicao[]; prazo?: Partial<PrazoDaCondicao>; saidas?: readonly SaidaDaCondicao[] } // pecas e saidas inteiras quando mexidas; prazo campo a campo
type CondicaoNaHabilidade = { nome: string; cor: string; simbolo: string; desenho?: string; tipo: TipoDaCondicao; pecas: readonly PecaDaCondicao[]; prazo: PrazoDaCondicao; saidas: readonly SaidaDaCondicao[] }
// PecaDaCondicao ganha: { tipo: "nota"; texto: string }  (até 200; só lembra)
// bloqueio ganha: desviaTira?: readonly ("esquiva" | "contra")[]; alvoMas?: { area?: false; ajuda?: false }
// marca: mult 1 vale sem vantagem (1 = não multiplica)
// PrazoDaCondicao ganha: pilhasMultiplicam?: readonly ("vez" | "atributo" | "danoCura")[]; tiraComAjuda?: true
// types/map.ts, CondicaoPropria ganha: origem?: { jogador: string; personagemId: string }   // ausente = do Mestre
// lib/batalha/mecanica (VERSAO_DA_MECANICA 7; precisaDaVersao7 só com chave nova, então a v6 regrava igual)
// Efeito selo:      + ajuste?: AjusteDaCondicao; propria?: CondicaoNaHabilidade; pilhas?: number; forca?: number; semRegra?: true
// CondicaoDaPeca:   + pilhas?: number; forca?: number; semRegra?: true
// PecaMarca:        + desvDesv?: boolean            PecaDiminui: + semRegra?: true
// PecaTransformacao:+ marcaComo?: { nome; vezes; quem; some; turnos; desvDesv?; vantagem?; so? }; fadigaCond?: string
// tipo do golpe com regra: + soOQueOTipoDiz?: true
// lib/batalha/combate.ts (só do host): RegrasDoSelo + base?: string; variacao?: string; forca?: number. SeloDoGolpe e PedidoDaCondicao + forca?: number
```

Tetos novos: 3 condições próprias ou ajustes por técnica (o JSON da mecânica tem teto de 16 000); "Guardar no catálogo" respeita as 40 criadas (`lib/condicoesProprias.ts:350`) e avisa antes.

## 4. Etapas (em sequência, 1 dono por vez)

Antes de cada etapa: `git status` (não pegar `net/protocol.ts`, `stores/batalha/ordem.ts` nem a Pintura sem commit), disco ≥ 8 GB, RAM ≥ 6 GB, 1 tsc por vez (heap de 6656 MB). Modelo: Opus xhigh; Opus max na E3.

**E1. Modelo e tradução das condições** (`programador`)
- Arquivos: `lib/condicoes/{modelo,leitura,traducao,frasesDaCondicao,fabrica,catalogo}.ts`, `lib/condicoes/variacao.ts` (novo: `aplicarAjuste(base, ajuste)` e `ajusteEntre(base, editada)`), `lib/condicoesProprias.ts` (`origem`), `types/map.ts` (só o bloco `CondicaoPropria`), `lib/batalha/combate.ts` (só tipos).
- Faz: o §3 das condições; a peça Nota; as sub-opções do bloqueio, das pilhas e do "tira com ajuda"; a força na tradução; a `LISTA_DAS_FICHAS` (a tabela velha segue até a E3).
- Primeiro passo: gravar a "foto de hoje" (a tradução das 36 e das 6 da tabela, na main antes de mexer) como golden.
- Pronto: tsc do client e do Worker (`-p lobby/nuvem/tsconfig.json`) limpos; nenhum import de store ou Tauri nesses arquivos.
- Testes: (1) golden: as 36 e as 6 traduzem igual à foto de hoje; (2) variação: `aplicarAjuste(base, ajusteEntre(base, x))` = x, sem mudança dá `null`, e a base mudada numa seção não mexida muda a variação; (3) a frase cita só o ligado (Marca sem "Desvia", "Não desvia" só da Esquiva, Marca ×1 sem vantagem com aviso).

**E2. Mecânica versão 7** (`programador`)
- Arquivos: `lib/batalha/mecanica/{modelo,pecas}.ts`.
- Faz: os campos do §3 na leitura estrita (`soChaves`, `modelo.ts:1205`) e no `pecaParaGuardar`; `precisaDaVersao7`; peça nova nasce sem nada escondido (Marca `desvDesv: false`, Diminui `semRegra`); D2 na leitura (a Marca de antes com nome de Marcado lê `desvDesv: true`).
- Pronto: tsc limpo; a técnica de antes regrava byte a byte igual (v6).
- Teste: (1) v7 lê e grava os campos novos; a mesma marcada v6 é recusada com "só existem na versão 7"; a v6 sem chave nova regrava igual.

**E3. Motor: o explícito, a variação, pilhas e força** (`programador`, Opus max)
- Arquivos: `lib/batalha/{selos,condicoes,marca,debuffs}.ts`, `lib/batalha/mecanica/{leitura,golpe}.ts`, `stores/batalha/selos.ts`, `lib/ponteDasCondicoes.ts`, `lib/batalha/aoAcertarDoItem.ts`.
- Faz: D1, nesta ordem de resolução: `propria`, depois `ajuste` sobre a base, depois o catálogo, depois a de fábrica; `semRegra` = nada. Congela `regras` em `criarMarca`, no Diminui, na forma e no tipo do golpe. Lê `desvDesv`, `marcaComo`, `fadigaCond` e `soOQueOTipoDiz`. Pilhas e força chegam ao `traduzirCondicao`. Contra, impede, tirar pelo nome, "de novo", `mesmaCondicao` e "um alvo" passam a comparar por `regras.base`. A tabela das 6 sai, e `comportamentoDoSelo` continua com a mesma assinatura (lê a `LISTA_DAS_FICHAS`).
- Pronto: tsc do client e do Worker limpos; o golpe nas entradas de antes continua igual ao golpe da foto de hoje.
- Testes: (1) **o caso do dono**: a técnica com Marca ×2 sem "desvia" deixa a esquiva do marcado com 1 d20; com "desvia", 2 d20 ficando o menor; a técnica salva antes (sem a chave), 2 d20 como hoje. (2) Variação "Envenenado (Punho Tóxico)", com Efeito na vez 5 e sem a saída CD 12: tira 5 e não sai no teste; Molhado e "Tira Envenenado" a tiram; o duelo do Worker (`lib/treino/duelo.ts`) dá o mesmo. (3) Pilhas e força: 3 pilhas de Envenenado tiram 9; 5 pilhas de Sangrando ficam no teto 3; força ×2 no Queimando tira 20.

**E4. Texto = execução** (`programador`)
- Arquivos: `lib/condicoes/frasesDaCondicao.ts` (`fraseDoSelo`), `lib/batalha/mecanica/{resumo,textoGerado}.ts`, `lib/itens/editorDoItem.ts` (o `n` de partida sai da peça nova).
- Faz: D3 em toda frase de condição posta (técnica, tipo do golpe, Imbuir, Pergunta, Marca, Diminui, forma, item).
- Pronto: tsc limpo; a frase fixa "o dobro e ela some" sumiu do código; nenhuma chamada de `tituloDaCondicao` com o catálogo vazio.
- Teste: (1) nos 8 tipos do golpe, na Marca, no Diminui e na forma, cada efeito do selo resultante aparece na frase e nenhum desligado aparece (o Congelamento diz −10 de Velocidade, +50% de Impacto e "sai com Fogo", ou nada disso com "Só o que o tipo diz").

**E5. Editor puro e opções novas na tela** (`programador-frontend`; skills do Emil antes)
- Arquivos: `components/condicoes/editor/EditorPuroDaCondicao.tsx` (novo, só props), `EditorDaCondicao.tsx` (vira a casca do host), `PrazoESaida.tsx`, `pecas/{PecaBloqueio,PecaMarca,PecaNota,vocabulario}.tsx|ts`, `registro.ts`, `editor.css`.
- Faz: o editor sem store (catálogo, usos e gravar chegam por props) nos modos "Salvar no catálogo", "Salvar só nesta habilidade" e "Mandar ao mestre"; as caixas novas; o aviso de tamanho.
- Pronto: tsc limpo; `EditorPuroDaCondicao` não importa `stores/`; `ux-driver medir`: digitar num número não dá tarefa ≥ 200 ms.
- Teste: (1) o puro monta só com props; na Marcado, desligar "Desvia" e salvar dá um ajuste só com `pecas`.

**E6. Quem põe, na técnica** (`programador-frontend`)
- Arquivos: `components/batalha/blocos/{PecasDoSelo,PecasDaZona,PecasDoMover,PilhasEForca}.tsx` (o último é novo), `components/batalha/editor/pecas/{PecaMarca,PecaDiminui,PecaTransformacao,PecaImbuir,PecaPergunta,PecaGatilho,RegraDeAntes}.tsx`, `condicoesNoSeletor.ts`, `components/batalha/editor/linhas/LinhaDoGolpe.tsx`.
- Faz:
  - "Ajustar só nesta habilidade" abre o puro preenchido e salva o `ajuste`, com o rótulo = nome da técnica; mais "Voltar à original" e, só no app, "Virar condição própria".
  - "+ Criar condição nova" (`propria`).
  - Pilhas e força; "Só o nome (sem a regra de X)".
  - As caixas da Marca, do Diminui e da forma; a escolha do tipo do golpe.
  - Tudo funciona igual no app do mestre, no jogador da LAN e no site, que usam o mesmo editor por `quemEditaAMecanica`.
- Pronto: tsc limpo; o papel da técnica mostra a frase da E4.
- Teste: (1) no PecasDoSelo, Envenenado › Ajustar › CD 12 para 15 › Salvar: o efeito guarda só `ajuste.saidas` e a pílula prevista diz "Envenenado (Punho Tóxico)"; "Voltar à original" tira o ajuste.

**E7. Livros em abas e pedidos dos jogadores** (`programador-frontend`)
- Arquivos: `components/livros/PaginaCondicoes.tsx` (+ css), `lib/condicoes/usos.ts` (variações e próprias nas habilidades), `lib/condicoes/dosJogadores.ts` (novo: pedidos e aprovadas por ficha de jogador), `lib/batalha/mecanica/proposta.ts` (novo: a regra do `decidirProposta` extraída; `EditorDaHabilidade.tsx:305` passa a chamá-la), `stores/condicoesPropriasStore.ts` ("Guardar no catálogo" com `origem`).
- Faz: D8; em cada pedido, Aprovar (aceita a proposta da técnica e diz isso), Ajustar (o mesmo editor, grava na proposta) e Recusar.
- Pronto: tsc limpo; aprovar pela aba e pela janela da ficha dá o mesmo cartão.
- Testes: (1) LAN: `aplicarPartes` com a proposta trazendo `propria` faz a aba listar o Pedido; Aprovar faz valer na batalha; Recusar tira a proposta. (2) Site: o mesmo pela op `mecanicaProposta` (`lib/nuvem/aplicar.ts:416`), e `lib/nuvem/pureza.test.ts` continua verde.

**E8. Verificação e publicação** (`testador`, depois `verificador-realidade`)
- A suíte inteira uma vez (fora as vermelhas conhecidas do HANDOFF); tsc do client, do site e do Worker.
- Uma jornada só por cliques no PC:
  - Livros › Condições: as 3 abas.
  - Punho Tóxico › Envenenado › Ajustar › salvar › batalha mostra a pílula ajustada.
  - Uma Marca sem "desvia".
  - O jogador no navegador cria uma condição, e o mestre aprova pela aba.
- 3 a 5 prints em `docs/design/condicoes-personalizaveis/provas/`; `ux-driver medir` no editor e na batalha.
- `verificador-realidade` item a item contra os 3 literais e as 22 linhas do §1.
- Publicar com `scripts/publicar-versao.cjs --publicar --com-google` (Worker, depois Pages, depois o release).

## 5. Worker e site

- **O Worker sai junto, só com o deploy.** Ele embute o motor (`lib/treino/duelo.ts`); nenhum arquivo de `lobby/nuvem/src` muda. Sem o deploy, a técnica v7 vira "futura" na Arena. Com ele, a Arena executa a variação e a própria (moram na técnica) e as 6 das fichas; a criada do catálogo do mestre continua valendo pelo nome, como desde a 0.6.7. `VERSAO_DO_MOTOR_DA_LUTA` não sobe, porque o estado só ganha campos opcionais.
- **Site (Pages)**: a ficha do site é a `PlayerFicha` com `quemEditaAMecanica` = dono (`lobby-site/telas/TelaFicha.tsx:383`). O editor puro, o "Criar", o "Ajustar" e a proposta chegam sem código próprio do site. O seletor do site lista as de fábrica e as próprias daquela técnica (o catálogo do mestre não sobe).
- **Fio**: nada novo em `net/protocol.ts`, `net/protocoloDaBatalha.ts`, `net/protocoloDoPersonagem.ts` nem `lib/nuvem/caminho.ts`. Os pedidos viajam pela `mecanicaProposta` (D5).

## 6. Riscos

1. **A técnica de antes mudar de comportamento**: D2 e o golpe nas entradas de antes igual à foto da E1 (E1 e E3) prendem isso.
2. **App de antes com técnica v7**: mostra "atualize o app". Se o jogador do site (sempre novo) mandar uma proposta v7, o mestre com o app velho só a aceita depois de atualizar; avisar para atualizar todos os PCs no dia.
3. **Base e variação**: duas fontes da mesma condição podem empilhar errado; tudo compara por `regras.base` (teste E3-2).
4. **Tamanho**: a mecânica tem teto de 16 000 caracteres; teto de 3 próprias por técnica e aviso antes de mandar.
5. **Variação de uma criada do mestre na Arena**: sem o catálogo, vale o nome (o limite de hoje); a frase do site avisa.
6. **Máquina**: o tsc passa de 4 GB; 1 por vez e o piso de disco de 8 GB (HANDOFF de 28/11).

## 7. O que o dono vai perceber

- E1 a E4: nada na tela muda de lugar. O texto das técnicas passa a dizer tudo o que acontece (o Congelamento por tipo mostra os efeitos que antes vinham calados), e a Marca da técnica sem a caixa marcada deixa de dar "desvia com desvantagem".
- E5 a E7: caixas para cada efeito; "Ajustar só nesta habilidade" com a pílula "Envenenado (Punho Tóxico)"; "aplica N pilhas" e "força ×N"; Livros › Condições em 3 abas; o jogador cria a condição na técnica e o mestre aprova, ajusta ou recusa.
- E8: a versão publicada (app, site e Worker), com as provas em `provas/`.
