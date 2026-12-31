/**
 * BYTES IGUAIS (F5 da otimização do mapa grande, 27/10/2026): acelerar o ruído
 * não pode mudar um pixel das texturas embutidas, senão o chão já pintado nos
 * mapas mudaria sozinho. Os hashes abaixo saíram do código ANTES da F5
 * (commit b06ce4cc), ladrilho inteiro no lado de cada textura.
 */
import { describe, expect, it } from 'vitest'
import { TEXTURAS_EMBUTIDAS } from './embutidas'
import { LADO_DO_LADRILHO, pixelsDoLadrilho } from './ladrilhos'
import { cristas, fbm, hash, mod, valor, vizinhos } from './ruido'

/**
 * Prazo próprio de cada ladrilho: os 5 s são o padrão do vitest, não um teto de desempenho. O terra-rachada e o
 * chao-de-mina passaram dele na suíte, e o terra-rachada também sozinho (5772 ms, F3 do bloco 12, 03/12/2026, com a
 * máquina ocupada por outro build).
 */
const PRAZO_DO_LADRILHO_MS = 15_000

const HASH_ANTES_DA_F5: Record<string, string> = {
  areia: '07860dc67fbed4981f80f7100191c2f2ac0a1c66c1ef6a44217bdbd7ea00768b',
  duna: 'd633a6305ccff8b087115735118bfd62a283548410323a09fa31cbef43937e2b',
  // O Campo verde e o amarelo mudaram DE PROPÓSITO em 10/11/2026 (pedido do mestre: a grama sem o padrão repetido).
  // As manchas e as moitas saíram do ladrilho (vêm da posição no mapa, `vidaDoCampo`) e ele ficou só com o capim de
  // perto: o hash é o do código que os redesenhou. Antes: b8ba828c…600145 (verde) e 2c5c66aa…38b7da (amarelo).
  grama: 'ff6a417be41c0fe6499dc480df150a86462e6b2ce9465d6390ab2183dcd94c5b',
  'grama-amarela': 'dac9ac7c8515e7cf93f8d3ef22ac87c6214a501870389a7f5557f7123e3d6218',
  // O Campo morto nasceu depois da F5 (03/11/2026) e mudou DE PROPÓSITO em 07/11/2026 (`c7d40a5b`, arte aprovada do
  // estúdio: mais escuro e sem repetir, período de 19 para 39 casas). Aquele commit não trocou o hash e a suíte ficou
  // vermelha até 24/11. Conferido rodando: `c7d40a5b^` dá o antigo 89d65339…c664f6; `c7d40a5b` e o código atual dão
  // o de baixo, byte a byte.
  'grama-morta': '032da1ab64fbeca5a99813632a7d7e1269fd23ec11a1f1c4939c98434f054324',
  // As texturas do lote das referências nasceram depois da F5 (16/11/2026): o hash é o do código que as criou.
  'grama-escura': 'e32e84d8b1de7c2902a7d8ed8f569efccbe76e7387c92409f1e2e90096a71247',
  // A Calma (P45, 29/12/2026), o campo do protótipo da cidade: o hash é o do código que a criou.
  'grama-calma': 'c8574e10ca5452cd1348e09d99942c232a7a920ac75749ac1784e8a4e9275932',
  // A Seca (P46, 30/12/2026), o campo em volta da cidade branca e azul: o hash é o do código que a criou.
  'grama-seca': 'abbc6f4f34bec5529113af4e33f20c39cad1b42f667499906e73cfa8b83c5e42',
  floresta: 'd3e6a04ed6ab39fb5d086bd9973bc369503cdbbc4fd011e3e8d594abbf35a9da',
  bosque: '5fc2a6a3de25c32017ab735a103db42cea789881da445e2b6324c5ec8564c95b',
  pinheiros: '279160d3a7f4eea0e5afdb2615b2094cd5752af3439255ac0c138e76c0158c04',
  'chao-de-floresta': 'cb19d3330ebcf5285aacac502e0acce26aef645b6f623ead0f9da972b9c8a3d4',
  pantano: 'f07e90c5c5685fe828b29fbad4081aa173b899f7ce9ff6e35264aa269f4ee780',
  terra: 'f8b057f72fe1b374def89e9ba3e5054101cfb4b20693f29dcd7036f3dc73ec82',
  // O Cascalho nasceu depois da F5 (CHÃO E CAMINHO, 12/11/2026, `b5c3469d`), já com o conserto da listra fina da
  // fase de testes da 0.5.62 (ladrilho de 1024 e pedrinha mais macia): o hash é o do código que o criou.
  cascalho: '3368d32172600513dcebd3fa339c09814dc32870752358b9b75165172a4814e2',
  pedra: '4d518949913ec7f1937ef4d734b07e1fc1bde309ae8a705ee1499e286451ce12',
  neve: '4fb13c25326a3ea80e3f28b516f5b022d1420903ca5821b0ce9b1b7d53415ee1',
  conves: 'e4807562aa43b41a7fa8ea9762f41915dbb684ade3a7bc70bdc77f24caaae4ed',
  lajotas: '387a27a0022e95cb343291734290ea8f40cf26b40ac82cfc486d451f4c3f35cb',
  'lajotas-escuras': 'cfe207ea892115ceb1c63741c9fe961f56f836780a8d3c816919d16ccc11c793',
  calcamento: 'b28fda318cb0960ac96a043de13fd8ef1add9641802299f8638b9e82cfe930fe',
  // O Chão de metal nasceu depois da F5 (02/11/2026): o hash é o do código que o criou.
  'chao-de-metal': '02d4e739773a526748dbc81054c16bcbf634c8dc11ad731a1b8251602177ac21',
  'chao-de-metal-xadrez': 'f4c4ebf80bf82a70f35d5119bf943a05a5ebeb3aafba6f39ef34dd6967dc5c68',
  'chao-de-metal-grade': 'c77f93fbf7a78aaa964f87cddb17f60607602409b3a42db76fe202516abda320',
  'chao-de-metal-paineis': 'c650081056857bd40519e4433f363e34d20697aee68cfaf7b9ad105aa601f7fe',
  // Os Pisos de madeira, os Pisos de pedra e a Base militar nasceram depois da F5 (14/11/2026): o hash é o do código
  // que os criou (`d89bff33`, `e624a372`, `dfb9ef2b`).
  'assoalho-claro': '0879654fbfa33dbf4b5ae41817f1982c7ef51a3930bad17e9b3dcda6c18de8ec',
  'tabua-envernizada': '193e9760a942becd21d46ee3bfc01d47b03758d51bed8112846468782e4c856b',
  'taco-espinha': '4438778eacc8ebd7d723d6df2eb4f1a6e00516a5e84f6aff51bb0e110999e116',
  'parque-cesta': 'bd408b6a8acb21bb1cc8c24393972f59b80430329eb9600424705fb0483deb86',
  'madeira-gasta': '747a7b2cae63092bffa21ad4408e2e186e7be4288b12f8db3b9395f4d32fc0d9',
  troncos: '5f277de7917df07e8d6ab648927e4919e1a02bf53331e6c27623d50cc0916669',
  paralelepipedo: 'bc64ad924da97aba65219e174d77cb8d7f7cae23c206497ffb32a4beab31859d',
  marmore: 'b4f78221139fa26fd5ee31ca1c6c5b851ca683dde59816c4412929ab96012d10',
  'pedra-musgo': '69b39a9d431881b77d1d958f6ef5809de93242a8d793fb3bdba9d9574207b12a',
  'laje-de-templo': '93d0bbbf0313773e33d0ca66d415c01a6bfc5ec15db7d8fb8df9732427f317d8',
  'rocha-de-caverna': 'f490d3620e450abec9b000c371f2741d440ffdb8c6db7cb7187cf82929b1b824',
  'basalto-hexagonal': '828f1a64fdd9ff872bac19ec609289f9f728a8c379ac3618c5df87eeae03b989',
  // As Pedras com lama nasceram depois da F5 (15/11/2026): o hash é o do código que as criou.
  'pedras-com-lama': 'fbcdef106776ad415f39dfec0c4744ab5bc880274ec3bd30828bde26de9717a9',
  'marmore-negro': '1239a9a39ea54e7615c48222f1829133b79222a14bf5c30c696a27143621720d',
  'moldura-entalhada': '07bd36f0353642afaa1ecc3c5cc685b7bdecf56f2929053af1b6551560076b7e',
  // O Mármore com faixa (29/12/2026): o hash é o do código que o criou.
  'marmore-com-faixa': '46e5012fc90530741ceed90bdd1b3eb270803583f201ce61ea702ec06dc702ce',
  'marmore-com-faixa-em-pe': '892d9849963f35df0ac88b20e414bf39813cc7b5deb6646fa335956e4e8ea8a4',
  concreto: 'cf339783f28235f312238e747c6ff58d2ff70a277054f90ac31e09f6296b0338',
  'asfalto-faixa': 'e058b8bc85288cccd2befae472706709ed697588feebc7b0ddb899943b280926',
  'lona-camuflagem': 'cafda43d227050997edded6730a2f11aa335e006e2cda1b51fbfbc27ac1e948e',
  'piso-de-borracha': '307df1b0f6739e14c3a42325d74f4e16538ab2b08239dd4da932ca6f1f796136',
  'chapa-de-pouso': '26dc64995856c3d309a6e7fe953a0ebe26e1a0aa1117d87cbeaf502a1cb09d2e',
  'azulejo-verde': 'af7f6c2f9ddb754929076c175235c40a1586e31dfa9d1b94ca0e95ecbf2dd2c6',
  'azulejo-branco': '0575f22946d0bfd92fba86a9838f8d89621f7c284fb4927d9e893470f367f3ed',
  'losangos-bege': '9a7f725241100750c3b5d2b646fbcf0324bd8444321206e9fe7c12abe316f050',
  'losangos-amarelos': '35cfb2b10296c4fa2122c6adc426be9976aecb3b349c7905c3e8562a8ce24130',
  'escamas-cinza': 'd90414632024d12081badd756b5e96d8ca0f6ebe37a2a4931653485f42f906c8',
  estrelinhas: 'ad0fa39a9f6710515a1c0beb05ee4c4c0e3d23b3f77cf1eae1c82e9987a85e32',
  'bolinhas-pretas': 'e08b89cdfb64a56af870e62f6495ea17fb9c005370aa700a104cce1618716982',
  'linoleo-verde': '6b738cc88316303b23bc140db5a40f591c96094a9e03de438d1d055306a602e2',
  'rua-de-tijolos': '7f33a718cb7e4858dd6c09e0273a7dd454b9bee2543baa6658a67a3e508786ed',
  // A leva de 24/11/2026 (chãos novos: o hash é o da textura como ficou aprovada).
  'terra-rachada': '64f65b8282ae0e82535d24ad75eef4531202ea04b0b6750c0697d656feb6bd95',
  'piso-de-masmorra': 'ff29a3d02ea29686e981172b5da559f3894f5819eaec9e376ae54b58a1a1e531',
  'tabuas-com-frestas': '797000eb3169fd3b13fb4dd7caf4d305f988245b0ff6660306502972188b40c9',
  'ladrilho-azulado': '414034049c047b2472b7356012045290ba81855c663840c11513aa17407b4c9d',
  'tijolo-de-cela': 'b93ad9054339711f619ed7d12091f55243fe8fc45d2a734783a8e81f643822f2',
  'granito-salpicado': '7a184c20e963bcb2eaa0297febbe90527f01386ffb1b8ecba782479b851c86c4',
  'lajeado-poligonal': '4f946117740148445602b93cfe647cd5c532d547140889d721e28c0e9ef0aa1c',
  // O Tabuleiro (L03 do plano de arte por tema, 28/11/2026): o hash do código que o desenhou.
  'tabuleiro-marmore': 'bd35002339abf2461801d9d4ee45786719beea9f348f677e9f68f26ce2d1333d',
  'tabuleiro-madeira': '68546ecf46f39e656435a876b84c069b2f63451f18efdd936c55ebe8310c189f',
  'tabuleiro-jardim': '018e0bfade7a6fbc94c47f5f1360886b48aa0a95e5b2b78f126c137ff5dd0fc6',
  'tabuleiro-vermelho': '3c4fd1a7104c37dd340c7033451b20e1dc168dc3e328b478e4d62573e5ce3259',
  'tabuleiro-diagonal': '55e854b74c09e2c79f934445b217748785251f5f5b30b98acaf7fffba6506d03',
  // A onda 2 (L04 a L06, 28/11/2026). Os dois do L06 com o hash de ANTES do sorteio tabelado: o mesmo ladrilho.
  'chao-de-mina': 'ad19cbdffe9f1effc3e75d9264a9ef836e9704654fc5e08d80c71847d96438db',
  'tijolo-de-esgoto': 'c8714cfd173f21120fa508012c13270c9b6753326be393c4e4e446348e9e21f8',
  // O cartão Esgoto (08/12/2026): o hash do ladrilho como o desenhista o entregou.
  'lajotas-do-esgoto': '1c325dbd06dfad089bd45efc5a344e223d2e1ab1d44ff64de93850b6785d0bc0',
  'galeria-redonda': 'df8e1ee0ee0032c4cabd0ab905f11ad9733b5c8c8d3b52a784e3b22ccd82ff25',
  'calcada-em-leque': '870be4160a827c74abaf42632f1a09392b67034ef137554be0c5de93b7007e3a',
  'rua-de-lama': '6382bd86be5be5df6c42d34e1fb24b7665a75c9fe85a3b4534e99a2932b5c6f5',
  // A onda 3 (L07 a L09, 28/11/2026): o hash do ladrilho como o desenhista o entregou.
  'terra-arada': 'd76fcda97a21aeb40f5128866190765acf0e0be831896c8013b05027cea4fbbf',
  'neve-pisada': '494593e5b62f564d21b0ae2a1c418934e012b731ca06bb3cfa915476724d0b5d',
  'gelo': '430b154cbdeabb9ae953243aa1a3287e570237e276b7be3bf6c3af3b56290554',
  'cinzas': '59eaac013da9f507077d6e28c74f0a35143b454cdfc767fccf32121b070a06e5',
  'basalto-com-brasa': 'e11159515180fe6b7c90ad384cccaa7ee119d04d8994548549bad62a3866b241',
  'mosaico-de-engrenagem': '0db7bf8f82d263b923cafc7a6a66cada9d5fa495f7614b9ccb3f24b143dabe4f',
  // Os da casa de máquinas (29/12/2026), da forma como nasceram.
  'ferro-rebitado': 'ada292dba632a4c0a0f911f6697bc692c28dcc3bfca3600ce8704ffdf1347f29',
  'ferro-rebitado-latao': '4bb948bab27b586387b59065aa4bdffd3ddf89d453c5241ae423a52bcab32af8',
  'grade-sobre-o-vao': '41751c662ea573138ae2610c3805c2fa16cf9b4eec71dc81cdbcbf5f24ae0600',
  'grade-sobre-o-vao-canos': '8b81582723697f1214066ae13fe61aabe26c753f0febfcd6863f8a811c1ccf44',
  'piso-de-latao': '521884a8d1e3122c7491b224f0e7f7b4e6d9f2c766209e696f4530554c5f342d',
  'piso-de-latao-losangos': 'e4ce1691ceb0b0633cfeb898fa0b0c6e3823f7059ac5d0ff31aea12f180105fe',
  'madeira-com-friso': '4f350f80eeb330607bbc776f712c9744cb90730c0413c0266bbe04b07f69d921',
  'madeira-com-friso-em-pe': '5ab1a81e2bb4f7bec600ae4c631231c1a8f0343dddcbc7f9983ca725b54485a3',
  // Os das bases no céu (30/12/2026), da forma como nasceram.
  'pedra-do-ceu': 'bbdeb52a73a2afb801e196a55cbdca28c6cc2a9f1544e41fa69d3755b5ce1987',
  'pedra-do-ceu-fiadas': 'cf7485a366540861471289531b740bc963037ae7db0fb9a9b443207adc70fdc3',
  'mosaico-do-ceu': 'd4dc97d616df26f23d4d1fd5dd632a9709710bc7251b805607f8b4c6966ac76c',
  'mosaico-do-ceu-escamas': 'ab3788f9491734848ef1a05fdef7672673b6568a91927c5a3e4b49e0cc981c28',
  'grade-sobre-a-nuvem': '6d87ec23e43c06c51b6bbe7056558527a980e20d80257eadf2327724d833bec8',
  'grade-sobre-a-nuvem-remendada': 'd84bbfcb8af636e888a50349a2a4af4f833118daeccfe9d91610082d72f3f17b',
  // A laje da base de transmissão (30/12/2026), da forma como nasceu.
  'laje-de-base': 'c7333e85ae0b1b65de46c11f2d6d7944e29a948fa9fd974a5f4f6b9028c1a988',
  'laje-de-base-faixa-azul': '6288cb3f4ce9537dbb35561e94f65ecec628834c19e9c85493d7d43df7792818',
  'laje-de-base-faixa-azul-em-pe': '66f9c0b46b25ddef7f4450fefbe9691f93de1fd73df662c55cb7078d6169ea02',
  'laje-de-base-faixa-vermelha': '4db12c638095d248bb30cbc8a7b64ae17bec7b50de5c84ae1dae51e4e87f0dd8',
  'laje-de-base-faixa-vermelha-em-pe': 'bfebe92fd47c19aa699e5768510b7ca9a98f290d986e52c926c2c5a074722a93',
  'laje-de-base-faixa-amarela': 'c6b08b0f9023cc9326d934b4b261cd1fafbffbaa22a93abbb34661a5b1c45513',
  'laje-de-base-faixa-amarela-em-pe': '1aef3987490cb68fcd03d3f2456c1afc8bcb9ae9e59bc95a6158053eb489211d',
  'faixa-de-pedestres': '956c436a6253681b649e73494f3eb106266ab9a06f5a0d4b85017e38c029f22e',
  'faixa-de-pedestres-em-pe': '5762f844b1812bc0c8cf4c9cc84322a3bf10da8bbeea2a1c3755443a4e115be9',
  'calcada-portuguesa': '1d99a40749b7d67450328dbb1c508073236b3ab1666d23b97f271ad74516acf2',
  'arenito-em-lajes': 'd30f1ff71ffc3c6c880f72dc214d2a49f964b491bcaf1331d272a0c1c3d2169b',
  // A leva de 14/12/2026: o hash do ladrilho como o desenhista o entregou.
  'chapa-enferrujada': '458ff5773fbc4fee1b0243f6a251bcae10e5ef9a9b7eb16e3dc0aedb4d85ba99',
  'chapa-azulada': 'd2acf1a2deecd1ee7fecdd55ef0d99c0f7ac0fcd6d056d946f8eb8114bb16cee',
  'chapa-vinho': '0a93967932ae1eac4d8d8d01221f39618d08ad177286ca763f3ad14b99037d39',
  // O chão manchado de composto foi redesenhado na última rodada da crítica (15/12/2026): o hash é o do desenho novo.
  'chao-manchado-de-composto': 'c6b54808d92bcaa8f0a576278132ad6fb9ca5e725443c920a1f3ec174de66978',
  'sombra-lisa': 'aff773f084eece5e0c89400179c43b3310f26062b1cb51a945caf094d8100f1c',
  // A leva de 15/12/2026: o hash do ladrilho como o desenhista o entregou.
  'grade-sobre-composto': '319e0e36e2acce58e12bc719b22d6de5513bc0e7ccc2c1361ab4ef4996f431a7',
  'placa-creme': '82b9858ebe28bdcd180ef1542c27a46b8d90e971a3ca498ec93ab24a51b96fba',
  'faixa-de-perigo': '92e5f565d417fb87e519e50ab6116ff5b32289ad18fb11d98a99989addfc2c20',
  'mar-de-fumaca': 'e9c8f4689ded68802688e820dea676952ef713da0a6260d6a135e88423c6b8a8',
  'mar-de-fumaca-escura': '01dec169a8f6289cbd50e555ca65bc9cb0b3ce80d530adfeea74d6092d1dc955',
  // A arte nova (22/12/2026, item 16, `chaos/daArteNova.ts`): o hash é o do código que as criou.
  'areia-com-ondas': 'e755eb0028b99ae9711c5213b99f1b844fdddd12b6f219280732227a47bdb29b',
  'areia-com-ondas-em-pe': 'bd30d8a124f1572d308241437a8171d913d66aff9f1ccc1b279aea90d02eb3a6',
  'areia-com-ondas-molhada': '36faf0a6dd4fe4724127f6da032e3c3707f5a08dfc6024df2178e575fd524e7e',
  'areia-com-ondas-deserto': '29dca253b96cd82fe8f9837ef8ccc661e85a231c85cf745fab31fd05c3937aa4',
  'areia-com-ondas-laranja': '22aab8210e8df7e5ec9a758626e8bce62ab2b4de1488bf12dea6a2e53dbe7ceb',
  // As areias em volta das cidades nasceram depois da F5 (30/12/2026): o hash é o do código que as criou.
  'areia-do-deserto': '8ff47fd0e2e77520490f1c5d2d07735e117716a19e12108b09e63cf179c2e4ec',
  'areia-de-ferro': 'fbee50db49dd89011df05cffb9c70568ff5641ae104d01f8884c4363837c2f80',
  // Os quatro campos em volta das cidades com formato (31/12/2026): o hash é o do código que os criou.
  'neve-em-volta': '345ea8ae60df78353e675ca3e78f104ffaf83a10997b2afa67770618741c6861',
  'mata-em-volta': '9dfe729a057014fd9053a59ebfd3612d963b9335dc5c955dc24885c8242bab9d',
  'pantano-em-volta': '9c41d88e71fba4e8553444e6f3e9690f31b6a959eae6e3362028324aa46db3a5',
  'terra-seca-em-volta': '0fc82f7bb3bc3b0898d7f6fd9b3999530e56a5663e7a131551705ee004b2e2ec',
  'grama-de-laminas': '2410451ef42ec09019e63bb9d8258edce0075da0f50488c69634c813001946b1',
  'grama-de-laminas-curta': '87a3cc967df4ff2469e4b18b9d61a9eef6fa784067dc55f672abf7370ec00ee9',
  'grama-de-laminas-alta': '18838aeeecd46d5faa7093db758d7c0d17e6b531eeebb627d00abe9e7f9eb80c',
  'grama-de-laminas-mata': '8f16d77f5722428eeb35768d9f3b6ce496466641cd133453809b33eb0f23311e',
  'grama-de-laminas-noite': 'd35cd6774901c254597260cf576bd4a9443e64a3345f8fb68385fdd23767e443',
  // As três com capim foram refeitas no mesmo dia, antes de sair versão com elas: o conselho da arte leu camuflagem.
  'grama-com-folhagem': '0bf85ab8186826177ae1db083077aa0318d0616834f2f5587e401de396228f91',
  'grama-com-folhagem-miuda': 'c33523c252b54650c50412d41f51ceb3e3f782f647637b094fdadd3d1432c737',
  'grama-com-folhagem-mata': '0a05b42414bb8450b9a938214b2ca7c54b31a03ece36224013799a06d9f30650',
  'grama-com-folhagem-noite': '699a3c3e3df912d1b0d30494992ab647352744f0cc25ff49bd1a8a36733fd6ad',
  'capim-de-outono': '0962a8b9efd1436c7b2f04702f407b99ad3916032e437bb45381396912cf5ec9',
  'capim-de-outono-ferrugem': 'b082c9db0927435a32b355b4a831bf462f2b624c005ec4a44a7baee82af3fc35',
  'capim-de-outono-seco': '6bb0a7d611c44b0fe32251db60f2dde229f993a5f6a5cce64b722e7aa2509458',
  'grama-gasta': '98ad38936a82715050b457b6b3bcb6566a41590b4f37948a2f2e2a478278a28e',
  'grama-gasta-umida': '9db7b3f54ba583ae5430c1084e2fc442a62ba20d18609038c73b004ddb8dbde7',
  'grama-gasta-cinza': 'e19c5a2ea212a05ea485c1bbac150c043dba9eeae979c7e77adf5a0414a84b80',
  'grama-gasta-terra': '715a48415d3ceabb0ad072d6b85cfaeb36f765853a19dc6592eb54b7b3a0b72f',
  'folhico-da-mata': '44284983a37aa5090f049d356fdf11f92f31ee6da2870f304de3a36058e41b3e',
  'folhico-da-mata-ralo': 'd8389e0d95a3c82b595688a6ff6f897bfe51fc282570b37d03213a6b6174d346',
  'folhico-da-mata-molhado': '7196d6bbcef156b800626e2b1b54f907900929936d5696b5e7fb596a3b788d8e',
  'folhico-da-mata-noite': '9e68919570407b0137050cd6ca1cc8f22b76b1a51f7c1a7dcda13cacd16352d5',
  'terra-batida': '5a29d57b986c732247f883a4c71c1db3b522aa9374f7335f64f5e73264706156',
  'terra-batida-lisa': '19b1da9095c9a514ac64bfb9ddadbf18f2238c54d214e2e4dccfd9cd2c7ed3f2',
  'terra-batida-ocre': '85f529aefe1eaaa5b12eab1e46f569805bf54553fb97a3d8fe5577f4aad63be5',
  'terra-batida-escura': '614ceead348734771bef40a9efb5c9a3b78f1ae7fe39ac338fa1089d212273aa',
  'terra-batida-fria': '3374f737a8e5a32bda9f3a19265e6efcc448381e933ae33c11d1010898fff006',
  'assoalho-empenado': '393841f8b09b5c03983ad6648ba8e6c7f17dd8aaf28741dfc8ab21e6f3f8eaff',
  'assoalho-empenado-avermelhado': '539a84ae9f602f7cb354624e682082d7db068c820caa6e287ac08453c720e3d6',
  'assoalho-empenado-bege': '14d536534072ad2f0f7a278f2ab73d548f9c645ab05d495da1675cdefc149117',
  'assoalho-empenado-em-pe': '9445ede1f31b155d79e18994a768701c0ad77e82c4b5f665c76fa33c2f46394b',
  'assoalho-empenado-remendado': '8ba5605c2f6d30ba0c833e7b0d7fdc4f7b17adeccf0922b4ac4d475e2ca68c21',
  'laje-gasta': '2d38f3db8dc3e3d82b2c01250b4ef861b88f7c5b763f634e046dd07eeccc52e8',
  'laje-gasta-mato': 'edf0a010e4953f6f184858353047e295fe3c13567283e82922b5b75374ceefed',
  'laje-gasta-terra': '7f169300f517c52ebd0e80b3da45cd24da61c45e9f4083611079e26f7e43b9dc',
  'laje-gasta-areia': 'ef791d3243696cc3a31e3c2513b0b96a030ec2991b5bdfbcf81fd848734a5282',
  'laje-gasta-patio': 'de37221bc81269a4e0c7a14edd9452aa2a023c0065d0aca74f121c9d62a8c0ca',
  'laje-de-quina-clara': '47e33a4760a7edcf73643db8e214b0409b4b374f3bd019f42b3c7280abc494cb',
  'laje-de-quina-clara-gasta': 'db55b5b24a19484ffff8410eb9cf3959b3d6b873127ba9b7f337a8cec4426174',
  'laje-de-quina-clara-trincada': '54662f3978c4f3cbbe2604b62a49c5fff81553ffba72b1655318c46651cc732d',
  'laje-de-quina-clara-falhada': 'ca3231b353db590cb16201a39adad48259c4256a5db798b4491a71aae9eac85b',
  'laje-de-quina-clara-com-areia': 'db6fcae368a2fd8542faa0f77731a51e651eb23a001cc119cda59e7eee7de11b',
  'lajeado-miudo': 'bd8400dd4a25cb778cd215b9d075ec2d294a13dbb1b1931451b8f0ebc35860c9',
  'lajeado-miudo-tabaco': '57300a7b5a4d584ca3c26bba0e46920a1c506030a41dcd024404d7518396bced',
  'lajeado-miudo-ardosia': '7ad6548eb9e8c63f5a80c2797c33ada1f355674497fcc65da607b55cbbe72393',
  'lajeado-miudo-falhado': 'fe7728b36e920bdd8ca68aa248e7aea608017919b2c6d2b3bbf1b38e1a9c4bb3',
  'blocos-misturados': '99f30fb3ee9b24b221057065e0172910c927bbd26423cd864d6e010bc9ced3db',
  'blocos-misturados-miudo': '879a5fad2b0b7c2b594ddceadcc194aa1d86304ef6d1b2287ef72898c0046e71',
  'blocos-misturados-mordido': 'd9cbbb9b05895e0915c930632c4e11a6d796f3c58f4a8988a7142da7b58180e2',
  'blocos-misturados-noite': '918068076689d6b291cf06efc4e27a109b58c8bbd0da51c24fa5eedc85d2d563',
  'caverna-lisa': 'af44032e56b5c9ebe8e2f6ab0c8d333551c355740b47db42a2f23226f16e38c7',
  'caverna-lisa-quase-lisa': 'a442849c40771997713acad1de224143afddbd41b1043053f85dc8a924f84bbf',
  'caverna-lisa-esverdeada': 'bab1c10ada3a6ea56ac843d1aea7b8ca9a2bffaeeea620efa3eb4728b662f971',
  'caverna-lisa-petroleo': 'c3eea133a5a0dbfeed176c68ffa0db8f9cdb3aed4f1be8f73747b655937d98ab',
  'caverna-lisa-lilas': '7fed2663c6b5daf03937997d7ea8b4709b9f2c08329ab22eccd33b24708e5c0d',
  'caverna-de-lascas': '634ca014ccaa69f60f58e5c5938e4cdeb6cd813d4ca0584b3777709d3101364b',
  'caverna-de-lascas-cinza': '3e1cb171a5c8c0b2543e45b5ff0de1c49f6afe7eff204a17e0c54971e646e1aa',
  'caverna-de-lascas-terra': 'a596b8655fa62ebc959744c5d39736189c6dd3a6c29247163b82cf35ee18a6ca',
  'caverna-de-lascas-laranja': 'f2b5d638f6999a528f273cbe02ad49d2584d10f1f628406539a532502d82b18a',
  'caverna-de-lascas-clara': 'b5c71626cf5be495c4c0ca24efa8d4ae48cff8b84e292e12c456c23f521455ad',
  // Os do subsolo (29/12/2026), da forma como nasceram.
  'caverna-com-cristais': 'a13663966ba7e514c33f78eabc615c4e66473d1ea0c59ff715ab77c7c4d7fb62',
  'caverna-com-cristais-ambar': 'fa883d076bd4dd26db3968515795b2f5f227559262737e08886be433c15bb83e',
  'caverna-umida': 'da66bb81b05625952371f67def5b46846b31437588740ccac2126774604d005c',
  'caverna-umida-musgo': 'f508d2612c04c9d390bc417d2331b6e745790a891da8434acaebedba7032c0f4',
  'tunel-com-rodas': '55d75d973fa3519be665975e082ce547949c093ae39dd172f644c4eb1e1080e5',
  'tunel-com-rodas-em-pe': 'a9dea9609e6b8d38a5c89db944ba31cb6cdc0e0245b1b610edd03683e9f03a41',
  'neve-de-cacos': '7ee51d93b9ef45a175fdd799b0477672d69af1267a492226a3db3caf8062e37e',
  'neve-de-cacos-grandes': '58020c73ebe33cba0bbe0bbea538aeca747f474cae453463eb71c2c2d00978b1',
  'neve-de-cacos-manchas': 'ec83f4a7531024936eebcd14093d11c5b911c097b05e14731f016adda1030120',
  'neve-de-cacos-luar': '7eafa55705472334c051cd1c77c0a19595ddef640455fba41742fb3be7c63a22',
  'neve-com-cisco': '953aac156fd4511454f7d7b388d38cec6f24b30284dc4eb8e000c1c61806e177',
  'neve-com-cisco-rala': '253770f6f0e075c4f6ddf967abef85a09f114b6378374358f1c9479dbb904453',
  'neve-com-cisco-cheia': '1dfc650eec4855348466eff1174e931e7a7e6ab450642e6fe42777669437f33f',
  'neve-rala': '4698af22aea76b636cbce984163f54c5234e0921e2b02ebdf9433df1921cdb40',
  'neve-rala-cheia': '58047eb830743c91b2fb0015919c8c41a36ee601edc26755c537e60426fd92bc',
  'neve-rala-terra': '4c3c363f4d58de214abffa9c7a3cb5b1b901137fd42b65d27faac6c41e356318',
  'pedra-vulcanica': '23074c5b520cea9a4254ba5c93ebd9f89d9e89352392c62b3ea12d8416a07920',
  'pedra-vulcanica-calma': '32e80f0399aa08c38ece9e578595f6e4539829f92face593d1202e08c92ed9fa',
  'pedra-vulcanica-chocolate': '721302f969fe560bb1952def92d835dea41d8870b56d223ee49669507cf1cc30',
  'pedra-vulcanica-quente': 'd3d6437bf758fe85e0493c6be9f74bff1c06f4c7b8c1e0dbdbc4a31ad6311247',
  'claro-de-sol': 'de0df9fb916e817b853dc9ec8252b434e37bde8c92f0ace1f0db8632ea18e666',
  'claro-de-sol-dia': '8fb1e3e28b15e5da3b4e03df3500e84266d4b6ceaaf013a2062c71777fa0223e',
  'claro-de-sol-luar': '91eba9265c182fdf2a476c7b3dadd5bc762b1e6dd98026d7c78aa215041a1fa8',
  // O vulcão (30/12/2026).
  'crosta-com-brasa': '553f1a4ea9454894159d68aced934753cf19ff088c785d2ecf5f91a59c04c8ae',
  'crosta-com-brasa-viva': '45d2a4989155ac4bec5521a7dc31211dae53ce55bdf717209ae48045c73640be',
  'cinza-funda': '3fe6a3e88534d2d571578756c38973704b378205dba283446b2beda4d89c55c8',
  'cinza-funda-com-pedras': 'e922efbc98c919ff953d0fec9b23adcefdb2d756250871673a1f03e1bcf4e610',
  obsidiana: 'a0fd4f0a2f2058bb1f3cdaa7d762fcc77910ffe152f7db5ad3caf039e2ad5e0c',
  'obsidiana-com-brasa': 'bdc3d22008740a50f4e3d88dc0086b548aaf25238a1b653b176de824f26df265',
  // O dieselpunk (31/12/2026).
  'concreto-com-trilho': 'fa9e839b2188080159fe11d37fd9f51b06ecd2f345a0689a05833207daa2cb72',
  'concreto-com-trilho-em-pe': '5a04769565c34e0209ec8d13836cec5abe9bb75106ef85c69e13408691ef6afc',
  'chapa-xadrez': 'b851004f7611ef6747b6b29d07f9cbeeb9e95ec584b374901874094e46a5d9cc',
  'chapa-xadrez-com-oleo': '5a507fb09b367380cce259467aebfb9e66f8d4f3e5f6a9a78d161c02956252df',
  'grelha-sobre-vapor': 'fea8aff746c6c19a0486d3c6e3b08f67bb5de7724969be98827446e0056a6252',
  'grelha-sobre-vapor-verde': '03a755a924617c9d23690e17e0c56c4d1786eec554b56380ce541eb46b9b5035',
  'ladrilho-de-fabrica': '1ac4e821a03296b2c60c08986ad92af7b7f44dea6344a3f14098b82fc278c8ef',
  'ladrilho-de-fabrica-gasto': '39e358899da9035edb8efab7dbf142c90298f26d5d9b2ae82180f4fd6801faed',
  'asfalto-com-oleo': '569fce4cb305aa993c79ce1e4ed93180c5c32e16601dee18cfab572be8da4a97',
  'asfalto-com-oleo-remendado': '435f3c5c8b58e2214ba0ae8e725ae5cfc5009c05fe57f1582c5b0fc61aaee84a',
  'patio-de-carvao': '053ad08d9eae9d199d4bf67537611566c63fe40d74d26fb4063ca9ae3094b4e3',
  'patio-de-carvao-com-trilha': 'b87f51b6c7c6f013b0d05142c1cdd77e6c915e5e41c3bb29a588f4d63629bb7e',
  // A Marinha (31/12/2026).
  'conves-de-navio': '2f57deadbe59f17e03489efa0a6b43cfeb405a3ad89e33f929dbf0654ed4d70b',
  'conves-de-navio-cinzento': 'ea2bb85fa6c7c3c0bbc591e6927254766359ddd1ca9488752866540a60642179',
  'chapa-antiderrapante': 'c68d7d357c9b4fca900ec7a57a9e79f20bf1919a9aaa42bd55cde67e39b3f796',
  'chapa-antiderrapante-azul': '4038aae5a1ec0f53f20cb495c38b05a865d186ec1a6f0a469239f9039693c724',
  'patio-rosa-dos-ventos': '167fa5a95066bf12417d499eba5e40fc9cc024dde5ab13897be6dd0efd75535d',
  'patio-rosa-dos-ventos-gasto': '749e321463ad8f13b9192c1a25aa0dc93ea5a17be60e33203bde9b54b8d03e72',
  'concreto-do-cais': 'ba76242079f050f60109cc6f29a3aa0d08856bbd4435e1f62a2a4c133dae6d07',
  'concreto-do-cais-molhado': '8cde6f68aecab01889cb3cb7660a57ffcc27d092118bc3f90fe4617a893a6841',
  // O frostpunk (31/12/2026).
  'neve-de-rua': '2419d3cb57010f714aae96ceeef261fe05b6a2c6656fdacf670e777343e1994c',
  'neve-de-rua-com-treno': 'b5e607d4b34c0031e6524ec879ec31b8cf848629ff726feeea003512ce1cf4e7',
  'gelo-rachado': 'c7d66e5188f0ecc268027d771b0a9368ac0acddb0b2764fab1420ab577fb5a30',
  'gelo-rachado-com-neve': '499d484b9ef415521e098bd12ab3554a71f22fda8b2db332f4f1206eb005e784',
  'passarela-com-neve': '91a6a2562086a3ee8fcef50304670af6a060e3b668985f2a9358b4ee9eb46225',
  'passarela-com-neve-em-pe': 'ab94344aef1846bca59ab1f8bf222fdb3df51608bf37be8161e13a12f542e45d',
  'chapa-aquecida': '78c51046eca72746a694850eb5c713399b82654ec740043d990b40def99dcf74',
  'chapa-aquecida-fria': '748c39d624e2749b359713fc11b61bb0297553d132e47a4b5205effa94a89bde',
  'grelha-com-gelo': '0790407cc032b939caf047474693a3d892d6f2e1deb7d692c08fa0ea72726dd8',
  'grelha-com-gelo-apagada': '5f0c95bcdfb1aaea283d7184d7aedb6930b468daa9080e154afde1e10d719e43',
  'terra-congelada': '314d36c66620822cd09f2a7dd47847595f1ee9c150503c1461b068db295ed121',
  'terra-congelada-com-geada': '5095232b91b445e4c749b56436949abc00d6887c443fbcd7aaaf8316b512f787',
  'neve-derretida': 'dd4395aba3de1b037167a830deeee089b2a70680a49d78b23f69394f62e2e4a5',
}

