import { obterVeiculos } from "./storage.js";
import { mostrarVisualizador360 } from "./visualizador-360.js";

const grade = document.getElementById("grade-carros");
const statusCatalogo = document.getElementById("status-catalogo");
const campoBusca = document.getElementById("busca-carros");
const semResultados = document.getElementById("sem-resultados");
const catalogoVazio = document.getElementById("catalogo-vazio");
const filtros = [...document.querySelectorAll(".filtro-categoria")];
const modal = document.getElementById("modal-veiculo");
const tituloModal = document.getElementById("modal-veiculo-titulo");
const containerVisualizador = document.getElementById("visualizador-galeria");
const abasFotos = [...document.querySelectorAll(".aba-foto")];
let veiculos = [];
let categoriaSelecionada = "Todos";
let veiculoSelecionado = null;
let tipoSelecionado = "exterior";
let limparVisualizador = null;
const urlsTemporarias = [];

function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function inferirCategoria(veiculo) {
    const texto = normalizar(`${veiculo.modelo || ""} ${veiculo.observacoes || ""}`);
    if (/\b(suv|cross|compass|creta|tracker|t-cross|kicks|hr-v|renegade|duster|hilux|ranger)\b/.test(texto)) {
        return "SUV";
    }
    if (/\b(seda|sedan|civic|corolla|sentra|virtus|cruze|city)\b/.test(texto)) {
        return "Sedã";
    }
    return "Hatch";
}

function criarElemento(tag, texto, classe) {
    const elemento = document.createElement(tag);
    if (texto !== undefined) elemento.textContent = texto;
    if (classe) elemento.className = classe;
    return elemento;
}

function abrirGaleria(veiculo, tipo = "exterior") {
    if (limparVisualizador) limparVisualizador();
    veiculoSelecionado = veiculo;
    tipoSelecionado = tipo;
    tituloModal.textContent = `${veiculo.marca} ${veiculo.modelo} — ${veiculo.ano || "ano não informado"}`;
    modal.classList.remove("modal-oculto");
    atualizarGaleria();
    document.getElementById("fechar-galeria").focus();
}

function atualizarGaleria() {
    if (limparVisualizador) limparVisualizador();
    for (const aba of abasFotos) {
        const ativa = aba.dataset.tipo === tipoSelecionado;
        aba.classList.toggle("ativo", ativa);
        aba.setAttribute("aria-pressed", String(ativa));
    }

    const fotos = {
        exterior: veiculoSelecionado.fotosExterior,
        interior: veiculoSelecionado.fotosInterior,
        motor: veiculoSelecionado.fotosMotor,
        "porta-malas": veiculoSelecionado.fotosPortaMalas
    }[tipoSelecionado];
    const descricoes = {
        exterior: "exterior",
        interior: "interior",
        motor: "motor com capô aberto",
        "porta-malas": "porta-malas aberto"
    };
    limparVisualizador = mostrarVisualizador360(
        containerVisualizador,
        fotos,
        descricoes[tipoSelecionado]
    );
}

function fecharGaleria() {
    if (limparVisualizador) {
        limparVisualizador();
        limparVisualizador = null;
    }
    modal.classList.add("modal-oculto");
    veiculoSelecionado = null;
}

