import { z } from 'zod';

export const TokenResponse = z.object({
  sub: z.number(),
  username: z.string(),
  emailHash: z.string(),
  role: z.enum(['admin', 'user']),
  token: z.string(),
});
