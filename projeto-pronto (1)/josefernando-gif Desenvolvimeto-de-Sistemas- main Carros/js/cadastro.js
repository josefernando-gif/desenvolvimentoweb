// ============================================================
// cadastro.js — cadastro de veículos (FIPE + modo manual)
// ============================================================

import {
    listarMarcas,
    listarModelos,
    listarAnos,
    consultarPreco
} from "./api-fipe.js";

import { adicionarVeiculo } from "./storage.js";
import { prepararFotos } from "./imagens-veiculo.js";
import {
    formatarMoedaManual,
    validarPlaca,
    validarKm
} from "./utils.js";

const form = document.getElementById("form-cadastro");
const modoManualCheck = document.getElementById("modo-manual");
const secaoFipe = document.getElementById("secao-fipe");
const secaoManual = document.getElementById("secao-manual");

const marca = document.getElementById("marca");
const modelo = document.getElementById("modelo");
const ano = document.getElementById("ano");

const marcaManual = document.getElementById("marca-manual");
const modeloManual = document.getElementById("modelo-manual");
const anoManual = document.getElementById("ano-manual");
const combustivelManual = document.getElementById("combustivel-manual");
const precoManual = document.getElementById("preco-manual");

const placaInput = document.getElementById("placa");
const corInput = document.getElementById("cor");
const kmInput = document.getElementById("km");
const obsInput = document.getElementById("observacoes");
const fotosExteriorInput = document.getElementById("fotos-exterior");
const fotosInteriorInput = document.getElementById("fotos-interior");
const fotosMotorInput = document.getElementById("fotos-motor");
const fotosPortaMalasInput = document.getElementById("fotos-porta-malas");

const btnConsultar = document.getElementById("consultar");
const btnCadastrar = document.getElementById("cadastrar");
const preco = document.getElementById("preco");
const status = document.getElementById("status");
const detalhesFipe = document.getElementById("detalhes-fipe");

let veiculoAtual = null;
let salvando = false;
let reqModelosId = 0;
let reqAnosId = 0;
let reqPrecoId = 0;

// ---------- helpers ----------
function setStatus(mensagem, tipo = "") {
    status.textContent = mensagem;
    status.className = tipo ? `status ${tipo}` : "status";
}

function preencherSelect(elemento, dados, placeholder = "Selecione") {
    elemento.innerHTML = `<option value="">${placeholder}</option>`;
    dados.forEach((item) => {
        const option = document.createElement("option");
        option.value = item.codigo;
        option.textContent = item.nome;
        elemento.appendChild(option);
    });
}

function resetarFipeResultado() {
    veiculoAtual = null;
    reqPrecoId++;
    if (!modoManualCheck.checked) {
        preco.textContent = "R$ 0,00";
        detalhesFipe.style.display = "none";
        detalhesFipe.textContent = "";
    }
}

function atualizarModoUI() {
    const manual = modoManualCheck.checked;
    secaoFipe.style.display = manual ? "none" : "block";
    secaoManual.style.display = manual ? "block" : "none";
    btnConsultar.style.display = manual ? "none" : "block";
    setStatus("");

    if (manual) {
        detalhesFipe.style.display = "none";
        const formatado = formatarMoedaManual(precoManual.value);
        if (formatado === null) {
            preco.textContent = "Valor inválido";
        } else if (formatado === "Não informado") {
            preco.textContent = "Cadastro manual";
        } else {
            preco.textContent = formatado;
        }
    } else if (veiculoAtual) {
        preco.textContent = veiculoAtual.Valor;
        detalhesFipe.style.display = "block";
    } else {
        preco.textContent = "R$ 0,00";
        detalhesFipe.style.display = "none";
    }
}

// ---------- FIPE ----------
async function carregarMarcas() {
    try {
        const dados = await listarMarcas();
        preencherSelect(marca, dados, "Selecione a marca");
    } catch (erro) {
        preencherSelect(marca, [], "Erro ao carregar marcas");
        setStatus("Não foi possível carregar marcas da FIPE. Você pode ativar o cadastro manual acima.", "erro");
    }
}

