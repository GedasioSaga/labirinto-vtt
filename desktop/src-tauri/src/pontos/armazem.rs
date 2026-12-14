//! O ARMAZÉM: os objetos (cada conteúdo uma vez, pelo sha256) e os manifestos (um por
//! ponto), no desenho da cópia do Prelúdio (`preludio/plano.rs`).
//!
//! - Criar fotografa a campanha, grava os objetos que faltam e, por último, o manifesto:
//!   uma queda no meio deixa no máximo objeto sem dono, que a limpeza varre.
//! - A foto só vale se a lista dos arquivos, com hora e tamanho, é a mesma antes e depois
//!   da leitura. Mudou no meio, lê de novo o que mudou; depois de [`TENTATIVAS`], desiste.
//! - `lidos.json` poupa a releitura do que não mudou. O guardado de antes de voltar não
//!   confia nele: relê tudo e confere o hash de cada objeto que já estava no disco.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};

use super::disco::{self, como_u64, no_disco};
use super::escopo::{self, Escopo, Lista, Marca};
use super::{erro_disco, lixeira, pedido_invalido, poda, volta, ErroPontos, PASTA_DOS_PONTOS};
use crate::preludio::plano::{self, ArquivoLocal, EntradaDaCopia, Manifesto};

const PASTA_DOS_OBJETOS: &str = "objetos";
const PASTA_DOS_MANIFESTOS: &str = "manifestos";
const ARQUIVO_DOS_LIDOS: &str = "lidos.json";
const APP: &str = concat!("labirinto-vtt ", env!("CARGO_PKG_VERSION"));

/// Menos que isto livre no disco: nenhum ponto nasce.
pub(super) const MINIMO_LIVRE: u64 = 1024 * 1024 * 1024;
/// O que os pontos podem ocupar, sem a lixeira.
pub(super) const TETO: u64 = 500 * 1024 * 1024;
/// O manifesto de 70 arquivos tem uns 12 KiB.
pub(super) const MANIFESTO_MAX: u64 = 16 * 1024 * 1024;
/// Vezes que a foto é tentada, com a espera antes de cada uma.
const TENTATIVAS: usize = 3;
const ESPERAS_DA_FOTO_MS: [u64; TENTATIVAS] = [0, 100, 300];
/// O arquivo gravado há menos que isto é relido no ponto seguinte: duas gravações do mesmo
/// tamanho no mesmo instante do relógio teriam a mesma marca.
const ASSENTA_EM_MS: u64 = 2_000;
const NANOS_POR_MS: u64 = 1_000_000;
const MS_POR_SEGUNDO: u64 = 1_000;
/// A forma do id: cada `0` é um algarismo.
const MOLDE_DO_ID: &str = "0000-00-00T00-00-00-000Z";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Motivo {
    Salvar,
    Abrir,
    AntesDeRestaurar,
}

/// Uma linha da lista de pontos.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ponto {
    pub id: String,
    /// Milissegundos desde 1970, em UTC.
    pub quando: u64,
    pub motivo: Motivo,
    pub arquivos: u64,
    /// A soma do conteúdo citado.
    pub bytes: u64,
    /// Arquivos diferentes do ponto anterior (mudados, novos ou tirados). `None` = é o primeiro.
    pub mudaram: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Criacao {
    pub ponto: Ponto,
    /// `false` = nada mudou desde o último, e `ponto` é o último.
    pub criado: bool,
    pub avisos: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listagem {
    /// Do mais novo para o mais velho.
    pub pontos: Vec<Ponto>,
    pub bytes: u64,
    pub bytes_da_lixeira: u64,
}

/// A hora e o disco de quem pede: os testes inventam os dois.
pub(super) struct Ambiente {
    pub agora: u64,
    /// `None` = não deu para medir. O ponto é tentado mesmo assim: a gravação que não
    /// couber falha sem deixar nada pela metade.
    pub livre: Option<u64>,
    pub teto: u64,
}

impl Ambiente {
    pub(super) fn de(dados: &Path) -> Self {
        Self {
            agora: disco::agora_ms(),
            livre: crate::preludio::disco::espaco_livre_em(dados).ok(),
            teto: TETO,
        }
    }
}

/// Um manifesto lido e conferido.
#[derive(Debug, Clone)]
pub(super) struct PontoGuardado {
    pub id: String,
    pub motivo: Motivo,
    pub manifesto: Manifesto,
}

impl PontoGuardado {
    pub(super) fn arquivos(&self) -> &[EntradaDaCopia] {
        &self.manifesto.arquivos
    }
}

/// O manifesto no disco: o da cópia do Prelúdio mais o motivo.
#[derive(Serialize)]
struct ManifestoNoDisco<'a> {
    #[serde(flatten)]
    manifesto: &'a Manifesto,
    motivo: Motivo,
}

