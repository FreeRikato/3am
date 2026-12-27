export class NotBuiltError extends Error {
  override readonly name = "NotBuiltError";
}

export function notBuilt(part: string): never {
  throw new NotBuiltError(`Not built yet: ${part}`);
}
