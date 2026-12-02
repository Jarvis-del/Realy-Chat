const NoChatHistoryPlaceholder = ({ name }) => {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-6">
      <h3 className="font-display text-xl text-cream mb-2">Nothing here yet</h3>
      <p className="text-cream/60 text-sm max-w-sm">
        You and {name} haven&apos;t exchanged any messages.
      </p>
    </div>
  );
};

export default NoChatHistoryPlaceholder;
