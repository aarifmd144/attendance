import { Response } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { groupChatStore } from './groupChat.store';

// ============================================================
// GROUP CRUD & INFO MANAGEMENT
// ============================================================

export const createGroup = async (req: AuthRequest, res: Response) => {
  const adminId = req.user?.id;
  if (!adminId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const { name, description, initialMemberIds } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'Group name is required' });
  }

  const group = await groupChatStore.createGroup(
    name.trim(),
    description?.trim() || '',
    adminId,
    initialMemberIds || []
  );

  return res.status(201).json({
    success: true,
    message: 'Group created successfully',
    data: group,
  });
};

export const getMyGroups = (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const groups = groupChatStore.getGroupsForUser(userId);
  return res.json({
    success: true,
    data: groups,
  });
};

export const getGroupDetails = (req: AuthRequest, res: Response) => {
  const { groupId } = req.params;
  const group = groupChatStore.getGroupById(groupId);
  if (!group) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.json({
    success: true,
    data: {
      ...group,
      totalMembers: group.members.length,
      isCurrentUserAdmin: group.adminId === req.user?.id || req.user?.role === 'ADMIN',
    },
  });
};

/**
 * Group Info Management: Inside chat box UI, allow updating Group Name and Description
 */
export const updateGroupInfo = (req: AuthRequest, res: Response) => {
  const { groupId } = req.params;
  const { name, description } = req.body;

  if (name !== undefined && !name.trim()) {
    return res.status(400).json({ success: false, message: 'Group name cannot be empty' });
  }

  const updated = groupChatStore.updateGroupInfo(groupId, { name, description });
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.json({
    success: true,
    message: 'Group details updated successfully',
    data: updated,
  });
};

/**
 * Member Directory: Info drawer/modal showing total member count and full list
 */
export const getGroupMembers = (req: AuthRequest, res: Response) => {
  const { groupId } = req.params;
  const group = groupChatStore.getGroupById(groupId);
  if (!group) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.json({
    success: true,
    data: {
      groupId: group.id,
      groupName: group.name,
      adminId: group.adminId,
      totalCount: group.members.length,
      members: group.members,
      isCurrentUserAdmin: group.adminId === req.user?.id || req.user?.role === 'ADMIN',
    },
  });
};

export const addMember = async (req: AuthRequest, res: Response) => {
  const { groupId } = req.params;
  const { userId, role } = req.body;

  if (!userId) {
    return res.status(400).json({ success: false, message: 'userId is required' });
  }

  const updated = await groupChatStore.addMember(groupId, userId, role);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.json({
    success: true,
    message: 'Member added to group',
    data: updated,
  });
};

/**
 * Admin-Only: Remove individual member from the group.
 * Protected by requireGroupAdmin middleware.
 */
export const removeMember = (req: AuthRequest, res: Response) => {
  const { groupId, userId } = req.params;
  const group = groupChatStore.getGroupById(groupId);
  if (!group) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  if (userId === group.adminId) {
    return res.status(400).json({
      success: false,
      message: 'Cannot remove the Group Admin. Transfer admin role or delete group.',
    });
  }

  const updated = groupChatStore.removeMember(groupId, userId);
  return res.json({
    success: true,
    message: 'Member removed from group successfully',
    data: updated,
  });
};

/**
 * Admin-Only: Permanently delete the entire group.
 * Protected by requireGroupAdmin middleware.
 */
export const deleteGroup = (_req: AuthRequest, res: Response) => {
  const { groupId } = _req.params;
  const deleted = groupChatStore.deleteGroup(groupId);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.json({
    success: true,
    message: 'Group permanently deleted',
  });
};

// ============================================================
// GROUP MESSAGES
// ============================================================

export const getGroupMessages = (req: AuthRequest, res: Response) => {
  const { groupId } = req.params;
  const messages = groupChatStore.getMessages(groupId);
  return res.json({
    success: true,
    data: messages,
  });
};

export const sendGroupMessage = async (req: AuthRequest, res: Response) => {
  const senderId = req.user?.id;
  const { groupId } = req.params;
  const { content } = req.body;

  if (!senderId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  if (!content || !content.trim()) {
    return res.status(400).json({ success: false, message: 'Message content cannot be empty' });
  }

  const message = await groupChatStore.addMessage(groupId, senderId, content.trim());
  if (!message) {
    return res.status(404).json({ success: false, message: 'Group not found' });
  }

  return res.status(201).json({
    success: true,
    message: 'Message sent',
    data: message,
  });
};
