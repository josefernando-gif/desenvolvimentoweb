// ============================================================
// veiculos.js — lista + edição + 360° (Three.js) + histórico
// ============================================================

import {
    consultarPreco,
    consultarHistorico
} from "./api-fipe.js";

import {
    obterVeiculos,
    removerVeiculo,
    editarVeiculo
} from "./storage.js";

import {
    formatarMoedaManual,
    validarPlaca,
    validarKm
} from "./utils.js";
import { mostrarVisualizador360 } from "./visualizador-360.js";
import { prepararFotos } from "./imagens-veiculo.js";

const lista = document.getElementById("lista");
const filtroInput = document.getElementById("filtro");
const resumoLista = document.getElementById("resumo-lista");
const feedbackLista = document.getElementById("feedback-lista");

// Modal Editar
const modalEditar = document.getElementById("modal-editar");
const formEditar = document.getElementById("form-editar");
const editarSubtitulo = document.getElementById("editar-subtitulo");
const editarPlaca = document.getElementById("editar-placa");
const editarCor = document.getElementById("editar-cor");
const editarKm = document.getElementById("editar-km");
const editarCamposManuais = document.getElementById("editar-campos-manuais");
const editarCombustivel = document.getElementById("editar-combustivel");
const editarPreco = document.getElementById("editar-preco");
const editarObs = document.getElementById("editar-observacoes");
const editarFotosExterior = document.getElementById("editar-fotos-exterior");
const editarFotosInterior = document.getElementById("editar-fotos-interior");
const editarFotosMotor = document.getElementById("editar-fotos-motor");
const editarFotosPortaMalas = document.getElementById("editar-fotos-porta-malas");
const editarFotosAtual = document.getElementById("editar-fotos-atual");
const editarStatus = document.getElementById("editar-status");

// Modal Histórico
const modalHistorico = document.getElementById("modal-historico");
const historicoSubtitulo = document.getElementById("historico-subtitulo");
const historicoConteudo = document.getElementById("historico-conteudo");

let todosVeiculos = [];
let veiculoEmEdicao = null;
let cleanup360 = null;

// ---------- helpers ----------
function criarElemento(tag, texto, classe) {
    const elemento = document.createElement(tag);
    if (texto !== undefined && texto !== null) {
        elemento.textContent = texto;
    }
    if (classe) elemento.className = classe;
    return elemento;
}

function setFeedback(mensagem, tipo = "") {
    feedbackLista.textContent = mensagem;
    feedbackLista.className = tipo ? `status ${tipo}` : "status";
}

function formatarKm(km) {
    if (km === undefined || km === null || String(km).trim() === "") {
        return "Não informada";
    }
    const numero = Number(km);
    if (!Number.isFinite(numero)) return String(km);
    return `${numero.toLocaleString("pt-BR")} km`;
}

