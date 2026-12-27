"use client";

import { forwardRef } from "react";
import { SeasonPicker } from "@seatlayer/react";
import type {
  SeasonCheckoutHandoff,
  SeasonPickerHandle,
  SeasonStatusEvent,
} from "@seatlayer/react";
import { publicKey, seasonKey } from "@/lib/config";

/**
 * The amber the other demos on this site use, and a logo made for the picker's
 * dark header, in place of the season's own.
 */
const demoTheme = {
  accent: "#f4b740",
  accentInk: "#1a1200",
  logoUrl: "https://seatlayer.io/favicon.svg",
};

interface SeasonWidgetProps {
  onStatusChange: (event: SeasonStatusEvent) => void;
  onHandoff: (handoff: SeasonCheckoutHandoff) => void;
  onHoldExpired: () => void;
  onError: (message: string) => void;
}

/**
 * The fixed-inclusion Season buyer journey. One choice of seats covers every
 * performance in the published plan, and the hold is all or nothing.
 */
export const SeasonWidget = forwardRef<SeasonPickerHandle, SeasonWidgetProps>(function SeasonWidget(
  { onStatusChange, onHandoff, onHoldExpired, onError },
  ref,
) {
  return (
    <SeasonPicker
      ref={ref}
      season={seasonKey}
      publicKey={publicKey}
      maxSelection={4}
      followOpening
      theme={demoTheme}
      className="seatmap seatmap--season"
      onStatusChange={onStatusChange}
      onHold={onHandoff}
      onContinue={onHandoff}
      onHoldExpired={onHoldExpired}
      onAccessUnavailable={(event) =>
        onError(`This season is not open for public selection (${event.reason}).`)
      }
      onError={(cause) =>
        onError(cause instanceof Error ? cause.message : "The season could not load")
      }
    />
  );
});
