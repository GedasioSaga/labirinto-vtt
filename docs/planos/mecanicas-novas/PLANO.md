# Mecânicas novas: as 7 ideias aceitas em 14/12/2026

Pedido do dono em `PEDIDOS.md`, entradas "Ideias novas aceitas" (21:12) e "Mais 3 ideias aceitas" (21:27), literal lá. Plano escrito em 14/12/2026 às 21:46. A volta 1 do conselho foi aplicada na mesma noite, junto da resposta do dono das 22:02 ("Começar já as 3 primeiras mecânicas").

Ordem dele para as 7:
- **Plano no conselho**, com no máximo 2 voltas.
- **Construção depois da rotina, uma por vez, salvo ordem dele.** A exceção veio às 22:02: cartaz, cronômetro e bueiro começam já.

O método é o de `docs/planos/imersao/PLANO.md`: levantar, desenhar o contrato, construir, conselho e o "antes de publicar".

A comporta (`PEDIDOS.md`, 19:39) é o molde de mecânica de mundo:
- a regra pura em `lib/agua/comporta.ts`;
- o seco que anda em `lib/agua/secaDoRio.ts`;
- o desenho em `pixi/aguaDoMapa.ts`;
- só o efeito no recorte do jogador (`RecorteDaAgua.seco`).

## Regras que valem para as 7

- **Campo novo é opcional.** Mapa antigo abre igual, sem migração. Quando o app antigo perderia o campo ao gravar, sobe a `versaoDoFormato` (`lib/versaoDoFormato.ts`), e ele avisa.
- **Nada embutido.** Cada efeito liga, desliga e tem valor. O clique do mestre vence o automático.
- **O jogador só recebe o que a ficha dele vê.** Nunca vai:
  - sala secreta não revelada, zona oculta, outra cena ou piso em que ele não está;
  - id do mestre ou nome que o mestre deu.
- **A regra é pura.** Ela mora em `client/src/regras/` (quando o mestre e o jogador calculam igual) ou em `lib/<assunto>/`. Sem React, Pixi, rede nem store.
- **Tela sem rede.** `components/` e `screens/` nunca importam `net/` (o muro `tela-sem-rede` da guarda). O valor vem da fachada do assunto em `client/src/servicos/`, e o tipo, de `client/src/tipos/rede.ts`.
- **Teto de 1.000 linhas.** Estes arquivos já estão perto: `player/vista/montarCena.ts` (992), `pixi/drawAmbiente.ts` (901), `net/hostBridge.ts` (882) e `pixi/aguaDoMapa.ts` (775). Nada novo entra dentro deles. O código novo vai num módulo próprio, e eles só ganham a chamada.
- **Testes.** Durante a construção, só `tsc`. Os testes abaixo são do "antes de publicar" ou de quando o dono pedir, com no máximo 2 por situação.
  - Animação usa as camadas de `~/.claude/rules/teste-de-jogos.md`: gráfico do estado a cada 0,1 s, folha de contato de 12 a 16 quadros, p95 do quadro ≤ 17 ms e nenhuma tarefa ≥ 200 ms.
  - Antes de lançar, 1 jornada só de cliques.
  - Mecânica que grava dado do grupo entra no teste da campanha inteira.
- **Desempenho.** Toda camada nova é medida com a rotina ligada. Se o p95 passar de 17 ms, ela nasce desligada por padrão, e o dono recebe o número.
- **Movimento e cor que incomodam.** Tremor, pulso e balanço têm teto de velocidade, desligam na tela de cada jogador e obedecem `prefers-reduced-motion`.
- **Animação de ambiente** termina em até 5 s.
- **Balanceador:** só entra o que mexe na luta (dano da chuva de fogo, dano de poça). Esses efeitos nascem desligados.
- **Na mesma tarefa:**
  - atualizar o `CLAUDE.md` da pasta;
  - se a fonte tiver diagrama, atualizar o diagrama e a linha dele no `docs/diagrams/INDEX.md`.

## Passo 0: abrir espaço no `player/vista/montarCena.ts` (P)

O arquivo tem 992 linhas. Poças, rastros, plataforma, chuva de fogo e inundação ganham camada na tela do jogador, e com elas ele passaria do teto.
1. Antes da primeira dessas mecânicas, escrever um teste de caracterização da área.
2. Mover para `player/vista/camadasDeEfeito.ts` as camadas de efeito que não são da rotina: o gás (`gasNaCena.ts`) e as vizinhas. As próximas camadas se registram ali.
3. Deixar `genteNaCena` onde está até o R0 fechar.
4. No fim, rodar o `tsc`, o teste da área e a guarda.