#[derive(Deserialize)]
struct SoOMotivo {
    motivo: Motivo,
}

/// Todos os pontos do disco, do mais velho para o mais novo.
#[derive(Debug, Default)]
pub(super) struct Todos {
    pub pontos: Vec<PontoGuardado>,
    /// Manifestos que não abriram. Com um que seja, nada é limpo.
    pub ilegiveis: usize,
}

/// O que se sabe de um arquivo já lido.
#[derive(Debug, Clone, Serialize, Deserialize)]
struct Lido {
    #[serde(flatten)]
    marca: Marca,
    sha256: String,
}

type Lidos = BTreeMap<String, Lido>;

/// A campanha num momento, com todos os objetos já no armazém.
#[derive(Debug)]
pub(super) struct Foto {
    pub arquivos: Vec<ArquivoLocal>,
    avisos: Vec<String>,
    lidos: Lidos,
}

pub(super) struct Armazem {
    dados: PathBuf,
    raiz: PathBuf,
    escopo: &'static Escopo,
}

fn sem_espaco() -> ErroPontos {
    ErroPontos::novo("sem_espaco", "Há menos de 1 GB livre no disco. O que foi salvo está salvo, mas o ponto da campanha não foi criado.")
}

fn mudando() -> ErroPontos {
    ErroPontos::novo(
        "mudando",
        "Um arquivo da campanha não parou de mudar, ou outro programa está com ele preso. O ponto não foi criado.",
    )
}

pub(super) fn ponto_invalido() -> ErroPontos {
    ErroPontos::novo("ponto_invalido", "Esse ponto está incompleto ou foi feito por um Labirinto mais novo. Nada foi mexido.")
}

fn ponto_nao_gravou() -> ErroPontos {
    erro_disco("Não deu para gravar o ponto da campanha no disco.")
}

/// `2026-12-14T01-30-05-123Z`: ordena igual à hora e serve de nome de arquivo no Windows.
pub(super) fn id_de(quando_ms: u64) -> String {
    let segundos = plano::carimbo(quando_ms);
    format!("{}-{:03}Z", segundos.trim_end_matches('Z'), quando_ms % MS_POR_SEGUNDO)
}

pub(super) fn eh_id(texto: &str) -> bool {
    texto.len() == MOLDE_DO_ID.len()
        && texto
            .bytes()
            .zip(MOLDE_DO_ID.bytes())
            .all(|(letra, molde)| if molde == b'0' { letra.is_ascii_digit() } else { letra == molde })
}

/// Confere os bytes de um manifesto, do disco ou do Google Drive: a forma de cada caminho
/// e de cada hash (`ler_manifesto` da cópia do Prelúdio), o motivo, e a data igual à do id.
pub(super) fn abrir_manifesto(id: &str, bytes: &[u8]) -> Result<PontoGuardado, ErroPontos> {
    // O motivo da recusa cita o caminho do arquivo: fica por aqui, não vai para a tela.
    let manifesto = plano::ler_manifesto(bytes).map_err(|_| ponto_invalido())?;
    let SoOMotivo { motivo } = serde_json::from_slice(bytes).map_err(|_| ponto_invalido())?;
    if id_de(manifesto.quando) != id {
        return Err(ponto_invalido());
    }
    Ok(PontoGuardado { id: id.to_owned(), motivo, manifesto })
}

/// O que estes pontos ocupam juntos: cada conteúdo uma vez.
pub(super) fn bytes_unicos<'a>(pontos: impl Iterator<Item = &'a PontoGuardado>) -> u64 {
    let mut vistos: HashSet<&str> = HashSet::new();
    pontos
        .flat_map(PontoGuardado::arquivos)
        .filter(|entrada| vistos.insert(entrada.sha256.as_str()))
        .fold(0_u64, |soma, entrada| soma.saturating_add(entrada.tamanho))
}

/// Quantos arquivos são diferentes entre os dois: mudados, novos e tirados.
fn quantos_mudaram(agora: &PontoGuardado, antes: &PontoGuardado) -> u64 {
    let mut de_antes: HashMap<&str, &str> =
        antes.arquivos().iter().map(|entrada| (entrada.caminho.as_str(), entrada.sha256.as_str())).collect();
    let mudados_e_novos = agora
        .arquivos()
        .iter()
        .filter(|entrada| de_antes.remove(entrada.caminho.as_str()) != Some(entrada.sha256.as_str()))
        .count();
    como_u64(mudados_e_novos + de_antes.len())
}

fn resumo(ponto: &PontoGuardado, anterior: Option<&PontoGuardado>) -> Ponto {
    Ponto {
        id: ponto.id.clone(),
        quando: ponto.manifesto.quando,
        motivo: ponto.motivo,
        arquivos: como_u64(ponto.arquivos().len()),
        bytes: ponto.arquivos().iter().fold(0_u64, |soma, entrada| soma.saturating_add(entrada.tamanho)),
        mudaram: anterior.map(|antes| quantos_mudaram(ponto, antes)),
    }
}

