import type { FlightImageExtraction } from "./flight-image.functions";
import type { FlightConnection } from "./hotels";

type Leg = FlightImageExtraction["legs"][number];
type ImportLeg = { leg: Leg; connections?: string[]; connectionDetails?: FlightConnection[] };

export function groupImageFlightConnections(legs: Leg[]): ImportLeg[] {
  const result: ImportLeg[] = [];
  for (let i = 0; i < legs.length;) {
    const first = legs[i];
    if (!first) break;
    const chain = [first];
    let j = i + 1;
    while (j < legs.length) {
      const next = legs[j];
      const previous = chain[chain.length - 1];
      if (!next || !previous || first.direction === "unknown" || next.direction !== first.direction ||
          !/^[A-Z]{3}$/.test(previous.to) || previous.to !== next.from ||
          !/^[A-Z]{3}$/.test(next.to) || next.to === first.from) break;
      chain.push(next);
      j++;
    }
    if (chain.length === 1) {
      result.push({ leg: first });
    } else {
      const last = chain.at(-1) ?? first;
      const connectionDetails = chain.slice(0, -1).map((leg, index) => ({
        airport: leg.to,
        arrivalTime: leg.arrival ?? undefined,
        departureTime: chain[index + 1]?.departure ?? undefined,
      }));
      const count = connectionDetails.length;
      result.push({
        leg: {
          ...first,
          flightNumber: chain.map(entry => entry.flightNumber).filter(Boolean).join(" / "),
          to: last.to,
          arrival: last.arrival,
          arrivalDate: last.arrivalDate,
          duration: first.journeyDuration || "",
          stops: count === 1 ? "1 parada" : `${count} paradas`,
          baggage: { personal: null, carryOn: null, checked: null },
        },
        connections: connectionDetails.map(detail => detail.airport),
        connectionDetails,
      });
    }
    i = j;
  }
  return result;
}
