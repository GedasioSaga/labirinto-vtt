//! OS PONTOS NO GOOGLE DRIVE: a mesma conta, a mesma raiz marcada e os mesmos `objetos/`
//! da cópia do Prelúdio (`preludio/drive.rs`), com os manifestos numa pasta só deles,
//! `pontos/`. Um Labirinto anterior aos pontos ignora essa pasta.
//!
//! - ENVIAR sobe o que falta: o último ponto de cada dia e todos os `antes-de-restaurar`,
//!   do mais novo para o mais velho, porque a conexão pode cair no meio e o mais novo é o
//!   que mais faz falta. O manifesto sobe depois de todos os objetos dele.
//! - TRAZER baixa um ponto para a lista deste computador, conferindo cada hash. Daí em
//!   diante a volta é a de sempre (`volta.rs`): há um caminho só para trocar os arquivos.
//! - SOZINHO, o envio roda uma vez por dia, depois de um ponto, e só com a conta já
//!   conectada. Sem conta não há nada a dizer. Ninguém espera por ele: a fila dos pontos
//!   só é ocupada para ler cada arquivo, nunca durante a conversa com o Google.
//!
//! Uma cópia por vez, do Prelúdio ou dos pontos, pela trava de `PreludioEstado`. Nada é
//! apagado no Drive.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::Path;

use serde::{Deserialize, Serialize};

use super::armazem::{self, Armazem, Motivo, PontoGuardado, MANIFESTO_MAX, MINIMO_LIVRE};
use super::{disco, erro_disco, exigir_a_vaga, pedido_invalido, poda, ErroPontos, PontosEstado};
use crate::preludio::copia::{Progresso, ResumoDaCopia};
use crate::preludio::drive::{self, CopiaNoDrive, Drive, Pastas, ResumoNoDrive};
use crate::preludio::plano::{self, EntradaDaCopia};
use crate::preludio::{ErroPreludio, PreludioEstado};

/// Onde os objetos de um ponto de lá esperam até estarem todos aqui. Fora de `objetos/`,
/// porque a limpeza varre o que nenhum ponto cita, e o manifesto só chega no fim.
const PASTA_TRAZENDO: &str = "trazendo";
const ARQUIVO_DOS_TRAZIDOS: &str = "trazidos.json";
const ARQUIVO_DO_ENVIO: &str = "envio.json";
/// Quanto a limpeza espera por um ponto trazido: ele costuma ser velho, e sem isto sairia
/// antes de o mestre voltar para ele. Depois disto ele continua no Drive.
const TRAZIDO_FICA_MS: u64 = 7 * 86_400_000;

/// Quem mostra o andamento do envio.
type Avisar<'a> = &'a (dyn Fn(Progresso) + Sync);

#[derive(Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Envio {
    /// Quantos pontos subiram.
    pub enviados: u64,
    /// O conteúdo que o Drive ainda não tinha.
    pub bytes_enviados: u64,
    pub avisos: Vec<String>,
}

/// Uma linha da lista do Drive. Sai das propriedades do manifesto, sem baixá-lo.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PontoNoDrive {
    /// O manifesto no Drive: o que o `pontos_trazer` recebe.
    pub drive_id: String,
    pub id: String,
    pub quando: u64,
    pub motivo: Motivo,
    pub arquivos: u64,
    pub bytes: u64,
}

impl PontoNoDrive {
    /// `None` = não é de um ponto: falta o motivo, ou a data não é a do nome.
    fn do_manifesto(manifesto: CopiaNoDrive) -> Option<Self> {
        let id = disco::sem_json(&manifesto.nome)?.to_owned();
        let motivo = serde_json::from_value(manifesto.motivo?.into()).ok()?;
        (armazem::id_de(manifesto.quando) == id).then_some(Self {
            drive_id: manifesto.id,
            id,
            quando: manifesto.quando,
            motivo,
            arquivos: manifesto.arquivos,
            bytes: manifesto.bytes,
        })
    }
}

/// O ponto está na lista deste computador.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Trazido {
    pub id: String,
}

fn eh_nome_de_ponto(nome: &str) -> bool {
    disco::sem_json(nome).is_some_and(armazem::eh_id)
}

/// Um trabalho curto no armazém, na fila dos pontos e com a vaga deste Labirinto. Nada que
/// fale com a rede entra aqui: a fila é a mesma do ponto que nasce ao salvar.
async fn no_armazem<T, F>(pontos: &PontosEstado, dados: &Path, fazer: F) -> Result<T, ErroPontos>
where
    T: Send + 'static,
    F: FnOnce(&Armazem) -> Result<T, ErroPontos> + Send + 'static,
{
    let dados = dados.to_path_buf();
    pontos
        .em_fila(move |vaga| {
            exigir_a_vaga(vaga, &dados)?;
            fazer(&Armazem::abrir(&dados)?)
        })
        .await
}

// ---------------------------------------------------------------------------
// Enviar
// ---------------------------------------------------------------------------

/// O último de cada dia e todos os `antes-de-restaurar`, do mais novo para o mais velho.
/// `pontos` vem do mais velho para o mais novo. O dia é o da limpeza ([`poda::dia`]).
fn os_que_sobem(pontos: Vec<PontoGuardado>) -> Vec<PontoGuardado> {
    let mut dias: HashSet<u64> = HashSet::new();
    pontos
        .into_iter()
        .rev()
        .filter(|ponto| {
            let ultimo_do_dia = dias.insert(poda::dia(ponto.manifesto.quando));
            ultimo_do_dia || ponto.motivo == Motivo::AntesDeRestaurar
        })
        .collect()
}