function formatarData(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

// ---------- render ----------
function renderizarLista() {
    const termo = filtroInput.value.trim().toLowerCase();
    const filtrados = todosVeiculos.filter((carro) => {
        if (!termo) return true;
        const alvo = [
            carro.marca,
            carro.modelo,
            carro.ano,
            carro.placa,
            carro.cor,
            carro.codigoFipe
        ].filter(Boolean).join(" ").toLowerCase();
        return alvo.includes(termo);
    });

    lista.innerHTML = "";

    if (todosVeiculos.length === 0) {
        resumoLista.textContent = "";
        lista.appendChild(criarElemento("p", "Nenhum veículo cadastrado.", "status"));
        return;
    }

    resumoLista.textContent = termo
        ? `Exibindo ${filtrados.length} de ${todosVeiculos.length} veículo(s).`
        : `${todosVeiculos.length} veículo(s) cadastrado(s).`;

    if (filtrados.length === 0) {
        lista.appendChild(criarElemento("p", "Nenhum veículo encontrado para o filtro informado.", "status"));
        return;
    }

    filtrados.forEach((carro) => {
        const card = document.createElement("div");
        card.className = "card";

        card.appendChild(criarElemento("h3", `${carro.marca} ${carro.modelo}`));
        card.appendChild(criarElemento("p", `Ano: ${carro.ano}`));
        if (carro.combustivel) {
            card.appendChild(criarElemento("p", `Combustível: ${carro.combustivel}`));
        }
        if (carro.placa) {
            card.appendChild(criarElemento("p", `Placa: ${carro.placa}`));
        }
        if (carro.cor) {
            card.appendChild(criarElemento("p", `Cor: ${carro.cor}`));
        }
        card.appendChild(criarElemento("p", `Quilometragem: ${formatarKm(carro.km)}`));
        card.appendChild(criarElemento("p", `Preço: ${carro.preco || "Não informado"}`));
        if (carro.referencia) {
            card.appendChild(criarElemento("p", `Referência: ${carro.referencia}`));
        }
        if (carro.codigoFipe) {
            card.appendChild(criarElemento("p", `Código FIPE: ${carro.codigoFipe}`));
        }
        if (carro.observacoes) {
            card.appendChild(criarElemento("p", `Observações: ${carro.observacoes}`));
        }
        const dataCad = formatarData(carro.criadoEm);
        if (dataCad) {
            card.appendChild(criarElemento("p", `Cadastrado em: ${dataCad}`));
        }

        const acoes = document.createElement("div");
        acoes.className = "card-acoes";

        const btnExterior360 = criarElemento("button", "Ver exterior 360°", "atualizar");
        btnExterior360.type = "button";
        btnExterior360.addEventListener("click", () => abrir360(carro, "exterior"));
        acoes.appendChild(btnExterior360);

        const btnInterior360 = criarElemento("button", "Ver interior 360°", "atualizar");
        btnInterior360.type = "button";
        btnInterior360.addEventListener("click", () => abrir360(carro, "interior"));
        acoes.appendChild(btnInterior360);

        const btnMotor360 = criarElemento("button", "Ver motor/capô aberto", "atualizar");
        btnMotor360.type = "button";
        btnMotor360.addEventListener("click", () => abrir360(carro, "motor"));
        acoes.appendChild(btnMotor360);

        const btnPortaMalas360 = criarElemento("button", "Ver porta-malas aberto", "atualizar");
        btnPortaMalas360.type = "button";
        btnPortaMalas360.addEventListener("click", () => abrir360(carro, "porta-malas"));
        acoes.appendChild(btnPortaMalas360);

        // Atualizar preço (somente se possuir códigos FIPE)
        if (carro.marcaCodigo && carro.modeloCodigo && carro.anoCodigo) {
            const btnAtualizar = criarElemento("button", "Atualizar preço", "atualizar");
            btnAtualizar.type = "button";
            btnAtualizar.addEventListener("click", () => atualizarPreco(carro.id, btnAtualizar));
            acoes.appendChild(btnAtualizar);
        }

        // Histórico
        const btnHist = criarElemento("button", "Histórico de preços", "atualizar");
        btnHist.type = "button";
        btnHist.addEventListener("click", () => mostrarHistorico(carro));
        acoes.appendChild(btnHist);

        // Editar
        const btnEditar = criarElemento("button", "Editar dados");
        btnEditar.type = "button";
        btnEditar.addEventListener("click", () => abrirModalEditar(carro));
        acoes.appendChild(btnEditar);

        // Excluir
        const btnExcluir = criarElemento("button", "Excluir", "excluir");
        btnExcluir.type = "button";
        btnExcluir.addEventListener("click", async () => {
            if (confirm(`Deseja excluir ${carro.marca} ${carro.modelo}?`)) {
                await removerVeiculo(carro.id);
                setFeedback("Veículo excluído com sucesso.", "sucesso");
                await mostrarVeiculos();
            }
        });
        acoes.appendChild(btnExcluir);

        card.appendChild(acoes);
        lista.appendChild(card);
    });
}

async function mostrarVeiculos() {
    try {
        const veiculos = await obterVeiculos();
        todosVeiculos = [...veiculos].sort((a, b) => {
            return new Date(b.criadoEm || 0) - new Date(a.criadoEm || 0);
        });
        renderizarLista();
    } catch (erro) {
        console.error(erro);
        setFeedback("Erro ao carregar veículos do banco de dados.", "erro");
    }
}

// ---------- atualizar preço ----------
async function atualizarPreco(id, botao) {
    const carro = todosVeiculos.find((v) => v.id === id);
    if (!carro) return;

    if (!carro.marcaCodigo || !carro.modeloCodigo || !carro.anoCodigo) {
        setFeedback("Este veículo foi cadastrado manualmente e não possui vínculo FIPE.", "erro");
        return;
    }

    const textoOriginal = botao.textContent;
    botao.disabled = true;
    botao.textContent = "Atualizando...";

    try {
        const dados = await consultarPreco(
            carro.marcaCodigo, carro.modeloCodigo, carro.anoCodigo
        );

        const historicoAtual = Array.isArray(carro.historicoPrecos)
            ? [...carro.historicoPrecos]
            : [];
        const ultimo = historicoAtual[historicoAtual.length - 1];
        if (!ultimo || ultimo.preco !== dados.Valor || ultimo.referencia !== dados.MesReferencia) {
            historicoAtual.push({
                data: new Date().toISOString(),
                preco: dados.Valor,
                referencia: dados.MesReferencia
            });
        }

        await editarVeiculo(id, {
            preco: dados.Valor,
            referencia: dados.MesReferencia,
            codigoFipe: dados.CodigoFipe,
            combustivel: dados.Combustivel,
            historicoPrecos: historicoAtual
        });

        setFeedback(`Preço de ${carro.marca} ${carro.modelo} atualizado para ${dados.Valor}.`, "sucesso");
        await mostrarVeiculos();
    } catch (erro) {
        console.error(erro);
        setFeedback("Erro ao atualizar preço na API FIPE.", "erro");
    } finally {
        botao.disabled = false;
        botao.textContent = textoOriginal;
    }
}

// ---------- histórico ----------
function fecharModalHistorico() {
    modalHistorico.classList.add("modal-oculto");
}

async function mostrarHistorico(carro) {
    historicoSubtitulo.textContent = `${carro.marca} ${carro.modelo} — ${carro.ano}`;
    historicoConteudo.innerHTML = "";

    const localSecao = criarElemento("div", null, "historico-bloco");
    localSecao.appendChild(criarElemento("h4", "Registros salvos no sistema"));

    const historicoLocal = Array.isArray(carro.historicoPrecos) ? carro.historicoPrecos : [];
    if (historicoLocal.length === 0) {
        localSecao.appendChild(criarElemento("p", "Nenhum histórico registrado localmente.", "status"));
    } else {
        [...historicoLocal].reverse().forEach((item) => {
            const linha = criarElemento("div", null, "historico-item");
            linha.appendChild(criarElemento("strong", item.preco || "Sem valor"));
            const meta = [item.referencia, formatarData(item.data)].filter(Boolean).join(" • ");
            linha.appendChild(criarElemento("span", meta));
            localSecao.appendChild(linha);
        });
    }
    historicoConteudo.appendChild(localSecao);

    if (carro.codigoFipe) {
        const extSecao = criarElemento("div", null, "historico-bloco");
        extSecao.appendChild(criarElemento("h4", `Histórico externo (FIPE ${carro.codigoFipe})`));
        const statusExt = criarElemento("p", "Consultando histórico externo...", "status");
        extSecao.appendChild(statusExt);
        historicoConteudo.appendChild(extSecao);

        modalHistorico.classList.remove("modal-oculto");

        const dados = await consultarHistorico(carro.codigoFipe);
        if (!dados) {
            statusExt.textContent = "Serviço externo de histórico indisponível no momento.";
        } else {
            statusExt.remove();
            const pre = document.createElement("pre");
            pre.className = "historico-json";
            pre.textContent = JSON.stringify(dados, null, 2);
            extSecao.appendChild(pre);
        }
    } else {
        modalHistorico.classList.remove("modal-oculto");
    }
}

// ---------- editar dados ----------
function fecharModalEditar() {
    modalEditar.classList.add("modal-oculto");
    veiculoEmEdicao = null;
}

function abrirModalEditar(carro) {
    veiculoEmEdicao = carro;
    editarSubtitulo.textContent = `${carro.marca} ${carro.modelo} — ${carro.ano}`;
    editarPlaca.value = carro.placa || "";
    editarCor.value = carro.cor || "";
    editarKm.value = carro.km !== undefined && carro.km !== null ? String(carro.km) : "";
    editarObs.value = carro.observacoes || "";
    editarStatus.textContent = "";
    editarStatus.className = "status";
    editarFotosExterior.value = "";
    editarFotosInterior.value = "";
    editarFotosMotor.value = "";
    editarFotosPortaMalas.value = "";
    const quantidadeExterior = Array.isArray(carro.fotosExterior) ? carro.fotosExterior.length : 0;
    const quantidadeInterior = Array.isArray(carro.fotosInterior) ? carro.fotosInterior.length : 0;
    const quantidadeMotor = Array.isArray(carro.fotosMotor) ? carro.fotosMotor.length : 0;
    const quantidadePortaMalas = Array.isArray(carro.fotosPortaMalas) ? carro.fotosPortaMalas.length : 0;
    editarFotosAtual.textContent = `Fotos atuais: ${quantidadeExterior} externas, ${quantidadeInterior} internas, ${quantidadeMotor} do motor/capô e ${quantidadePortaMalas} do porta-malas.`;

    const ehManual = carro.origem === "manual" || !carro.codigoFipe;
    editarCamposManuais.style.display = ehManual ? "block" : "none";
    if (ehManual) {
        editarCombustivel.value = carro.combustivel || "Flex";
        editarPreco.value = carro.preco && carro.preco !== "Não informado" ? carro.preco : "";
    }

    modalEditar.classList.remove("modal-oculto");
    editarPlaca.focus();
}

editarPlaca.addEventListener("input", () => {
    editarPlaca.value = editarPlaca.value.toUpperCase();
});

formEditar.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!veiculoEmEdicao) return;

    const kmRes = validarKm(editarKm.value);
    if (!kmRes.valida) {
        editarStatus.textContent = kmRes.erro;
        editarStatus.className = "status erro";
        editarKm.focus();
        return;
    }

    const placaRes = validarPlaca(editarPlaca.value);
    if (!placaRes.valida) {
        editarStatus.textContent = placaRes.erro;
        editarStatus.className = "status erro";
        editarPlaca.focus();
        return;
    }

    const atualizacao = {
        placa: placaRes.valor,
        cor: editarCor.value.trim(),
        km: kmRes.valor,
        observacoes: editarObs.value.trim()
    };

    if (editarFotosExterior.files.length > 0 && editarFotosExterior.files.length < 8) {
        editarStatus.textContent = "Selecione pelo menos 8 fotos externas ou deixe o campo vazio para manter as atuais.";
        editarStatus.className = "status erro";
        editarFotosExterior.focus();
        return;
    }
    if (editarFotosInterior.files.length > 0 && editarFotosInterior.files.length < 8) {
        editarStatus.textContent = "Selecione pelo menos 8 fotos internas ou deixe o campo vazio para manter as atuais.";
        editarStatus.className = "status erro";
        editarFotosInterior.focus();
        return;
    }
    for (const [input, nome] of [
        [editarFotosMotor, "motor/capô"],
        [editarFotosPortaMalas, "porta-malas"]
    ]) {
        if (input.files.length > 0 && input.files.length < 8) {
            editarStatus.textContent = `Selecione pelo menos 8 fotos de ${nome} ou deixe o campo vazio para manter as atuais.`;
            editarStatus.className = "status erro";
            input.focus();
            return;
        }
    }

    const ehManual = veiculoEmEdicao.origem === "manual" || !veiculoEmEdicao.codigoFipe;
    if (ehManual) {
        const precoFmt = formatarMoedaManual(editarPreco.value);
        if (precoFmt === null) {
            editarStatus.textContent = "Informe um valor numérico válido ou deixe em branco.";
            editarStatus.className = "status erro";
            editarPreco.focus();
            return;
        }
        atualizacao.combustivel = editarCombustivel.value;
        atualizacao.preco = precoFmt;
    }

    try {
        if (editarFotosExterior.files.length > 0) {
            atualizacao.fotosExterior = await prepararFotos(editarFotosExterior);
        }
        if (editarFotosInterior.files.length > 0) {
            atualizacao.fotosInterior = await prepararFotos(editarFotosInterior);
        }
        if (editarFotosMotor.files.length > 0) {
            atualizacao.fotosMotor = await prepararFotos(editarFotosMotor);
        }
        if (editarFotosPortaMalas.files.length > 0) {
            atualizacao.fotosPortaMalas = await prepararFotos(editarFotosPortaMalas);
        }
        await editarVeiculo(veiculoEmEdicao.id, atualizacao);
        fecharModalEditar();
        setFeedback("Dados do veículo atualizados com sucesso.", "sucesso");
        await mostrarVeiculos();
    } catch (erro) {
        console.error(erro);
        editarStatus.textContent = erro.message || "Erro ao salvar alterações.";
        editarStatus.className = "status erro";
    }
});

