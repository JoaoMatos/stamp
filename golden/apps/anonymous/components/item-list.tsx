"use client";

import { Trash2Icon } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/messages";
import { createItem, deleteItem, type ItemsError, updateItem } from "@/lib/items/client";
import type { ItemsMessages } from "@/lib/items/messages";
import { type Item, TITLE_MAX_LENGTH } from "@/lib/items/schema";
import { useHydrated } from "@/lib/use-hydrated";

interface ItemListProps {
  readonly initialItems: readonly Item[];
  readonly locale: Locale;
  readonly messages: ItemsMessages;
}

export function ItemList({ initialItems, locale, messages }: ItemListProps) {
  const [items, setItems] = useState(initialItems);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const hydrated = useHydrated();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const fail = (code: ItemsError) => {
    setStatus("");
    setError(formatMessage(messages.errors[code], { max: TITLE_MAX_LENGTH }));
  };
  const succeed = (message: string) => {
    setError("");
    setStatus(message);
  };

  // One write at a time. A visitor's first write starts their session, and a
  // second request sent before the cookie comes back would start another one.
  const run = async (action: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      const result = await createItem(title);
      if (!result.ok) return fail(result.error);
      setItems((current) => [...current, result.value]);
      setTitle("");
      succeed(messages.status.added);
    });
  };

  const toggle = (item: Item, done: boolean) =>
    run(async () => {
      const result = await updateItem(item.id, { done });
      if (!result.ok) return fail(result.error);
      setItems((current) => current.map((other) => (other.id === item.id ? result.value : other)));
      succeed(messages.status.updated);
    });

  const remove = (item: Item) =>
    run(async () => {
      const result = await deleteItem(item.id);
      if (!result.ok) return fail(result.error);
      setItems((current) => current.filter((other) => other.id !== item.id));
      succeed(messages.status.deleted);
    });

  const remaining = items.filter((item) => !item.done).length;
  const remainingMessage =
    new Intl.PluralRules(locale).select(remaining) === "one" ? messages.remaining.one : messages.remaining.other;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={add} noValidate>
        <fieldset disabled={!hydrated} className="flex items-end gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="new-item" className="text-sm font-medium">
              {messages.newItemLabel}
            </label>
            <Input
              id="new-item"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={messages.newItemPlaceholder}
              autoComplete="off"
              aria-invalid={error !== "" ? true : undefined}
              aria-describedby={error !== "" ? "items-error" : undefined}
            />
          </div>
          {/* Stays focusable while disabled, so keyboard users do not lose their place. */}
          <Button type="submit" disabled={busy} focusableWhenDisabled>
            {messages.add}
          </Button>
        </fieldset>
      </form>

      {error !== "" && (
        <p id="items-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-muted-foreground">{messages.empty}</p>
      ) : (
        <>
          <ul className="flex flex-col divide-y rounded-lg border">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                <Checkbox
                  checked={item.done}
                  onCheckedChange={(checked) => void toggle(item, checked)}
                  aria-label={formatMessage(messages.markDone, { title: item.title })}
                />
                <span className={item.done ? "flex-1 break-words text-muted-foreground line-through" : "flex-1 break-words"}>
                  {item.title}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  focusableWhenDisabled
                  onClick={() => void remove(item)}
                  aria-label={formatMessage(messages.delete, { title: item.title })}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {formatMessage(remainingMessage, { count: new Intl.NumberFormat(locale).format(remaining) })}
          </p>
        </>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
