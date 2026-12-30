"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/actions";
import { CopyButton } from "./copy-button";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** A form that shows its own result. `confirm` asks before running something that cannot be undone. */
export function ActionForm({ action, children, className, confirm }: { action: Action; children?: ReactNode; className?: string; confirm?: string }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form
      action={submit}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <fieldset disabled={pending}>{children}</fieldset>
      <FormResult state={state} />
    </form>
  );
}

export function FormResult({ state }: { state: FormState }) {
  return (
    <div aria-live="polite">
      {state.error && <p className="message bad">{state.error}</p>}
      {state.ok && <p className="message good">{state.ok}</p>}
      {state.secret && (
        <p className="secret"><code>{state.secret}</code> <CopyButton text={state.secret} /></p>
      )}
    </div>
  );
}
