import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  MessageSquare,
  Settings,
  UserX,
  Trash2,
  Info,
  Edit2,
  Send,
  Plus,
  Shield,
  ShieldAlert,
  X,
  Check,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { chatApi } from './groupChat.api';
import { ChatGroup, GroupMessage, GroupMemberInfo } from './groupChat.types';
import { useAuthStore } from '../../store/authStore';

interface GroupChatModuleProps {
  className?: string;
}

export const GroupChatModule: React.FC<GroupChatModuleProps> = ({ className = '' }) => {
  const currentUser = useAuthStore((state) => state.user);

  // Groups and active group
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [activeGroup, setActiveGroup] = useState<ChatGroup | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [newMessage, setNewMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Modals & Drawers
  const [showMemberDrawer, setShowMemberDrawer] = useState<boolean>(false);
  const [showEditInfoModal, setShowEditInfoModal] = useState<boolean>(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState<boolean>(false);

  // Edit Group Info Form
  const [editName, setEditName] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');

  // Create Group Form
  const [newGroupName, setNewGroupName] = useState<string>('');
  const [newGroupDesc, setNewGroupDesc] = useState<string>('');

  // Is Current User Admin of the active group?
  const isGroupAdmin = !!(activeGroup && currentUser && (activeGroup.adminId === currentUser.id || currentUser.role === 'ADMIN'));

  // Load Groups
  const fetchGroups = useCallback(async () => {
    try {
      setLoading(true);
      const data = await chatApi.getMyGroups();
      setGroups(data);
      if (data.length > 0 && !activeGroupId) {
        setActiveGroupId(data[0].id);
      }
    } catch (err) {
      console.error('Failed to load groups:', err);
    } finally {
      setLoading(false);
    }
  }, [activeGroupId]);

  // Load Group Messages
  const fetchMessages = useCallback(async (groupId: string) => {
    try {
      const msgs = await chatApi.getGroupMessages(groupId);
      setMessages(msgs);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, []);

  // Update active group details
  useEffect(() => {
    if (activeGroupId) {
      const group = groups.find((g) => g.id === activeGroupId) || null;
      setActiveGroup(group);
      if (group) {
        setEditName(group.name);
        setEditDescription(group.description || '');
        fetchMessages(activeGroupId);
      }
    }
  }, [activeGroupId, groups, fetchMessages]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // Handle Send Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeGroupId) return;

    try {
      const sent = await chatApi.sendMessage(activeGroupId, newMessage.trim());
      setMessages((prev) => [...prev, sent]);
      setNewMessage('');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to send message');
    }
  };

  // Group Info Management: Save Updated Name & Description
  const handleUpdateGroupInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId || !editName.trim()) return;

    try {
      const updated = await chatApi.updateGroupInfo(activeGroupId, {
        name: editName.trim(),
        description: editDescription.trim(),
      });
      setActiveGroup(updated);
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setShowEditInfoModal(false);
      toast.success('Group information updated!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update group info');
    }
  };

  // Admin-Only: Remove Member
  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!isGroupAdmin) {
      toast.error('Only the Group Admin can remove members');
      return;
    }

    if (!window.confirm(`Are you sure you want to remove "${memberName}" from this group?`)) {
      return;
    }

    try {
      const updated = await chatApi.removeMember(activeGroupId, memberId);
      setActiveGroup(updated);
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      toast.success(`${memberName} has been removed from the group.`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to remove member');
    }
  };

  // Admin-Only: Permanently Delete Group
  const handleDeleteGroup = async () => {
    if (!isGroupAdmin) {
      toast.error('Only the Group Admin can delete the group');
      return;
    }

    if (!window.confirm('⚠️ Are you sure you want to PERMANENTLY delete this entire group? This action cannot be undone.')) {
      return;
    }

    try {
      await chatApi.deleteGroup(activeGroupId);
      toast.success('Group deleted successfully.');
      setShowMemberDrawer(false);
      setShowEditInfoModal(false);

      const remaining = groups.filter((g) => g.id !== activeGroupId);
      setGroups(remaining);
      setActiveGroupId(remaining.length > 0 ? remaining[0].id : '');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete group');
    }
  };

  // Create Group
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const created = await chatApi.createGroup(newGroupName.trim(), newGroupDesc.trim());
      setGroups((prev) => [...prev, created]);
      setActiveGroupId(created.id);
      setShowCreateGroupModal(false);
      setNewGroupName('');
      setNewGroupDesc('');
      toast.success('New group created!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create group');
    }
  };

  return (
    <div className={`group-chat-module bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[650px] ${className}`}>
      {/* Module Banner / Controls */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Groups List */}
        <div className="w-72 border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 flex flex-col">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold text-sm">
              <Users className="w-4 h-4 text-indigo-500" />
              <span>Group Channels</span>
            </div>
            <button
              onClick={() => setShowCreateGroupModal(true)}
              className="p-1 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Create new group"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {groups.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">No groups yet.</div>
            ) : (
              groups.map((group) => {
                const isActive = group.id === activeGroupId;
                const isAdmin = group.adminId === currentUser?.id;
                return (
                  <button
                    key={group.id}
                    onClick={() => setActiveGroupId(group.id)}
                    className={`w-full text-left p-3 rounded-xl transition flex items-start gap-2.5 ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                      {group.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          {group.name}
                        </span>
                        {isAdmin && (
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-0.5" title="You are Group Admin">
                            <Shield className="w-3 h-3 inline" /> Admin
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {group.members.length} members
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Area: Active Chat Box */}
        {activeGroup ? (
          <div className="flex-1 flex flex-col bg-white dark:bg-slate-900">
            {/* Chat Box Header */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/40 dark:bg-slate-800/30">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {activeGroup.name}
                  </h3>
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 font-medium">
                    {activeGroup.members.length} Members
                  </span>
                </div>
                {activeGroup.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {activeGroup.description}
                  </p>
                )}
              </div>

              {/* Action Buttons: Edit Info & Member Directory */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowEditInfoModal(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition"
                  title="Edit Group Info"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit Info</span>
                </button>

                <button
                  onClick={() => setShowMemberDrawer(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm transition"
                  title="View Member Directory"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Members ({activeGroup.members.length})</span>
                </button>
              </div>
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/20 dark:bg-slate-900">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                  <MessageSquare className="w-10 h-10 stroke-1 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-medium">No messages in this group yet.</p>
                  <p className="text-xs">Start the conversation by typing below!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.senderId === currentUser?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {isMe ? 'You' : msg.senderName}
                        </span>
                        <span>•</span>
                        <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div
                        className={`max-w-[75%] px-3.5 py-2 rounded-2xl text-xs ${
                          isMe
                            ? 'bg-indigo-600 text-white rounded-tr-none shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-200/60 dark:border-slate-700/60'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Message Input Box */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Type your message here..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
            Select a group to start messaging
          </div>
        )}
      </div>

      {/* ============================================================
          MEMBER DIRECTORY DRAWER / MODAL
          Shows total member count and full list of current group members.
          Admin-Only Controls: remove-member and delete-group buttons
          are strictly hidden from regular members.
      ============================================================ */}
      {showMemberDrawer && activeGroup && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh]">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-500" />
                  Member Directory
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total Member Count: <span className="font-bold text-indigo-600 dark:text-indigo-400">{activeGroup.members.length} members</span>
                </p>
              </div>
              <button
                onClick={() => setShowMemberDrawer(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Member List */}
            <div className="py-4 space-y-2 overflow-y-auto flex-1">
              {activeGroup.members.map((member) => {
                const isMemberAdmin = member.role === 'ADMIN' || member.userId === activeGroup.adminId;
                const isMe = member.userId === currentUser?.id;

                return (
                  <div
                    key={member.userId}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300 flex items-center justify-center font-bold text-xs">
                        {member.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-slate-900 dark:text-white">
                            {member.name} {isMe && '(You)'}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 text-[9px] font-bold rounded ${
                              isMemberAdmin
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {isMemberAdmin ? 'ADMIN' : 'MEMBER'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{member.email}</p>
                      </div>
                    </div>

                    {/* ADMIN-ONLY CONTROL: Remove Member
                        Only rendered if currentUser is Group Admin and target is not the admin */}
                    {isGroupAdmin && !isMemberAdmin && (
                      <button
                        onClick={() => handleRemoveMember(member.userId, member.name)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/60 transition flex items-center gap-1"
                        title="Remove member from group"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ADMIN-ONLY CONTROLS SECTION (Delete Group)
                Strictly rendered ONLY when isGroupAdmin === true */}
            {isGroupAdmin && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Admin Controls
                </div>
                <button
                  onClick={handleDeleteGroup}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Group</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          GROUP INFO MANAGEMENT MODAL
          Allow updating Group Name and Group Description inside chat UI
      ============================================================ */}
      {showEditInfoModal && activeGroup && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateGroupInfo}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-indigo-500" />
                Update Group Information
              </h3>
              <button
                type="button"
                onClick={() => setShowEditInfoModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Group Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="State the purpose of this group..."
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEditInfoModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-xl text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Group Modal */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Create New Group</h3>
              <button
                type="button"
                onClick={() => setShowCreateGroupModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Design Sync"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="What is this channel for?"
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateGroupModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-xl text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
