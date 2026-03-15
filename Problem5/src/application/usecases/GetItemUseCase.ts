import { IItemRepository } from '../../domain/IItemRepository';
import { Item } from '../../domain/Item';
import { NotFoundError } from '../../domain/errors';

export class GetItemUseCase {
  constructor(private readonly repo: IItemRepository) {}

  execute(id: number): Item {
    const item = this.repo.findById(id);
    if (!item) {
      throw new NotFoundError(`Item with id ${id} not found`);
    }
    return item;
  }
}
