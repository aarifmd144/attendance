import api from '../../services/api';
import { ChatGroup, GroupMessage, GroupMembersResponse } from './groupChat.types';

const BASE_URL = '/v2/modules/chat';

export const chatApi = {
  getMyGroups: async (): Promise<ChatGroup[]> => {
    const res = await api.get(`${BASE_URL}/groups`);
    return res.data.data;
  },

  createGroup: async (name: string, description?: string, initialMemberIds?: string[]): Promise<ChatGroup> => {
    const res = await api.post(`${BASE_URL}/groups`, { name, description, initialMemberIds });
    return res.data.data;
  },

  getGroupDetails: async (groupId: string): Promise<ChatGroup & { totalMembers: number; isCurrentUserAdmin: boolean }> => {
    const res = await api.get(`${BASE_URL}/groups/${groupId}`);
    return res.data.data;
  },

  // Group Info Management: Update Name and Description
  updateGroupInfo: async (groupId: string, data: { name?: string; description?: string }): Promise<ChatGroup> => {
    const res = await api.patch(`${BASE_URL}/groups/${groupId}`, data);
    return res.data.data;
  },

  // Member Directory
  getGroupMembers: async (groupId: string): Promise<GroupMembersResponse> => {
    const res = await api.get(`${BASE_URL}/groups/${groupId}/members`);
    return res.data.data;
  },

  addMember: async (groupId: string, userId: string, role: 'ADMIN' | 'MEMBER' = 'MEMBER'): Promise<ChatGroup> => {
    const res = await api.post(`${BASE_URL}/groups/${groupId}/members`, { userId, role });
    return res.data.data;
  },

  // Admin-Only: Remove member
  removeMember: async (groupId: string, userId: string): Promise<ChatGroup> => {
    const res = await api.delete(`${BASE_URL}/groups/${groupId}/members/${userId}`);
    return res.data.data;
  },

  // Admin-Only: Delete group
  deleteGroup: async (groupId: string): Promise<void> => {
    await api.delete(`${BASE_URL}/groups/${groupId}`);
  },

  // Messages
  getGroupMessages: async (groupId: string): Promise<GroupMessage[]> => {
    const res = await api.get(`${BASE_URL}/groups/${groupId}/messages`);
    return res.data.data;
  },

  sendMessage: async (groupId: string, content: string): Promise<GroupMessage> => {
    const res = await api.post(`${BASE_URL}/groups/${groupId}/messages`, { content });
    return res.data.data;
  },
};
