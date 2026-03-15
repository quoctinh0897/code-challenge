import { Request, Response, NextFunction } from 'express';
import { CreateItemUseCase } from '../../application/usecases/CreateItemUseCase';
import { ListItemsUseCase } from '../../application/usecases/ListItemsUseCase';
import { GetItemUseCase } from '../../application/usecases/GetItemUseCase';
import { UpdateItemUseCase } from '../../application/usecases/UpdateItemUseCase';
import { DeleteItemUseCase } from '../../application/usecases/DeleteItemUseCase';
import { ValidationError, NotFoundError } from '../../domain/errors';

export class ItemController {
  constructor(
    private readonly createItem: CreateItemUseCase,
    private readonly listItems: ListItemsUseCase,
    private readonly getItem: GetItemUseCase,
    private readonly updateItem: UpdateItemUseCase,
    private readonly deleteItem: DeleteItemUseCase
  ) {}

  create(req: Request, res: Response, next: NextFunction): void {
    try {
      const item = this.createItem.execute(req.body);
      res.status(201).json(item);
    } catch (err) {
      this.handleError(err, res, next);
    }
  }

  list(req: Request, res: Response, next: NextFunction): void {
    try {
      const { name, category, min_price, max_price, limit, offset } = req.query as Record<
        string,
        string | undefined
      >;

      const parsedMinPrice = min_price !== undefined ? parseFloat(min_price) : undefined;
      const parsedMaxPrice = max_price !== undefined ? parseFloat(max_price) : undefined;

      if (parsedMinPrice !== undefined && isNaN(parsedMinPrice)) {
        res.status(400).json({ error: 'min_price must be a valid number' });
        return;
      }
      if (parsedMaxPrice !== undefined && isNaN(parsedMaxPrice)) {
        res.status(400).json({ error: 'max_price must be a valid number' });
        return;
      }

      const result = this.listItems.execute({
        name,
        category,
        min_price: parsedMinPrice,
        max_price: parsedMaxPrice,
        limit: limit !== undefined ? parseInt(limit, 10) : undefined,
        offset: offset !== undefined ? parseInt(offset, 10) : undefined,
      });

      res.json({
        data: result.items,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      });
    } catch (err) {
      this.handleError(err, res, next);
    }
  }

  getById(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = this.parseId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'id must be a valid integer' });
        return;
      }
      res.json(this.getItem.execute(id));
    } catch (err) {
      this.handleError(err, res, next);
    }
  }

  update(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = this.parseId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'id must be a valid integer' });
        return;
      }
      res.json(this.updateItem.execute(id, req.body));
    } catch (err) {
      this.handleError(err, res, next);
    }
  }

  remove(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = this.parseId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'id must be a valid integer' });
        return;
      }
      this.deleteItem.execute(id);
      res.status(204).send();
    } catch (err) {
      this.handleError(err, res, next);
    }
  }

  private parseId(raw: string): number | null {
    const id = parseInt(raw, 10);
    return isNaN(id) ? null : id;
  }

  private handleError(err: unknown, res: Response, next: NextFunction): void {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
    } else if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
    } else {
      next(err);
    }
  }
}
