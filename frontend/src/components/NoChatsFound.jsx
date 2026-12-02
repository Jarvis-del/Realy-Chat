import { useChatStore } from "../store/useChatStore";

function NoChatsFound() {
  const { setActiveTab } = useChatStore();

  return (
    <div className="px-4 py-10">
      <h4 className="text-cream mb-1">No chats yet</h4>
      <p className="text-cream/60 text-sm mb-3">Chats show up here once you message someone.</p>
      <button
        onClick={() => setActiveTab("contacts")}
        className="text-sage text-sm underline underline-offset-4 decoration-sage/30 hover:decoration-sage"
      >
        Open contacts
      </button>
    </div>
  );
}
export default NoChatsFound;
