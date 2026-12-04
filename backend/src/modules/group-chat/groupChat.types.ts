export interface GroupMemberInfo {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'ADMIN' | 'MEMBER';
  joinedAt: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  description: string;
  adminId: string;
  avatarUrl?: string;
  members: GroupMemberInfo[];
  createdAt: string;
  updatedAt: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  content: string;
  createdAt: string;
}

export interface CreateGroupDto {
  name: string;
  description?: string;
  initialMemberIds?: string[];
}

export interface UpdateGroupInfoDto {
  name?: string;
  description?: string;
}
