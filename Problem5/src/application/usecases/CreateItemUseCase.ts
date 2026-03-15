import { IItemRepository } from '../../domain/IItemRepository';
import { Item, CreateItemInput } from '../../domain/Item';
import { ValidationError } from '../../domain/errors';

export class CreateItemUseCase {
  constructor(private readonly repo: IItemRepository) {}

  execute(input: CreateItemInput): Item {
    if (!input.name || typeof input.name !== 'string' || input.name.trim() === '') {
      throw new ValidationError('name is required and must be a non-empty string');
    }

    if (input.price !== undefined && input.price !== null && input.price < 0) {
      throw new ValidationError('price must be a non-negative number');
    }

    return this.repo.create({
      name: input.name.trim(),
      description: input.description ?? null,
      price: input.price ?? null,
      category: input.category ?? null,
    });
  }
}