## 1. Rastros (M; G se a gente de fundo também deixar)

- **Já existe:** nenhum rastro. Perto disso:
  - a vida em proporção (`lib/vidaDaFicha.ts:205`) e a condição `caido` (`types/mapa/fichas.ts:45`);
  - o passo do jogador (`net/sessao/movimentoNaSessao.ts`);
  - o molde de estado vivo que vai na tela: a `vida` (`net/vidaNoHost.ts`).
- **Dado gravado:**
  - `MapData.rastros?: { ligado, duracaoMin (1-120, padrão 20), pegadas?, sangue?: { limiarDaVida 0-100, padrão 30 }, arrasto?, quem: 'jogadores' | 'todos' }`;
  - `Token.semRastro?: true`.
- **As marcas:**
  - são estado vivo (`stores/rastrosStore.ts`) e nunca vão ao arquivo. DECISÃO DO CLAUDE: rastro dura minutos de jogo; fechou o app, sumiu;
  - a marca é `{ x, y, ang, tipo: 'pegada' | 'sangue' | 'arrasto' | 'molhada', nasceu, piso, fichaId }`;
  - uma por casa a cada passagem e 600 por cena; a mais velha sai primeiro;
  - o sangue sai da ficha com vida abaixo do limiar, e o arrasto, da ficha `caido` que é movida.
- **Rede:** vai só a marca em casa que a ficha vê agora, com a idade e sem `fichaId` (`lib/nevoa/rastrosParaJogador.ts`).
  - Ela vai no caminho da tela, como a `vida`. Como a tela muda a cada passo, o campo novo leva o aviso em `LeituraDoPatch` (`net/viewPatch.ts`).
  - Nunca vai: marca em sala secreta, zona oculta, outro piso ou outra cena, nem de quem é.
- **Onde mora:**
  - regra pura em `lib/rastros/`: `marcarPasso` e `rastrosQueValem(rastros, agora, opcoes)`, com o desbotar;
  - desenho em `pixi/rastrosDoMapa.ts`, um só para o mestre e o jogador, com faixa nova em `lib/camadas/ordem.ts`;
  - tela: seção "Rastros" no painel da cena, ao lado do Ambiente.
- **Opções:** cada tipo liga e desliga; a duração; quem deixa.
- **O mestre faz:**
  - painel da cena → Rastros → liga e escolhe os tipos;
  - "Limpar rastros";
  - clique direito na ficha → "Não deixa rastro".
- **Testes:**
  - regra (2): a marca some no tempo; o teto de 600 tira a mais velha;
  - recorte (2): marca em sala secreta não sai; nenhuma leva `fichaId`;
  - desempenho: p95 ≤ 17 ms com 600 marcas e a rotina ligada.
- **Dependências:**
  - depois do R0 da rotina, porque divide o caminho da tela (`net/sessao/recorteNaSessao.ts`, `net/telaEnviadaNoHost.ts`, `net/viewPatch.ts`);
  - a pegada molhada usa as poças (6b); sem elas, o tipo fica escondido;
  - rastro de ficha com vida e de figurante é um segundo passo, porque lê o `stores/vidaStore.ts`.

## 2. O corpo na tela (M)

- **Já existe:**
  - a jogadora recebe da própria ficha a vida em proporção (`barraVistaPeloJogador`, `lib/vidaDaFicha.ts:205`, só com a ficha do sistema ligada) e as condições (`lib/nevoa/fichasParaJogador.ts:182-190`);
  - `TokenCondition` tem `envenenado` e não tem bêbado (`types/mapa/fichas.ts:45`);
  - as condições do mestre moram em `lib/condicoesProprias.ts`, com o editor em `components/condicoes/editor/EditorPuroDaCondicao.tsx`;
  - o movimento reduzido do jogador mora em `player/puzzle/movimento.ts`;
  - o impacto na tela (ideia 17, bloco C3) ainda não existe.
- **Dado gravado:**
  - `Adventure.corpoNaTela?: { vidaBaixa?: { ligado, limiar 5-50 (padrão 25), forca 0-100 }, veneno?: { ligado, forca }, bebado?: { ligado, forca } }`;
  - na condição do mestre, a peça `efeitoNaTela?: 'vidaBaixa' | 'veneno' | 'balanco'`. O `envenenado` vale `veneno` de fábrica;
  - `lib/condicoes/catalogo.ts` ganha a condição pronta "Bêbado", com balanço.
- **Rede:**
  - vai só a configuração (3 chaves e números) no snapshot;
  - a página calcula o efeito com o que já recebe da PRÓPRIA ficha;
  - nunca vai a vida nem a condição de outra ficha (a regra de hoje).
