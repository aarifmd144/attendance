import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { groupChatStore } from './groupChat.store';

/**
 * Middleware: Enforces that only the Group Admin (group.adminId === req.user.id)
 * can remove members or permanently delete the group.
 * Regular members are denied with HTTP 403 Forbidden.
 */
export const requireGroupAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  const userId = req.user?.id;
  const { groupId } = req.params;

  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const group = groupChatStore.getGroupById(groupId);
  if (!group) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  // Enforce Group Admin ownership (or system super-admin)
  if (group.adminId !== userId && req.user?.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Only the Group Admin can perform this action.',
    });
  }

  next();
};

/**
 * Middleware: Validates that the requesting user is a member of the group (or admin).
 */
export const requireGroupMembership = (req: AuthRequest, res: Response, next: NextFunction) => {
  const userId = req.user?.id;
  const { groupId } = req.params;

  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const group = groupChatStore.getGroupById(groupId);
  if (!group) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  const isMember = group.members.some((m) => m.userId === userId) || group.adminId === userId;
  if (!isMember && req.user?.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You are not a member of this group.',
    });
  }

  next();
};