/// O ponto logo antes de `id`, numa lista do mais velho para o mais novo.
fn anterior_a<'a>(pontos: &'a [PontoGuardado], id: &str) -> Option<&'a PontoGuardado> {
    pontos.iter().rev().find(|ponto| ponto.id.as_str() < id)
}

impl Armazem {
    pub(super) fn abrir(dados: &Path) -> Result<Self, ErroPontos> {
        Ok(Self {
            dados: dados.to_path_buf(),
            raiz: dados.join(PASTA_DOS_PONTOS),
            escopo: escopo::escopo()?,
        })
    }

    pub(super) fn dados(&self) -> &Path {
        &self.dados
    }

    /// `<appData>/pontos`.
    pub(super) fn raiz(&self) -> &Path {
        &self.raiz
    }

    pub(super) fn escopo(&self) -> &'static Escopo {
        self.escopo
    }

    pub(super) fn pasta_dos_objetos(&self) -> PathBuf {
        self.raiz.join(PASTA_DOS_OBJETOS)
    }

    fn pasta_dos_manifestos(&self) -> PathBuf {
        self.raiz.join(PASTA_DOS_MANIFESTOS)
    }

    /// `hash` já conferido por `plano::eh_hash` (ou calculado aqui).
    pub(super) fn objeto(&self, hash: &str) -> PathBuf {
        self.pasta_dos_objetos().join(hash)
    }

    pub(super) fn arquivo_do_manifesto(&self, id: &str) -> PathBuf {
        self.pasta_dos_manifestos().join(format!("{id}.json"))
    }

    // -----------------------------------------------------------------------
    // Ler os pontos
    // -----------------------------------------------------------------------

    /// Lê e confere o manifesto ([`abrir_manifesto`]).
    pub(super) fn ler_ponto(&self, id: &str) -> Result<PontoGuardado, ErroPontos> {
        if !eh_id(id) {
            return Err(pedido_invalido("O ponto pedido não tem a forma esperada."));
        }
        let caminho = self.arquivo_do_manifesto(id);
        let lido = disco::com_paciencia(|| match std::fs::metadata(&caminho)?.len() {
            0..=MANIFESTO_MAX => std::fs::read(&caminho).map(Some),
            _ => Ok(None),
        });
        let bytes = match lido {
            Ok(Some(bytes)) => bytes,
            Ok(None) => return Err(ponto_invalido()),
            Err(erro) if erro.kind() == ErrorKind::NotFound => {
                return Err(ErroPontos::novo("nao_existe", "Esse ponto não está mais na lista."));
            }
            Err(_) => return Err(erro_disco("Não deu para ler o ponto no disco.")),
        };
        abrir_manifesto(id, &bytes)
    }

    pub(super) fn ler_todos(&self) -> Result<Todos, ErroPontos> {
        let nomes = disco::nomes_em(&self.pasta_dos_manifestos()).map_err(|_| erro_disco("Não deu para ler a lista de pontos."))?;
        let mut todos = Todos::default();
        for nome in nomes.iter().filter(|nome| !disco::eh_temporario(nome)) {
            // Um nome que não é de ponto também conta como ilegível: pode ser uma cópia
            // feita à mão, e a limpeza não pode supor que ela não cita nada.
            match disco::sem_json(nome).map(|id| self.ler_ponto(id)) {
                Some(Ok(ponto)) => todos.pontos.push(ponto),
                Some(Err(_)) | None => todos.ilegiveis += 1,
            }
        }
        todos.pontos.sort_by(|a, b| a.id.cmp(&b.id));
        Ok(todos)
    }

    /// O conteúdo de um objeto, conferido.
    pub(super) fn ler_objeto(&self, hash: &str) -> Result<Vec<u8>, ErroPontos> {
        let caminho = self.objeto(hash);
        let conteudo = disco::com_paciencia(|| std::fs::read(&caminho)).map_err(|_| ponto_invalido())?;
        if disco::hash_de(&conteudo) == hash {
            Ok(conteudo)
        } else {
            Err(ponto_invalido())
        }
    }

    /// Todos os objetos do ponto estão no disco, com o tamanho e o hash certos?
    pub(super) fn conferir(&self, ponto: &PontoGuardado) -> Result<(), ErroPontos> {
        let mut vistos: HashSet<&str> = HashSet::new();
        for entrada in ponto.arquivos().iter().filter(|entrada| vistos.insert(entrada.sha256.as_str())) {
            let inteiro = self.tem_objeto(&entrada.sha256, entrada.tamanho)
                && disco::hash_se_existe(&self.objeto(&entrada.sha256)).is_ok_and(|hash| hash.as_deref() == Some(entrada.sha256.as_str()));
            if !inteiro {
                return Err(ponto_invalido());
            }
        }
        Ok(())
    }

    fn tem_objeto(&self, hash: &str, tamanho: u64) -> bool {
        std::fs::metadata(self.objeto(hash)).is_ok_and(|info| info.is_file() && info.len() == tamanho)
    }

    // -----------------------------------------------------------------------
    // Fotografar a campanha
    // -----------------------------------------------------------------------

    pub(super) fn criar_pastas(&self) -> Result<(), ErroPontos> {
        for pasta in [self.pasta_dos_objetos(), self.pasta_dos_manifestos()] {
            std::fs::create_dir_all(pasta).map_err(|_| erro_disco("Não deu para criar a pasta dos pontos."))?;
        }
        Ok(())
    }

    /// `conferir` = não confiar em `lidos.json` nem em objeto que já estava no disco.
    pub(super) fn fotografar(&self, conferir: bool) -> Result<Foto, ErroPontos> {
        self.fotografar_vigiado(conferir, &mut || {})
    }

    /// `entre_as_listas` roda depois de ler e antes de conferir: é por onde os testes
    /// mudam um arquivo no meio da foto.
    fn fotografar_vigiado(&self, conferir: bool, entre_as_listas: &mut dyn FnMut()) -> Result<Foto, ErroPontos> {
        self.criar_pastas()?;
        let mut lidos = if conferir { Lidos::new() } else { self.ler_lidos() };
        for espera in ESPERAS_DA_FOTO_MS {
            std::thread::sleep(Duration::from_millis(espera));
            let Ok(antes) = self.escopo.listar(&self.dados) else {
                continue;
            };
            if !self.ler_os_que_mudaram(&antes, &mut lidos, conferir)? {
                continue;
            }
            entre_as_listas();
            let Ok(depois) = self.escopo.listar(&self.dados) else {
                continue;
            };
            if antes.arquivos == depois.arquivos {
                return Ok(foto_da_lista(&antes, lidos));
            }
        }
        Err(mudando())
    }

    /// Lê e guarda o que é novo ou mudou. `false` = um arquivo escapou (sumiu, cresceu ou
    /// está preso) e a foto tem de recomeçar.
    fn ler_os_que_mudaram(&self, lista: &Lista, lidos: &mut Lidos, conferir: bool) -> Result<bool, ErroPontos> {
        for (caminho, marca) in &lista.arquivos {
            let ja_lido = lidos
                .get(caminho)
                .is_some_and(|lido| marca.mexido.is_some() && lido.marca == *marca && self.tem_objeto(&lido.sha256, marca.tamanho));
            if ja_lido {
                continue;
            }
            if marca.tamanho > plano::TAMANHO_MAX {
                return Err(erro_disco("Um arquivo da campanha passa de 200 MB. O ponto não foi criado."));
            }
            let Ok(conteudo) = std::fs::read(no_disco(&self.dados, caminho)) else {
                return Ok(false);
            };
            if como_u64(conteudo.len()) != marca.tamanho {
                return Ok(false);
            }
            let sha256 = disco::hash_de(&conteudo);
            self.guardar_objeto(&sha256, &conteudo, conferir)?;
            lidos.insert(caminho.clone(), Lido { marca: marca.clone(), sha256 });
        }
        Ok(true)
    }

    fn guardar_objeto(&self, hash: &str, conteudo: &[u8], conferir: bool) -> Result<(), ErroPontos> {
        let caminho = self.objeto(hash);
        let ja_esta = self.tem_objeto(hash, como_u64(conteudo.len()))
            && (!conferir || disco::hash_do_arquivo(&caminho).is_ok_and(|real| real == hash));
        if ja_esta {
            return Ok(());
        }
        disco::gravar_com_troca(&caminho, conteudo).map_err(|_| ponto_nao_gravou())
    }

    /// Vazio quando nunca houve ou não abre: aí tudo é relido.
    fn ler_lidos(&self) -> Lidos {
        let mut lidos: Lidos = std::fs::read(self.raiz.join(ARQUIVO_DOS_LIDOS))
            .ok()
            .and_then(|texto| serde_json::from_slice(&texto).ok())
            .unwrap_or_default();
        lidos.retain(|_, lido| plano::eh_hash(&lido.sha256));
        lidos
    }

    /// Melhor esforço: sem este arquivo, o ponto seguinte só relê tudo.
    fn gravar_lidos(&self, lidos: &Lidos) {
        let limite = disco::agora_ms().saturating_sub(ASSENTA_EM_MS).saturating_mul(NANOS_POR_MS);
        let assentados: BTreeMap<&String, &Lido> =
            lidos.iter().filter(|(_, lido)| lido.marca.mexido.is_some_and(|mexido| mexido < limite)).collect();
        if let Ok(texto) = serde_json::to_vec(&assentados) {
            let _ = disco::gravar_com_troca(&self.raiz.join(ARQUIVO_DOS_LIDOS), &texto);
        }
    }

    // -----------------------------------------------------------------------
    // Gravar o ponto
    // -----------------------------------------------------------------------

    /// A hora do ponto novo: a de agora ou, se já há ponto neste milissegundo, o seguinte.
    fn hora_livre(&self, agora: u64) -> u64 {
        let mut quando = agora;
        while self.arquivo_do_manifesto(&id_de(quando)).exists() {
            quando += 1;
        }
        quando
    }

    fn gravar_manifesto(&self, ponto: &PontoGuardado) -> Result<(), ErroPontos> {
        let no_disco = ManifestoNoDisco { manifesto: &ponto.manifesto, motivo: ponto.motivo };
        let texto = serde_json::to_vec(&no_disco).map_err(|_| ponto_nao_gravou())?;
        disco::gravar_com_troca(&self.arquivo_do_manifesto(&ponto.id), &texto).map_err(|_| ponto_nao_gravou())
    }

    /// Cabe mais um ponto? O que a limpeza não pode tirar (os guardados, os citados na
    /// volta e o próprio ponto novo) tem de caber sozinho no teto. Com um manifesto
    /// ilegível a limpeza está parada, e aí vale o que o disco tem.
    fn cabe_no_teto(&self, antes: &Todos, novo: &PontoGuardado, teto: u64) -> bool {
        if antes.ilegiveis > 0 && disco::tamanho_da_pasta(&self.pasta_dos_objetos()) > teto {
            return false;
        }
        let citados = volta::citados(self).unwrap_or_default();
        let presos = antes
            .pontos
            .iter()
            .filter(|ponto| ponto.motivo == Motivo::AntesDeRestaurar || citados.contains(&ponto.id))
            .chain(std::iter::once(novo));
        bytes_unicos(presos) <= teto
    }
}