/// Os pontos que já estão no Drive.
async fn os_de_la(drive: &Drive<'_>, pastas: &Pastas) -> Result<Vec<PontoNoDrive>, ErroPontos> {
    let manifestos = drive.manifestos(pastas, eh_nome_de_ponto).await?;
    Ok(manifestos.into_iter().filter_map(PontoNoDrive::do_manifesto).collect())
}

/// Um envio em andamento.
struct Remessa<'a> {
    pontos: &'a PontosEstado,
    dados: &'a Path,
    drive: &'a Drive<'a>,
    pastas: &'a Pastas,
    /// Os hashes que o Drive já tem.
    la: HashSet<String>,
    avisar: Avisar<'a>,
    /// Objetos que subiram, de quantos faltavam.
    feitos: usize,
    total: usize,
    bytes: u64,
}

impl Remessa<'_> {
    /// Sobe os objetos que faltam e, só depois deles, o manifesto. `false` = um pedaço não
    /// abre neste computador, e o ponto não subiu.
    async fn subir(&mut self, ponto: &PontoGuardado) -> Result<bool, ErroPontos> {
        for entrada in ponto.arquivos() {
            if self.la.contains(&entrada.sha256) {
                continue;
            }
            (self.avisar)(Progresso::de("enviando", self.feitos, self.total));
            let hash = entrada.sha256.clone();
            let lido = no_armazem(self.pontos, self.dados, move |armazem| Ok(armazem.ler_objeto(&hash).ok())).await?;
            let Some(conteudo) = lido else {
                return Ok(false);
            };
            self.drive.enviar_objeto(self.pastas, &entrada.sha256, conteudo).await?;
            self.la.insert(entrada.sha256.clone());
            self.feitos += 1;
            self.bytes = self.bytes.saturating_add(entrada.tamanho);
        }

        // Os bytes do disco, como estão: o que um Labirinto mais novo tiver posto ali vai junto.
        let id = ponto.id.clone();
        let lido = no_armazem(self.pontos, self.dados, move |armazem| {
            let caminho = armazem.arquivo_do_manifesto(&id);
            Ok(disco::com_paciencia(|| std::fs::read(&caminho)).ok())
        })
        .await?;
        let Some(manifesto) = lido else {
            return Ok(false);
        };
        let motivo = serde_json::to_value(ponto.motivo).map_err(|_| erro_disco("Não deu para preparar o ponto para o Google Drive."))?;
        let resumo = ResumoNoDrive {
            quando: ponto.manifesto.quando,
            arquivos: disco::como_u64(ponto.arquivos().len()),
            bytes: ponto.arquivos().iter().fold(0_u64, |soma, entrada| soma.saturating_add(entrada.tamanho)),
            assinatura: &plano::assinatura(ponto.arquivos()),
            motivo: motivo.as_str(),
        };
        self.drive.enviar_manifesto(self.pastas, &format!("{}.json", ponto.id), manifesto, &resumo).await?;
        Ok(true)
    }
}

/// Sobe os pontos que faltam. Quem chama já tem a trava da cópia.
async fn enviar(pontos: &PontosEstado, dados: &Path, drive: &Drive<'_>, avisar: Avisar<'_>) -> Result<Envio, ErroPontos> {
    let escolhidos = no_armazem(pontos, dados, |armazem| Ok(os_que_sobem(armazem.ler_todos()?.pontos))).await?;
    if escolhidos.is_empty() {
        return Ok(Envio::default());
    }
    let pastas = drive.garantir_pastas(drive::PASTA_DOS_PONTOS).await?;
    let ja_foram: HashSet<String> = os_de_la(drive, &pastas).await?.into_iter().map(|ponto| ponto.id).collect();
    let faltam: Vec<&PontoGuardado> = escolhidos.iter().filter(|ponto| !ja_foram.contains(&ponto.id)).collect();
    if faltam.is_empty() {
        return Ok(Envio::default());
    }

    let la: HashSet<String> = drive.objetos(&pastas).await?.into_keys().collect();
    let sobem: HashSet<&str> = faltam
        .iter()
        .flat_map(|ponto| ponto.arquivos())
        .map(|entrada| entrada.sha256.as_str())
        .filter(|hash| !la.contains(*hash))
        .collect();
    let total = sobem.len();
    let mut remessa = Remessa { pontos, dados, drive, pastas: &pastas, la, avisar, feitos: 0, total, bytes: 0 };
    let mut envio = Envio::default();
    let mut incompletos = 0_usize;
    for ponto in faltam {
        if remessa.subir(ponto).await? {
            envio.enviados += 1;
            continue;
        }
        // Se a limpeza tirou o ponto no meio do envio, não falta nada a ninguém.
        let id = ponto.id.clone();
        if no_armazem(pontos, dados, move |armazem| Ok(armazem.arquivo_do_manifesto(&id).exists())).await? {
            incompletos += 1;
        }
    }
    envio.bytes_enviados = remessa.bytes;
    if incompletos > 0 {
        envio.avisos.push(format!("Pontos incompletos neste computador, que não foram para o Google Drive: {incompletos}."));
    }
    Ok(envio)
}

