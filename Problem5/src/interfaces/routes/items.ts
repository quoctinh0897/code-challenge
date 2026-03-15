import { Router } from 'express';
import { ItemController } from '../controllers/ItemController';
import { SqliteItemRepository } from '../../infrastructure/SqliteItemRepository';
import { CreateItemUseCase } from '../../application/usecases/CreateItemUseCase';
import { ListItemsUseCase } from '../../application/usecases/ListItemsUseCase';
import { GetItemUseCase } from '../../application/usecases/GetItemUseCase';
import { UpdateItemUseCase } from '../../application/usecases/UpdateItemUseCase';
import { DeleteItemUseCase } from '../../application/usecases/DeleteItemUseCase';

export function createItemRouter(): Router {
  const repository = new SqliteItemRepository();

  const controller = new ItemController(
    new CreateItemUseCase(repository),
    new ListItemsUseCase(repository),
    new GetItemUseCase(repository),
    new UpdateItemUseCase(repository),
    new DeleteItemUseCase(repository)
  );

  const router = Router();

  router.post('/', controller.create.bind(controller));
  router.get('/', controller.list.bind(controller));
  router.get('/:id', controller.getById.bind(controller));
  router.put('/:id', controller.update.bind(controller));
  router.delete('/:id', controller.remove.bind(controller));

  return router;
}
