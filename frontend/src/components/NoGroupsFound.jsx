function NoGroupsFound({ onCreateGroup }) {
  return (
    <div className="px-4 py-10">
      <h4 className="text-cream mb-1">No groups yet</h4>
      <p className="text-cream/60 text-sm mb-3">A group needs you plus at least two other people.</p>
      <button
        onClick={onCreateGroup}
        className="text-sage text-sm underline underline-offset-4 decoration-sage/30 hover:decoration-sage"
      >
        Start one
      </button>
    </div>
  );
}
export default NoGroupsFound;
