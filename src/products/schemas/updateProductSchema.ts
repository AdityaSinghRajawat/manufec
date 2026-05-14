import { z } from 'zod';

const baseUpdateSchema = z.object({
  sku: z
    .string()
    .min(3, 'SKU must be at least 3 characters long')
    .max(32, 'SKU must be at most 32 characters long')
    .regex(/^[a-zA-Z0-9_-]+$/, 'SKU can only contain letters, numbers, underscores, and dashes')
    .optional(),
  name: z
    .string()
    .min(1, 'Name must be at least 1 character long')
    .max(120, 'Name must be at most 120 characters long')
    .optional(),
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
    )
    .optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, 'Currency must be exactly 3 uppercase letters')
    .optional(),
  tags: z
    .array(
      z
        .string()
        .min(1, 'Tag must be at least 1 character long')
        .max(20, 'Tag must be at most 20 characters long')
    )
    .max(10, 'Tags array can contain at most 10 items')
    .optional(),
});

export const updateProductSchema = baseUpdateSchema.refine(
  (data) => Object.keys(data).length > 0 && Object.values(data).some((val) => val !== undefined),
  { message: 'At least one field must be provided for update' }
);

export type UpdateProductDto = z.infer<typeof baseUpdateSchema>;
