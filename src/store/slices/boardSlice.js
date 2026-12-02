import { createMiterSawActions } from './boards/miterSawSlice';
import { createBoardCrudActions } from './boards/boardCrudSlice';
import { createBoardTransformActions } from './boards/boardTransformSlice';
import { createBoardCreationActions } from './boards/boardCreationSlice';

export const createBoardSlice = (set, get) => ({
  ...createMiterSawActions(set, get),
  ...createBoardCrudActions(set, get),
  ...createBoardTransformActions(set, get),
  ...createBoardCreationActions(set, get),
});
