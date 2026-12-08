# Dados 3D no programa: o plano desta frente

Pedido do dono (07/12/2026, literal): "eu gostei demais dos dados 3d, você vai manter o da reação mas qualquer outro dados vai ser esses: você vai adicionar 3d o: D4, D6, D8, D10, D12, D20, D100." e "pode aplicar no programa".
Junto vai o conserto do bug: o teste contra CD (Marca, sair do selo, fim da vez) chega como efeito 'reacao' e a tela diz "Esquivou"; tem de dizer a palavra do teste.

Fontes: o plano de encaixe `tmp/dado-de-teste/plano.md` (etapas E0 a E10, decisões D-1 a D-8), `tmp/dado-de-teste/mapa-dos-dados.md`, `tmp/dado-de-teste/bug.md`, o protótipo aprovado `docs/design/dado-de-teste/dados-3d.html` e as provas `docs/design/dado-de-teste/medir-dados.cjs`.

Regras que valem para todas as etapas: o hash do guarda (`client/src/lib/treino/lutaAutomatica.igual.test.ts`) nunca muda; `lib/batalha`, `lib/treino`, `lib/dbt` e `lobby/nuvem` nunca importam `dados3d`; `VERSAO_DA_MECANICA` fica 15 e `VERSAO_DO_MOTOR_DA_LUTA` não muda; cada teste novo é visto vermelho antes do conserto (saída em `tmp/dados-3d/vermelhos/`).

Fora desta frente por ordem do dono (07/12, "Não precisa fazer nada em dragon ball"): tudo do Dragon Ball. As etapas E8a e E8b e as sobras do Dragon Ball do plano de encaixe estão canceladas.

## Decisões

Decisões do Claude (o dono não respondeu; valem): estilo A (papel e carimbo) é o padrão, B e C escolhíveis numa preferência; D6 com números; 20 e 1 natural só destacam, quem decide é o total; o som é o 'dado' que o app já tem, sem tocar duas vezes; o dado da REAÇÃO continua o de hoje (o hexágono `.bt-dado`).
As decisões D-1 a D-8 do plano de encaixe valem como decisões do Claude.

## E0. Compatibilidade (feita em 07/12)

O que mudou:
- `client/src/net/protocoloDaBatalha.ts` (D-4): `lerEfeito` devolve `'desconhecido'` quando o `seq` é válido e o `tipo` é um texto de 1 a 32 letras que este leitor não conhece (host de versão mais nova). O novo `lerEfeitos`, usado só pelo `parseBatalhaEfeitos`, pula esses efeitos e fica com o resto do lote. Continuam recusando a mensagem inteira: o tipo CONHECIDO com campo torto, o tipo que não é texto ou passa de 32 letras, a lista acima de `EFEITOS_POR_MENSAGEM` e o `seq` fora de ordem, contando também os efeitos pulados. O `lerLista` genérico continua estrito para as outras listas.
- `client/src/components/batalha/dadosDoMenu.ts`: `TIPOS_TOCAVEIS` lista os tipos que a tela sabe tocar e anunciar, e só ali (uma coisa, um lugar). `efeitoTocavel(efeito)` diz se o efeito é de um desses tipos. `anuncioDoEfeito` aceita também `EfeitoDeOutraVersao` (`seq` e `tipo`) e devolve `''` para o tipo que não conhece, inclusive no `default`.
- `client/src/components/batalha/EfeitosDaBatalha.tsx`: só o efeito tocável entra na fila. O que não é tocável só avança o `seq`: não toca nem anuncia. A `Tarefa` leva `EfeitoTocavel`, e o fim do `tocar` só desenha o número se `efeito.tipo === 'dano'` (antes, um tipo desconhecido do fio do site caía na bolha do dano com `valor` ausente e aparecia "NaN"). O `Palco` ganhou `pulaveis: Set<() => void>`, que o `pular()` chama.

Testes (1 por caso, os dois vistos vermelhos antes do conserto):
- `client/src/net/protocoloDaBatalha.efeitoDesconhecido.test.ts`: o lote [golpe, {tipo 'futuro'}, dano] volta [golpe, dano], e o lote só com o futuro volta []. O golpe torto, o tipo 42, o tipo de 200 letras e o `seq` repetido ou 0 no efeito pulado recusam. O vermelho está em `tmp/dados-3d/vermelhos/E0-T1-leitorTolerante.log`: hoje tudo dá `null`.
- `client/src/components/batalha/efeitoTocavel.test.ts`: `anuncioDoEfeito` do futuro dá `''` e `efeitoTocavel` dá false para o futuro e true para o dano, cujo anúncio segue "Juggernaut: 12 de dano". O vermelho está em `tmp/dados-3d/vermelhos/E0-T2-efeitoTocavel.log`: hoje o anúncio sai `undefined`.

Execução fora dos testes: um smoke de descarte, já apagado, montou o `EfeitosDaBatalha` no jsdom sem nenhuma prop opcional. Os efeitos {tipo 'futuro'} e {tipo 'teste', com campos} não puseram nada na camada nem no anúncio. O dano seguinte pôs "12" e anunciou "Juggernaut: 12 de dano", sem "NaN".

Decisões do Claude nesta etapa:
- O `seq` de cada item é conferido no item cru, antes de ler o efeito, para contar também os pulados. O `lerEfeito` continua devolvendo só o que leu.
- O teto do nome do tipo desconhecido é 32 letras. Acima disso, ou se não for texto, a mensagem é tratada como forjada, não como versão nova.
- `efeitoTocavel` é um predicado de tipo que olha só o `tipo`, o discriminante da união. Quem confere os outros campos do tipo conhecido é o leitor do fio: estrito na LAN e, no site, o motor do DO.
- O tipo novo da união que ainda não tem desenho fica FORA de `TIPOS_TOCAVEIS`. Assim, entre a E2 e a E4 o efeito 'teste' não mostra nada na tela, e nunca "Esquivou". A E2 não precisa editar a tela para compilar: a `Tarefa` só leva tipos tocáveis.

Para a E4, que é quem desenha o 'teste':
- pôr `teste: true` em `TIPOS_TOCAVEIS`;
- pôr o ramo do 'teste' no `tocar` ANTES do `motor.posicao(consultar, efeito.tokenId)`, porque o 'teste' não tem `tokenId` no topo e o tsc acusa;
- pôr o `case 'teste'` no `anuncioDoEfeito`, porque o `default: ''` esconde o esquecimento;
- usar o `pulaveis` do Palco: a mesa registra o próprio `pular` e o tira ao acabar.

O que sobra da E0, com dono e motivo:
- `pulaveis` ainda não tem quem o use. Dono: E4, a mesa 3D. Na E0 não houve execução que o exercitasse, porque o `Palco` não é exportado e nada se registra nele ainda.
- A aba do jogador LAN aberta ANTES desta versão (leitor estrito antigo) ainda derruba o lote que tiver um 'teste'. Dono: o Claude, na publicação. Motivo: não há como consertar código que já está carregado no navegador; as notas da versão dizem "jogador: recarregue a página".
- O site com cache anterior a esta versão e o DO novo ainda podem mostrar "NaN" uma vez por teste, até a página recarregar. Dono: quem publica. Motivo: o DO não sabe a versão da aba; publicar o Pages ANTES do Worker/DO.

## E1. Motor 3D puro e mesa de tela (feita em 07/12)

Arquivos:

| Arquivo | O quê |
|---|---|
| `client/src/lib/dados3d/vetores.ts` | vetores e quatérnios |
| `client/src/lib/dados3d/acaso.ts` | `mulberry32`, `acasoDaRolagem(semente, k)`, `sementeDoTexto(texto)` (FNV-1a) |
| `client/src/lib/dados3d/camera.ts` | câmera a 78°, `cenaDe`, `projetar`, `extensaoDaMesa` |
| `client/src/lib/dados3d/solidos.ts` | D4 (lido pela ponta), D6 com números, D8, D10, dezena do D100, D12, D20; `leituraDoSolido`, `orientacaoFinal` |
| `client/src/lib/dados3d/corpos.ts` | `corposDoDado`, `valorLido`, `planoDosValores` (até 12 corpos, o resto em `ocultos`), `leiturasDosDados` |
| `client/src/lib/dados3d/lance.ts` | o lance por fórmula, layouts do teste e livre, `criarArremesso`, `posesDoArremesso`, `legibilidade`, constantes de tempo |
| `client/src/lib/dados3d/estilos.ts` | A/B/C, `materialDe`, `PALETA_DO_ATRIBUTO`, `corDoAtributo`, `NOMES_DOS_ESTILOS`, `lerEstiloDoDado` |
| `client/src/components/dados3d/desenho.ts` | desenho no canvas 2D (sombra, faces, números, destaque do 20/1 natural) |
| `client/src/components/dados3d/mesaDeDados.ts` | `criarMesaDeDados(pai, opcoes) -> { elemento, rolar, pular, parar, rolando }` |
| `client/src/components/dados3d/dados3d.css` | a mesa (feltro escuro, B mais quente), `pointer-events: none` |

Testes (cada um visto vermelho antes; saída em `tmp/dados-3d/vermelhos/`):

- `lib/dados3d/solidos.test.ts` (E1-solidos.log): d4, d6, d8, d10, d12, d20 e d100 em 120 sementes cada; a face de cima parada = o valor pedido, número de frente (nitidez 1), em pé (até 8°) e parado depois do fim. O d20 passa também pela mesa do teste.
- `lib/dados3d/lance.test.ts` (E1-lance.log): 12 corpos (8d6 + 1d100 + 1d4 + 1d8) e o d20 do teste em 40 sementes assentam entre 0,95 e 1,15 s; rolando, nenhum par abaixo de 0,94 da soma dos raios de contato; parados, nenhum par abaixo de 1,0; 20 valores = 12 na mesa e 8 fora; o d100 conta 2 corpos.

Como a mesa se usa (para E4, E6 e E9):

- `rolar({ dados, semente, modo, estilo, cor, destacarNatural, aoRevelar })` resolve `{ leituras, ocultos, interrompida }` quando tudo parou (dados e destaque). `aoRevelar` chega uma vez por rolagem, quando o número já deitou: é a hora do veredito.
- `opcoes.reduzido()` (movimento reduzido) e `opcoes.pulando()` (Palco pulando) são lidos a cada rolagem.
- Rolar de novo durante outra: a anterior resolve com `interrompida: true` e a nova sai da pose em que os dados estavam, se forem os mesmos tipos.
- Provas: `data-leitura`, `data-assentado="1"`, `data-estilo`, `data-ocultos` no elemento; em DEV, `window.__dados3d.mostrarEm(t)`, `duracao()`, `tRevela()` e `canvas`.

Decisões do Claude nesta etapa:

- D-8 na prática: só encurtar o assentar (+0,30 em vez de +0,42) e o balanço (+0,24 em vez de +0,32) dava 1,16-1,36 s, fora da faixa 0,95-1,15. Ficou o lance inteiro num relógio `RITMO = 0,835` vezes o do protótipo (a gravidade sobe 1/RITMO², os tempos caem): a mesma trajetória e os mesmos quiques, só mais rápidos; e o sacolejo do assentar caiu de 0,06 para 0,04 s. Medido em 400 sementes de cada caso (d4 a d100, 4d6, 12 corpos, d20 do teste): 0,97-1,13 s. O destaque do 20/1 natural acompanha o ritmo (0,55 x 0,835 = 0,46 s depois do revelar).
- Modo 'teste' com mais de um corpo (vantagem, resistido) cai na mesa livre: a mesa do teste do protótipo só tem vaga para um d20.
- Cor do C: os 8 atributos das peças têm cor fixa (dois atributos nunca dividem a cor); o resto (nome de quem rola, atributo novo) sai por hash estável na mesma paleta. Os 4 tons do protótipo ficaram; os 4 novos (ocre, água, rosa, aço) seguem a mesma luz.
- Valor fora do dado (0, 21 num d20, 3,5) é erro de quem chama: `rolar` rejeita com `RangeError` e nada é desenhado.
- Aba escondida termina a rolagem na hora (o requestAnimationFrame para em aba escondida e travaria a fila serial do Palco).
- Sem contexto 2D (jsdom, canvas recusado) o relógio anda e a promessa resolve; só não desenha.
- A CSS da E1 é só a mesa. Rótulo, carimbo (A), faixa (B), tom (C) e veredito entram no mesmo `dados3d.css` pela E4, que monta o DOM deles.

Execução fora dos testes: um smoke de descarte (página no Vite de dev sem HMR, Edge, já apagado com o cache `.vite-1694`) rodou a mesa de verdade, 720 x 320 px. Quadro p95 8,4-8,5 ms em todos os casos, nenhuma tarefa longa (PerformanceObserver 'longtask'), `data-leitura` igual ao pedido em todos:

| Caso | Duração | Revela | Leitura |
|---|---|---|---|
| 1d20 teste, 20 natural, A | 1,28 s (T 0,99 + destaque) | 0,82 s | 20 |
| 1d20 teste, 1 natural, B | 1,28 s (T 0,98 + destaque) | 0,82 s | 1 |
| 8d6 + 1d100 (37) + 1d4 (3) + 1d8 (8), C | 1,12 s | 0,96 s | 1 2 3 4 5 6 6 1 37 3 8 |
| 1d100 (100) + 1d10 (10) | 1,10 s | 0,93 s | 100 10 |
| 20d6 | 1,09 s | 0,92 s | 12 na mesa, `data-ocultos` 8 |
| mesa sem opções, pedido sem modo/destaque/aoRevelar | resolve | - | 7 |
| movimento reduzido | 0,22 s | 0,22 s | 13 |
| pular aos 300 ms (12 corpos) | 0,47 s | 0,44 s | certa |
| Palco já pulando | 0 s | 0 s | 5 |
| valor 21 num d20 | rejeita `RangeError` | - | - |
| rolar de novo aos 400 ms | a 1ª resolve interrompida, a 2ª certa | - | 6 1 |
| `parar()` no meio | resolve interrompida, elemento fora do DOM, `__dados3d` limpo | - | - |

Folhas de contato com o tempo embaixo de cada quadro (16 quadros cada): `tmp/dados-3d/provas/E1-folha-teste-d20.png` e `tmp/dados-3d/provas/E1-folha-12-corpos.png`.

Para a E4: com 20 ou 1 natural, a promessa de `rolar` resolve uns 0,29 s depois de T (o destaque roda até `tRevela + 0,46`); o veredito começa no `aoRevelar` (~0,82 s), em paralelo. A mesa não se registra sozinha no `pulaveis` do Palco: quem monta passa `mesa.pular` ao Palco e tira ao acabar.

O que sobra da E1 (dono e motivo):

- Folha de contato, p95 do quadro e tarefas longas NO APP (Arena, mapa do mestre, jogador): E10 (dono: agente da E10), porque a mesa só aparece no app depois da E4/E6.
- Números de 12 corpos lidos a olho na folha: pequenos na escala da folha (metade do tamanho). A prova das faces é o `solidos.test.ts` (leitura pelos sólidos); a legibilidade no tamanho real da mesa entra nos prints de layout da E10 (dono: E10).

## E2. Efeito 'teste' e o conserto do "Esquivou" (feita em 07/12)

O que mudou:
- `client/src/lib/batalha/combate.ts` (D-2): efeito novo `{ seq, tipo: 'teste', origem, testes }` na união `EfeitoDaBatalha`, com `OrigemDoTeste` (as 10 origens do plano de encaixe e mais 'outro'), `ORIGENS_DO_TESTE`, `LadoDoTeste`, `RolagemDoTeste` (com `outro?`, o d20 descartado da vantagem), `ContraDoTeste` (a CD ou a rolagem de quem resiste) e `TesteNaTela`. Tetos: `TESTES_POR_EFEITO_MAX = 8`, `ATRIBUTO_DO_TESTE_MAX = 32`, `CD_DO_TESTE_MAX = 9.999`.
- `client/src/lib/batalha/palavraDoTeste.ts` (D-3): a tabela pura `palavraDoTeste(origem, lado, passou)` (Marcado / Não marcou, Saiu / Não saiu, Resistiu / Não resistiu, Passou / Falhou...). A origem fora da tabela cai em Passou / Não passou também em tempo de execução, porque o fio do site não passa por leitor.
- `client/src/lib/batalha/efeitoDoTeste.ts`: `efeitosDosTestes(origem, testes)` fatia em efeitos de até 8, na ordem em que rolaram; `testeDeSair(...)` monta o teste de quem tenta sair do selo, contra a CD ou resistido. Só usa o d20 já rolado.
- `client/src/lib/batalha/condicoesNaVez.ts`, campos aditivos: `RolagemDeQuemPos.atributo` (o nome do atributo de quem pôs, só para a tela; o registro segue no `rotulo`) e `Tentativa.teste.contraRolagem?` (o d20 de quem pôs no resistido).
- `client/src/stores/batalha/passivas.ts`: a Marca (`marcarOAlvo`) e o "Tentar sair" do selo empurram 'teste' (origem 'marca' com lado 'quemUsa'; origem 'sairDoSelo' com lado 'alvo') no lugar da 'reacao' sem golpe.
- `client/src/stores/batalha/vez.ts`: os testes do fim da vez juntam num efeito 'fimDaVez' depois do laço. Nada mais entra em `efeitos` dentro do laço, então a ordem dos efeitos é a de antes.
- `client/src/lib/batalha/vistaDoJogador.ts`: ramo do 'teste' no `efeitosParaJogador`. Só vai o teste de quem o jogador vê; quem resiste fora do recorte vai com `tokenId: null`; o atributo é cortado em 32; sem teste visível o efeito some. A CD vai como já vai no registro.
- `client/src/net/protocoloDaBatalha.ts`: `case 'teste'` no `lerEfeito` (`lerTesteNaTela`, `lerRolagemDoTeste`, `lerContraDoTeste`, `lerOrigemDoTeste`). É tipo conhecido: campo torto recusa a mensagem, e 0 ou mais de 8 testes também. A origem desconhecida (texto de até 32 letras) vira 'outro'.
- A reação livre (`client/src/stores/batalha/golpe.ts:1805`) continua 'reacao' com `golpeId: null`: `rg "tipo: 'reacao', golpeId: null" client/src/stores` dá só ela.

