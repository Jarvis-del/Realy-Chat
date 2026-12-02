import { useEffect, useState } from "react";
import { UsersIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import NoGroupsFound from "./NoGroupsFound";
import CreateGroupModal from "./CreateGroupModal";
import UnreadBadge from "./UnreadBadge";
import { typingLabel } from "../lib/typing";

function GroupsList({ query = "" }) {
  const {
    getMyGroups,
    groups,
    isGroupsLoading,
    setSelectedGroup,
    unreadCounts,
    typing,
  } = useChatStore();
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    getMyGroups();
  }, [getMyGroups]);

  if (isGroupsLoading) return <UsersLoadingSkeleton />;

  return (
    <div className="space-y-1.5">
      {groups.length === 0 ? (
        <NoGroupsFound onCreateGroup={() => setIsModalOpen(true)} />
      ) : (
        groups
          .filter((g) => !query.trim() || g.name.toLowerCase().includes(query.trim().toLowerCase()))
          .map((group) => {
          const typingText = typingLabel(typing[`group:${group._id}`], { isGroup: true });
          return (
          <div
            key={group._id}
            className={`flex items-center gap-3 p-3 rounded-2xl hover:bg-bg cursor-pointer transition-colors `}
            onClick={() => setSelectedGroup(group)}
          >
            <>
              <div className="avatar">
                <div className="size-12 rounded-full bg-gold/35 flex items-center justify-center overflow-hidden">
                  {group.groupPic ? (
                    <img src={group.groupPic} alt={group.name} />
                  ) : (
                    <UsersIcon className="size-6 text-cream/60" />
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <h4 className="text-cream font-medium truncate">{group.name}</h4>
                {typingText ? (
                  <p className="text-sage text-xs truncate">{typingText}</p>
                ) : (
                  <p className="text-cream/60 text-xs truncate">{group.members.length} members</p>
                )}
              </div>
              <UnreadBadge count={unreadCounts[`group:${group._id}`]} />
            </>
          </div>
          );
        })
      )}

      {isModalOpen && <CreateGroupModal onClose={() => setIsModalOpen(false)} />}
    </div>
  );
}
export default GroupsList;
