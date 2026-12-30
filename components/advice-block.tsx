import { ADVICE } from "@/lib/advice";
import type { Category } from "@/lib/types";

export function AdviceBlock({ category }: { category: Category }) {
  const advice = ADVICE[category];
  return (
    <>
      <div lang="bn" className="bn">
        <p>{advice.bn}</p>
        <ol className="steps">{advice.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <p className="muted">{advice.en}</p>
    </>
  );
}
