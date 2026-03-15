import { IItemRepository } from '../../domain/IItemRepository';
import { NotFoundError } from '../../domain/errors';

export class DeleteItemUseCase {
  constructor(private readonly repo: IItemRepository) {}

  execute(id: number): void {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Item with id ${id} not found`);
    }
    this.repo.delete(id);
  }
}