- **Onde mora:**
  - regra pura em `regras/corpoNaTela.ts`: `efeitosDoCorpo(ficha, opcoes)` devolve pulso, verde e balanço, de 0 a 1. A "Visão de jogador" usa a mesma regra;
  - cor e tremor numa camada de DOM sobre o canvas (`player/pagina/corpoNaTela.tsx`);
  - o balanço na câmera do jogador (`player/vista/cameraDaCena.ts`). Nunca como CSS no canvas: isso tira o clique do lugar.
- **Opções:**
  - cada efeito liga e desliga, com a força;
  - teto: 1 pulso por segundo e 2 px de tremor a 1x;
  - a jogadora desliga na própria tela;
  - com movimento reduzido, fica só a cor.
- **O mestre faz:**
  - Opções da campanha → "O corpo na tela": 3 linhas, cada uma com chave, força e prévia;
  - no editor da condição, "Efeito na tela".
- **Testes:**
  - regra (2): o limiar da vida; a condição do mestre com efeito;
  - animação: gráfico do pulso e do balanço a 0,1 s, folha de contato, p95 ≤ 17 ms com os 3 ligados;
  - jornada: o mestre põe "Envenenado", e a tela da jogadora fica verde.
- **Dependências:**
  - nenhuma;
  - DECISÃO DO CLAUDE: a camada nasce em `player/efeitosDaTela/`, e o C3 a reaproveita;
  - sem ficha do sistema não há vida, e a vida baixa não acende; o painel diz isso.

## 3. Elevadores, plataformas e escada de bueiro (G: 3a bueiro P, 3b plataforma G, 3c cabine animada M)

- **Já existe:**
  - pisos na mesma cena: `Stair.levaAoPiso` e a transição da escada (`types/mapa/escadas.ts:48` e `:53`), com a troca no mesmo ponto (`lib/pisos.ts:329` e `:356`);
  - a cabine entre cenas (`lib/cabine.ts`, mora na aventura), desenhada pela peça `elevadorAntigo` (`lib/mobilia/pecasNovas.ts:672`). A transição do pino fica em `types/mapa/pinos.ts:291`;
  - as peças `bueiro` (`:585`), `alcapao` e `escadaDeMao` (`:5035`), que só desenham;
  - não existe a peça `escadaDeMarinheiro`. A mais perto é a `escadaDeMao`. A transição `animacoes/transicao/_escadaEnferrujada.ts` desenha uma escada de marinheiro.
- **3a. Escada de bueiro:**
  - dado: `Stair.feitio?: 'bueiro'`, com o `shape` em `'straight'`. O app antigo desenha uma escada reta e não perde nada;
  - desenho em `pixi/escadaDeBueiro.ts` (o `drawStairs.ts` já tem 509 linhas): a boca redonda com aro e a escada de madeira descendo; embaixo, a escada subindo para a luz. A regra é a de hoje;
  - segredo: bueiro em sala secreta não vai ao jogador, igual à escada de hoje (`PlayerSecret` e a camada oculta);
  - opção: o feitio liga e desliga por escada, e desligado volta a escada de sempre;
  - o mestre faz: no painel da escada, "Feitio: bueiro";
  - testes (2): na leitura, o mapa antigo abre com a escada reta; no recorte, o bueiro em sala secreta não sai.
- **3b. Plataforma (o elevador dentro da mesma cena):**
  - dado: `MapData.plataformas?`, em `types/mapa/plataformas.ts`: `{ id, x, y, largura, altura, rotacao?, paradas: number[] (2 ou mais), atual, segundos (1-5, padrão 3), aparencia: 'madeira' | 'metal' | 'gaiola', jogadorChama?: true }`, com `PlayerSecret` e `NaCamada`. A viagem em curso é estado da sessão;
  - regra pura em `regras/plataforma.ts`: `quemVaiJunto` (as fichas com o centro em cima) e `vaoQueBarra` (sem a plataforma no piso, a área é poço e barra a passagem, no molde de `aguaQueBarra`);
  - animação de até 5 s: ao descer, a plataforma e as fichas encolhem e escurecem, a sombra cresce e o vão aparece; no piso de chegada, o contrário;
  - opções: o tempo da viagem (1 a 5 s), a aparência e "O jogador pode chamar" (liga e desliga).
