import { useEffect, useState } from "react";
import { PlusIcon, SearchIcon } from "lucide-react";
import CreateGroupModal from "../components/CreateGroupModal";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";

import ProfileHeader from "../components/ProfileHeader";
import ActiveTabSwitch from "../components/ActiveTabSwitch";
import ChatsList from "../components/ChatsList";
import ContactList from "../components/ContactList";
import GroupsList from "../components/GroupsList";
import ChatContainer from "../components/ChatContainer";
import NoConversationPlaceholder from "../components/NoConversationPlaceholder";

function ChatPage() {
  const {
    activeTab,
    selectedUser,
    selectedGroup,
    subscribeToGroupUpdates,
    unsubscribeFromGroupUpdates,
    subscribeToMessageUpdates,
    unsubscribeFromMessageUpdates,
    subscribeToNotifications,
    unsubscribeFromNotifications,
    subscribeToTyping,
    unsubscribeFromTyping,
    getUnreadCounts,
    getMyGroups,
    markOpenConversationRead,
    unreadCounts,
  } = useChatStore();
  const { socket } = useAuthStore();

  // load unread badges and the group list up front (the group list is also needed
  // to label group notifications even if the Groups tab was never opened)
  useEffect(() => {
    getUnreadCounts();
    getMyGroups();
  }, [getUnreadCounts, getMyGroups]);

  // coming back to the tab with a conversation open means those messages are now seen
  useEffect(() => {
    window.addEventListener("focus", markOpenConversationRead);
    return () => window.removeEventListener("focus", markOpenConversationRead);
  }, [markOpenConversationRead]);

  // show the total unread count in the browser tab title
  const totalUnread = Object.values(unreadCounts).reduce((sum, n) => sum + n, 0);
  useEffect(() => {
    const baseTitle = "Relay Chat";
    document.title = totalUnread > 0 ? `(${totalUnread}) ${baseTitle}` : baseTitle;
    return () => {
      document.title = baseTitle;
    };
  }, [totalUnread]);

  // keep the groups list, message reactions, and browser-tab notifications in
  // sync with realtime events regardless of which tab or conversation is open
  useEffect(() => {
    if (!socket) return;
    subscribeToGroupUpdates();
    subscribeToMessageUpdates();
    subscribeToNotifications();
    subscribeToTyping();
    return () => {
      unsubscribeFromGroupUpdates();
      unsubscribeFromMessageUpdates();
      unsubscribeFromNotifications();
      unsubscribeFromTyping();
    };
  }, [
    socket,
    subscribeToGroupUpdates,
    unsubscribeFromGroupUpdates,
    subscribeToMessageUpdates,
    unsubscribeFromMessageUpdates,
    subscribeToNotifications,
    unsubscribeFromNotifications,
    subscribeToTyping,
    unsubscribeFromTyping,
  ]);

  const TITLES = { chats: "Chats", groups: "Groups", contacts: "Contacts", profile: "Profile" };
  const { setActiveTab } = useChatStore();
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchable = activeTab !== "profile";
  const inConversation = !!(selectedUser || selectedGroup);
  const fabAction =
    activeTab === "chats"
      ? () => setActiveTab("contacts")
      : activeTab === "groups"
      ? () => setIsGroupModalOpen(true)
      : null;

  return (
    <div className="h-dvh w-full flex bg-bg">
      {/* LIST PANE - full screen on phones, fixed-width sidebar on desktop */}
      <aside
        className={`${
          inConversation ? "hidden md:flex" : "flex"
        } relative w-full md:w-[340px] lg:w-[400px] shrink-0 flex-col bg-surface md:border-r border-cream/10`}
      >
        <main className="flex-1 overflow-y-auto px-4 pt-8 pb-24">
          <h1 className="font-display text-[1.75rem] text-cream mb-4 px-2">{TITLES[activeTab]}</h1>
          {searchable && (
            <label className="flex items-center gap-2 bg-bg rounded-full px-4 py-2.5 mb-4 focus-within:ring-1 focus-within:ring-sage/40">
              <SearchIcon className="size-4 text-cream/45 shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="bg-transparent flex-1 min-w-0 text-sm text-cream placeholder-cream/45 focus:outline-none"
              />
            </label>
          )}
          {activeTab === "chats" && <ChatsList query={query} />}
          {activeTab === "groups" && <GroupsList query={query} />}
          {activeTab === "contacts" && <ContactList query={query} />}
          {activeTab === "profile" && <ProfileHeader />}
        </main>

        {fabAction && (
          <button
            onClick={fabAction}
            aria-label={activeTab === "groups" ? "New group" : "New chat"}
            className="absolute right-5 bottom-28 size-14 rounded-full bg-sage text-bg flex items-center justify-center shadow-xl shadow-sage/30 hover:bg-sage/90"
          >
            <PlusIcon className="size-6" />
          </button>
        )}

        <ActiveTabSwitch />
      </aside>

      {/* CONVERSATION PANE - takes the rest of the screen */}
      <section
        className={`${inConversation ? "flex" : "hidden md:flex"} flex-1 min-w-0 flex-col bg-bg`}
      >
        {inConversation ? <ChatContainer /> : <NoConversationPlaceholder />}
      </section>

      {isGroupModalOpen && <CreateGroupModal onClose={() => setIsGroupModalOpen(false)} />}
    </div>
  );
}
export default ChatPage;
