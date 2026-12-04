import { Router } from 'express';
import foodOrderingRoutes from './food-ordering/foodOrdering.routes';
import groupChatRoutes from './group-chat/groupChat.routes';
import { foodOrderingStore } from './food-ordering/foodOrdering.store';

const modulesRouter = Router();

// Mount namespaced module routes
modulesRouter.use('/food', foodOrderingRoutes);
modulesRouter.use('/chat', groupChatRoutes);

// Optional hook: Call this when a user logs out to cleanly close active store sessions
export const onUserLogout = (userId: string) => {
  foodOrderingStore.setFoodOwnerActive(false, userId);
};

export { foodOrderingStore };
export default modulesRouter;
