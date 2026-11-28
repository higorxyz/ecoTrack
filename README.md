# EcoTrack

Monitoramento do consumo de energia elétrica em condomínios. Cada morador acompanha o próprio apartamento em tempo real e compara com a média do prédio. O síndico vê o condomínio inteiro e gerencia os moradores.

**[ecotrack1.vercel.app](https://ecotrack1.vercel.app)**: dá para explorar sem cadastro, como morador ou como síndico, numa demonstração com dados simulados.

![Painel do morador](docs/capturas/painel-morador.png)

<table>
  <tr>
    <td width="68%"><img src="docs/capturas/painel-sindico.png" alt="Painel do síndico com a fachada do prédio colorida pelo consumo de cada apartamento" /></td>
    <td><img src="docs/capturas/celular.png" alt="Painel do morador no celular" /></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/capturas/login.png" alt="Tela de acesso, com a fachada do prédio ao vivo e a opção de conhecer sem cadastro" /></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/capturas/detalhe-apartamento.png" alt="Detalhe de um apartamento com a curva do dia e as últimas leituras do sensor" /></td>
  </tr>
</table>

## O que dá para fazer

**Morador**
- Ver a potência que o apartamento está puxando agora, com tensão e corrente da última leitura do sensor.
- Acompanhar a curva do dia comparada com a de ontem e o consumo diário dos últimos 7 ou 30 dias, contra a média dos apartamentos.
- Saber quanto consumiu hoje e no mês (kWh) e quanto isso representa na conta.
- Ver em que faixa de horário gasta mais e receber dicas baseadas no próprio padrão de consumo.
- Encontrar o próprio apartamento na fachada do prédio e ver como ele se compara aos vizinhos.

**Síndico**
- Visão do condomínio: potência total agora, consumo dos últimos 30 dias, média por apartamento e ocupação.
- O prédio desenhado como uma fachada à noite: cada janela é um apartamento, acesa numa cor que vai do verde (abaixo da média) ao âmbar (acima). Clicar numa janela abre a curva do dia e as últimas leituras daquele apartamento.
- Tabela ordenável de apartamentos com consumo e desvio em relação à média, que vira lista no celular.
- Promover moradores a síndico e remover moradores (com confirmação).

**Conta**
- Cadastro escolhendo condomínio e apartamento, login, recuperação de senha e edição do nome no perfil.

## Como os números são calculados

O sensor mede **potência** (W): quanto o apartamento consome naquele instante. O que aparece na conta de luz é **energia** (kWh), a potência acumulada no tempo. O EcoTrack calcula a energia integrando as leituras pela regra do trapézio e ignora lacunas de mais de 3 horas entre leituras, para não inventar consumo quando o sensor fica sem sinal.

O valor em reais é uma estimativa com tarifa média de R$ 0,85/kWh ([`src/lib/metricas.js`](src/lib/metricas.js)). A média do condomínio considera só os apartamentos ocupados.

## Modo demonstração

O botão "Conhecer sem cadastro" abre o condomínio fictício Recanto dos Pássaros: 20 apartamentos, 16 moradores e 30 dias de leituras a cada 15 minutos, tudo gerado no navegador. O simulador ([`src/lib/simulacao.js`](src/lib/simulacao.js)) é determinístico: cada apartamento tem um perfil próprio (consumo de base, pico, frequência de banho no chuveiro elétrico), e o mesmo horário sempre gera o mesmo valor. As alterações feitas na demonstração somem ao sair.

O mesmo simulador alimenta o script que popula o Firestore, então a demonstração e o banco real contam a mesma história.

## Tecnologias

- **React 18** + **Vite**, com rotas carregadas sob demanda (o Firebase e o Chart.js ficam fora do pacote inicial)
- **Tailwind CSS**, com as fontes Bricolage Grotesque e Figtree
- **Chart.js** para os gráficos
- **Firebase Authentication** e **Cloud Firestore**, com regras de segurança por cargo
- **Vitest** para os testes dos cálculos e do simulador
- Hospedagem na **Vercel**

## Rodando localmente

```bash
npm install
npm run dev
```

Sem configuração nenhuma, o app abre direto na demonstração. Para usar login e dados reais, copie `.env.example` para `.env` e preencha com a configuração do app web do seu projeto Firebase.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção em `dist/` |
| `npm test` | testes unitários |
| `npm run seed` | popula o Firestore com leituras simuladas (veja abaixo) |

## Firebase

### Estrutura

```
condominios/{condominioId}                         nome
condominios/{condominioId}/imoveis/{imovelId}      moradores: [uid]
  └── consumo/{leituraId}                          dataLetura, potenciaW, tensaoV, correnteA, idSensor
usuarios/{uid}                                     nome, email, condominio, imovel, cargo, dataNascimento, dataCriacao
```

O campo `dataLetura` mantém o nome usado desde a primeira versão, para continuar compatível com os dados já gravados. O app aceita datas tanto como `Timestamp` quanto como texto ISO.

### Regras de segurança

[`firestore.rules`](firestore.rules) define quem pode fazer o quê:
- moradores leem as leituras do próprio condomínio e editam só o próprio nome;
- o cargo só pode ser alterado por um síndico do mesmo condomínio;
- leituras de consumo só são gravadas pelo Admin SDK.

Para publicar:

```bash
npx firebase-tools deploy --only firestore:rules
```

O primeiro síndico de um condomínio é definido direto no Console do Firebase, mudando o campo `cargo` do usuário para `sindico`. A partir daí, ele promove os demais pelo painel.

### Populando com dados simulados

O script usa uma chave de conta de serviço (Console do Firebase › Configurações do projeto › Contas de serviço). Guarde o arquivo fora do controle de versão: o `.gitignore` já ignora `service-account*.json`.

```bash
# confere o que seria gravado
npm run seed -- --simular

# grava 7 dias de leituras de hora em hora para 20 apartamentos
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed -- --dias=7
```

Opções: `--condominio`, `--nome`, `--imoveis`, `--dias`, `--intervalo` (minutos).

## Estrutura

```
src/
  lib/          cálculos de energia, resumos, simulador e formatação (com testes)
  services/     fontes de dados: demonstração e Firebase, com a mesma interface
  contexto/     sessão (login real ou demonstração)
  components/   layout, gráficos, diálogos e estados de carregamento
  pages/        acesso, painel do morador, painel do síndico e perfil
scripts/        seed do Firestore
```

## Histórico

O EcoTrack nasceu em novembro de 2024 como projeto em grupo da disciplina de desenvolvimento web na FIAP. Este repositório, o app web, foi desenvolvido por Higor Batista; Kauê Pires e Athos Alves entregaram outras partes do projeto.

Em 2026, o app foi revisado e reconstruído mantendo a proposta original:
- o painel passou a mostrar energia (kWh) e custo, além da potência instantânea;
- o acesso de administrador por usuário e senha fixos, criado para a apresentação, deu lugar ao cargo de síndico com regras no Firestore;
- entrou o modo demonstração, para quem quer conhecer sem criar conta;
- foram corrigidos bugs da primeira versão, como datas inválidas no gráfico, a recuperação de senha inacessível, a exclusão de moradores que deixava o apartamento vinculado a quem saiu e a sessão perdida ao recarregar a página.

## Licença

[MIT](LICENSE)