/// O `pontos_enviar`. Sem conta, nada sobe e não é erro; a conta que venceu é, porque o
/// mestre acha que os pontos estão indo.
pub(super) async fn enviar_agora(pontos: &PontosEstado, preludio: &PreludioEstado, dados: &Path) -> Result<Envio, ErroPontos> {
    if !preludio.conectado().await? {
        return Ok(Envio::default());
    }
    let _trava = preludio.travar_a_copia()?;
    enviar(pontos, dados, &preludio.drive().await?, &|_| {}).await
}

/// O envio do dia. `None` = não é hora: hoje já foi, não há conta, ou há outra cópia em
/// andamento. Só o envio que terminou conta: o que falhou é tentado no ponto seguinte.
pub(super) async fn enviar_sozinho(
    pontos: &PontosEstado,
    preludio: &PreludioEstado,
    dados: &Path,
    agora: u64,
) -> Result<Option<Envio>, ErroPontos> {
    let ja_foi = no_armazem(pontos, dados, move |armazem| Ok(ja_foi_hoje(armazem, agora))).await?;
    if ja_foi || !preludio.conectado().await? {
        return Ok(None);
    }
    let Ok(_trava) = preludio.travar_a_copia() else {
        return Ok(None);
    };
    let envio = enviar(pontos, dados, &preludio.drive().await?, &|_| {}).await?;
    no_armazem(pontos, dados, move |armazem| gravar_json(armazem, ARQUIVO_DO_ENVIO, &DiaDoEnvio { quando: agora })).await?;
    Ok(Some(envio))
}

/// Os pontos vão junto do "Copiar agora" do Prelúdio, também quando o Prelúdio está vazio.
/// Quem chama já tem a trava da cópia. A falha deles vira aviso: a cópia do Prelúdio vale.
pub(crate) async fn junto_da_copia(
    pontos: &PontosEstado,
    dados: &Path,
    drive: &Drive<'_>,
    copia: Result<ResumoDaCopia, ErroPreludio>,
    avisar: Avisar<'_>,
) -> Result<ResumoDaCopia, ErroPreludio> {
    // Sem conta ou sem rede para o Prelúdio, os pontos só repetiriam a mesma falha.
    if copia.as_ref().is_err_and(|erro| erro.codigo != "vazio") {
        return copia;
    }
    let envio = enviar(pontos, dados, drive, avisar).await;
    copia.map(|mut resumo| {
        match envio {
            Ok(envio) => resumo.avisos.extend(envio.avisos),
            Err(erro) => {
                resumo.avisos.push(format!("Os pontos da campanha não foram para o Google Drive desta vez. {}", erro.mensagem));
            }
        }
        resumo
    })
}

// ---------------------------------------------------------------------------
// Listar e trazer
// ---------------------------------------------------------------------------

/// Os pontos no Drive, do mais novo para o mais velho. Vazio sem conta, ou numa conta que
/// nunca recebeu um.
pub(super) async fn listar(preludio: &PreludioEstado) -> Result<Vec<PontoNoDrive>, ErroPontos> {
    if !preludio.conectado().await? {
        return Ok(Vec::new());
    }
    let drive = preludio.drive().await?;
    match drive.pastas_existentes(drive::PASTA_DOS_PONTOS).await? {
        Some(pastas) => os_de_la(&drive, &pastas).await,
        None => Ok(Vec::new()),
    }
}

/// Baixa um ponto do Drive para a lista deste computador. Ou ele entra inteiro, com cada
/// hash conferido, ou não entra nada.
pub(super) async fn trazer(
    pontos: &PontosEstado,
    preludio: &PreludioEstado,
    dados: &Path,
    drive_id: &str,
    agora: u64,
) -> Result<Trazido, ErroPontos> {
    if !drive::id_valido(drive_id) {
        return Err(pedido_invalido("O ponto pedido não tem a forma esperada."));
    }
    let _trava = preludio.travar_a_copia()?;
    let drive = preludio.drive().await?;
    let sumiu = || ErroPontos::novo("nao_existe", "Esse ponto não está mais no Google Drive. Atualize a lista.");
    let pastas = drive.pastas_existentes(drive::PASTA_DOS_PONTOS).await?.ok_or_else(sumiu)?;
    // Só um ponto da lista: a webview não aponta outro arquivo do Drive.
    let pedido = os_de_la(&drive, &pastas).await?.into_iter().find(|ponto| ponto.drive_id == drive_id).ok_or_else(sumiu)?;
    let bruto = drive.baixar(drive_id, teto_de(MANIFESTO_MAX)).await?;
    let ponto = armazem::abrir_manifesto(&pedido.id, &bruto)?;

    let resultado = trazer_inteiro(pontos, dados, &drive, &pastas, ponto, bruto, agora).await;
    // Deu certo ou não, o que sobrou ali não é de ninguém.
    let _ = no_armazem(pontos, dados, |armazem| {
        disco::apagar_pasta(&armazem.raiz().join(PASTA_TRAZENDO)).map_err(|_| nao_trouxe())
    })
    .await;
    resultado.map(|()| Trazido { id: pedido.id })
}