// ---------- Fotos em sequência para visualização 360° ----------
function abrir360(carro, tipo) {
    if (cleanup360) cleanup360();

    const modal = document.getElementById("modal-360");
    const titulo360 = document.getElementById("titulo-360");
    const nomes = {
        exterior: "exterior",
        interior: "interior",
        motor: "motor com capô aberto",
        "porta-malas": "porta-malas aberto"
    };
    titulo360.textContent = `Fotos 360° do ${nomes[tipo]} — ${carro.marca} ${carro.modelo}`;

    modal.classList.remove("modal-oculto");

    const container = document.getElementById("canvas-360");
    const fotos = {
        exterior: carro.fotosExterior,
        interior: carro.fotosInterior,
        motor: carro.fotosMotor,
        "porta-malas": carro.fotosPortaMalas
    }[tipo];
    const limparFotos = mostrarVisualizador360(container, fotos, nomes[tipo]);

    const encerrar = () => {
        limparFotos();
        modal.classList.add("modal-oculto");
        if (cleanup360 === encerrar) cleanup360 = null;
    };

    cleanup360 = encerrar;
    document.getElementById("fechar-360").onclick = encerrar;
}

// ---------- eventos globais de modal e filtro ----------
filtroInput.addEventListener("input", renderizarLista);

document.getElementById("fechar-editar").addEventListener("click", fecharModalEditar);
document.getElementById("fechar-historico").addEventListener("click", fecharModalHistorico);

[document.getElementById("modal-360"), modalEditar, modalHistorico].forEach((modal) => {
    modal.addEventListener("click", (e) => {
        if (e.target !== modal) return;
        if (modal.id === "modal-360" && cleanup360) cleanup360();
        else if (modal === modalEditar) fecharModalEditar();
        else if (modal === modalHistorico) fecharModalHistorico();
    });
});

window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (cleanup360) cleanup360();
    if (!modalEditar.classList.contains("modal-oculto")) fecharModalEditar();
    if (!modalHistorico.classList.contains("modal-oculto")) fecharModalHistorico();
});

// ---------- start ----------
mostrarVeiculos();
