import { createFileRoute, redirect } from "@tanstack/react-router";

/** Concealed operator alias; the console itself is cloaked behind a 404 for outsiders. */
export const Route = createFileRoute("/ops")({
  beforeLoad: () => {
    throw redirect({ to: "/dude", search: { ops: "1" } });
  },
});