async fn trazer_inteiro(
    pontos: &PontosEstado,
    dados: &Path,
    drive: &Drive<'_>,
    pastas: &Pastas,
    ponto: PontoGuardado,
    bruto: Vec<u8>,
    agora: u64,
) -> Result<(), ErroPontos> {
    let faltam = {
        let ponto = ponto.clone();
        no_armazem(pontos, dados, move |armazem| separar_os_daqui(armazem, &ponto)).await?
    };
    let la = if faltam.is_empty() { HashMap::new() } else { drive.objetos(pastas).await? };
    // Falta um lá: melhor saber antes de baixar os outros.
    if faltam.iter().any(|entrada| !la.contains_key(&entrada.sha256)) {
        return Err(armazem::ponto_invalido());
    }
    for entrada in faltam {
        let objeto = la.get(&entrada.sha256).ok_or_else(armazem::ponto_invalido)?;
        let conteudo = drive.baixar(&objeto.id, teto_de(entrada.tamanho)).await?;
        no_armazem(pontos, dados, move |armazem| {
            if disco::como_u64(conteudo.len()) != entrada.tamanho || disco::hash_de(&conteudo) != entrada.sha256 {
                return Err(armazem::ponto_invalido());
            }
            separar(armazem, &entrada.sha256, &conteudo)
        })
        .await?;
    }
    no_armazem(pontos, dados, move |armazem| por_na_lista(armazem, &ponto, &bruto, agora)).await
}

fn teto_de(bytes: u64) -> usize {
    usize::try_from(bytes).unwrap_or(usize::MAX)
}

fn nao_trouxe() -> ErroPontos {
    erro_disco("Não deu para gravar no disco o ponto do Google Drive. Nada foi mexido.")
}

/// Grava em `trazendo/`, até o disco, um objeto já conferido.
fn separar(armazem: &Armazem, hash: &str, conteudo: &[u8]) -> Result<(), ErroPontos> {
    disco::gravar_ate_o_disco(&armazem.raiz().join(PASTA_TRAZENDO).join(hash), conteudo).map_err(|_| nao_trouxe())
}

/// Começa `trazendo/` com os objetos que este computador já tem inteiros. Devolve os que
/// faltam, cada conteúdo uma vez. É uma cópia, e não só uma conta, porque a limpeza de um
/// ponto novo pode tirar o daqui enquanto os outros são baixados.
fn separar_os_daqui(armazem: &Armazem, ponto: &PontoGuardado) -> Result<Vec<EntradaDaCopia>, ErroPontos> {
    let precisa = MINIMO_LIVRE.saturating_add(armazem::bytes_unicos(std::iter::once(ponto)));
    // `Err` = não deu para medir: tenta, e a gravação que não couber falha sem deixar nada.
    if crate::preludio::disco::espaco_livre_em(armazem.dados()).is_ok_and(|livre| livre < precisa) {
        return Err(ErroPontos::novo("sem_espaco", "Há menos de 1 GB livre no disco. O ponto não foi trazido do Google Drive."));
    }
    let pasta = armazem.raiz().join(PASTA_TRAZENDO);
    disco::apagar_pasta(&pasta).and_then(|()| std::fs::create_dir_all(&pasta)).map_err(|_| nao_trouxe())?;
    let mut vistos: HashSet<&str> = HashSet::new();
    let mut faltam = Vec::new();
    for entrada in ponto.arquivos().iter().filter(|entrada| vistos.insert(entrada.sha256.as_str())) {
        match armazem.ler_objeto(&entrada.sha256) {
            Ok(conteudo) => separar(armazem, &entrada.sha256, &conteudo)?,
            Err(_) => faltam.push(entrada.clone()),
        }
    }
    Ok(faltam)
}

/// Tudo conferido: os objetos entram no armazém e, por último, o manifesto. Um objeto que
/// aqui estava estragado é trocado pelo bom.
fn por_na_lista(armazem: &Armazem, ponto: &PontoGuardado, bruto: &[u8], agora: u64) -> Result<(), ErroPontos> {
    armazem.criar_pastas()?;
    let pasta = armazem.raiz().join(PASTA_TRAZENDO);
    let hashes: HashSet<&str> = ponto.arquivos().iter().map(|entrada| entrada.sha256.as_str()).collect();
    for hash in hashes {
        disco::renomear(&pasta.join(hash), &armazem.objeto(hash)).map_err(|_| nao_trouxe())?;
    }
    // Antes do manifesto: um ponto velho na lista sem esta marca sairia na limpeza seguinte.
    let mut marcados = ler_trazidos(armazem);
    marcados.retain(|_, quando| ainda_espera(*quando, agora));
    marcados.insert(ponto.id.clone(), agora);
    gravar_json(armazem, ARQUIVO_DOS_TRAZIDOS, &marcados)?;
    disco::gravar_com_troca(&armazem.arquivo_do_manifesto(&ponto.id), bruto).map_err(|_| nao_trouxe())
}

// ---------------------------------------------------------------------------
// Os arquivos deste módulo em `pontos/`
// ---------------------------------------------------------------------------

/// `envio.json`.
#[derive(Serialize, Deserialize)]
struct DiaDoEnvio {
    quando: u64,
}

/// Hoje já houve um envio sozinho? Sem o arquivo, ou se ele não abre, não: enviar de novo
/// só confere o que já está lá.
fn ja_foi_hoje(armazem: &Armazem, agora: u64) -> bool {
    std::fs::read(armazem.raiz().join(ARQUIVO_DO_ENVIO))
        .ok()
        .and_then(|texto| serde_json::from_slice::<DiaDoEnvio>(&texto).ok())
        .is_some_and(|envio| poda::dia(envio.quando) == poda::dia(agora))
}

