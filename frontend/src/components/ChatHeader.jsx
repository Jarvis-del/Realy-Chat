import { useState, useEffect } from "react";
import { ArrowLeftIcon, UsersIcon, SettingsIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import { formatLastSeen } from "../lib/formatLastSeen";
import Avatar from "./Avatar";
import ManageGroupModal from "./ManageGroupModal";
import { isGroupAdmin } from "../lib/groupRoles";
import { typingLabel } from "../lib/typing";

function ChatHeader() {
  const { selectedUser, selectedGroup, setSelectedUser, setSelectedGroup, typing } = useChatStore();
  const { onlineUsers, authUser, getLastSeen } = useAuthStore();
  const [isManageOpen, setIsManageOpen] = useState(false);

  const isGroupChat = !!selectedGroup;
  const isOnline = !isGroupChat && onlineUsers.includes(selectedUser._id);
  const isAdmin = isGroupChat && isGroupAdmin(selectedGroup, authUser._id);

  const typingText = typingLabel(
    typing[isGroupChat ? `group:${selectedGroup._id}` : `user:${selectedUser._id}`],
    { isGroup: isGroupChat }
  );

  const handleClose = () => {
    setSelectedUser(null);
    setSelectedGroup(null);
  };

  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === "Escape") handleClose();
    };

    window.addEventListener("keydown", handleEscKey);

    // cleanup function
    return () => window.removeEventListener("keydown", handleEscKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="flex items-center h-[72px] shrink-0 px-4 md:px-8 gap-3 bg-surface shadow-sm"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button onClick={handleClose} aria-label="Back" className="text-cream/70 hover:text-cream -ml-1 md:hidden">
          <ArrowLeftIcon className="w-5 h-5" />
        </button>
        {isGroupChat ? (
          <div className="avatar">
            <div className="w-10 rounded-full bg-gold/35 flex items-center justify-center overflow-hidden">
              {selectedGroup.groupPic ? (
                <img src={selectedGroup.groupPic} alt={selectedGroup.name} />
              ) : (
                <UsersIcon className="size-6 text-cream/60" />
              )}
            </div>
          </div>
        ) : (
          <Avatar src={selectedUser.profilePic} name={selectedUser.fullName} className="size-10" online={isOnline} />
        )}

        <div>
          <h3 className="text-cream font-medium">
            {isGroupChat ? selectedGroup.name : selectedUser.fullName}
          </h3>
          <p className={`text-xs ${typingText ? "text-sage" : "text-cream/60"}`}>
            {typingText
              ? typingText
              : isGroupChat
              ? `${selectedGroup.members.length} members`
              : isOnline
              ? "Online"
              : formatLastSeen(getLastSeen(selectedUser))}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {isGroupChat && (
          <button
            onClick={() => setIsManageOpen(true)}
            className="text-cream/60 hover:text-cream"
            title={isAdmin ? "Manage members" : "View members"}
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
        )}
      </div>

      {isManageOpen && (
        <ManageGroupModal group={selectedGroup} onClose={() => setIsManageOpen(false)} />
      )}
    </div>
  );
}
export default ChatHeader;