- **3c. Animação da cabine subindo e descendo entre cenas** (pedido das 22:02, logo depois do bueiro):
  - segue o molde das transições `escada-enferrujada` e `escada-enferrujada-descendo`: uma cena comum `animacoes/transicao/_cabine.ts`, mais `cabine-subindo.ts`/`.json` e `cabine-descendo.ts`/`.json`;
  - o mestre escolhe a transição no pino da parada (`types/mapa/pinos.ts:291`);
  - sai pelo pacote assinado (`scripts/pacote-animacoes.cjs`), depois do protótipo aprovado pelo dono;
  - testes: o de cada escada (`escada-enferrujada.test.ts`), mais o gráfico e a folha de contato.
- **Rede:**
  - vai a plataforma do piso dele quando a área está na visão, com "sobe" ou "desce";
  - nunca vão as paradas, o piso que ele não conhece nem a plataforma `secret`;
  - a cabine anda como hoje, e a transição já é escolhida no pino.
- **O mestre faz:**
  - ferramenta "Plataforma": arrasta o retângulo;
  - no painel: as paradas, o tempo, a aparência e "Subir"/"Descer";
  - com "O jogador pode chamar" ligado, o pedido segue o molde da porta pedida (`net/ponte/portasEEsconderijosNaPonte.ts`).
- **Testes da 3b:**
  - regra (2): quem vai junto; o vão barra;
  - recorte (1): as paradas não saem;
  - animação: gráfico das alturas, folha de contato, p95 ≤ 17 ms;
  - jornada com o mestre e a jogadora.
- **Dependências:**
  - a 3a e a 3c não tocam a rotina;
  - a 3b vem depois do R0, porque o vão também barra a ficha com vida (`lib/vida/sala.ts`).

## 4. Cartaz de procurado (P)

- **Já existe:**
  - os documentos: os papéis em `PAPEIS_DO_DOCUMENTO` (`documentos/tipos.ts:28`), a imagem por `midia:<id>` (`:113`), o papel no chão (`documentos/noMapa.ts`), a lista branca ao jogador (`documentos/resolver.ts`) e o desenho (`documentos/Papel.tsx`, 519 linhas);
  - a peça de mapa `cartazDeProcurado` (`texturas/meioTermo/moveis/cartazDeProcurado.ts`), um desenho genérico que não muda.
- **Dado gravado:**
  - papel novo `'cartaz'`, mais `Documento.cartaz?: { valor (até 16 dígitos, mostrado com ponto), cor (do papel, #rrggbb), nome? (até 40, opcional), moeda?, tinta?, titulo? (padrão "PROCURADO"), rodape? (padrão "VIVO OU MORTO") }`. A imagem usa o `imagemDoPapel` de hoje;
  - `VERSAO_DO_DOCUMENTO` passa a 3. O app antigo lê o papel torto como `alfinete` (`PAPEL_PADRAO`, `:31`). O documento mora na biblioteca do app, fora da campanha.
- **Desenho próprio:**
  - moldura, faixa do título, retrato com borda, o nome (se houver) e o valor, em fonte do sistema;
  - sem emblema, sem símbolo de moeda e sem texto da obra citada;
  - o aviso de direito autoral já foi dado e não se repete.
- **Rede:** o caminho do documento de hoje.
  - O `resolver.ts` põe os campos do cartaz na lista branca.
  - A imagem é liberada por conexão, como as outras mídias.
  - Nunca vão `dicaDe` nem os trechos do mestre (como hoje).
- **Onde mora:**
  - `documentos/cartaz/`: `Cartaz.tsx`, `cartaz.css` e `lerCartaz`;
  - a seção do editor fica em `components/documentos/FichaDoDocumento.tsx` e aparece quando o papel é cartaz.
- **O mestre faz:** Documentos → "Novo cartaz".
  - A primeira tela tem só imagem (arrasta ou cola), valor e cor (6 prontas ou livre), com a prévia ao vivo.
  - O nome é opcional.
  - Depois vêm "Dar ao grupo" ou "Pôr no mapa" (os botões de hoje).
- **Opções**, em "Mais opções", cada uma liga e desliga: nome, título, rodapé, moeda e desgaste (o desgaste do papel já existe).
- **Fora da 1ª entrega:** "Salvar como imagem".
- **Testes:**
  - leitor (1): o cartaz torto abre sem quebrar;
  - resolver (1): o jogador recebe só os campos da lista;
  - jornada: criar só com imagem, valor e cor, e dar ao grupo;
  - 3 prints de layout, a 1280 px.
- **Dependências:** nenhuma. Só mexe em `documentos/` e `components/documentos/`.

## 5. Contagem regressiva (M)

