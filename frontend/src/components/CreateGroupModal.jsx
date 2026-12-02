import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import toast from "react-hot-toast";
import Avatar from "./Avatar";
import { useChatStore } from "../store/useChatStore";

function CreateGroupModal({ onClose }) {
  const { allContacts, getAllContacts, createGroup, isCreatingGroup, setSelectedGroup, setActiveTab } =
    useChatStore();

  const [name, setName] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    if (allContacts.length === 0) getAllContacts();
  }, [allContacts.length, getAllContacts]);

  const toggleMember = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a group name");
      return;
    }
    if (selectedIds.length < 2) {
      toast.error("Select at least 2 members");
      return;
    }

    const group = await createGroup({ name: name.trim(), memberIds: selectedIds });
    if (group) {
      setActiveTab("groups");
      setSelectedGroup(group);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-cream/10 rounded-md w-full max-w-md max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-cream/10">
          <h3 className="text-cream font-semibold ">
            New group
          </h3>
          <button onClick={onClose} className="text-cream/60 hover:text-cream transition-colors">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="p-5 space-y-4 overflow-y-auto">
            <div>
              <label className="text-cream/60 text-sm mb-1 block">Group name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Group name"
                className="w-full bg-bg border border-cream/10 rounded-md py-2 px-4 text-cream focus:outline-none focus:border-sage/50"
                maxLength={100}
              />
            </div>

            <div>
              <label className="text-cream/60 text-sm mb-2 block">
                Members ({selectedIds.length} selected)
              </label>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {allContacts.length === 0 && (
                  <p className="text-cream/45 text-sm">No contacts available.</p>
                )}
                {allContacts.map((contact) => (
                  <label
                    key={contact._id}
                    className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                      selectedIds.includes(contact._id) ? "bg-sage/15" : "hover:bg-cream/10"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(contact._id)}
                      onChange={() => toggleMember(contact._id)}
                      className="checkbox checkbox-sm checkbox-primary"
                    />
                    <Avatar src={contact.profilePic} name={contact.fullName} className="size-9" />
                    <span className="text-cream text-sm truncate">{contact.fullName}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 border-t border-cream/10 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-md text-cream bg-cream/10 hover:bg-cream/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingGroup}
              className="flex-1 py-2 rounded-md bg-sage text-bg hover:bg-sage/90 disabled:opacity-50"
            >
              {isCreatingGroup ? "Creating..." : "Create group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export default CreateGroupModal;
