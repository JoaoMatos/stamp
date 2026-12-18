declare const ownerBrand: unique symbol;

/**
 * Identifies whose data a request may touch.
 *
 * A plain string is not an `OwnerId`. The only way to get one is from the
 * functions in `lib/identity`, which derive it from the visitor's session.
 * Every data function in `lib/` takes an `OwnerId`, so forgetting to check
 * who is asking is a type error rather than a security bug.
 */
export type OwnerId = string & { readonly [ownerBrand]: true };
