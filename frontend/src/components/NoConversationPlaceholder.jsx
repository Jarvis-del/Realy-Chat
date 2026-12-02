const NoConversationPlaceholder = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-6">
      <div className="size-16 rounded-3xl bg-sage text-bg flex items-center justify-center font-display text-3xl mb-5 shadow-xl shadow-sage/20">
        R
      </div>
      <h3 className="font-display text-2xl text-cream mb-1">Relay</h3>
      <p className="text-cream/55 max-w-xs text-sm">Pick a chat from the list to open it here.</p>
    </div>
  );
};

export default NoConversationPlaceholder;