fn foto_da_lista(lista: &Lista, mut lidos: Lidos) -> Foto {
    lidos.retain(|caminho, _| lista.arquivos.contains_key(caminho));
    let arquivos = lidos
        .iter()
        .map(|(caminho, lido)| ArquivoLocal {
            caminho: caminho.clone(),
            sha256: lido.sha256.clone(),
            tamanho: lido.marca.tamanho,
            pelo_nome: false,
        })
        .collect();
    Foto { arquivos, avisos: lista.avisos(), lidos }
}

/// Cria um ponto da campanha, se ela mudou desde o último. O guardado de antes de voltar
/// nasce mesmo acima do teto, porque sem ele não há volta, e só deixa de nascer quando o
/// último ponto já é um guardado igual. Um ponto comum igual não serve: `volta.json` o
/// prenderia até a volta terminar, e depois a limpeza o levaria, com o estado de antes.
pub(super) fn criar(dados: &Path, motivo: Motivo, ambiente: &Ambiente) -> Result<Criacao, ErroPontos> {
    let armazem = Armazem::abrir(dados)?;
    let guardado = motivo == Motivo::AntesDeRestaurar;
    if ambiente.livre.is_some_and(|livre| livre < MINIMO_LIVRE) {
        return Err(sem_espaco());
    }
    let antes = armazem.ler_todos()?;
    let Foto { arquivos, mut avisos, lidos } = armazem.fotografar(guardado)?;
    if arquivos.is_empty() && !guardado {
        return Err(ErroPontos::novo("vazio", "Ainda não há campanha salva para guardar num ponto."));
    }
    armazem.gravar_lidos(&lidos);

    let quando = armazem.hora_livre(ambiente.agora);
    let novo = PontoGuardado {
        id: id_de(quando),
        motivo,
        manifesto: plano::manifesto(&arquivos, quando, APP),
    };
    let igual_ao_ultimo = antes
        .pontos
        .last()
        .filter(|ultimo| !guardado || ultimo.motivo == Motivo::AntesDeRestaurar)
        .filter(|ultimo| plano::assinatura(ultimo.arquivos()) == plano::assinatura(novo.arquivos()));
    if let Some(ultimo) = igual_ao_ultimo {
        let ponto = resumo(ultimo, anterior_a(&antes.pontos, &ultimo.id));
        return Ok(Criacao { ponto, criado: false, avisos });
    }
    if !guardado && !armazem.cabe_no_teto(&antes, &novo, ambiente.teto) {
        // Os objetos que a foto acabou de gravar não são de ponto nenhum.
        let _ = poda::podar(&armazem, ambiente, None);
        return Err(ErroPontos::novo(
            "teto",
            "Os pontos que não podem sair já ocupam 500 MB. O que foi salvo está salvo, mas nenhum ponto novo nasce.",
        ));
    }

    armazem.gravar_manifesto(&novo)?;
    match poda::podar(&armazem, ambiente, Some(&novo.id)) {
        Ok(limpeza) if limpeza.parada => {
            avisos.push("Um ponto guardado não abre. Enquanto ele estiver lá, os pontos velhos não são limpos.".to_owned());
        }
        Ok(limpeza) if limpeza.acima_do_teto => {
            avisos.push("Os pontos passaram de 500 MB, e o que sobrou não pode sair.".to_owned());
        }
        Ok(_) => {}
        Err(_) => avisos.push("O ponto foi criado, mas não deu para limpar os velhos.".to_owned()),
    }
    let ponto = resumo(&novo, anterior_a(&antes.pontos, &novo.id));
    Ok(Criacao { ponto, criado: true, avisos })
}

