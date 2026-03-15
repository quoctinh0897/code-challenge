import { IItemRepository } from '../../domain/IItemRepository';
import { Item, UpdateItemInput } from '../../domain/Item';
import { ValidationError, NotFoundError } from '../../domain/errors';

export class UpdateItemUseCase {
  constructor(private readonly repo: IItemRepository) {}

  execute(id: number, input: UpdateItemInput): Item {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Item with id ${id} not found`);
    }

    if (input.name !== undefined && (typeof input.name !== 'string' || input.name.trim() === '')) {
      throw new ValidationError('name must be a non-empty string');
    }

    if (input.price !== undefined && input.price !== null && input.price < 0) {
      throw new ValidationError('price must be a non-negative number');
    }

    return this.repo.update(id, {
      ...input,
      name: input.name !== undefined ? input.name.trim() : undefined,
    });
  }
}
