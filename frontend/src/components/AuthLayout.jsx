function AuthLayout({ children }) {
  return (
    <div className="w-full min-h-dvh grid md:grid-cols-2 bg-bg">
      <div className="hidden md:flex flex-col justify-between bg-sage text-bg dark:bg-surface dark:text-cream p-12">
        <p className="font-display text-2xl">Relay</p>
        <div>
          <h2 className="font-display text-5xl leading-[1.1] max-w-md">Messages, groups and voice notes in one place.</h2>
          <p className="mt-5 text-bg/60 dark:text-cream/60 max-w-sm">Sign in to pick up your conversations where you left them.</p>
        </div>
        <div className="flex gap-2">
          <span className="h-1.5 w-10 rounded-full bg-gold dark:bg-sage" />
          <span className="h-1.5 w-4 rounded-full bg-gold/50" />
          <span className="h-1.5 w-4 rounded-full bg-gold/30" />
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-10">{children}</div>
    </div>
  );
}
export default AuthLayout;
