# Água Alta/Baixa, cachoeira, canal, lago parado e cisterna: plano técnico

Pedido do dono de 08/12/2026 (literal no PEDIDOS.md, commits a30078b1d e 180ea5c54). Este plano foi escrito por um arquiteto-solucoes que só leu o código, sem editar e sem rodar nada. Foi registrado em 08/12, com as três frentes do esgoto ainda abertas. Os números de linha valem para esse momento. Confira cada um de novo antes de construir.

## Decisões do dono

- **Nível Alta/Baixa por água**, que se troca rápido: "vou envolver isso com algumas válvulas". Na Alta, a água cobre a ponte e os degraus e o jogador não passa por cima. Na Baixa, a ponte aparece e dá para passar.
- **Cachoeira automática:** quando um rio, lago ou mar encosta no abismo, a água cai pela beira sozinha.
- **Canal:** o rio ganha a opção "Margem: Natural | Pedra".
- **Cisterna:** opção "Seca | Com água".
- **Lago parado:** opção "Parada".
- **Alavanca:** o pino Alavanca também pode ser ligado a uma água, e ao ser puxado troca o nível dela. A troca em 1 clique e essa ligação foram decisão do Claude, seguindo a resposta do dono.

## 1. Dados

- **Campos novos em `Agua`** (`types/map.ts` ~2719). Todos opcionais, gravados só quando fogem do padrão:

  | Campo | Valor gravado | Ausente = | Onde vale |
  |---|---|---|---|
  | `nivel` | `'alta'` | Baixa | toda água |
  | `beira` | `'pedra'` | Natural | só rio |
  | `parada` | `true` | correndo | só lago |

  O nome `beira` foi escolhido para não confundir com `CorpoDoCampo.margem` (`campo.ts:62`).
- **Pino:** ganha `Pin.aguaLigada?: string`, ao lado de `portaLigada` (`map.ts:1311`).
- **Onde o campo novo precisa entrar:** `serializeMap` (`mapFile.ts:172`) grava o que estiver na memória. Quem filtra campo por campo são três lugares, e os três precisam conhecer os campos novos:
  - `lerAgua` (`dados.ts:190-225`);
  - `semCamposVazios` (`dados.ts:126-142`); sem isso, `mudarAgua` apaga o nível no primeiro clique;
  - a leitura do pino (`mapFile.ts:382/398/1147`, `readPinLeverDoor` em `lever.ts:54`).
- **O que a 0.6.30 faz com esses campos:** ignora `nivel`, `beira` e `parada`. A Alta aparece como Baixa, o canal como rio comum, e a alavanca ligada à água fica solta. Se o mestre gravar na 0.6.30, esses campos se perdem. Na regra o efeito coincide, porque a 0.6.30 ainda barra a ponte, como a Alta faria.
- **Guarda contra perder dado:** gravar `MapData.versaoDoFormato` só quando o mapa usa um campo novo. Ao ler um número maior que o conhecido, o app mostra o aviso "gravado por versão mais nova", sem bloquear a abertura. O molde é `acervoDeItens.ts:61/124`. Essa guarda só protege a partir da 0.6.31.

## 2. Rede

Não é preciso mudar `net/protocol.ts`, que está sujo de outra sessão.

- O `diffMap` (`viewPatch.ts:383`) já manda a água que mudou.
- Basta copiar `nivel`, `beira` e `parada` em `aguaParaJogador` (`recorte.ts:300-311`).
- `aguaLigada` nunca vai para o jogador, porque `pinForPlayer` (`fogFilter.ts:6407`) só copia os campos que lista.
- A alavanca continua respondendo `'pulled'` (puxada) ou `'stuck'` (sem nada ligado).

## 3. Regra

- Em `aguaQueBarra` (`regra.ts`), as pontes passam a ser contadas por água: se a água está em Alta, nenhuma ponte vale; em Baixa, valem as pontes.
- `degrausParaOCanal` entra em `CAMINHOS_SOBRE_A_AGUA`.
- O host decide, em `moveValidation.ts:481`. O jogador só escolhe a frase de recusa (`playerConnection.ts:4906`).
- A ficha que está em cima da ponte quando a água sobe consegue sair, pela regra de hoje: quem está dentro da água sai.

## 4. Alavanca ligada à água

- **Onde mexer:**
  - `lever.ts:26-47`: `aguaLigadaDe`, e `pullLever` passa a trocar o nível;
  - o painel `PinLeverControls` (`PinControls.tsx:162`, `App.tsx:3162`): uma lista "Liga a" com as portas e depois as águas;
  - o host: `applyAgua` em `hostSession.ts:6740-6760` e `hostBridge.ts:3638/3684`, mais `playerChanges.ts:213`.
