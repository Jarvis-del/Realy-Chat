import { useEffect } from "react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import NoChatsFound from "./NoChatsFound";
import { useAuthStore } from "../store/useAuthStore";
import { formatLastSeen } from "../lib/formatLastSeen";
import { typingLabel } from "../lib/typing";
import UnreadBadge from "./UnreadBadge";
import Avatar from "./Avatar";

function ChatsList({ query = "" }) {
  const { getMyChatPartners, chats, isUsersLoading, setSelectedUser, selectedUser, unreadCounts, typing } =
    useChatStore();
  const { onlineUsers, getLastSeen } = useAuthStore();

  useEffect(() => {
    getMyChatPartners();
  }, [getMyChatPartners]);

  if (isUsersLoading) return <UsersLoadingSkeleton />;
  if (chats.length === 0) return <NoChatsFound />;

  const q = query.trim().toLowerCase();
  const visible = q ? chats.filter((c) => c.fullName.toLowerCase().includes(q)) : chats;
  if (visible.length === 0) return <p className="px-2 py-8 text-sm text-cream/50">No chats match “{query}”.</p>;

  return (
    <div className="space-y-1.5">
      {visible.map((chat) => {
        const isOnline = onlineUsers.includes(chat._id);
        const isTyping = !!typingLabel(typing[`user:${chat._id}`], { isGroup: false });
        const unread = unreadCounts[`user:${chat._id}`];
        const hot = !!unread;
        const active = selectedUser?._id === chat._id;
        return (
          <div
            key={chat._id}
            className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-colors ${
              hot
                ? "bg-sage text-bg shadow-lg shadow-sage/20"
                : active
                ? "bg-bg"
                : "hover:bg-bg"
            }`}
            onClick={() => setSelectedUser(chat)}
          >
            <Avatar src={chat.profilePic} name={chat.fullName} className="size-12" online={isOnline} />
            <div className="min-w-0">
              <h4 className={`truncate font-medium ${hot ? "text-bg" : "text-cream"}`}>{chat.fullName}</h4>
              {isTyping ? (
                <p className={`text-xs truncate ${hot ? "text-bg/80" : "text-sage"}`}>typing...</p>
              ) : (
                <p className={`text-xs truncate ${hot ? "text-bg/70" : "text-cream/55"}`}>
                  {isOnline ? "Online" : formatLastSeen(getLastSeen(chat))}
                </p>
              )}
            </div>
            <UnreadBadge count={unread} onLight={hot} />
          </div>
        );
      })}
    </div>
  );
}
export default ChatsList;
