export const normalizeAddressSearch = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
export const uniqueAddressSuggestions = (values: unknown[]): string[] => {
  const seen = new Set<string>();
  return values.filter((value): value is string => {
    if (typeof value !== 'string') return false;
    const identity = normalizeAddressSearch(value);
    if (!identity || seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
};
type Entry = { scope: string; search: string; items: string[]; time: number };
export class AddressSuggestionCache {
  private entries = new Map<string, Entry>();
  constructor(private ttl = 20000, private limit = 80) {}
  remember(scope: string, search: string, items: string[], now = Date.now()) {
    const id=JSON.stringify([scope,search]);
    this.entries.delete(id);this.entries.set(id,{scope,search,items:uniqueAddressSuggestions(items),time:now});
    while(this.entries.size>this.limit)this.entries.delete(this.entries.keys().next().value!);
  }
  lookup(scope: string, search: string, now = Date.now()): {items:string[]; complete:boolean} {
    const exact=this.entries.get(JSON.stringify([scope,search]));
    if(exact&&now-exact.time<this.ttl)return {items:exact.items,complete:true};
    // Prefix results are only an immediate preview: a truncated server result
    // cannot prove that a more specific query has no additional matches.
    const prefix=[...this.entries.values()].filter(e=>e.scope===scope&&now-e.time<this.ttl&&search.startsWith(e.search)).sort((a,b)=>b.search.length-a.search.length)[0];
    return {items:prefix?.items.filter(item=>normalizeAddressSearch(item).startsWith(search))||[],complete:false};
  }
}
