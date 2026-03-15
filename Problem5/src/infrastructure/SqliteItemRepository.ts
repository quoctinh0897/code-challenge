import type { SQLInputValue } from 'node:sqlite';
import { IItemRepository } from '../domain/IItemRepository';
import {
  Item,
  CreateItemInput,
  UpdateItemInput,
  ListItemsFilter,
  ListItemsResult,
} from '../domain/Item';
import { getDb } from './database';

function toItem(row: unknown): Item {
  return row as Item;
}

export class SqliteItemRepository implements IItemRepository {
  create(input: CreateItemInput): Item {
    const db = getDb();
    const result = db
      .prepare('INSERT INTO items (name, description, price, category) VALUES (?, ?, ?, ?)')
      .run(input.name, input.description ?? null, input.price ?? null, input.category ?? null);

    return toItem(db.prepare('SELECT * FROM items WHERE id = ?').get(result.lastInsertRowid));
  }

  list(filter: ListItemsFilter): ListItemsResult {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (filter.name) {
      conditions.push('name LIKE ?');
      params.push(`%${filter.name}%`);
    }
    if (filter.category) {
      conditions.push('category = ?');
      params.push(filter.category);
    }
    if (filter.min_price !== undefined) {
      conditions.push('price >= ?');
      params.push(filter.min_price);
    }
    if (filter.max_price !== undefined) {
      conditions.push('price <= ?');
      params.push(filter.max_price);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const db = getDb();

    const items = (
      db
        .prepare(`SELECT * FROM items ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
        .all(...params, filter.limit, filter.offset) as unknown[]
    ).map(toItem);

    const total = (
      db.prepare(`SELECT COUNT(*) as count FROM items ${where}`).get(...params) as {
        count: number;
      }
    ).count;

    return { items, total, limit: filter.limit, offset: filter.offset };
  }

  findById(id: number): Item | undefined {
    const row = getDb().prepare('SELECT * FROM items WHERE id = ?').get(id);
    return row ? toItem(row) : undefined;
  }

  update(id: number, input: UpdateItemInput): Item {
    const existing = this.findById(id)!;
    const db = getDb();

    db.prepare(`
      UPDATE items
      SET name        = ?,
          description = ?,
          price       = ?,
          category    = ?,
          updated_at  = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(
      input.name !== undefined ? input.name : existing.name,
      input.description !== undefined ? input.description : existing.description,
      input.price !== undefined ? input.price : existing.price,
      input.category !== undefined ? input.category : existing.category,
      id
    );

    return toItem(db.prepare('SELECT * FROM items WHERE id = ?').get(id));
  }

  delete(id: number): void {
    getDb().prepare('DELETE FROM items WHERE id = ?').run(id);
  }
}
