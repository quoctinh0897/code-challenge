import {
  Item,
  CreateItemInput,
  UpdateItemInput,
  ListItemsFilter,
  ListItemsResult,
} from './Item';

export interface IItemRepository {
  create(input: CreateItemInput): Item;
  list(filter: ListItemsFilter): ListItemsResult;
  findById(id: number): Item | undefined;
  update(id: number, input: UpdateItemInput): Item;
  delete(id: number): void;
}
