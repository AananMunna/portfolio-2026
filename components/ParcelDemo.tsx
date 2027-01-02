"use client";

import { useState } from "react";

/** The same transition map CourierGo uses on the server (see the blog post). */
const NEXT = {
  PENDING: ["ASSIGNED"],
  ASSIGNED: ["PICKED_UP"],
  PICKED_UP: ["IN_TRANSIT"],
  IN_TRANSIT: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED"],
  DELIVERED: [],
  FAILED: [],
} as const;

type Status = keyof typeof NEXT;

const STEPS: Status[] = ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"];

const label = (s: Status) => s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function ParcelDemo() {
  const [status, setStatus] = useState<Status>("PENDING");
  const [message, setMessage] = useState("Move the parcel, or try to skip a step.");

  const moveTo = (to: Status) => {
    if ((NEXT[status] as readonly Status[]).includes(to)) {
      setStatus(to);
      setMessage(`Allowed. The parcel is now: ${label(to)}.`);
    } else {
      setMessage(`Blocked. A parcel can't go from ${label(status)} to ${label(to)}.`);
    }
  };

  const failed = status === "FAILED";
  const at = STEPS.indexOf(failed ? "OUT_FOR_DELIVERY" : status);
  const done = NEXT[status].length === 0;

  return (
    <div className="card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[17px] font-semibold tracking-tight text-fg">I build the rules, not just the screens.</p>
        <p className="text-[13px] text-muted">A small demo of CourierGo&apos;s delivery rule, running in your browser.</p>
      </div>

      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((step, i) => {
          const shown: Status = failed && step === "DELIVERED" ? "FAILED" : step;
          const current = shown === status;
          return (
            <li
              key={step}
              aria-current={current ? "step" : undefined}
              className={`rounded-lg border px-3 py-2 text-[13px] font-medium ${
                current ? "border-accent bg-accent/10 text-accent" : i < at ? "hairline text-fg" : "hairline text-muted"
              }`}
            >
              {label(shown)}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {done ? (
          <button
            type="button"
            className="hover-target btn-primary"
            onClick={() => {
              setStatus("PENDING");
              setMessage("New parcel booked.");
            }}
          >
            Start again
          </button>
        ) : (
          <>
            <button type="button" className="hover-target btn-primary" onClick={() => moveTo(STEPS[at + 1])}>
              Next step
            </button>
            {status === "OUT_FOR_DELIVERY" ? (
              <button type="button" className="hover-target btn-ghost" onClick={() => moveTo("FAILED")}>
                Delivery failed
              </button>
            ) : (
              <button type="button" className="hover-target btn-ghost" onClick={() => moveTo("DELIVERED")}>
                Skip to Delivered
              </button>
            )}
          </>
        )}
        <p role="status" className="text-[14px] text-muted">
          {message}
        </p>
      </div>
    </div>
  );
}
