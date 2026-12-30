/** Confidence score: simple additions, so anyone can see how a number was reached. */
export interface ScoreInput {
  partners: number;
  sectors: number;
  verified: boolean;
}

export interface ScorePart {
  label: string;
  points: number;
}

export function scoreParts({ partners, sectors, verified }: ScoreInput): ScorePart[] {
  return [
    { label: `${partners} independent partner${partners === 1 ? "" : "s"} (20 each, max 40)`, points: Math.min(partners * 20, 40) },
    { label: "Seen in two or more sectors", points: sectors >= 2 ? 10 : 0 },
    { label: "Approved by a threat verifier", points: verified ? 50 : 0 },
  ];
}

export function confidence(input: ScoreInput): number {
  return scoreParts(input).reduce((sum, part) => sum + part.points, 0);
}

/** Two partners raise an alert. Only a verifier can put something in a blocklist. */
export function isEarlyWarning(partners: number): boolean {
  return partners >= 2;
}

/** A sector is only named when at least this many active partners belong to it. */
export const MIN_SECTOR_SIZE = 3;

export function partnerAlias(sector: string, activePartnersInSector: number): string {
  return activePartnersInSector >= MIN_SECTOR_SIZE ? `Verified ${sector} partner` : "Verified alliance partner";
}
