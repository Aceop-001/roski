/** Plain GET form → /check?address=… → server redirect to /check/<address>. Works without JS. */
export function CheckForm() {
  return (
    <form action="/check" method="get" className="flex w-full gap-2">
      <label htmlFor="address" className="sr-only">Contract address to check</label>
      <input id="address" name="address" required pattern="^0x[0-9a-fA-F]{40}$" placeholder="0x… contract address" autoComplete="off" spellCheck={false}
             className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface-a px-3 font-mono text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none" />
      <button type="submit" className="btn-ink h-11 justify-center">Check</button>
    </form>
  );
}
