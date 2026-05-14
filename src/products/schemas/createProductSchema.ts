import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z
    .string()
    .min(3, 'SKU must be at least 3 characters long')
    .max(32, 'SKU must be at most 32 characters long')
    .regex(/^[a-zA-Z0-9_-]+$/, 'SKU can only contain letters, numbers, underscores, and dashes'),
  name: z
    .string()
    .min(1, 'Name must be at least 1 character long')
    .max(120, 'Name must be at most 120 characters long'),
  baseCost: z
    .number()
    .nonnegative('baseCost must be greater than or equal to 0')
    .refine(
      (val) => {
        const str = val.toString();
        if (str.includes('.')) {
          return str.split('.')[1].length <= 2;
        }
        return true;
      },
      { message: 'baseCost must have at most 2 decimal places' }
    ),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, 'Currency must be exactly 3 uppercase letters'),
  tags: z
    .array(
      z
        .string()
        .min(1, 'Tag must be at least 1 character long')
        .max(20, 'Tag must be at most 20 characters long')
    )
    .max(10, 'Tags array can contain at most 10 items'),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;

export const listProductsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().min(1).max(64).optional(),
});

export type ListProductsQueryDto = z.infer<typeof listProductsQuerySchema>;
