import { useEffect, useState } from "react";
import { XIcon, UserPlusIcon, UserMinusIcon, ShieldCheckIcon, ShieldPlusIcon, ShieldOffIcon, Trash2Icon } from "lucide-react";
import Avatar from "./Avatar";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import { isGroupAdmin, isGroupOwner } from "../lib/groupRoles";

function ManageGroupModal({ group, onClose }) {
  const {
    allContacts,
    getAllContacts,
    addGroupMember,
    removeGroupMember,
    makeGroupAdmin,
    removeGroupAdmin,
    deleteGroup,
  } = useChatStore();
  const { authUser } = useAuthStore();
  const [tab, setTab] = useState("members"); // "members" | "add"
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAdmin = isGroupAdmin(group, authUser._id);
  const isOwner = isGroupOwner(group, authUser._id);
  const memberIds = new Set(group.members.map((m) => m._id));
  const addableContacts = allContacts.filter((c) => !memberIds.has(c._id));

  const handleDeleteGroup = async () => {
    setIsDeleting(true);
    const ok = await deleteGroup(group._id);
    setIsDeleting(false);
    if (ok) onClose();
    else setConfirmingDelete(false);
  };

  useEffect(() => {
    if (allContacts.length === 0) getAllContacts();
  }, [allContacts.length, getAllContacts]);

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-cream/10">
          <h3 className="text-cream font-semibold truncate">{group.name}</h3>
          <button onClick={onClose} className="text-cream/60 hover:text-cream transition-colors">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {isAdmin && (
          <div className="flex gap-2 px-5 pt-4">
            <button
              onClick={() => setTab("members")}
              className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                tab === "members" ? "bg-sage/15 text-sage" : "text-cream/60 hover:bg-cream/10"
              }`}
            >
              Members
            </button>
            <button
              onClick={() => setTab("add")}
              className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                tab === "add" ? "bg-sage/15 text-sage" : "text-cream/60 hover:bg-cream/10"
              }`}
            >
              Add members
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-2">
          {tab === "members" &&
            group.members.map((member) => (
              <div
                key={member._id}
                className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-cream/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={member.profilePic} name={member.fullName} className="size-9" />
                  <span className="text-cream text-sm truncate">{member.fullName}</span>
                  {isGroupOwner(group, member._id) ? (
                    <span className="flex items-center gap-1 text-xs text-sage shrink-0">
                      <ShieldCheckIcon className="w-4 h-4" /> Owner
                    </span>
                  ) : (
                    isGroupAdmin(group, member._id) && (
                      <span className="flex items-center gap-1 text-xs text-sage shrink-0">
                        <ShieldCheckIcon className="w-4 h-4" /> Admin
                      </span>
                    )
                  )}
                </div>

                {isAdmin && !isGroupOwner(group, member._id) && (
                  <div className="flex items-center gap-3 shrink-0">
                    {!isGroupAdmin(group, member._id) ? (
                      <button
                        onClick={() => makeGroupAdmin(group._id, member._id)}
                        className="text-sage hover:text-sage transition-colors"
                        title="Make admin"
                      >
                        <ShieldPlusIcon className="w-4 h-4" />
                      </button>
                    ) : (
                      isOwner && (
                        <button
                          onClick={() => removeGroupAdmin(group._id, member._id)}
                          className="text-sage hover:text-cream transition-colors"
                          title="Remove admin"
                        >
                          <ShieldOffIcon className="w-4 h-4" />
                        </button>
                      )
                    )}
                    {(isOwner || !isGroupAdmin(group, member._id)) && (
                      <button
                        onClick={() => removeGroupMember(group._id, member._id)}
                        className="text-red-500 hover:text-red-400 transition-colors"
                        title="Remove member"
                      >
                        <UserMinusIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

          {tab === "add" &&
            (addableContacts.length === 0 ? (
              <p className="text-cream/45 text-sm">No more contacts to add.</p>
            ) : (
              addableContacts.map((contact) => (
                <div
                  key={contact._id}
                  className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-cream/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={contact.profilePic} name={contact.fullName} className="size-9" />
                    <span className="text-cream text-sm truncate">{contact.fullName}</span>
                  </div>
                  <button
                    onClick={() => addGroupMember(group._id, contact._id)}
                    className="text-sage hover:text-sage transition-colors shrink-0"
                    title="Add member"
                  >
                    <UserPlusIcon className="w-4 h-4" />
                  </button>
                </div>
              ))
            ))}
        </div>

        {isAdmin && (
          <div className="p-4 border-t border-cream/10">
            {!confirmingDelete ? (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="w-full flex items-center justify-center gap-2 text-red-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg py-2 text-sm transition-colors"
              >
                <Trash2Icon className="w-4 h-4" /> Delete group
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-cream">
                  Delete <span className="font-semibold">{group.name}</span> and all its messages for
                  everyone? This can&apos;t be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    disabled={isDeleting}
                    className="flex-1 rounded-lg py-2 text-sm bg-cream/10 text-cream hover:bg-cream/10 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteGroup}
                    disabled={isDeleting}
                    className="flex-1 rounded-lg py-2 text-sm bg-red-500 text-cream hover:bg-red-600 transition-colors disabled:opacity-60"
                  >
                    {isDeleting ? "Deleting..." : "Yes, delete"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export default ManageGroupModal;