Testes (vistos vermelhos antes do conserto; saída em `tmp/dados-3d/vermelhos/`):
- `client/src/stores/batalhaFabrica.efeitoDoTeste.test.ts` (E2-efeitoDoTesteNaStore.log), um por origem: a Marca (Percepção 15 + 0 contra CD 15 dá 'marca', passou), o "Tentar sair" do Silenciado (Espírito contra CD 13 dá 'sairDoSelo') e o fim da vez (Força contra CD 13 que não passa dá 'fimDaVez', e o selo fica). Nos três, nenhum d20 a mais (a fila de dados fixos acaba vazia) e nenhuma 'reacao' sem golpe. Vermelho: os três tinham 1 reação sem golpe.
- `client/src/lib/batalha/palavraDoTeste.test.ts` (E2-palavraDoTeste.log): as palavras por origem e lado; 9 testes viram 2 efeitos (8 + 1), na ordem. Vermelho: o módulo não existia.
- `client/src/net/protocoloDaBatalha.efeitoTeste.test.ts` (E2-efeitoTesteNoFio.log): lê a CD e o resistido (com `outro`); 9 testes, lista vazia, lado torto, total que não bate, CD ausente e atributo de 33 letras recusam; origem nova vira 'outro'; o recorte do jogador. Vermelho: o 'teste' era pulado como tipo desconhecido e o recorte dava lista vazia.

Reexecutados, verdes (77 testes): sairPagandoOuTeste, condicoesBloqueioESaida, vezEGolpes, recursosDaBatalha, selosETestes, hostSession.acesaEm, efeitoDesconhecido e efeitoTocavel (E0), marcaNoTreino, roboDoAgarraoLigado, duelo. Guarda `lutaAutomatica.igual.test.ts` sozinho: 5 de 5 verdes, hash igual; `git diff 9c8a599fa..HEAD` do guarda: 0 linhas. `rg "dados3d"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio.

Execução fora dos testes: smoke de descarte, já apagado. Luta automática com o Agarrão resistido (Força contra Força): o efeito 'sairDoSelo' saiu com contra 'rolagem' e os mesmos números da linha do registro ("rola 1 + 0 = 1 contra Força de Juggernaut 13 + 1 = 14, não passou"); host, JSON e leitor do jogador deram o mesmo efeito; vendo só o Goblin, o contra foi com `tokenId: null`; a palavra foi "Não saiu". A Marca sem o modificador digitado (campo opcional ausente) usou o do rank: d20 11 + 1 = 12 contra CD 15, `passou: false`, registro "não marcou".

Decisões do Claude nesta etapa:
- A origem 'outro' entra na união (o motor nunca a emite): é como o leitor da LAN guarda a origem de um host mais novo sem cast.
- `RolagemDeQuemPos.atributo` é obrigatório: só passivas.ts e vez.ts montam esse objeto, e o texto do registro continua no `rotulo`, igual.
- Quem tenta sair do selo rola do lado 'alvo' (sofreu o selo); quem marca, do lado 'quemUsa'.
- `testeDaDisputa` (seção 2b do plano de encaixe) fica para a E3, que é quem o usa; na E2 seria código sem chamada.
- A CD no fio vai de -9.999 a 9.999: a CD por fórmula (E3) pode passar de 3 algarismos.

Para a E4, que desenha o 'teste':
- o 'teste' segue fora de `TIPOS_TOCAVEIS`: até a E4 a tela não mostra nada dele, e nunca "Esquivou";
- a palavra é `palavraDoTeste(efeito.origem, teste.lado, teste.passou)`; quem resiste fora da tela chega com `contra.tokenId: null`;
- `teste.outro` (vantagem) ainda não sai de nenhuma origem da E2; quem põe é a E3.

O que sobra da E2, com dono e motivo:
- As outras origens (mover, selo, seloNoAcerto, zona, requisito, disputa, anular) ainda são só texto. Dono: E3, que mexe em selos.ts, nucleo.ts, golpe.ts e nas funções puras (o `testeDaDisputa` nasce lá).
- O desenho do 'teste' (mesa 3D, rótulo, palavra, anúncio). Dono: E4.
- A aba do jogador aberta antes desta versão derruba o lote com 'teste' (já anotado na E0). Dono: quem publica; nota da versão "jogador: recarregue a página".

## E6. Rolador livre da sala em 3D (feita em 07/12)

O que mudou:

| Arquivo | O quê |
|---|---|
| `client/src/lib/dice.ts` | `DICE_SIDES` ganhou o 100. O pedido, a validação do host e a do jogador (`parseDiceRollEntry` em protocol.ts chama `parseDiceRequest`; protocol.ts não foi tocado), o botão d100 do painel e o "1d100" da lista saem daí. |
| `client/src/lib/dados3d/rolagemLivre.ts` | `planoDaRolagemLivre(results, lados)`: os dados que vão à mesa, o plano (até 12 corpos), a conta (valor e detalhe: d100 "30 + 7", d10 que deu 10 "face 0") e o "+N" com a soma dos que ficaram fora. `textoDoCorpo`: "00" e "30" na dezena. |
| `client/src/components/dados3d/CamadaDeRolagens.tsx` | A caixa do rolador livre: rola só a rolagem que CHEGA (as que estão na lista ao montar contam como vistas); semente `sementeDoTexto(id)` (D-1), então o mestre e o jogador veem o mesmo arremesso; cor do C = `corDoAtributo` do nome de quem rolou (D-6); rolagem nova durante outra pula a de agora (0,16 s) e começa em seguida; fica 2,2 s depois de assentar e sai sozinha. Não toca som. `aria-hidden` e sem clique: a lista (`role="log"`) já anuncia. Prop `estilo` (padrão A) para a E7 ligar a preferência. |
| `client/src/components/dados3d/dados3d.css` | A caixa (entra subindo 8 px em 200 ms, sai em 150 ms pelo mesmo caminho, curva `--bt-ease-out`; reduzido = só opacidade), a conta (valores em cascata de até 180 ms, soma carimbada no A, latão no B, selo na cor no C). |
| `client/src/components/Dice.css` | A grade dos botões do painel com 7 colunas (o d100 numa linha só). |
| `client/src/App.tsx` | Monta a camada ao lado do `DiceDock` (só com a sala aberta), `tela="mestre"`: logo acima da barra do pé. |
| `client/src/player/main.tsx` | Monta a camada uma vez, logo depois da coluna do canto, `tela="jogador"`: no meio da faixa livre do mapa, depois do painel aberto (`--pp-painel-ocupa`). |
| `client/e2e/dados-3d-jornada.spec.ts` | A casa da jornada dos dados 3D, com o passo (3) do plano. A E10 acrescenta os passos (1), (2) e (4) neste arquivo. |

Testes (1 a 2 por caso, cada um visto vermelho antes):
- `client/src/lib/dice.test.ts`, "o d100 existe na mesa": `parseDiceRequest({count:1, sides:100, modifier:0})` vale. Vermelho em `tmp/dados-3d/vermelhos/E6-T1-dice-d100.log` (hoje `null`).
- `client/src/lib/dados3d/rolagemLivre.test.ts`: 100 = "00" + "0" e 37 = "30" + "7" (com o detalhe da conta); 20d6 = 12 na mesa e "+8" com a soma dos 8. Vermelho em `tmp/dados-3d/vermelhos/E6-T2-rolagemLivre.log` (o módulo não existia).
- Jornada só de cliques `client/e2e/dados-3d-jornada.spec.ts` (3): o mestre abre a mesa, Ana entra e recebe a ficha; o mestre clica Dados, d100, Rolar: a caixa sobe nas duas telas com a mesma rolagem (mesmo `data-rolagem`), `data-leitura` (o número lido dos sólidos parados) igual ao total da lista e ao da conta; depois 20d6 com a caixa ainda à vista: 12 dados lidos, `data-ocultos` 8 e "+8"; a caixa sai sozinha. Vermelho em `tmp/dados-3d/vermelhos/E6-jornada.log`, com o `App.tsx` e o `lib/dice.ts` de antes da E6: falta o d100 no painel.

Execução e medidas (Edge, Vite de dev sem HMR na porta 1694, 1280 x 800; Vite derrubado e `.vite-1694` apagado no fim):
- Na jornada: 1d100 no mestre, tarefa longa máxima 0 a 51 ms, INP 48 a 64 ms, quadro p95 8,5 ms.
- Numa prova de descarte (já apagada): 1d100 tarefa longa 0 ms, p95 8,5 ms, T 1,06 s, revela 0,89 s, leitura 77 igual à lista; 20d6 tarefa longa 54 ms, p95 8,5 ms, T 1,08 s; três rolagens seguidas (2d8, 3d12, 1d20): as do meio pulam, a última assenta com a leitura igual à lista (13), tarefa longa 64 ms, p95 8,5 ms. Nenhuma tarefa longa >= 200 ms.
- Folhas de contato com o tempo embaixo de cada quadro (16 quadros): `tmp/dados-3d/provas/E6-folha-1d100.png` e `tmp/dados-3d/provas/E6-folha-20d6.png`. Prints de layout: `tmp/dados-3d/provas/E6-01-mestre-1d100-1280.png`, `E6-02-jogadora-1d100-1280.png`, `E6-03-mestre-20d6-1280.png`.
- Revisão de movimento (review-animations): aprovada.

Decisões do Claude nesta etapa:
- A camada mora uma vez por tela: no jogador, em `player/main.tsx` (sempre montada); a aba Dados do `PlayerPanel.tsx` continua só com a lista, para a mesma rolagem não rolar duas vezes.
- A conta mostra "?" enquanto rola e os números no `aoRevelar`, como o protótipo; o d100 mostra "30 + 7" embaixo do 37 só depois de revelar.
- A fila não descarta rolagem: cada uma que chega entra; com mais de uma esperando, a de agora pula para o fim (0,16 s). A lista de texto continua sendo o registro.
- 2,2 s à vista depois de assentar (o selo de texto do jogador fica 4 s): a caixa cobre parte do mapa e a lista já guarda a rolagem.
- `Dice.css` (fora da lista de arquivos do plano) mudou numa linha: com 6 colunas, o d100 ia sozinho para a segunda linha.

O que sobra da E6, com dono e motivo:
- `client/e2e/task-jornada-dado-na-sala.spec.ts` está vermelho no PREPARO, antes de qualquer passo do dado: espera o botão "Abrir sala" (hoje "Abrir mesa online") e o campo "Código da sala" (hoje "Código da mesa online"); o spec é de 03/10 e os ajudantes `e2e/helpers/lanDeMentira.ts` já usam os nomes novos. Saída em `tmp/dados-3d/provas/E6-task-jornada-dado-na-sala-falha-no-preparo.log`. Não editei a jornada alheia. Dono: E10 (agente da E10), que reexecuta este e2e; trocar o preparo pelos ajudantes do `lanDeMentira` e rodar. O que ele cobria do dado (o total igual nas telas, o painel com os dados) está coberto, para o d100 e o 20d6, pela `dados-3d-jornada.spec.ts`.
- A preferência A/B/C ainda não chega à camada (ela recebe `estilo` e usa o padrão A). Dono: E7, que cria `stores/estiloDoDado.ts` e passa o `estilo` em `App.tsx` e `player/main.tsx`.
- A caixa do mestre cobre a parte de baixo do meio do mapa por ~3,3 s (no print, o token encostado na borda de cima da caixa); ela não pega clique. Se o dono quiser outro lugar, é só o `bottom`/`left` de `.dados3d-rolagens--mestre`. Dono: o dono decide, ao ver.

## E3. Os testes que eram só texto viram efeito 'teste' (feita em 07/12)

O que mudou (todas as origens usam o d20 JÁ rolado; nenhum `rolarD20` novo, nenhum texto do registro mudou):
- `client/src/lib/batalha/efeitoDoTeste.ts`: `testeDaDisputa(resultado, disputa, quem, sistema)` monta o teste da tela de uma disputa já rolada (contra a CD ou contra o d20 de quem resiste, com o `outro` da vantagem); `null` quando ninguém rolou ('automatico', 'semCd'). `efeitosDoLote(testes)` faz um efeito por origem, na ordem em que cada origem rolou pela primeira vez (D-2), fatiado em 8. `nomeDoAtributoNoTeste` dá o nome do atributo ('' no d20 puro, cortado em 32). Tipos `TesteDaOrigem` e `AnotarTeste`.
- `client/src/lib/batalha/requisitos/testes.ts`: `TesteRolado.rolado?` (a disputa e o resultado); ausente quando ninguém rolou.
- `client/src/lib/batalha/disputaNoUso.ts`: `UsoComADisputa.testes` (um por alvo que rolou, do lado de quem testa).
- `client/src/lib/batalha/anulacaoNoGolpe.ts`: `testes?` nas duas saídas, com os testes que as passivas "Anula o dano" rolaram (o alvo do golpe, contra a CD).
- `client/src/stores/batalha/selos.ts`: `seloNoAcerto` devolve `testes` (origens 'seloNoAcerto', 'selo' e 'mover'); um `anotar` desce por `seloNoAcertoSemAMantida`, `selosNoAcerto`, `moverNoAcerto`, `testeDoMover`, `seloDoGolpeNoAcerto`, `seloComOTeste` e `testeDoSelo`.
- `client/src/stores/batalha/nucleo.ts`: `testeDaPega` anota o teste da zona (pegas e armadilha); `testesNasZonas` e `comAZonaDoGolpe` devolvem `testes`; a zona que nasce com o golpe, quem entra andando (`recalcularAuras`) e quem começa a vez dentro (`zonasNoComecoDaVez`) saem como 'zona'.
- `client/src/stores/batalha/golpe.ts`: os lotes. Requisito: antes do golpe (e sozinho, sem golpe, quando falha). Disputa ao usar e zona do golpe: logo depois do 'golpe', antes dos danos. Anula o dano: antes do dano daquele alvo (`ContextoDaAnulacao.anotarTeste`; no dano que volta em quem atacou, também). Selo no acerto, teste do selo e Mover: juntos depois dos danos de todos os alvos, nos 5 lugares que chamam `seloNoAcerto` (golpe sem reação, partes seguintes, reação, não reagiu, golpes fechados sem resposta).

Testes (1 por caso, todos vistos vermelhos antes; saída em `tmp/dados-3d/vermelhos/`):
- `client/src/lib/batalha/efeitoDoTeste.test.ts` (E3-efeitoDoTeste.log): a disputa contra CD com vantagem, contra o d20 de quem resiste e sem rolagem; o lote agrupa por origem na ordem e 9 viram 8 + 1. Vermelho: as funções não existiam.
- `client/src/stores/batalhaFabrica.kitMagnetico.test.ts`, bloco "Dados 3D, E3" (E3-kitMagneticoZonaDisputaMoverRequisito.log): o Campo de Arrasto com o Goblin e o Orc dentro dá UM efeito 'zona' com os 2 testes logo depois do golpe; a Atração no Orc com a Âncora dá 'disputa' depois do golpe com o 18 e o `outro` 5; o Punho de Massa dá ['dano', 'teste:mover']; o requisito de Percepção CD 12 dá ['teste:requisito', 'golpe'] quando passa e só ['teste:requisito'] quando falha. Em todos, a fila de d20 fixos acaba vazia. Vermelho: nenhum 'teste' nos lotes.
- `client/src/stores/batalhaFabrica.mecanicasFatiaB.test.ts`, bloco "Dados 3D, E3" (E3-seloNoAcerto.log): Corta Cenoura dá ['dano', 'teste:seloNoAcerto'], do lado de quem usa, 18 com o 3 da vantagem contra o 2 da May. Vermelho: só 'dano'.
- `client/src/stores/batalhaFabrica.reacaoDevolveEAnula.test.ts`, bloco "Dados 3D, E3" (E3-anular.log): o Anula com Agilidade CD 12 devolve o teste do Hector com 15 (anulou) e com 1 (não anulou). Vermelho: sem `testes`.

Reexecutados, verdes: os 4 arquivos acima inteiros (40 testes) e mais 22 arquivos vizinhos (131 testes): efeitoDoTeste da E2, anulaEmParte, construtorTeste, l5dGatilhos, selosETestes, mecanicasFatiaC, vezEGolpes, w1cMotivoDoReagir, sairPagandoOuTeste, condicoesBloqueioESaida, mecanicasAMao.fatiaC e fatiaD, mecanica/teste, cdSomadaPelaConcentracao, palavraDoTeste, salto, muralhaNoMapa, foraDaVez, gatilhosNovos, roboDasPilhas, roboDoMapa e protocoloDaBatalha.efeitoTeste. Guarda `lutaAutomatica.igual.test.ts` sozinho: 5 de 5, hash igual; `git diff 9c8a599fa..HEAD` dele: 0 linhas. `rg "dados3d"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio. `cemLutas.desempenho.test.ts`: 91,0 s com o código de antes e 88,1 s com o novo (-3%, dentro do +-5%).

