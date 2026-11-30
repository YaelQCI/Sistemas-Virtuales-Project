const UNIQUE_VIOLATION = '23505';

/** Indica si el error de PostgreSQL es una violación de restricción única (código 23505). */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { driverError?: { code?: string } }).driverError?.code === UNIQUE_VIOLATION;
}
