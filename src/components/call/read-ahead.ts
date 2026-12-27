export type ReadAhead<T> = {
  readonly items: () => AsyncGenerator<T>;
  readonly until: (isIt: (item: T) => boolean) => Promise<void>;
};

export function readAhead<T>(source: AsyncIterable<T>, onItem: (item: T) => void): ReadAhead<T> {
  const read: T[] = [];
  let isDone = false;
  let problem: { readonly error: unknown } | null = null;
  let wake = () => {};
  let changed = new Promise<void>((done) => (wake = done));

  const tell = () => {
    wake();
    changed = new Promise<void>((done) => (wake = done));
  };

  void (async () => {
    try {
      for await (const item of source) {
        read.push(item);
        onItem(item);
        tell();
      }
    } catch (error: unknown) {
      problem = { error };
    }
    isDone = true;
    tell();
  })();

  return {
    async *items() {
      for (let at = 0; ; at += 1) {
        while (at >= read.length && !isDone) await changed;
        const item = read[at];
        if (item !== undefined) yield item;
        else if (problem) throw problem.error;
        else return;
      }
    },
    async until(isIt) {
      while (!isDone && !read.some(isIt)) await changed;
    },
  };
}