Execução fora dos testes: smoke de descarte, já apagado (`stores/smokeE3.descarte.test.ts`). O Orc que entra andando no Campo (`recalcularAuras`) e o Goblin que começa a vez dentro (`zonasNoComecoDaVez`) saem como 'zona' com o d20 5 da linha ("Espírito teste d20 5+0 = 5 contra CD 11, Arrastado"); depois do recorte do jogador, do JSON e do leitor da LAN, o efeito chega igual, e a palavra é "Não resistiu". Campo opcional ausente: a Atração sem a Âncora (sem vantagem) sai sem a chave `outro` e passa pelo leitor. Nenhum d20 a mais.

Decisões do Claude nesta etapa:
- O teste do requisito sai ANTES do golpe, não depois como dizia o T2 do plano de encaixe: ele é o portão rolado antes de agir; quando falha, o golpe nem sai, e a mesa mostra só o teste. Assim a ordem é a mesma nos dois casos.
- "Teste no acerto P2" do plano de encaixe = os testes dos requisitos ao usar (`requisitos/testes.ts`, o único "teste" rolado por `golpe.ts` perto da 1143); a disputa ao usar (Explosão, Atração) é a origem 'disputa' e sai depois do golpe e antes do dano.
- O Anula o dano sai por alvo, antes do dano daquele alvo (é o que decide o dano dele); é a única origem de laço que não junta no fim do lote. As outras do acerto (selo no acerto, selo, Mover) juntam por origem depois dos danos (D-2: 8 alvos dão 1 efeito, não 8).
- A armadilha da zona entra como 'zona' (é a mesma pega da zona com dano).
- Quem rola é sempre quem testa: na disputa com `testa: 'quemUsa'` (Corta Cenoura) o lado é 'quemUsa' e a palavra é "Pegou/Não pegou"; com o alvo testando, 'alvo' e "Resistiu/Não resistiu".
- O teste da zona que passou e não mudou nada (sem linha no registro) também não vira efeito: o efeito segue a linha.

O que sobra da E3, com dono e motivo:
- A origem 'selo' (o "com teste" do tipo do golpe, `testeDoSelo`) não tem teste próprio nem passou no smoke: não há ficha de teste pronta com a peça `pega`, e montar uma custava mais que a etapa. O caminho é o mesmo de 'mover' e 'zona' (mesma `disputaDoTesteDoSelo` + `testeDaDisputa`, ambos cobertos). Dono: E10 (prova no app) ou quem montar a primeira ficha de teste com `pega`.
- CD acima de 9.999 ou modificador acima de 99 no fio fazem o leitor da LAN recusar o lote inteiro. Hoje nenhuma CD chega perto (zona 11, fruta 10 + 1 + mod). Dono: o Claude, se surgir CD por fórmula com números grandes.
- O desenho do 'teste' (mesa, rótulo, palavra, anúncio) continua da E4; com a E3, a E4 recebe também `outro` (vantagem) e `contra.tipo: 'rolagem'` de todas as origens.

## E4. O teste na mesa 3D do Palco (feita em 07/12)

O que mudou:
- `client/src/components/batalha/dadosDoMenu.ts`: 'teste' entrou em `TIPOS_TOCAVEIS`. Funções novas: `contaDoTeste` ("13 + 2 = 15", "9 − 2 = 7", só "9" sem modificador, "14 (e 6) + 2 = 16" com vantagem), `contraDoTeste` ("CD 15", "contra Força de Juggernaut 12"; quem resiste fora da tela fica sem nome), `textoDoTeste(teste, origem, nomeDe)` ("13 + 2 = 15 · CD 15 · Marcado") e `quemRolaOTeste` ("Vincent G., Percepção"; o d20 puro fica só com o nome). O `anuncioDoEfeito` ganhou o `case 'teste'`: "Vincent G., Percepção: 20 natural, 20 − 2 = 18 · CD 19 · Não marcou", e vários testes saem separados por "; ". A palavra vem só de `palavraDoTeste`.
- `client/src/components/dados3d/tocarTeste3D.ts` (novo): a caixa do teste fica à direita da ficha de quem rola; sem espaço, vai para a esquerda; com a ficha fora da tela, vai para o alto, no meio. Mostra quem rola e o atributo, a mesa 3D (semente = `seq` do efeito), a CD em marca-d'água, uma linha por teste (conta + palavra) e o selo "20 natural" / "1 natural". Vão para a mesa o d20 de quem rola, o descartado da vantagem e o d20 de quem resiste: com 1 d20 a mesa é a do teste, senão a livre. Um d20 fora de 1 a 20 (o fio do site não tem leitor) não monta a mesa: a caixa mostra só o texto, sem erro.
- `client/src/components/dados3d/tocarTeste3D.css` (novo): a caixa, o título, a marca-d'água da CD, as linhas, o carimbo (A), a faixa (B), o tom (C) e o selo do natural.
- `client/src/components/batalha/EfeitosDaBatalha.tsx`: o ramo do 'teste' entra antes do `motor.posicao(consultar, efeito.tokenId)`. Toca o som 'dado' uma vez por efeito e chama `tocarTeste3D`. Ganhou a prop opcional `estiloDoDado` (sem ela, o estilo é A). Com 2 ou mais tarefas na fila, entra o modo curto. A reação segue no `tocarDado` 2D de hoje. A mesa registra o próprio `pular` no `pulaveis` do Palco e tira o registro ao acabar.

Tempo (D-8): o veredito surge no `aoRevelar` (~0,82 s). A fila anda em até 1,5 s: segura o maior entre 120 ms e o que falta para 1,5 s. Depois a caixa fica mais 300 ms e some em 160 ms, em paralelo, como o d20 da reação. No modo curto, segura 120 ms e some logo. Com movimento reduzido, tudo é só opacidade, o d20 já aparece parado e a caixa segura 650 ms. O pulo termina a mesa em 0,16 s e tira a caixa na hora.

Testes:
- `client/src/components/batalha/textoDoTeste.test.ts`, com 2 testes, os dois vistos vermelhos: `tmp/dados-3d/vermelhos/E4-T1-textoDoTeste.log` (`textoDoTeste is not a function`) e `E4-T2-anuncioDoTeste.log` (o anúncio do 'teste' saía `''`). Cobrem a conta, a CD, quem resiste com e sem nome e "nunca Esquivou"; o anúncio diz "20 natural" e "Não marcou", porque quem decide é o total.
- A jornada só de cliques `client/e2e/dados-3d-teste-na-arena.spec.ts`. Na Arena, o Vincent G. atira no Marinheiro, que não reage. O mestre zera o modificador e clica "Teste de Percepção", com o d20 fixo em 15. A caixa mostra `data-leitura` 15, "Vincent G., Percepção", "15 · CD 15" e "Marcado", e "Esquivou" não aparece em lugar nenhum. Depois a caixa sai sozinha.
  - Vermelho: `tmp/dados-3d/vermelhos/E4-jornada.log`. Com o EfeitosDaBatalha.tsx e o dadosDoMenu.ts de antes da E4, a caixa não aparece.
  - Verde em 4 corridas. Na última, a tarefa longa máxima foi 58 ms, o p95 do quadro 8,5 ms e o INP 152 ms.
  - Print de layout: `tmp/dados-3d/provas/E4-arena-marca-marcado.png`.
- Reexecutados, verdes (6 arquivos, 13 testes): efeitoTocavel, protocoloDaBatalha.efeitoTeste, protocoloDaBatalha.efeitoDesconhecido, palavraDoTeste e o guarda `lutaAutomatica.igual.test.ts` (5 de 5, hash igual). `git diff 9c8a599fa..HEAD` do guarda: 0 linhas. `rg "dados3d"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio.

Execução fora dos testes: um smoke de descarte (página no Vite de dev sem HMR, Edge, 1280 x 720, já apagado com o cache `.vite-1697`) montou o EfeitosDaBatalha de verdade e mediu:

| Caso | Revela | Fila anda | Leitura | O que a caixa diz |
|---|---|---|---|---|
| Marca 15 + 0 contra CD 15, A | 0,96 s | 1,51 s | 15 | "15 · CD 15", Marcado |
| 20 − 2 = 18 contra CD 19, B | 0,93 s | 1,52 s | 20 | "20 natural", Não marcou |
| sair do selo resistido, C | 0,88 s | 1,51 s | 9 11 | "9 · contra Força de Juggernaut 12", Não saiu (a caixa foi para a esquerda do Goblin, na borda) |
| todo opcional ausente: sem `estiloDoDado`, sem consulta (ficha fora da tela), atributo '', contra sem tokenId, sem `outro` | 0,95 s | - | 9 12 | título "Vincent", "9 · contra d20 12", Não saiu, no alto da tela, estilo A |
| zona com 3 testes (um com vantagem) | 0,89 s | 1,51 s | 14 6 1 7 | "3 testes", uma linha por teste |
| d20 25 (fio torto) | na hora | 1,51 s | sem mesa | só o texto, sem erro |
| pular aos 300 ms | 0,44 s | 0,48 s | - | a caixa sai junto |
| 3 testes seguidos (modo curto) | - | 3,93 s os três | 3 | nenhum passou de 1,5 s |
| reação livre ('reacao') | - | - | - | o hexágono 2D com "Esquivou", sem caixa 3D |
| movimento reduzido | 0,21 s | 0,86 s | 13 | Marcado |

O quadro p95 ficou em 8,5 ms em todos os casos, e o PerformanceObserver não registrou nenhuma tarefa longa. No console só apareceu o 404 do favicon. Provas guardadas em `tmp/dados-3d/provas/`: as folhas de contato `E4-folha-teste-20-natural.png` (o 20 assenta em ~0,77 s e o destaque vai de 0,86 a 1,28 s) e `E4-folha-resistido.png`, cada uma com 16 quadros amostrados na rolagem de verdade e o tempo embaixo; e os prints de layout `E4-caixa-A-marcado.png`, `E4-caixa-B-20-natural.png` e `E4-caixa-C-tres-testes.png`.

Revisão de movimento (review-animations), aprovada:
- Entrada: 200 ms, sobe 6 px com ease-out forte. Saída: 160 ms, mais rápida que a entrada. O carimbo bate de 1,18 para 1, a faixa corre por clip-path em 260 ms, e entre as linhas há cascata de 40 ms.
- Só transform, opacity e clip-path. O reduzido fica só com opacidade.
- A saída é só opacidade, igual ao d20 da reação: coeso.

Decisões do Claude nesta etapa:
- A CSS do teste ficou em arquivo próprio (`tocarTeste3D.css`), e não no `dados3d.css`, porque a E6 escrevia lá ao mesmo tempo. A mesa continua no `dados3d.css`: cada coisa em um lugar.
- `textoDoTeste` recebe a origem, não a palavra: a palavra só sai de `palavraDoTeste`.
- Ficha fora da tela: a caixa vai para o alto (12% da altura), no meio. O d20 da reação some nesse caso, mas o teste se explica sozinho (tem o nome), e sumir esconderia o conserto do "Esquivou".
- Estilo C com vários testes: a mesa usa a cor do primeiro. Com vários testes, o título é "N testes" e cada linha diz quem rola. O destaque do natural só vale com 1 d20.
- A cara do veredito chega pela prop `estiloDoDado`, como o `estilo` da CamadaDeRolagens da E6. A preferência guardada é da E7.

O que sobra da E4, com dono e motivo:
- Ligar a preferência A/B/C: `BatalhaDoMestre.tsx:968` (mapa do mestre) e `BatalhaDoJogador.tsx:644` (jogador LAN, Arena, site) passam `estiloDoDado` com o valor da preferência. Hoje sai sempre A. Dono: E7, que cria a store.
- Juntar `dados-3d-teste-na-arena.spec.ts` ao `dados-3d-jornada.spec.ts`, a casa da jornada, e acrescentar os passos (2), a reação continua o hexágono, e (4), a troca de estilo. Dono: E10. Motivo: a E6 escrevia aquele arquivo ao mesmo tempo.
- Provas no mapa do mestre, no jogador da LAN e no site. Só a Arena e a página de smoke rodaram; o código é o mesmo `EfeitosDaBatalha`. Também falta ver o Bahnschrift fora do Windows. Dono: E10. **Feito na C2** (seção C2, no fim).
- A caixa cobre o alvo quando ele está colado à direita de quem rola (print da Arena). Ela fica 1,5 s e não pega clique. Afastá-la do alvo pede saber onde ele está. Dono: Claude, na fila. Motivo: é refinamento, não pedido.
- O INP do clique "Teste de Percepção" na Arena deu 152 a 232 ms entre as corridas. A medida pega o gesto inteiro: a ação na store, o render da batalha e a caixa. Não investiguei quanto vem da caixa. Dono: E10, medindo com e sem o efeito.

## E7. Preferência do estilo A/B/C (feita em 07/12)

O que mudou:

| Arquivo | O quê |
|---|---|
| `client/src/stores/estiloDoDado.ts` (novo) | A preferência do APARELHO, no padrão do `somStore.ts`: chave `lb-estilo-do-dado` no localStorage, só a letra ('A', 'B' ou 'C'). Valor torto, ausente ou armazém bloqueado lê 'A' (try/catch, nada lança); gravar no armazém cheio ou bloqueado não lança e a escolha vale em memória. `proximoEstilo` (Papel, Latão, Cor e volta), `criarEstiloDoDadoStore(armazem)` (armazém injetado, para o teste) e `useEstiloDoDado`. Nunca vai pela rede. |
| `client/src/components/batalha/ChavesDoCombate.tsx` | `BotaoDoEstiloDoDado`, o único controle: "Dado: Papel", "Dado: Latão" ou "Dado: Cor" (os nomes de `NOMES_DOS_ESTILOS`); o clique cicla. Sem `aria-pressed` (são três estados): o estado está no texto, que é o nome do botão. `variante="painel"` só troca a classe. |
| `client/src/components/batalha/PainelDaBatalha.tsx` (mestre) e `MenuDaVez.tsx` (jogador da LAN, Arena e site) | O botão ao lado do "Som". |
| `client/src/components/DiceControls.tsx` e `Dice.css` | O mesmo botão no painel Dados (mestre e jogador), abaixo do Rolar e discreto: texto de utilitário de 12 px, latão no hover, `:active` em scale 0.97 como os outros botões do painel, foco visível e sem transição no movimento reduzido. |
| `client/src/components/batalha/EfeitosDaBatalha.tsx` | Sem `estiloDoDado`, vale a preferência, lida com `useEstiloDoDado.getState()` quando o teste começa (como o `cameraSegue` ausente lê a chave da câmera). |
| `client/src/components/dados3d/CamadaDeRolagens.tsx` | Sem `estilo`, vale a preferência, lida quando cada rolagem começa. Fecha a sobra da E6 ("a preferência ainda não chega à camada"). |
| `client/e2e/dados-3d-jornada.spec.ts` | Os passos (4) e (4b) da jornada. |
| `client/e2e/helpers/arenaDosDados.ts` (novo) | `fixarOD20` e `vezDe`, os ajudantes da Arena que o (4b) usa. |

Testes (cada um visto vermelho antes; saída em `tmp/dados-3d/vermelhos/`):
- `client/src/stores/estiloDoDado.test.ts` (2 testes): 'X', ausente, armazém bloqueado e sem armazém leem 'A'; gravar 'C' e ler dá 'C'; gravar no bloqueado não lança. O botão cicla B, C, A, e a escolha está lá na próxima store; sem armazém, troca em memória. Vermelho em `E7-T1-estiloDoDado.log` (o módulo não existia).
- Jornada só de cliques (4): mestre e Ana. No painel Dados, "Dado: Papel" vira "Dado: Latão". No 2d6, a caixa e a mesa do mestre ficam com `data-estilo="B"` e as 2 faces paradas somam o total da lista. A caixa da Ana fica com `data-estilo="A"` e o mesmo total: a preferência é do aparelho e não vai pela rede. "Dado: Cor" e o 1d20 sai com `data-estilo="C"`, leitura igual à lista. O terceiro clique volta ao Papel. Vermelho em `E7-jornada.log`, com o `DiceControls.tsx` de antes da E7 (sem o botão).
- Jornada só de cliques (4b): na Arena, na vez do Vincent G., "Dado: Papel" no rodapé do menu da vez vira "Dado: Latão", e nenhum botão continua no Papel (um controle, um estado). A Marca (d20 15 contra CD 15) rola na mesa 3D da batalha com a caixa e a mesa em `data-estilo="B"`, leitura 15 e "Marcado". Vermelho em `E7-jornada-batalha.log`, com o `MenuDaVez.tsx`, o `PainelDaBatalha.tsx` e o `EfeitosDaBatalha.tsx` de antes da E7 (sem o botão no rodapé).

Execução e medidas (Edge, Vite de dev sem HMR na porta 1697, 1280 x 800; Vite derrubado, `.vite-1697` apagado, nenhum Edge do Playwright sobrando):
- (4): 2d6 no Latão, tarefa longa 0 ms, INP 48 ms, quadro p95 8,5 ms.
- (4b): o teste da Marca no Latão, tarefa longa 51 ms, INP 136 ms, quadro p95 8,5 ms.
- Reexecutados verdes, sem estilo passado por prop: o passo (3) da E6 (tarefa longa 92 ms, p95 8,5 ms) e a jornada da E4 na Arena (tarefa longa 0 ms, p95 8,5 ms). Os dois saem no A, o padrão: o navegador do Playwright começa sem preferência guardada.
- Prints de layout: `tmp/dados-3d/provas/E7-01-painel-dado-latao-1280.png`, `E7-02-mestre-2d6-latao-1280.png`, `E7-03-mestre-1d20-cor-1280.png` e `E7-04-arena-marca-latao-1280.png`.
- Vitest (`--maxWorkers=2`, só os focados): estiloDoDado, DiceControls, DiceDock, textoDoTeste, efeitoTocavel, somStore e `lib/dados3d`, todos verdes. `tsc --noEmit` em `-p .` e `-p tsconfig.e2e.json`: vazios.
- `rg "dados3d|estiloDoDado"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio. Guarda: `git diff 9c8a599fa..HEAD` com 0 linhas (a E7 não toca o motor).

