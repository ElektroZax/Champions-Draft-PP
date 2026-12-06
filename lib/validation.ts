import { z } from 'zod';

export const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(20)
  .regex(/^[a-zA-Z0-9_]+$/);

export const passwordSchema = z
  .string()
  .min(10)
  .max(128)
  .regex(/[a-z]/)
  .regex(/[A-Z]/)
  .regex(/[0-9]/);

export const bidSchema = z.object({
  amount: z.number().int().positive().multipleOf(100),
});

export const chatSchema = z.object({
  message: z.string().trim().min(1).max(500),
});

export function assertSameOrigin(req: Request) {
  const expected = process.env.APP_ORIGIN;
  const origin = req.headers.get('origin');

  if (!expected) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SERVER_ORIGIN_NOT_CONFIGURED');
    }
    return;
  }

  if (!origin) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MISSING_ORIGIN');
    }
    return;
  }

  try {
    if (new URL(origin).origin !== new URL(expected).origin) {
      throw new Error('INVALID_ORIGIN');
    }
  } catch {
    throw new Error('INVALID_ORIGIN');
  }
}
