import { IItemRepository } from '../../domain/IItemRepository';
import { ListItemsFilter, ListItemsResult } from '../../domain/Item';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export class ListItemsUseCase {
  constructor(private readonly repo: IItemRepository) {}

  execute(rawFilter: Partial<ListItemsFilter>): ListItemsResult {
    const filter: ListItemsFilter = {
      name: rawFilter.name,
      category: rawFilter.category,
      min_price: rawFilter.min_price,
      max_price: rawFilter.max_price,
      limit: Math.min(Math.max(rawFilter.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT),
      offset: Math.max(rawFilter.offset ?? 0, 0),
    };

    return this.repo.list(filter);
  }
}