Decisões do Claude nesta etapa:
- As mesas leem a preferência na hora em que a rolagem começa (`getState()`), e não por prop vinda de cima. Fica um lugar só, sem passar o estilo por App.tsx, player/main.tsx, BatalhaDoMestre e BatalhaDoJogador, e o app não renderiza de novo ao trocar. A prop continua para fixar um estilo. Isso substitui a sobra da E4 que mandava passar `estiloDoDado` em `BatalhaDoMestre.tsx:968` e `BatalhaDoJogador.tsx:644`: o caminho é o mesmo do `cameraSegue` ausente.
- Trocar o estilo não mexe na rolagem que já está na tela; vale da próxima em diante.
- Só a letra fica guardada, sem JSON: é um valor só, e o leitor aceita apenas 'A', 'B' ou 'C'.
- No painel Dados o botão fica abaixo do Rolar e discreto, porque é preferência e não parte do pedido de rolagem. No rodapé da batalha é o carimbo `.bt-botao--p`, igual ao "Som: ligado".
- O site do Lobby só tem o botão no `MenuDaVez` (na batalha): lá não existe o rolador livre.

O que sobra da E7, com dono e motivo:
- A spec da E4 (`dados-3d-teste-na-arena.spec.ts`) ainda tem a cópia local de `fixarOD20` e `vezDe`. Dono: E10, que junta essa spec à `dados-3d-jornada.spec.ts` e passa a importar de `helpers/arenaDosDados.ts`. Motivo: não editei a spec de outra etapa.
- Não rodaram no navegador: a Ana trocando o estilo na tela dela, e o botão do `PainelDaBatalha` no mapa do mestre. Rodaram o painel Dados do mestre e o rodapé do menu da vez na Arena, que são o mesmo componente e a mesma store. Dono: E10, nas provas no mapa do mestre e no jogador.
- Duas abas do mesmo navegador não se avisam: a troca numa aba só vale na outra depois de recarregar. Dono: o Claude, na fila. Motivo: o app do mestre é uma janela só, o jogador usa uma aba, e ninguém pediu.

## E9. O desempate de iniciativa na mesa 3D do mestre (feita em 07/12)

O que mudou:

| Arquivo | O quê |
|---|---|
| `client/src/components/batalha/desempateEmDados.ts` (novo, puro) | `d20sNovosDoDesempate(antes, depois)`: algum número novo em `turnos.d20` (chave nova ou valor diferente) quer dizer que o Ordenar ou o Iniciar rolou agora, e vão TODOS os números de agora (o grupo empatado rola inteiro, também o número que repetiu por acaso). Carta que sai (`semChaves`), troca para "manual" (zera) e o mesmo objeto dão `[]`. `d20sNaOrdemDaFaixa(novos, cartas, nomeDe)`: os d20 na ordem da faixa (quem ganhou primeiro), com o nome da carta; fica de fora carta que já saiu e número fora de 1 a 20. |
| `client/src/components/dados3d/DesempateDoMestre.tsx` (novo) | A caixa do desempate: a mesma `.dados3d-rolagens` do rolador livre (E6), com "Desempate · 1d20 cada", a mesa 3D (modo livre, 1 d20 por empatado) e, embaixo de cada número, o nome de quem rolou. Lê o `turnos.d20` da cena aberta na store da batalha; ao montar e ao trocar de cena, o que está gravado conta como visto. Semente = `sementeDoTexto(cena + cartas + números)` (D-1). O estilo é a preferência do aparelho (E7) lida quando rola; no C, a cor é a do nome de quem ganhou (D-6). Toca o 'dado' uma vez por desempate. Decorativa (`aria-hidden`): a carta da ordem já diz "desempate d20 N". Some sozinha 2,2 s depois de assentar (`ROLAGEM_NA_MESA_MS` da E6). |
| `client/src/components/dados3d/dados3d.css` | Bloco E9 no fim: a caixa do desempate fica no meio do mapa LIVRE (entre `--lb-livroesq-espaco` e `--lb-coldir-espaco`, as variáveis do menu do centro) e o nome embaixo do número corta com reticências em 88 px. |
| `client/src/App.tsx` | Uma linha: `<DesempateDoMestre sceneKey={chaveDaCenaAberta} />`, ao lado do `EfeitosDoMestre`. |
| `client/e2e/dados-3d-jornada.spec.ts` | O passo (5) da jornada. |

Sem efeito novo e sem fio (D-7): `ordem.ts`, `protocol.ts`, `lib/batalha` e o registro não mudaram; o número continua só na tela do mestre. O jogador nunca monta o `App.tsx` do mestre.

Testes (cada um visto vermelho antes; saída em `tmp/dados-3d/vermelhos/`):
- `client/src/components/batalha/desempateEmDados.test.ts` (2 testes): `({}, {a:12, b:7})` dá os 2; o mesmo objeto dá `[]`; `{a:12,b:7}` para `{a:12,b:3}` dá os 2 (o grupo inteiro); a carta que sai, o "manual" e o mesmo número noutro objeto dão `[]`. Vermelho em `E9-T1-desempateEmDados.log` (o módulo não existia).
- Jornada só de cliques (5), no mapa do mestre com a mesa aberta pela LAN de mentira: Iris e Orc com a mesma Agilidade; "Iniciar batalha", "Iniciar com 2". A caixa do desempate sobe, a mesa assenta, os números que os sólidos mostram parados (`data-leitura`) são os das marcas "d20 N" das duas cartas, a conta tem os dois nomes, e a caixa sai sozinha. Vermelho em `E9-jornada.log`, com o `App.tsx` de antes da E9 (a caixa não existe). Verde em `tmp/dados-3d/provas/E9-jornada-verde.log`.
- Reexecutados verdes (`--maxWorkers=2`): `lib/dados3d` inteiro e o guarda `lutaAutomatica.igual.test.ts` (hash igual). `git diff 9c8a599fa..HEAD` do guarda: 0 linhas. `rg "dados3d|DesempateDoMestre|desempateEmDados"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio.

Execução e medidas (Edge, Vite de dev sem HMR na porta 1698, 1280 x 800; Vite derrubado e `.vite-1698` apagado no fim):
- Arremesso do desempate (da caixa à vista até assentar), em 4 corridas: tarefa longa máxima de 56 a 133 ms, quadro p95 de 16,8 a 17,0 ms.
- A tela desta vez estava em 60 Hz: com NADA animando (o Iniciar sem empate) o p95 do quadro também deu 16,8 a 16,9 ms. Por isso o passo (5) aceita até 16,7 + 0,5 ms (a imprecisão do vsync; um quadro perdido daria ~33 ms). As etapas anteriores mediram 8,5 ms numa tela de 120 Hz.
- O clique "Iniciar com 2" (prova de descarte, já apagada): sem empate, tarefa longa de 197 e 215 ms; com empate, 108 e 142 ms; com empate e as fichas sem nome no mapa, 104 e 154 ms. O que passa de 200 ms é a batalha montando (faixa, menu, mesa), que acontece com ou sem dado; a mesa do desempate começa numa tarefa própria (`setTimeout` 0) e não soma ao clique. Na primeira corrida, antes desse adiamento, o clique com empate deu 234 ms.
- Caso com opcional ausente (fichas sem nome no mapa): os nomes saem do personagem, como na carta da ordem ("10 Iris", "9 Orc").
- Folha de contato com 16 quadros e o tempo embaixo: `tmp/dados-3d/provas/E9-folha-desempate.png`. Os dois d20 entram pela esquerda, assentam legíveis em ~0,89 s e param em 16 e 13 (a leitura da mesa); o arremesso dura 1,11 s.
- Print de layout: `tmp/dados-3d/provas/E9-01-mestre-desempate-1280.png`. O primeiro print mostrou a caixa no meio da janela, com a metade direita embaixo da mesa da batalha encostada na direita; daí o bloco de posição do CSS.
- Revisão de movimento (review-animations): aprovada, sem achado. Nenhuma curva nova: a caixa entra em 200 ms e sai em 150 ms pela curva da batalha (a da E6), a cascata dos números é de 30 ms até 180 ms, o reduzido fica só com opacidade (a mesa aparece parada). É raro (Iniciar ou Ordenar com empate) e diz quem ganhou: tem motivo.

Decisões do Claude nesta etapa:
- O componente monta no `App.tsx`, fora do `batalhaNaCenaAberta`, e não dentro do `EfeitosDoMestre` (o plano dizia `BatalhaDoMestre.tsx`). O Iniciar cria a cena da batalha já com os d20 gravados, no mesmo instante em que o `EfeitosDoMestre` nasce; montado lá, ele veria os números como "já estavam lá" e o desempate do Iniciar nunca rolaria.
- O arquivo é `components/dados3d/DesempateDoMestre.tsx`, e não um componente dentro do `BatalhaDoMestre.tsx` (1025 linhas): no Windows, `desempateEmDados.ts` e `DesempateEmDados.tsx` na mesma pasta se confundem no import.
- Rola o grupo inteiro quando qualquer número é novo; um Ordenar que repete todos os números por acaso e ainda assim muda a ordem não rola (limite aceito; a faixa mostra o número de sempre).
- Os números aparecem na ordem da faixa (quem ganhou primeiro), com o nome igual ao da carta da ordem (ficha no mapa, carta, personagem, "Ficha").
- Toca o 'dado' uma vez: hoje o desempate não tinha som, e é o mesmo som das outras rolagens.

O que sobra da E9, com dono e motivo:
- O clique "Iniciar com 2" passa de 200 ms às vezes sem dado nenhum (197 e 215 ms medidos sem empate). Não é da mesa 3D. Dono: o Claude, na linha de otimização (labirinto-otimiza). Motivo: é a montagem da batalha, fora desta frente.
- O Ordenar pela Agilidade com desempate não rodou no navegador: com a mesa da batalha à vista o botão não aparece (`PainelDaBatalha.tsx:130`, `!comAMesa`), e a jornada usa o Iniciar. O caminho no código é o mesmo (o `turnos.d20` muda). Dono: E10, nas provas no app (mesa minimalista ou na janela).
- A caixa do rolador livre da E6 (`.dados3d-rolagens--mestre`, no meio da janela) fica com a metade direita embaixo da mesa da batalha quando o mestre rola dados em batalha com a doca aberta; é o que o primeiro print da E9 mostrou. O conserto é o mesmo bloco de posição da E9. Dono: E10, que refaz o passo (3) e os prints da E6. Motivo: é a caixa de outra etapa, com jornada e prints próprios.
- O desempate e uma rolagem livre ao mesmo tempo podem se sobrepor no pé do mapa (lugares parecidos). Dono: o Claude, na fila. Motivo: raro (precisa de uma rolagem no mesmo segundo do Iniciar) e nenhuma das duas pega clique.
- A Arena do app não monta o `DesempateDoMestre`; não conferi se a Arena mostra hoje o d20 do desempate em algum lugar. Dono: E10.
- As jornadas (3), (4) e (4b) comparam o p95 com 16,7 ms seco; numa tela de 60 Hz elas podem cair por 0,1 ms sem quadro perdido. Dono: E10, que junta a jornada e pode usar a mesma folga do passo (5).

## E11. O d20 do painel "Testar técnica" (analisada em 07/12, sem mudança)

O único dado que o painel desenha é o selo `.ens-d20` de um passo (`client/src/components/ensaio/PainelDeEnsaio.tsx:184-188`), que mostra `passo.dado`. Só dois lugares preenchem `dado`, e os dois são passos de tipo 'reacao':
- `client/src/lib/batalha/ensaio/ensaio.ts:432`: o boneco de treino reage ao golpe e rola o d20 (o passo "Reação": nome, d20, modificador, total e a saída).
- `client/src/lib/batalha/ensaio/ensaio.ts:595`: quem usa reage com a técnica e rola o d20 (o passo "Reação": "reage com <técnica>: rola o d20 (<número>)").

É o dado da REAÇÃO, e o dono mandou manter o da reação ("você vai manter o da reação mas qualquer outro dados vai ser esses"). Os testes contra CD (Marca, zona, selo) aparecem no Testar só como texto no passo, sem dado desenhado. Por isso a E11 não mexe no código e não tem teste novo: não há conserto para ver vermelho.

Decisão do Claude: o selo `.ens-d20` do Testar continua como está.

O que sobra da E11, com dono e motivo:
- Se o dono quiser que o selo da reação do Testar tenha a cara do hexágono `.bt-dado` da batalha (a mesma reação, o mesmo desenho), é troca de CSS no `ensaio.css`. Dono: o dono decide; o Claude faz. Motivo: o pedido só manda manter o da reação.
- Se um dia o Testar desenhar o d20 de um teste contra CD (hoje é texto), esse vai para a mesa 3D, como o 'teste' da E4. Dono: o Claude, quando isso existir.

## E10. Provas no app e a jornada de ponta a ponta (feita em 07/12)

O que mudou:

| Arquivo | O quê |
|---|---|
| `client/e2e/dados-3d-jornada.spec.ts` | Jornada nova "(1)(2) de ponta a ponta", só de cliques. Na sala, o mestre rola 1 de cada dado (d4, d6, d8, d10, d12, d20 e d100), e a face parada (`data-leitura`) é o número da lista. O d100 aparece em dois d10, dezena e unidade ("40 + 1"), que somam o total. Depois rola 8d6 medido. Na Arena, com o d20 fixo em 15, o teste da Marca rola na mesa 3D e diz "Marcado"; no instante em que pousa não há hexágono da reação nem "Esquivou". Num 2º ataque, o Marinheiro reage com 1d20 e a reação continua o hexágono `.bt-dado` "15 · Esquivou", sem mesa 3D. Absorveu a spec da E4. O passo (5) ganhou a conferência da caixa do rolador em batalha. Os passos (3) e (4) passaram a procurar só a caixa do rolador, porque a do desempate da E9 fica no DOM do mestre e os derrubava em strict mode. (3) e (4) ganharam a folga de 0,5 ms do vsync no p95, a mesma do (5). |
| `client/e2e/dados-3d-teste-na-arena.spec.ts` | Apagada: o passo dela está na jornada de ponta a ponta, e os ajudantes vêm de `helpers/arenaDosDados.ts`. |
| `client/src/components/dados3d/dados3d.css` | `.dados3d-rolagens--mestre`: a caixa do rolador livre fica no meio do mapa LIVRE, entre a coluna da esquerda e a pilha do painel Dados (280 px, encostada na coluna da direita). Em batalha a coluna da direita é a mesa da batalha. Antes a caixa ficava no meio da janela, embaixo da mesa e por cima do painel Dados (x 420 a 860, com o painel em 508). Agora vai de 80 a 491. Só mudaram posição e largura; o movimento é o mesmo. O desempate da E9 continua com a posição própria. |
| `docs/design/dados-3d/provas/` | 3 folhas de contato e 4 prints de layout (lista abaixo). |

Testes vistos vermelhos (saída em `tmp/dados-3d/vermelhos/`):
- Jornada de ponta a ponta contra o app de ANTES da fila (f538ed175, cópia por `git archive` em `tmp/dados-3d/antes-da-fila`, Vite próprio na porta 1702): `E10-jornada.log`. Falha no d4, porque a sala não tinha mesa 3D. Uma cópia de descarte, já apagada, rodou só a parte da Arena no mesmo app: `E10-jornada-marca-antes-da-fila.log`. O teste da Marca pousou no hexágono da reação com "15 ESQUIVOU" (o bug de 07/12), e a jornada pegou isso em "o teste da Marca não pousa no hexágono da reação: Expected 0, Received 1".
- A caixa em batalha, passo (5), com o `dados3d.css` de antes: `E10-caixa-em-batalha.log`, "Expected <= 508, Received 860".
- (3) e (4) caídos desde a E9 (strict mode com a caixa do desempate): `tmp/dados-3d/provas/E10-e2e-reexecucao.log`.

Verde (Edge, Vite de dev sem HMR na porta 1704, 1280 x 800): a jornada inteira, nos passos (1)(2), (3), (4), (4b) e (5). A (4b) caiu uma vez no preparo, esperando 'Carregar Mapa existente' antes de qualquer passo do dado, e passou sozinha em seguida. Logs: `tmp/dados-3d/provas/E10-jornada-verde.log` e `E10-e2e-reexecucao-2.log`. Também verdes: `lab-l3-devolve` (2/2) e `tela-l7g-mesa-age-fora-da-vez`. Os PNGs do L3 que a corrida reescreveu voltaram ao HEAD.

Medidas no app (as telas estavam em 60 Hz, por isso o p95 ~16,8 ms; nenhuma tarefa longa de 200 ms ou mais em nada):
- 8d6 no mestre: tarefa longa de 68 a 136 ms, p95 de 16,8 ms, INP de 80 a 152 ms.
- Teste da Marca na Arena: tarefa longa de 0 a 78 ms, p95 de 16,9 ms.
- INP do clique "Teste de Percepção", sem e com o efeito 3D:
  - Sem (o app de antes da fila, com o hexágono 2D): 208, 232 e 248 ms (`tmp/dados-3d/provas/E10-inp-marca-antes-da-fila.log`).
  - Com a mesa 3D: 176 a 248 ms.
  - A caixa 3D não piora o INP. O peso é do clique (store e render da batalha), que já existia. Fecha a sobra da E4.
- As 100 lutas do balanceador (`cemLutas.desempenho.test.ts`, 4 testes, `--maxWorkers=2`):
  - Antes, no commit anterior à fila (f538ed175), pela cópia: 121,3 s e 126,9 s nos testes.
  - Depois, na main de hoje: 89,8 s.
  - A main não ficou mais lenta. A diferença é grande demais para ser só dos dados: a E3, trocando só os arquivos dela, mediu 91,0 s contra 88,1 s. O resto é carga da máquina e outros commits do dia.
  - Logs: `tmp/dados-3d/provas/E10-cemLutas-antes.log` e `E10-cemLutas-depois.log`.

Folhas de contato (16 quadros, o tempo embaixo de cada um, todas abaixo de 1 MB), feitas no app pelo `window.__dados3d.mostrarEm(t)` numa prova de descarte já apagada:
- `docs/design/dados-3d/provas/E10-folha-marca-20-natural.png`: o d20 do teste da Marca entra pela esquerda, mostra o 20 de frente a partir de ~0,71 s e fica parado até 1,07 s.
- `docs/design/dados-3d/provas/E10-folha-4d6.png`: 4d6 no mapa do mestre, lidos 3 2 6 6.
- `docs/design/dados-3d/provas/E10-folha-1d100.png`: os dois d10 (dezena e unidade) assentam em 40 e 8 por volta de 0,81 s, leitura 48, e o arremesso dura 1,10 s.

Prints de layout (1280 x 800):
- `docs/design/dados-3d/provas/E10-01-mestre-d100-dois-d10-1280.png`: o d100 na sala, dois d10 ("40" e "1"), conta "41 / 40 + 1"; a caixa não cobre o painel Dados nem a lista.
- `docs/design/dados-3d/provas/E10-02-arena-marca-marcado-1280.png`: o teste da Marca na mesa 3D com "Marcado".
- `docs/design/dados-3d/provas/E10-03-arena-reacao-hexagono-1280.png`: a reação no hexágono de hoje ("15", "d20 15 (para esquivar, marcado: 15) = 15 · Esquivou").
- `docs/design/dados-3d/provas/E10-04-mestre-rolagem-em-batalha-1280.png`: o mestre rola 1d20 em batalha, e a caixa fica à esquerda do painel Dados, fora da mesa da batalha.

Conferências: `rtk proxy npx tsc --noEmit -p .` e `-p tsconfig.e2e.json` em client deram saída vazia e EXIT 0 (com a trava e NODE_OPTIONS=6656). O vitest (`--maxWorkers=2`) passou 10 arquivos e 37 testes: lib/dados3d, o guarda lutaAutomatica.igual (hash igual), textoDoTeste, efeitoTocavel, palavraDoTeste, desempateEmDados, estiloDoDado e dice. `git diff 9c8a599fa..HEAD` do guarda: 0 linhas. `rg "dados3d|estiloDoDado|DesempateDoMestre"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio. VERSAO_DA_MECANICA e VERSAO_DO_MOTOR_DA_LUTA não foram tocadas.