- **Já existe:**
  - avisos do mestre à cena: o alarme (`sceneAlarm`) e o abalo (`net/sessao/avisosDoMestreNaSessao.ts:57` e `:243`, mensagem em `net/protocolo/mensagensDoMestre.ts:264`, leitor em `player/conexao/despachoDosPinos.ts:126`);
  - a faixa do alarme no jogador: `player/PlayerAlarmBanner.tsx`;
  - os sons ao vivo (`net/ponte/sonsAoVivoNaPonte.ts`), a alavanca (`lib/lever.ts`) e o estado do mundo (`lib/estadoDoMundo.ts`);
  - não existe cronômetro.
- **Dado gravado:** estado da sessão, não do mapa.
  - `Cronometro { id, rotulo (até 40), totalMs, restanteMs, rodando, cena | 'todas', aoZerar: Acao[] }`, no máximo 3 ao mesmo tempo.
  - Ao fechar o app, vai pausado para a mesa (`adventure.json`, chave `mesa`, `lib/mesaNoArquivo.ts`) e volta pausado.
  - As ações ao zerar ligam uma a uma: mostrar uma frase; tocar um som da aba Sons; tremer a tela (abalo, com força); acionar uma alavanca ou um estado do mundo; pausar a cena; começar a inundação de uma sala (depois da 6a).
- **Rede:** um par novo, `net/cronometroNoHost.ts` + `net/protocoloDoCronometro.ts`.
  - A mensagem `cronometro` (`{ id, rotulo, restanteMs, rodando, estilo }`) sai a cada mudança e a cada 10 s. A página conta sozinha a partir do recebimento, sem relógio comum.
  - Vai só a quem está na cena do cronômetro, ou a todos se ela for `'todas'`.
  - Nunca vão as ações ao zerar, a cena-alvo nem a alavanca. Ao zerar, o jogador recebe só o que perceberia: a frase, o som, o tremor.
  - A mensagem nova ganha um parágrafo em `net/protocolo/versaoDoProtocolo.ts`. A página antiga ignora o tipo.
- **Onde mora:**
  - regra pura em `lib/cronometro.ts`: o restante, se zerou e as ações devidas; quem dispara é o mestre;
  - estado em `stores/cronometroStore.ts`;
  - tela do mestre em `components/painelDaSala/Cronometro.tsx`, com atalho no topo. Ela lê só da fachada `servicos/cronometro.ts` (os valores) e de `tipos/rede.ts` (os tipos), nunca de `net/` (o muro `tela-sem-rede`);
  - tela do jogador em `player/pagina/Cronometro.tsx`.
- **Opções:** o estilo (digital ou ampulheta); o tique nos últimos 10 s (liga e volume); o pulso vermelho no fim (liga); quem vê (a cena ou todos); cada ação.
- **O mestre faz:**
  - "Cronômetro" → tempo (mm:ss), rótulo, quem vê e "Ao zerar" (marca as ações) → Começar;
  - durante a contagem: Pausar, +30 s, −30 s e Parar;
  - zerou e ele quer segurar: "Segurar" cancela as ações.
- **Testes:**
  - regra (2): zera na hora certa com pausa; ação desligada não dispara;
  - rede (2): jogador de outra cena não recebe; nenhuma ação vai no fio;
  - a guarda passa o muro `tela-sem-rede`;
  - jornada por cliques e teste da campanha, porque grava na mesa.
- **Dependências:** nenhuma. A ação "inundar" entra quando a 6a existir.

## 6. Sala que inunda e poças (G: 6a inundação G, 6b poças M)

- **Já existe:**
  - água com nível Baixa/Alta e "Barra a passagem" (`types/mapa/chaoEAgua.ts:161` e `:183`), com a regra em `aguaQueBarra` (`lib/agua/regra.ts:92`) e a do recorte (`:145`);
  - a troca de nível animada (`lib/agua/trocaDeNivel.ts:18`) e a frente que anda da comporta (`lib/agua/secaDoRio.ts:168`);
  - o perigo de água sala a sala pelas portas abertas (`MapData.perigos`, `lib/perigo.ts:119`). O jogador recebe só as salas tomadas que vê (`:195`);
  - a zona de perigo `'agua'` (`types/mapa/regioesEAreas.ts:42`).
