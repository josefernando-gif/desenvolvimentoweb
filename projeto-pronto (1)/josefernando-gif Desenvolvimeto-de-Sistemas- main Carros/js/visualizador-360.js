function criarBotao(texto, rotulo, classe) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = classe;
    botao.textContent = texto;
    botao.setAttribute("aria-label", rotulo);
    return botao;
}

export function mostrarVisualizador360(container, fotos, descricao) {
    container.replaceChildren();

    if (!Array.isArray(fotos) || fotos.length === 0) {
        const aviso = document.createElement("p");
        aviso.className = "visualizador-sem-fotos";
        aviso.textContent = `Não há fotos de ${descricao} cadastradas para este veículo.`;
        container.append(aviso);
        return () => container.replaceChildren();
    }

    const urls = fotos.map((foto) => URL.createObjectURL(foto));
    const visualizador = document.createElement("div");
    visualizador.className = "visualizador-360";

    const quadro = document.createElement("div");
    quadro.className = "quadro-360";
    quadro.tabIndex = 0;
    quadro.setAttribute("role", "group");
    quadro.setAttribute("aria-label", `Visualização 360 graus de ${descricao}. Arraste a imagem ou use as setas do teclado.`);

    const imagem = document.createElement("img");
    imagem.src = urls[0];
    imagem.alt = `Foto de ${descricao}, ângulo 1 de ${fotos.length}`;
    imagem.draggable = false;
    quadro.append(imagem);

    const controles = document.createElement("div");
    controles.className = "controles-360";
    const anterior = criarBotao("‹", "Ângulo anterior", "controle-360");
    const contador = document.createElement("span");
    contador.className = "contador-360";
    const proximo = criarBotao("›", "Próximo ângulo", "controle-360");
    controles.append(anterior, contador, proximo);

    const instrucao = document.createElement("p");
    instrucao.className = "instrucao-360";
    instrucao.textContent = "Arraste a foto para girar ou use as setas.";
    visualizador.append(quadro, controles, instrucao);
    container.append(visualizador);

    let indice = 0;
    let pontoInicial = null;
    let deslocamento = 0;

    function atualizarImagem() {
        imagem.src = urls[indice];
        imagem.alt = `Foto de ${descricao}, ângulo ${indice + 1} de ${fotos.length}`;
        contador.textContent = `${indice + 1} / ${fotos.length}`;
    }

    function girar(direcao) {
        indice = (indice + direcao + fotos.length) % fotos.length;
        atualizarImagem();
    }

    const iniciarArraste = (evento) => {
        pontoInicial = evento.clientX;
        deslocamento = 0;
        quadro.setPointerCapture(evento.pointerId);
    };

    const arrastar = (evento) => {
        if (pontoInicial === null) return;
        deslocamento += evento.clientX - pontoInicial;
        pontoInicial = evento.clientX;
        const passos = Math.trunc(deslocamento / 24);
        if (passos !== 0) {
            girar(-passos);
            deslocamento -= passos * 24;
        }
    };

    const encerrarArraste = () => {
        pontoInicial = null;
    };

    const usarTeclado = (evento) => {
        if (evento.key === "ArrowLeft") {
            evento.preventDefault();
            girar(-1);
        } else if (evento.key === "ArrowRight") {
            evento.preventDefault();
            girar(1);
        }
    };

    anterior.addEventListener("click", () => girar(-1));
    proximo.addEventListener("click", () => girar(1));
    quadro.addEventListener("pointerdown", iniciarArraste);
    quadro.addEventListener("pointermove", arrastar);
    quadro.addEventListener("pointerup", encerrarArraste);
    quadro.addEventListener("pointercancel", encerrarArraste);
    quadro.addEventListener("keydown", usarTeclado);
    atualizarImagem();

    return () => {
        quadro.removeEventListener("pointerdown", iniciarArraste);
        quadro.removeEventListener("pointermove", arrastar);
        quadro.removeEventListener("pointerup", encerrarArraste);
        quadro.removeEventListener("pointercancel", encerrarArraste);
        quadro.removeEventListener("keydown", usarTeclado);
        for (const url of urls) URL.revokeObjectURL(url);
        container.replaceChildren();
    };
}
