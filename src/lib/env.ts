import { z } from 'zod';

/**
 * Zod schema for environment variables (Phase 10 Update).
 * Fails fast at boot if task-critical variables are missing or malformed.
 */
export const envSchema = z.object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),

    DATABASE_URL: z
      .string()
      .min(1, 'DATABASE_URL is required'),

    SITE_URL: z
      .string()
      .min(1, 'SITE_URL is required')
      .url('SITE_URL must be a valid URL (e.g. http://localhost:3000)'),

    UPLOAD_DIR: z
      .string()
      .min(1, 'UPLOAD_DIR is required')
      .default('./uploads'),

    ORDER_LINK_SECRET: z
      .string()
      .min(32, 'ORDER_LINK_SECRET must be at least 32 characters for AES-256-GCM encryption')
      .default('dev-secret-key-32-chars-minimum-length-for-aes-gcm!'),

    OSM_TILE_URL: z
      .string()
      .min(1)
      .default('https://tile.openstreetmap.org/{z}/{x}/{y}.png'),

    PORT: z
      .coerce
      .number()
      .int()
      .positive()
      .default(3000),

    // Retained as BETTER_AUTH_SECRET for backward compatibility with existing .env/Docker deployments
    // even though custom DB-backed admin sessions are used instead of the better-auth runtime.
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters')
      .default('development-better-auth-secret-key-32-chars-long!'),

    // Trusted reverse-proxy / CDN provider for extracting client IP safely
    TRUSTED_PROXY_PROVIDER: z
      .enum(['nginx', 'cloudflare', 'arvan'])
      .default('nginx'),

    // Optional server error webhook & lightweight analytics (Umami / Plausible)
    ERROR_WEBHOOK_URL: z.string().optional(),
    NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: z.string().optional(),
    NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: z.string().optional(),

    // Optional instant order notifications to admin messengers (Eitaa, Bale, Telegram)
    EITAA_BOT_TOKEN: z.string().optional(),
    EITAA_CHAT_ID: z.string().optional(),
    BALE_BOT_TOKEN: z.string().optional(),
    BALE_CHAT_ID: z.string().optional(),
    TELEGRAM_BOT_TOKEN: z.string().optional(),
    TELEGRAM_CHAT_ID: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      const isBuild =
        process.env.NEXT_PHASE === 'phase-production-build' ||
        process.env.npm_lifecycle_event === 'build' ||
        process.argv.includes('build');

      const forbiddenOrderSecrets = new Set([
        'dev-secret-key-32-chars-minimum-length-for-aes-gcm!',
        'build-phase-temporary-secret-32-chars-long!',
        'prod_order_link_secret_honey_32_characters_minimum!',
      ]);

      const forbiddenAuthSecrets = new Set([
        'development-better-auth-secret-key-32-chars-long!',
        'build-phase-temporary-secret-32-chars-long!',
        'prod_better_auth_secret_honey_32_characters_minimum!',
      ]);

      if (!isBuild && (!data.ORDER_LINK_SECRET || forbiddenOrderSecrets.has(data.ORDER_LINK_SECRET))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ORDER_LINK_SECRET'],
          message: 'ORDER_LINK_SECRET is required and must not use a default or placeholder secret in production',
        });
      }
      if (!isBuild && (!data.BETTER_AUTH_SECRET || forbiddenAuthSecrets.has(data.BETTER_AUTH_SECRET))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['BETTER_AUTH_SECRET'],
          message: 'BETTER_AUTH_SECRET is required and must not use a default or placeholder secret in production',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    const errorMessage = `❌ Invalid environment variables:\n${errorDetails}\n\nPlease check your .env or .env.local file.`;
    console.error(errorMessage);
    throw new Error(errorMessage);
  }

  return result.data;
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = validateEnv();
  }
  return cachedEnv;
}

export const env = new Proxy({} as Env, {
  get(_target, prop: string) {
    const validated = getEnv();
    return validated[prop as keyof Env];
  },
});
