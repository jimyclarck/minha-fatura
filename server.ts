import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { z } from 'zod';
import { fetchWithRetry } from './src/utils/fetchWithRetry.ts';

const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;
const app = express();

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : null;

const TIPOS_LANCAMENTO = [
  'compra',
  'estorno',
  'credito',
  'juros',
  'tarifa',
  'pagamento',
  'ajuste_debito',
  'ajuste_credito',
] as const;

const ExtractedItemSchema = z.object({
  data: z.string().trim().max(10).default(''),
  estabelecimento: z.string().trim().min(1).max(160).catch('Ilegível - verificar'),
  descricao: z.string().trim().max(260).default(''),
  valor: z.number().nonnegative().nullable().catch(null),
  tipo: z.enum(TIPOS_LANCAMENTO).catch('compra'),
  parcelaAtual: z.number().int().nonnegative().catch(0),
  totalParcelas: z.number().int().nonnegative().catch(0),
  confiancaBaixa: z.boolean().default(false),
  observacao: z.string().trim().max(260).default(''),
});

const ExtractedInvoiceSchema = z.object({
  bancoEmissor: z.string().trim().max(80).default(''),
  mesReferencia: z.string().trim().max(7).default(''),
  dataVencimento: z.string().trim().max(10).default(''),
  valorTotalInformado: z.number().nullable().catch(null),
  pagamentoMinimo: z.number().nonnegative().nullable().catch(null),
  saldoAnterior: z.number().nullable().catch(null),
  avisosLeitura: z.array(z.string().max(260)).default([]),
  lancamentos: z.array(ExtractedItemSchema).default([]),
});

const EXTRACTION_SYSTEM_INSTRUCTION = `
Você é um auditor financeiro especialista em faturas de cartão de crédito brasileiras.
Analise os documentos anexados (PDF ou imagens da fatura) e extraia os lançamentos com rigor absoluto.

REGRAS OBRIGATÓRIAS:
1. NÃO INVENTE NADA: Se algum dado estiver ilegível, borrado ou cortado:
   - para data ilegível, use "" (string vazia)
   - para estabelecimento ilegível, use "Ilegível - verificar"
   - para valor ilegível, use null
   - e marque confiancaBaixa = true explicando o motivo em observacao.
2. SEGURANÇA E PRIVACIDADE: Nunca extraia ou inclua número completo de cartão, CVV, CPF, endereço ou código de barras.
3. CLASSIFICAÇÃO SEPARADA (campo "tipo"):
   - "compra": compras normais e parceladas.
   - "estorno": estornos de compras ou cancelamentos.
   - "credito": descontos, cashback, bonificações na fatura.
   - "juros": juros rotativos, multa por atraso, IOF, encargos de parcelamento/financiamento.
   - "tarifa": anuidade, seguro cartão, avaliação emergencial de crédito, tarifas bancárias.
   - "pagamento": pagamento da fatura anterior / crédito de pagamento recebido.
   - "ajuste_debito" ou "ajuste_credito": outros ajustes explícitos a débito ou crédito.
4. VALORES POSITIVOS: No campo "valor", informe sempre um número positivo (ex: 129.90). A soma/subtração é definida pelo campo "tipo".
5. PARCELAS: Se aparecer "03/10" ou "Parc 3 de 10", preencha parcelaAtual=3 e totalParcelas=10. Se for à vista, preencha 0 em ambos.
6. NÃO DUPLIQUE subtotais de cartões adicionais ou totais parciais como se fossem compras. Extraia apenas os lançamentos individuais reais.
7. Se o pagamento da fatura anterior aparecer no extrato detalhado, registre-o com tipo="pagamento" para que a conferência matemática feche com o resumo da fatura.
`.trim();

function sanitizeSensitiveText(text: string): string {
  if (!text) return '';
  return text.replace(/\b(?:\d[ -]*?){13,19}\b/g, '[DADO PROTEGIDO]');
}

