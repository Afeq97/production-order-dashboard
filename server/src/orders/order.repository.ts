import type { Statement } from 'better-sqlite3';
import type { Db } from '../db/connection.js';
import type { Order, OrderStatus } from './order.types.js';

interface OrderRow {
  id: number;
  product_name: string;
  quantity: number;
  status: OrderStatus;
  due_date: string;
  created_at: string;
  updated_at: string;
}

export type OrderRecord = Omit<Order, 'id'>;

export interface ListParams {
  status?: OrderStatus;
  limit: number;
  offset: number;
}

const COLUMNS = 'id, product_name, quantity, status, due_date, created_at, updated_at';
const SORT = 'ORDER BY due_date ASC, id ASC';

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** All SQL for orders. Every statement is prepared once and parameterised. */
export class OrderRepository {
  private readonly stmts: {
    listAll: Statement<{ limit: number; offset: number }, OrderRow>;
    listByStatus: Statement<{ status: OrderStatus; limit: number; offset: number }, OrderRow>;
    allMatching: Statement<[], OrderRow>;
    allMatchingStatus: Statement<{ status: OrderStatus }, OrderRow>;
    countAll: Statement<[], { total: number }>;
    countByStatus: Statement<{ status: OrderStatus }, { total: number }>;
    findById: Statement<{ id: number }, OrderRow>;
    insert: Statement<Record<string, unknown>, OrderRow>;
    updateStatus: Statement<Record<string, unknown>, OrderRow>;
  };

  constructor(db: Db) {
    this.stmts = {
      listAll: db.prepare(`SELECT ${COLUMNS} FROM orders ${SORT} LIMIT @limit OFFSET @offset`),
      listByStatus: db.prepare(
        `SELECT ${COLUMNS} FROM orders WHERE status = @status ${SORT} LIMIT @limit OFFSET @offset`,
      ),
      allMatching: db.prepare(`SELECT ${COLUMNS} FROM orders ${SORT}`),
      allMatchingStatus: db.prepare(`SELECT ${COLUMNS} FROM orders WHERE status = @status ${SORT}`),
      countAll: db.prepare('SELECT COUNT(*) AS total FROM orders'),
      countByStatus: db.prepare('SELECT COUNT(*) AS total FROM orders WHERE status = @status'),
      findById: db.prepare(`SELECT ${COLUMNS} FROM orders WHERE id = @id`),
      insert: db.prepare(
        `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
         VALUES (@productName, @quantity, @status, @dueDate, @createdAt, @updatedAt)
         RETURNING ${COLUMNS}`,
      ),
      // Only updates if the status is still the one the caller checked, so two
      // concurrent writers cannot both apply a transition from the same state.
      updateStatus: db.prepare(
        `UPDATE orders SET status = @to, updated_at = @updatedAt
         WHERE id = @id AND status = @from
         RETURNING ${COLUMNS}`,
      ),
    };
  }

  list({ status, limit, offset }: ListParams): { orders: Order[]; total: number } {
    const rows = status
      ? this.stmts.listByStatus.all({ status, limit, offset })
      : this.stmts.listAll.all({ limit, offset });
    const { total } = status
      ? this.stmts.countByStatus.get({ status })!
      : this.stmts.countAll.get()!;
    return { orders: rows.map(toOrder), total };
  }

  /**
   * Every order matching the filter, by due date. Used to sort by priority, which
   * depends on today's date and so cannot be an indexed column (see README, Scalability).
   */
  listAllMatching(status?: OrderStatus): Order[] {
    const rows = status
      ? this.stmts.allMatchingStatus.all({ status })
      : this.stmts.allMatching.all();
    return rows.map(toOrder);
  }

  findById(id: number): Order | undefined {
    const row = this.stmts.findById.get({ id });
    return row && toOrder(row);
  }

  insert(record: OrderRecord): Order {
    return toOrder(this.stmts.insert.get({ ...record })!);
  }

  /** Returns the updated order, or undefined if it is missing or no longer in `from`. */
  updateStatus(
    id: number,
    from: OrderStatus,
    to: OrderStatus,
    updatedAt: string,
  ): Order | undefined {
    const row = this.stmts.updateStatus.get({ id, from, to, updatedAt });
    return row && toOrder(row);
  }
}
