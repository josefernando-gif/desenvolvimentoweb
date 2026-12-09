async function prepararFotos(input) {
    const arquivos = [...input.files];
    if (arquivos.length < 8) {
        throw new Error("Envie pelo menos 8 fotos para cada visualização 360°.");
    }
    if (arquivos.length > 24) {
        throw new Error("Envie no máximo 24 fotos por visualização 360°.");
    }

    const fotos = [];
    for (const arquivo of arquivos) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type)) {
            throw new Error(`O arquivo "${arquivo.name}" não é uma imagem JPEG, PNG ou WebP.`);
        }
        if (arquivo.size > 25 * 1024 * 1024) {
            throw new Error(`A imagem "${arquivo.name}" ultrapassa o limite de 25 MB.`);
        }

        let imagem;
        try {
            imagem = await createImageBitmap(arquivo);
        } catch (erro) {
            throw new Error(`Não foi possível abrir a imagem "${arquivo.name}".`);
        }

        const escala = Math.min(1, 1600 / Math.max(imagem.width, imagem.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(imagem.width * escala);
        canvas.height = Math.round(imagem.height * escala);
        const contexto = canvas.getContext("2d");
        if (!contexto) {
            imagem.close();
            throw new Error("Não foi possível preparar as fotos neste navegador.");
        }
        contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
        imagem.close();

        const blob = await new Promise((resolve) => {
            canvas.toBlob(resolve, "image/jpeg", 0.82);
        });
        if (!blob) {
            throw new Error(`Não foi possível processar a imagem "${arquivo.name}".`);
        }
        fotos.push(blob);
    }
    return fotos;
}

export { prepararFotos };