/// `trazidos.json`: id → quando veio. O que não abre vale como vazio: no pior caso um
/// ponto trazido sai da lista, e ele continua no Drive.
fn ler_trazidos(armazem: &Armazem) -> BTreeMap<String, u64> {
    std::fs::read(armazem.raiz().join(ARQUIVO_DOS_TRAZIDOS))
        .ok()
        .and_then(|texto| serde_json::from_slice(&texto).ok())
        .unwrap_or_default()
}

/// `saturating_sub`: um relógio que voltou conta como recém-trazido.
fn ainda_espera(quando: u64, agora: u64) -> bool {
    agora.saturating_sub(quando) < TRAZIDO_FICA_MS
}

/// Os pontos trazidos do Drive que a limpeza ainda não pode tirar.
pub(super) fn trazidos(armazem: &Armazem, agora: u64) -> Vec<String> {
    ler_trazidos(armazem).into_iter().filter(|(_, quando)| ainda_espera(*quando, agora)).map(|(id, _)| id).collect()
}

fn gravar_json<T: Serialize>(armazem: &Armazem, nome: &str, valor: &T) -> Result<(), ErroPontos> {
    let texto = serde_json::to_vec(valor).map_err(|_| nao_trouxe())?;
    disco::gravar_com_troca(&armazem.raiz().join(nome), &texto).map_err(|_| erro_disco("Não deu para gravar na pasta dos pontos."))
}