async function sha256(bytes: Uint8ClampedArray): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

describe('texturas embutidas: os mesmos bytes de antes da F5', () => {
  it('toda embutida tem hash registrado', () => {
    expect(TEXTURAS_EMBUTIDAS.map((t) => t.id).sort()).toEqual(Object.keys(HASH_ANTES_DA_F5).sort())
  })
  for (const textura of TEXTURAS_EMBUTIDAS) {
    it(`${textura.id}: hash dos pixels igual`, async () => {
      const pixels = pixelsDoLadrilho(textura.cor, textura.lado ?? LADO_DO_LADRILHO)
      expect(await sha256(pixels)).toBe(HASH_ANTES_DA_F5[textura.id])
    }, PRAZO_DO_LADRILHO_MS)
  }
})

// ---- a conta de antes, copiada, para os parâmetros que as embutidas não usam
// (base fracionária, período acima da tabela, semente grande, índice negativo).

function suave(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
function gradienteDeAntes(x: number, y: number, periodo: number, semente: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const canto = (cx: number, cy: number, dx: number, dy: number) => {
    const angulo = hash(mod(cx, periodo), mod(cy, periodo), semente) * Math.PI * 2
    return Math.cos(angulo) * dx + Math.sin(angulo) * dy
  }
  const sx = suave(fx)
  return lerp(lerp(canto(x0, y0, fx, fy), canto(x0 + 1, y0, fx - 1, fy), sx), lerp(canto(x0, y0 + 1, fx, fy - 1), canto(x0 + 1, y0 + 1, fx - 1, fy - 1), sx), suave(fy))
}
function fbmDeAntes(u: number, v: number, base: number, oitavas: number, semente: number, ganho = 0.5): number {
  let soma = 0
  let amplitude = 1
  let total = 0
  let periodo = base
  for (let i = 0; i < oitavas; i += 1) {
    soma += gradienteDeAntes(u * periodo, v * periodo, periodo, semente + i * 101) * amplitude
    total += amplitude
    amplitude *= ganho
    periodo *= 2
  }
  return (soma / total) * 1.6
}
function cristasDeAntes(u: number, v: number, base: number, oitavas: number, semente: number): number {
  let soma = 0
  let amplitude = 1
  let total = 0
  let periodo = base
  for (let i = 0; i < oitavas; i += 1) {
    const n = 1 - Math.abs(gradienteDeAntes(u * periodo, v * periodo, periodo, semente + i * 131) * 1.4)
    soma += n * n * amplitude
    total += amplitude
    amplitude *= 0.5
    periodo *= 2
  }
  return Math.min(1, Math.max(0, soma / total))
}
function valorDeAntes(x: number, y: number, periodo: number, semente: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const sx = suave(x - x0)
  const sy = suave(y - y0)
  const [ix0, iy0, ix1, iy1] = [mod(x0, periodo), mod(y0, periodo), mod(x0 + 1, periodo), mod(y0 + 1, periodo)]
  return lerp(lerp(hash(ix0, iy0, semente), hash(ix1, iy0, semente), sx), lerp(hash(ix0, iy1, semente), hash(ix1, iy1, semente), sx), sy)
}

describe('ruído acelerado: o mesmo número da conta de antes, bit a bit', () => {
  const pontos: Array<[number, number]> = []
  for (let k = 0; k < 300; k += 1) pontos.push([((k * 0.7548776662) % 1) * 3 - 1, ((k * 0.569840291) % 1) * 3 - 1])
  it('fbm e cristas com base inteira, fracionária, grande e semente enorme', () => {
    for (const [base, oitavas, semente] of [[4, 5, 3], [6, 2, 141], [2.5, 3, 9], [200, 3, 17], [3, 4, 2 ** 31], [5, 3, -40]] as const) {
      for (const [u, v] of pontos) {
        expect(Object.is(fbm(u, v, base, oitavas, semente), fbmDeAntes(u, v, base, oitavas, semente))).toBe(true)
        expect(Object.is(fbm(u, v, base, oitavas, semente, 0.65), fbmDeAntes(u, v, base, oitavas, semente, 0.65))).toBe(true)
        expect(Object.is(cristas(u, v, base, oitavas, semente), cristasDeAntes(u, v, base, oitavas, semente))).toBe(true)
      }
    }
  })
  it('valor e vizinhos com período inteiro e fracionário, índice negativo', () => {
    for (const periodo of [7, 64, 2.5]) {
      for (const [u, v] of pontos) {
        expect(Object.is(valor(u * periodo, v * periodo, periodo, 11), valorDeAntes(u * periodo, v * periodo, periodo, 11))).toBe(true)
        const vistos: number[] = []
        vizinhos(u, v, periodo, 5, 0.4, (p) => vistos.push(p.dx, p.dy, p.ix, p.iy))
        const esperados: number[] = []
        const cx = Math.floor(u * periodo)
        const cy = Math.floor(v * periodo)
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            const ix = mod(cx + ox, periodo)
            const iy = mod(cy + oy, periodo)
            const px = cx + ox + 0.5 + (hash(ix, iy, 5) - 0.5) * 2 * 0.4
            const py = cy + oy + 0.5 + (hash(ix, iy, 5 + 7) - 0.5) * 2 * 0.4
            esperados.push(u * periodo - px, v * periodo - py, ix, iy)
          }
        }
        expect(vistos.every((x, i) => Object.is(x, esperados[i]))).toBe(true)
      }
    }
  })
})
