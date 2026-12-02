import { MessageSquareIcon, UsersIcon, ContactRoundIcon, UserRoundIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";

const TABS = [
  { id: "chats", label: "Chats", Icon: MessageSquareIcon },
  { id: "groups", label: "Groups", Icon: UsersIcon },
  { id: "contacts", label: "People", Icon: ContactRoundIcon },
  { id: "profile", label: "Me", Icon: UserRoundIcon },
];

function ActiveTabSwitch() {
  const { activeTab, setActiveTab } = useChatStore();

  return (
    <nav className="shrink-0 grid grid-cols-4 gap-1 px-3 pt-2 pb-4 bg-surface border-t border-cream/10">
      {/* eslint-disable-next-line no-unused-vars */}
      {TABS.map(({ id, label, Icon: TabIcon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex flex-col items-center gap-1 py-2 rounded-2xl text-[11px] font-medium transition-colors ${
              active ? "bg-sage text-bg" : "text-cream/50 hover:text-cream hover:bg-bg"
            }`}
          >
            <TabIcon className="size-5" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
export default ActiveTabSwitch;