async function consultarFipe() {
    if (!marca.value || !modelo.value || !ano.value) {
        setStatus("Selecione marca, modelo e ano antes de consultar.", "erro");
        return null;
    }

    const reqId = ++reqPrecoId;
    setStatus("Consultando preço FIPE...");
    btnConsultar.disabled = true;

    try {
        const dados = await consultarPreco(marca.value, modelo.value, ano.value);
        if (reqId !== reqPrecoId) return null;

        veiculoAtual = dados;
        preco.textContent = dados.Valor;
        detalhesFipe.textContent = `Código FIPE: ${dados.CodigoFipe} • Combustível: ${dados.Combustivel}`;
        detalhesFipe.style.display = "block";
        setStatus(`Referência FIPE: ${dados.MesReferencia}`, "sucesso");
        return dados;
    } catch (erro) {
        if (reqId !== reqPrecoId) return null;

        veiculoAtual = null;
        preco.textContent = "R$ 0,00";
        detalhesFipe.style.display = "none";
        setStatus("Não foi possível consultar o preço FIPE. Tente novamente ou use o cadastro manual.", "erro");
        return null;
    } finally {
        if (reqId === reqPrecoId) {
            btnConsultar.disabled = false;
        }
    }
}

// ---------- eventos ----------
modoManualCheck.addEventListener("change", atualizarModoUI);

precoManual.addEventListener("input", () => {
    if (!modoManualCheck.checked) return;
    const formatado = formatarMoedaManual(precoManual.value);
    if (formatado === null) {
        preco.textContent = "Valor inválido";
    } else if (formatado === "Não informado") {
        preco.textContent = "Cadastro manual";
    } else {
        preco.textContent = formatado;
    }
});

placaInput.addEventListener("input", () => {
    placaInput.value = placaInput.value.toUpperCase();
});

marca.addEventListener("change", async () => {
    const reqId = ++reqModelosId;
    reqAnosId++;

    modelo.disabled = true;
    ano.disabled = true;
    preencherSelect(modelo, [], "Selecione a marca");
    preencherSelect(ano, [], "Selecione o modelo");
    resetarFipeResultado();
    setStatus("");

    if (!marca.value) return;

    preencherSelect(modelo, [], "Carregando modelos...");
    try {
        const dados = await listarModelos(marca.value);
        if (reqId !== reqModelosId) return;
        preencherSelect(modelo, dados, "Selecione o modelo");
        modelo.disabled = false;
    } catch (erro) {
        if (reqId !== reqModelosId) return;
        preencherSelect(modelo, [], "Erro ao carregar modelos");
        setStatus("Erro ao carregar modelos da FIPE.", "erro");
    }
});

modelo.addEventListener("change", async () => {
    const reqId = ++reqAnosId;

    ano.disabled = true;
    preencherSelect(ano, [], "Selecione o modelo");
    resetarFipeResultado();
    setStatus("");

    if (!modelo.value) return;

    preencherSelect(ano, [], "Carregando anos...");
    try {
        const dados = await listarAnos(marca.value, modelo.value);
        if (reqId !== reqAnosId) return;
        preencherSelect(ano, dados, "Selecione o ano");
        ano.disabled = false;
    } catch (erro) {
        if (reqId !== reqAnosId) return;
        preencherSelect(ano, [], "Erro ao carregar anos");
        setStatus("Erro ao carregar anos da FIPE.", "erro");
    }
});

ano.addEventListener("change", async () => {
    resetarFipeResultado();
    setStatus("");
    if (ano.value) {
        await consultarFipe();
    }
});

btnConsultar.addEventListener("click", consultarFipe);

