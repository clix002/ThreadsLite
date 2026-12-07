import { z } from "zod";
import { NODE_ENV } from "@/lib/constants";

const envSchema = z.object({
	NODE_ENV: z.enum([NODE_ENV.DEVELOPMENT, NODE_ENV.PRODUCTION, NODE_ENV.TEST]),
	PORT: z.coerce.number().int().positive(),
	DATABASE_URL: z.string().min(1),
	JWT_SECRET: z.string().min(16),
	JWT_REFRESH_SECRET: z.string().min(16),
	CORS_ORIGIN: z.url(),
});

export const env = envSchema.parse(Bun.env);
export type Env = z.infer<typeof envSchema>;
