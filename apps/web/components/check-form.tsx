/** Plain GET form → /check?address=… → server redirect to /check/<address>. Works without JS. */
export function CheckForm() {
  return (
    <form action="/check" method="get" className="flex w-full gap-2">
      <label htmlFor="address" className="sr-only">Contract address to check</label>
      <input id="address" name="address" required pattern="^0x[0-9a-fA-F]{40}$" placeholder="0x… contract address" autoComplete="off" spellCheck={false}
             className="h-11 min-w-0 flex-1 rounded-sm border border-line bg-surface-2 px-3 font-mono text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none" />
      <button type="submit" className="h-11 rounded-sm bg-accent px-4 text-sm font-medium text-bg hover:bg-accent/90">Check</button>
    </form>
  );
}
