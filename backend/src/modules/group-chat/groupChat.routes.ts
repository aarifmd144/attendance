import { Router } from 'express';
import { moduleAuth } from '../auth.middleware';
import {
  requireGroupAdmin,
  requireGroupMembership,
} from './groupChat.middleware';
import {
  createGroup,
  getMyGroups,
  getGroupDetails,
  updateGroupInfo,
  getGroupMembers,
  addMember,
  removeMember,
  deleteGroup,
  getGroupMessages,
  sendGroupMessage,
} from './groupChat.controller';

const router = Router();

// Groups CRUD
router.post('/groups', moduleAuth, createGroup);
router.get('/groups', moduleAuth, getMyGroups);
router.get('/groups/:groupId', moduleAuth, requireGroupMembership, getGroupDetails);

// Group Info Management: Inside chat box UI, allow updating name & description
router.patch('/groups/:groupId', moduleAuth, requireGroupMembership, updateGroupInfo);

// Member Directory: Member count & list
router.get('/groups/:groupId/members', moduleAuth, requireGroupMembership, getGroupMembers);
router.post('/groups/:groupId/members', moduleAuth, requireGroupMembership, addMember);

// Admin-Only Controls: Enforced by requireGroupAdmin (group.adminId === req.user.id)
router.delete('/groups/:groupId/members/:userId', moduleAuth, requireGroupAdmin, removeMember);
router.delete('/groups/:groupId', moduleAuth, requireGroupAdmin, deleteGroup);

// Group Messages
router.get('/groups/:groupId/messages', moduleAuth, requireGroupMembership, getGroupMessages);
router.post('/groups/:groupId/messages', moduleAuth, requireGroupMembership, sendGroupMessage);

export default router;