- **O que o jogador vê:** o mesmo cartão de "puxada" de hoje e, em seguida, o patch com a água no novo nível.
- **Limite:** o mesmo `withinDoorLimit` da porta, para ninguém ficar puxando sem parar.

## 5. Cachoeira

- **Onde a água toca o abismo:** módulo puro `lib/agua/cachoeira.ts`.
  - Percorre a boca do abismo (`abismosDoMapa`, `abismoPintado.ts:465`, que já vem cortada pela parede) em passos de 0,25 casa.
  - Em cada passo, testa se o ponto está na água. No mestre usa `pontoNaAgua`; no jogador, `pontoNoRecorte`. Assim o jogador não vê cachoeira de água que ele não conhece.
  - Filtra antes pela caixa de cada abismo (`caixaDoAbismo`, `abismo.ts:139`) e guarda o resultado por chave.
- **Desenho:** `pixi/cachoeiraDoMapa.ts`, uma Mesh só, no `relevoContainer`, logo acima do abismo (`PixiCanvas.tsx:1312`, `ordem.ts:83-84`).
  - Na beira de cima, a água desce pela parede até `profundidadeDoAbismo` (`abismo.ts:232`).
  - Na beira de baixo, aparece só a espuma.
  - Anima a 30 quadros por segundo. Fica parada com "menos movimento" ou com os efeitos desligados.
  - A lava fica fora desta leva.
- **Custo:** a conta roda em tarefas com espera, um corpo por vez. Meta: com 20 águas e 20 abismos, menos de 50 ms por tarefa, nenhuma tarefa de 200 ms ou mais, e o p95 do quadro sem piora.

## 6. Canal com margem de pedra

- `entorno.ts` não muda.
- `corpoDaAgua` (`corpos.ts:63-73`) passa a informação `beiraDePedra` para o campo.
- Em `campo.ts`, o rio de pedra fica sem a faixa molhada de fora e fundo até a beira.
- `beira` entra na chave do corpo (`corpos.ts:128-135`).
- Um renderer novo, `pixi/beiraDePedra.ts`, desenha o meio-fio de blocos no estilo Meio-Termo, cobrindo o corte seco da água.

## 7. Lago parado

- Em `campo.ts:468-479`, `f4.a` vale 255 na água parada. Esse canal está livre: o shader não lê esse alpha.
- No shader (`aguaDoMapa.ts:210`), o tempo usado passa a ser `t * (1 - f4.a)`.
- `anda()` (`aguaDoMapa.ts:606`) fica falso quando todas as águas na tela estão paradas.
- `camadaParada` não serve para isto: ela é a água que o jogador só lembra.

## 8. Cisterna

Fica só como desenho: `mobiliaForma: 'seca'`, e o ausente é "com água", que é o que `cisterna.ts` já desenha. Ela não vira uma água de verdade, pela regra "uma coisa, um lugar".

## 9. Fatias

| Fatia | O que é | Pronto quando | Testes |
|---|---|---|---|
| F0 | Esperar o commit da ponte e do esgoto | `regra.ts` sem filtro provisório; `dados.ts` e `map.ts` limpos | — |
| F1 Dados | `map.ts`, `dados.ts`, `recorte.ts:300`, `mapFile.ts`, a guarda | ler, gravar e ler de novo mantém os campos; o recorte leva `nivel` e nunca `aguaLigada` | 2 |
| F2 Regra | `regra.ts` | a Alta barra a ponte e os degraus; a Baixa deixa passar | 2 |
| F3 Um clique | `AguaControls.tsx` e "Subir/Baixar a água" em `CabecaDaSelecao.tsx` | 1 clique troca e 1 Ctrl+Z desfaz | 1 |
| F4 Alavanca | `lever.ts`, `PinControls.tsx`, `App.tsx`, `hostSession.ts`, `hostBridge.ts`, `playerChanges.ts` | o jogador puxa e o nível troca; sem nada ligado, responde `stuck` | 2 |
| F5 Ponte coberta | `submersaNaAgua(prop, aguas)` e a silhueta da ponte e dos degraus no tom da água | na Alta, a ponte aparece coberta para o mestre e para o jogador | 1 + prints |
| F6 Parada | `campo.ts`, `aguaDoMapa.ts` | o lago parado não pede quadro; o rio ao lado continua correndo | 1 |
| F7 Canal | `corpos.ts`, `campo.ts`, `pixi/beiraDePedra.ts` | rio de pedra com meio-fio e sem margem molhada | 1 + print |
| F8 Cachoeira | `lib/agua/cachoeira.ts`, `pixi/cachoeiraDoMapa.ts`, `PixiCanvas.tsx`, `PlayerView.tsx` | a beira certa aparece; o recorte não vaza; a meta de tempo é cumprida | 2 + desempenho |
| F9 Cisterna | mobília + `cisterna.ts` | Seca e Com água no painel; a 0.6.30 abre sem quebrar | 1 |
| F10 Jornada | estender `e2e/task-jornada-ponte-sobre-a-agua.spec.ts` | só cliques: Subir, jogador barrado, Baixar, jogador passa, a alavanca troca. Vista vermelha antes | jornada |