pub(super) fn listar(dados: &Path) -> Result<Listagem, ErroPontos> {
    let armazem = Armazem::abrir(dados)?;
    let todos = armazem.ler_todos()?;
    let pontos = todos.pontos.iter().rev().map(|ponto| resumo(ponto, anterior_a(&todos.pontos, &ponto.id))).collect();
    Ok(Listagem {
        pontos,
        bytes: disco::tamanho_da_pasta(&armazem.pasta_dos_objetos()),
        bytes_da_lixeira: lixeira::tamanho(&armazem),
    })
}

/// O texto de um arquivo do ponto. `None` = o ponto não tem esse arquivo.
pub(super) fn ler(dados: &Path, id: &str, caminho: &str) -> Result<Option<String>, ErroPontos> {
    if !plano::caminho_seguro(caminho) {
        return Err(pedido_invalido("O arquivo pedido não é da campanha."));
    }
    let armazem = Armazem::abrir(dados)?;
    let ponto = armazem.ler_ponto(id)?;
    let Some(entrada) = ponto.arquivos().iter().find(|entrada| entrada.caminho == caminho) else {
        return Ok(None);
    };
    let conteudo = armazem.ler_objeto(&entrada.sha256)?;
    String::from_utf8(conteudo).map(Some).map_err(|_| ponto_invalido())
}