- **6a. Inundação:**
  - dado: `Agua.enchente?: { sala, de 0-100, ate 0-100, segundos (10 s a 30 min), limiarLento? (padrão 40), limiarBarra? (padrão 80), ralo?: { x, y }, nivelGuardado? }`, num lago desenhado no contorno da sala;
  - DECISÃO DO CLAUDE: a inundação é um lago preso a uma sala, e não um tipo novo. Ela reaproveita o shader, o recorte e a regra;
  - a água entra pelo ralo ou pela porta, numa frente que anda como a da comporta, e o fundo escurece com o nível;
  - acima do `limiarBarra`, vale a regra de hoje (`barra` com `nivel: 'alta'`). Entre os dois limiares, "anda devagar" (passo dobrado) só vale se o mestre ligar;
  - ao pausar ou fechar, grava-se o nível de agora;
  - opcional, "Transbordar" passa a água para as salas ligadas por porta aberta, pela regra de `lib/perigo.ts`.
- **6b. Poças:** um tipo leve e novo, que não é `Agua`.
  - Dado: `MapData.pocas?`, em `types/mapa/pocas.ts`: `{ id, x, y, raio (0,3 a 3 casas), liquido: 'agua' | 'sangue' | 'oleo' | 'lama' | 'acido' | 'lava', cor?, efeitos?: { molhaPegada?, avisaAoPisar?, dano? } }`, com `NoPiso` e `PlayerSecret`.
  - O desenho é estático e barato (`pixi/pocasDoMapa.ts`).
  - Os efeitos nascem desligados. "Avisa ao pisar" manda à Caixa do mestre que a ficha pisou no óleo, e o mestre decide o teste. "Dano" entra no balanceador.
- **Rede:**
  - a água da sala sai pelo `Agua.recorte` de hoje (só as células conhecidas), com o nível e quanto falta;
  - as poças saem só no que ele conhece, como a neblina pintada, sem id nem efeitos;
  - nunca vão a forma da sala não vista, a sala de origem nem a poça escondida.
- **Onde mora:**
  - a regra em `lib/agua/enchente.ts` (o nível no instante, a frente) e em `regras/pocas.ts` (`pocaEm`);
  - a leitura do arquivo em `lib/doMapFile/`.
- **O mestre faz:**
  - inundação: Sala selecionada → "Água sobe" → tempo, até onde e limiares → Começar, Pausar ou Esvaziar;
  - poça: ferramenta "Poça" (o clique põe, o arrasto muda o raio) e, no painel, o líquido, a cor e os efeitos.
- **Testes:**
  - regra (2): o nível no tempo, com pausa; acima do limiar, barra;
  - recorte (1): a poça escondida não sai;
  - animação da inundação: gráfico do nível, folha de contato, p95 ≤ 17 ms com a comporta e a rotina ligadas;
  - jornada e teste da campanha, porque grava.
- **Dependências:**
  - a 6a só depois da comporta aprovada. Ela mexe em `pixi/aguaDoMapa.ts`, `pixi/agua/shaderDaAgua.ts`, `lib/agua/regra.ts`, `lib/agua/recorte.ts` e `components/AguaControls.tsx`;
  - a 6b tem arquivos próprios, e por isso a poça ganha ferramenta própria, fora do `AguaControls.tsx`.

## 7. Chuva de fogo (M)

A 1ª entrega é só a chuva de fogo, que foi o pedido literal ("8-Chuva de fogo tambem"). Abafar os sons, as poças da chuva, o vento no gás e a chuva que apaga rastros ficam fora: o dono não pediu. Entram só se ele pedir.

- **Já existe:**
  - o Ambiente da cena: `AmbienteDoMapa` (`types/mapa/ambiente.ts:88`), com a chuva, o vento (8 direções e força, `:75`), o relâmpago, as brasas e a fumaça;
  - a regra em `lib/ambiente.ts`: `EFEITOS_DO_AMBIENTE` (`:38`), `vetorDoVento` (`:139`) e `ambienteParaJogador` (`:301`);
  - o desenho em `pixi/drawAmbiente.ts` (901 linhas) e em `pixi/ambiente/shaderDasParticulas.ts`;
  - o abrigo no recorte: `ambienteSeco` e `ambienteCoberto` (`types/map.ts:348` e `:355`).
- **Dado gravado:** `AmbienteDoMapa.chuvaDeFogo?: { ligada, intensidade 0-100, acende?, dano? }`. O app antigo perde o campo ao gravar, então a `versaoDoFormato` sobe.
- **O desenho:**
  - pedras de fogo caindo, com rastro e brilho;
  - faísca no impacto e marca de queimado que some;
  - respeita o abrigo, e o vento que já existe inclina a queda.
- **Os efeitos de jogo:**
  - "Acende" (desligado de fábrica): propõe ao mestre um fogo de perigo no chão aberto, e ele confirma na Caixa;
  - "Dano" (desligado): tira N por turno de quem está a céu aberto e entra no balanceador.