function normalizeIsoDate(raw: string): string {
  if (!raw) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

function normalizeIsoMonth(raw: string): string {
  if (!raw) return '';
  return /^\d{4}-\d{2}$/.test(raw) ? raw : '';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email: string | null;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const reject = (status: number, erro: string) => {
    req.resume();
    res.status(status).json({ erro });
  };

  try {
    const customTokenHeader = req.headers['x-firebase-id-token'];
    const authHeader = req.headers.authorization || '';
    const idToken =
      typeof customTokenHeader === 'string' && customTokenHeader.trim()
        ? customTokenHeader.trim()
        : authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : '';

    if (!idToken) {
      reject(401, 'Autenticação obrigatória. Entre com sua conta Google.');
      return;
    }

    if (!firebaseConfig?.apiKey) {
      reject(500, 'Configuração do Firebase ausente no servidor.');
      return;
    }

    const verifyRes = await fetchWithRetry(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
      {
        maxRetries: 2,
        baseDelayMs: 300,
        maxDelayMs: 2000,
        timeoutMs: 6000,
      }
    );

    if (!verifyRes.ok) {
      reject(401, 'Sessão expirada ou inválida. Faça login novamente.');
      return;
    }

    const verifyJson = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; disabled?: boolean }>;
    };
    const userRecord = verifyJson.users?.[0];
    if (!userRecord?.localId || userRecord.disabled) {
      reject(401, 'Conta não autorizada ou desativada.');
      return;
    }

    req.user = {
      uid: userRecord.localId,
      email: userRecord.email || null,
    };
    next();
  } catch {
    reject(401, 'Não foi possível validar sua sessão. Entre novamente.');
  }
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const uploadInvoiceFiles = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    const normalized = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
    if (!ALLOWED_MIME_TYPES.has(normalized)) {
      cb(new Error('Formato não suportado. Envie PDF ou imagens (JPG, PNG, WEBP).'));
      return;
    }
    cb(null, true);
  },
}).array('files', 6);

