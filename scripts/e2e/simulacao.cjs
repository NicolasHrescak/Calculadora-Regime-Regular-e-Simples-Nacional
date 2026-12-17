/**
 * Teste de ponta a ponta do simulador, como um usuário: preenche os 3 passos e confere o resultado.
 *
 *   node scripts/e2e/simulacao.cjs [URL] [pasta-das-capturas]
 *
 * URL padrão: http://127.0.0.1:3000 (stack do docker-compose). Precisa do Playwright com o
 * Chromium instalado (npm i -g playwright && npx playwright install chromium).
 * Para testar a produção local (https://localhost, certificado do próprio Caddy), use
 * E2E_IGNORAR_CERTIFICADO=1.
 */
const { chromium } = require("playwright");
const path = require("node:path");

const URL_BASE = process.argv[2] || "http://127.0.0.1:3000";
const CAPTURAS = process.argv[3];
const IGNORAR_CERTIFICADO = process.env.E2E_IGNORAR_CERTIFICADO === "1";
if (IGNORAR_CERTIFICADO) process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // só para o fetch do status

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(`FALHOU: ${mensagem}`);
  console.log(`  OK    ${mensagem}`);
}

async function esperarIndiceNcm() {
  for (let i = 0; i < 60; i++) {
    const status = await fetch(`${URL_BASE}/api/status`).then((r) => r.json()).catch(() => null);
    if (status?.indiceNcm?.estado === "completo") return;
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("O índice de NCM não ficou completo a tempo.");
}

async function simular(page, nome) {
  console.log(`\n${nome}`);
  await page.goto(URL_BASE);
  await page.getByRole("link", { name: "Simular uma venda" }).click();
  await page.getByRole("heading", { name: "Sua empresa" }).waitFor();

  // Passo 1 sem preencher: precisa avisar.
  await page.getByRole("button", { name: "Continuar" }).click();
  confere(await page.getByText("Confira os campos destacados").isVisible(), "avisa campos obrigatórios");

  await page.getByRole("radio", { name: /^Simples Nacional/ }).check();
  await page.getByRole("radio", { name: /^Produtos/ }).check();
  await page.getByLabel("Atividade da empresa no Simples Nacional").selectOption("01");
  await page.getByLabel("Receita bruta dos últimos 12 meses").fill("720.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();

  // Passo 2: busca do produto pela descrição.
  await page.getByRole("heading", { name: "A venda" }).waitFor();
  await page.getByLabel("Qual produto você vende?").fill("camiseta");
  await page.getByRole("button", { name: /6109\.10\.00/ }).click();
  confere(await page.getByText("De algodão").first().isVisible(), "escolhe o produto 6109.10.00 pela busca");
  await page.getByLabel("Valor da venda").fill("1.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();

  // Passo 3: local e data.
  await page.getByRole("heading", { name: "Onde e quando" }).waitFor();
  await page.getByLabel("UF").selectOption("SP");
  await page.locator("option[value='3550308']").waitFor({ state: "attached" });
  await page.getByLabel("Município").selectOption("3550308");
  await page.getByLabel("Data da venda").fill("2027-03-15");
  await page.getByRole("button", { name: "Ver resultado" }).click();

  // Resultado.
  await page.getByRole("heading", { name: "Resultado da simulação" }).waitFor({ timeout: 30000 });
  const texto = await page.getByRole("main").innerText();
  confere(texto.includes("R$ 11,74"), "Simples com tudo no DAS: R$ 11,74");
  confere(texto.includes("R$ 105,00"), "IBS/CBS por fora e Regime Regular: R$ 105,00");
  confere(texto.includes("R$ 93,26"), "diferença de sair do DAS: R$ 93,26");
  confere(texto.includes("São Paulo/SP"), "mostra o município escolhido");
  confere(texto.includes("não inclui IRPJ, CSLL, INSS"), "aviso fixo sobre IRPJ, CSLL e INSS");

  // Detalhe da barra ao focar pelo teclado.
  const linha = page.locator("figure li").first();
  await linha.focus();
  confere(await page.getByRole("tooltip").first().isVisible(), "detalhe da barra aparece ao focar");

  await page.getByText("Detalhes técnicos").click();
  confere(await page.getByRole("table").isVisible(), "tabela de valores nos detalhes técnicos");

  if (CAPTURAS) {
    const arquivo = path.join(CAPTURAS, `resultado-${nome.toLowerCase().replace(/\W+/g, "-")}.png`);
    await page.screenshot({ path: arquivo, fullPage: true });
    console.log(`  captura: ${arquivo}`);
  }
}

(async () => {
  await esperarIndiceNcm();
  const navegador = await chromium.launch();
  try {
    const computador = await navegador.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, ignoreHTTPSErrors: IGNORAR_CERTIFICADO });
    await simular(computador, "Computador");
    const celular = await navegador.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ignoreHTTPSErrors: IGNORAR_CERTIFICADO });
    await simular(celular, "Celular");
    console.log("\nTudo certo: o simulador funciona de ponta a ponta.");
  } finally {
    await navegador.close();
  }
})().catch((erro) => {
  console.error(erro.message);
  process.exit(1);
});