Decisões do Claude nesta etapa:
- O vermelho da jornada foi visto contra o app inteiro de antes da fila (cópia por `git archive`, sem stash), e não trocando arquivos na main, porque outros escritores estavam na árvore.
- A ausência do bug é conferida no instante em que o dado pousa (`count()` sem espera). O `toHaveCount(0)` com espera passava no app velho: ele espera o selo da reação sumir. A spec da E4 tinha esse ponto cego.
- A caixa do rolador mede o lugar pela pilha do painel Dados (280 px, o mesmo número do `Dice.css`), e não só pela coluna da direita. Com a mesa da batalha encostada, o painel Dados fica no meio da janela.
- O 7 dados viraram passo permanente da jornada, e não prova de descarte: são o pedido literal do dono.

O que sobra da E10, com dono e motivo:
- O auditor (verificador-realidade) item por item contra o pedido literal não rodou: esta etapa não podia criar agentes. Dono: o orquestrador desta fila, antes de publicar.
- Um lote com VÁRIOS testes numa mesa (zona com pega em várias fichas) não rodou no app. Nenhuma persona do laboratório faz isso por clique (o Lamaçal pega sem teste; a armadilha dispara um teste por pisada). A medida de 3 testes seguidos é da página de smoke da E4 (p95 8,5 ms, sem tarefa longa). No app foi medido o lote do ataque com o teste da Marca. Dono: o Claude, na fila, quando existir persona com zona de teste. A origem 'selo' (sobra da E3) fica no mesmo item.
- O 'teste' no mapa do mestre, no jogador da LAN e no site não rodou no navegador; rodou só a Arena, que monta o mesmo `EfeitosDaBatalha`. Também não rodaram a Ana trocando o estilo e o botão do `PainelDaBatalha` (sobras da E7), nem o Ordenar pela Agilidade com desempate (sobra da E9). Dono: o Claude, na fila. Motivo: cada um pede uma batalha montada no mapa com jogador pela LAN de mentira, e o limite de passos desta etapa não cobria. **Feito na C2** (seção C2, no fim).
- O Bahnschrift fora do Windows: esta máquina só tem Windows. Dono: o Claude, quando houver outro sistema para conferir. O CSS cai em Arial Narrow.
- A Arena desempata a iniciativa por d20 (`arenaStore.ts:585`, `desempate: 'd20'`), e o número aparece só na carta da ordem (`dadosDaFaixa.ts`, `d20`). Não há mesa 3D: a Arena não monta o `DesempateDoMestre`, e a posição dele é a do mapa do mestre. Dono: o dono decide se quer; o Claude faz (montagem e posição próprias para a Arena). **Feita na C1** (ver a seção C1).
- `client/e2e/task-jornada-dado-na-sala.spec.ts` continua vermelho no preparo, antes de qualquer passo do dado. Os nomes 'Abrir sala' e 'Código da sala' são velhos, e cada teste gasta ~2 min até o timeout. Não editei a jornada de 03/10. Dono: o Claude, na fila. O conserto é trocar o preparo pelos ajudantes do `lanDeMentira`. O que ela cobria do dado está na jornada dos dados 3D.
- `client/e2e/task-sons-do-mestre.spec.ts`: 2 de 4 vermelhos, por um erro de página "Cannot read properties of undefined (reading 'unregisterListener')", que vem do `@tauri-apps/api/event` no navegador. O mesmo erro aparece no app de antes da fila (`tmp/dados-3d/provas/E10-sons-do-mestre-antes-da-fila.log`), então não é desta frente. A conta dos sons (um 'dado' por rolagem) passou. Dono: o Claude, na fila.
- Os prints da E6 (em `tmp/`) mostram a caixa no lugar antigo. O lugar novo está no E10-01 (fora da batalha) e no E10-04 (em batalha). Não precisam ser refeitos: não são prova versionada, e a posição nova já tem os dois prints.

## Fechamento da fila (07/12)

Um escritor só, sem build e sem publicação. Logs em `tmp/dados-3d/`.

**tsc** (com a trava, NODE_OPTIONS=6656, 12,8 GB livres, nenhum outro tsc), 18:24 a 18:27: `rtk proxy npx tsc --noEmit -p .`, `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` deram saída vazia e EXIT 0 (`fechamento-tsc.log`). Depois do conserto do teste abaixo, o `-p .` rodou de novo, com a trava, das 20:31 às 20:34: saída vazia, EXIT 0 (`fechamento-tsc-2.log`).

**Suíte inteira do vitest, uma vez** (`--maxWorkers=2`, 18:27 a 20:13, 105,8 min; `vitest.log` e `vitest.json`): 2.578 arquivos, 22.956 testes, 22.936 passaram, 18 pulados e 2 vermelhos.
- `src/net/protocol.dados.test.ts`, "pedido torto recusa a mensagem inteira": **era desta fila**. O teste de 24/09 usava `sides: 100` como pedido torto, e a E6 pôs o d100 na sala (pedido do dono). A E6 não tinha rodado esse arquivo. Conserto (c514acfb8): o pedido torto passou a ser `sides: 7`, e um caso novo diz que o 2d100 passa. O caso novo foi visto vermelho com o `DICE_SIDES` de antes da E6 (troca de 1 minuto, desfeita; `git diff` do `dice.ts` vazio): `vermelhos/Fechamento-protocolDados-d100.log`. O vermelho da suíte está em `vermelhos/Fechamento-protocolDados-suite.log`. Depois, verde: `protocol.dados.test.ts` e `dice.test.ts`, 18 de 18.
- `src/texturas/meioTermo/moveis/moveisMt3.test.ts`, "tapete azul a 3x em até 100 ms": **de fora**. É teto de tempo (113,9 ms com a suíte carregando a máquina), em texturas, que a fila não tocou. Sozinho, 2 vezes: 138 de 138 passaram, verde (`fechamento-moveisMt3-sozinho.log`).

**E2e** (Edge, Vite de dev sem HMR na porta 1706, `--workers=1`, `--trace=off`, reporter de linha):
- 1ª corrida, 20:21 a 20:24 (`fechamento-e2e.log`): 7 passaram e 3 caíram. (a) O passo (5) da jornada caiu no PREPARO: o `mestreAbreAMesa` (`e2e/helpers/lanDeMentira.ts:165`) esperou 15 s pelo botão 'Carregar Mapa existente' antes de qualquer passo do dado. É a mesma queda que a E10 viu uma vez no (4b). Sozinho, 3 vezes seguidas, passou 3 de 3 (`fechamento-e2e-passo5.log`). (b) `task-sons-do-mestre`: 2 de 4, o vermelho conhecido (ver abaixo).
- 2ª corrida, 20:27 a 20:31 (`fechamento-e2e-2.log`): **as 6 da jornada dos dados 3D** ((1)(2), (3), (4), (4b) e (5)), `lab-l3-devolve` 2 de 2 e `tela-l7g-mesa-age-fora-da-vez` passaram: 8 verdes. O `task-jornada-dado-na-sala` (caso 2, o do painel Dados) caiu no preparo esperando o botão 'Abrir sala'.
- Os 2 PNGs do L3 que a 1ª corrida reescreveu voltaram ao HEAD. O Vite caiu, a porta 1706 está livre, o `.vite-1706` foi apagado e não sobrou nenhum Edge do Playwright.

**Os dois e2e de dado que seguem vermelhos não são desta fila e não foram editados:**
- `task-jornada-dado-na-sala.spec.ts`: é jornada SELADA por hash (`scripts/portao-selo.json`). O caso 1 já está em `e2e/vermelhas-conhecidas.json` desde 24/10. A causa é o commit cd305cdcb (12/11), que trocou 'Abrir sala' por 'Abrir mesa online' e 'Código da sala' por 'Código da mesa online' sem mexer nesta jornada. Os 6 casos caem no preparo (linha 288), antes do dado. O que ela cobria do dado está na jornada dos dados 3D: os 7 dados com a face igual à lista, o d100 em dois d10 e a caixa fora do painel e da lista.
- `task-sons-do-mestre.spec.ts`, os casos das linhas 353 e 394: o erro de página "Cannot read properties of undefined (reading 'unregisterListener')". O Tauri de mentira da própria spec (linha 187) só põe o `__TAURI_INTERNALS__`, sem o `__TAURI_EVENT_PLUGIN_INTERNALS__` que o `@tauri-apps/api/event` usa para desligar um ouvinte. O `lanDeMentira.ts:72` já põe os dois. O mesmo erro aparece no app de antes da fila (E10). A conta de um 'dado' por rolagem passa.

