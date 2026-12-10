import CaseStudy from "@/app/components/caseStudy/CaseStudy";
import { getCaseStudy } from "@/content/caseStudies";
import { NAME } from "@/lib/grind/brand";

export const metadata = {
  title: `Projects: ${NAME}`,
  description: "How a script that pinged my phone about new internships became a recruiting tool with accounts, in public beta.",
};

export default function Page() {
  return <CaseStudy study={getCaseStudy("grind")} />;
}
