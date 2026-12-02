import { useEffect } from "react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import { useAuthStore } from "../store/useAuthStore";
import { formatLastSeen } from "../lib/formatLastSeen";
import Avatar from "./Avatar";

function ContactList({ query = "" }) {
  const { getAllContacts, allContacts, setSelectedUser, selectedUser, isUsersLoading } = useChatStore();
  const { onlineUsers, getLastSeen } = useAuthStore();

  useEffect(() => {
    getAllContacts();
  }, [getAllContacts]);

  if (isUsersLoading) return <UsersLoadingSkeleton />;

  const q = query.trim().toLowerCase();
  const visible = q ? allContacts.filter((c) => c.fullName.toLowerCase().includes(q)) : allContacts;
  if (visible.length === 0) return <p className="px-2 py-8 text-sm text-cream/50">No contacts found.</p>;

  return (
    <div className="space-y-1.5">
      {visible.map((contact) => {
        const isOnline = onlineUsers.includes(contact._id);
        return (
          <div
            key={contact._id}
            className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-colors hover:bg-bg ${
              selectedUser?._id === contact._id ? "bg-bg" : ""
            }`}
            onClick={() => setSelectedUser(contact)}
          >
            <Avatar src={contact.profilePic} name={contact.fullName} className="size-12" online={isOnline} />
            <div className="min-w-0">
              <h4 className="text-cream font-medium truncate">{contact.fullName}</h4>
              <p className="text-cream/55 text-xs truncate">
                {isOnline ? "Online" : formatLastSeen(getLastSeen(contact))}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default ContactList;