- **Rede:**
  - atravessa como o ambiente de hoje: o mapa inteiro, sem forma;
  - "acende" e "dano" nunca vão;
  - o fogo que nascer vai pelo caminho da zona de perigo.
- **Onde mora:**
  - a regra em `lib/ambiente.ts` (395 linhas);
  - o desenho em `pixi/ambiente/chuvaDeFogo.ts`. O `drawAmbiente.ts` só ganha a chamada.
- **Opções:** liga e desliga, a intensidade, "Acende o chão" e "Dano a céu aberto".
- **O mestre faz:** Ambiente → o efeito novo "Chuva de fogo", com a intensidade e as duas chaves.
- **Testes:**
  - regra (2): nada cai no abrigo; "dano" desligado não tira vida;
  - animação: gráfico, folha de contato e p95 ≤ 17 ms com a chuva de fogo forte e a rotina ligada;
  - som medido (LUFS, pico, cliques), com o aviso de que medir não é ouvir e o `.wav` entregue;
  - jornada.
- **Dependências:** o `drawAmbiente.ts` é da 0.6.41 (atmosfera), ainda não publicada. Só mexer nele depois que ela sair.

## Ordem de construção recomendada

Uma por vez, como o dono mandou, e depois da rotina (R0 fechado e 0.6.42 publicada). A exceção é a Onda A, que **começa já**, pela resposta do dono das 22:02. A suíte da 0.6.41 espera os três itens da Onda A serem commitados.

| # | O quê | Tamanho | Por que nesta posição |
|---|---|---|---|
| 1 | 4. Cartaz de procurado | P | Onda A, já. Só mexe em documentos |
| 2 | 5. Contagem regressiva | M | Onda A, já. Par de rede próprio, fora da tela do jogador |
| 3 | 3a. Escada de bueiro | P | Onda A, já. Um campo na escada e um desenho novo |
| 4 | 3c. Animação da cabine entre cenas | M | Logo depois do bueiro (fila do dono, 22:02). Molde das transições de escada; protótipo antes |
| 5 | Passo 0. Partir o `montarCena.ts` | P | Antes de toda camada nova na tela do jogador |
| 6 | 2. O corpo na tela | M | Onda B. Página do jogador e condição; abre a camada que o C3 reusa |
| 7 | 6b. Poças | M | Onda B. Tipo novo, arquivos próprios |
| 8 | 7. Chuva de fogo | M | Depois da 0.6.41 publicada |
| 9 | 1. Rastros | M | Usa as poças, e divide a tela com a vida |
| 10 | 3b. Plataforma | G | Mexe em piso, passagem e recorte. Depois do bueiro |
| 11 | 6a. Inundação | G | Depois da comporta aprovada. Por último, por ser a maior |

**As ondas** (no máximo 3 escritores, arquivos disjuntos, todos na main):

- **Onda A, já (ordem do dono, 22:02):**
  - Cartaz: `documentos/` e `components/documentos/`.
  - Cronômetro: `lib/cronometro.ts`, `net/cronometroNoHost.ts`, `net/protocoloDoCronometro.ts`, `servicos/cronometro.ts`, `stores/cronometroStore.ts`, `components/painelDaSala/Cronometro.tsx` e `player/pagina/Cronometro.tsx`.
  - Bueiro: `types/mapa/escadas.ts`, `pixi/escadaDeBueiro.ts`, `lib/stairs.ts` e o painel da escada.
- **Onda B, se o dono liberar, depois do Passo 0:**
  - Corpo na tela: `regras/corpoNaTela.ts`, `player/efeitosDaTela/`, `player/vista/cameraDaCena.ts` e o editor da condição.
  - Poças: `types/mapa/pocas.ts`, `regras/pocas.ts`, `pixi/pocasDoMapa.ts` e `lib/nevoa/pocasParaJogador.ts`.
- **Em série, depois:** 7, 1, 3b e 6a. Todas tocam o recorte, a pilha de camadas e a tela do jogador.
- **Arquivos de costura** (um dono por vez, cada um com o seu commit):
  - `types/map.ts` (o `MapData`) e `lib/doMapFile/` (a leitura);
  - `lib/nevoa/pacoteDoRecorte.ts` (o que fica e o que vai);
  - `lib/camadas/ordem.ts` e `lib/versaoDoFormato.ts`;
  - `player/vista/montarCena.ts` e `net/protocolo/versaoDoProtocolo.ts`.

## Conflitos com a rotina de NPC e com a comporta

A rotina mexe em `lib/vida`, `stores/vidaStore.ts`, `pixi/gente`, `net/vidaNoHost.ts` e `lib/nevoa/vidaParaJogador.ts`. A comporta mexe em `lib/agua` e `pixi/aguaDoMapa.ts`.

