import type { NextConfig } from "next";

/**
 * Política de conteúdo (CSP). O Next injeta scripts inline para carregar a página, daí o
 * 'unsafe-inline'; nada de fora do próprio site é carregado (sem fontes, análises ou CDNs).
 * Só em produção: o modo de desenvolvimento precisa de eval.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Gera .next/standalone: servidor mínimo para a imagem Docker, sem node_modules completo.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Não anunciar o framework no cabeçalho X-Powered-By.
  poweredByHeader: false,
  async headers() {
    const seguranca = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: CSP }] : []),
    ];
    return [{ source: "/:path*", headers: seguranca }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
