import { v4 as uuidv4 } from 'uuid';
import { ChatGroup, GroupMemberInfo, GroupMessage } from './groupChat.types';
import prisma from '../../utils/prisma';

class GroupChatStore {
  private groups: Map<string, ChatGroup> = new Map();
  private messages: Map<string, GroupMessage[]> = new Map();

  constructor() {
    this.seedInitialGroups();
  }

  private async seedInitialGroups() {
    try {
      const users = await prisma.user.findMany({
        take: 10,
        include: { employee: true },
      });

      const adminUser = users.find((u) => u.role === 'ADMIN') || users[0];
      if (!adminUser) return;

      const now = new Date().toISOString();
      const defaultMembers: GroupMemberInfo[] = users.map((u) => ({
        userId: u.id,
        name: u.employee?.name || u.email.split('@')[0],
        email: u.email,
        role: u.id === adminUser.id ? 'ADMIN' : 'MEMBER',
        joinedAt: now,
      }));

      const groupId = 'group_eng_1';
      const engGroup: ChatGroup = {
        id: groupId,
        name: 'Engineering & Operations',
        description: 'Cross-functional engineering workspace for updates, releases, and announcements.',
        adminId: adminUser.id,
        members: defaultMembers,
        createdAt: now,
        updatedAt: now,
      };

      this.groups.set(groupId, engGroup);

      // Seed a welcome message
      this.messages.set(groupId, [
        {
          id: uuidv4(),
          groupId,
          senderId: adminUser.id,
          senderName: adminUser.employee?.name || 'Administrator',
          senderEmail: adminUser.email,
          content: 'Welcome to the Engineering & Operations Group! Check the member directory and guidelines.',
          createdAt: now,
        },
      ]);
    } catch (e) {
      // Fallback if DB is unavailable
    }
  }

  public async resolveUserInfo(userId: string): Promise<{ name: string; email: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { employee: true },
      });
      if (user) {
        return {
          name: user.employee?.name || user.email.split('@')[0],
          email: user.email,
        };
      }
    } catch (e) {}
    return { name: `User_${userId.slice(0, 5)}`, email: `${userId}@system.local` };
  }

  public getGroupsForUser(userId: string): ChatGroup[] {
    return Array.from(this.groups.values()).filter((g) =>
      g.members.some((m) => m.userId === userId) || g.adminId === userId
    );
  }

  public getGroupById(groupId: string): ChatGroup | undefined {
    return this.groups.get(groupId);
  }

  public async createGroup(
    name: string,
    description: string,
    adminId: string,
    initialMemberIds: string[] = []
  ): Promise<ChatGroup> {
    const now = new Date().toISOString();
    const groupId = uuidv4();

    const adminInfo = await this.resolveUserInfo(adminId);
    const members: GroupMemberInfo[] = [
      {
        userId: adminId,
        name: adminInfo.name,
        email: adminInfo.email,
        role: 'ADMIN',
        joinedAt: now,
      },
    ];

    for (const memId of initialMemberIds) {
      if (memId !== adminId) {
        const memInfo = await this.resolveUserInfo(memId);
        members.push({
          userId: memId,
          name: memInfo.name,
          email: memInfo.email,
          role: 'MEMBER',
          joinedAt: now,
        });
      }
    }

    const group: ChatGroup = {
      id: groupId,
      name,
      description,
      adminId,
      members,
      createdAt: now,
      updatedAt: now,
    };

    this.groups.set(groupId, group);
    this.messages.set(groupId, []);
    return group;
  }

  public updateGroupInfo(groupId: string, data: { name?: string; description?: string }): ChatGroup | null {
    const group = this.groups.get(groupId);
    if (!group) return null;

    if (data.name !== undefined) group.name = data.name.trim();
    if (data.description !== undefined) group.description = data.description.trim();
    group.updatedAt = new Date().toISOString();

    return group;
  }

  public async addMember(groupId: string, userId: string, role: 'ADMIN' | 'MEMBER' = 'MEMBER'): Promise<ChatGroup | null> {
    const group = this.groups.get(groupId);
    if (!group) return null;

    const exists = group.members.some((m) => m.userId === userId);
    if (!exists) {
      const userInfo = await this.resolveUserInfo(userId);
      group.members.push({
        userId,
        name: userInfo.name,
        email: userInfo.email,
        role,
        joinedAt: new Date().toISOString(),
      });
      group.updatedAt = new Date().toISOString();
    }
    return group;
  }

  public removeMember(groupId: string, userId: string): ChatGroup | null {
    const group = this.groups.get(groupId);
    if (!group) return null;

    group.members = group.members.filter((m) => m.userId !== userId);
    group.updatedAt = new Date().toISOString();
    return group;
  }

  public deleteGroup(groupId: string): boolean {
    this.messages.delete(groupId);
    return this.groups.delete(groupId);
  }

  public getMessages(groupId: string): GroupMessage[] {
    return this.messages.get(groupId) || [];
  }

  public async addMessage(groupId: string, senderId: string, content: string): Promise<GroupMessage | null> {
    const group = this.groups.get(groupId);
    if (!group) return null;

    const userInfo = await this.resolveUserInfo(senderId);
    const message: GroupMessage = {
      id: uuidv4(),
      groupId,
      senderId,
      senderName: userInfo.name,
      senderEmail: userInfo.email,
      content,
      createdAt: new Date().toISOString(),
    };

    if (!this.messages.has(groupId)) {
      this.messages.set(groupId, []);
    }
    this.messages.get(groupId)!.push(message);
    return message;
  }
}

export const groupChatStore = new GroupChatStore();
