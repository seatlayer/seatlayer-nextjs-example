import { Icon } from "@/components/Icon";
import { docsUrl } from "@/lib/site";

/** The three steps from an empty React app to a booked seat. */
export function SetupSteps() {
  return (
    <section className="setup-steps" aria-labelledby="setup-h">
      <h2 id="setup-h">Add it to your React app</h2>
      <ol className="steps3">
        <li className="s3">
          <span className="s3-n" aria-hidden="true">
            1
          </span>
          <div>
            <b>Install the package</b>
            <p>
              <code>npm install @seatlayer/react</code>
            </p>
            <p>
              React 17 or later, with TypeScript types. See{" "}
              <a href="https://www.npmjs.com/package/@seatlayer/react">@seatlayer/react on npm</a>.
            </p>
          </div>
        </li>
        <li className="s3">
          <span className="s3-n" aria-hidden="true">
            2
          </span>
          <div>
            <b>Put the seat picker on your page</b>
            <p>
              In Next.js, start the file with <code>&quot;use client&quot;</code>, as in the code below.
            </p>
          </div>
        </li>
        <li className="s3">
          <span className="s3-n" aria-hidden="true">
            3
          </span>
          <div>
            <b>Book the seats on your server</b>
            <p>Your page sends only the hold. Your server takes the payment and books the seats.</p>
          </div>
        </li>
      </ol>
    </section>
  );
}

const choices = [
  {
    name: "SeatPicker",
    title: "The whole seat picker",
    text: "Seat map, prices, cart, hold timer and checkout button in one React component. It is the one on this page.",
    link: "SeatPicker reference",
    href: `${docsUrl}/buyer-sdk/seat-picker/`,
  },
  {
    name: "SeatingChart",
    title: "Only the seat map",
    text: "Your app draws the cart and the button. The component shows the seats and holds the ones your buyer picks.",
    link: "React seat map code",
    href: `${docsUrl}/buyer-sdk/react/#render-the-map-alone-with-seatingchart`,
  },
];

/** SeatPicker or SeatingChart: which of the two components fits your page. */
export function ComponentChoice() {
  return (
    <section className="choice" aria-labelledby="choice-h">
      <h2 id="choice-h">Seat picker or only the seat map?</h2>
      <ul className="choice-row">
        {choices.map((choice) => (
          <li key={choice.name}>
            <code>{choice.name}</code>
            <h3>{choice.title}</h3>
            <p>{choice.text}</p>
            <a className="link" href={choice.href}>
              {choice.link} <Icon name="ext" />
            </a>
          </li>
        ))}
      </ul>
      <p className="choice-more">
        New to SeatLayer? Follow the <a href={`${docsUrl}/buyer-sdk/react-seating-chart/`}>React tutorial</a> step by
        step. There are packages for <a href={`${docsUrl}/buyer-sdk/vue/`}>Vue</a> and{" "}
        <a href={`${docsUrl}/buyer-sdk/angular/`}>Angular</a> too.
      </p>
    </section>
  );
}