async function extractInvoiceWithGemini(files: Express.Multer.File[]) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY não configurada no servidor.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const fileParts = files.map((file) => ({
    inlineData: {
      mimeType: file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype,
      data: file.buffer.toString('base64'),
    },
  }));

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              parts: [
                ...fileParts,
                {
                  text: 'Extraia todos os dados e lançamentos desta fatura de cartão de crédito brasileira seguindo exatamente o schema JSON.',
                },
              ],
            },
          ],
          config: {
            systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              required: [
                'bancoEmissor',
                'mesReferencia',
                'dataVencimento',
                'valorTotalInformado',
                'pagamentoMinimo',
                'saldoAnterior',
                'avisosLeitura',
                'lancamentos',
              ],
              properties: {
                bancoEmissor: {
                  type: Type.STRING,
                  description:
                    'Nome do banco ou emissor do cartão (ex: Nubank, Itaú). String vazia se ilegível.',
                },
                mesReferencia: {
                  type: Type.STRING,
                  description: 'Mês de referência YYYY-MM ou string vazia se ilegível.',
                },
                dataVencimento: {
                  type: Type.STRING,
                  description: 'Data de vencimento YYYY-MM-DD ou string vazia se ilegível.',
                },
                valorTotalInformado: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Valor total fechado da fatura em reais, ou null se ilegível.',
                },
                pagamentoMinimo: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Valor de pagamento mínimo em reais, ou null se não informado.',
                },
                saldoAnterior: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Saldo anterior da fatura em reais, ou null se não constar.',
                },
                avisosLeitura: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Avisos sobre páginas cortadas, borradas ou valores ilegíveis.',
                },
                lancamentos: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    required: [
                      'data',
                      'estabelecimento',
                      'descricao',
                      'valor',
                      'tipo',
                      'parcelaAtual',
                      'totalParcelas',
                      'confiancaBaixa',
                      'observacao',
                    ],
                    properties: {
                      data: {
                        type: Type.STRING,
                        description: 'Data YYYY-MM-DD ou "" se ilegível.',
                      },
                      estabelecimento: {
                        type: Type.STRING,
                        description:
                          'Nome do estabelecimento ou "Ilegível - verificar" se não legível.',
                      },
                      descricao: {
                        type: Type.STRING,
                        description: 'Detalhes adicionais úteis sem dados sensíveis.',
                      },
                      valor: {
                        type: Type.NUMBER,
                        nullable: true,
                        description: 'Valor numérico positivo em reais, ou null se ilegível.',
                      },
                      tipo: {
                        type: Type.STRING,
                        enum: [...TIPOS_LANCAMENTO],
                        description: 'Classificação financeira exata do lançamento.',
                      },
                      parcelaAtual: {
                        type: Type.INTEGER,
                        description: 'Número da parcela atual (0 se à vista).',
                      },
                      totalParcelas: {
                        type: Type.INTEGER,
                        description: 'Total de parcelas (0 se à vista).',
                      },
                      confiancaBaixa: {
                        type: Type.BOOLEAN,
                        description: 'True se qualquer dado estiver borrado ou duvidoso.',
                      },
                      observacao: {
                        type: Type.STRING,
                        description: 'Motivo da dúvida caso confiancaBaixa seja true.',
                      },
                    },
                  },
                },
              },
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('O modelo Gemini retornou uma resposta vazia.');
        }

        const parsedJson = JSON.parse(rawText);
        const validated = ExtractedInvoiceSchema.safeParse(parsedJson);
        if (!validated.success) {
          throw new Error('Os dados retornados pela IA não obedeceram ao formato esperado.');
        }

        const d = validated.data;
        const cleanVencimento = normalizeIsoDate(d.dataVencimento);
        const cleanMes =
          normalizeIsoMonth(d.mesReferencia) ||
          (cleanVencimento ? cleanVencimento.slice(0, 7) : '');

        return {
          bancoEmissor: sanitizeSensitiveText(d.bancoEmissor),
          mesReferencia: cleanMes,
          dataVencimento: cleanVencimento,
          valorTotalInformado:
            d.valorTotalInformado !== null ? Math.round(d.valorTotalInformado * 100) / 100 : null,
          pagamentoMinimo:
            d.pagamentoMinimo !== null ? Math.round(d.pagamentoMinimo * 100) / 100 : 0,
          saldoAnterior: d.saldoAnterior !== null ? Math.round(d.saldoAnterior * 100) / 100 : 0,
          avisosLeitura: d.avisosLeitura.map(sanitizeSensitiveText),
          lancamentos: d.lancamentos.map((item) => {
            const cleanDate = normalizeIsoDate(item.data);
            const valorIlegivel = item.valor === null;
            const cleanValor = item.valor !== null ? Math.round(item.valor * 100) / 100 : 0;
            const lowConf = Boolean(item.confiancaBaixa || valorIlegivel || !cleanDate);

            return {
              id: crypto.randomUUID(),
              data: cleanDate,
              estabelecimento: sanitizeSensitiveText(item.estabelecimento),
              descricao: sanitizeSensitiveText(item.descricao),
              valor: cleanValor,
              valorIlegivel,
              tipo: item.tipo,
              parcelaAtual: item.parcelaAtual || 0,
              totalParcelas: item.totalParcelas || 0,
              responsavelId: '',
              confiancaBaixa: lowConf,
              observacao: sanitizeSensitiveText(
                item.observacao ||
                  (valorIlegivel
                    ? 'Valor ilegível no documento — informe manualmente.'
                    : !cleanDate
                      ? 'Data não identificada — verifique na fatura.'
                      : '')
              ),
            };
          }),
        };
      } catch (err) {
        lastError = err;
        console.error(`[Gemini Extract Error] model=${model} attempt=${attempt}:`, err);
        const status = (err as { status?: number; code?: number })?.status;
        const errMsg = String((err as Error)?.message || '');
        const isTransientStatus =
          status === 408 ||
          status === 429 ||
          (typeof status === 'number' && status >= 500 && status <= 504);
        const isTransientNetwork =
          errMsg.includes('fetch failed') ||
          errMsg.includes('ECONNRESET') ||
          errMsg.includes('ETIMEDOUT') ||
          errMsg.includes('ENOTFOUND') ||
          errMsg.includes('socket hang up');

        if ((isTransientStatus || isTransientNetwork) && attempt < 3) {
          const base = 1000 * Math.pow(2, attempt - 1);
          const jitter = Math.round(base * Math.random() * 0.25);
          await sleep(base + jitter);
          continue;
        }
        break;
      }
    }
  }

  const msg = String((lastError as Error)?.message || '');
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    const err = new Error(
      'Limite temporário gratuito da API Gemini atingido. Aguarde alguns instantes e tente novamente.'
    );
    (err as Error & { statusCode?: number }).statusCode = 429;
    throw err;
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    const err = new Error(
      'Chave da API Gemini inválida ou não configurada em Settings > Secrets (GEMINI_API_KEY).'
    );
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  const err = new Error(
    'Não foi possível interpretar o documento da fatura. Verifique se o PDF ou imagem está legível.'
  );
  (err as Error & { statusCode?: number }).statusCode = 422;
  throw err;
}

