import { jam } from "./jam.js";
import { pimplenet } from "./pimplenet.js";
import { vault } from "./vault.js";
import { emissionsCaseStudy } from "../grandTheatre/caseStudy.js";

export const caseStudies = [emissionsCaseStudy, pimplenet, jam, vault];

export const getCaseStudy = (slug) => caseStudies.find((c) => c.slug === slug);
