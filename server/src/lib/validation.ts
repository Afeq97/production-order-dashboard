import type { z } from 'zod';
import { ValidationError } from '../errors.js';

export interface FieldIssue {
  field: string;
  message: string;
}

/** Parses `input` with `schema`, or throws a 400 ValidationError listing each bad field. */
export function validate<S extends z.ZodType>(
  schema: S,
  input: unknown,
  message: string,
): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details: FieldIssue[] = result.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
  throw new ValidationError(message, details);
}
