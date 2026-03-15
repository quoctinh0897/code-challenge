import request from 'supertest';
import app from '../app';
import { initDb, closeDb, getDb } from '../infrastructure/database';

// Use an in-memory DB for each test suite — fast and isolated.
beforeAll(() => {
  initDb(':memory:');
});

afterAll(() => {
  closeDb();
});

// Clear the table before every test so tests don't interfere.
beforeEach(() => {
  getDb().exec("DELETE FROM items; DELETE FROM sqlite_sequence WHERE name='items';");
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const post = (body: object) => request(app).post('/items').send(body);
const get = (path = '') => request(app).get(`/items${path}`);
const put = (id: number, body: object) => request(app).put(`/items/${id}`).send(body);
const del = (id: number) => request(app).delete(`/items/${id}`);

async function seed(items: object[]): Promise<number[]> {
  const ids: number[] = [];
  for (const item of items) {
    const res = await post(item);
    ids.push(res.body.id);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// GET /health
// ---------------------------------------------------------------------------
describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

// ---------------------------------------------------------------------------
// POST /items
// ---------------------------------------------------------------------------
describe('POST /items', () => {
  it('creates an item with all fields and returns 201', async () => {
    const res = await post({
      name: 'Widget',
      description: 'A useful widget',
      price: 9.99,
      category: 'hardware',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.any(Number),
      name: 'Widget',
      description: 'A useful widget',
      price: 9.99,
      category: 'hardware',
      created_at: expect.any(String),
      updated_at: expect.any(String),
    });
  });

  it('creates an item with name only, nulling optional fields', async () => {
    const res = await post({ name: 'Minimal' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Minimal',
      description: null,
      price: null,
      category: null,
    });
  });

  it('trims whitespace from name', async () => {
    const res = await post({ name: '  Trimmed  ' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Trimmed');
  });

  it('returns 400 when name is missing', async () => {
    const res = await post({ price: 5 });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when name is an empty string', async () => {
    const res = await post({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when name is whitespace only', async () => {
    const res = await post({ name: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when price is negative', async () => {
    const res = await post({ name: 'Negative', price: -1 });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('allows price of zero', async () => {
    const res = await post({ name: 'Free', price: 0 });
    expect(res.status).toBe(201);
    expect(res.body.price).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// GET /items (list)
// ---------------------------------------------------------------------------
describe('GET /items', () => {
  beforeEach(async () => {
    await seed([
      { name: 'Widget', price: 9.99, category: 'hardware' },
      { name: 'Gadget', price: 24.99, category: 'electronics' },
      { name: 'Bolt', price: 0.99, category: 'hardware' },
      { name: 'Super Widget', price: 49.99, category: 'hardware' },
    ]);
  });

  it('returns all items with pagination metadata', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.data).toHaveLength(4);
    expect(res.body.limit).toBe(20);
    expect(res.body.offset).toBe(0);
  });

  it('filters by category (exact match)', async () => {
    const res = await get('?category=hardware');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    res.body.data.forEach((item: { category: string }) => {
      expect(item.category).toBe('hardware');
    });
  });

  it('filters by name (partial, case-insensitive)', async () => {
    const res = await get('?name=widget');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    res.body.data.forEach((item: { name: string }) => {
      expect(item.name.toLowerCase()).toContain('widget');
    });
  });

  it('filters by min_price', async () => {
    const res = await get('?min_price=10');
    expect(res.status).toBe(200);
    res.body.data.forEach((item: { price: number }) => {
      expect(item.price).toBeGreaterThanOrEqual(10);
    });
  });

  it('filters by max_price', async () => {
    const res = await get('?max_price=10');
    expect(res.status).toBe(200);
    res.body.data.forEach((item: { price: number }) => {
      expect(item.price).toBeLessThanOrEqual(10);
    });
  });

  it('filters by combined min_price and max_price range', async () => {
    const res = await get('?min_price=5&max_price=30');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2); // Widget (9.99) + Gadget (24.99)
    res.body.data.forEach((item: { price: number }) => {
      expect(item.price).toBeGreaterThanOrEqual(5);
      expect(item.price).toBeLessThanOrEqual(30);
    });
  });

  it('combines category and min_price filters', async () => {
    const res = await get('?category=hardware&min_price=5');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2); // Widget (9.99) + Super Widget (49.99)
  });

  it('respects limit and offset for pagination', async () => {
    const page1 = await get('?limit=2&offset=0');
    const page2 = await get('?limit=2&offset=2');

    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page2.body.data).toHaveLength(2);

    const page1Ids = page1.body.data.map((i: { id: number }) => i.id);
    const page2Ids = page2.body.data.map((i: { id: number }) => i.id);
    expect(page1Ids).not.toEqual(expect.arrayContaining(page2Ids));
  });

  it('caps limit at 100', async () => {
    const res = await get('?limit=9999');
    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(100);
  });

  it('returns empty data array when no items match', async () => {
    const res = await get('?category=nonexistent');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.data).toHaveLength(0);
  });

  it('returns 400 for invalid min_price', async () => {
    const res = await get('?min_price=abc');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 for invalid max_price', async () => {
    const res = await get('?max_price=abc');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ---------------------------------------------------------------------------
// GET /items/:id
// ---------------------------------------------------------------------------
describe('GET /items/:id', () => {
  it('returns the item when it exists', async () => {
    const [id] = await seed([{ name: 'Widget', price: 9.99, category: 'hardware' }]);

    const res = await get(`/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, name: 'Widget', price: 9.99, category: 'hardware' });
  });

  it('returns 404 for a non-existent id', async () => {
    const res = await get('/99999');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await get('/not-a-number');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ---------------------------------------------------------------------------
// PUT /items/:id
// ---------------------------------------------------------------------------
describe('PUT /items/:id', () => {
  it('updates all fields and returns the updated item', async () => {
    const [id] = await seed([{ name: 'Widget', price: 9.99, category: 'hardware' }]);

    const res = await put(id, {
      name: 'Updated Widget',
      description: 'Now better',
      price: 14.99,
      category: 'tools',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id,
      name: 'Updated Widget',
      description: 'Now better',
      price: 14.99,
      category: 'tools',
    });
  });

  it('partial update only changes provided fields', async () => {
    const [id] = await seed([{
      name: 'Widget',
      description: 'Original desc',
      price: 9.99,
      category: 'hardware',
    }]);

    const res = await put(id, { price: 19.99 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: 'Widget',
      description: 'Original desc',
      price: 19.99,
      category: 'hardware',
    });
  });

  it('updates updated_at timestamp on change', async () => {
    const [id] = await seed([{ name: 'Widget' }]);
    const before = (await get(`/${id}`)).body.updated_at;

    await new Promise((r) => setTimeout(r, 10)); // ensure time advances
    const res = await put(id, { name: 'Widget v2' });

    expect(res.body.updated_at).not.toBe(before);
  });

  it('returns 404 for a non-existent id', async () => {
    const res = await put(99999, { name: 'Ghost' });
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).put('/items/abc').send({ name: 'Test' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when updating name to empty string', async () => {
    const [id] = await seed([{ name: 'Widget' }]);
    const res = await put(id, { name: '' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 when updating price to negative', async () => {
    const [id] = await seed([{ name: 'Widget', price: 5 }]);
    const res = await put(id, { price: -10 });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});

// ---------------------------------------------------------------------------
// DELETE /items/:id
// ---------------------------------------------------------------------------
describe('DELETE /items/:id', () => {
  it('deletes an existing item and returns 204', async () => {
    const [id] = await seed([{ name: 'Widget' }]);

    const res = await del(id);
    expect(res.status).toBe(204);

    // Confirm it's gone
    const check = await get(`/${id}`);
    expect(check.status).toBe(404);
  });

  it('returns 404 when deleting a non-existent item', async () => {
    const res = await del(99999);
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).delete('/items/abc');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('does not affect other items when one is deleted', async () => {
    const [id1, id2] = await seed([{ name: 'A' }, { name: 'B' }]);

    await del(id1);

    const res = await get();
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].id).toBe(id2);
  });
});

// ---------------------------------------------------------------------------
// Unknown routes
// ---------------------------------------------------------------------------
describe('Unknown routes', () => {
  it('returns 404 for an unregistered path', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});
