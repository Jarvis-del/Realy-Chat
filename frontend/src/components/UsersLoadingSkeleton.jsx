function UsersLoadingSkeleton() {
  return (
    <div className="space-y-1.5">
      {[1, 2, 3].map((item) => (
        <div key={item} className="p-3 rounded-2xl flex items-center gap-3">
          <div className="size-12 bg-gold/30 rounded-full"></div>
          <div className="flex-1">
            <div className="h-3.5 bg-gold/30 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gold/20 rounded w-1/2"></div>
          </div>
        </div>
      ))}
    </div>
  );
}
export default UsersLoadingSkeleton;