app.use(express.json({ limit: '1mb' }));

app.get('/.well-known/assetlinks.json', (_req, res) => {
  const packageName =
    (process.env.PLAY_STORE_PACKAGE_NAME || 'br.com.minhafaturafacil.app').trim() ||
    'br.com.minhafaturafacil.app';
  const fingerprints = (process.env.TWA_SHA256_FINGERPRINTS || '')
    .split(/[\s,;]+/)
    .map((fp) => fp.trim().toUpperCase())
    .filter((fp) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fp));

  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'Minha Fatura Fácil' });
});

app.post('/api/invoices/extract', requireFirebaseAuth, (req: AuthenticatedRequest, res, next) => {
  uploadInvoiceFiles(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ erro: uploadErr.message });
      return;
    }

    const uploadedFiles = req.files as Express.Multer.File[] | undefined;
    if (!uploadedFiles || uploadedFiles.length === 0) {
      res.status(400).json({ erro: 'Selecione ao menos um arquivo PDF ou imagem da fatura.' });
      return;
    }

    try {
      const dados = await extractInvoiceWithGemini(uploadedFiles);
      res.json({ sucesso: true, dados });
    } catch (err) {
      next(err);
    }
  });
});

app.use((err: Error & { statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[Erro Servidor]:', err);
  }
  res.status(statusCode).json({
    erro: err.message || 'Erro interno ao processar a solicitação.',
  });
});

async function startServer() {
  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
          const sheetsMap = new Map();
          export function updateStyle(id, content) {
            let style = sheetsMap.get(id);
            if (!style) {
              style = document.createElement('style');
              style.setAttribute('type', 'text/css');
              style.setAttribute('data-vite-dev-id', id);
              style.textContent = content;
              document.head.appendChild(style);
              sheetsMap.set(id, style);
            } else if (style.textContent !== content) {
              style.textContent = content;
            }
          }
          export function removeStyle(id) {
            const style = sheetsMap.get(id);
            if (style) {
              style.remove();
              sheetsMap.delete(id);
            }
          }
          export function createHotContext() {
            return {
              data: {},
              accept() {},
              dispose() {},
              prune() {},
              decline() {},
              invalidate() {},
              on() {},
              off() {},
              send() {},
            };
          }
          export function injectQuery(url, queryToInject) {
            if (url[0] !== '.' && url[0] !== '/') return url;
            const pathname = url.replace(/[?#].*$/, '');
            const { search, hash } = new URL(url, 'http://vite.dev');
            return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
          }
          export class ErrorOverlay extends HTMLElement {}
        `);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Minha Fatura Fácil rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