| Mecânica | Conflito com a rotina | Conflito com a comporta |
|---|---|---|
| 1. Rastros | **Alto.** Usa o mesmo caminho da tela (`recorteNaSessao`, `telaEnviadaNoHost`, `viewPatch` com `LeituraDoPatch`). A ficha com vida anda pelo `vidaStore`. Ganha faixa ao lado de `genteDaVida` em `ordem.ts`. O figurante não deixa rastro na 1ª entrega | Baixo: a pegada molhada lê a poça, não a água |
| 2. Corpo na tela | Nenhum | Nenhum |
| 3a. Bueiro | Nenhum | Nenhum |
| 3b. Plataforma | **Médio.** O vão vira barreira em `lib/vida/sala.ts`, e a ficha com vida pode estar em cima da plataforma | Nenhum |
| 3c. Cabine animada | Nenhum | Nenhum |
| 4. Cartaz | Nenhum | Nenhum |
| 5. Cronômetro | Nenhum | Baixo: só a ação "inundar" (6a) |
| 6a. Inundação | Baixo: o NPC na água alta segue a regra que a água já tem | **Alto.** Mexe em `aguaDoMapa.ts`, `shaderDaAgua.ts`, `regra.ts`, `recorte.ts`, `AguaControls.tsx` e na cachoeira. Esperar a volta 2 aprovada |
| 6b. Poças | Nenhum | Nenhum, com a ferramenta própria |
| 7. Chuva de fogo | Nenhum | Nenhum. Espera a 0.6.41 (`drawAmbiente.ts`) |

## Riscos

1. **O teto de 1.000 linhas.** `montarCena.ts` (992), `drawAmbiente.ts` (901), `hostBridge.ts` (882) e `aguaDoMapa.ts` (775) recebem quase todas as mecânicas. Para pegar cedo: o Passo 0, e `node scripts/guarda-do-codigo.cjs` no fim de cada mecânica.
2. **Segredo vazando pelo que é vivo:**
   - pegada em sala secreta, ou de ficha escondida;
   - parada de plataforma num piso que o jogador não viu;
   - água que desenha a forma da sala;
   - bueiro em sala secreta;
   - ação do cronômetro indo no fio.

   Para pegar cedo: 1 teste de recorte por mecânica, no molde do `vidaSecreta` da rotina e da auditoria `docs/planos/consertos-0.6.39/VAZAMENTOS.md`.
3. **O desempenho somado.** A rotina já mede p95 de 16,8 ms, contra o teto de 17.
   - Cada camada nova (rastros, poças, chuva de fogo, plataforma, inundação, corpo na tela) é medida com a rotina ligada, com `node scripts/medir-desempenho.cjs` e o spec de peso da rotina.
   - Se o p95 passar de 17 ms, a camada nasce desligada por padrão, e o dono é avisado com o número.

Riscos menores:
- o balanço do bêbado pode enjoar (por isso o teto, o desligar e o movimento reduzido);
- o cartaz precisa de desenho próprio;
- o cronômetro que volta pausado precisa do teste da campanha.

## DECISÕES DO CLAUDE (para o conselho conferir)

- O rastro é estado vivo e não vai ao arquivo. O figurante não deixa rastro na 1ª entrega.
- O corpo na tela é calculado na página do jogador com o que ela já recebe. Só a configuração viaja.
- A escada de bueiro é um `feitio` da escada, e não um `shape` novo: assim o app antigo não perde a escada.
- A plataforma da mesma cena é um tipo novo. O elevador entre cenas continua sendo a cabine, que ganha a animação na 3c.
- O cartaz é um papel novo do documento, e não uma peça de mapa. A 1ª tela pede só a imagem, o valor e a cor.
- O cronômetro é estado da sessão, guardado pausado na mesa. A tela do mestre lê da fachada em `servicos/`.
- A inundação é um lago preso a uma sala. A poça é um tipo leve à parte, com ferramenta própria.
- A mecânica 7 entrega só a chuva de fogo. "Acende" e "dano" nascem desligados e entram no balanceador.

## Próximo passo

1. Volta 2 do conselho neste plano. Depois dela, segue-se pelo recomendado.
2. A Onda A começa já (ordem do dono, 22:02): `programador-frontend`, no máximo 3 escritores, em arquivos disjuntos. Nenhuma mecânica toca o Rust.
3. O `testador` roda as camadas de teste no "antes de publicar".
4. Antes de publicar, a conferência item por item contra o texto literal do `PEDIDOS.md`.
