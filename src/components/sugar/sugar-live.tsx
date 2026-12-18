"use client";

import { deleteReading, editReading, logReading } from "@/app/actions/sugar";
import { SugarPage } from "./sugar-page";

const SAVE = { log: logReading, edit: editReading, remove: deleteReading };

// The live Sugar page: saves through the server actions; CSV comes from /sugar/export.
export function SugarLive(props: Omit<React.ComponentProps<typeof SugarPage>, "save" | "exportHref">) {
  return <SugarPage {...props} save={SAVE} exportHref="/sugar/export" />;
}
