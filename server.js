import express from 'express';
import cors from 'cors';
import { z, ZodError } from 'zod';
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'production') {
    dotenv.config();
}

const connectionString = `${process.env.DATABASE_URL}`;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const PORT = 8080;

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.json("O server ta on");
});

// Adicionar favorito
app.post(`/adicionar-favorito`, async (req, res) => {
    const { titulo } = req.body;

    const jogoExistente = await prisma.jogos.findUnique({
        where: { titulo }
    });

    if (!jogoExistente) {
        return res.status(400).json({
            erro: `Não foi encontrado o jogo: ${titulo}`
        });
    }

    const favoritoCriado = await prisma.favoritos.create({
        data: { titulo }
    });

    res.json(favoritoCriado);
});

// Visualizar favoritos
function buscarFavoritos(lista, resultado = {}, index = 0) {
    if (index >= lista.length) {
        return resultado;
    }

    const item = lista[index];
    if (!resultado[item.titulo]) {
        resultado[item.titulo] = [];
    }
    resultado[item.titulo].push(item);
    return buscarFavoritos(lista, resultado, index + 1);
}


app.get(`/favoritos`, async (req, res) => {
    const favoritos = await prisma.favoritos.findMany();
    const agrupados = buscarFavoritos(favoritos);
    res.json(agrupados);
});

// Remover favorito
app.delete(`/remover-favorito`, async (req, res) => {
    const favorito = req.body;
    const favoritoRemovido = await prisma.favoritos.delete({ where: { titulo: favorito.titulo } });
    res.json(favoritoRemovido);
});

// Cadastrar jogo
app.post(`/cadastrar-jogo`, async (req, res) => {
    const jogo = req.body;
    const jogoCriado = await prisma.jogos.create({
        data: {
            ...jogo,
            dataLancamento: new Date(jogo.dataLancamento)
        }
    });
    res.json(jogoCriado);
});

// Visualizar jogos
const buscarJogos = (jogos) => {
    return jogos.map(jogo => ({
        ...jogo,
        dataLancamento: jogo.dataLancamento.toISOString().split('T')[0]
    }));
};

app.get(`/jogos`, async (req, res) => {
    const jogos = await prisma.jogos.findMany();
    const jogosAgrupados = buscarJogos(jogos);
    res.json(jogosAgrupados);
});

// Remover jogo
app.delete(`/remover-jogo`, async (req, res) => {
    const jogo = req.body;
    const jogoRemovido = await prisma.jogos.delete({ where: { titulo: jogo.titulo } });
    res.json(jogoRemovido);
});

// Filtro de jogos
const buscarJogosPorGenero = (jogos, genero) => {
    return jogos.filter(jogo =>
        jogo.genero.toLowerCase().includes(genero.toLowerCase())
    );
};

app.post(`/jogos-por-genero`, async (req, res) => {
    const { genero } = req.body;
    const jogos = await prisma.jogos.findMany();
    const jogosFiltrados = buscarJogosPorGenero(jogos, genero);
    res.json(jogosFiltrados);
});

// Exibir dados do jogo
const buscarJogo = (dados, jogo) => {
    return dados.filter(item =>
        item.titulo.toLowerCase().includes(jogo.toLowerCase())
    );
};

app.post(`/visualizar-jogo`, async (req, res) => {
    const { titulo } = req.body;
    const dados = await prisma.jogos.findMany();
    const dadosJogo = buscarJogo(dados, titulo);
    res.json(dadosJogo);
});


app.use((error, req, res, next) => {
    if (error instanceof ZodError) {
        return res.status(400).json({ errors: error.errors });
    }
    next(error);
});

app.listen(PORT, () =>
    console.log(`Server listening on http://localhost:${PORT}`),
);
