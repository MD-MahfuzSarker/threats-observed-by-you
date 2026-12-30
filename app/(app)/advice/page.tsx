import type { Metadata } from "next";
import { AdviceBlock } from "@/components/advice-block";
import { requireUser } from "@/lib/session";
import { CATEGORIES, CATEGORY_INFO } from "@/lib/types";

export const metadata: Metadata = { title: "Advice" };

export default async function Advice() {
  await requireUser();
  return (
    <>
      <div className="page-head">
        <h1>What to do in an attack</h1>
        <p className="bn" lang="bn">নিরাপত্তা বিশেষজ্ঞ না থাকলেও এই ধাপগুলো দিয়ে শুরু করতে পারেন।</p>
      </div>
      <div className="two">
        {CATEGORIES.map((c) => <section className="card" key={c}><h2>{CATEGORY_INFO[c].label}</h2><AdviceBlock category={c} /></section>)}
      </div>
    </>
  );
}