form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (salvando) return;

    const kmRes = validarKm(kmInput.value);
    if (!kmRes.valida) {
        setStatus(kmRes.erro, "erro");
        kmInput.focus();
        return;
    }

    const placaRes = validarPlaca(placaInput.value);
    if (!placaRes.valida) {
        setStatus(placaRes.erro, "erro");
        placaInput.focus();
        return;
    }

    if (fotosExteriorInput.files.length < 8 || fotosInteriorInput.files.length < 8) {
        setStatus("Selecione pelo menos 8 fotos do exterior e 8 fotos do interior para habilitar a visualização 360°.", "erro");
        (fotosExteriorInput.files.length < 8 ? fotosExteriorInput : fotosInteriorInput).focus();
        return;
    }
    for (const [input, nome] of [
        [fotosMotorInput, "motor/capô"],
        [fotosPortaMalasInput, "porta-malas"]
    ]) {
        if (input.files.length > 0 && input.files.length < 8) {
            setStatus(`Envie pelo menos 8 fotos para a sequência de ${nome} ou deixe o campo vazio.`, "erro");
            input.focus();
            return;
        }
    }

    const cor = corInput.value.trim();
    const observacoes = obsInput.value.trim();

    let veiculo;

    if (modoManualCheck.checked) {
        const m = marcaManual.value.trim();
        const mod = modeloManual.value.trim();
        const a = anoManual.value.trim();

        if (!m || !mod || !a) {
            setStatus("Preencha marca, modelo e ano no cadastro manual.", "erro");
            if (!m) marcaManual.focus();
            else if (!mod) modeloManual.focus();
            else anoManual.focus();
            return;
        }

        const valorFormatado = formatarMoedaManual(precoManual.value);
        if (valorFormatado === null) {
            setStatus("Informe um valor numérico válido ou deixe em branco.", "erro");
            precoManual.focus();
            return;
        }

        veiculo = {
            origem: "manual",
            marcaCodigo: null,
            modeloCodigo: null,
            anoCodigo: null,
            marca: m,
            modelo: mod,
            ano: a,
            placa: placaRes.valor,
            cor,
            km: kmRes.valor,
            observacoes,
            preco: valorFormatado,
            referencia: "Cadastro manual",
            codigoFipe: "",
            combustivel: combustivelManual.value
        };
    } else {
        if (!marca.value || !modelo.value || !ano.value) {
            setStatus("Selecione marca, modelo e ano do veículo.", "erro");
            if (!marca.value) marca.focus();
            else if (!modelo.value) modelo.focus();
            else ano.focus();
            return;
        }

        if (!veiculoAtual) {
            const dados = await consultarFipe();
            if (!dados) return;
        }

        veiculo = {
            origem: "fipe",
            marcaCodigo: marca.value,
            modeloCodigo: modelo.value,
            anoCodigo: ano.value,
            marca: marca.options[marca.selectedIndex].text,
            modelo: modelo.options[modelo.selectedIndex].text,
            ano: ano.options[ano.selectedIndex].text,
            placa: placaRes.valor,
            cor,
            km: kmRes.valor,
            observacoes,
            preco: veiculoAtual.Valor,
            referencia: veiculoAtual.MesReferencia,
            codigoFipe: veiculoAtual.CodigoFipe,
            combustivel: veiculoAtual.Combustivel
        };
    }

    salvando = true;
    btnCadastrar.disabled = true;
    btnCadastrar.textContent = "Preparando fotos...";

    try {
        veiculo.fotosExterior = await prepararFotos(fotosExteriorInput);
        veiculo.fotosInterior = await prepararFotos(fotosInteriorInput);
        if (fotosMotorInput.files.length > 0) {
            veiculo.fotosMotor = await prepararFotos(fotosMotorInput);
        }
        if (fotosPortaMalasInput.files.length > 0) {
            veiculo.fotosPortaMalas = await prepararFotos(fotosPortaMalasInput);
        }
        btnCadastrar.textContent = "Salvando veículo...";
        const salvo = await adicionarVeiculo(veiculo);
        setStatus("Veículo cadastrado e publicado na página inicial! Redirecionando...", "sucesso");
        setTimeout(() => {
            window.location.href = `../index.html?veiculo=${encodeURIComponent(salvo.id)}#catalogo`;
        }, 450);
    } catch (erro) {
        console.error(erro);
        setStatus(erro.message || "Erro ao salvar veículo no banco de dados.", "erro");
        salvando = false;
        btnCadastrar.disabled = false;
        btnCadastrar.textContent = "Cadastrar veículo e publicar na vitrine";
    }
});

carregarMarcas();
