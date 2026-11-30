import CaseStudy from "@/app/components/caseStudy/CaseStudy";
import { emissionsCaseStudy } from "@/content/grandTheatre/caseStudy";

export const metadata = { title: "Grand Theatre: Case Study" };

export default function Page() {
  return <CaseStudy study={emissionsCaseStudy} />;
}
