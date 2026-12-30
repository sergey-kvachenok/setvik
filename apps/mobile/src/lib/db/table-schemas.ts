import { snakeOf, TABLE_KEY, type TableName } from '@setvik/shared/model';

// The phone's lookups over the command-written tables, whose stored row schemas are
// ROW_SCHEMAS (@setvik/shared/model).

/** Primary key column (snake_case) per table; RowChange.id holds its value. */
export const primaryKeyOf = (table: TableName): string => snakeOf(TABLE_KEY[table]);