// ---------------------------------------------------------------------------
// Testes (pastas temporárias, dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use std::time::SystemTime;

    use super::super::apoio::{ambiente, Pasta, Resultado, AGORA, UM_MINUTO};
    use super::*;

    const HA_UMA_HORA: Duration = Duration::from_secs(3_600);

    fn salvar(pasta: &Pasta, agora: u64) -> Result<Criacao, ErroPontos> {
        criar(pasta.dados(), Motivo::Salvar, &ambiente(agora))
    }

    #[test]
    fn o_id_e_a_hora_com_milissegundos() {
        assert_eq!(id_de(AGORA), "2026-12-14T01-30-05-123Z");
        assert!(eh_id(&id_de(0)));
        assert!(id_de(AGORA) < id_de(AGORA + 1));
        for torto in ["", "2026-12-14T01-30-05Z", "../2026-12-14T01-30-05-123Z", "2026-12-14T01-30-05-12xZ", "2026/12/14T01-30-05-123Z"] {
            assert!(!eh_id(torto), "{torto}");
        }
    }

    #[test]
    fn o_ponto_guarda_so_o_escopo_e_devolve_o_texto() -> Resultado {
        let pasta = Pasta::com_campanha("ponto")?;
        let criacao = salvar(&pasta, AGORA)?;
        assert!(criacao.criado && criacao.avisos.is_empty());
        assert_eq!((criacao.ponto.arquivos, criacao.ponto.mudaram), (7, None));
        assert_eq!(criacao.ponto.id, "2026-12-14T01-30-05-123Z");

        let id = &criacao.ponto.id;
        assert_eq!(ler(pasta.dados(), id, "maps/map_b/map.json")?.as_deref(), Some("mapa b, primeira versão"));
        for de_fora in ["contas/contas.json", "nuvem/campanhas.json", "maps/map_b/fundo.png", "maps/nao-existe/map.json"] {
            assert_eq!(ler(pasta.dados(), id, de_fora)?, None, "{de_fora}");
        }
        assert!(ler(pasta.dados(), id, "../fora.json").is_err_and(|erro| erro.codigo == "pedido_invalido"));
        assert!(ler(pasta.dados(), "../x", "maps/map_b/map.json").is_err_and(|erro| erro.codigo == "pedido_invalido"));
        assert!(ler(pasta.dados(), &id_de(1), "maps/map_b/map.json").is_err_and(|erro| erro.codigo == "nao_existe"));
        Ok(())
    }

    #[test]
    fn nada_mudou_nao_cria_mas_o_guardado_nasce_depois_de_um_ponto_comum() -> Resultado {
        let pasta = Pasta::com_campanha("nada-mudou")?;
        let primeiro = salvar(&pasta, AGORA)?.ponto;
        let de_novo = salvar(&pasta, AGORA + UM_MINUTO)?;
        assert!(!de_novo.criado);
        assert_eq!(de_novo.ponto, primeiro);

        let guardado = criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA + 2 * UM_MINUTO))?;
        assert!(guardado.criado);
        assert_eq!(guardado.ponto.mudaram, Some(0));
        assert_eq!(listar(pasta.dados())?.pontos.len(), 2);
        Ok(())
    }

    #[test]
    fn o_guardado_igual_ao_ultimo_guardado_e_o_proprio() -> Resultado {
        let pasta = Pasta::com_campanha("guardado-repetido")?;
        let guardar = |agora: u64| criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(agora));
        let guardado = guardar(AGORA)?;
        assert!(guardado.criado);
        let de_novo = guardar(AGORA + UM_MINUTO)?;
        assert!(!de_novo.criado);
        assert_eq!(de_novo.ponto, guardado.ponto);
        assert_eq!(listar(pasta.dados())?.pontos.len(), 1);

        pasta.gravar("maps/map_a/map.json", "mapa a, segunda versão")?;
        assert!(guardar(AGORA + 2 * UM_MINUTO)?.criado);
        Ok(())
    }

    #[test]
    fn mudaram_conta_mudado_novo_e_tirado_e_o_conteudo_repetido_mora_uma_vez() -> Resultado {
        let pasta = Pasta::com_campanha("mudaram")?;
        salvar(&pasta, AGORA)?;
        let objetos_antes = disco::nomes_em(&pasta.dados().join("pontos/objetos"))?.len();
        pasta.gravar("maps/map_a/map.json", "mapa a, segunda versão, maior")?;
        pasta.gravar("maps/map_c/map.json", "mapa a, segunda versão, maior")?;
        pasta.apagar("maps/map_b/map.json")?;
        let segundo = salvar(&pasta, AGORA + UM_MINUTO)?;
        assert_eq!(segundo.ponto.mudaram, Some(3));
        assert_eq!(disco::nomes_em(&pasta.dados().join("pontos/objetos"))?.len(), objetos_antes + 1);

        let lista = listar(pasta.dados())?;
        assert_eq!(lista.pontos.iter().map(|ponto| ponto.quando).collect::<Vec<_>>(), [AGORA + UM_MINUTO, AGORA]);
        assert!(lista.bytes > 0);
        assert_eq!(lista.bytes_da_lixeira, 0);
        Ok(())
    }

    #[test]
    fn dois_pontos_no_mesmo_milissegundo_tem_ids_diferentes() -> Resultado {
        let pasta = Pasta::com_campanha("mesmo-ms")?;
        salvar(&pasta, AGORA)?;
        pasta.gravar("maps/map_a/map.json", "mudou no mesmo instante")?;
        assert_eq!(salvar(&pasta, AGORA)?.ponto.quando, AGORA + 1);
        Ok(())
    }

    #[test]
    fn sem_espaco_ou_sem_campanha_nao_cria_nada() -> Resultado {
        let pasta = Pasta::com_campanha("sem-espaco")?;
        let cheio = Ambiente { livre: Some(MINIMO_LIVRE - 1), ..ambiente(AGORA) };
        for motivo in [Motivo::Salvar, Motivo::Abrir, Motivo::AntesDeRestaurar] {
            assert!(criar(pasta.dados(), motivo, &cheio).is_err_and(|erro| erro.codigo == "sem_espaco"));
        }
        assert!(pasta.foto_dos_pontos()?.is_empty());

        let vazia = Pasta::nova("sem-campanha")?;
        assert!(salvar(&vazia, AGORA).is_err_and(|erro| erro.codigo == "vazio"));
        // Quem perdeu tudo ainda pode voltar: o guardado do nada é um ponto.
        let guardado = criar(vazia.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA))?;
        assert_eq!(guardado.ponto.arquivos, 0);
        Ok(())
    }

    #[test]
    fn arquivo_que_muda_no_meio_e_relido() -> Resultado {
        let pasta = Pasta::com_campanha("muda-uma-vez")?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let mut vezes = 0;
        let mut falhou = None;
        let foto = armazem.fotografar_vigiado(false, &mut || {
            vezes += 1;
            if vezes == 1 {
                falhou = pasta.gravar("maps/map_a/map.json", "gravado no meio da foto").err();
            }
        })?;
        assert!(falhou.is_none());
        assert_eq!(vezes, 2);
        let mapa = foto.arquivos.iter().find(|arquivo| arquivo.caminho == "maps/map_a/map.json").ok_or("faltou o mapa")?;
        assert_eq!(mapa.sha256, disco::hash_de(b"gravado no meio da foto"));
        Ok(())
    }

    #[test]
    fn arquivo_que_nao_para_de_mudar_nao_vira_ponto() -> Resultado {
        let pasta = Pasta::com_campanha("muda-sempre")?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let mut vezes = 0;
        let mut falhou = None;
        let foto = armazem.fotografar_vigiado(false, &mut || {
            vezes += 1;
            // Cada vez maior: a marca muda mesmo que o relógio do disco não ande.
            falhou = pasta.gravar("maps/map_a/map.json", &"x".repeat(vezes)).err();
        });
        assert!(falhou.is_none());
        assert_eq!(vezes, TENTATIVAS);
        assert!(foto.is_err_and(|erro| erro.codigo == "mudando"));
        assert!(listar(pasta.dados())?.pontos.is_empty());
        Ok(())
    }

    #[test]
    fn o_guardado_rele_tudo_e_conserta_objeto_estragado() -> Resultado {
        let pasta = Pasta::com_campanha("guardado-rele")?;
        let antiga = SystemTime::now() - HA_UMA_HORA;
        pasta.mexido_em("maps/map_b/map.json", antiga)?;
        salvar(&pasta, AGORA)?;
        // O mesmo tamanho e a mesma hora: só quem relê percebe que o conteúdo é outro.
        pasta.gravar("maps/map_b/map.json", "mapa b, PRIMEIRA versão")?;
        pasta.mexido_em("maps/map_b/map.json", antiga)?;
        assert!(!salvar(&pasta, AGORA + UM_MINUTO)?.criado, "o ponto comum confia na hora e no tamanho");

        // E um objeto com o tamanho certo e o conteúdo errado.
        let hash = disco::hash_de("índice das pastas".as_bytes());
        pasta.gravar(&format!("pontos/objetos/{hash}"), "ÍNDICE DAS PASTAS")?;
        let guardado = criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(AGORA + 2 * UM_MINUTO))?.ponto;
        let armazem = Armazem::abrir(pasta.dados())?;
        armazem.conferir(&armazem.ler_ponto(&guardado.id)?)?;
        assert_eq!(ler(pasta.dados(), &guardado.id, "maps/map_b/map.json")?.as_deref(), Some("mapa b, PRIMEIRA versão"));
        Ok(())
    }

    #[test]
    fn ponto_pela_metade_nao_aparece_e_objeto_estragado_e_recusado() -> Resultado {
        let pasta = Pasta::com_campanha("pela-metade")?;
        let ponto = salvar(&pasta, AGORA)?.ponto;
        // Uma queda antes do rename deixa o rascunho do manifesto: não é ponto nem ilegível.
        pasta.gravar("pontos/manifestos/2026-12-14T01-31-05-123Z.json.tmp", r#"{"formato":1,"#)?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let todos = armazem.ler_todos()?;
        assert_eq!((todos.pontos.len(), todos.ilegiveis), (1, 0));

        let guardado = armazem.ler_ponto(&ponto.id)?;
        assert!(armazem.conferir(&guardado).is_ok());
        let hash = disco::hash_de("cena 1 do mapa a".as_bytes());
        pasta.gravar(&format!("pontos/objetos/{hash}"), "CENA 1 DO MAPA A")?;
        assert!(armazem.conferir(&guardado).is_err_and(|erro| erro.codigo == "ponto_invalido"));
        assert!(ler(pasta.dados(), &ponto.id, "maps/map_a/scenes/s1/map.json").is_err_and(|erro| erro.codigo == "ponto_invalido"));
        pasta.apagar(&format!("pontos/objetos/{hash}"))?;
        assert!(armazem.conferir(&guardado).is_err());
        Ok(())
    }

    #[test]
    fn manifesto_com_caminho_de_fora_ou_data_trocada_nao_abre() -> Resultado {
        let pasta = Pasta::nova("manifesto-torto")?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let hash = "a".repeat(64);
        let texto = |caminho: &str, quando: u64, motivo: &str| {
            format!(r#"{{"formato":1,"quando":{quando},"app":"teste","arquivos":[{{"caminho":"{caminho}","sha256":"{hash}","tamanho":1}}],"motivo":"{motivo}"}}"#)
        };
        let id = id_de(AGORA);
        let arquivo = format!("pontos/manifestos/{id}.json");
        pasta.gravar(&arquivo, &texto("maps/a/map.json", AGORA, "salvar"))?;
        assert!(armazem.ler_ponto(&id).is_ok());
        for torto in [texto("../fora.json", AGORA, "salvar"), texto("maps/a/map.json", AGORA + 1, "salvar"), texto("maps/a/map.json", AGORA, "outro")] {
            pasta.gravar(&arquivo, &torto)?;
            let erro = armazem.ler_ponto(&id).err().ok_or("devia recusar")?;
            assert_eq!(erro.codigo, "ponto_invalido");
            assert!(!erro.mensagem.contains("fora.json"), "a mensagem não cita arquivo");
        }
        assert_eq!(armazem.ler_todos()?.ilegiveis, 1);
        Ok(())
    }
}