**Guarda e regras**: `git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` deu 0 linhas, e `rg "dados3d|estiloDoDado|DesempateDoMestre"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem deu vazio. Nenhum dos 11 commits da fila (9d1b19f0b a c514acfb8) tocou `mecanica/modelo.ts`, `treino/luta.ts`, lobby/nuvem, Dragon Ball, `net/protocol.ts` ou `stores/batalha/ordem.ts`. `VERSAO_DO_MOTOR_DA_LUTA` segue 4. **`VERSAO_DA_MECANICA` está em 16**, mas quem subiu foi o f4fdd2016 (07/12 17:20, outra frente: a condição do gatilho "até ser gasta"), não esta fila. Quem publica deve saber que a 0.6.27/0.6.28 leva a mecânica 16 por causa dessa outra frente.

**Diagrama**: nota curta no `docs/diagrams/batalha-turnos.html` e na linha dele no `docs/diagrams/INDEX.md`. O efeito 'teste' entrou no fluxo da batalha, o leitor da LAN ficou tolerante e a tela ganhou a mesa 3D.

**Conferência item por item contra o pedido literal.** Feita pelo Claude escritor. Não é o auditor independente: esta etapa não podia criar agentes.

| Pedido | Estado | Prova |
|---|---|---|
| "vai manter o da reação" | feito | jornada (1)(2): a reação no hexágono `.bt-dado` "15 · Esquivou", sem mesa 3D; print E10-03 |
| D4, D6, D8, D10, D12, D20 em 3D | feito | jornada (1)(2): 1 de cada na sala, `data-leitura` igual ao número da lista |
| D100 em 3D | feito | jornada (1)(2) e (3): dois d10 (dezena e unidade) que somam o total; folha E10-folha-1d100 |
| "qualquer outro dado vai ser esses" | feito | rolador livre da sala (E6), os testes contra CD da batalha nas 10 origens (E2, E3, E4), o desempate no mestre (E9) e o desempate da Arena (C1; era a lacuna do fechamento). Fora por ordem do dono: Dragon Ball. Fica por ser reação: o d20 do Testar técnica (E11) |
| "pode aplicar no programa" | feito na main, não publicado | regra (6) da fila: publicar é com quem publica |
| Bug: o teste contra CD dizia "Esquivou" | feito | vermelho no app de antes da fila (`vermelhos/E10-jornada-marca-antes-da-fila.log`); verde em (1)(2) e (4b): "Marcado" |

O que sobra da fila inteira, com dono e motivo (junta as sobras das etapas que continuam abertas):
1. **Auditor independente** (verificador-realidade) contra o pedido literal, antes de publicar. Dono: o orquestrador. Motivo: as etapas não podiam criar agentes.
2. **Desempate de iniciativa da Arena em 3D**. Decisão do Claude no fechamento: o pedido literal ("qualquer outro dado") pede, então entra na fila como pendente, não como "o dono decide". Dono: o Claude, na fila. Motivo: precisa de montagem e posição próprias na Arena, com jornada, e não cabia no fechamento. Até lá, a nota da versão não deve dizer "todos os dados". **Feita na C1** (ver a seção C1).
3. **A queda no preparo do `mestreAbreAMesa`** (15 s por 'Carregar Mapa existente'), 1 vez no (4b) na E10 e 1 vez no (5) agora, sempre antes do dado. Dono: o Claude, na fila. Motivo: o ajudante é compartilhado por todas as jornadas da LAN de mentira, e não editei ajudante de jornada no fechamento. O próximo passo é guardar o print da página do mestre na queda, porque hoje só sai o `error-context.md`, sem print. **C4:** a queda agora sai com print e diário da página (`helpers/menuInicial.ts`); a causa segue aberta, ver a seção C4.
4. **`task-jornada-dado-na-sala`** (selada) **e `task-sons-do-mestre`**: vermelhos de fora, com a causa acima. Dono: o Claude, na fila. O conserto da 1ª é refazer a jornada com o preparo do `lanDeMentira` e selar de novo; o da 2ª é pôr o `__TAURI_EVENT_PLUGIN_INTERNALS__` no Tauri de mentira da spec. As duas são jornadas, e jornada não se edita no fechamento. **C4: feito**, 6 de 6 e 2 de 2 verdes (seção C4).
5. Seguem abertas, como estão nas seções acima: o lote com vários testes numa mesa e a origem 'selo' no app (E3/E10); o 'teste' no mapa do mestre, no jogador da LAN e no site no navegador, a Ana trocando o estilo, o botão do `PainelDaBatalha` e o Ordenar com desempate (E7/E9/E10); o Bahnschrift fora do Windows (E1/E10); duas abas que não se avisam do estilo (E7); o desempate e a rolagem livre no mesmo segundo (E9); a caixa do mestre no meio de baixo do mapa fora de batalha (E6); e o "Iniciar com 2" que passa de 200 ms sem dado (E9, linha de otimização). Dono: o Claude, na fila. (O lote numa mesa, a origem 'selo' e o 'teste' no mapa do mestre, no jogador da LAN e no site: **feitos na C2**.)
6. **Para quem publica**: nas notas da versão, "jogador: recarregue a página" (E0, E2); publicar o Pages antes do Worker/DO; conferir se é 0.6.27 ou 0.6.28; a mecânica vai em 16 por causa do f4fdd2016.

## C3. Provas que faltavam: os vermelhos fracos, o som e o "Esquivou" (feita em 07/12)

O auditor da fila (wf_ef301e68-d09) pediu as lacunas (4), (5) e (6). Esta etapa só escreveu testes novos: nenhum código de produção mudou. Logs em `tmp/dados-3d/`.

**(4) Os seis vermelhos que eram só import não resolvido.** Cada teste agora tem um vermelho por `AssertionError`. Para cada um, uma mutação pequena no código, o teste rodado (`--maxWorkers=2`) e o arquivo de volta com `git checkout HEAD --` (o `git status` dele ficou limpo depois de cada uma). O teste não mudou.

| Teste | Mutação | Como caiu | Log em `vermelhos/` |
|---|---|---|---|
| `lib/dados3d/solidos.test.ts` | `corpos.ts`: a face pedida vira o espelho (`lados + 1 - valor`) | 5 de 7 (d4, d6, d8, d12, d20): "expected [ …(120) ] to deeply equal []" | `C3-E1-solidos-mutacao.log` |
| `lib/dados3d/lance.test.ts` | `lance.ts`: `ASSENTAR_DEPOIS_DO_POUSO` de 0,3 para 0,6 (o D-8 desfeito) | "expected 1.3758… to be less than or equal to 1.15" | `C3-E1-lance-mutacao.log` |
| `lib/batalha/palavraDoTeste.test.ts` | `palavraDoTeste.ts`: a Marca que passou diz "Esquivou" | "expected [ 'Esquivou', 'Não marcou' ] to deeply equal [ 'Marcado', 'Não marcou' ]" | `C3-E2-palavraDoTeste-mutacao.log` |
| `lib/dados3d/rolagemLivre.test.ts` | `rolagemLivre.ts`: a dezena do d100 perde o zero | "expected [ '0', '0' ] to deeply equal [ '00', '0' ]" | `C3-E6-T2-rolagemLivre-mutacao.log` |
| `stores/estiloDoDado.test.ts` | `estilos.ts`: `ESTILO_PADRAO` de 'A' para 'B' | 2 de 2: "expected 'B' to be 'A'" | `C3-E7-T1-estiloDoDado-mutacao.log` |
| `components/batalha/desempateEmDados.test.ts` | `desempateEmDados.ts`: só o número que mudou vai à mesa | "expected [ { cartaId: 'b', d20: 3 } ] to deeply equal [ { cartaId: 'a', d20: 12 }, …(1) ]" | `C3-E9-T1-desempateEmDados-mutacao.log` |

**(5) e (6) no componente.** Arquivo novo `client/src/components/batalha/EfeitosDaBatalha.teste.test.tsx`, com 2 testes. Ele monta o `EfeitosDaBatalha` de verdade no jsdom: a fila do Palco, o ramo do 'teste', o `tocarTeste3D` e a região viva. Três coisas são de mentira: o som (`tocarNoQuadro` vira `vi.fn`, para contar), a mesa 3D (o jsdom não tem canvas 2D: ela assenta na hora e chama o `aoRevelar`) e o WAAPI (o jsdom não tem `animate`: a animação acaba na hora). Os timers são falsos.
- T1, o som: um 'dado' por efeito 'teste'. Com 1 teste, 1 som, e continua 1 depois que a fila esvazia. A zona com 3 testes é uma caixa (`data-quantos` 3) e 1 som. Um lote com 3 efeitos 'teste' (Marca, sair do selo e fim da vez) dá 3 sons, um por mesa. A reação dá o 'dado' dela e desenha o hexágono `.bt-dado`, sem caixa 3D. Vermelho: com o 'dado' tocado duas vezes no ramo do 'teste' do `EfeitosDaBatalha.tsx`, "expected [ 'dado', 'dado' ] to deeply equal [ 'dado' ]" (`vermelhos/C3-somDoTeste-mutacao.log`). Nessa mutação, o T2 seguiu verde.
- T2, o anúncio: o texto do aria-live é o do teste. As frases exatas conferidas: "Vincent G., Percepção: 15 · CD 15 · Marcado", "Vincent G., Percepção: 20 natural, 20 − 2 = 18 · CD 19 · Não marcou", "Goblin, Força: 9 · contra Força de Juggernaut 12 · Não saiu" e a zona com dois testes separados por "; ". Depois vem a varredura: as 11 origens (também 'outro', a de outra versão), dos dois lados, passando e falhando, 44 casos. Nenhum diz "esquiv" nem "desvi", nem na região viva nem na caixa. Dois vermelhos:
  - Com a linha do teste usando a palavra da reação (`TEXTO_DA_SAIDA`), o anúncio virou "… CD 15 · Esquivou" (`vermelhos/C3-anuncioDoTeste-mutacao.log`).
  - Com só a origem 'anular' dizendo "Desviou" quando falha, fora das frases exatas, a varredura pegou "anular/quemUsa/25" e "anular/alvo/25", na região viva e na caixa (`vermelhos/C3-varreduraEsquivou-mutacao.log`).

**(6) A varredura com rg** (`tmp/dados-3d/C3-varredura-esquivou.log`), em `client/src` sem os testes:
- O texto que chega à tela com essas palavras vem de: `TEXTO_DA_SAIDA.esquiva` ("Esquivar" e "Esquivou", `dadosDoMenu.ts:2010`), `palavraDoDano` ("ESQUIVOU", `dadosDoMenu.ts:2040`), o rótulo do acumulador ("Esquivou", `acumuladoresDaFicha.ts:356`) e o registro do golpe ("esquivou", `lib/batalha/golpe.ts:2145` e `:2163`). Há também rótulos de editor: "Esquivar", "Ao esquivar de um golpe", "só se desviar" e "Não pode desviar". O resto é nome de variável, comentário ou o livro do Dragon Ball.
- No caminho do teste contra CD (`palavraDoTeste`, `efeitoDoTeste`, `disputa`, `requisitos/testes`, `disputaNoUso`, `anulacaoNoGolpe`, `condicoesNaVez`, `vistaDoJogador`, `protocoloDaBatalha`, `components/dados3d`, e os stores `passivas`, `vez` e `selos`), essas palavras só aparecem em comentário e no `d20DaEsquiva` da reação, com uma exceção (o achado abaixo).
- O efeito 'reacao', que desenha o hexágono com "Esquivou", só sai de `stores/batalha/golpe.ts:713`, `:1851` e `:1886`: a reação com técnica, a reação livre e a reação ao golpe. Nenhum teste contra CD emite 'reacao'. O 'teste' sai sempre por `efeitosDosTestes`.
- **Achado (não consertado, fora do escopo desta etapa)**: na disputa ao usar em que o alvo resiste ("não pegou: nada acontece"), o motor marca o alvo com a saída 'esquiva' e o dano 0 (`lib/batalha/disputaNoUso.ts:91`, de 08/11, 616fcea6e). O golpe emite então um 'dano' de 0 com a saída 'esquiva' (`stores/batalha/golpe.ts:229`). A tela desenha "ESQUIVOU" e o "0" sobre o alvo (`palavraDoDano` no `tocarNumero`), logo depois da caixa do teste dizer "Resistiu". A prova é um smoke de descarte no teste "disputa ao usar" do `batalhaFabrica.kitMagnetico.test.ts`, e o arquivo voltou ao HEAD. O lote é golpe, teste:disputa, dano:0:esquiva, e o registro diz "passou sem dano" (`tmp/dados-3d/C3-smoke-disputa.log`). Já era assim antes da fila: a bolha vinha do 'dano', e a fila só pôs a caixa "Resistiu" antes dela.

Conferências: `rtk proxy npx tsc --noEmit -p .` em client, com a trava e NODE_OPTIONS=6656, deu saída vazia e EXIT 0 (`tmp/dados-3d/C3-tsc.log`). O vitest (`--maxWorkers=2`) passou 9 arquivos e 22 testes: os seis da lacuna (4), textoDoTeste, efeitoTocavel e o arquivo novo (`tmp/dados-3d/C3-vitest-verde.log`). O `git diff 9c8a599fa..HEAD` do guarda deu 0 linhas. Nenhum código de produção ficou mudado.

Decisões do Claude nesta etapa:
- (4) A prova é uma mutação no código, e não um teste reescrito: o teste já existia e estava verde, e a mutação mostra que o assert morde sem mexer nele. Cada mutação é a menor que quebra a regra que o teste diz cobrir.
- (5) "Uma vez por teste" quer dizer um 'dado' por efeito 'teste': uma mesa, um som, também com 3 testes dentro (zona). É o "sem tocar duas vezes" do pedido. Três efeitos num lote são três mesas na fila, com três sons.
- (5) e (6): a mesa 3D é de mentira no teste de componente. O que ela desenha já tem prova (`solidos`, `lance` e as folhas da E10), e o jsdom não tem canvas.
- (6) A varredura conta "esquiv" e "desvi" sem olhar maiúscula, na região viva e na caixa.

O que sobra da C3, com dono e motivo:
1. **"ESQUIVOU 0" depois da disputa resistida** (o achado acima). Dono: o Claude, na fila, antes da 0.6.29, porque é o mesmo bug do dono: um teste contra CD com a palavra da reação na tela. Conserto recomendado, só de tela e fora do hash (os efeitos não entram no guarda): o 'dano' do alvo que "não pegou" sai com a saída 'passou', ficando só o "0", ou nem sai. O `alvo.saida` do motor continua 'esquiva'. Motivo de não ter feito: esta etapa só escreve testes novos. **Feito no fechamento das correções** (seção no fim).
2. Para o dono saber: como `alvo.saida` vira 'esquiva', a disputa resistida também conta como esquiva para o acumulador "Esquivar" e para o gatilho "Ao esquivar de um golpe" (`stores/batalha/nucleo.ts:986` e `:1010`). Não verifiquei se é de propósito. Mudar isso é regra do motor e pode mudar o hash. Dono: o dono decide; o Claude faz. **Fechado em 07/12** (o dono: "Não conta como esquiva"; ver o fechamento das correções, item 2, e `docs/design/kit-magnetico/PLANO.md` §14).
3. O som e o anúncio do 'teste' com vários testes foram provados só no jsdom. Falta o app de verdade no navegador, com leitor de tela. Dono: o Claude, na fila, junto das provas no navegador das lacunas (2) e (3) do auditor.

## C1. O desempate de iniciativa da Arena na mesa 3D (feita em 07/12)

Lacuna (1) do auditor da fila: o desempate da Arena de testes (`arenaStore.ts:585`, `desempate: 'd20'`) só mostrava o número na carta da ordem. Agora rola na mesa 3D, com o mesmo componente da E9. Sem efeito novo e sem fio: a batalha da Arena é local, e só a tela de quem está na Arena vê. O valor vem do motor (o `ligar` grava `turnos.d20`); a mesa só encena. `arenaStore.ts` não mudou.

O que mudou:

| Arquivo | O quê |
|---|---|
| `client/src/components/dados3d/DesempateDoMestre.tsx` | O corpo da E9 virou `DesempateNaMesa({ loja, sceneKey, nomeDaCarta, lugar })`: a store da batalha, o nome embaixo do número e a classe de posição vêm por prop. `DesempateDoMestre` ficou uma casca de uma linha (a store da mesa e os nomes do mapa), e o `App.tsx` não mudou. `nomeDaCartaNaFaixa(carta, fichas, personagens)` é a regra de nome da faixa (`dadosDaFaixa.ts:342`), agora usada pelos dois lugares. |
| `client/src/components/arena/DesempateDaArena.tsx` (novo) | A casca da Arena: a `batalhaDaArena`, a cena `arena`, os nomes das fichas e cópias da luta, `lugar="arena"`. Vai num portal no body, por cima da tela da luta (outro portal no body, z 29). |
| `client/src/components/arena/PaginaArena.tsx` | Uma linha: `<DesempateDaArena />`, FORA do `fase === 'lutando'`. |
| `client/src/components/dados3d/dados3d.css` | Bloco C1 no fim: `.dados3d-rolagens--arena`, z 30, no meio embaixo (bottom 76 px, onde a caixa da reação abriria), largura `clamp(240px, 100vw - 2 x 470px, 400px)`. |

Testes (cada um visto vermelho antes; saída em `tmp/dados-3d/vermelhos/`):
- `client/src/components/arena/DesempateDaArena.test.tsx`, teste 1: Vincent G. no Lado A e dois Marinheiros no Lado B (Agilidade 30 os dois). Com a caixa montada antes do "Começar", ela sobe com a mesa 3D e os nomes da faixa ("Marinheiro", "Marinheiro 2"). Depois de assentar, os números da conta são, carta por carta, os d20 que o motor gravou. Vermelho em `C1-T1-desempateDaArena.log`, contra um `DesempateDaArena` que só reaproveitava o `DesempateDoMestre` (a store da mesa): o motor tinha os 2 d20 e a caixa não existia. O assert mordeu, não foi um import faltando.
- Teste 2: aberta com a luta já em andamento, a caixa não rola o que já estava gravado. Vermelho em `C1-T2-desempateDaArena-montada-no-meio.log`, com a mutação que tira o "ao montar, o gravado conta como visto" do componente (1 minuto, desfeita).
- Jornada só de cliques `client/e2e/dados-3d-desempate-na-arena.spec.ts`. Livros, One Piece, Arena de testes. "Pôr Vincent G. no Lado A", "Pôr Marinheiro no Lado B", "Mais um Marinheiro no Lado B (fica com 2)", "Começar o teste". A caixa sobe, a mesa assenta, a `data-leitura` é a das marcas "d20 N" das duas cartas, a conta diz "Marinheiro" e "Marinheiro 2", e a caixa sai sozinha. O d20 não é fixado. Vermelho em `C1-jornada.log`, com a `PaginaArena` sem o `DesempateDaArena` (a mesa tirada): a caixa não apareceu em 10 s. Verde em `tmp/dados-3d/C1-jornada-verde.log`.
- Reexecutados verdes: o passo (5) da jornada (o desempate no mapa do mestre, depois da refatoração), tarefa longa de 85 ms e p95 de 16,9 ms (`tmp/dados-3d/C1-E9-passo5-reexecucao.log`). O guarda: `git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` deu 0 linhas, e o diff da árvore também. `rg "dados3d|DesempateDoMestre|DesempateNaMesa|DesempateDaArena|desempateEmDados"` em lib/batalha, lib/treino, lib/dbt e lobby/nuvem: vazio.
- tsc, com a trava e NODE_OPTIONS=6656, das 21:03 às 21:06. `-p .`: saída vazia, EXIT 0 (`tmp/dados-3d/C1-tsc-app.log`). `-p tsconfig.e2e.json`: 1 erro, de fora. Está em `e2e/zz-c4-diag-preparo.spec.ts(4,10)`, TS2305, `appendFileSync`: é o arquivo de diagnóstico da C4, sem rastreio, de outro escritor, e não o editei. A spec da C1 compila.

Execução e medidas (Edge, Vite de dev sem HMR na porta 1724, 1280 x 800; Vite derrubado e `.vite-1724` apagado no fim):
- Arremesso do desempate na Arena, da caixa à vista até assentar, em 2 corridas: nenhuma tarefa longa (0 ms) e quadro p95 de 16,8 e 16,9 ms (tela de 60 Hz, a mesma folga de vsync da E9).
- Folha de contato com 16 quadros e o tempo embaixo: `tmp/dados-3d/provas/C1-folha-desempate-arena.png`. Os dois d20 entram pela esquerda, o número deita em 0,84 s, e eles param em 18 e 13, a `data-leitura` da mesa. O arremesso dura 1,01 s. A prova foi uma spec de descarte, já apagada.
- Prints de layout em `docs/design/dados-3d/provas/`. O `C1-00-arena-desempate-sobre-o-menu-1280.png` é o 1º, com 440 px: a caixa cobria a ponta direita do menu da vez (Atacar, Habilidades). Daí a largura própria. O `C1-01-arena-desempate-1280.png` é o final, com 340 px a 1280: o menu fica à vista, as cartas dizem "d20 20" e "d20 17", e a mesa mostra 20 e 17.
- Movimento: nenhuma curva nem duração nova. É a mesma caixa da E6/E9 (entra em 200 ms e sai em 150 ms pela curva da batalha, cascata de 30 ms, reduzido só com opacidade). Pela emil-design-eng: é raro (o começo de uma luta com empate) e diz quem ganhou, então tem motivo. Sem mudança de movimento, não rodei a review-animations.
- Som: o mesmo 'dado' das outras rolagens, uma vez por desempate (o `tocarNoQuadro` do componente da E9). A conta por leitura de código: só a casca muda, e o componente toca uma vez por rolagem. Não houve prova de som no navegador.

Decisões do Claude nesta etapa:
- Montado na `PaginaArena`, e não na `TelaDaArena`. O "Começar o teste" põe a fase em 'lutando' e liga a batalha no mesmo clique, e a `TelaDaArena` nasce já com os d20 gravados. Montada lá, a caixa veria os números como "já estavam lá" e nunca rolaria (é o mesmo motivo de o mestre montar no `App.tsx`, E9).
- Uma coisa, um lugar: a E9 virou o corpo comum (`DesempateNaMesa`), sem cópia. O nome do arquivo ficou `DesempateDoMestre.tsx`, para não mexer no import do `App.tsx` (4.000+ linhas, outros escritores).
- O "Recomeçar" rola de novo quando há empate: as cartas novas têm id novo, e conta como desempate novo. O "Voltar à montagem" e o "Sair" não rolam: a cena some e não grava número.
- A caixa cobre parte do palco por ~3 s (no print, a ficha do Vincent G.). Ela não pega clique (`pointer-events: none`), e o palco continua jogável embaixo.

O que sobra da C1, com dono e motivo:
- Em janela estreita (abaixo de ~1180 px), a caixa de 240 px no mínimo volta a encostar no menu da vez. Dono: o Claude, na fila. Motivo: a regra do dono é foco no PC, e 1280 é o tamanho das provas.
- O caso de campo opcional ausente (ficha sem nome) não rodou na Arena: as cópias sempre nascem com nome. A regra do nome é a mesma função que a E9 provou com as fichas sem nome no mapa. Dono: nenhum, porque a Arena não cria ficha sem nome.
- O desempate do Dragon Ball (`arenaDBTStore.ts`) não foi tocado, por ordem do dono (07/12).

## C4. As quedas das jornadas (feita em 07/12)

Um escritor, só e2e: nenhum arquivo do app mudou. Vite de dev sem HMR na porta 1712 (Edge, `--workers=1`, `--trace=off`, reporter de linha). Logs em `tmp/dados-3d/c4/` e `tmp/dados-3d/vermelhos/C4-*.log`.

**(a) A queda no preparo do menu inicial ('Carregar Mapa existente').** Não é só do `mestreAbreAMesa`: o `abrirAventuraDeMentira` (`mestreDeMentira.ts`) tem o mesmo primeiro passo e caiu igual. Achei 4 quedas nos logs, todas iguais, com o goto já de volta e 10 a 15 s esperando o botão: a (4b) da E10, a (5) do Fechamento, `migracao-armas-editor-do-item` e `migracao-habilidades-m1` (`tmp/migracao-habilidades/`), esta última num teste sozinho, primeiro do worker. Então não depende do que rodou antes.
- O que as quedas deixaram: nada além da linha do timeout. A jornada dos dados desliga o screenshot (`test.use`), e o `error-context.md` sai sem o snapshot da página, que o Playwright só escreve quando a página responde e não está vazia (`willCloseBrowserContext`, timeout de 5 s). Página vazia ou travada: as duas cabem.
- Tentativas de repetir, todas verdes: 10 preparos com o Vite frio (`diag-frio.log`), 2 depois da jornada dos dados (`diag-apos-jornada.log`, com `DEBUG=pw:browser`), 10 + 40 seguidos no mesmo navegador (`diag-seq1.log`, `diag-q40.log`) e 15 com a CPU da página 6 vezes mais lenta (`diag-cpu6.log`; o menu chega em 7 a 17 s depois do goto, ainda dentro dos 15 s do clique). **75 de 75 e nenhuma queda: a causa não foi achada.**
- Descartado com prova: reotimização de dependências do Vite (o Vite escreve "new dependencies optimized" e "optimized dependencies changed. reloading" no log, e nenhum log das quedas tem isso); tela de recuperação, aviso de atualização ou carregamento preguiçoso na frente do menu (o `MainMenu` é a primeira tela, sem `lazy` nem `Suspense`, e o botão nasce no primeiro render).
- Hipóteses que sobram, em ordem: (1) um módulo do grafo que falha ao chegar (500 do Vite lendo um arquivo que outro escritor salvava naquele instante, ou pedido cortado com a máquina cheia) e deixa a página vazia; (2) a página travada (o print e o snapshot falham juntos); (3) o cliente do Vite recarregando a página (ele recarrega ao perder o WebSocket, `vite/dist/client/client.mjs:865`). As quedas vieram com outras filas rodando na máquina; as minhas 75, com ela calma.
- Conserto do ajudante, sem esconder erro: `client/e2e/helpers/menuInicial.ts` (`abrirOMenuInicial`), usado pelo `lanDeMentira` e pelo `mestreDeMentira`, num lugar só. Ele escuta a página desde o goto (navegações, load, erros, avisos e erros do console, as linhas `[vite]`, pedidos que falharam, respostas 4xx/5xx, crash) e, se o botão não aparece, anexa o print (se a página responde) e o diário, e põe o diário na própria mensagem do erro. Espera o mesmo tempo de antes (`waitFor`, que segue o `setDefaultTimeout` da jornada, e não os 5 s do `expect`), não tenta de novo e o vermelho continua vermelho. A próxima queda diz qual das três hipóteses é.
- Prova do laudo: um spec descartável abriu o `player.html` como se fosse o menu (cai de propósito) e a mensagem trouxe "navegou", "load" e os 2 anexos (`final.log`, caso 15).
- **10 de 10** com o ajudante novo, seguidos, no mesmo navegador (`final-1.log` a `final-10.log`, 3,5 a 5,1 s cada). Na mesma corrida, a (4b) e a (5) da jornada dos dados passaram, que usam os dois ajudantes.

**(b) `task-jornada-dado-na-sala` (selada).** Vermelho guardado antes do conserto: `vermelhos/C4-dado-na-sala.log` (a versão do HEAD, caso 2, preso em 'Abrir sala'). O Tauri de mentira próprio da jornada (196 linhas) saiu, e o preparo virou o do `lanDeMentira` (`mestreAbreAMesa`, `mestreAtribui`, `jogadoraEntra`, `fecharAsJogadoras`), com os rótulos de hoje. O caso 1 (o controle) caiu numa mudança de tela que não era do dado: o card do jogador no Grupo agora recolhe, e só o último aberto mostra "Remover <ficha>". A régua do controle passou a ler a ficha de cada um na linha do card, embaixo do nome (a Ana com "Lanterna" e o Bruno com "Machado", como o print da falha mostrou). Os casos 2 a 6 não mudaram uma linha. **6 de 6 verdes** (`final.log`). Selo novo só desta jornada em `scripts/portao-selo.json` (sha256 com CRLF normalizado, a mesma conta do `portao.cjs`); não rodei o `--selar`, que carimbaria as outras jornadas como estão agora. O caso 1 saiu de `e2e/vermelhas-conhecidas.json`. Commit 7937050a2.

**(c) `task-sons-do-mestre`.** Vermelho guardado antes: `vermelhos/C4-sons-do-mestre.log` (os 2 casos, "Cannot read properties of undefined (reading 'unregisterListener')"). Não é defeito do app: o `_unlisten` do `@tauri-apps/api` 2.12.2 (`node_modules/@tauri-apps/api/event.js:100`) chama `window.__TAURI_EVENT_PLUGIN_INTERNALS__.unregisterListener` antes do `plugin:event|unlisten`, e o Tauri de verdade injeta essa ponte. O Tauri de mentira da spec ganhou a ponte, como o `lanDeMentira` e o `mestreDeMentira` já tinham. A spec tem 2 casos (não 4): **2 de 2 verdes**. Commit 4a08f2ba3.

**tsc** (com a trava, NODE_OPTIONS=6656, 11,2 GB livres, nenhum outro tsc): `-p tsconfig.e2e.json` e `-p .`, saída vazia, EXIT 0 (`tmp/dados-3d/c4/tsc-e2e.log`, `tsc-client.log`). Guarda: `git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` vazio.

**Achado na corrida final, de outra etapa:** o caso (1)(2) da jornada dos dados caiu na linha 218 ("a reação nunca vai à mesa 3D": 1 `.dados3d-mesa` na página, esperado 0). O 6dea90e66 (C1) monta o `DesempateDaArena` na `PaginaArena` num portal no body, e o `DesempateNaMesa` cria a mesa (`criarMesaDeDados`, `DesempateDoMestre.tsx:108`) ao montar, escondida (`data-visivel` vazio). A contagem da linha 218 pega essa mesa escondida. Não editei a jornada nem o componente (não são desta etapa). Dono: o escritor da C1. Conserto provável: contar só a mesa visível (`.dados3d-teste, .dados3d-mesa` dentro de `[data-visivel="1"]`, ou `:visible`), ou não criar a mesa até o primeiro desempate.

O que sobra da C4, com dono e motivo:
- **A causa da queda no menu inicial.** Dono: o Claude, na fila. Motivo: não repetiu em 75 preparos com a máquina calma. A próxima queda vem com o print e o diário; com eles, o conserto é no ponto que o diário mostrar.
- O (1)(2) da jornada dos dados, acima. Dono: o escritor da C1. **Feito no fechamento das correções**: a mesa do desempate nasce no 1º desempate (seção no fim).
- O `task-jornada-dado-na-sala` só confere que os 6 dados de 24/09 existem (d4 a d20); o d100 está na jornada dos dados 3D. Sem dono: é o que a régua sempre pediu.

## C2. O teste contra CD na tela: mapa do mestre, jogador da LAN e site (feita em 07/12)

Fecha as lacunas (2) e (3) do auditor da fila wf_ef301e68-d09: o efeito 'teste' só tinha rodado no navegador na Arena. Agora roda, só por cliques (sem setState, evaluate, dispatchEvent nem store), nas três telas que o dono usa.

- `client/e2e/dados-3d-teste-no-mapa.spec.ts`: o mapa do mestre (BatalhaDoMestre) e, ao mesmo tempo, a jogadora da LAN (BatalhaDoJogador, o `player.html` inteiro), sobre a LAN de mentira da C4. Cinco testes: o selo do Grilhão ('selo', "Resistiu"), a Marca do Vincent G. ('marca', "Marcado"), o "Tentar sair" do Amarrado clicado pela jogadora ('sairDoSelo', "Saiu"), o Preso no fim da vez ('fimDaVez', "Não saiu") e o Lamaçal Fundo com dois alvos dentro ('zona', dois "Não resistiu" numa mesa só, o lote). Verde 3 vezes seguidas (40,9 s, 39,7 s, 46,5 s; `tmp/dados-3d/c2/mapa-verde-*.log`).
- `client/e2e/dados-3d-teste-no-site.spec.ts`: o treino do site do Lobby (ArenaDaLuta, no `vite.lobby.recreate.config.ts`), a Bia contra o Judge do robô: o selo do Grilhão ('selo') e o fim da vez do Judge ('fimDaVez', "Não saiu"). Verde 2 vezes (22,0 s e 18,3 s; `tmp/dados-3d/c2/site-verde-*.log`).
- `client/e2e/helpers/testesNaMesa.ts`: a Carcereira inventada (Grilhão e Lamaçal Fundo) e o `verOTeste`, que confere em cada teste: nenhum hexágono da reação, nenhum "Esquivou", o anúncio da região viva com a palavra, a palavra na caixa, quantos testes na caixa, a mesa 3D assentada e a face de cima de cada d20 igual ao d20 da conta.
- Conserto no app, `client/src/components/batalha/EfeitosDaBatalha.tsx` (`Palco.parar`): o anúncio do leitor de tela sumia em desenvolvimento. O `replaceChildren()` (de 30/10) tirava do DOM o span com aria-live que é do React, e o StrictMode monta o efeito duas vezes. Agora o palco tira só o que ele pôs. Valia para o mestre, o jogador da LAN e o site em desenvolvimento. Teste novo em `EfeitosDaBatalha.teste.test.tsx` (o 3º), visto vermelho antes do conserto.
- Prints de layout (3): `provas/C2-01-jogadora-tentar-sair-saiu-1280.png`, `provas/C2-02-mestre-zona-dois-testes-numa-mesa-1280.png`, `provas/C2-03-site-fim-da-vez-nao-saiu-1280.png`.

Vermelhos vistos (em `tmp/dados-3d/vermelhos/`):
- `C2-regiaoVivaNoStrictMode.log`: o teste unitário da região viva, antes do conserto.
- `C2-jornada-mapa-sairDoSelo-reacao.log`: mutação em `stores/batalha/passivas.ts` (o "Tentar sair" volta a emitir 'reacao'); a jornada do mapa cai em "o teste 'sairDoSelo' não pousa no hexágono da reação, Expected 0, Received 1". Revertida.
- `C2-jornada-site-fimDaVez-reacao.log`: mutação em `stores/batalha/vez.ts` (o fim da vez volta a emitir 'reacao'); a jornada do site cai em "o teste 'fimDaVez' não pousa no hexágono da reação". Revertida.

Decisões (do Claude, o dono não respondeu):
- Dois jogadores na LAN do mapa (Bia com o Grumete, Caio com o Vincent G.): a ficha de jogador só se joga na tela do dono, e cada jogador tem um token. A Marca e o "Tentar sair" saem da tela de quem joga, como na mesa de verdade.
- No mapa, o d20 fixo em 15 e CDs nos extremos (5 passa, 30 falha), para cada palavra ser certa. No site o `fixarOD20` da página não alcança o sorteio do treino (saiu 17 com ele ligado): a palavra do selo aceita "Resistiu" ou "Não resistiu", e o fim da vez é certo (CD 30). A face do d20 é conferida contra a conta escrita, não contra um número fixo.
- Uma mutação por jornada, cada uma num caminho diferente (passivas no mapa, vez no site).
- A espera da mesa assentada usa `waitFor` sobre o seletor do estado: com outros efeitos na fila o veredito segura só 120 ms, e o `expect` com espera perdia a janela.

O que sobra da C2, com dono e motivo:
- O `tsc --noEmit` do projeto não fecha zerado, mas por arquivos de outra frente: `src/documentos/leitor.ts:164`, `resolver.ts:125` e `Papel.tsx:414` (TS2741, falta `foto` em `ExtrasDoDocumento`). Dono: a frente da foto ao lado dos documentos, em andamento na main. Nenhum erro nos arquivos da C2. No fechamento das correções os três tsc saíram limpos.
- O d20 do treino do site não é fixável pela página. Dono: o Claude, se uma prova futura precisar da palavra exata no site. Motivo: hoje a prova não depende disso.
- Folha de contato e p95 não foram medidos na C2: nenhum movimento mudou (só o conserto da região viva e as jornadas).
- Seguem abertas, fora da C2: a Ana trocando o estilo e o botão do `PainelDaBatalha` (seção Fechamento, item 5).

## Fechamento das correções C1 a C4 (07/12)

Um escritor só, sem build e sem publicação. Logs em `tmp/dados-3d/correcoes-*.log` e `tmp/dados-3d/vermelhos/Correcoes-*.log`.

**Dois consertos antes das provas.** Eram as duas sobras das correções com dono "o Claude, na fila", e a corrida do fechamento caía nelas.

1. **"ESQUIVOU 0" depois da disputa resistida** (sobra 1 da C3, o mesmo bug do dono: um teste contra CD com a palavra da reação na tela).
   - Conserto em `client/src/stores/batalha/golpe.ts`, no laço do acerto do `criarGolpe`. O alvo que resistiu à disputa ao usar não ganha o efeito 'dano'. A condição junta três sinais: houve disputa no uso, o alvo tem `semDano` e não está no `venceuEm`.
   - O motor não muda: `disputaNoUso.ts:91` segue com `saida: 'esquiva'`, dano 0 e `semDano`. O registro também não ("passou sem dano … não pegou: nada acontece"). A disputa que passou com metade do dano continua com a bolha.
   - Teste novo em `batalhaFabrica.kitMagnetico.test.ts`: "disputa ao usar que o Orc resistiu…". Vermelho antes do conserto, por AssertionError: "expected [ { tipo: 'dano', saida: 'esquiva', valor: 0, … } ] to deeply equal []" (`vermelhos/Correcoes-C5-disputaResistidaSemEsquivou.log`). Verde depois, com o guarda.
2. **A mesa escondida do desempate** (sobra da C4, que tinha como dono o escritor da C1).
   - Conserto em `client/src/components/dados3d/DesempateDoMestre.tsx` (`DesempateNaMesa`): a mesa nasce no 1º desempate, e não ao montar. Sem desempate, a página não tem nenhuma `.dados3d-mesa`, e a Arena e o mestre não pagam à toa o canvas, o observador de tamanho e o ouvinte de visibilidade.
   - A jornada não mudou. Vermelho: a corrida final da C4, linha 218, "Expected 0, Received 1", com o componente igual ao do HEAD (`vermelhos/Correcoes-jornada12-mesaEscondida.log`). Agora está verde.

**tsc**, das 22:26 às 22:31. Rodou com a trava, NODE_OPTIONS=6656, 11,3 GB livres e nenhum outro tsc. `-p .`, `-p ../lobby/nuvem/tsconfig.json` e `-p tsconfig.e2e.json` deram saída vazia e EXIT 0 (`correcoes-tsc.log`).

**vitest** (`--maxWorkers=2`, das 22:23 às 22:50, `correcoes-vitest.log`):
- Pastas rodadas: `src/lib/dados3d`, `src/components/dados3d`, `src/components/batalha`, `src/components/arena`, `src/stores/arena*`, `src/stores/batalha*` e `src/stores/estiloDoDado`. Também `src/lib/treino` (com o guarda), `src/net/protocol*`, `palavraDoTeste` e `textoDoTeste`.
- Resultado: 242 arquivos e 1.139 testes, 0 vermelhos. Como nada caiu fora dessas pastas, a suíte inteira não precisou rodar.
- Depois, com o reporter verbose (`correcoes-vitest-focado.log`): o teste novo, o guarda `lutaAutomatica.igual` (os hashes de sempre), o `DesempateDaArena` e o `EfeitosDaBatalha.teste`. 4 arquivos e 30 testes, todos verdes.

**E2e** (Edge, Vite de dev sem HMR na porta 1741, `--workers=1`, `--trace=off`, reporter de linha):
- 1ª corrida (`correcoes-e2e.log`, 3,7 min): 14 de 15. Caiu a (4b), na linha 371: a caixa do teste já tinha saído quando a jornada leu o `data-estilo`, depois do `medir`. Nessa corrida houve tarefa longa de 134 ms, e outra sessão rodava tsc na máquina. Sozinha, 2 vezes, passou 2 de 2 (`correcoes-e2e-4b.log`). Nada do caminho dela mudou neste fechamento: o Latão é do `EfeitosDaBatalha`, e a (4b) não tem desempate.
- 2ª corrida, com as 15 juntas (`correcoes-e2e-2.log`, 3,5 min): **15 de 15**.
  - C1: o desempate na Arena.
  - A jornada dos dados 3D: (1)(2), (3), (4), (4b) e (5).
  - C2: o mapa do mestre com a jogadora da LAN.
  - `task-jornada-dado-na-sala`: 6 de 6.
  - `task-sons-do-mestre`: 2 de 2.
- Site (Vite do site na porta 1742): `dados-3d-teste-no-site`, 1 de 1 (`correcoes-e2e-site.log`).
- Medidas da 2ª corrida (tela de 60 Hz): a tarefa longa máxima foi de 101 ms, no desempate do mestre, e o quadro p95 ficou em 16,8 ms em tudo. Nada chegou a 200 ms.
- Nenhuma queda no menu inicial nas três corridas.
- Limpeza: Vite 1741 e 1742 derrubados, `.vite-1741` e `.vite-lobby-1742` apagados, nenhum Edge do Playwright sobrando. Nenhum PNG desta frente foi reescrito, porque as corridas foram sem `LAB_PRINTS`.

**Guarda e regras**:
- O `git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` e o diff da árvore deram 0 linhas.
- O `rg` por "dados3d", "DesempateDoMestre", "DesempateNaMesa", "DesempateDaArena", "desempateEmDados" e "estiloDoDado" em lib/batalha, lib/treino, lib/dbt e lobby/nuvem deu vazio.
- `VERSAO_DA_MECANICA` segue 16 e `VERSAO_DO_MOTOR_DA_LUTA` segue 4.
- Nada mudou no Dragon Ball, no `net/protocol.ts` nem no `stores/batalha/ordem.ts`, e não entrou nenhum `rolarD20` novo.

**Movimento**: não mudou. A emil-design-eng foi consultada: tirar uma bolha que contradiz a caixa é detalhe que o jogador não deve notar. A review-animations não rodou, porque não há curva, duração nem quadro novos.

Decisões do Claude (o dono não responde):
- A bolha do alvo que resistiu sai inteira, em vez de virar só "0" (saída 'passou'). A caixa do teste já disse "Resistiu" e o motor diz "nada acontece", e um "0" sobre o alvo parece dano tomado.
- O filtro fica no golpe da tela (o store), e não no motor: o `alvo.saida` segue 'esquiva'. Assim o hash não muda, e a regra do motor continua com o dono (sobra 2 da C3).
- A condição usa os três sinais para não pegar o "Sem dano" da reação (`lib/batalha/golpe.ts:2041`). Esse é reação e acontece depois do lançamento.
- A mesa passou a nascer só quando precisa, no componente. A outra saída seria contar só a mesa visível na jornada, mas jornada não se edita no fechamento, e a mesa criada sem uso tinha custo de verdade.

O que sobra, com dono e motivo:
1. **Auditor independente** (verificador-realidade), item por item contra o pedido literal, antes de publicar a 0.6.29. Dono: o orquestrador. Motivo: esta etapa não cria agentes.
2. ~~A disputa resistida ainda conta como esquiva para o acumulador "Esquivar" e para o gatilho "Ao esquivar de um golpe" (sobra 2 da C3).~~ **Fechado em 07/12.** O dono decidiu: "Não conta como esquiva". O alvo que resiste ganha a marca `resistiuNoUso` (`disputaNoUso.ts`), e o `nucleo.ts` só conta a esquiva de verdade (`esquivouDeVerdade`, em `rastro.ts`). O resto não muda: a saída 'esquiva', o dano 0, o `semDano`, o selo, a reação e o "não gastou". O guarda deu os hashes de sempre, e nenhuma versão subiu. O detalhe está em `docs/design/kit-magnetico/PLANO.md` §14.
3. A disputa resistida não tem jornada no navegador: a prova é o efeito que a tela desenha, no store. Dono: o Claude, na fila. Motivo: nenhuma persona do laboratório faz por clique a disputa ao usar com o d20 fixo (a Atração do Vagn contra a Âncora). A C2 cobre o selo, a Marca, o sair, o fim da vez e a zona.
4. A (4b) lê o `data-estilo` da caixa depois do `medir`. Com a máquina carregada, a caixa pode já ter saído (caiu 1 vez em 4). Dono: o Claude, na fila. Conserto: ler o estilo dentro do `medir`, junto da espera do assentado. Motivo: jornada não se edita no fechamento.
5. A causa da queda no menu inicial (C4) segue sem achado, e não caiu neste fechamento. Dono: o Claude, na fila.
6. Seguem como estão nas seções acima:
   - C1: a janela abaixo de ~1180 px.
   - C2: o d20 do site, que não se fixa; a Ana trocando o estilo e o botão do `PainelDaBatalha`.
   - C3: o som e o anúncio de vários testes, provados só no jsdom, sem leitor de tela de verdade.
   - Fechamento da fila, item 5: o resto.
7. Para quem publica: o item 6 do Fechamento da fila continua valendo. A 0.6.29 leva os dados 3D e estas correções.

## Correções 2: a queda da zona e o som no navegador (07/12)

A re-auditoria deu NECESSITA TRABALHO por dois pontos. Um escritor, só e2e: nenhum arquivo do app mudou. Vite de dev sem HMR na porta 1763 (Edge, `--workers=1`, `--trace=off`, reporter de linha). Logs em `tmp/dados-3d/correcoes2/` e `tmp/dados-3d/vermelhos/Correcoes2-*.log`.

**1. A queda de `dados-3d-teste-no-mapa` no lote da zona: corrida do TESTE, não bug do app.**
- (a) A falha agora diz a tela e a fase. O `verOTeste` (`client/e2e/helpers/testesNaMesa.ts`) ganhou a vigia da caixa: na página, só lendo o DOM, um MutationObserver anota cada fase da caixa, o assentar da mesa e a saída, com o tempo. Se a mesa não assenta, o erro sai assim: "o mestre: a mesa do teste 'zona' não assentou com a caixa em 'pronto' em 30000 ms. O que a caixa fez nesta tela: 0 ms sem caixa → 1947 ms fase=rolando assentado=- → …". O `nasDuasTelas` usa `Promise.allSettled`, e a falha das duas telas sai junta (o `Promise.all` só mostrava o 1º erro).
- (b) Reproduzi rodando a spec sozinha, 2 quedas em 7 corridas (`diag-sozinha-1.log`, `diag-sozinha-2.log`). Uma foi o erro do auditor, "locator.waitFor: Timeout 15000ms exceeded", na tela do mestre. A vigia mostrou a mesa assentada: "2860 ms fase=pronto assentado=- → 3026 ms fase=pronto assentado=1", leitura "15 15". A outra foi um 2º jeito da mesma corrida: o `waitFor` achou a mesa, e a caixa saiu antes do `getAttribute` ("locator.getAttribute: Timeout 2000ms exceeded").
- A causa, com medida (`diag-sozinha-2-vigia.log`, 27 testes medidos): a mesa assentou em todos, nas duas telas.
  - O tempo da caixa assentada até sair foi de ~900 a 1.070 ms na Bia (o modo normal).
  - Na zona, foi de 316 a 333 ms nas duas telas. É o modo curto (D-8, E4): a zona traz o Lento dos dois alvos atrás dela, a fila tem 2 ou mais efeitos, e a caixa segura 120 ms e some em 160 ms.
  - No mestre, os passos 1 a 4 às vezes duram 104 a 456 ms. É o clique do passo seguinte da própria jornada (o "Passar a vez"), que pula o palco depois que as duas telas já foram conferidas.
  - O `locator.waitFor` do Playwright 1.62.1 não olha a cada quadro, ao contrário do que o comentário da C2 dizia. Ele olha em 0, 20, 70, 170 e 270 ms e depois a cada 500 ms (`retryWithProgressAndBackoff`, `[20, 50, 100, 100, 500]`, em `playwright-core/lib/coreBundle.js`). O `waitFor` da zona começava ~2.000 a 2.500 ms depois da vigia, e a mesa assentava em ~3.020 ms: a olhada de 500 ms caía na borda da janela de ~320 ms.
- (c) Não é bug do app. A mesa assenta, e o modo curto é o desenho da D-8: o veredito aparece no revelar e fica ~480 ms à vista. Nenhum arquivo do app mudou.
- (d) O conserto da espera não aumenta nenhum tempo. A vigia começa no início do `verOTeste` e resolve no instante em que a mesa assenta com a caixa em 'pronto'. Nesse mesmo instante ela lê tudo: o anúncio da região viva, as palavras, o `data-quantos`, a `data-leitura` e as contas. Antes eram cinco leituras com espera, cada uma podendo chegar depois da caixa sair. O prazo dela é o mesmo teto de antes: 15 s para a caixa chegar e mais 15 s para assentar. As conferências não mudaram: nenhum hexágono, nenhum "Esquivou", o anúncio, a palavra, quantos testes e a face de cima igual ao d20 da conta. O print de layout sai depois e, no modo curto, pode não pegar a caixa.

**2. O som 'dado' contado no navegador.** Arquivo novo `client/e2e/helpers/somDoDado.ts`, no jeito da `task-sons-do-mestre`: um `addInitScript` anota cada fonte de áudio que começa a tocar, e a conta procura a assinatura do 'dado' do combate (`RECEITAS_DO_COMBATE.dado`: três ruídos e um triângulo; nenhum outro som do combate tem essa ordem).
- `dados-3d-teste-no-mapa.spec.ts`: em cada um dos 5 testes, a conta é tirada antes do clique que leva ao teste. Depois, a caixa sai, passam os 600 ms de folga, e cada tela tocou o 'dado' UMA vez. Vale também para a zona, com 2 testes numa mesa. O mestre conta nos 5. A Bia conta do passo 3 em diante: o `player.html` só destrava o áudio num gesto depois do Entrar (`instalarSonsDoJogador` nasce com a sessão), e o 1º gesto dela é o "Rolar Força". O `jogadoraEntra` (`helpers/lanDeMentira.ts`) ganhou o `antesDeAbrir`, opcional.
- `dados-3d-desempate-na-arena.spec.ts`: depois que a caixa do desempate sai, o 'dado' tocou uma vez.
- Vermelho (`vermelhos/Correcoes2-som-dado-duas-vezes-mutacao.log`): uma mutação toca o 'dado' de novo no revelar, no `tocarTeste3D.ts` e no `aoRevelar` do `DesempateDoMestre.tsx`. Ela é ~0,8 s depois do 1º toque, fora dos 150 ms em que o som não repete (dois toques no mesmo quadro seriam engolidos e não provariam nada). As duas jornadas caíram: "o mestre: o teste 'selo' toca o 'dado' uma vez, Expected: 1, Received: 2" e "o desempate toca o 'dado' uma vez, Expected: 1, Received: 2". Os dois arquivos voltaram com `git checkout HEAD --`, e o Vite foi reiniciado (sem watch, ele serviria a mutação).

**Provas**:
- A corrida das 15 juntas, 3 vezes seguidas com o conserto e o som: **15 de 15, 3 de 3** (4,3 min, 4,8 min e 4,3 min; `corrida-15-1.log` a `corrida-15-3.log`). São a C1 (1), a jornada dos dados 3D (5), a C2 no mapa (1), `task-jornada-dado-na-sala` (6) e `task-sons-do-mestre` (2). A árvore tinha, sem commit, o trabalho de outra frente no motor (a decisão do 'Esquivar').
- O site, `dados-3d-teste-no-site`, que também usa o `verOTeste`: 1 de 1 (Vite do site na porta 1764, `site.log`).
- Limpeza: Vite 1763 e 1764 derrubados, `.vite-1763` e `.vite-lobby-1764` apagados. Os dois PNG modificados da árvore (`puzzle-giro-04.png`, de 28/11, e `task4-e2e-evidencia.png`, de 24/10) são de antes destas corridas e não são meus: ficaram como estavam.
- Guarda: o `git diff 9c8a599fa..HEAD` do `lutaAutomatica.igual.test.ts` e o diff da árvore deram 0 linhas. `VERSAO_DA_MECANICA` segue 16 e `VERSAO_DO_MOTOR_DA_LUTA` segue 4.
- tsc com a trava e NODE_OPTIONS=6656. A trava ficou com outras frentes de 23:57 a 00:25, e esperei 120 s entre as tentativas, sem apagar trava alheia. Das 00:25 às 00:29, com 8,1 GB livres: `-p .`, `-p tsconfig.e2e.json` e `-p ../lobby/nuvem/tsconfig.json` deram saída vazia e EXIT 0 (`tsc-app.log`, `tsc-e2e.log`, `tsc-nuvem.log`, `tsc-resumo-2.log`). O e2e foi para o commit 6e6f917b6 antes do tsc, enquanto a trava estava ocupada; o tsc veio limpo depois.

O que sobra, com dono e motivo:
- A disputa resistida contando como 'Esquivar' no motor (`nucleo.ts`): fora desta etapa por ordem. Não toquei no motor. O registro da decisão do dono é da outra frente (Fechamento das correções, item 2).
- Na tela do jogador da LAN, o som do combate só toca depois do 1º gesto depois de entrar. É o desenho do destravar do áudio, e não é dos dados 3D. Dono: o dono, se quiser o som desde o Entrar.
- O modo curto também vale fora da vez do robô: a zona com 2 alvos põe o Lento dos dois na fila, e o veredito fica ~0,5 s. É a D-8 como está escrita. Dono: o dono, se achar curto.
- O print de layout da zona (`C2-02`), só com `LAB_PRINTS`, sai depois do assentar e pode perder a caixa no modo curto. Não rodei com prints.
