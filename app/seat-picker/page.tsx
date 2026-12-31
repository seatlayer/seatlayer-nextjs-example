import type { Metadata } from "next";
import { DemoShell } from "@/components/DemoShell";
import { ComponentChoice, SetupSteps } from "@/components/ReactSetup";
import { SeatPickerFlow } from "@/components/SeatPickerFlow";
import { seatPicker, serverHold } from "@/lib/snippets";

export const metadata: Metadata = {
  title: { absolute: "React Seat Picker and Seat Map: Live Demo and Code" },
  description:
    "Try a live React seat picker, then copy the code. It runs in React and Next.js, with a seat map, prices, seat holds and a handoff to your own checkout.",
};

export default function Page() {
  return (
    <DemoShell
      slug="seat-picker"
      heading="React seat picker and seat map"
      lede="Try it live, then copy the code into your React or Next.js app. Buyers pick seats, SeatLayer holds them, and your own checkout takes the payment."
      steps={[
        ["Pick seats on the map", "Any open seat"],
        ["Press the checkout button", "SeatLayer holds the seats"],
        ["See what your checkout gets", "Shown under the map"],
      ]}
      code={[
        { id: "react", label: "React", file: "components/PickerWidget.tsx", code: seatPicker },
        { id: "server", label: "Server", file: "app/api/hold/route.ts", code: serverHold },
      ]}
      sourceFile="components/PickerWidget.tsx"
      sideHeading="The browser picks, your server books"
      sideText="The picker brings its own map, cart and hold timer. Your server checks the hold and takes the payment."
      swapNote={
        <>
          <b>Swap the keys</b>
          <p>
            Use your event key and a <code>pk_test_</code> key from your dashboard. Keep the <code>sk_</code>{" "}
            secret key on your server.
          </p>
        </>
      }
      docsHref="https://docs.seatlayer.io/buyer-sdk/react/"
      beforeCode={<SetupSteps />}
      afterCode={<ComponentChoice />}
    >
      <SeatPickerFlow />
    </DemoShell>
  );
}