**Quem pode correr junto:**
- Depois da F1, três frentes podem correr em paralelo: F2; F3 e F4 com um dono só, porque as duas mexem em `App.tsx`, que está sujo; e F5.
- F6, F7 e F8 ficam com um dono só, em sequência, porque mexem nos mesmos arquivos (`campo.ts`, `aguaDoMapa.ts`, `PixiCanvas.tsx`).
- F9 é independente.
- F10 vem por último.

## 9b. Pedidos que entraram depois (08/12)

- **Círculo de água.** O dono disse, literalmente: "deveria ter como fazer um circulol com agua, facil". Escolheu as duas formas:
  - **Anel de rio:** a forma "Círculo" no Rio. Arrastando do centro para fora nasce um canal redondo fechado, e a correnteza dá a volta.
  - **Lago redondo:** a forma "Círculo" no Lago e no Mar. Arrastando nasce uma água redonda cheia. Com Shift sai redondo perfeito; sem Shift, oval.
- **Rio reto com Ctrl.** O dono disse, literalmente: "Apertar control faz o rio vir em linha reta." Hoje nenhum modificador endireita o traço da água.
- **Sujeira boiando na Água de esgoto.** Não entrou no d52e3a76f/88a3080d8. O shader é um só para todas as águas e só recebe a cor base de cada uma. Para entrar, a água de esgoto precisa de um canal próprio no campo. Ver a seção 7: o `f4.a` fica para "Parada", então este detalhe precisa de outro canal, ou de uma marca na cor pronta que o processador leia.

## 9c. Donos da construção

Decisão do Claude em 08/12: o sistema é acoplado, então tem dois donos.

- **W1, lógica e painéis** (programador-frontend), pode começar já:
  - F1, que inclui o campo do anel de rio fechado;
  - F2, F3, F4;
  - a forma Círculo no painel e o gesto de desenhar no `PixiCanvas`, para lago, mar e rio;
  - o Ctrl que endireita o rio;
  - por último, F10.
- **W2, desenho** (designer-opus), só depois de o dono aprovar o protótipo:
  - F5, F6, F7, F8;
  - o anel de rio no campo, para a correnteza dar a volta;
  - a sujeira do esgoto;
  - F9.
- **Regra de convivência:** os dois só fazem commit de `PixiCanvas.tsx` quando o `git diff` desse arquivo mostrar apenas as próprias mudanças.

## 10. Perguntas abertas

Cada uma traz a recomendação do arquiteto; o dono ainda não respondeu.

1. A água **sem** "Barra a passagem", quando está em Alta, deve barrar a ponte? Recomendação: não. Nesse caso a Alta só cobre a ponte no desenho, e o painel avisa isso.
2. A troca de nível: na hora ou com animação de 1 a 2 segundos? Recomendação: na hora agora; a animação vira pedido separado, com protótipo próprio.
3. A válvula enche ou esvazia a cisterna? Recomendação: não. A cisterna fica só como desenho.

**Decisão do Claude (08/12):** para a construção começar, as três perguntas seguem a recomendação. Elas vão de novo ao dono junto com o protótipo. Se ele mudar alguma, é só refazer a fatia correspondente.

## 11. Aprovação do dono (08/12)

O dono viu o protótipo (9805fb491) e respondeu: "O que decidir faça o recomendado, saiva que eu gostei muito". Ficou assim:

- **Visual do protótipo:** aprovado.
- **Troca de nível:** animada, em 1,2 s, como no protótipo. Isto substitui a pergunta 2 da seção 10.
- **Alta em água sem "Barra a passagem":** a ponte fica coberta só no desenho; ninguém é barrado.
- **Cisterna:** Seca | Com água no painel, e a válvula não mexe nela. A água fica mais alta e sem brilho, como no protótipo; o `cisterna.ts` muda para isso.
- **Lago parado:** sem ondinha e sem brilho, só a cor funda escurecendo na beira, como no protótipo. Congelar o tempo, como dizia a seção 7, não basta.
- **Alavanca ligada à água:** o jogador também pode puxar.