// ---------------------------------------------------------------------------
// Testes (pastas temporárias, dados inventados, o Drive de mentira)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use std::time::Duration;

    use super::super::apoio::{ambiente, Pasta, Resultado, AGORA, UM_DIA, UM_MINUTO};
    use super::super::armazem::{self, criar, id_de, Criacao, Ponto};
    use super::super::{disco, volta};
    use super::*;
    use crate::preludio::drive_de_mentira::DriveDeMentira;
    use crate::preludio::{copia, plano};

    const FICHAS: &str = "pastas/pasta_x/rpg.json";
    const DO_ENVIO: &str = "pontos/envio.json";
    const RAIZ_DO_DRIVE: &str = "Labirinto - Prelúdio";

    /// Um computador com o Labirinto aberto. Os pontos vêm antes da pasta: a trava tem de
    /// ser solta para a pasta poder ser apagada.
    struct Computador {
        pontos: PontosEstado,
        preludio: PreludioEstado,
        pasta: Pasta,
    }

    impl Computador {
        fn novo(pasta: Pasta, preludio: PreludioEstado) -> Self {
            Self { pontos: PontosEstado::default(), preludio, pasta }
        }

        fn com_campanha(nome: &str, drive: &DriveDeMentira) -> std::io::Result<Self> {
            Ok(Self::novo(Pasta::com_campanha(nome)?, drive.preludio()))
        }

        fn vazio(nome: &str, drive: &DriveDeMentira) -> std::io::Result<Self> {
            Ok(Self::novo(Pasta::nova(nome)?, drive.preludio()))
        }

        fn dados(&self) -> &Path {
            self.pasta.dados()
        }

        fn salvar(&self, agora: u64) -> Result<Criacao, ErroPontos> {
            criar(self.dados(), Motivo::Salvar, &ambiente(agora))
        }

        fn lista(&self) -> Result<Vec<Ponto>, ErroPontos> {
            Ok(armazem::listar(self.dados())?.pontos)
        }

        async fn enviar(&self) -> Result<Envio, ErroPontos> {
            enviar_agora(&self.pontos, &self.preludio, self.dados()).await
        }

        async fn enviar_sozinho(&self, agora: u64) -> Result<Option<Envio>, ErroPontos> {
            enviar_sozinho(&self.pontos, &self.preludio, self.dados(), agora).await
        }

        async fn no_drive(&self) -> Result<Vec<PontoNoDrive>, ErroPontos> {
            listar(&self.preludio).await
        }

        async fn trazer(&self, drive_id: &str, agora: u64) -> Result<Trazido, ErroPontos> {
            trazer(&self.pontos, &self.preludio, self.dados(), drive_id, agora).await
        }

        /// O caminho da tela: guarda o de agora, marca a volta e reabre o app.
        fn voltar_para(&mut self, id: &str, agora: u64) -> Result<volta::Estado, Box<dyn std::error::Error>> {
            let guardado = criar(self.dados(), Motivo::AntesDeRestaurar, &ambiente(agora))?.ponto.id;
            volta::preparar(self.dados(), id, &guardado)?;
            self.pontos = PontosEstado::default();
            let trava = volta::ao_abrir(self.dados(), Duration::ZERO);
            assert!(trava.is_some(), "o app de antes soltou a trava");
            Ok(volta::pegar_a_ultima(self.dados())?.ok_or("faltou o resultado da volta")?.estado)
        }
    }

    /// O que a campanha inventada tem e entra num ponto (caminho → texto).
    fn do_ponto(pasta: &Pasta) -> std::io::Result<BTreeMap<String, String>> {
        let mut foto = pasta.foto()?;
        foto.retain(|caminho, _| caminho.ends_with(".json") && !caminho.starts_with("nuvem/") && !caminho.starts_with("contas/"));
        Ok(foto)
    }

    #[tokio::test]
    async fn ponto_vai_ao_drive_e_volta_igual() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let antigo = Computador::com_campanha("drive-ida", &drive)?;
        antigo.pasta.gravar("maps/map_grande/map.json", &"sala, porta e corredor; ".repeat(60_000))?;
        let ponto = antigo.salvar(AGORA)?.ponto;
        let campanha = do_ponto(&antigo.pasta)?;
        assert_eq!(campanha.len(), 8);
        let envio = antigo.enviar().await?;
        assert_eq!((envio.enviados, envio.bytes_enviados, envio.avisos.len()), (1, ponto.bytes, 0));

        // O computador se perdeu inteiro, com a campanha e o armazém. No novo, a pasta é vazia.
        drop(antigo);
        let mut novo = Computador::vazio("drive-volta", &drive)?;
        let la = novo.no_drive().await?;
        assert_eq!(la.len(), 1);
        assert_eq!((&la[0].id, la[0].quando, la[0].motivo), (&ponto.id, ponto.quando, ponto.motivo));
        assert_eq!((la[0].arquivos, la[0].bytes), (ponto.arquivos, ponto.bytes));

        let trazido = novo.trazer(&la[0].drive_id, AGORA + UM_DIA).await?;
        assert_eq!(trazido.id, ponto.id);
        assert_eq!(novo.lista()?, [ponto]);
        assert!(!novo.pasta.tem("pontos/trazendo"));
        assert_eq!(novo.voltar_para(&trazido.id, AGORA + UM_DIA)?, volta::Estado::Voltou);
        assert_eq!(novo.pasta.foto()?, campanha, "a campanha inteira, byte a byte, e nada além dela");
        Ok(())
    }

    #[tokio::test]
    async fn o_segundo_envio_nao_sobe_nada_e_o_do_dia_seguinte_so_o_que_mudou() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let pc = Computador::com_campanha("drive-de-novo", &drive)?;
        pc.salvar(AGORA)?;
        pc.enviar().await?;
        assert_eq!(drive.envios(), 8, "7 conteúdos e 1 manifesto");
        assert_eq!(pc.enviar().await?, Envio::default());
        assert_eq!(drive.envios(), 8);

        let texto = "mapa a, segunda versão";
        pc.pasta.gravar("maps/map_a/map.json", texto)?;
        pc.salvar(AGORA + UM_DIA)?;
        assert_eq!(pc.enviar().await?, Envio { enviados: 1, bytes_enviados: disco::como_u64(texto.len()), avisos: Vec::new() });
        assert_eq!(drive.envios(), 10);
        let ids: Vec<u64> = pc.no_drive().await?.iter().map(|ponto| ponto.quando).collect();
        assert_eq!(ids, [AGORA + UM_DIA, AGORA], "do mais novo para o mais velho");
        Ok(())
    }

    #[tokio::test]
    async fn a_copia_antiga_do_preludio_continua_listada_e_restaurada_no_mesmo_drive() -> Resultado {
        // Uma cópia escrita à mão, com os nomes que a 0.5.36 grava no Drive.
        let drive = DriveDeMentira::ligar().await?;
        let raiz = drive.por_pasta(None, RAIZ_DO_DRIVE, &[("labirintoPreludio", "1")]);
        let objetos = drive.por_pasta(Some(&raiz), "objetos", &[]);
        let copias = drive.por_pasta(Some(&raiz), "copias", &[]);
        let verbete = r#"{"titulo":"Verbete inventado, com acento: São Tomé"}"#;
        let (hash, tamanho) = (disco::hash_de(verbete.as_bytes()), verbete.len().to_string());
        drive.por_arquivo(&objetos, &hash, &[], verbete.as_bytes());
        let manifesto = format!(
            r#"{{"formato":1,"quando":1794173405000,"app":"labirinto-vtt 0.5.36","arquivos":[{{"caminho":"verbetes/inventado.json","sha256":"{hash}","tamanho":{tamanho}}}]}}"#
        );
        let propriedades = [("quando", "1794173405000"), ("arquivos", "1"), ("bytes", tamanho.as_str()), ("assinatura", "qualquer")];
        let copia_id = drive.por_arquivo(&copias, "2026-11-08T21-30-05Z.json", &propriedades, manifesto.as_bytes());

        let pc = Computador::com_campanha("drive-copia-antiga", &drive)?;
        pc.salvar(AGORA)?;
        assert_eq!(pc.enviar().await?.enviados, 1);
        assert_eq!(drive.nomes_em(RAIZ_DO_DRIVE), ["copias", "objetos", "pontos"], "a mesma raiz, e só uma pasta nova");
        assert_eq!(drive.nomes_em("copias").len(), 1);

        let do_pc = pc.preludio.drive().await.map_err(ErroPontos::from)?;
        let lista = copia::listar(&do_pc).await.map_err(ErroPontos::from)?;
        assert_eq!(lista.iter().map(|copia| (copia.id.as_str(), copia.arquivos)).collect::<Vec<_>>(), [(copia_id.as_str(), 1)]);
        copia::restaurar(pc.dados(), &do_pc, &copia_id, &|_| {}).await.map_err(ErroPontos::from)?;
        assert_eq!(pc.pasta.ler("preparo/verbetes/inventado.json").as_deref(), Some(verbete));
        Ok(())
    }

    #[tokio::test]
    async fn objeto_corrompido_no_drive_e_recusado_e_nada_entra_na_lista() -> Resultado {
        // O Google percebe (a lista mostra outro checksum) ou não (o download vem torto).
        for percebe in [false, true] {
            let drive = DriveDeMentira::ligar().await?;
            let antigo = Computador::com_campanha("drive-corrompido-ida", &drive)?;
            antigo.salvar(AGORA)?;
            antigo.enviar().await?;
            let hash = disco::hash_de("fichas, primeira versão".as_bytes());
            drive.estragar(&hash, "fichas, PRIMEIRA versão".as_bytes(), percebe)?;

            let novo = Computador::vazio("drive-corrompido-volta", &drive)?;
            let la = novo.no_drive().await?;
            let recusa = novo.trazer(&la[0].drive_id, AGORA).await;
            assert!(recusa.is_err_and(|erro| erro.codigo == "ponto_invalido"), "percebe: {percebe}");
            assert!(novo.lista()?.is_empty());
            assert!(novo.pasta.foto_dos_pontos()?.is_empty(), "nem objeto solto, nem rascunho");
        }
        Ok(())
    }

    #[tokio::test]
    async fn manifesto_torto_no_drive_e_recusado_e_o_que_nao_e_ponto_nem_aparece() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let pc = Computador::com_campanha("drive-manifesto-torto", &drive)?;
        let ponto = pc.salvar(AGORA)?.ponto;
        pc.enviar().await?;
        let la = pc.no_drive().await?;
        let torto = format!(
            r#"{{"formato":1,"quando":{AGORA},"app":"teste","arquivos":[{{"caminho":"../fora.json","sha256":"{}","tamanho":1}}],"motivo":"salvar"}}"#,
            disco::hash_de(b"x")
        );
        drive.estragar(&format!("{}.json", ponto.id), torto.as_bytes(), true)?;
        let novo = Computador::vazio("drive-manifesto-torto-volta", &drive)?;
        assert!(novo.trazer(&la[0].drive_id, AGORA).await.is_err_and(|erro| erro.codigo == "ponto_invalido"));
        assert!(novo.trazer("arquivo-999", AGORA).await.is_err_and(|erro| erro.codigo == "nao_existe"));
        assert!(novo.trazer("../fora", AGORA).await.is_err_and(|erro| erro.codigo == "pedido_invalido"));
        assert!(novo.pasta.foto_dos_pontos()?.is_empty());
        Ok(())
    }

    #[tokio::test]
    async fn queda_no_meio_do_envio_o_seguinte_completa() -> Resultado {
        // No meio dos 7 objetos, e entre o último objeto e o manifesto.
        for passam in [3, 7] {
            let drive = DriveDeMentira::ligar().await?;
            let pc = Computador::com_campanha("drive-queda", &drive)?;
            pc.salvar(AGORA)?;
            drive.cair_depois_de(Some(passam));
            assert!(pc.enviar().await.is_err_and(|erro| erro.codigo == "rede"));
            assert_eq!(drive.nomes_em("objetos").len(), passam);
            assert!(drive.nomes_em("pontos").is_empty(), "manifesto só com todos os objetos lá");

            drive.cair_depois_de(None);
            assert_eq!(pc.enviar().await?.enviados, 1);
            assert_eq!(drive.envios(), 8, "o que já estava lá não subiu de novo");
            assert_eq!(pc.no_drive().await?.len(), 1);
        }
        Ok(())
    }

    #[tokio::test]
    async fn rede_parada_no_meio_do_envio_nao_segura_o_ponto_de_quem_salva() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let pc = Computador::com_campanha("drive-mudo", &drive)?;
        pc.salvar(AGORA)?;
        drive.emudecer();
        // A mesma fila e a mesma vaga do comando `pontos_criar`.
        let salvar = async {
            drive.um_envio_sem_resposta().await;
            pc.pasta.gravar(FICHAS, "fichas, salvas com a rede parada")?;
            let criacao = no_armazem(&pc.pontos, pc.dados(), |armazem| {
                criar(armazem.dados(), Motivo::Salvar, &ambiente(AGORA + UM_MINUTO))
            });
            Ok::<_, Box<dyn std::error::Error>>(tokio::time::timeout(Duration::from_secs(20), criacao).await??.criado)
        };
        tokio::select! {
            envio = pc.enviar() => Err(format!("o envio terminou sem resposta: {envio:?}").into()),
            criado = salvar => {
                assert!(criado?);
                Ok(())
            }
        }
    }

    #[tokio::test]
    async fn sem_conta_e_silencio() -> Resultado {
        let pasta = Pasta::com_campanha("drive-sem-conta")?;
        let pc = Computador::novo(pasta, PreludioEstado::default());
        pc.salvar(AGORA)?;
        assert_eq!(pc.enviar().await?, Envio::default());
        assert_eq!(pc.enviar_sozinho(AGORA).await?, None);
        assert!(!pc.pasta.tem(DO_ENVIO), "o dia não conta como enviado: entrou a conta, sobe");
        assert!(pc.no_drive().await?.is_empty());
        // Só quem pede um ponto de lá ouve que falta a conta.
        assert!(pc.trazer("arquivo-1", AGORA).await.is_err_and(|erro| erro.codigo == "sem_conta"));
        Ok(())
    }

    #[tokio::test]
    async fn sozinho_envia_uma_vez_por_dia_e_o_que_falhou_tenta_de_novo() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let pc = Computador::com_campanha("drive-sozinho", &drive)?;
        pc.salvar(AGORA)?;
        assert_eq!(pc.enviar_sozinho(AGORA).await?.map(|envio| envio.enviados), Some(1));
        pc.pasta.gravar(FICHAS, "fichas, no fim da noite")?;
        pc.salvar(AGORA + UM_MINUTO)?;
        assert_eq!(pc.enviar_sozinho(AGORA + UM_MINUTO).await?, None);
        assert_eq!(drive.nomes_em("pontos").len(), 1);

        // No dia seguinte: sem rede, com outra cópia em andamento e, por fim, livre.
        let amanha = AGORA + UM_DIA;
        drive.cair_depois_de(Some(0));
        assert!(pc.enviar_sozinho(amanha).await.is_err());
        drive.cair_depois_de(None);
        {
            let _outra_copia = pc.preludio.travar_a_copia().map_err(ErroPontos::from)?;
            assert_eq!(pc.enviar_sozinho(amanha).await?, None);
            assert!(pc.enviar().await.is_err_and(|erro| erro.codigo == "ocupado"));
        }
        assert_eq!(pc.enviar_sozinho(amanha).await?.map(|envio| envio.enviados), Some(1), "o fim da noite de ontem");
        assert_eq!(drive.nomes_em("pontos").len(), 2);
        Ok(())
    }

    #[test]
    fn sobem_o_ultimo_de_cada_dia_e_todos_os_guardados_do_mais_novo_para_o_mais_velho() {
        let ponto = |quando: u64, motivo: Motivo| PontoGuardado { id: id_de(quando), motivo, manifesto: plano::manifesto(&[], quando, "teste") };
        let sobem = os_que_sobem(vec![
            ponto(AGORA - UM_DIA, Motivo::Salvar),
            ponto(AGORA - UM_DIA + UM_MINUTO, Motivo::AntesDeRestaurar),
            ponto(AGORA - UM_DIA + 2 * UM_MINUTO, Motivo::Salvar),
            ponto(AGORA, Motivo::Abrir),
            ponto(AGORA + UM_MINUTO, Motivo::Salvar),
        ]);
        let quando: Vec<u64> = sobem.iter().map(|ponto| ponto.manifesto.quando).collect();
        assert_eq!(quando, [AGORA + UM_MINUTO, AGORA - UM_DIA + 2 * UM_MINUTO, AGORA - UM_DIA + UM_MINUTO]);
        assert!(os_que_sobem(Vec::new()).is_empty());
    }

    #[tokio::test]
    async fn o_ponto_velho_que_foi_trazido_espera_a_volta_e_sai_dias_depois() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let antigo = Computador::com_campanha("drive-velho-ida", &drive)?;
        let velho = antigo.salvar(AGORA - 90 * UM_DIA)?.ponto.id;
        antigo.enviar().await?;

        // Aqui já há pontos de sobra para a limpeza tirar o de 90 dias atrás.
        let pc = Computador::com_campanha("drive-velho-volta", &drive)?;
        for n in 0..21 {
            pc.pasta.gravar("maps/map_a/map.json", &format!("mapa a, versão {n}"))?;
            pc.salvar(AGORA + n * UM_MINUTO)?;
        }
        let depois = AGORA + 30 * UM_MINUTO;
        let la = pc.no_drive().await?;
        pc.trazer(&la[0].drive_id, depois).await?;
        // O guardado de antes de voltar limpa os pontos velhos antes de a volta ser marcada.
        let guardado = criar(pc.dados(), Motivo::AntesDeRestaurar, &ambiente(depois))?.ponto.id;
        assert_eq!(volta::preparar(pc.dados(), &velho, &guardado)?.arquivos, 7);
        volta::desistir(pc.dados())?;

        pc.pasta.gravar("maps/map_a/map.json", "mapa a, dias depois")?;
        pc.salvar(depois + 8 * UM_DIA)?;
        assert!(pc.lista()?.iter().all(|ponto| ponto.id != velho));
        Ok(())
    }

    #[tokio::test]
    async fn o_copiar_agora_leva_os_pontos_e_a_falha_deles_e_so_um_aviso() -> Resultado {
        let drive = DriveDeMentira::ligar().await?;
        let pc = Computador::com_campanha("drive-copiar-agora", &drive)?;
        pc.salvar(AGORA)?;
        let do_pc = pc.preludio.drive().await.map_err(ErroPontos::from)?;
        let copiar = || async {
            let copia = copia::fazer(pc.dados(), &do_pc, &|_| {}).await;
            junto_da_copia(&pc.pontos, pc.dados(), &do_pc, copia, &|_| {}).await
        };

        // Sem Prelúdio a cópia dele diz que está vazia, e os pontos sobem assim mesmo.
        assert!(copiar().await.is_err_and(|erro| erro.codigo == "vazio"));
        assert_eq!(drive.nomes_em("pontos").len(), 1);

        // A conexão cai depois do objeto e do manifesto do Prelúdio: a cópia dele vale.
        pc.pasta.gravar("preparo/preparo.json", "{}")?;
        pc.pasta.gravar(FICHAS, "fichas, segunda versão")?;
        pc.salvar(AGORA + UM_DIA)?;
        drive.cair_depois_de(Some(2));
        let resumo = copiar().await.map_err(ErroPontos::from)?;
        assert_eq!((resumo.ultima.enviados, resumo.avisos.len()), (1, 1));
        assert_eq!(drive.nomes_em("pontos").len(), 1);
        Ok(())
    }
}
