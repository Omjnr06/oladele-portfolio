import { grind } from "./grind.js";
// import { jam } from "./jam.js"; // JAM is hidden for now; add it back to the list below too
import { pimplenet } from "./pimplenet.js";
import { vault } from "./vault.js";
import { emissionsCaseStudy } from "../grandTheatre/caseStudy.js";

export const caseStudies = [emissionsCaseStudy, grind, pimplenet, /* jam, */ vault];

export const getCaseStudy = (slug) => caseStudies.find((c) => c.slug === slug);