function criarCard(veiculo) {
    const categoria = inferirCategoria(veiculo);
    const artigo = criarElemento("article", undefined, "card-carro");
    artigo.dataset.categoria = categoria;
    artigo.dataset.busca = normalizar(`${veiculo.marca} ${veiculo.modelo} ${veiculo.ano} ${veiculo.cor}`);
    artigo.dataset.id = String(veiculo.id);

    const fotosExterior = Array.isArray(veiculo.fotosExterior) ? veiculo.fotosExterior : [];
    if (fotosExterior[0] instanceof Blob) {
        const imagem = criarElemento("img", undefined, "imagem-carro");
        const url = URL.createObjectURL(fotosExterior[0]);
        urlsTemporarias.push(url);
        imagem.src = url;
        imagem.alt = `Foto real do exterior de ${veiculo.marca} ${veiculo.modelo}`;
        imagem.loading = "lazy";
        artigo.append(imagem);
    } else {
        artigo.append(criarElemento("div", "Fotos não cadastradas", "sem-foto-carro"));
    }

    const conteudo = criarElemento("div", undefined, "conteudo-card-carro");
    conteudo.append(criarElemento("span", categoria, "etiqueta-carro"));
    conteudo.append(criarElemento("h3", `${veiculo.marca} ${veiculo.modelo}`));
    conteudo.append(criarElemento("p", `${veiculo.ano || "Ano não informado"}${veiculo.cor ? ` · ${veiculo.cor}` : ""}`, "descricao-carro"));
    conteudo.append(criarElemento("span", veiculo.referencia && veiculo.origem === "fipe" ? "Preço FIPE cadastrado" : "Preço informado", "legenda-preco"));
    conteudo.append(criarElemento("strong", veiculo.preco || "Preço não informado", "preco-carro"));
    if (veiculo.km !== undefined && veiculo.km !== null && String(veiculo.km).trim()) {
        conteudo.append(criarElemento("span", `${Number(veiculo.km).toLocaleString("pt-BR")} km`, "ano-carro"));
    }

    const acoes = criarElemento("div", undefined, "acoes-fotos-carro");
    const exterior = criarElemento("button", "Ver exterior 360°", "acao-card-carro");
    exterior.type = "button";
    exterior.addEventListener("click", () => abrirGaleria(veiculo, "exterior"));
    const interior = criarElemento("button", "Ver interior 360°", "acao-card-carro");
    interior.type = "button";
    interior.addEventListener("click", () => abrirGaleria(veiculo, "interior"));
    const motor = criarElemento("button", "Ver motor/capô aberto", "acao-card-carro");
    motor.type = "button";
    motor.addEventListener("click", () => abrirGaleria(veiculo, "motor"));
    const portaMalas = criarElemento("button", "Ver porta-malas aberto", "acao-card-carro");
    portaMalas.type = "button";
    portaMalas.addEventListener("click", () => abrirGaleria(veiculo, "porta-malas"));
    acoes.append(exterior, interior, motor, portaMalas);
    if (fotosExterior.length === 0 || !Array.isArray(veiculo.fotosInterior) || veiculo.fotosInterior.length === 0) {
        const editarFotos = criarElemento("a", "Adicionar fotos reais", "acao-card-carro");
        editarFotos.href = "pages/veiculos.html";
        acoes.append(editarFotos);
    }
    conteudo.append(acoes);

    if (veiculo.id === Number(new URLSearchParams(window.location.search).get("veiculo"))) {
        artigo.classList.add("card-carro-novo");
    }

    artigo.append(conteudo);
    grade.append(artigo);
}

function atualizarFiltro() {
    const busca = normalizar(campoBusca.value.trim());
    let visiveis = 0;
    for (const artigo of grade.children) {
        const combinaBusca = artigo.dataset.busca.includes(busca);
        const combinaCategoria = categoriaSelecionada === "Todos" || artigo.dataset.categoria === categoriaSelecionada;
        const visivel = combinaBusca && combinaCategoria;
        artigo.hidden = !visivel;
        if (visivel) visiveis += 1;
    }
    semResultados.hidden = veiculos.length === 0 || visiveis > 0;
}

async function carregarVeiculos() {
    try {
        veiculos = (await obterVeiculos()).sort((a, b) => {
            return new Date(b.criadoEm || 0) - new Date(a.criadoEm || 0);
        });
        grade.replaceChildren();
        for (const veiculo of veiculos) criarCard(veiculo);
        catalogoVazio.hidden = veiculos.length > 0;
        statusCatalogo.textContent = veiculos.length === 1
            ? "1 veículo cadastrado na vitrine."
            : `${veiculos.length} veículos cadastrados na vitrine.`;
        atualizarFiltro();
    } catch (erro) {
        console.error(erro);
        statusCatalogo.textContent = "Não foi possível carregar os veículos cadastrados neste navegador.";
        statusCatalogo.classList.add("status-catalogo-erro");
        catalogoVazio.hidden = false;
        catalogoVazio.querySelector("p").textContent = "Confira se o navegador permite armazenamento local e tente novamente.";
    }
}

campoBusca.addEventListener("input", atualizarFiltro);
for (const filtro of filtros) {
    filtro.addEventListener("click", () => {
        categoriaSelecionada = filtro.dataset.categoria;
        for (const botao of filtros) {
            const ativo = botao === filtro;
            botao.classList.toggle("ativo", ativo);
            botao.setAttribute("aria-pressed", String(ativo));
        }
        atualizarFiltro();
    });
}

for (const aba of abasFotos) {
    aba.addEventListener("click", () => {
        tipoSelecionado = aba.dataset.tipo;
        atualizarGaleria();
    });
}

document.getElementById("fechar-galeria").addEventListener("click", fecharGaleria);
modal.addEventListener("click", (evento) => {
    if (evento.target === modal) fecharGaleria();
});
window.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !modal.classList.contains("modal-oculto")) fecharGaleria();
});
window.addEventListener("beforeunload", () => {
    if (limparVisualizador) limparVisualizador();
    for (const url of urlsTemporarias) URL.revokeObjectURL(url);
});

carregarVeiculos();
